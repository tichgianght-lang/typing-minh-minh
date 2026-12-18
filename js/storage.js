/* =========================================================
 * storage.js — Lưu dữ liệu học tập trên máy (localStorage),
 * hồ sơ 3 bé, sao lưu / khôi phục / gộp file sao lưu cũ.
 * Khi mở bản web, sync.js đồng bộ dữ liệu này với kho chung.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const KEY = 'go10ngon-data-v1';
  const VERSION = 1;

  const AVATARS = ['🦊', '🐰', '🐼', '🐱', '🐶', '🐻', '🐯', '🦁', '🐨', '🐸', '🐵', '🦄', '🐧', '🐢', '🐬', '🦉', '🐝', '🦋'];
  const COLORS = ['#ff8a5b', '#ff6fa3', '#4d96ff', '#3ccf91', '#a48cf0', '#ffb703'];

  function defaultSettings(age) {
    return {
      speed: 'slow',            // slow | medium | fast
      length: age === 'small' ? 40 : 60,
      difficulty: age === 'small' ? 1 : 2,
      fingerHints: true,
      showKeyboard: true,
      showHands: true,
      colorKeys: true,
      timedDuration: 60,
      viInput: 'telex',         // telex (app tự xử lý) | ime (dùng UniKey/EVKey)
      sound: { sfx: true, music: false, volume: 0.7, sfxVolume: 0.8, musicVolume: 0.35, theme: 'chuong' }
    };
  }

  function newProfile(id, name, avatar, color, age) {
    return {
      id, name, avatar, color,
      createdAt: Date.now(),
      dailyGoal: 10,             // phút mỗi ngày
      settings: defaultSettings(age),
      lessons: {},               // lessonId -> { best, bestWpm, stars, attempts, done, testPassed, lastAt }
      sessions: [],              // lịch sử luyện tập
      keyStats: {},              // ký tự -> { n: số lần cần gõ, e: số lần gõ sai }
      badges: {}                 // badgeId -> thời điểm nhận
    };
  }

  function defaultData() {
    return {
      version: VERSION,
      createdAt: Date.now(),
      activeId: null,
      parent: { pin: null, passAcc: 85, lastBackup: null },
      customLessons: [],
      profiles: [
        newProfile('chau', 'Minh Châu', '🦊', '#ff8a5b', 'big'),
        newProfile('ha', 'Minh Hà', '🐰', '#ff6fa3', 'small'),
        newProfile('tu', 'Minh Tú', '🐼', '#4d96ff', 'small')
      ]
    };
  }

  let data = null;
  let storageOk = true;

  // Mã riêng của máy này (mỗi laptop một mã) – dùng để biết buổi học nào do máy nào ghi
  const DEV = (function () {
    let id = null;
    try { id = localStorage.getItem('go10ngon-device'); } catch (e) { /* */ }
    if (!id) {
      id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      try { localStorage.setItem('go10ngon-device', id); } catch (e) { /* */ }
    }
    return id;
  })();
  /** Khoá nhận diện một buổi học (để gộp không bị trùng) */
  function sessionKey(s) { return s.t + '|' + (s.mode || '') + '|' + (s.lessonId || ''); }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      data = raw ? JSON.parse(raw) : defaultData();
    } catch (e) {
      storageOk = false;
      data = defaultData();
    }
    migrate(data);
    return data;
  }

  // Bổ sung trường còn thiếu khi nâng cấp phiên bản
  function migrate(d) {
    const def = defaultData();
    d.parent = Object.assign({}, def.parent, d.parent || {});
    d.customLessons = d.customLessons || [];
    d.profiles = d.profiles && d.profiles.length ? d.profiles : def.profiles;
    d.profiles.forEach(p => {
      const base = defaultSettings('big');
      p.settings = Object.assign({}, base, p.settings || {});
      p.settings.sound = Object.assign({}, base.sound, (p.settings && p.settings.sound) || {});
      p.lessons = p.lessons || {};
      p.sessions = p.sessions || [];
      p.keyStats = p.keyStats || {};
      p.badges = p.badges || {};
      if (!p.dailyGoal) p.dailyGoal = 10;
      p.resetAt = p.resetAt || 0;
      // buổi học cũ chưa có mã máy: coi như do máy này ghi
      p.sessions.forEach(s => { if (!s.dv) s.dv = DEV; });
    });
    d.version = VERSION;
  }

  let saveTimer = null;
  function save(now) {
    if (!data) return;
    const doSave = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
        storageOk = true;
      } catch (e) {
        if (TM.Sync && TM.Sync.enabled()) { storageOk = true; return; } // đã có kho chung giữ hộ
        storageOk = false;
        // Hết dung lượng: rút gọn lịch sử cũ rồi thử lại
        data.profiles.forEach(p => { if (p.sessions.length > 500) p.sessions = p.sessions.slice(-500); });
        try { localStorage.setItem(KEY, JSON.stringify(data)); storageOk = true; } catch (e2) { /* bỏ qua */ }
      }
    };
    if (now) { clearTimeout(saveTimer); doSave(); }
    else { clearTimeout(saveTimer); saveTimer = setTimeout(doSave, 200); }
    if (TM.Sync) TM.Sync.schedule();
  }

  function get() { return data || load(); }
  function profiles() { return get().profiles; }
  function profile(id) { return get().profiles.find(p => p.id === (id || data.activeId)) || null; }
  function active() { return profile(get().activeId); }
  function setActive(id) { get().activeId = id; save(true); }

  /** Ghi kết quả một buổi luyện vào hồ sơ */
  function addSession(p, s) {
    s.dv = DEV;
    p.sessions.push(s);
    if (p.sessions.length > 3000) p.sessions = p.sessions.slice(-3000);
    Object.keys(s.keyN || {}).forEach(ch => {
      const k = p.keyStats[ch] || (p.keyStats[ch] = { n: 0, e: 0 });
      k.n += s.keyN[ch];
    });
    Object.keys(s.keyErr || {}).forEach(ch => {
      const k = p.keyStats[ch] || (p.keyStats[ch] = { n: 0, e: 0 });
      k.e += s.keyErr[ch];
    });
    save(true);
  }

  // ---------- Sao lưu / khôi phục ----------
  function exportJson() {
    const d = get();
    d.parent.lastBackup = Date.now();
    save(true);
    return JSON.stringify({ app: 'go-10-ngon', exportedAt: new Date().toISOString(), data: d }, null, 1);
  }

  function download(filename, text, mime) {
    // Bản web: tải file qua trình duyệt của Claude (có hộp xác nhận)
    if (TM.Sync && TM.Sync.download) {
      TM.Sync.download(filename, text).then(ok => { if (!ok) plainDownload(filename, text, mime); });
      return;
    }
    plainDownload(filename, text, mime);
  }
  function plainDownload(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function backupFileName() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return 'sao-luu-go-10-ngon_' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
  }

  /** Khôi phục từ nội dung file sao lưu. Trả về true nếu thành công */
  function importJson(text) {
    const obj = JSON.parse(text);
    const d = obj && obj.data ? obj.data : obj;
    if (!d || !Array.isArray(d.profiles)) throw new Error('File không đúng định dạng sao lưu của ứng dụng.');
    migrate(d);
    data = d;
    save(true);
    return true;
  }

  /**
   * Gộp file sao lưu cũ vào dữ liệu hiện tại (không xoá gì):
   * thêm các buổi học chưa có, giữ kết quả bài học / huy hiệu tốt nhất.
   * Trả về { sessions: số buổi thêm mới, kids: số bé có dữ liệu }
   */
  function mergeBackup(text) {
    const obj = JSON.parse(text);
    const d = obj && obj.data ? obj.data : obj;
    if (!d || !Array.isArray(d.profiles)) throw new Error('File không đúng định dạng sao lưu của ứng dụng.');
    const cur = get();
    let added = 0, kids = 0;
    d.profiles.forEach(bp => {
      const p = cur.profiles.find(x => x.id === bp.id) || cur.profiles.find(x => x.name === bp.name);
      if (!p) return;
      const seen = new Set(p.sessions.map(sessionKey));
      let n = 0;
      (bp.sessions || []).forEach(s => {
        if (!s || !s.t || s.t < (p.resetAt || 0) || seen.has(sessionKey(s))) return;
        const c = Object.assign({}, s, { dv: DEV });
        p.sessions.push(c); seen.add(sessionKey(c)); n++;
      });
      p.sessions.sort((a, b) => a.t - b.t);
      mergeProgress(p, bp);
      if (n || Object.keys(bp.lessons || {}).length) kids++;
      added += n;
    });
    (d.customLessons || []).forEach(l => {
      if (l && l.text && !cur.customLessons.some(x => x.title === l.title && x.text === l.text)) cur.customLessons.push(l);
    });
    save(true);
    return { sessions: added, kids };
  }

  /** Gộp tiến độ (bài học, huy hiệu, thống kê phím) của src vào p: lấy giá trị tốt nhất */
  function mergeProgress(p, src) {
    Object.entries(src.lessons || {}).forEach(([id, r]) => {
      const l = p.lessons[id] || (p.lessons[id] = {});
      Object.entries(r || {}).forEach(([k, v]) => {
        if (typeof v === 'boolean') l[k] = !!l[k] || v;
        else if (typeof v === 'number') l[k] = Math.max(typeof l[k] === 'number' ? l[k] : -Infinity, v);
        else if (!(k in l)) l[k] = v;
      });
    });
    Object.entries(src.badges || {}).forEach(([id, t]) => { p.badges[id] = p.badges[id] ? Math.min(p.badges[id], t) : t; });
    Object.entries(src.keyStats || {}).forEach(([ch, k]) => {
      const m = p.keyStats[ch] || (p.keyStats[ch] = { n: 0, e: 0 });
      m.n = Math.max(m.n || 0, k.n || 0); m.e = Math.max(m.e || 0, k.e || 0);
    });
  }

  function resetProfile(id) {
    const p = profile(id);
    if (!p) return;
    const fresh = newProfile(p.id, p.name, p.avatar, p.color, p.settings.difficulty === 1 ? 'small' : 'big');
    fresh.settings = p.settings;
    fresh.dailyGoal = p.dailyGoal;
    fresh.resetAt = Date.now();   // các máy khác cũng sẽ xoá theo
    fresh.metaAt = p.metaAt; fresh._metaSig = p._metaSig;
    Object.assign(p, fresh);
    save(true);
  }

  function isStorageOk() { return storageOk; }

  TM.Store = {
    AVATARS, COLORS, load, save, get, profiles, profile, active, setActive, addSession,
    exportJson, download, backupFileName, importJson, mergeBackup, mergeProgress, resetProfile, defaultSettings, isStorageOk, KEY,
    DEV, sessionKey
  };
})(window.TM);
