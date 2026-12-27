/* Voyage · 여행 매거진 — offline app-shell cache (v14: 내 여행들 진짜 장수 표시 · 직접 수정한 캡션·장소 AI 덮쓰기 방지 · 앱 안 지도 핀 찍기(#pinSheet · 검색·탭·같은 날 GPS 없는 사진 일괄 적용)) */
const CACHE = 'voyage-shell-v14';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './js/db.js',
  './js/upload.js',
  './js/ai.js',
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
