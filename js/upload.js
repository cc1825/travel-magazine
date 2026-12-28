/* ==========================================================================
   Voyage · 사진 가져오기
   1) 기기 파일(사진·ZIP) 선택 → EXIF → 1200px JPEG → 한 장씩 IndexedDB 저장
   2) 구글 포토 공유 링크 → Cloudflare Worker(/album·/thumb) → 날짜별 매거진
   사진을 미리 걸러내지 않는다 — 불러온 사진은 모두 '포함'으로 보관하고 정리는 AI에게 맡긴다.
   ========================================================================== */
(function (V) {
  'use strict';
  const u = V.u;

  /* ---------- 사진 미디어 도우미 (v13: 원본 Blob 은 immutable blobs 저장소) ----------
     - 로컬 사진 메타데이터에는 blob 이 없다. 원본은 blobs 저장소 { id, blob } 에 한 번만 쓰고 다시 쓰지 않는다.
     - 화면 표시용 objectURL 은 blobUrls Map 이 들고 있고,
       iOS Safari 가 메모리 압박 등으로 objectURL 을 무효화하면 img error → recover(id) 가
       blobs 저장소에서 방금 읽은 Blob 으로 새 objectURL 을 만들어 모든 <img data-pid> 를 갈아끼운다.
     - 실패 사유는 window.__voyageDiag 에 남긴다. */
  const blobUrls = new Map();       // photoId → objectURL (화면 표시용)
  const blobJobs = new Map();       // photoId → 진행 중인 recover() Promise
  const missingIds = new Set();     // blobs 저장소에서도 원본을 못 찾은 사진
  const failedAt = new Map();       // photoId → 마지막 실패 시각 (연속 재시도 방지)
  const PLACEHOLDER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="10"></svg>');

  function diag(type, id, detail) {
    try {
      const arr = Array.isArray(window.__voyageDiag) ? window.__voyageDiag : (window.__voyageDiag = []);
      arr.push({ t: Date.now(), type: String(type || ''), id: String(id || ''), detail: detail == null ? '' : String(detail).slice(0, 200) });
      if (arr.length > 300) arr.shift();
    } catch (e) {}
  }
  /** 로컬 사진인가 — 구글 포토·샘플은 url 이 있고, 폰에서 올린 사진은 url 이 없다 */
  function isLocal(p) { return !!p && !p.url && !p.gp; }
  function setBlobUrl(id, url) {
    const old = blobUrls.get(id) || '';
    blobUrls.set(id, url);
    missingIds.delete(id);
    if (old && old !== url) { try { URL.revokeObjectURL(old); } catch (e) {} }
    return old;
  }
  /** 현재 <img> 들 중 이 사진을 보여 주는 것을 새 주소로 갈아끼운다 (fallback 라벨도 거둔다) */
  function swapDom(id, oldUrl, newUrl) {
    let imgs;
    try { imgs = document.querySelectorAll('img'); } catch (e) { return; }
    Array.prototype.forEach.call(imgs, function (img) {
      const pid = img.dataset ? img.dataset.pid : '';
      const s = img.getAttribute('src') || '';
      const mine = (pid && pid === id) || (oldUrl && s === oldUrl) || (s === PLACEHOLDER && pid === id);
      if (!mine) return;
      if (img.dataset.fallbackShown === '1') {
        img.dataset.fallbackShown = '';
        img.style.display = '';
        const nx = img.nextElementSibling;
        if (nx && nx.classList && nx.classList.contains('img-lost')) nx.remove();
      }
      img.src = newUrl;
    });
  }
  /** 사진을 그리지 못했을 때 빈 상자 대신 조용한 안내 라벨 */
  function showFallback(img, reason) {
    if (!img) return;
    const pid = (img.dataset && img.dataset.pid) || '';
    diag('img-fallback', pid, reason || '');
    if (img.dataset.fallbackShown === '1') return;
    img.dataset.fallbackShown = '1';
    try { img.style.display = 'none'; } catch (e) {}
    try {
      const label = document.createElement('span');
      label.className = 'img-lost';
      label.textContent = '사진을 불러오지 못했어요';
      if (img.parentNode) img.parentNode.insertBefore(label, img.nextSibling);
    } catch (e) {}
  }
  function showFallbackFor(id, reason) {
    let imgs;
    try { imgs = document.querySelectorAll('img'); } catch (e) { return; }
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.dataset && img.dataset.pid === id) showFallback(img, reason);
    });
  }

  function src(p) {
    if (!p) return '';
    if (p.url) return p.url;
    if (blobUrls.has(p.id)) return blobUrls.get(p.id);
    if (p.blob) { // 옛 메모리 레코드 호환 (마이그레이션 전 테스트 등)
      try { const u0 = URL.createObjectURL(p.blob); blobUrls.set(p.id, u0); return u0; }
      catch (e) { diag('blob-url-fail', p.id, e && e.message); }
    }
    // 로컬 사진인데 아직 URL 이 없다 — immutable blobs 저장소에서 비동기로 다시 읽는다
    recover(p.id);
    return PLACEHOLDER;
  }
  function revoke(id) {
    if (blobUrls.has(id)) { try { URL.revokeObjectURL(blobUrls.get(id)); } catch (e) {} blobUrls.delete(id); }
  }
  function revokeAll() {
    blobUrls.forEach(function (url) { try { URL.revokeObjectURL(url); } catch (e) {} });
    blobUrls.clear();
  }
  /** 이 사진이 지금 그 주소로 표시되는지 — img onerror 폴백에서 주인 사진을 찾을 때 */
  function isSrcFor(p, s) {
    if (!p || !s) return false;
    if (p.url) return p.url === s || p.thumbUrl === s;
    return blobUrls.get(p.id) === s;
  }
  /** blobs 저장소에서 원본을 새로 읽어 새 objectURL 을 만든다 (화면의 모든 <img data-pid> 도 같이 갈아끼움) */
  function recover(id) {
    if (!id) return Promise.resolve('');
    if (blobJobs.has(id)) return blobJobs.get(id);
    const last = failedAt.get(id) || 0;
    if (missingIds.has(id) && Date.now() - last < 4000) return Promise.resolve('');
    const job = (async function () {
      let url = '';
      try {
        const rec = await V.db.get('blobs', id);
        if (rec && rec.blob && typeof rec.blob.size === 'number' && rec.blob.size > 0) {
          url = URL.createObjectURL(rec.blob);
        } else {
          diag('blob-missing', id, rec ? ('size=' + (rec.blob && rec.blob.size)) : 'no-record');
        }
      } catch (e) { diag('blob-read-fail', id, e && e.message); }
      if (!url) {
        missingIds.add(id); failedAt.set(id, Date.now());
        showFallbackFor(id, 'blob-missing');
        return '';
      }
      const old = blobUrls.get(id) || '';
      blobUrls.set(id, url);
      missingIds.delete(id);
      if (old && old !== url) { try { URL.revokeObjectURL(old); } catch (e) {} }
      swapDom(id, old, url);
      return url;
    })();
    blobJobs.set(id, job);
    job.then(function () { blobJobs.delete(id); }, function () { blobJobs.delete(id); });
    return job;
  }
  /** legacy 이름 — 이제는 항상 blobs 저장소에서 새 objectURL 을 만든다 */
  function refreshUrl(p) {
    if (!p || !p.id) return '';
    return blobUrls.get(p.id) || src(p);
  }
  /** 로컬 사진들의 objectURL 을 blobs 저장소에서 새로 읽어 다시 만든다 (열 때 · AI 끝난 뒤) */
  async function hydrate(photos) {
    const list = (photos || []).filter(function (p) { return p && p.id && isLocal(p); });
    if (!list.length || !V.db) return { total: 0, ok: 0, fail: 0 };
    let recs = [];
    try { recs = await V.db.getMany('blobs', list.map(function (p) { return p.id; })); }
    catch (e) { diag('hydrate-read-fail', '', e && e.message); return { total: list.length, ok: 0, fail: list.length }; }
    let ok = 0, fail = 0;
    list.forEach(function (p, i) {
      const rec = recs[i];
      if (rec && rec.blob && typeof rec.blob.size === 'number' && rec.blob.size > 0) {
        let url = '';
        try { url = URL.createObjectURL(rec.blob); } catch (e) { diag('blob-url-fail', p.id, e && e.message); }
        if (url) {
          const old = setBlobUrl(p.id, url);
          if (old && old !== url) swapDom(p.id, old, url);
          ok += 1;
          return;
        }
      }
      fail += 1; missingIds.add(p.id); failedAt.set(p.id, Date.now());
      diag('blob-missing', p.id, rec ? ('size=' + (rec.blob && rec.blob.size)) : 'no-record');
    });
    return { total: list.length, ok: ok, fail: fail };
  }
  async function blobOf(id) {
    try { const rec = await V.db.get('blobs', id); return rec && rec.blob && rec.blob.size > 0 ? rec.blob : null; }
    catch (e) { diag('blob-read-fail', id, e && e.message); return null; }
  }
  async function ensureUrl(id) {
    if (blobUrls.has(id)) return blobUrls.get(id);
    return recover(id);
  }
  /** 렌더 직후 — 로컬 사진 자리가 아직 비어 있으면 다시 읽어 채운다 / 빈 src 는 안내 라벨로 */
  function checkDom(root) {
    if (!root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('img'), function (img) {
      const pid = (img.dataset && img.dataset.pid) || '';
      const s = img.getAttribute('src') || '';
      if (!s && pid) showFallback(img, 'empty-src');
      else if (s === PLACEHOLDER && pid) recover(pid);
    });
  }
  /**
   * 작은 카드용 썸네일
   * - 구글 포토: Worker 주소가 있으면 Worker /thumb?w=400 (캐시·CORS·lh3 429 회피)
   *   없으면 직통 =w400
   */
  function thumb(p) {
    if (!p) return '';
    if (p.gp) {
      const proxied = thumbUrl(p, 400);
      if (proxied) return proxied;
    }
    return p.thumbUrl || src(p);
  }
  function time(p) {
    const t = Date.parse((p && p.takenAt) || '');
    return isFinite(t) ? t : u.parseDateStr(p && p.date).getTime();
  }
  function loadEl(url, cors) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      if (cors) img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load failed')); };
      img.src = url;
    });
  }
  /**
   * AI에게 보낼 360px JPEG inline_data
   * - 구글 포토: Worker(/thumb)로 받아야 캔버스가 오염되지 않는다
   * - 로컬: 화면에 띄운 objectURL 을 건드리지 않고, blobs 저장소에서 방금 읽은 Blob 으로
   *   createImageBitmap(blob) → .close() (또는 임시 objectURL → 즉시 revoke) 로 그린다
   */
  async function thumbPart(p, size) {
    const px = size || 360;
    let c = null, img = null, tmpUrl = '', bmp = null;
    try {
      const isGp = Boolean(p && (p.gp || p.src === 'gphotos'));
      let source = null, iw = 0, ih = 0;
      if (isGp) {
        const url = gp.thumbUrl(p, px);
        if (!url) return null;
        img = await loadEl(url, true);
        source = img; iw = img.naturalWidth || img.width || 1; ih = img.naturalHeight || img.height || 1;
      } else {
        let blob = await blobOf(p && p.id);
        if (!blob && p && p.blob) blob = p.blob; // 옛 메모리 레코드 호환
        if (!blob || !blob.size) { diag('thumb-no-blob', p && p.id, 'blob missing'); return null; }
        if (typeof window.createImageBitmap === 'function') {
          try { bmp = await window.createImageBitmap(blob); source = bmp; iw = bmp.width; ih = bmp.height; }
          catch (e1) { bmp = null; source = null; }
        }
        if (!source) {
          tmpUrl = URL.createObjectURL(blob);
          img = await loadEl(tmpUrl);
          source = img; iw = img.naturalWidth || img.width || 1; ih = img.naturalHeight || img.height || 1;
        }
      }
      const scale = Math.min(1, px / Math.max(iw, ih));
      const w = Math.max(1, Math.round(iw * scale)), h = Math.max(1, Math.round(ih * scale));
      c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(source, 0, 0, w, h);
      const data = String(c.toDataURL('image/jpeg', 0.78)).split(',')[1] || '';
      if (!data) return null;
      return { inline_data: { mime_type: 'image/jpeg', data: data } };
    } catch (e) {
      diag('thumb-fail', p && p.id, e && e.message);
      return null;
    } finally {
      if (tmpUrl) { try { URL.revokeObjectURL(tmpUrl); } catch (e) {} }
      if (img) { try { img.src = ''; } catch (e) {} }
      if (bmp && bmp.close) { try { bmp.close(); } catch (e) {} }
      if (c) { try { c.width = 0; c.height = 0; } catch (e) {} }
    }
  }
  V.photo = {
    src: src, thumb: thumb, time: time, revoke: revoke, revokeAll: revokeAll, isSrcFor: isSrcFor,
    refreshUrl: refreshUrl, loadEl: loadEl, thumbPart: thumbPart,
    hydrate: hydrate, recover: recover, ensureUrl: ensureUrl, blobOf: blobOf, isLocal: isLocal,
    checkDom: checkDom, showFallback: showFallback, diag: diag, swapDom: swapDom, PLACEHOLDER: PLACEHOLDER,
    urlOf: function (id) { return blobUrls.get(id) || ''; }, urlCount: function () { return blobUrls.size; }
  };

  /* ======================================================================
     구글 포토 공유 링크 — Cloudflare Worker 경유 (Worker 주소는 코드에 넣지 않는다)
     ====================================================================== */
  const GP_LS = 'voyage.gphotos.v1';
  const GPHOTO_MAX = 480;
  const GPHOTO_PAGES = 60;
  let gpBusy = false;

  function normWorker(v) {
    let s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    return s.replace(/\/+$/g, '').replace(/\/(album|thumb|health)$/i, '');
  }
  function gpConfig() { const raw = u.readLS(GP_LS, null) || {}; return { worker: normWorker(raw.worker || '') }; }
  function workerBase() { return gpConfig().worker; }
  function saveWorker(v) { const w = normWorker(v); u.writeLS(GP_LS, w ? { worker: w } : {}); return w; }
  function workerProblem(v) {
    const s = normWorker(v);
    if (!s) return 'empty';
    let parsed = null;
    try { parsed = new URL(s); } catch (e) { parsed = null; }
    if (!parsed || !/^https?:$/.test(parsed.protocol) || !parsed.hostname) return 'format';
    return '';
  }
  /** 구글 포토 사진의 Worker 경유 썸네일 주소 — /thumb 이 CORS 헤더를 붙여 주므로 캔버스로 읽을 수 있다 */
  function thumbUrl(p, w) {
    const base = workerBase();
    let g = p && p.gp ? String(p.gp) : '';
    if (!g && p && p.src === 'gphotos' && p.url) g = String(p.url).replace(/=w\d+.*$/, '');
    if (!base || !g) return '';
    return base + '/thumb?url=' + encodeURIComponent(g) + '&w=' + (w || 360);
  }
  function albumUrlProblem(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return 'empty';
    let parsed = null;
    try { parsed = new URL(s); } catch (e) { parsed = null; }
    if (!parsed) return 'format';
    const host = String(parsed.hostname || '').toLowerCase();
    if (host === 'photos.app.goo.gl' && parsed.pathname && parsed.pathname.length > 1) return '';
    if (host === 'photos.google.com' && /^\/share\/[^/]+/.test(parsed.pathname || '')) return '';
    return 'host';
  }
  function errorText(err) {
    const s = (err && err.status) || 0;
    const m = (err && err.message) || '';
    if (s === 0) return 'Worker 주소가 맞는지, 인터넷 연결을 확인해 주세요.';
    if (s === 400) return '링크를 읽지 못했어요 — 구글 포토 앨범 링크를 다시 복사해 붙여넣어 주세요.';
    if (s === 404) return 'Worker 주소를 찾을 수 없어요 (404) — Worker 주소를 다시 확인해 주세요.';
    if (s === 502) return '구글 포토가 응답하지 않아요 — 앨범 링크가 아직 공개 상태인지 확인하고 잠시 뒤 다시 시도해 주세요.';
    if (s === 500) return 'Worker가 처리하지 못했어요 — 잠시 뒤 다시 시도해 주세요.';
    return '불러오지 못했어요 (' + s + ')' + (m ? ' — ' + m : '');
  }

  const els = {};
  function gpEls() {
    if (els.load) return els;
    els.url = document.getElementById('gpUrl'); els.load = document.getElementById('gpLoad');
    els.state = document.getElementById('gpState'); els.toggle = document.getElementById('gpWorkerToggle');
    els.panel = document.getElementById('gpWorkerPanel'); els.badge = document.getElementById('gpWorkerBadge');
    els.worker = document.getElementById('gpWorkerInput'); els.save = document.getElementById('gpWorkerSave');
    els.wstate = document.getElementById('gpWorkerState');
    return els;
  }
  function stateMsg(text, isError, isOk) {
    const e = gpEls(); if (!e.state) return;
    e.state.textContent = text || '';
    e.state.className = 'upg-state' + (text ? (isError ? ' is-error' : (isOk ? ' is-ok' : '')) : '');
  }
  function workerMsg(text, isError) {
    const e = gpEls(); if (!e.wstate) return;
    e.wstate.textContent = text || '';
    e.wstate.className = 'upg-worker-state' + (isError ? ' is-error' : '');
  }
  function toggleWorkerPanel(open) {
    const e = gpEls(); if (!e.panel) return;
    const show = open == null ? e.panel.hidden : !!open;
    e.panel.hidden = !show;
    e.toggle.setAttribute('aria-expanded', show ? 'true' : 'false');
    if (show) { syncConfig(); e.worker.focus(); }
  }
  function syncConfig() {
    const e = gpEls(); if (!e.toggle) return;
    const base = workerBase();
    if (e.worker && document.activeElement !== e.worker) e.worker.value = base;
    e.badge.textContent = base ? ('연결됨 · ' + base.replace(/^https?:\/\//i, '').replace(/\/.*$/, '')) : '설정 필요';
    e.toggle.classList.toggle('is-ready', Boolean(base));
  }
  function saveWorkerFromInput() {
    const e = gpEls();
    const prob = workerProblem(e.worker.value);
    if (prob === 'empty') { workerMsg('Worker 주소를 붙여넣어 주세요.', true); e.worker.focus(); return; }
    if (prob) { workerMsg('주소 형식이 올라요 — https://…workers.dev 처럼 Worker 주소를 붙여넣어 주세요.', true); return; }
    const w = saveWorker(e.worker.value);
    e.worker.value = w;
    syncConfig();
    workerMsg('저장했어요 — 이제 앨범 링크만 붙여넣으면 돼요.', false);
    V.toast('Worker 주소를 이 기기에 저장했어요');
    toggleWorkerPanel(false);
  }

  function pushImages(list, out, seen) {
    (list || []).forEach(function (im) {
      if (!im || !im.url || seen.has(im.url)) return;
      seen.add(im.url);
      out.push({ url: im.url, w: im.width || 0, h: im.height || 0, ts: im.createdTimestamp || 0 });
    });
  }
  async function fetchJson(url) {
    let res;
    try { res = await fetch(url, { method: 'GET', cache: 'no-store' }); }
    catch (e) { throw { status: 0, message: 'network' }; }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) throw { status: res.status, message: (data && (data.error || data.message)) || res.statusText || '' };
    if (!data || !Array.isArray(data.images)) throw { status: res.status || 502, message: 'bad-json' };
    return data;
  }

  function heuristic(im) {
    const w = im.w || 1200, h = im.h || 900;
    const ratio = w / Math.max(1, h);
    const ext = (ratio < 0.55 || ratio > 2.05) ? 0.5 : 1;
    return Math.sqrt(w * h) * ext;
  }
  /** 큰 앨범(예: 3333장)은 날짜·시간대 균형으로 최대 max장만 담는다 — 걸러내는 게 아니라 담을 수 있는 만큼 고르게 가져오는 것 */
  function sampleImages(images, max) {
    if (images.length <= max) return images.slice();
    const byDate = new Map();
    images.forEach(function (im) {
      const day = im.ts ? u.localDateStr(new Date(im.ts)) : '0000-00-00';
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
      const list = byDate.get(d).slice().sort(function (a, b) { return heuristic(b) - heuristic(a); });
      const slots = [[], [], []];
      list.forEach(function (im) {
        const h = im.ts ? new Date(im.ts).getHours() : 12;
        slots[h < 12 ? 0 : (h < 18 ? 1 : 2)].push(im);
      });
      let more = true;
      let picked = 0;
      while (picked < q && more) {
        more = false;
        for (let s = 0; s < 3; s += 1) {
          if (!slots[s].length) continue;
          out.push(slots[s].shift()); picked += 1; more = true;
          if (picked >= q) break;
        }
      }
    });
    out.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
    return out;
  }

  function buildRecords(images, tripId) {
    return images.map(function (im) {
      const d = im.ts ? new Date(im.ts) : new Date();
      return {
        id: u.uid('p'), tripId: tripId,
        url: im.url + '=w1600', thumbUrl: im.url + '=w400', gp: im.url, src: 'gphotos',
        date: u.localDateStr(d), takenAt: d.toISOString(), lat: null, lng: null,
        caption: '', place: '', w: im.w || 0, h: im.h || 0, name: '', removed: null, aiDeduped: false
      };
    });
  }

  async function importAlbum(images, title, total, linkUrl) {
    const state = V.state;
    const mode = state.uploadMode || 'append';
    const beforeKept = (mode === 'new') ? 0 : (V.keptCount ? V.keptCount(state.trip) : 0);
    V.closeUploadSheet();
    V.busy(true, '구글 포토 앨범 정리 중…', 0.02);
    await u.nextFrame();
    const picked = sampleImages(images, GPHOTO_MAX);
    picked.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
    const totalN = total || images.length;
    const now = Date.now();
    let trip;
    if (mode === 'new') {
      trip = {
        id: u.uid('trip'), isSample: false, title: (title || '나의 여행'), subtitle: '', period: '', periodAuto: true,
        city: '', kicker: '', intro: '', coverPhotoId: null, days: [], createdAt: now, updatedAt: now,
        gpAlbum: { title: title || '', count: totalN, fetched: images.length, sampled: picked.length, url: String(linkUrl || '').slice(0, 300) }
      };
    } else {
      trip = state.trip;
    }
    const records = buildRecords(picked, trip.id);
    records.forEach(function (p) {
      let day = trip.days.find(function (d) { return d.date === p.date; });
      if (!day) { day = { id: u.uid('d'), date: p.date, title: '', note: '', photos: [] }; trip.days.push(day); }
      day.photos.push(p.id);
    });
    trip.days.sort(function (a, b) { return a.date.localeCompare(b.date); });
    const recMap = new Map(records.map(function (p) { return [p.id, p]; }));
    trip.days.forEach(function (day) { V.sortDayPhotos(day, recMap); });
    if (!trip.coverPhotoId) {
      const land = records.find(function (p) { return p.w >= p.h && p.w > 0; });
      trip.coverPhotoId = land ? land.id : (records[0] ? records[0].id : null);
    }
    if (trip.periodAuto) trip.period = u.computePeriod(trip.days);
    trip.photoCount = beforeKept + picked.length;
    trip.updatedAt = Date.now();
    try {
      await V.db.putMany('photos', records);
      await V.db.put('trips', JSON.parse(JSON.stringify(trip)));
      if (mode === 'new') await V.loadTrip(trip.id);
      else records.forEach(function (p) { state.photos.set(p.id, p); });
      V.busy(false);
      if (mode !== 'new') V.renderBook();
      V.openManageSheet();
      if (V.geo) V.geo.schedule(records);
      const sampled = picked.length < totalN ? ' (' + totalN + '장 중 ' + picked.length + '장을 날짜별로 고르게 추림)' : '';
      V.toast((title ? ('‘' + title + '’ ') : '') + totalN + '장 앨범 → ' + picked.length + '장을 담았어요' + sampled);
    } catch (e) {
      console.error('[gphotos] import failed', e);
      V.busy(false);
      V.toast('앨범을 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  async function loadAlbum() {
    const e = gpEls();
    if (gpBusy || !e.load) return;
    const raw = e.url.value;
    const prob = albumUrlProblem(raw);
    if (prob === 'empty') { stateMsg('구글 포토 앨범 링크를 먼저 붙여넣어 주세요.', true); e.url.focus(); return; }
    if (prob) { stateMsg('구글 포토 앨범 링크가 아니에요 — https://photos.app.goo.gl/… 또는 https://photos.google.com/share/… 링크를 붙여넣어 주세요.', true); return; }
    const base = workerBase();
    if (!base) {
      toggleWorkerPanel(true);
      stateMsg('먼저 Cloudflare Worker 주소를 넣어 주세요 — 아래 설정 칸에 붙여넣고 저장하면 다음부터는 링크만 붙여넣으면 끝!', true);
      return;
    }
    gpBusy = true;
    e.load.disabled = true;
    e.load.textContent = '불러오는 중…';
    stateMsg('앨범을 여는 중…', false);
    try {
      const seen = new Set();
      const images = [];
      let title = '', count = 0, pages = 0;
      const first = await fetchJson(base + '/album?url=' + encodeURIComponent(String(raw).trim()));
      title = first.title || ''; count = first.count || 0;
      pushImages(first.images, images, seen);
      let token = first.nextToken || null;
      while (token && pages < GPHOTO_PAGES) {
        pages += 1;
        stateMsg('앨범 불러오는 중… ' + images.length + (count ? ' / ' + count : '') + '장', false);
        e.load.textContent = images.length + (count ? ' / ' + count : '');
        await u.nextFrame();
        const page = await fetchJson(base + '/album?cursor=' + encodeURIComponent(token));
        if (page.title && !title) title = page.title;
        if (page.count) count = page.count;
        pushImages(page.images, images, seen);
        token = page.nextToken || null;
      }
      if (!images.length) {
        stateMsg('앨범에서 사진을 찾지 못했어요 — 앨범이 공개(링크 공유) 상태인지 확인해 주세요.', true);
        return;
      }
      stateMsg((title || '앨범') + ' · ' + (count || images.length) + '장을 불러왔어요 — 날짜별로 정리하는 중…', false, true);
      e.url.value = '';
      await importAlbum(images, title, count || images.length, raw);
      stateMsg('');
    } catch (err) {
      stateMsg(errorText(err), true);
    } finally {
      gpBusy = false;
      e.load.disabled = false;
      e.load.textContent = '↓ 앨범 불러오기';
    }
  }

  const gp = {
    normWorker: normWorker, config: gpConfig, base: workerBase, saveWorker: saveWorker, workerProblem: workerProblem,
    thumbUrl: thumbUrl, albumUrlProblem: albumUrlProblem, errorText: errorText, sampleImages: sampleImages,
    loadAlbum: loadAlbum, syncConfig: syncConfig, toggleWorkerPanel: toggleWorkerPanel
  };
  V.gp = gp;

  /* ======================================================================
     GPS → 장소 이름 (OpenStreetMap Nominatim · 무료)
     - 좌표를 ~50m 격자(0.0005°)로 묶어 바로 옆 관광지라도 각각 조회한다 (v15 — 예전 250m 격자는 너무 넓었다).
     - reverse 는 zoom=18 (건물·관광지·POI 수준) — 넓은 카운티·구·리조트 이름보다 구체적인 스팟 이름을 먼저 고른다.
     - 중국(country_code=cn)은 `English · 中文`, 그 밖은 `English · 한글`.
     - v23 — name:en 이 없을 때 도시·성(state/city) 이름이 영문 접두사로 붙지 않게 하고, 핀 자리 같은 기능의 영문 이름이 없으면 있는 이름만 반환.
     - 직접 적은 · 이미 채워진 p.place 는 절대 덮지 않는다 (AI 는 곳곳을 더 구체적으로 다듬을 수 있다).
     - 캐시: 메모리 + localStorage(voyage.geo.v2, 최대 300칸 · 격자 크기가 바뀌어 새 키). 요청 간격 ≥ 1.05초.
     - 중국 본토처럼 Nominatim 이 막히면 js/ai.js batchPrompt 의 places 가 보완한다.
     ====================================================================== */
  const GEO_LS = 'voyage.geo.v2';
  const GEO_CELL = 0.0005;     // ≈50m 격자 (v15 — 바로 옆 명소도 따로 조회)
  const GEO_NEAR_M = 50;       // '같은 곳' 거리 기준 (m)
  const GEO_MAX = 300;         // localStorage 캐시 상한
  const GEO_GAP_MS = 1050;     // Nominatim 요청 간격 (초당 1회 이하)
  const GEO_API = 'https://nominatim.openstreetmap.org/reverse';
  const GEO_TIMEOUT = 8000;
  const GEO_ZOOM = 18;         // 건물·관광지·POI 수준 (예전 16 = 동네 수준)
  const RE_CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
  const RE_HANGUL = /[\uac00-\ud7a3\u1100-\u11ff\u3130-\u318f]/;
  const RE_LATIN = /^[\x20-\x7e\u00c0-\u024f\u1e00-\u1eff\u2018-\u201f]+$/;
  let geoCache = null, geoLastAt = 0, geoBusy = false, geoPending = [], geoScheduled = [], geoTimer = null;

  function geoCellKey(lat, lng) {
    return Math.round(Number(lat) / GEO_CELL) + ',' + Math.round(Number(lng) / GEO_CELL);
  }
  /** 두 좌표 사이 거리(m) — Haversine */
  function geoDistanceM(lat1, lng1, lat2, lng2) {
    const toRad = Math.PI / 180;
    const p1 = Number(lat1) * toRad, p2 = Number(lat2) * toRad;
    const dLat = p2 - p1, dLng = (Number(lng2) - Number(lng1)) * toRad;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function geoLoadCache() {
    if (geoCache) return geoCache;
    geoCache = new Map();
    const raw = u.readLS(GEO_LS, null);
    if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (k) { if (typeof raw[k] === 'string') geoCache.set(k, raw[k]); });
    }
    return geoCache;
  }
  function geoSaveCache() {
    if (!geoCache) return;
    const keys = Array.from(geoCache.keys());
    while (keys.length > GEO_MAX) geoCache.delete(keys.shift());
    const out = {};
    geoCache.forEach(function (v, k) { out[k] = v; });
    u.writeLS(GEO_LS, out);
  }
  function geoWait(ms) { return new Promise(function (resolve) { window.setTimeout(resolve, ms); }); }
  function geoCleanPart(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/^[\s,·\-–—]+|[\s,·\-–—]+$/g, '').slice(0, 48);
  }
  function geoPickShort(r) {
    const a = (r && r.address) || {};
    // v23 — 핀 좌표에 가장 가까운 구체 지명 우선: 이름 → 관광지·가게·건물 → 도로 → 동네 → 구·도시·카운티
    const list = [r && r.name, a.attraction, a.tourism, a.historic, a.leisure, a.amenity, a.shop, a.office,
      a.building, a.road, a.pedestrian, a.neighbourhood, a.quarter, a.suburb, a.town, a.village, a.city_district, a.borough, a.city, a.county];
    for (let i = 0; i < list.length; i += 1) {
      const v = String(list[i] == null ? '' : list[i]).trim();
      if (v) return v;
    }
    return '';
  }
  /** 같은 장소 기능(관광지·가게·건물)의 영문 주소 값만 — 도시·주·카운티 같은 넓은 행정구역 이름은 빌려오지 않는다 (v23) */
  function geoLatinFromAddress(a) {
    const keys = ['attraction', 'tourism', 'historic', 'leisure', 'amenity', 'shop', 'office', 'building'];
    for (let i = 0; i < keys.length; i += 1) {
      const v = String(a[keys[i]] == null ? '' : a[keys[i]]).trim();
      if (v && RE_LATIN.test(v)) return v;
    }
    return '';
  }
  /** Nominatim reverse 응답 → `English · 中文` (중국) / `English · 한글` (그 밖) · 같으면 하나만
      v23 — name:en 이 없을 때 도시·성(state/city) 이름이 영문 접두사로 붙던 현상 수정: 핀 자리 자체의 이름이 있으면
      같은 기능의 영문 이름(name:en · 같은 단계 address 값)만 쓰고, 없으면 있는 이름만 반환한다. */
  function formatPlace(r) {
    if (!r || typeof r !== 'object' || r.error) return '';
    const nd = (r.namedetails && typeof r.namedetails === 'object') ? r.namedetails : {};
    const a = (r.address && typeof r.address === 'object') ? r.address : {};
    const cc = String(a.country_code || '').toLowerCase();
    const short = geoPickShort(r);
    const ndName = String(nd.name || '').trim();
    const nameRaw = ndName || String(r.name || '').trim();
    let en = String(nd['name:en'] || '').trim();
    if (en && !RE_LATIN.test(en)) en = '';
    if (!en && nameRaw) {
      if (RE_LATIN.test(nameRaw)) en = nameRaw;
      else {
        // 같은 기능(관광지·가게·건물·도로)의 영문 주소 값만 — 옆 동네·도시 이름을 앞에 붙이지 않는다
        const at = String(r.addresstype || '');
        const same = (at && a[at]) ? String(a[at]).trim() : '';
        if (same && RE_LATIN.test(same)) en = same;
        if (!en && (at === 'road' || String(r.category || '') === 'highway')) {
          const rd = String(a.road || a.pedestrian || '').trim();
          if (rd && RE_LATIN.test(rd)) en = rd;
        }
        if (!en) en = geoLatinFromAddress(a);
      }
    }
    if (!en && short && RE_LATIN.test(short)) en = short; // 이름 없는 지점 — 가장 가까운 도로·동네 이름이 라틴이면 그대로
    let local = '';
    if (cc === 'cn') {
      local = String(nd['name:zh'] || nd['name:zh-Hans'] || nd['name:zh-CN'] || '').trim();
      if (!local && short && RE_CJK.test(short)) local = short;
      if (!local && RE_CJK.test(ndName)) local = ndName;
    } else {
      local = String(nd['name:ko'] || '').trim();
      if (!local && short && RE_HANGUL.test(short)) local = short;
      if (!local && RE_HANGUL.test(ndName)) local = ndName;
    }
    en = geoCleanPart(en);
    local = geoCleanPart(local);
    if (en && local && en.toLowerCase() === local.toLowerCase()) local = '';
    if (!en) en = local;
    if (!en) return '';
    return (local && local !== en) ? (en + ' · ' + local).slice(0, 80) : en.slice(0, 80);
  }

  async function geoReverse(lat, lng) {
    const gap = GEO_GAP_MS - (Date.now() - geoLastAt);
    if (gap > 0) await geoWait(gap);
    geoLastAt = Date.now();
    const url = GEO_API + '?format=jsonv2&lat=' + encodeURIComponent(Number(lat).toFixed(5)) +
      '&lon=' + encodeURIComponent(Number(lng).toFixed(5)) + '&zoom=' + GEO_ZOOM + '&addressdetails=1&namedetails=1&accept-language=en';
    let ctl = null, timer = null;
    try { ctl = window.AbortController ? new window.AbortController() : null; } catch (e) { ctl = null; }
    if (ctl) timer = window.setTimeout(function () { try { ctl.abort(); } catch (e) {} }, GEO_TIMEOUT);
    try {
      const res = await window.fetch(url, { headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined });
      if (!res.ok) return { ok: false, status: res.status };
      try { return { ok: true, data: await res.json() }; } catch (e) { return { ok: false, status: res.status }; }
    } catch (e) { return { ok: false, status: 0 }; }
    finally { if (timer) window.clearTimeout(timer); }
  }

  function geoIsCurrent(p) {
    const st = V.state;
    return !!(st && st.photos && st.photos.get(p.id) === p);
  }

  async function geoFill(photos) {
    (photos || []).forEach(function (p) { if (p) geoPending.push(p); });
    if (geoBusy) return 0;
    geoBusy = true;
    let filled = 0;
    try {
      while (geoPending.length) {
        const batch = geoPending; geoPending = [];
        const cache = geoLoadCache();
        const cells = new Map();
        batch.forEach(function (p) {
          if (!p || p.lat == null || p.lng == null) return;
          if (!isFinite(Number(p.lat)) || !isFinite(Number(p.lng))) return;
          if (p.placeEdited === true) return;          // 직접 고친 장소는 절대 덮지 않는다
          if (String(p.place || '').trim()) return;   // 이미 채워졌거나 직접 적은 장소는 절대 덮지 않는다
          if (!geoIsCurrent(p)) return;               // 다른 여행으로 넘어간 사진은 건너뛴다
          const key = geoCellKey(p.lat, p.lng);
          if (!cells.has(key)) cells.set(key, { key: key, lat: Number(p.lat), lng: Number(p.lng), photos: [] });
          cells.get(key).photos.push(p);
        });
        for (const cell of cells.values()) {
          let place = cache.has(cell.key) ? cache.get(cell.key) : null;
          if (place == null) {
            const out = await geoReverse(cell.lat, cell.lng);
            place = out.ok ? formatPlace(out.data) : '';
            if (!cache.has(cell.key)) cache.set(cell.key, place);
            geoSaveCache();
          }
          if (!place) continue;
          const got = [];
          cell.photos.forEach(function (p) {
            if (p.placeEdited === true) return;
            if (String(p.place || '').trim()) return;
            if (!geoIsCurrent(p)) return;
            p.place = place;
            if (V.markDirtyPhoto) V.markDirtyPhoto(p);
            got.push(p.id);
            filled += 1;
          });
          if (got.length) {
            if (V.applyPlaceToDom) V.applyPlaceToDom(got);
            if (V.saveNow) V.saveNow();
          }
        }
      }
    } catch (e) { /* 위치 이름은 조용히 포기 — AI 보완·직접 입력이 있다 */ }
    finally { geoBusy = false; }
    if (filled > 0 && V.cityAutoRefresh) { try { V.cityAutoRefresh(); } catch (e) {} }
    if (filled > 0 && V.toast) V.toast('📍 ' + filled + '장의 장소 이름을 채웠어요');
    return filled;
  }

  function geoSchedule(photos) {
    (photos || []).forEach(function (p) { if (p) geoScheduled.push(p); });
    if (geoTimer) window.clearTimeout(geoTimer);
    geoTimer = window.setTimeout(function () {
      geoTimer = null;
      const batch = geoScheduled; geoScheduled = [];
      geoFill(batch);
    }, 450);
  }

  V.geo = {
    CELL: GEO_CELL, NEAR_M: GEO_NEAR_M, ZOOM: GEO_ZOOM, GAP_MS: GEO_GAP_MS, LS_KEY: GEO_LS, MAX: GEO_MAX,
    cellKey: geoCellKey, distanceM: geoDistanceM, formatPlace: formatPlace, reverse: geoReverse, fill: geoFill, schedule: geoSchedule,
    cacheSize: function () { return geoLoadCache().size; },
    reset: function () { geoCache = null; geoLastAt = 0; geoPending = []; geoScheduled = []; if (geoTimer) { window.clearTimeout(geoTimer); geoTimer = null; } }
  };

  /* ======================================================================
     기기 파일 — EXIF · 1200px 리사이즈 · ZIP · 한 장씩 순차 저장
     ====================================================================== */
  const IMG_EXT_RE = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?)$/i;
  const UPLOAD_FILE_TIMEOUT = 15000;
  const UPLOAD_MAX = 500;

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
      if (/(^|\/)__MACOSX\//.test(name) || /(^|\/)\._/.test(name) || /(^|\/)\./.test(name)) continue;
      if (!IMG_EXT_RE.test(name)) continue;
      try {
        const blob = await entry.async('blob');
        const base = name.split('/').pop();
        const dt = entry.date instanceof Date ? entry.date.getTime() : Date.now();
        let f;
        try { f = new File([blob], base, { type: mimeFromName(base), lastModified: dt }); }
        catch (e) {
          f = blob;
          try { Object.defineProperty(f, 'name', { value: base }); f.lastModified = dt; } catch (e2) {}
        }
        out.push(f);
      } catch (e) { console.warn('[zip] entry failed', name, e); }
    }
    return out;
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
      takenFromFile = true;
    }
    return { lat: lat, lng: lng, taken: taken, takenFromFile: takenFromFile };
  }

  /** 긴 변 maxSide JPEG 리사이즈 — 다 쓴 캔버스·비트맵 버퍼는 즉시 버린다 (iOS Safari 메모리 압박 완화) */
  async function resizeImage(file, maxSide, quality) {
    let source = null, sw = 0, sh = 0, revokeUrl = null;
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
        const img = await loadEl(url);
        source = img; sw = img.naturalWidth; sh = img.naturalHeight;
        revokeUrl = url;
      } catch (e) { try { URL.revokeObjectURL(url); } catch (e2) {} throw e; }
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
    if (revokeUrl) { try { URL.revokeObjectURL(revokeUrl); } catch (e) {} }
    if (source && source.close) { try { source.close(); } catch (e) {} }
    let blob = null;
    try {
      blob = await new Promise(function (resolve, reject) {
        canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('toBlob failed')); }, 'image/jpeg', quality);
      });
    } finally {
      try { canvas.width = 0; canvas.height = 0; } catch (e) {}
    }
    return { blob: blob, w: w, h: h };
  }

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

  // 업로드 진행 상태 — 진행 표시·한 장씩 저장(메모리 누적 없음) 검증에 쓴다
  const probe = { busy: false, total: 0, done: 0, saved: 0, failed: 0, skipped: 0, pendingBlobs: 0, peakPending: 0, peakSaved: 0 };

  /* ---------- 중복 사진 지문 (v18) ----------
     같은 사진을 다시 올리면 자동으로 건너뛴다. 파일명(소문자) + 원본 파일 크기가 같은 사진(가장 안전),
     이름이 바뀐 복사본은 촬영 시각(takenAt) + 원본 파일 크기가 같을 때만, 예전(v17 이하) 기록처럼
     파일 크기가 없으면 파일명 + 촬영 시각이 같을 때만 중복으로 본다 — 오탐을 최소화한 키만 쓴다. */
  function photoFingerprintKeys(p) {
    const keys = [];
    if (!p) return keys;
    const nm = String(p.fileName || p.name || '').trim().toLowerCase();
    const sz = (typeof p.fileSize === 'number' && p.fileSize > 0) ? p.fileSize : null;
    const ta = String(p.takenAt || '');
    if (nm && sz != null) keys.push('n:' + nm + '|s:' + sz);
    if (nm && ta) keys.push('n:' + nm + '|t:' + ta);
    // 촬영 시각+크기 키는 EXIF 촬영 시각일 때만 — 파일 수정 시각(timeFromFile)은 복사한 파일끼리 같을 수 있어 쓰지 않는다
    if (ta && sz != null && p.timeFromFile !== true) keys.push('t:' + ta + '|s:' + sz);
    return keys;
  }
  function fileFingerprintKeys(f, meta) {
    const keys = [];
    const nm = String((f && f.name) || '').trim().toLowerCase();
    const sz = (f && typeof f.size === 'number' && f.size > 0) ? f.size : null;
    const ta = meta && meta.taken && meta.taken.toISOString ? meta.taken.toISOString() : '';
    const exifTime = !!(meta && meta.takenFromFile !== true);
    if (nm && sz != null) keys.push('n:' + nm + '|s:' + sz);
    if (nm && ta) keys.push('n:' + nm + '|t:' + ta);
    if (ta && sz != null && exifTime) keys.push('t:' + ta + '|s:' + sz);
    return keys;
  }

  async function handleFiles(fileList, mode, opts) {
    opts = opts || {};
    const state = V.state;
    const raw = Array.from(fileList || []);
    if (!raw.length) return;
    V.closeUploadSheet();
    V.busy(true, '사진을 준비하고 있어요 · 0 / ' + raw.length, 0.02);
    let files = [];
    let failed = 0;
    let zipCount = 0;
    for (let i = 0; i < raw.length; i += 1) {
      const f = raw[i];
      if (isZipFile(f)) {
        zipCount += 1;
        V.setBusy('ZIP 푸는 중… (' + (i + 1) + ' / ' + raw.length + ')', 0.02 + (i / raw.length) * 0.06);
        try {
          const imgs = await unzipImages(f);
          files = files.concat(imgs);
        } catch (e) { failed += 1; console.warn('[zip] failed', f && f.name, e); }
      } else if (isImageFile(f)) {
        files.push(f);
      }
      await u.nextFrame();
    }
    raw.length = 0;
    if (!files.length) {
      V.busy(false);
      V.toast(zipCount ? 'ZIP 안에서 사진을 찾지 못했어요' : '사진 파일만 올릴 수 있어요');
      return;
    }
    if (files.length > UPLOAD_MAX) { failed += files.length - UPLOAD_MAX; files = files.slice(0, UPLOAD_MAX); }
    const n = files.length;
    probe.busy = true; probe.total = n; probe.done = 0; probe.saved = 0; probe.failed = 0; probe.skipped = 0;
    probe.pendingBlobs = 0; probe.peakPending = 0; probe.peakSaved = 0;

    // 사진이 들어갈 여행 — mode==='new' 는 빈 여행을 먼저 만들어 ID 를 확보한다 (0장 성공 시 삭제)
    let trip = null, createdNew = false;
    if (mode === 'new') {
      const now = Date.now();
      trip = {
        id: u.uid('trip'), isSample: false, title: '나의 여행', subtitle: '', period: '', periodAuto: true,
        city: '', kicker: '', intro: '', coverPhotoId: null, days: [], createdAt: now, updatedAt: now
      };
      createdNew = true;
      await V.db.put('trips', trip);
    } else {
      trip = state.trip;
    }
    if (!trip) { probe.busy = false; V.busy(false); return; }
    if (!trip.days) trip.days = [];
    const addedIds = [];
    const light = new Map(); // 정렬용 경량 메타만: id → { takenAt }
    let firstLandscapeId = null;
    // 이 여행에 이미 있는 사진들의 지문 — 수동 빼기·AI 제외된 사진도 '이미 추가된 사진'으로 보고 건너뛴다
    const dupKeys = new Set();
    V.tripPhotos(trip).forEach(function (p) { photoFingerprintKeys(p).forEach(function (k) { dupKeys.add(k); }); });
    let skipped = 0;
    try {
      for (let i = 0; i < n; i += 1) {
        const f = files[i];
        V.setBusy('사진 담는 중 ' + (i + 1) + ' / ' + n + '장', 0.08 + ((i + 1) / n) * 0.86);
        try {
          const meta = await withTimeout(extractExif(f), UPLOAD_FILE_TIMEOUT, 'timeout');
          const fkeys = fileFingerprintKeys(f, meta);
          if (fkeys.some(function (k) { return dupKeys.has(k); })) {
            // 이미 이 여행에 있는 사진 — 리사이즈·저장 없이 건너뛴다 (blobs 쓰기 0)
            skipped += 1;
            probe.skipped = skipped;
            files[i] = null;
            probe.done = i + 1;
            probe.failed = failed;
            if (i % 2 === 1) await u.nextFrame();
            continue;
          }
          const img = await withTimeout(resizeImage(f, 1200, 0.82), UPLOAD_FILE_TIMEOUT, 'timeout');
          probe.pendingBlobs += 1;
          if (probe.pendingBlobs > probe.peakPending) probe.peakPending = probe.pendingBlobs;
          const date = u.localDateStr(meta.taken);
          // 메타데이터(photos)에는 blob 을 넣지 않는다 — 원본 바이트는 blobs 저장소에 딱 한 번만 쓴다
          const photo = {
            id: u.uid('p'), tripId: trip.id, url: null,
            date: date, takenAt: meta.taken.toISOString(), lat: meta.lat, lng: meta.lng,
            caption: '', place: '', w: img.w, h: img.h, name: (f && f.name) || '',
            fileName: (f && f.name) || '', fileSize: (f && typeof f.size === 'number' && f.size > 0) ? f.size : null,
            removed: null, aiDeduped: false
          };
          if (meta.takenFromFile) photo.timeFromFile = true;
          const pid = photo.id;
          let day = trip.days.find(function (d) { return d.date === date; });
          if (!day) { day = { id: u.uid('d'), date: date, title: '', note: '', photos: [] }; trip.days.push(day); }
          day.photos.push(pid);
          light.set(pid, { takenAt: photo.takenAt });
          await V.db.putPhotoWithBlob(photo, img.blob); // blobs:{id,blob} 한 번 + photos:메타 한 번 (한 트랜잭션)
          img.blob = null;
          if (!firstLandscapeId && photo.w >= photo.h) firstLandscapeId = pid;
          addedIds.push(pid);
          fkeys.forEach(function (k) { dupKeys.add(k); });   // 같은 선택 안의 같은 사진도 두 번 담지 않는다
          probe.saved = addedIds.length;
          if (probe.saved > probe.peakSaved) probe.peakSaved = probe.saved;
          probe.pendingBlobs -= 1;
        } catch (e) {
          failed += 1;
          console.warn('[upload] skipped', f && f.name, e);
        }
        probe.done = i + 1;
        probe.failed = failed;
        files[i] = null; // 원본 File 참조 즉시 해제
        if (i % 2 === 1) await u.nextFrame();
      }
    } finally {
      probe.busy = false;
      probe.pendingBlobs = 0;
    }
    if (!addedIds.length) {
      if (createdNew) { try { await V.db.del('trips', trip.id); } catch (e) {} }
      V.busy(false);
      const failedAll = failed + (opts.extraFailed || 0);
      if (skipped > 0 && !failedAll) V.toast('모두 이미 추가된 사진이에요 (' + skipped + '장 건너뜀)');
      else if (skipped > 0) V.toast('이미 있는 ' + skipped + '장은 건너뛰었어요 · 나머지는 읽지 못했어요');
      else V.toast('사진을 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.');
      return;
    }
    trip.days.sort(function (a, b) { return a.date.localeCompare(b.date); });
    const addedSet = new Set(addedIds);
    trip.days.forEach(function (day) {
      if (!day.photos.some(function (id) { return addedSet.has(id); })) return;
      V.sortDayPhotos(day, light);
    });
    if (!trip.coverPhotoId) trip.coverPhotoId = firstLandscapeId || addedIds[0];
    if (trip.periodAuto) trip.period = u.computePeriod(trip.days);
    // 여행 목록(내 여행들)에 바로 진짜 장수가 보이도록 저장해 둔다 (기존 포함 장수 + 새로 담은 장수)
    trip.photoCount = (V.keptCount ? V.keptCount(trip) : 0) + addedIds.length;
    trip.updatedAt = Date.now();
    V.setBusy('매거진을 엮는 중…', 0.96);
    await u.nextFrame();
    const failedTotal = failed + (opts.extraFailed || 0);
    const failedNote = failedTotal ? ' (' + failedTotal + '장은 읽지 못했어요)' : '';
    try {
      await V.db.put('trips', trip);
      if (mode === 'new') {
        await V.loadTrip(trip.id);
        state.view = 0; state.side = 0;
        V.applyNavigation(null);
      } else {
        const addedMetas = [];
        for (const pid of addedIds) {
          try { const p = await V.db.get('photos', pid); if (p) { state.photos.set(p.id, p); addedMetas.push(p); } } catch (e) {}
        }
        // 새로 담은 로컬 사진의 objectURL 을 blobs 저장소에서 읽어 미리 만들어 둔다
        if (V.photo && V.photo.hydrate) { try { await V.photo.hydrate(addedMetas); } catch (e) {} }
        V.renderBook();
        const first = V.tripPhotos(trip).find(V.isKeptPhoto);
        if (first) V.goToPhoto(first.id);
        if (V.geo) V.geo.schedule(addedIds.map(function (pid) { return state.photos.get(pid); }).filter(Boolean));
      }
      V.busy(false);
      if (addedIds.length > 0) V.openManageSheet();
      else V.renderBook();
      if (mode === 'new') V.toast(addedIds.length + '장의 사진으로 새 여행을 만들었어요' + (skipped ? ' (' + skipped + '장 건너뜀)' : '') + failedNote);
      else if (skipped > 0) V.toast('새 사진 ' + addedIds.length + '장 추가 (이미 있는 ' + skipped + '장 건너뜀)' + failedNote);
      else V.toast(addedIds.length + '장 추가됐어요' + failedNote);
      probe.failed = failedTotal;
      probe.skipped = skipped;
    } catch (e) {
      console.error('[upload] failed', e);
      V.busy(false);
      V.toast('사진을 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  /* ---------- 업로드(사진 추가) 모달 이벤트 ---------- */
  function bind() {
    const e = gpEls();
    const sheet = document.getElementById('uploadSheet');
    sheet.addEventListener('click', function (ev) {
      if (ev.target === sheet || ev.target.closest('[data-close]')) { V.closeUploadSheet(); return; }
      if (ev.target.closest('#gpLoad')) { loadAlbum(); return; }
      if (ev.target.closest('#gpWorkerToggle')) { toggleWorkerPanel(); return; }
      if (ev.target.closest('#gpWorkerSave')) { saveWorkerFromInput(); return; }
      if (ev.target.closest('#upPick')) {
        const mode = V.state.uploadMode || 'append';
        V.pickFiles(mode);
      }
    });
    if (e.url) e.url.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); loadAlbum(); } });
    if (e.worker) e.worker.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); saveWorkerFromInput(); } });
  }

  V.upload = {
    handleFiles: handleFiles, unzipImages: unzipImages, extractExif: extractExif, resizeImage: resizeImage,
    withTimeout: withTimeout, probe: probe, bind: bind, isImageFile: isImageFile, isZipFile: isZipFile
  };
})(window.Voyage = window.Voyage || {});
