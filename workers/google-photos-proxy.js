/* ==========================================================================
   Voyage · 여행 매거진 — Google Photos 공유 앨범 프록시 (무료 Cloudflare Worker)
   --------------------------------------------------------------------------
   왜 필요한가요?
   · 《Voyage》는 정적 웹앱(서버 0원)이라 구글 포토 앨범 페이지를 브라우저에서
     직접 읽을 수 없어요(CORS 차단). 이 Worker가 대신 읽어서 JSON으로 넘겨줘요.
   · 구글 포토 사진(lh3.googleusercontent.com)은 CORS 헤더가 없어서 <canvas>로
     dHash·선명도를 계산하면 캔버스가 오염(tainted)돼요. /thumb 이 썸네일만
     대신 받아 CORS 헤더를 붙여 주면 무료 1단계 자동 선별이 그대로 동작해요.

   엔드포인트 (모두 GET · Access-Control-Allow-Origin: *)
   · GET /album?url=<photos.app.goo.gl/… 또는 photos.google.com/share/… 링크>
       → { title, count, images: [{ url, width, height, createdTimestamp }], nextToken }
   · GET /album?cursor=<직전 응답의 nextToken>
       → 다음 페이지 { title, count, images, nextToken } (nextToken=null 이면 끝)
   · GET /thumb?url=<lh3.googleusercontent.com/pw/…>&w=400
       → 썸네일 이미지(=w400) + CORS 헤더 (원본 대용량 프록시 아님, 최대 w800)
   · GET /  → { ok: true } 상태 확인

   개인정보: Worker는 아무것도 저장하지 않아요. 앨범 링크·사진 주소는 요청마다
   구글에 그대로 전달될 뿐이고, 로그·DB·파일 어디에도 남기지 않아요.
   ========================================================================== */

const ALLOWED_ALBUM_HOSTS = ['photos.app.goo.gl', 'photos.google.com'];
const IMAGE_HOST = 'lh3.googleusercontent.com';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const LANG = 'ko-KR,ko;q=0.9,en;q=0.8';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS)
  });
}
function fail(message, status) { return json({ error: message }, status || 400); }

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); });
}

/* ---- base64url (커서 토큰: 앨범 id·key·다음 페이지 토큰을 앱에만 쥐여 준다) ---- */
function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  let b64 = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 ? 4 - (b64.length % 4) : 0;
  for (let i = 0; i < pad; i += 1) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* ---- 구글 포토 공유 페이지 HTML 안의 ds:1 데이터 읽기 ----
   data = [null, [사진 항목…], 다음 페이지 토큰, 앨범 메타데이터, null, 0]
   사진 항목 = [mediaKey, [url, width, height, …], createdTimestamp(ms), …]
   앨범 메타데이터[1] = 제목, [21] = 전체 사진 수 */
function parseAlbumHtml(html) {
  const out = { title: '', count: 0, items: [], nextToken: null };
  const at = html.indexOf("key: 'ds:1'");
  if (at < 0) return out;
  const dataAt = html.indexOf('data:', at);
  const endAt = html.indexOf(', sideChannel:', dataAt);
  if (dataAt < 0 || endAt < 0 || endAt - dataAt > 4000000) return out;
  let chunk = html.slice(dataAt + 5, endAt).trim();
  if (chunk.charAt(chunk.length - 1) === ',') chunk = chunk.slice(0, -1);
  let d;
  try { d = JSON.parse(chunk); } catch (e) { return out; }
  if (!Array.isArray(d)) return out;
  if (Array.isArray(d[1])) out.items = d[1];
  if (typeof d[2] === 'string' && d[2]) out.nextToken = d[2];
  const meta = d[3];
  if (Array.isArray(meta)) {
    if (typeof meta[1] === 'string') out.title = meta[1];
    if (typeof meta[21] === 'number') out.count = meta[21];
  }
  return out;
}

