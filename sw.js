/* Timer de paro · FAC — funciona sin conexión.
   La página se pide primero a la red (para recibir actualizaciones) y, si no hay conexión, sale de la caché. */
const CACHE = 'fac-paro-v7';
const ASSETS = ['./', './index.html', './manifest.json', './assets/icon.svg', './assets/icon-180.png',
  './assets/icon-192.png', './assets/icon-512.png', './assets/logo-fac.webp', './assets/logo-salud-digital.png', './assets/qr-instalar.svg', './assets/deas.json'];

self.addEventListener('install', e => {
  // además de la app, las voces guía (lista en assets/voz/voces.json) para usarlas sin conexión
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)
    .then(() => fetch('./assets/voz/voces.json')).then(r => r.json())
    .then(j => c.addAll(j.ids.map(id => './assets/voz/' + id + '.mp3'))).catch(() => {})));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Página y datos de DEA: primero la red (para tener lo último), si no hay conexión, la copia guardada
  if (req.mode === 'navigate' || new URL(req.url).pathname.endsWith('/assets/deas.json')) {
    const key = req.mode === 'navigate' ? './index.html' : './assets/deas.json';
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); return r; })
      .catch(() => caches.match(key)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
    const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); return r;
  })));
});
