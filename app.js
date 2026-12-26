/* ==========================================================================
   Voyage · 여행 매거진
   순수 vanilla JS · 비용 0원 정적 앱 (IndexedDB + Leaflet + exifr, 모두 로컬 번들)
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. 샘플 여행 데이터
     ------------------------------------------------------------------------ */
  const SAMPLE_ID = 'sample-shanghai-hangzhou';
  const SAMPLE_TRIP = {
    id: SAMPLE_ID,
    isSample: true,
    seedVer: 2,
    title: 'Shanghai & Hangzhou',
    subtitle: 'A slow winter weekend by the water',
    period: '2026.12.19 — 12.20',
    periodAuto: false,
    city: '상하이 · 항저우',
    kicker: 'VOL. 01 · WINTER 2026',
    intro: '연말의 여유를 담아 떠난 이틀. 첫날은 상하이의 불빛을 따라 걷고, 둘째 날은 안개 낀 서호 곁에서 차 한 잔을 나눴어요.',
    coverPhotoId: 's-cover',
    days: [
      {
        id: 's-day1', date: '2026-12-19',
        title: 'Exotic lights along the Bund',
        note: '해 질 무렵 外滩에 도착해 노을이 식어가는 하늘을 천천히 걸었어요. 골목 안 작은 카페에서 손을 녹이고, 예원의 등불이 켜질 때쯤 돌아왔습니다.',
        photos: ['s-bund', 's-cafe', 's-yuyuan']
      },
      {
        id: 's-day2', date: '2026-12-20',
        title: 'Fog, tea and a slow morning',
        note: '서호의 아침 안개는 소리가 죽은 듯 고요했어요. 용정 차밭에서 차 한 잔을 나누고, 대나무 숲길을 지나 영은사로 이어지는 길을 걸었습니다.',
        photos: ['s-lake', 's-family', 's-tea', 's-temple']
      }
    ],
    createdAt: 1766100000000,
    updatedAt: 1766100000000
  };

  const SAMPLE_PHOTOS = [
    { id: 's-cover', tripId: SAMPLE_ID, url: 'assets/sample/cover.webp', date: '2026-12-20', takenAt: '2026-12-20T16:30:00+08:00', lat: null, lng: null, place: '', caption: '', w: 1200, h: 675 },
    { id: 's-bund', tripId: SAMPLE_ID, url: 'assets/sample/shanghai-bund.webp', date: '2026-12-19', takenAt: '2026-12-19T16:42:00+08:00', lat: 31.2400, lng: 121.4903, place: 'The Bund · 外滩', caption: '해 질 무렵, 황푸강 너머로 불빛이 하나둘 켜지기 시작했다.', w: 1200, h: 675 },
    { id: 's-cafe', tripId: SAMPLE_ID, url: 'assets/sample/shanghai-cafe.webp', date: '2026-12-19', takenAt: '2026-12-19T14:10:00+08:00', lat: 31.2048, lng: 121.4386, place: 'French Concession · 武康路', caption: '플라타너스 골목의 작은 카페, 창가에 앉아 잠시 손을 녹였다.', w: 864, h: 1152 },
    { id: 's-yuyuan', tripId: SAMPLE_ID, url: 'assets/sample/shanghai-yuyuan.webp', date: '2026-12-19', takenAt: '2026-12-19T18:25:00+08:00', lat: 31.2272, lng: 121.4921, place: 'Yu Garden · 豫园', caption: '예원의 돌다리 위로 등불이 하나둘 번졌다.', w: 1200, h: 675 },
    { id: 's-lake', tripId: SAMPLE_ID, url: 'assets/sample/hangzhou-lake.webp', date: '2026-12-20', takenAt: '2026-12-20T08:05:00+08:00', lat: 30.2589, lng: 120.1489, place: 'West Lake · 西湖', caption: '아침 안개가 걷히기 전, 서호는 한 폭의 수묵화 같았다.', w: 1200, h: 675 },
    { id: 's-family', tripId: SAMPLE_ID, url: 'assets/sample/family-moment.webp', date: '2026-12-20', takenAt: '2026-12-20T10:40:00+08:00', lat: 30.2520, lng: 120.1420, place: 'Su Causeway · 苏堤', caption: '접어 든 지도를 펼치고 오늘 걸을 길을 고르는 중.', w: 864, h: 1152 },
    { id: 's-tea', tripId: SAMPLE_ID, url: 'assets/sample/hangzhou-tea.webp', date: '2026-12-20', takenAt: '2026-12-20T12:30:00+08:00', lat: 30.2217, lng: 120.1210, place: 'Longjing · 龙井', caption: '용정 차밭 언덕, 따끈한 차 한 잔으로 몸을 데웠다.', w: 864, h: 1152 },
    { id: 's-temple', tripId: SAMPLE_ID, url: 'assets/sample/hangzhou-temple.webp', date: '2026-12-20', takenAt: '2026-12-20T15:10:00+08:00', lat: 30.2408, lng: 120.0965, place: 'Lingyin Temple · 灵隐寺', caption: '대나무 숲길을 지나 영은사 가는 길.', w: 1200, h: 675 }
  ];

  /* ------------------------------------------------------------------------
     2. DOM refs & helpers
     ------------------------------------------------------------------------ */
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const book = $('#book');
  const stage = $('#stage');
  const dots = $('#dots');
  const pageNow = $('#pageNow');
  const pageTotal = $('#pageTotal');
  const topChapter = $('#topChapter');
  const btnPrev = $('#btnPrev'), btnNext = $('#btnNext');
  const btnPrevSide = $('#btnPrevSide'), btnNextSide = $('#btnNextSide');
  const btnAddPhotos = $('#btnAddPhotos'), btnPrint = $('#btnPrint'), btnLibrary = $('#btnLibrary');
  const photoSheet = $('#photoSheet'), librarySheet = $('#librarySheet');
  const psImg = $('#psImg'), psIndex = $('#psIndex'), psGps = $('#psGps');
  const psPlace = $('#psPlace'), psCaption = $('#psCaption'), psDate = $('#psDate');
  const psPin = $('#psPin'), psLatLng = $('#psLatLng'), psPinApply = $('#psPinApply');
  const psPrev = $('#psPrev'), psNext = $('#psNext'), psHero = $('#psHero'), psCover = $('#psCover'), psDelete = $('#psDelete');
  const libList = $('#libList');
  const dropOverlay = $('#dropOverlay'), busy = $('#busy'), busyText = $('#busyText'), busyBar = $('#busyBar'), toastEl = $('#toast');
  const fileInput = $('#fileInput'), jsonInput = $('#jsonInput');
  const printRoot = $('#printRoot');
  const uploadSheet = $('#uploadSheet'), curationSheet = $('#curationSheet');
  const mqDesktop = window.matchMedia('(min-width: 900px)');

  const WD_EN = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const WD_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const MON_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  function pad2(n) { return String(n).padStart(2, '0'); }
  function uid(prefix) { return (prefix || 'p') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function parseDateStr(s) {
    const p = String(s || '').split('-').map(Number);
    return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
  }
  function dateEditorial(s) {
    const d = parseDateStr(s); if (isNaN(d.getTime())) return '';
    return WD_EN[d.getDay()] + ' · ' + pad2(d.getDate()) + ' ' + MON_EN[d.getMonth()] + ' ' + d.getFullYear();
  }
  function dateShort(s) {
    const d = parseDateStr(s); if (isNaN(d.getTime())) return '';
    return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + WD_SHORT[d.getDay()];
  }
  function localDateStr(dt) {
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
  }
  function fullDate(d) { return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()); }
  function seasonKicker(days) {
    if (!days || !days.length) return 'TRAVEL JOURNAL';
    const d = parseDateStr(days[0].date); const m = d.getMonth() + 1;
    const season = (m >= 3 && m <= 5) ? 'SPRING' : (m >= 6 && m <= 8) ? 'SUMMER' : (m >= 9 && m <= 11) ? 'AUTUMN' : 'WINTER';
    return season + ' ' + d.getFullYear() + ' · VOL. 01';
  }
  function computePeriod(days) {
    if (!days || !days.length) return '';
    const ds = days.map(function (d) { return parseDateStr(d.date); }).sort(function (a, b) { return a - b; });
    const a = ds[0], b = ds[ds.length - 1];
    if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()) return fullDate(a);
    if (a.getFullYear() === b.getFullYear()) return fullDate(a) + ' — ' + pad2(b.getMonth() + 1) + '.' + pad2(b.getDate());
    return fullDate(a) + ' — ' + fullDate(b);
  }
  function displayPeriod(trip) { return trip.periodAuto ? computePeriod(trip.days) : (trip.period || ''); }
  function isPortrait(p) { return !!(p && p.w && p.h && p.h > p.w * 1.05); }
  function chunk(arr, size) { const out = []; for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size)); return out; }
  function isKeptPhoto(p) { return !!p && !(p.cur && p.cur.st === 'out'); }
  function keptPids(day) {
    return (day.photos || []).filter(function (id) { return isKeptPhoto(state.photos.get(id)); });
  }
  function tripPhotos(trip) {
    const out = [];
    ((trip && trip.days) || []).forEach(function (d) {
      (d.photos || []).forEach(function (id) { const p = state.photos.get(id); if (p) out.push(p); });
    });
    return out;
  }
  function keptCount(trip) {
    let n = 0;
    ((trip && trip.days) || []).forEach(function (d) {
      (d.photos || []).forEach(function (id) { if (isKeptPhoto(state.photos.get(id))) n += 1; });
    });
    return n;
  }
  function tripStats(trip) {
    const photos = [];
    trip.days.forEach(function (d) {
      d.photos.forEach(function (id) { const p = state.photos.get(id); if (p && isKeptPhoto(p)) photos.push(p); });
    });
    const places = new Set(photos.map(function (p) { return (p.place || '').trim(); }).filter(Boolean));
    const gpsCount = photos.filter(function (p) { return p.lat != null && p.lng != null; }).length;
    return { days: trip.days.length, photos: photos.length, places: places.size || gpsCount };
  }

  /* ------------------------------------------------------------------------
     3. State & IndexedDB
     ------------------------------------------------------------------------ */
  const state = {
    trips: [],
    trip: null,
    photos: new Map(),
    views: [],
    photoNo: new Map(),
    photoNav: new Map(),
    view: 0,
    side: 0,
    mode: 'mobile',
    map: null,
    mapEl: null,
    markerLayer: null,
    uploadMode: 'add'
  };
  const blobUrls = new Map();
  const dirtyPhotos = new Set();
  let saveTimer = null;
  let sheetPhotoId = null;
  let libUrls = [];
  let db = null;

  const DB_NAME = 'voyage-travel-magazine';
  const DB_VER = 1;

  function openDB() {
    return new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        const d = req.result;
        if (!d.objectStoreNames.contains('trips')) d.createObjectStore('trips', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('photos')) {
          const s = d.createObjectStore('photos', { keyPath: 'id' });
          s.createIndex('tripId', 'tripId', { unique: false });
        }
      };
      req.onsuccess = function () { db = req.result; resolve(db); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function idbTx(store, mode, fn) {
    return new Promise(function (resolve, reject) {
      if (!db) { reject(new Error('no db')); return; }
      const t = db.transaction(store, mode);
      const os = t.objectStore(store);
      let out;
      const req = fn(os);
      if (req) req.onsuccess = function () { out = req.result; };
      t.oncomplete = function () { resolve(out); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error || new Error('aborted')); };
    });
  }
  function dbGet(store, key) { return idbTx(store, 'readonly', function (os) { return os.get(key); }); }
  function dbPut(store, val) { return idbTx(store, 'readwrite', function (os) { return os.put(val); }); }
  function dbDel(store, key) { return idbTx(store, 'readwrite', function (os) { return os.delete(key); }); }
  function dbAll(store) { return idbTx(store, 'readonly', function (os) { return os.getAll(); }); }
  function dbByTrip(tripId) { return idbTx('photos', 'readonly', function (os) { return os.index('tripId').getAll(tripId); }); }
  function dbPutMany(store, items) {
    return new Promise(function (resolve, reject) {
      if (!db) { reject(new Error('no db')); return; }
      if (!items.length) { resolve(); return; }
      const t = db.transaction(store, 'readwrite');
      const os = t.objectStore(store);
      items.forEach(function (it) { os.put(it); });
      t.oncomplete = function () { resolve(); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error || new Error('aborted')); };
    });
  }

  function photoSrc(p) {
    if (!p) return '';
    if (p.url) return p.url;
    if (p.blob) {
      if (!blobUrls.has(p.id)) blobUrls.set(p.id, URL.createObjectURL(p.blob));
      return blobUrls.get(p.id);
    }
    return '';
  }
  /** 작은 카드(선별 그리드·비교)용 썸네일 — 구글 포토 사진은 =w400 주소가 따로 있다 */
  function photoThumb(p) {
    if (p && p.thumbUrl) return p.thumbUrl;
    return photoSrc(p);
  }
  /** 구글 포토 원본 직통 주소가 막히면(429 등) Worker 썸네일(w800)로 한 번만 바꿔 표시 */
  document.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || img.dataset.gpFallback) return;
    const src = img.getAttribute('src') || '';
    let photo = null;
    state.photos.forEach(function (p) {
      if (!photo && p.gp && (p.url === src || p.thumbUrl === src)) photo = p;
    });
    if (!photo) return;
    const fallback = gpThumbUrl(photo, 800);
    if (!fallback || fallback === src) return;
    img.dataset.gpFallback = '1';
    img.src = fallback;
  }, true);
  function markDirtyPhoto(p) { if (p) dirtyPhotos.add(p.id); }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveNow(); }, 280);
  }
  async function saveNow() {
    clearTimeout(saveTimer);
    if (!state.trip) return { ok: true, skipped: true };
    if (!db) return { ok: false, skipped: true, error: '저장소를 열지 못했어요' };
    state.trip.updatedAt = Date.now();
    const copy = JSON.parse(JSON.stringify(state.trip));
    const ids = Array.from(dirtyPhotos);
    const dirty = [];
    for (const id of ids) {
      const p = state.photos.get(id);
      if (p) dirty.push(p);
    }
    try {
      await dbPut('trips', copy);
      if (dirty.length) await dbPutMany('photos', dirty);
      ids.forEach(function (id) { dirtyPhotos.delete(id); });
      const ix = state.trips.findIndex(function (t) { return t.id === copy.id; });
      if (ix >= 0) state.trips[ix] = copy; else state.trips.push(copy);
      return { ok: true };
    } catch (e) { console.warn('[save] failed', e); return { ok: false, error: e }; }
  }

  /* ------------------------------------------------------------------------
     4. Seed / load
     ------------------------------------------------------------------------ */
  async function seedSample() {
    const now = Date.now();
    const trip = JSON.parse(JSON.stringify(SAMPLE_TRIP));
    trip.updatedAt = now;
    await dbPut('trips', trip);
    for (const p of SAMPLE_PHOTOS) await dbPut('photos', JSON.parse(JSON.stringify(p)));
  }
  async function refreshTrips() {
    const all = await dbAll('trips');
    all.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    state.trips = all;
    return all;
  }
  async function loadTrip(id) {
    let trip = await dbGet('trips', id);
    if (!trip) {
      const all = await refreshTrips();
      trip = all[0];
    }
    if (!trip) {
      await seedSample();
      trip = await dbGet('trips', SAMPLE_ID);
    }
    let photos = await dbByTrip(trip.id);
    if (!photos || !photos.length) photos = [];
    blobUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    blobUrls.clear();
    dirtyPhotos.clear();
    state.trip = trip;
    state.photos = new Map(photos.map(function (p) { return [p.id, p]; }));
    state.view = 0; state.side = 0;
    try { localStorage.setItem('voyage:lastTrip', trip.id); } catch (e) {}
    await refreshTrips();
    updateHeader();
    renderBook();
  }
  function updateHeader() {
    if (!state.trip) return;
    btnAddPhotos.title = state.trip.isSample ? '사진을 올려 새 여행 매거진을 시작해요' : '현재 여행에 사진을 더해요';
  }

  /* ------------------------------------------------------------------------
     5. Views model
     ------------------------------------------------------------------------ */
  function buildViews(trip) {
    const views = [
      { kind: 'cover', pages: ['cover'] },
      { kind: 'overview', pages: ['overview'] }
    ];
    trip.days.forEach(function (day, di) {
      const pids = keptPids(day);
      const heroId = pids[0] || null;
      const rest = pids.slice(1);
      if (rest.length <= 4) {
        views.push({ kind: 'day', day: di, part: 0, heroId: heroId, restIds: rest, pages: ['opener', 'gallery'] });
      } else {
        views.push({ kind: 'day', day: di, part: 0, heroId: heroId, restIds: rest.slice(0, 4), pages: ['opener', 'gallery'] });
        chunk(rest.slice(4), 4).forEach(function (c, ci) {
          views.push({ kind: 'cont', day: di, part: ci + 1, photoIds: c, pages: ['cont'] });
        });
      }
    });
    return views;
  }
  function buildPhotoIndex() {
    state.photoNo = new Map();
    state.photoNav = new Map();
    let n = 0;
    state.trip.days.forEach(function (day) {
      keptPids(day).forEach(function (pid) { n += 1; state.photoNo.set(pid, n); });
    });
    state.views.forEach(function (v, vi) {
      if (v.kind === 'cover') {
        if (state.trip.coverPhotoId) state.photoNav.set(state.trip.coverPhotoId, { view: vi, side: 0 });
      } else if (v.kind === 'day') {
        if (v.heroId) state.photoNav.set(v.heroId, { view: vi, side: 0 });
        (v.restIds || []).forEach(function (pid) { state.photoNav.set(pid, { view: vi, side: 1 }); });
      } else if (v.kind === 'cont') {
        (v.photoIds || []).forEach(function (pid) { state.photoNav.set(pid, { view: vi, side: 0 }); });
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. HTML templates
     ------------------------------------------------------------------------ */
  function capHTML(photo, no) {
    return '<figcaption class="cap">' +
      '<span class="cap-no">' + pad2(no) + '</span>' +
      '<span class="cap-body">' +
        '<span class="cap-place" contenteditable="plaintext-only" spellcheck="false" data-edit="photo.' + photo.id + '.place" data-placeholder="장소">' + esc(photo.place) + '</span>' +
        '<span class="cap-text" contenteditable="plaintext-only" spellcheck="false" data-edit="photo.' + photo.id + '.caption" data-placeholder="캡션을 적어보세요">' + esc(photo.caption) + '</span>' +
      '</span>' +
    '</figcaption>';
  }

  function coverHTML(vi) {
    const trip = state.trip;
    const cover = trip.coverPhotoId ? state.photos.get(trip.coverPhotoId) : null;
    const st = tripStats(trip);
    const kicker = trip.kicker || seasonKicker(trip.days);
    const showCta = trip.isSample || st.photos === 0;
    const ctaLabel = trip.isSample ? '＋ 내 여행 만들기' : '＋ 사진 올리기';
    const ctaAction = trip.isSample ? 'new-trip' : 'add-photos';
    return '<section class="view view-cover" data-view="' + vi + '" data-kind="cover">' +
      '<article class="page wide cover-page' + (cover ? '' : ' no-photo') + '" data-page="cover">' +
        (cover ? '<div class="cover-bg"><img src="' + photoSrc(cover) + '" alt="' + esc(trip.title) + ' 표지 사진"></div>' : '') +
        '<div class="cover-shade"></div>' +
        '<div class="cover-content">' +
          '<div class="cover-top">' +
            '<span class="cover-kicker">' + esc(kicker) + '</span>' +
            '<span class="cover-top-right">' +
              (showCta ? '<button class="cover-cta" type="button" data-action="' + ctaAction + '">' + ctaLabel + '</button>' : '') +
              (trip.isSample ? '<span class="badge-sample">샘플</span>' : '') +
            '</span>' +
          '</div>' +
          '<div class="cover-main">' +
            '<p class="cover-eyebrow">TRAVEL JOURNAL</p>' +
            '<h1 class="cover-title" contenteditable="plaintext-only" spellcheck="false" aria-label="여행 제목" data-edit="trip.title" data-placeholder="여행 제목">' + esc(trip.title) + '</h1>' +
            '<p class="cover-subtitle" contenteditable="plaintext-only" spellcheck="false" data-edit="trip.subtitle" data-placeholder="부제를 한 줄로 적어보세요">' + esc(trip.subtitle) + '</p>' +
          '</div>' +
          '<div class="cover-foot">' +
            '<div class="cf-item"><span class="cf-label">PERIOD</span><span class="cf-val" contenteditable="plaintext-only" spellcheck="false" data-edit="trip.period" data-placeholder="여행 기간">' + esc(displayPeriod(trip)) + '</span></div>' +
            '<div class="cf-item"><span class="cf-label">PLACE</span><span class="cf-val" contenteditable="plaintext-only" spellcheck="false" data-edit="trip.city" data-placeholder="도시 이름">' + esc(trip.city) + '</span></div>' +
            '<div class="cf-item cf-stats"><span class="cf-label">JOURNEY</span><span class="cf-val" data-stats>' + st.days + '일 · ' + st.photos + '장 · ' + st.places + '곳</span></div>' +
          '</div>' +
        '</div>' +
      '</article>' +
    '</section>';
  }

  function placesPreview(day) {
    const photos = keptPids(day).map(function (id) { return state.photos.get(id); }).filter(Boolean);
    const seen = {};
    const list = [];
    photos.forEach(function (p) {
      const s = (p.place || '').split('·')[0].trim();
      if (s && !seen[s]) { seen[s] = 1; list.push(s); }
    });
    return list.slice(0, 3).join(' · ');
  }

  function overviewHTML(vi) {
    const trip = state.trip;
    const toc = trip.days.length ? trip.days.map(function (day, di) {
      const places = placesPreview(day);
      return '<button class="toc-day" type="button" data-goto-day="' + di + '">' +
        '<span class="toc-num">' + pad2(di + 1) + '</span>' +
        '<span class="toc-body">' +
          '<span class="toc-date">' + dateShort(day.date) + ' · DAY ' + (di + 1) + '</span>' +
          '<span class="toc-title" data-toc-title="' + di + '">' + esc(day.title || '제목 없는 하루') + '</span>' +
          '<span class="toc-places" data-toc-places="' + di + '"' + (places ? '' : ' hidden') + '>' + esc(places) + '</span>' +
        '</span>' +
        '<span class="toc-page" data-toc-page="' + di + '"></span>' +
      '</button>';
    }).join('') : '<div class="toc-empty">아직 사진이 없어요. 사진을 올리면 날짜별 페이지가 자동으로 만들어져요.</div>';

    const hasGps = gpsPhotos().length > 0;
    return '<section class="view view-overview" data-view="' + vi + '" data-kind="overview">' +
      '<article class="page wide overview-page" data-page="overview">' +
        '<div class="ov-grid">' +
          '<div class="ov-left">' +
            '<p class="kicker">CONTENTS</p>' +
            '<h2 class="ov-title serif">목차</h2>' +
            '<p class="ov-intro" contenteditable="plaintext-only" spellcheck="false" data-edit="trip.intro" data-multiline="1" data-placeholder="여행을 소개하는 글을 적어보세요">' + esc(trip.intro) + '</p>' +
            '<div class="toc-list">' + toc + '</div>' +
            '<div class="ov-foot">' +
              '<div class="ov-stat"><b>' + tripStats(trip).days + '</b><span>DAYS</span></div>' +
              '<div class="ov-stat"><b>' + tripStats(trip).photos + '</b><span>PHOTOS</span></div>' +
              '<div class="ov-stat"><b>' + tripStats(trip).places + '</b><span>PLACES</span></div>' +
            '</div>' +
            '<button class="ov-manage" type="button" data-action="manage-photos" title="선별 결과 열기 · 베스트 다시 고르기">사진 관리 · ' + keptCount(trip) + '장 <span aria-hidden="true">→</span></button>' +
          '</div>' +
          '<div class="ov-right">' +
            '<div class="map-frame">' +
              '<div id="routeMap" class="route-map' + (hasGps ? '' : ' no-map') + '"></div>' +
              '<div id="mapEmpty" class="map-empty"' + (hasGps ? ' hidden' : '') + '><b>ROUTE MAP</b>GPS 정보가 있는 사진이 있으면<br>여기에 여행 동선이 그려져요.</div>' +
              '<div class="map-caption"><span>ROUTE MAP</span>촬영 위치를 따라 자동으로 그린 동선 · 번호를 누르면 그 사진으로 이동해요.</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>' +
    '</section>';
  }

  function galleryCardHTML(p, polaroid) {
    const no = state.photoNo.get(p.id) || 1;
    return '<div class="ph-card' + (polaroid ? ' polaroid' : '') + '">' +
      '<figure class="photo" data-photo-id="' + p.id + '" data-action="photo" title="탭해서 크게 보고 편집">' +
        '<img src="' + photoSrc(p) + '" alt="' + esc(p.caption || p.place || '여행 사진') + '">' +
        '<span class="photo-no">' + pad2(no) + '</span>' +
      '</figure>' + capHTML(p, no) +
    '</div>';
  }

  function dayHTML(view, vi) {
    const day = state.trip.days[view.day];
    const hero = view.heroId ? state.photos.get(view.heroId) : null;
    const rest = (view.restIds || []).map(function (id) { return state.photos.get(id); }).filter(Boolean);
    const heroNo = hero ? (state.photoNo.get(hero.id) || 1) : 0;
    const polaroid = rest.length === 2 && rest.every(isPortrait);
    const layout = Math.max(1, Math.min(rest.length, 4));

    const opener = '<article class="page left day-opener" data-page="opener" data-day="' + view.day + '">' +
      '<header class="opener-head">' +
        '<div class="opener-kicker"><span class="day-pill">DAY ' + pad2(view.day + 1) + '</span><span class="opener-date">' + dateEditorial(day.date) + '</span></div>' +
        '<h2 class="opener-title" contenteditable="plaintext-only" spellcheck="false" data-edit="day.' + view.day + '.title" data-placeholder="이 날의 제목">' + esc(day.title) + '</h2>' +
      '</header>' +
      (hero ?
        '<figure class="opener-photo photo" data-photo-id="' + hero.id + '" data-action="photo" title="탭해서 크게 보고 편집">' +
          '<img src="' + photoSrc(hero) + '" alt="' + esc(hero.caption || hero.place || '여행 사진') + '">' +
          '<span class="photo-no">' + pad2(heroNo) + '</span>' +
        '</figure>' + capHTML(hero, heroNo)
        : '<div class="opener-empty">이 날의 사진을 더 올려보세요</div>') +
      '<footer class="page-foot"><span>VOYAGE JOURNAL</span><span>DAY ' + pad2(view.day + 1) + ' — ' + dateShort(day.date) + '</span></footer>' +
    '</article>';

    const gallery = '<article class="page right day-gallery" data-page="gallery" data-day="' + view.day + '">' +
      '<div class="gal-head"><span class="gal-kicker">EDITOR’S NOTE</span><span class="gal-daymark">' + dateShort(day.date) + '</span></div>' +
      '<p class="gal-note" contenteditable="plaintext-only" spellcheck="false" data-edit="day.' + view.day + '.note" data-multiline="1" data-placeholder="오늘의 기억을 한 문단으로 남겨보세요">' + esc(day.note) + '</p>' +
      (rest.length ?
        '<div class="gal-grid layout-' + layout + '">' + rest.map(function (p) { return galleryCardHTML(p, polaroid); }).join('') + '</div>'
        : '<div class="gal-grid layout-empty"><span class="gal-empty">사진을 더 올리면 이 페이지에 나란히 놓여요</span></div>') +
      '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + dateShort(day.date) + '</span><span>' + keptPids(day).length + ' PHOTO' + (keptPids(day).length === 1 ? '' : 'S') + '</span></footer>' +
    '</article>';

    return '<section class="view view-day" data-view="' + vi + '" data-kind="day" data-day="' + view.day + '">' + opener + gallery + '</section>';
  }

  function contHTML(view, vi) {
    const day = state.trip.days[view.day];
    const photos = (view.photoIds || []).map(function (id) { return state.photos.get(id); }).filter(Boolean);
    return '<section class="view view-cont" data-view="' + vi + '" data-kind="cont">' +
      '<article class="page wide day-cont" data-page="cont" data-day="' + view.day + '">' +
        '<div class="cont-label"><span class="day-pill">DAY ' + pad2(view.day + 1) + '</span><span class="opener-date">' + dateEditorial(day.date) + ' · CONTINUED</span></div>' +
        '<div class="gal-grid layout-4 cont-grid">' + photos.map(function (p) { return galleryCardHTML(p, false); }).join('') + '</div>' +
        '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + dateShort(day.date) + '</span><span>' + keptPids(day).length + ' PHOTOS</span></footer>' +
      '</article>' +
    '</section>';
  }

  function viewHTML(view, vi) {
    switch (view.kind) {
      case 'cover': return coverHTML(vi);
      case 'overview': return overviewHTML(vi);
      case 'day': return dayHTML(view, vi);
      case 'cont': return contHTML(view, vi);
      default: return '';
    }
  }

  function renderBook() {
    destroyMap();
    state.views = buildViews(state.trip);
    buildPhotoIndex();
    if (state.view >= state.views.length) state.view = Math.max(0, state.views.length - 1);
    if (state.view < 0) state.view = 0;
    book.dataset.trip = state.trip.id;
    book.innerHTML = state.views.map(function (v, i) { return viewHTML(v, i); }).join('');
    updateHeader();
    applyNavigation(null);
  }

  /* ------------------------------------------------------------------------
     7. Route map (Leaflet + OpenStreetMap)
     ------------------------------------------------------------------------ */
  function gpsPhotos() {
    const list = [];
    if (!state.trip) return list;
    state.trip.days.forEach(function (day) {
      keptPids(day).forEach(function (pid) {
        const p = state.photos.get(pid);
        if (p && p.lat != null && p.lng != null && isFinite(p.lat) && isFinite(p.lng)) list.push(p);
      });
    });
    return list;
  }
  function destroyMap() {
    if (state.map) { try { state.map.remove(); } catch (e) {} }
    state.map = null; state.mapEl = null; state.markerLayer = null;
  }
  function fitMap(gps) {
    if (!state.map) return;
    const latlngs = gps.map(function (p) { return [p.lat, p.lng]; });
    if (latlngs.length === 1) { state.map.setView(latlngs[0], 13); return; }
    state.map.fitBounds(window.L.latLngBounds(latlngs), { padding: [38, 38], maxZoom: 13 });
  }
  function ensureMap() {
    const el = document.getElementById('routeMap');
    if (!el) return;
    const gps = gpsPhotos();
    if (!gps.length) { el.classList.add('no-map'); return; }
    if (!window.L) {
      el.classList.add('no-map');
      const empty = document.getElementById('mapEmpty');
      if (empty) empty.hidden = false;
      return;
    }
    if (state.map && state.mapEl === el) {
      state.map.invalidateSize();
      fitMap(gps);
      renderMarkers();
      return;
    }
    destroyMap();
    const map = window.L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, zoomSnap: 0.5, minZoom: 2, worldCopyJump: true });
    state.map = map; state.mapEl = el;
    map.attributionControl.setPrefix(false);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);
    const latlngs = gps.map(function (p) { return [p.lat, p.lng]; });
    if (latlngs.length > 1) {
      window.L.polyline(latlngs, { color: '#bf5b3a', weight: 2.4, opacity: .9, lineCap: 'round', lineJoin: 'round', dashArray: '1 8' }).addTo(map);
    }
    state.markerLayer = window.L.layerGroup().addTo(map);
    map.on('zoomend moveend', renderMarkers);
    fitMap(gps);
    renderMarkers();
  }
  function renderMarkers() {
    if (!state.map || !state.markerLayer) return;
    try { state.map.getCenter(); } catch (e) { return; }
    state.markerLayer.clearLayers();
    const gps = gpsPhotos();
    if (!gps.length) return;
    const L = window.L;
    const pts = gps.map(function (p, i) { return { p: p, i: i, pt: state.map.latLngToLayerPoint([p.lat, p.lng]) }; });
    const used = pts.map(function () { return false; });
    const groups = [];
    const TH = 40;
    for (let a = 0; a < pts.length; a += 1) {
      if (used[a]) continue;
      used[a] = true;
      const group = [a];
      let expanded = true;
      while (expanded) {
        expanded = false;
        for (let b = 0; b < pts.length; b += 1) {
          if (used[b]) continue;
          for (let g = 0; g < group.length; g += 1) {
            const dx = pts[group[g]].pt.x - pts[b].pt.x;
            const dy = pts[group[g]].pt.y - pts[b].pt.y;
            if (dx * dx + dy * dy < TH * TH) { used[b] = true; group.push(b); expanded = true; break; }
          }
        }
      }
      groups.push(group);
    }
    groups.forEach(function (group) {
      if (group.length === 1) {
        const item = pts[group[0]]; const p = item.p; const n = item.i + 1;
        const icon = L.divIcon({
          className: 'route-marker-wrap',
          html: '<div class="rm-pin"><span>' + n + '</span></div>',
          iconSize: [30, 30], iconAnchor: [15, 15]
        });
        const m = L.marker([p.lat, p.lng], { icon: icon, title: p.place || p.caption || ('사진 ' + n), keyboard: false }).addTo(state.markerLayer);
        m.bindTooltip(n + '. ' + esc(p.place || p.caption || '촬영지'), { direction: 'top', offset: [0, -16], className: 'rm-tip', opacity: 1 });
        m.on('click', function () { goToPhoto(p.id); });
      } else {
        const members = group.map(function (k) { return pts[k]; });
        const bounds = L.latLngBounds(members.map(function (m) { return [m.p.lat, m.p.lng]; }));
        const nums = members.map(function (m) { return m.i + 1; }).sort(function (a, b) { return a - b; });
        const range = nums.length > 2 ? (nums[0] + '–' + nums[nums.length - 1]) : nums.join('·');
        const icon = L.divIcon({
          className: 'route-marker-wrap',
          html: '<div class="rm-cluster"><span>' + nums.length + '</span><i>' + range + '</i></div>',
          iconSize: [46, 46], iconAnchor: [23, 23]
        });
        const m = L.marker(bounds.getCenter(), { icon: icon, title: nums.length + '장의 사진 · 눌러서 확대', keyboard: false }).addTo(state.markerLayer);
        m.bindTooltip(nums.length + '장의 사진 (' + nums.join(', ') + ') · 눌러서 확대', { direction: 'top', offset: [0, -22], className: 'rm-tip', opacity: 1 });
        m.on('click', function () { state.map.fitBounds(bounds, { padding: [70, 70], maxZoom: 15 }); });
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. Navigation
     ------------------------------------------------------------------------ */
  function flattenSteps() {
    const out = [];
    state.views.forEach(function (v, vi) {
      const count = v.kind === 'day' ? 2 : 1;
      for (let s = 0; s < count; s += 1) out.push({ view: vi, side: s });
    });
    return out;
  }
  function totalSteps() { return state.mode === 'desktop' ? state.views.length : flattenSteps().length; }
  function currentStep() {
    if (state.mode === 'desktop') return state.view;
    const steps = flattenSteps();
    const ix = steps.findIndex(function (s) { return s.view === state.view && s.side === state.side; });
    return ix < 0 ? 0 : ix;
  }
  function setStep(i, dir) {
    const total = totalSteps();
    const n = Math.max(0, Math.min(total - 1, i));
    if (state.mode === 'desktop') { state.view = n; state.side = 0; }
    else { const s = flattenSteps()[n] || { view: 0, side: 0 }; state.view = s.view; state.side = s.side; }
    applyNavigation(dir);
  }
  function next() { const cur = currentStep(); if (cur < totalSteps() - 1) setStep(cur + 1, 'next'); }
  function prev() { const cur = currentStep(); if (cur > 0) setStep(cur - 1, 'prev'); }

  function stepLabel(i) {
    if (state.mode === 'desktop') {
      const v = state.views[i]; if (!v) return '';
      if (v.kind === 'cover') return '표지';
      if (v.kind === 'overview') return '목차 · 동선';
      return 'DAY ' + pad2(v.day + 1) + (v.kind === 'cont' ? ' · 계속' : '');
    }
    const s = flattenSteps()[i]; if (!s) return '';
    const v = state.views[s.view];
    if (v.kind === 'cover') return '표지';
    if (v.kind === 'overview') return '목차 · 동선';
    return 'DAY ' + pad2(v.day + 1) + (v.kind === 'cont' ? ' · 계속' : (s.side === 1 ? ' · 사진' : ''));
  }
  function renderDots(total, cur) {
    const sig = state.mode + ':' + total + ':' + state.trip.id + ':' + state.views.map(function (v) { return v.kind + ':' + v.day + ':' + v.part; }).join(',');
    if (dots.dataset.sig !== sig) {
      dots.dataset.sig = sig;
      let html = '';
      for (let i = 0; i < total; i += 1) {
        const label = stepLabel(i);
        html += '<button class="bb-dot" type="button" role="tab" data-step="' + i + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"></button>';
      }
      dots.innerHTML = html;
    }
    Array.from(dots.children).forEach(function (b, i) {
      b.classList.toggle('active', i === cur);
      b.setAttribute('aria-selected', i === cur ? 'true' : 'false');
    });
    // 페이지가 많아 점들이 바를 넘치면(목표 100장 등) 가로로 밀고, 현재 점을 가운데 보이게 한다
    const act = dots.children[cur];
    if (act && dots.scrollWidth > dots.clientWidth + 1) {
      const dr = dots.getBoundingClientRect(), ar = act.getBoundingClientRect();
      dots.scrollLeft += (ar.left + ar.width / 2) - (dr.left + dr.width / 2);
    }
  }
  function updateTopChapter() {
    const v = state.views[state.view]; if (!v) return;
    let text = '';
    if (v.kind === 'cover') text = state.trip.kicker || seasonKicker(state.trip.days);
    else if (v.kind === 'overview') text = 'CONTENTS · ROUTE MAP';
    else { const day = state.trip.days[v.day]; text = 'DAY ' + pad2(v.day + 1) + (day ? ' · ' + dateShort(day.date) : ''); }
    topChapter.textContent = text;
  }
  function updateTocNumbers() {
    const nodes = book.querySelectorAll('[data-toc-page]');
    nodes.forEach(function (node) {
      const di = Number(node.dataset.tocPage);
      const vi = state.views.findIndex(function (v) { return v.kind === 'day' && v.day === di && v.part === 0; });
      if (vi < 0) { node.textContent = ''; return; }
      let step;
      if (state.mode === 'desktop') step = vi;
      else step = flattenSteps().findIndex(function (s) { return s.view === vi && s.side === 0; });
      node.textContent = pad2(step + 1);
    });
  }
  function applyNavigation(dir) {
    const els = Array.from(book.children);
    if (!els.length) return;
    els.forEach(function (el, i) { el.classList.toggle('active', i === state.view); });
    const active = els[state.view];
    if (!active) return;
    const pages = Array.from(active.querySelectorAll(':scope > .page'));
    let side = 0;
    if (pages.length > 1) side = state.mode === 'mobile' ? Math.max(0, Math.min(pages.length - 1, state.side)) : -1;
    pages.forEach(function (p, i) { p.classList.toggle('side-active', side < 0 || i === side); });
    if (state.mode === 'mobile' && pages.length > 1) state.side = side;
    else if (state.mode === 'desktop') state.side = 0;

    if (dir) {
      book.classList.remove('dir-next', 'dir-prev');
      void book.offsetWidth;
      book.classList.add(dir === 'prev' ? 'dir-prev' : 'dir-next');
      active.classList.remove('anim-in');
      void active.offsetWidth;
      active.classList.add('anim-in');
      pages.forEach(function (p) { p.scrollTop = 0; });
    }

    const cur = currentStep();
    const total = totalSteps();
    pageNow.textContent = pad2(cur + 1);
    pageTotal.textContent = pad2(total);
    renderDots(total, cur);
    const atStart = cur === 0, atEnd = cur === total - 1;
    [btnPrev, btnPrevSide].forEach(function (b) { b.disabled = atStart; });
    [btnNext, btnNextSide].forEach(function (b) { b.disabled = atEnd; });
    updateTopChapter();
    updateTocNumbers();

    if (active.dataset.kind === 'overview') {
      requestAnimationFrame(function () { try { ensureMap(); } catch (e) { console.warn('[map]', e); } });
    }
  }

  function gotoDay(di) {
    const vi = state.views.findIndex(function (v) { return v.kind === 'day' && v.day === di && v.part === 0; });
    if (vi < 0) return;
    state.view = vi; state.side = 0;
    applyNavigation('next');
  }
  function goToPhoto(pid) {
    const nav = state.photoNav.get(pid);
    if (!nav) return;
    state.view = nav.view;
    state.side = state.mode === 'mobile' ? nav.side : 0;
    applyNavigation('next');
    setTimeout(function () {
      const active = book.querySelector('.view.active');
      if (!active) return;
      const el = active.querySelector('[data-photo-id="' + pid + '"]');
      if (!el) return;
      try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); } catch (e) {}
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
      setTimeout(function () { el.classList.remove('flash'); }, 1900);
    }, 90);
  }

  /* ------------------------------------------------------------------------
     9. Inline editing
     ------------------------------------------------------------------------ */
  function applyEdit(path, value) {
    const parts = path.split('.');
    if (parts[0] === 'trip') {
      const key = parts[1];
      state.trip[key] = value;
      if (key === 'period') {
        state.trip.periodAuto = value.trim() === '';
        if (state.trip.periodAuto) state.trip.period = computePeriod(state.trip.days);
      }
      scheduleSave();
    } else if (parts[0] === 'day') {
      const di = Number(parts[1]); const key = parts[2];
      const day = state.trip.days[di]; if (!day) return;
      day[key] = value;
      if (key === 'title') syncTocDay(di);
      scheduleSave();
    } else if (parts[0] === 'photo') {
      const p = state.photos.get(parts[1]); if (!p) return;
      p[parts[2]] = value;
      markDirtyPhoto(p);
      const loc = findPhotoLocation(p.id);
      if (loc) syncTocDay(loc.dayIndex);
      scheduleSave();
    }
  }
  function syncTocDay(di) {
    const day = state.trip.days[di]; if (!day) return;
    const titleEl = book.querySelector('[data-toc-title="' + di + '"]');
    if (titleEl) titleEl.textContent = day.title || '제목 없는 하루';
    const placesEl = book.querySelector('[data-toc-places="' + di + '"]');
    if (placesEl) { const places = placesPreview(day); placesEl.textContent = places; placesEl.hidden = !places; }
    const statsEl = book.querySelector('[data-stats]');
    if (statsEl) { const st = tripStats(state.trip); statsEl.textContent = st.days + '일 · ' + st.photos + '장 · ' + st.places + '곳'; }
  }
  function findPhotoLocation(pid) {
    for (let di = 0; di < state.trip.days.length; di += 1) {
      const ix = state.trip.days[di].photos.indexOf(pid);
      if (ix >= 0) return { dayIndex: di, index: ix };
    }
    return null;
  }
  function sortDayPhotos(day, extraMap) {
    day.photos.sort(function (a, b) {
      const pa = (extraMap && extraMap.get(a)) || state.photos.get(a);
      const pb = (extraMap && extraMap.get(b)) || state.photos.get(b);
      return String((pa && pa.takenAt) || '').localeCompare(String((pb && pb.takenAt) || ''));
    });
  }

  /* ------------------------------------------------------------------------
     10. Photo sheet
     ------------------------------------------------------------------------ */
  let psDeleteConfirm = false, psDeleteTimer = null;
  function resetPsDelete() {
    psDeleteConfirm = false; clearTimeout(psDeleteTimer);
    psDelete.classList.remove('confirm');
    psDelete.textContent = '사진 빼기';
  }
  function populatePhotoSheet() {
    const p = state.photos.get(sheetPhotoId);
    if (!p) return;
    psImg.src = photoSrc(p);
    const loc = findPhotoLocation(p.id);
    psIndex.textContent = loc ? ('PHOTO ' + pad2(state.photoNo.get(p.id) || 1) + ' · DAY ' + pad2(loc.dayIndex + 1)) : 'COVER PHOTO';
    psGps.textContent = (p.lat != null && p.lng != null)
      ? (Math.abs(p.lat).toFixed(4) + '°' + (p.lat >= 0 ? 'N' : 'S') + '  ' + Math.abs(p.lng).toFixed(4) + '°' + (p.lng >= 0 ? 'E' : 'W'))
      : 'GPS 없음';
    psPlace.value = p.place || '';
    psCaption.value = p.caption || '';
    psDate.value = p.date || '';
    const hasGps = p.lat != null && p.lng != null;
    if (psPin) psPin.hidden = hasGps;
    if (psLatLng) psLatLng.value = hasGps ? (p.lat + ', ' + p.lng) : '';
    const day = loc ? state.trip.days[loc.dayIndex] : null;
    psPrev.disabled = !loc || loc.index === 0;
    psNext.disabled = !loc || !day || loc.index === day.photos.length - 1;
    psHero.disabled = !loc || loc.index === 0;
    psHero.textContent = (loc && loc.index === 0) ? '✓ 이 날의 대표 사진' : '이 날의 대표 사진';
    const isCover = state.trip.coverPhotoId === p.id;
    psCover.disabled = isCover;
    psCover.textContent = isCover ? '✓ 표지 사진' : '표지 사진으로';
    resetPsDelete();
  }
  /** "40.1421, 94.6620" 같은 좌표 문자열을 위도·경도로 — 구글 지도에서 길게 눌러 복사한 값 */
  function parseLatLng(text) {
    const nums = String(text || '').match(/-?\d+(?:\.\d+)?/g) || [];
    if (nums.length < 2) return null;
    const lat = parseFloat(nums[0]), lng = parseFloat(nums[1]);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  }
  async function applyPhotoPin() {
    const p = state.photos.get(sheetPhotoId);
    if (!p) return;
    const pos = parseLatLng(psLatLng.value);
    if (!pos) {
      toast('위도, 경도 두 숫자를 넣어 주세요 — 예: 40.1421, 94.6620');
      psLatLng.focus();
      return;
    }
    p.lat = pos.lat; p.lng = pos.lng;
    markDirtyPhoto(p);
    await saveNow();
    renderBook();
    populatePhotoSheet();
    toast('지도에 핀을 찍었어요 — 목차의 동선 지도에 표시돼요');
  }
  function openPhotoSheet(pid) {
    const p = state.photos.get(pid); if (!p) return;
    sheetPhotoId = pid;
    populatePhotoSheet();
    photoSheet.hidden = false;
  }
  function closePhotoSheet(skipRender) {
    if (photoSheet.hidden) return;
    photoSheet.hidden = true;
    sheetPhotoId = null;
    resetPsDelete();
    saveNow();
    if (!skipRender) renderBook();
  }
  function refreshSheetView() {
    renderBook();
    populatePhotoSheet();
  }
  function movePhotoOrder(photo, dir) {
    const loc = findPhotoLocation(photo.id); if (!loc) return;
    const arr = state.trip.days[loc.dayIndex].photos;
    const j = loc.index + dir;
    if (j < 0 || j >= arr.length) return;
    const tmp = arr[loc.index]; arr[loc.index] = arr[j]; arr[j] = tmp;
    saveNow();
    state.view = state.photoNav.get(photo.id) ? state.photoNav.get(photo.id).view : 0;
    state.side = state.mode === 'mobile' && state.photoNav.get(photo.id) ? state.photoNav.get(photo.id).side : 0;
    if (state.mode === 'desktop') state.side = 0;
    refreshSheetView();
  }
  function makeHero(photo) {
    const loc = findPhotoLocation(photo.id); if (!loc) return;
    const arr = state.trip.days[loc.dayIndex].photos;
    arr.splice(loc.index, 1); arr.unshift(photo.id);
    saveNow();
    state.view = state.photoNav.get(photo.id) ? state.photoNav.get(photo.id).view : 0;
    state.side = 0;
    refreshSheetView();
    toast('이 날의 대표 사진으로 정했어요');
  }
  function makeCover(photo) {
    state.trip.coverPhotoId = photo.id;
    saveNow();
    state.view = 0; state.side = 0;
    refreshSheetView();
    toast('표지 사진으로 정했어요');
  }
  function changePhotoDate(photo, newDate) {
    if (!newDate || newDate === photo.date) return;
    const loc = findPhotoLocation(photo.id);
    if (!loc) { photo.date = newDate; markDirtyPhoto(photo); saveNow(); return; }
    const oldDay = state.trip.days[loc.dayIndex];
    oldDay.photos.splice(loc.index, 1);
    let target = state.trip.days.find(function (d) { return d.date === newDate; });
    if (!target) {
      target = { id: uid('d'), date: newDate, title: '', note: '', photos: [] };
      state.trip.days.push(target);
      state.trip.days.sort(function (a, b) { return a.date.localeCompare(b.date); });
    }
    target.photos.push(photo.id);
    sortDayPhotos(target);
    photo.date = newDate;
    markDirtyPhoto(photo);
    if (!oldDay.photos.length) {
      const ix = state.trip.days.indexOf(oldDay);
      if (ix >= 0) state.trip.days.splice(ix, 1);
    }
    if (state.trip.periodAuto) state.trip.period = computePeriod(state.trip.days);
    saveNow();
    state.view = 0; state.side = 0;
    renderBook();
    goToPhoto(photo.id);
    populatePhotoSheet();
    toast('날짜를 ' + dateShort(newDate) + '(으)로 옮겼어요');
  }
  async function deletePhoto(photo) {
    const id = photo.id;
    const loc = findPhotoLocation(id);
    if (loc) {
      const day = state.trip.days[loc.dayIndex];
      day.photos.splice(loc.index, 1);
      if (!day.photos.length) {
        const ix = state.trip.days.indexOf(day);
        if (ix >= 0) state.trip.days.splice(ix, 1);
      }
    }
    if (state.trip.coverPhotoId === id) {
      const allPids = [];
      state.trip.days.forEach(function (d) { d.photos.forEach(function (pid) { allPids.push(pid); }); });
      const all = allPids.map(function (pid) { return state.photos.get(pid); }).filter(Boolean);
      const landscape = all.find(function (p) { return p.w >= p.h; });
      state.trip.coverPhotoId = landscape ? landscape.id : (all[0] ? all[0].id : null);
    }
    state.photos.delete(id);
    if (blobUrls.has(id)) { try { URL.revokeObjectURL(blobUrls.get(id)); } catch (e) {} blobUrls.delete(id); }
    dirtyPhotos.delete(id);
    try { await dbDel('photos', id); } catch (e) {}
    if (state.trip.periodAuto) state.trip.period = computePeriod(state.trip.days);
    const viewId = state.photoNav.get(id);
    photoSheet.hidden = true; sheetPhotoId = null; resetPsDelete();
    if (viewId && viewId.view === state.view) { /* stay on current view, clamped in renderBook */ }
    await saveNow();
    renderBook();
    toast('사진을 뺐어요');
  }

  /* ------------------------------------------------------------------------
     11. Upload pipeline (EXIF + client-side resize + IndexedDB)
     ------------------------------------------------------------------------ */
  function showBusy(show, text, pct) {
    busy.hidden = !show;
    if (text) busyText.textContent = text;
    if (typeof pct === 'number') busyBar.style.width = Math.round(pct * 100) + '%';
  }
  function setBusy(text, pct) { busyText.textContent = text; busyBar.style.width = Math.round((pct || 0) * 100) + '%'; }

  function loadImageEl(url, cors) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      if (cors) img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load failed')); };
      img.src = url;
    });
  }
  async function extractExif(file) {
    let lat = null, lng = null, taken = null, takenFromFile = false;
    if (window.exifr) {
      try {
        const g = await window.exifr.gps(file);
        if (g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude)) {
          lat = Math.round(g.latitude * 1e6) / 1e6;
          lng = Math.round(g.longitude * 1e6) / 1e6;
        }
      } catch (e) {}
      try {
        const ex = await window.exifr.parse(file, ['DateTimeOriginal', 'CreateDate', 'ModifyDate']);
        const dt = ex && (ex.DateTimeOriginal || ex.CreateDate || ex.ModifyDate);
        if (dt instanceof Date && !isNaN(dt.getTime()) && dt.getFullYear() >= 1990) taken = dt;
      } catch (e) {}
    }
    if (!taken) {
      const lm = file.lastModified ? new Date(file.lastModified) : new Date();
      taken = lm.getFullYear() >= 1990 ? lm : new Date();
      takenFromFile = true; // EXIF 촬영시각이 없어 파일 수정시각을 쓴 경우 — 중복 판별에 '동시 촬영' 근거로 쓰지 않는다
    }
    return { lat: lat, lng: lng, taken: taken, takenFromFile: takenFromFile };
  }
  async function resizeImage(file, maxSide, quality) {
    let source = null, sw = 0, sh = 0, revoke = null;
    try {
      if ('createImageBitmap' in window) {
        try { source = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
        catch (e1) { source = await createImageBitmap(file); }
        sw = source.width; sh = source.height;
      }
    } catch (e2) { source = null; }
    if (!source) {
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImageEl(url);
        source = img; sw = img.naturalWidth; sh = img.naturalHeight;
      } finally {
        revoke = url;
      }
    }
    if (!sw || !sh) throw new Error('decode failed');
    const scale = Math.min(1, maxSide / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#f4f0e8';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    if (revoke) { try { URL.revokeObjectURL(revoke); } catch (e) {} }
    if (source && source.close) { try { source.close(); } catch (e) {} }
    const an = analyzeCanvas(canvas, w, h);
    let blob = null;
    try {
      blob = await new Promise(function (resolve, reject) {
        canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('toBlob failed')); }, 'image/jpeg', quality);
      });
    } finally {
      // iOS Safari 메모리 압박 완화 — 다 쓴 캔버스 버퍼를 즉시 버린다
      try { canvas.width = 0; canvas.height = 0; } catch (e) {}
    }
    return { blob: blob, w: w, h: h, an: an };
  }

  /* ------------------------------------------------------------------------
     11-b. 이미지 경량 분석 (dHash · 선명도 · 노출 · 스크린샷 의심)
     ------------------------------------------------------------------------ */
  const CUR_DEFAULT_TARGET = 24;
  const CUR_BLUR = 1500;
  const REASON_LABEL = { dup: '중복', blur: '흔들림', exp: '어두움/과노출', shot: '스크린샷 의심', quota: '정원 초과', date: '기간 밖', place: '지역 밖', manual: '내가 뺸' };
  function nextFrame() {
    return new Promise(function (resolve) {
      if (window.requestAnimationFrame) window.requestAnimationFrame(function () { setTimeout(resolve, 0); });
      else setTimeout(resolve, 0);
    });
  }
  /** 캠버스 → { hash(64bit dHash hex), c4(4x4 RGB 레이아웃 96hex), sharp(라플라시안 분산), bright(평균 0~255), dark/over(비율), ratio(w/h) } */
  function analyzeCanvas(canvas, w, h) {
    let hash = '0000000000000000';
    let c4 = '';
    let sharp = 0, bright = 128, dark = 0, over = 0;
    let ok = true;
    try {
      const hc = document.createElement('canvas'); hc.width = 9; hc.height = 8;
      const hx = hc.getContext('2d', { willReadFrequently: true });
      hx.drawImage(canvas, 0, 0, 9, 8);
      const hd = hx.getImageData(0, 0, 9, 8).data;
      let bits = '';
      for (let y = 0; y < 8; y += 1) {
        for (let x = 0; x < 8; x += 1) {
          const i1 = (y * 9 + x) * 4, i2 = i1 + 4;
          const l1 = 0.299 * hd[i1] + 0.587 * hd[i1 + 1] + 0.114 * hd[i1 + 2];
          const l2 = 0.299 * hd[i2] + 0.587 * hd[i2 + 1] + 0.114 * hd[i2 + 2];
          bits += l1 > l2 ? '1' : '0';
        }
      }
      hash = '';
      for (let i = 0; i < 64; i += 4) hash += parseInt(bits.slice(i, i + 4), 2).toString(16);
      const aw = 96, ah = Math.max(16, Math.round(96 * h / Math.max(1, w)));
      const ac = document.createElement('canvas'); ac.width = aw; ac.height = ah;
      const ax = ac.getContext('2d', { willReadFrequently: true });
      ax.drawImage(canvas, 0, 0, aw, ah);
      const ad = ax.getImageData(0, 0, aw, ah).data;
      // 비슷한 구도(중복 컷) 판별용 컬러 레이아웃 시그니처 — 96px 분석 캔버스를 4×4 칸으로 직접 평균(영역 평균)해 8bit hex 96자로
      const c4r = new Float64Array(16), c4g = new Float64Array(16), c4b = new Float64Array(16), c4n = new Float64Array(16);
      for (let yy = 0; yy < ah; yy += 1) {
        const by = Math.min(3, Math.floor(yy * 4 / ah));
        for (let xx = 0; xx < aw; xx += 1) {
          const bi = by * 4 + Math.min(3, Math.floor(xx * 4 / aw));
          const j0 = (yy * aw + xx) * 4;
          c4r[bi] += ad[j0]; c4g[bi] += ad[j0 + 1]; c4b[bi] += ad[j0 + 2]; c4n[bi] += 1;
        }
      }
      let chex = '';
      for (let i = 0; i < 16; i += 1) {
        const nn = c4n[i] || 1;
        chex += ('0' + Math.round(c4r[i] / nn).toString(16)).slice(-2) + ('0' + Math.round(c4g[i] / nn).toString(16)).slice(-2) + ('0' + Math.round(c4b[i] / nn).toString(16)).slice(-2);
      }
      c4 = chex;
      const gray = new Float32Array(aw * ah);
      let sum = 0, dk = 0, ov = 0;
      for (let i = 0; i < aw * ah; i += 1) {
        const j = i * 4;
        const y = 0.299 * ad[j] + 0.587 * ad[j + 1] + 0.114 * ad[j + 2];
        gray[i] = y; sum += y;
        if (y < 28) dk += 1;
        if (y > 238) ov += 1;
      }
      let ls = 0, lq = 0, ln = 0;
      for (let yy = 1; yy < ah - 1; yy += 1) {
        for (let xx = 1; xx < aw - 1; xx += 1) {
          const i = yy * aw + xx;
          const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - aw] - gray[i + aw];
          ls += lap; lq += lap * lap; ln += 1;
        }
      }
      const meanL = ln ? ls / ln : 0;
      sharp = ln ? Math.max(0, lq / ln - meanL * meanL) : 0;
      const n = aw * ah;
      bright = sum / n; dark = dk / n; over = ov / n;
      hc.width = 0; hc.height = 0; ac.width = 0; ac.height = 0; // 임시 캔버스 버퍼 즉시 해제
    } catch (e) { ok = false; /* canvas taint 등 — 기본값 유지 */ }
    return {
      hash: hash, c4: c4, sharp: Math.round(sharp), bright: Math.round(bright),
      dark: Math.round(dark * 1000) / 1000, over: Math.round(over * 1000) / 1000,
      ratio: Math.round((w / Math.max(1, h)) * 1000) / 1000, ok: ok
    };
  }
  /** 구글 포토 사진을 캔버스로 못 읽었을 때(Worker 없음·CORS 차단) 안전 폴백: 해상도·비율만 */
  function gpNoVisAnalysis(p) {
    const ratio = (p && p.w && p.h) ? Math.round((p.w / p.h) * 1000) / 1000 : 1.33;
    return { hash: '', sharp: null, bright: null, dark: 0, over: 0, ratio: ratio, noVis: true };
  }
  async function analyzeGpPhoto(p) {
    const thumb = gpThumbUrl(p, 360);
    if (thumb) {
      try {
        const img = await loadImageEl(thumb, true);
        const iw = img.naturalWidth || p.w || 360, ih = img.naturalHeight || p.h || 270;
        const scale = Math.min(1, 720 / Math.max(iw, ih));
        const cw = Math.max(1, Math.round(iw * scale)), ch = Math.max(1, Math.round(ih * scale));
        const c = document.createElement('canvas'); c.width = cw; c.height = ch;
        c.getContext('2d').drawImage(img, 0, 0, cw, ch);
        const an = analyzeCanvas(c, cw, ch);
        c.width = 0; c.height = 0;
        if (an.ok) return an;
      } catch (e) { /* 썸네일 프록시 실패 → 메타데이터 폴백 */ }
    }
    return gpNoVisAnalysis(p);
  }
  async function analyzePhoto(p) {
    // v7 이전에 저장된 분석값(c4 시그니처 없음)도 한 번 다시 분석해 중복 판별을 강화한다 (noVis 폴백은 재시도 안 함)
    if (p.an && (p.an.c4 || p.an.noVis)) return p.an;
    if (p.gp) {
      p.an = await analyzeGpPhoto(p);
      markDirtyPhoto(p);
      return p.an;
    }
    try {
      const img = await loadImageEl(photoSrc(p));
      const iw = img.naturalWidth || p.w || 1, ih = img.naturalHeight || p.h || 1;
      const scale = Math.min(1, 1200 / Math.max(iw, ih));
      const cw = Math.max(1, Math.round(iw * scale)), ch = Math.max(1, Math.round(ih * scale));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      c.getContext('2d').drawImage(img, 0, 0, cw, ch);
      p.an = analyzeCanvas(c, cw, ch);
      markDirtyPhoto(p);
    } catch (e) {
      p.an = { hash: '0000000000000000', sharp: 0, bright: 128, dark: 0, over: 0, ratio: (p.w && p.h) ? Math.round((p.w / p.h) * 1000) / 1000 : 1.33 };
    }
    return p.an;
  }
  async function ensureAnalysis(list) {
    for (const p of list) {
      if (!p.an || !(p.an.c4 || p.an.noVis)) await analyzePhoto(p);
    }
  }
  function qualityFlags(p) {
    const a = p.an || {};
    const ratio = a.ratio != null ? a.ratio : ((p.w && p.h) ? p.w / p.h : 1.33);
    return {
      shot: ratio < 0.55 || ratio > 2.05 || /screenshot|스크린샷|截屏|屏幕快照|screen[ _-]?shot/i.test(p.name || ''),
      exp: a.bright != null && (a.bright < 55 || a.bright > 212 || a.dark > 0.6 || a.over > 0.55),
      blur: a.sharp != null && a.sharp < CUR_BLUR
    };
  }
  function photoScore(p) {
    const a = p.an || {};
    if (a.bright == null) {
      // 시각 분석 없음(구글 포토 폴백) → 해상도·비율 기반 점수 (픽셀 많은 컷 우선, 파노라마·스크린샷 비율은 감점)
      const ratio = a.ratio != null ? a.ratio : ((p.w && p.h) ? p.w / p.h : 1.33);
      const area = Math.sqrt(Math.max(0, (p.w || 0) * (p.h || 0)));
      const ext = (ratio < 0.55 || ratio > 2.05) ? 0.55 : 1;
      return Math.round(Math.min(120, area / 45) * ext);
    }
    const sharpPart = Math.sqrt(Math.max(0, a.sharp || 0)) * 2.2;
    const expPart = Math.max(0, 1 - Math.abs(a.bright - 128) / 128) * 60;
    return sharpPart + expPart - (a.dark || 0) * 150 - (a.over || 0) * 150;
  }
  function hammingHex(a, b) {
    if (!a || !b || a.length !== b.length) return 99;
    let d = 0;
    for (let i = 0; i < a.length; i += 1) {
      let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
      if (!isFinite(x)) return 99;
      while (x) { d += x & 1; x >>= 1; }
    }
    return d;
  }
  function photoTime(p) {
    const t = Date.parse(p.takenAt || '');
    if (isFinite(t)) return t;
    return parseDateStr(p.date).getTime();
  }
  function photoHour(p) {
    const t = Date.parse(p.takenAt || '');
    if (isFinite(t)) return new Date(t).getHours();
    return 12;
  }
  function timeSlot(p) { const h = photoHour(p); return h < 12 ? 0 : (h < 18 ? 1 : 2); }
  function placeKey(p) {
    if (p.lat != null && p.lng != null) return Math.round(p.lat / 0.02) + '_' + Math.round(p.lng / 0.02);
    return String(p.place || 'x').trim().toLowerCase();
  }

  /* ------------------------------------------------------------------------
     11-c. 1단계 무료 큐레이션 (중복 묶음 · 저품질 제외 · 목표 장수 균형 배분)
     ------------------------------------------------------------------------ */
  function curOf(trip) {
    if (!trip.curation) trip.curation = { target: CUR_DEFAULT_TARGET, filters: { from: '', to: '', region: null, keyword: '' }, source: 'auto', updatedAt: 0 };
    if (!trip.curation.filters) trip.curation.filters = { from: '', to: '', region: null, keyword: '' };
    return trip.curation;
  }
  /** 사용자가 직접 뺀/살린 잠금은 lockSource:'manual', AI 편집장이 건 잠금은 'ai'(구버전 데이터는 lockSource 없음).
   *  목표 장수를 바꾸면 AI 잠금만 풀고, 직접 만진 잠금은 그대로 존중한다. */
  function isManualLock(p) {
    if (!p || !p.lock) return false;
    if (p.lockSource) return p.lockSource === 'manual';
    return p.lockReason === 'manual' || p.lockReason === 'dup';
  }
  function clearLock(p) { p.lock = null; p.lockReason = null; p.lockGroup = null; p.lockSource = null; }
  function clearLocks(trip) {
    tripPhotos(trip).forEach(function (p) { clearLock(p); });
  }
  /** AI 편집장이 건 잠금만 해제 — 바뀐 게 있으면 true */
  function clearAiLocks(trip) {
    let changed = false;
    tripPhotos(trip).forEach(function (p) {
      if (!p.lock || isManualLock(p)) return;
      clearLock(p); markDirtyPhoto(p); changed = true;
    });
    return changed;
  }
  /* ---- 같은 구도(중복 컷) 판별 — dHash + 4×4 컬러 레이아웃 시그니처 + 촬영 시각 근접 ---- */
  const anGridCache = new WeakMap();
  function anGrid(an) {
    if (!an || typeof an.c4 !== 'string' || an.c4.length !== 96) return null;
    let g = anGridCache.get(an);
    if (g) return g;
    const r = new Float32Array(16), gg = new Float32Array(16), b = new Float32Array(16), l = new Float32Array(16);
    for (let i = 0; i < 16; i += 1) {
      const p = i * 6;
      r[i] = parseInt(an.c4.slice(p, p + 2), 16) || 0;
      gg[i] = parseInt(an.c4.slice(p + 2, p + 4), 16) || 0;
      b[i] = parseInt(an.c4.slice(p + 4, p + 6), 16) || 0;
      l[i] = 0.299 * r[i] + 0.587 * gg[i] + 0.114 * b[i];
    }
    g = { r: r, g: gg, b: b, l: l };
    anGridCache.set(an, g);
    return g;
  }
  function gridDist(a, b) {
    let gs = 0, cs = 0;
    for (let i = 0; i < 16; i += 1) {
      gs += Math.abs(a.l[i] - b.l[i]);
      cs += Math.abs(a.r[i] - b.r[i]) + Math.abs(a.g[i] - b.g[i]) + Math.abs(a.b[i] - b.b[i]);
    }
    return { g: gs / 16, c: cs / 48 };
  }
  /** 두 사진이 사실상 같은 컷인지 — 해시(구도 그라디언트)·컬러 배치·촬영 시각 근접을 함께 본다.
   *  · 해시만 비슷한 다른 장면(하늘 그라디언트 등)을 중복으로 묶지 않도록 컬러 배치가 비슷할 때만.
   *  · 같은 순간 연속촬영(30초 이내)은 해시가 조금 멀어도 4×4 컬러·명암 배치가 거의 같으면 같은 컷으로 본다.
   *    (실제 둔황 앨범 480장 실측: g4<=19 & c4<=19 & 30초 이내일 때 같은 구도 연사만 묶이고 다른 장면 오탐 0)
   *  · EXIF 시각이 없어 파일 수정시각을 쓴 사진(timeFromFile)끼리는 시각을 근거로 쓰지 않는다. */
  function anPairDup(a, b, h, dt, relTime) {
    const ga = anGrid(a.an), gb = anGrid(b.an);
    if (ga && gb) {
      const d = gridDist(ga, gb);
      if (h <= 5 && d.c <= 10) return true;
      if (relTime && dt <= 120000 && h <= 10 && d.c <= 10) return true;
      if (relTime && dt <= 30000 && d.g <= 19 && d.c <= 19) return true;
      return false;
    }
    // 시그니처가 없으면(분석 실패·구버전) 해시만으로 보수적으로
    return (relTime && h <= 10 && dt <= 120000) || h <= 5;
  }
  function photoPairDup(a, b) {
    const ha = a && a.an && a.an.hash, hb = b && b.an && b.an.hash;
    if (!ha || !hb) return false;
    const h = hammingHex(ha, hb);
    const dt = Math.abs(photoTime(a) - photoTime(b));
    const relTime = !(a.timeFromFile || b.timeFromFile);
    return anPairDup(a, b, h, dt, relTime);
  }
  function buildDupGroups(photos) {
    const n = photos.length;
    const parent = photos.map(function (_, i) { return i; });
    function find(i) { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
    function union(a, b) { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; }
    const times = photos.map(photoTime);
    const hashes = photos.map(function (p) { return (p.an && p.an.hash) || ''; });
    const grids = photos.map(function (p) { return anGrid(p.an); });
    const sf = photos.map(function (p) { return !!p.timeFromFile; });
    for (let i = 0; i < n; i += 1) {
      if (!hashes[i] && !grids[i]) continue;
      for (let j = i + 1; j < n; j += 1) {
        if (!hashes[j] && !grids[j]) continue;
        const h = (hashes[i] && hashes[j]) ? hammingHex(hashes[i], hashes[j]) : 99;
        if (h > 10 && !(grids[i] && grids[j])) continue;
        const dt = Math.abs(times[i] - times[j]);
        if (!(grids[i] && grids[j]) && !(sf[i] || sf[j]) && h > 5 && dt > 120000) continue;
        if (anPairDup(photos[i], photos[j], h, dt, !(sf[i] || sf[j]))) union(i, j);
      }
    }
    const buckets = new Map();
    photos.forEach(function (p, i) {
      const r = find(i);
      if (!buckets.has(r)) buckets.set(r, []);
      buckets.get(r).push(p.id);
    });
    const dupOf = new Map();
    const groups = new Map();
    let gi = 0;
    buckets.forEach(function (pids) {
      if (pids.length < 2) return;
      gi += 1;
      const gid = 'g' + gi;
      groups.set(gid, pids);
      pids.forEach(function (id) { dupOf.set(id, gid); });
    });
    return { dupOf: dupOf, groups: groups };
  }
  function pickBalanced(list, target) {
    const buckets = new Map();
    list.forEach(function (p) {
      const key = String(p.date || '?') + '|' + timeSlot(p);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(p);
    });
    const keys = Array.from(buckets.keys()).sort();
    const queues = keys.map(function (k) {
      const items = buckets.get(k).slice().sort(function (a, b) { return photoScore(b) - photoScore(a); });
      const byPlace = new Map();
      items.forEach(function (p) {
        const pk = placeKey(p);
        if (!byPlace.has(pk)) byPlace.set(pk, []);
        byPlace.get(pk).push(p);
      });
      const pkeys = Array.from(byPlace.keys()).sort(function (a, b) { return photoScore(byPlace.get(b)[0]) - photoScore(byPlace.get(a)[0]); });
      const q = [];
      let more = true;
      while (more) {
        more = false;
        for (const pk of pkeys) {
          const arr = byPlace.get(pk);
          if (arr.length) { q.push(arr.shift()); more = true; }
        }
      }
      return q;
    });
    const out = [];
    let guard = 0;
    while (out.length < target && guard < 100000) {
      guard += 1;
      let added = false;
      for (const q of queues) {
        if (q.length) { out.push(q.shift()); added = true; }
        if (out.length >= target) break;
      }
      if (!added) break;
    }
    return out;
  }
  function ensureCoverKept(trip) {
    const cur = trip.coverPhotoId ? state.photos.get(trip.coverPhotoId) : null;
    if (cur && isKeptPhoto(cur)) return;
    const kept = tripPhotos(trip).filter(isKeptPhoto);
    const land = kept.filter(function (p) { return (p.w || 1) >= (p.h || 1); }).sort(function (a, b) { return photoScore(b) - photoScore(a); });
    const pick = land[0] || kept.slice().sort(function (a, b) { return photoScore(b) - photoScore(a); })[0];
    trip.coverPhotoId = pick ? pick.id : null;
  }
  function curationSummary(trip) {
    const photos = tripPhotos(trip);
    const out = photos.filter(function (p) { return p.cur && p.cur.st === 'out'; });
    const byReason = {};
    out.forEach(function (p) { const r = p.cur.reason || 'manual'; byReason[r] = (byReason[r] || 0) + 1; });
    const keptPhotos = photos.filter(isKeptPhoto);
    const missingCaptions = keptPhotos.filter(function (p) { return !String(p.caption || '').trim(); }).length;
    return { total: photos.length, kept: keptPhotos.length, out: out.length, byReason: byReason, target: curOf(trip).target, source: curOf(trip).source, missingCaptions: missingCaptions };
  }
  async function applyCuration(opts) {
    opts = opts || {};
    const trip = state.trip;
    if (!trip) return null;
    const cur = curOf(trip);
    if (opts.target != null) {
      cur.target = Math.max(0, Math.min(999, Number(opts.target) || 0));
      // 목표 장수를 바꾸면 AI가 걸었던 잠금은 풀고 새 목표대로 다시 고른다 — 사용자가 직접 뺸/살린 잠금은 유지
      if (clearAiLocks(trip) && cur.source === 'ai') cur.source = 'auto';
    }
    if (opts.clearLocks) clearLocks(trip);
    if (opts.source) cur.source = opts.source;
    const all = tripPhotos(trip);
    await ensureAnalysis(all);
    const filt = cur.filters || {};
    const keyword = (filt.keyword || '').trim().toLowerCase();
    const outReason = new Map();
    const groupOf = new Map();
    const inScope = [];
    all.forEach(function (p) {
      let fr = '';
      if (filt.from && p.date < filt.from) fr = 'date';
      else if (filt.to && p.date > filt.to) fr = 'date';
      else if (keyword) {
        const hay = ((p.place || '') + ' ' + (p.name || '')).toLowerCase();
        if (hay.indexOf(keyword) < 0) fr = 'place';
      } else if (filt.region) {
        const r = filt.region;
        if (p.lat == null || p.lng == null || Math.abs(p.lat - r.lat) > r.r || Math.abs(p.lng - r.lng) > r.r) fr = 'place';
      }
      if (fr) outReason.set(p.id, fr); else inScope.push(p);
    });
    const dup = buildDupGroups(inScope);
    const byId = new Map(all.map(function (p) { return [p.id, p]; }));
    const candidates = [];
    dup.groups.forEach(function (pids, gid) {
      pids.forEach(function (id) { groupOf.set(id, gid); });
      const members = pids.map(function (id) { return byId.get(id); }).filter(Boolean);
      const flagCount = function (p) { const f = qualityFlags(p); return (f.shot ? 1 : 0) + (f.exp ? 1 : 0) + (f.blur ? 1 : 0); };
      members.sort(function (a, b) { return (flagCount(a) - flagCount(b)) || (photoScore(b) - photoScore(a)); });
      members.slice(1).forEach(function (m) { outReason.set(m.id, 'dup'); });
      const lockedKeep = members.find(function (m) { return m.lock === 'keep' && isManualLock(m); })
        || members.find(function (m) { return m.lock === 'keep'; });
      candidates.push(lockedKeep || members[0]);
    });
    const inGroup = new Set();
    dup.groups.forEach(function (pids) { pids.forEach(function (id) { inGroup.add(id); }); });
    inScope.forEach(function (p) { if (!inGroup.has(p.id)) candidates.push(p); });
    const alive = [];
    candidates.forEach(function (p) {
      const f = qualityFlags(p);
      const lockedIn = p.lock === 'keep';
      if (!lockedIn && f.shot) outReason.set(p.id, 'shot');
      else if (!lockedIn && f.exp) outReason.set(p.id, 'exp');
      else if (!lockedIn && f.blur) outReason.set(p.id, 'blur');
      else alive.push(p);
    });
    const target = cur.target | 0;
    let picked;
    if (!target || alive.length <= target) picked = alive.slice();
    else picked = pickBalanced(alive, target);
    const pickedSet = new Set(picked.map(function (p) { return p.id; }));
    alive.forEach(function (p) { if (!pickedSet.has(p.id)) outReason.set(p.id, 'quota'); });
    all.forEach(function (p) {
      const fr = outReason.get(p.id);
      if (fr === 'date' || fr === 'place') return;
      if (p.lock === 'keep') outReason.delete(p.id);
      else if (p.lock === 'out') {
        // v8: AI가 뺸 컷(lockSource 'ai')은 이미 다른 이유(중복·흔들림·노출 등)로 빠진 사진의 이유를 덮어쓰지 않는다
        if (p.lockSource === 'ai' && outReason.has(p.id)) return;
        outReason.set(p.id, p.lockReason || 'manual');
      }
    });
    all.forEach(function (p) {
      const r = outReason.get(p.id);
      p.cur = r ? { st: 'out', reason: r, group: groupOf.get(p.id) || p.lockGroup || null } : { st: 'keep', reason: '', group: groupOf.get(p.id) || null };
      markDirtyPhoto(p);
    });
    ensureCoverKept(trip);
    cur.updatedAt = Date.now();
    const saveRes = await saveNow();
    if (state.trip && state.trip.id === trip.id) {
      renderBook();
      if (!curationSheet.hidden) renderCurationSheet();
    }
    const summary = curationSummary(trip);
    summary.saved = !!(saveRes && saveRes.ok);
    summary.saveError = (saveRes && !saveRes.ok) ? String((saveRes.error && saveRes.error.message) || saveRes.error || '') : '';
    return summary;
  }

  /* ------------------------------------------------------------------------
     11-d. Gemini API 키 모듈 — ml-repo/public/js/zh-reader.js 검증본 그대로 이식
     (AQ. 새 형식·AIza… 예전 형식 모두 받음 · 키는 localStorage 에만 저장)
     ------------------------------------------------------------------------ */
  var GEMINI_LS = 'voyage.gemini.v1';
  var GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';
  // 검증 모듈(은서 다국어 놀이터 12-21 zh-reader.js)과 같은 기본·예비 모델.
  // 사용량(429)·과부하(503)면 잠시 뒤 다시 묻고, 그래도 막히면 예비 Flash 모델로 바꿔 쓴다.
  var GEMINI_FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash-lite'];
  var GEMINI_RETRY_DELAYS = [1200, 2500];
  var GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/models/';
  function readLS(key, fallback) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } }
  function writeLS(key, val) { try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  /** 이 기기에 저장해 둔 키를 그대로 돌려준다(복사하면서 붙은 앞뒤 공백만 떼어 낸다) */
  function cleanKey(key) { return String(key == null ? '' : key).trim(); }
  /** 모델 이름 정리 — 붙여넣다 따라온 앞뒤 공백과 `models/` 접두사를 떼어 낸다 */
  function geminiNormModel(m) { return String(m == null ? '' : m).trim().replace(/^models\//i, '').trim(); }
  function geminiConfig() {
    const cfg = readLS(GEMINI_LS, null) || {};
    return { key: cleanKey(cfg.key), model: geminiNormModel(cfg.model) || GEMINI_DEFAULT_MODEL };
  }
  function geminiReady() { return Boolean(geminiConfig().key); }
  /** 키 모양 검사 — 새 형식(AQ.…)과 예전 형식(AIza…)을 모두 받는다. 막는 것은 빈 키·가운데 공백·너무 짧은 키뿐. */
  function geminiKeyProblem(key) {
    const k = String(key == null ? '' : key).trim();
    if (!k) return 'empty';
    if (/\s/.test(k)) return 'space';
    if (k.length < 8) return 'short';
    return '';
  }
  function saveGeminiConfig(key, model) {
    writeLS(GEMINI_LS, { key: cleanKey(key), model: geminiNormModel(model) || GEMINI_DEFAULT_MODEL });
  }
  /** 지금 쓰는 모델 → 기본 모델 → 예비 모델 순서(겹치는 이름은 한 번만) */
  function geminiModelChain(primary) {
    const chain = [];
    [primary || GEMINI_DEFAULT_MODEL, GEMINI_DEFAULT_MODEL].concat(GEMINI_FALLBACK_MODELS).forEach(function (m) {
      const name = geminiNormModel(m);
      if (name && chain.indexOf(name) < 0) chain.push(name);
    });
    return chain;
  }
  function geminiError(err) {
    const c = (err && err.code) || '';
    if (c === 'no_key') return 'API 키가 없어요';
    if (c === 'bad_key') {
      const s = Number(err && err.status) || 0;
      if (s === 404) return '모델 이름이 맞지 않아요 — 모델 칸을 확인해 주세요';
      return 'API 키가 맞지 않아요 — 키를 다시 확인해 주세요';
    }
    if (c === 'rate') return '잠깐 사용량이 넘었어요 — 잠시 후 다시 눌러 주세요(429)';
    if (c === 'busy') return '구글 서버가 잠시 혼잡해요 — 잠시 후 다시 눌러 주세요(' + (Number(err && err.status) || 503) + ')';
    if (c === 'network') return 'Gemini에 연결하지 못했어요 — 인터넷을 확인해 주세요';
    if (c === 'invalid_json') return 'Gemini 응답을 읽지 못했어요 — 한 번 더 눌러 주세요';
    if (c === 'no_thumbs') return '사진 썸네일을 읽지 못했어요 — Worker 주소가 올바른지 확인해 주세요';
    return 'Gemini가 응답하지 못했어요' + (err && err.status ? ' (HTTP ' + err.status + ')' : '');
  }
  /** HTTP 상태를 오류 종류로 — 429·5xx(과부하)는 잠시 뒤 다시 해 볼 수 있다 */
  function geminiHttpError(status, text) {
    const s = Number(status) || 0;
    let code = 'failed';
    if (s === 429) code = 'rate';
    else if (s === 500 || s === 502 || s === 503 || s === 504 || s === 529) code = 'busy';
    else if (s >= 400 && s < 500) code = 'bad_key';
    return { code: code, status: s, detail: String(text || '').slice(0, 200) };
  }
  function geminiRetryable(err) {
    const c = err && err.code;
    return c === 'busy' || c === 'rate' || c === 'network';
  }
  function geminiWait(ms) { return new Promise(function (resolve) { window.setTimeout(resolve, ms); }); }
  /** Gemini generateContent 한 번 호출 — 실패는 분류한 오류 개체로 던진다 */
  function geminiOnce(model, content, opts) {
    const cfg = geminiConfig();
    let ctl = null;
    let timer = null;
    try { ctl = window.AbortController ? new window.AbortController() : null; } catch (e) { ctl = null; }
    if (ctl) timer = window.setTimeout(function () { try { ctl.abort(); } catch (e) {} }, (opts && opts.timeout) || 60000);
    return window.fetch(GEMINI_API + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: content }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (!res.ok) {
        return res.text().then(function (text) { throw geminiHttpError(res.status, text); });
      }
      return res.json();
    }).then(function (json) {
      let text = '';
      try { text = (json.candidates[0].content.parts || []).map(function (p) { return p.text || ''; }).join(''); } catch (e) { text = ''; }
      try {
        return JSON.parse(String(text).replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, ''));
      } catch (e) { throw { code: 'invalid_json' }; }
    }).catch(function (err) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (err && err.code) throw err;
      if (ctl && ctl.signal && ctl.signal.aborted) throw { code: 'network', timedOut: true, detail: 'timeout' };
      throw { code: 'network', detail: String((err && err.message) || err) };
    });
  }
  /** 한 모델에 차례로 시도 — 다시 해 볼 만한 오류면 delays 순서대로 쉬었다 다시 묻는다 */
  function geminiTryModel(model, content, opts, delays) {
    let attempt = 0;
    function go() {
      return geminiOnce(model, content, opts).then(function (out) {
        opts.usedModel = model;
        return out;
      }).catch(function (err) {
        if (geminiRetryable(err) && !err.timedOut && attempt < delays.length) {
          const wait = delays[attempt];
          attempt += 1;
          return geminiWait(wait).then(go);
        }
        throw err;
      });
    }
    return go();
  }
  /** Gemini generateContent 호출 — JSON 응답만 받는다.
   *  429·503·일시적 네트워크 오류면 1.2초·2.5초 뒤 같은 모델에 다시 묻고, 그래도 막히면 예비 Flash 모델로 바꿔 시도한다.
   *  실제로 응답한 모델은 opts.usedModel 에 남는다. */
  function geminiJson(parts, opts) {
    const cfg = geminiConfig();
    if (!cfg.key) return Promise.reject({ code: 'no_key' });
    const content = typeof parts === 'string' ? [{ text: parts }] : parts;
    const options = opts || {};
    const chain = geminiModelChain(options.model || cfg.model || GEMINI_DEFAULT_MODEL);
    let job = geminiTryModel(chain[0], content, options, GEMINI_RETRY_DELAYS);
    chain.slice(1).forEach(function (model) {
      job = job.catch(function (err) {
        if (!geminiRetryable(err)) throw err;
        return geminiTryModel(model, content, options, [GEMINI_RETRY_DELAYS[0]]).catch(function (fallbackErr) {
          if (geminiRetryable(fallbackErr)) throw fallbackErr;
          throw err;
        });
      });
    });
    return job;
  }

  /* ------------------------------------------------------------------------
     11-e. 2단계 Gemini AI 편집장
     ------------------------------------------------------------------------ */
  function regionClusters(photos) {
    const map = new Map();
    photos.forEach(function (p) {
      if (p.lat == null || p.lng == null) return;
      const key = (Math.round(p.lat * 2) / 2).toFixed(1) + ',' + (Math.round(p.lng * 2) / 2).toFixed(1);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    });
    const list = [];
    map.forEach(function (members, key) {
      let lat = 0, lng = 0, minLat = 90, maxLat = -90, minLng = 180, maxLng = -180, label = '';
      members.forEach(function (p) {
        lat += p.lat; lng += p.lng;
        minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
        minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng);
        if (!label && p.place) label = String(p.place).split('·')[0].trim();
      });
      lat /= members.length; lng /= members.length;
      const r = Math.max(0.18, Math.max(maxLat - lat, lat - minLat, maxLng - lng, lng - minLng) + 0.1);
      list.push({
        key: key, lat: lat, lng: lng, r: Math.round(r * 1000) / 1000, n: members.length,
        label: label || (Math.abs(lat).toFixed(2) + '°' + (lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(lng).toFixed(2) + '°' + (lng >= 0 ? 'E' : 'W'))
      });
    });
    list.sort(function (a, b) { return b.n - a.n; });
    return list;
  }
  /* ---- ✨ AI 편집장 v8: 목표 장수 정확히 · 배치 처리 · 중복 컷 방지 · 에디터스 노트 ----
   * · 목표(cur.target)가 45장을 넘거나 전체(0)여도 동작하도록, 후보를 AI_BATCH_MAX(45장) 단위 배치로 나눠
   *   편집장에게 묻고 배치마다 받은 best·captions·dayTitles·dayNotes 를 합쳐 최종 결과를 만든다.
   * · 후보 풀은 목표 장수에 비례해 넓힌다(45장 이상). target=0(전체)이면 품질·중복을 통과한 모든 사진. */
  const AI_BATCH_MAX = 45;
  function aiEligible(trip) {
    const pool = tripPhotos(trip).filter(function (p) { return p.cur && (p.cur.st === 'keep' || p.cur.reason === 'quota'); });
    pool.sort(function (a, b) { return (photoTime(a) - photoTime(b)) || (photoScore(b) - photoScore(a)); });
    return pool;
  }
  /** 이번 AI 실행이 최종적으로 고를 사진 수 — target=0(전체)이면 통과한 사진 모두 */
  function aiWantCount(trip, cands) {
    const cur = curOf(trip);
    const total = cands ? cands.length : aiEligible(trip).length;
    return cur.target > 0 ? Math.min(cur.target, total) : total;
  }
  function aiCandidates(trip) {
    const pool = aiEligible(trip);
    const cur = curOf(trip);
    if (!cur.target) return pool; // 목표 전체 → 통과한 사진 모두
    const want = Math.min(cur.target, pool.length);
    const poolSize = Math.min(pool.length, Math.max(45, Math.ceil(want * 1.5)));
    if (pool.length <= poolSize) return pool;
    const picked = pickBalanced(pool.slice().sort(function (a, b) { return photoScore(b) - photoScore(a); }), poolSize);
    picked.sort(function (a, b) { return photoTime(a) - photoTime(b); });
    return picked;
  }
  /** 후보를 AI_BATCH_MAX 단위로 나누고, 배치 크기 비율대로 목표 장수를 배분(배분 합 = 정확히 want) */
  function planAiBatches(cands, want) {
    const batches = [];
    for (let i = 0; i < cands.length; i += AI_BATCH_MAX) batches.push(cands.slice(i, i + AI_BATCH_MAX));
    const total = Math.max(1, cands.length);
    const quotas = batches.map(function (list) { return Math.floor(want * list.length / total); });
    let left = want - quotas.reduce(function (a, b) { return a + b; }, 0);
    const order = batches.map(function (_, i) { return i; }).sort(function (a, b) {
      const fa = (want * batches[a].length / total) - quotas[a];
      const fb = (want * batches[b].length / total) - quotas[b];
      return fb - fa;
    });
    for (let k = 0; k < order.length && left > 0; k += 1) {
      const i = order[k];
      if (quotas[i] < batches[i].length) { quotas[i] += 1; left -= 1; }
    }
    return batches.map(function (list, i) { return { list: list, quota: quotas[i], index: i, count: batches.length }; });
  }
  function voyageAiPrompt(target, n, opts) {
    opts = opts || {};
    const batch = opts.count > 1;
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      (batch
        ? 'This is batch ' + (opts.index + 1) + ' of ' + opts.count + ' — you will get ' + n + ' candidate travel photos from this batch only.'
        : 'You will get ' + n + ' candidate travel photos.') + ' Before each image there is one JSON text line with its exact id:',
      '{"id":"p-xxxxxxx","takenAt":"...","gps":"lat,lng","place":"..."}',
      'Choose the best ' + target + ' photos from the candidates and write short Korean copy.',
      'Return ONLY a JSON object in exactly this shape:',
      '{"title":"...","subtitle":"...","cover":"p-xxxxxxx","best":["p-xxxxxxx", ...],"dayTitles":{"YYYY-MM-DD":"..."},"dayNotes":{"YYYY-MM-DD":"..."},"captions":{"p-xxxxxxx":"..."}}',
      'Rules:',
      '- "best" must be an array of exactly ' + target + ' plain id strings taken ONLY from the candidate JSON lines, in magazine order. Never wrap an id in another object here.',
      '- Never choose two near-identical frames: burst shots or the same pose/composition taken seconds apart — pick ONLY the single best frame of each moment.',
      '- "cover" is one plain id string from "best" (a wide landscape with calm space for a title).',
      '- "title": 2-4 words, English or Korean, evocative, no quotes.',
      '- "subtitle": one short evocative Korean line.',
      '- "dayTitles": one short poetic Korean title per date (YYYY-MM-DD) that has photos.',
      '- "dayNotes": for EVERY date (YYYY-MM-DD) that has photos, an editor’s note of 2-3 warm, evocative Korean sentences about that day’s mood and flow (<= 160 characters, no emoji, no quotes). It is printed at the top of that day’s EDITOR’S NOTE page, so make it feel like the intro of a magazine chapter.',
      '- "captions" MUST be an object with one entry for EVERY id in "best". Each key must be the exact plain id (for example "p-abc123") with NO "ID:" prefix or quotes; each value is one short warm Korean sentence (no emoji, <= 45 characters).',
      '- Never invent IDs. No markdown, no commentary. Do not omit any caption.'
    ].join('\n');
  }
  function voyageCaptionPrompt(ids) {
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      'Write one short warm Korean caption for EVERY selected photo id below (no emoji, <= 45 characters).',
      'The selected photo ids are: ' + ids.join(', '),
      'Return ONLY JSON in this exact shape:',
      '{"captions":{' + ids.map(function (id) { return JSON.stringify(id) + '":"..."'; }).join(',') + '}}',
      'Rules: every key must be one of the exact plain ids above, with NO "ID:" prefix. Do not add extra ids, markdown, or commentary.'
    ].join('\n');
  }
  async function makeThumbPart(p, size) {
    try {
      const isGp = Boolean(p && (p.gp || p.src === 'gphotos'));
      let src = '';
      if (isGp) {
        // 구글 포토(lh3.googleusercontent.com)는 CORS 헤더가 없어 직통 <img> 로는 캔버스가 오염(tainted)돼요.
        // Worker /thumb?url=…&w=360 (Access-Control-Allow-Origin: *) 로만 받아야 JPEG 로 바꿀 수 있어요.
        src = gpThumbUrl(p, size || 360);
        if (!src) return null;
      } else {
        src = photoSrc(p);
      }
      if (!src) return null;
      const img = await loadImageEl(src, isGp);
      const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1;
      const scale = Math.min(1, size / Math.max(iw, ih));
      const w = Math.max(1, Math.round(iw * scale)), h = Math.max(1, Math.round(ih * scale));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      const data = String(c.toDataURL('image/jpeg', 0.78)).split(',')[1] || '';
      if (!data) return null;
      return { inline_data: { mime_type: 'image/jpeg', data: data } };
    } catch (e) { return null; }
  }
  /** Gemini 응답의 id 키를 정규화한다 — 공백·따옴표·`ID:` 접두사·대소문자 변형을 모두 흡수 */
  function aiIdRaw(v) {
    if (v && typeof v === 'object') {
      v = v.id != null ? v.id : (v.photoId != null ? v.photoId : (v.photo_id != null ? v.photo_id : (v.photo != null ? v.photo : '')));
    }
    let s = String(v == null ? '' : v).trim();
    s = s.replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
    for (let i = 0; i < 3; i += 1) {
      const next = s.replace(/^(?:id|photo|photoId|photo_id)\s*[:=：]\s*/i, '').trim()
        .replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
      if (next === s) break;
      s = next;
    }
    return s;
  }
  function aiIdKey(v) { return aiIdRaw(v).toLowerCase(); }
  /** 제목·부제·캡션 문자열에서 앞뒤 공백/따옴표/라벨을 정리 */
  function aiCleanText(v) {
    if (v && typeof v === 'object') {
      v = v.text != null ? v.text : (v.title != null ? v.title : (v.subtitle != null ? v.subtitle : (v.caption != null ? v.caption : (v.value != null ? v.value : ''))));
    }
    let s = String(v == null ? '' : v).trim();
    s = s.replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
    s = s.replace(/^(?:title|subtitle|caption|text|dayTitle|day_title|dayNote|day_note|note)\s*[:：]\s*/i, '').trim();
    s = s.replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
    return s;
  }
  /** captions 가 객체·배열·키 접두사 변형이어도 id→캡션 Map 으로 통일 */
  function aiCaptionMap(raw) {
    if (!raw) return new Map();
    if (raw instanceof Map) return raw;
    const map = new Map();
    function add(k, v) {
      const key = aiIdKey(k);
      const c = aiCleanText(v);
      if (key && c && !map.has(key)) map.set(key, c);
    }
    if (Array.isArray(raw)) {
      raw.forEach(function (it) {
        if (!it || typeof it !== 'object') return;
        const id = it.id != null ? it.id : (it.photoId != null ? it.photoId : it.photo_id);
        const c = it.caption != null ? it.caption : (it.text != null ? it.text : (it.ko != null ? it.ko : it.content));
        add(id, c);
      });
      return map;
    }
    if (typeof raw === 'object') {
      if (raw.captions && typeof raw.captions === 'object') {
        aiCaptionMap(raw.captions).forEach(function (v, k) { if (!map.has(k)) map.set(k, v); });
      }
      if (raw.id != null && (raw.caption != null || raw.text != null)) add(raw.id, raw.caption != null ? raw.caption : raw.text);
      Object.keys(raw).forEach(function (k) {
        if (k === 'captions' || k === 'id' || k === 'photoId' || k === 'photo_id' || k === 'caption' || k === 'text') return;
        let v = raw[k];
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          v = v.caption != null ? v.caption : (v.text != null ? v.text : (v.ko != null ? v.ko : v.value));
        }
        add(k, v);
      });
    }
    return map;
  }
  /** res.captions 에서 id(문자열·숫자·ID: 접두사·대소문자 변형 어느 쪽이든)의 한 줄 캡션을 꺼낸다 */
  function aiCaptionFor(captions, id) {
    const map = captions instanceof Map ? captions : aiCaptionMap(captions);
    return map.get(aiIdKey(id)) || '';
  }
  /** res.best 가 문자열 배열·{id,caption} 객체 배열·객체 맵 어느 쪽이어도 [{id, caption}] 로 통일 */
  function aiBestEntries(raw) {
    const out = [];
    function push(it) {
      if (it == null) return;
      if (typeof it === 'string') {
        const id = aiIdRaw(it);
        if (id) out.push({ id: id, caption: '' });
        return;
      }
      if (typeof it === 'object') {
        if (it.id != null || it.photoId != null || it.photo_id != null || it.photo != null) {
          const id = aiIdRaw(it);
          const cap = it.caption != null ? it.caption : (it.text != null ? it.text : (it.ko != null ? it.ko : it.ko_caption));
          if (id) out.push({ id: id, caption: aiCleanText(cap) });
        }
      }
    }
    if (Array.isArray(raw)) {
      raw.forEach(push);
    } else if (typeof raw === 'string') {
      const parts = raw.split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (parts.length > 1) parts.forEach(push); else push(raw);
    } else if (raw && typeof raw === 'object') {
      if (raw.id != null || raw.photoId != null || raw.photo_id != null) push(raw);
      else {
        Object.keys(raw).forEach(function (k) {
          const v = raw[k];
          let cap = '';
          if (v && typeof v === 'object') cap = v.caption != null ? v.caption : (v.text != null ? v.text : '');
          else if (typeof v === 'string') cap = v;
          const id = aiIdRaw(k);
          if (id) out.push({ id: id, caption: aiCleanText(cap) });
        });
      }
    }
    return out;
  }
  /** dayTitles · dayNotes 키를 날짜(점·슬래시·대시 변형) 또는 DAY 1/1 인덱스로 매칭 */
  function aiDayTitleLookup(raw, days) {
    const out = {};
    if (!raw) return out;
    const byDate = new Map();
    const byIndex = new Map();
    function add(k, v) {
      const title = aiCleanText(v);
      if (!title) return;
      const ks = String(k == null ? '' : k).trim().replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
      const dm = /(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(ks) || /^(\d{4})(\d{2})(\d{2})$/.exec(ks);
      if (dm) byDate.set(dm[1] + '-' + pad2(Number(dm[2])) + '-' + pad2(Number(dm[3])), title);
      const im = /^(?:day\s*)?0*(\d+)$/i.exec(ks);
      if (im) byIndex.set(Number(im[1]), title);
    }
    if (Array.isArray(raw)) raw.forEach(function (v, i) { add(String(i + 1), v); });
    else if (typeof raw === 'object') Object.keys(raw).forEach(function (k) { add(k, raw[k]); });
    (days || []).forEach(function (d, di) {
      const t = byDate.get(d.date) || byIndex.get(di + 1);
      if (t) out[d.date] = t;
    });
    return out;
  }
  /** 캡션 전용 보조 호출 — 선택된 ID만 명시해 {"captions":{"id":"..."}} 요청 (45장 이하 배치로 나눠 전송) */
  async function requestAiCaptions(ids, imgParts, onProgress) {
    const out = new Map();
    let usedModel = '';
    const chunks = [];
    for (let i = 0; i < ids.length; i += AI_BATCH_MAX) chunks.push(ids.slice(i, i + AI_BATCH_MAX));
    for (let ci = 0; ci < chunks.length; ci += 1) {
      if (onProgress) await onProgress(ci, chunks.length);
      const chunk = chunks[ci];
      const parts = [{ text: voyageCaptionPrompt(chunk) }];
      for (const id of chunk) {
        const p = state.photos.get(id);
        if (!p) continue;
        const meta = { id: p.id };
        if (p.takenAt || p.date) meta.takenAt = p.takenAt || p.date;
        if (p.lat != null && p.lng != null) meta.gps = Number(p.lat).toFixed(4) + ',' + Number(p.lng).toFixed(4);
        if (p.place) meta.place = p.place;
        parts.push({ text: JSON.stringify(meta) });
        const ip = imgParts && imgParts.get(p.id);
        if (ip) parts.push(ip);
      }
      const auxOpts = { timeout: 120000 };
      const data = await geminiJson(parts, auxOpts);
      if (auxOpts.usedModel) usedModel = auxOpts.usedModel;
      const m = aiCaptionMap(data && data.captions != null ? data.captions : data);
      m.forEach(function (v, k) { if (!out.has(k)) out.set(k, v); });
    }
    return { captions: out, usedModel: usedModel };
  }
  /** 에디터스 노트(dayNotes) 전용 보조 호출 — 빠진 날만 모아 텍스트로 묻는다 */
  function voyageDayNotesPrompt(daysData) {
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      'Write a Korean editor’s note ("dayNotes") for each travel day below: 2-3 warm, evocative sentences about the mood and flow of that day (<= 160 characters, no emoji, no quotes).',
      'Return ONLY JSON in this exact shape: {"dayNotes":{"YYYY-MM-DD":"..."}}',
      'Days:'
    ].concat(daysData.map(function (d) { return JSON.stringify(d); })).concat([
      'Rules: every key must be the exact date (YYYY-MM-DD) above. No markdown, no commentary.'
    ]).join('\n');
  }
  async function requestAiDayNotes(days) {
    const daysData = days.map(function (d) {
      const kept = keptPids(d).map(function (id) { return state.photos.get(id); }).filter(Boolean);
      const places = [];
      kept.forEach(function (p) { const pl = String(p.place || '').trim(); if (pl && places.indexOf(pl) < 0) places.push(pl); });
      const caps = kept.map(function (p) { return String(p.caption || '').trim(); }).filter(Boolean).slice(0, 5);
      const item = { date: d.date, photos: kept.length };
      if (d.title) item.title = d.title;
      if (places.length) item.places = places.slice(0, 4);
      if (caps.length) item.captions = caps;
      return item;
    });
    const opts = { timeout: 120000 };
    const data = await geminiJson([{ text: voyageDayNotesPrompt(daysData) }], opts);
    return { data: data, usedModel: opts.usedModel };
  }
  /** AI 결과를 여행에 반영한다.
   *  · 같은 구도(중복 그룹·유사 컷)가 best 에 2장 이상 들어오면 점수 높은 1장만 남기고 빈 자리는 다른 후보로 채운다.
   *  · dayTitles 와 같은 유연 날짜 매칭으로 dayNotes 도 d.note 에 저장.
   *  · 캡션이 빠진 사진은 배치 보조 호출로 채운다. */
  async function applyAiResult(res, cands, target, usedModel, opts) {
    opts = opts || {};
    if (!res || typeof res !== 'object') throw { code: 'invalid_json' };
    const trip = state.trip;
    const candByKey = new Map();
    cands.forEach(function (p) {
      const k = aiIdKey(p.id);
      if (k && !candByKey.has(k)) candByKey.set(k, p);
    });
    const capMap = aiCaptionMap(res.captions != null ? res.captions : res.caption);
    const bestEntries = aiBestEntries(res.best != null ? res.best : (res.photos != null ? res.photos : (res.picks != null ? res.picks : [])));
    const ordered = [];
    const seenBest = new Set();
    bestEntries.forEach(function (ent) {
      const p = candByKey.get(aiIdKey(ent.id));
      if (!p || seenBest.has(p.id)) return;
      seenBest.add(p.id);
      ordered.push(p);
      if (ent.caption && !capMap.has(aiIdKey(p.id))) capMap.set(aiIdKey(p.id), ent.caption);
    });
    if (!ordered.length) throw { code: 'invalid_json' };
    // 1) 같은 구도(중복 그룹 또는 유사 컷)가 2장 이상이면 점수 높은 1장만 남긴다 (같으면 먼저 나온 쪽)
    const dropped = new Set();
    for (let i = 0; i < ordered.length; i += 1) {
      if (dropped.has(i)) continue;
      for (let j = i + 1; j < ordered.length; j += 1) {
        if (dropped.has(j)) continue;
        const a = ordered[i], b = ordered[j];
        const ga = a.cur && a.cur.group, gb = b.cur && b.cur.group;
        if (!((ga && gb && ga === gb) || photoPairDup(a, b))) continue;
        if (photoScore(b) > photoScore(a)) { dropped.add(i); break; } else { dropped.add(j); }
      }
    }
    let best = ordered.filter(function (_, i) { return !dropped.has(i); }).map(function (p) { return p.id; });
    const dupDropped = ordered.length - best.length;
    // 2) 목표보다 적으면 남은 후보에서 점수 순으로 채운다(이미 고른 컷과 같은 구도는 피해서)
    const limit = Number(target) || 0;
    if (limit > 0 && best.length < limit) {
      const chosen = best.map(function (id) { return state.photos.get(id); }).filter(Boolean);
      const restPool = cands.filter(function (p) { return best.indexOf(p.id) < 0 && !(p.lock === 'out' && isManualLock(p)); });
      restPool.sort(function (a, b) { return photoScore(b) - photoScore(a); });
      for (const p of restPool) {
        if (best.length >= limit) break;
        const clash = chosen.some(function (q) {
          const ga = p.cur && p.cur.group, gb = q.cur && q.cur.group;
          return (ga && gb && ga === gb) || photoPairDup(p, q);
        });
        if (clash) continue;
        best.push(p.id); chosen.push(p);
      }
    }
    if (limit > 0 && best.length > limit) best = best.slice(0, limit);
    const bestSet = new Set(best);
    const cur = curOf(trip);
    cur.source = 'ai';
    const title = aiCleanText(res.title);
    const subtitle = aiCleanText(res.subtitle != null ? res.subtitle : res.sub_title);
    if (title) trip.title = title.slice(0, 80);
    if (subtitle) trip.subtitle = subtitle.slice(0, 140);
    const dayTitles = aiDayTitleLookup(res.dayTitles != null ? res.dayTitles : res.day_titles, trip.days);
    Object.keys(dayTitles).forEach(function (date) {
      const d = trip.days.find(function (day) { return day.date === date; });
      if (d) d.title = dayTitles[date].slice(0, 90);
    });
    // 에디터스 노트(dayNotes) — dayTitles 와 같은 유연 날짜 매칭으로 d.note 에
    const dayNotes = aiDayTitleLookup(res.dayNotes != null ? res.dayNotes : res.day_notes, trip.days);
    let noteN = 0;
    Object.keys(dayNotes).forEach(function (date) {
      const d = trip.days.find(function (day) { return day.date === date; });
      if (d) { d.note = dayNotes[date].slice(0, 240); noteN += 1; }
    });
    // 빠진 날이 있으면 노트 전용 보조 호출 1회
    let noteRetried = false, noteRetryError = '';
    const daysMissingNote = trip.days.filter(function (d) { return keptPids(d).length > 0 && !String(d.note || '').trim(); });
    if (daysMissingNote.length) {
      noteRetried = true;
      try {
        if (opts.onNotesRetry) await opts.onNotesRetry(daysMissingNote.length);
        const nr = await requestAiDayNotes(daysMissingNote);
        const nd = nr && nr.data;
        const rawNotes = nd && (nd.dayNotes != null ? nd.dayNotes : nd.day_notes);
        const more = aiDayTitleLookup(rawNotes, trip.days);
        Object.keys(more).forEach(function (date) {
          const d = trip.days.find(function (day) { return day.date === date; });
          if (d && !String(d.note || '').trim()) { d.note = more[date].slice(0, 240); noteN += 1; }
        });
        if (nr && nr.usedModel) usedModel = nr.usedModel;
      } catch (e) { noteRetryError = (e && e.code) || 'failed'; }
    }
    // AI 잠금은 lockSource:'ai' — 목표 장수를 바꾸면 이 잠금만 풀린다. 사용자가 직접 건 잠금(manual)은 건드리지 않는다.
    tripPhotos(trip).forEach(function (p) {
      if (isManualLock(p)) return;
      const keep = bestSet.has(p.id);
      p.lock = keep ? 'keep' : 'out';
      p.lockReason = keep ? null : 'quota';
      p.lockSource = 'ai';
      markDirtyPhoto(p);
    });
    const order = new Map(best.map(function (id, i) { return [id, i]; }));
    trip.days.forEach(function (d) {
      const arr = d.photos || [];
      const picks = arr.filter(function (id) { return order.has(id); }).sort(function (a, b) { return order.get(a) - order.get(b); });
      const rest = arr.filter(function (id) { return !order.has(id); });
      d.photos = picks.concat(rest);
    });
    const matched = new Set();
    let capN = 0;
    function applyCaptionMap(map, overwriteExisting) {
      best.forEach(function (id) {
        const p = state.photos.get(id);
        if (!p) return;
        const c = aiCaptionFor(map, id);
        if (!c) return;
        if (matched.has(id) && !overwriteExisting) return;
        p.caption = c.slice(0, 140);
        markDirtyPhoto(p);
        if (!matched.has(id)) { matched.add(id); capN += 1; }
      });
    }
    applyCaptionMap(capMap, true);
    let captionRetried = false;
    let captionRetryError = '';
    const missingCaps = best.filter(function (id) { return !matched.has(id); });
    if (missingCaps.length) {
      captionRetried = true;
      try {
        if (opts.onCaptionRetry) await opts.onCaptionRetry(missingCaps.length);
        const aux = await requestAiCaptions(missingCaps, opts.imgParts, opts.onCaptionProgress);
        if (aux && aux.captions && aux.captions.size) applyCaptionMap(aux.captions, false);
        if (aux && aux.usedModel) usedModel = aux.usedModel;
      } catch (e) { captionRetryError = (e && e.code) || 'failed'; }
    }
    const coverCand = candByKey.get(aiIdKey(res.cover != null ? res.cover : res.coverId));
    const coverId = (coverCand && bestSet.has(coverCand.id)) ? coverCand.id : best[0];
    if (coverId) trip.coverPhotoId = coverId;
    const missingAfter = best.filter(function (id) { const p = state.photos.get(id); return p && !String(p.caption || '').trim(); }).length;
    trip.ai = { at: Date.now(), model: usedModel || geminiConfig().model, best: best.slice(), title: trip.title || '', captions: capN,
      captionTotal: best.length, captionRetried: captionRetried, dayNotes: noteN, dayNoteRetried: noteRetried, dupDropped: dupDropped };
    if (captionRetryError) trip.ai.captionRetryError = captionRetryError;
    if (noteRetryError) trip.ai.dayNoteRetryError = noteRetryError;
    // applyCuration 이 표지·베스트를 확정하고, saveNow 로 여행(trip.title·subtitle·day.title·day.note)과 바뀐 사진(caption)을 IndexedDB 에 저장한 뒤
    // renderBook() · renderCurationSheet() 로 화면을 바로 다시 그린다.
    const summary = await applyCuration({});
    return { bestN: best.length, coverId: coverId, captions: capN, captionTotal: best.length, missingCaptions: missingAfter,
      captionRetried: captionRetried, captionRetryError: captionRetryError, dayNotes: noteN, dayNoteRetried: noteRetried,
      dupDropped: dupDropped, saved: !summary || summary.saved !== false, saveError: summary ? (summary.saveError || '') : '' };
  }
  let aiBusy = false;
  async function runAiCuration() {
    const trip = state.trip;
    if (!trip || aiBusy || fillCapsBusy) return;
    if (!geminiReady()) {
      $('#aiKeyPanel').hidden = false;
      aiNote('Gemini API 키를 먼저 넣어 주세요 — 아래 키 입력에 붙여 넣으면 돼요.', true);
      return;
    }
    const cands = aiCandidates(trip);
    if (!cands.length) { aiNote('AI 편집장에게 보여 줄 후보가 없어요.', true); return; }
    const want = aiWantCount(trip, cands);
    const batches = planAiBatches(cands, want);
    const total = cands.length;
    aiBusy = true;
    const runBtn = $('#aiRun');
    runBtn.disabled = true;
    runBtn.textContent = '✨ AI 편집장이 사진을 보고 있어요…';
    aiNote('후보 ' + total + '장 중 0장 썸네일 준비…', false);
    await nextFrame();
    try {
      // 1) 후보 썸네일 준비 — 배치가 여러 개여도 한 번만
      const imgParts = new Map();
      let sentImages = 0;
      let done = 0;
      for (const p of cands) {
        const img = await makeThumbPart(p, 360);
        if (img) { imgParts.set(p.id, img); sentImages += 1; }
        done += 1;
        if (done === 1 || done === total || done % 3 === 0) {
          aiNote('후보 ' + total + '장 중 ' + done + '장 썸네일 준비…', false);
          runBtn.textContent = '✨ 썸네일 준비 ' + done + ' / ' + total + '…';
          await nextFrame();
        }
      }
      if (!sentImages) throw { code: 'no_thumbs' };

      // 2) 배치로 편집장 호출 → best·captions·dayTitles·dayNotes 합치기
      const merged = { title: '', subtitle: '', cover: '', dayTitles: {}, dayNotes: {}, captions: {}, best: [], usedModel: '' };
      const seenBest = new Set();
      const mergeDayMap = function (targetObj, rawMap) {
        if (!rawMap) return;
        Object.keys(rawMap).forEach(function (date) { if (!targetObj[date]) targetObj[date] = rawMap[date]; });
      };
      for (let bi = 0; bi < batches.length; bi += 1) {
        const b = batches[bi];
        const multi = batches.length > 1;
        if (multi) {
          aiNote('캡션 작성 중 (' + (bi + 1) + '/' + batches.length + ')…', false);
          runBtn.textContent = '✨ AI 편집장이 사진을 보고 있어요 (' + (bi + 1) + '/' + batches.length + ')…';
        } else {
          aiNote('후보 ' + total + '장 중 ' + sentImages + '장 썸네일을 편집장에게 보내는 중…', false);
          runBtn.textContent = '✨ AI 편집장이 사진을 보고 있어요…';
        }
        await nextFrame();
        const parts = [{ text: voyageAiPrompt(b.quota, b.list.length, { index: bi, count: batches.length }) }];
        for (const p of b.list) {
          const meta = { id: p.id };
          if (p.takenAt || p.date) meta.takenAt = p.takenAt || p.date;
          if (p.lat != null && p.lng != null) meta.gps = Number(p.lat).toFixed(4) + ',' + Number(p.lng).toFixed(4);
          if (p.place) meta.place = p.place;
          parts.push({ text: JSON.stringify(meta) });
          const ip = imgParts.get(p.id);
          if (ip) parts.push(ip);
        }
        const aiOpts = { timeout: 120000 };
        const res = await geminiJson(parts, aiOpts);
        if (!res || typeof res !== 'object') throw { code: 'invalid_json' };
        if (aiOpts.usedModel) merged.usedModel = aiOpts.usedModel;
        if (!merged.title) merged.title = aiCleanText(res.title);
        if (!merged.subtitle) merged.subtitle = aiCleanText(res.subtitle != null ? res.subtitle : res.sub_title);
        if (!merged.cover) merged.cover = aiIdRaw(res.cover != null ? res.cover : res.coverId);
        mergeDayMap(merged.dayTitles, aiDayTitleLookup(res.dayTitles != null ? res.dayTitles : res.day_titles, trip.days));
        mergeDayMap(merged.dayNotes, aiDayTitleLookup(res.dayNotes != null ? res.dayNotes : res.day_notes, trip.days));
        aiCaptionMap(res.captions != null ? res.captions : res.caption).forEach(function (v, k) { if (!merged.captions[k]) merged.captions[k] = v; });
        // 이 배치의 best: 응답 id → 이 배치 후보로 매칭 → 부족하면 점수 높은 후보로 채운다(quota 까지)
        const byKey = new Map(b.list.map(function (p) { return [aiIdKey(p.id), p]; }));
        const ents = aiBestEntries(res.best != null ? res.best : (res.photos != null ? res.photos : (res.picks != null ? res.picks : [])));
        const picked = [];
        const pseen = new Set();
        ents.forEach(function (ent) {
          const p = byKey.get(aiIdKey(ent.id));
          if (!p || pseen.has(p.id)) return;
          pseen.add(p.id);
          picked.push(p.id);
          if (ent.caption && !merged.captions[aiIdKey(p.id)]) merged.captions[aiIdKey(p.id)] = ent.caption;
        });
        if (picked.length > b.quota) picked.length = b.quota;
        if (picked.length < b.quota) {
          const rest = b.list.filter(function (p) { return picked.indexOf(p.id) < 0; }).sort(function (a, b2) { return photoScore(b2) - photoScore(a); });
          for (const p of rest) { if (picked.length >= b.quota) break; picked.push(p.id); }
        }
        picked.forEach(function (id) { if (!seenBest.has(id)) { seenBest.add(id); merged.best.push(id); } });
      }
      // 3) 전체 best 가 목표에 못 미치면 남은 후보에서 점수 순으로 채운다 (중복 방지는 applyAiResult 가 다시 점검)
      if (merged.best.length < want) {
        const rest = cands.filter(function (p) { return !seenBest.has(p.id); }).sort(function (a, b) { return photoScore(b) - photoScore(a); });
        for (const p of rest) { if (merged.best.length >= want) break; seenBest.add(p.id); merged.best.push(p.id); }
      }
      if (merged.best.length > want) merged.best.length = want;

      const applied = await applyAiResult(merged, cands, want, merged.usedModel || '', {
        imgParts: imgParts,
        onCaptionRetry: async function (n) {
          aiNote('캡션이 빠진 ' + n + '장만 다시 요청하는 중…', false);
          runBtn.textContent = '✨ 캡션 다시 받는 중…';
          await nextFrame();
        },
        onCaptionProgress: async function (ci, cn) {
          if (cn > 1) { aiNote('캡션 작성 중 (' + (ci + 1) + '/' + cn + ')…', false); await nextFrame(); }
        },
        onNotesRetry: async function (n) {
          aiNote('에디터스 노트를 ' + n + '일 분 더 쓰는 중…', false);
          runBtn.textContent = '✨ 에디터스 노트 쓰는 중…';
          await nextFrame();
        }
      });
      const capZero = applied.captions === 0;
      const partialCap = !capZero && applied.captions < applied.bestN;
      const saveFailed = applied.saved === false;
      const notePart = applied.dayNotes ? ' · 에디터스 노트 ' + applied.dayNotes + '일' : '';
      if (capZero) {
        aiNote('표지와 ' + applied.bestN + '장은 골랐지만 캡션은 0개만 반영됐어요 (응답 키/형식 불일치)' +
          (saveFailed ? ' · 기기 저장에도 실패했어요 — 새로고침하면 사라질 수 있어요.' : ''), true);
        toast('캡션은 0개만 반영됐어요 — 응답 키/형식 불일치');
      } else if (partialCap) {
        const missN = applied.bestN - applied.captions;
        aiNote('✨ AI 편집장이 표지와 ' + applied.bestN + '장을 골랐고 캡션은 ' + applied.captions + '개만 들어갔어요' + notePart +
          ' — 빈 캡션 ' + missN + '장은 「빈 캡션 ' + missN + '장 채우기」로 채울 수 있어요.' +
          (saveFailed ? ' · 기기 저장에도 실패했어요.' : ''), true);
        toast('✨ AI 편집장이 ' + applied.bestN + '장을 골랐어요 (캡션 ' + applied.captions + '개)');
      } else if (saveFailed) {
        aiNote('✨ AI 편집장이 표지와 ' + applied.bestN + '장, 캡션 ' + applied.captions + '개를 골랐지만 기기 저장에 실패했어요 — 새로고침하면 사라질 수 있어요.', true);
        toast('AI 결과는 화면에 반영됐지만 기기 저장에 실패했어요');
      } else {
        aiNote('✨ AI 편집장이 표지와 ' + applied.bestN + '장, 캡션 ' + applied.captions + '개를 골랐어요' + notePart + '. 마음에 안 드는 컷은 여기서 바꿀 수 있어요.', false);
        toast('✨ AI 편집장이 ' + applied.bestN + '장을 골랐어요');
      }
    } catch (err) {
      if (err && err.code === 'no_thumbs') {
        aiNote('사진 썸네일을 읽지 못했어요 — Worker 주소가 올바른지 확인해 주세요. 1단계 선별 결과는 그대로 유지돼요.', true);
        toast('사진 썸네일을 읽지 못했어요 — Worker 주소를 확인해 주세요');
      } else {
        aiNote('AI 편집장을 부르지 못했어요 — ' + geminiError(err) + '. 1단계 선별 결과는 그대로 유지돼요.', true);
        toast('AI 편집장을 부르지 못했어요 — 1단계 선별 유지');
      }
    } finally {
      aiBusy = false;
      runBtn.disabled = false;
      runBtn.textContent = '✨ AI 편집장으로 베스트 고르기';
    }
  }
  /** 채택된 사진 중 캡션이 빈 사진만 골라 AI 로 채운다 — 목표를 늘렸거나 AI 가 일부 캡션을 빠뜨렸을 때 */
  let fillCapsBusy = false;
  async function fillMissingCaptions() {
    const trip = state.trip;
    if (!trip || fillCapsBusy || aiBusy) return;
    if (!geminiReady()) {
      $('#aiKeyPanel').hidden = false;
      aiNote('Gemini API 키를 먼저 넣어 주세요 — 아래 키 입력에 붙여 넣으면 돼요.', true);
      return;
    }
    const ids = tripPhotos(trip).filter(function (p) { return isKeptPhoto(p) && !String(p.caption || '').trim(); }).map(function (p) { return p.id; });
    if (!ids.length) { aiNote('빈 캡션이 없어요 — 채택된 사진 모두 캡션이 있어요.', false); return; }
    fillCapsBusy = true;
    const btn = $('#curFillCaps');
    const runBtn = $('#aiRun');
    if (btn) btn.disabled = true;
    if (runBtn) runBtn.disabled = true;
    const nChunks = Math.ceil(ids.length / AI_BATCH_MAX);
    aiNote('빈 캡션 ' + ids.length + '장을 채우는 중' + (nChunks > 1 ? ' (1/' + nChunks + ')' : '') + '…', false);
    await nextFrame();
    try {
      const imgParts = new Map();
      let done = 0;
      for (const id of ids) {
        const p = state.photos.get(id);
        if (p) { const ip = await makeThumbPart(p, 360); if (ip) imgParts.set(id, ip); }
        done += 1;
        if (done === 1 || done === ids.length || done % 3 === 0) {
          aiNote('빈 캡션 ' + ids.length + '장 썸네일 준비 ' + done + ' / ' + ids.length + '…', false);
          await nextFrame();
        }
      }
      if (!imgParts.size) throw { code: 'no_thumbs' };
      const aux = await requestAiCaptions(ids, imgParts, async function (ci, cn) {
        if (cn > 1) { aiNote('빈 캡션 ' + ids.length + '장을 채우는 중 (' + (ci + 1) + '/' + cn + ')…', false); await nextFrame(); }
      });
      const map = aux && aux.captions ? aux.captions : new Map();
      let filled = 0;
      ids.forEach(function (id) {
        const p = state.photos.get(id);
        if (!p) return;
        const c = aiCaptionFor(map, id);
        if (!c) return;
        p.caption = c.slice(0, 140);
        markDirtyPhoto(p);
        filled += 1;
      });
      const saveRes = await saveNow();
      renderBook();
      if (!curationSheet.hidden) renderCurationSheet();
      const left = ids.length - filled;
      if (!filled) {
        aiNote('빈 캡션을 채우지 못했어요 — 응답에서 캡션을 읽지 못했어요 (키·모델 확인).', true);
        toast('빈 캡션을 채우지 못했어요');
      } else if (left > 0) {
        aiNote('빈 캡션 ' + filled + '장을 채웠어요 — ' + left + '장은 아직 비어 있어요.', true);
        toast('빈 캡션 ' + filled + '장을 채웠어요');
      } else if (saveRes && saveRes.ok === false) {
        aiNote('빈 캡션 ' + filled + '장을 채웠지만 기기 저장에 실패했어요 — 새로고침하면 사라질 수 있어요.', true);
        toast('캡션은 채웠지만 기기 저장에 실패했어요');
      } else {
        aiNote('빈 캡션 ' + filled + '장을 모두 채웠어요.', false);
        toast('빈 캡션 ' + filled + '장을 채웠어요');
      }
    } catch (err) {
      if (err && err.code === 'no_thumbs') {
        aiNote('사진 썸네일을 읽지 못했어요 — Worker 주소가 올바른지 확인해 주세요.', true);
      } else {
        aiNote('빈 캡션을 채우지 못했어요 — ' + geminiError(err), true);
      }
      toast('빈 캡션을 채우지 못했어요');
    } finally {
      fillCapsBusy = false;
      if (btn) btn.disabled = false;
      if (runBtn) runBtn.disabled = false;
      if (!curationSheet.hidden) renderCurationSheet();
    }
  }

  /* ------------------------------------------------------------------------
     11-b. Google 포토 앨범 링크
     앨범 링크 → Cloudflare Worker(/album, /album?cursor=, /thumb) → 날짜별 매거진
     · 3333장처럼 큰 앨범은 날짜·시간대 균형으로 GPHOTO_MAX(480)장을 골라 분석
     · IndexedDB 에는 사진 바이너리 없이 메타·URL 만 (w1600 표시 / w400 분석)
     · Worker /thumb 이 막히면 오류 없이 해상도 기반 안전 폴백
     ------------------------------------------------------------------------ */
  var GP_LS = 'voyage.gphotos.v1';
  var GPHOTO_MAX = 480;
  var GPHOTO_PAGES = 60;
  var gpBusy = false;

  function gpNormWorker(v) {
    let s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    s = s.replace(/\/+$/g, '');
    s = s.replace(/\/(album|thumb|health)$/i, '');
    return s;
  }
  function gpConfig() { const raw = readLS(GP_LS, null) || {}; return { worker: gpNormWorker(raw.worker || '') }; }
  function gpWorkerBase() { return gpConfig().worker; }
  /** 구글 포토 사진의 Worker 경유 썸네일 주소 — /thumb 이 CORS 헤더를 붙여 주므로 <canvas> 로도 읽을 수 있다 (lh3 직통은 불가) */
  function gpThumbUrl(p, w) {
    const base = gpWorkerBase();
    let g = p && p.gp ? String(p.gp) : '';
    if (!g && p && p.src === 'gphotos' && p.url) g = String(p.url).replace(/=w\d+.*$/, '');
    if (!base || !g) return '';
    return base + '/thumb?url=' + encodeURIComponent(g) + '&w=' + (w || 360);
  }
  function gpWorkerProblem(v) {
    const s = gpNormWorker(v);
    if (!s) return 'empty';
    let u = null;
    try { u = new URL(s); } catch (e) { u = null; }
    if (!u || !/^https?:$/.test(u.protocol) || !u.hostname) return 'format';
    return '';
  }
  function gpSaveWorker(v) { const w = gpNormWorker(v); writeLS(GP_LS, w ? { worker: w } : {}); return w; }
  function gpAlbumUrlProblem(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return 'empty';
    let u = null;
    try { u = new URL(s); } catch (e) { u = null; }
    if (!u) return 'format';
    const host = String(u.hostname || '').toLowerCase();
    if (host === 'photos.app.goo.gl' && u.pathname && u.pathname.length > 1) return '';
    if (host === 'photos.google.com' && /^\/share\/[^/]+/.test(u.pathname || '')) return '';
    return 'host';
  }
  function gpErrorText(err) {
    const s = (err && err.status) || 0;
    const m = (err && err.message) || '';
    if (s === 0) return 'Worker 주소가 맞는지, 인터넷 연결을 확인해 주세요.';
    if (s === 400) return '링크를 읽지 못했어요 — 구글 포토 앨범 링크를 다시 복사해 붙여넣어 주세요.';
    if (s === 404) return 'Worker 주소를 찾을 수 없어요 (404) — Worker 주소를 다시 확인해 주세요.';
    if (s === 502) return '구글 포토가 응답하지 않아요 — 앨범 링크가 아직 공개 상태인지 확인하고 잠시 뒤 다시 시도해 주세요.';
    if (s === 500) return 'Worker가 처리하지 못했어요 — 잠시 뒤 다시 시도해 주세요.';
    return '불러오지 못했어요 (' + s + ')' + (m ? ' — ' + m : '');
  }

  const gpEls = {
    url: $('#gpUrl'), load: $('#gpLoad'), state: $('#gpState'),
    toggle: $('#gpWorkerToggle'), panel: $('#gpWorkerPanel'), badge: $('#gpWorkerBadge'),
    worker: $('#gpWorkerInput'), save: $('#gpWorkerSave'), wstate: $('#gpWorkerState')
  };
  function gpStateMsg(text, isError, isOk) {
    if (!gpEls.state) return;
    gpEls.state.textContent = text || '';
    gpEls.state.className = 'upg-state' + (text ? (isError ? ' is-error' : (isOk ? ' is-ok' : '')) : '');
  }
  function gpWorkerMsg(text, isError) {
    if (!gpEls.wstate) return;
    gpEls.wstate.textContent = text || '';
    gpEls.wstate.className = 'upg-worker-state' + (isError ? ' is-error' : '');
  }
  function gpToggleWorkerPanel(open) {
    if (!gpEls.panel) return;
    const show = open == null ? gpEls.panel.hidden : !!open;
    gpEls.panel.hidden = !show;
    gpEls.toggle.setAttribute('aria-expanded', show ? 'true' : 'false');
    if (show) { gpSyncConfig(); gpEls.worker.focus(); }
  }
  function gpSyncConfig() {
    const base = gpWorkerBase();
    if (gpEls.worker && document.activeElement !== gpEls.worker) gpEls.worker.value = base;
    gpEls.badge.textContent = base ? ('연결됨 · ' + base.replace(/^https?:\/\//i, '').replace(/\/.*$/, '')) : '설정 필요';
    gpEls.toggle.classList.toggle('is-ready', Boolean(base));
  }
  function gpSaveWorkerFromInput() {
    const raw = gpEls.worker.value;
    const prob = gpWorkerProblem(raw);
    if (prob === 'empty') { gpWorkerMsg('Worker 주소를 붙여넣어 주세요.', true); gpEls.worker.focus(); return; }
    if (prob) { gpWorkerMsg('주소 형식이 올라요 — https://…workers.dev 처럼 Worker 주소를 붙여넣어 주세요.', true); return; }
    const w = gpSaveWorker(raw);
    gpEls.worker.value = w;
    gpSyncConfig();
    gpWorkerMsg('저장했어요 — 이제 앨범 링크만 붙여넣으면 돼요.', false);
    toast('Worker 주소를 이 기기에 저장했어요');
    gpToggleWorkerPanel(false);
  }
  function gpPushImages(list, out, seen) {
    (list || []).forEach(function (im) {
      if (!im || !im.url || seen.has(im.url)) return;
      seen.add(im.url);
      out.push({ url: im.url, w: im.width || 0, h: im.height || 0, ts: im.createdTimestamp || 0 });
    });
  }
  async function gpFetchJson(url) {
    let res;
    try { res = await fetch(url, { method: 'GET', cache: 'no-store' }); }
    catch (e) { throw { status: 0, message: 'network' }; }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) throw { status: res.status, message: (data && (data.error || data.message)) || res.statusText || '' };
    if (!data || !Array.isArray(data.images)) throw { status: res.status || 502, message: 'bad-json' };
    return data;
  }

  /** 날짜·시간대 균형으로 max장 샘플링 */
  function gpHeuristic(im) {
    const w = im.w || 1200, h = im.h || 900;
    const ratio = w / Math.max(1, h);
    const ext = (ratio < 0.55 || ratio > 2.05) ? 0.5 : 1;
    return Math.sqrt(w * h) * ext;
  }
  function gpSampleImages(images, max) {
    if (images.length <= max) return images.slice();
    const byDate = new Map();
    images.forEach(function (im) {
      const day = im.ts ? localDateStr(new Date(im.ts)) : '0000-00-00';
      if (!byDate.has(day)) byDate.set(day, []);
      byDate.get(day).push(im);
    });
    const days = Array.from(byDate.keys()).sort();
    const total = images.length;
    const quota = new Map();
    let used = 0;
    const fracs = [];
    days.forEach(function (d) {
      const n = byDate.get(d).length;
      const exact = max * n / total;
      const q = Math.floor(exact);
      quota.set(d, q); used += q; fracs.push({ d: d, f: exact - q });
    });
    fracs.sort(function (a, b) { return b.f - a.f; });
    for (let i = 0; used < max && i < fracs.length; i += 1) {
      quota.set(fracs[i].d, quota.get(fracs[i].d) + 1); used += 1;
    }
    const out = [];
    days.forEach(function (d) {
      const q = quota.get(d) || 0;
      if (!q) return;
      const list = byDate.get(d).slice().sort(function (a, b) { return gpHeuristic(b) - gpHeuristic(a); });
      const slots = [[], [], []];
      list.forEach(function (im) {
        const h = im.ts ? new Date(im.ts).getHours() : 12;
        slots[h < 12 ? 0 : (h < 18 ? 1 : 2)].push(im);
      });
      const picked = [];
      let more = true;
      while (picked.length < q && more) {
        more = false;
        for (let s = 0; s < 3; s += 1) {
          if (!slots[s].length) continue;
          picked.push(slots[s].shift()); more = true;
          if (picked.length >= q) break;
        }
      }
      out.push.apply(out, picked);
    });
    out.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
    return out;
  }

  function gpBuildRecords(images, tripId) {
    return images.map(function (im) {
      const d = im.ts ? new Date(im.ts) : new Date();
      return {
        id: uid('p'), tripId: tripId,
        url: im.url + '=w1600', thumbUrl: im.url + '=w400', gp: im.url, src: 'gphotos',
        blob: null, date: localDateStr(d), takenAt: d.toISOString(), lat: null, lng: null,
        caption: '', place: '', w: im.w || 0, h: im.h || 0, name: '', an: null
      };
    });
  }

  async function gpAnalyzePhotos(list, label) {
    const total = list.length;
    let done = 0, noVis = 0, idx = 0;
    const lanes = Math.min(6, Math.max(1, total));
    async function lane() {
      while (idx < total) {
        const i = idx; idx += 1;
        const p = list[i];
        if (p && !p.an) {
          try { await analyzePhoto(p); } catch (e) { p.an = gpNoVisAnalysis(p); markDirtyPhoto(p); }
          if (p.an && p.an.noVis) noVis += 1;
        }
        done += 1;
        if (done % 4 === 0 || done === total) {
          setBusy(label + ' · ' + done + ' / ' + total + '장', 0.05 + (done / total) * 0.86);
          await nextFrame();
        }
      }
    }
    const run = [];
    for (let k = 0; k < lanes; k += 1) run.push(lane());
    await Promise.all(run);
    return noVis;
  }

  async function gpImportAlbum(images, title, total, linkUrl) {
    const mode = state.uploadMode || ((state.trip && state.trip.isSample) ? 'new' : 'add');
    uploadSheet.hidden = true;
    showBusy(true, '구글 포토 앨범 정리 중…', 0.02);
    await nextFrame();
    const picked = gpSampleImages(images, GPHOTO_MAX);
    picked.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
    const totalN = total || images.length;

    const now = Date.now();
    let trip;
    if (mode === 'new') {
      trip = {
        id: uid('trip'), isSample: false, title: (title || '나의 여행'), subtitle: '', period: '', periodAuto: true,
        city: '', kicker: '', intro: '', coverPhotoId: null, days: [], createdAt: now, updatedAt: now,
        gpAlbum: { title: title || '', count: totalN, fetched: images.length, sampled: picked.length, url: String(linkUrl || '').slice(0, 300) }
      };
    } else {
      trip = state.trip;
    }
    const records = gpBuildRecords(picked, trip.id);
    records.forEach(function (p) {
      let day = trip.days.find(function (d) { return d.date === p.date; });
      if (!day) { day = { id: uid('d'), date: p.date, title: '', note: '', photos: [] }; trip.days.push(day); }
      day.photos.push(p.id);
    });
    trip.days.sort(function (a, b) { return a.date.localeCompare(b.date); });
    const recMap = new Map(records.map(function (p) { return [p.id, p]; }));
    trip.days.forEach(function (day) { sortDayPhotos(day, recMap); });
    if (!trip.coverPhotoId) {
      const land = records.find(function (p) { return p.w >= p.h && p.w > 0; });
      trip.coverPhotoId = land ? land.id : (records[0] ? records[0].id : null);
    }
    if (trip.periodAuto) trip.period = computePeriod(trip.days);
    trip.updatedAt = Date.now();

    try {
      await dbPutMany('photos', records);
      await dbPut('trips', JSON.parse(JSON.stringify(trip)));
      if (mode === 'new') {
        await loadTrip(trip.id);
      } else {
        records.forEach(function (p) { state.photos.set(p.id, p); });
      }
      const list = records.map(function (r) { return state.photos.get(r.id); }).filter(Boolean);
      let noVis = 0;
      if (gpWorkerBase()) noVis = await gpAnalyzePhotos(list, '중복·흔들림 찾는 중');
      const cur = curOf(state.trip);
      const sum = await applyCuration(mode === 'new' ? { target: cur.target || CUR_DEFAULT_TARGET } : {});
      showBusy(false);
      applyNavigation(null);
      openCurationSheet();
      const keptNow = sum ? sum.kept : 0;
      const outNow = sum ? sum.out : 0;
      const sampled = picked.length < totalN ? ' (' + totalN + '장 중 ' + picked.length + '장을 날짜별로 고르게 추림)' : '';
      const fb = (noVis && noVis === list.length) ? ' · 썸네일 분석 없이 해상도 기준으로 추렸어요' : '';
      toast((title ? ('‘' + title + '’ ') : '') + totalN + '장 앨범' + sampled + ' → ' + keptNow + '장 채택 · ' + outNow + '장 제외' + fb);
    } catch (e) {
      console.error('[gphotos] import failed', e);
      showBusy(false);
      toast('앨범을 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  async function gpLoadAlbum() {
    if (gpBusy || !gpEls.load) return;
    const raw = gpEls.url.value;
    const prob = gpAlbumUrlProblem(raw);
    if (prob === 'empty') { gpStateMsg('구글 포토 앨범 링크를 먼저 붙여넣어 주세요.', true); gpEls.url.focus(); return; }
    if (prob) { gpStateMsg('구글 포토 앨범 링크가 아니에요 — https://photos.app.goo.gl/… 또는 https://photos.google.com/share/… 링크를 붙여넣어 주세요.', true); return; }
    const base = gpWorkerBase();
    if (!base) {
      gpToggleWorkerPanel(true);
      gpStateMsg('먼저 Cloudflare Worker 주소를 넣어 주세요 — 아래 설정 칸에 붙여넣고 저장하면 다음부터는 링크만 붙여넣으면 끝!', true);
      return;
    }
    gpBusy = true;
    gpEls.load.disabled = true;
    gpEls.load.textContent = '불러오는 중…';
    gpStateMsg('앨범을 여는 중…', false);
    try {
      const seen = new Set();
      const images = [];
      let title = '', count = 0, pages = 0;
      const first = await gpFetchJson(base + '/album?url=' + encodeURIComponent(String(raw).trim()));
      title = first.title || ''; count = first.count || 0;
      gpPushImages(first.images, images, seen);
      let token = first.nextToken || null;
      while (token && pages < GPHOTO_PAGES) {
        pages += 1;
        gpStateMsg('앨범 불러오는 중… ' + images.length + (count ? ' / ' + count : '') + '장', false);
        gpEls.load.textContent = images.length + (count ? ' / ' + count : '');
        await nextFrame();
        const page = await gpFetchJson(base + '/album?cursor=' + encodeURIComponent(token));
        if (page.title && !title) title = page.title;
        if (page.count) count = page.count;
        gpPushImages(page.images, images, seen);
        token = page.nextToken || null;
      }
      if (!images.length) {
        gpStateMsg('앨범에서 사진을 찾지 못했어요 — 앨범이 공개(링크 공유) 상태인지 확인해 주세요.', true);
        return;
      }
      gpStateMsg((title || '앨범') + ' · ' + (count || images.length) + '장을 불러왔어요 — 날짜별로 정리하는 중…', false, true);
      gpEls.url.value = '';
      await gpImportAlbum(images, title, count || images.length, raw);
      gpStateMsg('');
    } catch (err) {
      gpStateMsg(gpErrorText(err), true);
    } finally {
      gpBusy = false;
      gpEls.load.disabled = false;
      gpEls.load.textContent = '↓ 앨범 불러오기';
    }
  }

  function pickDefaultCover(trip) {
    const all = [];
    trip.days.forEach(function (day) {
      day.photos.forEach(function (pid) {
        const p = state.photos.get(pid) || (trip.__extra && trip.__extra.get(pid));
        if (p) all.push(p);
      });
    });
    const landscape = all.find(function (p) { return p.w >= p.h; });
    return landscape ? landscape.id : (all[0] ? all[0].id : null);
  }

  /* ---- ZIP(아이폰 단축어 아카이브) 해제 + 이미지 파일 판별 ---- */
  const IMG_EXT_RE = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i;
  function isImageFile(f) { return !!f && ((f.type && f.type.indexOf('image/') === 0) || IMG_EXT_RE.test(f.name || '')); }
  function isZipFile(f) { return !!f && (/\.zip$/i.test(f.name || '') || /zip/i.test(f.type || '')); }
  function mimeFromName(name) {
    const m = /\.([a-z0-9]+)$/i.exec(name || '');
    const ext = m ? m[1].toLowerCase() : '';
    return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff' }[ext] || 'application/octet-stream';
  }
  async function unzipImages(file) {
    if (!window.JSZip) throw new Error('no-jszip');
    const zip = await window.JSZip.loadAsync(file);
    const out = [];
    const names = Object.keys(zip.files).sort();
    for (const name of names) {
      const entry = zip.files[name];
      if (!entry || entry.dir) continue;
      if (/(^|\/)__MACOSX\//.test(name)) continue;
      if (/(^|\/)\._/.test(name)) continue;
      if (/(^|\/)\./.test(name)) continue;
      if (!IMG_EXT_RE.test(name)) continue;
      try {
        const blob = await entry.async('blob');
        const base = name.split('/').pop();
        const dt = entry.date instanceof Date ? entry.date.getTime() : Date.now();
        let f;
        try { f = new File([blob], base, { type: mimeFromName(base), lastModified: dt }); }
        catch (e) { f = blob; try { Object.defineProperty(f, 'name', { value: base }); f.lastModified = dt; } catch (e2) {} }
        out.push(f);
      } catch (e) { console.warn('[zip] entry failed', name, e); }
    }
    return out;
  }
  /* ---- 로컬 사진 대량 업로드 (v8: iOS Safari 메모리·블로킹 대응) ----
   * · 사진 한 장을 처리(EXIF → 1200px 리사이즈 → 4×4 시그니처)하자마자 IndexedDB 에 바로 저장하고
   *   원본 File·리사이즈 Blob 참조를 즉시 버린다 — 200장을 RAM 에 쌓아 두지 않는다.
   * · 파일 한 장이 멈춰도(아이폰 HEIC 디코딩 등) 전체가 영원히 멈추지 않도록 한 장당 15초 제한을 건다.
   * · mode==='new' 는 사진이 들어갈 여행 ID 가 먼저 필요해 빈 여행을 먼저 만들고, 성공한 사진이 0장이면 지운다. */
  const UPLOAD_FILE_TIMEOUT = 15000;
  /** Promise 에 제한 시간을 건다 — 시간이 지나면 reject, 늦게 끝난 결과는 버린다 */
  function withTimeout(promise, ms, code) {
    return new Promise(function (resolve, reject) {
      let done = false;
      const timer = window.setTimeout(function () { if (!done) { done = true; reject({ code: code || 'timeout' }); } }, ms);
      Promise.resolve(promise).then(function (v) {
        if (done) return; done = true; window.clearTimeout(timer); resolve(v);
      }, function (e) {
        if (done) return; done = true; window.clearTimeout(timer); reject(e);
      });
    });
  }
  // 업로드 진행 상태 — 진행 표시 갱신·한 장씩 저장(메모리 누적 없음) 검증에 쓴다
  const uploadProbe = { busy: false, total: 0, done: 0, saved: 0, failed: 0, pendingBlobs: 0, peakPending: 0, peakSaved: 0 };

  async function handleFiles(fileList, mode, opts) {
    opts = opts || {};
    const raw = Array.from(fileList || []);
    if (!raw.length) return;
    uploadSheet.hidden = true;
    showBusy(true, '사진을 준비하고 있어요 · 0 / ' + raw.length, 0.02);
    let files = [];
    let failed = 0;
    let zipCount = 0;
    for (let i = 0; i < raw.length; i += 1) {
      const f = raw[i];
      if (isZipFile(f)) {
        zipCount += 1;
        setBusy('ZIP 푸는 중… (' + (i + 1) + ' / ' + raw.length + ')', 0.02 + (i / raw.length) * 0.06);
        try {
          const imgs = await unzipImages(f);
          files = files.concat(imgs);
        } catch (e) { failed += 1; console.warn('[zip] failed', f && f.name, e); }
      } else if (isImageFile(f)) {
        files.push(f);
      }
      await nextFrame();
    }
    raw.length = 0;
    if (!files.length) {
      showBusy(false);
      toast(zipCount ? 'ZIP 안에서 사진을 찾지 못했어요' : '사진 파일만 올릴 수 있어요');
      return;
    }
    const MAX = 500;
    if (files.length > MAX) { failed += files.length - MAX; files = files.slice(0, MAX); }
    const n = files.length;
    uploadProbe.busy = true; uploadProbe.total = n; uploadProbe.done = 0; uploadProbe.saved = 0; uploadProbe.failed = 0;
    uploadProbe.pendingBlobs = 0; uploadProbe.peakPending = 0; uploadProbe.peakSaved = 0;
    // 사진이 들어갈 여행 — mode==='new' 는 빈 여행을 먼저 만들어 ID 를 확보한다 (0장 성공 시 삭제)
    let trip = null, createdNew = false;
    if (mode === 'new') {
      const now = Date.now();
      trip = { id: uid('trip'), isSample: false, title: '나의 여행', subtitle: '', period: '', periodAuto: true,
        city: '', kicker: '', intro: '', coverPhotoId: null, days: [], createdAt: now, updatedAt: now };
      createdNew = true;
      await dbPut('trips', trip);
    } else {
      trip = state.trip;
    }
    if (!trip) { uploadProbe.busy = false; showBusy(false); return; }
    if (!trip.days) trip.days = [];
    const addedIds = [];
    const light = new Map(); // 정렬용 경량 메타만 남긴다: id → { takenAt }
    let firstLandscapeId = null;
    try {
      for (let i = 0; i < n; i += 1) {
        const f = files[i];
        setBusy('분석 중 ' + (i + 1) + ' / ' + n + '장 · 중복 묶음 찾는 중…', 0.08 + ((i + 1) / n) * 0.86);
        try {
          const out = await withTimeout((async function () {
            const meta = await extractExif(f);
            const img = await resizeImage(f, 1200, 0.82);
            return { meta: meta, img: img };
          })(), UPLOAD_FILE_TIMEOUT, 'timeout');
          uploadProbe.pendingBlobs += 1;
          if (uploadProbe.pendingBlobs > uploadProbe.peakPending) uploadProbe.peakPending = uploadProbe.pendingBlobs;
          const meta = out.meta, img = out.img;
          const date = localDateStr(meta.taken);
          const photo = {
            id: uid('p'), tripId: trip.id, blob: img.blob, url: null,
            date: date, takenAt: meta.taken.toISOString(), lat: meta.lat, lng: meta.lng,
            caption: '', place: '', w: img.w, h: img.h, name: (f && f.name) || '',
            an: img.an || null
          };
          if (meta.takenFromFile) photo.timeFromFile = true;
          const pid = photo.id;
          let day = trip.days.find(function (d) { return d.date === date; });
          if (!day) { day = { id: uid('d'), date: date, title: '', note: '', photos: [] }; trip.days.push(day); }
          day.photos.push(pid);
          light.set(pid, { takenAt: photo.takenAt });
          await dbPut('photos', photo); // 구조화 복제로 저장되므로 이 blob 참조를 오래 들고 있지 않는다
          photo.blob = null; img.blob = null; out.img = null;
          if (!firstLandscapeId && photo.w >= photo.h) firstLandscapeId = pid;
          addedIds.push(pid);
          uploadProbe.saved = addedIds.length;
          if (uploadProbe.saved > uploadProbe.peakSaved) uploadProbe.peakSaved = uploadProbe.saved;
          uploadProbe.pendingBlobs -= 1;
        } catch (e) {
          failed += 1;
          console.warn('[upload] skipped', f && f.name, e);
        }
        uploadProbe.done = i + 1;
        uploadProbe.failed = failed;
        files[i] = null; // 원본 File 참조 즉시 해제
        if (i % 2 === 1) await nextFrame();
      }
    } finally {
      uploadProbe.busy = false;
      uploadProbe.pendingBlobs = 0;
    }
    if (!addedIds.length) {
      if (createdNew) { try { await dbDel('trips', trip.id); } catch (e) {} }
      showBusy(false);
      toast('사진을 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.');
      return;
    }
    // 날짜순 정렬 + 표지 + 기간 — 방금 넣은 사진은 경량 메타(takenAt)만으로 정렬한다
    trip.days.sort(function (a, b) { return a.date.localeCompare(b.date); });
    const addedSet = new Set(addedIds);
    trip.days.forEach(function (day) {
      if (!day.photos.some(function (id) { return addedSet.has(id); })) return;
      sortDayPhotos(day, light);
    });
    if (!trip.coverPhotoId) trip.coverPhotoId = firstLandscapeId || addedIds[0];
    if (trip.periodAuto) trip.period = computePeriod(trip.days);
    trip.updatedAt = Date.now();
    setBusy('선별하고 매거진을 엮는 중…', 0.96);
    await nextFrame();
    const failedTotal = failed + (opts.extraFailed || 0);
    const failedNote = failedTotal ? ' (' + failedTotal + '장은 읽지 못했어요)' : '';
    try {
      await dbPut('trips', trip);
      let sum;
      if (mode === 'new') {
        await loadTrip(trip.id);
        state.view = 0; state.side = 0;
        const cur = curOf(trip);
        sum = await applyCuration({ target: cur.target });
      } else {
        // 현재 여행 메모리 상태에 방금 저장한 사진을 합류시킨다 (days/cover 는 trip===state.trip 에 이미 반영)
        for (const pid of addedIds) {
          try { const p = await dbGet('photos', pid); if (p) state.photos.set(p.id, p); } catch (e) {}
        }
        sum = await applyCuration({});
      }
      showBusy(false);
      if (mode !== 'new') {
        const first = tripPhotos(trip).find(isKeptPhoto);
        if (first) goToPhoto(first.id);
      } else {
        applyNavigation(null);
      }
      if (addedIds.length > 0) openCurationSheet();
      else renderBook();
      const keptNow = sum ? sum.kept : addedIds.length;
      const outNow = sum ? sum.out : 0;
      if (addedIds.length > 3 && outNow) {
        toast(addedIds.length + '장을 분석했어요 — ' + keptNow + '장 채택 · ' + outNow + '장 제외' + failedNote);
      } else if (mode === 'new') {
        toast(addedIds.length + '장의 사진으로 새 여행을 만들었어요' + failedNote);
      } else {
        toast(addedIds.length + '장을 여행에 더했어요' + failedNote);
      }
    } catch (e) {
      console.error('[upload] failed', e);
      showBusy(false);
      toast('사진을 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  /* ------------------------------------------------------------------------
     12. Library sheet · export / import
     ------------------------------------------------------------------------ */
  async function renderLibrary() {
    libList.innerHTML = '';
    if (!state.trips.length) { libList.innerHTML = '<div class="toc-empty">아직 저장된 여행이 없어요.</div>'; return; }
    for (const t of state.trips) {
      const count = t.days.reduce(function (n, d) { return n + keptPids(d).length; }, 0);
      const row = document.createElement('div');
      row.className = 'lib-row' + (state.trip && state.trip.id === t.id ? ' active' : '');
      row.innerHTML = '<button class="lib-main" type="button" data-open-trip="' + esc(t.id) + '">' +
        '<span class="lib-thumb blank">✦</span>' +
        '<span class="lib-info"><b>' + esc(t.title || '제목 없는 여행') + '</b><i>' + esc(t.isSample ? '샘플 여행' : (displayPeriod(t) || '기간 미정')) + ' · ' + t.days.length + '일 · ' + count + '장</i></span>' +
        '</button><button class="lib-del" type="button" data-del-trip="' + esc(t.id) + '">삭제</button>';
      libList.appendChild(row);
      let p = null;
      try { if (t.coverPhotoId) p = await dbGet('photos', t.coverPhotoId); } catch (e) {}
      const slot = row.querySelector('.lib-thumb');
      if (p && slot) {
        let src = '';
        if (p.url) src = p.url;
        else if (p.blob) { src = URL.createObjectURL(p.blob); libUrls.push(src); }
        if (src) {
          const img = document.createElement('img');
          img.className = 'lib-thumb'; img.alt = ''; img.src = src;
          slot.replaceWith(img);
        }
      }
    }
  }
  async function openLibrary() {
    await refreshTrips();
    await renderLibrary();
    librarySheet.hidden = false;
  }
  function closeLibrary() {
    librarySheet.hidden = true;
    libUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    libUrls = [];
  }
  async function deleteTrip(id) {
    const photos = await dbByTrip(id);
    for (const p of photos) { try { await dbDel('photos', p.id); } catch (e) {} }
    await dbDel('trips', id);
    await refreshTrips();
    if (state.trip && state.trip.id === id) {
      if (state.trips.length) await loadTrip(state.trips[0].id);
      else { await seedSample(); await refreshTrips(); await loadTrip(SAMPLE_ID); }
    }
    await renderLibrary();
    toast('여행을 지웠어요');
  }
  async function showSampleTrip() {
    let s = await dbGet('trips', SAMPLE_ID);
    if (!s) { await seedSample(); await refreshTrips(); }
    closeLibrary();
    await loadTrip(SAMPLE_ID);
    toast('샘플 여행을 열었어요');
  }
  libUrls = [];
  let libDelConfirmId = null, libDelTimer = null;
  libList.addEventListener('click', async function (e) {
    const openBtn = e.target.closest('[data-open-trip]');
    if (openBtn) { const id = openBtn.dataset.openTrip; closeLibrary(); await loadTrip(id); return; }
    const delBtn = e.target.closest('[data-del-trip]');
    if (delBtn) {
      const id = delBtn.dataset.delTrip;
      if (libDelConfirmId !== id) {
        libDelConfirmId = id; delBtn.classList.add('confirm'); delBtn.textContent = '한 번 더 탭';
        clearTimeout(libDelTimer);
        libDelTimer = setTimeout(function () { libDelConfirmId = null; delBtn.classList.remove('confirm'); delBtn.textContent = '삭제'; }, 2600);
        return;
      }
      libDelConfirmId = null; clearTimeout(libDelTimer);
      await deleteTrip(id);
    }
  });

  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      const fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }
  async function exportCurrentTrip() {
    if (!state.trip) return;
    const trip = state.trip;
    const ids = [];
    if (trip.coverPhotoId) ids.push(trip.coverPhotoId);
    trip.days.forEach(function (d) { d.photos.forEach(function (pid) { if (ids.indexOf(pid) < 0) ids.push(pid); }); });
    const outPhotos = [];
    for (const id of ids) {
      const p = state.photos.get(id); if (!p) continue;
      const o = { id: p.id, url: p.url || null, date: p.date, takenAt: p.takenAt, lat: p.lat, lng: p.lng, caption: p.caption || '', place: p.place || '', w: p.w, h: p.h, name: p.name || '', an: p.an || null, cur: p.cur || null, lock: p.lock || null, lockReason: p.lockReason || null, lockGroup: p.lockGroup || null, lockSource: p.lockSource || null, timeFromFile: p.timeFromFile || false };
      if (p.blob) { try { o.dataUrl = await blobToDataURL(p.blob); } catch (e) {} }
      outPhotos.push(o);
    }
    const payload = { app: 'voyage-travel-magazine', version: 1, exportedAt: new Date().toISOString(), trip: JSON.parse(JSON.stringify(trip)), photos: outPhotos };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (trip.title || 'trip').replace(/[^\w가-힣]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'trip';
    a.href = url; a.download = 'voyage-' + slug + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('여행을 JSON 파일로 내보냈어요');
  }
  async function importJsonFile(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || !data.trip || !Array.isArray(data.trip.days)) throw new Error('invalid format');
      const newTrip = JSON.parse(JSON.stringify(data.trip));
      const newId = uid('trip');
      newTrip.id = newId; newTrip.isSample = false; newTrip.createdAt = Date.now(); newTrip.updatedAt = Date.now();
      const idMap = new Map();
      const newPhotos = [];
      for (const p of (data.photos || [])) {
        const nid = uid('p'); idMap.set(p.id, nid);
        let blob = null;
        if (p.dataUrl) { const res = await fetch(p.dataUrl); blob = await res.blob(); }
        newPhotos.push({ id: nid, tripId: newId, blob: blob, url: blob ? null : (p.url || null), date: p.date, takenAt: p.takenAt, lat: p.lat, lng: p.lng, caption: p.caption || '', place: p.place || '', w: p.w, h: p.h, name: p.name || '', an: p.an || null, cur: p.cur || null, lock: p.lock || null, lockReason: p.lockReason || null, lockGroup: p.lockGroup || null, lockSource: p.lockSource || null, timeFromFile: p.timeFromFile || false });
      }
      newTrip.days.forEach(function (d) {
        d.id = uid('d');
        d.photos = (d.photos || []).map(function (pid) { return idMap.get(pid); }).filter(Boolean);
      });
      newTrip.coverPhotoId = newTrip.coverPhotoId ? (idMap.get(newTrip.coverPhotoId) || null) : null;
      if (!newTrip.days.some(function (d) { return d.photos.length; }) && !newTrip.coverPhotoId) throw new Error('no photos');
      await dbPut('trips', newTrip);
      for (const p of newPhotos) await dbPut('photos', p);
      closeLibrary();
      await loadTrip(newId);
      toast('여행을 불러왔어요');
    } catch (e) {
      console.warn('[import] failed', e);
      toast('JSON 파일을 읽지 못했어요');
    }
  }

  /* ------------------------------------------------------------------------
     12-b. 사진 추가 모달 · 선별(큐레이션) 시트 UI
     ------------------------------------------------------------------------ */
  const curSheetEls = {
    summary: $('#curSummary'), keepN: $('#curKeepN'), outN: $('#curOutN'), body: $('#curBody'),
    from: $('#curFrom'), to: $('#curTo'), region: $('#curRegion'), keyword: $('#curKeyword'),
    custom: $('#curTargetCustom'), note: $('#aiNote'), hint: $('#aiHint'), state: $('#aiState'),
    keyOpen: $('#aiKeyOpen'), keyPanel: $('#aiKeyPanel'), keyInput: $('#aiKeyInput'), model: $('#aiModelInput'),
    run: $('#aiRun'), fillCaps: $('#curFillCaps')
  };
  function aiNote(text, isError) {
    if (!curSheetEls.note) return;
    curSheetEls.note.textContent = text || '';
    curSheetEls.note.className = 'ai-note' + (text ? (isError ? ' is-error' : ' is-ok') : '');
  }
  /** 목표 장수를 바꾼 뒤 — 빈 캡션이 생겼으면 채우기 버튼을 안내한다 */
  function afterTargetCuration(sum) {
    if (!sum) return;
    const miss = sum.missingCaptions || 0;
    if (miss > 0) aiNote('다시 골랐어요 — 빈 캡션 ' + miss + '장은 「빈 캡션 ' + miss + '장 채우기」로 채울 수 있어요.', false);
  }
  function openUploadSheet(mode) {
    if (mode) state.uploadMode = mode;
    uploadSheet.hidden = false;
    if (typeof gpSyncConfig === 'function') gpSyncConfig();
  }
  function closeUploadSheet() { uploadSheet.hidden = true; }
  function openCurationSheet() {
    if (!state.trip) return;
    const wasHidden = curationSheet.hidden;
    curationSheet.hidden = false;
    state.curTab = (wasHidden || !state.curTab) ? 'keep' : state.curTab;
    state.curCompare = null;
    const need = !state.trip.curation || tripPhotos(state.trip).some(function (p) { return !p.cur; });
    if (need) applyCuration({});
    else renderCurationSheet();
  }
  function closeCurationSheet() {
    const wasOpen = !curationSheet.hidden;
    curationSheet.hidden = true;
    state.curCompare = null;
    saveNow();
    if (wasOpen && state.trip) renderBook();
  }
  function fmtWhen(p) {
    const t = Date.parse(p.takenAt || '');
    if (!isFinite(t)) return p.date || '';
    const d = new Date(t);
    return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function curGroupsMap() {
    const map = new Map();
    tripPhotos(state.trip).forEach(function (p) {
      const g = p.cur && p.cur.group;
      if (!g) return;
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(p.id);
    });
    return map;
  }
  function curCardHTML(p, isOut, groupsMap) {
    const trip = state.trip;
    const isCover = trip.coverPhotoId === p.id;
    const r = (p.cur && p.cur.reason) || '';
    const gid = p.cur && p.cur.group;
    const groupN = gid && groupsMap.get(gid) ? groupsMap.get(gid).length : 0;
    const badges = [];
    if (isCover) badges.push('<span class="cur-badge b-cover">표지</span>');
    if (isOut && r) badges.push('<span class="cur-badge b-' + esc(r) + '">' + esc(REASON_LABEL[r] || '제외') + '</span>');
    if (!isOut && trip.curation && trip.curation.source === 'ai' && p.lock === 'keep' && !isCover) badges.push('<span class="cur-badge b-ai">AI 픽</span>');
    const num = state.photoNo.get(p.id) || (p.w ? '' : '');
    const actions = [];
    if (isOut) {
      actions.push('<button class="cur-mini" type="button" data-cur-keep="' + esc(p.id) + '">되살리기</button>');
      if (groupN >= 2) actions.push('<button class="cur-mini" type="button" data-cur-compare="' + esc(gid) + '">같은 구도 ' + groupN + '장 비교</button>');
    } else {
      if (!isCover) actions.push('<button class="cur-mini" type="button" data-cur-cover="' + esc(p.id) + '">표지</button>');
      if (groupN >= 2) actions.push('<button class="cur-mini" type="button" data-cur-compare="' + esc(gid) + '">비교</button>');
      actions.push('<button class="cur-mini warn" type="button" data-cur-out="' + esc(p.id) + '">빼기</button>');
    }
    return '<div class="cur-card' + (isCover ? ' is-cover' : '') + '" data-cur-card="' + esc(p.id) + '" data-cur-st="' + (isOut ? 'out' : 'keep') + '">' +
      '<div class="cur-thumb"><img src="' + photoThumb(p) + '" alt="" loading="lazy">' +
        (num ? '<span class="cur-no">' + pad2(num) + '</span>' : '') + badges.join('') + '</div>' +
      '<div class="cur-meta"><span class="cur-when">' + esc(fmtWhen(p)) + '</span></div>' +
      '<div class="cur-actions">' + actions.join('') + '</div>' +
    '</div>';
  }
  function dupCompareHTML(gid, groupsMap) {
    const ids = groupsMap.get(gid) || [];
    if (ids.length < 2) return '';
    const items = ids.map(function (id) {
      const p = state.photos.get(id);
      if (!p) return '';
      const keeper = isKeptPhoto(p);
      const label = keeper ? '✓ 채택 중' : (REASON_LABEL[(p.cur && p.cur.reason) || ''] || '후보');
      return '<button class="dup-item' + (keeper ? ' current' : '') + '" type="button" data-cur-swap="' + esc(id) + '"' + (keeper ? ' disabled' : '') + '>' +
        '<img src="' + photoThumb(p) + '" alt=""><span>· ' + esc(fmtWhen(p)) + ' · ' + esc(label) + '</span></button>';
    }).join('');
    return '<div class="dup-compare" data-dup-group="' + esc(gid) + '"><div class="dup-head"><span>같은 구도 ' + ids.length + '장 · 더 나은 컷을 탭해서 교체</span><button class="cur-mini" type="button" data-cur-close-compare="1">닫기</button></div><div class="dup-row">' + items + '</div></div>';
  }
  function renderCurationSheet() {
    const trip = state.trip;
    if (!trip || curationSheet.hidden) return;
    const cur = curOf(trip);
    const photos = tripPhotos(trip);
    const kept = photos.filter(isKeptPhoto);
    const out = photos.filter(function (p) { return !isKeptPhoto(p); });
    const sum = curationSummary(trip);
    const byR = Object.keys(sum.byReason).map(function (k) { return (REASON_LABEL[k] || k) + ' ' + sum.byReason[k]; }).join(' · ');
    curSheetEls.summary.textContent = (cur.target ? '목표 ' + cur.target + '장 · ' : '목표 전체 · ') + '채택 ' + kept.length + '장 · 제외 ' + out.length + '장' +
      (byR ? ' (' + byR + ')' : '') + ' · ' + (cur.source === 'ai' ? '✨ AI 편집장' : '1단계 자동 선별') +
      (sum.missingCaptions ? ' · 빈 캡션 ' + sum.missingCaptions + '장' : '');
    if (curSheetEls.fillCaps) {
      curSheetEls.fillCaps.hidden = !sum.missingCaptions;
      curSheetEls.fillCaps.textContent = '빈 캡션 ' + sum.missingCaptions + '장 채우기';
    }
    const presets = [15, 24, 36, 0];
    curationSheet.querySelectorAll('[data-target]').forEach(function (b) {
      b.classList.toggle('active', Number(b.dataset.target) === (cur.target | 0));
    });
    if (document.activeElement !== curSheetEls.custom) {
      curSheetEls.custom.value = presets.indexOf(cur.target | 0) >= 0 ? '' : String(cur.target || '');
    }
    if (document.activeElement !== curSheetEls.from) curSheetEls.from.value = (cur.filters && cur.filters.from) || '';
    if (document.activeElement !== curSheetEls.to) curSheetEls.to.value = (cur.filters && cur.filters.to) || '';
    if (document.activeElement !== curSheetEls.keyword) curSheetEls.keyword.value = (cur.filters && cur.filters.keyword) || '';
    const clusters = regionClusters(photos);
    const selKey = (cur.filters && cur.filters.region && cur.filters.region.key) || '';
    curSheetEls.region.innerHTML = '<option value="">전체 지역</option>' + clusters.map(function (c) {
      return '<option value="' + esc(c.key) + '"' + (c.key === selKey ? ' selected' : '') + '>' + esc(c.label) + ' · ' + c.n + '장</option>';
    }).join('');
    curSheetEls.region.disabled = !clusters.length;
    const gpNote = $('#curGpNote');
    if (gpNote) {
      const gpCount3 = photos.filter(function (p) { return p.gp; }).length;
      const anyGps = photos.some(function (p) { return p.lat != null && p.lng != null; });
      const showNote = gpCount3 > 0 && !anyGps;
      gpNote.hidden = !showNote;
      if (showNote) gpNote.innerHTML = '📍 구글 포토에서 불러온 사진에는 <b>촬영 위치(GPS)</b>가 함께 오지 않아요 — <b>지역</b> 필터는 위치가 있는 사진에만 쓰여요. 사진을 눌러 <b>장소</b>를 적으면 캡션·목차에 그대로 들어가고, 사진 편집 시트의 <b>지도 핀</b>(위도, 경도)에 좌표를 넣으면 동선 지도에 핀으로 찍혀요.';
    }
    // AI area
    const cfg = geminiConfig();
    const hasKey = Boolean(cfg.key);
    curSheetEls.hint.hidden = hasKey;
    curSheetEls.state.hidden = !hasKey;
    if (hasKey) curSheetEls.state.textContent = '연결됨 · 끝 4자리 ' + cfg.key.slice(-4) + ' · ' + cfg.model;
    curSheetEls.keyOpen.textContent = hasKey ? '키 변경' : '🔑 Gemini 키 입력';
    if (document.activeElement !== curSheetEls.model) curSheetEls.model.value = cfg.model;
    curSheetEls.keepN.textContent = String(kept.length);
    curSheetEls.outN.textContent = String(out.length);
    curationSheet.querySelectorAll('.cur-tab').forEach(function (b) {
      const on = b.dataset.tab === (state.curTab || 'keep');
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const groupsMap = curGroupsMap();
    let html = '';
    if (state.curCompare) html += dupCompareHTML(state.curCompare, groupsMap);
    if (state.curTab === 'out') {
      html += out.length
        ? '<div class="cur-grid">' + out.map(function (p) { return curCardHTML(p, true, groupsMap); }).join('') + '</div>'
        : '<div class="cur-empty">제외된 후보가 없어요 — 모두 채택됐어요.</div>';
    } else {
      html += kept.length
        ? '<div class="cur-grid">' + kept.map(function (p) { return curCardHTML(p, false, groupsMap); }).join('') + '</div>'
        : '<div class="cur-empty">채택된 사진이 없어요 — 목표 장수를 늘리거나 후보를 되살려 보세요.</div>';
    }
    curSheetEls.body.innerHTML = html;
  }
  async function swapDup(id) {
    const p = state.photos.get(id);
    if (!p || !p.cur || !p.cur.group) return;
    const gid = p.cur.group;
    const group = tripPhotos(state.trip).filter(function (q) { return q.cur && q.cur.group === gid; });
    group.forEach(function (q) {
      if (q.id === id) { q.lock = 'keep'; q.lockReason = null; q.lockGroup = gid; q.lockSource = 'manual'; }
      else { q.lock = 'out'; q.lockReason = 'dup'; q.lockGroup = gid; q.lockSource = 'manual'; }
    });
    await applyCuration({});
    toast('같은 구도 중 다른 컷으로 바꿨어요');
  }
  let aiClearConfirm = false, aiClearTimer = null;
  function resetAiClear() {
    aiClearConfirm = false;
    clearTimeout(aiClearTimer);
    const b = $('#aiKeyClear');
    if (b) { b.classList.remove('confirm'); b.textContent = '키 지우기'; }
  }
  function bindSheetEvents() {
    // upload modal
    uploadSheet.addEventListener('click', function (e) {
      if (e.target === uploadSheet || e.target.closest('[data-close]')) { closeUploadSheet(); return; }
      if (e.target.closest('#gpLoad')) { gpLoadAlbum(); return; }
      if (e.target.closest('#gpWorkerToggle')) { gpToggleWorkerPanel(); return; }
      if (e.target.closest('#gpWorkerSave')) { gpSaveWorkerFromInput(); return; }
      if (e.target.closest('#upPick')) {
        const mode = state.uploadMode || ((state.trip && state.trip.isSample) ? 'new' : 'add');
        pickFiles(mode);
        return;
      }
    });
    if (gpEls.url) gpEls.url.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); gpLoadAlbum(); } });
    if (gpEls.worker) gpEls.worker.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); gpSaveWorkerFromInput(); } });
    // curation sheet
    curationSheet.addEventListener('click', function (e) {
      if (e.target === curationSheet || e.target.closest('[data-close]')) { closeCurationSheet(); return; }
      const tbtn = e.target.closest('[data-target]');
      if (tbtn) { applyCuration({ target: Number(tbtn.dataset.target) }).then(afterTargetCuration); return; }
      if (e.target.closest('#curFillCaps')) { fillMissingCaptions(); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) { state.curTab = tab.dataset.tab; renderCurationSheet(); return; }
      const outBtn = e.target.closest('[data-cur-out]');
      if (outBtn) {
        const p = state.photos.get(outBtn.dataset.curOut);
        if (p) { p.lock = 'out'; p.lockReason = 'manual'; p.lockSource = 'manual'; applyCuration({}).then(function () { toast('사진을 뺐어요'); }); }
        return;
      }
      const keepBtn = e.target.closest('[data-cur-keep]');
      if (keepBtn) {
        const p = state.photos.get(keepBtn.dataset.curKeep);
        if (p) { p.lock = 'keep'; p.lockReason = null; p.lockSource = 'manual'; applyCuration({}).then(function () { toast('사진을 되살렸어요'); }); }
        return;
      }
      const cmp = e.target.closest('[data-cur-compare]');
      if (cmp) { state.curCompare = cmp.dataset.curCompare; renderCurationSheet(); return; }
      if (e.target.closest('[data-cur-close-compare]')) { state.curCompare = null; renderCurationSheet(); return; }
      const swap = e.target.closest('[data-cur-swap]');
      if (swap) { if (!swap.disabled) swapDup(swap.dataset.curSwap); return; }
      const cov = e.target.closest('[data-cur-cover]');
      if (cov) {
        const p = state.photos.get(cov.dataset.curCover);
        if (p) { state.trip.coverPhotoId = p.id; saveNow(); renderBook(); renderCurationSheet(); toast('표지 사진으로 정했어요'); }
        return;
      }
      if (e.target.closest('#curDone')) { closeCurationSheet(); return; }
    });
    curationSheet.addEventListener('change', function (e) {
      const t = e.target;
      const cur = curOf(state.trip);
      if (t === curSheetEls.custom) {
        const n = Math.max(1, Math.min(999, parseInt(t.value, 10) || 0));
        if (n) applyCuration({ target: n }).then(afterTargetCuration);
        return;
      }
      if (t === curSheetEls.from) { cur.filters.from = t.value || ''; applyCuration({}); return; }
      if (t === curSheetEls.to) { cur.filters.to = t.value || ''; applyCuration({}); return; }
      if (t === curSheetEls.region) {
        const key = t.value || '';
        cur.filters.region = null;
        if (key) {
          const c = regionClusters(tripPhotos(state.trip)).find(function (x) { return x.key === key; });
          if (c) cur.filters.region = { key: c.key, lat: c.lat, lng: c.lng, r: c.r, label: c.label };
        }
        applyCuration({});
        return;
      }
      if (t === curSheetEls.keyword) { cur.filters.keyword = String(t.value || '').trim(); applyCuration({}); }
    });
    curationSheet.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target === curSheetEls.keyword) { e.preventDefault(); e.target.blur(); }
      if (e.key === 'Enter' && e.target === curSheetEls.custom) { e.preventDefault(); e.target.blur(); }
    });
    // AI key panel
    curSheetEls.keyOpen.addEventListener('click', function () {
      curSheetEls.keyPanel.hidden = !curSheetEls.keyPanel.hidden;
      if (!curSheetEls.keyPanel.hidden) curSheetEls.keyInput.focus();
    });
    $('#aiKeySave').addEventListener('click', function () {
      const typed = cleanKey(curSheetEls.keyInput.value);
      const old = geminiConfig();
      const key = typed || old.key;
      const problem = geminiKeyProblem(key);
      if (problem === 'empty') { aiNote('API 키를 먼저 붙여 넣어 주세요. AI Studio에서 무료로 만들 수 있어요.', true); return; }
      if (problem === 'space') { aiNote('키 가운데에 공백이 있어요 — 키를 다시 복사해 붙여 넣어 주세요.', true); return; }
      if (problem === 'short') { aiNote('키가 너무 짧아요 — AIza… 나 AQ.… 로 시작하는 키 전체를 붙여 넣어 주세요.', true); return; }
      const model = String(curSheetEls.model.value || '').trim() || GEMINI_DEFAULT_MODEL;
      saveGeminiConfig(key, model);
      curSheetEls.keyInput.value = '';
      curSheetEls.keyPanel.hidden = true;
      resetAiClear();
      renderCurationSheet();
      aiNote('저장했어요. 이제 ✨ AI 편집장을 부를 수 있어요.', false);
      toast('Gemini 키를 이 기기에 저장했어요');
    });
    $('#aiKeyTest').addEventListener('click', function () {
      const testBtn = this;
      const typed = cleanKey(curSheetEls.keyInput.value);
      if (typed && !geminiKeyProblem(typed)) saveGeminiConfig(typed, String(curSheetEls.model.value || '').trim() || geminiConfig().model);
      renderCurationSheet();
      testBtn.disabled = true;
      aiNote('연결을 확인하고 있어요…', false);
      geminiJson('Reply with only this JSON: {"ok":true}', { timeout: 30000 }).then(function (res) {
        aiNote(res && res.ok ? '연결됐어요 — ' + geminiConfig().model + ' 로 쓸 수 있어요.' : '응답 형식이 달라요. 한 번 더 눌러 주세요.', false);
      }, function (err) {
        aiNote('연결하지 못했어요 — ' + geminiError(err), true);
      }).then(function () { testBtn.disabled = false; });
    });
    $('#aiKeyClear').addEventListener('click', function () {
      const btn = this;
      if (!geminiReady()) { aiNote('지울 키가 없어요.', false); return; }
      if (!aiClearConfirm) {
        aiClearConfirm = true;
        btn.classList.add('confirm');
        btn.textContent = '한 번 더 누르면 지워져요';
        clearTimeout(aiClearTimer);
        aiClearTimer = setTimeout(resetAiClear, 2600);
        return;
      }
      resetAiClear();
      writeLS(GEMINI_LS, {});
      renderCurationSheet();
      aiNote('키를 지웠어요. 이제 무료 1단계 선별만 써요.', false);
      toast('Gemini 키를 지웠어요');
    });
    curSheetEls.run.addEventListener('click', runAiCuration);
  }

  /* ------------------------------------------------------------------------
     13. Print / PDF
     ------------------------------------------------------------------------ */
  function printCap(p, no) {
    return '<div class="print-cap"><span class="no">' + pad2(no) + '</span><span><span class="place">' + esc(p.place || '') + '</span><span class="text">' + esc(p.caption || '') + '</span></span></div>';
  }
  function printPhotoCell(p, no) {
    return '<div class="print-cell"><div class="ph"><img src="' + photoSrc(p) + '" alt=""></div>' + printCap(p, no) + '</div>';
  }
  function buildPrint() {
    if (!state.trip) return;
    const trip = state.trip; const st = tripStats(trip);
    const parts = [];
    const cover = trip.coverPhotoId ? state.photos.get(trip.coverPhotoId) : null;
    parts.push('<section class="print-page print-cover">' +
      (cover ? '<div class="pc-bg"><img src="' + photoSrc(cover) + '" alt=""></div><div class="pc-shade"></div>' : '') +
      '<div class="pc-content">' +
        '<div class="pc-kicker">' + esc(trip.kicker || seasonKicker(trip.days)) + '</div>' +
        '<h1 class="pc-title">' + esc(trip.title || '') + '</h1>' +
        '<div class="pc-sub">' + esc(trip.subtitle || '') + '</div>' +
        '<div class="pc-foot"><span><b>PERIOD</b>' + esc(displayPeriod(trip)) + '</span><span><b>PLACE</b>' + esc(trip.city || '') + '</span><span><b>JOURNEY</b>' + st.days + '일 · ' + st.photos + '장 · ' + st.places + '곳</span></div>' +
      '</div></section>');

    let pageNo = 1;
    const tocRows = trip.days.map(function (day, di) {
      pageNo += 1 + Math.max(1, Math.ceil(Math.max(0, keptPids(day).length - 1 - 4) / 4)) + 0;
      pageNo += 1; // gallery page
      return '<div class="print-toc-row"><span class="n">' + pad2(di + 1) + '</span><span><span class="d">' + dateShort(day.date) + ' · DAY ' + (di + 1) + '</span><div class="t">' + esc(day.title || '제목 없는 하루') + '</div></span><span class="p">' + pad2(Math.max(1, pageNo - 1)) + '</span></div>';
    }).join('');
    const route = gpsPhotos().map(function (p, i) {
      return '<li><b>' + pad2(i + 1) + '</b><span>' + esc(p.place || '촬영지') + '<span>' + esc(p.caption || '') + '</span></span></li>';
    }).join('');
    parts.push('<section class="print-page"><p class="print-eyebrow">CONTENTS</p><h2 class="print-h2">목차</h2>' +
      (trip.intro ? '<p class="print-intro">' + esc(trip.intro) + '</p>' : '') +
      '<div class="print-toc">' + tocRows + '</div>' +
      (route ? '<div class="print-route"><h3>ROUTE · 여행 동선</h3><ol>' + route + '</ol></div>' : '') +
      '<div class="print-stats"><div><b>' + st.days + '</b><span>DAYS</span></div><div><b>' + st.photos + '</b><span>PHOTOS</span></div><div><b>' + st.places + '</b><span>PLACES</span></div></div></section>');

    trip.days.forEach(function (day, di) {
      const photos = keptPids(day).map(function (id) { return state.photos.get(id); }).filter(Boolean);
      const hero = photos[0]; const rest = photos.slice(1);
      parts.push('<section class="print-page"><div class="print-day-head"><span class="print-pill">DAY ' + pad2(di + 1) + '</span><span class="print-day-date">' + dateEditorial(day.date) + '</span></div>' +
        '<h2 class="print-day-title">' + esc(day.title || '') + '</h2>' +
        (hero ? '<div class="print-hero"><div class="ph"><img src="' + photoSrc(hero) + '" alt=""></div>' + printCap(hero, state.photoNo.get(hero.id) || 1) + '</div>' : '') +
        '<div class="print-foot"><span>' + esc(trip.title || 'VOYAGE') + ' · DAY ' + pad2(di + 1) + '</span><span>' + pad2(di + 2) + '</span></div></section>');
      const groups = rest.length ? chunk(rest, rest.length <= 3 ? rest.length : 4) : [[]];
      groups.forEach(function (group, gi) {
        parts.push('<section class="print-page"><div class="print-day-head"><span class="print-pill">DAY ' + pad2(di + 1) + '</span><span class="print-day-date">' + (gi === 0 ? 'EDITOR’S NOTE' : 'CONTINUED') + '</span></div>' +
          (gi === 0 && day.note ? '<p class="print-note">' + esc(day.note) + '</p>' : '') +
          (group.length ? '<div class="print-grid ' + (group.length === 1 ? 'c1' : 'c2') + '">' + group.map(function (p) { return printPhotoCell(p, state.photoNo.get(p.id) || 1); }).join('') + '</div>' : '<div class="print-grid c1"><p class="print-note" style="font-size:16pt">사진을 더 올리면 이 페이지에 놓여요.</p></div>') +
          '<div class="print-foot"><span>' + esc(trip.title || 'VOYAGE') + ' · DAY ' + pad2(di + 1) + '</span><span>' + pad2(di + 2) + '</span></div></section>');
      });
    });
    printRoot.innerHTML = parts.join('');
  }
  async function printBook() {
    buildPrint();
    const imgs = Array.from(printRoot.querySelectorAll('img'));
    await Promise.all(imgs.map(function (img) {
      if (img.decode) return img.decode().catch(function () {});
      return new Promise(function (r) { if (img.complete) r(); else { img.onload = r; img.onerror = r; } });
    }));
    window.print();
  }

  /* ------------------------------------------------------------------------
     14. Events
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2800);
  }
  function pickFiles(mode) {
    state.uploadMode = mode;
    fileInput.value = '';
    fileInput.click();
  }
  function hasFiles(e) {
    if (!e.dataTransfer || !e.dataTransfer.types) return false;
    return Array.from(e.dataTransfer.types).indexOf('Files') >= 0;
  }

  function bindEvents() {
    btnPrev.addEventListener('click', prev);
    btnNext.addEventListener('click', next);
    btnPrevSide.addEventListener('click', prev);
    btnNextSide.addEventListener('click', next);
    dots.addEventListener('click', function (e) {
      const b = e.target.closest('[data-step]'); if (!b) return;
      const target = Number(b.dataset.step);
      setStep(target, target < currentStep() ? 'prev' : 'next');
    });
    btnPrint.addEventListener('click', printBook);
    btnAddPhotos.addEventListener('click', function () { openUploadSheet(state.trip && state.trip.isSample ? 'new' : 'add'); });
    bindSheetEvents();
    btnLibrary.addEventListener('click', openLibrary);

    // book delegated
    book.addEventListener('click', function (e) {
      const toc = e.target.closest('[data-goto-day]');
      if (toc) { gotoDay(Number(toc.dataset.gotoDay)); return; }
      const cta = e.target.closest('[data-action]');
      if (cta) {
        const act = cta.dataset.action;
        if (act === 'photo') { const fig = cta.closest('[data-photo-id]'); if (fig) openPhotoSheet(fig.dataset.photoId); return; }
        if (act === 'manage-photos') { openCurationSheet(); return; }
        if (act === 'new-trip') { openUploadSheet('new'); return; }
        if (act === 'add-photos') { openUploadSheet('add'); return; }
      }
    });
    book.addEventListener('input', function (e) {
      const el = e.target.closest && e.target.closest('[data-edit]'); if (!el) return;
      applyEdit(el.dataset.edit, el.textContent.replace(/\u00a0/g, ' '));
    });
    book.addEventListener('focusout', function (e) {
      const el = e.target.closest && e.target.closest('[data-edit]'); if (!el) return;
      if (!el.textContent.trim()) {
        el.innerHTML = '';
        applyEdit(el.dataset.edit, '');
        if (el.dataset.edit === 'trip.period') { el.textContent = displayPeriod(state.trip); if (!el.textContent) el.innerHTML = ''; }
        saveNow();
      }
    });
    book.addEventListener('keydown', function (e) {
      const el = e.target.closest && e.target.closest('[data-edit]'); if (!el) return;
      if (e.key === 'Enter' && !el.dataset.multiline) { e.preventDefault(); el.blur(); }
      if (e.key === 'Escape') { el.blur(); }
    });
    book.addEventListener('paste', function (e) {
      const el = e.target.closest && e.target.closest('[data-edit]'); if (!el) return;
      e.preventDefault();
      const text = ((e.clipboardData || window.clipboardData).getData('text/plain') || '').replace(/\s+/g, ' ');
      try { document.execCommand('insertText', false, text); } catch (err) {}
    });

    // swipe (touch)
    let touchStart = null;
    book.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { touchStart = null; return; }
      if (e.target.closest('.leaflet-container, [contenteditable], input, textarea, button, .sheet')) { touchStart = null; return; }
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    book.addEventListener('touchend', function (e) {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y, dt = Date.now() - touchStart.t;
      touchStart = null;
      if (dt < 750 && Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) next(); else prev();
      }
    }, { passive: true });

    // photo sheet
    photoSheet.addEventListener('click', function (e) { if (e.target === photoSheet) closePhotoSheet(); });
    photoSheet.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { closePhotoSheet(); }); });
    psPlace.addEventListener('input', function () { const p = state.photos.get(sheetPhotoId); if (!p) return; p.place = psPlace.value; markDirtyPhoto(p); const loc = findPhotoLocation(p.id); if (loc) syncTocDay(loc.dayIndex); scheduleSave(); });
    psCaption.addEventListener('input', function () { const p = state.photos.get(sheetPhotoId); if (!p) return; p.caption = psCaption.value; markDirtyPhoto(p); scheduleSave(); });
    psDate.addEventListener('change', function () { const p = state.photos.get(sheetPhotoId); if (!p) return; changePhotoDate(p, psDate.value); });
    if (psPinApply) psPinApply.addEventListener('click', applyPhotoPin);
    if (psLatLng) psLatLng.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyPhotoPin(); } });
    psPrev.addEventListener('click', function () { const p = state.photos.get(sheetPhotoId); if (p) movePhotoOrder(p, -1); });
    psNext.addEventListener('click', function () { const p = state.photos.get(sheetPhotoId); if (p) movePhotoOrder(p, 1); });
    psHero.addEventListener('click', function () { const p = state.photos.get(sheetPhotoId); if (p) makeHero(p); });
    psCover.addEventListener('click', function () { const p = state.photos.get(sheetPhotoId); if (p) makeCover(p); });
    psDelete.addEventListener('click', function () {
      const p = state.photos.get(sheetPhotoId); if (!p) return;
      if (!psDeleteConfirm) {
        psDeleteConfirm = true; psDelete.classList.add('confirm'); psDelete.textContent = '한 번 더 누르면 빠져요';
        clearTimeout(psDeleteTimer);
        psDeleteTimer = setTimeout(resetPsDelete, 2600);
        return;
      }
      resetPsDelete();
      deletePhoto(p);
    });

    // library sheet
    librarySheet.addEventListener('click', function (e) { if (e.target === librarySheet) closeLibrary(); });
    librarySheet.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeLibrary); });
    $('#libNew').addEventListener('click', function () { closeLibrary(); openUploadSheet('new'); });
    $('#libCuration').addEventListener('click', function () { closeLibrary(); openCurationSheet(); });
    $('#libSample').addEventListener('click', showSampleTrip);
    $('#libExport').addEventListener('click', exportCurrentTrip);
    $('#libImport').addEventListener('click', function () { jsonInput.value = ''; jsonInput.click(); });

    fileInput.addEventListener('change', function () {
      const files = fileInput.files;
      if (files && files.length) handleFiles(files, state.uploadMode || 'add');
    });
    jsonInput.addEventListener('change', function () {
      const f = jsonInput.files && jsonInput.files[0];
      if (f) importJsonFile(f);
    });

    // drag & drop
    let dragDepth = 0;
    window.addEventListener('dragenter', function (e) { if (!hasFiles(e)) return; e.preventDefault(); dragDepth += 1; dropOverlay.hidden = false; });
    window.addEventListener('dragover', function (e) { if (!hasFiles(e)) return; e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (err) {} });
    window.addEventListener('dragleave', function (e) { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) dropOverlay.hidden = true; });
    window.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); dragDepth = 0; dropOverlay.hidden = true;
      const files = e.dataTransfer.files;
      if (files && files.length) {
        const mode = (state.trip && state.trip.isSample) ? 'new' : 'add';
        handleFiles(files, mode);
      }
    });
    document.addEventListener('dragstart', function (e) { if (e.target && e.target.closest && e.target.closest('img')) e.preventDefault(); });

    // keyboard
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!uploadSheet.hidden) { closeUploadSheet(); return; }
        if (!curationSheet.hidden) { closeCurationSheet(); return; }
        if (!photoSheet.hidden) { closePhotoSheet(); return; }
        if (!librarySheet.hidden) { closeLibrary(); return; }
        const el = document.activeElement;
        if (el && el.isContentEditable) el.blur();
        return;
      }
      const ae = document.activeElement;
      const editing = ae && (ae.isContentEditable || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
      if (editing) return;
      if (!photoSheet.hidden || !librarySheet.hidden || !curationSheet.hidden || !uploadSheet.hidden) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });

    // resize / breakpoint change
    const onModeChange = function () {
      const m = mqDesktop.matches ? 'desktop' : 'mobile';
      if (m !== state.mode) {
        state.mode = m;
        if (m === 'desktop') state.side = 0;
        applyNavigation(null);
      } else if (state.map) {
        try { state.map.invalidateSize(); } catch (e) {}
      }
    };
    if (mqDesktop.addEventListener) mqDesktop.addEventListener('change', onModeChange);
    else if (mqDesktop.addListener) mqDesktop.addListener(onModeChange);
    window.addEventListener('resize', function () { if (state.map) { try { state.map.invalidateSize(); } catch (e) {} } });

    window.addEventListener('beforeprint', buildPrint);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    const boot = function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('[sw]', e); });
    };
    if (document.readyState === 'complete') boot();
    else window.addEventListener('load', boot);
  }

  /* ------------------------------------------------------------------------
     15. Boot
     ------------------------------------------------------------------------ */
  async function init() {
    state.mode = mqDesktop.matches ? 'desktop' : 'mobile';
    bindEvents();
    try {
      await openDB();
    } catch (e) {
      console.error('[db] open failed', e);
    }
    let trips = [];
    try { trips = await refreshTrips(); } catch (e) {}
    if (!trips.length) {
      try { await seedSample(); trips = await refreshTrips(); } catch (e) {}
    } else {
      // 예전 버전에서 저장된 샘플은 최신 샘플(한자 표기 등)로 한 번 새로 채워 준다
      const smp = trips.find(function (t) { return t.id === SAMPLE_ID; });
      if (smp && (smp.seedVer || 1) < 2) {
        try { await seedSample(); trips = await refreshTrips(); } catch (e) {}
      }
    }
    let last = null;
    try { last = localStorage.getItem('voyage:lastTrip'); } catch (e) {}
    const chosen = trips.find(function (t) { return t.id === last; }) || trips[0];
    if (chosen) await loadTrip(chosen.id);
    registerSW();
    window.__voyage = {
      state: state, handleFiles: handleFiles, buildPrint: buildPrint,
      applyCuration: applyCuration, curationSummary: curationSummary, curOf: curOf,
      photoScore: photoScore, qualityFlags: qualityFlags, hammingHex: hammingHex, isKeptPhoto: isKeptPhoto,
      photoPairDup: photoPairDup, buildDupGroups: buildDupGroups, aiCandidates: aiCandidates, aiWantCount: aiWantCount, planAiBatches: planAiBatches,
      applyAiResult: applyAiResult, runAiCuration: runAiCuration, fillMissingCaptions: fillMissingCaptions, isManualLock: isManualLock, uploadProbe: uploadProbe, withTimeout: withTimeout,
      geminiKeyProblem: geminiKeyProblem, geminiError: geminiError, geminiReady: geminiReady, geminiConfig: geminiConfig,
      geminiModelChain: geminiModelChain, geminiNormModel: geminiNormModel, makeThumbPart: makeThumbPart,
      openCurationSheet: openCurationSheet, openUploadSheet: openUploadSheet, renderCurationSheet: renderCurationSheet,
      gpConfig: gpConfig, gpWorkerBase: gpWorkerBase, gpSaveWorker: gpSaveWorker, gpAlbumUrlProblem: gpAlbumUrlProblem,
      gpErrorText: gpErrorText, gpLoadAlbum: gpLoadAlbum, gpSampleImages: gpSampleImages, gpAnalyzePhotos: gpAnalyzePhotos, gpThumbUrl: gpThumbUrl,
      photoThumb: photoThumb, analyzePhoto: analyzePhoto, parseLatLng: parseLatLng
    };
  }

  init();
})();
