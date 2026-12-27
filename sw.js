// Newest version when online, saved copy when offline.
const CACHE = 'curtain-call';
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(['./', 'src/style.css', 'src/app.js', 'src/engine.js', 'src/art.js', 'assets/limelight.woff2', 'assets/nunito-sans.woff2', 'puzzles/index.json']);
  const list = await (await cache.match('puzzles/index.json')).json();
  await cache.addAll(list.map(x => `puzzles/${x.id}.json`));
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try { const r = await fetch(e.request); if (r.ok) cache.put(e.request, r.clone()); return r; }
    catch { return (await cache.match(e.request)) || Response.error(); }
  })());
});
