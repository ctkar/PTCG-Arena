/* ptcg-v66 — Single-Source Version Controller */
const APP_VER = '66';
const CACHE = 'ptcg-arena-v' + APP_VER;
const VQ = '?v=' + APP_VER;
const CORE = [
  './', './index.html', './manifest.json',
  './css/app.css' + VQ, './css/arena3d.css' + VQ,
  './js/firebase-config.js' + VQ, './js/tags.js' + VQ, './js/data.js' + VQ,
  './js/fx.js' + VQ, './js/engine.js' + VQ, './js/net.js' + VQ,
  './js/arena3d.js' + VQ, './js/view.js' + VQ, './data/shards.json' + VQ, './data/cards_G.json' + VQ
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
