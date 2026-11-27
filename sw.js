// Service worker «Тесного загона».
// Каждая сборка кэшируется целиком в свой кэш с номером версии, поэтому файлы разных
// версий никогда не смешиваются. Новая версия скачивается в фоне и включается
// только по команде страницы (SKIP_WAITING), когда игрок не в середине уровня.
const VERSION = '__BUILD__';            // подставляется при сборке
const ASSETS = [/*__ASSETS__*/];        // список файлов подставляется при сборке
const PREFIX = 'tesny-zagon-';
const CACHE = PREFIX + VERSION;
const RUNTIME = PREFIX + 'runtime';     // шрифты и прочее со сторонних сайтов

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // cache: 'reload' — мимо HTTP-кэша, чтобы не схватить устаревший файл
    await cache.addAll(['./', ...ASSETS].map(u => new Request(u, { cache: 'reload' })));
    // при самой первой установке ждать некого — активируемся сразу
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE && k !== RUNTIME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      if (req.mode === 'navigate') {
        return (await cache.match('./index.html')) || (await cache.match('./')) || fetch(req);
      }
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || fetch(req);
    })());
    return;
  }

  // сторонние ресурсы (Google Fonts): отдаём из кэша, обновляем в фоне
  e.respondWith((async () => {
    const cache = await caches.open(RUNTIME);
    const hit = await cache.match(req);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; }
    return net;
  })());
});
