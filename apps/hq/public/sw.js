// Offline shell for the mingdom dashboard. Plain JS, served as-is from the site root.
// Sign-in (/auth) and GitHub data (/api) always go straight to the network and are never cached,
// so nothing private is stored on the phone.
const CACHE = 'mingdom-hq-v1';
const SHELL = [
  '/',
  '/theme-boot.js',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;

  // Pages: newest from the network, the saved shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/', copy));
          }
          return res;
        })
        .catch(() => caches.open(CACHE).then((cache) => cache.match('/'))),
    );
    return;
  }

  // Built files carry a content hash in their name, so a cached copy never goes stale.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(url.pathname).then(
          (hit) =>
            hit ||
            fetch(request).then((res) => {
              if (res.ok) cache.put(url.pathname, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // Icons and manifest: network first, cache when offline.
  event.respondWith(
    fetch(request).catch(() => caches.open(CACHE).then((cache) => cache.match(url.pathname))),
  );
});
