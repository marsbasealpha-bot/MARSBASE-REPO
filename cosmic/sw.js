const CACHE_NAME = 'scripture-sticks-v5';
const ASSETS = [
  '/cosmic/',
  '/cosmic/index.html',
  '/cosmic/manifest.json',
  '/cosmic/icon-192.png',
  '/cosmic/icon-512.png',
  '/cosmic/data/en.json',
  '/cosmic/data/th.json',
  '/cosmic/data/zh.json',
  '/cosmic/data/id.json',
  '/cosmic/data/islamic.json'
];

// Install: pre-cache all assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Activate: clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: cache-first strategy for offline support (data/*.json included)
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.ok && new URL(event.request.url).pathname.startsWith('/cosmic/data/')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match('/cosmic/index.html'));
    })
  );
});
