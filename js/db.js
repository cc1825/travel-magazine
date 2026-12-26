/* ==========================================================================
   Voyage · 저장소(IndexedDB) + 공통 유틸
   - 여행(trips) · 사진(photos) 두 저장소. 사진 바이너리는 blob 으로만, 구글 포토는 메타·URL 만.
   ========================================================================== */
(function (V) {
  'use strict';

  /* ---------- IndexedDB ---------- */
  const DB_NAME = 'voyage-travel-magazine';
  const DB_VER = 1;
  let db = null;

  function open() {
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
