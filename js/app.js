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
  const btnManage = $('#btnManage'), btnSlide = $('#btnSlide'), btnLibrary = $('#btnLibrary');
  const photoSheet = $('#photoSheet'), librarySheet = $('#librarySheet'), uploadSheet = $('#uploadSheet'), manageSheet = $('#manageSheet');
  const dupSheet = $('#dupSheet');
  const dupEls = { sub: $('#dupSub'), grid: $('#dupGrid'), both: $('#dupKeepBoth') };
  const psImg = $('#psImg'), psIndex = $('#psIndex'), psGps = $('#psGps');
  const psPlace = $('#psPlace'), psCaption = $('#psCaption'), psDate = $('#psDate');
  const psPin = $('#psPin'), psLatLng = $('#psLatLng'), psPinApply = $('#psPinApply'), psPinOpen = $('#psPinOpen'), psMapSub = $('#psMapSub');
  const psPrev = $('#psPrev'), psNext = $('#psNext'), psHero = $('#psHero'), psPlaceApply = $('#psPlaceApply');
  const pinSheet = $('#pinSheet');
  const pinEls = {
    sub: $('#pinSub'), searchInput: $('#pinSearchInput'), searchBtn: $('#pinSearchBtn'), searchState: $('#pinSearchState'),
    results: $('#pinResults'), mapEl: $('#pinMap'), coords: $('#pinCoords'), placeInput: $('#pinPlaceInput'),
    placeState: $('#pinPlaceState'), found: $('#pinFound'), foundName: $('#pinFoundName'), foundApply: $('#pinFoundApply'),
    saveOne: $('#pinSaveOne'), saveDay: $('#pinSaveDay')
  };
  const libList = $('#libList');
  const dropOverlay = $('#dropOverlay'), busy = $('#busy'), busyText = $('#busyText'), busyBar = $('#busyBar'), toastEl = $('#toast');
  const fileInput = $('#fileInput'), jsonInput = $('#jsonInput');
  const printRoot = $('#printRoot');
  const mgEls = {
    summary: $('#mgSummary'), keepN: $('#mgKeepN'), outN: $('#mgOutN'), body: $('#mgBody'),
    note: $('#aiNote'), hint: $('#aiHint'), state: $('#aiState'),
    runOrganize: $('#aiRunOrganize'),
    resumeRow: $('#aiResumeRow'), resume: $('#aiRunResume'), resumeSub: $('#aiResumeSub'),
    opts: $('#mgAiOpts'), optHint: $('#aiOptHint'), sub: $('#aiSub'),
    keyOpen: $('#aiKeyOpen'), keyPanel: $('#aiKeyPanel'), keyInput: $('#aiKeyInput'), model: $('#aiModelInput'),
    gpNote: $('#mgGpNote')
  };
  const slideOverlay = $('#slideOverlay');
  const slideEls = {
    stage: $('#slideStage'), layerA: $('#slideLayerA'), layerB: $('#slideLayerB'), imgA: $('#slideImgA'), imgB: $('#slideImgB'),
    count: $('#slideCount'), close: $('#slideClose'), prev: $('#slidePrev'), next: $('#slideNext'), play: $('#slidePlay'), playLabel: $('#slidePlayLabel'),
    day: $('#slideDay'), place: $('#slidePlace'), text: $('#slideText')
  };
  const mqDesktop = window.matchMedia('(min-width: 900px)');
  const upEls = { kicker: $('#upKicker'), title: $('#upTitle'), context: $('#upContext') };

  const state = {
    trips: [], trip: null, photos: new Map(), views: [], photoNo: new Map(), photoNav: new Map(),
    view: 0, side: 0, mode: 'mobile', map: null, mapEl: null, markerLayer: null,
    uploadMode: 'append', mgTab: 'keep',
    aiOpts: { dedup: true, captions: true, copy: true, places: true, layout: true }   // v24 — AI로 정리 체크박스 선택 (기본 모두 켬)
  };
  const dirtyPhotos = new Set();
  let saveTimer = null, sheetPhotoId = null, libUrls = [];
  let dupSheetPid = null;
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
    // 여행 목록(내 여행들)이 열려 있는 여행이 아닌 다른 여행도 진짜 장수를 보여 줄 수 있게 함께 저장한다
    state.trip.photoCount = keptCount(state.trip);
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
  function displayPeriod(trip) {
    if (!trip.periodAuto) return trip.period || '';
    const vd = visibleDays(trip);
    return computePeriod(vd.length ? vd : (trip.days || []));
  }
  function isKeptPhoto(p) { return !!p && !p.removed; }
  function keptPids(day) {
    return (day.photos || []).filter(function (id) { return isKeptPhoto(state.photos.get(id)); });
  }
  /** v23 — 포함된 사진이 0장인 빈 날짜(모두 빼기된 날) — 목차·DAY 페이지·통계에서 감춘다 */
  function dayIsEmpty(day) { return keptPids(day).length === 0; }
  /** 화면에 보이는 날짜들(포함 사진이 있는 날) */
  function visibleDays(trip) { return ((trip && trip.days) || []).filter(function (d) { return !dayIsEmpty(d); }); }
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
    return { days: visibleDays(trip).length, photos: photos.length, places: places.size || gpsCount };
  }
  function sortDayPhotos(day, extraMap) {
    day.photos.sort(function (a, b) {
      const pa = (extraMap && extraMap.get(a)) || state.photos.get(a);
      const pb = (extraMap && extraMap.get(b)) || state.photos.get(b);
      return V.photo.time(pa) - V.photo.time(pb);
    });
  }

  /** 예전(v9 이하) 여행 데이터 호환 — cur·lock·an 같은 옛 선별 상태를 v10 의 removed/manual 로 옮기고 지운다,
      v14 이하에서 이미 AI 중복 분류를 마친 여행(ai.at 있음)은 v15 의 1회성 분류를 이미 마친 것으로 표시한다 */
  function normalizeLegacy(trip, photos) {
    let changed = false;
    if (trip.curation) { delete trip.curation; changed = true; }
    if (trip.aiJob && (!trip.aiJob.acc || !Array.isArray(trip.aiJob.photoIds))) { delete trip.aiJob; changed = true; }
    if (trip.aiJob && trip.aiJob.mode === 'dedup') { trip.aiJob.mode = 'organize'; changed = true; }
    // v18 이하의 💬 캡션 채우기 체크포인트는 버튼이 없어졌다 — 쌓인 캡션·빈 글을 지금 빈 자리에만 반영하고 정리한다
    if (trip.aiJob && trip.aiJob.mode === 'captions') {
      if (V.ai && V.ai.migrateLegacyJob) V.ai.migrateLegacyJob(trip, photos);
      else trip.aiJob = null;
      changed = true;
    }
    // v14 이하에서 이미 AI 중복 분류를 마친 여행(ai.at 있음)은 v15 의 1회성 분류를 이미 마친 것으로 표시한다
    // (v24 부터 opts 가 기록된 여행은 그대로 둔다 — 체크 해제 실행에서 dedupDone 을 거짓으로 바꾸지 않는다)
    if (trip.ai && typeof trip.ai === 'object' && !trip.ai.dedupDone && trip.ai.at && !trip.ai.opts) { trip.ai.dedupDone = true; changed = true; }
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
    if (slide.open) closeSlideshow();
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
    // 표지 도시 이름이 비어 있으면 GPS 장소 이름에서 임시값을 채운다 (v16 · 직접 적은 값은 그대로)
    const cityFilled = fillCityFallback(trip);
    // 로컬 사진의 화면 표시용 objectURL 을 immutable blobs 저장소에서 새로 읽어 만든다
    if (V.photo && V.photo.hydrate) { try { await V.photo.hydrate(photos); } catch (e) { console.warn('[hydrate]', e); } }
    state.view = 0; state.side = 0;
    state.mgTab = 'keep';
    aiNoteText = ''; aiNoteError = false;
    try { localStorage.setItem('voyage:lastTrip', trip.id); } catch (e) {}
    await refreshTrips();
    updateHeader();
    renderBook();
    if (legacyChanged || cityFilled) {
      if (legacyChanged) photos.forEach(function (p) { dirtyPhotos.add(p.id); });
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
  /** 하루별 페이지 목록 (v19 매거진 레이아웃 엔진) — 화면(buildViews)과 인쇄(buildPrint)가 같은 계산을 쓴다.
      오프너 대표 사진(첫 번째)을 뺀 나머지를 1·2·3·4장 페이지로 나누고, AI layoutPlan 의 highlights(단독 풀샷)·
      groups(같이 놓을 묶음)를 활용한다. 빼기된 사진·없는 id 는 엔진이 조용히 건너뛴다. */
  function computeDayLayouts(trip) {
    const out = [];
    let prev = 0;
    ((trip && trip.days) || []).forEach(function (day) {
      const pids = keptPids(day);
      const pages = (V.layout && pids.length > 1) ? V.layout.dayPages(day, pids, state.photos, prev) : [];
      if (pages.length) prev = pages[pages.length - 1].size;
      out.push({ heroId: pids[0] || null, pages: pages });
    });
    return out;
  }
  function planHighlights(day) {
    return (day && day.layoutPlan && Array.isArray(day.layoutPlan.highlights)) ? day.layoutPlan.highlights : [];
  }
  function buildViews(trip) {
    const views = [{ kind: 'cover', pages: ['cover'] }, { kind: 'overview', pages: ['overview'] }];
    const layouts = computeDayLayouts(trip);
    trip.days.forEach(function (day, di) {
      if (dayIsEmpty(day)) return;   // v23 — 사진이 0장인 빈 날짜는 DAY 오프너·페이지를 만들지 않는다 (목차에서도 빠진다)
      const lay = layouts[di];
      const first = lay.pages[0] || null;
      views.push({
        kind: 'day', day: di, part: 0, heroId: lay.heroId,
        heroPick: !!(lay.heroId && planHighlights(day).indexOf(lay.heroId) >= 0),
        restIds: first ? first.ids : [], restHiIds: first ? (first.hiIds || []) : [],
        pageCls: first ? first.cls : '', pageSize: first ? first.size : 0, pageHi: first ? !!first.highlight : false,
        pages: ['opener', 'gallery']
      });
      lay.pages.slice(1).forEach(function (pg, ci) {
        views.push({
          kind: 'cont', day: di, part: ci + 1, photoIds: pg.ids,
          pageCls: pg.cls, pageSize: pg.size, pageHi: !!pg.highlight, pageHiIds: pg.hiIds || [], pageKey: pg.key, pages: ['cont']
        });
      });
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
    const kicker = trip.kicker || seasonKicker(visibleDays(trip).length ? visibleDays(trip) : trip.days);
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

  /* 표지 PLACE(trip.city) 무료 기본값 — AI 가 도시를 못 줬거나 아직 AI 를 안 돌렸어도
     사진들의 GPS 장소 이름('English · 中文' / 'English · 한글') 앞부분에서 지역명을 뽑아 채운다.
     · 가장 자주 나온 지역명부터 최대 2개를 ' · ' 로 잇되 30자를 넘지 않는다 (예: 'Changxing County · …' → 'Changxing County').
     · AI 가 나중에 제대로 된 'coverPlace'(한국어 도시명)를 주면 이 임시값(cityAuto)은 덮어쓴다.
     · 직접 손으로 적은 값(cityEdited)은 절대 건드리지 않는다. */
  function cityFromPlaces(trip) {
    const stats = new Map();
    let order = 0;
    tripPhotos(trip).forEach(function (p) {
      if (p.removed) return;
      const s = String(p.place || '').split('·')[0].trim();
      if (!s) return;
      const cur = stats.get(s);
      if (cur) cur.n += 1; else { stats.set(s, { n: 1, order: order++ }); }
    });
    if (!stats.size) return '';
    const ranked = Array.from(stats.entries())
      .sort(function (a, b) { return (b[1].n - a[1].n) || (a[1].order - b[1].order); })
      .map(function (e) { return e[0]; });
    let out = '';
    ranked.slice(0, 2).forEach(function (s) {
      const next = out ? out + ' · ' + s : s;
      if (next.length <= 30) out = next;
      else if (!out) out = s.slice(0, 30).replace(/[\s·,]+$/, '');
    });
    return out.replace(/[\s·,]+$/, '').trim();
  }
  /** 비어 있거나 GPS 임시값이면 표지 장소를 장소 이름으로 채운다 → 채웠으면 true */
  function fillCityFallback(trip) {
    if (!trip || trip.cityEdited === true) return false;
    if (String(trip.city || '').trim() && trip.cityAuto !== true) return false;
    const fb = cityFromPlaces(trip);
    if (!fb || fb === trip.city) return false;
    trip.city = fb; trip.cityAuto = true;
    return true;
  }
  /** GPS 지오코딩이 늦게 끝났을 때 표지 장소 임시값을 바로 반영 */
  function cityAutoRefresh() {
    if (!state.trip) return false;
    if (!fillCityFallback(state.trip)) return false;
    const el = book.querySelector('[data-edit="trip.city"]');
    if (el) el.textContent = state.trip.city;
    schedulePrintBuild();
    saveNow();
    return true;
  }

  function overviewHTML(vi) {
    const trip = state.trip;
    const tocEntries = [];
    trip.days.forEach(function (day, di) { if (!dayIsEmpty(day)) tocEntries.push({ day: day, di: di }); });
    const toc = tocEntries.length ? tocEntries.map(function (en) {
      const day = en.day, di = en.di;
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

  function galleryCardHTML(p, polaroid, hi) {
    const no = state.photoNo.get(p.id) || 1;
    // v22 — stack 2장에서 사진마다 실제 비율(--ar = w/h)을 지켜 높이를 가변 배분한다 (가로는 가로형 · 세로는 세로형)
    const ar = (p && p.w && p.h && p.h > 0) ? Math.round((p.w / p.h) * 10000) / 10000 : 0;
    return '<div class="ph-card' + (polaroid ? ' polaroid' : '') + (hi ? ' hi' : '') + '"' + (ar ? ' style="--ar: ' + ar + '"' : '') + '>' +
      '<figure class="photo" data-photo-id="' + p.id + '" data-action="photo" title="탭해서 크게 보고 편집">' +
        '<img src="' + V.photo.src(p) + '" data-pid="' + esc(p.id) + '" alt="' + esc(p.caption || p.place || '여행 사진') + '">' +
        '<span class="photo-no">' + pad2(no) + '</span>' +
        (hi ? '<span class="photo-pick">★ PICK</span>' : '') +
      '</figure>' + capHTML(p, no) +
    '</div>';
  }

  function dayHTML(view, vi) {
    const day = state.trip.days[view.day];
    const hero = view.heroId ? state.photos.get(view.heroId) : null;
    const rest = (view.restIds || []).map(function (id) { return state.photos.get(id); }).filter(Boolean);
    const restHi = view.restHiIds || [];
    const heroNo = hero ? (state.photoNo.get(hero.id) || 1) : 0;
    const gridCls = view.pageCls || ('layout-' + Math.max(1, Math.min(rest.length, 4)));
    const kept = keptPids(day);
    const pick = '<span class="cont-pick">EDITOR’S PICK</span>';

    const opener = '<article class="page left day-opener" data-page="opener" data-day="' + view.day + '">' +
      '<header class="opener-head">' +
        '<div class="opener-kicker"><span class="day-pill">DAY ' + pad2(view.day + 1) + '</span><span class="opener-date">' + u.dateEditorial(day.date) + '</span>' + (view.heroPick ? pick : '') + '</div>' +
        '<h2 class="opener-title" contenteditable="plaintext-only" spellcheck="false" data-edit="day.' + view.day + '.title" data-placeholder="이 날의 제목">' + esc(day.title) + '</h2>' +
      '</header>' +
      /* v20 — EDITOR’S NOTE 는 그날 전체의 도입 요약 글이라 오프너(날짜 제목 바로 아래)에 둔다 */
      '<div class="opener-note">' +
        '<div class="opener-note-head"><span class="gal-kicker">EDITOR’S NOTE</span><span class="gal-daymark">' + u.dateShort(day.date) + '</span></div>' +
        '<p class="gal-note" contenteditable="plaintext-only" spellcheck="false" data-edit="day.' + view.day + '.note" data-multiline="1" data-placeholder="오늘의 기억을 한 문단으로 남겨보세요">' + esc(day.note) + '</p>' +
      '</div>' +
      (hero ?
        '<figure class="opener-photo photo" data-photo-id="' + hero.id + '" data-action="photo" title="탭해서 크게 보고 편집">' +
          '<img src="' + V.photo.src(hero) + '" data-pid="' + esc(hero.id) + '" alt="' + esc(hero.caption || hero.place || '여행 사진') + '">' +
          '<span class="photo-no">' + pad2(heroNo) + '</span>' +
        '</figure>' + capHTML(hero, heroNo)
        : '<div class="opener-empty">이 날의 사진을 더 올려보세요</div>') +
      '<footer class="page-foot"><span>VOYAGE JOURNAL</span><span>DAY ' + pad2(view.day + 1) + ' — ' + u.dateShort(day.date) + '</span></footer>' +
    '</article>';

    /* v20 — 갤러리 페이지는 사진에만 집중 (EDITOR’S NOTE 는 오프너로 이동)
       단, 갤러리 첫 페이지가 AI 하이라이트 단독 풀샷이면 그 페이지에만 EDITOR’S PICK 칩을 붙인다 */
    const gallery = '<article class="page right day-gallery" data-page="gallery" data-day="' + view.day + '">' +
      (view.pageHi ? '<div class="gal-pickbar"><span class="cont-pick">EDITOR’S PICK</span></div>' : '') +
      (rest.length ?
        '<div class="gal-grid ' + gridCls + '" data-layout="' + (view.pageSize || rest.length) + '">' + rest.map(function (p) { return galleryCardHTML(p, gridCls.indexOf('polaroid') >= 0, restHi.indexOf(p.id) >= 0); }).join('') + '</div>'
        : '<div class="gal-grid layout-empty" data-layout="0"><span class="gal-empty">사진을 더 올리면 이 페이지에 나란히 놓여요</span></div>') +
      '<footer class="page-foot"><span>DAY ' + pad2(view.day + 1) + ' — ' + u.dateShort(day.date) + '</span><span>' + kept.length + ' PHOTO' + (kept.length === 1 ? '' : 'S') + '</span></footer>' +
    '</article>';

    return '<section class="view view-day" data-view="' + vi + '" data-kind="day" data-day="' + view.day + '">' + opener + gallery + '</section>';
  }

  function contHTML(view, vi) {
    const day = state.trip.days[view.day];
    const photos = (view.photoIds || []).map(function (id) { return state.photos.get(id); }).filter(Boolean);
    const gridCls = view.pageCls || ('layout-' + Math.max(1, Math.min(photos.length, 4)));
    const polaroid = gridCls.indexOf('polaroid') >= 0;
    const hiIds = view.pageHiIds || [];
    const pick = view.pageHi ? '<span class="cont-pick">EDITOR’S PICK</span>' : '';
    return '<section class="view view-cont" data-view="' + vi + '" data-kind="cont" data-day="' + view.day + '" data-layout="' + (view.pageSize || photos.length) + '" data-highlight="' + (view.pageHi ? '1' : '0') + '">' +
      '<article class="page wide day-cont" data-page="cont" data-day="' + view.day + '">' +
        '<div class="cont-label"><span class="day-pill">DAY ' + pad2(view.day + 1) + '</span><span class="opener-date">' + u.dateEditorial(day.date) + ' · CONTINUED</span>' + pick + '</div>' +
        '<div class="gal-grid cont-grid ' + gridCls + '" data-layout="' + (view.pageSize || photos.length) + '">' + photos.map(function (p) { return galleryCardHTML(p, polaroid, hiIds.indexOf(p.id) >= 0); }).join('') + '</div>' +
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
      // 직접 손으로 적은 표지 장소(city)·목차 소개글(intro)은 AI 가 다시 돌아도 덮쓰지 않는다
      if (key === 'city') { state.trip.cityEdited = true; state.trip.cityAuto = false; }
      else if (key === 'intro') state.trip.introEdited = true;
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
      const key = parts[2];
      p[key] = value;
      // 직접 손으로 고친 캡션·장소는 표시해 두어 AI가 다시 돌아도 절대 덮쓰지 않는다 (메타만 — blobs 는 건드리지 않음)
      if (key === 'caption') p.captionEdited = true;
      else if (key === 'place') p.placeEdited = true;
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

  /* 같은 장소 일괄 적용 (v15) — 둘 다 GPS 가 있으면 이름과 무관하게 실제 거리 50m 안만 묶는다.
     이름이 같아도 멀리 떨어진 곳은 남남 (예전에는 이름이 같으면 OR 로 묶여 250m 밖까지 바뀌었다).
     어느 한쪽이라도 GPS 가 없으면 정확히 같은 장소 이름(앞뒤 공백·대소문자 무시)으로만 묶는다. */
  let psPlaceOrigin = '';
  const PLACE_NEAR_M = 50;
  function hasGps(p) {
    return !!p && p.lat != null && p.lng != null && isFinite(Number(p.lat)) && isFinite(Number(p.lng));
  }
  function placeGroup(p) {
    const out = [p];
    if (!p) return out;
    const origin = String(psPlaceOrigin || '').trim().toLowerCase();
    const pGps = hasGps(p);
    tripPhotos(state.trip).forEach(function (q) {
      if (q === p) return;
      let same = false;
      if (pGps && hasGps(q)) {
        same = !!(V.geo && V.geo.distanceM && V.geo.distanceM(p.lat, p.lng, q.lat, q.lng) <= PLACE_NEAR_M);
      } else if (origin) {
        same = String(q.place || '').trim().toLowerCase() === origin;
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
    psPlaceApply.title = hasGps(p)
      ? '50m 안에 찍은 사진 ' + n + '장의 장소를 한 번에 바꿔요'
      : '같은 장소 이름으로 묶인 사진 ' + n + '장의 장소를 한 번에 바꿔요';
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
      q.placeEdited = true; // 직접 적은 장소 — AI가 다시 돌아도 덜쓰지 않는다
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
    fitCaptionHeight();
    psDate.value = p.date || '';
    const hasGps = p.lat != null && p.lng != null;
    if (psPin) psPin.hidden = hasGps;
    if (psLatLng) psLatLng.value = hasGps ? (p.lat + ', ' + p.lng) : '';
    if (psMapSub) psMapSub.textContent = hasGps
      ? (String(p.place || '').trim() ? '지도에서 핀을 옮기거나 장소 이름을 바꿔요' : '지도를 눌러 이 사진의 장소 이름을 찾아요')
      : (String(p.place || '').trim() ? '지도를 눌러 위치와 장소를 바꿔요' : 'GPS가 없어요 — 지도를 눌러 핀과 장소를 골라요');
    const day = loc ? state.trip.days[loc.dayIndex] : null;
    psPrev.disabled = !loc || loc.index === 0;
    psNext.disabled = !loc || !day || loc.index === day.photos.length - 1;
    psHero.disabled = !loc || loc.index === 0;
    psHero.textContent = (loc && loc.index === 0) ? '✓ 이 날의 대표 사진' : '이 날의 대표 사진';
    // 같은 장소 일괄 적용의 기준 — 시트를 연 순간의 장소 이름 (GPS 가 있으면 50m 거리로만 묶는다)
    psPlaceOrigin = String(p.place || '').trim();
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
    if (V.geo) V.geo.schedule([p]); // 장소가 비어 있으면 좌표로 위치 이름을 조용히 채운다
    toast('지도에 핀을 찍었어요 — 목차의 동선 지도에 표시돼요');
  }

  /* ------------------------------------------------------------------------
     7-B. 앱 내 지도 핀 찍기 (#pinSheet) — Leaflet + OpenStreetMap (외부 지도 앱 링크 없음)
     - 검색(Nominatim /search) → 결과를 누르면 지도가 이동하고 핀이 꽂힌다
     - 지도를 탭하거나 핀을 끌어서 위치를 옮긴다
     - 핀 자리는 V.geo.reverse 로 위치 이름을 찾아 장소 칸에 미리 채운다 (중국→English · 中文, 그 밖→English · 한글)
     - v23 — 핀을 옮기면 직접 적은 이름(touched)이어도 새 자리 이름을 조회해 '찾은 위치' 카드로 보여 주고 '이 이름으로 바꾸기' 한 탭으로 적용한다
     - v23 — GPS 없는 사진이면 기본 지도(상하이)가 열린 이유를 상태줄에 분명히 적는다
     - 저장은 메타데이터만 (lat·lng·place·*Edited 플래그) — blobs 저장소는 절대 건드리지 않는다
     ------------------------------------------------------------------------ */
  const PIN_DEFAULT_VIEW = [31.23, 121.47]; // 지도·GPS 가 아무것도 없을 때의 기본 화면
  const PIN_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const PIN_SEARCH_API = 'https://nominatim.openstreetmap.org/search';
  const pinState = {
    map: null, marker: null, latlng: null, photoId: null,
    touched: false, foundPlace: '', geoSeq: 0, placeTimer: null, searchSeq: 0, results: []
  };
  function pinPhoto() { return pinState.photoId ? state.photos.get(pinState.photoId) : null; }
  /* v23 — 핀 자리에서 찾은 이름(foundPlace)을 상태줄과 '찾은 위치' 카드에 보여 준다.
     직접 적은 이름(touched)은 입력칸에서 지키고, 찾은 이름은 한 탭으로 바꿔 적용할 수 있게 한다. */
  function setPinPlaceState(msg, note) {
    if (!pinEls.placeState) return;
    pinEls.placeState.textContent = msg || '';
    pinEls.placeState.classList.toggle('is-note', !!note);
  }
  function showPinFound(place) {
    pinState.foundPlace = place || '';
    if (pinEls.foundName) pinEls.foundName.textContent = pinState.foundPlace;
    if (pinEls.found) pinEls.found.hidden = !pinState.foundPlace;
    if (pinEls.foundApply) pinEls.foundApply.disabled = !pinState.foundPlace;
  }
  function hidePinFound() {
    if (pinEls.found) pinEls.found.hidden = true;
  }
  function applyPinFound() {
    const place = pinState.foundPlace;
    if (!place) return;
    pinEls.placeInput.value = place;
    pinState.touched = false; // 이제 핀 자리의 이름과 같으니 다음 핀 이동에는 자동으로 새 이름을 따라간다
    hidePinFound();
    setPinPlaceState('핀 자리에서 찾은 이름으로 바꿨어요 — 필요하면 고쳐도 돼요', false);
  }
  function pinDayIndex(p) {
    const loc = findPhotoLocation(p.id);
    if (loc) return loc.dayIndex;
    if (p.date) return state.trip.days.findIndex(function (d) { return d.date === p.date; });
    return -1;
  }
  /** 같은 날 · GPS 없는 다른 사진들 (이 사진은 제외 · 지금 포함된 사진만) */
  function sameDayNoGps(p) {
    const di = pinDayIndex(p);
    if (di < 0) return [];
    const day = state.trip.days[di];
    const out = [];
    keptPids(day).forEach(function (pid) {
      if (pid === p.id) return;
      const q = state.photos.get(pid);
      if (!q) return;
      const noGps = q.lat == null || q.lng == null || !isFinite(Number(q.lat)) || !isFinite(Number(q.lng));
      if (noGps) out.push(q);
    });
    return out;
  }
  function fmtPinCoords(latlng) {
    if (!latlng) return '';
    return Number(latlng.lat).toFixed(5) + ', ' + Number(latlng.lng).toFixed(5);
  }
  function updatePinDayButton() {
    const p = pinPhoto();
    if (!p || !pinEls.saveDay) return;
    const n = sameDayNoGps(p).length;
    if (n > 0) {
      pinEls.saveDay.hidden = false;
      pinEls.saveDay.textContent = '같은 날 GPS 없는 ' + n + '장에도 적용';
      pinEls.saveDay.title = '이 핀의 좌표와 장소 이름을 같은 날 GPS 없는 사진 ' + n + '장에도 함께 넣어요';
    } else {
      pinEls.saveDay.hidden = true;
    }
  }
  function pinIcon() {
    return window.L.divIcon({
      className: 'pin-marker-wrap',
      html: '<div class="pin-drop"><span></span></div>',
      iconSize: [30, 40], iconAnchor: [15, 38]
    });
  }
  function ensurePinMap() {
    if (!pinEls.mapEl) return null;
    if (!window.L) {
      pinEls.mapEl.innerHTML = '<div class="pin-nomap">지도를 불러오지 못했어요 — 좌표를 직접 넣어도 돼요</div>';
      return null;
    }
    if (!pinState.map) {
      const map = window.L.map(pinEls.mapEl, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, zoomSnap: 0.5, minZoom: 2, worldCopyJump: true });
      map.attributionControl.setPrefix(false);
      window.L.tileLayer(PIN_TILE_URL, { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
      map.on('click', function (e) { setPin(e.latlng, {}); });
      pinState.map = map;
    }
    try { pinState.map.invalidateSize(); } catch (e) {}
    return pinState.map;
  }
  /** 핀을 꽂거나 옮긴다. opts.place 가 있으면 그 이름을 그대로 쓰고 (검색 결과 · 이미 있던 GPS 위치), 없으면 위치 이름을 조회한다. */
  function setPin(latlng, opts) {
    if (!latlng) return;
    opts = opts || {};
    const ll = { lat: Math.round(Number(latlng.lat) * 1e6) / 1e6, lng: Math.round(Number(latlng.lng) * 1e6) / 1e6 };
    pinState.latlng = ll;
    if (pinState.map) {
      if (!pinState.marker) {
        pinState.marker = window.L.marker([ll.lat, ll.lng], { icon: pinIcon(), draggable: true, keyboard: false });
        pinState.marker.addTo(pinState.map);
        pinState.marker.on('dragend', function () {
          const pos = pinState.marker.getLatLng();
          setPin({ lat: pos.lat, lng: pos.lng }, {});
        });
      } else {
        pinState.marker.setLatLng([ll.lat, ll.lng]);
      }
    }
    if (pinEls.coords) { pinEls.coords.textContent = fmtPinCoords(ll); pinEls.coords.classList.add('has-pin'); }
    updatePinDayButton();
    if (pinEls.saveOne) pinEls.saveOne.disabled = false;
    if (pinEls.saveDay && !pinEls.saveDay.hidden) pinEls.saveDay.disabled = false;
    if (opts.place !== undefined) {
      pinState.geoSeq += 1; // 늦게 오는 이전 조회 결과를 버린다
      clearTimeout(pinState.placeTimer);
      pinState.touched = !!opts.touched;
      pinState.foundPlace = opts.found || opts.place || '';
      pinEls.placeInput.value = opts.place || '';
      setPinPlaceState(opts.placeState || '', opts.placeNote);
      hidePinFound();
    } else {
      // v23 — touched(직접 적은 이름)여도 핀을 옮기면 새 자리의 이름을 반드시 조회해 보여 준다
      pinState.foundPlace = '';
      hidePinFound();
      if (!pinState.touched) pinEls.placeInput.value = '';
      setPinPlaceState(pinState.touched
        ? '핀 자리에서 위치 이름을 찾는 중… (입력칸의 이름은 그대로 둬요)'
        : '핀 자리에서 위치 이름을 찾는 중…', false);
      schedulePinReverse(ll);
    }
  }
  function schedulePinReverse(ll) {
    pinState.geoSeq += 1;
    const seq = pinState.geoSeq;
    clearTimeout(pinState.placeTimer);
    pinState.placeTimer = setTimeout(function () {
      const job = (V.geo && V.geo.reverse) ? V.geo.reverse(ll.lat, ll.lng) : Promise.resolve({ ok: false });
      job.then(function (out) {
        if (seq !== pinState.geoSeq) return; // 핀이 또 움직였으면 이 응답은 버린다
        const place = (out && out.ok) ? V.geo.formatPlace(out.data) : '';
        if (!pinState.touched) {
          // 직접 적은 이름이 없으면 — 새 핀 위치 이름으로 입력칸을 바로 갱신
          pinState.foundPlace = place || '';
          hidePinFound();
          pinEls.placeInput.value = place || '';
          setPinPlaceState(place
            ? '핀 자리에서 찾은 이름이에요 — 필요하면 고쳐도 돼요'
            : '위치 이름을 찾지 못했어요 — 장소 칸에 직접 적어도 돼요', false);
        } else if (place) {
          // 직접 적은 이름은 지키고 — 새 핀 위치에서 찾은 이름을 카드로 보여 주고 원탭 적용
          showPinFound(place);
          setPinPlaceState('직접 적은 이름은 그대로 두고 있어요 — 핀 자리에서 찾은 이름은 아래에 있어요', false);
        } else {
          hidePinFound();
          setPinPlaceState('핀 자리에서 이름을 찾지 못했어요 — 장소 칸에 직접 적어도 돼요', false);
        }
      }, function () {
        if (seq !== pinState.geoSeq) return;
        hidePinFound();
        setPinPlaceState('위치 이름을 찾지 못했어요 — 장소 칸에 직접 적어도 돼요', false);
      });
    }, 380);
  }
  function pinSearchMessage(msg) { if (pinEls.searchState) pinEls.searchState.textContent = msg || ''; }
  async function pinSearch() {
    const q = String(pinEls.searchInput.value || '').trim();
    if (!q) { pinSearchMessage('찾을 장소 이름을 먼저 넣어 주세요.'); pinEls.searchInput.focus(); return; }
    pinState.searchSeq += 1;
    const seq = pinState.searchSeq;
    pinEls.results.hidden = true;
    pinEls.results.innerHTML = '';
    pinState.results = [];
    pinEls.searchBtn.disabled = true;
    pinSearchMessage('장소를 찾고 있어요…');
    let ctl = null, timer = null;
    try { ctl = window.AbortController ? new window.AbortController() : null; } catch (e) { ctl = null; }
    if (ctl) timer = window.setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 8000);
    try {
      const url = PIN_SEARCH_API + '?format=jsonv2&q=' + encodeURIComponent(q) +
        '&limit=5&accept-language=en,ko,zh&addressdetails=1&namedetails=1';
      const res = await window.fetch(url, { headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined });
      if (seq !== pinState.searchSeq) return;
      if (!res.ok) throw new Error('http ' + res.status);
      const list = await res.json();
      if (seq !== pinState.searchSeq) return;
      if (!Array.isArray(list) || !list.length) {
        pinSearchMessage('검색 결과가 없어요 — 다른 이름으로 찾거나 지도를 직접 눌러 주세요.');
        return;
      }
      pinState.results = list.slice(0, 5);
      pinSearchMessage('');
      pinEls.results.innerHTML = pinState.results.map(function (r, i) {
        const label = V.geo.formatPlace(r) || r.name || r.display_name || '';
        const sub = (r.display_name && r.display_name !== label) ? r.display_name : '';
        return '<li><button class="pin-result" type="button" data-pin-result="' + i + '">' +
          '<span class="pin-result-name">' + esc(label) + '</span>' +
          (sub ? '<span class="pin-result-sub">' + esc(sub) + '</span>' : '') +
        '</button></li>';
      }).join('');
      pinEls.results.hidden = false;
    } catch (e) {
      if (seq !== pinState.searchSeq) return;
      pinSearchMessage('장소를 찾지 못했어요 — 잠시 후 다시 시도하거나 지도를 직접 눌러 주세요.');
    } finally {
      if (timer) window.clearTimeout(timer);
      if (seq === pinState.searchSeq) pinEls.searchBtn.disabled = false;
    }
  }
  function choosePinResult(i) {
    const r = (pinState.results || [])[i];
    if (!r) return;
    const lat = Number(r.lat), lng = Number(r.lon);
    if (!isFinite(lat) || !isFinite(lng)) return;
    const place = V.geo.formatPlace(r) || r.name || '';
    pinEls.results.hidden = true;
    pinEls.results.innerHTML = '';
    pinSearchMessage('');
    if (pinState.map) pinState.map.setView([lat, lng], 15, { animate: false });
    // 검색 결과의 이름을 채워 두되 touched=false — 지도를 다시 탭하면 새 자리의 이름으로 다시 찾는다
    setPin({ lat: lat, lng: lng }, { place: place, touched: false, found: place, placeState: place ? '검색한 장소로 핀을 옮겼어요 — 필요하면 고쳐도 돼요' : '' });
  }
  function openPinSheet(pid) {
    const p = state.photos.get(pid); if (!p) return;
    pinState.photoId = pid;
    pinState.latlng = null;
    pinState.touched = p.placeEdited === true && !!String(p.place || '').trim();
    pinState.foundPlace = '';
    hidePinFound();
    pinState.geoSeq += 1;
    pinState.searchSeq += 1;
    pinState.results = [];
    clearTimeout(pinState.placeTimer);
    pinEls.searchInput.value = '';
    pinEls.results.hidden = true;
    pinEls.results.innerHTML = '';
    pinEls.searchBtn.disabled = false;
    pinSearchMessage('');
    setPinPlaceState('', false);
    pinEls.placeInput.value = p.place || '';
    pinEls.coords.textContent = '핀을 아직 찍지 않았어요';
    pinEls.coords.classList.remove('has-pin');
    pinEls.saveOne.disabled = true;
    pinEls.saveDay.disabled = true;
    const loc = findPhotoLocation(p.id);
    const no = state.photoNo.get(p.id);
    pinEls.sub.textContent = (no ? 'PHOTO ' + pad2(no) : (state.trip.coverPhotoId === p.id ? 'COVER PHOTO' : 'PHOTO')) +
      (loc ? ' · DAY ' + pad2(loc.dayIndex + 1) + ' · ' + u.dateShort(state.trip.days[loc.dayIndex].date) : (p.date ? ' · ' + u.dateShort(p.date) : ''));
    updatePinDayButton();
    pinSheet.hidden = false;
    const hasGps = p.lat != null && p.lng != null && isFinite(Number(p.lat)) && isFinite(Number(p.lng));
    requestAnimationFrame(function () {
      const map = ensurePinMap();
      if (!map) return;
      if (pinState.marker) { try { pinState.marker.remove(); } catch (e) {} pinState.marker = null; }
      let center = PIN_DEFAULT_VIEW, zoom = 4, usedDefaultView = false;
      if (hasGps) { center = [Number(p.lat), Number(p.lng)]; zoom = 14; }
      else {
        const di = pinDayIndex(p);
        const pool = di >= 0
          ? keptPids(state.trip.days[di]).map(function (id) { return state.photos.get(id); })
          : tripPhotos(state.trip);
        const gps = pool.filter(function (q) { return q && q.lat != null && q.lng != null && isFinite(Number(q.lat)) && isFinite(Number(q.lng)); });
        if (gps.length) {
          center = [gps.reduce(function (s, q) { return s + Number(q.lat); }, 0) / gps.length,
                    gps.reduce(function (s, q) { return s + Number(q.lng); }, 0) / gps.length];
          zoom = di >= 0 ? 12 : 11;
        } else {
          usedDefaultView = true;
        }
      }
      map.setView(center, zoom, { animate: false });
      if (hasGps) {
        const curPlace = String(p.place || '').trim();
        if (curPlace) {
          // 이미 GPS·장소가 있는 사진 — 기존 핀 자리로 열고, 직접 적은 장소(placeEdited)는 핀을 옮겨도 지키도록 touched
          setPin({ lat: Number(p.lat), lng: Number(p.lng) }, {
            place: p.place, touched: p.placeEdited === true, found: p.place,
            placeState: p.placeEdited === true
              ? '직접 적은 장소 이름이에요 — 핀을 옮기면 새 자리에서 찾은 이름을 옆에 보여 줘요'
              : '지금 사진의 위치 이름이에요 — 지도를 누르면 새 자리 이름으로 바뀌어요'
          });
        } else {
          // GPS 는 있는데 장소 이름이 비어 있으면 핀 자리에서 이름을 조용히 찾는다
          setPin({ lat: Number(p.lat), lng: Number(p.lng) }, {});
        }
      } else if (!pinState.latlng) {
        // v23 — GPS 없는 사진: 왜 이 지도(기본 화면 · 상하이 중심)가 열렸는지 분명히 알려 준다
        setPinPlaceState(usedDefaultView
          ? 'GPS가 없어 기본 지도를 열었어요 — 장소를 검색하거나 지도를 눌러 주세요'
          : '이 날 사진들의 GPS 위치 주변으로 열었어요 — 지도를 눌러 이 사진의 위치를 찍어 주세요', true);
      }
      setTimeout(function () { if (!pinSheet.hidden && pinState.map) { try { pinState.map.invalidateSize(); } catch (e) {} } }, 140);
    });
  }
  function closePinSheet() {
    if (pinSheet.hidden) return;
    pinSheet.hidden = true;
    clearTimeout(pinState.placeTimer);
    pinState.geoSeq += 1;
    pinState.searchSeq += 1;
    pinState.photoId = null;
    pinState.latlng = null;
    pinState.foundPlace = '';
    hidePinFound();
    if (!photoSheet.hidden && sheetPhotoId) populatePhotoSheet();
  }
  async function savePinToPhotos(includeDay) {
    const p = pinPhoto();
    const ll = pinState.latlng;
    if (!p || !ll) { toast('지도를 눌러 핀을 먼저 찍어 주세요'); return 0; }
    const placeVal = String(pinEls.placeInput.value || '').trim().slice(0, 80);
    const touchedPlace = pinState.touched;
    const targets = [p].concat(includeDay ? sameDayNoGps(p) : []);
    let saved = 0;
    targets.forEach(function (q, i) {
      q.lat = ll.lat; q.lng = ll.lng;
      if (i === 0) {
        // 이 사진 — 사용자가 지도에서 확인한 장소 이름 (직접 지운 것이 아니면 기존 장소는 그대로 둔다)
        if (placeVal) { q.place = placeVal; q.placeEdited = true; }
        else if (touchedPlace) { q.place = ''; q.placeEdited = true; }
      } else if (placeVal && q.placeEdited !== true) {
        // 같은 날 GPS 없던 사진 — resolved 장소 이름을 함께 넣는다 (직접 손으로 적어 둔 placeEdited 장소는 보존)
        q.place = placeVal;
        q.placeEdited = true;
      }
      markDirtyPhoto(q); // 메타데이터만 dirty — blobs 저장소는 절대 건드리지 않는다
      if (isKeptPhoto(q)) saved += 1;
    });
    await saveNow();
    const ids = targets.map(function (q) { return q.id; });
    pinSheet.hidden = true;
    clearTimeout(pinState.placeTimer);
    pinState.geoSeq += 1;
    pinState.searchSeq += 1;
    pinState.photoId = null;
    pinState.latlng = null;
    pinState.foundPlace = '';
    hidePinFound();
    renderBook();
    if (ids.length) applyPlaceToDom(ids);
    if (!photoSheet.hidden && sheetPhotoId) populatePhotoSheet();
    toast(includeDay
      ? ('같은 날 GPS 없던 ' + saved + '장에 핀과 장소를 저장했어요')
      : '이 사진에 핀을 저장했어요 — 목차의 동선 지도에 표시돼요');
    return saved;
  }
  /** 캡션 textarea 높이를 내용에 딱 맞춘다 — 1줄이면 장소 입력칸과 같은 높이, 2줄 이상일 때만 늘어난다 */
  function fitCaptionHeight() {
    if (!psCaption || photoSheet.hidden) return;
    psCaption.style.height = 'auto';
    const h = psCaption.scrollHeight;
    if (h) psCaption.style.height = (h + 1) + 'px';   // +1 = 아래 밑줄(border-bottom)
  }
  function openPhotoSheet(pid) {
    const p = state.photos.get(pid); if (!p) return;
    sheetPhotoId = pid;
    populatePhotoSheet();
    photoSheet.hidden = false;
    fitCaptionHeight();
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
     8. 여행 목록 · 보고 있는 여행 내보내기 / 여행 불러오기 (v21)
     ------------------------------------------------------------------------ */
  /** 여행 목록에 보여 줄 진짜 장수 — 열려 있는 여행은 화면의 state.photos 로 바로 세고,
      다른 여행은 저장해 둔 trip.photoCount(있으면) 또는 그 여행의 photos 메타를 읽어 센다.
      (state.photos 엔 지금 연 여행의 사진만 있어서, 예전에는 다른 여행이 모두 0장으로 보였다) */
  async function libraryCount(trip) {
    if (state.trip && state.trip.id === trip.id) return keptCount(trip);
    if (typeof trip.photoCount === 'number' && isFinite(trip.photoCount)) return trip.photoCount;
    let count = null;
    try {
      const photos = await db.byTrip(trip.id);
      if (photos && typeof photos.length === 'number') {
        const byId = new Map(photos.map(function (p) { return [p.id, p]; }));
        let n = 0;
        (trip.days || []).forEach(function (d) {
          (d.photos || []).forEach(function (pid) { const p = byId.get(pid); if (p && !p.removed) n += 1; });
        });
        count = n;
      }
    } catch (e) { count = null; }
    if (count == null) {
      count = (trip.ai && typeof trip.ai.kept === 'number')
        ? trip.ai.kept
        : (trip.days || []).reduce(function (n, d) { return n + ((d.photos && d.photos.length) || 0); }, 0);
    }
    trip.photoCount = count;
    return count;
  }
  async function renderLibrary() {
    libList.innerHTML = '';
    if (!state.trips.length) {
      libList.innerHTML = '<div class="lib-empty"><b>아직 저장된 여행이 없어요.</b><span>위 <i>새 여행 시작</i> 버튼으로 첫 여행을 만들어 보세요.</span></div>';
      return;
    }
    for (const t of state.trips) {
      const count = await libraryCount(t);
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
  /** data: URL → Blob (동기 · v21) — iOS Safari 에서 fetch(dataUrl) 이 메모리·실패 위험이 있어 atob 로 직접 푼다 */
  function dataUrlToBlob(dataUrl) {
    const s = String(dataUrl || '');
    const m = /^data:([^;,]*)(;base64)?,/.exec(s);
    if (!m) return null;
    const mime = m[1] || 'application/octet-stream';
    const body = s.slice(m[0].length);
    try {
      if (m[2]) {
        const bin = atob(body);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: mime });
      }
      return new Blob([decodeURIComponent(body)], { type: mime });
    } catch (e) { return null; }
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
      if (p.captionEdited) o.captionEdited = true;
      if (p.placeEdited) o.placeEdited = true;
      // v21 — 중복 연결(dupOf · 불러올 때 새 id 로 재매핑) · 구글 포토 메타(gp) · 파일 정보 보존
      if (p.dupOf) o.dupOf = p.dupOf;
      if (p.gp) { o.gp = p.gp; o.thumbUrl = p.thumbUrl || ''; if (p.src) o.src = p.src; }
      if (p.fileName) o.fileName = p.fileName;
      if (p.fileSize != null) o.fileSize = p.fileSize;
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
    toast('보고 있는 여행을 파일로 내보냈어요');
  }
  /** 저장된 layoutPlan 안의 사진 id(highlights·groups)를 새 id 로 다시 매핑한다 (v21) */
  function remapLayoutPlan(plan, idMap) {
    if (!plan || typeof plan !== 'object') return null;
    const out = {};
    if (Array.isArray(plan.highlights)) out.highlights = plan.highlights.map(function (id) { return idMap.get(id); }).filter(Boolean);
    if (Array.isArray(plan.groups)) {
      out.groups = plan.groups.map(function (g) { return (Array.isArray(g) ? g : []).map(function (id) { return idMap.get(id); }).filter(Boolean); }).filter(function (g) { return g.length; });
    }
    return out;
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
      const srcPhotos = data.photos || [];
      srcPhotos.forEach(function (p) { if (p && p.id) idMap.set(p.id, uid('p')); });
      for (const p of srcPhotos) {
        if (!p || !p.id) continue;
        const nid = idMap.get(p.id);
        // v21 — fetch(dataUrl) 대신 동기 dataUrlToBlob (iOS Safari 메모리/실패 방지)
        let blob = null;
        if (p.dataUrl) blob = dataUrlToBlob(p.dataUrl);
        if (blob && blob.size > 0) newBlobs.push({ id: nid, blob: blob });
        const np = {
          id: nid, tripId: newId, url: blob ? null : (p.url || null), date: p.date, takenAt: p.takenAt,
          lat: p.lat, lng: p.lng, caption: p.caption || '', place: p.place || '', w: p.w, h: p.h, name: p.name || '',
          removed: p.removed || null, manual: p.manual || null, timeFromFile: p.timeFromFile || false,
          captionEdited: p.captionEdited === true, placeEdited: p.placeEdited === true
        };
        // v21 — 중복 연결·구글 포토 메타·파일 정보 보존
        if (p.dupOf) np.dupOf = idMap.get(p.dupOf) || null;
        if (p.gp) { np.gp = p.gp; np.thumbUrl = p.thumbUrl || ''; if (p.src) np.src = p.src; }
        if (p.fileName) np.fileName = p.fileName;
        if (p.fileSize != null) np.fileSize = p.fileSize;
        newPhotos.push(np);
      }
      newTrip.days.forEach(function (d) {
        d.id = uid('d');
        d.photos = (d.photos || []).map(function (pid) { return idMap.get(pid); }).filter(Boolean);
        // v21 — layoutPlan(하이라이트·묶음)의 사진 id 도 새 id 로 보존
        if (d.layoutPlan) {
          const lp = remapLayoutPlan(d.layoutPlan, idMap);
          if (lp && ((lp.highlights && lp.highlights.length) || (lp.groups && lp.groups.length))) d.layoutPlan = lp;
          else delete d.layoutPlan;
        }
      });
      newTrip.coverPhotoId = newTrip.coverPhotoId ? (idMap.get(newTrip.coverPhotoId) || null) : null;
      if (newTrip.aiJob) delete newTrip.aiJob;
      const newById = new Map(newPhotos.map(function (p) { return [p.id, p]; }));
      let keptN = 0;
      newTrip.days.forEach(function (d) {
        d.photos.forEach(function (pid) { const np = newById.get(pid); if (np && !np.removed) keptN += 1; });
      });
      newTrip.photoCount = keptN;
      if (!newTrip.days.some(function (d) { return d.photos.length; }) && !newTrip.coverPhotoId) throw new Error('no photos');
      await db.put('trips', newTrip);
      if (newBlobs.length) await db.putMany('blobs', newBlobs);
      await db.putMany('photos', newPhotos);
      closeLibrary();
      await loadTrip(newId);
      toast('여행을 불러왔어요');
    } catch (e) {
      console.warn('[import] failed', e);
      toast('여행 파일을 읽지 못했어요');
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
      if (!mgEls.runOrganize) return;
      if (disabled !== undefined) {
        mgEls.runOrganize.disabled = !!disabled;
        if (mgEls.resume) mgEls.resume.disabled = !!disabled;
      }
      if (text) mgEls.runOrganize.textContent = text;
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
    if (dupSheet && !dupSheet.hidden) closeDupSheet();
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
    const isDup = isOut && p.removed === 'ai';
    const badges = [];
    if (isCover) badges.push('<span class="mg-badge b-cover">표지</span>');
    if (isOut) badges.push('<span class="mg-badge ' + (isDup ? 'b-dup' : 'b-manual') + '">' + (isDup ? 'AI 중복' : '내가 뺌') + '</span>');
    const actions = [];
    if (isOut) {
      actions.push('<button class="mg-mini" type="button" data-mg-keep="' + esc(p.id) + '">살리기</button>');
      if (isDup) actions.push('<button class="mg-mini dup" type="button" data-mg-compare="' + esc(p.id) + '">비교</button>');
    } else {
      if (!isCover) actions.push('<button class="mg-mini" type="button" data-mg-cover="' + esc(p.id) + '">표지 지정</button>');
      actions.push('<button class="mg-mini warn" type="button" data-mg-out="' + esc(p.id) + '">빼기</button>');
    }
    const num = state.photoNo.get(p.id);
    return '<div class="mg-card' + (isCover ? ' is-cover' : '') + (isDup ? ' is-dup' : '') + '" data-mg-card="' + esc(p.id) + '"' +
      (isDup ? ' data-mg-dup="' + esc(p.id) + '" role="button" tabindex="0" title="중복 사진 비교 — 눌러서 골라 바꾸기"' : '') + '>' +
      '<div class="mg-thumb"><img src="' + V.photo.thumb(p) + '" data-pid="' + esc(p.id) + '" alt="" loading="lazy">' +
        (num ? '<span class="mg-no">' + pad2(num) + '</span>' : '') + badges.join('') + '</div>' +
      '<div class="mg-meta"><span class="mg-when">' + esc(fmtWhen(p)) + '</span>' + (isDup ? '<span class="mg-dupcue">눌러서 비교</span>' : '') + '</div>' +
      '<div class="mg-actions">' + actions.join('') + '</div></div>';
  }
  /** 사진 관리 시트 상단 요약에 붙는 ✨ AI 정리 결과 — 마지막 실행에서 고른 항목(ai.opts)만 보여 준다.
      dedup 을 꺼 두고 돌렸으면 "중복 0장 제외" 같은 오해 소지 문구를 붙이지 않는다. */
  function aiRunSuffix(aiRun) {
    if (!aiRun || aiRun.duplicates == null) return '';
    const o = V.ai.normOpts(aiRun.opts);
    const bits = [];
    if (o.dedup) bits.push('중복 ' + aiRun.duplicates + '장 제외');
    if (o.captions) bits.push('캡션 ' + aiRun.captions + '장');
    if (!bits.length) {
      if (o.copy) bits.push('제목·글');
      if (o.places) bits.push('장소 ' + (aiRun.places || 0) + '곳');
      if (o.layout) bits.push('하이라이트 ' + (aiRun.highlights || 0) + '장');
    }
    return ' · ✨ AI 정리됨 (' + (bits.join(' · ') || '선택 항목') + ')';
  }

  /* ---------- v24: AI로 정리 항목 체크박스 — 기본 모두 켜짐, 멈춘 작업이 있으면 그 job.opts 로 잠금 ---------- */
  const AI_OPT_DEFS = [
    { key: 'dedup', label: '중복 제외' },
    { key: 'captions', label: '캡션' },
    { key: 'copy', label: '제목·글' },
    { key: 'places', label: '장소 다듬기' },
    { key: 'layout', label: '하이라이트' }
  ];
  const AI_OPT_HINT_ON = '중복 제외 체크 시 빼기·살리기 포함 전체를 새로 분류해요';
  const AI_OPT_HINT_OFF = '중복 제외 해제됨 — 지금 포함/제외 상태 그대로 둬요';
  function aiOptsView() {
    const trip = state.trip;
    const job = (trip && trip.aiJob) ? trip.aiJob : null;
    const busyNow = !!(V.ai && V.ai.isBusy && V.ai.isBusy());
    return {
      eff: V.ai.normOpts(job ? job.opts : state.aiOpts),
      locked: !!job || busyNow,
      hasJob: !!job,
      busy: busyNow
    };
  }
  function paintAiOpts() {
    if (!mgEls.opts || !V.ai) return;
    const vw = aiOptsView();
    const eff = vw.eff;
    mgEls.opts.querySelectorAll('input[data-ai-opt]').forEach(function (cb) {
      const on = !!eff[cb.dataset.aiOpt];
      cb.checked = on;
      cb.disabled = vw.locked;
      const lab = cb.closest('.ai-opt');
      if (lab) {
        lab.classList.toggle('is-on', on);
        lab.classList.toggle('is-locked', vw.locked);
      }
    });
    // 도움말 한 줄 — 중복 제외를 켜면 빼기·살리기까지 포함해 전체를 새로 분류한다는 것을 분명히 (수동 조정이 있으면 몇 장인지도)
    if (mgEls.optHint) {
      let hint = AI_OPT_HINT_ON;
      let manualN = 0;
      if (eff.dedup && state.trip) {
        tripPhotos(state.trip).forEach(function (p) { if (p.manual === 'out' || p.manual === 'keep') manualN += 1; });
      }
      if (!eff.dedup) hint = AI_OPT_HINT_OFF;
      else if (manualN > 0) hint += ' · 수동 ' + manualN + '장 포함';
      mgEls.optHint.textContent = hint;
      mgEls.optHint.classList.toggle('is-off', !eff.dedup);
      mgEls.optHint.classList.toggle('has-manual', eff.dedup && manualN > 0);
    }
    const active = AI_OPT_DEFS.filter(function (d) { return eff[d.key]; });
    if (mgEls.sub) {
      if (!active.length) {
        mgEls.sub.textContent = '적용할 항목을 하나 이상 선택해 주세요';
        mgEls.sub.classList.add('is-warn');
      } else if (vw.hasJob) {
        mgEls.sub.textContent = '멈춘 AI 정리의 선택 항목 — ' + active.map(function (d) { return d.label; }).join(' · ');
        mgEls.sub.classList.remove('is-warn');
      } else if (active.length === AI_OPT_DEFS.length) {
        mgEls.sub.textContent = '중복 제외 + 캡션·제목·글 + 장소 다듬기 + 하이라이트까지 한 번에';
        mgEls.sub.classList.remove('is-warn');
      } else {
        mgEls.sub.textContent = '선택한 ' + active.length + '개 항목만 적용 — ' + active.map(function (d) { return d.label; }).join(' · ');
        mgEls.sub.classList.remove('is-warn');
      }
    }
    if (mgEls.runOrganize && !vw.busy) {
      mgEls.runOrganize.disabled = vw.hasJob || !active.length;   // 끊긴 작업이 있으면 먼저 「이어서 완료하기」로 마무리한다
      mgEls.runOrganize.title = active.length
        ? '선택한 항목만 AI가 처리해요 — ' + active.map(function (d) { return d.label; }).join(' · ') + '. 직접 고친 글은 그대로이고, 체크한 항목만 바뀌어요.'
        : '적용할 항목을 하나 이상 선택해 주세요';
    }
  }
  function renderManageSheet() {
    const trip = state.trip;
    if (!trip || manageSheet.hidden) return;
    const ai = V.ai;
    const photos = tripPhotos(trip);
    const kept = photos.filter(isKeptPhoto);
    const out = photos.filter(function (p) { return !isKeptPhoto(p); });
    const aiRun = (trip.ai && trip.ai.duplicates != null) ? trip.ai : null;
    mgEls.summary.textContent = '포함 ' + kept.length + '장 · 제외 ' + out.length + '장' + aiRunSuffix(aiRun);

    const cfg = ai.config();
    const hasKey = Boolean(cfg.key);
    mgEls.hint.hidden = hasKey;
    mgEls.state.hidden = !hasKey;
    if (hasKey) mgEls.state.textContent = '연결됨 · 끝 4자리 ' + cfg.key.slice(-4) + ' · ' + cfg.model;
    mgEls.keyOpen.textContent = hasKey ? '키 변경' : '🔑 Gemini 키 입력';
    if (document.activeElement !== mgEls.model) mgEls.model.value = cfg.model;

    const js = ai.jobState(trip);
    const busyNow = ai.isBusy();
    // 두 AI 버튼은 항상 같은 이름으로 상시 노출 — 스스로 이름을 바꾸지 않는다 (v17)
    if (js) {
      mgEls.resumeRow.hidden = false;
      mgEls.resume.textContent = '▶ 이어서 완료하기 (' + js.donePhotos + ' / ' + js.totalPhotos + '장 완료)';
      mgEls.resumeSub.textContent = '✨ AI로 정리';
      mgEls.resume.disabled = busyNow;
    } else {
      mgEls.resumeRow.hidden = true;
    }
    if (!busyNow) {
      mgEls.runOrganize.textContent = '✨ AI로 정리';
      if (!aiNoteText && js) {
        aiNoteText = 'AI 정리가 ' + js.donePhotos + ' / ' + js.totalPhotos + '장까지 저장돼 있어요 — 「이어서 완료하기」를 누르면 이어서 완료해요.';
        aiNoteError = false;
      }
    }
    // v24 — 항목 체크박스 상태 · 안내문 · 버튼 잠금(0개 선택 · 이어하기 대기)을 한 곳에서 갱신
    paintAiOpts();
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
      if (showGp) mgEls.gpNote.innerHTML = '📍 구글 포토에서 불러온 사진에는 <b>촬영 위치(GPS)</b>가 함께 오지 않아요 — 사진을 눌러 <b>장소</b>를 적거나, 사진 편집 시트의 <b>📍 핀 찍기</b>로 앱 안 지도에 핀을 꽂으면 동선 지도에 표시돼요.';
    }

    const list = state.mgTab === 'out' ? out : kept;
    if (list.length) {
      const dupHint = (state.mgTab === 'out' && list.some(function (p) { return p.removed === 'ai'; }))
        ? '<p class="mg-duphint">중복으로 제외된 사진을 누르면 나란히 놓고 비교해서 골라 바꿀 수 있어요.</p>' : '';
      mgEls.body.innerHTML = dupHint + '<div class="mg-grid">' + list.map(function (p) { return mgCardHTML(p, state.mgTab === 'out'); }).join('') + '</div>';
    } else if (state.mgTab === 'out') {
      mgEls.body.innerHTML = '<div class="mg-empty">제외된 사진이 없어요 — 모두 포함돼 있어요.</div>';
    } else {
      mgEls.body.innerHTML = '<div class="mg-empty">아직 사진이 없어요 — 사진을 올리면 AI로 저널을 정리할 수 있어요.</div>';
    }
    if (V.photo && V.photo.checkDom) V.photo.checkDom(mgEls.body);
  }
  async function mgSetOut(pid) {
    const p = state.photos.get(pid); if (!p) return;
    p.removed = 'manual'; p.manual = 'out'; p.dupOf = null; markDirtyPhoto(p);
    ensureCoverKept();
    await saveNow(); renderBook(); renderManageSheet(); toast('사진을 뺐어요');
  }
  async function mgSetKeep(pid) {
    const p = state.photos.get(pid); if (!p) return;
    p.removed = null; p.manual = 'keep'; p.dupOf = null; markDirtyPhoto(p);
    await saveNow(); renderBook(); renderManageSheet(); toast('사진을 되살렸어요');
  }
  async function mgSetCover(pid) {
    const p = state.photos.get(pid); if (!p) return;
    state.trip.coverPhotoId = p.id;
    await saveNow(); renderBook(); renderManageSheet(); toast('표지 사진으로 정했어요');
  }

  /* ---------- 중복 사진 비교 시트 (#dupSheet) — 제외된 AI 중복과 채택 사진을 나란히 놓고 골라 바꾼다 ---------- */
  function photoDayOf(pid) {
    const days = (state.trip && state.trip.days) || [];
    for (let i = 0; i < days.length; i += 1) if ((days[i].photos || []).indexOf(pid) >= 0) return days[i];
    return null;
  }
  function findPhotoAny(pid) {
    if (!pid) return null;
    if (state.photos.get(pid)) return state.photos.get(pid);
    const k = String(pid).toLowerCase();
    let hit = null;
    tripPhotos(state.trip).forEach(function (p) { if (!hit && String(p.id).toLowerCase() === k) hit = p; });
    return hit;
  }
  /** 예전 저장본(dupOf 없음)을 위해 — 같은 날의 포함 사진 중 촬영 시각이 가장 가까운 사진 */
  function nearestKeptPhoto(p) {
    const day = photoDayOf(p.id);
    if (!day) return null;
    const pt = V.photo.time(p);
    let best = null, bestD = Infinity;
    keptPids(day).forEach(function (id) {
      if (id === p.id) return;
      const k = state.photos.get(id);
      if (!k) return;
      const d = Math.abs(V.photo.time(k) - pt);
      if (d < bestD) { bestD = d; best = k; }
    });
    return best;
  }
  function dupRepOf(p) {
    if (!p) return { rep: null, legacy: true };
    if (p.dupOf) {
      const r = findPhotoAny(p.dupOf);
      if (r && r.id !== p.id && isKeptPhoto(r)) return { rep: r, legacy: false };
    }
    return { rep: nearestKeptPhoto(p), legacy: true };
  }
  function dupGroupFor(pid) {
    const p = state.photos.get(pid);
    if (!p) return null;
    if (isKeptPhoto(p)) return { rep: p, legacy: false, members: [p], selected: p };
    const res = dupRepOf(p);
    const rep = res.rep;
    const day = photoDayOf(pid);
    const inDay = {};
    ((day && day.photos) || []).forEach(function (id) { inDay[id] = true; });
    const members = [];
    const seen = {};
    const push = function (q) { if (q && !seen[q.id] && inDay[q.id]) { seen[q.id] = true; members.push(q); } };
    if (rep) push(rep);
    push(p);
    tripPhotos(state.trip).forEach(function (q) {
      if (q.id === p.id || (rep && q.id === rep.id)) return;
      if (q.removed !== 'ai' || !inDay[q.id]) return;
      if (res.legacy) {
        const rr = dupRepOf(q).rep;
        if (rr && rep && rr.id === rep.id) push(q);
      } else if (q.dupOf && rep && String(q.dupOf).toLowerCase() === String(rep.id).toLowerCase()) {
        push(q);
      }
    });
    members.sort(function (a, b) {
      if (rep && a.id === rep.id) return -1;
      if (rep && b.id === rep.id) return 1;
      return V.photo.time(a) - V.photo.time(b);
    });
    return { rep: rep, legacy: res.legacy, members: members, selected: p };
  }
  function dupInfoLine(p) {
    const bits = [];
    if (p.w && p.h) bits.push(p.w + ' × ' + p.h);
    const nm = String(p.fileName || p.name || '').trim();
    if (nm) bits.push(nm);
    return bits.join(' · ');
  }
  function dupCardHTML(p, grp) {
    const isRep = !!(grp.rep && grp.rep.id === p.id);
    const kept = isKeptPhoto(p);
    const num = state.photoNo.get(p.id);
    const badge = kept
      ? '<span class="dup-badge b-kept">' + (isRep ? '채택 중' : '포함됨') + '</span>'
      : '<span class="dup-badge b-out">제외됨</span>';
    const info = dupInfoLine(p);
    return '<div class="dup-card' + (isRep ? ' is-kept' : '') + '" data-dup-card="' + esc(p.id) + '">' +
      '<div class="dup-thumb"><img src="' + V.photo.thumb(p) + '" data-pid="' + esc(p.id) + '" alt="">' + badge +
        (num ? '<span class="dup-no">' + pad2(num) + '</span>' : '') + '</div>' +
      '<div class="dup-meta"><span class="dup-when">' + esc(fmtWhen(p)) + '</span>' +
        (info ? '<span class="dup-res">' + esc(info) + '</span>' : '') + '</div>' +
      (isRep ? '<div class="dup-hold">지금 매거진에 들어 있어요</div>' : '<button class="dup-pick" type="button" data-dup-swap="' + esc(p.id) + '">이 사진으로 교체</button>') +
    '</div>';
  }
  function renderDupSheet() {
    if (!dupSheet || dupSheet.hidden || !dupSheetPid) return;
    const grp = dupGroupFor(dupSheetPid);
    if (!grp) { closeDupSheet(); return; }
    if (dupEls.sub) {
      dupEls.sub.textContent = grp.legacy
        ? '가까운 사진과 비교 — 같은 날 찍은 포함 사진 중 시각이 가장 가까운 사진이에요.'
        : 'AI가 중복으로 제외한 컷과 채택된 사진이에요 — 더 마음에 드는 사진으로 바꿀 수 있어요.';
    }
    dupEls.grid.innerHTML = grp.members.map(function (p) { return dupCardHTML(p, grp); }).join('');
    const alt = grp.members.filter(function (m) { return !isKeptPhoto(m); });
    if (dupEls.both) { dupEls.both.hidden = !alt.length; dupEls.both.disabled = !alt.length; }
    if (V.photo && V.photo.checkDom) V.photo.checkDom(dupEls.grid);
  }
  function openDupSheet(pid) {
    if (!state.trip) return;
    const p = state.photos.get(pid);
    if (!p || p.removed !== 'ai') return;
    dupSheetPid = pid;
    dupSheet.hidden = false;
    renderDupSheet();
  }
  function closeDupSheet() {
    if (!dupSheet || dupSheet.hidden) return;
    dupSheet.hidden = true;
    dupSheetPid = null;
  }
  async function dupSwap(pid) {
    const chosen = state.photos.get(pid);
    if (!chosen || !state.trip) return;
    const grp = dupGroupFor(dupSheetPid || pid);
    const oldRep = grp && grp.rep && grp.rep.id !== chosen.id ? grp.rep : null;
    chosen.removed = null; chosen.manual = 'keep'; chosen.dupOf = null; markDirtyPhoto(chosen);
    if (oldRep) {
      oldRep.removed = 'manual'; oldRep.manual = 'out'; oldRep.dupOf = chosen.id; markDirtyPhoto(oldRep);
      tripPhotos(state.trip).forEach(function (q) {
        if (q.id === chosen.id || q.id === oldRep.id) return;
        if (q.removed === 'ai' && q.dupOf && String(q.dupOf).toLowerCase() === String(oldRep.id).toLowerCase()) {
          q.dupOf = chosen.id; markDirtyPhoto(q);
        }
      });
    }
    ensureCoverKept();
    await saveNow(); renderBook(); renderManageSheet(); closeDupSheet(); toast('이 사진으로 교체했어요');
  }
  async function dupKeepBoth() {
    if (!state.trip || !dupSheetPid) return;
    const grp = dupGroupFor(dupSheetPid);
    if (!grp) { closeDupSheet(); return; }
    grp.members.forEach(function (m) {
      if (!isKeptPhoto(m)) { m.removed = null; m.manual = 'keep'; markDirtyPhoto(m); }
      m.dupOf = null;
    });
    await saveNow(); renderBook(); renderManageSheet(); closeDupSheet(); toast('둘 다 남겼어요');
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
    aiUI.note('저장했어요. 이제 ✨ AI로 정리를 누를 수 있어요.', false);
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
  function printPhotoCell(p, no, hi) {
    return '<div class="print-cell' + (hi ? ' hi' : '') + '"><div class="ph"><img src="' + V.photo.src(p) + '" data-pid="' + esc(p.id) + '" alt=""></div>' + printCap(p, no) + '</div>';
  }
  function printSig() {
    if (!state.trip) return '';
    const t = state.trip;
    // 인쇄 내용에 영향을 주는 값을 모두 서명에 넣는다 — 제목을 바꿔 저장되기 전에 바로 인쇄해도 미리 만든 인쇄물이 낡지 않는다
    const bits = [t.id, t.title || '', t.subtitle || '', displayPeriod(t), t.city || '', t.intro || '', t.kicker || '', t.coverPhotoId || '', String(t.updatedAt || 0)];
    (t.days || []).forEach(function (d) {
      bits.push(d.date + '|' + (d.title || '') + '|' + (d.note || ''));
      // v19 — AI 하이라이트·페이지 묶음도 인쇄 페이지 나눔을 바꾸므로 서명에 넣는다
      const lp = d.layoutPlan && typeof d.layoutPlan === 'object' ? d.layoutPlan : null;
      if (lp) bits.push('LP:' + (lp.highlights || []).join(',') + '|' + (lp.groups || []).map(function (g) { return g.join('+'); }).join(','));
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
      (cover ? '<div class="pc-bg"><img src="' + V.photo.src(cover) + '" data-pid="' + esc(cover.id) + '" alt=""></div>' : '') +
      '<div class="pc-content">' +
        '<div class="pc-kicker">' + esc(trip.kicker || seasonKicker(trip.days)) + '</div>' +
        '<h1 class="pc-title">' + esc(trip.title || '') + '</h1>' +
        '<div class="pc-sub">' + esc(trip.subtitle || '') + '</div>' +
        '<div class="pc-foot"><span><b>PERIOD</b>' + esc(displayPeriod(trip)) + '</span><span><b>PLACE</b>' + esc(trip.city || '') + '</span><span><b>JOURNEY</b>' + st.days + '일 · ' + st.photos + '장 · ' + st.places + '곳</span></div>' +
      '</div></section>');

    /* 쪽수 — 01 표지 · 02 목차/동선 · 날짜별 가로 펼침면(+ 이어지는 사진면: 레이아웃 엔진의 1·2·3·4장 페이지) · 마지막 FIN */
    const layouts = computeDayLayouts(trip);
    let pg = 2;
    const dayPages = trip.days.map(function (day, di) {
      if (dayIsEmpty(day)) return { start: 0, contN: 0, hidden: true };
      pg += 1;
      const start = pg;
      const contN = Math.max(0, layouts[di].pages.length - 1);
      pg += contN;
      return { start: start, contN: contN };
    });
    pg += 1;
    const finPage = pg;

    const tocRows = trip.days.map(function (day, di) {
      if (dayIsEmpty(day)) return '';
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
      if (dayIsEmpty(day)) return;   // v23 — 포함 사진이 0장인 빈 날짜는 인쇄·PDF 쪽도 만들지 않는다
      const photos = keptPids(day).map(function (id) { return state.photos.get(id); }).filter(Boolean);
      const hero = photos[0];
      const dayLabel = 'DAY ' + pad2(di + 1);
      const shortDate = u.dateShort(day.date);
      const keptN = keptPids(day).length;
      const pages = layouts[di].pages;
      const first = pages[0] || null;
      const cell = function (p, hi) { return printPhotoCell(p, state.photoNo.get(p.id) || 1, hi); };
      const gridHTML = first
        ? '<div class="print-grid ' + first.printCls + '">' + first.ids.map(function (id) { const p = state.photos.get(id); return p ? cell(p, (first.hiIds || []).indexOf(id) >= 0) : ''; }).join('') + '</div>'
        : '<div class="print-empty-grid"><span>사진을 더 올리면 이 페이지에 나란히 놓아요</span></div>';
      parts.push('<section class="print-page print-spread print-day" data-day="' + di + '">' +
        '<div class="ps-gutter" aria-hidden="true"></div>' +
        '<div class="ps-spread">' +
          '<div class="ps-half ps-left"><div class="ps-inner print-opener">' +
            '<div class="print-day-head"><span class="print-pill">' + dayLabel + '</span><span class="print-day-date">' + u.dateEditorial(day.date) + '</span>' + (layouts[di].heroId && planHighlights(day).indexOf(layouts[di].heroId) >= 0 ? '<span class="print-pick">EDITOR’S PICK</span>' : '') + '</div>' +
            '<h2 class="print-day-title">' + esc(day.title || '') + '</h2>' +
            /* v20 — 인쇄 날짜 펼침면 왼쪽(오프너)에 EDITOR’S NOTE, 오른쪽(첫 갤러리)은 사진만 */
            (day.note ? '<div class="print-opener-note"><div class="print-galhead"><span class="print-gal-kicker">EDITOR’S NOTE</span><span class="print-day-date">' + shortDate + '</span></div><p class="print-note">' + esc(day.note) + '</p></div>' : '') +
            (hero ? '<div class="print-hero"><div class="ph"><img src="' + V.photo.src(hero) + '" data-pid="' + esc(hero.id) + '" alt=""></div>' + printCap(hero, state.photoNo.get(hero.id) || 1) + '</div>' : '<div class="print-empty">이 날의 사진을 더 올려보세요</div>') +
            '<footer class="print-foot"><span>' + title + '</span><span>' + dayLabel + ' — ' + shortDate + '</span></footer>' +
          '</div></div>' +
          '<div class="ps-half ps-right"><div class="ps-inner print-gallery">' +
            gridHTML +
            '<footer class="print-foot"><span>' + dayLabel + ' — ' + shortDate + '</span><span>' + keptN + ' PHOTO' + (keptN === 1 ? '' : 'S') + ' · ' + pad2(dayPages[di].start) + '</span></footer>' +
          '</div></div>' +
        '</div>' +
      '</section>');
      /* 이어지는 사진면 — 2×2 고정이 아니라 레이아웃 엔진이 고른 1·2·3·4장 페이지 그대로 */
      pages.slice(1).forEach(function (pgd, ci) {
        parts.push('<section class="print-page print-cont" data-day="' + di + '" data-layout="' + pgd.key + '"' + (pgd.highlight ? ' data-highlight="1"' : '') + '>' +
          '<div class="print-day-head"><span class="print-pill">' + dayLabel + '</span><span class="print-day-date">' + u.dateEditorial(day.date) + ' · CONTINUED</span>' + (pgd.highlight ? '<span class="print-pick">EDITOR’S PICK</span>' : '') + '</div>' +
          '<div class="print-grid ' + pgd.printCls + '">' + pgd.ids.map(function (id) { const p = state.photos.get(id); return p ? cell(p, (pgd.hiIds || []).indexOf(id) >= 0) : ''; }).join('') + '</div>' +
          '<footer class="print-foot"><span>' + title + ' · ' + dayLabel + ' — ' + shortDate + '</span><span>' + pad2(dayPages[di].start + 1 + ci) + '</span></footer>' +
        '</section>');
      });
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
  /** v21 — 인쇄용 DOM 을 미리 만들지 않는다. PDF 저장 버튼은 js/pdf.js 가 화면 그대로 세로형 PDF 를 직접 만든다.
      (메모리·속도 절약을 위해 schedulePrintBuild 는 아무 일도 하지 않는다. buildPrint 는 호환용으로 남겨 둔다) */
  function schedulePrintBuild() { /* v21: no-op — js/pdf.js 직접 생성 */ }
  /**
   * PDF 저장 (v21 — 세로형 직접 생성)
   * window.print() 를 쓰지 않고, 화면의 `01 / N ~ N / N` 페이지 그대로를 PDF 파일로 만들어
   * 모바일에서는 공유 시트(파일에 저장·카톡), 데스크톱에서는 자동 다운로드한다.
   */
  function printBook() {
    if (!state.trip) return;
    if (V.pdf && V.pdf.exportVertical) { V.pdf.exportVertical(state); return; }
    console.warn('[pdf] js/pdf.js 가 없어 PDF를 만들 수 없어요');
  }

  /* ------------------------------------------------------------------------
     10-B. 풀스크린 슬라이드쇼 (v18)
     ------------------------------------------------------------------------
     - 유지(빼기 제외) 사진을 날짜·순서대로 어두운 전체 화면(#14110e)에서 크로스페이드 + 미세한 Ken Burns 로.
     - 기본 4초 자동 넘김 · 일시정지/재생 · 이전/다음 · 카운터 · 닫기 · 화면 탭으로 컨트롤 표시/숨김.
     - 좌우 스와이프·키보드 ←/→/Space/Escape 지원. 깨진 사진은 img[data-pid] 로 전역 error 핸들러가 blobs 에서 복구한다. */
  const SLIDE_MS = 4000;
  const slide = { open: false, list: [], index: 0, playing: true, timer: null, front: 'a', chromeHidden: false, token: 0, swipedAt: 0 };
  function slideshowPhotos() {
    if (!state.trip) return [];
    return tripPhotos(state.trip).filter(isKeptPhoto);
  }
  function slideDayLabel(p) {
    const days = (state.trip && state.trip.days) || [];
    const di = days.findIndex(function (d) { return d.date === p.date || (d.photos || []).indexOf(p.id) >= 0; });
    const shortDate = p.date ? u.dateShort(p.date) : '';
    if (di < 0) return shortDate;
    return 'DAY ' + pad2(di + 1) + (shortDate ? ' · ' + shortDate : '');
  }
  function slideLayer(name) { return name === 'a' ? slideEls.layerA : slideEls.layerB; }
  function slideImg(name) { return name === 'a' ? slideEls.imgA : slideEls.imgB; }
  function slideSchedule() {
    clearTimeout(slide.timer);
    slide.timer = null;
    if (!slide.open || !slide.playing || slide.list.length < 2) return;
    slide.timer = setTimeout(function () { slideShow(slide.index + 1, 1); }, SLIDE_MS);
  }
  function paintSlideCaption(p) {
    const day = slideDayLabel(p);
    slideEls.day.textContent = day;
    slideEls.day.hidden = !day;
    const place = String(p.place || '').trim();
    slideEls.place.textContent = place;
    slideEls.place.hidden = !place;
    const cap = String(p.caption || '').trim();
    slideEls.text.textContent = cap;
    slideEls.text.hidden = !cap;
    slideEls.count.textContent = (slide.index + 1) + ' / ' + slide.list.length;
  }
  function paintSlidePlay() {
    // 아이콘은 인라인 SVG (재생/일시정지 모양은 .is-paused 클래스로 CSS 가 바꾼다) — 이모지 텍스트 없음
    const label = slide.playing ? '일시정지' : '재생';
    if (slideEls.playLabel) slideEls.playLabel.textContent = label;
    slideEls.play.setAttribute('aria-label', label);
    slideEls.play.setAttribute('aria-pressed', slide.playing ? 'true' : 'false');
    slideOverlay.classList.toggle('is-paused', !slide.playing);
  }
  function slideShow(index) {
    const n = slide.list.length;
    if (!n) return;
    slide.index = ((index % n) + n) % n;
    const p = slide.list[slide.index];
    const back = slide.front === 'a' ? 'b' : 'a';
    const imgEl = slideImg(back);
    const token = ++slide.token;
    slide.front = back;
    imgEl.dataset.pid = p.id;
    imgEl.alt = p.caption || p.place || '여행 사진';
    imgEl.classList.remove('kb-a', 'kb-b');
    imgEl.src = V.photo.src(p);
    void imgEl.offsetWidth; // Ken Burns 애니메이션을 처음부터 다시 시작
    imgEl.classList.add(slide.index % 2 === 0 ? 'kb-a' : 'kb-b');
    const reveal = function () {
      if (token !== slide.token) return;
      slideEls.layerA.classList.toggle('is-active', back === 'a');
      slideEls.layerB.classList.toggle('is-active', back === 'b');
      if (V.photo && V.photo.checkDom) V.photo.checkDom(slideOverlay);
    };
    // 디코드를 기다리지 않고 60ms 뒤 크로스페이드 시작 (디코드가 끝나면 더 빠르게 · 오류가 나도 멈추지 않게)
    setTimeout(reveal, 60);
    if (imgEl.decode) imgEl.decode().then(reveal, reveal);
    paintSlideCaption(p);
    slideOverlay.dataset.index = String(slide.index);
    slideSchedule();
  }
  function openSlideshow() {
    if (!state.trip) return;
    const list = slideshowPhotos();
    if (!list.length) { toast('슬라이드쇼로 볼 사진이 없어요'); return; }
    if (!manageSheet.hidden) closeManageSheet();
    if (!photoSheet.hidden) closePhotoSheet();
    if (!pinSheet.hidden) closePinSheet();
    if (!uploadSheet.hidden) closeUploadSheet();
    if (!librarySheet.hidden) closeLibrary();
    if (dupSheet && !dupSheet.hidden) closeDupSheet();
    slide.list = list;
    slide.index = 0;
    slide.playing = true;
    slide.chromeHidden = false;
    slide.front = 'a';
    slide.token += 1;
    slideEls.layerA.classList.remove('is-active');
    slideEls.layerB.classList.remove('is-active');
    slideEls.imgA.removeAttribute('data-pid');
    slideEls.imgB.removeAttribute('data-pid');
    slideOverlay.hidden = false;
    slide.open = true;
    slideOverlay.classList.remove('chrome-hidden');
    paintSlidePlay();
    slideShow(0);
  }
  function closeSlideshow() {
    if (!slide.open && slideOverlay.hidden) return;
    slide.open = false;
    clearTimeout(slide.timer); slide.timer = null;
    slide.token += 1;
    slideOverlay.hidden = true;
    slideOverlay.classList.remove('chrome-hidden', 'is-paused');
    slideEls.layerA.classList.remove('is-active');
    slideEls.layerB.classList.remove('is-active');
    slideEls.imgA.removeAttribute('data-pid'); slideEls.imgB.removeAttribute('data-pid');
    slideEls.imgA.removeAttribute('src'); slideEls.imgB.removeAttribute('src');
    slide.list = [];
    slide.playing = false;
  }
  function toggleSlidePlay() {
    if (!slide.open) return;
    slide.playing = !slide.playing;
    paintSlidePlay();
    slideSchedule();
  }
  function slideNext() { if (slide.open) slideShow(slide.index + 1); }
  function slidePrev() { if (slide.open) slideShow(slide.index - 1); }
  function toggleSlideChrome() {
    slide.chromeHidden = !slide.chromeHidden;
    slideOverlay.classList.toggle('chrome-hidden', slide.chromeHidden);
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
    btnSlide.addEventListener('click', openSlideshow);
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
    psPlace.addEventListener('input', function () { const p = state.photos.get(sheetPhotoId); if (!p) return; p.place = psPlace.value; p.placeEdited = true; markDirtyPhoto(p); const loc = findPhotoLocation(p.id); if (loc) syncTocDay(loc.dayIndex); scheduleSave(); });
    psCaption.addEventListener('input', function () { const p = state.photos.get(sheetPhotoId); if (!p) return; p.caption = psCaption.value; p.captionEdited = true; markDirtyPhoto(p); fitCaptionHeight(); scheduleSave(); });
    if (psPinOpen) psPinOpen.addEventListener('click', function () { if (sheetPhotoId) openPinSheet(sheetPhotoId); });

    // 지도 핀 찍기 시트 (앱 내 Leaflet)
    pinSheet.addEventListener('click', function (e) {
      if (e.target === pinSheet || e.target.closest('[data-close]')) { closePinSheet(); return; }
      const res = e.target.closest('[data-pin-result]');
      if (res) { choosePinResult(Number(res.dataset.pinResult)); return; }
      if (e.target.closest('#pinFoundApply')) { applyPinFound(); return; }
      if (e.target.closest('#pinSearchBtn')) { pinSearch(); return; }
      if (e.target.closest('#pinSaveOne')) { savePinToPhotos(false); return; }
      if (e.target.closest('#pinSaveDay')) { savePinToPhotos(true); return; }
    });
    pinEls.searchInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); pinSearch(); } });
    pinEls.placeInput.addEventListener('input', function () {
      // 비우면 다시 '지도에서 찾는 이름'으로 돌아가고, 적으면 그 이름을 지도 이동에도 지킨다
      pinState.touched = String(pinEls.placeInput.value || '').trim() !== '';
      if (pinEls.placeState) pinEls.placeState.textContent = '';
      if (pinState.touched) hidePinFound();
      else if (pinState.foundPlace) showPinFound(pinState.foundPlace);
    });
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
      const cmpBtn = e.target.closest('[data-mg-compare]');
      if (cmpBtn) { openDupSheet(cmpBtn.dataset.mgCompare); return; }
      const dupCard = e.target.closest('[data-mg-dup]');
      if (dupCard) { openDupSheet(dupCard.dataset.mgDup); return; }
      if (e.target.closest('#mgAdd')) { closeManageSheet(); openUploadSheet('append'); return; }
      if (e.target.closest('#mgPdf')) { printBook(); return; }
      if (e.target.closest('#mgDone')) { closeManageSheet(); return; }
      if (e.target.closest('#aiRunOrganize')) { V.ai.startOrResume(state.aiOpts); return; }
      if (e.target.closest('#aiRunResume')) { V.ai.startOrResume(null); return; }
      if (e.target.closest('#aiKeyOpen')) {
        mgEls.keyPanel.hidden = !mgEls.keyPanel.hidden;
        if (!mgEls.keyPanel.hidden) mgEls.keyInput.focus();
        return;
      }
      if (e.target.closest('#aiKeySave')) { saveKeyFromPanel(); return; }
      if (e.target.closest('#aiKeyTest')) { testKey(); return; }
      if (e.target.closest('#aiKeyClear')) { clearKeyClick(); return; }
    });

    // v24 — AI로 정리 항목 체크박스 (끊긴 작업이 있으면 job.opts 로 잠겨 있으니 바꾸지 않고 다시 그린다)
    if (mgEls.opts) {
      mgEls.opts.addEventListener('change', function (e) {
        const cb = (e.target && e.target.closest) ? e.target.closest('input[data-ai-opt]') : null;
        if (!cb) return;
        const trip = state.trip;
        if ((trip && trip.aiJob) || V.ai.isBusy()) { paintAiOpts(); return; }
        const key = cb.dataset.aiOpt;
        if (key && Object.prototype.hasOwnProperty.call(state.aiOpts, key)) state.aiOpts[key] = cb.checked;
        paintAiOpts();
      });
    }

    // 중복 사진 비교 시트 (#dupSheet)
    if (dupSheet) {
      dupSheet.addEventListener('click', function (e) {
        if (e.target === dupSheet || e.target.closest('[data-close]') || e.target.closest('#dupClose')) { closeDupSheet(); return; }
        const sw = e.target.closest('[data-dup-swap]');
        if (sw) { dupSwap(sw.dataset.dupSwap); return; }
        if (e.target.closest('#dupKeepBoth, [data-dup-both]')) { dupKeepBoth(); return; }
      });
    }

    // slideshow overlay (컨트롤 · 스와이프 · 화면 탭으로 컨트롤 표시/숨김)
    slideOverlay.addEventListener('click', function (e) {
      if (e.target.closest('#slideClose')) { closeSlideshow(); return; }
      if (e.target.closest('#slidePrev')) { slidePrev(); return; }
      if (e.target.closest('#slideNext')) { slideNext(); return; }
      if (e.target.closest('#slidePlay')) { toggleSlidePlay(); return; }
      if (e.target.closest('.slide-chrome')) return;
      if (Date.now() - slide.swipedAt < 450) return;   // 터치 tap 은 touchend 에서 한 번만 처리
      toggleSlideChrome();
    });
    let slideTouch = null;
    slideOverlay.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || (e.target.closest && e.target.closest('button'))) { slideTouch = null; return; }
      slideTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    slideOverlay.addEventListener('touchend', function (e) {
      if (!slideTouch) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - slideTouch.x, dy = t.clientY - slideTouch.y, dt = Date.now() - slideTouch.t;
      slideTouch = null;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        slide.swipedAt = Date.now();
        if (dx < 0) slideNext(); else slidePrev();
      } else if (dt < 350 && Math.abs(dx) < 12 && Math.abs(dy) < 12) {
        slide.swipedAt = Date.now();
        toggleSlideChrome();
      }
    }, { passive: true });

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
      if (slide.open) {
        if (e.key === 'Escape') { e.preventDefault(); closeSlideshow(); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); slideNext(); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); slidePrev(); return; }
        if (e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space') { e.preventDefault(); toggleSlidePlay(); return; }
        return;
      }
      if (e.key === 'Escape') {
        if (dupSheet && !dupSheet.hidden) { closeDupSheet(); return; }
        if (!pinSheet.hidden) { closePinSheet(); return; }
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
      if (!pinSheet.hidden || !photoSheet.hidden || !librarySheet.hidden || !manageSheet.hidden || !uploadSheet.hidden || (dupSheet && !dupSheet.hidden)) return;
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
    window.addEventListener('resize', function () { if (state.map) { try { state.map.invalidateSize(); } catch (e) {} } if (!photoSheet.hidden) fitCaptionHeight(); });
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
  V.keptCount = keptCount;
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
  V.openDupSheet = openDupSheet;
  V.closeDupSheet = closeDupSheet;
  V.dupGroupFor = dupGroupFor;
  V.applyPlaceToDom = applyPlaceToDom;
  V.cityFromPlaces = cityFromPlaces;
  V.fillCityFallback = fillCityFallback;
  V.cityAutoRefresh = cityAutoRefresh;
  V.buildPrint = buildPrint;
  V.buildViews = buildViews;
  V.computeDayLayouts = computeDayLayouts;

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
      openSlideshow: openSlideshow, closeSlideshow: closeSlideshow, slideNext: slideNext, slidePrev: slidePrev,
      toggleSlidePlay: toggleSlidePlay, slideshowPhotos: slideshowPhotos, slideState: slide,
      isKeptPhoto: isKeptPhoto, keptPids: keptPids, tripPhotos: tripPhotos,
      mgSetOut: mgSetOut, mgSetKeep: mgSetKeep, mgSetCover: mgSetCover, parseLatLng: parseLatLng,
      openDupSheet: openDupSheet, closeDupSheet: closeDupSheet, dupGroupFor: dupGroupFor, dupSwap: dupSwap, dupKeepBoth: dupKeepBoth,
      placeGroup: placeGroup, applyPlaceToGroup: applyPlaceToGroup, openPhotoSheet: openPhotoSheet, closePhotoSheet: closePhotoSheet,
      openPinSheet: openPinSheet, closePinSheet: closePinSheet, savePinToPhotos: savePinToPhotos, sameDayNoGps: sameDayNoGps,
      pinState: pinState, libraryCount: libraryCount,
      printSig: printSig, computeDayLayouts: computeDayLayouts, layout: V.layout, pdf: V.pdf, buildViews: buildViews
    };
  }

  init();
})(window.Voyage = window.Voyage || {});
