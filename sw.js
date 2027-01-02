/* ptcg-v144 */
const APP_VER = '144';
const VQ = '?v=' + APP_VER;
const CACHE = 'ptcg-arena-v' + APP_VER;
const ART_CACHE = 'ptcg-art-v1';
const SFX_CACHE = 'ptcg-sfx-v1';
const ART_MAX = 200;
const ART_HOSTS = ['assets.tcgdex.net', 'raw.githubusercontent.com', 'images.pokemontcg.io'];
const CORE = [
  './', './index.html', './manifest.json',
  './css/app.css' + VQ, './css/arena3d.css' + VQ,
  './js/firebase-config.js' + VQ, './js/tags.js' + VQ, './js/bus.js' + VQ, './js/data.js' + VQ,
  './js/fx.js' + VQ, './js/engine.js' + VQ, './js/net.js' + VQ,
  './js/hand-bridge.js' + VQ, './js/card-motion.js',
  './js/deck-meta.js' + VQ, './js/social.js' + VQ, './js/arena3d.js' + VQ, './js/fsm.js' + VQ, './js/board-theme.js' + VQ, './js/effects.js' + VQ, './js/mobile-shell.js' + VQ, './js/touch-track.js' + VQ, './js/pvp-perms.js' + VQ, './js/view.js' + VQ, './data/shards.json' + VQ, './data/cards_H.json' + VQ, './data/cards_G.json' + VQ
].map(p => p.replace(/\?v=\d+/g, '?v=' + APP_VER));
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== ART_CACHE && k !== SFX_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  let u; try { u = new URL(e.request.url); } catch { return; }
  if (u.origin === location.origin && u.pathname.includes('/assets/sfx/') && u.pathname.endsWith('.mp3')) {
    const sfxKey = u.origin + u.pathname;
    e.respondWith(caches.open(SFX_CACHE).then(c => c.match(sfxKey).then(m => m || fetch(e.request).then(r => {
      if (r && r.ok) c.put(sfxKey, r.clone());
      return r;
    }))));
    return;
  }
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => {
      if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request).then(m => m || Response.error())));
    return;
  }
  if (ART_HOSTS.includes(u.hostname) && /\.(webp|png|jpe?g)$/i.test(u.pathname)) {
    e.respondWith(caches.open(ART_CACHE).then(async c => {
      const key = u.href;
      const hit = await c.match(key);
      if (hit) return hit;
      const req = new Request(key, { mode: 'cors', credentials: 'omit' });
      const r = await fetch(req);
      if (r && r.ok && r.type !== 'opaque') {
        await c.put(key, r.clone());
        const ks = await c.keys();
        if (ks.length > ART_MAX) await Promise.all(ks.slice(0, ks.length - ART_MAX).map(k => c.delete(k)));
      }
      return r;
    }).catch(() => caches.open(ART_CACHE).then(c => c.match(u.href)).then(m => m || Response.error())));
  }
});
