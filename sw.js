/* Service worker : fonctionnement hors connexion + réception des partitions partagées */
const VERSION = 'musique-v10';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './entrainement.js', './liseuse.js', './compte.js', './theorie.js'];
const LIBS = ['./vendor/pdfjs/pdf.min.mjs', './vendor/pdfjs/pdf.worker.min.mjs', './vendor/osmd/opensheetmusicdisplay.min.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    await c.addAll(LIBS).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/partage')) {
    e.respondWith(receiveShare(req));
    return;
  }
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') e.respondWith(networkFirst(req));
    else if (url.pathname.includes('/vendor/')) e.respondWith(cacheFirst(req));
    else e.respondWith(staleWhileRevalidate(req));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req));
  }
});

async function networkFirst(req) {
  const c = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) c.put('./index.html', res.clone());
    return res;
  } catch (err) {
    return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
  }
}

async function cacheFirst(req) {
  const c = await caches.open(VERSION);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const c = await caches.open(VERSION);
  const hit = await c.match(req);
  const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}

/* Partage depuis une autre app (Android) : les fichiers sont rangés dans la bibliothèque */
function kindOf(name, type) {
  const n = (name || '').toLowerCase(), t = type || '';
  if (t === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (t.startsWith('image/') || /\.(jpe?g|png|gif|webp|bmp|avif)$/.test(n)) return 'image';
  if (n.endsWith('.mxl') || t === 'application/vnd.recordare.musicxml') return 'mxl';
  if (/\.(musicxml|xml)$/.test(n) || t.includes('musicxml')) return 'xml';
  return null;
}
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('musique', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('partitions', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function receiveShare(req) {
  let n = 0;
  try {
    const fd = await req.formData();
    const files = fd.getAll('partitions').filter(f => f && typeof f === 'object' && f.size);
    const db = await openDB();
    for (const f of files) {
      const kind = kindOf(f.name, f.type);
      if (!kind) continue;
      const blob = new Blob([await f.arrayBuffer()], { type: f.type });
      await new Promise((res, rej) => {
        const t = db.transaction('partitions', 'readwrite');
        t.objectStore('partitions').put({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
          name: (f.name || 'Partition').replace(/\.[^.]+$/, '').replace(/_+/g, ' '),
          inst: 'Autre', kind, blob, size: blob.size, added: Date.now(), page: 1, rot: 0, tr: 0, thumb: null
        });
        t.oncomplete = res; t.onerror = () => rej(t.error);
      });
      n++;
    }
  } catch (err) { /* on redirige quand même vers la bibliothèque */ }
  return Response.redirect(new URL('./?partage=' + n + '#partitions', self.registration.scope).href, 303);
}
