// Relais gratuit de reconnaissance de partitions pour la Boîte à outils musique.
// 1. L'app envoie un PDF ou une image (POST /convertir) : le Worker le garde et lance la tâche GitHub Actions.
// 2. La tâche (.github/workflows/conversion-partition.yml) télécharge le fichier, lance Audiveris et renvoie le MusicXML.
//    Elle prouve son identité avec un jeton OIDC signé par GitHub : aucun mot de passe partagé.
// 3. L'app suit l'avancement (GET /etat/:id) puis récupère la partition (GET /resultat/:id).
import { DurableObject } from 'cloudflare:workers';

const INSTRUMENTS = ['', 'piano', 'sax-alto', 'sax-tenor', 'sax-soprano', 'sax-baryton', 'clarinette', 'trompette', 'cor', 'flute', 'violon', 'guitare', 'basse', 'chant'];
const DEPOT = 'Billy-Leusky/musique-';
const WORKFLOW = 'conversion-partition.yml';
const AUDIENCE = 'musique-omr';
const ORIGINES = ['https://billy-leusky.github.io', 'http://localhost:8123', 'http://127.0.0.1:8123'];
const MAX = 20 * 1024 * 1024;
const PAR_JOUR = 60;
const MORCEAU = 1900 * 1024;
const DUREE = 3 * 3600 * 1000;

/* ---- registre des conversions (Durable Object, stockage SQLite) ---- */
export class Registre extends DurableObject {
  async creer(id, type, data) {
    const s = this.ctx.storage, jour = new Date().toISOString().slice(0, 10);
    const n = (await s.get('jour:' + jour)) || 0;
    if (n >= PAR_JOUR) return false;
    await s.put('jour:' + jour, n + 1);
    const u = new Uint8Array(data), parts = Math.ceil(u.length / MORCEAU);
    for (let i = 0; i < parts; i++) await s.put(`in:${id}:${i}`, u.slice(i * MORCEAU, (i + 1) * MORCEAU));
    await s.put('j:' + id, { etat: 'attente', type, parts, t: Date.now() });
    if (!(await s.getAlarm())) await s.setAlarm(Date.now() + 3600 * 1000);
    return true;
  }
  async info(id) { return (await this.ctx.storage.get('j:' + id)) || null; }
  async maj(id, champs) {
    const j = await this.info(id);
    if (!j) return null;
    Object.assign(j, champs);
    await this.ctx.storage.put('j:' + id, j);
    return j;
  }
  async entree(id) {
    const j = await this.info(id);
    if (!j) return null;
    const bouts = [];
    for (let i = 0; i < j.parts; i++) bouts.push(await this.ctx.storage.get(`in:${id}:${i}`));
    return { type: j.type, data: concat(bouts) };
  }
  async sortie(id, data) {
    const u = new Uint8Array(data), parts = Math.ceil(u.length / MORCEAU);
    for (let i = 0; i < parts; i++) await this.ctx.storage.put(`out:${id}:${i}`, u.slice(i * MORCEAU, (i + 1) * MORCEAU));
    await this.maj(id, { etat: 'fini', sparts: parts, fin: Date.now() });
    await this.effacerEntree(id);
  }
  async resultat(id) {
    const j = await this.info(id);
    if (!j || j.etat !== 'fini') return null;
    const bouts = [];
    for (let i = 0; i < j.sparts; i++) bouts.push(await this.ctx.storage.get(`out:${id}:${i}`));
    return concat(bouts);
  }
  async effacerEntree(id) {
    const j = await this.info(id);
    if (j) for (let i = 0; i < j.parts; i++) await this.ctx.storage.delete(`in:${id}:${i}`);
  }
  async alarm() {
    const s = this.ctx.storage, now = Date.now();
    const jobs = await s.list({ prefix: 'j:' });
    for (const [k, j] of jobs) {
      if (now - j.t < DUREE) {
        if (j.etat !== 'fini' && j.etat !== 'erreur' && now - j.t > 20 * 60 * 1000) await s.put(k, { ...j, etat: 'erreur', message: 'La conversion n\'a pas abouti à temps.' });
        continue;
      }
      const id = k.slice(2), del = [k];
      for (let i = 0; i < (j.parts || 0); i++) del.push(`in:${id}:${i}`);
      for (let i = 0; i < (j.sparts || 0); i++) del.push(`out:${id}:${i}`);
      await s.delete(del);
    }
    const jours = await s.list({ prefix: 'jour:' }), today = 'jour:' + new Date().toISOString().slice(0, 10);
    for (const k of jours.keys()) if (k !== today) await s.delete(k);
    if (jobs.size) await s.setAlarm(now + 3600 * 1000);
  }
}
function concat(arr) {
  const n = arr.reduce((a, b) => a + (b ? b.length : 0), 0), out = new Uint8Array(n);
  let o = 0;
  for (const b of arr) if (b) { out.set(b, o); o += b.length; }
  return out;
}

