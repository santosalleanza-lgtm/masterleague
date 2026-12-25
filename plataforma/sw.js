/* MasterLeague — service worker do app instalável.
   Página: rede primeiro (sempre a versão nova), cópia guardada se estiver sem internet.
   Arquivos com ?v= (CSS/JS versionados) e fontes: cache primeiro.
   Dados do Firebase nunca passam pelo cache. */
var CACHE = 'ml-pro-20261225220000';
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (/firestore|firebase|googleapis\.com\/(identitytoolkit|securetoken)/.test(url.href) && !/fonts\.googleapis/.test(url.host)) return;
  var sameOrigin = url.origin === self.location.origin;
  var isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.host);
  if (!sameOrigin && !isFont) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req).then(function (r) { return r || caches.match('./'); }); }));
    return;
  }
  if (isFont || url.search.indexOf('v=') >= 0 || /\.(png|jpg|jpeg|webp|svg)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok || res.type === 'opaque') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    }));
  }
});
