// sw.js — the service worker of the installed app (PWA): Davos also starts without a network once it has been
// visited. Registered by play.html (the game) everywhere except on the development server (localhost / 127.0.0.1).
// - The site's own files: network first (a deploy is seen at once; the browser's HTTP cache still answers unchanged
//   files with 304s), the cached copy when offline. Every successful GET is kept, so whatever was streamed in on a
//   visit (terrain, imagery, buildings near the route) is there the next time.
// - moving.html (js/moving.js) comes with a header that puts it into a browser process of its own: the game's page before
//   it goes with its whole memory, and the next one starts from nothing.
// - three.js from jsDelivr is pinned to a commit and never changes: cache first.
const CACHE = 'slopdavos-v1';
const CDN = 'https://cdn.jsdelivr.net/';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function keep(request, response) {
  if (response.ok && response.status === 200 && response.type !== 'opaque') {
    // A full or unavailable offline cache must not turn a successful download
    // into a stale module (or a failed import on the first visit).
    try {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    } catch { /* The network response is still usable. */ }
  }
  return response;
}

// GitHub Pages sets no headers, a service worker may
function alone(response) {
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.href.startsWith(CDN)) {
    event.respondWith(caches.match(request).catch(() => null).then((hit) => hit || fetch(request).then((r) => keep(request, r))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // (the end of the login, its URL carries a one-time code: never kept)
  if (url.pathname.startsWith(new URL('auth/', self.registration.scope).pathname)) return;
  const answer = fetch(request).then((r) => keep(request, r)).catch(async () => {
    const hit = await caches.match(request, { ignoreSearch: request.mode === 'navigate' });
    return hit || Response.error();
  });
  const moving = request.mode === 'navigate' && url.pathname.endsWith('/moving.html');
  event.respondWith(moving ? answer.then((r) => (r.ok && !r.redirected ? alone(r) : r)) : answer);
});
