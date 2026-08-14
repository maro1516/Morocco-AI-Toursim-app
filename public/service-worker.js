const CACHE_NAME = 'morocco-ai-tour-cache-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/index.tsx',
  '/App.tsx',
  '/constants.tsx',
  '/types.ts',
  '/services/apiService.ts',
  '/services/dataService.ts',
  '/services/storageService.ts',
  '/imageRegistry.ts',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,300..800;1,300..800&family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Great+Vibes&display=swap',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        STATIC_ASSETS.map((url) => {
          return fetch(url)
            .then((res) => {
              if (res.ok) {
                return cache.put(url, res);
              }
            })
            .catch((err) => {
              console.warn(`Pre-caching failed for URL: ${url}`, err);
            });
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Helper to generate a unique GET request cache key based on the request method and body parameters
async function getCacheKey(request) {
  if (request.method === 'POST') {
    try {
      const clonedReq = request.clone();
      const bodyText = await clonedReq.text();
      // Parse to ensure consistent order of properties
      let suffix = bodyText;
      try {
        const obj = JSON.parse(bodyText);
        suffix = JSON.stringify(obj);
      } catch (e) {}
      
      const u = new URL(request.url);
      u.searchParams.set('_post_body', suffix);
      return new Request(u.toString(), {
        method: 'GET',
        headers: request.headers
      });
    } catch (err) {
      console.error('Failed to parse POST body for caching:', err);
    }
  }
  return request;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip dev websocket or non-HTTP protocols
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // Check if Sahara offline simulation is active (passed via header or no internet)
  const isSimulatedOffline = request.headers.get('X-Sahara-Offline') === 'true';
  const isOffline = isSimulatedOffline || !navigator.onLine;

  // Handle API Requests
  if (url.pathname.includes('/api/')) {
    event.respondWith(
      (async () => {
        const cacheKey = await getCacheKey(request);
        
        // If offline, serve directly from cache
        if (isOffline) {
          const cachedResponse = await caches.match(cacheKey);
          if (cachedResponse) {
            console.log(`[ServiceWorker] Serving cached API: ${url.pathname}`);
            // Return cached response but clone it
            return cachedResponse.clone();
          }
          
          // Custom response if offline and not cached
          return new Response(
            JSON.stringify({ 
              error: "Off-grid Sahara region. Make sure to generate and save your roadmap and city guide while online in major cities before venturing into remote deserts.",
              isSaharaOfflineError: true
            }),
            { 
              status: 503, 
              headers: { 'Content-Type': 'application/json' } 
            }
          );
        }

        // Online mode: fetch from network and dynamically cache
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            // Clone because we consume the body when putting it into cache and responding
            cache.put(cacheKey, response.clone());
          }
          return response;
        } catch (networkError) {
          // Network failed unexpectedly, fallback to cache if available
          const cachedResponse = await caches.match(cacheKey);
          if (cachedResponse) {
            console.log(`[ServiceWorker] Network error fallback to cache for: ${url.pathname}`);
            return cachedResponse.clone();
          }
          throw networkError;
        }
      })()
    );
    return;
  }

  // Handle Static Asset Requests (CSS, JS, Fonts, Images, Leaflet, etc.)
  event.respondWith(
    (async () => {
      // If offline, serve static resources Cache-First
      if (isOffline) {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
          return cachedResponse;
        }
      }

      // Default Stale-While-Revalidate pattern for static assets to ensure offline readiness
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(request);

      const fetchPromise = fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.ok) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      }).catch((err) => {
        if (cachedResponse) return cachedResponse;
        throw err;
      });

      return cachedResponse || fetchPromise;
    })()
  );
});
