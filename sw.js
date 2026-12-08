/* Offline web game. Native iOS uses bundled files and never registers this worker. */
const SCOPE_PATH = new URL('./', self.location.href).pathname;
const CACHE_PREFIX = `skiretro91:${SCOPE_PATH}:`;
const CACHE = `${CACHE_PREFIX}resort-ux-1`;
const INDEX = new URL('./index.html', self.location.href).href;
const FILES = ['./index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
  // An already open game finishes before the new worker takes control.
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => (key.startsWith(CACHE_PREFIX) && key !== CACHE) ||
      (SCOPE_PATH === '/skiretro91/' && key.startsWith('skiretro91-')))
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;
  if (event.request.mode === 'navigate') {
    // A QA page must never replace the offline game or be answered with its HTML.
    if (url.pathname !== SCOPE_PATH && url.pathname !== `${SCOPE_PATH}index.html`) return;
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(INDEX, copy)));
      }
      if (!response.ok) return caches.match(INDEX).then(cached => cached || response);
      return response;
    }).catch(() => caches.match(INDEX)));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
