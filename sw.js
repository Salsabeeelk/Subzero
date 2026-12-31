
const scope = self.registration.scope;
const prefix = 'subzero-offline-' + encodeURIComponent(scope) + '-';
const cacheName = prefix + '3585ee19198f';
const files = ["index.html","manifest.webmanifest","icon-192.png","icon-512.png","subzero-mark.svg","favicon.svg","assets/index-CzclUXEy.css","assets/index-nHGF6Qmi.js"].map(file => new URL(file, scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => response.ok ? response : caches.match(new URL('index.html', scope).href, {cacheName}).then(cached => cached || response)).catch(() => caches.match(new URL('index.html', scope).href, {cacheName})));
  } else if (files.includes(request.url)) {
    event.respondWith(caches.match(request, {cacheName}).then(cached => cached || fetch(request)));
  }
});