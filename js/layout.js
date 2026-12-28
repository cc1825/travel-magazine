/* ==========================================================================
   Voyage · 매거진 레이아웃 엔진 (v20·v22) — 순수 계산 모듈 (DOM·저장 없음)
   100% 시간순: 어느 페이지도 사진 순서를 바꾸지 않는다. 모든 페이지는 시간순 배열의 연속 구간이다.

   · 1장 풀샷(solo) · 2장(세로 둘 → 좌우 polaroid / 하나라도 가로 → 위·아래 stack / 그 외 → 2단) ·
     3장 비대칭 3-cut(좌측 세로 큰 칸 · 우측 세로 큰 칸 · 위쪽 가로 큰 칸 · 아래쪽 가로 큰 칸) ·
     4장(2×2 그리드 / 위 와이드 1장 + 아래 3칸 feat) → 어느 페이지에도 빈 사분면이 생기지 않는다.
   · 장수 맞춤: 남은 장수를 정확히 1·2·3·4장 페이지로만 나눈다.
   · 연속 반복 0: 직전 페이지와 같은 장수는 절대 이어 붙이지 않는다 (날이 바뀔 때도 이어진다).
   · AI 추천 활용: day.layoutPlan.highlights(단독 1장 풀샷으로 강조할 id 0~2개)만 쓴다.
     자리(장수 맞춤)가 안 되면 순서를 바꾸지 않고 그 사진이 들어간 칸에 highlight 강조를 붙인다.
     groups(같이 놓으면 예쁜 묶음)는 저장돼 있어도 시간순을 깨지 않도록 페이지를 끌어모으지 않는다.
   · 비율 존중: 각 칸의 가로/세로 비율은 그 페이지의 순서 그대로의 사진 비율만 보고 고른다.
   ========================================================================== */
