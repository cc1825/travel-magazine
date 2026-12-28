/* ==========================================================================
   Voyage · 세로형 PDF 직접 생성 (v21 · v22) — 순수 JS · 외부 의존성 없음 · 서버 없음 · PWA 에서도 작동
   window.print() 를 쓰지 않고, 웹 매거진과 100% 같은 state.views 화면을 한 쪽씩 그대로 그린다.
   · 1화면 페이지 = 1 PDF 페이지 (표지 · 목차/동선 · 날 오프너 · 날 갤러리 · CONTINUED … · FIN)
     → 앱 하단 카운터의 `01 / N ~ N / N` 과 쪽수·사진 배치·번호·순서·캡션이 그대로 일치한다.
   · 모바일 세로 비율 390×844pt (캔버스 780×1688px @2x) — 여백·빈 쪽·URL 푸터 0
   · 페이지마다 Canvas2D 로 직접 그리고 JPEG(q .84) 로 인코딩 → 초경량 JPEG→PDF 바이너리 빌더(DCTDecode)
   · 사진은 한 쪽씩 읽고 바로 메모리를 놓아 준다 (130장 여행도 iPhone Safari 안에서 가볍게)
   · 완성된 Blob 은 모바일에서 navigator.share({files}) (파일/카톡 바로 공유), 그 외엔 자동 다운로드
   ========================================================================== */
