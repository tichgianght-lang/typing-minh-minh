/* =========================================================
 * app.js — Điều khiển màn hình: chọn bạn, trang chủ, bản đồ bài học,
 * luyện gõ, kết quả, thành tích, cài đặt, khu phụ huynh.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const KB = TM.KB, S = TM.Store, ST = TM.Stats, C = TM.Curriculum;
  const esc = KB.escapeHtml;
  const app = document.getElementById('app');
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  let running = null;          // engine / game đang chạy
  let keyHandler = null;       // xử lý phím cho các màn hình tương tác
  let timers = [];
  let parentUnlocked = false;

  const MODE_NAMES = { guide: 'Hướng dẫn', practice: 'Luyện tập', test: 'Kiểm tra', timed: 'Tính giờ', game: 'Trò chơi', weak: 'Luyện phím yếu', custom: 'Bài của bố mẹ', intro: 'Bài giới thiệu' };
  const SPEED_NAMES = { slow: '🐢 Chậm', medium: '🐇 Vừa', fast: '🚀 Nhanh' };

  // ---------------- Tiện ích ----------------
  function cleanup() {
    if (running) { try { running.quit(); } catch (e) { /* */ } running = null; }
    if (keyHandler) { window.removeEventListener('keydown', keyHandler, true); keyHandler = null; }
    timers.forEach(t => { clearInterval(t); clearTimeout(t); });
    timers = [];
    $$('.modal-bg').forEach(m => m.remove());
    TM.Audio.stopMusic();
  }
  function setKeys(fn) {
    if (keyHandler) window.removeEventListener('keydown', keyHandler, true);
    keyHandler = fn;
    window.addEventListener('keydown', fn, true);
  }
  let curScreen = '';
  function render(html) { cleanup(); curScreen = ''; app.innerHTML = html; window.scrollTo(0, 0); bindCommon(); }

  // Dòng trạng thái kho chung (góc dưới màn hình)
  function syncPill() {
    if (!TM.Sync) return;
    let el = document.getElementById('syncPill');
    if (!el) { el = document.createElement('div'); el.id = 'syncPill'; document.body.appendChild(el); }
    const st = TM.Sync.status();
    el.className = 'sync-pill ' + st.cls + (running ? ' hide' : '');
    el.textContent = st.icon + ' ' + st.text;
  }
  // Có dữ liệu mới từ máy khác: vẽ lại màn hình đang xem nếu bé không đang gõ
  let refreshTimer = null;
  function remoteRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      syncPill();
      if (running || keyHandler || document.querySelector('.modal-bg')) return;
      const a = document.activeElement;
      if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
      if (curScreen === 'profiles') showProfiles();
      else if (curScreen === 'home') showHome();
      else if (curScreen === 'parent-overview') showParent('overview');
    }, 400);
  }
  function bindCommon() {
    $$('[data-go]').forEach(b => b.addEventListener('click', () => { TM.Audio.play('click'); go(b.dataset.go, b.dataset.arg); }));
  }
  function go(name, arg) {
    const map = {
      profiles: showProfiles, home: showHome, map: showMap, level: () => showLevel(+arg), lesson: () => showLessonIntro(arg),
      game: showGameSetup, timed: showTimedSetup, stats: () => showStats(), settings: () => showSettings(),
      parent: () => showParent(arg || 'overview'), weak: startWeakPractice
    };
    (map[name] || showHome)();
  }
  function toast(html, ms) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = html;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, ms || 3000);
  }
  function modal(html, opts) {
    opts = opts || {};
    const m = document.createElement('div');
    m.className = 'modal-bg';
    m.innerHTML = '<div class="modal ' + (opts.cls || '') + '">' + html + '</div>';
    document.body.appendChild(m);
    const close = () => m.remove();
    m.addEventListener('click', e => { if (e.target === m && !opts.sticky) close(); });
    $$('[data-close]', m).forEach(b => b.addEventListener('click', close));
    return { el: m, close };
  }
  function prof() { return S.active(); }
  function applyProfile(p) {
    if (!p) return;
    TM.Audio.configure(p.settings.sound);
    document.documentElement.style.setProperty('--kid', p.color);
  }
  function stars(n, max) {
    max = max || 3;
    let s = '';
    for (let i = 0; i < max; i++) s += '<span class="star' + (i < n ? ' on' : '') + '">★</span>';
    return '<span class="stars">' + s + '</span>';
  }
  function keyChip(ch, extra) {
    const info = KB.keyInfo(ch) || KB.keyInfo(ch.toLowerCase());
    const color = info && info.finger ? KB.FINGERS[info.finger].color : '#ddd';
    const label = ch === ' ' ? '␣' : ch.toUpperCase();
    return '<span class="keychip" style="--fc:' + color + '" title="' + esc(info ? KB.fingerLabel(info.finger) : '') + '">' + esc(label) + (extra ? '<small>' + extra + '</small>' : '') + '</span>';
  }

  // Thanh trên cùng của các màn hình dành cho bé
  function kidBar(active) {
    const p = prof();
    const sum = ST.summary(p);
    const music = p.settings.sound.music;
    const nav = [
      ['home', '🏠', 'Trang chủ'], ['map', '🗺️', 'Bài học'], ['game', '🫧', 'Trò chơi'], ['timed', '⏱️', 'Tốc độ'],
      ['stats', '🏅', 'Thành tích'], ['settings', '⚙️', 'Cài đặt']
    ];
    return '<header class="kidbar">' +
      '<button class="who" data-go="profiles" title="Đổi bạn"><span class="avatar" style="background:' + p.color + '">' + p.avatar + '</span><span><b>' + esc(p.name) + '</b><small>🔄 Đổi bạn</small></span></button>' +
      '<nav>' + nav.map(n => '<button class="nav' + (active === n[0] ? ' on' : '') + '" data-go="' + n[0] + '"><span>' + n[1] + '</span>' + n[2] + '</button>').join('') + '</nav>' +
      '<div class="kidbar-right"><span class="pill">⭐ ' + sum.stars + '</span><span class="pill">🏅 ' + sum.badges + '</span>' +
      '<button class="icon-btn" id="musicBtn" title="Bật/tắt nhạc nền">' + (music ? '🎵' : '🔇') + '</button></div>' +
      '</header>';
  }
  function bindKidBar() {
    const b = $('#musicBtn');
    if (b) b.addEventListener('click', () => {
      const p = prof();
      p.settings.sound.music = !p.settings.sound.music;
      S.save();
      applyProfile(p);
      b.textContent = p.settings.sound.music ? '🎵' : '🔇';
      toast(p.settings.sound.music ? '🎵 Nhạc nền sẽ phát khi con luyện gõ' : '🔇 Đã tắt nhạc nền');
    });
  }

  // =========================================================
  // 1. CHỌN BẠN
  // =========================================================
  function showProfiles() {
    const ps = S.profiles();
    render(
      '<div class="screen profiles">' +
      '<div class="brand"><div class="logo">⌨️🦉</div><h1>Typing Minh Minh</h1><p class="muted small">Luyện gõ 10 ngón</p><p>Chào con! Hôm nay ai luyện gõ nào?</p></div>' +
      '<div class="profile-cards">' + ps.map(p => {
        const sum = ST.summary(p);
        const goalPct = Math.min(100, Math.round(sum.todayMin / p.dailyGoal * 100));
        return '<button class="profile-card" data-id="' + p.id + '" style="--c:' + p.color + '">' +
          '<span class="big-avatar">' + p.avatar + '</span><b>' + esc(p.name) + '</b>' +
          '<small>Đang học: Cấp ' + sum.current.level + ' · ' + esc(sum.current.title) + '</small>' +
          '<span class="mini-goal"><span style="width:' + goalPct + '%"></span></span><small>Hôm nay: ' + Math.round(sum.todayMin) + '/' + p.dailyGoal + ' phút</small>' +
          '<span class="pc-stars">⭐ ' + sum.stars + ' · 🏅 ' + sum.badges + (sum.streak ? ' · 🔥 ' + sum.streak + ' ngày' : '') + '</span></button>';
      }).join('') + '</div>' +
      familyBoard() +
      (TM.Sync && TM.Sync.mode() === 'nocode' ? '<p class="notice">🔑 Máy này chưa kết nối kho chung của cả nhà. Bố mẹ vào <b>Khu phụ huynh › Kho chung & sao lưu</b> để nhập mã gia đình.</p>' : '') +
      '<div class="profiles-foot"><button class="btn ghost" data-go="parent">👨‍👩‍👧 Khu phụ huynh</button></div>' +
      (S.isStorageOk() ? '' : '<p class="warn-text">⚠️ Trình duyệt đang chặn lưu dữ liệu. Hãy mở ứng dụng bằng Google Chrome thông thường (không ở chế độ ẩn danh).</p>') +
      '</div>'
    );
    curScreen = 'profiles';
    $$('.profile-card').forEach(b => b.addEventListener('click', () => {
      TM.Audio.unlock();
      S.setActive(b.dataset.id);
      applyProfile(prof());
      TM.Audio.play('click');
      showHome();
    }));
  }

  // Bảng điểm sáng cả nhà: mỗi bé đều có điểm sáng riêng, không xếp hạng 1-2-3
  function familyBoard() {
    const ps = S.profiles();
    const weekFrom = Date.now() - 7 * 86400000;
    const rows = ps.map(p => {
      const ss = p.sessions.filter(s => s.t >= weekFrom);
      const sk = ss.filter(s => s.mode !== 'game' && s.mode !== 'intro' && s.keystrokes >= 10);
      const prev = p.sessions.filter(s => s.t < weekFrom && s.t >= weekFrom - 7 * 86400000 && s.mode !== 'game' && s.mode !== 'intro' && s.keystrokes >= 10);
      const acc = sk.length ? sk.reduce((a, s) => a + s.acc, 0) / sk.length : 0;
      const pacc = prev.length ? prev.reduce((a, s) => a + s.acc, 0) / prev.length : null;
      const wpm = sk.length ? sk.reduce((a, s) => a + s.wpm, 0) / sk.length : 0;
      const pwpm = prev.length ? prev.reduce((a, s) => a + s.wpm, 0) / prev.length : null;
      const imp = (pacc == null || !sk.length ? 0 : acc - pacc) + (pwpm == null || !sk.length ? 0 : (wpm - pwpm) * 2);
      const days = new Set(ss.map(s => new Date(s.t).toDateString())).size;
      return { p, min: ss.reduce((a, s) => a + (s.sec || 0), 0) / 60, acc, imp, count: ss.length, streak: ST.summary(p).streak, days };
    });
    const head = '<div class="family-board"><h3>🌈 Điểm sáng cả nhà tuần này</h3>';
    if (!rows.some(r => r.count)) return head + '<p class="muted">Chưa có ai luyện trong tuần này. Ai sẽ là người mở màn? 😊</p></div>';
    const titles = {};
    // mọi bạn bằng điểm cao nhất đều được nhận danh hiệu
    const award = (f, t, min) => {
      const top = Math.max.apply(null, rows.map(f));
      if (!(top > (min || 0))) return;
      rows.forEach(r => { if (r.count && f(r) === top) (titles[r.p.id] = titles[r.p.id] || []).push(t); });
    };
    award(r => Math.round(r.min), '⏰ Chăm chỉ');
    award(r => Math.round(r.acc), '🎯 Chính xác');
    award(r => Math.round(r.imp * 10) / 10, '📈 Tiến bộ', 0.4);
    award(r => r.streak, '🔥 Chuỗi ngày bền bỉ', 1);
    return head + '<div class="fb-rows">' + rows.map(r =>
      '<div class="fb-row"><span class="avatar" style="background:' + r.p.color + '">' + r.p.avatar + '</span><b>' + esc(r.p.name) + '</b>' +
      '<span>' + Math.round(r.min) + ' phút · ' + r.days + ' ngày</span><span>' + (r.acc ? Math.round(r.acc) + '% chính xác' : '—') + '</span>' +
      '<span>' + (r.streak ? '🔥 ' + r.streak + ' ngày liền' : '') + '</span>' +
      '<span class="fb-titles">' + ((titles[r.p.id] || []).join(' · ') || (r.count ? '💪 Cố gắng lắm!' : '🌱 Chờ bạn luyện nhé')) + '</span></div>'
    ).join('') + '</div><p class="muted small">Mỗi bạn có một điểm sáng riêng. Cả nhà cùng tiến bộ! 💖</p></div>';
  }

  // =========================================================
  // 2. TRANG CHỦ CỦA BÉ
  // =========================================================
  function showHome() {
    const p = prof();
    if (!p) return showProfiles();
    applyProfile(p);
    const sum = ST.summary(p);
    const cur = sum.current;
    const goalPct = Math.min(100, Math.round(sum.todayMin / p.dailyGoal * 100));
    const weak = ST.weakKeys(p, 5);
    const lv = C.levelOf(cur.id);
    const greet = ['Chào buổi sáng', 'Chào buổi chiều', 'Chào buổi tối'][new Date().getHours() < 12 ? 0 : new Date().getHours() < 18 ? 1 : 2];
    render(
      '<div class="screen home">' + kidBar('home') +
      '<main class="home-grid">' +
      '<section class="card hero" style="--c:' + lv.color + '">' +
      '<div class="hero-text"><h2>' + greet + ', ' + esc(p.name) + '! 👋</h2>' +
      '<p>Bài tiếp theo của con: <b>Cấp ' + cur.level + ' – ' + esc(cur.title) + '</b></p>' +
      '<button class="btn big" data-go="lesson" data-arg="' + cur.id + '">▶ Học tiếp</button></div>' +
      '<div class="owl">🦉<div class="bubble-say">' + esc(encourage(sum)) + '</div></div></section>' +
      '<section class="card goal"><h3>🎯 Mục tiêu hôm nay</h3>' + ring(goalPct) +
      '<p><b>' + ST.fmtMin(sum.todayMin) + '</b> / ' + p.dailyGoal + ' phút</p>' +
      (sum.streak ? '<p class="streak">🔥 ' + sum.streak + ' ngày liên tiếp</p>' : '<p class="muted">Luyện mỗi ngày để giữ chuỗi 🔥</p>') + '</section>' +
      '<section class="card quick"><h3>Chọn hoạt động</h3><div class="quick-grid">' +
      '<button class="qbtn" data-go="map"><span>🗺️</span>Bản đồ bài học</button>' +
      '<button class="qbtn" data-go="game"><span>🫧</span>Bong bóng chữ</button>' +
      '<button class="qbtn" data-go="timed"><span>⏱️</span>Gõ theo thời gian</button>' +
      '<button class="qbtn" data-go="weak"' + (weak.length ? '' : ' disabled') + '><span>💪</span>Luyện phím yếu</button>' +
      '</div>' + (weak.length ? '<p class="small">Phím cần luyện thêm: ' + weak.map(w => keyChip(w.ch)).join(' ') + '</p>' : '<p class="small muted">Chưa có phím yếu. Giỏi quá!</p>') + '</section>' +
      '<section class="card levels-mini"><h3>Hành trình 7 cấp độ</h3>' + C.LEVELS.map(l => {
        const pr = ST.levelProgress(p, l);
        return '<button class="lv-mini" data-go="level" data-arg="' + l.id + '" style="--c:' + l.color + '"><span class="lv-icon">' + l.icon + '</span><span class="lv-name">Cấp ' + l.id + '<small>' + esc(l.title) + '</small></span><span class="lv-bar"><span style="width:' + (pr.done / pr.total * 100) + '%"></span></span><small>' + pr.done + '/' + pr.total + '</small></button>';
      }).join('') + '</section>' +
      '<section class="card mini-stats"><h3>Con đang gõ</h3><div class="tiles">' +
      tile('🎯', sum.acc ? sum.acc + '%' : '—', 'Chính xác') + tile('⚡', sum.wpm || '—', 'Từ/phút') + tile('📚', sum.sessions, 'Buổi học') + tile('⏰', ST.fmtMin(sum.totalMin), 'Tổng thời gian') +
      '</div></section>' +
      '</main></div>'
    );
    curScreen = 'home';
    bindKidBar();
  }
  function encourage(sum) {
    if (!sum.sessions) return 'Chào con! Mình cùng học gõ 10 ngón nhé. Bắt đầu từ bài 1 nha!';
    if (sum.todayMin >= prof().dailyGoal) return 'Hôm nay con đã đạt mục tiêu rồi. Tuyệt vời!';
    if (sum.acc >= 95) return 'Con gõ chính xác lắm! Cứ giữ vững nhé.';
    if (sum.acc && sum.acc < 85) return 'Gõ chậm mà chắc nhé. Chính xác trước, nhanh sau!';
    return 'Nhớ ngồi thẳng lưng và đặt tay lên hàng cơ sở nhé!';
  }
  function ring(pct) {
    const r = 42, c = 2 * Math.PI * r;
    return '<svg viewBox="0 0 100 100" class="ring"><circle cx="50" cy="50" r="' + r + '" class="ring-bg"/><circle cx="50" cy="50" r="' + r + '" class="ring-fg" stroke-dasharray="' + (c * pct / 100) + ' ' + c + '"/><text x="50" y="57" text-anchor="middle">' + pct + '%</text></svg>';
  }
  function tile(icon, val, label) { return '<div class="tile"><span>' + icon + '</span><b>' + val + '</b><small>' + label + '</small></div>'; }

  // =========================================================
  // 3. BẢN ĐỒ BÀI HỌC
  // =========================================================
  function showMap() {
    const p = prof();
    const custom = S.get().customLessons;
    render('<div class="screen map">' + kidBar('map') + '<main><h2>🗺️ Bản đồ bài học</h2><p class="muted">Học lần lượt từng bài. Đạt độ chính xác từ ' + S.get().parent.passAcc + '% để mở bài tiếp theo.</p><div class="level-cards">' +
      C.LEVELS.map(l => {
        const pr = ST.levelProgress(p, l);
        const open = ST.isUnlocked(p, l.lessons[0].id);
        return '<button class="level-card' + (open ? '' : ' locked') + (pr.done === pr.total ? ' complete' : '') + '" data-go="level" data-arg="' + l.id + '" style="--c:' + l.color + '">' +
          '<span class="lv-icon">' + l.icon + '</span><b>Cấp ' + l.id + ': ' + esc(l.title) + '</b><small>' + esc(l.desc) + '</small>' +
          '<span class="lv-bar"><span style="width:' + (pr.done / pr.total * 100) + '%"></span></span><small>' + pr.done + '/' + pr.total + ' bài' + (pr.done === pr.total ? ' · 🏅 Hoàn thành' : '') + (open ? '' : ' · 🔒') + '</small></button>';
      }).join('') +
      (custom.length ? '<button class="level-card" id="customLv" style="--c:#8bc34a"><span class="lv-icon">💌</span><b>Bài của bố mẹ</b><small>' + custom.length + ' bài do bố mẹ soạn</small></button>' : '') +
      '</div></main></div>');
    bindKidBar();
    const cl = $('#customLv');
    if (cl) cl.addEventListener('click', showCustomList);
  }

  function showLevel(id) {
    const p = prof();
    const l = C.LEVELS.find(x => x.id === id);
    render('<div class="screen level">' + kidBar('map') + '<main><button class="btn ghost small" data-go="map">← Bản đồ</button>' +
      '<h2 style="color:' + l.color + '">' + l.icon + ' Cấp ' + l.id + ': ' + esc(l.title) + '</h2><p class="muted">' + esc(l.desc) + '</p><div class="lesson-list">' +
      l.lessons.map((ls, i) => {
        const r = p.lessons[ls.id] || {};
        const open = ST.isUnlocked(p, ls.id);
        return '<button class="lesson-row' + (open ? '' : ' locked') + (r.done ? ' done' : '') + '" data-id="' + ls.id + '" style="--c:' + l.color + '">' +
          '<span class="ln">' + (r.done ? '✔' : open ? (i + 1) : '🔒') + '</span>' +
          '<span class="lt"><b>' + esc(ls.title) + '</b>' + (ls.optional ? '<em> (không bắt buộc)</em>' : '') +
          '<small>' + (ls.newKeys && ls.type === 'drill' && /[a-z;,.]/i.test(ls.newKeys) && ls.newKeys.length <= 4 ? 'Phím mới: ' + ls.newKeys.split('').filter(c => c !== ' ').map(c => keyChip(c)).join(' ') : esc(typeName(ls))) + '</small></span>' +
          '<span class="lr">' + (r.attempts ? stars(r.stars || 0) + '<small>' + Math.round(r.best || 0) + '%' + (r.bestWpm ? ' · ' + Math.round(r.bestWpm) + ' từ/phút' : '') + '</small>' : '') + (r.testPassed ? '<small>🧠 Đã kiểm tra</small>' : '') + '</span></button>';
      }).join('') + '</div></main></div>');
    bindKidBar();
    $$('.lesson-row').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('locked')) { toast('🔒 Con hãy hoàn thành bài trước để mở bài này nhé!'); TM.Audio.play('bad'); return; }
      showLessonIntro(b.dataset.id);
    }));
  }
  function typeName(ls) {
    return { tour: 'Khám phá bàn phím', posture: 'Hướng dẫn tư thế ngồi', fingers: 'Ngón tay nào gõ phím nào?', homeplace: 'Thực hành đặt tay', timed: 'Bài tính giờ ' + Math.round((ls.duration || 60) / 60) + ' phút' + (ls.minWpm ? ' · mục tiêu ' + ls.minWpm + ' từ/phút' : '') }[ls.type] ||
      (ls.lang === 'vi' ? 'Gõ tiếng Việt' : 'Luyện tập');
  }

  // =========================================================
  // 4. GIỚI THIỆU BÀI + CHỌN CHẾ ĐỘ
  // =========================================================
  function showLessonIntro(id) {
    const p = prof();
    const ls = C.findLesson(id);
    if (!ls) return showMap();
    if (!ST.isUnlocked(p, id)) { toast('🔒 Bài này chưa mở'); return showMap(); }
    if (ls.type === 'tour') return showTour(ls);
    if (ls.type === 'posture') return showPosture(ls);
    if (ls.type === 'fingers') return showFingers(ls);
    if (ls.type === 'homeplace') return showHomePlace(ls);
    const lv = C.levelOf(id);
    const r = p.lessons[id] || {};
    const newKeys = (ls.newKeys || '').split('').filter(c => c !== ' ' && KB.keyInfo(c));
    const showKeys = newKeys.length && newKeys.length <= 15;
    const suggested = r.done ? 'practice' : (r.attempts ? 'practice' : 'guide');
    render('<div class="screen intro">' + kidBar('map') + '<main>' +
      '<button class="btn ghost small" data-go="level" data-arg="' + lv.id + '">← Cấp ' + lv.id + '</button>' +
      '<div class="intro-grid"><section class="card">' +
      '<h2 style="color:' + lv.color + '">Bài ' + ls.id + ': ' + esc(ls.title) + '</h2>' +
      '<div class="owl-say"><span>🦉</span><p>' + esc(ls.intro || '') + '</p></div>' +
      (ls.minWpm ? '<p class="target">🎯 Mục tiêu: độ chính xác ≥ ' + Math.max(90, S.get().parent.passAcc) + '% và ≥ ' + ls.minWpm + ' từ/phút</p>' : '<p class="target">🎯 Mục tiêu: độ chính xác ≥ ' + S.get().parent.passAcc + '%. Không cần vội!</p>') +
      (showKeys ? '<div class="newkeys">' + newKeys.map(c => {
        const info = KB.keyInfo(c);
        return '<div class="newkey" data-ch="' + esc(c) + '" style="--fc:' + KB.FINGERS[info.finger].color + '"><b>' + esc(c === ' ' ? '␣' : c) + '</b><small>' + esc(KB.fingerLabel(info.finger)) + (info.shift ? ' + Shift ' + (info.shiftCode === 'ShiftRight' ? 'phải' : 'trái') : '') + '</small></div>';
      }).join('') + '</div>' : '') +
      (ls.lang === 'vi' ? viNote(p) : '') +
      '<h3>Chọn cách học</h3><div class="modes">' +
      (ls.forceTest ? '' : modeBtn('guide', '👀', 'Hướng dẫn', 'Có tô sáng phím, ngón tay và lời nhắc đầy đủ', suggested)) +
      (ls.forceTest ? '' : modeBtn('practice', '✍️', 'Luyện tập', 'Gợi ý chỉ hiện khi con cần hoặc gõ sai', suggested)) +
      modeBtn('test', '🧠', 'Kiểm tra', 'Không có gợi ý ngón tay – tự gõ một mình', ls.forceTest ? 'test' : suggested) +
      '</div>' + (r.attempts ? '<p class="muted small">Đã học ' + r.attempts + ' lần · Tốt nhất ' + Math.round(r.best) + '% ' + stars(r.stars || 0) + '</p>' : '') +
      '</section><section class="card demo"><div class="tp-kb small-kb"></div><div class="tp-hands small-hands"></div><p class="demo-cap"></p>' +
      '<div class="posture-reminder">💺 Ngồi thẳng · ✋ Tay đặt ở <b>A S D F</b> và <b>J K L ;</b> · 👍 Ngón cái trên phím cách</div></section></div>' +
      '</main></div>');
    bindKidBar();
    const kbEl = $('.small-kb'), hEl = $('.small-hands');
    KB.render(kbEl); TM.Hands.render(hEl);
    KB.setColored(kbEl, p.settings.colorKeys);
    // hoạt ảnh lần lượt từng phím mới
    const demoKeys = showKeys ? newKeys : 'asdfjkl;'.split('');
    let di = 0;
    const cap = $('.demo-cap');
    const demo = () => {
      const ch = demoKeys[di % demoKeys.length];
      di++;
      KB.highlight(kbEl, ch);
      const info = KB.keyInfo(ch);
      TM.Hands.highlight(hEl, info.finger, { dir: TM.Hands.directionFor(info), keyText: ch.toUpperCase(), extra: info.shift ? info.shiftFinger : null });
      cap.innerHTML = KB.describe(ch);
      $$('.newkey').forEach(n => n.classList.toggle('on', n.dataset.ch === ch));
    };
    demo();
    timers.push(setInterval(demo, 1800));
    $$('.newkey').forEach(n => n.addEventListener('click', () => { di = demoKeys.indexOf(n.dataset.ch); demo(); }));
    $$('.mode-btn').forEach(b => b.addEventListener('click', () => { TM.Audio.unlock(); startLesson(ls, b.dataset.mode); }));
    const vs = $('#viInputSel');
    if (vs) vs.addEventListener('change', () => { p.settings.viInput = vs.value; S.save(); showLessonIntro(id); });
  }
  function modeBtn(mode, icon, name, desc, suggested) {
    return '<button class="mode-btn' + (mode === suggested ? ' suggested' : '') + '" data-mode="' + mode + '"><span>' + icon + '</span><b>' + name + '</b><small>' + desc + '</small>' + (mode === suggested ? '<em>Nên chọn</em>' : '') + '</button>';
  }
  function viNote(p) {
    return '<div class="vi-note"><b>Cách gõ dấu tiếng Việt:</b> <select id="viInputSel">' +
      '<option value="telex"' + (p.settings.viInput === 'telex' ? ' selected' : '') + '>Telex có sẵn trong ứng dụng (khuyên dùng – TẮT UniKey/EVKey)</option>' +
      '<option value="ime"' + (p.settings.viInput === 'ime' ? ' selected' : '') + '>Dùng UniKey / EVKey của máy (BẬT chữ V)</option></select>' +
      '<small>' + (p.settings.viInput === 'telex' ? 'Màn hình sẽ hiện từng phím Telex cần gõ, ví dụ "Việt" = V i e e j t. Nhớ chuyển UniKey sang chữ E.' : 'Gõ từng từ bằng UniKey/EVKey rồi nhấn phím cách. Ứng dụng kiểm tra cả từ sau khi bộ gõ đã ghép dấu xong.') + '</small></div>';
  }

  // =========================================================
  // 5. MÀN HÌNH LUYỆN GÕ
  // =========================================================
  function typingHtml(title, modeName, extraCls) {
    return '<div class="screen typing ' + (extraCls || '') + '">' +
      '<div class="tp-top"><button class="btn ghost small" id="tpBack">← Thoát</button>' +
      '<div class="tp-title">' + esc(title) + ' <span class="chip">' + modeName + '</span></div>' +
      '<div class="tp-stats"><span title="Thời gian">⏱ <b class="tp-timer">0:00</b></span><span title="Gõ đúng">✅ <b class="tp-ok">0</b></span><span title="Gõ sai">❌ <b class="tp-bad">0</b></span><span title="Độ chính xác">🎯 <b class="tp-acc">100%</b></span><span title="Tốc độ">⚡ <b class="tp-wpm">0</b> <small>từ/phút</small></span></div>' +
      '<button class="btn ghost small" id="tpPause">⏸ Dừng</button></div>' +
      '<div class="tp-progress"><div class="tp-progress-bar"></div></div>' +
      '<div class="tp-hint"><span class="mascot">🦉</span><div class="tp-hint-text"></div></div>' +
      '<div class="tp-text"></div>' +
      '<div class="tp-ime" style="display:none"><input type="text" autocomplete="off" spellcheck="false" placeholder="Gõ từ ở đây bằng UniKey/EVKey rồi nhấn phím cách"></div>' +
      '<div class="tp-banner"></div>' +
      '<div class="tp-board"><div class="tp-kb"></div><div class="tp-hands"></div></div>' +
      '<div class="tp-pause"><div class="modal"><h2>⏸ <span class="tp-pause-msg">Đang tạm dừng</span></h2><p>Nhấn <b>Enter</b> hoặc bấm nút để gõ tiếp.</p><button class="btn big" id="tpResume">▶ Tiếp tục</button> <button class="btn ghost" id="tpQuit">Thoát bài</button></div></div>' +
      '</div>';
  }

  /**
   * Bắt đầu một bài luyện.
   * extra: { text, duration, sessionMode, title, lang, onDone, poolLesson }
   */
  function startLesson(ls, mode, extra) {
    extra = extra || {};
    const p = prof();
    const set = p.settings;
    if (ls.forceTest) mode = 'test';
    const lang = extra.lang || ls.lang || 'en';
    const timed = ls.type === 'timed' || !!extra.duration;
    const duration = extra.duration || (ls.type === 'timed' ? ls.duration : 0);
    const text = extra.text || C.generate(ls, set, { duration, timed, weakKeys: extra.weakKeys });
    const title = extra.title || ('Bài ' + ls.id + ': ' + ls.title);
    render(typingHtml(title, MODE_NAMES[mode] + (timed ? ' · ' + Math.round(duration / 60 * 10) / 10 + ' phút' : '')));
    const root = $('.typing');
    const kbEl = $('.tp-kb', root), hEl = $('.tp-hands', root);
    KB.render(kbEl);
    TM.Hands.render(hEl);
    KB.setColored(kbEl, set.colorKeys && mode !== 'test');
    const hideKb = !set.showKeyboard;
    const hideHands = !set.showHands || mode === 'test' || set.fingerHints === false;
    kbEl.style.display = hideKb ? 'none' : '';
    hEl.style.display = hideHands ? 'none' : '';
    if (hideKb && hideHands) $('.tp-board', root).style.display = 'none';
    root.classList.toggle('no-board', hideKb && hideHands);

    running = TM.Engine.create({
      root, lesson: ls, text, mode, settings: set, duration, lang, sessionMode: extra.sessionMode,
      onFinish: (res) => { running = null; onLessonFinish(ls, mode, res, extra); }
    });
    $('#tpBack').addEventListener('click', () => { if (running) running.quit(); running = null; extra.back ? extra.back() : showLessonIntro(ls.id); });
    $('#tpPause').addEventListener('click', () => running && running.pause());
    $('#tpResume').addEventListener('click', () => running && running.resume());
    $('#tpQuit').addEventListener('click', () => { if (running) running.quit(); running = null; extra.back ? extra.back() : showLessonIntro(ls.id); });
    if (!p.sessions.length && mode === 'guide') toast('👀 Nhìn hình bàn tay để biết ngón nào gõ phím nào. Gõ bằng bàn phím thật nhé!', 5000);
  }

  function onLessonFinish(ls, mode, res, extra) {
    const p = prof();
    const passAcc = S.get().parent.passAcc;
    const isCurriculum = !!C.findLesson(ls.id);
    const needAcc = ls.minWpm ? Math.max(90, passAcc) : passAcc;
    res.passed = !!res.completed && res.acc >= needAcc && (!ls.minWpm || res.wpm >= ls.minWpm) && res.keystrokes >= 5;
    const starN = !res.passed ? 0 : res.acc >= 97 ? 3 : res.acc >= 92 ? 2 : 1;
    res.stars = starN;
    let prevBest = 0;
    if (isCurriculum && !extra.sessionMode) {
      const r = p.lessons[ls.id] || (p.lessons[ls.id] = { best: 0, bestWpm: 0, stars: 0, attempts: 0, done: false, testPassed: false });
      prevBest = r.best;
      r.attempts++;
      r.lastAt = res.t;
      if (res.completed) { r.best = Math.max(r.best, res.acc); r.bestWpm = Math.max(r.bestWpm || 0, res.wpm); }
      r.stars = Math.max(r.stars || 0, starN);
      if (res.passed) r.done = true;
      if (res.passed && mode === 'test') r.testPassed = true;
    }
    S.addSession(p, res);
    const badges = ST.checkBadges(p, res);
    S.save(true);
    showResult(ls, mode, res, badges, extra, prevBest);
  }

  // =========================================================
  // 6. KẾT QUẢ
  // =========================================================
  function showResult(ls, mode, res, badges, extra, prevBest) {
    const p = prof();
    const passAcc = S.get().parent.passAcc;
    const errs = Object.entries(res.keyErr || {}).sort((a, b) => b[1] - a[1]);
    const fingerErr = ST.fingerStats(res.keyErr || {}, false);
    const maxF = Math.max(1, ...Object.values(fingerErr).map(v => v.e));
    const isGame = res.mode === 'game';
    const next = C.nextLesson(ls.id);
    let title, msg;
    if (isGame) { title = '🫧 Hết giờ!'; msg = 'Con đã bắn trúng ' + res.correct + ' bong bóng!'; }
    else if (!res.completed) { title = '🙂 Chưa xong bài'; msg = 'Không sao cả! Lần sau mình gõ hết bài nhé.'; }
    else if (res.passed) {
      title = res.stars === 3 ? '🌟 Xuất sắc!' : res.stars === 2 ? '🎉 Giỏi lắm!' : '👍 Đạt rồi!';
      msg = res.acc >= 97 ? 'Gần như không sai phím nào. Đúng là cao thủ 10 ngón!' : 'Con gõ chính xác ' + Math.round(res.acc) + '%. ' + (res.acc > prevBest && prevBest ? 'Tốt hơn lần trước nữa!' : 'Tiếp tục cố gắng nhé!');
    } else if (ls.minWpm && res.acc >= Math.max(90, passAcc)) {
      title = '💪 Sắp được rồi!'; msg = 'Con gõ rất chính xác! Luyện thêm một chút để đạt ' + ls.minWpm + ' từ/phút nhé.';
    } else {
      title = '💪 Cố lên nào!'; msg = 'Con hãy gõ chậm lại một chút, nhìn kỹ chữ và dùng đúng ngón tay. Cần đạt độ chính xác ' + (ls.minWpm ? Math.max(90, passAcc) : passAcc) + '%.';
    }
    render('<div class="screen result">' + kidBar('') + '<main><section class="card result-card">' +
      '<h1>' + title + '</h1>' + (isGame ? '' : '<div class="big-stars">' + stars(res.stars || 0) + '</div>') + '<p class="result-msg">' + esc(msg) + '</p>' +
      '<div class="tiles">' +
      tile('⌨️', res.keystrokes, 'Tổng số phím đã gõ') + tile('✅', res.correct, 'Gõ đúng') + tile('❌', res.errors, 'Gõ sai') +
      tile('🎯', Math.round(res.acc) + '%', 'Độ chính xác') + tile('⚡', Math.round(res.wpm), 'Từ/phút (WPM)') + tile('⏱️', ST.fmtSec(res.sec), 'Thời gian') +
      (isGame ? tile('💨', res.missed || 0, 'Bong bóng bay mất') : '') +
      '</div>' +
      '<div class="result-detail"><div><h3>Phím hay gõ sai</h3>' + (errs.length ? errs.slice(0, 8).map(([ch, n]) => keyChip(ch, n + ' lần')).join(' ') : '<p class="muted">Không sai phím nào! 💎</p>') + '</div>' +
      '<div><h3>Ngón tay cần luyện thêm</h3><div class="tp-hands result-hands"></div>' + (Object.keys(fingerErr).length ? '<p class="small">' + Object.entries(fingerErr).sort((a, b) => b[1].e - a[1].e).slice(0, 3).map(([f, v]) => '<b>' + KB.fingerLabel(f) + '</b> (' + v.e + ' lỗi)').join(', ') + '</p>' : '<p class="muted small">Ngón nào cũng giỏi!</p>') + '</div></div>' +
      '<div class="result-actions">' +
      '<button class="btn" id="again">🔁 Làm lại</button>' +
      (errs.length && !isGame ? '<button class="btn" id="fixWeak">💪 Luyện phím sai</button>' : '') +
      (!isGame && res.passed && next && !extra.sessionMode ? '<button class="btn big" id="nextBtn">Bài tiếp theo ▶</button>' : '') +
      '<button class="btn ghost" data-go="' + (isGame ? 'home' : 'map') + '">' + (isGame ? '🏠 Trang chủ' : '🗺️ Bản đồ') + '</button>' +
      '</div></section></main></div>');
    bindKidBar();
    const hEl = $('.result-hands');
    TM.Hands.render(hEl);
    const heat = {};
    Object.entries(fingerErr).forEach(([f, v]) => { heat[f] = v.e / maxF; });
    TM.Hands.setHeat(hEl, heat);
    if (!isGame && res.completed) TM.Audio.play(res.passed ? 'finish' : 'word');
    if (isGame) TM.Audio.play('finish');
    if (badges.length) timers.push(setTimeout(() => showBadges(badges), 900));
    $('#again').addEventListener('click', () => {
      if (isGame) return startGame(extra.gameOpts);
      if (extra.repeat) return extra.repeat();
      startLesson(ls, mode, Object.assign({}, extra, { text: extra.keepText ? extra.text : null }));
    });
    const fw = $('#fixWeak');
    if (fw) fw.addEventListener('click', () => startWeakPractice(errs.map(e => e[0])));
    const nb = $('#nextBtn');
    if (nb) nb.addEventListener('click', () => showLessonIntro(next.id));
    // Nhắc nghỉ mắt sau 20 phút luyện liên tục
    maybeBreak();
    // Phím tắt: Enter = bài tiếp / làm lại
    setKeys(e => {
      if (e.key === 'Enter') { e.preventDefault(); (nb || $('#again')).click(); }
    });
  }

  function showBadges(badges) {
    TM.Audio.play('reward');
    const m = modal('<div class="badge-pop"><h2>🎁 Con nhận được huy hiệu mới!</h2>' + badges.map(b => '<div class="badge big"><span>' + b.icon + '</span><b>' + esc(b.name) + '</b><small>' + esc(b.desc) + '</small></div>').join('') + '<button class="btn big" data-close>Tuyệt vời!</button></div>', { cls: 'celebrate' });
    confetti(m.el);
  }
  function confetti(container) {
    const colors = ['#ff6fa3', '#ffd84d', '#5ed39a', '#4d96ff', '#c58af9', '#ff9f68'];
    for (let i = 0; i < 60; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + '%';
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = (Math.random() * 0.6) + 's';
      c.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      container.appendChild(c);
    }
  }

  let lastBreakAt = Date.now();
  function maybeBreak() {
    const p = prof();
    const since = p.sessions.filter(s => s.t >= lastBreakAt).reduce((a, s) => a + s.sec, 0);
    if (since < 20 * 60) return;
    lastBreakAt = Date.now();
    let n = 20;
    const m = modal('<div class="break"><h2>👀 Giờ nghỉ mắt!</h2><p>Con đã luyện hơn 20 phút rồi. Hãy nhìn ra xa (cửa sổ, cây xanh) trong <b class="bn">20</b> giây, xoay cổ tay và vươn vai nhé.</p><div class="big-emoji">🌳</div><button class="btn" data-close>Con nghỉ xong rồi</button></div>', { sticky: true });
    const t = setInterval(() => { n--; const el = $('.bn', m.el); if (el) el.textContent = Math.max(0, n); if (n <= 0) clearInterval(t); }, 1000);
  }

  // =========================================================
  // 7. BÀI GIỚI THIỆU CẤP 1
  // =========================================================
  function completeIntro(ls, extraMsg) {
    const p = prof();
    const r = p.lessons[ls.id] || (p.lessons[ls.id] = { best: 0, bestWpm: 0, stars: 0, attempts: 0, done: false });
    r.attempts++; r.done = true; r.stars = 3; r.best = 100; r.lastAt = Date.now();
    const res = { t: Date.now(), lessonId: ls.id, title: ls.title, mode: 'intro', chars: 0, keystrokes: 0, correct: 0, errors: 0, acc: 100, wpm: 0, sec: Math.round((Date.now() - (introStart || Date.now())) / 1000), keyErr: {}, keyN: {}, completed: true, passed: true };
    S.addSession(p, res);
    const badges = ST.checkBadges(p, res);
    S.save(true);
    TM.Audio.play('finish');
    const next = C.nextLesson(ls.id);
    const m = modal('<div class="badge-pop"><h2>🎉 Hoàn thành: ' + esc(ls.title) + '</h2>' + stars(3) + '<p>' + (extraMsg || 'Con giỏi lắm!') + '</p>' +
      (badges.length ? '<h3>🎁 Huy hiệu mới</h3>' + badges.map(b => '<div class="badge big"><span>' + b.icon + '</span><b>' + esc(b.name) + '</b></div>').join('') : '') +
      (next ? '<button class="btn big" id="mNext">Bài tiếp theo ▶</button>' : '') + ' <button class="btn ghost" data-close>Ở lại</button></div>', { cls: 'celebrate' });
    confetti(m.el);
    if (badges.length) setTimeout(() => TM.Audio.play('reward'), 700);
    const nb = $('#mNext', m.el);
    if (nb) nb.addEventListener('click', () => { m.close(); showLessonIntro(next.id); });
  }
  let introStart = 0;

  function introFrame(ls, body) {
    introStart = Date.now();
    const lv = C.levelOf(ls.id);
    return '<div class="screen intro-lesson">' + kidBar('map') + '<main><button class="btn ghost small" data-go="level" data-arg="' + lv.id + '">← Cấp ' + lv.id + '</button>' +
      '<h2 style="color:' + lv.color + '">Bài ' + ls.id + ': ' + esc(ls.title) + '</h2><div class="owl-say"><span>🦉</span><p>' + esc(ls.intro) + '</p></div>' + body + '</main></div>';
  }

  // 1-1 Khám phá bàn phím
  function showTour(ls) {
    render(introFrame(ls,
      '<div class="tour-info card"><div class="tour-key">?</div><div class="tour-text">Bấm một phím bất kỳ…</div></div>' +
      '<div class="tour-facts"><div>🔤 Bàn phím <b>QWERTY</b> có tên từ 6 chữ cái đầu hàng phím trên: Q W E R T Y.</div><div>🏠 <b>Hàng phím cơ sở</b> (A S D F – J K L ;) là nhà của các ngón tay.</div><div>🖐️ Mỗi màu là <b>một ngón tay</b>. Phím cùng màu do cùng một ngón gõ.</div><div>🔢 Hàng phím số ở trên cùng, chúng ta sẽ học sau cùng.</div></div>' +
      '<div class="tp-board"><div class="tp-kb"></div><div class="tp-hands"></div></div>' +
      '<p class="center">Đã khám phá <b id="tourCount">0</b>/10 phím · <button class="btn" id="tourDone" disabled>✔ Con đã biết bàn phím</button></p>'));
    bindKidBar();
    const kbEl = $('.tp-kb'), hEl = $('.tp-hands');
    KB.render(kbEl); TM.Hands.render(hEl);
    const seen = new Set();
    const showKey = (code) => {
      const k = KB.KEYS[code];
      if (!k) return;
      const ch = k.lo && k.lo.length === 1 ? k.lo : (code === 'Space' ? ' ' : null);
      KB.clearHighlight(kbEl);
      const el = KB.keyEl(kbEl, code);
      if (el) el.classList.add('target');
      if (k.finger) TM.Hands.highlight(hEl, k.finger, { dir: ch ? TM.Hands.directionFor(KB.keyInfo(ch)) : 'home', keyText: ch ? (ch === ' ' ? '␣' : ch.toUpperCase()) : '' });
      else TM.Hands.clear(hEl);
      $('.tour-key').textContent = ch ? (ch === ' ' ? '␣' : ch.toUpperCase()) : k.lo;
      $('.tour-text').innerHTML = (ch ? KB.describe(ch) : 'Phím <b>' + esc(k.lo) + '</b>' + (k.finger ? ' do <b>' + KB.fingerLabel(k.finger) + '</b> phụ trách.' : ' (phím điều khiển).')) + '<br><small>Nằm ở ' + KB.ROW_NAMES[k.row] + '.</small>';
      seen.add(code);
      $('#tourCount').textContent = Math.min(10, seen.size);
      if (seen.size >= 10) $('#tourDone').disabled = false;
      TM.Audio.play('ok');
    };
    $$('.vkey', kbEl).forEach(el => el.addEventListener('click', () => showKey(el.dataset.code)));
    setKeys(e => {
      if (TM.VN.isImeEvent(e)) return;
      if (e.code && KB.KEYS[e.code]) { e.preventDefault(); if (!e.repeat) showKey(e.code); }
    });
    $('#tourDone').addEventListener('click', () => completeIntro(ls, 'Con đã làm quen với bàn phím QWERTY.'));
  }

  // 1-2 Tư thế ngồi
  function showPosture(ls) {
    const steps = TM.Illus.POSTURE_STEPS;
    render(introFrame(ls,
      '<div class="posture-grid"><div class="card posture-pic">' + TM.Illus.postureSvg() + '</div>' +
      '<div class="card posture-steps">' + steps.map((s, i) => '<div class="pstep" data-id="' + s.id + '"><span class="pi">' + s.icon + '</span><div><b>' + (i + 1) + '. ' + s.title + '</b><p>' + s.text + '</p></div><button class="btn small pcheck">Con làm được rồi ✓</button></div>').join('') + '</div></div>' +
      '<div class="card"><h3>✋ Cổ tay và ngón tay</h3><div class="wrist-demo"><div class="wd good">🙂 <b>Đúng</b><br>Cổ tay thẳng, nâng nhẹ.<br>Ngón tay cong như ôm quả trứng 🥚</div><div class="wd bad">🙁 <b>Chưa đúng</b><br>Cổ tay tì mạnh xuống bàn,<br>ngón tay duỗi thẳng cứng.</div></div></div>' +
      '<p class="center"><button class="btn big" id="postDone" disabled>✔ Con đã ngồi đúng tư thế</button></p>'));
    bindKidBar();
    const done = new Set();
    const svg = $('.posture-svg');
    const focus = (id) => { svg.setAttribute('data-focus', id); $$('.pstep').forEach(x => x.classList.toggle('focus', x.dataset.id === id)); };
    focus('back');
    $$('.pstep').forEach(st => {
      st.addEventListener('mouseenter', () => focus(st.dataset.id));
      $('.pcheck', st).addEventListener('click', () => {
        done.add(st.dataset.id);
        st.classList.add('ok');
        TM.Audio.play('word');
        const nextStep = steps.find(s => !done.has(s.id));
        if (nextStep) focus(nextStep.id);
        if (done.size === steps.length) $('#postDone').disabled = false;
      });
    });
    $('#postDone').addEventListener('click', () => completeIntro(ls, 'Nhớ kiểm tra tư thế trước mỗi lần luyện gõ nhé!'));
  }

  // 1-3 Mười ngón tay
  function showFingers(ls) {
    render(introFrame(ls,
      '<div class="card finger-info"><div class="fi-text">👆 Bấm vào một ngón tay trên hình (hoặc nhấn một phím) để xem ngón đó phụ trách những phím nào.</div></div>' +
      '<div class="tp-board"><div class="tp-kb"></div><div class="tp-hands"></div></div>' +
      '<div class="finger-legend">' + Object.keys(KB.FINGERS).filter(f => f !== 'R1').map(f => '<button class="fl" data-f="' + f + '" style="--fc:' + KB.FINGERS[f].color + '">' + (f === 'L1' ? 'Hai ngón cái' : KB.fingerLabel(f)) + '</button>').join('') + '</div>' +
      '<p class="center">Đã xem <b id="fCount">0</b>/9 ngón · <button class="btn" id="fDone" disabled>✔ Con đã nhớ</button></p>'));
    bindKidBar();
    const kbEl = $('.tp-kb'), hEl = $('.tp-hands');
    KB.render(kbEl); TM.Hands.render(hEl);
    const seen = new Set();
    const showF = (f) => {
      if (f === 'R1') f = 'L1';
      KB.showFinger(kbEl, f);
      TM.Hands.highlight(hEl, f, { dir: 'home' });
      const keys = Object.values(KB.KEYS).filter(k => k.finger === f && k.lo && k.lo.length === 1 && /[a-z;,.]/.test(k.lo)).map(k => k.lo);
      $('.fi-text').innerHTML = f === 'L1' ? '👍 <b>Hai ngón cái</b> phụ trách <b>phím cách (Space)</b>.' :
        '<b style="color:' + KB.FINGERS[f].color + '">■</b> <b>' + KB.fingerLabel(f) + '</b> nghỉ ở phím <b>' + KB.KEYS[KB.HOME_KEY[f]].lo.toUpperCase() + '</b> và gõ các phím: ' + keys.map(c => keyChip(c)).join(' ');
      seen.add(f);
      $$('.fl').forEach(b => b.classList.toggle('on', b.dataset.f === f));
      $('#fCount').textContent = seen.size;
      if (seen.size >= 9) $('#fDone').disabled = false;
      TM.Audio.play('ok');
    };
    TM.Hands.onFingerClick(hEl, showF);
    $$('.fl').forEach(b => b.addEventListener('click', () => showF(b.dataset.f)));
    $$('.vkey', kbEl).forEach(el => el.addEventListener('click', () => { const k = KB.KEYS[el.dataset.code]; if (k && k.finger) showF(k.finger); }));
    setKeys(e => {
      const k = KB.KEYS[e.code];
      if (k && k.finger && !e.repeat) { e.preventDefault(); showF(e.code === 'Space' ? 'L1' : k.finger); }
    });
    $('#fDone').addEventListener('click', () => completeIntro(ls, 'Con đã biết mỗi ngón tay phụ trách phím nào.'));
  }

  // 1-4 Đặt tay vào hàng cơ sở
  function showHomePlace(ls) {
    const seq = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';', ' '];
    render(introFrame(ls,
      '<div class="card hp-steps"><ol><li>Tìm hai phím có <b>gờ nổi</b>: <b>F</b> và <b>J</b>. Đặt hai <b>ngón trỏ</b> lên đó.</li><li>Ba ngón còn lại của mỗi tay đặt tự nhiên lên các phím bên cạnh: tay trái <b>A S D</b>, tay phải <b>K L ;</b></li><li>Hai <b>ngón cái</b> nghỉ nhẹ trên <b>phím cách</b>.</li><li>Bây giờ nhấn lần lượt từng phím mà ứng dụng tô sáng, <b>không nhìn xuống tay</b> nhé!</li></ol></div>' +
      '<div class="hp-seq">' + seq.map((c, i) => '<span class="hp-k" data-i="' + i + '">' + (c === ' ' ? '␣' : c.toUpperCase()) + '</span>').join('') + '</div>' +
      '<div class="tp-hint"><span class="mascot">🦉</span><div class="tp-hint-text"></div></div>' +
      '<div class="tp-board"><div class="tp-kb"></div><div class="tp-hands"></div></div>' +
      '<p class="center">Lượt <b id="hpRound">1</b>/3</p>'));
    bindKidBar();
    const kbEl = $('.tp-kb'), hEl = $('.tp-hands');
    KB.render(kbEl); TM.Hands.render(hEl);
    let i = 0, round = 1;
    const show = () => {
      const ch = seq[i];
      KB.highlight(kbEl, ch);
      const info = KB.keyInfo(ch);
      TM.Hands.highlight(hEl, info.finger, { dir: 'home', keyText: ch === ' ' ? '␣' : ch.toUpperCase() });
      $('.tp-hint-text').innerHTML = KB.describe(ch);
      $$('.hp-k').forEach((k, j) => { k.classList.toggle('cur', j === i); k.classList.toggle('ok', j < i); });
    };
    show();
    setKeys(e => {
      if (e.repeat) { e.preventDefault(); return; }
      if (TM.VN.isImeEvent(e)) { $('.tp-hint-text').innerHTML = '🔤 Hãy tắt bộ gõ tiếng Việt (chuyển sang chữ E) nhé.'; return; }
      const ch = KB.charFromEvent(e);
      if (ch == null) return;
      e.preventDefault();
      if (ch.toLowerCase() === seq[i]) {
        KB.flash(kbEl, e.code, true);
        TM.Audio.play('ok');
        i++;
        if (i >= seq.length) {
          round++;
          TM.Audio.play('word');
          if (round > 3) { setKeys(() => {}); completeIntro(ls, 'Tay con đã biết đường về "nhà" rồi! 🏠'); return; }
          $('#hpRound').textContent = round;
          i = 0;
          if (round === 3) toast('Lượt cuối: thử nhắm mắt và gõ xem nào! 😎', 3000);
        }
        show();
      } else {
        KB.flash(kbEl, e.code, false);
        TM.Audio.play('bad');
        $('.tp-hint-text').innerHTML = '🙈 Chưa đúng rồi. ' + KB.describe(seq[i]);
      }
    });
  }

  // =========================================================
  // 8. TRÒ CHƠI BONG BÓNG
  // =========================================================
  function learnedPool(p) {
    const cur = ST.currentLesson(p);
    const all = C.allLessons();
    const idx = all.findIndex(l => l.id === cur.id);
    let pool = '';
    for (let i = idx; i >= 0; i--) if (all[i].pool) { pool = all[i].pool; break; }
    // bài đang học được tính là đã biết để luyện thêm
    if (cur.pool) pool = cur.pool;
    return pool.replace(/[^a-z]/g, '').length >= 2 ? pool : 'fjdksla';
  }

  function showGameSetup() {
    const p = prof();
    const pool = learnedPool(p);
    render('<div class="screen game-setup">' + kidBar('game') + '<main><section class="card center-card"><h2>🫧 Bong bóng chữ</h2>' +
      '<p>Bong bóng mang chữ cái bay lên. Gõ đúng chữ để làm vỡ bong bóng trước khi nó bay mất!</p>' +
      '<p>Các chữ trong trò chơi: ' + pool.replace(/[^a-z]/g, '').split('').map(c => keyChip(c)).join(' ') + '</p>' +
      '<div class="form-row"><label>Tốc độ bay</label>' + seg('gSpeed', [['slow', '🐢 Chậm'], ['medium', '🐇 Vừa'], ['fast', '🚀 Nhanh']], p.settings.speed) + '</div>' +
      '<div class="form-row"><label>Thời gian</label>' + seg('gDur', [['60', '1 phút'], ['120', '2 phút'], ['180', '3 phút']], '60') + '</div>' +
      '<div class="form-row"><label>Gợi ý ngón tay</label>' + seg('gHint', [['1', 'Có'], ['0', 'Không']], p.settings.fingerHints ? '1' : '0') + '</div>' +
      '<button class="btn big" id="gStart">▶ Chơi ngay</button></section></main></div>');
    bindKidBar();
    bindSegs();
    $('#gStart').addEventListener('click', () => {
      TM.Audio.unlock();
      startGame({ letters: pool, speed: segVal('gSpeed'), duration: +segVal('gDur'), hints: segVal('gHint') === '1' });
    });
  }
  function startGame(o) {
    render('<div class="screen typing game"><div class="tp-top"><button class="btn ghost small" id="gBack">← Thoát</button><div class="tp-title">🫧 Bong bóng chữ <span class="chip">' + SPEED_NAMES[o.speed] + '</span></div>' +
      '<div class="tp-stats"><span>⏱ <b class="gm-time">1:00</b></span><span>🎯 Trúng <b class="gm-score">0</b></span><span>💨 Bay mất <b class="gm-miss">0</b></span></div><span></span></div>' +
      '<div class="gm-area"><div class="gm-start">Gõ chữ trên bong bóng! 🫧</div></div><div class="tp-banner"></div>' +
      '<div class="tp-board"><div class="tp-kb"></div><div class="tp-hands"></div></div></div>');
    const root = $('.game');
    KB.render($('.tp-kb', root)); TM.Hands.render($('.tp-hands', root));
    if (!o.hints) $('.tp-hands', root).style.display = 'none';
    setTimeout(() => { const s = $('.gm-start'); if (s) s.remove(); }, 1500);
    running = TM.Game.create({
      root, letters: o.letters, speed: o.speed, duration: o.duration, hints: o.hints,
      onFinish: (res) => {
        running = null;
        const p = prof();
        S.addSession(p, res);
        const badges = ST.checkBadges(p, res);
        S.save(true);
        showResult({ id: 'game', title: 'Bong bóng chữ' }, 'game', res, badges, { gameOpts: o }, 0);
      }
    });
    $('#gBack').addEventListener('click', () => { if (running) running.quit(); running = null; showGameSetup(); });
  }

  // =========================================================
  // 9. GÕ THEO THỜI GIAN / KIỂM TRA TỐC ĐỘ
  // =========================================================
  function showTimedSetup() {
    const p = prof();
    const cur = ST.currentLesson(p);
    const allLetters = cur.level >= 5;
    render('<div class="screen timed-setup">' + kidBar('timed') + '<main><section class="card center-card"><h2>⏱️ Gõ theo thời gian</h2>' +
      '<p>Gõ liên tục trong khoảng thời gian chọn. Hãy nhớ: <b>chính xác trước, nhanh sau</b>!</p>' +
      '<div class="form-row"><label>Thời gian</label>' + seg('tDur', [['60', '1 phút'], ['180', '3 phút'], ['300', '5 phút'], ['600', '10 phút'], ['900', '15 phút']], String(p.settings.timedDuration || 60)) + '</div>' +
      '<div class="form-row"><label>Nội dung</label>' + seg('tKind', [['learned', 'Phím con đã học'], ['en', 'Đoạn văn tiếng Anh'], ['vi', 'Đoạn văn tiếng Việt']], allLetters ? 'en' : 'learned') + '</div>' +
      (allLetters ? '' : '<p class="small muted">Con chưa học hết bảng chữ cái, nên chọn "Phím con đã học" sẽ dễ hơn.</p>') +
      '<div class="form-row"><label>Chế độ</label>' + seg('tMode', [['practice', '✍️ Luyện tập'], ['test', '🧠 Kiểm tra (không gợi ý)']], 'practice') + '</div>' +
      '<button class="btn big" id="tStart">▶ Bắt đầu</button></section></main></div>');
    bindKidBar();
    bindSegs();
    $('#tStart').addEventListener('click', () => {
      TM.Audio.unlock();
      const dur = +segVal('tDur');
      p.settings.timedDuration = dur; S.save();
      const kind = segVal('tKind');
      let lesson, lang = 'en';
      if (kind === 'learned') lesson = { id: 'timed', title: 'Gõ theo thời gian', pool: learnedPool(p), plan: allLetters ? ['words'] : ['mix', 'words'], newKeys: '' };
      else if (kind === 'en') lesson = { id: 'timed', title: 'Đoạn văn tiếng Anh', pool: C.findLesson('7-1').pool, plan: ['paraEn', 'speedEn', 'sentEn'], textLevel: 1 + Math.floor(Math.random() * 4), newKeys: '' };
      else { lesson = { id: 'timed', title: 'Đoạn văn tiếng Việt', pool: '', plan: ['paraVi', 'sentVi'], newKeys: '', lang: 'vi' }; lang = 'vi'; }
      const text = C.generate(lesson, p.settings, { timed: true, duration: dur });
      startLesson(lesson, segVal('tMode'), { text, duration: dur, sessionMode: 'timed', title: '⏱️ ' + lesson.title, lang, back: showTimedSetup });
    });
  }

  // =========================================================
  // 10. LUYỆN PHÍM YẾU & BÀI CỦA BỐ MẸ
  // =========================================================
  function startWeakPractice(keysArg) {
    const p = prof();
    const keys = Array.isArray(keysArg) ? keysArg : ST.weakKeys(p, 5).map(w => w.ch);
    const letters = keys.map(k => TM.VN.stripMarks(k).toLowerCase()).filter(k => /[a-z;,.]/.test(k));
    if (!letters.length) { toast('Chưa có phím yếu nào để luyện. Giỏi lắm!'); return showHome(); }
    const pool = learnedPool(p) + letters.join('');
    const lesson = { id: 'weak', title: 'Luyện phím yếu', pool: Array.from(new Set(pool.split(''))).join(''), plan: ['weak'], newKeys: letters.join('') };
    const text = C.generate(lesson, p.settings, { weakKeys: letters });
    startLesson(lesson, 'guide', { text, sessionMode: 'weak', title: '💪 Luyện phím: ' + letters.map(c => c.toUpperCase()).join(' '), back: showHome });
  }

  function showCustomList() {
    const list = S.get().customLessons;
    render('<div class="screen map">' + kidBar('map') + '<main><button class="btn ghost small" data-go="map">← Bản đồ</button><h2>💌 Bài của bố mẹ</h2><div class="lesson-list">' +
      list.map((c, i) => '<button class="lesson-row" data-i="' + i + '" style="--c:#8bc34a"><span class="ln">' + (i + 1) + '</span><span class="lt"><b>' + esc(c.title) + '</b><small>' + (c.lang === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh') + ' · ' + c.text.length + ' ký tự</small></span><span class="lr"></span></button>').join('') +
      '</div></main></div>');
    bindKidBar();
    $$('.lesson-row').forEach(b => b.addEventListener('click', () => {
      const c = list[+b.dataset.i];
      const lesson = { id: c.id, title: c.title, pool: '', plan: [], newKeys: '', lang: c.lang };
      const modes = modal('<h2>' + esc(c.title) + '</h2><div class="modes">' + modeBtn('guide', '👀', 'Hướng dẫn', 'Có gợi ý đầy đủ', 'guide') + modeBtn('practice', '✍️', 'Luyện tập', 'Gợi ý khi cần', '') + modeBtn('test', '🧠', 'Kiểm tra', 'Không gợi ý', '') + '</div>' + (c.lang === 'vi' ? viNote(prof()) : ''));
      const vs = $('#viInputSel', modes.el);
      if (vs) vs.addEventListener('change', () => { prof().settings.viInput = vs.value; S.save(); });
      $$('.mode-btn', modes.el).forEach(mb => mb.addEventListener('click', () => {
        modes.close();
        startLesson(lesson, mb.dataset.mode, { text: c.text.replace(/\s+/g, ' ').trim(), keepText: true, sessionMode: 'custom', title: '💌 ' + c.title, lang: c.lang, back: showCustomList });
      }));
    }));
  }

  // =========================================================
  // 11. THÀNH TÍCH (dùng cho bé và phụ huynh)
  // =========================================================
  function statsHtml(p, forParent) {
    const sum = ST.summary(p);
    const weak = ST.weakKeys(p, 8);
    const wf = ST.weakFingers(p).slice(0, 3);
    return '<div class="tiles">' +
      tile('📚', sum.sessions, 'Số buổi luyện') + tile('📅', sum.days, 'Số ngày đã học') + tile('⏰', ST.fmtMin(sum.totalMin), 'Tổng thời gian') +
      tile('⚡', sum.wpm || '—', 'Tốc độ hiện tại (từ/phút)') + tile('🎯', sum.acc ? sum.acc + '%' : '—', 'Chính xác (5 bài gần nhất)') + tile('🏁', 'Cấp ' + sum.current.level, esc(sum.current.title)) +
      '</div>' +
      '<div class="chart-grid">' +
      '<div class="card"><h3>🎯 Độ chính xác theo ngày (%)</h3><div class="ch-acc"></div></div>' +
      '<div class="card"><h3>⚡ Tốc độ theo ngày (từ/phút)</h3><div class="ch-wpm"></div></div>' +
      '<div class="card"><h3>⏰ Số phút luyện mỗi ngày</h3><div class="ch-min"></div></div>' +
      '<div class="card"><h3>📆 Số phút luyện theo tuần</h3><div class="ch-week"></div></div>' +
      '</div>' +
      '<div class="two-col"><div class="card"><h3>⌨️ Phím còn yếu</h3>' + (weak.length ? '<div class="weak-list">' + weak.map(w => keyChip(w.ch, Math.round(w.rate * 100) + '% sai')).join(' ') + '</div>' : '<p class="muted">Chưa có phím yếu.</p>') +
      '<h3>✋ Ngón tay còn yếu</h3><div class="tp-hands stat-hands"></div>' + (wf.length ? '<p class="small">' + wf.map(f => '<b>' + KB.fingerLabel(f.f) + '</b> (' + Math.round(f.rate * 100) + '% sai)').join(', ') + '</p>' : '<p class="muted small">Chưa đủ dữ liệu.</p>') + '</div>' +
      '<div class="card"><h3>🏅 Huy hiệu (' + sum.badges + '/' + ST.BADGES.length + ')</h3><div class="badges">' +
      ST.BADGES.map(b => '<div class="badge' + (p.badges[b.id] ? ' got' : '') + '" title="' + esc(b.desc) + '"><span>' + b.icon + '</span><small>' + esc(b.name) + '</small></div>').join('') + '</div></div></div>' +
      '<div class="card"><h3>📜 Lịch sử luyện tập</h3>' + historyTable(p, forParent ? 40 : 15) + '</div>';
  }
  function historyTable(p, n) {
    const rows = p.sessions.slice(-n).reverse();
    if (!rows.length) return '<p class="muted">Chưa có buổi luyện nào.</p>';
    return '<div class="table-wrap"><table class="hist"><thead><tr><th>Thời điểm</th><th>Bài</th><th>Chế độ</th><th>Phím gõ</th><th>Sai</th><th>Chính xác</th><th>Tốc độ</th><th>Thời gian</th><th>Kết quả</th></tr></thead><tbody>' +
      rows.map(s => {
        const d = new Date(s.t);
        return '<tr><td>' + d.getDate() + '/' + (d.getMonth() + 1) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '</td><td>' + esc(s.title || s.lessonId) + '</td><td>' + (MODE_NAMES[s.mode] || s.mode) + '</td><td>' + (s.keystrokes || 0) + '</td><td>' + (s.errors || 0) + '</td><td>' + (s.mode === 'intro' ? '—' : Math.round(s.acc) + '%') + '</td><td>' + (s.mode === 'intro' ? '—' : Math.round(s.wpm) + ' từ/phút') + '</td><td>' + ST.fmtSec(s.sec) + '</td><td>' + (s.passed ? '✅ Đạt' : s.mode === 'game' ? '🫧 ' + s.correct : s.completed ? '🔁 Luyện thêm' : '⏹ Dừng') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function drawStats(p, root) {
    const days = ST.dailySeries(p, 14);
    const weeks = ST.weeklySeries(p, 8);
    ST.lineChart($('.ch-acc', root), days.map(d => ({ label: d.label, value: d.acc })), { color: '#00b894', unit: '%', min: 0, max: 100 });
    ST.lineChart($('.ch-wpm', root), days.map(d => ({ label: d.label, value: d.wpm })), { color: '#257de0', unit: 'từ/phút' });
    ST.barChart($('.ch-min', root), days.map(d => ({ label: d.label, value: d.min })), { color: '#f47230', unit: 'phút', goal: p.dailyGoal });
    ST.barChart($('.ch-week', root), weeks.map(d => ({ label: d.label, value: d.min })), { color: '#6a4ce2', unit: 'phút' });
    const hEl = $('.stat-hands', root);
    TM.Hands.render(hEl);
    const heat = {};
    const wf = ST.weakFingers(p);
    const mx = Math.max(0.01, ...wf.map(f => f.rate));
    wf.forEach(f => { heat[f.f] = f.rate / mx; });
    TM.Hands.setHeat(hEl, heat);
  }
  function showStats() {
    const p = prof();
    render('<div class="screen stats">' + kidBar('stats') + '<main><h2>🏅 Thành tích của ' + esc(p.name) + '</h2>' + statsHtml(p, false) + '</main></div>');
    bindKidBar();
    drawStats(p, app);
  }

  // =========================================================
  // 12. CÀI ĐẶT
  // =========================================================
  function seg(name, opts, val) {
    return '<div class="seg" data-name="' + name + '">' + opts.map(o => '<button type="button" class="' + (String(o[0]) === String(val) ? 'on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
  }
  function bindSegs(onChange) {
    $$('.seg').forEach(s => $$('button', s).forEach(b => b.addEventListener('click', () => {
      $$('button', s).forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      TM.Audio.play('click');
      onChange && onChange(s.dataset.name, b.dataset.v);
    })));
  }
  function segVal(name) { const b = $('.seg[data-name="' + name + '"] button.on'); return b ? b.dataset.v : null; }

  function settingsForm(p) {
    const s = p.settings, so = s.sound;
    return '<div class="settings-grid">' +
      '<div class="card"><h3>✍️ Luyện tập</h3>' +
      '<div class="form-row"><label>Tốc độ luyện tập<small>Chậm: chữ hiện dần từng từ, gợi ý hiện sớm. Nhanh: hiện cả đoạn.</small></label>' + seg('speed', [['slow', SPEED_NAMES.slow], ['medium', SPEED_NAMES.medium], ['fast', SPEED_NAMES.fast]], s.speed) + '</div>' +
      '<div class="form-row"><label>Số ký tự mỗi bài</label>' + seg('length', [['30', '30'], ['40', '40'], ['60', '60'], ['80', '80'], ['120', '120'], ['200', '200']], s.length) + '</div>' +
      '<div class="form-row"><label>Độ khó bài tập<small>Dễ: nhóm chữ ngắn, lặp nhiều. Khó: nhóm dài, ngẫu nhiên.</small></label>' + seg('difficulty', [['1', '😊 Dễ'], ['2', '🙂 Vừa'], ['3', '😎 Khó']], s.difficulty) + '</div>' +
      '<div class="form-row"><label>Thời gian bài tính giờ</label>' + seg('timedDuration', [['60', '1 phút'], ['180', '3 phút'], ['300', '5 phút'], ['600', '10 phút'], ['900', '15 phút']], s.timedDuration) + '</div>' +
      '<div class="form-row"><label>Gõ dấu tiếng Việt</label>' + seg('viInput', [['telex', 'Telex trong app'], ['ime', 'UniKey/EVKey']], s.viInput) + '</div>' +
      '</div>' +
      '<div class="card"><h3>👀 Gợi ý trên màn hình</h3>' +
      '<div class="form-row"><label>Gợi ý ngón tay (hình bàn tay)</label>' + seg('fingerHints', [['true', 'Có'], ['false', 'Không']], String(s.fingerHints)) + '</div>' +
      '<div class="form-row"><label>Hiện bàn phím ảo</label>' + seg('showKeyboard', [['true', 'Có'], ['false', 'Không']], String(s.showKeyboard)) + '</div>' +
      '<div class="form-row"><label>Hiện hình bàn tay</label>' + seg('showHands', [['true', 'Có'], ['false', 'Không']], String(s.showHands)) + '</div>' +
      '<div class="form-row"><label>Tô màu phím theo ngón</label>' + seg('colorKeys', [['true', 'Có'], ['false', 'Không']], String(s.colorKeys)) + '</div>' +
      '</div>' +
      '<div class="card"><h3>🔊 Âm thanh</h3>' +
      '<div class="form-row"><label>Âm thanh đúng / sai</label>' + seg('sfx', [['true', 'Bật'], ['false', 'Tắt']], String(so.sfx)) + '</div>' +
      '<div class="form-row"><label>Nhạc nền khi luyện</label>' + seg('music', [['true', 'Bật'], ['false', 'Tắt']], String(so.music)) + '</div>' +
      '<div class="form-row"><label>Chủ đề âm thanh</label>' + seg('theme', Object.entries(TM.Audio.THEMES).map(([k, v]) => [k, v.name]), so.theme) + '</div>' +
      '<div class="form-row"><label>Âm lượng chung</label><input type="range" min="0" max="1" step="0.05" id="vol" value="' + so.volume + '"></div>' +
      '<div class="form-row"><label>Âm lượng hiệu ứng</label><input type="range" min="0" max="1" step="0.05" id="sfxVol" value="' + so.sfxVolume + '"></div>' +
      '<div class="form-row"><label>Âm lượng nhạc nền</label><input type="range" min="0" max="1" step="0.05" id="musicVol" value="' + so.musicVolume + '"></div>' +
      '<div class="form-row"><label>Nghe thử</label><div class="btn-row"><button class="btn small" data-snd="ok">Đúng</button><button class="btn small" data-snd="bad">Sai</button><button class="btn small" data-snd="word">Xong từ</button><button class="btn small" data-snd="finish">Xong bài</button><button class="btn small" data-snd="reward">Huy hiệu</button><button class="btn small" id="musicTest">🎵 Nhạc nền</button></div></div>' +
      '</div></div>';
  }
  function bindSettings(p, onSaved) {
    const s = p.settings;
    bindSegs((name, v) => {
      if (['sfx', 'music', 'theme'].includes(name)) s.sound[name] = name === 'theme' ? v : v === 'true';
      else if (['fingerHints', 'showKeyboard', 'showHands', 'colorKeys'].includes(name)) s[name] = v === 'true';
      else if (['length', 'difficulty', 'timedDuration'].includes(name)) s[name] = +v;
      else s[name] = v;
      S.save();
      if (S.active() === p) applyProfile(p);
      onSaved && onSaved();
    });
    [['vol', 'volume'], ['sfxVol', 'sfxVolume'], ['musicVol', 'musicVolume']].forEach(([id, key]) => {
      $('#' + id).addEventListener('input', e => { s.sound[key] = +e.target.value; S.save(); TM.Audio.configure(s.sound); });
      $('#' + id).addEventListener('change', () => TM.Audio.play('ok'));
    });
    $$('[data-snd]').forEach(b => b.addEventListener('click', () => { TM.Audio.configure(Object.assign({}, s.sound, { sfx: true })); TM.Audio.play(b.dataset.snd); TM.Audio.configure(s.sound); }));
    $('#musicTest').addEventListener('click', () => {
      if (TM.Audio.isMusicOn()) { TM.Audio.stopMusic(); return; }
      TM.Audio.configure(Object.assign({}, s.sound, { music: true }));
      TM.Audio.startMusic();
      timers.push(setTimeout(() => { TM.Audio.stopMusic(); TM.Audio.configure(s.sound); }, 8000));
    });
  }
  function showSettings() {
    const p = prof();
    render('<div class="screen settings">' + kidBar('settings') + '<main><h2>⚙️ Cài đặt của ' + esc(p.name) + '</h2><p class="muted">Thay đổi được lưu ngay. Mỗi bạn có cài đặt riêng.</p>' + settingsForm(p) + '</main></div>');
    bindKidBar();
    bindSettings(p);
  }

  // =========================================================
  // 13. KHU PHỤ HUYNH
  // =========================================================
  function showParent(tab) {
    const d = S.get();
    if (!parentUnlocked) {
      if (d.parent.pin) {
        render('<div class="screen parent-gate"><section class="card center-card"><h2>🔐 Khu phụ huynh</h2><p>Nhập mã PIN của bố mẹ</p><input type="password" inputmode="numeric" maxlength="8" id="pin" class="pin-input" autofocus><div class="btn-row"><button class="btn" id="pinOk">Mở</button><button class="btn ghost" data-go="profiles">Quay lại</button></div><p class="small muted">Quên PIN? Xem mục "Quên mã PIN" trong HUONG-DAN-SU-DUNG.md.</p></section></div>');
        const ok = () => { if ($('#pin').value === d.parent.pin) { parentUnlocked = true; showParent(tab); } else { toast('Mã PIN chưa đúng'); $('#pin').value = ''; } };
        $('#pinOk').addEventListener('click', ok);
        $('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
        setTimeout(() => { const el = $('#pin'); if (el) el.focus(); }, 50);
        return;
      }
      // chưa đặt PIN: câu hỏi nhanh để trẻ nhỏ không vào nhầm
      const a = 6 + Math.floor(Math.random() * 7), b = 11 + Math.floor(Math.random() * 8);
      render('<div class="screen parent-gate"><section class="card center-card"><h2>👨‍👩‍👧 Khu phụ huynh</h2><p>Câu hỏi dành cho bố mẹ: <b>' + a + ' × ' + b + ' = ?</b></p><input type="number" id="gate" class="pin-input"><div class="btn-row"><button class="btn" id="gateOk">Vào</button><button class="btn ghost" data-go="profiles">Quay lại</button></div><p class="small muted">Bố mẹ có thể đặt mã PIN trong mục Cài đặt chung.</p></section></div>');
      const ok = () => { if (+$('#gate').value === a * b) { parentUnlocked = true; showParent(tab); } else toast('Chưa đúng rồi'); };
      $('#gateOk').addEventListener('click', ok);
      $('#gate').addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      setTimeout(() => { const el = $('#gate'); if (el) el.focus(); }, 50);
      return;
    }
    const tabs = [['overview', '📊 Tổng quan'], ['kid-chau', ''], ['custom', '💌 Bài học riêng'], ['backup', '☁️ Kho chung & sao lưu'], ['general', '⚙️ Cài đặt chung']];
    const kidTabs = d.profiles.map(p => ['kid-' + p.id, p.avatar + ' ' + p.name]);
    const allTabs = [tabs[0]].concat(kidTabs, tabs.slice(2));
    render('<div class="screen parent"><header class="parentbar"><h1>👨‍👩‍👧 Khu phụ huynh</h1><nav>' +
      allTabs.map(t => '<button class="nav' + (tab === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') +
      '</nav><button class="btn ghost small" id="pLock">🔒 Thoát</button></header><main class="parent-main"></main></div>');
    $$('.parentbar [data-tab]').forEach(b => b.addEventListener('click', () => showParent(b.dataset.tab)));
    $('#pLock').addEventListener('click', () => { parentUnlocked = false; showProfiles(); });
    const main = $('.parent-main');
    curScreen = 'parent-' + tab;
    if (tab === 'overview') parentOverview(main);
    else if (tab.startsWith('kid-')) parentKid(main, tab.slice(4));
    else if (tab === 'custom') parentCustom(main);
    else if (tab === 'backup') parentBackup(main);
    else if (tab === 'general') parentGeneral(main);
  }

  function parentOverview(main) {
    const d = S.get();
    const lastB = d.parent.lastBackup;
    const web = TM.Sync && TM.Sync.mode() !== 'local';
    const backupWarn = !web && (!lastB || Date.now() - lastB > 7 * 86400000);
    main.innerHTML =
      (backupWarn ? '<div class="notice">💾 ' + (lastB ? 'Lần sao lưu gần nhất: ' + new Date(lastB).toLocaleDateString('vi-VN') + '.' : 'Chưa sao lưu dữ liệu lần nào.') + ' Nên sao lưu mỗi tuần. <button class="btn small" id="quickBackup">Sao lưu ngay</button></div>' : '') +
      '<div class="kid-overview">' + d.profiles.map(p => {
        const sum = ST.summary(p);
        const weak = ST.weakKeys(p, 5);
        const goalPct = Math.min(100, Math.round(sum.todayMin / p.dailyGoal * 100));
        return '<div class="card kid-card" style="--c:' + p.color + '"><div class="kc-head"><span class="avatar big" style="background:' + p.color + '">' + p.avatar + '</span><div><h3>' + esc(p.name) + '</h3><small>Đang học: Cấp ' + sum.current.level + ' – ' + esc(sum.current.title) + '</small></div></div>' +
          '<table class="kv"><tr><td>Số buổi học</td><td><b>' + sum.sessions + '</b> (' + sum.days + ' ngày)</td></tr>' +
          '<tr><td>Tổng thời gian</td><td><b>' + ST.fmtMin(sum.totalMin) + '</b></td></tr>' +
          '<tr><td>Hôm nay</td><td><b>' + ST.fmtMin(sum.todayMin) + '</b> / mục tiêu ' + p.dailyGoal + ' phút <span class="mini-goal"><span style="width:' + goalPct + '%"></span></span></td></tr>' +
          '<tr><td>Tốc độ hiện tại</td><td><b>' + (sum.wpm || '—') + '</b> từ/phút (tốt nhất ' + (sum.bestWpm || '—') + ')</td></tr>' +
          '<tr><td>Độ chính xác</td><td><b>' + (sum.acc ? sum.acc + '%' : '—') + '</b> (5 bài gần nhất)</td></tr>' +
          '<tr><td>Chuỗi ngày học</td><td>' + (sum.streak ? '🔥 ' + sum.streak + ' ngày' : '—') + '</td></tr>' +
          '<tr><td>Sao · Huy hiệu</td><td>⭐ ' + sum.stars + ' · 🏅 ' + sum.badges + '</td></tr>' +
          '<tr><td>Phím còn yếu</td><td>' + (weak.length ? weak.map(w => keyChip(w.ch)).join(' ') : '—') + '</td></tr></table>' +
          '<div class="kc-levels">' + C.LEVELS.map(l => { const pr = ST.levelProgress(p, l); return '<span title="Cấp ' + l.id + ': ' + esc(l.title) + '" class="lvdot' + (pr.done === pr.total ? ' full' : pr.done ? ' half' : '') + '" style="--c:' + l.color + '">' + l.id + '</span>'; }).join('') + '</div>' +
          '<button class="btn small" data-kid="' + p.id + '">Xem chi tiết →</button></div>';
      }).join('') + '</div>' +
      familyBoard() +
      '<div class="card"><h3>📌 Gợi ý cho bố mẹ</h3><ul class="tips"><li>Mỗi ngày 10–15 phút đều đặn hiệu quả hơn 1 giờ mỗi tuần.</li><li>Khen độ chính xác trước, tốc độ sau. Ứng dụng chỉ mở bài mới khi bé đạt độ chính xác đặt trong "Cài đặt chung".</li><li>Nếu bé hay nhìn bàn phím, cho bé luyện chế độ <b>Kiểm tra</b> hoặc tắt bàn phím ảo trong cài đặt của bé.</li><li>Ngồi cạnh bé ở các bài cấp 1 để chỉnh tư thế và cách đặt tay.</li></ul></div>';
    $$('[data-kid]', main).forEach(b => b.addEventListener('click', () => showParent('kid-' + b.dataset.kid)));
    const qb = $('#quickBackup', main);
    if (qb) qb.addEventListener('click', () => { S.download(S.backupFileName(), S.exportJson()); toast('💾 Đã tải file sao lưu về máy'); showParent('overview'); });
  }

  function parentKid(main, id) {
    const p = S.profile(id);
    if (!p) return parentOverview(main);
    main.innerHTML =
      '<div class="card kid-edit"><div class="kc-head"><span class="avatar big" style="background:' + p.color + '">' + p.avatar + '</span><div><h2>' + esc(p.name) + '</h2></div></div>' +
      '<div class="form-row"><label>Tên hiển thị</label><input type="text" id="kName" value="' + esc(p.name) + '" maxlength="20"></div>' +
      '<div class="form-row"><label>Hình đại diện</label><div class="avatar-pick">' + S.AVATARS.map(a => '<button class="' + (a === p.avatar ? 'on' : '') + '" data-a="' + a + '">' + a + '</button>').join('') + '</div></div>' +
      '<div class="form-row"><label>Màu riêng</label><div class="color-pick">' + S.COLORS.map(c => '<button class="' + (c === p.color ? 'on' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>').join('') + '</div></div>' +
      '<div class="form-row"><label>Mục tiêu luyện mỗi ngày</label>' + seg('goal', [['5', '5 phút'], ['10', '10 phút'], ['15', '15 phút'], ['20', '20 phút'], ['30', '30 phút']], p.dailyGoal) + '</div>' +
      '<div class="btn-row"><button class="btn" id="kSave">💾 Lưu tên & hình</button><button class="btn ghost" id="kUnlock">🔓 Mở khoá tất cả bài</button><button class="btn danger" id="kReset">🗑 Xoá dữ liệu học của ' + esc(p.name) + '</button></div></div>' +
      '<h2>📊 Báo cáo học tập</h2>' + statsHtml(p, true) +
      '<h2>⚙️ Cài đặt luyện tập của ' + esc(p.name) + '</h2>' + settingsForm(p);
    let av = p.avatar, col = p.color;
    $$('.avatar-pick button', main).forEach(b => b.addEventListener('click', () => { av = b.dataset.a; $$('.avatar-pick button', main).forEach(x => x.classList.toggle('on', x === b)); }));
    $$('.color-pick button', main).forEach(b => b.addEventListener('click', () => { col = b.dataset.c; $$('.color-pick button', main).forEach(x => x.classList.toggle('on', x === b)); }));
    $('#kSave', main).addEventListener('click', () => {
      const n = $('#kName', main).value.trim();
      if (!n) return toast('Tên không được để trống');
      p.name = n; p.avatar = av; p.color = col; S.save(true);
      toast('✔ Đã lưu'); showParent('kid-' + id);
    });
    $('#kUnlock', main).addEventListener('click', () => {
      const m = modal('<h2>Mở khoá tất cả bài?</h2><p>Dùng khi bé đã biết gõ 10 ngón và muốn học vượt cấp. Các bài sẽ được đánh dấu "đã qua" (không có sao).</p><div class="btn-row"><button class="btn" id="uOk">Mở khoá</button><button class="btn ghost" data-close>Huỷ</button></div>');
      $('#uOk', m.el).addEventListener('click', () => {
        C.allLessons().forEach(l => { const r = p.lessons[l.id] || (p.lessons[l.id] = { best: 0, bestWpm: 0, stars: 0, attempts: 0 }); r.done = true; });
        S.save(true); m.close(); toast('🔓 Đã mở khoá'); showParent('kid-' + id);
      });
    });
    $('#kReset', main).addEventListener('click', () => {
      const m = modal('<h2>⚠️ Xoá toàn bộ dữ liệu học của ' + esc(p.name) + '?</h2><p>Tiến độ, lịch sử, huy hiệu sẽ bị xoá và <b>không thể hoàn tác</b> (trừ khi bố mẹ có file sao lưu). Hai bạn còn lại không bị ảnh hưởng.</p><p>Gõ chữ <b>XOA</b> để xác nhận:</p><input type="text" id="rConf"><div class="btn-row"><button class="btn danger" id="rOk">Xoá</button><button class="btn ghost" data-close>Huỷ</button></div>');
      $('#rOk', m.el).addEventListener('click', () => {
        if ($('#rConf', m.el).value.trim().toUpperCase() !== 'XOA') return toast('Hãy gõ XOA để xác nhận');
        S.resetProfile(id); m.close(); toast('Đã xoá dữ liệu học của ' + p.name); showParent('kid-' + id);
      });
    });
    drawStats(p, main);
    bindSettings(p);
    // seg "goal" được xử lý riêng (bindSettings coi như cài đặt khác)
    $$('.seg[data-name="goal"] button', main).forEach(b => b.addEventListener('click', () => { p.dailyGoal = +b.dataset.v; delete p.settings.goal; S.save(true); }));
  }

  function parentCustom(main) {
    const d = S.get();
    main.innerHTML = '<div class="card"><h2>💌 Bài học riêng của bố mẹ</h2><p class="muted">Bố mẹ có thể tự soạn bài (ví dụ: bài đọc ở lớp, từ vựng tiếng Anh đang học). Bài sẽ hiện cho cả 3 bạn trong mục "Bài của bố mẹ" ở bản đồ bài học.</p>' +
      '<div class="form-row"><label>Tên bài</label><input type="text" id="cTitle" maxlength="60" placeholder="Ví dụ: Từ vựng Unit 5"></div>' +
      '<div class="form-row"><label>Ngôn ngữ</label>' + seg('cLang', [['en', 'Tiếng Anh / không dấu'], ['vi', 'Tiếng Việt có dấu']], 'en') + '</div>' +
      '<div class="form-row col"><label>Nội dung bài gõ</label><textarea id="cText" rows="5" placeholder="Nhập đoạn văn cần gõ..."></textarea><small>Chỉ dùng chữ cái, số và dấu câu thông thường trên bàn phím. Xuống dòng sẽ được đổi thành dấu cách.</small></div>' +
      '<button class="btn" id="cAdd">➕ Thêm bài</button></div>' +
      '<div class="card"><h3>Danh sách bài (' + d.customLessons.length + ')</h3>' + (d.customLessons.length ? '<table class="hist"><thead><tr><th>Tên bài</th><th>Ngôn ngữ</th><th>Số ký tự</th><th></th></tr></thead><tbody>' +
        d.customLessons.map((c, i) => '<tr><td>' + esc(c.title) + '</td><td>' + (c.lang === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh') + '</td><td>' + c.text.length + '</td><td><button class="btn small ghost" data-del="' + i + '">Xoá</button></td></tr>').join('') + '</tbody></table>' : '<p class="muted">Chưa có bài nào.</p>') + '</div>' +
      '<div class="card"><h3>📦 Nhập / xuất bài học</h3><p class="small">Xuất các bài riêng ra file để dùng ở máy khác, hoặc nhập file bài học (JSON) theo hướng dẫn trong HUONG-DAN-MO-RONG-GIAO-TRINH.md.</p><div class="btn-row"><button class="btn small" id="cExport">⬇️ Xuất bài học</button><label class="btn small">⬆️ Nhập bài học<input type="file" id="cImport" accept=".json" hidden></label></div></div>';
    bindSegs();
    $('#cAdd', main).addEventListener('click', () => {
      const title = $('#cTitle', main).value.trim();
      let text = $('#cText', main).value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().normalize('NFC');
      text = text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...');
      const lang = segVal('cLang');
      if (!title || !text) return toast('Hãy nhập tên bài và nội dung');
      const bad = Array.from(text).filter(ch => !(KB.keyInfo(ch) || (lang === 'vi' && /[\u00C0-\u1EF9]/.test(ch))));
      if (bad.length) return toast('Có ký tự không gõ được trên bàn phím: ' + esc(Array.from(new Set(bad)).join(' ')), 5000);
      if (lang === 'en' && TM.VN.hasVietnamese(text)) return toast('Nội dung có dấu tiếng Việt – hãy chọn "Tiếng Việt có dấu"', 4000);
      d.customLessons.push({ id: 'c-' + Date.now(), title, text, lang, createdAt: Date.now() });
      S.save(true); toast('✔ Đã thêm bài'); showParent('custom');
    });
    $$('[data-del]', main).forEach(b => b.addEventListener('click', () => { d.customLessons.splice(+b.dataset.del, 1); S.save(true); showParent('custom'); }));
    $('#cExport', main).addEventListener('click', () => S.download('bai-hoc-rieng.json', JSON.stringify({ app: 'go-10-ngon', customLessons: d.customLessons }, null, 1)));
    $('#cImport', main).addEventListener('change', e => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then(t => {
        try {
          const obj = JSON.parse(t);
          const arr = obj.customLessons || obj.lessons || obj;
          if (!Array.isArray(arr)) throw new Error();
          let n = 0;
          arr.forEach(c => { if (c && c.title && c.text) { d.customLessons.push({ id: c.id || 'c-' + Date.now() + '-' + n, title: String(c.title), text: String(c.text).replace(/\s+/g, ' ').trim().normalize('NFC'), lang: c.lang === 'vi' ? 'vi' : 'en', createdAt: Date.now() }); n++; } });
          S.save(true); toast('✔ Đã nhập ' + n + ' bài'); showParent('custom');
        } catch (err) { toast('File không đúng định dạng'); }
      });
    });
  }

  function parentBackup(main) {
    const d = S.get();
    const fb = TM.Sync && TM.Sync.firebase();
    const web = TM.Sync && (fb || TM.Sync.mode() !== 'local');
    const st = TM.Sync ? TM.Sync.status() : null;
    const code = fb ? TM.Sync.familyCode() : '';
    main.innerHTML =
      (fb
        ? '<div class="card"><h2>☁️ Kho chung của cả nhà</h2><p>Kết quả của 3 bạn được lưu vào <b>kho chung riêng tư</b> của gia đình. Mỗi laptop nhập <b>mã gia đình</b> một lần là dùng chung dữ liệu, không cần đăng nhập tài khoản nào. Mất mạng giữa chừng thì kết quả được giữ trên máy và tự gửi khi có mạng lại.</p>' +
          '<p>Trạng thái: <b>' + esc(st.icon + ' ' + st.text) + '</b></p>' +
          (code
            ? '<p>Máy này đang dùng mã: <code>' + esc(code.slice(0, 5)) + '-•••••</code> <button class="btn ghost small" id="fbOut">Đổi mã</button></p>'
            : '<div class="form-row"><label>Mã gia đình<small>Bố mẹ giữ riêng mã này, không đăng lên mạng.</small></label><div class="btn-row"><input id="fbCode" autocomplete="off" spellcheck="false" placeholder="xxxxx-xxxxx-xxxxx-xxxxx-xxxxx" style="min-width:300px"><button class="btn small" id="fbGo">Kết nối</button></div></div>') +
          '</div>'
        : web
        ? '<div class="card"><h2>☁️ Kho chung của cả nhà</h2><p>Bản web này lưu kết quả của 3 bạn vào <b>kho chung riêng tư</b> trên tài khoản Claude của bố mẹ. Mất mạng giữa chừng thì kết quả được giữ trên máy và tự gửi khi có mạng lại.</p>' +
          '<p>Trạng thái: <b>' + esc(st.icon + ' ' + st.text) + '</b></p></div>'
        : '<div class="card"><h2>💻 Dữ liệu trên máy này</h2><p>Bản đang mở là bản chạy từ file trên máy, dữ liệu lưu <b>ngay trong trình duyệt</b>. Muốn đưa kết quả vào kho chung của bản web: tải file sao lưu ở dưới, rồi mở bản web, vào Khu phụ huynh › Sao lưu và chọn "Gộp file sao lưu".</p></div>') +
      '<div class="card"><h2>📥 Gộp file sao lưu cũ' + (web ? ' vào kho chung' : '') + '</h2><p class="small">Thêm các buổi học trong file vào dữ liệu hiện tại. <b>Không xoá gì</b>: buổi học đã có thì bỏ qua, bài học và huy hiệu giữ kết quả tốt nhất. Có thể gộp lần lượt file của nhiều máy.</p><label class="btn">📂 Chọn file sao lưu (.json)<input type="file" id="bMerge" accept=".json,application/json" hidden></label></div>' +
      '<div class="card"><h2>💾 Tải file sao lưu</h2><p class="small">' + (web ? 'Kho chung đã giữ dữ liệu, nhưng thỉnh thoảng (mỗi tháng) tải một bản về máy để phòng khi cần.' : 'Nếu xoá lịch sử duyệt web, đổi máy hoặc đổi trình duyệt, dữ liệu sẽ mất. Nên sao lưu mỗi tuần.') + '</p>' +
      '<p>Lần sao lưu gần nhất trên máy này: <b>' + (d.parent.lastBackup ? new Date(d.parent.lastBackup).toLocaleString('vi-VN') : 'chưa có') + '</b></p>' +
      '<button class="btn" id="bDown">⬇️ Tải file sao lưu (.json)</button></div>' +
      '<div class="card"><h3>♻️ Thay toàn bộ bằng file sao lưu</h3><p class="small">Chỉ dùng khi muốn quay về đúng một bản cũ trên máy này. ' + (web ? 'Với kho chung, nên dùng "Gộp" ở trên; thay toàn bộ không xoá được dữ liệu đã có trên kho.' : 'Toàn bộ dữ liệu hiện tại sẽ bị thay.') + '</p><label class="btn ghost small">📂 Chọn file<input type="file" id="bFile" accept=".json,application/json" hidden></label></div>' +
      '<div class="card"><h3>📄 Xuất báo cáo (CSV mở bằng Excel)</h3><p class="small">Lịch sử luyện tập của cả 3 bạn, mỗi dòng một buổi.</p><button class="btn small" id="bCsv">⬇️ Tải báo cáo CSV</button></div>';
    $('#bDown', main).addEventListener('click', () => { S.download(S.backupFileName(), S.exportJson()); toast('💾 Đang tải file sao lưu'); setTimeout(() => showParent('backup'), 600); });
    const fbOut = $('#fbOut', main);
    if (fbOut) fbOut.addEventListener('click', () => {
      const m = modal('<h2>Đổi mã gia đình?</h2><p>Máy này sẽ ngắt khỏi kho chung hiện tại. Dữ liệu trên kho chung vẫn còn nguyên.</p><div class="btn-row"><button class="btn" id="fbOutOk">Đổi mã</button><button class="btn ghost" data-close>Huỷ</button></div>');
      $('#fbOutOk', m.el).addEventListener('click', () => TM.Sync.clearCode());
    });
    const fbGo = $('#fbGo', main);
    if (fbGo) fbGo.addEventListener('click', async () => {
      const v = TM.Sync.cleanCode($('#fbCode', main).value);
      fbGo.disabled = true; fbGo.textContent = 'Đang kiểm tra…';
      const r = await TM.Sync.checkCode(v);
      fbGo.disabled = false; fbGo.textContent = 'Kết nối';
      if (r === 'ok') { toast('✔ Đã kết nối kho chung'); TM.Sync.setCode(v); }
      else if (r === 'bad') toast('❌ Mã chưa đúng. Mã gồm 5 nhóm, mỗi nhóm 5 ký tự, cách nhau bằng dấu gạch.', 5000);
      else if (r === 'offline') toast('📴 Cần có mạng để kết nối lần đầu. Thử lại khi có mạng nhé.', 5000);
      else {
        const m = modal('<h2>Kho chung với mã này đang trống</h2><p>Nếu đây là <b>máy đầu tiên</b> kết nối, bấm <b>Tạo kho mới</b>: dữ liệu trên máy này sẽ được gửi lên.</p><p>Nếu các máy khác đã kết nối rồi, mã vừa nhập có thể bị gõ nhầm: bấm Huỷ và kiểm tra lại.</p><div class="btn-row"><button class="btn" id="fbNew">Tạo kho mới</button><button class="btn ghost" data-close>Huỷ</button></div>');
        $('#fbNew', m.el).addEventListener('click', () => TM.Sync.setCode(v));
      }
    });
    $('#bMerge', main).addEventListener('change', e => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then(t => {
        try {
          const r = S.mergeBackup(t);
          toast('✔ Đã gộp ' + r.sessions + ' buổi học mới từ file ' + esc(f.name) + (web ? '. Đang gửi lên kho chung…' : ''), 5000);
          if (TM.Sync) TM.Sync.flush();
          showParent('overview');
        } catch (err) { toast('❌ ' + esc(err.message || 'File không hợp lệ'), 5000); }
      });
    });
    $('#bFile', main).addEventListener('change', e => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then(t => {
        const m = modal('<h2>Thay toàn bộ dữ liệu?</h2><p>Dữ liệu trên máy này sẽ bị thay bằng file <b>' + esc(f.name) + '</b>.</p><div class="btn-row"><button class="btn" id="rsOk">Thay</button><button class="btn ghost" data-close>Huỷ</button></div>');
        $('#rsOk', m.el).addEventListener('click', () => {
          try { S.importJson(t); m.close(); toast('✔ Đã khôi phục dữ liệu', 4000); showParent('overview'); }
          catch (err) { m.close(); toast('❌ ' + esc(err.message || 'File không hợp lệ'), 5000); }
        });
      });
    });
    $('#bCsv', main).addEventListener('click', () => {
      const rows = [['Ten be', 'Thoi diem', 'Bai', 'Che do', 'So phim go', 'Dung', 'Sai', 'Chinh xac (%)', 'Toc do (tu/phut)', 'Thoi gian (giay)', 'Dat']];
      d.profiles.forEach(p => p.sessions.forEach(s => rows.push([p.name, new Date(s.t).toLocaleString('vi-VN'), s.title || s.lessonId, MODE_NAMES[s.mode] || s.mode, s.keystrokes, s.correct, s.errors, s.acc, s.wpm, s.sec, s.passed ? 'Co' : 'Khong'])));
      const csv = '\ufeff' + rows.map(r => r.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
      S.download('bao-cao-go-10-ngon.csv', csv, 'text/csv;charset=utf-8');
    });
  }

  function parentGeneral(main) {
    const d = S.get();
    main.innerHTML = '<div class="card"><h2>⚙️ Cài đặt chung</h2>' +
      '<div class="form-row"><label>Độ chính xác cần đạt để mở bài mới<small>Khuyên dùng 85%. Ưu tiên gõ đúng trước khi gõ nhanh.</small></label>' + seg('passAcc', [['80', '80%'], ['85', '85%'], ['90', '90%'], ['95', '95%']], d.parent.passAcc) + '</div>' +
      '<div class="form-row"><label>Mã PIN khu phụ huynh<small>' + (d.parent.pin ? 'Đã đặt mã PIN.' : 'Chưa đặt – đang dùng câu hỏi phép nhân.') + '</small></label><div class="btn-row"><input type="password" id="newPin" maxlength="8" inputmode="numeric" placeholder="4–8 chữ số"><button class="btn small" id="setPin">Đặt PIN</button>' + (d.parent.pin ? '<button class="btn small ghost" id="clearPin">Bỏ PIN</button>' : '') + '</div></div>' +
      '</div>' +
      '<div class="card"><h3>ℹ️ Thông tin</h3><p class="small">Typing Minh Minh – phiên bản 2.0 (12/2026). Bản chạy từ file: dữ liệu chỉ ở trên máy. Bản web: dữ liệu lưu thêm vào kho chung riêng tư của gia đình trên tài khoản Claude của bố mẹ. Khoá lưu trong trình duyệt: <code>' + S.KEY + '</code>; mã máy này: <code>' + S.DEV + '</code>.</p></div>';
    bindSegs((name, v) => { if (name === 'passAcc') { d.parent.passAcc = +v; S.save(true); toast('✔ Đã lưu'); } });
    $('#setPin', main).addEventListener('click', () => {
      const v = $('#newPin', main).value.trim();
      if (!/^\d{4,8}$/.test(v)) return toast('PIN gồm 4–8 chữ số');
      d.parent.pin = v; S.save(true); toast('🔐 Đã đặt PIN'); showParent('general');
    });
    const cp = $('#clearPin', main);
    if (cp) cp.addEventListener('click', () => { d.parent.pin = null; S.save(true); toast('Đã bỏ PIN'); showParent('general'); });
  }

  // =========================================================
  // KHỞI ĐỘNG
  // =========================================================
  function init() {
    S.load();
    if (TM.Sync) { TM.Sync.onChange(syncPill); TM.Sync.start(); syncPill(); }
    // Chặn phím Backspace/Space cuộn trang khi không ở ô nhập
    window.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === ' ' && document.activeElement && document.activeElement.tagName === 'BUTTON' && !running && !keyHandler) return;
      if (e.key === ' ' || e.key === 'Backspace') { if (running || keyHandler) e.preventDefault(); }
    });
    // Nút được focus không "ăn" phím cách khi đang luyện gõ
    document.addEventListener('mouseup', () => { if (running && document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); });
    window.addEventListener('beforeunload', () => S.save(true));
    const p = S.active();
    if (p) { applyProfile(p); showHome(); } else showProfiles();
  }

  TM.App = { remoteRefresh, init, go, showHome, showProfiles, startLesson, showLessonIntro, showParent, _state: () => ({ running }) };
  document.addEventListener('DOMContentLoaded', init);
})(window.TM);
