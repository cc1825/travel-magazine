/* ==========================================================================
   Voyage · 여행 매거진 — 화면·편집·매거진 뷰어
   순수 vanilla JS · 비용 0원 정적 앱 (IndexedDB + Leaflet + exifr, 모두 로컬 번들)
   저장소는 js/db.js, 가져오기는 js/upload.js, AI 저널 정리는 js/ai.js
   ========================================================================== */
(function (V) {
  'use strict';
  const u = V.u, $ = u.$, esc = u.esc, pad2 = u.pad2, uid = u.uid;
  const db = V.db;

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
     2. DOM refs · state
     ------------------------------------------------------------------------ */
  const book = $('#book');
  const dots = $('#dots'), pageNow = $('#pageNow'), pageTotal = $('#pageTotal'), topChapter = $('#topChapter');
  const btnPrev = $('#btnPrev'), btnNext = $('#btnNext'), btnPrevSide = $('#btnPrevSide'), btnNextSide = $('#btnNextSide');
  const btnManage = $('#btnManage'), btnPrint = $('#btnPrint'), btnLibrary = $('#btnLibrary');
  const photoSheet = $('#photoSheet'), librarySheet = $('#librarySheet'), uploadSheet = $('#uploadSheet'), manageSheet = $('#manageSheet');
  const psImg = $('#psImg'), psIndex = $('#psIndex'), psGps = $('#psGps');
  const psPlace = $('#psPlace'), psCaption = $('#psCaption'), psDate = $('#psDate');
  const psPin = $('#psPin'), psLatLng = $('#psLatLng'), psPinApply = $('#psPinApply');
  const psPrev = $('#psPrev'), psNext = $('#psNext'), psHero = $('#psHero'), psPlaceApply = $('#psPlaceApply');
  const libList = $('#libList');
  const dropOverlay = $('#dropOverlay'), busy = $('#busy'), busyText = $('#busyText'), busyBar = $('#busyBar'), toastEl = $('#toast');
  const fileInput = $('#fileInput'), jsonInput = $('#jsonInput');
  const printRoot = $('#printRoot');
  const mgEls = {
    summary: $('#mgSummary'), keepN: $('#mgKeepN'), outN: $('#mgOutN'), body: $('#mgBody'),
    note: $('#aiNote'), hint: $('#aiHint'), state: $('#aiState'), run: $('#aiRun'),
    keyOpen: $('#aiKeyOpen'), keyPanel: $('#aiKeyPanel'), keyInput: $('#aiKeyInput'), model: $('#aiModelInput'),
    gpNote: $('#mgGpNote')
  };
  const mqDesktop = window.matchMedia('(min-width: 900px)');
  const upEls = { kicker: $('#upKicker'), title: $('#upTitle'), context: $('#upContext') };

  const state = {
    trips: [], trip: null, photos: new Map(), views: [], photoNo: new Map(), photoNav: new Map(),
    view: 0, side: 0, mode: 'mobile', map: null, mapEl: null, markerLayer: null,
    uploadMode: 'append', mgTab: 'keep'
  };
  const dirtyPhotos = new Set();
  let saveTimer = null, sheetPhotoId = null, libUrls = [];
  let aiNoteText = '', aiNoteError = false;

  /* ------------------------------------------------------------------------
     3. 저장 · 불러오기
     ------------------------------------------------------------------------ */
  function markDirtyPhoto(p) { if (p) dirtyPhotos.add(p.id); }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveNow(); }, 280);
  }
  async function saveNow() {
    clearTimeout(saveTimer);
    if (!state.trip) return { ok: true, skipped: true };
    state.trip.updatedAt = Date.now();
    const copy = JSON.parse(JSON.stringify(state.trip));
    const ids = Array.from(dirtyPhotos);
    const dirty = [];
    for (const id of ids) {
      const p = state.photos.get(id);
      if (!p) continue;
      // photos 저장소에는 JSON 메타데이터만 저장한다 — 원본 Blob 은 업로드 때 blobs 저장소에 한 번만 쓰고
      // AI 편집·캡션·장소·빼기/살리기 같은 메타 수정에서는 절대 다시 쓰지 않는다 (iOS Safari Blob 백킹 깨짐 방지)
      if (Object.prototype.hasOwnProperty.call(p, 'blob')) {
        const c = Object.assign({}, p); delete c.blob; dirty.push(c);
      } else {
        dirty.push(p);
      }
    }
    try {
      await db.put('trips', copy);
      if (dirty.length) await db.putMany('photos', dirty);
      ids.forEach(function (id) { dirtyPhotos.delete(id); });
      const ix = state.trips.findIndex(function (t) { return t.id === copy.id; });
      if (ix >= 0) state.trips[ix] = copy; else state.trips.push(copy);
      schedulePrintBuild();
      return { ok: true };
    } catch (e) { console.warn('[save] failed', e); return { ok: false, error: e }; }
  }

  function computePeriod(days) { return u.computePeriod(days); }
  function seasonKicker(days) {
    if (!days || !days.length) return 'TRAVEL JOURNAL';
    const d = u.parseDateStr(days[0].date); const m = d.getMonth() + 1;
    const season = (m >= 3 && m <= 5) ? 'SPRING' : (m >= 6 && m <= 8) ? 'SUMMER' : (m >= 9 && m <= 11) ? 'AUTUMN' : 'WINTER';
    return season + ' ' + d.getFullYear() + ' · VOL. 01';
  }
  function displayPeriod(trip) { return trip.periodAuto ? computePeriod(trip.days) : (trip.period || ''); }
  function isPortrait(p) { return !!(p && p.w && p.h && p.h > p.w * 1.05); }
  function isKeptPhoto(p) { return !!p && !p.removed; }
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
    ((trip && trip.days) || []).forEach(function (d) { n += keptPids(d).length; });
    return n;
  }
  function tripStats(trip) {
    const photos = tripPhotos(trip).filter(isKeptPhoto);
    const places = new Set(photos.map(function (p) { return (p.place || '').trim(); }).filter(Boolean));
    const gpsCount = photos.filter(function (p) { return p.lat != null && p.lng != null; }).length;
    return { days: trip.days.length, photos: photos.length, places: places.size || gpsCount };
  }
  function sortDayPhotos(day, extraMap) {
    day.photos.sort(function (a, b) {
      const pa = (extraMap && extraMap.get(a)) || state.photos.get(a);
      const pb = (extraMap && extraMap.get(b)) || state.photos.get(b);
      return V.photo.time(pa) - V.photo.time(pb);
    });
  }

  /** 예전(v9 이하) 여행 데이터 호환 — cur·lock·an 같은 옛 선별 상태를 v10 의 removed/manual 로 옮기고 지운다 */
  function normalizeLegacy(trip, photos) {
    let changed = false;
    if (trip.curation) { delete trip.curation; changed = true; }
    if (trip.aiJob && (!trip.aiJob.acc || !Array.isArray(trip.aiJob.photoIds))) { delete trip.aiJob; changed = true; }
    photos.forEach(function (p) {
      const legacy = p.cur !== undefined || p.lock !== undefined || p.lockSource !== undefined ||
        p.lockReason !== undefined || p.lockGroup !== undefined || p.an !== undefined || p.removed === undefined;
      if (!legacy) return;
      const manualOut = p.lockSource === 'manual' && (p.lock === 'out' || (p.cur && p.cur.st === 'out'));
      const manualKeep = p.lockSource === 'manual' && p.lock === 'keep';
      if (p.removed == null && p.cur && p.cur.st === 'out') p.removed = manualOut ? 'manual' : 'ai';
      if (manualOut) p.removed = 'manual';
      if (manualOut) p.manual = 'out';
      if (manualKeep && !p.removed) p.manual = 'keep';
      if (p.removed === undefined) p.removed = null;
      delete p.cur; delete p.lock; delete p.lockReason; delete p.lockGroup; delete p.lockSource; delete p.an;
      changed = true;
    });
    return changed;
  }

  async function seedSample() {
    const now = Date.now();
    const trip = JSON.parse(JSON.stringify(SAMPLE_TRIP));
    trip.updatedAt = now;
    await db.put('trips', trip);
    for (const p of SAMPLE_PHOTOS) await db.put('photos', JSON.parse(JSON.stringify(p)));
  }
  async function refreshTrips() {
    const all = await db.all('trips');
    all.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    state.trips = all;
    return all;
  }
  async function loadTrip(id) {
    let trip = await db.get('trips', id);
    if (!trip) { const all = await refreshTrips(); trip = all[0]; }
    if (!trip) { await seedSample(); trip = await db.get('trips', SAMPLE_ID); }
    let photos = [];
    try { photos = await db.byTrip(trip.id); } catch (e) { photos = []; }
    if (!photos) photos = [];
    V.photo.revokeAll();
    dirtyPhotos.clear();
    const legacyChanged = normalizeLegacy(trip, photos);
    state.trip = trip;
    state.photos = new Map(photos.map(function (p) { return [p.id, p]; }));
    // 로컬 사진의 화면 표시용 objectURL 을 immutable blobs 저장소에서 새로 읽어 만든다
    if (V.photo && V.photo.hydrate) { try { await V.photo.hydrate(photos); } catch (e) { console.warn('[hydrate]', e); } }
    state.view = 0; state.side = 0;
    state.mgTab = 'keep';
    aiNoteText = ''; aiNoteError = false;
    try { localStorage.setItem('voyage:lastTrip', trip.id); } catch (e) {}
    await refreshTrips();
    updateHeader();
    renderBook();
    if (legacyChanged) {
      photos.forEach(function (p) { dirtyPhotos.add(p.id); });
      await saveNow();
      if (!manageSheet.hidden) renderManageSheet();
    }
    // GPS 가 있고 장소가 비어 있는 사진은 위치 이름을 조용히 채운다 (직접 적은 장소는 그대로)
    if (V.geo) V.geo.schedule(tripPhotos(trip));
  }
  function updateHeader() {
    if (!state.trip) return;
    btnManage.title = '사진 관리 · 빼기 · 표지 · 사진 추가';
  }

  /* ------------------------------------------------------------------------
     4. Views model · 매거진 템플릿
     ------------------------------------------------------------------------ */
  function buildViews(trip) {
    const views = [{ kind: 'cover', pages: ['cover'] }, { kind: 'overview', pages: ['overview'] }];
    trip.days.forEach(function (day, di) {
      const pids = keptPids(day);
      const heroId = pids[0] || null;
      const rest = pids.slice(1);
      views.push({ kind: 'day', day: di, part: 0, heroId: heroId, restIds: rest.slice(0, 4), pages: ['opener', 'gallery'] });
      if (rest.length > 4) {
        u.chunk(rest.slice(4), 4).forEach(function (c, ci) {
          views.push({ kind: 'cont', day: di, part: ci + 1, photoIds: c, pages: ['cont'] });
        });
      }
    });
    views.push({ kind: 'closing', pages: ['closing'] });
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
      if (v.kind === 'cover') { if (state.trip.coverPhotoId) state.photoNav.set(state.trip.coverPhotoId, { view: vi, side: 0 }); }
      else if (v.kind === 'day') {
        if (v.heroId) state.photoNav.set(v.heroId, { view: vi, side: 0 });
        (v.restIds || []).forEach(function (pid) { state.photoNav.set(pid, { view: vi, side: 1 }); });
      } else if (v.kind === 'cont') {
        (v.photoIds || []).forEach(function (pid) { state.photoNav.set(pid, { view: vi, side: 0 }); });
      }
    });
  }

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
        (cover ? '<div class="cover-bg"><img src="' + V.photo.src(cover) + '" data-pid="' + esc(cover.id) + '" alt="' + esc(trip.title) + ' 표지 사진"></div>' : '') +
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
          '<span class="toc-date">' + u.dateShort(day.date) + ' · DAY ' + (di + 1) + '</span>' +
          '<span class="toc-title" data-toc-title="' + di + '">' + esc(day.title || '제목 없는 하루') + '</span>' +
          '<span class="toc-places" data-toc-places="' + di + '"' + (places ? '' : ' hidden') + '>' + esc(places) + '</span>' +
        '</span>' +
        '<span class="toc-page" data-toc-page="' + di + '"></span>' +
      '</button>';
    }).join('') : '<div class="toc-empty">아직 사진이 없어요. 사진을 올리면 날짜별 페이지가 자동으로 만들어져요.</div>';

    const hasGps = gpsPhotos().length > 0;
    const st = tripStats(trip);
    return '<section class="view view-overview" data-view="' + vi + '" data-kind="overview">' +
      '<article class="page wide overview-page" data-page="overview">' +
        '<div class="ov-grid">' +
          '<div class="ov-left">' +
            '<p class="kicker">CONTENTS</p>' +
            '<h2 class="ov-title serif">목차</h2>' +
            '<p class="ov-intro" contenteditable="plaintext-only" spellcheck="false" data-edit="trip.intro" data-multiline="1" data-placeholder="여행을 소개하는 글을 적어보세요">' + esc(trip.intro) + '</p>' +
            '<div class="toc-list">' + toc + '</div>' +
            '<div class="ov-foot">' +
              '<div class="ov-stat"><b>' + st.days + '</b><span>DAYS</span></div>' +
              '<div class="ov-stat"><b>' + st.photos + '</b><span>PHOTOS</span></div>' +
              '<div class="ov-stat"><b>' + st.places + '</b><span>PLACES</span></div>' +
            '</div>' +
            '<button class="ov-manage" type="button" data-action="manage-photos" title="사진 관리 · 빼기·표지 고르기">사진 관리 · ' + keptCount(trip) + '장 <span aria-hidden="true">→</span></button>' +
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
        '<img src="' + V.photo.src(p) + '" data-pid="' + esc(p.id) + '" alt="' + esc(p.caption || p.place || '여행 사진') + '">' +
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
    const kept = keptPids(day);

    const opener = '<article class="page left day-opener" data-page="opener" data-day="' + view.day + '">' +
      '<header class="opener-head">' +
        '<div class="opener-kicker"><span class="day-pill">DAY ' + pad2(view.day + 1) + '</span><span class="opener-date">' + u.dateEditorial(day.date) + '</span></div>' +
        '<h2 class="opener-title" contenteditable="plaintext-only" spellcheck="false" data-edit="day.' + view.day + '.title" data-placeholder="이 날의 제목">' + esc(day.title) + '</h2>' +
      '</header>' +
      (hero ?
        '<figure class="opener-photo photo" data-photo-id="' + hero.id + '" data-action="photo" title="탭해서 크게 보고 편집">' +
          '<img src="' + V.photo.src(hero) + '" data-pid="' + esc(hero.id) + '" alt="' + esc(hero.caption || hero.place || '여행 사진') + '">' +
          '<span class="photo-no">' + pad2(heroNo) + '</span>' +
        '</figure>' + capHTML(hero, heroNo)
        : '<div class="opener-empty">이 날의 사진을 더 올려보세요</div>') +
      '<footer class="page-foot"><span>VOYAGE JOURNAL</span><span>DAY ' + pad2(view.day + 1) + ' — ' + u.dateShort(day.date) + '</span></footer>' +
    '</article>';

    const gallery = '<article class="page right day-gallery" data-page="gallery" data-day="' + view.day + '">' +
      '<div class="gal-head"><span class="gal-kicker">EDITOR’S NOTE</span><span class="gal-daymark">' + u.dateShort(day.date) + '</span></div>' +
      '<p class="gal-note" contenteditable="plaintext-only" spellcheck="false" data-edit="day.' + view.day + '.note" data-multiline="1" data-placeholder="오늘의 기억을 한 문단으로 남겨보세요">' + esc(day.note) + '</p>' +
      (rest.length ?
        '<div class="gal-grid layout-' + layout + '">' + rest.map(function (p) { return galleryCardHTML(p, polaroid); }).join('') + '</div>'
        : '<div class="gal-grid layout-empty"><span class="gal-empty">사진을 더 올리면 이 페이지에 나란히 놓여요</span></div>') +
      '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + u.dateShort(day.date) + '</span><span>' + kept.length + ' PHOTO' + (kept.length === 1 ? '' : 'S') + '</span></footer>' +
    '</article>';

    return '<section class="view view-day" data-view="' + vi + '" data-kind="day" data-day="' + view.day + '">' + opener + gallery + '</section>';
  }

  function contHTML(view, vi) {
    const day = state.trip.days[view.day];
    const photos = (view.photoIds || []).map(function (id) { return state.photos.get(id); }).filter(Boolean);
    return '<section class="view view-cont" data-view="' + vi + '" data-kind="cont">' +
      '<article class="page wide day-cont" data-page="cont" data-day="' + view.day + '">' +
        '<div class="cont-label"><span class="day-pill">DAY ' + pad2(view.day + 1) + '</span><span class="opener-date">' + u.dateEditorial(day.date) + ' · CONTINUED</span></div>' +
        '<div class="gal-grid layout-4 cont-grid">' + photos.map(function (p) { return galleryCardHTML(p, false); }).join('') + '</div>' +
        '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + u.dateShort(day.date) + '</span><span>' + keptPids(day).length + ' PHOTOS</span></footer>' +
      '</article>' +
    '</section>';
  }

  function closingHTML(vi) {
    const trip = state.trip; const st = tripStats(trip);
    const period = displayPeriod(trip);
    return '<section class="view view-closing" data-view="' + vi + '" data-kind="closing">' +
      '<article class="page wide closing-page" data-page="closing">' +
        '<div class="closing-inner">' +
          '<p class="closing-kicker">FIN</p>' +
          '<span class="closing-rule" aria-hidden="true"></span>' +
          '<h2 class="closing-title serif">End of Journey</h2>' +
          '<p class="closing-trip serif">' + esc(trip.title || '') + '</p>' +
          '<p class="closing-meta">' + esc(period || '') + (trip.city ? ' · ' + esc(trip.city) : '') + '</p>' +
          '<div class="closing-stats">' +
            '<div class="closing-stat"><b>' + st.days + '</b><span>DAYS</span></div>' +
            '<div class="closing-stat"><b>' + st.photos + '</b><span>PHOTOS</span></div>' +
            '<div class="closing-stat"><b>' + st.places + '</b><span>PLACES</span></div>' +
          '</div>' +
          '<div class="closing-actions">' +
            '<button class="closing-btn primary" type="button" data-action="print-book"><span aria-hidden="true">📄</span> PDF 저장</button>' +
            '<button class="closing-btn" type="button" data-action="add-photos"><span aria-hidden="true">＋</span> 사진 추가</button>' +
            '<button class="closing-btn" type="button" data-action="library">여행 목록</button>' +
          '</div>' +
        '</div>' +
        '<footer class="page-foot"><span>VOYAGE JOURNAL</span><span>FIN</span></footer>' +
      '</article>' +
    '</section>';
  }

  function viewHTML(view, vi) {
    switch (view.kind) {
      case 'cover': return coverHTML(vi);
      case 'overview': return overviewHTML(vi);
      case 'day': return dayHTML(view, vi);
      case 'cont': return contHTML(view, vi);
      case 'closing': return closingHTML(vi);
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
    if (V.photo && V.photo.checkDom) V.photo.checkDom(book);
    updateHeader();
    applyNavigation(null);
    schedulePrintBuild();
  }

  /* ------------------------------------------------------------------------
     5. 동선 지도 (Leaflet + OpenStreetMap)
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
    if (state.map && state.mapEl === el) { state.map.invalidateSize(); fitMap(gps); renderMarkers(); return; }
    destroyMap();
    const map = window.L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, zoomSnap: 0.5, minZoom: 2, worldCopyJump: true });
    state.map = map; state.mapEl = el;
    map.attributionControl.setPrefix(false);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(map);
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
        const bounds = L.latLngBounds(members.map(function (mm) { return [mm.p.lat, mm.p.lng]; }));
        const nums = members.map(function (mm) { return mm.i + 1; }).sort(function (a, b) { return a - b; });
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
     6. 페이지 넘기기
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
    const n = Math.max(0, Math.min(totalSteps() - 1, i));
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
      if (v.kind === 'closing') return 'FIN · 마무리';
      return 'DAY ' + pad2(v.day + 1) + (v.kind === 'cont' ? ' · 계속' : '');
    }
    const s = flattenSteps()[i]; if (!s) return '';
    const v = state.views[s.view];
    if (v.kind === 'cover') return '표지';
    if (v.kind === 'overview') return '목차 · 동선';
    if (v.kind === 'closing') return 'FIN · 마무리';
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
    else if (v.kind === 'closing') text = 'FIN · END OF JOURNEY';
    else { const day = state.trip.days[v.day]; text = 'DAY ' + pad2(v.day + 1) + (day ? ' · ' + u.dateShort(day.date) : ''); }
    topChapter.textContent = text;
  }
  function updateTocNumbers() {
    book.querySelectorAll('[data-toc-page]').forEach(function (node) {
      const di = Number(node.dataset.tocPage);
      const vi = state.views.findIndex(function (v) { return v.kind === 'day' && v.day === di && v.part === 0; });
      if (vi < 0) { node.textContent = ''; return; }
      const step = state.mode === 'desktop' ? vi : flattenSteps().findIndex(function (s) { return s.view === vi && s.side === 0; });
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
     7. 인라인 편집 · 사진 편집 시트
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

  /* 같은 장소 일괄 적용 — #photoSheet 을 연 순간의 장소 이름과 ∼250m GPS 격자(V.geo.cellKey)로 묶는다 */
  let psPlaceOrigin = '', psPlaceKey = '';
  function placeGroup(p) {
    const out = [p];
    if (!p) return out;
    const origin = String(psPlaceOrigin || '').trim().toLowerCase();
    const cell = psPlaceKey || '';
    if (!origin && !cell) return out;
    tripPhotos(state.trip).forEach(function (q) {
      if (q === p) return;
      let same = false;
      if (origin && String(q.place || '').trim().toLowerCase() === origin) same = true;
      if (!same && cell && q.lat != null && q.lng != null && isFinite(q.lat) && isFinite(q.lng) && V.geo) {
        if (V.geo.cellKey(q.lat, q.lng) === cell) same = true;
      }
      if (same) out.push(q);
    });
    return out;
  }
  function updatePlaceApply() {
    if (!psPlaceApply) return;
    const p = state.photos.get(sheetPhotoId);
    const n = p ? placeGroup(p).length : 0;
    if (n <= 1) { psPlaceApply.hidden = true; psPlaceApply.textContent = '같은 곳 적용'; psPlaceApply.disabled = false; return; }
    psPlaceApply.hidden = false;
    psPlaceApply.disabled = false;
    psPlaceApply.textContent = '같은 곳 ' + n + '장 적용';
    psPlaceApply.title = '장소가 같거나 ∼250m 안에 찍은 사진 ' + n + '장의 장소를 한 번에 바꿔요';
  }
  async function applyPlaceToGroup() {
    const p = state.photos.get(sheetPhotoId); if (!p) return;
    const group = placeGroup(p);
    if (group.length <= 1) return;
    const value = String(psPlace.value || '').trim().slice(0, 80);
    const ids = [];
    group.forEach(function (q) {
      ids.push(q.id);
      if ((q.place || '') === value) return;
      q.place = value;
      markDirtyPhoto(q); // 메타데이터만 dirty — blobs 저장소는 건드리지 않는다
    });
    psPlace.value = value;
    V.applyPlaceToDom(ids);
    await saveNow();
    schedulePrintBuild();
    updatePlaceApply();
    toast(value ? ('같은 장소 ' + group.length + '장을 ‘' + value + '’(으)로 바꿨어요') : ('같은 장소 ' + group.length + '장의 장소를 비웠어요'));
  }
  function populatePhotoSheet() {
    const p = state.photos.get(sheetPhotoId);
    if (!p) return;
    psImg.dataset.pid = p.id;
    psImg.src = V.photo.src(p);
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
    // 같은 장소 일괄 적용의 기준 — 시트를 연 순간의 장소 이름과 GPS ∼250m 격자
    psPlaceOrigin = String(p.place || '').trim();
    psPlaceKey = (hasGps && isFinite(Number(p.lat)) && isFinite(Number(p.lng)) && V.geo) ? V.geo.cellKey(p.lat, p.lng) : '';
    updatePlaceApply();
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
    const nav = state.photoNav.get(photo.id);
    state.view = nav ? nav.view : 0;
    state.side = (state.mode === 'mobile' && nav) ? nav.side : 0;
    refreshSheetView();
  }
  function makeHero(photo) {
    const loc = findPhotoLocation(photo.id); if (!loc) return;
    const arr = state.trip.days[loc.dayIndex].photos;
    arr.splice(loc.index, 1); arr.unshift(photo.id);
    saveNow();
    const nav = state.photoNav.get(photo.id);
    state.view = nav ? nav.view : 0;
    state.side = 0;
    refreshSheetView();
    toast('이 날의 대표 사진으로 정했어요');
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
    toast('날짜를 ' + u.dateShort(newDate) + '(으)로 옮겼어요');
  }
  function ensureCoverKept() {
    const trip = state.trip;
    const cur = trip.coverPhotoId ? state.photos.get(trip.coverPhotoId) : null;
    if (cur && isKeptPhoto(cur)) return;
    const kept = tripPhotos(trip).filter(isKeptPhoto);
    const land = kept.find(function (p) { return (p.w || 1) >= (p.h || 1); });
    trip.coverPhotoId = land ? land.id : (kept[0] ? kept[0].id : null);
  }

  /* ------------------------------------------------------------------------
     8. 여행 목록 · JSON 내보내기/불러오기
     ------------------------------------------------------------------------ */
  async function renderLibrary() {
    libList.innerHTML = '';
    if (!state.trips.length) {
      libList.innerHTML = '<div class="lib-empty"><b>아직 저장된 여행이 없어요.</b><span>위 <i>새 여행 시작</i> 버튼으로 첫 여행을 만들어 보세요.</span></div>';
      return;
    }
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
      try { if (t.coverPhotoId) p = await db.get('photos', t.coverPhotoId); } catch (e) {}
      const slot = row.querySelector('.lib-thumb');
      if (p && slot) {
        let src = '';
        if (p.gp) src = V.photo.thumb(p);
        else if (p.url) src = p.url;
        else src = await V.photo.ensureUrl(p.id); // blobs 저장소의 원본으로 objectURL (공유 캐시 — 닫을 때 revoke하지 않는다)
        if (src) {
          const img = document.createElement('img');
          img.className = 'lib-thumb'; img.alt = ''; img.dataset.pid = p.id; img.src = src;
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
    libUrls = [];
  }
  async function deleteTrip(id) {
    const photos = await db.byTrip(id);
    for (const p of photos) {
      try { await db.del('photos', p.id); } catch (e) {}
      try { await db.del('blobs', p.id); } catch (e) {}
      V.photo.revoke(p.id);
    }
    await db.del('trips', id);
    await refreshTrips();
    if (state.trip && state.trip.id === id) {
      if (state.trips.length) await loadTrip(state.trips[0].id);
      else { await seedSample(); await refreshTrips(); await loadTrip(SAMPLE_ID); }
    }
    await renderLibrary();
    toast('여행을 지웠어요');
  }
  let libDelConfirmId = null, libDelTimer = null;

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
      const o = {
        id: p.id, url: p.url || null, date: p.date, takenAt: p.takenAt, lat: p.lat, lng: p.lng,
        caption: p.caption || '', place: p.place || '', w: p.w, h: p.h, name: p.name || '',
        removed: p.removed || null, manual: p.manual || null, timeFromFile: p.timeFromFile || false
      };
      if (!p.url && !p.gp) {
        const blob = await V.photo.blobOf(id);
        if (blob) { try { o.dataUrl = await blobToDataURL(blob); } catch (e) {} }
      }
      outPhotos.push(o);
    }
    const payload = { app: 'voyage-travel-magazine', version: 2, exportedAt: new Date().toISOString(), trip: JSON.parse(JSON.stringify(trip)), photos: outPhotos };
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
      const newBlobs = [];
      for (const p of (data.photos || [])) {
        const nid = uid('p'); idMap.set(p.id, nid);
        let blob = null;
        if (p.dataUrl) { const res = await fetch(p.dataUrl); blob = await res.blob(); }
        if (blob && blob.size > 0) newBlobs.push({ id: nid, blob: blob });
        newPhotos.push({
          id: nid, tripId: newId, url: blob ? null : (p.url || null), date: p.date, takenAt: p.takenAt,
          lat: p.lat, lng: p.lng, caption: p.caption || '', place: p.place || '', w: p.w, h: p.h, name: p.name || '',
          removed: p.removed || null, manual: p.manual || null, timeFromFile: p.timeFromFile || false
        });
      }
      newTrip.days.forEach(function (d) {
        d.id = uid('d');
        d.photos = (d.photos || []).map(function (pid) { return idMap.get(pid); }).filter(Boolean);
      });
      newTrip.coverPhotoId = newTrip.coverPhotoId ? (idMap.get(newTrip.coverPhotoId) || null) : null;
      if (newTrip.aiJob) delete newTrip.aiJob;
      if (!newTrip.days.some(function (d) { return d.photos.length; }) && !newTrip.coverPhotoId) throw new Error('no photos');
      await db.put('trips', newTrip);
      if (newBlobs.length) await db.putMany('blobs', newBlobs);
      await db.putMany('photos', newPhotos);
      closeLibrary();
      await loadTrip(newId);
      toast('여행을 불러왔어요');
    } catch (e) {
      console.warn('[import] failed', e);
      toast('JSON 파일을 읽지 못했어요');
    }
  }

  /* ------------------------------------------------------------------------
     9. 사진 관리 시트 — AI로 저널 정리하기 · 포함됨/제외됨 탭 · 빼기/살리기/표지 지정
     ------------------------------------------------------------------------ */
  function paintNote() {
    if (!mgEls.note) return;
    mgEls.note.textContent = aiNoteText || '';
    mgEls.note.className = 'ai-note' + (aiNoteText ? (aiNoteError ? ' is-error' : ' is-ok') : '');
  }
  const aiUI = {
    note: function (text, isErr) { aiNoteText = text || ''; aiNoteError = !!isErr; paintNote(); },
    button: function (text, disabled) {
      if (!mgEls.run) return;
      if (disabled !== undefined) mgEls.run.disabled = !!disabled;
      if (text) mgEls.run.textContent = text;
    },
    render: function () { renderManageSheet(); },
    job: function () {},   // 배치 체크포인트마다 그리드를 다시 그리지 않는다 (카드 이미지 재요청 방지)
    openKeyPanel: function () { if (mgEls.keyPanel) mgEls.keyPanel.hidden = false; if (mgEls.keyInput) mgEls.keyInput.focus(); }
  };
  V.aiUI = aiUI;

  /* ---------- #uploadSheet — 모드는 하나, 진입한 곳에 따라 문구·동작만 가른다 ----------
     mode 'new'    : 홈(내 여행들) → 새 여행 시작 → 새 저널 생성
     mode 'append' : 사진 관리·FIN → + 사진 추가 → 지금 여행에 더하기 */
  function paintUploadSheet() {
    if (!upEls.kicker || !upEls.title) return;
    const mode = state.uploadMode === 'new' ? 'new' : 'append';
    const trip = state.trip;
    if (mode === 'new') {
      upEls.kicker.textContent = 'NEW JOURNEY';
      upEls.title.textContent = '새 여행 만들기';
      if (upEls.context) { upEls.context.textContent = ''; upEls.context.hidden = true; }
    } else {
      upEls.kicker.textContent = 'ADD PHOTOS';
      upEls.title.textContent = '이 여행에 사진 추가';
      if (upEls.context) {
        const title = (trip && trip.title) ? trip.title : '이 여행';
        const n = trip ? keptCount(trip) : 0;
        upEls.context.textContent = title + ' · ' + n + '장 있는 여행에 더해져요';
        upEls.context.hidden = false;
      }
    }
  }
  function openUploadSheet(mode) {
    state.uploadMode = mode === 'new' ? 'new' : 'append';
    paintUploadSheet();
    uploadSheet.hidden = false;
    V.gp.syncConfig();
  }
  function closeUploadSheet() { uploadSheet.hidden = true; }
  function openManageSheet() {
    if (!state.trip) return;
    const wasHidden = manageSheet.hidden;
    manageSheet.hidden = false;
    if (wasHidden) state.mgTab = 'keep';
    renderManageSheet();
  }
  function closeManageSheet() {
    if (manageSheet.hidden) return;
    manageSheet.hidden = true;
    saveNow();
    renderBook();
  }
  function fmtWhen(p) {
    const t = Date.parse(p.takenAt || '');
    if (!isFinite(t)) return p.date || '';
    const d = new Date(t);
    return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function mgCardHTML(p, isOut) {
    const isCover = state.trip.coverPhotoId === p.id;
    const badges = [];
    if (isCover) badges.push('<span class="mg-badge b-cover">표지</span>');
    if (isOut) badges.push('<span class="mg-badge ' + (p.removed === 'ai' ? 'b-dup' : 'b-manual') + '">' + (p.removed === 'ai' ? 'AI 중복' : '내가 뺌') + '</span>');
    const actions = [];
    if (isOut) {
      actions.push('<button class="mg-mini" type="button" data-mg-keep="' + esc(p.id) + '">살리기</button>');
    } else {
      if (!isCover) actions.push('<button class="mg-mini" type="button" data-mg-cover="' + esc(p.id) + '">표지 지정</button>');
      actions.push('<button class="mg-mini warn" type="button" data-mg-out="' + esc(p.id) + '">빼기</button>');
    }
    const num = state.photoNo.get(p.id);
    return '<div class="mg-card' + (isCover ? ' is-cover' : '') + '" data-mg-card="' + esc(p.id) + '">' +
      '<div class="mg-thumb"><img src="' + V.photo.thumb(p) + '" data-pid="' + esc(p.id) + '" alt="" loading="lazy">' +
        (num ? '<span class="mg-no">' + pad2(num) + '</span>' : '') + badges.join('') + '</div>' +
      '<div class="mg-meta"><span class="mg-when">' + esc(fmtWhen(p)) + '</span></div>' +
      '<div class="mg-actions">' + actions.join('') + '</div></div>';
  }
  function renderManageSheet() {
    const trip = state.trip;
    if (!trip || manageSheet.hidden) return;
    const ai = V.ai;
    const photos = tripPhotos(trip);
    const kept = photos.filter(isKeptPhoto);
    const out = photos.filter(function (p) { return !isKeptPhoto(p); });
    const aiRun = (trip.ai && trip.ai.duplicates != null) ? trip.ai : null;
    mgEls.summary.textContent = '포함 ' + kept.length + '장 · 제외 ' + out.length + '장' +
      (aiRun ? ' · ✨ AI 정리됨 (중복 ' + aiRun.duplicates + '장 제외 · 캡션 ' + aiRun.captions + '장)' : '');

    const cfg = ai.config();
    const hasKey = Boolean(cfg.key);
    mgEls.hint.hidden = hasKey;
    mgEls.state.hidden = !hasKey;
    if (hasKey) mgEls.state.textContent = '연결됨 · 끝 4자리 ' + cfg.key.slice(-4) + ' · ' + cfg.model;
    mgEls.keyOpen.textContent = hasKey ? '키 변경' : '🔑 Gemini 키 입력';
    if (document.activeElement !== mgEls.model) mgEls.model.value = cfg.model;

    const js = ai.jobState(trip);
    if (!ai.isBusy()) {
      mgEls.run.disabled = false;
      mgEls.run.textContent = js ? ('▶ 이어서 완료하기 (' + (js.done + 1) + '/' + js.total + ' 배치부터)') : '✨ AI로 저널 정리하기';
      if (!aiNoteText && js) {
        aiNoteText = 'AI 정리가 배치 ' + js.done + '/' + js.total + '까지 저장돼 있어요 — 「이어서 완료하기」를 누르면 그다음 배치부터 이어서 완료해요.';
        aiNoteError = false;
      }
    }
    paintNote();

    mgEls.keepN.textContent = String(kept.length);
    mgEls.outN.textContent = String(out.length);
    manageSheet.querySelectorAll('.mg-tab').forEach(function (b) {
      const on = b.dataset.mgTab === (state.mgTab || 'keep');
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    if (mgEls.gpNote) {
      const gpCount = photos.filter(function (p) { return p.gp; }).length;
      const anyGps = photos.some(function (p) { return p.lat != null && p.lng != null; });
      const showGp = gpCount > 0 && !anyGps;
      mgEls.gpNote.hidden = !showGp;
      if (showGp) mgEls.gpNote.innerHTML = '📍 구글 포토에서 불러온 사진에는 <b>촬영 위치(GPS)</b>가 함께 오지 않아요 — 사진을 눌러 <b>장소</b>를 적으면 캡션·목차에 그대로 들어가고, 사진 편집 시트의 <b>지도 핀</b>(위도, 경도)에 좌표를 넣으면 동선 지도에 핀으로 찍혀요.';
    }

    const list = state.mgTab === 'out' ? out : kept;
    if (list.length) {
      mgEls.body.innerHTML = '<div class="mg-grid">' + list.map(function (p) { return mgCardHTML(p, state.mgTab === 'out'); }).join('') + '</div>';
    } else if (state.mgTab === 'out') {
      mgEls.body.innerHTML = '<div class="mg-empty">제외된 사진이 없어요 — 모두 포함돼 있어요.</div>';
    } else {
      mgEls.body.innerHTML = '<div class="mg-empty">아직 사진이 없어요 — 사진을 올리면 AI로 저널을 정리할 수 있어요.</div>';
    }
    if (V.photo && V.photo.checkDom) V.photo.checkDom(mgEls.body);
  }
  async function mgSetOut(pid) {
    const p = state.photos.get(pid); if (!p) return;
    p.removed = 'manual'; p.manual = 'out'; markDirtyPhoto(p);
    ensureCoverKept();
    await saveNow(); renderBook(); renderManageSheet(); toast('사진을 뺐어요');
  }
  async function mgSetKeep(pid) {
    const p = state.photos.get(pid); if (!p) return;
    p.removed = null; p.manual = 'keep'; markDirtyPhoto(p);
    await saveNow(); renderBook(); renderManageSheet(); toast('사진을 되살렸어요');
  }
  async function mgSetCover(pid) {
    const p = state.photos.get(pid); if (!p) return;
    state.trip.coverPhotoId = p.id;
    await saveNow(); renderBook(); renderManageSheet(); toast('표지 사진으로 정했어요');
  }

  let aiClearConfirm = false, aiClearTimer = null;
  function resetAiClear() {
    aiClearConfirm = false;
    clearTimeout(aiClearTimer);
    const b = $('#aiKeyClear');
    if (b) { b.classList.remove('confirm'); b.textContent = '키 지우기'; }
  }
  function saveKeyFromPanel() {
    const ai = V.ai;
    const typed = String(mgEls.keyInput.value || '').trim();
    const old = ai.config();
    const key = typed || old.key;
    const problem = ai.keyProblem(key);
    if (problem === 'empty') { aiUI.note('API 키를 먼저 붙여 넣어 주세요. AI Studio에서 무료로 만들 수 있어요.', true); return; }
    if (problem === 'space') { aiUI.note('키 가운데에 공백이 있어요 — 키를 다시 복사해 붙여 넣어 주세요.', true); return; }
    if (problem === 'short') { aiUI.note('키가 너무 짧아요 — AIza… 나 AQ.… 로 시작하는 키 전체를 붙여 넣어 주세요.', true); return; }
    const model = String(mgEls.model.value || '').trim() || ai.config().model;
    ai.saveConfig(key, model);
    mgEls.keyInput.value = '';
    mgEls.keyPanel.hidden = true;
    resetAiClear();
    renderManageSheet();
    aiUI.note('저장했어요. 이제 ✨ AI로 저널 정리하기를 누를 수 있어요.', false);
    toast('Gemini 키를 이 기기에 저장했어요');
  }
  function testKey() {
    const ai = V.ai;
    const btn = $('#aiKeyTest');
    const typed = String(mgEls.keyInput.value || '').trim();
    if (typed && !ai.keyProblem(typed)) ai.saveConfig(typed, String(mgEls.model.value || '').trim() || ai.config().model);
    renderManageSheet();
    btn.disabled = true;
    aiUI.note('연결을 확인하고 있어요…', false);
    ai.json('Reply with only this JSON: {"ok":true}', { timeout: 30000 }).then(function (res) {
      aiUI.note(res && res.ok ? '연결됐어요 — ' + ai.config().model + ' 로 쓸 수 있어요.' : '응답 형식이 달라요. 한 번 더 눌러 주세요.', false);
    }, function (err) {
      aiUI.note('연결하지 못했어요 — ' + ai.errorText(err), true);
    }).then(function () { btn.disabled = false; });
  }
  function clearKeyClick() {
    const ai = V.ai;
    const btn = $('#aiKeyClear');
    if (!ai.ready()) { aiUI.note('지울 키가 없어요.', false); return; }
    if (!aiClearConfirm) {
      aiClearConfirm = true;
      btn.classList.add('confirm');
      btn.textContent = '한 번 더 누르면 지워져요';
      clearTimeout(aiClearTimer);
      aiClearTimer = setTimeout(resetAiClear, 2600);
      return;
    }
    resetAiClear();
    ai.clearConfig();
    renderManageSheet();
    aiUI.note('키를 지웠어요. 키를 넣기 전에는 사진을 그대로 보관만 해요.', false);
    toast('Gemini 키를 지웠어요');
  }

  /* ------------------------------------------------------------------------
     10. PDF / 인쇄 (A4 매거진)
     ------------------------------------------------------------------------ */
  function printCap(p, no) {
    return '<div class="print-cap"><span class="no">' + pad2(no) + '</span><span><span class="place">' + esc(p.place || '') + '</span><span class="text">' + esc(p.caption || '') + '</span></span></div>';
  }
  function printPhotoCell(p, no) {
    return '<div class="print-cell"><div class="ph"><img src="' + V.photo.src(p) + '" data-pid="' + esc(p.id) + '" alt=""></div>' + printCap(p, no) + '</div>';
  }
  function printSig() {
    if (!state.trip) return '';
    const t = state.trip;
    // 인쇄 내용에 영향을 주는 값을 모두 서명에 넣는다 — 제목을 바꿔 저장되기 전에 바로 인쇄해도 미리 만든 인쇄물이 낡지 않는다
    const bits = [t.id, t.title || '', t.subtitle || '', displayPeriod(t), t.city || '', t.intro || '', t.kicker || '', t.coverPhotoId || '', String(t.updatedAt || 0)];
    (t.days || []).forEach(function (d) {
      bits.push(d.date + '|' + (d.title || '') + '|' + (d.note || ''));
      keptPids(d).forEach(function (pid) {
        const p = state.photos.get(pid);
        if (p) bits.push(pid + '|' + (p.place || '') + '|' + (p.caption || ''));
      });
    });
    return bits.join('\u0001');
  }
  function buildPrint() {
    if (!state.trip) return;
    const trip = state.trip; const st = tripStats(trip);
    const title = esc(trip.title || 'VOYAGE JOURNAL');
    const parts = [];
    const cover = trip.coverPhotoId ? state.photos.get(trip.coverPhotoId) : null;
    parts.push('<section class="print-page print-cover' + (cover ? '' : ' no-photo') + '">' +
      (cover ? '<div class="pc-bg"><img src="' + V.photo.src(cover) + '" data-pid="' + esc(cover.id) + '" alt=""></div><div class="pc-shade"></div>' : '') +
      '<div class="pc-content">' +
        '<div class="pc-kicker">' + esc(trip.kicker || seasonKicker(trip.days)) + '</div>' +
        '<h1 class="pc-title">' + esc(trip.title || '') + '</h1>' +
        '<div class="pc-sub">' + esc(trip.subtitle || '') + '</div>' +
        '<div class="pc-foot"><span><b>PERIOD</b>' + esc(displayPeriod(trip)) + '</span><span><b>PLACE</b>' + esc(trip.city || '') + '</span><span><b>JOURNEY</b>' + st.days + '일 · ' + st.photos + '장 · ' + st.places + '곳</span></div>' +
      '</div></section>');

    /* 쪽수 — 01 표지 · 02 목차/동선 · 날짜별 가로 펼침면(+ 이어지는 사진면 6장씩) · 마지막 FIN */
    let pg = 2;
    const dayPages = trip.days.map(function (day) {
      pg += 1;
      const start = pg;
      const rest = Math.max(0, keptPids(day).length - 1);
      const contN = Math.ceil(Math.max(0, rest - 4) / 6);
      pg += contN;
      return { start: start, contN: contN };
    });
    pg += 1;
    const finPage = pg;

    const tocRows = trip.days.map(function (day, di) {
      return '<div class="print-toc-row"><span class="n">' + pad2(di + 1) + '</span><span><span class="d">' + u.dateShort(day.date) + ' · DAY ' + (di + 1) + '</span><div class="t">' + esc(day.title || '제목 없는 하루') + '</div></span><span class="p">' + pad2(dayPages[di].start) + '</span></div>';
    }).join('');
    const route = gpsPhotos().map(function (p, i) {
      return '<li><b>' + pad2(i + 1) + '</b><span>' + esc(p.place || '촬영지') + '<span>' + esc(p.caption || '') + '</span></span></li>';
    }).join('');

    parts.push('<section class="print-page print-contents">' +
      '<div class="ps-gutter" aria-hidden="true"></div>' +
      '<div class="ps-spread">' +
        '<div class="ps-half ps-left"><div class="ps-inner print-ov">' +
          '<p class="print-eyebrow">CONTENTS</p><h2 class="print-h2">목차</h2>' +
          (trip.intro ? '<p class="print-intro">' + esc(trip.intro) + '</p>' : '') +
          '<div class="print-toc">' + tocRows + '</div>' +
          '<div class="print-stats"><div><b>' + st.days + '</b><span>DAYS</span></div><div><b>' + st.photos + '</b><span>PHOTOS</span></div><div><b>' + st.places + '</b><span>PLACES</span></div></div>' +
          '<footer class="print-foot"><span>' + title + '</span><span>CONTENTS</span></footer>' +
        '</div></div>' +
        '<div class="ps-half ps-right print-mapbox"><div class="ps-inner">' +
          '<p class="print-eyebrow">ROUTE MAP</p>' +
          (route
            ? '<h3 class="print-route-h">여행 동선</h3><ol class="print-route">' + route + '</ol>'
            : '<div class="print-map-empty"><b>ROUTE MAP</b>GPS 정보가 있는 사진이 있으면<br>여기에 여행 동선이 그려져요.</div>') +
          '<p class="ps-mapcap">촬영 위치를 따라 자동으로 그린 동선</p>' +
          '<footer class="print-foot"><span>ROUTE MAP</span><span>' + pad2(2) + '</span></footer>' +
        '</div></div>' +
      '</div>' +
    '</section>');

    trip.days.forEach(function (day, di) {
      const photos = keptPids(day).map(function (id) { return state.photos.get(id); }).filter(Boolean);
      const hero = photos[0]; const rest = photos.slice(1);
      const dayLabel = 'DAY ' + pad2(di + 1);
      const shortDate = u.dateShort(day.date);
      const keptN = keptPids(day).length;
      parts.push('<section class="print-page print-spread print-day" data-day="' + di + '">' +
        '<div class="ps-gutter" aria-hidden="true"></div>' +
        '<div class="ps-spread">' +
          '<div class="ps-half ps-left"><div class="ps-inner print-opener">' +
            '<div class="print-day-head"><span class="print-pill">' + dayLabel + '</span><span class="print-day-date">' + u.dateEditorial(day.date) + '</span></div>' +
            '<h2 class="print-day-title">' + esc(day.title || '') + '</h2>' +
            (hero ? '<div class="print-hero"><div class="ph"><img src="' + V.photo.src(hero) + '" data-pid="' + esc(hero.id) + '" alt=""></div>' + printCap(hero, state.photoNo.get(hero.id) || 1) + '</div>' : '<div class="print-empty">이 날의 사진을 더 올려보세요</div>') +
            '<footer class="print-foot"><span>' + title + '</span><span>' + dayLabel + ' — ' + shortDate + '</span></footer>' +
          '</div></div>' +
          '<div class="ps-half ps-right"><div class="ps-inner print-gallery">' +
            '<div class="print-galhead"><span class="print-gal-kicker">EDITOR’S NOTE</span><span class="print-day-date">' + shortDate + '</span></div>' +
            (day.note ? '<p class="print-note">' + esc(day.note) + '</p>' : '') +
            (rest.length ? '<div class="print-grid c2">' + rest.slice(0, 4).map(function (p) { return printPhotoCell(p, state.photoNo.get(p.id) || 1); }).join('') + '</div>' : '<div class="print-empty-grid"><span>사진을 더 올리면 이 페이지에 나란히 놓여요</span></div>') +
            '<footer class="print-foot"><span>' + dayLabel + ' — ' + shortDate + '</span><span>' + keptN + ' PHOTO' + (keptN === 1 ? '' : 'S') + ' · ' + pad2(dayPages[di].start) + '</span></footer>' +
          '</div></div>' +
        '</div>' +
      '</section>');
      const more = rest.slice(4);
      for (let ci = 0; ci * 6 < more.length; ci += 1) {
        const chunk = more.slice(ci * 6, ci * 6 + 6);
        parts.push('<section class="print-page print-cont" data-day="' + di + '">' +
          '<div class="print-day-head"><span class="print-pill">' + dayLabel + '</span><span class="print-day-date">' + u.dateEditorial(day.date) + ' · CONTINUED</span></div>' +
          '<div class="print-grid ' + (chunk.length === 1 ? 'c1' : (chunk.length <= 4 ? 'c2' : 'c3')) + '">' + chunk.map(function (p) { return printPhotoCell(p, state.photoNo.get(p.id) || 1); }).join('') + '</div>' +
          '<footer class="print-foot"><span>' + title + ' · ' + dayLabel + ' — ' + shortDate + '</span><span>' + pad2(dayPages[di].start + 1 + ci) + '</span></footer>' +
        '</section>');
      }
    });

    /* FIN — 마무리 페이지 (버튼 없이 에디토리얼 마무리) */
    parts.push('<section class="print-page print-fin">' +
      '<div class="print-fin-inner">' +
        '<p class="print-eyebrow">FIN</p>' +
        '<span class="print-fin-rule" aria-hidden="true"></span>' +
        '<h2 class="print-fin-title">End of Journey</h2>' +
        '<p class="print-fin-trip">' + esc(trip.title || '') + '</p>' +
        '<p class="print-fin-meta">' + esc(displayPeriod(trip) || '') + (trip.city ? ' · ' + esc(trip.city) : '') + '</p>' +
        '<div class="print-fin-stats"><div><b>' + st.days + '</b><span>DAYS</span></div><div><b>' + st.photos + '</b><span>PHOTOS</span></div><div><b>' + st.places + '</b><span>PLACES</span></div></div>' +
      '</div>' +
      '<footer class="print-foot"><span>' + title + '</span><span>FIN · ' + pad2(finPage) + '</span></footer>' +
    '</section>');

    printRoot.innerHTML = parts.join('');
    printRoot.dataset.sig = printSig();
  }
  /* 인쇄용 이미지를 미리 디코드해 둔다 — 탭하는 순간 동기로 window.print() 를 불러도 그림이 바로 뜨게 */
  function decodePrintImages() {
    Array.from(printRoot.querySelectorAll('img')).forEach(function (img) {
      if (img.decode) { try { img.decode().catch(function () {}); } catch (e) {} }
    });
  }
  let printBuildTimer = null;
  /** 화면·내용이 바뀔 때마다 인쇄용 DOM 을 미리 만들어 둔다 (탭할 때 기다리지 않게) */
  function schedulePrintBuild() {
    if (printBuildTimer) clearTimeout(printBuildTimer);
    printBuildTimer = setTimeout(function () {
      printBuildTimer = null;
      if (!state.trip || document.hidden) return;
      if (printRoot.firstChild && printRoot.dataset.sig === printSig()) return;
      buildPrint();
      decodePrintImages();
    }, 400);
  }
  /**
   * PDF 저장 · 인쇄 (v13)
   * - iOS Safari 는 탭(user gesture) 안에서 바로 부른 window.print() 만 열어 준다 (await 뒤 호출 금지).
   * - 인쇄용 DOM(#printRoot)은 화면이 바뀔 때 미리 만들어 두고, 탭에서는 서명이 다를 때만 동기로 다시 만든 뒤
   *   같은 태스크에서 window.print() 를 부른다.
   * - beforeprint 에서는 DOM 을 만지지 않는다 — Safari 는 인쇄 대화상자의 설정을 바꿀 때마다 beforeprint 를
   *   다시 쏘므로, 그 안에서 DOM 을 다시 그리면 빈 페이지가 나온다.
   */
  function printBook() {
    if (!state.trip) return;
    if (!printRoot.firstChild || printRoot.dataset.sig !== printSig()) buildPrint();
    window.print();
  }

  /* ------------------------------------------------------------------------
     11. 이벤트 · 시작
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2800);
  }
  function showBusy(show, text, pct) {
    busy.hidden = !show;
    if (text) busyText.textContent = text;
    if (typeof pct === 'number') busyBar.style.width = Math.round(pct * 100) + '%';
  }
  function setBusy(text, pct) {
    busyText.textContent = text;
    busyBar.style.width = Math.round((pct || 0) * 100) + '%';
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
    btnLibrary.addEventListener('click', openLibrary);
    dots.addEventListener('click', function (e) {
      const b = e.target.closest('[data-step]'); if (!b) return;
      const target = Number(b.dataset.step);
      setStep(target, target < currentStep() ? 'prev' : 'next');
    });
    btnPrint.addEventListener('click', printBook);
    btnManage.addEventListener('click', openManageSheet);
    V.upload.bind();

    // book delegated
    book.addEventListener('click', function (e) {
      const toc = e.target.closest('[data-goto-day]');
      if (toc) { gotoDay(Number(toc.dataset.gotoDay)); return; }
      const cta = e.target.closest('[data-action]');
      if (cta) {
        const act = cta.dataset.action;
        if (act === 'photo') { const fig = cta.closest('[data-photo-id]'); if (fig) openPhotoSheet(fig.dataset.photoId); return; }
        if (act === 'manage-photos') { openManageSheet(); return; }
        if (act === 'new-trip') { openUploadSheet('new'); return; }
        if (act === 'add-photos') { openUploadSheet('append'); return; }
        if (act === 'print-book') { printBook(); return; }
        if (act === 'library') { openLibrary(); return; }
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
    psPlace.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); psPlace.blur(); } });
    if (psPlaceApply) psPlaceApply.addEventListener('click', applyPlaceToGroup);

    // manage sheet (사진 관리)
    manageSheet.addEventListener('click', function (e) {
      if (e.target === manageSheet || e.target.closest('[data-close]')) { closeManageSheet(); return; }
      const tab = e.target.closest('[data-mg-tab]');
      if (tab) { state.mgTab = tab.dataset.mgTab; renderManageSheet(); return; }
      const outBtn = e.target.closest('[data-mg-out]');
      if (outBtn) { mgSetOut(outBtn.dataset.mgOut); return; }
      const keepBtn = e.target.closest('[data-mg-keep]');
      if (keepBtn) { mgSetKeep(keepBtn.dataset.mgKeep); return; }
      const covBtn = e.target.closest('[data-mg-cover]');
      if (covBtn) { mgSetCover(covBtn.dataset.mgCover); return; }
      if (e.target.closest('#mgAdd')) { closeManageSheet(); openUploadSheet('append'); return; }
      if (e.target.closest('#mgDone')) { closeManageSheet(); return; }
      if (e.target.closest('#aiRun')) { V.ai.startOrResume(); return; }
      if (e.target.closest('#aiKeyOpen')) {
        mgEls.keyPanel.hidden = !mgEls.keyPanel.hidden;
        if (!mgEls.keyPanel.hidden) mgEls.keyInput.focus();
        return;
      }
      if (e.target.closest('#aiKeySave')) { saveKeyFromPanel(); return; }
      if (e.target.closest('#aiKeyTest')) { testKey(); return; }
      if (e.target.closest('#aiKeyClear')) { clearKeyClick(); return; }
    });

    // library sheet
    librarySheet.addEventListener('click', function (e) {
      if (e.target === librarySheet) closeLibrary();
      if (e.target.closest('[data-close]')) closeLibrary();
    });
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
    $('#libNew').addEventListener('click', function () { closeLibrary(); openUploadSheet('new'); });
    $('#libExport').addEventListener('click', exportCurrentTrip);
    $('#libImport').addEventListener('click', function () { jsonInput.value = ''; jsonInput.click(); });

    fileInput.addEventListener('change', function () {
      const files = fileInput.files;
      if (files && files.length) V.upload.handleFiles(files, state.uploadMode || 'append');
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
      if (files && files.length) V.upload.handleFiles(files, 'append');
    });
    document.addEventListener('dragstart', function (e) { if (e.target && e.target.closest && e.target.closest('img')) e.preventDefault(); });

    // keyboard
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!uploadSheet.hidden) { closeUploadSheet(); return; }
        if (!manageSheet.hidden) { closeManageSheet(); return; }
        if (!photoSheet.hidden) { closePhotoSheet(); return; }
        if (!librarySheet.hidden) { closeLibrary(); return; }
        const el = document.activeElement;
        if (el && el.isContentEditable) el.blur();
        return;
      }
      const ae = document.activeElement;
      const editing = ae && (ae.isContentEditable || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
      if (editing) return;
      if (!photoSheet.hidden || !librarySheet.hidden || !manageSheet.hidden || !uploadSheet.hidden) return;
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
      } else if (state.map) { try { state.map.invalidateSize(); } catch (e) {} }
    };
    if (mqDesktop.addEventListener) mqDesktop.addEventListener('change', onModeChange);
    else if (mqDesktop.addListener) mqDesktop.addListener(onModeChange);
    window.addEventListener('resize', function () { if (state.map) { try { state.map.invalidateSize(); } catch (e) {} } });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    const boot = function () { navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('[sw]', e); }); };
    if (document.readyState === 'complete') boot();
    else window.addEventListener('load', boot);
  }

  // 이미지가 깨지면 새 주소로 다시 붙인다 (요소당 최대 2번 재시도 — 무한 반복 없음)
  //  - 구글 포토 직통(lh3) 주소가 막히면(429 등) Worker /thumb 같은 폭으로 한 번
  //  - 로컬 사진의 objectURL 이 iOS Safari 메모리 압박 등으로 무효화되면
  //    immutable blobs 저장소에서 원본을 새로 읽어 새 objectURL 을 만들어 모든 <img data-pid> 를 갈아끼운다
  //  - 그래도 안 되면 빈 상자 대신 조용한 라벨 — 사유는 window.__voyageDiag 에 기록
  document.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    const s = img.getAttribute('src') || '';
    const pid = (img.dataset && img.dataset.pid) || '';
    let photo = pid ? state.photos.get(pid) : null;
    if (!photo && s && !/^data:/.test(s)) {
      state.photos.forEach(function (p) { if (!photo && V.photo.isSrcFor(p, s)) photo = p; });
    }
    if (!photo) return;
    if (photo.gp && !img.dataset.gpFallback) {
      const m = /=w(\d+)/.exec(s);
      const want = m ? Math.max(120, Math.min(800, Number(m[1]))) : 800;
      const fallback = V.gp.thumbUrl(photo, want);
      if (fallback && fallback !== s) {
        img.dataset.gpFallback = '1';
        img.src = fallback;
        V.photo.diag('gp-fallback', photo.id, s.slice(0, 80));
        return;
      }
    }
    if (V.photo.isLocal(photo)) {
      const tries = Number(img.dataset.blobRetry || 0);
      if (tries >= 2) { V.photo.showFallback(img, 'local-retry-exhausted'); return; }
      img.dataset.blobRetry = String(tries + 1);
      V.photo.diag('img-error-recover', photo.id, 'try ' + (tries + 1) + ' ' + s.slice(0, 40));
      V.photo.recover(photo.id).then(function (url) {
        if (!url) V.photo.showFallback(img, 'blob-missing');
      });
      return;
    }
    if (photo.gp) V.photo.showFallback(img, 'gp-unavailable');
  }, true);

  /** GPS 위치 이름이 채워졌을 때 장소 칸·목차 장소줄을 다시 그린다 (편집 중인 칸은 건드리지 않는다) */
  function applyPlaceToDom(photoIds) {
    if (!photoIds || !photoIds.length || !state.trip) return;
    const days = new Set();
    photoIds.forEach(function (pid) {
      const p = state.photos.get(pid); if (!p) return;
      const el = book.querySelector('[data-edit="photo.' + pid + '.place"]');
      if (el && document.activeElement !== el) el.textContent = p.place || '';
      const loc = findPhotoLocation(pid);
      if (loc) days.add(loc.dayIndex);
    });
    days.forEach(function (di) { syncTocDay(di); });
    schedulePrintBuild();
  }

  /* ---------- upload / ai 모듈이 쓰는 공용 손 ---------- */
  V.state = state;
  V.tripPhotos = tripPhotos;
  V.keptPids = keptPids;
  V.isKeptPhoto = isKeptPhoto;
  V.sortDayPhotos = sortDayPhotos;
  V.markDirtyPhoto = markDirtyPhoto;
  V.saveNow = saveNow;
  V.loadTrip = loadTrip;
  V.renderBook = renderBook;
  V.applyNavigation = applyNavigation;
  V.goToPhoto = goToPhoto;
  V.toast = toast;
  V.busy = showBusy;
  V.setBusy = setBusy;
  V.pickFiles = pickFiles;
  V.openUploadSheet = openUploadSheet;
  V.closeUploadSheet = closeUploadSheet;
  V.openManageSheet = openManageSheet;
  V.closeManageSheet = closeManageSheet;
  V.renderManageSheet = renderManageSheet;
  V.applyPlaceToDom = applyPlaceToDom;
  V.buildPrint = buildPrint;

  async function init() {
    state.mode = mqDesktop.matches ? 'desktop' : 'mobile';
    bindEvents();
    try {
      await db.open();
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
      state: state, V: V, ai: V.ai, gp: V.gp, db: V.db, geo: V.geo, photo: V.photo,
      handleFiles: V.upload.handleFiles, uploadProbe: V.upload.probe,
      openManageSheet: openManageSheet, closeManageSheet: closeManageSheet, renderManageSheet: renderManageSheet,
      openUploadSheet: openUploadSheet, paintUploadSheet: paintUploadSheet, closeUploadSheet: closeUploadSheet,
      openLibrary: openLibrary, closeLibrary: closeLibrary, renderLibrary: renderLibrary,
      printBook: printBook, buildPrint: buildPrint, applyNavigation: applyNavigation,
      isKeptPhoto: isKeptPhoto, keptPids: keptPids, tripPhotos: tripPhotos,
      mgSetOut: mgSetOut, mgSetKeep: mgSetKeep, mgSetCover: mgSetCover, parseLatLng: parseLatLng,
      placeGroup: placeGroup, applyPlaceToGroup: applyPlaceToGroup, openPhotoSheet: openPhotoSheet, closePhotoSheet: closePhotoSheet,
      printSig: printSig
    };
  }

  init();
})(window.Voyage = window.Voyage || {});
