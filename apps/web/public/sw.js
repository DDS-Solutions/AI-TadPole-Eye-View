// GEV v2 PWA Service Worker (PLAN.md §10 Phase 2 & ADR-0025)
const CACHE_NAME = 'gev-v2-shell-v2';
const PRECACHE_URLS = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
        );
      })
      .then(() => {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests and skip live API/ops proxies
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/ops/') ||
    url.pathname === '/mcp' ||
    url.pathname.startsWith('/mcp/') ||
    url.pathname.startsWith('/@vite/') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/@id/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    // Let dynamic API/MCP traffic and Vite dev module paths bypass service worker cache
    return;
  }

  const isCodeAsset =
    event.request.destination === 'script' || event.request.destination === 'style';

  const isSafeToCache = (res) => {
    if (!res || res.status !== 200 || res.type !== 'basic') return false;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (isCodeAsset && contentType.includes('text/html')) return false;
    return true;
  };

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse && isSafeToCache(cachedResponse)) {
        // Return cached shell asset and revalidate in background
        fetch(event.request)
          .then((networkResponse) => {
            if (isSafeToCache(networkResponse)) {
              caches
                .open(CACHE_NAME)
                .then((cache) => {
                  return cache.put(event.request, networkResponse);
                })
                .catch(() => {});
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request).then((response) => {
        if (!isSafeToCache(response)) {
          return response;
        }

        const responseToCache = response.clone();
        caches
          .open(CACHE_NAME)
          .then((cache) => {
            return cache.put(event.request, responseToCache);
          })
          .catch(() => {});

        return response;
      });
    })
  );
});
