/* ptcg-v23 */
const CACHE = 'ptcg-arena-v23';
const CORE = ['./', './index.html', './manifest.json', './css/app.css?v=23', './js/firebase-config.js?v=23', './js/data.js?v=23', './js/fx.js?v=23', './js/engine.js?v=23', './js/net.js?v=23', './js/view.js?v=23', './data/cards_G.json?v=23'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request)));
});