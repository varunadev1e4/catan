/* Settle & Roll — service worker (offline support)
 * Strategy: network first, so players always get the newest version when online;
 * the saved copy is used only when there is no internet.
 * Change VERSION whenever you upload a new version.
 */
const VERSION = 'settle-roll-v11';
const FILES = [
  './',
  'index.html',
  'config.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'vendor/supabase.js',
  'vendor/qrcode.js',
  'css/base.css',
  'css/components.css',
  'css/header.css',
  'css/overlays.css',
  'css/play.css',
  'js/util.js',
  'js/state.js',
  'js/sound.js',
  'js/dice.js',
  'js/turns.js',
  'js/overlay.js',
  'js/score.js',
  'js/awards.js',
  'js/render.js',
  'js/events.js',
  'js/board.js',
  'js/share.js',
  'js/online.js',
  'js/main.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase and fonts go straight to the network

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then(hit => hit || caches.match('index.html'))),
  );
});
