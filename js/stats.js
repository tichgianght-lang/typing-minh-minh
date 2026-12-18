/* =========================================================
 * stats.js — Tính thống kê, huy hiệu, vẽ biểu đồ tiến bộ
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const DAY = 86400000;

  function dayKey(t) {
    const d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function startOfWeek(t) { const d = new Date(startOfDay(t)); const wd = (d.getDay() + 6) % 7; return d.getTime() - wd * DAY; }

  // Các buổi tính vào thống kê kỹ năng (bỏ bài giới thiệu & trò chơi)
  function skillSessions(p) { return p.sessions.filter(s => s.mode !== 'game' && s.mode !== 'intro' && (s.keystrokes || 0) >= 10); }

  function summary(p) {
    const all = p.sessions;
    const sk = skillSessions(p);
    const last = sk.slice(-5);
    const avg = (arr, f) => arr.length ? arr.reduce((a, s) => a + f(s), 0) / arr.length : 0;
    const totalSec = all.reduce((a, s) => a + (s.sec || 0), 0);
    const today = startOfDay(Date.now());
    const todaySec = all.filter(s => s.t >= today).reduce((a, s) => a + (s.sec || 0), 0);
    const daysPracticed = new Set(all.map(s => dayKey(s.t))).size;
    return {
      sessions: all.length,
      days: daysPracticed,
      totalMin: totalSec / 60,
      todayMin: todaySec / 60,
      acc: Math.round(avg(last, s => s.acc)),
      wpm: Math.round(avg(last, s => s.wpm)),
      bestWpm: Math.round(sk.filter(s => s.acc >= 90).reduce((m, s) => Math.max(m, s.wpm), 0)),
      streak: streak(p),
      stars: Object.values(p.lessons).reduce((a, l) => a + (l.stars || 0), 0),
      badges: Object.keys(p.badges).length,
      current: currentLesson(p)
    };
  }

  function streak(p) {
    const days = new Set(p.sessions.map(s => dayKey(s.t)));
    let n = 0;
    let t = Date.now();
    if (!days.has(dayKey(t))) t -= DAY; // hôm nay chưa học vẫn giữ chuỗi của hôm qua
    while (days.has(dayKey(t))) { n++; t -= DAY; }
    return n;
  }

  /** Bài đang học: bài đầu tiên chưa hoàn thành (bỏ qua bài không bắt buộc) */
  function currentLesson(p) {
    const all = TM.Curriculum.allLessons();
    for (const l of all) {
      if (l.optional) continue;
      if (!(p.lessons[l.id] && p.lessons[l.id].done)) return l;
    }
    return all[all.length - 1];
  }

  function isUnlocked(p, lessonId) {
    const all = TM.Curriculum.allLessons();
    const i = all.findIndex(l => l.id === lessonId);
    if (i <= 0) return true;
    // mở khoá nếu bài trước đã xong (bài không bắt buộc không chặn bài sau)
    for (let j = i - 1; j >= 0; j--) {
      if (all[j].optional) continue;
      return !!(p.lessons[all[j].id] && p.lessons[all[j].id].done);
    }
    return true;
  }

  function levelDone(p, level) {
    return level.lessons.every(l => l.optional || (p.lessons[l.id] && p.lessons[l.id].done));
  }
  function levelProgress(p, level) {
    const req = level.lessons.filter(l => !l.optional);
    const done = req.filter(l => p.lessons[l.id] && p.lessons[l.id].done).length;
    return { done, total: req.length };
  }

  /** Phím yếu: tỉ lệ sai cao, có đủ số lần gõ */
  function weakKeys(p, n) {
    const arr = Object.entries(p.keyStats)
      .filter(([ch, k]) => k.n >= 5 && ch !== ' ')
      .map(([ch, k]) => ({ ch, rate: k.e / Math.max(1, k.n), n: k.n, e: k.e }))
      .filter(x => x.e > 0)
      .sort((a, b) => b.rate - a.rate || b.e - a.e);
    return arr.slice(0, n || 6);
  }

  /** Ngón yếu: tỉ lệ sai theo ngón */
  function fingerStats(keyErrOrStats, isStats) {
    const res = {};
    Object.entries(keyErrOrStats).forEach(([ch, v]) => {
      const info = TM.KB.keyInfo(ch) || TM.KB.keyInfo(ch.toLowerCase());
      if (!info || !info.finger) return;
      const f = info.finger;
      const r = res[f] || (res[f] = { n: 0, e: 0 });
      if (isStats) { r.n += v.n; r.e += v.e; } else { r.e += v; }
    });
    return res;
  }
  function weakFingers(p) {
    const fs = fingerStats(p.keyStats, true);
    return Object.entries(fs).map(([f, v]) => ({ f, rate: v.e / Math.max(1, v.n), e: v.e, n: v.n }))
      .filter(x => x.n >= 10 && x.e > 0).sort((a, b) => b.rate - a.rate);
  }

  /** Chuỗi số liệu theo ngày (n ngày gần nhất) */
  function dailySeries(p, n) {
    const out = [];
    const today = startOfDay(Date.now());
    for (let i = n - 1; i >= 0; i--) {
      const from = today - i * DAY, to = from + DAY;
      const ss = p.sessions.filter(s => s.t >= from && s.t < to);
      const sk = ss.filter(s => s.mode !== 'game' && (s.keystrokes || 0) >= 10);
      const d = new Date(from);
      out.push({
        label: d.getDate() + '/' + (d.getMonth() + 1),
        min: ss.reduce((a, s) => a + s.sec, 0) / 60,
        acc: sk.length ? sk.reduce((a, s) => a + s.acc, 0) / sk.length : null,
        wpm: sk.length ? sk.reduce((a, s) => a + s.wpm, 0) / sk.length : null,
        count: ss.length
      });
    }
    return out;
  }
  function weeklySeries(p, n) {
    const out = [];
    const w0 = startOfWeek(Date.now());
    for (let i = n - 1; i >= 0; i--) {
      const from = w0 - i * 7 * DAY, to = from + 7 * DAY;
      const ss = p.sessions.filter(s => s.t >= from && s.t < to);
      const sk = ss.filter(s => s.mode !== 'game' && (s.keystrokes || 0) >= 10);
      const d = new Date(from);
      out.push({
        label: 'Tuần ' + d.getDate() + '/' + (d.getMonth() + 1),
        min: ss.reduce((a, s) => a + s.sec, 0) / 60,
        acc: sk.length ? sk.reduce((a, s) => a + s.acc, 0) / sk.length : null,
        wpm: sk.length ? sk.reduce((a, s) => a + s.wpm, 0) / sk.length : null,
        count: ss.length
      });
    }
    return out;
  }

  // =================== HUY HIỆU ===================
  const BADGES = [
    { id: 'first', icon: '🌱', name: 'Bài học đầu tiên', desc: 'Hoàn thành bài luyện đầu tiên' },
    { id: 'acc90', icon: '🎯', name: 'Chính xác 90%', desc: 'Một bài đạt độ chính xác từ 90% trở lên' },
    { id: 'acc95', icon: '🏹', name: 'Chính xác 95%', desc: 'Một bài đạt độ chính xác từ 95% trở lên' },
    { id: 'perfect', icon: '💎', name: 'Không sai phím nào', desc: 'Gõ đúng toàn bộ một bài (ít nhất 30 ký tự)' },
    { id: 'improve', icon: '📈', name: 'Tiến bộ vượt bậc', desc: 'Độ chính xác cao hơn trung bình 5 bài trước ít nhất 5%' },
    { id: 'test', icon: '🧠', name: 'Gõ không cần gợi ý', desc: 'Vượt qua một bài ở chế độ Kiểm tra' },
    { id: 'goal', icon: '☀️', name: 'Hoàn thành mục tiêu ngày', desc: 'Luyện đủ số phút bố mẹ đặt trong ngày' },
    { id: 'streak3', icon: '🔥', name: 'Chăm chỉ 3 ngày', desc: 'Luyện tập 3 ngày liên tiếp' },
    { id: 'streak7', icon: '🌟', name: 'Chăm chỉ 7 ngày', desc: 'Luyện tập 7 ngày liên tiếp' },
    { id: 'sessions10', icon: '🐢', name: 'Kiên trì 10 buổi', desc: 'Hoàn thành 10 bài luyện' },
    { id: 'sessions50', icon: '🐘', name: 'Kiên trì 50 buổi', desc: 'Hoàn thành 50 bài luyện' },
    { id: 'time60', icon: '⏰', name: '60 phút luyện tập', desc: 'Tổng thời gian luyện đạt 60 phút' },
    { id: 'time300', icon: '🏆', name: '5 giờ luyện tập', desc: 'Tổng thời gian luyện đạt 5 giờ' },
    { id: 'game30', icon: '🫧', name: 'Thợ săn bong bóng', desc: 'Bắn trúng 30 bong bóng trong một lượt chơi' }
  ];
  for (let i = 1; i <= 7; i++) BADGES.push({ id: 'level' + i, icon: ['', '⌨️', '🏠', '⬆️', '⬇️', '🔤', '📝', '🚀'][i], name: 'Hoàn thành cấp độ ' + i, desc: 'Hoàn thành tất cả bài bắt buộc của cấp độ ' + i });
  [10, 15, 20, 25, 30, 40].forEach(w => BADGES.push({ id: 'wpm' + w, icon: '⚡', name: 'Tốc độ ' + w + ' từ/phút', desc: 'Đạt ' + w + ' từ/phút với độ chính xác từ 90%' }));

  /** Kiểm tra huy hiệu mới sau một buổi luyện. Trả về danh sách huy hiệu vừa nhận */
  function checkBadges(p, s) {
    const got = [];
    const give = (id) => { if (!p.badges[id]) { p.badges[id] = Date.now(); got.push(BADGES.find(b => b.id === id)); } };
    const skill = s.mode !== 'game' && s.mode !== 'intro' && s.keystrokes >= 20;
    give('first');
    if (skill && s.acc >= 90) give('acc90');
    if (skill && s.acc >= 95) give('acc95');
    if (s.mode !== 'game' && s.errors === 0 && s.correct >= 30) give('perfect');
    if (skill) {
      const prev = skillSessions(p).filter(x => x !== s).slice(-5);
      if (prev.length >= 3) {
        const avg = prev.reduce((a, x) => a + x.acc, 0) / prev.length;
        if (s.acc >= avg + 5 && s.acc >= 85) give('improve');
      }
      // mốc tốc độ chỉ tính khi gõ đủ lâu (≥ 30 giây) để kết quả đáng tin
      if (s.sec >= 30) [10, 15, 20, 25, 30, 40].forEach(w => { if (s.wpm >= w && s.acc >= 90) give('wpm' + w); });
    }
    if (s.mode === 'test' && s.passed) give('test');
    const sum = summary(p);
    if (sum.todayMin >= p.dailyGoal) give('goal');
    if (sum.streak >= 3) give('streak3');
    if (sum.streak >= 7) give('streak7');
    if (p.sessions.length >= 10) give('sessions10');
    if (p.sessions.length >= 50) give('sessions50');
    if (sum.totalMin >= 60) give('time60');
    if (sum.totalMin >= 300) give('time300');
    if (s.mode === 'game' && s.correct >= 30) give('game30');
    TM.Curriculum.LEVELS.forEach(lv => { if (levelDone(p, lv)) give('level' + lv.id); });
    return got.filter(Boolean);
  }

  // =================== BIỂU ĐỒ (SVG, có chú thích khi rê chuột) ===================
  function esc(s) { return TM.KB.escapeHtml(s); }
  // Giá trị lớn nhất "đẹp" để 4 vạch chia là số tròn
  function niceMax(v) {
    const steps = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500];
    for (const st of steps) if (st * 4 >= v) return st * 4;
    return Math.ceil(v / 1000) * 1000;
  }

  /**
   * Biểu đồ đường một chuỗi số liệu.
   * points: [{label, value|null}], opts: {unit, color, min, max, title}
   */
  function lineChart(el, points, opts) {
    opts = opts || {};
    const W = 520, H = 200, pl = 40, pr = 14, pt = 14, pb = 30;
    const vals = points.map(p => p.value).filter(v => v != null);
    const max = opts.max != null ? opts.max : niceMax(Math.max(8, Math.max(0, ...vals) * 1.1));
    const min = opts.min != null ? opts.min : 0;
    const x = i => pl + (points.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (points.length - 1));
    const y = v => pt + (H - pt - pb) * (1 - (v - min) / (max - min || 1));
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const v = min + (max - min) * k / 4;
      g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/>' +
        '<text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" class="axis" text-anchor="end">' + Math.round(v) + '</text>';
    }
    const step = Math.ceil(points.length / 7);
    points.forEach((p, i) => { if (i % step === 0 || i === points.length - 1) g += '<text x="' + x(i) + '" y="' + (H - 8) + '" class="axis" text-anchor="middle">' + esc(p.label) + '</text>'; });
    // đường nối (bỏ qua ngày không học)
    let path = '', started = false;
    points.forEach((p, i) => {
      if (p.value == null) { started = false; return; }
      path += (started ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.value).toFixed(1) + ' ';
      started = true;
    });
    let dots = '';
    points.forEach((p, i) => {
      if (p.value == null) return;
      dots += '<circle cx="' + x(i) + '" cy="' + y(p.value) + '" r="4.5" fill="' + opts.color + '" stroke="#fff" stroke-width="2"/>';
    });
    let hits = '';
    const bw = (W - pl - pr) / Math.max(1, points.length - 1);
    points.forEach((p, i) => {
      hits += '<rect class="hit" data-i="' + i + '" x="' + (x(i) - bw / 2) + '" y="' + pt + '" width="' + bw + '" height="' + (H - pt - pb) + '" fill="transparent"/>';
    });
    el.innerHTML = '<div class="chart-wrap"><svg viewBox="0 0 ' + W + ' ' + H + '" class="chart">' + g +
      '<path d="' + path + '" fill="none" stroke="' + opts.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<line class="crosshair" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '" style="display:none"/>' + dots + hits + '</svg><div class="chart-tip" style="display:none"></div></div>' +
      (vals.length ? '' : '<div class="chart-empty">Chưa có dữ liệu – hãy luyện tập nhé!</div>');
    attachTips(el, points, i => {
      const p = points[i];
      return '<b>' + esc(p.label) + '</b><br>' + (p.value == null ? 'Không luyện' : (Math.round(p.value * 10) / 10) + ' ' + (opts.unit || ''));
    }, x, W);
  }

  /** Biểu đồ cột một chuỗi số liệu */
  function barChart(el, points, opts) {
    opts = opts || {};
    const W = 520, H = 200, pl = 40, pr = 14, pt = 14, pb = 30;
    const max = niceMax(Math.max(opts.goal ? opts.goal * 1.15 : 8, Math.max(0, ...points.map(p => p.value || 0)) * 1.1));
    const slot = (W - pl - pr) / points.length;
    const bw = Math.min(34, slot * 0.6);
    const y = v => pt + (H - pt - pb) * (1 - v / max);
    const x = i => pl + slot * i + slot / 2;
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const v = max * k / 4;
      g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/>' +
        '<text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" class="axis" text-anchor="end">' + (Math.round(v * 10) / 10) + '</text>';
    }
    const step = Math.ceil(points.length / 8);
    let bars = '';
    points.forEach((p, i) => {
      const v = p.value || 0;
      const h = Math.max(0, (H - pt - pb) * v / max);
      if (h > 0) {
        const r = Math.min(4, h);
        const x0 = x(i) - bw / 2, y0 = H - pb - h;
        bars += '<path d="M' + x0 + ',' + (H - pb) + ' V' + (y0 + r) + ' Q' + x0 + ',' + y0 + ' ' + (x0 + r) + ',' + y0 + ' H' + (x0 + bw - r) + ' Q' + (x0 + bw) + ',' + y0 + ' ' + (x0 + bw) + ',' + (y0 + r) + ' V' + (H - pb) + ' Z" fill="' + opts.color + '"/>';
      }
      if (i % step === 0 || i === points.length - 1) g += '<text x="' + x(i) + '" y="' + (H - 8) + '" class="axis" text-anchor="middle">' + esc(p.label.replace('Tuần ', '')) + '</text>';
    });
    if (opts.goal) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(opts.goal) + '" y2="' + y(opts.goal) + '" class="goal-line"/><text x="' + (W - pr) + '" y="' + (y(opts.goal) - 4) + '" class="axis" text-anchor="end">mục tiêu ' + opts.goal + '</text>';
    let hits = '';
    points.forEach((p, i) => { hits += '<rect class="hit" data-i="' + i + '" x="' + (x(i) - slot / 2) + '" y="' + pt + '" width="' + slot + '" height="' + (H - pt - pb) + '" fill="transparent"/>'; });
    el.innerHTML = '<div class="chart-wrap"><svg viewBox="0 0 ' + W + ' ' + H + '" class="chart">' + g + bars +
      '<line class="crosshair" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '" style="display:none"/>' + hits + '</svg><div class="chart-tip" style="display:none"></div></div>';
    attachTips(el, points, i => '<b>' + esc(points[i].label) + '</b><br>' + (Math.round((points[i].value || 0) * 10) / 10) + ' ' + (opts.unit || ''), x, W);
  }

  function attachTips(el, points, fmt, xf, W) {
    const svg = el.querySelector('svg'), tip = el.querySelector('.chart-tip'), ch = el.querySelector('.crosshair');
    el.querySelectorAll('.hit').forEach(r => {
      r.addEventListener('mouseenter', () => {
        const i = +r.dataset.i;
        tip.innerHTML = fmt(i);
        tip.style.display = 'block';
        const rect = svg.getBoundingClientRect();
        const px = xf(i) / W * rect.width;
        tip.style.left = Math.min(rect.width - 120, Math.max(0, px - 60)) + 'px';
        ch.setAttribute('x1', xf(i)); ch.setAttribute('x2', xf(i)); ch.style.display = '';
      });
      r.addEventListener('mouseleave', () => { tip.style.display = 'none'; ch.style.display = 'none'; });
    });
  }

  function fmtMin(min) {
    if (min < 1) return Math.round(min * 60) + ' giây';
    if (min < 60) return Math.round(min) + ' phút';
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    return h + ' giờ' + (m ? ' ' + m + ' phút' : '');
  }
  function fmtSec(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  TM.Stats = {
    summary, streak, currentLesson, isUnlocked, levelDone, levelProgress, weakKeys, weakFingers, fingerStats,
    dailySeries, weeklySeries, BADGES, checkBadges, lineChart, barChart, fmtMin, fmtSec, dayKey, startOfDay
  };
})(window.TM);
