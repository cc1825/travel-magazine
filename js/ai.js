/* ==========================================================================
   Voyage · AI 저널 정리 (Gemini) — v19: ✨ AI로 정리 단일 버튼 · 하이라이트 · 페이지 묶음 추천
   - organize (✨ AI로 정리) 하나로 통일: 유지 대상(수동 빼기 제외) 사진 전체를 시간순으로 40장씩 보내
     중복·연속촬영 컷 제외 + 사진별 캡션 + (비어 있고 직접 고치지 않은) 여행 제목·부제·표지·표지 장소(city)
     · 목차 소개글(intro) · 날짜별 제목·에디터스 노트 · 장소 다듬기 +
     하루별 highlights(단독 1장 풀샷으로 강조할 id 1~2장) · groups(같이 놓으면 예쁜 2·3·4장 묶음) 추천.
   - 보호: 직접 고친 캡션(captionEdited)·장소(placeEdited)·표지 장소(cityEdited)·소개글(introEdited)과
     이미 채워진 제목·부제·날짜 제목·날짜 노트는 절대 덮어쓰지 않는다. 수동 빼기(p.manual === 'out')는
     분류 대상에서 빠지고 살리기(manual === 'keep')는 중복으로 빠지지 않는다.
   - 40장 간격의 체크포인트(trip.aiJob)를 IndexedDB 에 저장 → 끊겨도 이어서 완료한다.
     사용자에게 보이는 진행 문구는 배치 번호가 아니라 실제 사진 장수("40 / 120장 정리 중…").
   - 하이라이트·묶음은 trip.days[di].layoutPlan 에 저장하고, 실제 페이지 배치는 js/layout.js 가 한다.
   ========================================================================== */
