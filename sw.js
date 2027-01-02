// Offline play: the first visit keeps every file of the game on this device, so after that it
// loads and plays with no internet. tools/bump.sh writes the version and the file list below.
// Nothing here tracks anyone: it only stores the game's own files.
const PREFIX = 'octopi-v';
const V = PREFIX + '1798899263';
const FILES = ['./', 'fonts/baloo2-latin-ext.woff2','fonts/baloo2-latin.woff2','fonts/baloo2.css','icon.svg','index.html','js/game.js','js/juice.js','js/levels.js','js/look.js','js/net.js','js/pads.js','js/physics.js','js/quirks.js','js/race.js','js/sound.js','js/squidge.js','js/tilt.js','manifest.webmanifest','phone.html','textures/ice.jpg','textures/kelp.jpg','textures/kelp_patch.jpg','textures/planks.jpg','textures/raft.jpg','textures/reef.jpg','textures/sand.jpg','textures/seabed.jpg','textures/shell_house.jpg','textures/wall.jpg','textures/wall_kelp.jpg','textures/wall_pier.jpg','textures/wall_wreck.jpg','textures/whirlpool.jpg','textures/wreck.jpg','vendor/qrcode.js','vendor/three.module.min.js'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// drop older copies of the game, but leave any other storage (saved map data) alone
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const offline = (req) => caches.open(V).then(c => c.match(req, { ignoreSearch: true }));
const keep = (key, r) => { if (r && r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(V).then(c => c.put(key, copy)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (u.searchParams.has('v') || /\/(vendor|fonts|textures)\//.test(u.pathname)) {
    // versioned code, libraries, fonts and pictures never change under the same name: use the kept copy
    e.respondWith(caches.open(V).then(c => c.match(req)).then(hit => hit || fetch(req).then(r => keep(req, r)).catch(() => offline(req))));
    return;
  }
  // pages and the app manifest: try the network for the newest version, fall back to the kept copy
  // after 4 seconds on a weak signal, or at once with no internet
  const key = u.origin + u.pathname;
  e.respondWith(new Promise(done => {
    let settled = false; const finish = r => { if (!settled && r) { settled = true; done(r); } };
    const slow = setTimeout(() => offline(req).then(finish), 4000);
    fetch(req, { cache: 'no-cache' }).then(r => { clearTimeout(slow); finish(keep(key, r)); })
      .catch(() => { clearTimeout(slow); offline(req).then(r => { if (r) finish(r); else if (!settled) { settled = true; done(Response.error()); } }); });
  }));
});
