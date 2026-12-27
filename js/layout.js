/* ==========================================================================
   Voyage · 매거진 레이아웃 엔진 (v19) — 순수 계산 모듈 (DOM·저장 없음)
   하루의 사진(오프너 대표 1장 제외)을 빈 칸 없이 매거진 리듬으로 나눈다.

   · 1장 풀샷(solo) · 2장(가로 2단 / 세로 2장 polaroid) · 3장(비대칭 3-cut: 좌측 세로 큰 칸 · 우측 세로 큰 칸 ·
     위쪽 가로 큰 칸) · 4장(2×2 매거진 그리드)만 쓴다 → 어느 페이지에도 빈 사분면이 생기지 않는다.
   · 장수 맞춤: 남은 장수를 정확히 1·2·3·4장 페이지로만 나눈다.
   · 연속 반복 0: 직전 페이지와 같은 장수는 절대 이어 붙이지 않는다 (날이 바뀔 때도 이어진다).
   · AI 추천 활용: day.layoutPlan.highlights(단독 1장 풀샷으로 강조할 id 0~2개) ·
     day.layoutPlan.groups(같이 놓으면 예쁜 2·3·4장 묶음). 없는 사진·빼기된 사진은 조용히 무시한다.
   · 비율 존중: 세로 사진은 세로 메인/폴라로이드/contain 풀샷 칸, 가로 사진은 와이드 메인 칸에 우선 배치.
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

  /** 한 페이지의 레이아웃 모양을 정한다 — ids 순서도 슬롯에 맞게 정리한다 (3장은 큰 메인 칸 사진이 첫 번째) */
  function makePage(ids, info, photos, flagSet, flip) {
    const ps = ids.map(function (id) { return photos.get(id); });
    const n = ids.length;
    const isFlag = function (id) { return !!(flagSet && flagSet[id]); };
    if (n === 1) {
      const portrait = isPortrait(ps[0]);
      return {
        ids: ids.slice(), size: 1, key: '1', cls: 'layout-1 solo' + (portrait ? ' fit-contain' : ''), printCls: 'p1' + (portrait ? ' contain' : ''),
        solo: true, highlight: !!(info && info.highlight), contain: portrait
      };
    }
    if (n === 2) {
      let order = ids.slice();
      const hi = order.findIndex(isFlag);
      if (hi > 0) order = [order[hi]].concat(order.filter(function (_, i) { return i !== hi; }));
      const bothPortrait = order.every(function (id) { const p = photos.get(id); return isPortrait(p); });
      return bothPortrait
        ? { ids: order, size: 2, key: '2p', cls: 'layout-2 polaroid', printCls: 'p2 pol', polaroid: true }
        : { ids: order, size: 2, key: '2', cls: 'layout-2', printCls: 'p2' };
    }
    if (n === 3) {
      // 메인 칸: AI 하이라이트 > 세로 사진 > 첫 사진
      let mainIx = -1;
      for (let i = 0; i < ids.length && mainIx < 0; i += 1) if (isFlag(ids[i])) mainIx = i;
      if (mainIx < 0) mainIx = ps.findIndex(function (p) { return isPortrait(p); });
      if (mainIx < 0) mainIx = 0;
      const main = ids[mainIx];
      const order = [main].concat(ids.filter(function (_, i) { return i !== mainIx; }));
      if (isPortrait(ps[mainIx])) {
        // 세로 메인 → 좌측 큰 칸(layout-3) / 우측 큰 칸(layout-3 rev)을 페이지마다 번갈아
        const rev = !!flip.tall;
        flip.tall = !flip.tall;
        return rev
          ? { ids: order, size: 3, key: '3r', cls: 'layout-3 rev', printCls: 'p3 rev', mainId: main, highlight: isFlag(main) }
          : { ids: order, size: 3, key: '3', cls: 'layout-3', printCls: 'p3', mainId: main, highlight: isFlag(main) };
      }
      // 가로 메인 → 위쪽 가로 큰 칸 + 아래 2칸
      return { ids: order, size: 3, key: '3w', cls: 'layout-3 alt', printCls: 'p3 alt', mainId: main, highlight: isFlag(main) };
    }
    return { ids: ids.slice(), size: 4, key: '4', cls: 'layout-4', printCls: 'p4' };
  }

  /** 정해진 장수 순서대로 사진을 채우되, AI groups 중 장수가 같고 아직 안 쓴 묶음이 있으면 그 묶음으로 한 페이지를 만든다 */
  function assignGroups(seg, sizes, groups) {
    const used = {};
    let remain = seg.slice();
    const out = [];
    sizes.forEach(function (k) {
      let ids = null;
      for (let gi = 0; gi < groups.length; gi += 1) {
        const g = groups[gi];
        if (used[gi] || g.length !== k) continue;
        const ok = g.every(function (m) { return remain.indexOf(m) >= 0; });
        if (!ok) continue;
        ids = g.slice(); used[gi] = true; break;
      }
      if (!ids) ids = remain.slice(0, k);
      remain = remain.filter(function (x) { return ids.indexOf(x) < 0; });
      out.push(ids);
    });
    return out;
  }

  /** 하이라이트(단독 풀샷)를 경계로 세그먼트를 나눠 페이지를 만든다 — 불가능하면 null */
  function buildAttempt(rest, soloSet, flagSet, groups, prevSize, photos) {
    const pages = [];
    const flip = { tall: false };
    let prev = prevSize | 0;
    let seg = [];
    const flush = function (nextSize) {
      if (!seg.length) return true;
      const sizes = solveSizes(seg.length, prev, nextSize);
      if (!sizes) return false;
      const chunks = assignGroups(seg, sizes, groups);
      chunks.forEach(function (ids) {
        pages.push(makePage(ids, {}, photos, flagSet, flip));
        prev = ids.length;
      });
      seg = [];
      return true;
    };
    for (let i = 0; i < rest.length; i += 1) {
      const id = rest[i];
      if (soloSet[id]) {
        if (!flush(1)) return null;
        pages.push(makePage([id], { highlight: true }, photos, flagSet, flip));
        prev = 1;
      } else seg.push(id);
    }
    if (!flush(0)) return null;
    return pages;
  }

  /**
   * 하루의 페이지 목록.
   * @param day  trip.days[di] (layoutPlan 이 있으면 활용)
   * @param pids 그 날 유지(빼지 않은) 사진 id — 시간순. 첫 번째가 오프너 대표 사진
   * @param photos state.photos (Map id → photo)
   * @param prevSize 직전 날 마지막 페이지의 장수 (날이 바뀔 때도 같은 장수 연속 금지)
   * @returns [{ ids, size, key, cls, printCls, solo?, highlight?, polaroid?, contain?, mainId? }]  (0~n개, 첫 페이지가 day-gallery)
   */
  function dayPages(day, pids, photos, prevSize) {
    const rest = (pids || []).slice(1);
    if (!rest.length) return [];
    const inRest = {};
    rest.forEach(function (id) { inRest[id] = true; });
    const plan = (day && day.layoutPlan && typeof day.layoutPlan === 'object') ? day.layoutPlan : null;
    const flagList = [];
    const groups = [];
    if (plan) {
      (Array.isArray(plan.highlights) ? plan.highlights : []).forEach(function (id) {
        if (typeof id === 'string' && inRest[id] && flagList.indexOf(id) < 0 && flagList.length < 2) flagList.push(id);
      });
      (Array.isArray(plan.groups) ? plan.groups : []).forEach(function (g) {
        if (!Array.isArray(g) || g.length < 2 || g.length > 4) return;
        const seen = {};
        const ok = g.every(function (id) {
          if (typeof id !== 'string' || !inRest[id] || seen[id]) return false;
          seen[id] = true; return true;
        });
        if (ok) groups.push(g.slice());
      });
    }
    const flagSet = {};
    flagList.forEach(function (id) { flagSet[id] = true; });

    // 하이라이트는 단독 1장 풀샷으로 — 자리(장수 맞춤)가 안 되면 뒤쪽 하이라이트부터 하나씩 일반 사진으로 되돌린다
    let solo = flagList.slice();
    let pages = null;
    for (let drop = 0; drop <= solo.length && !pages; drop += 1) {
      const soloSet = {};
      solo.slice(0, solo.length - drop).forEach(function (id) { soloSet[id] = true; });
      pages = buildAttempt(rest, soloSet, flagSet, groups, prevSize, photos);
    }
    if (!pages) {
      const soloSet = {};
      solo.forEach(function (id) { soloSet[id] = true; });
      pages = buildAttempt(rest, soloSet, flagSet, groups, 0, photos);
    }
    if (!pages) {
      // 마지막 안전장치 — 4장씩 (연속 반복 규칙이 성립할 수 없는 아주 드문 경우)
      pages = [];
      for (let i = 0; i < rest.length; i += 4) pages.push(makePage(rest.slice(i, i + 4), {}, photos, flagSet, { tall: false }));
    }
    return pages;
  }

  V.layout = {
    dayPages: dayPages,
    solveSizes: solveSizes,
    isPortrait: isPortrait
  };
})(window.Voyage = window.Voyage || {});
