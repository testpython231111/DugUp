// Dug Up service worker (Spec 34): lets the installed game start without a network.
// Network first, always: online players get every deploy at once, exactly as without a service worker, and the
// copy in the cache is only used when the network fails. Only the game's own files are cached; Vercel Analytics
// (/_vercel/) and other sites are left alone. Bump CACHE to throw away old copies when the file list changes.
'use strict';
const CACHE = 'dugup-v1';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/data/prompts.js', 'js/data/rarity.js', 'js/data/summaries.js',
  'fonts/pixelify-sans-latin.woff2', 'fonts/pixelify-sans-latin-ext.woff2', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'manifest.webmanifest'];

self.addEventListener('install', e => {
  // a file that fails to load is skipped, so one missing file never stops the install
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.indexOf('dugup-') === 0 && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.indexOf('/_vercel/') === 0) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && res.type === 'basic'){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, {ignoreSearch: true}).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
    .then(hit => hit || Response.error())));
});
