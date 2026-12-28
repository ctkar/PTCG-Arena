/* ptcg-v44 */
const CACHE = 'ptcg-arena-v44';
const CORE = ['./', './index.html', './manifest.json', './css/app.css?v=44', './css/arena3d.css?v=44', './js/firebase-config.js?v=44', './js/tags.js?v=44', './js/data.js?v=44', './js/fx.js?v=44', './js/engine.js?v=44', './js/net.js?v=44', './js/arena3d.js?v=44', './js/view.js?v=44', './data/cards_G.json?v=44'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
