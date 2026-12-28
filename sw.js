/* Voyage · 여행 매거진 — offline app-shell cache (v21: 화면 그대로 세로형 PDF 직접 생성 js/pdf.js (window.print 대체) · 보고 있는 여행 내보내기/여행 불러오기 · iOS 안전 dataUrlToBlob · dupOf/gp/layoutPlan 보존) */
const CACHE = 'voyage-shell-v21';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './js/db.js',
  './js/upload.js',
  './js/ai.js',
  './js/layout.js',
  './js/pdf.js',
  './js/app.js',
  './manifest.webmanifest',
  './vendor/leaflet.js',
  './vendor/leaflet.css',
  './vendor/exifr.full.umd.js',
  './vendor/jszip.min.js',
  './assets/fonts/fonts.css',
  './assets/fonts/cormorant-500-latin.woff2',
  './assets/fonts/cormorant-500-latin-ext.woff2',
  './assets/fonts/cormorant-500-italic-latin.woff2',
  './assets/fonts/cormorant-500-italic-latin-ext.woff2',
  './assets/fonts/cormorant-600-latin.woff2',
  './assets/fonts/cormorant-600-latin-ext.woff2',
  './assets/fonts/gowun-batang-400-korean.woff2',
  './assets/fonts/gowun-batang-700-korean.woff2',
  './icons/icon.svg',
  './icons/icon-32.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/sample/cover.webp',
  './assets/sample/shanghai-bund.webp',
  './assets/sample/shanghai-cafe.webp',
  './assets/sample/shanghai-yuyuan.webp',
  './assets/sample/hangzhou-lake.webp',
  './assets/sample/hangzhou-tea.webp',
  './assets/sample/hangzhou-temple.webp',
  './assets/sample/family-moment.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // OSM 타일 등 외부 요청은 그대로 통과

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
