/* ptcg-v41 */
const CACHE = 'ptcg-arena-v41';
const CORE = ['./', './index.html', './manifest.json', './css/app.css?v=41', './css/arena3d.css?v=41', './js/firebase-config.js?v=41', './js/data.js?v=41', './js/fx.js?v=41', './js/engine.js?v=41', './js/net.js?v=41', './js/arena3d.js?v=41', './js/view.js?v=41', './data/cards_G.json?v=41'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
