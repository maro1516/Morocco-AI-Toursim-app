// Offline support: the app shell and built assets are cached so the app opens
// without a connection (bundled Morocco guide, maps already viewed). Data and
// AI requests (Supabase, other origins) are never cached: they are personal.
const VERSION = 'v5';
const SHELL_CACHE = `shell-${VERSION}`;
const TILE_CACHE = `tiles-${VERSION}`;
const MAX_TILES = 600;
const TILE_HOST = /(^|\.)basemaps\.cartocdn\.com$/;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Save the shell, icons and every built asset so the whole app (including
  // Sahara mode) opens with no connection after one visit.
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Not '/index.html': the host answers it with a redirect to '/', and a redirected
    // response cannot be shown for a page (MSJ-179).
    await cache.addAll(['/', '/sahara', '/manifest.webmanifest', '/icon-192.png', '/icon.svg']);
    try {
      const files = await (await fetch('/precache-manifest.json', { cache: 'no-store' })).json();
      await cache.addAll(files);
    } catch (e) { /* assets are still cached as they are used */ }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL_CACHE, TILE_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** A cached response that followed a redirect cannot answer a navigation: copy it as a plain 200. */
async function unredirect(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function trimTiles() {
  const cache = await caches.open(TILE_CACHE);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_TILES)).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Map tiles: cache-first, bounded.
  if (TILE_HOST.test(url.hostname)) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone()).then(trimTiles);
        return res;
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin) return; // Supabase, AI, images: straight to the network.

  // Page navigations: network first; offline, the same page if it was saved, else the app shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => {
          const hit = (await caches.match(url.pathname, { ignoreVary: true })) || (await caches.match('/', { ignoreVary: true }));
          return hit ? unredirect(hit) : Response.error();
        }),
    );
    return;
  }

  // Hashed build assets never change: cache-first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      // ignoreVary: module scripts carry an Origin header that the precache request did not.
      caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request).then((res) => {
        if (res.ok) caches.open(SHELL_CACHE).then((cache) => cache.put(request, res.clone()));
        return res;
      })),
    );
  }
});