function toImages(items) {
  const out = [];
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    if (!Array.isArray(it)) continue;
    const media = it[1];
    if (!Array.isArray(media)) continue;
    const src = typeof media[0] === 'string' ? media[0] : '';
    if (src.indexOf('https://' + IMAGE_HOST + '/pw/') !== 0) continue;
    const width = typeof media[1] === 'number' ? media[1] : 0;
    const height = typeof media[2] === 'number' ? media[2] : 0;
    const ts = typeof it[2] === 'number' ? it[2] : 0;
    out.push({ url: src, width: width, height: height, createdTimestamp: ts });
  }
  return out;
}

/* ---- 다음 페이지: 구글 포토 내부 batchexecute(snAcKc) 에 이어받기 토큰을 POST ---- */
async function fetchPage(albumId, key, token) {
  const inner = JSON.stringify([albumId, token || null, null, key]);
  const freq = JSON.stringify([[['snAcKc', inner, null, '1']]]);
  const res = await fetch('https://photos.google.com/_/PhotosUi/data/batchexecute?rpcids=snAcKc&rt=c', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'User-Agent': UA,
      'Accept-Language': LANG
    },
    body: 'f.req=' + encodeURIComponent(freq)
  });
  if (!res.ok) throw new Error('google photos page ' + res.status);
  const text = await res.text();
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line.indexOf('[["wrb.fr"') !== 0) continue;
    let outer;
    try { outer = JSON.parse(line); } catch (e) { continue; }
    if (!Array.isArray(outer)) continue;
    for (let j = 0; j < outer.length; j += 1) {
      const row = outer[j];
      if (row && row[0] === 'wrb.fr' && typeof row[2] === 'string') {
        let data = null;
        try { data = JSON.parse(row[2]); } catch (e) { data = null; }
        if (Array.isArray(data)) {
          return {
            items: Array.isArray(data[1]) ? data[1] : [],
            nextToken: typeof data[2] === 'string' && data[2] ? data[2] : null
          };
        }
      }
    }
  }
  return { items: [], nextToken: null };
}

async function handleAlbum(url) {
  const cursor = url.searchParams.get('cursor');
  if (cursor) {
    let c = null;
    try { c = JSON.parse(b64urlDecode(cursor)); } catch (e) { c = null; }
    if (!c || typeof c.a !== 'string' || typeof c.k !== 'string' || !c.t) return fail('cursor 가 올바르지 않아요', 400);
    const page = await fetchPage(c.a, c.k, c.t);
    const next = page.nextToken
      ? b64urlEncode(JSON.stringify({ a: c.a, k: c.k, t: page.nextToken, n: c.n || 0, ti: c.ti || '' }))
      : null;
    return json({ title: c.ti || '', count: c.n || 0, images: toImages(page.items), nextToken: next });
  }

  const raw = url.searchParams.get('url');
  if (!raw) return fail('url 파라미터가 필요해요 (예: /album?url=https%3A%2F%2Fphotos.app.goo.gl%2F…)', 400);
  const target = String(raw).trim();
  let u;
  try { u = new URL(target); } catch (e) { return fail('링크 형식이 올바르지 않아요', 400); }
  if (u.protocol !== 'https:') return fail('https 링크만 지원해요', 400);
  const host = u.hostname.toLowerCase();
  if (ALLOWED_ALBUM_HOSTS.indexOf(host) < 0) return fail('photos.app.goo.gl 또는 photos.google.com 공유 링크만 지원해요', 400);
  if (host === 'photos.google.com' && u.pathname.indexOf('/share/') !== 0) return fail('앨범 공유 링크(/share/…)만 지원해요', 400);

  const res = await fetch(target, {
    redirect: 'follow',
    headers: { 'User-Agent': UA, 'Accept-Language': LANG }
  });
  if (!res.ok) return fail('구글 포토 링크를 열지 못했어요 (' + res.status + ') — 링크가 공개 상태인지 확인해 주세요', 502);
  const finalUrl = res.url || target;
  const html = await res.text();

  let fu;
  try { fu = new URL(finalUrl); } catch (e) { return fail('앨범 주소를 읽지 못했어요', 502); }
  const am = /^\/share\/([A-Za-z0-9_\-]+)/.exec(fu.pathname);
  const albumId = am ? am[1] : '';
  const key = fu.searchParams.get('key') || '';
  if (!albumId) return fail('공유 앨범 주소가 아니에요 — 앨범 링크를 다시 복사해 주세요', 400);

  const meta = parseAlbumHtml(html);
  let title = meta.title || '';
  let count = meta.count || 0;
  let items = meta.items || [];
  let nextToken = meta.nextToken || null;

  if (!items.length && key) {
    // 구글 페이지 구조가 바뀐 경우를 위한 대체 경로: 첫 페이지도 batchexecute 로
    const page = await fetchPage(albumId, key, null);
    items = page.items || [];
    nextToken = page.nextToken || null;
  }
  if (!title) {
    const tm = /<title>([^<]*)<\/title>/.exec(html);
    title = tm ? decodeHtml(tm[1]).replace(/\s*[-–]\s*Google Photos\s*$/i, '').trim() : '';
  }
  if (!items.length) return fail('앨범에서 사진을 찾지 못했어요 — 비공개이거나 빈 앨범이에요', 404);
  if (!count) count = items.length;

  const next = nextToken
    ? b64urlEncode(JSON.stringify({ a: albumId, k: key, t: nextToken, n: count, ti: title }))
    : null;
  return json({ title: title, count: count, images: toImages(items), nextToken: next });
}

