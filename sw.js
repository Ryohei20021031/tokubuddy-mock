// オフラインでも開けるように画面の部品を保存する。文字認識の部品は初回利用時に保存。
const VERSION = 'tb-mock-v1.1.0';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/data.js', './js/store.js', './js/ui.js', './js/views.js', './js/scan.js', './js/ocr.js', './js/maker.js',
  './vendor/qrcode.js', './img/mark-green.png', './img/mark-white.png',
  './img/products/yog.png', './img/products/tea.png', './img/products/sauce.png', './img/products/soap.png', './img/products/gran.png', './img/products/soup.png',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'tb-ocr').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // 文字認識の部品（約10MB）は一度読んだら保存して使い回す
  if (url.pathname.includes('/vendor/tesseract/') || url.pathname.includes('/vendor/lang/')) {
    e.respondWith(caches.open('tb-ocr').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // 画面の部品：ネットワーク優先、つながらないときは保存分
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
