/* Giữ sẵn các file của ứng dụng trên máy để mở được cả khi mất mạng.
 * Có mạng: lấy bản mới nhất; mất mạng: dùng bản đã lưu. */
const CACHE = 'go10ngon-v2';
const FILES = ['./', 'index.html', 'css/style.css', 'js/firebase-config.js',
  'js/vendor/firebase-app-compat.js', 'js/vendor/firebase-auth-compat.js', 'js/vendor/firebase-firestore-compat.js',
  'js/keyboard.js', 'js/hands.js', 'js/vietnamese.js', 'js/texts.js', 'js/curriculum.js', 'js/audio.js',
  'js/storage.js', 'js/sync.js', 'js/stats.js', 'js/illustrations.js', 'js/engine.js', 'js/game.js', 'js/app.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
