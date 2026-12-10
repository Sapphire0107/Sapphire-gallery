/* Sapphire Gallery Service Worker
   策略：
   - 页面导航（HTML）走"网络优先"，保证改了页面能立刻看到；断网时回落到缓存
   - 静态资源（照片、缩略图、图标）走"缓存优先"，第二次打开秒开、可离线
*/
const CACHE = 'sapphire-gallery-v16';
const PRECACHE = ['./', './index.html', './gallery.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './assets/empty-album-cover.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      /* no-store：绕过 HTTP 缓存，保证手机端每次打开都拿到最新的页面 */
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            const pageKey = new URL(req.url).pathname.endsWith('/gallery.html') ? './gallery.html' : './index.html';
            caches.open(CACHE).then((c) => c.put(pageKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => { const pageKey = new URL(req.url).pathname.endsWith('/gallery.html') ? './gallery.html' : './index.html'; return caches.match(pageKey).then((hit) => hit || caches.match('./index.html') || caches.match('./')); })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
