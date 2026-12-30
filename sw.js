// Keeps the app working without a connection: network first, saved copy as fallback.
const CACHE = 'rampsheet-1';
const FILES = ['./', 'index.html', 'styles.css', 'icon.svg', 'manifest.webmanifest', 'samples/step-1.jpg', 'samples/step-2.jpg', 'samples/truth.json',
  'fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  ...['app', 'measure-ui', 'result-ui', 'dom', 'geometry', 'ramp', 'cuts', 'plan', 'draw', 'format', 'letter', 'share', 'i18n'].map((n) => `src/${n}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rampsheet-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
