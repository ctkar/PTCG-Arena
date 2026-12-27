/* ptcg-v17 */
const CACHE = 'ptcg-arena-v17';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css?v=17',
  './js/firebase-config.js?v=17',
  './js/data.js?v=17',
  './js/fx.js?v=17',
  './js/engine.js?v=17',
  './js/net.js?v=17',
  './js/view.js?v=17',
  './data/cards_G.json?v=17'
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