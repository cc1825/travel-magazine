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
        note: '해 질 무렵 외滩에 도착해 노을이 식어가는 하늘을 천천히 걸었어요. 골목 안 작은 카페에서 손을 녹이고, 예원의 등불이 켜질 때쯤 돌아왔습니다.',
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
  const psPrev = $('#psPrev'), psNext = $('#psNext'), psHero = $('#psHero'), psCover = $('#psCover'), psDelete = $('#psDelete');
  const libList = $('#libList');
  const dropOverlay = $('#dropOverlay'), busy = $('#busy'), busyText = $('#busyText'), busyBar = $('#busyBar'), toastEl = $('#toast');
  const fileInput = $('#fileInput'), jsonInput = $('#jsonInput');
  const printRoot = $('#printRoot');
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
  function tripStats(trip) {
    const photos = [];
    trip.days.forEach(function (d) {
      d.photos.forEach(function (id) { const p = state.photos.get(id); if (p) photos.push(p); });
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

  function photoSrc(p) {
    if (!p) return '';
    if (p.url) return p.url;
    if (p.blob) {
      if (!blobUrls.has(p.id)) blobUrls.set(p.id, URL.createObjectURL(p.blob));
      return blobUrls.get(p.id);
    }
    return '';
  }
  function markDirtyPhoto(p) { if (p) dirtyPhotos.add(p.id); }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveNow(); }, 280);
  }
  async function saveNow() {
    clearTimeout(saveTimer);
    if (!state.trip || !db) return;
    state.trip.updatedAt = Date.now();
    const copy = JSON.parse(JSON.stringify(state.trip));
    try {
      await dbPut('trips', copy);
      const ids = Array.from(dirtyPhotos);
      dirtyPhotos.clear();
      for (const id of ids) {
        const p = state.photos.get(id);
        if (p) await dbPut('photos', p);
      }
      const ix = state.trips.findIndex(function (t) { return t.id === copy.id; });
      if (ix >= 0) state.trips[ix] = copy; else state.trips.push(copy);
    } catch (e) { console.warn('[save] failed', e); }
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
      const pids = day.photos.slice();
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
      day.photos.forEach(function (pid) { n += 1; state.photoNo.set(pid, n); });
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
    const photos = day.photos.map(function (id) { return state.photos.get(id); }).filter(Boolean);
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
      '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + dateShort(day.date) + '</span><span>' + day.photos.length + ' PHOTO' + (day.photos.length === 1 ? '' : 'S') + '</span></footer>' +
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
        '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + dateShort(day.date) + '</span><span>' + day.photos.length + ' PHOTOS</span></footer>' +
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
      day.photos.forEach(function (pid) {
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

  function loadImageEl(url) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load failed')); };
      img.src = url;
    });
  }
  async function extractExif(file) {
    let lat = null, lng = null, taken = null;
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
    }
    return { lat: lat, lng: lng, taken: taken };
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
    const blob = await new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('toBlob failed')); }, 'image/jpeg', quality);
    });
    return { blob: blob, w: w, h: h };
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

  async function addProcessedToTrip(trip, processed) {
    const added = [];
    const extra = new Map();
    processed.forEach(function (item) {
      const img = item.img, meta = item.meta, file = item.file;
      const date = localDateStr(meta.taken);
      const photo = {
        id: uid('p'), tripId: trip.id, blob: img.blob, url: null,
        date: date, takenAt: meta.taken.toISOString(), lat: meta.lat, lng: meta.lng,
        caption: '', place: '', w: img.w, h: img.h, name: (file && file.name) || ''
      };
      added.push(photo); extra.set(photo.id, photo);
      let day = trip.days.find(function (d) { return d.date === date; });
      if (!day) { day = { id: uid('d'), date: date, title: '', note: '', photos: [] }; trip.days.push(day); }
      day.photos.push(photo.id);
    });
    trip.days.sort(function (a, b) { return a.date.localeCompare(b.date); });
    trip.days.forEach(function (day) { sortDayPhotos(day, extra); });

    const isCurrent = state.trip && state.trip.id === trip.id;
    for (const photo of added) {
      await dbPut('photos', photo);
      if (isCurrent) state.photos.set(photo.id, photo);
    }
    if (!trip.coverPhotoId) {
      const all = [];
      trip.days.forEach(function (day) { day.photos.forEach(function (pid) { const p = extra.get(pid) || state.photos.get(pid); if (p) all.push(p); }); });
      const landscape = all.find(function (p) { return p.w >= p.h; });
      trip.coverPhotoId = landscape ? landscape.id : (all[0] ? all[0].id : null);
    }
    if (trip.periodAuto) trip.period = computePeriod(trip.days);
    trip.updatedAt = Date.now();
    return added;
  }

  async function createTripFromProcessed(processed) {
    const now = Date.now();
    const trip = {
      id: uid('trip'), isSample: false, title: '나의 여행', subtitle: '', period: '', periodAuto: true,
      city: '', kicker: '', intro: '', coverPhotoId: null, days: [], createdAt: now, updatedAt: now
    };
    await addProcessedToTrip(trip, processed);
    await dbPut('trips', trip);
    return trip;
  }

  async function handleFiles(fileList, mode) {
    const files = Array.from(fileList || []).filter(function (f) {
      return (f.type && f.type.indexOf('image/') === 0) || /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i.test(f.name || '');
    });
    if (!files.length) { toast('사진 파일만 올릴 수 있어요'); return; }
    showBusy(true, '사진을 정리하고 있어요 · 0 / ' + files.length, 0);
    const processed = []; let failed = 0;
    for (let i = 0; i < files.length; i += 1) {
      setBusy('사진을 정리하고 있어요 · ' + (i + 1) + ' / ' + files.length, i / files.length);
      try {
        const meta = await extractExif(files[i]);
        const img = await resizeImage(files[i], 1200, 0.82);
        processed.push({ meta: meta, img: img, file: files[i] });
      } catch (e) { failed += 1; console.warn('[upload] skipped', files[i] && files[i].name, e); }
    }
    setBusy('매거진을 엮고 있어요', 0.97);
    if (!processed.length) {
      showBusy(false);
      toast('사진을 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.');
      return;
    }
    const failedNote = failed ? ' (' + failed + '장은 읽지 못했어요)' : '';
    try {
      if (mode === 'new') {
        const trip = await createTripFromProcessed(processed);
        showBusy(false);
        await loadTrip(trip.id);
        state.view = 0; state.side = 0;
        applyNavigation(null);
        toast(processed.length + '장의 사진으로 새 여행을 만들었어요' + failedNote);
      } else {
        const added = await addProcessedToTrip(state.trip, processed);
        await saveNow();
        showBusy(false);
        renderBook();
        if (added.length) goToPhoto(added[0].id);
        toast(processed.length + '장을 여행에 더했어요' + failedNote);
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
      const count = t.days.reduce(function (n, d) { return n + d.photos.length; }, 0);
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
      const o = { id: p.id, url: p.url || null, date: p.date, takenAt: p.takenAt, lat: p.lat, lng: p.lng, caption: p.caption || '', place: p.place || '', w: p.w, h: p.h };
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
        newPhotos.push({ id: nid, tripId: newId, blob: blob, url: blob ? null : (p.url || null), date: p.date, takenAt: p.takenAt, lat: p.lat, lng: p.lng, caption: p.caption || '', place: p.place || '', w: p.w, h: p.h });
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
      pageNo += 1 + Math.max(1, Math.ceil(Math.max(0, day.photos.length - 1 - 4) / 4)) + 0;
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
      const photos = day.photos.map(function (id) { return state.photos.get(id); }).filter(Boolean);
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
    btnAddPhotos.addEventListener('click', function () { pickFiles(state.trip && state.trip.isSample ? 'new' : 'add'); });
    btnLibrary.addEventListener('click', openLibrary);

    // book delegated
    book.addEventListener('click', function (e) {
      const toc = e.target.closest('[data-goto-day]');
      if (toc) { gotoDay(Number(toc.dataset.gotoDay)); return; }
      const cta = e.target.closest('[data-action]');
      if (cta) {
        const act = cta.dataset.action;
        if (act === 'photo') { const fig = cta.closest('[data-photo-id]'); if (fig) openPhotoSheet(fig.dataset.photoId); return; }
        if (act === 'new-trip') { pickFiles('new'); return; }
        if (act === 'add-photos') { pickFiles('add'); return; }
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
    $('#libNew').addEventListener('click', function () { closeLibrary(); pickFiles('new'); });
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
        if (!photoSheet.hidden) { closePhotoSheet(); return; }
        if (!librarySheet.hidden) { closeLibrary(); return; }
        const el = document.activeElement;
        if (el && el.isContentEditable) el.blur();
        return;
      }
      const ae = document.activeElement;
      const editing = ae && (ae.isContentEditable || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
      if (editing) return;
      if (!photoSheet.hidden || !librarySheet.hidden) return;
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
    }
    let last = null;
    try { last = localStorage.getItem('voyage:lastTrip'); } catch (e) {}
    const chosen = trips.find(function (t) { return t.id === last; }) || trips[0];
    if (chosen) await loadTrip(chosen.id);
    registerSW();
    window.__voyage = { state: state, handleFiles: handleFiles, buildPrint: buildPrint };
  }

  init();
})();