async function handleThumb(url) {
  const raw = url.searchParams.get('url');
  if (!raw) return fail('url 파라미터가 필요해요', 400);
  let u;
  try { u = new URL(String(raw).trim()); } catch (e) { return fail('이미지 URL 형식이 올바르지 않아요', 400); }
  if (u.protocol !== 'https:' || u.hostname.toLowerCase() !== IMAGE_HOST || u.pathname.indexOf('/pw/') !== 0) {
    return fail('lh3.googleusercontent.com/pw/… 이미지 URL만 지원해요', 400);
  }
  let w = parseInt(url.searchParams.get('w') || '400', 10);
  if (!isFinite(w)) w = 400;
  w = Math.max(120, Math.min(800, w)); // 썸네일만 — 원본 프록시 금지
  const base = u.origin + u.pathname;
  const target = base + '=w' + w;
  const cacheKey = new Request('https://voyage-gphotos.internal/thumb?u=' + encodeURIComponent(target), { method: 'GET' });
  const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
  if (cache) {
    try { const hit = await cache.match(cacheKey); if (hit) return hit; } catch (e) {}
  }
  const res = await fetch(target, {
    headers: { 'User-Agent': UA, 'Accept': 'image/avif,image/webp,image/jpeg,*/*;q=0.8' },
    cf: { cacheEverything: true, cacheTtl: 86400 }
  });
  if (!res.ok) return fail('썸네일을 불러오지 못했어요 (' + res.status + ')', 502);
  const body = await res.arrayBuffer();
  const out = new Response(body, {
    status: 200,
    headers: Object.assign({
      'Content-Type': res.headers.get('Content-Type') || 'image/jpeg',
      'Cache-Control': 'public, max-age=86400'
    }, CORS)
  });
  if (cache) { try { await cache.put(cacheKey, out.clone()); } catch (e) {} }
  return out;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET') return fail('GET 만 지원해요', 405);
    try {
      if (url.pathname === '/' || url.pathname === '/health') {
        return json({ ok: true, service: 'voyage-google-photos-proxy', endpoints: ['/album?url=…', '/album?cursor=…', '/thumb?url=…&w=400'] });
      }
      if (url.pathname === '/album') return await handleAlbum(url);
      if (url.pathname === '/thumb') return await handleThumb(url);
      return fail('찾을 수 없어요', 404);
    } catch (err) {
      return fail('Worker 오류: ' + (err && err.message ? err.message : String(err)), 500);
    }
  }
};
