/* SecureDoc Móvil · Service Worker (Fase 1)
   Cachea la cáscara del lanzador y la última configuración pública.
   No cachea Firestore, Authentication ni datos de usuario. */
'use strict';

const CACHE = 'sd-movil-v18';
const SHELL = [
  './',
  './index.html',
  './movil.css',
  './movil.js',
  './theme.js',
  './support.css',
  '../js/community.js',
  '../js/vendor/html2canvas.min.js',
  '../favicon.ico',
  '../js/crypto.js',
  '../js/github.js',
  '../js/user-firebase.js',
  '../js/connections.js',
  '../js/app-runner.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  '../js/firebase-config.js',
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
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('sd-movil-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function isCacheable(response) {
  return response && response.ok && (response.type === 'basic' || response.type === 'cors');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const firebaseScript = url.hostname === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') === 0;
  const config = sameOrigin && url.pathname.endsWith('/js/firebase-config.js');

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./'))),
    );
    return;
  }

  if (!sameOrigin && !firebaseScript) return;

  if (firebaseScript || config) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  if (sameOrigin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (isCacheable(response)) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
