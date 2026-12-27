/* ptcg-v18 */
const CACHE = 'ptcg-arena-v18';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css?v=18',
  './js/firebase-config.js?v=18',
  './js/data.js?v=18',
  './js/fx.js?v=18',
  './js/engine.js?v=18',
  './js/net.js?v=18',
  './js/view.js?v=18',
  './data/cards_G.json?v=18'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, cp));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});