const cacheName = 'content-calendar';
const shell = ['./','./index.html','./styles.css','./app.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell))));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const data = url.pathname.endsWith('/data/status.json');
  if (!data && !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(request).then(async response => {
    if (response.ok) (await caches.open(cacheName)).put(request, response.clone()).catch(() => {});
    return response;
  }).catch(async () => (await caches.match(request)) || (request.mode === 'navigate' && await caches.match('./')) || Response.error()));
});
