const CACHE_NAME = 'faithwords-v51-motion-swipe';
const APP_SHELL = [
  './levels-extra-v41.js',
  './menu-v40.css',
  './wheel-feedback-v47.css',
  './journey-map-v48.css',
  './journey-map-v48.js?v=51',
  './motion-v51.js',
  './motion-v51.css',
  './landscapes-v39.js',
  './',
  './index.html',
  './styles.css',
  './enhancements.css',
  './progression-v3.css',
  './layout-v6.css',
  './audio-menu-v7.css',
  './hint-reward-v8.css',
  './hard-level-v9.css',
  './mix-animation-v11.css',
  './worlds-v12.css',
  './accessibility-v12.css',
  './interface-v13.css',
  './fullscreen-v15.css',
  './board-background-v17.css?v=34',
  './hud-row-v23.css?v=29',
  './hard-menu-v26.css?v=26',
  './scramble-v31.css?v=35',
  './experience-v32.css?v=32',
  './experience-utils-v32.css?v=32',
  './hud-v33.css?v=34',
  './audio-settings-v12.js',
  './levels-v12.js',
  './levels-tuning-v13.js',
  './levels-extra-v37.js?v=37',
  './level-quality-v32.js?v=32.1',
  './faithwords-config-v32.js?v=41',
  './lexicon-v32.js?v=32.1',
  './game-runtime-v3.js?v=48',
  './gesture-trace-v36.js?v=36',
  './experience-v32.js?v=48',
  './game-v3.js',
  './hint-reward-v8.js',
  './word-feedback-v10.js',
  './mix-animation-v11.js?v=35',
  './board-pan-v13.js?v=30',
  './account-sync-v13.js?v=50',
  './hud-v33.js?v=35',
  './manifest.webmanifest',
  './icon.svg',
  './install-game-v42.js?v=46',
  './progress-migration-v46.js',
  './install-game-v42.css',
  './faithcraft-icon-192.png',
  './faithcraft-icon-512.svg',
  './faithcraft-icon-maskable.svg',
  './faithcraft-logo.jpg',
  './game-v3.js?build=faithwords-v32'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('faithwords-') && key !== CACHE_NAME).map(key => caches.delete(key))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  // Auth endpoints are never cached, even on a navigation request.
  if (url.pathname.startsWith('/sling/auth/')) return;
  // Never put private OAuth or Google Drive responses in the game cache.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope) || event.request.headers.has('Authorization')) return;
  event.respondWith(
    fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {}));
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
      return Response.error();
    })
  );
});
