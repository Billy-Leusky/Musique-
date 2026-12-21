// Synchronisation des données de la Boîte à outils musique entre appareils (Worker Cloudflare, offre gratuite).
// Un compte = un Durable Object (stockage SQLite) qui garde les éléments (partitions, journal, réglages…)
// et les fichiers (PDF, images, enregistrements) découpés en morceaux.
// Le mot de passe n'arrive jamais en clair : l'app envoie une clé dérivée (PBKDF2), que le serveur sale et hache.
import { DurableObject } from 'cloudflare:workers';

const ORIGINES = ['https://billy-leusky.github.io', 'http://localhost:8123', 'http://127.0.0.1:8123'];
const COLLECTIONS = ['partitions', 'journal', 'tempos', 'resultats', 'prises', 'reglages'];
const MORCEAU_MAX = 1600 * 1024;
const PAGE = 100;

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? new TextEncoder().encode(s) : s));
const pad = n => String(n).padStart(12, '0');
function egal(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export class Compte extends DurableObject {
  get s() { return this.ctx.storage; }

  async creer(nom, cle) {
    if (await this.s.get('compte')) return { code: 409, erreur: 'Ce nom de compte est déjà pris.' };
    const sel = hex(crypto.getRandomValues(new Uint8Array(16)));
    await this.s.put('compte', { nom, sel, h: await sha(sel + cle), cree: Date.now(), seq: 0 });
    return { jeton: await this.nouveauJeton(nom) };
  }
  async connexion(nom, cle) {
    const c = await this.s.get('compte');
    if (!c) return { code: 401, erreur: 'Nom de compte ou mot de passe incorrect.' };
    const h = Math.floor(Date.now() / 3600e3), essais = (await this.s.get('essais:' + h)) || 0;
    if (essais >= 10) return { code: 429, erreur: 'Trop d\'essais. Réessaie dans une heure.' };
    if (!egal(await sha(c.sel + cle), c.h)) { await this.s.put('essais:' + h, essais + 1); return { code: 401, erreur: 'Nom de compte ou mot de passe incorrect.' }; }
    return { jeton: await this.nouveauJeton(nom) };
  }
  async nouveauJeton(nom) {
    const secret = hex(crypto.getRandomValues(new Uint8Array(24)));
    await this.s.put('jeton:' + (await sha(secret)), { cree: Date.now() });
    return nom + '.' + secret;
  }
  async verifier(secret) { return !!(await this.s.get('jeton:' + (await sha(secret)))) && !!(await this.s.get('compte')); }
  async deconnexion(secret) { await this.s.delete('jeton:' + (await sha(secret))); }
  async supprimer() { await this.s.deleteAll(); }

  async changements(depuis) {
    const c = await this.s.get('compte'), l = await this.s.list({ prefix: 's:', start: 's:' + pad(depuis + 1), limit: PAGE });
    const cles = [...l.values()], items = cles.length ? [...(await this.s.get(cles)).values()] : [];
    const dernier = l.size ? +[...l.keys()].pop().slice(2) : c.seq;
    return { items, seq: dernier, fin: l.size < PAGE, total: c.seq };
  }
  async envoi(items) {
    const c = await this.s.get('compte');
    let acceptes = 0;
    for (const it of items) {
      const k = `i:${it.c}:${it.id}`, ancien = await this.s.get(k);
      if (ancien && ancien.maj >= it.maj) continue;
      if (ancien) await this.s.delete('s:' + pad(ancien.seq));
      const seq = ++c.seq;
      const nv = it.del ? { c: it.c, id: it.id, maj: it.maj, del: 1, seq } : { c: it.c, id: it.id, maj: it.maj, data: it.data, f: it.f || null, seq };
      await this.s.put(k, nv);
      await this.s.put('s:' + pad(seq), k);
      acceptes++;
    }
    await this.s.put('compte', c);
    return { acceptes, seq: c.seq };
  }
  async manquants(hs) {
    const out = [];
    for (const h of hs) if (!(await this.s.get('f:' + h))) out.push(h);
    return out;
  }
  async morceau(h, i, n, type, data) {
    await this.s.put(`m:${h}:${i}`, new Uint8Array(data));
    let ok = true;
    for (let j = 0; j < n && ok; j++) if (j !== i && !(await this.s.get(`m:${h}:${j}`))) ok = false;
    if (ok) await this.s.put('f:' + h, { n, type, t: Date.now() });
    return ok;
  }
  async fichier(h) { return (await this.s.get('f:' + h)) || null; }
  async lireMorceau(h, i) { return (await this.s.get(`m:${h}:${i}`)) || null; }
  async usage() {
    const c = await this.s.get('compte');
    let fichiers = 0, elements = 0;
    for (const v of (await this.s.list({ prefix: 'f:' })).values()) fichiers++;
    for (const v of (await this.s.list({ prefix: 'i:' })).values()) if (!v.del) elements++;
    return { nom: c.nom, cree: c.cree, elements, fichiers };
  }
}

function cors(req) {
  const o = req.headers.get('Origin');
  return { 'Access-Control-Allow-Origin': ORIGINES.includes(o) ? o : ORIGINES[0], 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}
const json = (req, code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { ...cors(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const NOM = /^[a-z0-9._-]{3,32}$/, HASH = /^[a-f0-9]{64}$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, o = req.headers.get('Origin');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (o && !ORIGINES.includes(o)) return json(req, 403, { erreur: 'Origine non autorisée.' });
    if (req.method === 'GET' && p === '/') return json(req, 200, { service: 'Synchronisation Boîte à outils musique', ok: true });
    const compte = nom => env.COMPTES.getByName('u:' + nom);

    if (req.method === 'POST' && (p === '/compte' || p === '/connexion')) {
      let b; try { b = await req.json(); } catch (e) { return json(req, 400, { erreur: 'Requête invalide.' }); }
      const nom = String(b.nom || '').trim().toLowerCase(), cle = String(b.cle || '');
      if (!NOM.test(nom)) return json(req, 400, { erreur: 'Le nom de compte doit faire 3 à 32 caractères : lettres sans accent, chiffres, point, tiret ou soulignement.' });
      if (!/^[A-Za-z0-9+/=]{40,100}$/.test(cle)) return json(req, 400, { erreur: 'Requête invalide.' });
      const r = p === '/compte' ? await compte(nom).creer(nom, cle) : await compte(nom).connexion(nom, cle);
      return r.jeton ? json(req, 200, { nom, jeton: r.jeton }) : json(req, r.code, { erreur: r.erreur });
    }

    // routes authentifiées
    const m = (req.headers.get('Authorization') || '').match(/^Bearer ([a-z0-9._-]{3,32})\.([a-f0-9]{48})$/);
    if (!m) return json(req, 401, { erreur: 'Connexion nécessaire.' });
    const st = compte(m[1]);
    if (!(await st.verifier(m[2]))) return json(req, 401, { erreur: 'Session expirée : reconnecte-toi.' });
    let x;
    if (req.method === 'GET' && p === '/changements') return json(req, 200, await st.changements(Math.max(0, +url.searchParams.get('depuis') || 0)));
    if (req.method === 'POST' && p === '/envoi') {
      const t = await req.text();
      if (t.length > 4e6) return json(req, 413, { erreur: 'Envoi trop gros.' });
      let b; try { b = JSON.parse(t); } catch (e) { return json(req, 400, { erreur: 'Requête invalide.' }); }
      const items = (Array.isArray(b.items) ? b.items : []).filter(it => it && COLLECTIONS.includes(it.c) && typeof it.id === 'string' && it.id.length <= 100 && Number.isFinite(it.maj) && JSON.stringify(it).length < 1.8e6);
      return json(req, 200, await st.envoi(items));
    }
    if (req.method === 'POST' && p === '/manquants') {
      const b = await req.json().catch(() => ({}));
      return json(req, 200, { manquants: await st.manquants((b.h || []).filter(h => HASH.test(h)).slice(0, 500)) });
    }
    if ((x = p.match(/^\/fichier\/([a-f0-9]{64})\/(\d+)$/))) {
      const i = +x[2];
      if (req.method === 'PUT') {
        const n = +url.searchParams.get('n') || 0, type = String(req.headers.get('X-Type') || '').slice(0, 100);
        if (!(n >= 1 && n <= 400 && i < n)) return json(req, 400, { erreur: 'Morceau invalide.' });
        const data = await req.arrayBuffer();
        if (!data.byteLength || data.byteLength > MORCEAU_MAX) return json(req, 413, { erreur: 'Morceau trop gros.' });
        return json(req, 200, { complet: await st.morceau(x[1], i, n, type, data) });
      }
      if (req.method === 'GET') {
        const f = await st.fichier(x[1]), d = f && (await st.lireMorceau(x[1], i));
        if (!d) return json(req, 404, { erreur: 'Fichier introuvable.' });
        return new Response(d, { headers: { ...cors(req), 'Content-Type': 'application/octet-stream', 'X-Type': f.type, 'X-Morceaux': String(f.n), 'Access-Control-Expose-Headers': 'X-Type, X-Morceaux', 'Cache-Control': 'private, max-age=31536000, immutable' } });
      }
    }
    if (req.method === 'GET' && p === '/compte') return json(req, 200, await st.usage());
    if (req.method === 'POST' && p === '/deconnexion') { await st.deconnexion(m[2]); return json(req, 200, { ok: true }); }
    if (req.method === 'DELETE' && p === '/compte') { await st.supprimer(); return json(req, 200, { ok: true }); }
    return json(req, 404, { erreur: 'Adresse inconnue.' });
  },
};