/* ---- vérification du jeton OIDC de GitHub Actions ---- */
let jwks = null, jwksT = 0;
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
async function verifierGitHub(req) {
  try { return await verifierJeton(req); } catch (e) { return false; }
}
async function verifierJeton(req) {
  const m = (req.headers.get('Authorization') || '').match(/^Bearer (.+)$/);
  if (!m) return false;
  const [h, p, sig] = m[1].split('.');
  if (!sig) return false;
  const head = JSON.parse(new TextDecoder().decode(b64u(h))), claims = JSON.parse(new TextDecoder().decode(b64u(p)));
  if (head.alg !== 'RS256') return false;
  if (!jwks || Date.now() - jwksT > 3600e3) {
    jwks = (await (await fetch('https://token.actions.githubusercontent.com/.well-known/jwks')).json()).keys;
    jwksT = Date.now();
  }
  const jwk = jwks.find(k => k.kid === head.kid);
  if (!jwk) return false;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p));
  const now = Date.now() / 1000;
  return ok && claims.iss === 'https://token.actions.githubusercontent.com' && claims.aud === AUDIENCE && claims.exp > now && claims.nbf <= now + 60
    && String(claims.repository).toLowerCase() === DEPOT.toLowerCase()
    && String(claims.workflow_ref || '').toLowerCase().startsWith(`${DEPOT}/.github/workflows/${WORKFLOW}@`.toLowerCase());
}

/* ---- HTTP ---- */
function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINES.includes(o) ? o : ORIGINES[0],
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
const json = (req, code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { ...cors(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const EXT = [[[0x25, 0x50, 0x44, 0x46], 'pdf'], [[0x89, 0x50, 0x4e, 0x47], 'png'], [[0xff, 0xd8, 0xff], 'jpg'], [[0x49, 0x49, 0x2a, 0], 'tif'], [[0x4d, 0x4d, 0, 0x2a], 'tif']];
const typeDe = u => (EXT.find(([sig]) => sig.every((b, i) => u[i] === b)) || [])[1];

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, reg = env.REGISTRE.getByName('registre');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (req.method === 'GET' && path === '/') return json(req, 200, { service: 'Reconnaissance de partitions (homr + Audiveris via GitHub Actions)', ok: true });
    let m;

    /* côté app */
    if (req.method === 'POST' && path === '/convertir') {
      const o = req.headers.get('Origin');
      if (o && !ORIGINES.includes(o)) return json(req, 403, { erreur: 'Origine non autorisée.' });
      if (+(req.headers.get('Content-Length') || 0) > MAX) return json(req, 413, { erreur: 'Fichier trop gros (20 Mo max).' });
      const data = await req.arrayBuffer();
      if (!data.byteLength || data.byteLength > MAX) return json(req, 413, { erreur: 'Fichier vide ou trop gros (20 Mo max).' });
      const type = typeDe(new Uint8Array(data, 0, Math.min(8, data.byteLength)));
      if (!type) return json(req, 415, { erreur: 'Format non reconnu : envoie un PDF, PNG, JPG ou TIFF.' });
      const instrument = url.searchParams.get('instrument') || '';
      if (!INSTRUMENTS.includes(instrument)) return json(req, 400, { erreur: 'Instrument inconnu.' });
      const id = crypto.randomUUID().replace(/-/g, '');
      if (!(await reg.creer(id, type, data))) return json(req, 429, { erreur: 'Trop de conversions aujourd\'hui. Réessaie demain.' });
      const r = await fetch(`https://api.github.com/repos/${DEPOT}/actions/workflows/${WORKFLOW}/dispatches`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + env.GH_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'musique-omr', 'X-GitHub-Api-Version': '2022-11-28' },
        body: JSON.stringify({ ref: 'main', inputs: { id, instrument } }),
      });
      if (!r.ok) {
        console.error('GitHub', r.status, await r.text());
        await reg.maj(id, { etat: 'erreur', message: 'Impossible de lancer la conversion sur GitHub.' });
        return json(req, 502, { erreur: 'Impossible de lancer la conversion. Réessaie plus tard.' });
      }
      return json(req, 202, { id });
    }
    if (req.method === 'GET' && (m = path.match(/^\/etat\/([a-f0-9]{32})$/))) {
      const j = await reg.info(m[1]);
      if (!j) return json(req, 404, { erreur: 'Conversion inconnue ou expirée.' });
      return json(req, 200, { etat: j.etat, message: j.message || '', pages: j.pages || 0, depuis: Date.now() - j.t });
    }
    if (req.method === 'GET' && (m = path.match(/^\/resultat\/([a-f0-9]{32})$/))) {
      const d = await reg.resultat(m[1]);
      if (!d) return json(req, 404, { erreur: 'Résultat pas encore prêt.' });
      return new Response(d, { headers: { ...cors(req), 'Content-Type': 'application/vnd.recordare.musicxml', 'Cache-Control': 'no-store' } });
    }

    /* côté GitHub Actions */
    if ((m = path.match(/^\/tache\/([a-f0-9]{32})(\/resultat)?$/))) {
      if (!(await verifierGitHub(req))) return json(req, 401, { erreur: 'Jeton GitHub invalide.' });
      const id = m[1];
      if (req.method === 'GET' && !m[2]) {
        const e = await reg.entree(id);
        if (!e) return json(req, 404, { erreur: 'inconnu' });
        await reg.maj(id, { etat: 'encours' });
        return new Response(e.data, { headers: { 'Content-Type': 'application/octet-stream', 'X-Type': e.type } });
      }
      if (req.method === 'PUT' && m[2]) {
        const err = req.headers.get('X-Erreur');
        if (err) {
          await reg.maj(id, { etat: 'erreur', message: decodeURIComponent(err).slice(0, 300) });
          await reg.effacerEntree(id);
        } else await reg.sortie(id, await req.arrayBuffer());
        if (req.headers.get('X-Pages')) await reg.maj(id, { pages: +req.headers.get('X-Pages') || 0 });
        return json(req, 200, { ok: true });
      }
    }
    return json(req, 404, { erreur: 'Adresse inconnue.' });
  },
};
