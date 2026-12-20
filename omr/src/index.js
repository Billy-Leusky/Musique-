// Service de reconnaissance de partitions pour la Boîte à outils musique.
// Le Worker reçoit un PDF ou une image (POST /convertir), le transmet à un conteneur Audiveris
// et renvoie la partition en MusicXML compressé (.mxl).
import { DurableObject } from 'cloudflare:workers';

const INSTANCES = 2;
const INACTIVITE_MS = 3 * 60 * 1000;
const ORIGINES = ['https://billy-leusky.github.io', 'http://localhost:8123', 'http://127.0.0.1:8123'];
const MAX = 40 * 1024 * 1024;

export class Audiveris extends DurableObject {
  starting;

  constructor(ctx, env) {
    super(ctx, env);
    const c = ctx.container;
    if (c.running) void ctx.blockConcurrencyWhile(() => c.setInactivityTimeout(INACTIVITE_MS));
  }

  async fetch(request) {
    this.starting ??= this.demarrer().finally(() => { this.starting = undefined; });
    await this.starting;
    const url = new URL(request.url);
    url.protocol = 'http:';
    url.host = 'conteneur';
    const req = new Request(url, request);
    req.headers.delete('host');
    return this.ctx.container.getTcpPort(8080).fetch(req);
  }

  async demarrer() {
    const c = this.ctx.container;
    if (!c.running) {
      c.start({
        image: c.images.base,
        instance: { vcpu: 1, memoryMib: 3072, diskMb: 4000 },
        enableInternet: false,
      });
    }
    await c.setInactivityTimeout(INACTIVITE_MS);
    const port = c.getTcpPort(8080);
    let derniere;
    for (let i = 0; i < 300; i++) {
      try {
        const r = await port.fetch('http://conteneur/sante', { signal: AbortSignal.timeout(1000) });
        await r.body?.cancel();
        if (r.ok) return;
        throw new Error('sante ' + r.status);
      } catch (e) {
        derniere = e;
        await scheduler.wait(300);
      }
    }
    throw new Error('Le conteneur ne répond pas', { cause: derniere });
  }
}

function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINES.includes(o) ? o : ORIGINES[0],
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'X-Pages',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
const json = (req, code, obj) =>
  new Response(JSON.stringify(obj), { status: code, headers: { ...cors(req), 'Content-Type': 'application/json; charset=utf-8' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (req.method === 'GET' && url.pathname === '/') return json(req, 200, { service: 'Reconnaissance de partitions (Audiveris)', ok: true });
    if (req.method !== 'POST' || url.pathname !== '/convertir') return json(req, 404, { erreur: 'Adresse inconnue.' });
    const o = req.headers.get('Origin');
    if (o && !ORIGINES.includes(o)) return json(req, 403, { erreur: 'Origine non autorisée.' });
    if (+(req.headers.get('Content-Length') || 0) > MAX) return json(req, 413, { erreur: 'Fichier trop gros (40 Mo max).' });
    const body = await req.arrayBuffer();
    if (!body.byteLength || body.byteLength > MAX) return json(req, 413, { erreur: 'Fichier vide ou trop gros (40 Mo max).' });
    try {
      const stub = env.AUDIVERIS.getByName('instance-' + Math.floor(Math.random() * INSTANCES));
      const r = await stub.fetch(new Request('http://conteneur/convertir', { method: 'POST', body }));
      const h = new Headers(r.headers);
      for (const [k, v] of Object.entries(cors(req))) h.set(k, v);
      return new Response(r.body, { status: r.status, headers: h });
    } catch (e) {
      console.error(e);
      return json(req, 503, { erreur: 'Le service de conversion démarre ou est indisponible. Réessaie dans une minute.' });
    }
  },
};