(function (V) {
  'use strict';

  /* ------------------------------------------------------------------------
     0. 상수 · 색 · 글꼴 (styles.css 와 같은 값)
     ------------------------------------------------------------------------ */
  var PW = 390, PH = 844;          // PDF 페이지(pt) — 모바일 화면 비율 그대로
  var SCALE = 2;                    // 캔버스 픽셀 배율 (@2x)
  var CW = PW * SCALE, CH = PH * SCALE;
  var JPEG_Q = 0.84;

  var PAPER = '#faf8f4', PAPER_WARM = '#f3eee4', INK = '#23211d', INK_SOFT = '#4b463e',
      MUTED = '#7d766a', TERRA = '#bf5b3a', TERRA_DEEP = '#9f4527', SLATE = '#3f5a6e',
      CREAM = '#fbf6ec', LINE = 'rgba(35,33,29,.14)', LINE_SOFT = 'rgba(35,33,29,.08)',
      WHITE_WARM = '#fff8ee', PH_BG = '#ddd5c8';

  var SERIF = '"Cormorant Garamond", "Gowun Batang", "AppleMyungjo", "Nanum Myeongjo", "Noto Serif CJK KR", Georgia, serif';
  var SANS = '"Inter", "Helvetica Neue", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", Arial, sans-serif';

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fontStr(weight, style, size, serif) {
    return (style ? style + ' ' : '') + (weight || 400) + ' ' + size + 'px ' + (serif ? SERIF : SANS);
  }
  function setFont(ctx, o) { ctx.font = fontStr(o.weight, o.style, o.size, o.serif); }

  /* ------------------------------------------------------------------------
     1. 글자 그리기 도우미 (자간은 기기 호환을 위해 글자별로 직접 그림)
     ------------------------------------------------------------------------ */
  function measureTracked(ctx, str, tr) {
    var s = String(str == null ? '' : str), w = 0, any = false;
    for (var i = 0; i < s.length; i += 1) {
      // 서로게이트 쌍 처리
      var code = s.charCodeAt(i);
      var ch = s[i];
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < s.length) { ch = s.slice(i, i + 2); i += 1; }
      w += ctx.measureText(ch).width + tr; any = true;
    }
    return any ? w - tr : 0;
  }
  function paintTracked(ctx, str, x, y, tr, color) {
    if (color) ctx.fillStyle = color;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var s = String(str == null ? '' : str), cx = x;
    for (var i = 0; i < s.length; i += 1) {
      var code = s.charCodeAt(i);
      var ch = s[i];
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < s.length) { ch = s.slice(i, i + 2); i += 1; }
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + tr;
    }
    return cx - x;
  }
  /** 한 줄 텍스트 — 정렬(left/center/right), 자간(px), 투명도 지원 */
  function paintText(ctx, str, x, y, o) {
    o = o || {};
    setFont(ctx, o);
    var tr = o.track || 0, w;
    var saved = null;
    if (o.alpha != null) { saved = ctx.globalAlpha; ctx.globalAlpha = saved * o.alpha; }
    if (!tr) {
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      w = ctx.measureText(str).width;
      var xx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
      ctx.fillStyle = o.color || INK;
      ctx.fillText(str, xx, y);
    } else {
      w = measureTracked(ctx, str, tr);
      var x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
      paintTracked(ctx, str, x0, y, tr, o.color || INK);
    }
    if (saved != null) ctx.globalAlpha = saved;
    return w;
  }
  /** 너무 길면 … 로 줄인 한 줄 (cap-place 의 nowrap ellipsis) */
  function fitTracked(ctx, str, maxW, tr) {
    str = String(str == null ? '' : str); tr = tr || 0;
    if (measureTracked(ctx, str, tr) <= maxW) return str;
    var chars = Array.from(str), s = '';
    for (var i = 0; i < chars.length; i += 1) {
      if (measureTracked(ctx, s + chars[i] + '…', tr) > maxW) break;
      s += chars[i];
    }
    return s ? s + '…' : '';
  }
  /** 줄바꿈 — 화면 CSS 의 word-break: keep-all 과 같이 띄어쓰기 단위로 접고,
      한 단어가 줄보다 길면(긴 중문·긴 URL 등) 글자 단위로 나눈다 */
  function wrapLines(ctx, text, maxW, o) {
    o = o || {};
    setFont(ctx, o);
    var tr = o.track || 0;
    var src = String(text == null ? '' : text).replace(/\u00a0/g, ' ').replace(/\r/g, '');
    var widthOf = function (s) { return tr ? measureTracked(ctx, s, tr) : ctx.measureText(s).width; };
    var out = [];
    src.split('\n').forEach(function (para) {
      if (!para.length) { out.push(''); return; }
      var words = para.match(/\S+/g) || [];
      var line = '';
      var pushLine = function () { if (line.length) { out.push(line); line = ''; } };
      var addWord = function (w) {
        var cand = line ? line + ' ' + w : w;
        if (widthOf(cand) <= maxW) { line = cand; return; }
        if (!line.length) {
          // 단어 하나가 한 줄을 넘으면 글자 단위로 채운다
          var cur = '';
          Array.from(w).forEach(function (ch) {
            if (cur && widthOf(cur + ch) > maxW) { out.push(cur); cur = ch; } else cur += ch;
          });
          line = cur;
          return;
        }
        // 닫는 부호만 있는 단어는 앞 줄에 붙인다 (줄머리 쉼표 방지)
        if (w.length === 1 && ',.;:!?)]}…’”%'.indexOf(w) >= 0) { line += w; return; }
        pushLine();
        addWord(w);
      };
      words.forEach(addWord);
      pushLine();
    });
    return out;
  }
  /** 여러 줄 — top 부터 lineHeight 간격으로 그리고 전체 높이를 돌려준다 */
  function drawLines(ctx, lines, x, top, o) {
    var size = o.size || 12, lh = (o.lineH || 1.4) * size;
    lines.forEach(function (ln, i) {
      if (!ln) return;
      var base = top + i * lh + (lh - size) / 2 + size * 0.8;
      paintText(ctx, ln, x, base, o);
    });
    return lines.length * lh;
  }
  function linesHeight(lines, o) { var size = o.size || 12, lh = (o.lineH || 1.4) * size; return lines.length * lh; }

  /* ------------------------------------------------------------------------
     2. 도형 · 사진 · 종이 배경
     ------------------------------------------------------------------------ */
  function rrPath(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r == null ? 2 : r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  function drawCoverImg(ctx, res, x, y, w, h) {
    var iw = res.w || 1, ih = res.h || 1;
    var s = Math.max(w / iw, h / ih);
    var sw = w / s, sh = h / s;
    ctx.drawImage(res.source, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }
  function drawContainImg(ctx, res, x, y, w, h) {
    var iw = res.w || 1, ih = res.h || 1;
    var s = Math.min(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(res.source, 0, 0, iw, ih, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  function drawPhotoPlaceholder(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#f1ebdf'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#e2d8c6'; ctx.lineWidth = 5;
    var span = w + h;
    for (var d = -h; d < span; d += 20) { ctx.beginPath(); ctx.moveTo(x + d, y + h); ctx.lineTo(x + d + h, y); ctx.stroke(); }
    ctx.restore();
    var small = h < 90 || w < 110;
    var size = small ? 9.5 : 12;
    var lines = wrapLines(ctx, '사진을 불러오지 못했어요', Math.max(40, w - 14), { weight: 500, size: size, serif: false });
    setFont(ctx, { weight: 500, size: size, serif: false });
    var lh = size * 1.45;
    var top = y + h / 2 - (lines.length * lh) / 2;
    ctx.fillStyle = '#5e574c';
    lines.forEach(function (ln, i) { ctx.textAlign = 'center'; ctx.fillText(ln, x + w / 2, top + i * lh + lh * 0.78); });
    ctx.textAlign = 'left';
  }
  function photoResOk(res) { return !!(res && res.source && res.w > 0 && res.h > 0); }
  /** 픽셀이 실제로 칠해지는지 24×24 프로브로 확인 — iOS Safari createImageBitmap 이 빈/투명 비트맵을 무음으로 돌려주는 경우를 걸러 낸다 */
  function probeDrawable(res) {
    var c = null;
    try {
      c = document.createElement('canvas'); c.width = 24; c.height = 24;
      var g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return true; // 판단 도구가 없으면 막지 않는다
      var iw = res.w, ih = res.h;
      var s = Math.max(24 / iw, 24 / ih), sw = 24 / s, sh = 24 / s;
      g.drawImage(res.source, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, 24, 24);
      var d = g.getImageData(0, 0, 24, 24).data;
      for (var i = 3; i < d.length; i += 4) if (d[i] !== 0) return true;
      return false; // 픽셀 하나도 안 칠해짐 → 빈(투명) 비트맵
    } catch (e) {
      // 캔버스 오염(SecurityError)은 판단 불가 → 통과, 그 밖(drawImage 실패)은 그릴 수 없는 이미지
      if (e && /SecurityError|taint/i.test((e.name || '') + ' ' + (e.message || ''))) return true;
      return false;
    } finally {
      if (c) { try { c.width = 0; c.height = 0; } catch (e2) {} }
    }
  }
  /** figure.photo — 둥근 모서리 2px · cover/contain · 번호 배지 · pick 칩 · hi 테두리 */
  function drawPhoto(ctx, res, x, y, w, h, o) {
    o = o || {};
    if (w <= 0 || h <= 0) return;
    var r = o.radius == null ? 2 : o.radius;
    var ok = photoResOk(res);
    ctx.save();
    rrPath(ctx, x, y, w, h, r); ctx.clip();
    if (ok) {
      try {
        if (o.contain) { ctx.fillStyle = PAPER_WARM; ctx.fillRect(x, y, w, h); drawContainImg(ctx, res, x, y, w, h); }
        else drawCoverImg(ctx, res, x, y, w, h);
      } catch (e) {
        // 그리다 실패해도 무음 빈 박스로 두지 않는다 — 안내 상자로 덮는다
        ok = false;
        if (V.photo && V.photo.diag) V.photo.diag('pdf-photo-draw-fail', '', e && e.message);
      }
      if (!ok) drawPhotoPlaceholder(ctx, x, y, w, h);
    } else {
      drawPhotoPlaceholder(ctx, x, y, w, h);
    }
    ctx.restore();
    if (o.hi) {
      rrPath(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1));
      ctx.strokeStyle = TERRA; ctx.lineWidth = 2; ctx.stroke();
    }
    if (o.no && o.badge !== false) {
      var label = pad2(o.no);
      setFont(ctx, { weight: 600, size: 10, serif: false });
      var tr = 1.8, tw = measureTracked(ctx, label, tr), bw = tw + 16, bh = 19;
      var bx = x + 11, by = y + h - 10 - bh;
      if (bx + bw > x + w - 4) bx = Math.max(x + 4, x + w - bw - 4);
      if (by < y + 4) by = y + 4;
      ctx.fillStyle = 'rgba(24,19,14,.46)'; ctx.fillRect(bx, by, bw, bh);
      paintTracked(ctx, label, bx + 8, by + 4 + 8.4, tr, WHITE_WARM);
    }
    if (o.pick) {
      setFont(ctx, { weight: 700, size: 8.5, serif: false });
      var ptr = 8.5 * 0.14, ptw = measureTracked(ctx, '★ PICK', ptr), pw = ptw + 14, ph = 17;
      var px = x + 11, py = y + 10;
      if (px + pw > x + w - 4) px = Math.max(x + 4, x + w - pw - 4);
      ctx.fillStyle = TERRA; ctx.fillRect(px, py, pw, ph);
      paintTracked(ctx, '★ PICK', px + 7, py + 3.5 + 7.2, ptr, WHITE_WARM);
    }
  }
  /** figcaption.cap — 번호 + 장소 + 캡션. 높이를 돌려준다 (o.dry 면 그리지 않음) */
  function drawCap(ctx, p, x, top, w, o) {
    o = o || {};
    var dry = !!o.dry;
    var numW = o.numW == null ? 21 : o.numW;
    var bodyX = x + numW, bodyW = Math.max(20, w - numW);
    var place = String(p && p.place || '').trim();
    var text = String(p && p.caption || '').trim();
    var ps = o.placeSize || 8.5, ts = o.textSize || 13, tlh = o.lineH || 1.42, ns = o.noSize || 9;
    var y = top, firstBase = null, bottom = top;
    if (place) {
      var plh = ps * 1.4, pbase = y + (plh - ps) / 2 + ps * 0.8;
      if (firstBase == null) firstBase = pbase;
      if (!dry) {
        var ptr = ps * 0.16;
        setFont(ctx, { weight: 700, size: ps, serif: false });
        var s = fitTracked(ctx, place.toUpperCase(), bodyW, ptr);
        paintTracked(ctx, s, bodyX, pbase, ptr, SLATE);
      }
      y += plh + 2; bottom = y - 2;
    }
    if (text) {
      setFont(ctx, { weight: 500, style: 'italic', size: ts, serif: true });
      var lines = wrapLines(ctx, text, bodyW, { weight: 500, style: 'italic', size: ts, serif: true });
      for (var i = 0; i < lines.length; i += 1) {
        var lh = ts * tlh, base = y + (lh - ts) / 2 + ts * 0.8;
        if (firstBase == null) firstBase = base;
        if (!dry && lines[i]) paintText(ctx, lines[i], bodyX, base, { weight: 500, style: 'italic', size: ts, serif: true, color: INK_SOFT });
        y += lh; bottom = y;
      }
    }
    if (firstBase != null && !dry && p) {
      setFont(ctx, { weight: 600, size: ns, serif: false });
      paintTracked(ctx, pad2(o.no || 0), x, firstBase, ns * 0.14, TERRA);
    }
    return Math.max(0, bottom - top);
  }
  function capHeight(ctx, p, w, o) { return drawCap(ctx, p, 0, 0, w, Object.assign({}, o, { dry: true })); }

  var grainPattern = null;
  function drawPaper(ctx) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, PW, PH);
    if (!grainPattern) {
      try {
        var c = document.createElement('canvas'); c.width = 180; c.height = 180;
        var g = c.getContext('2d'); var id = g.createImageData(180, 180);
        var seed = 987654321;
        var rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
        for (var i = 0; i < id.data.length; i += 4) {
          id.data[i] = 107; id.data[i + 1] = 89; id.data[i + 2] = 66;
          id.data[i + 3] = Math.round(rnd() * 14); // 0.055 opacity 근처
        }
        g.putImageData(id, 0, 0);
        grainPattern = ctx.createPattern(c, 'repeat');
      } catch (e) { grainPattern = null; }
    }
    if (grainPattern) { ctx.fillStyle = grainPattern; ctx.fillRect(0, 0, PW, PH); }
  }
  function dashedBox(ctx, x, y, w, h, text) {
    rrPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3);
    ctx.fillStyle = PAPER_WARM; ctx.fill();
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    var lines = wrapLines(ctx, text, w - 48, { weight: 400, style: 'italic', size: 18, serif: true });
    var lh = 18 * 1.4, top = y + h / 2 - (lines.length * lh) / 2;
    lines.forEach(function (ln, i) {
      paintText(ctx, ln, x + w / 2, top + i * lh + lh / 2 + 18 * 0.3, { weight: 400, style: 'italic', size: 18, serif: true, color: MUTED, align: 'center' });
    });
  }
  /** DAY pill (terra) */
  function drawPill(ctx, x, y, text) {
    setFont(ctx, { weight: 700, size: 9, serif: false });
    var tr = 9 * 0.2, tw = measureTracked(ctx, text, tr), w = tw + 14, h = 20;
    ctx.fillStyle = TERRA; ctx.fillRect(x, y, w, h);
    paintTracked(ctx, text, x + 7, y + 14, tr, WHITE_WARM);
    return w;
  }
  /** EDITOR’S PICK 칩 — outline(테두리만) 또는 solid */
  function drawChip(ctx, text, x, y, outline) {
    setFont(ctx, { weight: 700, size: 8.5, serif: false });
    var tr = 8.5 * 0.2, tw = measureTracked(ctx, text, tr), w = tw + 16, h = 20;
    if (outline) {
      ctx.strokeStyle = TERRA; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      paintTracked(ctx, text, x + 8, y + 13.8, tr, TERRA_DEEP);
    } else {
      ctx.fillStyle = TERRA; ctx.fillRect(x, y, w, h);
      paintTracked(ctx, text, x + 8, y + 13.8, tr, WHITE_WARM);
    }
    return w;
  }
  /** 페이지 풋터 — 왼/오른쪽 라벨, 테두리 y 를 돌려준다 */
  function drawFoot(ctx, left, right, padL, padR, padB) {
    var fh = 8 * 1.2 + 7 + 1;
    var top = PH - padB - fh;
    ctx.save(); ctx.strokeStyle = LINE_SOFT; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, top + 0.5); ctx.lineTo(PW - padR, top + 0.5); ctx.stroke(); ctx.restore();
    setFont(ctx, { weight: 600, size: 8, serif: false });
    var tr = 8 * 0.2, base = top + 1 + 7 + 7.2;
    var l = String(left || '').toUpperCase(), r = String(right || '').toUpperCase();
    paintTracked(ctx, l, padL, base, tr, MUTED);
    var rw = measureTracked(ctx, r, tr);
    if (padL + measureTracked(ctx, l, tr) + 10 + rw > PW - padR) {
      // 너무 길면 오른쪽 라벨을 살짝 줄인다
      r = fitTracked(ctx, r, PW - padR - padL - measureTracked(ctx, l, tr) - 12, tr); rw = measureTracked(ctx, r, tr);
    }
    paintTracked(ctx, r, PW - padR - rw, base, tr, MUTED);
    return top;
  }

  /* ------------------------------------------------------------------------
     3. 동선 지도 — OSM 타일을 직접 그려 보고, CORS/오프라인이면 웜톤 스케치로 폴백
     ------------------------------------------------------------------------ */
  var TILE = 256;
  function merc(lat, lng, z) {
    var n = Math.pow(2, z);
    var x = (lng + 180) / 360 * n;
    var rad = lat * Math.PI / 180;
    var y = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n;
    return { x: x, y: y };
  }
  function fitAt(pts, z, w, h, pad) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) { var m = merc(p.lat, p.lng, z); if (m.x < minX) minX = m.x; if (m.x > maxX) maxX = m.x; if (m.y < minY) minY = m.y; if (m.y > maxY) maxY = m.y; });
    return (maxX - minX) * TILE <= w - pad * 2 && (maxY - minY) * TILE <= h - pad * 2;
  }
  function loadTile(z, x, y, n, tiles) {
    if (y < 0 || y >= n) return Promise.resolve(null);
    x = ((x % n) + n) % n;
    var key = z + '/' + x + '/' + y;
    if (tiles.cache.has(key)) return tiles.cache.get(key);
    var pr = new Promise(function (resolve) {
      var img = new Image(), done = false;
      var fin = function (v) { if (!done) { done = true; resolve(v); } };
      var timer = setTimeout(function () { fin(null); }, 7000);
      img.crossOrigin = 'anonymous';
      img.onload = function () { clearTimeout(timer); fin(img); };
      img.onerror = function () { clearTimeout(timer); fin(null); };
      img.src = 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png';
    });
    tiles.cache.set(key, pr);
    return pr;
  }
  async function drawTiles(ctx, x, y, w, h, pts, tiles) {
    if (tiles.dead) return null;
    var pad = 30, z = 14;
    if (pts.length > 1) {
      z = 2;
      for (var zz = 16; zz >= 2; zz -= 1) { if (fitAt(pts, zz, w, h, pad)) { z = zz; break; } }
    }
    var n = Math.pow(2, z);
    var ps = pts.map(function (p) { return merc(p.lat, p.lng, z); });
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    ps.forEach(function (m) { if (m.x < minX) minX = m.x; if (m.x > maxX) maxX = m.x; if (m.y < minY) minY = m.y; if (m.y > maxY) maxY = m.y; });
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var originX = cx * TILE - w / 2, originY = cy * TILE - h / 2;
    var tx0 = Math.floor(originX / TILE), tx1 = Math.floor((originX + w - 0.01) / TILE);
    var ty0 = Math.floor(originY / TILE), ty1 = Math.floor((originY + h - 0.01) / TILE);
    var coords = [];
    for (var tx = tx0; tx <= tx1; tx += 1) for (var ty = ty0; ty <= ty1; ty += 1) coords.push([tx, ty]);
    if (!coords.length || coords.length > 36) { tiles.dead = true; return null; }
    var imgs = await Promise.all(coords.map(function (c) { return loadTile(z, c[0], c[1], n, tiles); }));
    if (imgs.some(function (im) { return !im; })) { tiles.dead = true; return null; }
    try { ctx.filter = 'saturate(.58) sepia(.16) contrast(.93) brightness(1.05)'; } catch (e) {}
    coords.forEach(function (c, i) {
      ctx.drawImage(imgs[i], x + c[0] * TILE - originX, y + c[1] * TILE - originY, TILE + 0.6, TILE + 0.6);
    });
    try { ctx.filter = 'none'; } catch (e) {}
    return { z: z, originX: originX, originY: originY, tiles: true };
  }
  function drawSketchBg(ctx, x, y, w, h) {
    try {
      var g = ctx.createRadialGradient(x + w / 2, y + h / 2, 16, x + w / 2, y + h / 2, Math.max(w, h) * 0.72);
      g.addColorStop(0, '#f2ede2'); g.addColorStop(1, '#e3dccd');
      ctx.fillStyle = g;
    } catch (e) { ctx.fillStyle = '#ebe5d8'; }
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(35,33,29,.055)'; ctx.lineWidth = 1;
    for (var gx = x + 38; gx < x + w - 2; gx += 38) { ctx.beginPath(); ctx.moveTo(gx + 0.5, y); ctx.lineTo(gx + 0.5, y + h); ctx.stroke(); }
    for (var gy = y + 38; gy < y + h - 2; gy += 38) { ctx.beginPath(); ctx.moveTo(x, gy + 0.5); ctx.lineTo(x + w, gy + 0.5); ctx.stroke(); }
    ctx.restore();
  }
  function drawRouteOverlay(ctx, x, y, w, h, pts, proj) {
    var scr = pts.map(function (p, i) {
      var m = merc(p.lat, p.lng, proj.z);
      return { x: x + m.x * TILE - proj.originX, y: y + m.y * TILE - proj.originY, n: i + 1 };
    });
    if (scr.length > 1) {
      ctx.save();
      ctx.beginPath();
      scr.forEach(function (s, i) { if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); });
      ctx.strokeStyle = TERRA; ctx.globalAlpha = 0.9; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      try { ctx.setLineDash([1.5, 8]); } catch (e) {}
      ctx.stroke();
      ctx.restore();
    }
    // 가까운 마커 묶기 (앱 지도와 같은 40px 기준)
    var used = scr.map(function () { return false; }); var groups = [];
    for (var a = 0; a < scr.length; a += 1) {
      if (used[a]) continue;
      used[a] = true; var grp = [a]; var expanded = true;
      while (expanded) {
        expanded = false;
        for (var b = 0; b < scr.length; b += 1) {
          if (used[b]) continue;
          for (var gi = 0; gi < grp.length; gi += 1) {
            var dx = scr[grp[gi]].x - scr[b].x, dy = scr[grp[gi]].y - scr[b].y;
            if (dx * dx + dy * dy < 1600) { used[b] = true; grp.push(b); expanded = true; break; }
          }
        }
      }
      groups.push(grp);
    }
    groups.forEach(function (g) {
      if (g.length === 1) {
        var s = scr[g[0]];
        ctx.beginPath(); ctx.arc(s.x, s.y, 17.5, 0, Math.PI * 2); ctx.fillStyle = PAPER; ctx.fill();
        ctx.beginPath(); ctx.arc(s.x, s.y, 15, 0, Math.PI * 2); ctx.fillStyle = TERRA; ctx.fill();
        setFont(ctx, { weight: 700, size: 12, serif: false });
        ctx.fillStyle = WHITE_WARM; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(s.n), s.x, s.y + 0.5);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      } else {
        var xs = g.map(function (k) { return scr[k].x; }), ys = g.map(function (k) { return scr[k].y; });
        var ccx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
        var ccy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
        var nums = g.map(function (k) { return scr[k].n; }).sort(function (p, q) { return p - q; });
        var range = nums.length > 2 ? (nums[0] + '–' + nums[nums.length - 1]) : nums.join('·');
        ctx.beginPath(); ctx.arc(ccx, ccy, 26, 0, Math.PI * 2); ctx.fillStyle = PAPER; ctx.fill();
        ctx.beginPath(); ctx.arc(ccx, ccy, 23, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
        ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        setFont(ctx, { weight: 700, size: 15, serif: false });
        ctx.fillText(String(nums.length), ccx, ccy + 1.5);
        ctx.save(); ctx.globalAlpha *= 0.78; setFont(ctx, { weight: 600, size: 8, serif: false });
        ctx.fillText(range, ccx, ccy + 11); ctx.restore();
        ctx.textAlign = 'left';
      }
    });
    if (proj.tiles) {
      var label = '© OpenStreetMap contributors';
      setFont(ctx, { weight: 400, size: 8.5, serif: false });
      var tw = ctx.measureText(label).width, bw = tw + 10, bh = 15;
      var bx = x + w - bw - 3, by = y + h - bh - 3;
      ctx.fillStyle = 'rgba(250,248,244,.84)'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = MUTED; ctx.textAlign = 'left'; ctx.fillText(label, bx + 5, by + 10.5);
    }
  }
  async function drawRouteMap(ctx, x, y, w, h, env, tiles) {
    ctx.save();
    rrPath(ctx, x, y, w, h, 4); ctx.clip();
    ctx.fillStyle = '#e7e1d3'; ctx.fillRect(x, y, w, h);
    var gps = env.gps || [];
    if (!gps.length) {
      ctx.restore();
      // 빈 동선 상자 (앱의 .map-empty 와 같은 모양)
      rrPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 4);
      ctx.fillStyle = PAPER_WARM; ctx.fill();
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
      setFont(ctx, { weight: 700, size: 11, serif: false });
      var ktr = 11 * 0.22, kw = measureTracked(ctx, 'ROUTE MAP', ktr);
      paintTracked(ctx, 'ROUTE MAP', x + w / 2 - kw / 2, y + h / 2 - 26, ktr, TERRA);
      paintText(ctx, 'GPS 정보가 있는 사진이 있으면', x + w / 2, y + h / 2 + 4, { weight: 400, style: 'italic', size: 16, serif: true, color: MUTED, align: 'center' });
      paintText(ctx, '여기에 여행 동선이 그려져요.', x + w / 2, y + h / 2 + 28, { weight: 400, style: 'italic', size: 16, serif: true, color: MUTED, align: 'center' });
      return;
    }
    var pts = gps.map(function (p) { return { lat: +p.lat, lng: +p.lng }; }).filter(function (p) { return isFinite(p.lat) && isFinite(p.lng); });
    var proj = null;
    try { proj = await drawTiles(ctx, x, y, w, h, pts, tiles); } catch (e) { proj = null; }
    if (!proj) {
      drawSketchBg(ctx, x, y, w, h);
      // 스케치 폴백에서도 좌표를 같은 비율로 펼쳐 점선 동선을 그린다
      var pad = 30, z = 14;
      if (pts.length > 1) { z = 2; for (var zz = 16; zz >= 2; zz -= 1) { if (fitAt(pts, zz, w, h, pad)) { z = zz; break; } } }
      var ps = pts.map(function (p) { return merc(p.lat, p.lng, z); });
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      ps.forEach(function (m) { if (m.x < minX) minX = m.x; if (m.x > maxX) maxX = m.x; if (m.y < minY) minY = m.y; if (m.y > maxY) maxY = m.y; });
      var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      proj = { z: z, originX: cx * TILE - w / 2, originY: cy * TILE - h / 2, tiles: false };
    }
    drawRouteOverlay(ctx, x, y, w, h, pts, proj);
    ctx.restore();
    rrPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 4); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.stroke();
  }

  /* ------------------------------------------------------------------------
     4. 페이지 모델 — 화면(state.views)을 1쪽 = 1화면으로 펼친다
     ------------------------------------------------------------------------ */
  function keptPidsOf(day, photos) {
    return ((day && day.photos) || []).filter(function (id) { var p = photos.get(id); return !!p && !p.removed; });
  }
  function displayPeriod(trip) {
    var u = V.u;
    if (trip.periodAuto) return u.computePeriod(trip.days || []);
    return trip.period || '';
  }
  function seasonKicker(trip) {
    var days = trip.days || [];
    if (!days.length) return 'TRAVEL JOURNAL';
    var d = V.u.parseDateStr(days[0].date), m = d.getMonth() + 1;
    var season = (m >= 3 && m <= 5) ? 'SPRING' : (m >= 6 && m <= 8) ? 'SUMMER' : (m >= 9 && m <= 11) ? 'AUTUMN' : 'WINTER';
    return season + ' ' + d.getFullYear() + ' · VOL. 01';
  }
  function statsOf(trip, photos, keptPids) {
    var kept = [];
    (trip.days || []).forEach(function (d) {
      keptPids(d).forEach(function (id) { var p = photos.get(id); if (p) kept.push(p); });
    });
    var places = {};
    var n = 0, gps = 0;
    kept.forEach(function (p) {
      var pl = String(p.place || '').trim();
      if (pl && !places[pl]) { places[pl] = 1; n += 1; }
      if (p.lat != null && p.lng != null) gps += 1;
    });
    return { days: (trip.days || []).filter(function (d) { return keptPids(d).length > 0; }).length, photos: kept.length, places: n || gps };
  }
  function makeEnv(state) {
    var trip = state.trip, photos = state.photos;
    var keptPids = function (d) { return keptPidsOf(d, photos); };
    var views = (V.buildViews ? V.buildViews(trip) : state.views) || [];
    var pages = [];
    views.forEach(function (v) {
      if (v.kind === 'day') {
        pages.push({ kind: 'opener', view: v, day: v.day });
        pages.push({ kind: 'gallery', view: v, day: v.day });
      } else {
        pages.push({ kind: v.kind, view: v, day: v.day });
      }
    });
    var no = new Map(), k = 0;
    (trip.days || []).forEach(function (d) { keptPids(d).forEach(function (id) { k += 1; no.set(id, k); }); });
    var openerPage = {};
    pages.forEach(function (pg, i) { if (pg.kind === 'opener') openerPage[pg.day] = i + 1; });
    var gps = [];
    (trip.days || []).forEach(function (d) {
      keptPids(d).forEach(function (id) {
        var p = photos.get(id);
        if (p && p.lat != null && p.lng != null && isFinite(p.lat) && isFinite(p.lng)) gps.push(p);
      });
    });
    return { trip: trip, photos: photos, views: views, pages: pages, no: no, openerPage: openerPage, gps: gps, keptPids: keptPids, stats: statsOf(trip, photos, keptPids) };
  }
  function neededIds(pg, env) {
    var v = pg.view;
    if (pg.kind === 'cover') return env.trip.coverPhotoId ? [env.trip.coverPhotoId] : [];
    if (pg.kind === 'opener') return v.heroId ? [v.heroId] : [];
    if (pg.kind === 'gallery') return v.restIds || [];
    if (pg.kind === 'cont') return v.photoIds || [];
    return [];
  }

  /* ------------------------------------------------------------------------
     5. 표지
     ------------------------------------------------------------------------ */
  function renderCover(ctx, env, imgs) {
    var trip = env.trip, st = env.stats;
    var cover = trip.coverPhotoId ? env.photos.get(trip.coverPhotoId) : null;
    var res = cover ? imgs.get(cover.id) : null;
    if (res) {
      drawCoverImg(ctx, res, 0, 0, PW, PH);
      var sh = ctx.createLinearGradient(0, 0, 0, PH);
      sh.addColorStop(0, 'rgba(20,15,10,.50)'); sh.addColorStop(0.30, 'rgba(20,15,10,.10)');
      sh.addColorStop(0.55, 'rgba(20,15,10,.10)'); sh.addColorStop(1, 'rgba(18,13,9,.70)');
      ctx.fillStyle = sh; ctx.fillRect(0, 0, PW, PH);
    } else {
      var g = ctx.createLinearGradient(0, 0, PW * 0.88, PH);
      g.addColorStop(0, '#efe7d9'); g.addColorStop(0.55, '#e4d8c3'); g.addColorStop(1, '#d8c7ad');
      ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
      var g2 = ctx.createLinearGradient(0, 0, 0, PH);
      g2.addColorStop(0, 'rgba(255,255,255,.12)'); g2.addColorStop(1, 'rgba(80,60,35,.18)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, PW, PH);
    }
    var light = !!res, col = light ? CREAM : INK;
    var padL = 22, padR = 22, padT = 24, padB = 24;

    // 풋터(기간 · 장소 · 여정) — 줄바꿈 배치
    var items = [
      { label: 'PERIOD', val: displayPeriod(trip) || '', serif: false, size: 12.5 },
      { label: 'PLACE', val: trip.city || '', serif: false, size: 12.5 },
      { label: 'JOURNEY', val: st.days + '일 · ' + st.photos + '장 · ' + st.places + '곳', serif: true, size: 15 }
    ].filter(function (it) { return it.val; });
    var maxW = PW - padL - padR, gapX = 18, gapY = 10;
    var rows = [], cur = [], curW = 0;
    items.forEach(function (it) {
      setFont(ctx, { weight: 700, size: 7.5, serif: false });
      var lw = measureTracked(ctx, it.label, 7.5 * 0.2);
      var vf = { weight: 500, style: it.serif ? 'italic' : '', size: it.size, serif: it.serif };
      setFont(ctx, vf);
      it.w = Math.min(maxW, Math.max(lw, ctx.measureText(it.val).width));
      it.lines = wrapLines(ctx, it.val, it.w, vf);
      it.h = Math.max(7.5 * 1.2 + 5 + it.size * 1.35, 7.5 * 1.2 + 5 + it.lines.length * it.size * 1.35);
      if (cur.length && curW + gapX + it.w > maxW) { rows.push({ items: cur, w: curW }); cur = []; curW = 0; }
      curW += (cur.length ? gapX : 0) + it.w; cur.push(it);
    });
    if (cur.length) rows.push({ items: cur, w: curW });
    var rowHs = rows.map(function (r) { var hV = 0; r.items.forEach(function (it) { hV = Math.max(hV, it.h); }); return hV; });
    var footH = rowHs.reduce(function (a, b) { return a + b; }, 0) + gapY * Math.max(0, rows.length - 1);
    var lineY = PH - padB - footH - 13; // 풋터 위 구분선 (padding-top 13)
    ctx.save(); ctx.strokeStyle = light ? 'rgba(255,250,240,.38)' : 'rgba(35,33,29,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, lineY + 0.5); ctx.lineTo(PW - padR, lineY + 0.5); ctx.stroke(); ctx.restore();
    var fy = lineY + 13;
    rows.forEach(function (r, ri) {
      var x = padL;
      r.items.forEach(function (it) {
        paintText(ctx, it.label, x, fy + 7.5 * 0.85, { weight: 700, size: 7.5, serif: false, color: col, alpha: 0.68, track: 7.5 * 0.2 });
        var vf = { weight: 500, style: it.serif ? 'italic' : '', size: it.size, serif: it.serif };
        drawLines(ctx, it.lines, x, fy + 7.5 * 1.2 + 5, Object.assign({ color: col, lineH: 1.35 }, vf));
        x += it.w + gapX;
      });
      fy += rowHs[ri] + gapY;
    });

    // 꼭대기 kicker
    var kicker = trip.kicker || seasonKicker(trip);
    paintText(ctx, kicker, padL, padT + 8, { weight: 600, size: 8.5, serif: false, color: col, alpha: 0.86, track: 8.5 * 0.24 });

    // 가운데 아래 — eyebrow · 제목 · 부제
    var eyebrow = 'TRAVEL JOURNAL';
    var titleLines = wrapLines(ctx, trip.title || '', Math.min(maxW, 54.6 * 0.5 * 12), { weight: 600, size: 54.6, serif: true });
    var subLines = trip.subtitle ? wrapLines(ctx, trip.subtitle, Math.min(maxW, 18 * 0.5 * 34), { weight: 500, style: 'italic', size: 18, serif: true }) : [];
    var ebH = 8.5 * 1.2 + 10, titleH = titleLines.length * 54.6 * 0.92, subH = subLines.length ? 10 + subLines.length * 18 * 1.3 : 0;
    var mainH = ebH + titleH + subH + 22;
    var my = lineY - mainH;
    var ty = my;
    paintText(ctx, eyebrow, padL, ty + 8.5, { weight: 600, size: 8.5, serif: false, color: col, alpha: 0.8, track: 8.5 * 0.34 });
    ty += ebH;
    titleLines.forEach(function (ln, i) {
      // line-height .92 → 줄 상자가 글자보다 작다: 겹치지 않게 가운데 정렬
      var base = ty + i * 54.6 * 0.92 + 54.6 * 0.78;
      ctx.save();
      ctx.shadowColor = light ? 'rgba(0,0,0,.28)' : 'rgba(0,0,0,0)'; ctx.shadowBlur = light ? 22 : 0; ctx.shadowOffsetY = light ? 4 : 0;
      paintText(ctx, ln, padL, base, { weight: 600, size: 54.6, serif: true, color: col });
      ctx.restore();
    });
    ty += titleH;
    if (subLines.length) {
      drawLines(ctx, subLines, padL, ty + 10, { weight: 500, style: 'italic', size: 18, serif: true, color: col, alpha: 0.94, lineH: 1.3 });
    }
  }
  /* ------------------------------------------------------------------------
     6. 목차 + 동선
     ------------------------------------------------------------------------ */
  async function renderOverview(ctx, pg, env, imgs, tiles) {
    var trip = env.trip, st = env.stats;
    var padL = 20, padR = 20, padT = 20;
    var x0 = padL, W = PW - padL - padR;
    var y = padT;
    paintText(ctx, 'CONTENTS', x0, y + 9 * 0.85, { weight: 700, size: 9, serif: false, color: TERRA, track: 9 * 0.3 });
    y += 9 * 1.2 + 6;
    paintText(ctx, '목차', x0, y + 42 * 0.85, { weight: 600, size: 42, serif: true, color: INK });
    y += 42 * 1.0 + 8;
    if (trip.intro) {
      var introLines = wrapLines(ctx, trip.intro, Math.min(W, 13 * 0.5 * 42 + 60), { weight: 400, size: 13, serif: false });
      y += drawLines(ctx, introLines, x0, y, { weight: 400, size: 13, serif: false, color: INK_SOFT, lineH: 1.62 }) + 12;
    }
    // v23 — 포함된 사진이 0장인 빈 날짜는 목차에서 감춘다 (원래 날짜 index di 는 openerPage 키로 유지)
    var days = (trip.days || []).map(function (d, di) { return { d: d, di: di }; }).filter(function (x) { return keptPidsOf(x.d, env.photos).length > 0; });
    var hasGps = env.gps.length > 0;

    // 목차 행 — 남는 공간에 맞춰 글자를 살짝 줄인다
    var drawToc = function (scale, dry) {
      var ty = y;
      var rowTitle = 20 * scale, rowDate = 8.5, rowPadTop = 9 * scale, rowPadBottom = 10 * scale;
      ctx.save();
      if (!dry) { ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, ty + 0.5); ctx.lineTo(x0 + W, ty + 0.5); ctx.stroke(); }
      ty += 1;
      days.forEach(function (en) {
        var day = en.d, di = en.di;
        var num = pad2(di + 1);
        var dateStr = (V.u.dateShort(day.date) + ' · DAY ' + (di + 1)).toUpperCase();
        var titleLines = wrapLines(ctx, day.title || '제목 없는 하루', W - 32 - 16 - 40, { weight: 600, size: rowTitle, serif: true });
        var dH = rowDate * 1.2, tH = titleLines.length * rowTitle * 1.14;
        var rowH = rowPadTop + dH + 2 + tH + rowPadBottom;
        if (!dry) {
          // 번호
          paintText(ctx, num, x0 + 2, ty + rowPadTop + dH * 0.4 + rowTitle * 0.82, { weight: 500, style: 'italic', size: 15, serif: true, color: TERRA });
          var bx = x0 + 32 + 8;
          setFont(ctx, { weight: 700, size: rowDate, serif: false });
          paintTracked(ctx, dateStr, bx, ty + rowPadTop + dH * 0.85, rowDate * 0.2, MUTED);
          drawLines(ctx, titleLines, bx, ty + rowPadTop + dH + 2, { weight: 600, size: rowTitle, serif: true, color: INK, lineH: 1.14 });
          // 쪽 번호 + →
          var pageNo = env.openerPage[di] ? pad2(env.openerPage[di]) : '';
          var baseRow = ty + rowPadTop + dH * 0.4 + rowTitle * 0.82;
          paintText(ctx, '→', x0 + W - 6, baseRow, { weight: 400, size: 12, serif: false, color: MUTED, align: 'right' });
          paintText(ctx, pageNo, x0 + W - 21, baseRow, { weight: 500, style: 'italic', size: 14, serif: true, color: MUTED, align: 'right' });
          ctx.strokeStyle = LINE_SOFT; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, ty + rowH + 0.5); ctx.lineTo(x0 + W, ty + rowH + 0.5); ctx.stroke();
        }
        ty += rowH;
      });
      ctx.restore();
      return ty;
    };
    var kwScale = 1;
    var tocBottom = drawToc(kwScale, true);
    // 지도 + 캡션 + 여백이 최소 170px 는 남아야 한다
    var captionGap = 8, captionH = 9.5 * 1.55, bottomPad = 14;
    while (tocBottom + captionGap + 150 + captionH + bottomPad > PH && kwScale > 0.72) {
      kwScale = Math.round((kwScale - 0.06) * 100) / 100;
      tocBottom = drawToc(kwScale, true);
    }
    tocBottom = drawToc(kwScale, false);
    var mapX = 16, mapW = PW - 32;
    var mapY = tocBottom + captionGap;
    // 남는 세로 공간을 지도로 꽉 채운다 (최소 170 · 너무 크면 330~520 사이) — 빈 아래 여백 0
    var mapH = Math.max(170, Math.min(520, PH - mapY - captionH - bottomPad));
    if (mapY + mapH + captionH + bottomPad > PH) mapH = Math.max(110, PH - mapY - captionH - bottomPad);
    await drawRouteMap(ctx, mapX, mapY, mapW, mapH, env, tiles);
    // 캡션 — "ROUTE MAP  촬영 위치를 따라 자동으로 그린 동선"
    var cy = mapY + mapH + 8;
    setFont(ctx, { weight: 700, size: 9.5, serif: false });
    var ktr = 9.5 * 0.22, kw = measureTracked(ctx, 'ROUTE MAP', ktr);
    paintTracked(ctx, 'ROUTE MAP', mapX, cy + 9.5 * 0.85, ktr, TERRA);
    paintText(ctx, '촬영 위치를 따라 자동으로 그린 동선', mapX + kw + 8, cy + 9.5 * 0.85, { weight: 400, size: 9.5, serif: false, color: MUTED });
  }

  /* ------------------------------------------------------------------------
     7. DAY 오프너
     ------------------------------------------------------------------------ */
  function renderOpener(ctx, pg, env, imgs) {
    var trip = env.trip, day = trip.days[pg.day], view = pg.view;
    var padL = 16, padR = 16, padT = 18, padB = 12, W = PW - padL - padR;
    var footTop = drawFoot(ctx, 'VOYAGE JOURNAL', 'DAY ' + pad2(pg.day + 1) + ' — ' + V.u.dateShort(day.date), padL, padR, padB);
    var limitBottom = footTop - 10; // page-foot margin-top 10

    // kicker 행
    var y = padT;
    var px = padL;
    px += drawPill(ctx, px, y, 'DAY ' + pad2(pg.day + 1)) + 12;
    setFont(ctx, { weight: 600, size: 8.5, serif: false });
    paintTracked(ctx, V.u.dateEditorial(day.date), px, y + 13, 8.5 * 0.16, MUTED);
    if (view.heroPick) {
      setFont(ctx, { weight: 600, size: 8.5, serif: false });
      var dw = measureTracked(ctx, V.u.dateEditorial(day.date), 8.5 * 0.16);
      var cxp = px + dw + 12;
      if (cxp + 90 > PW - padR) cxp = padL;
      drawChip(ctx, 'EDITOR’S PICK', Math.min(cxp, PW - padR - 88), y, true);
    }
    y += 20;

    // 날짜 제목
    y += 9;
    var titleLines = wrapLines(ctx, day.title || '', W, { weight: 600, size: 29, serif: true });
    y += drawLines(ctx, titleLines, padL, y, { weight: 600, size: 29, serif: true, color: INK, lineH: 1.02 }) + 12;

    // EDITOR’S NOTE
    if (day.note) {
      setFont(ctx, { weight: 700, size: 8.5, serif: false });
      paintTracked(ctx, 'EDITOR’S NOTE', padL, y + 8.5 * 0.85, 8.5 * 0.24, TERRA);
      setFont(ctx, { weight: 600, size: 8.5, serif: false });
      var sd = V.u.dateShort(day.date).toUpperCase();
      var sdw = measureTracked(ctx, sd, 8.5 * 0.2);
      paintTracked(ctx, sd, PW - padR - sdw, y + 8.5 * 0.85, 8.5 * 0.2, MUTED);
      y += 8.5 * 1.2 + 4;
      var noteLines = wrapLines(ctx, day.note, W, { weight: 400, size: 16, serif: true });
      y += drawLines(ctx, noteLines, padL, y, { weight: 400, size: 16, serif: true, color: INK, lineH: 1.52 }) + 12;
    }

    var hero = view.heroId ? env.photos.get(view.heroId) : null;
    if (!hero) {
      var eh = Math.max(120, limitBottom - y);
      dashedBox(ctx, padL, y, W, eh, '이 날의 사진을 더 올려보세요');
      return;
    }
    var heroNo = env.no.get(hero.id) || 1;
    var capH = capHeight(ctx, hero, W, { no: heroNo });
    var capBlock = capH > 0 ? 9 + capH : 0;
    var availHero = limitBottom - capBlock - y;
    var photoH = availHero;
    if (photoH < 70) { photoH = Math.max(30, availHero); capBlock = 0; } // 자리가 아주 좁으면 캡션을 건너뛰고 사진을 지킨다
    drawPhoto(ctx, imgs.get(hero.id), padL, y, W, photoH, { no: heroNo, radius: 2 });
    if (capH > 0 && capBlock) drawCap(ctx, hero, padL, y + photoH + 9, W, { no: heroNo });
  }

  /* ------------------------------------------------------------------------
     8. 갤러리 · CONTINUED — 레이아웃 엔진의 1·2·3·4장 변주를 모바일 비율 그대로
     ------------------------------------------------------------------------ */
  function gridDesc(cls, n, W, isCont) {
    var c = ' ' + String(cls || '') + ' ';
    var has = function (s) { return c.indexOf(s) >= 0; };
    var polaroid = has('polaroid'), stack = has('stack'), feat = has('feat'), btm = has('btm'), contain = has('fit-contain');
    var w2g = (W - 12) / 2, w2 = (W - 11) / 2;
    if (n <= 1) return { rows: [{ cols: [{ w: W, h: isCont ? 0.56 : 0.48 }] }], colGap: 0, rowGap: 0, contain: contain };
    if (n === 2) {
      if (polaroid) return { polaroid: true, rows: [{ cols: [{ w: w2g, h: 0 }, { w: w2g, h: 0 }] }], colGap: 12, rowGap: 0, contain: false };
      if (stack) { var hs = isCont ? 0.27 : 0.25; return { stack: true, rows: [{ cols: [{ w: W, h: hs }] }, { cols: [{ w: W, h: hs }] }], colGap: 12, rowGap: 12, contain: false }; }
      var h2 = isCont ? 0.36 : 0.34;
      return { rows: [{ cols: [{ w: w2g, h: h2 }, { w: w2g, h: h2 }] }], colGap: 12, rowGap: 12, contain: false };
    }
    if (n === 3) {
      if (btm) return { rows: [{ cols: [{ w: w2, h: isCont ? 0.23 : 0.22 }, { w: w2, h: isCont ? 0.23 : 0.22 }] }, { cols: [{ w: W, h: isCont ? 0.34 : 0.32 }] }], colGap: 11, rowGap: 11, contain: false };
      return { rows: [{ cols: [{ w: W, h: isCont ? 0.36 : 0.32 }] }, { cols: [{ w: w2, h: 0.21 }, { w: w2, h: 0.21 }] }], colGap: 11, rowGap: 11, contain: false };
    }
    if (feat) {
      var w3 = (W - 16) / 3, h3 = isCont ? 0.20 : 0.19;
      return { rows: [{ cols: [{ w: W, h: isCont ? 0.34 : 0.32 }] }, { cols: [{ w: w3, h: h3 }, { w: w3, h: h3 }, { w: w3, h: h3 }], small: true }], colGap: 8, rowGap: 8, contain: false };
    }
    var h4 = isCont ? 0.26 : 0.24;
    return { rows: [{ cols: [{ w: w2, h: h4 }, { w: w2, h: h4 }] }, { cols: [{ w: w2, h: h4 }, { w: w2, h: h4 }] }], colGap: 11, rowGap: 11, contain: false };
  }
  function renderGrid(ctx, pg, env, imgs, areaTop, areaBottom, isCont) {
    var view = pg.view, padL = 16, padR = 16;
    var ids = isCont ? (view.photoIds || []) : (view.restIds || []);
    var hiIds = isCont ? (view.pageHiIds || []) : (view.restHiIds || []);
    var photos = ids.map(function (id) { return env.photos.get(id); }).filter(Boolean);
    var W = PW - padL - padR;
    if (!photos.length) {
      var bh = Math.max(180, Math.min(320, areaBottom - areaTop - 20));
      dashedBox(ctx, padL, areaTop + (areaBottom - areaTop - bh) / 2, W, bh, '사진을 더 올리면 이 페이지에 나란히 놓여요');
      return;
    }
    var cls = view.pageCls || ('layout-' + Math.max(1, Math.min(photos.length, 4)));
    var desc = gridDesc(cls, photos.length, W, isCont);
    // 초과하면 4장씩 잘라 안전 처리 (레이아웃 엔진은 최대 4장이지만 방어)
    var list = photos, descs = [desc];
    if (photos.length > 4) { list = photos.slice(0, 4); }
    var idx = 0;
    var rows = desc.rows.map(function (r) {
      return {
        small: !!r.small,
        items: r.cols.map(function (col) {
          var p = list[idx]; var no = p ? (env.no.get(p.id) || idx + 1) : 0; idx += 1;
          return { p: p, no: no, w: col.w, hFrac: col.h, hi: !!p && hiIds.indexOf(p.id) >= 0, k: idx - 1 };
        }).filter(function (it) { return !!it.p; })
      };
    }).filter(function (r) { return r.items.length; });

    // v22: layout-2 stack — 두 칸을 같은 높이로 나누면 반대쪽 사진이 크게 잘리므로, 사진마다 실제 비율(ar = w/h)대로 높이를 가변 배분한다.
    // 가로 사진은 가로형(전체 너비) · 세로 사진은 길쭉한 세로형. 세로 사진 높이는 화면의 42% 까지로 제한하고, 한도에 걸리면 칸을 좁혀 비율을 지킨다(가운데 정렬).
    var isStack = !!desc.stack, STACK_MAX_H = 0.42 * PH;
    if (isStack) {
      rows.forEach(function (r) {
        var it = r.items[0], p = it.p;
        var ar = (p && p.w && p.h) ? (p.w / p.h) : 1.5;
        var natH = W / ar;                      // 전체 너비일 때의 비율 높이
        var hh = Math.min(natH, STACK_MAX_H);   // 너무 긴 세로는 한도
        it.ar = ar; it.w = Math.min(W, hh * ar); it.hFrac = hh / PH;
      });
    }

    var capOptsFor = function (row, it) {
      if (row.small) return { no: it.no, textSize: 11.5, lineH: 1.35, numW: 18, noSize: 8, placeSize: 8 };
      return { no: it.no, textSize: 13, lineH: 1.42, numW: 21, noSize: 9, placeSize: 8.5 };
    };
    var polaroid = !!desc.polaroid;
    // 측정
    var fixedH = 0, photoTotal = 0, polaroidW = 0;
    if (polaroid) polaroidW = rows[0].items[0].w - 16;
    rows.forEach(function (r) {
      var capH = 0;
      r.items.forEach(function (it) {
        var o = capOptsFor(r, it);
        var cw = polaroid ? (it.w - 16 - 6) : it.w;
        var h = capHeight(ctx, it.p, cw, o);
        if (h > capH) capH = h;
      });
      r.capH = capH;
      if (polaroid) {
        r.photoH = polaroidW * 4 / 3;
        r.cardH = 8 + r.photoH + (capH ? 9 + capH : 0) + 12;
        fixedH += r.cardH - r.photoH;
        photoTotal += r.photoH;
      } else {
        r.photoH = r.items[0].hFrac * PH;
        fixedH += (capH ? 8 + capH : 0);
        photoTotal += r.photoH;
      }
    });
    fixedH += desc.rowGap * Math.max(0, rows.length - 1);
    var avail = Math.max(80, areaBottom - areaTop);
    var total = fixedH + photoTotal;
    var scale = 1;
    if (total > avail) scale = Math.max(0.2, (avail - fixedH) / (photoTotal || 1));
    total = fixedH + photoTotal * scale;
    var y = areaTop + Math.max(0, (avail - total) / 2);

    rows.forEach(function (r) {
      var x = padL;
      var phH = r.photoH * scale;
      if (polaroid) {
        r.items.forEach(function (it) {
          var cardH = phH + (8 + (r.capH ? 9 + r.capH : 0) + 12);
          var cx = x + it.w / 2, cy = y + cardH / 2;
          var rot = (it.k % 2 === 0) ? -1 : 1.1;
          ctx.save();
          ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180); ctx.translate(-cx, -cy);
          ctx.save();
          ctx.shadowColor = 'rgba(60,40,20,.48)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 9;
          ctx.fillStyle = '#fffdf9'; ctx.fillRect(x, y, it.w, cardH);
          ctx.restore();
          drawPhoto(ctx, imgs.get(it.p.id), x + 8, y + 8, it.w - 16, phH, { no: it.no, hi: it.hi, pick: it.hi, radius: 0 });
          if (r.capH) drawCap(ctx, it.p, x + 8 + 3, y + 8 + phH + 9, it.w - 16 - 6, capOptsFor(r, it));
          ctx.restore();
          x += it.w + desc.colGap;
        });
        y += (phH + (8 + (r.capH ? 9 + r.capH : 0) + 12)) + desc.rowGap;
        return;
      }
      r.items.forEach(function (it) {
        var iw = it.w;
        // 높이가 줄어들면(stack) 너비도 같이 줄여 사진 비율을 지킨다 · 가운데 정렬
        if (isStack && scale < 1) iw = Math.min(it.w, phH * it.ar);
        var ix = isStack ? padL + (W - iw) / 2 : x;
        drawPhoto(ctx, imgs.get(it.p.id), ix, y, iw, phH, { no: it.no, hi: it.hi, pick: it.hi, contain: desc.contain, radius: 2 });
        if (r.capH) drawCap(ctx, it.p, ix, y + phH + 8, iw, capOptsFor(r, it));
        x += it.w + desc.colGap;
      });
      y += phH + (r.capH ? 8 + r.capH : 0) + desc.rowGap;
    });
  }
  function renderGallery(ctx, pg, env, imgs) {
    var view = pg.view, day = env.trip.days[pg.day], padL = 16, padR = 16, W = PW - padL - padR;
    var padB = 12;
    var footTop = drawFoot(ctx, 'DAY ' + pad2(pg.day + 1) + ' — ' + V.u.dateShort(day.date), env.keptPids(day).length + ' PHOTO' + (env.keptPids(day).length === 1 ? '' : 'S'), padL, padR, padB);
    var areaTop = 16;
    if (view.pageHi) { drawChip(ctx, 'EDITOR’S PICK', padL, areaTop, true); areaTop += 20 + 10; }
    renderGrid(ctx, pg, env, imgs, areaTop, footTop - 10, false);
  }
  function renderCont(ctx, pg, env, imgs) {
    var view = pg.view, day = env.trip.days[pg.day], padL = 16, padR = 16, padB = 12;
    var y = 18;
    var px = padL;
    px += drawPill(ctx, px, y, 'DAY ' + pad2(pg.day + 1)) + 10;
    setFont(ctx, { weight: 600, size: 8.5, serif: false });
    paintTracked(ctx, V.u.dateEditorial(day.date) + ' · CONTINUED', px, y + 13, 8.5 * 0.16, MUTED);
    if (view.pageHi) {
      setFont(ctx, { weight: 600, size: 8.5, serif: false });
      var dw = measureTracked(ctx, V.u.dateEditorial(day.date) + ' · CONTINUED', 8.5 * 0.16);
      var cx = px + dw + 10;
      drawChip(ctx, 'EDITOR’S PICK', Math.min(cx, PW - padR - 92), y, true);
    }
    var areaTop = y + 20 + 14;
    var footTop = drawFoot(ctx, 'DAY ' + pad2(pg.day + 1) + ' — ' + V.u.dateShort(day.date), env.keptPids(day).length + ' PHOTOS', padL, padR, padB);
    renderGrid(ctx, pg, env, imgs, areaTop, footTop - 10, true);
  }

  /* ------------------------------------------------------------------------
     9. FIN — 마무리
     ------------------------------------------------------------------------ */
  function renderClosing(ctx, env, imgs) {
    var trip = env.trip, st = env.stats, padL = 20, padR = 20, padB = 20;
    var footTop = drawFoot(ctx, 'VOYAGE JOURNAL', 'FIN', padL, padR, padB);
    var areaTop = 30, areaBottom = footTop - 10;
    var meta = (displayPeriod(trip) || '') + (trip.city ? ' · ' + trip.city : '');
    var mid = PW / 2; // v22: FIN·가로선·제목·날짜·숫자·라벨 모두 이 중심선(PW/2)에 정렬
    var titleOpt = { weight: 500, style: 'italic', size: 18, serif: true, color: INK_SOFT, lineH: 1.25 };
    var tl = trip.title ? wrapLines(ctx, trip.title, PW - 80, titleOpt) : [];
    // 블록 높이 계산 (제목이 여러 줄이어도 가운데 정렬이 맞도록 줄 수만큼 높이를 센다)
    var hK = 10 * 1.2, hRule = 15 + 1 + 16, hTitle = 42, hTrip = tl.length ? 12 + tl.length * 18 * 1.25 : 0, hMeta = meta ? 10 + 9 * 1.3 : 0;
    var hStats = 20 + 14 + 26 + 4 + 8 * 1.2;
    var blockH = hK + hRule + hTitle + hTrip + hMeta + hStats;
    var y = areaTop + Math.max(0, (areaBottom - areaTop - blockH) / 2);
    setFont(ctx, { weight: 700, size: 10, serif: false });
    paintTracked(ctx, 'FIN', mid - measureTracked(ctx, 'FIN', 10 * 0.36) / 2, y + 8.5, 10 * 0.36, TERRA);
    y += hK;
    ctx.fillStyle = TERRA; ctx.fillRect(mid - 23, y + 15, 46, 1);
    y += hRule;
    paintText(ctx, 'End of Journey', mid, y + 42 * 0.82, { weight: 600, size: 42, serif: true, color: INK, align: 'center' });
    y += hTitle;
    if (tl.length) {
      y += 12;
      // v22: 여행 제목을 왼쪽(x=40) 정렬로 그려 크게 왼쪽으로 치우쳐 있던 것 → 줄마다 가운데 정렬
      y += drawLines(ctx, tl, mid, y, Object.assign({ align: 'center' }, titleOpt));
    }
    if (meta) {
      y += 10;
      setFont(ctx, { weight: 600, size: 9, serif: false });
      var mtr = 9 * 0.18, mw = measureTracked(ctx, meta.toUpperCase(), mtr);
      paintTracked(ctx, meta.toUpperCase(), mid - mw / 2, y + 9 * 0.85, mtr, MUTED);
      y += 9 * 1.3;
    }
    y += 20;
    var stats = [{ n: st.days, l: 'DAYS' }, { n: st.photos, l: 'PHOTOS' }, { n: st.places, l: 'PLACES' }];
    var ltr = 8 * 0.24, nOpt = { weight: 500, size: 26, serif: true, color: INK };
    setFont(ctx, nOpt);
    var numWs = stats.map(function (s) { return ctx.measureText(String(s.n)).width; });
    setFont(ctx, { weight: 600, size: 8, serif: false });
    var labelWs = stats.map(function (s) { return measureTracked(ctx, s.l, ltr); });
    var gaps = 22;
    var widths = stats.map(function (s, i) { return Math.max(40, numWs[i], labelWs[i]); });
    var totalW = widths.reduce(function (a, b) { return a + b; }, 0) + gaps * (stats.length - 1);
    var sx = mid - totalW / 2;
    ctx.save(); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, y + 0.5); ctx.lineTo(sx + totalW, y + 0.5); ctx.stroke(); ctx.restore();
    y += 15;
    stats.forEach(function (s, i) {
      // v22: 숫자·라벨을 각 칸의 가운데(cx)에 함께 정렬 — 예전엔 칸 왼쪽(sx)에 붙어 라벨 대비 왼쪽으로 치우쳤다
      var cx = sx + widths[i] / 2;
      paintText(ctx, String(s.n), cx, y + 26 * 0.82, Object.assign({ align: 'center' }, nOpt));
      setFont(ctx, { weight: 600, size: 8, serif: false });
      paintTracked(ctx, s.l, cx - labelWs[i] / 2, y + 26 + 4 + 8 * 0.85, ltr, MUTED);
      sx += widths[i] + gaps;
    });
  }

  /* ------------------------------------------------------------------------
     10. 페이지 → 캔버스 → JPEG → PDF 바이너리
     ------------------------------------------------------------------------ */
  async function renderPage(ctx, pg, env, imgs, tiles) {
    switch (pg.kind) {
      case 'cover': return renderCover(ctx, env, imgs);
      case 'overview': return renderOverview(ctx, pg, env, imgs, tiles);
      case 'opener': return renderOpener(ctx, pg, env, imgs);
      case 'gallery': return renderGallery(ctx, pg, env, imgs);
      case 'cont': return renderCont(ctx, pg, env, imgs);
      case 'closing': return renderClosing(ctx, env, imgs);
      default: return undefined;
    }
  }

  function pdfTextString(s) {
    var str = String(s == null ? '' : s), hex = 'FEFF';
    for (var i = 0; i < str.length; i += 1) hex += str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
    return '<' + hex + '>';
  }
  function pdfDate(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return "D:" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  /** 초경량 JPEG→PDF 바이너리 빌더 — 페이지마다 DCTDecode JPEG 1장을 꽉 채운다 */
  function buildPdf(jpegs, opts) {
    opts = opts || {};
    var pw = opts.width || PW, ph = opts.height || PH;
    var enc = new TextEncoder();
    var parts = [], length = 0;
    var push = function (x) { var b = (x instanceof Uint8Array) ? x : enc.encode(String(x)); parts.push(b); length += b.length; };
    var N = jpegs.length, totalObjs = 3 + N * 3;
    var offsets = new Array(totalObjs + 1).fill(0);
    push('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    var begin = function (num) { offsets[num] = length; push(num + ' 0 obj\n'); };
    var end = function () { push('\nendobj\n'); };
    begin(1); push('<< /Type /Catalog /Pages 2 0 R >>'); end();
    begin(2); push('<< /Type /Pages /Kids [' + jpegs.map(function (_, i) { return (4 + i * 3) + ' 0 R'; }).join(' ') + '] /Count ' + N + ' >>'); end();
    begin(3); push('<< /Title ' + pdfTextString(opts.title || 'Voyage Journal') + ' /Producer (Voyage Journal) /Creator (Voyage Journal) /CreationDate (' + pdfDate(new Date()) + ') >>'); end();
    for (var i = 0; i < N; i += 1) {
      var pObj = 4 + i * 3, cObj = 5 + i * 3, iObj = 6 + i * 3;
      var pg = jpegs[i];
      var content = 'q\n' + pw + ' 0 0 ' + ph + ' 0 0 cm\n/Im0 Do\nQ\n';
      begin(pObj);
      push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + iObj + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' + cObj + ' 0 R >>');
      end();
      begin(cObj);
      push('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
      end();
      begin(iObj);
      push('<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.bytes.length + ' >>\nstream\n');
      push(pg.bytes);
      push('\nendstream');
      end();
    }
    var xrefPos = length;
    var xref = 'xref\n0 ' + (totalObjs + 1) + '\n0000000000 65535 f \n';
    for (var n = 1; n <= totalObjs; n += 1) xref += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    push(xref);
    push('trailer\n<< /Size ' + (totalObjs + 1) + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');
    var out = new Uint8Array(length), off = 0;
    for (var k = 0; k < parts.length; k += 1) { out.set(parts[k], off); off += parts[k].length; }
    return out;
  }

  /* ------------------------------------------------------------------------
     11. 사진 읽기 — 한 쪽씩 읽고 바로 놓아 준다
     ------------------------------------------------------------------------ */
  /* v22: 사진 읽기 — iOS Safari 에서 연속 디코딩 중 createImageBitmap 이 실패하거나 빈/0px 비트맵을 무음으로 돌려주는 경우를 막는다
     1) createImageBitmap → 24×24 프로브로 실제 픽셀이 칠해지는지 확인(빈 비트맵이면 버리고) → new Image()(objectURL + decode()) 폴백
     2) 실패하면 잠깐 대기 후 1회 재시도
     3) blobs 저장소에서 못 읽으면 화면의 objectURL(V.photo.ensureUrl/src) · thumbUrl · url 폴백
     4) 그래도 실패할 때만 drawPhoto 가 '사진을 불러오지 못했어요' 안내 상자를 그린다 (무음 빈 박스 금지) */
  function imageFromUrl(url, cors) {
    return new Promise(function (resolve) {
      if (!url) { resolve(null); return; }
      var img = new Image(), done = false;
      if (cors) img.crossOrigin = 'anonymous';
      var timer = setTimeout(function () { fin(null); }, 15000);
      function fin(v) { if (!done) { done = true; clearTimeout(timer); resolve(v); } }
      function ok() {
        var w = img.naturalWidth || img.width || 0, h = img.naturalHeight || img.height || 0;
        if (!(w > 0 && h > 0)) { fin(null); return; }
        var res = { source: img, w: w, h: h, release: function () { try { img.src = ''; } catch (e) {} } };
        // 실제로 그려지는지 확인 — 투명 placeholder(PLACEHOLDER svg)나 못 그리는 그림은 버린다
        if (probeDrawable(res)) fin(res);
        else { try { img.src = ''; } catch (e) {} fin(null); }
      }
      img.onload = function () {
        // decode() 로 실제 디코딩 완료까지 확인 — iOS Safari 는 onload 직후 그리면 간헐적으로 빈 그림이 나올 수 있다
        if (typeof img.decode === 'function') {
          try { img.decode().then(ok, function () { ok(); }); } catch (e) { ok(); }
        } else ok();
      };
      img.onerror = function () { fin(null); };
      try { img.src = url; } catch (e) { fin(null); }
    });
  }
  async function decodeUrl(url, cors) {
    var r = await imageFromUrl(url, cors);
    if (!r) return null;
    return r;
  }
  async function decodeBlob(blob) {
    if (!blob || !blob.size) return null;
    if (typeof window.createImageBitmap === 'function') {
      var bmp = null;
      try {
        bmp = await window.createImageBitmap(blob);
        if (bmp && bmp.width > 0 && bmp.height > 0) {
          var cand = { source: bmp, w: bmp.width, h: bmp.height, release: function () { try { bmp.close(); } catch (e) {} } };
          // 24×24 프로브: 픽셀이 하나도 안 칠해지면 iOS Safari 의 빈 비트맵 → 닫고 Image() 폴백으로 간다
          if (probeDrawable(cand)) return cand;
          if (V.photo && V.photo.diag) V.photo.diag('pdf-bmp-blank', '', 'createImageBitmap blank ' + bmp.width + 'x' + bmp.height);
        } else if (V.photo && V.photo.diag) {
          V.photo.diag('pdf-bmp-zero', '', 'createImageBitmap ' + (bmp ? bmp.width + 'x' + bmp.height : 'null'));
        }
      } catch (e) {
        if (V.photo && V.photo.diag) V.photo.diag('pdf-bmp-fail', '', e && e.message);
      }
      if (bmp) { try { bmp.close(); } catch (e) {} }
    }
    // 1) new Image() + objectURL + decode() 폴백
    var url = '';
    try { url = URL.createObjectURL(blob); } catch (e) { return null; }
    var r = await imageFromUrl(url, false);
    if (r) {
      var rel = r.release;
      r.release = function () { try { URL.revokeObjectURL(url); } catch (e) {} rel(); };
      return r;
    }
    try { URL.revokeObjectURL(url); } catch (e) {}
    return null;
  }
  async function loadPhotoOnce(p) {
    if (!p) return null;
    // 1) 로컬 사진 — 원본은 blobs 저장소(immutable)
    if (V.photo && V.photo.isLocal && V.photo.isLocal(p)) {
      var blob = null;
      try { if (V.photo.blobOf) blob = await V.photo.blobOf(p.id); } catch (e) {}
      if (!blob && p.blob) blob = p.blob;
      if (blob && blob.size) {
        var rb = await decodeBlob(blob);
        if (rb) return rb;
      }
      // 3) 진짜 blobs 저장소에서 못 읽을 때 — 화면이 들고 있는 objectURL → thumbUrl → url
      var ou = '';
      try {
        if (V.photo.ensureUrl) ou = await V.photo.ensureUrl(p.id);
        else if (V.photo.src) ou = V.photo.src(p);
      } catch (e) {}
      if (ou && ou !== V.photo.PLACEHOLDER && ou.indexOf('data:image/svg') !== 0) {
        var ro = await decodeUrl(ou, false);
        if (ro) return ro;
      }
      if (p.thumbUrl) { var rt = await decodeUrl(p.thumbUrl, false); if (rt) return rt; }
      if (p.url) { var rl = await decodeUrl(p.url, false); if (rl) return rl; }
      return null;
    }
    // 2) 구글 포토 — Worker /thumb(900) → 직통
    if (p.gp || p.src === 'gphotos') {
      if (V.gp && V.gp.thumbUrl) {
        var purl = V.gp.thumbUrl(p, 900);
        if (purl) {
          try {
            var res = await fetch(purl, { mode: 'cors', credentials: 'omit' });
            if (res && res.ok) { var b = await res.blob(); if (b && b.size) { var rr = await decodeBlob(b); if (rr) return rr; } }
          } catch (e) {}
        }
      }
      var direct = p.url || (p.gp ? String(p.gp) + '=w1600' : '');
      if (direct) { var dr = await decodeUrl(direct, true); if (dr) return dr; }
      if (p.thumbUrl) { var tr = await decodeUrl(p.thumbUrl, true); if (tr) return tr; }
      return null;
    }
    if (p.url) return await decodeUrl(p.url, false);
    if (p.thumbUrl) return await decodeUrl(p.thumbUrl, false);
    return null;
  }
  async function loadPhoto(p) {
    if (!p) return null;
    try {
      var r = await loadPhotoOnce(p);
      if (r) return r;
      // 2) 1회 재시도 — 잠깐 대기 후 다시 읽는다 (iOS Safari 연속 디코딩 중 일시 실패 대비)
      await new Promise(function (resolve) { setTimeout(resolve, 180); });
      r = await loadPhotoOnce(p);
      if (r) return r;
      if (V.photo && V.photo.diag) V.photo.diag('pdf-photo-fail', p && p.id, 'retry exhausted');
    } catch (e) {
      if (V.photo && V.photo.diag) V.photo.diag('pdf-photo-fail', p && p.id, e && e.message);
    }
    return null;
  }
  function releaseImgs(map) {
    map.forEach(function (im) { if (im && im.release) { try { im.release(); } catch (e) {} } });
    map.clear();
  }
  function blobToArrayBuffer(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); }; fr.onerror = function () { reject(fr.error); };
      fr.readAsArrayBuffer(blob);
    });
  }
  function canvasJpeg(canvas, q) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (b) {
          if (!b) { reject(new Error('JPEG 인코딩 실패')); return; }
          blobToArrayBuffer(b).then(function (ab) { resolve(new Uint8Array(ab)); }, reject);
        }, 'image/jpeg', q);
      } else {
        try {
          var d = String(canvas.toDataURL('image/jpeg', q)).split(',')[1];
          var bin = atob(d), u8 = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i += 1) u8[i] = bin.charCodeAt(i);
          resolve(u8);
        } catch (e) { reject(e); }
      }
    });
  }
  async function renderAll(env, canvas, progress, job) {
    var jpegs = [], tiles = { cache: new Map(), dead: false };
    var ctx = canvas.getContext('2d');
    for (var i = 0; i < env.pages.length; i += 1) {
      if (job.cancelled) { var ce = new Error('cancelled'); ce.cancelled = true; throw ce; }
      var pg = env.pages[i];
      progress(i, env.pages.length, pg);
      var ids = neededIds(pg, env), imgs = new Map();
      for (var k = 0; k < ids.length; k += 1) {
        var p = env.photos.get(ids[k]);
        if (p) imgs.set(p.id, await loadPhoto(p));
      }
      if (job.cancelled) { releaseImgs(imgs); var ce2 = new Error('cancelled'); ce2.cancelled = true; throw ce2; }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      try { ctx.filter = 'none'; } catch (e) {}
      ctx.clearRect(0, 0, CW, CH);
      ctx.restore();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      drawPaper(ctx);
      try {
        await renderPage(ctx, pg, env, imgs, tiles);
      } catch (e) {
        // 한 쪽에서 오류가 나도 빈 쪽 대신 안내가 있는 쪽으로 대체 (전체 실패 방지)
        console.warn('[pdf] page failed', i, e);
        drawPaper(ctx); drawFoot(ctx, 'VOYAGE JOURNAL', 'PAGE ' + pad2(i + 1), 16, 16, 12);
        dashedBox(ctx, 16, 40, PW - 32, 120, '이 쪽을 그리지 못했어요');
      }
      releaseImgs(imgs);
      jpegs.push({ bytes: await canvasJpeg(canvas, JPEG_Q), w: CW, h: CH });
      // 캔버스를 비워 두고 화면에 제어권을 돌려준다
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, CW, CH);
      await new Promise(function (r) { setTimeout(r, 0); });
    }
    return jpegs;
  }

  /* ------------------------------------------------------------------------
     12. 글꼴 로드 · 진행 모달 · 저장/공유
     ------------------------------------------------------------------------ */
  var fontsReady = null;
  function ensureFonts() {
    if (fontsReady) return fontsReady;
    fontsReady = (async function () {
      try {
        if (document.fonts && document.fonts.load) {
          var sample = '가나다라마바사 ABC abc 0123456789 外滩 ';
          var list = ['600 24px "Cormorant Garamond"', '500 24px "Cormorant Garamond"', 'italic 500 24px "Cormorant Garamond"',
            '700 24px "Cormorant Garamond"', '400 18px "Gowun Batang"', '700 18px "Gowun Batang"', '600 18px "Gowun Batang"'];
          await Promise.all(list.map(function (f) { return document.fonts.load(f, sample).catch(function () {}); }));
        }
        if (document.fonts && document.fonts.ready) await document.fonts.ready.catch(function () {});
      } catch (e) {}
    })();
    return fontsReady;
  }
  function $(id) { return document.getElementById(id); }
  function modalEls() {
    return { modal: $('pdfModal'), spin: $('pdfSpin'), title: $('pdfTitle'), sub: $('pdfSub'), bar: $('pdfBar'), actions: $('pdfActions'), share: $('pdfShare'), close: $('pdfClose'), cancel: $('pdfCancel') };
  }
  var job = null, lastBlob = null, lastFile = null, lastMeta = null;
  var modalBound = false;
  function bindModal() {
    if (modalBound) return;
    var m = modalEls(); if (!m.modal) return;
    modalBound = true;
    if (m.cancel) m.cancel.addEventListener('click', function () {
      if (job && !job.done) { job.cancelled = true; if (m.title) m.title.textContent = '취소하는 중…'; }
    });
    if (m.close) m.close.addEventListener('click', closeModal);
    if (m.share) m.share.addEventListener('click', function () {
      if (!lastFile) return;
      if (canShareFiles(lastFile)) shareFile(lastFile).then(function (r) {
        if (r === 'shared' || r === 'aborted') closeModal();
      });
      else downloadFile(lastFile);
    });
    m.modal.addEventListener('click', function (e) { if (e.target === m.modal && (!job || job.done)) closeModal(); });
  }
  function closeModal() {
    var m = modalEls(); if (m.modal) m.modal.hidden = true;
    if (job) job.done = true;
  }
  function canShareFiles(file) {
    try { return !!(navigator.canShare && navigator.share && file && navigator.canShare({ files: [file] })); }
    catch (e) { return false; }
  }
  function downloadFile(file) {
    var url = URL.createObjectURL(file);
    var a = document.createElement('a');
    a.href = url; a.download = file.name || 'voyage.pdf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
  }
  function shareFile(file) {
    // v22: title·text 를 함께 넘기면 iOS 공유 시트가 제목을 '텍스트.txt' 파일로 같이 저장한다 → files 만 넘긴다
    return navigator.share({ files: [file] }).then(function () {
      try { V.toast('PDF를 공유했어요'); } catch (e) {}
      return 'shared';
    }, function (err) {
      if (err && err.name === 'AbortError') return 'aborted';
      try { V.toast('공유 창을 열지 못했어요 — 버튼을 한 번 더 눌러 주세요'); } catch (e) {}
      return 'failed';
    });
  }
  function fmtBytes(n) {
    if (n >= 1048576) return (n / 1048576).toFixed(1) + 'MB';
    if (n >= 1024) return Math.round(n / 1024) + 'KB';
    return n + 'B';
  }
  function slugify(title) {
    var s = String(title || '').trim().replace(/[^\w가-힣]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return s || 'journal';
  }
  function showDone(mode, meta, canShare) {
    var m = modalEls(); if (!m.modal) return;
    m.modal.hidden = false;
    var card = m.modal.querySelector('.pdf-card'); if (card) card.classList.add('is-done');
    if (m.spin) m.spin.style.display = 'none';
    if (m.title) m.title.textContent = mode === 'download' ? 'PDF를 저장했어요' : 'PDF가 준비됐어요';
    if (m.sub) m.sub.textContent = meta.pages + '쪽 · ' + fmtBytes(meta.size) + (mode === 'download' ? ' · ' + meta.name : '');
    if (m.bar) m.bar.style.width = '100%';
    if (m.actions) m.actions.hidden = false;
    if (m.share) { m.share.hidden = false; m.share.textContent = canShare ? 'PDF 저장 · 공유' : 'PDF 다시 저장'; }
    if (m.cancel) m.cancel.hidden = true;
  }
  function showProgress(m, text, sub, pct) {
    if (!m.modal) return;
    var card = m.modal.querySelector('.pdf-card'); if (card) card.classList.remove('is-done');
    if (m.spin) m.spin.style.display = '';
    if (m.title) m.title.textContent = text;
    if (m.sub) m.sub.textContent = sub || '';
    if (m.bar) m.bar.style.width = (pct || 0) + '%';
    if (m.actions) m.actions.hidden = true;
    if (m.cancel) { m.cancel.hidden = false; m.cancel.textContent = '취소'; }
  }

  /**
   * 세로형 PDF 내보내기 — 상태 객체(state)를 받아 바로 PDF 파일을 만든다.
   * opts.mode = 'download' 이면 공유 시트 없이 바로 다운로드(테스트·데스크톱용).
   */
  async function exportVertical(state, opts) {
    opts = opts || {};
    if (job && !job.done && job.promise) return job.promise;
    if (!state || !state.trip) return null;
    bindModal();
    var m = modalEls();
    var j = job = { cancelled: false, done: false };
    if (m.modal) {
      m.modal.hidden = false;
      showProgress(m, 'PDF 만드는 중…', '준비 중…', 0);
    }
    j.promise = (async function () {
      try {
        var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
        await ensureFonts();
        var env = makeEnv(state);
        var total = env.pages.length;
        if (!total) throw new Error('그릴 페이지가 없어요');
        var canvas = document.createElement('canvas'); canvas.width = CW; canvas.height = CH;
        var jpegs = await renderAll(env, canvas, function (i, n) {
          if (m.title && m.title.textContent !== '취소하는 중…') m.title.textContent = 'PDF 만드는 중…';
          if (m.sub) m.sub.textContent = (i + 1) + ' / ' + n + ' 페이지';
          if (m.bar) m.bar.style.width = Math.round((i / n) * 100) + '%';
        }, j);
        if (m.bar) m.bar.style.width = '100%';
        var bytes = buildPdf(jpegs, { width: PW, height: PH, title: env.trip.title || 'Voyage Journal' });
        var blob = new Blob([bytes], { type: 'application/pdf' });
        var name = 'voyage-' + slugify(env.trip.title) + '.pdf';
        var file;
        try { file = new File([blob], name, { type: 'application/pdf' }); } catch (e) { file = blob; file.name = name; }
        lastBlob = blob; lastFile = file;
        lastMeta = {
          title: env.trip.title || 'Voyage Journal', name: name, pages: total, size: blob.size, bytes: bytes.length,
          ms: Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - t0)
        };
        // 캔버스 메모리 정리
        try { canvas.width = 0; canvas.height = 0; } catch (e) {}
        j.done = true;
        var canShare = canShareFiles(file);
        var active = !!(navigator.userActivation && navigator.userActivation.isActive);
        var mode = 'download';
        if (opts.mode === 'download' || !canShare) {
          if (!opts.noDownload) downloadFile(file);
          mode = 'download';
        } else if (active) {
          var r = await shareFile(file);
          if (r === 'shared' || r === 'aborted') { closeModal(); return lastMeta; }
          mode = 'share';
        } else {
          mode = 'share';
        }
        showDone(mode, lastMeta, canShare);
        return lastMeta;
      } catch (err) {
        if (err && err.cancelled) {
          closeModal();
          try { if (V.toast) V.toast('PDF 만들기를 취소했어요'); } catch (e) {}
          return null;
        }
        console.warn('[pdf] failed', err);
        if (m.title) m.title.textContent = 'PDF를 만들지 못했어요';
        if (m.sub) m.sub.textContent = (err && err.message) ? String(err.message).slice(0, 90) : '';
        if (m.spin) m.spin.style.display = 'none';
        if (m.bar) m.bar.style.width = '0%';
        if (m.actions) m.actions.hidden = false;
        if (m.share) m.share.hidden = true;
        if (m.cancel) m.cancel.hidden = false; if (m.cancel) m.cancel.textContent = '닫기';
        return null;
      }
    })();
    return j.promise;
  }

  V.pdf = {
    exportVertical: exportVertical,
    buildPages: function (state) { return makeEnv(state).pages; },
    buildPdf: buildPdf,
    renderAll: renderAll,
    makeEnv: makeEnv,
    loadPhoto: loadPhoto,
    _dim: { PW: PW, PH: PH, SCALE: SCALE, CW: CW, CH: CH },
    last: function () { return lastMeta; }
  };
})(window.Voyage = window.Voyage || {});
