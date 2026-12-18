/* =========================================================
 * game.js — Trò chơi "Bong bóng chữ": gõ chữ trong bong bóng
 * trước khi bong bóng bay mất. Tốc độ bay chỉnh được.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const SPEED = {
    slow: { rise: 10000, every: 2000, max: 3 },
    medium: { rise: 7000, every: 1400, max: 5 },
    fast: { rise: 4800, every: 900, max: 7 }
  };
  const COLORS = ['#ff9aa2', '#ffdac1', '#b5ead7', '#c7ceea', '#ffd6a5', '#a0e7e5', '#fbe7c6', '#cdb4db'];

  /**
   * opts: { root, letters: 'asdf...', speed, duration (giây), hints: bool, onFinish(result) }
   */
  function create(opts) {
    const root = opts.root;
    const area = root.querySelector('.gm-area');
    const kb = root.querySelector('.tp-kb');
    const hands = root.querySelector('.tp-hands');
    const scoreEl = root.querySelector('.gm-score');
    const missEl = root.querySelector('.gm-miss');
    const timeEl = root.querySelector('.gm-time');
    const cfg = SPEED[opts.speed] || SPEED.slow;
    const letters = (opts.letters || 'asdfjkl').replace(/[^a-z]/g, '').split('');
    const duration = opts.duration || 60;
    const st = { bubbles: [], score: 0, miss: 0, wrong: 0, keystrokes: 0, elapsed: 0, last: 0, spawnAcc: cfg.every, done: false, keyErr: {}, keyN: {}, raf: 0, started: false };
    let idSeq = 0;

    function spawn() {
      if (st.bubbles.length >= cfg.max) return;
      const ch = letters[Math.floor(Math.random() * letters.length)];
      const el = document.createElement('div');
      el.className = 'bubble';
      el.textContent = ch.toUpperCase();
      const w = area.clientWidth || 600;
      const x = 30 + Math.random() * Math.max(60, w - 100);
      el.style.left = x + 'px';
      el.style.background = 'radial-gradient(circle at 30% 30%, #fff, ' + COLORS[idSeq % COLORS.length] + ')';
      area.appendChild(el);
      st.bubbles.push({ id: idSeq++, ch, el, y: 0, born: st.elapsed });
      st.keyN[ch] = (st.keyN[ch] || 0) + 1;
    }

    function hint() {
      const b = st.bubbles[0];
      if (!opts.hints || !b) { TM.KB.clearHighlight(kb); TM.Hands.clear(hands); return; }
      TM.KB.highlight(kb, b.ch);
      const info = TM.KB.keyInfo(b.ch);
      TM.Hands.highlight(hands, info.finger, { dir: TM.Hands.directionFor(info), keyText: b.ch.toUpperCase() });
    }

    function frame(t) {
      if (st.done) return;
      if (!st.last) st.last = t;
      const dt = Math.min(100, t - st.last);
      st.last = t;
      if (!st.paused) {
        st.elapsed += dt;
        st.spawnAcc += dt;
        if (st.spawnAcc >= cfg.every) { st.spawnAcc = 0; spawn(); hint(); }
        const H = area.clientHeight || 360;
        st.bubbles.slice().forEach(b => {
          b.y += dt / cfg.rise * (H + 80);
          b.el.style.transform = 'translateY(' + (-b.y) + 'px)';
          if (b.y > H + 60) { remove(b); st.miss++; hint(); }
        });
        const left = Math.max(0, duration - st.elapsed / 1000);
        timeEl.textContent = TM.Stats.fmtSec(left);
        scoreEl.textContent = st.score;
        missEl.textContent = st.miss;
        if (left <= 0) { end(); return; }
      }
      st.raf = requestAnimationFrame(frame);
    }

    function remove(b) {
      const i = st.bubbles.indexOf(b);
      if (i >= 0) st.bubbles.splice(i, 1);
      b.el.remove();
    }

    function onKey(e) {
      if (st.done) return;
      if (e.key === 'Escape') { e.preventDefault(); end(); return; }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (TM.VN.isImeEvent(e)) {
        root.querySelector('.tp-banner').innerHTML = '🔤 Hãy tắt bộ gõ tiếng Việt (chuyển sang chữ E) để chơi nhé.';
        root.querySelector('.tp-banner').className = 'tp-banner show ime';
        return;
      }
      const ch = TM.KB.charFromEvent(e);
      if (!ch || ch.length !== 1) return;
      e.preventDefault();
      const c = ch.toLowerCase();
      if (!/[a-z]/.test(c)) return;
      st.keystrokes++;
      const b = st.bubbles.find(x => x.ch === c);
      if (b) {
        st.score++;
        b.el.classList.add('pop');
        st.bubbles.splice(st.bubbles.indexOf(b), 1);
        setTimeout(() => b.el.remove(), 250);
        TM.Audio.play('pop');
        TM.KB.flash(kb, e.code, true);
      } else {
        st.wrong++;
        const exp = st.bubbles[0] ? st.bubbles[0].ch : c;
        st.keyErr[exp] = (st.keyErr[exp] || 0) + 1;
        TM.Audio.play('bad');
        TM.KB.flash(kb, e.code, false);
      }
      hint();
    }

    function end() {
      if (st.done) return;
      st.done = true;
      cancelAnimationFrame(st.raf);
      window.removeEventListener('keydown', onKey, true);
      TM.Audio.stopMusic();
      st.bubbles.forEach(b => b.el.remove());
      const sec = Math.max(1, st.elapsed / 1000);
      const ks = st.score + st.wrong;
      const result = {
        t: Date.now(), lessonId: 'game', title: 'Bong bóng chữ', mode: 'game', lang: 'en',
        chars: st.score, total: st.score + st.miss, keystrokes: ks, correct: st.score, errors: st.wrong,
        acc: ks ? Math.round(st.score / ks * 1000) / 10 : 0, wpm: Math.round(st.score / 5 / (sec / 60) * 10) / 10,
        sec: Math.round(sec), keyErr: st.keyErr, keyN: {}, missed: st.miss, completed: true
      };
      setTimeout(() => opts.onFinish && opts.onFinish(result), 300);
    }

    function quit() {
      st.done = true;
      cancelAnimationFrame(st.raf);
      window.removeEventListener('keydown', onKey, true);
      TM.Audio.stopMusic();
    }

    window.addEventListener('keydown', onKey, true);
    TM.Audio.startMusic();
    st.raf = requestAnimationFrame(frame);
    return { end, quit, state: st };
  }

  TM.Game = { create, SPEED };
})(window.TM);
