/* ptcg-v33 */
const CACHE = 'ptcg-arena-v33';
const CORE = ['./', './index.html', './manifest.json', './css/app.css?v=33', './js/firebase-config.js?v=33', './js/data.js?v=33', './js/fx.js?v=33', './js/engine.js?v=33', './js/net.js?v=33', './js/view.js?v=33', './data/cards_G.json?v=33'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request)));
});