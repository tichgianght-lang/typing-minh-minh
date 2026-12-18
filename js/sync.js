/* =========================================================
 * sync.js — Đồng bộ dữ liệu với KHO CHUNG khi mở bản web
 * (trang Claude riêng tư của gia đình). Mở bằng file trên máy
 * thì không có kho chung: ứng dụng chạy như cũ.
 *
 * Cách làm: dữ liệu luôn lưu trên máy trước (localStorage), rồi
 * gửi lên kho chung. Mất mạng thì giữ lại, có mạng gửi tiếp.
 *
 * Kho chung:
 *   profiles/{bé}                 tiến độ, cài đặt của từng bé
 *   sessions/{bé}_{tuần}_{máy}    các buổi học trong tuần do máy đó ghi
 *   family/main                   cài đặt chung, bài học riêng của bố mẹ
 * Mỗi máy chỉ ghi vào tài liệu buổi học của chính mình nên 3 laptop
 * học cùng lúc không đè dữ liệu của nhau.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const S = TM.Store;
  const HKEY = 'go10ngon-synced-v1';
  const META_FIELDS = ['name', 'avatar', 'color', 'dailyGoal', 'settings'];

  let db = null, dl = null;
  let mode = 'local';            // local | connecting | ok | offline | error | readonly
  let pulled = { profiles: false, sessions: false, family: false };
  let flushing = false, again = false, timer = null, retryMs = 15000, lastOk = 0;
  let remoteSessions = {};       // đường dẫn tài liệu -> { pid, list }
  let synced = {};
  let backend = 'none';
  const listeners = [];

  // ---------- tiện ích ----------
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + str.length; }
  function loadSynced() { try { return JSON.parse(localStorage.getItem(HKEY + ':' + backend) || '{}') || {}; } catch (e) { return {}; } }
  function saveSynced() { try { localStorage.setItem(HKEY + ':' + backend, JSON.stringify(synced)); } catch (e) { /* */ } }

  // ---------- Firebase (Firestore) ----------
  const CODE_KEY = 'go10ngon-family-code';
  function familyCode() { try { return localStorage.getItem(CODE_KEY) || ''; } catch (e) { return ''; } }
  function cleanCode(c) { return String(c || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, ''); }
  function hasFirebase() { return !!(window.FB_CONFIG && window.FB_CONFIG.apiKey && window.firebase && firebase.firestore); }
  let fbApp = null;
  async function fbInit() {
    if (!fbApp) {
      fbApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.FB_CONFIG);
      if (window.FB_EMULATOR) { firebase.auth().useEmulator('http://127.0.0.1:9099'); firebase.firestore().useEmulator('127.0.0.1', 8080); } // chỉ dùng khi thử nghiệm
    }
    if (!firebase.auth().currentUser) await firebase.auth().signInAnonymously();
    return firebase.firestore();
  }
  function withTimeout(pr, ms) {
    return Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej({ code: 'unavailable', message: 'timeout' }), ms))]);
  }
  function fbAdapter(fs, root) {
    const wrap = sn => ({ id: sn.id, exists: !!sn.exists, data: () => sn.data(), metadata: { fromCache: !!sn.metadata.fromCache } });
    const err = e => ({ code: (e && e.code === 'permission-denied') ? 'invalid_argument' : (e && e.code === 'resource-exhausted') ? 'quota_exceeded' : 'unavailable', message: e && e.message });
    return {
      doc: p => {
        const r = fs.doc(root + '/' + p);
        return {
          get: () => withTimeout(r.get({ source: 'server' }), 15000).then(wrap, e => { throw err(e); }),
          set: d => withTimeout(r.set(d), 20000).catch(e => { throw (e && e.code === 'unavailable' && !e.name ? e : err(e)); }),
          onSnapshot: (n, e) => r.onSnapshot({ includeMetadataChanges: true }, sn => n(wrap(sn)), x => e && e(err(x)))
        };
      },
      collection: c => {
        const r = fs.collection(root + '/' + c);
        return {
          onSnapshot: (n, e) => r.onSnapshot({ includeMetadataChanges: true }, sn => n({ docs: sn.docs.map(wrap), metadata: { fromCache: !!sn.metadata.fromCache } }), x => e && e(err(x)))
        };
      }
    };
  }
  /** Kiểm tra mã gia đình: trả về 'ok' (đã có kho), 'new' (kho trống), 'offline', 'bad' */
  async function checkCode(code) {
    code = cleanCode(code);
    if (code.length < 25) return 'bad';
    try {
      const fs = await withTimeout(fbInit(), 15000);
      const sn = await withTimeout(fs.doc('families/' + code + '/family/main').get({ source: 'server' }), 15000);
      return sn.exists ? 'ok' : 'new';
    } catch (e) { return (e && e.code === 'permission-denied') ? 'bad' : 'offline'; }
  }
  function setCode(code) {
    try { localStorage.setItem(CODE_KEY, cleanCode(code)); } catch (e) { /* */ }
    location.reload();
  }
  function clearCode() { try { localStorage.removeItem(CODE_KEY); } catch (e) { /* */ } location.reload(); }
  function parse(s, def) { try { return s ? JSON.parse(s) : def; } catch (e) { return def; } }
  function weekKey(t) {
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function setMode(m) { mode = m; listeners.forEach(f => { try { f(); } catch (e) { /* */ } }); }
  function notifyRemote() { if (TM.App && TM.App.remoteRefresh) TM.App.remoteRefresh(); }

  // Buổi học gửi lên kho: bỏ thống kê từng phím (đã cộng vào hồ sơ) cho gọn
  function slim(s) { const c = Object.assign({}, s); delete c.keyN; delete c.keyErr; delete c.errAtPos; return c; }

  // ---------- đóng dấu thời gian khi bố mẹ / bé đổi cài đặt ----------
  function metaOf(p) { const m = {}; META_FIELDS.forEach(k => { m[k] = p[k]; }); return m; }
  function famOf(d) { return { parent: { pin: d.parent.pin, passAcc: d.parent.passAcc }, custom: d.customLessons }; }
  function stamp() {
    const d = S.get();
    d.profiles.forEach(p => {
      const sig = hash(stable(metaOf(p)));
      if (p._metaSig === undefined) { p._metaSig = sig; p.metaAt = p.metaAt || 0; }
      else if (p._metaSig !== sig) { p._metaSig = sig; p.metaAt = Date.now(); }
    });
    const fs = hash(stable(famOf(d)));
    if (d._famSig === undefined) { d._famSig = fs; d.famAt = d.famAt || 0; }
    else if (d._famSig !== fs) { d._famSig = fs; d.famAt = Date.now(); }
  }

  // ---------- nội dung các tài liệu ----------
  function profileBody(p) {
    return {
      pid: p.id, metaAt: p.metaAt || 0, resetAt: p.resetAt || 0,
      meta: JSON.stringify(metaOf(p)),
      lessons: JSON.stringify(p.lessons), badges: JSON.stringify(p.badges), keyStats: JSON.stringify(p.keyStats)
    };
  }
  function familyBody(d) {
    const f = famOf(d);
    return { famAt: d.famAt || 0, parent: JSON.stringify(f.parent), custom: JSON.stringify(f.custom) };
  }
  function myChunks() {
    const out = {};
    S.get().profiles.forEach(p => {
      p.sessions.forEach(s => {
        if (s.dv !== S.DEV) return;
        const w = weekKey(s.t);
        const path = 'sessions/' + p.id + '_' + w + '_' + S.DEV;
        (out[path] || (out[path] = { pid: p.id, week: w, dv: S.DEV, items: [] })).items.push(slim(s));
      });
    });
    const docs = {};
    Object.keys(out).forEach(path => {
      const c = out[path];
      docs[path] = { pid: c.pid, week: c.week, dv: c.dv, n: c.items.length, list: JSON.stringify(c.items) };
    });
    return docs;
  }

  // ---------- gộp dữ liệu từ kho chung vào máy ----------
  function mergeRemoteProfile(p, r) {
    const rp = { lessons: parse(r.lessons, {}), badges: parse(r.badges, {}), keyStats: parse(r.keyStats, {}) };
    const rReset = r.resetAt || 0, lReset = p.resetAt || 0;
    if (rReset > lReset) {
      p.resetAt = rReset; p.lessons = rp.lessons; p.badges = rp.badges; p.keyStats = rp.keyStats;
      p.sessions = p.sessions.filter(s => s.t >= rReset);
    } else if (rReset === lReset) {
      S.mergeProgress(p, rp);
    }
    if ((r.metaAt || 0) > (p.metaAt || 0)) {
      const m = parse(r.meta, null);
      if (m) {
        META_FIELDS.forEach(k => { if (m[k] !== undefined) p[k] = m[k]; });
        const base = S.defaultSettings('big');
        p.settings = Object.assign({}, base, p.settings || {});
        p.settings.sound = Object.assign({}, base.sound, p.settings.sound || {});
        p.metaAt = r.metaAt; p._metaSig = hash(stable(metaOf(p)));
      }
    }
  }
  function mergeRemoteSessions() {
    const d = S.get();
    let changed = false;
    d.profiles.forEach(p => {
      const seen = new Set(p.sessions.map(S.sessionKey));
      Object.values(remoteSessions).forEach(c => {
        if (c.pid !== p.id) return;
        c.list.forEach(s => {
          if (!s || !s.t || s.t < (p.resetAt || 0)) return;
          const k = S.sessionKey(s);
          if (seen.has(k)) return;
          seen.add(k); p.sessions.push(s); changed = true;
        });
      });
      if (changed) p.sessions.sort((a, b) => a.t - b.t);
    });
    return changed;
  }
  function mergeFamily(r) {
    const d = S.get();
    if ((r.famAt || 0) <= (d.famAt || 0)) return false;
    const par = parse(r.parent, {});
    d.parent.pin = par.pin == null ? null : par.pin;
    if (par.passAcc) d.parent.passAcc = par.passAcc;
    d.customLessons = parse(r.custom, d.customLessons) || [];
    d.famAt = r.famAt; d._famSig = hash(stable(famOf(d)));
    return true;
  }

  // ---------- ghi lên kho chung ----------
  function pending() {
    if (mode === 'local' || mode === 'nocode' || !db) return 0;
    const d = S.get();
    let n = 0;
    const ch = myChunks();
    Object.keys(ch).forEach(path => { if (synced[path] !== hash(stable(ch[path]))) n++; });
    d.profiles.forEach(p => { if (synced['profiles/' + p.id] !== hash(stable(profileBody(p)))) n++; });
    if (synced['family/main'] !== hash(stable(familyBody(d)))) n++;
    return n;
  }
  function unsyncedSessions() {
    const ch = myChunks();
    let n = 0;
    Object.keys(ch).forEach(path => { if (synced[path] !== hash(stable(ch[path]))) n += ch[path].n; });
    return n;
  }

  async function flush() {
    if (!db || mode === 'readonly' || !(pulled.profiles && pulled.sessions && pulled.family)) return;
    if (flushing) { again = true; return; }
    flushing = true; again = false;
    try {
      stamp();
      const d = S.get();
      // 1) buổi học của máy này
      const ch = myChunks();
      for (const path of Object.keys(ch)) {
        const h = hash(stable(ch[path]));
        if (synced[path] === h) continue;
        await db.doc(path).set(ch[path]);
        synced[path] = h; saveSynced();
      }
      // 2) hồ sơ từng bé (đọc bản trên kho, gộp rồi mới ghi)
      for (const p of d.profiles) {
        const path = 'profiles/' + p.id;
        if (synced[path] === hash(stable(profileBody(p)))) continue;
        const snap = await db.doc(path).get();
        if (snap.exists) mergeRemoteProfile(p, snap.data());
        const body = profileBody(p);
        await db.doc(path).set(body);
        synced[path] = hash(stable(body)); saveSynced();
      }
      // 3) cài đặt chung
      const fb = familyBody(d);
      if (synced['family/main'] !== hash(stable(fb))) {
        const snap = await db.doc('family/main').get();
        if (snap.exists) mergeFamily(snap.data());
        const body = familyBody(d);
        await db.doc('family/main').set(body);
        synced['family/main'] = hash(stable(body)); saveSynced();
      }
      S.save(true);
      lastOk = Date.now(); retryMs = 15000;
      setMode('ok');
    } catch (e) {
      const code = e && e.code;
      if (code === 'invalid_argument' && mode !== 'ok') setMode('readonly');
      else if (code === 'quota_exceeded') setMode('error');
      else setMode('offline');
      clearTimeout(timer);
      timer = setTimeout(flush, retryMs);
      retryMs = Math.min(retryMs * 2, 300000);
    } finally {
      flushing = false;
      if (again) schedule();
    }
  }

  function schedule() {
    try { stamp(); } catch (e) { /* */ }
    if (!db) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 2500);
  }

  // ---------- kết nối ----------
  async function start() {
    if (hasFirebase()) {
      const code = familyCode();
      if (!code) { setMode('nocode'); return; }
      backend = 'fb:' + code.slice(0, 5);
      synced = loadSynced();
      setMode('connecting');
      let fs = null, wait = 5000;
      while (!fs) {
        try { fs = await withTimeout(fbInit(), 20000); }
        catch (e) { setMode('offline'); await new Promise(r => setTimeout(r, wait)); wait = Math.min(wait * 2, 120000); }
      }
      db = fbAdapter(fs, 'families/' + code);
    } else {
      if (!window.claude || typeof window.claude.use !== 'function') { setMode('local'); return; }
      backend = 'claude';
      synced = loadSynced();
      setMode('connecting');
      try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; }
      try { db = await window.claude.use('db'); } catch (e) { db = null; }
      if (!db) { setMode('local'); return; }
    }

    const waitTimer = setTimeout(() => { if (mode === 'connecting') setMode('offline'); }, 10000);
    const ready = () => {
      if (pulled.profiles && pulled.sessions && pulled.family) { clearTimeout(waitTimer); if (mode !== 'readonly') setMode('ok'); flush(); }
    };
    const onErr = () => { setMode('offline'); };

    db.collection('profiles').onSnapshot(snap => {
      const d = S.get();
      snap.docs.forEach(doc => {
        const r = doc.data(); if (!r) return;
        const p = d.profiles.find(x => x.id === (r.pid || doc.id));
        if (p) mergeRemoteProfile(p, r);
      });
      S.save(true);
      if (!snap.metadata.fromCache) { pulled.profiles = true; ready(); }
      notifyRemote();
    }, onErr);

    db.collection('sessions').onSnapshot(snap => {
      snap.docs.forEach(doc => {
        const r = doc.data(); if (!r) return;
        remoteSessions[doc.id] = { pid: r.pid, list: parse(r.list, []) };
      });
      const changed = mergeRemoteSessions();
      if (changed) S.save(true);
      if (!snap.metadata.fromCache) { pulled.sessions = true; ready(); }
      if (changed) notifyRemote();
    }, onErr);

    db.doc('family/main').onSnapshot(snap => {
      if (snap.exists && mergeFamily(snap.data())) { S.save(true); notifyRemote(); }
      if (!snap.metadata.fromCache) { pulled.family = true; ready(); }
    }, onErr);

    window.addEventListener('online', () => { retryMs = 15000; flush(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  }

  async function download(filename, text) {
    if (!dl) return false;
    try { await dl.save({ filename, data: text }); return true; }
    catch (e) { return !!(e && /cancel|declin|abort/i.test(String(e.code || e.message || ''))); }
  }

  /** Dòng trạng thái để hiện trên màn hình */
  function status() {
    const n = (mode === 'local' || mode === 'nocode') ? 0 : unsyncedSessions();
    const map = {
      local: { icon: '💻', text: 'Dữ liệu lưu trên máy này', cls: 'local' },
      nocode: { icon: '🔑', text: 'Chưa nhập mã gia đình: kết quả đang lưu trên máy này', cls: 'off' },
      connecting: { icon: '⏳', text: 'Đang kết nối kho chung…', cls: 'wait' },
      ok: { icon: '☁️', text: 'Đã lưu vào kho chung của cả nhà', cls: 'ok' },
      offline: { icon: '📴', text: 'Đang mất mạng: kết quả lưu tạm trên máy' + (n ? ' (' + n + ' buổi chờ gửi)' : '') + ', có mạng sẽ tự gửi', cls: 'off' },
      error: { icon: '⚠️', text: 'Kho chung đã đầy, hãy báo bố mẹ', cls: 'off' },
      readonly: { icon: '🔒', text: 'Tài khoản này chỉ được xem, kết quả lưu trên máy', cls: 'off' }
    };
    const s = Object.assign({}, map[mode] || map.local);
    if (mode === 'ok' && pending()) s.text = 'Đang gửi kết quả lên kho chung…';
    return s;
  }

  TM.Sync = {
    start, schedule, flush, status, pending,
    enabled: () => !!db,
    firebase: hasFirebase, checkCode, setCode, clearCode, familyCode, cleanCode,
    backend: () => backend,
    mode: () => mode,
    onChange: f => listeners.push(f)
  };
  // gán sau khi có hàm, để storage.js chỉ dùng khi bản web có tải file
  Object.defineProperty(TM.Sync, 'download', { get: () => (dl ? download : null) });
})(window.TM);
