const CACHE_NAME = 'scripture-sticks-v8';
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
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS.map(a => new Request(a, { cache: 'no-store' }))))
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

function putInCache(request, response) {
  const copy = response.clone();
  return caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
}

// Network-first: fresh content when online, cached copy when offline
function networkFirst(request, isNavigation) {
  // Bypass the browser HTTP cache (GitHub Pages sends max-age=600) so "network" means the network
  const opts = isNavigation ? { cache: 'no-store' } : { cache: 'no-store', credentials: 'same-origin' };
  const fresh = isNavigation ? new Request(request.url, opts) : new Request(request, opts);
  return fetch(fresh).then(response => {
    if (response && response.ok) {
      const update = putInCache(request, response);
      return update.then(() => response, () => response);
    }
    return response;
  }).catch(() =>
    caches.match(request).then(cached => {
      if (cached) return cached;
      if (isNavigation) return caches.match('/cosmic/index.html');
      return Response.error();
    })
  );
}

// Cache-first: static icons and manifest
function cacheFirst(request) {
  return caches.match(request).then(cached => {
    if (cached) return cached;
    return fetch(request).then(response => {
      if (response && response.ok) {
        const update = putInCache(request, response);
        return update.then(() => response, () => response);
      }
      return response;
    });
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  const isNavigation = request.mode === 'navigate';
  const isHtml = path === '/cosmic/' || path === '/cosmic/index.html';
  const isData = path.startsWith('/cosmic/data/') && path.endsWith('.json');
  const isStatic = path === '/cosmic/manifest.json' || /^\/cosmic\/icon-[^/]+\.png$/.test(path);

  if (isNavigation || isHtml || isData) {
    event.respondWith(networkFirst(request, isNavigation));
  } else if (isStatic) {
    event.respondWith(cacheFirst(request));
  }
});
