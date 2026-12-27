const CACHE_NAME = 'faithwords-v85-expanded-collections';
const APP_SHELL = [
  './levels-extra-v41.js',
  './levels-extra-v56.js',
  './expanded-wheel-v56.css',
  './menu-v40.css',
  './wheel-feedback-v47.css',
  './journey-map-v48.css?v=84',
  './journey-map-v48.js?v=85',
  './motion-v51.js?v=52',
  './motion-v51.css?v=52',
  './landscapes-v39.js?v=85',
  './',
  './index.html',
  './styles.css?v=52',
  './enhancements.css?v=52',
  './progression-v3.css?v=52',
  './layout-v6.css',
  './audio-menu-v7.css?v=52',
  './hint-reward-v8.css?v=52',
  './hard-level-v9.css?v=52',
  './mix-animation-v11.css?v=52',
  './worlds-v12.css?v=52',
  './accessibility-v12.css?v=52',
  './interface-v13.css',
  './fullscreen-v15.css?v=52',
  './board-background-v17.css?v=72',
  './hud-row-v23.css?v=52',
  './hard-menu-v26.css?v=26',
  './scramble-v31.css?v=52',
  './experience-v32.css?v=52',
  './experience-utils-v32.css?v=52',
  './hud-v33.css?v=34',
  './audio-settings-v12.js',
  './harp-audio-v58.js?v=85',
  './longword-fanfare-v59.css?v=65',
  './rewards-v60.css?v=85',
  './night-theme-v64.css?v=67',
  './clear-level-v66.css',
  './menu-skins-v68.css',
  './completion-fit-v69.css?v=78',
  './header-v70.css',
  './grand-prize-v74.css',
  './about-faithwords-v75.css',
  './boardgame-style-v79.css',
  './level-navigation-v80.css?v=81',
  './grand-prize-certificate-v74.svg',
  './grand-prize-trophy-v74.svg',
  './reward-core-v60.js?v=85',
  './rewards-ui-v60.js?v=85',
  './levels-v12.js',
  './levels-tuning-v13.js',
  './levels-extra-v37.js?v=37',
  './level-quality-v32.js?v=32.1',
  './faithwords-config-v32.js?v=68',
  './lexicon-v32.js?v=32.1',
  './game-runtime-v3.js?v=81',
  './gesture-trace-v36.js?v=36',
  './kjv-passages-a-v78.js',
  './kjv-passages-b-v78.js',
  './kjv-passages-c-v78.js',
  './experience-v32.js?v=78',
  './game-v3.js',
  './hint-reward-v8.js?v=52',
  './word-feedback-v10.js?v=65',
  './mix-animation-v11.js?v=52',
  './board-pan-v13.js?v=72',
  './account-sync-v13.js?v=71',
  './hud-v33.js?v=35',
  './manifest.webmanifest',
  './icon.svg',
  './install-game-v42.js?v=70',
  './progress-migration-v46.js',
  './install-game-v42.css',
  './faithcraft-icon-192.png',
  './faithcraft-icon-512.svg',
  './faithcraft-icon-maskable.svg',
  './faithcraft-logo.jpg',
  './game-v3.js?build=faithwords-v52'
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
  if (url.pathname.startsWith('/sling/auth/') || url.pathname === '/sling/scripture') return;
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