(function (V) {
  'use strict';

  /* ---------- 장수 시퀀스 (최소 비용 DP) ---------- */
  const COST = { 1: 1.0, 2: 0.72, 3: 0.52, 4: 0.95 };   // 3장 비대칭 → 2장 → 4장 → 1장 풀샷 순으로 선호
  const REUSE = 1.15;                                     // 이 날 이미 쓴 장수를 또 쓰면 +
  const FEW = 3.2;                                        // 서로 다른 장수가 3가지 미만이면 + (긴 날만)
  const ONE_EXTRA = 0.3;                                  // 자동 풀샷(1장)은 하루에 한 번까지, 약간 아껴 쓴다
  // 직전 장수 다음에 먼저 시도할 장수 (책 넘기는 리듬 3 → 2 → 4 → 1 → 3)
  const NEXT_TRY = { 0: [3, 2, 4, 1], 1: [3, 2, 4], 2: [4, 3, 1], 3: [2, 4, 1], 4: [1, 2, 3] };

  function pop4(mask) { return ((mask & 1) ? 1 : 0) + ((mask & 2) ? 1 : 0) + ((mask & 4) ? 1 : 0) + ((mask & 8) ? 1 : 0); }

  /** n장을 1..4장 페이지로 나누는 최소 비용 해. prev(직전 페이지 장수)·next(바로 다음 고정 페이지 장수)와 같은 장수는 금지 */
  function solveSizes(n, prev, next) {
    if (n <= 0) return [];
    const p0 = prev | 0, nx = next | 0;
    const memo = new Map();
    function go(rem, p, mask, ones) {
      if (rem === 0) {
        let cost = 0;
        if (n >= 7 && pop4(mask) < 3) cost += FEW;
        return { cost: cost, seq: [] };
      }
      const key = rem + '|' + p + '|' + mask + '|' + ones;
      if (memo.has(key)) return memo.get(key);
      let best = null;
      const order = NEXT_TRY[p] || NEXT_TRY[0];
      for (let oi = 0; oi < order.length; oi += 1) {
        const k = order[oi];
        if (k === p || k > rem) continue;
        if (k === 1 && ones >= 1) continue;
        if (rem - k === 0 && nx && k === nx) continue;
        const sub = go(rem - k, k, mask | (1 << (k - 1)), ones + (k === 1 ? 1 : 0));
        if (!sub) continue;
        const c = COST[k] + ((mask & (1 << (k - 1))) ? REUSE : 0) + (k === 1 ? ONE_EXTRA : 0) + sub.cost;
        if (!best || c < best.cost - 1e-9) best = { cost: c, seq: [k].concat(sub.seq) };
      }
      memo.set(key, best);
      return best;
    }
    const out = go(n, p0, 0, 0);
    return out ? out.seq : null;
  }

  function isPortrait(p) { return !!(p && p.w && p.h && p.h > p.w * 1.05); }
  function isLandscape(p) { return !!(p && p.w && p.h && p.w > p.h * 1.05); }

  /**
   * 한 페이지의 레이아웃 모양을 정한다 — ids 순서는 절대 바꾸지 않는다 (100% 시간순).
   * 모양은 그 순서 그대로의 비율 ps[0], ps[1], ps[2], ps[3] 만 보고 고른다.
   * @param memo { last4 } 같은 날 직전 4장 페이지의 클래스 (4 → 4 feat → 4 교차용)
   */
  function makePage(ids, info, photos, flagSet, memo) {
    const ps = ids.map(function (id) { return photos.get(id); });
    const n = ids.length;
    const hiIds = ids.filter(function (id) { return !!(flagSet && flagSet[id]); });
    const hasHi = hiIds.length > 0;
    const base = { ids: ids.slice(), size: n, hiIds: hiIds };
    if (n === 1) {
      const portrait = isPortrait(ps[0]);
      const highlight = !!(info && info.highlight) || hasHi;
      return Object.assign(base, {
        key: '1', cls: 'layout-1 solo' + (portrait ? ' fit-contain' : ''), printCls: 'p1' + (portrait ? ' contain' : ''),
        solo: true, highlight: highlight, contain: portrait
      });
    }
    if (n === 2) {
      if (isPortrait(ps[0]) && isPortrait(ps[1])) {
        return Object.assign(base, { key: '2p', cls: 'layout-2 polaroid', printCls: 'p2 pol', polaroid: true, highlight: hasHi });
      }
      // v22: 둘 다 세로일 때만 좌우 폴라로이드. 하나라도 가로면 위/아래 stack — 가로+세로 섞임이 좁은 세로 2단(layout-2)으로
      // 떨어져 가로 사진 양쪽 얼굴이 잘리던 문제를 막는다 (예전엔 둘 다 가로일 때만 stack)
      if (isLandscape(ps[0]) || isLandscape(ps[1])) {
        return Object.assign(base, { key: '2s', cls: 'layout-2 stack', printCls: 'p2 stack', stack: true, highlight: hasHi });
      }
      return Object.assign(base, { key: '2', cls: 'layout-2', printCls: 'p2', highlight: hasHi });
    }
    if (n === 3) {
      // ids = [p0, p1, p2] 순서 그대로 — 비율에 따라 큰 칸의 자리만 고른다
      if (isPortrait(ps[0])) {
        return Object.assign(base, { key: '3', cls: 'layout-3', printCls: 'p3', mainId: ids[0], highlight: hasHi });
      }
      if (isPortrait(ps[2])) {
        return Object.assign(base, { key: '3r', cls: 'layout-3 rev', printCls: 'p3 rev', mainId: ids[2], highlight: hasHi });
      }
      if (isLandscape(ps[0])) {
        return Object.assign(base, { key: '3w', cls: 'layout-3 alt', printCls: 'p3 alt', mainId: ids[0], highlight: hasHi });
      }
      if (isLandscape(ps[2])) {
        return Object.assign(base, { key: '3b', cls: 'layout-3 btm', printCls: 'p3 btm', mainId: ids[2], highlight: hasHi });
      }
      return Object.assign(base, { key: '3', cls: 'layout-3', printCls: 'p3', mainId: ids[0], highlight: hasHi });
    }
    // n === 4 — 기본 2×2, 첫 사진이 가로이고 (직전 4장 페이지가 layout-4 였거나 하이라이트 포함) 이면 와이드 feat
    const prev4 = memo && memo.last4 ? memo.last4 : null;
    const feat = isLandscape(ps[0]) && (prev4 === 'layout-4' || hasHi);
    const cls = feat ? 'layout-4 feat' : 'layout-4';
    if (memo) memo.last4 = cls;
    return Object.assign(base, {
      key: feat ? '4f' : '4', cls: cls, printCls: feat ? 'p4 feat' : 'p4', highlight: hasHi, feat: feat
    });
  }

  /** 하이라이트(단독 풀샷)를 경계로 세그먼트를 나눠 페이지를 만든다 — 모든 페이지가 rest 의 연속 구간 · 순서 불변 */
  function buildAttempt(rest, soloSet, flagSet, prevSize, photos) {
    const pages = [];
    const memo = { last4: null };
    let prev = prevSize | 0;
    let seg = [];
    const flush = function (nextSize) {
      if (!seg.length) return true;
      const sizes = solveSizes(seg.length, prev, nextSize);
      if (!sizes) return false;
      let idx = 0;
      sizes.forEach(function (k) {
        const ids = seg.slice(idx, idx + k);
        idx += k;
        pages.push(makePage(ids, {}, photos, flagSet, memo));
        prev = ids.length;
      });
      seg = [];
      return true;
    };
    for (let i = 0; i < rest.length; i += 1) {
      const id = rest[i];
      // 바로 앞 페이지도 1장(단독 풀샷/어제의 1장)이면 또 1장을 붙이지 않고 일반 페이지 칸에 highlight 강조로 남긴다
      if (soloSet[id] && prev !== 1) {
        if (!flush(1)) return null;
        pages.push(makePage([id], { highlight: true }, photos, flagSet, memo));
        prev = 1;
      } else seg.push(id);
    }
    if (!flush(0)) return null;
    return pages;
  }

  /**
   * 하루의 페이지 목록 — 페이지 간 · 페이지 안 모두 100% 시간순.
   * @param day  trip.days[di] (layoutPlan 이 있으면 highlights 활용)
   * @param pids 그 날 유지(빼지 않은) 사진 id — 시간순. 첫 번째가 오프너 대표 사진
   * @param photos state.photos (Map id → photo)
   * @param prevSize 직전 날 마지막 페이지의 장수 (날이 바뀔 때도 같은 장수 연속 금지)
   * @returns [{ ids, size, key, cls, printCls, hiIds, solo?, highlight?, polaroid?, contain?, mainId? }]  (0~n개, 첫 페이지가 day-gallery)
   */
  function dayPages(day, pids, photos, prevSize) {
    const rest = (pids || []).slice(1);
    if (!rest.length) return [];
    const inRest = {};
    rest.forEach(function (id) { inRest[id] = true; });
    const plan = (day && day.layoutPlan && typeof day.layoutPlan === 'object') ? day.layoutPlan : null;
    const flagList = [];
    if (plan) {
      (Array.isArray(plan.highlights) ? plan.highlights : []).forEach(function (id) {
        if (typeof id === 'string' && inRest[id] && flagList.indexOf(id) < 0 && flagList.length < 2) flagList.push(id);
      });
    }
    const flagSet = {};
    flagList.forEach(function (id) { flagSet[id] = true; });

    // 하이라이트는 단독 1장 풀샷으로 — 자리(장수 맞춤)가 안 되면 뒤쪽 하이라이트부터 하나씩 일반 사진으로 되돌린다
    // (되돌린 하이라이트는 순서를 바꾸지 않고 그 칸에 emphasize 표시만 남긴다)
    const solo = flagList.slice();
    let pages = null;
    for (let drop = 0; drop <= solo.length && !pages; drop += 1) {
      const soloSet = {};
      solo.slice(0, solo.length - drop).forEach(function (id) { soloSet[id] = true; });
      pages = buildAttempt(rest, soloSet, flagSet, prevSize, photos);
    }
    if (!pages) {
      const soloSet = {};
      solo.forEach(function (id) { soloSet[id] = true; });
      pages = buildAttempt(rest, soloSet, flagSet, 0, photos);
    }
    if (!pages) {
      // 마지막 안전장치 — 시간순 그대로 4장씩 (연속 반복 규칙이 성립할 수 없는 아주 드문 경우)
      pages = [];
      const memo = { last4: null };
      for (let i = 0; i < rest.length; i += 4) pages.push(makePage(rest.slice(i, i + 4), {}, photos, flagSet, memo));
    }
    return pages;
  }

  V.layout = {
    dayPages: dayPages,
    solveSizes: solveSizes,
    isPortrait: isPortrait,
    isLandscape: isLandscape
  };
})(window.Voyage = window.Voyage || {});
