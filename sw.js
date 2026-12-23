/* オフラインでも遊べるようにする Service Worker。更新時は V を上げる */
const V = 'remoblast-3';
const FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', ...['gfx', 'audio', 'levels', 'world', 'player', 'enemies', 'bosses', 'show', 'game', 'input', 'ui'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('remoblast-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; const own = new URL(e.request.url).origin === location.origin; // 自分のファイルは新しい版を優先、だめならキャッシュ
  e.respondWith(own ? fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(q => q.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })) : caches.match(e.request).then(m => m || fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(q => q.put(e.request, c)); return r; }))); });
