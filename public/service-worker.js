// Offline support: the app shell and built assets are cached so the app opens
// without a connection (bundled Morocco guide, maps already viewed). Data and
// AI requests (Supabase, other origins) are never cached: they are personal.
// VERSION is rewritten on every build (scripts/prerender.mjs), so each release gets a fresh shell cache.
const VERSION = 'v5';
const SHELL_CACHE = `shell-${VERSION}`;
// Map tiles do not change with the app: one cache kept across releases (MSJ-492), so a new
// release does not throw away the tiles a traveller already downloaded.
const TILE_CACHE = 'tiles-v1';
const MAX_TILES = 600;
// Pages saved for offline use, besides the shell ('/', '/sahara'): the most recent ones only.
const MAX_PAGES = 40;
const PINNED = ['/', '/sahara'];
// CARTO with a key, or the OpenStreetMap fallback (MSJ-505).
const TILE_HOST = /(^|\.)basemaps\.cartocdn\.com$|^tile\.openstreetmap\.org$/;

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
      // Hashed files never change: copy the ones the previous release already saved instead of
      // downloading them again (MSJ-492). Only new or changed chunks go to the network.
      const missing = [];
      await Promise.all(files.map(async (file) => {
        const saved = await caches.match(file, { ignoreVary: true });
        if (saved) await cache.put(file, saved);
        else missing.push(file);
      }));
      await cache.addAll(missing);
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

/** Deletes the oldest entries of a cache beyond `max` (keys come back oldest first). */
async function trim(cacheName, max, keep = () => false) {
  const cache = await caches.open(cacheName);
  const keys = (await cache.keys()).filter((k) => !keep(k));
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

const trimTiles = () => trim(TILE_CACHE, MAX_TILES);
const isPage = (req) => {
  const { pathname } = new URL(req.url);
  return !PINNED.includes(pathname) && !pathname.startsWith('/assets/') && !/\.[a-z0-9]+$/i.test(pathname);
};
const trimPages = () => trim(SHELL_CACHE, MAX_PAGES, (req) => !isPage(req));

// A map pan loads dozens of tiles at once: trim once per burst, not once per tile (each trim
// lists the whole cache), and keep the worker alive until the trim has run.
const pending = {};
function soon(name, job) {
  pending[name] ??= new Promise((resolve) => setTimeout(resolve, 1000)).then(job).finally(() => { delete pending[name]; });
  return pending[name];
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
        if (res.ok) event.waitUntil(cache.put(request, res.clone()).then(() => soon('tiles', trimTiles)));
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
            event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.put(url.pathname, copy)).then(() => soon('pages', trimPages)));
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
