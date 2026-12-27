/* Voyage · 여행 매거진 — offline app-shell cache (v13: 원본 Blob 을 immutable blobs 저장소로 분리 · objectURL 자동 복구 · PDF/인쇄 회귀 수정(iOS Safari 호환 표 펼침면·vw 비례 스케일·beforeprint 제거) · 사진 편집 시트 정리(같은 곳 N장 일괄 적용)) */
const CACHE = 'voyage-shell-v13';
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
