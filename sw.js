// Offline play: keeps the game's own files so it runs with no internet once installed.
// Phone pairing still needs internet (the relay), so it is not cached here.
const V = 'octopi-v1798482274';
const FILES = ['./', 'index.html', 'phone.html', 'manifest.webmanifest', 'icon.svg', 'js/game.js', 'js/levels.js', 'js/physics.js', 'js/squidge.js', 'js/tilt.js', 'js/net.js', 'vendor/three.module.min.js', 'vendor/qrcode.js', 'textures/sand.jpg', 'textures/planks.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first so updates show at once, cache when offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
