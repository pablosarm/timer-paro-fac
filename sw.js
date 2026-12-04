/* Timer de paro · FAC — funciona sin conexión.
   La página se pide primero a la red (para recibir actualizaciones) y, si no hay conexión, sale de la caché. */
const CACHE = 'fac-paro-v5';
const ASSETS = ['./', './index.html', './manifest.json', './assets/icon.svg', './assets/icon-180.png',
  './assets/icon-192.png', './assets/icon-512.png', './assets/logo-fac.webp', './assets/logo-salud-digital.png', './assets/qr-instalar.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
    const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); return r;
  })));
});
