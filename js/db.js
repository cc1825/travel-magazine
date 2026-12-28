/* ==========================================================================
   Voyage · 저장소(IndexedDB) + 공통 유틸
   - trips   : 여행 메타·날짜·사진 ID 목록 (JSON)
   - photos  : 사진 메타데이터만 (JSON — id·tripId·date·caption·place·removed·url…)
   - blobs   : 로컬 사진 원본 바이트 { id, blob } — 한 번 쓰고 절대 다시 쓰지 않는다(immutable)
     원본 Blob 을 메타 레코드에 넣고 나중에 덮어쓰면 iOS Safari(WebKit)에서 백킹 스토어가 깨지거나
     objectURL 이 무효화되므로, 메타 수정이 원본 바이트를 건드리지 않게 저장소를 나눠 둔다.
   ========================================================================== */
(function (V) {
  'use strict';

  /* ---------- IndexedDB ---------- */
  const DB_NAME = 'voyage-travel-magazine';
  const DB_VER = 2;
  let db = null;

  /** v1 → v2 마이그레이션: photos 레코드 안에 있던 .blob 을 blobs 저장소로 옮기고 메타에서 지운다 (한 트랜잭션 · 유실 없음) */
  function migrateLegacyBlobs(photosStore, blobsStore) {
    const cur = photosStore.openCursor();
    cur.onsuccess = function () {
      const c = cur.result;
      if (!c) return;
      const rec = c.value;
      if (rec && Object.prototype.hasOwnProperty.call(rec, 'blob')) {
        const b = rec.blob;
        let ok = false;
        if (b && typeof b === 'object' && typeof b.size === 'number' && b.size > 0) {
          try { blobsStore.put({ id: rec.id, blob: b }); ok = true; } catch (e) { ok = false; }
        }
        // 원본을 blobs 저장소에 안전하게 넣은 뒤에만 메타에서 blob 을 지운다 (실패하면 blob 을 남겨 둔다)
        if (ok || !b) { delete rec.blob; c.update(rec); }
      }
      c.continue();
    };
    cur.onerror = function () {};
  }

  function open() {
    return new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function (ev) {
        const d = req.result;
        const t = req.transaction;
        if (!d.objectStoreNames.contains('trips')) d.createObjectStore('trips', { keyPath: 'id' });
        let photos;
        if (!d.objectStoreNames.contains('photos')) {
          photos = d.createObjectStore('photos', { keyPath: 'id' });
          photos.createIndex('tripId', 'tripId', { unique: false });
        } else {
          photos = t.objectStore('photos');
        }
        let blobs;
        if (!d.objectStoreNames.contains('blobs')) blobs = d.createObjectStore('blobs', { keyPath: 'id' });
        else blobs = t.objectStore('blobs');
        if ((ev && ev.oldVersion ? ev.oldVersion : 0) < 2) migrateLegacyBlobs(photos, blobs);
      };
      req.onsuccess = function () { db = req.result; resolve(db); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('db blocked')); };
    });
  }

  function tx(store, mode, fn) {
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

  const dbApi = {
    open: open,
    get: function (store, key) { return tx(store, 'readonly', function (os) { return os.get(key); }); },
    /** 한 트랜잭션으로 여러 키를 읽는다 — getMany('blobs', ids) 처럼 */
    getMany: function (store, keys) {
      return new Promise(function (resolve, reject) {
        if (!db) { reject(new Error('no db')); return; }
        if (!keys || !keys.length) { resolve([]); return; }
        const t = db.transaction(store, 'readonly');
        const os = t.objectStore(store);
        const out = new Array(keys.length);
        keys.forEach(function (k, i) {
          const r = os.get(k);
          r.onsuccess = function () { out[i] = r.result || null; };
        });
        t.oncomplete = function () { resolve(out); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('aborted')); };
      });
    },
    put: function (store, val) { return tx(store, 'readwrite', function (os) { return os.put(val); }); },
    del: function (store, key) { return tx(store, 'readwrite', function (os) { return os.delete(key); }); },
    all: function (store) { return tx(store, 'readonly', function (os) { return os.getAll(); }); },
    byTrip: function (tripId) {
      return tx('photos', 'readonly', function (os) { return os.index('tripId').getAll(tripId); });
    },
    putMany: function (store, items) {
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
    },
    /**
     * 로컬 사진 1장 저장 — 원본은 blobs 에 한 번만, 메타는 blob 없이 photos 에 (같은 트랜잭션).
     * meta 에 blob 속성이 있으면 지우고 저장한다.
     */
    putPhotoWithBlob: function (meta, blob) {
      return new Promise(function (resolve, reject) {
        if (!db) { reject(new Error('no db')); return; }
        const t = db.transaction(['blobs', 'photos'], 'readwrite');
        const m = Object.assign({}, meta);
        delete m.blob;
        if (blob && blob.size > 0) t.objectStore('blobs').put({ id: m.id, blob: blob });
        t.objectStore('photos').put(m);
        t.oncomplete = function () { resolve(); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('aborted')); };
      });
    }
  };

  /* ---------- 작은 유틸 ---------- */
  const WD_EN = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const WD_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const MON_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  const u = {
    $: function (s, r) { return (r || document).querySelector(s); },
    pad2: function (n) { return String(n).padStart(2, '0'); },
    uid: function (prefix) {
      return (prefix || 'p') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    },
    esc: function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    parseDateStr: function (s) {
      const p = String(s || '').split('-').map(Number);
      return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
    },
    localDateStr: function (dt) {
      return dt.getFullYear() + '-' + u.pad2(dt.getMonth() + 1) + '-' + u.pad2(dt.getDate());
    },
    fullDate: function (d) { return d.getFullYear() + '.' + u.pad2(d.getMonth() + 1) + '.' + u.pad2(d.getDate()); },
    dateEditorial: function (s) {
      const d = u.parseDateStr(s); if (isNaN(d.getTime())) return '';
      return WD_EN[d.getDay()] + ' · ' + u.pad2(d.getDate()) + ' ' + MON_EN[d.getMonth()] + ' ' + d.getFullYear();
    },
    dateShort: function (s) {
      const d = u.parseDateStr(s); if (isNaN(d.getTime())) return '';
      return u.pad2(d.getMonth() + 1) + '.' + u.pad2(d.getDate()) + ' ' + WD_SHORT[d.getDay()];
    },
    computePeriod: function (days) {
      if (!days || !days.length) return '';
      const ds = days.map(function (d) { return u.parseDateStr(d.date); }).sort(function (a, b) { return a - b; });
      const a = ds[0], b = ds[ds.length - 1];
      if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()) return u.fullDate(a);
      if (a.getFullYear() === b.getFullYear()) return u.fullDate(a) + ' — ' + u.pad2(b.getMonth() + 1) + '.' + u.pad2(b.getDate());
      return u.fullDate(a) + ' — ' + u.fullDate(b);
    },
    chunk: function (arr, size) {
      const out = [];
      for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
      return out;
    },
    wait: function (ms) {
      return new Promise(function (resolve) { window.setTimeout(resolve, ms); });
    },
    nextFrame: function () {
      return new Promise(function (resolve) {
        if (window.requestAnimationFrame) window.requestAnimationFrame(function () { setTimeout(resolve, 0); });
        else setTimeout(resolve, 0);
      });
    },
    readLS: function (key, fallback) {
      try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
    },
    writeLS: function (key, val) {
      try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    }
  };

  V.db = dbApi;
  V.u = u;
})(window.Voyage = window.Voyage || {});