(function (V) {
  'use strict';
  const u = V.u;

  const BATCH_SIZE = 40;
  const BATCH_GAP_MS = 700;
  const LS_KEY = 'voyage.gemini.v1';
  const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
  // 검증된 모듈(은서 다국어 놀이터)과 같은 기본·예비 모델 — 429·503 이면 잠시 뒤 재시도, 그래도 막히면 예비 모델
  const FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash-lite'];
  const RETRY_DELAYS = [1200, 2500];
  const API = 'https://generativelanguage.googleapis.com/v1beta/models/';

  /* ======================================================================
     Gemini 설정 · 호출
     ====================================================================== */
  function cleanKey(key) { return String(key == null ? '' : key).trim(); }
  function normModel(m) { return String(m == null ? '' : m).trim().replace(/^models\//i, '').trim(); }
  function config() {
    const cfg = u.readLS(LS_KEY, null) || {};
    return { key: cleanKey(cfg.key), model: normModel(cfg.model) || DEFAULT_MODEL };
  }
  function ready() { return Boolean(config().key); }
  function saveConfig(key, model) {
    u.writeLS(LS_KEY, { key: cleanKey(key), model: normModel(model) || DEFAULT_MODEL });
  }
  function clearConfig() { u.writeLS(LS_KEY, {}); }
  /** 키 모양 검사 — 새 형식(AQ.…)과 예전 형식(AIza…) 모두 받는다. 막는 건 빈 키·가운데 공백·너무 짧은 키뿐 */
  function keyProblem(key) {
    const k = String(key == null ? '' : key).trim();
    if (!k) return 'empty';
    if (/\s/.test(k)) return 'space';
    if (k.length < 8) return 'short';
    return '';
  }
  function modelChain(primary) {
    const chain = [];
    [primary || DEFAULT_MODEL, DEFAULT_MODEL].concat(FALLBACK_MODELS).forEach(function (m) {
      const name = normModel(m);
      if (name && chain.indexOf(name) < 0) chain.push(name);
    });
    return chain;
  }
  function errorText(err) {
    const c = (err && err.code) || '';
    if (c === 'no_key') return 'API 키가 없어요';
    if (c === 'bad_key') {
      const s = Number(err && err.status) || 0;
      if (s === 404) return '모델 이름이 맞지 않아요 — 모델 칸을 확인해 주세요';
      if (s === 401 || s === 403) return 'API 키가 맞지 않아요 — 키를 다시 확인해 주세요';
      return 'Gemini가 요청을 거절했어요 (HTTP ' + s + ') — 잠시 후 다시 시도해 주세요';
    }
    if (c === 'rate') return '잠깐 사용량이 넘었어요 — 잠시 후 다시 눌러 주세요(429)';
    if (c === 'busy') return '구글 서버가 잠시 혼잡해요 — 잠시 후 다시 눌러 주세요(' + (Number(err && err.status) || 503) + ')';
    if (c === 'network') return 'Gemini에 연결하지 못했어요 — 인터넷을 확인해 주세요';
    if (c === 'invalid_json') return 'Gemini 응답을 읽지 못했어요 — 한 번 더 눌러 주세요';
    if (c === 'no_thumbs') return '사진 썸네일을 읽지 못했어요 — Worker 주소가 올바른지 확인해 주세요';
    return 'Gemini가 응답하지 못했어요' + (err && err.status ? ' (HTTP ' + err.status + ')' : '');
  }
  function httpError(status, text) {
    const s = Number(status) || 0;
    let code = 'failed';
    if (s === 429) code = 'rate';
    else if (s === 500 || s === 502 || s === 503 || s === 504 || s === 529) code = 'busy';
    else if (s >= 400 && s < 500) code = 'bad_key';
    return { code: code, status: s, detail: String(text || '').slice(0, 200) };
  }
  function retryable(err) { const c = err && err.code; return c === 'busy' || c === 'rate' || c === 'network'; }
  function wait(ms) { return new Promise(function (resolve) { window.setTimeout(resolve, ms); }); }

  function once(model, content, opts) {
    const cfg = config();
    let ctl = null, timer = null;
    try { ctl = window.AbortController ? new window.AbortController() : null; } catch (e) { ctl = null; }
    if (ctl) timer = window.setTimeout(function () { try { ctl.abort(); } catch (e) {} }, (opts && opts.timeout) || 60000);
    return window.fetch(API + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: content }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (!res.ok) return res.text().then(function (text) { throw httpError(res.status, text); });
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
  function tryModel(model, content, opts, delays) {
    let attempt = 0;
    function go() {
      return once(model, content, opts).then(function (out) {
        opts.usedModel = model;
        return out;
      }).catch(function (err) {
        if (retryable(err) && !err.timedOut && attempt < delays.length) {
          const ms = delays[attempt];
          attempt += 1;
          return wait(ms).then(go);
        }
        throw err;
      });
    }
    return go();
  }
  /** JSON 응답만 받는다 — 429·503·네트워크 오류면 재시도, 그래도 막히면 예비 모델로 폴백 */
  function json(parts, opts) {
    const cfg = config();
    if (!cfg.key) return Promise.reject({ code: 'no_key' });
    const content = typeof parts === 'string' ? [{ text: parts }] : parts;
    const options = opts || {};
    const chain = modelChain(options.model || cfg.model || DEFAULT_MODEL);
    let job = tryModel(chain[0], content, options, RETRY_DELAYS);
    chain.slice(1).forEach(function (model) {
      job = job.catch(function (err) {
        if (!retryable(err)) throw err;
        return tryModel(model, content, options, [RETRY_DELAYS[0]]).catch(function (fallbackErr) {
          if (retryable(fallbackErr)) throw fallbackErr;
          throw err;
        });
      });
    });
    return job;
  }

  /* ======================================================================
     응답 정규화 — ID: 접두사·대소문자·배열/객체 변형을 모두 흡수
     ====================================================================== */
  function idRaw(v) {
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
  function idKey(v) { return idRaw(v).toLowerCase(); }
  function cleanText(v) {
    if (v && typeof v === 'object') {
      v = v.text != null ? v.text : (v.title != null ? v.title : (v.subtitle != null ? v.subtitle : (v.caption != null ? v.caption : (v.value != null ? v.value : ''))));
    }
    let s = String(v == null ? '' : v).trim();
    s = s.replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
    s = s.replace(/^(?:title|subtitle|caption|text|dayTitle|day_title|dayNote|day_note|note|coverPlace|cover_place|coverplace|intro|tripIntro|trip_intro)\s*[:：]\s*/i, '').trim();
    s = s.replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
    return s;
  }
  /** 키 이름 비교용 — 대소문자·밑줄·공백·하이픈을 무시한다 (coverPlace = cover_place = Cover Place = coverplace) */
  function normKey(k) { return String(k == null ? '' : k).toLowerCase().replace(/[\s_\-]+/g, ''); }
  /** 객체에서 이름이 맞는 첫 값을 꺼낸다 */
  function pickBy(obj, names) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
    const want = names.map(normKey);
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i += 1) {
      if (want.indexOf(normKey(keys[i])) >= 0) return obj[keys[i]];
    }
    return undefined;
  }
  /** AI 응답에서 여행 제목·부제·표지 장소(coverPlace)·목차 소개글(intro)을 뽑는다 —
      키 대소문자·밑줄·배열·래퍼 객체(tripCopy 등)·'coverPlace:' 접두사 같은 변형을 모두 흡수한다 */
  function tripCopyFrom(res) {
    const out = { title: '', subtitle: '', coverPlace: '', intro: '' };
    if (!res || typeof res !== 'object') return out;
    let src = Array.isArray(res) ? res[0] : res;
    if (!src || typeof src !== 'object') return out;
    const wrapKeys = ['tripCopy', 'trip_copy', 'tripcopy', 'tripInfo', 'trip_info', 'copy', 'intro_copy', 'trip', 'result', 'data'];
    for (let i = 0; i < wrapKeys.length; i += 1) {
      const w = pickBy(src, [wrapKeys[i]]);
      if (w && typeof w === 'object' && !Array.isArray(w)) { src = Object.assign({}, w, src); break; }
      if (Array.isArray(w) && w[0] && typeof w[0] === 'object') { src = Object.assign({}, w[0], src); break; }
    }
    const tt = cleanText(pickBy(src, ['title', 'tripTitle', 'trip_title', 'journalTitle', 'journal_title']));
    const st = cleanText(pickBy(src, ['subtitle', 'sub_title', 'tripSubtitle', 'trip_subtitle', 'tagline']));
    const cp = cleanText(pickBy(src, ['coverPlace', 'cover_place', 'cover place', 'coverplace', 'city', 'coverCity', 'cover_city', 'region', 'placeName', 'place_name']));
    const it = cleanText(pickBy(src, ['intro', 'tripIntro', 'trip_intro', 'tripintroduction', 'introduction', 'description', 'summary', 'overview', 'about']));
    out.title = tt.replace(/\s+/g, ' ').trim().slice(0, 80);
    out.subtitle = st.replace(/\s+/g, ' ').trim().slice(0, 140);
    out.coverPlace = cp.replace(/\s+/g, ' ').trim().slice(0, 60);
    out.intro = it.replace(/\s+/g, ' ').trim().slice(0, 400);
    return out;
  }
  /** captions 가 객체·배열·키 접두사 변형이어도 id(소문자)→캡션 Map */
  function captionMap(raw) {
    const map = new Map();
    function add(k, v) {
      const key = idKey(k);
      const c = cleanText(v);
      if (key && c && !map.has(key)) map.set(key, c);
    }
    function walk(src) {
      if (!src || typeof src !== 'object') return;
      if (Array.isArray(src)) {
        src.forEach(function (it) {
          if (!it || typeof it !== 'object') return;
          const id = it.id != null ? it.id : (it.photoId != null ? it.photoId : it.photo_id);
          const c = it.caption != null ? it.caption : (it.text != null ? it.text : (it.ko != null ? it.ko : it.content));
          add(id, c);
        });
        return;
      }
      if (src.captions && typeof src.captions === 'object') walk(src.captions);
      if (src.id != null && (src.caption != null || src.text != null)) add(src.id, src.caption != null ? src.caption : src.text);
      Object.keys(src).forEach(function (k) {
        if (k === 'captions' || k === 'id' || k === 'photoId' || k === 'photo_id' || k === 'caption' || k === 'text') return;
        let v = src[k];
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          v = v.caption != null ? v.caption : (v.text != null ? v.text : (v.ko != null ? v.ko : v.value));
        }
        add(k, v);
      });
    }
    walk(raw);
    return map;
  }
  /** duplicates 가 배열·객체·콤마 문자열 어느 쪽이어도 id 목록으로 */
  function idList(raw) {
    const out = [];
    function push(v) {
      if (v == null) return;
      if (typeof v === 'string') {
        v.split(/[\n,;]+/).forEach(function (part) {
          const id = idRaw(part);
          if (id && !/\s/.test(id)) out.push(id);
        });
        return;
      }
      if (Array.isArray(v)) { v.forEach(push); return; }
      if (typeof v === 'object') {
        if (v.id != null || v.photoId != null || v.photo_id != null || v.photo != null) { push(idRaw(v)); return; }
        Object.keys(v).forEach(function (k) { if (v[k]) push(k); });
      }
    }
    push(raw);
    const seen = new Set();
    const uniq = [];
    out.forEach(function (id) { const k = id.toLowerCase(); if (!seen.has(k)) { seen.add(k); uniq.push(id); } });
    return uniq;
  }
  /** duplicates 를 {id, of} 쌍 목록으로 — "[{id, of}]" · ["id"] · {id: id} · 콤마 문자열 모두 호환.
      of(대표 사진 id)가 없거나 자기 자신이면 null */
  function dupPairs(raw) {
    const out = [];
    function push(v) {
      if (v == null) return;
      if (typeof v === 'string') {
        idList(v).forEach(function (id) { out.push({ id: id, of: null }); });
        return;
      }
      if (Array.isArray(v)) { v.forEach(push); return; }
      if (typeof v === 'object') {
        const hasId = v.id != null || v.photoId != null || v.photo_id != null || v.photo != null;
        if (hasId) {
          const id = idRaw(v);
          let ofRaw = v.of != null ? v.of : (v.keep != null ? v.keep : (v.keepId != null ? v.keepId : (v.keep_id != null ? v.keep_id :
            (v.rep != null ? v.rep : (v.representative != null ? v.representative : (v.ofId != null ? v.ofId : (v.of_id != null ? v.of_id :
            (v.best != null ? v.best : (v.original != null ? v.original : v.keepPhoto)))))))));
          let of = ofRaw != null ? idRaw(ofRaw) : null;
          if (of && of.toLowerCase() === String(id).toLowerCase()) of = null;
          out.push({ id: id, of: of || null });
          return;
        }
        Object.keys(v).forEach(function (k) { if (v[k]) push(k); });
      }
    }
    push(raw);
    const seen = new Map();
    const uniq = [];
    out.forEach(function (it) {
      if (!it.id) return;
      const k = it.id.toLowerCase();
      if (seen.has(k)) { const prev = seen.get(k); if (!prev.of && it.of) prev.of = it.of; return; }
      seen.set(k, it); uniq.push(it);
    });
    return uniq;
  }
  /** 날짜(점·슬래시·한글·8자리) 또는 DAY n / n 순번을 키로 하는 객체 → { 'YYYY-MM-DD': transform(value) }
      transform 이 null 을 돌려주면 버린다. dates 에 없는 날짜는 버린다 */
  function dateKeyed(raw, dates, transform) {
    const out = {};
    if (raw == null) return out;
    const byDate = new Map();
    const byIndex = new Map();
    function add(k, v) {
      if (v == null || v === '') return;
      const val = transform(v);
      if (val == null) return;
      const ks = String(k == null ? '' : k).trim().replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
      const dm = /(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(ks) || /^(\d{4})(\d{2})(\d{2})$/.exec(ks);
      if (dm) byDate.set(dm[1] + '-' + u.pad2(Number(dm[2])) + '-' + u.pad2(Number(dm[3])), val);
      const im = /^(?:day\s*)?0*(\d+)$/i.exec(ks);
      if (im) byIndex.set(Number(im[1]), val);
    }
    if (Array.isArray(raw)) raw.forEach(function (v, i) { add('DAY ' + (i + 1), v); });
    else if (typeof raw === 'object') Object.keys(raw).forEach(function (k) { add(k, raw[k]); });
    (dates || []).forEach(function (d, i) {
      const t = byDate.has(d) ? byDate.get(d) : byIndex.get(i + 1);
      if (t !== undefined) out[d] = t;
    });
    return out;
  }
  /** dayTitles · dayNotes 키를 날짜 또는 DAY n 순번으로 매칭 → { 'YYYY-MM-DD': text } */
  function dayMap(raw, dates) {
    return dateKeyed(raw, dates, function (v) { return cleanText(v) || null; });
  }
  /** 하루별 highlights — { 'YYYY-MM-DD': [id…] } */
  function highlightsMap(raw, dates) {
    return dateKeyed(raw, dates, function (v) {
      const ids = idList(v).map(idRaw).filter(Boolean);
      return ids.length ? ids : null;
    });
  }
  /** 하루별 groups — { 'YYYY-MM-DD': [[id, id…], …] } (2~4장 묶음만) */
  function groupsMap(raw, dates) {
    return dateKeyed(raw, dates, function (v) {
      const list = Array.isArray(v) ? v : (v && typeof v === 'object' ? [v] : []);
      const out = [];
      list.forEach(function (g) {
        let ids = null;
        if (Array.isArray(g)) ids = g.map(idRaw);
        else if (typeof g === 'string') ids = idList(g);
        else if (g && typeof g === 'object') ids = idList(g.ids != null ? g.ids : (g.photos != null ? g.photos : (g.group != null ? g.group : g.members)));
        const uniq = [];
        (ids || []).forEach(function (id) { if (id && uniq.indexOf(id) < 0) uniq.push(id); });
        if (uniq.length >= 2 && uniq.length <= 4) out.push(uniq);
      });
      return out.length ? out : null;
    });
  }

  /* ======================================================================
     프롬프트 — 1회차: 중복·연속촬영만 제외 + 전체 편집 / 2회차+: 캡션만
     ====================================================================== */
  const PLACE_FORMAT_RULE = '   If the coordinates are in mainland China (country code CN) use "English name · 中文 name" (for example "The Bund · 外滩"); for any other country use "English name · 한글 name" (for example "Gyeongbokgung · 경복궁"). If both names are the same write one name only. Use a short well-known name (never a full postal street address).';
  const PLACE_REFINE_RULE = [
    '   A "place" / "hintPlace" in the meta line is only a coarse automatic reverse-geocoding name — it is often far too broad (a whole county, district, park or resort, e.g. "Changxing County · 长兴太湖图影旅游度假区"). Refine it into the specific spot the photo was actually taken at, from BOTH the exact "gps" coordinates and what is visible in the photo (a specific gate, temple hall, pavilion, bridge, beach, cafe, museum wing, scenic spot…).',
    '   Never output a broader name than the hint. If the hint is already the most specific correct name, you may return it again or omit that id. Include every id with "gps" that you can name — do not skip a GPS photo just because it already has a hint.'
  ].join('\n');

  function batchPrompt(index, count, n) {
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      'This is batch ' + (index + 1) + ' of ' + count + ' — you will get ' + n + ' travel photos taken in time order from one trip.',
      'Before each image there is one JSON text line with its exact id, and after each image a short line "END <id>" closes that photo. Every metadata line belongs to exactly the one image right after it:',
      '{"id":"p-xxxxxxx","takenAt":"...","gps":"lat,lng","place":"...","hintPlace":"..."}',
      'Your job for THIS batch:',
      '1) "duplicates": find duplicate / burst shots — two or more frames of the same moment, same pose or near-identical composition taken seconds apart. Keep the single best frame: for each other frame list an object {"id":"<other id>","of":"<id of the best kept frame>"} in "duplicates". "of" is the plain id of the frame it should be replaced by (from this batch, never the duplicate itself and never in "duplicates").',
      '   Duplicates are ONLY frames from the same burst sequence (a few seconds apart). Different scenes, different times of day or different places are NOT duplicates. Usually only a few photos in a batch are duplicates — never list more than half of this batch in "duplicates"; if unsure, keep the photo.',
      '   Excluding duplicate / consecutive-shooting frames is the ONLY kind of exclusion. Every photo that is not a duplicate or burst shot stays in the magazine. If there are no duplicates, return an empty array [].',
      '2) "captions": one short warm Korean caption (no emoji, <= 45 characters) for EVERY photo in this batch that is NOT in "duplicates". Every kept id must have a caption.',
      '3) "dayTitles": one short poetic Korean title for EVERY date (YYYY-MM-DD) that appears in this batch.',
      '   "dayNotes": for EVERY such date, an editor’s note of 2-3 warm, evocative Korean sentences about that day’s mood and flow (<= 160 characters, no emoji, no quotes). It is printed at the top of that day’s EDITOR’S NOTE page.',
      '4) "places": for photos that have a "gps" line, give the most specific landmark / spot where the photo was taken, from BOTH the exact "gps" coordinates and what is visible in the photo.',
      PLACE_REFINE_RULE,
      PLACE_FORMAT_RULE,
      '5) "highlights": for EVERY date (YYYY-MM-DD) in this batch, pick 1 to 2 photo ids (from this batch, not in "duplicates") that deserve a SINGLE full-page feature photo — the most striking, best-composed frame of that day (beautiful light, strong subject, uncluttered). A highlight is printed alone at full page size, so never pick a blurry, crowded or near-duplicate frame. If a day has only one great frame, list just that one id.',
      '   Photos must always stay in their original chronological order — highlights and groups never reorder the photo sequence.',
      '6) "groups": optional — for any date, group 2 to 4 non-duplicate ids from this batch that belong together and would look lovely on one page together (same spot, same moment, or a natural 2/3/4-photo mini story). Add 1 to 3 groups per date when they genuinely fit; otherwise return []. A photo may appear in at most one group per date, and a group must be one of 2, 3 or 4 photos.',
      '7) Whole-trip "title" (2-4 words, English or Korean, evocative, no quotes), "subtitle" (one short evocative Korean line), "cover" — one plain id from this batch’s non-duplicate photos (a wide landscape with calm space for a title), "coverPlace" — a short Korean line naming the city / region(s) of the trip for the cover PLACE line (for example "상하이 · 항저우", <= 30 characters, no country name, no emoji), and "intro" — 2-3 warm Korean sentences introducing the whole trip for the table of contents (<= 220 characters, no emoji, no quotes).',
      'Return ONLY a JSON object in exactly this shape:',
      '{"title":"...","subtitle":"...","cover":"p-xxxxxxx","coverPlace":"...","intro":"...","duplicates":[{"id":"p-xxxxxxx","of":"p-xxxxxxx"}],"dayTitles":{"YYYY-MM-DD":"..."},"dayNotes":{"YYYY-MM-DD":"..."},"places":{"p-xxxxxxx":"English · 中文"},"captions":{"p-xxxxxxx":"..."},"highlights":{"YYYY-MM-DD":["p-xxxxxxx"]},"groups":{"YYYY-MM-DD":[["p-xxxxxxx","p-xxxxxxx"]]}}',
      'Rules:',
      '- "duplicates" is an array of {"id","of"} objects from this batch only: "id" is the duplicate to hide and "of" is the id of the best frame that stays (plain ids from this batch, never the cover, "of" must not itself be in "duplicates"). Use [] when there are none.',
      '- "captions" MUST be an object with one entry for EVERY non-duplicate id in this batch. Each key is the exact plain id (for example "p-abc123") with NO "ID:" prefix or quotes; each value is one short warm Korean sentence (no emoji, <= 45 characters).',
      '- "places" — give a specific spot name for GPS photos; a photo with "hintPlace" can and should be refined when the photo + coordinates show a more specific landmark (never broader than the hint).',
      '- "highlights" MUST have one entry for EVERY date in this batch: an array of 1-2 plain ids of that date (never an id from "duplicates"). "groups" is optional: date → array of 2-4 plain id arrays (may be empty).',
      '- Never invent IDs. No markdown, no commentary. Do not omit any caption or day note.'
    ].join('\n');
  }

  /** 보조 여행 소개글 프롬프트 — 제목·부제·표지 장소·소개글·날짜 제목/노트 중 필요한 키만 묻는다.
      need 는 객체 { title, subtitle, coverPlace, intro, dayTitles, dayNotes } 또는 예전 방식 (needCover, needIntro) 불리언 */
  function tripCopyPrompt(info, need, needIntro) {
    let nd;
    if (need && typeof need === 'object') nd = need;
    else nd = { coverPlace: !!need, intro: !!needIntro };
    const keys = [];
    if (nd.dayTitles) keys.push('"dayTitles":{"YYYY-MM-DD":"..."}');
    if (nd.dayNotes) keys.push('"dayNotes":{"YYYY-MM-DD":"..."}');
    if (nd.title) keys.push('"title":"..."');
    if (nd.subtitle) keys.push('"subtitle":"..."');
    if (nd.coverPlace) keys.push('"coverPlace":"..."');
    if (nd.intro) keys.push('"intro":"..."');
    const dates = (nd.dayTitles || nd.dayNotes) && info && Array.isArray(info.days)
      ? ((Array.isArray(info.needDates) && info.needDates.length) ? info.needDates : info.days.map(function (d) { return d.date; }).filter(Boolean))
      : [];
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      'Write the missing whole-trip copy for this travel journal from the trip data below (JSON line).',
      JSON.stringify(info),
      'The "places" names were filled automatically from GPS and look like "English name · 中文 name" — use them to work out which city / region in China (or other country) the trip was in.',
      nd.title ? '- "title": whole-trip title, 2-4 words in English or Korean, evocative, no quotes (<= 40 characters).' : '',
      nd.subtitle ? '- "subtitle": one short evocative KOREAN line for the cover (<= 80 characters, no emoji, no quotes).' : '',
      nd.coverPlace ? '- "coverPlace": a short KOREAN line naming the city / region(s) of the trip for the cover PLACE line, e.g. "상하이 · 항저우", "후저우 · 창싱", "제주" (translate Chinese place names into Korean; <= 30 characters, no country name, no emoji, no quotes).' : '',
      nd.intro ? '- "intro": 2-3 warm, evocative KOREAN sentences introducing the whole trip for the table of contents (<= 220 characters, no emoji, no quotes). Base it on the day titles, places and photo count above.' : '',
      nd.dayTitles ? '- "dayTitles": for ONLY these dates (' + dates.join(', ') + ') a short poetic KOREAN title (no emoji, no quotes, <= 70 characters).' : '',
      nd.dayNotes ? '- "dayNotes": for ONLY these dates (' + dates.join(', ') + ') a KOREAN editor’s note of 2-3 warm, evocative sentences (<= 160 characters, no emoji, no quotes).' : '',
      'Return ONLY JSON in exactly this shape: {' + keys.join(',') + '}',
      'Use exactly these key names, no markdown, no commentary.'
    ].filter(Boolean).join('\n');
  }

  function captionPrompt(ids) {
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      'Some captions are missing. Write one short warm Korean caption for EVERY listed photo id below (no emoji, <= 45 characters).',
      'The photo ids are: ' + ids.join(', '),
      'Return ONLY JSON in this exact shape:',
      '{"captions":{' + ids.map(function (id) { return JSON.stringify(id) + ':"..."'; }).join(',') + '}}',
      'Rules: every key must be one of the exact plain ids above, with NO "ID:" prefix. Do not include "duplicates". Do not add extra ids, markdown, or commentary.'
    ].join('\n');
  }
  function notesPrompt(daysData, needTitles) {
    if (needTitles === false) {
      return [
        'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
        'Some day notes are missing. For each travel day below write a Korean editor’s note ("dayNotes"): 2-3 warm, evocative sentences about the mood and flow of that day (<= 160 characters, no emoji, no quotes).',
        'Return ONLY JSON in this exact shape: {"dayNotes":{"YYYY-MM-DD":"..."}}',
        'Days:'
      ].concat(daysData.map(function (d) { return JSON.stringify(d); })).concat([
        'Rules: every key must be the exact date (YYYY-MM-DD) above. Do not include "duplicates". No markdown, no commentary.'
      ]).join('\n');
    }
    return [
      'You are the photo editor of a warm editorial travel magazine (Kinfolk / Cereal mood).',
      'Some day copy is missing. For each travel day below write a short poetic Korean title ("dayTitles") and a Korean editor’s note ("dayNotes"): 2-3 warm, evocative sentences about the mood and flow of that day (<= 160 characters, no emoji, no quotes).',
      'Return ONLY JSON in this exact shape: {"dayTitles":{"YYYY-MM-DD":"..."},"dayNotes":{"YYYY-MM-DD":"..."}}',
      'Days:'
    ].concat(daysData.map(function (d) { return JSON.stringify(d); })).concat([
      'Rules: every key must be the exact date (YYYY-MM-DD) above. No markdown, no commentary.'
    ]).join('\n');
  }
  function metaLine(p) {
    const meta = { id: p.id };
    if (p.takenAt || p.date) meta.takenAt = p.takenAt || p.date;
    if (p.lat != null && p.lng != null) meta.gps = Number(p.lat).toFixed(5) + ',' + Number(p.lng).toFixed(5);
    if (p.place) meta.place = p.place;
    // 자동 역지오코딩 이름은 힌트일 뿐 — AI 가 사진·좌표를 보고 더 구체적인 스팟으로 다듬을 수 있다 (직접 고친 placeEdited 는 제외)
    if (p.place && p.lat != null && p.lng != null && p.placeEdited !== true) meta.hintPlace = p.place;
    return JSON.stringify(meta);
  }
  function batchParts(list, index, count, imgParts, promptText) {
    // 이미지가 없는 사진은 메타데이터도 보내지 않는다 — 짝이 어긋나면 뒤따르는 캡션이 한 칸씩 밀린다.
    // 보낸 사진마다 [메타데이터, 이미지, "END <id>" 경계] 세 조각을 고정해 40장 배치에서도 ID 와 이미지가 섞이지 않게 한다.
    const sent = [];
    list.forEach(function (p) {
      const ip = imgParts && imgParts.get ? imgParts.get(p.id) : null;
      if (!ip) return;
      sent.push({ p: p, ip: ip });
    });
    const parts = [{ text: promptText || batchPrompt(index, count, sent.length) }];
    sent.forEach(function (it) {
      parts.push({ text: metaLine(it.p) });
      parts.push(it.ip);
      parts.push({ text: 'END ' + it.p.id });
    });
    return parts;
  }
  function uniqueDates(list) {
    const out = [];
    list.forEach(function (p) { if (p.date && out.indexOf(p.date) < 0) out.push(p.date); });
    return out.sort();
  }

  /* ======================================================================
     배치 합치기 · 보조 재시도 · 최종 반영
     ====================================================================== */
  /** place 문자열 정리 — 따옴표·공백·구분점 정돈 ('The Bund • 外滩' → 'The Bund · 外滩') */
  function cleanPlace(v) {
    if (v && typeof v === 'object') v = v.place != null ? v.place : (v.name != null ? v.name : (v.text != null ? v.text : (v.value != null ? v.value : '')));
    let s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    s = s.replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’]+$/g, '');
    s = s.replace(/^place\s*[:：]\s*/i, '').trim();
    s = s.replace(/\s*[·•・|]\s*/g, ' · ').trim();
    return s.slice(0, 80);
  }
  /** places 가 객체·배열 변형이어도 id(소문자)→장소 Map */
  function placeMap(raw) {
    const map = new Map();
    if (!raw || typeof raw !== 'object') return map;
    if (raw.places && typeof raw.places === 'object') raw = raw.places;
    function add(k, v) {
      const key = idKey(k);
      const p = cleanPlace(v);
      if (key && p && !map.has(key)) map.set(key, p);
    }
    if (Array.isArray(raw)) {
      raw.forEach(function (it) {
        if (!it || typeof it !== 'object') return;
        add(it.id != null ? it.id : (it.photoId != null ? it.photoId : it.photo_id), it.place != null ? it.place : (it.name != null ? it.name : it.text));
      });
      return map;
    }
    Object.keys(raw).forEach(function (k) { add(k, raw[k]); });
    return map;
  }
  /** v23 — 이미 중복 분류를 마친 기존 사진인가.
      한 번 ✨ AI로 정리를 거친 사진(aiDeduped)과 레거시(v22 이하: trip.ai.dedupDone === true 이고 새 사진 표시 aiDeduped:false 가 아님),
      그리고 수동 빼기/살리기(manual out/keep)는 다시 AI를 돌려도 p.removed 상태를 덮지 않는다. */
  function isDedupLocked(p, trip) {
    if (!p) return false;
    if (p.manual === 'out' || p.manual === 'keep') return true;
    if (p.aiDeduped === true) return true;
    if (trip && trip.ai && trip.ai.dedupDone === true && p.aiDeduped !== false) return true;
    return false;
  }
  /** AI 정리에서 '남기는 사진' 판정 — applyJob 과 똑같은 규칙 (살리기 keep 은 중복이어도 남긴다 · 기존 사진은 지금 상태 그대로) */
  function isKeptByAi(p, dupSet, trip) {
    if (!p) return false;
    if (p.manual === 'keep') return true;
    if (p.manual === 'out') return false;
    if (isDedupLocked(p, trip)) return !p.removed;   // v23 — 이미 분류된 기존 사진은 지금의 포함/제외 상태 그대로
    return !dupSet.has(idKey(p.id));
  }
  /** AI가 한 배치를 통째로(또는 거의 다) 중복이라고 돌려보낸 과잉 응답인지 */
  function absurdDupCount(dupCount, total) {
    if (!(dupCount > 0) || !(total > 0)) return false;
    if (dupCount >= total) return true;
    if (total >= 3 && dupCount >= total - 1) return true;
    return dupCount / total >= 0.85;
  }
  function mergeBatch(acc, res, list, trip) {
    if (!acc.places || typeof acc.places !== 'object') acc.places = {};
    if (!acc.captions) acc.captions = {};
    if (!acc.dayTitles) acc.dayTitles = {};
    if (!acc.dayNotes) acc.dayNotes = {};
    if (!Array.isArray(acc.duplicates)) acc.duplicates = [];
    if (!acc.highlights || typeof acc.highlights !== 'object') acc.highlights = {};
    if (!acc.groups || typeof acc.groups !== 'object') acc.groups = {};
    if (!acc.dupOf || typeof acc.dupOf !== 'object' || Array.isArray(acc.dupOf)) acc.dupOf = {};
    const byKey = new Map(list.map(function (p) { return [idKey(p.id), p]; }));
    // 1) 중복 — {"id","of"} 의 of 도 함께 저장한다 (문자열 배열 응답도 호환). 과잉 응답 안전장치 유지 · 직접 살리기(manual==='keep')한 사진은 지우지 않는다
    {
      const rawPairs = [];
      const rawDups = [];
      dupPairs(res.duplicates != null ? res.duplicates : res.duplicate).forEach(function (it) {
        const k = idKey(it.id);
        if (!byKey.has(k) || rawDups.indexOf(k) >= 0) return;
        const pp = byKey.get(k);
        // v23 — 이미 중복 분류를 마친 기존 사진은 AI가 다시 중복으로 불러도 무시한다 (기존 셀렉트 상태 불변)
        if (pp && isDedupLocked(pp, trip)) return;
        rawDups.push(k);
        rawPairs.push({ k: k, ofKey: it.of ? idKey(it.of) : null });
      });
      if (absurdDupCount(rawDups.length, list.length)) {
        acc.dupGuarded = (acc.dupGuarded || 0) + 1;
        acc.dupGuardedIds = (acc.dupGuardedIds || 0) + rawDups.length;
      } else {
        rawPairs.forEach(function (it) {
          const p = byKey.get(it.k);
          if (p && p.manual === 'keep') return;   // 직접 살리기한 사진은 AI가 중복으로 불러도 지우지 않는다
          if (acc.duplicates.indexOf(it.k) < 0) acc.duplicates.push(it.k);
          if (it.ofKey && it.ofKey !== it.k) acc.dupOf[it.k] = it.ofKey;
        });
      }
    }
    // 2) places — GPS 사진의 장소는 AI 가 사진·좌표를 보고 더 구체적인 스팟으로 다듬을 수 있다.
    //    직접 고친 장소(placeEdited)는 절대 건드리지 않는다. 같은 배치에서 먼저 온 값을 유지
    if (res.places != null) {
      placeMap(res.places).forEach(function (v, k) {
        const p = byKey.get(k);
        if (!p || p.lat == null || p.lng == null) return;
        if (p.placeEdited === true) return;
        if (!acc.places[k]) acc.places[k] = v;
      });
    }
    captionMap(res.captions != null ? res.captions : res.caption).forEach(function (v, k) {
      if (!acc.captions[k]) acc.captions[k] = v;
    });
    const dates = uniqueDates(list);
    const dt = dayMap(res.dayTitles != null ? res.dayTitles : res.day_titles, dates);
    Object.keys(dt).forEach(function (d) { if (!acc.dayTitles[d]) acc.dayTitles[d] = dt[d]; });
    const dn = dayMap(res.dayNotes != null ? res.dayNotes : res.day_notes, dates);
    Object.keys(dn).forEach(function (d) { if (!acc.dayNotes[d]) acc.dayNotes[d] = dn[d]; });
    // 여행 제목·부제 — 빈 값만 받는다 (이미 채워진 제목·부제는 applyJob 의 needsTitle/needsSubtitle 가 지킨다)
    const copy = tripCopyFrom(res);
    if (!acc.title && copy.title) acc.title = copy.title;
    if (!acc.subtitle && copy.subtitle) acc.subtitle = copy.subtitle;
    if (!acc.cover) {
      const cov = idKey(res.cover != null ? res.cover : res.coverId);
      if (cov && byKey.has(cov)) acc.cover = byKey.get(cov).id;
    }
    // 표지는 절대 중복으로 빼지 않는다
    if (acc.cover) {
      const ck = idKey(acc.cover);
      const ci = acc.duplicates.indexOf(ck);
      if (ci >= 0) { acc.duplicates.splice(ci, 1); if (acc.dupOf) delete acc.dupOf[ck]; }
    }
    // 표지 장소(city) · 목차 소개글(intro) — 맨 앞에 온 값을 쓴다
    if (!acc.coverPlace && copy.coverPlace) acc.coverPlace = copy.coverPlace;
    if (!acc.intro && copy.intro) acc.intro = copy.intro;
    // 4) highlights · groups (v19) — 이 배치에 있는, 중복으로 빠지지 않은 사진 id 만. 날짜별 하이라이트 최대 2장
    const hlMap = highlightsMap(res.highlights != null ? res.highlights : (res.highlight != null ? res.highlight : res.spreads), dates);
    Object.keys(hlMap).forEach(function (d) {
      if (!Array.isArray(acc.highlights[d])) acc.highlights[d] = [];
      hlMap[d].forEach(function (raw) {
        const p = byKey.get(idKey(raw));
        if (!p) return;
        if (acc.duplicates.indexOf(idKey(p.id)) >= 0) return;
        const exists = acc.highlights[d].some(function (x) { return idKey(x) === idKey(p.id); });
        if (!exists && acc.highlights[d].length < 2) acc.highlights[d].push(p.id);
      });
    });
    const grMap = groupsMap(res.groups != null ? res.groups : res.spreads, dates);
    Object.keys(grMap).forEach(function (d) {
      if (!Array.isArray(acc.groups[d])) acc.groups[d] = [];
      grMap[d].forEach(function (ids) {
        const real = [];
        ids.forEach(function (raw) {
          const p = byKey.get(idKey(raw));
          if (!p) return;
          if (acc.duplicates.indexOf(idKey(p.id)) >= 0) return;
          if (real.indexOf(p.id) < 0) real.push(p.id);
        });
        if (real.length < 2 || acc.groups[d].length >= 12) return;
        const sig = real.slice().sort().join('|');
        if (acc.groups[d].some(function (g) { return g.slice().sort().join('|') === sig; })) return;
        acc.groups[d].push(real);
      });
    });
  }

  /** 빠진 캡션(이 배치의 남긴 사진 id만) · 빠진 날짜 제목/노트(이 배치에 나온 날짜만) → 보조 호출 1회씩 */
  async function retryMissing(acc, list, trip, imgParts, label) {
    const dupSet = new Set(acc.duplicates);
    // applyJob 과 같은 규칙 — 직접 살리기(manual==='keep')한 사진은 중복 목록에 있어도 캡션·노트 대상에서 빠지지 않고,
    // 이미 분류된 기존 사진은 지금의 포함/제외 상태 그대로다 (v23)
    const kept = list.filter(function (p) { return isKeptByAi(p, dupSet, trip); });
    // 직접 손으로 적은 캡션(captionEdited)은 AI 가 덮지 않을 것이므로 보조 요청에서 빠지고 '비어 있음'도 아니다
    const missingCaps = kept.filter(function (p) { return p.captionEdited !== true && !acc.captions[idKey(p.id)]; });
    if (missingCaps.length) {
      note(label + ' · 빠진 캡션 ' + missingCaps.length + '장만 다시 요청…', false);
      await u.nextFrame();
      const sendCaps = missingCaps.filter(function (p) { return !!imgParts.get(p.id); });
      if (sendCaps.length) {
        const parts = [{ text: captionPrompt(sendCaps.map(function (p) { return p.id; })) }];
        sendCaps.forEach(function (p) {
          parts.push({ text: metaLine(p) });
          parts.push(imgParts.get(p.id));
          parts.push({ text: 'END ' + p.id });
        });
        const opts = { timeout: 120000 };
        try {
          const aux = await json(parts, opts);
          if (opts.usedModel) acc.usedModel = opts.usedModel;
          captionMap(aux && aux.captions != null ? aux.captions : aux).forEach(function (v, k) {
            if (!acc.captions[k]) acc.captions[k] = v;
          });
        } catch (e) { acc.auxErrors = (acc.auxErrors || 0) + 1; }
      }
    }
    const dates = uniqueDates(list);
    // v23 — 날짜 제목이 이미 적힌 날과 사진이 0장인 날은 다시 묻지 않는다 (빈 제목만 채운다)
    const tripDayByDate = function (d) {
      return (trip && Array.isArray(trip.days)) ? trip.days.find(function (x) { return x.date === d; }) : null;
    };
    const dayTitleDone = function (d) { const day = tripDayByDate(d); return !!(day && String(day.title || '').trim()); };
    const dayNoteDone = function (d) { const day = tripDayByDate(d); return !!(day && String(day.note || '').trim()); };
    const missingTitleDays = dates.filter(function (d) { return !acc.dayTitles[d] && !dayTitleDone(d); });
    const missingNoteDays = dates.filter(function (d) { return !acc.dayNotes[d] && !dayNoteDone(d); });
    const missingDays = dates.filter(function (d) { return missingTitleDays.indexOf(d) >= 0 || missingNoteDays.indexOf(d) >= 0; });
    const needTitles = missingTitleDays.length > 0;
    if (missingDays.length) {
      note(label + ' · 빠진 ' + (needTitles ? '날짜 제목·노트 ' : '에디터스 노트 ') + missingDays.length + '일만 다시 요청…', false);
      await u.nextFrame();
      const daysData = missingDays.map(function (date) {
        const ps = list.filter(function (p) { return p.date === date && isKeptByAi(p, dupSet, trip); });
        const item = { date: date, photos: ps.length };
        const day = trip.days.find(function (d) { return d.date === date; });
        if (day && day.title) item.title = day.title;
        if (day && day.note) item.note = String(day.note).slice(0, 80);
        const places = [];
        ps.forEach(function (p) { const pl = String(p.place || '').trim(); if (pl && places.indexOf(pl) < 0) places.push(pl); });
        if (places.length) item.places = places.slice(0, 4);
        const caps = ps.map(function (p) { return acc.captions[idKey(p.id)] || ''; }).filter(Boolean).slice(0, 5);
        if (caps.length) item.captions = caps;
        return item;
      });
      const opts = { timeout: 120000 };
      try {
        const aux = await json([{ text: notesPrompt(daysData, needTitles) }], opts);
        if (opts.usedModel) acc.usedModel = opts.usedModel;
        if (needTitles) {
          const dt = dayMap(aux && (aux.dayTitles != null ? aux.dayTitles : aux.day_titles), missingDays);
          Object.keys(dt).forEach(function (d) { if (!acc.dayTitles[d]) acc.dayTitles[d] = dt[d]; });
        }
        const dn = dayMap(aux && (aux.dayNotes != null ? aux.dayNotes : aux.day_notes), missingDays);
        Object.keys(dn).forEach(function (d) { if (!acc.dayNotes[d]) acc.dayNotes[d] = dn[d]; });
      } catch (e) { acc.auxErrors = (acc.auxErrors || 0) + 1; }
    }
  }

  /* ======================================================================
     빈 글 판정 · 보조 여행 소개글
     ====================================================================== */
  const DEFAULT_TITLE = '나의 여행';
  /** 여행 제목이 비어 있거나 새 여행의 기본 자리표시('나의 여행')일 때만 AI 가 쓴다 */
  function needsTitle(trip) {
    if (!trip) return false;
    const t = String(trip.title || '').trim();
    return !t || t === DEFAULT_TITLE;
  }
  function needsSubtitle(trip) { return !trip || !String(trip.subtitle || '').trim(); }
  /** 표지가 없거나 지금 표지 사진이 빠진 사진이면 AI 가 고를 수 있다 (직접 '표지 지정'한 살아 있는 표지는 유지) */
  function needsCover(trip) {
    if (!trip) return false;
    const cur = trip.coverPhotoId ? V.state.photos.get(trip.coverPhotoId) : null;
    return !(cur && !cur.removed);
  }
  function needsIntro(trip) { return !String(trip.intro || '').trim() && trip.introEdited !== true; }
  /** 표지 장소가 아직 없거나 GPS 장소 이름으로 채운 임시값(cityAuto)이면 AI 가 채울 수 있다. 직접 적은 값(cityEdited)은 절대 덮지 않는다 */
  function needsCoverPlace(trip) {
    if (!trip || trip.cityEdited === true) return false;
    return !String(trip.city || '').trim() || trip.cityAuto === true;
  }
  function dayNeedsNote(trip, date) {
    const day = ((trip && trip.days) || []).find(function (d) { return d.date === date; });
    if (!day) return false;
    return V.keptPids(day).length > 0 && !String(day.note || '').trim();
  }
  function dayNeedsTitle(trip, date) {
    const day = ((trip && trip.days) || []).find(function (d) { return d.date === date; });
    if (!day) return false;
    return V.keptPids(day).length > 0 && !String(day.title || '').trim();
  }

  /** 보조 응답 하나를 acc 에 합친다 — 빈 값만, 직접 고친 값·이미 채워진 값은 그대로 */
  function mergeAuxCopy(acc, aux, need, dates) {
    const copy = tripCopyFrom(aux);
    if (need.title && !acc.title && copy.title) acc.title = copy.title;
    if (need.subtitle && !acc.subtitle && copy.subtitle) acc.subtitle = copy.subtitle;
    if (need.coverPlace && !acc.coverPlace && copy.coverPlace) acc.coverPlace = copy.coverPlace;
    if (need.intro && !acc.intro && copy.intro) acc.intro = copy.intro;
    if (dates && dates.length) {
      if (need.dayTitles) {
        const dt = dayMap(aux && (aux.dayTitles != null ? aux.dayTitles : aux.day_titles), dates);
        Object.keys(dt).forEach(function (d) { if (!acc.dayTitles[d]) acc.dayTitles[d] = dt[d]; });
      }
      if (need.dayNotes) {
        const dn = dayMap(aux && (aux.dayNotes != null ? aux.dayNotes : aux.day_notes), dates);
        Object.keys(dn).forEach(function (d) { if (!acc.dayNotes[d]) acc.dayNotes[d] = dn[d]; });
      }
    }
  }

  /** 배치가 끝난 뒤에도 비어 있는 여행 글(제목·부제·표지 장소·목차 소개글 + 날짜 제목·노트)이 있으면 한 번 더 묻는다.
      직접 적은 값(cityEdited·introEdited)과 이미 채워진 제목·부제·날짜 제목은 절대 덮지 않는다. 응답이 비거나 실패하면 한 번 더 시도한다 */
  async function retryTripCopy(trip, acc) {
    const dayByDate = function (date) { return (trip.days || []).find(function (d) { return d.date === date; }); };
    const needDays = (trip.days || []).filter(function (d) {
      if (!V.keptPids(d).length) return false;
      const nt = !String(d.title || '').trim() && !acc.dayTitles[d.date];
      const nn = !String(d.note || '').trim() && !acc.dayNotes[d.date];
      return nt || nn;
    }).map(function (d) { return d.date; });
    const need = {
      title: !acc.title && needsTitle(trip),
      subtitle: !acc.subtitle && needsSubtitle(trip),
      coverPlace: !acc.coverPlace && needsCoverPlace(trip),
      intro: !acc.intro && needsIntro(trip),
      dayTitles: needDays.length > 0 && needDays.some(function (date) { return !acc.dayTitles[date] && dayNeedsTitle(trip, date); }),
      dayNotes: needDays.length > 0 && needDays.some(function (date) { return !acc.dayNotes[date] && dayNeedsNote(trip, date); })
    };
    const any = need.title || need.subtitle || need.coverPlace || need.intro || need.dayTitles || need.dayNotes;
    if (!any) return;
    const parts = [];
    if (need.title) parts.push('제목');
    if (need.subtitle) parts.push('부제');
    if (need.coverPlace) parts.push('표지 장소');
    if (need.intro) parts.push('목차 소개글');
    if (need.dayTitles || need.dayNotes) parts.push('날짜 글 ' + needDays.length + '일');
    note(parts.join('·') + '을 마저 쓰는 중…', false);
    await u.nextFrame();
    const places = [];
    V.tripPhotos(trip).forEach(function (p) {
      if (p.removed) return;
      const pl = String(p.place || '').trim();
      if (pl && places.indexOf(pl) < 0 && places.length < 8) places.push(pl);
    });
    const days = (trip.days || []).filter(function (d) { return V.keptPids(d).length > 0 || needDays.indexOf(d.date) >= 0; }).slice(0, 31).map(function (d) {
      const item = { date: d.date, photos: V.keptPids(d).length };
      if (d.title) item.title = d.title;
      if (d.note) item.note = String(d.note).slice(0, 80);
      return item;
    });
    const info = { title: trip.title || '', subtitle: trip.subtitle || '', days: days, needDates: needDays };
    if (places.length) info.places = places;
    const prompt = tripCopyPrompt(info, need);
    const send = { title: need.title, subtitle: need.subtitle, coverPlace: need.coverPlace, intro: need.intro, dayTitles: need.dayTitles, dayNotes: need.dayNotes };
    const doneNow = function () {
      if (need.title && !acc.title) return false;
      if (need.subtitle && !acc.subtitle) return false;
      if (need.coverPlace && !acc.coverPlace) return false;
      if (need.intro && !acc.intro) return false;
      if (need.dayTitles && needDays.some(function (d) { const day = dayByDate(d); return !acc.dayTitles[d] && !(day && String(day.title || '').trim()); })) return false;
      if (need.dayNotes && needDays.some(function (d) { const day = dayByDate(d); return !acc.dayNotes[d] && !(day && String(day.note || '').trim()); })) return false;
      return true;
    };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (attempt > 0) { await wait(600); note('빈 글을 한 번 더 요청하는 중…', false); }
      const opts2 = { timeout: 60000 };
      let aux = null;
      try { aux = await json([{ text: prompt }], opts2); }
      catch (e) { acc.auxErrors = (acc.auxErrors || 0) + 1; return; }   // 연결·모델 오류는 json() 이 이미 재시도·예비 모델까지 마쳤다
      if (opts2.usedModel) acc.usedModel = opts2.usedModel;
      mergeAuxCopy(acc, aux, send, needDays);
      if (doneNow()) return;
    }
  }

  /** AI 결과를 여행에 반영한다 — ✨ AI로 정리 하나뿐 (v19).
      - 중복 분류: 수동 빼기(p.manual === 'out')는 다시 분류하지 않고, 살리기(manual === 'keep')는 중복이어도 남긴다.
        과잉 중복 안전장치(absurdDupCount)는 그대로.
      - 직접 고친 글(captionEdited·placeEdited·cityEdited·introEdited)과 이미 채워진 제목·부제·날짜 제목·날짜 노트는 절대 덮지 않는다.
      - 하이라이트·페이지 묶음은 trip.days[di].layoutPlan 에 저장한다 (빼기된 사진·없는 id 는 버린다) */
  function applyJob(trip, job) {
    const acc = job.acc || {};
    const photos = V.tripPhotos(trip);
    // v23 — 이미 중복 분류를 마친 기존 사진(aiDeduped · 레거시 dedupDone · 수동 out/keep)은 잠금 —
    //        다시 ✨ AI로 정리를 돌려도 기존 p.removed 상태를 절대 덮지 않는다 (새로 추가된 사진만 중복 분류)
    const lockedBefore = new Set();
    photos.forEach(function (p) { if (isDedupLocked(p, trip)) lockedBefore.add(p.id); });
    // 최종 안전장치 — 수동 빼기·살리기를 뺀 사진이 거의 전부 '중복'이면(한 번에 여행이 통째로 비는 사고) 중복 제외를 무시한다
    // (v23: 분모 targetsN 은 잠긴 기존 사진을 포함한 전체 — 재실행에서 새 사진 몇 장이 중복이라고 해도 과잉 응답으로 오인하지 않는다)
    const dupRaw = new Set(acc.duplicates || []);
    let aiDupCandidates = 0, targetsN = 0;
    photos.forEach(function (p) {
      if (p.manual === 'out') return;
      targetsN += 1;
      if (!lockedBefore.has(p.id) && p.manual !== 'keep' && dupRaw.has(idKey(p.id))) aiDupCandidates += 1;
    });
    const dupGuardedAll = absurdDupCount(aiDupCandidates, targetsN);
    const dupSet = dupGuardedAll ? new Set() : dupRaw;
    if (dupGuardedAll) {
      if (!acc.dupGuarded) acc.dupGuarded = 1;
      acc.dupGuardedIds = Math.max(acc.dupGuardedIds || 0, aiDupCandidates);
    }
    photos.forEach(function (p) {
      if (p.manual === 'out') {
        p.removed = 'manual';   // 직접 뺀 사진은 AI 가 다시 분류하지 못한다
      } else if (p.manual === 'keep') {
        p.removed = null;
        p.aiDeduped = true;
      } else if (lockedBefore.has(p.id)) {
        // v23 — 기존 사진은 기존의 포함/제외 상태 그대로: null 이 새로 'ai' 로 빠지거나 'ai' 가 되살아나지 않는다
        if (p.removed === undefined) p.removed = null;
      } else {
        p.removed = dupSet.has(idKey(p.id)) ? 'ai' : null;
        p.aiDeduped = true;     // 이번 실행에서 중복 분류를 거침 — 다음 재실행부터는 잠금
      }
      V.markDirtyPhoto(p);
    });
    // 중복 연결(dupOf) — 제외된 중복이 어느 채택 사진의 컷인지 저장한다 (예전 응답·체크포인트에 없으면 null → 비교 시트가 가까운 사진으로 찾는다)
    {
      const photoByKey = new Map(photos.map(function (p) { return [idKey(p.id), p]; }));
      const accDupOf = (acc.dupOf && typeof acc.dupOf === 'object' && !Array.isArray(acc.dupOf)) ? acc.dupOf : {};
      photos.forEach(function (p) {
        if (lockedBefore.has(p.id)) return;   // v23 — 기존 사진의 dupOf 연결은 그대로 보존
        let linked = null;
        if (p.removed === 'ai') {
          let ofKey = accDupOf[idKey(p.id)];
          let hops = 0;
          while (ofKey && hops < 4) {
            const cand = photoByKey.get(idKey(ofKey));
            if (!cand || cand.id === p.id) break;
            if (!cand.removed) { linked = cand.id; break; }
            ofKey = accDupOf[idKey(cand.id)];
            hops += 1;
          }
        }
        p.dupOf = linked;
      });
    }
    let captionsN = 0, captionsFilled = 0;
    let missingCaps = 0;
    photos.forEach(function (p) {
      if (p.removed) return;
      const c = acc.captions && acc.captions[idKey(p.id)];
      if (p.captionEdited === true) {
        // 직접 손으로 적은 캡션은 AI 가 절대 덮쓰지 않는다 — 채워진 캡션으로 센다 (빠진 캡션 아님)
        captionsN += 1;
        return;
      }
      if (c) {
        const next = String(c).slice(0, 140);
        if (p.caption !== next) { p.caption = next; V.markDirtyPhoto(p); }
        captionsN += 1;
        captionsFilled += 1;
      } else if (String(p.caption || '').trim()) {
        captionsN += 1;
      }
      if (!String(p.caption || '').trim()) missingCaps += 1;
    });
    // 장소 — AI 가 사진·좌표를 보고 다듬은 구체적인 스팟 이름. 직접 고친 장소(placeEdited)는 절대 덮지 않는다
    let placesN = 0;
    if (acc.places && typeof acc.places === 'object') {
      photos.forEach(function (p) {
        if (p.lat == null || p.lng == null) return;
        if (p.placeEdited === true) return;
        const pl = acc.places[idKey(p.id)];
        if (!pl) return;
        const next = String(pl).slice(0, 80);
        if (!next) return;
        if (p.place !== next) { p.place = next; V.markDirtyPhoto(p); }
        placesN += 1;
      });
    }
    // 여행 제목·부제: 비어 있거나 '나의 여행' 자리표시일 때만 (직접 바꾼 제목·부제는 그대로)
    let titleFilled = 0, subtitleFilled = 0;
    if (acc.title && needsTitle(trip)) { trip.title = acc.title; titleFilled = 1; }
    if (acc.subtitle && needsSubtitle(trip)) { trip.subtitle = acc.subtitle; subtitleFilled = 1; }
    let noteN = 0, titleN = 0;
    trip.days.forEach(function (day) {
      const t = acc.dayTitles && acc.dayTitles[day.date];
      if (t && !String(day.title || '').trim()) { day.title = t.slice(0, 90); titleN += 1; }
      const n = acc.dayNotes && acc.dayNotes[day.date];
      if (n && !String(day.note || '').trim()) { day.note = n.slice(0, 240); noteN += 1; }
    });
    const daysMissingNote = trip.days.filter(function (d) {
      return V.keptPids(d).length > 0 && !String(d.note || '').trim();
    }).length;
    const daysMissingTitle = trip.days.filter(function (d) {
      return V.keptPids(d).length > 0 && !String(d.title || '').trim();
    }).length;
    // 표지 장소(city) · 목차 소개글(intro) — 비어 있고 직접 적은 값이 아니면 채운다
    let coverPlaceFilled = 0, introFilled = 0, coverFromGps = 0;
    if (acc.coverPlace && needsCoverPlace(trip)) { trip.city = String(acc.coverPlace).slice(0, 60); trip.cityAuto = false; coverPlaceFilled = 1; }
    if (acc.intro && needsIntro(trip)) { trip.intro = String(acc.intro).slice(0, 400); introFilled = 1; }
    // AI 도 coverPlace 를 주지 못했어도 GPS 장소 이름('English · 中文' 앞부분)으로 표지 장소 기본값을 채운다
    // — 나중에 AI 가 제대로 된 도시명을 주면 cityAuto 임시값은 덮어쓴다. 직접 적은 값(cityEdited)은 그대로
    if (needsCoverPlace(trip) && V.cityFromPlaces) {
      const fb = V.cityFromPlaces(trip);
      if (fb) { trip.city = fb; trip.cityAuto = true; coverFromGps = 1; }
    }
    // 표지 — 표지가 비었거나 빠진 사진일 때만 AI 가 고른 컷 (직접 '표지 지정'한 표지는 유지)
    if (needsCover(trip)) {
      let coverOk = false;
      if (acc.cover) {
        const cp = V.state.photos.get(acc.cover);
        if (cp && !cp.removed) { trip.coverPhotoId = cp.id; coverOk = true; }
      }
      if (!coverOk) {
        const kept = photos.filter(function (p) { return !p.removed; });
        const land = kept.find(function (p) { return (p.w || 1) >= (p.h || 1); });
        trip.coverPhotoId = land ? land.id : (kept[0] ? kept[0].id : null);
      }
    }
    const out = photos.filter(function (p) { return p.removed; });
    const now = Date.now();
    // 하이라이트 · 페이지 묶음 → 날짜별 layoutPlan (빼기된 사진·없는 id 는 버린다 · 날짜별 하이라이트 최대 2장 · 묶음은 2~4장)
    let hlDays = 0, hlCount = 0, groupCount = 0;
    const accHl = (acc.highlights && typeof acc.highlights === 'object') ? acc.highlights : {};
    const accGr = (acc.groups && typeof acc.groups === 'object') ? acc.groups : {};
    const realByKey = new Map(photos.map(function (p) { return [idKey(p.id), p.id]; }));
    trip.days.forEach(function (day) {
      const kept = new Set(V.keptPids(day).map(function (id) { return idKey(id); }));
      const toReal = function (raw) {
        const real = realByKey.get(idKey(raw));
        return real && kept.has(idKey(real)) ? real : null;
      };
      const hl = [];
      (Array.isArray(accHl[day.date]) ? accHl[day.date] : []).forEach(function (raw) {
        const real = toReal(raw);
        if (real && hl.indexOf(real) < 0 && hl.length < 2) hl.push(real);
      });
      const gr = [];
      (Array.isArray(accGr[day.date]) ? accGr[day.date] : []).forEach(function (g) {
        const real = [];
        (Array.isArray(g) ? g : []).forEach(function (raw) { const r = toReal(raw); if (r && real.indexOf(r) < 0) real.push(r); });
        if (real.length >= 2 && real.length <= 4 && gr.length < 12) gr.push(real);
      });
      if (hl.length || gr.length) {
        day.layoutPlan = { highlights: hl, groups: gr, at: now, model: acc.usedModel || config().model };
        hlDays += 1; hlCount += hl.length; groupCount += gr.length;
      }
    });
    const ai = {
      at: now, model: acc.usedModel || config().model, mode: 'organize',
      dedupDone: true, dedupAt: now,
      total: photos.length, kept: photos.length - out.length, duplicates: out.filter(function (p) { return p.removed === 'ai'; }).length,
      captions: captionsN, captionsFilled: captionsFilled, captionTotal: photos.length - out.length, missingCaptions: missingCaps,
      dayNotes: noteN, dayTitles: titleN, daysMissingNote: daysMissingNote, daysMissingTitle: daysMissingTitle,
      titleFilled: titleFilled, subtitleFilled: subtitleFilled, batches: job.totalBatches || 0,
      manualOut: out.filter(function (p) { return p.removed === 'manual'; }).length,
      places: placesN, dupGuarded: acc.dupGuarded || 0, dupGuardedIds: acc.dupGuardedIds || 0,
      coverPlace: coverPlaceFilled || coverFromGps, coverPlaceFrom: coverPlaceFilled ? 'ai' : (coverFromGps ? 'gps' : ''), intro: introFilled,
      highlights: hlCount, highlightDays: hlDays, layoutGroups: groupCount, layoutDays: hlDays
    };
    trip.ai = ai;
    trip.photoCount = photos.length - out.length; // 여행 목록(내 여행들)의 진짜 장수
    return ai;
  }

  /* ======================================================================
     작업 실행 · 체크포인트 이어하기
     ====================================================================== */
  let busy = false;
  function isBusy() { return busy; }
  function gapMs() { return (api.batchGapMs != null) ? api.batchGapMs : BATCH_GAP_MS; }
  function note(text, isErr) { if (V.aiUI) V.aiUI.note(text, isErr); }
  function button(text, disabled) { if (V.aiUI) V.aiUI.button(text, disabled); }

  function allPhotosByTime(trip) {
    const photos = V.tripPhotos(trip).slice();
    photos.sort(function (a, b) { return (V.photo.time(a) - V.photo.time(b)) || String(a.id).localeCompare(String(b.id)); });
    return photos;
  }
  function newAcc() {
    return { title: '', subtitle: '', cover: '', coverPlace: '', intro: '', usedModel: '', dayTitles: {}, dayNotes: {}, duplicates: [], dupOf: {}, places: {}, captions: {}, highlights: {}, groups: {}, auxErrors: 0, dupGuarded: 0, dupGuardedIds: 0 };
  }

  async function executeJob(trip, job) {
    const state = V.state;
    const bs = job.batchSize || BATCH_SIZE;
    const ids = job.photoIds.filter(function (id) { return state.photos.get(id); });
    const batches = u.chunk(ids, bs);
    job.totalBatches = batches.length;
    const totalPhotos = ids.length;
    const acc = job.acc;

    for (let bi = job.doneBatches || 0; bi < batches.length; bi += 1) {
      const list = batches[bi].map(function (id) { return state.photos.get(id); }).filter(Boolean);
      // 사용자에게 보이는 진행 문구는 배치 번호가 아니라 실제 사진 장수 기준: "40 / 120장"
      const doneBefore = Math.min(bi * bs, totalPhotos);
      const doneAfter = Math.min(doneBefore + list.length, totalPhotos);
      const label = doneBefore + ' / ' + totalPhotos + '장';

      // 1) 이 배치 사진의 360px 썸네일 (한 장씩 만들고 바로 버린다)
      const imgParts = new Map();
      for (let k = 0; k < list.length; k += 1) {
        const ip = await V.photo.thumbPart(list[k], 360);
        if (ip) imgParts.set(list[k].id, ip);
        if (k === 0 || k === list.length - 1 || k % 4 === 3) {
          note(label + ' · 사진 준비 ' + (k + 1) + '/' + list.length, false);
          if (V.aiUI) V.aiUI.button('✨ 사진 준비 ' + Math.min(doneBefore + k + 1, totalPhotos) + ' / ' + totalPhotos + '장…', true);
          await u.nextFrame();
        }
      }
      if (!imgParts.size) throw { code: 'no_thumbs' };

      // 2) 배치 호출 — 중복 분류 + 전체 편집 + 하이라이트·페이지 묶음 추천
      note(label + ' 정리 중…', false);
      if (V.aiUI) V.aiUI.button('✨ AI 정리 중 (' + label + ')…', true);
      await u.nextFrame();
      const opts = { timeout: 120000 };
      // 배치 프롬프트의 사진 장수(n)는 실제로 이미지가 붙은 사진 수 기준 — batchParts 가 그 수로 프롬프트를 만든다
      const res = await json(batchParts(list, bi, batches.length, imgParts), opts);
      if (!res || typeof res !== 'object') throw { code: 'invalid_json' };
      if (opts.usedModel) acc.usedModel = opts.usedModel;

      // 3) 이 배치 응답 합치기
      mergeBatch(acc, res, list, trip);

      // 4) 빠진 캡션 · 날짜 제목/노트 → 이 배치 범위에서 보조 호출 1회
      await retryMissing(acc, list, trip, imgParts, label);

      // 5) 배치 끝 → 체크포인트 저장 (여기서 앱이 닫혀도 다음에 이 배치 다음부터 이어서)
      job.doneBatches = bi + 1;
      job.updatedAt = Date.now();
      await V.saveNow();
      if (V.aiUI && V.aiUI.job) V.aiUI.job(job);
      note(doneAfter + ' / ' + totalPhotos + '장 저장했어요' + (bi < batches.length - 1 ? ' — 다음으로 넘어가요…' : ' — 마무리하는 중…'), false);
      if (bi < batches.length - 1) await wait(gapMs());
    }

    // 6) 배치들이 표지 장소·목차 소개글·빈 제목/부제를 빠뜨렸으면 한 번 더 묻는다
    await retryTripCopy(trip, acc);

    const summary = applyJob(trip, job);
    trip.aiJob = null;
    await V.saveNow();
    return summary;
  }

  /** ✨ AI로 정리 대상 — 수동 빼기(manual === 'out') 사진은 다시 보내지 않는다 (AI 가 재분류 못함) */
  function organizeTargets(photos) {
    return photos.filter(function (p) { return p.manual !== 'out'; });
  }

  /** ✨ AI로 정리 — 진행 중인 trip.aiJob 이 있으면 이어서, 없으면 새로 시작 */
  async function startOrResume() {
    const state = V.state, trip = state.trip;
    if (!trip || busy) return;
    if (!ready()) {
      if (V.aiUI && V.aiUI.openKeyPanel) V.aiUI.openKeyPanel();
      note('Gemini API 키를 먼저 넣어 주세요 — 아래 키 입력에 붙여 넣으면 돼요.', true);
      return;
    }
    const photos = allPhotosByTime(trip);
    if (!photos.length) { note('먼저 사진을 불러와 주세요.', true); return; }

    // 진행 중이던 작업(trip.aiJob)이 있으면 그 체크포인트에서 이어서 완료한다
    const resuming = !!(trip.aiJob && typeof trip.aiJob === 'object');
    if (!resuming && !organizeTargets(photos).length) {
      note('정리할 사진이 없어요 — 모두 직접 빼기한 사진이에요. 「제외됨」에서 살리기로 되돌릴 수 있어요.', true);
      return;
    }

    busy = true;
    button('✨ AI 정리 준비 중…', true);
    if (V.aiUI && V.aiUI.render) V.aiUI.render();
    note(resuming ? 'AI 정리를 이어서 준비하고 있어요…' : 'AI 정리를 준비하고 있어요…', false);

    let ai = null, err = null;
    try {
      let job = trip.aiJob;
      if (!job) {
        const ids = organizeTargets(photos).map(function (p) { return p.id; });
        job = {
          startedAt: Date.now(), updatedAt: Date.now(), batchSize: BATCH_SIZE,
          mode: 'organize',
          totalBatches: Math.ceil(ids.length / BATCH_SIZE), doneBatches: 0,
          photoIds: ids, model: config().model, acc: newAcc()
        };
        trip.aiJob = job;
        await V.saveNow();
      } else {
        job.mode = 'organize';   // 예전(v16 이하) 체크포인트의 'dedup' → 'organize'
      }
      if (!job.acc || typeof job.acc !== 'object') job.acc = newAcc();
      if (!Array.isArray(job.photoIds) || !job.photoIds.length) job.photoIds = organizeTargets(photos).map(function (p) { return p.id; });
      if (!job.acc.captions) job.acc.captions = {};
      if (!job.acc.dayTitles) job.acc.dayTitles = {};
      if (!job.acc.dayNotes) job.acc.dayNotes = {};
      if (!Array.isArray(job.acc.duplicates)) job.acc.duplicates = [];
      if (!job.acc.dupOf || typeof job.acc.dupOf !== 'object' || Array.isArray(job.acc.dupOf)) job.acc.dupOf = {};
      if (!job.acc.places || typeof job.acc.places !== 'object') job.acc.places = {};
      if (!job.acc.highlights || typeof job.acc.highlights !== 'object') job.acc.highlights = {};
      if (!job.acc.groups || typeof job.acc.groups !== 'object') job.acc.groups = {};
      await u.nextFrame();
      ai = await executeJob(trip, job);
    } catch (e) {
      err = e;
    }
    busy = false;
    if (!err) {
      // AI 중 iOS Safari 메모리 압박으로 objectURL 이 무효화됐을 수 있으니,
      // 끝나면 immutable blobs 저장소에서 원본을 새로 읽어 새 objectURL 로 갈아끼운다 (blobs 쓰기 0)
      if (V.photo && V.photo.hydrate) {
        try { await V.photo.hydrate(V.tripPhotos(trip)); } catch (e) {}
      }
    }
    if (!err && V.renderBook) V.renderBook();
    if (V.aiUI && V.aiUI.render) V.aiUI.render();
    const job = trip.aiJob;

    if (err) {
      const done = (job && job.doneBatches) || 0;
      const bs = (job && job.batchSize) || BATCH_SIZE;
      const totalPhotos = (job && Array.isArray(job.photoIds)) ? job.photoIds.length : 0;
      const donePhotos = Math.min(done * bs, totalPhotos);
      const code = (err && err.code) || 'failed';
      const reason = (code === 'no_thumbs')
        ? '사진 썸네일을 읽지 못했어요 — Worker 주소가 올바른지 확인해 주세요.'
        : 'AI 정리를 멈췄어요 — ' + errorText(err);
      if (done > 0) note(reason + ' · ' + donePhotos + ' / ' + totalPhotos + '장까지 저장했어요. 「이어서 완료하기」로 그다음부터 이어서 할 수 있어요.', true);
      else note(reason + ' · 「이어서 완료하기」를 누르면 처음부터 다시 시작해요.', true);
      if (V.toast) V.toast(done > 0 ? ('AI 정리를 멈췄어요 — ' + donePhotos + ' / ' + totalPhotos + '장까지 저장됨') : 'AI 정리를 시작하지 못했어요');
      return;
    }

    // 완료 — 거짓 성공 방지: 빈 캡션·빈 노트·빈 날짜 제목이 남아 있으면 성공이라고 말하지 않는다
    const guardNote = ai.dupGuarded ? (' · ⚠ 과잉 중복 응답 ' + ai.dupGuarded + '번은 빼지 않고 모두 남겼어요') : '';
    const copyNote = (ai.titleFilled ? ' · 제목' : '') + (ai.subtitleFilled ? ' · 부제' : '') + (ai.coverPlace ? ' · 표지 장소' : '') + (ai.intro ? ' · 목차 소개글' : '');
    const titlePart = ai.dayTitles ? ' · 날짜 제목 ' + ai.dayTitles + '일' : '';
    const notesPart = ai.dayNotes ? ' · 에디터스 노트 ' + ai.dayNotes + '일' : '';
    const layoutPart = (ai.highlights ? ' · 하이라이트 ' + ai.highlights + '장' : '') + (ai.layoutGroups ? ' · 묶음 ' + ai.layoutGroups + '개' : '');
    const missingDayTitle = ai.daysMissingTitle || 0;
    if (ai.missingCaptions === 0 && ai.daysMissingNote === 0 && missingDayTitle === 0) {
      note('✨ AI가 중복 ' + ai.duplicates + '장만 빼고 ' + ai.kept + '장을 남겼어요 · 캡션 ' + ai.captions + '장' + titlePart + notesPart + (ai.places ? ' · 장소 ' + ai.places + '곳' : '') + copyNote + layoutPart + guardNote, false);
      if (V.toast) V.toast('✨ AI가 중복 ' + ai.duplicates + '장을 빼고 ' + ai.kept + '장의 저널을 썼어요');
    } else {
      const bits = [];
      if (ai.missingCaptions) bits.push('캡션 ' + ai.missingCaptions + '장');
      if (missingDayTitle) bits.push('날짜 제목 ' + missingDayTitle + '일');
      if (ai.daysMissingNote) bits.push('에디터스 노트 ' + ai.daysMissingNote + '일');
      note('⚠️ AI 정리는 끝났지만 ' + bits.join(' · ') + '이 비어 있어요 — 다시 누르면 빈 곳을 채웁니다.' + guardNote, true);
      if (V.toast) V.toast('AI 정리가 끝났지만 ' + bits.join(' · ') + '이 비어 있어요');
    }
  }

  /** 진행 중인 체크포인트가 있으면 이어하기 상태 — donePhotos/totalPhotos 는 배치가 아니라 실제 사진 장수 */
  function jobState(trip) {
    const job = trip && trip.aiJob;
    if (!job) return null;
    const done = job.doneBatches || 0;
    const bs = job.batchSize || BATCH_SIZE;
    const totalPhotos = Array.isArray(job.photoIds) ? job.photoIds.length : 0;
    const total = job.totalBatches || Math.ceil(totalPhotos / bs) || 1;
    const donePhotos = Math.min(done * bs, totalPhotos);
    return { done: done, total: total, donePhotos: donePhotos, totalPhotos: totalPhotos, resumable: done < total || done > 0, mode: 'organize' };
  }

  /** v18 이하 💬 캡션 채우기 체크포인트 정리 — 버튼이 없어졌으니 지금까지 쌓인 캡션·빈 글을 비어 있는 칸에만 반영하고 job 을 지운다.
      직접 고친 글(captionEdited·placeEdited·cityEdited·introEdited)과 이미 채워진 글은 건드리지 않는다 */
  function migrateLegacyJob(trip, photos) {
    const job = trip && trip.aiJob;
    if (!job || typeof job !== 'object' || job.mode !== 'captions') return false;
    const acc = job.acc || {};
    const byKey = new Map((photos || []).map(function (p) { return [idKey(p.id), p]; }));
    const caps = acc.captions && typeof acc.captions === 'object' ? acc.captions : {};
    Object.keys(caps).forEach(function (k) {
      const p = byKey.get(idKey(k));
      if (!p || p.removed || p.captionEdited === true || String(p.caption || '').trim()) return;
      const c = cleanText(caps[k]);
      if (c) p.caption = String(c).slice(0, 140);
    });
    const places = acc.places && typeof acc.places === 'object' ? acc.places : {};
    Object.keys(places).forEach(function (k) {
      const p = byKey.get(idKey(k));
      if (!p || p.lat == null || p.lng == null || p.placeEdited === true) return;
      const pl = cleanPlace(places[k]);
      if (pl) p.place = pl;
    });
    if (acc.title && needsTitle(trip)) trip.title = cleanText(acc.title).slice(0, 80);
    if (acc.subtitle && needsSubtitle(trip)) trip.subtitle = cleanText(acc.subtitle).slice(0, 140);
    if (acc.coverPlace && needsCoverPlace(trip)) { trip.city = cleanText(acc.coverPlace).slice(0, 60); trip.cityAuto = false; }
    if (acc.intro && needsIntro(trip)) trip.intro = cleanText(acc.intro).slice(0, 400);
    (trip.days || []).forEach(function (day) {
      if (acc.dayTitles && acc.dayTitles[day.date] && !String(day.title || '').trim()) day.title = String(acc.dayTitles[day.date]).slice(0, 90);
      if (acc.dayNotes && acc.dayNotes[day.date] && !String(day.note || '').trim()) day.note = String(acc.dayNotes[day.date]).slice(0, 240);
    });
    trip.aiJob = null;
    return true;
  }

  const api = {
    BATCH_SIZE: BATCH_SIZE, batchGapMs: null,
    config: config, ready: ready, saveConfig: saveConfig, clearConfig: clearConfig, keyProblem: keyProblem,
    normModel: normModel, modelChain: modelChain, errorText: errorText, json: json,
    idRaw: idRaw, idKey: idKey, cleanText: cleanText, captionMap: captionMap, idList: idList, dupPairs: dupPairs, dayMap: dayMap,
    dateKeyed: dateKeyed, highlightsMap: highlightsMap, groupsMap: groupsMap,
    cleanPlace: cleanPlace, placeMap: placeMap, isKeptByAi: isKeptByAi, absurdDupCount: absurdDupCount,
    tripCopyFrom: tripCopyFrom, normKey: normKey,
    mergeBatch: mergeBatch, retryMissing: retryMissing, retryTripCopy: retryTripCopy, applyJob: applyJob,
    needsTitle: needsTitle, needsSubtitle: needsSubtitle, needsCover: needsCover,
    needsIntro: needsIntro, needsCoverPlace: needsCoverPlace, dayNeedsNote: dayNeedsNote, dayNeedsTitle: dayNeedsTitle,
    organizeTargets: organizeTargets, isDedupLocked: isDedupLocked,
    batchPrompt: batchPrompt, batchParts: batchParts, tripCopyPrompt: tripCopyPrompt,
    captionPrompt: captionPrompt, notesPrompt: notesPrompt, metaLine: metaLine,
    allPhotosByTime: allPhotosByTime, startOrResume: startOrResume, isBusy: isBusy, jobState: jobState,
    migrateLegacyJob: migrateLegacyJob
  };
  V.ai = api;
})(window.Voyage = window.Voyage || {});
