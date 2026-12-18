/* =========================================================
 * engine.js — Bộ máy luyện gõ: hiển thị chữ, nhận phím,
 * gợi ý ngón tay, chấm điểm, đếm giờ.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const KB = TM.KB, VN = TM.VN;

  const HINT_DELAY = { slow: 1200, medium: 2200, fast: 3500 };   // chế độ Luyện tập: chờ bao lâu thì hiện gợi ý
  const AHEAD = { slow: 1, medium: 5, fast: 9999 };              // số từ hiện rõ phía trước
  const IDLE_PAUSE = 45000;                                      // 45 giây không gõ: tự tạm dừng đồng hồ

  /**
   * opts: { root, lesson, text, mode: guide|practice|test, settings, duration (giây, bài tính giờ),
   *         lang: en|vi, onFinish(result), onExit() }
   */
  function create(opts) {
    const root = opts.root;
    const settings = opts.settings;
    const mode = opts.mode;
    const lang = opts.lang || 'en';
    const useIme = lang === 'vi' && settings.viInput === 'ime';
    const speed = settings.speed || 'slow';
    const els = {
      text: root.querySelector('.tp-text'),
      kb: root.querySelector('.tp-kb'),
      hands: root.querySelector('.tp-hands'),
      hint: root.querySelector('.tp-hint-text'),
      timer: root.querySelector('.tp-timer'),
      progress: root.querySelector('.tp-progress-bar'),
      acc: root.querySelector('.tp-acc'),
      wpm: root.querySelector('.tp-wpm'),
      ok: root.querySelector('.tp-ok'),
      bad: root.querySelector('.tp-bad'),
      banner: root.querySelector('.tp-banner'),
      ime: root.querySelector('.tp-ime'),
      imeInput: root.querySelector('.tp-ime input'),
      pause: root.querySelector('.tp-pause')
    };

    // ---------- Chuẩn bị chuỗi phím ----------
    const words = [];
    const keys = [];
    opts.text.split(' ').filter(w => w.length).forEach((w, wi, arr) => {
      const telex = lang === 'vi' && !useIme;
      const ks = lang === 'vi' && !useIme ? VN.wordToTelex(w) : w;
      const start = keys.length;
      for (const ch of ks) keys.push({ ch, w: wi, state: '' });
      if (wi < arr.length - 1) keys.push({ ch: ' ', w: wi, state: '', space: true });
      words.push({ text: w, telex, start, end: keys.length, state: '' });
    });

    const st = {
      pos: 0, word: 0, correct: 0, errors: 0, keystrokes: 0,
      keyErr: {}, keyN: {}, errAtPos: {},
      started: false, finished: false, paused: false,
      elapsed: 0, lastTick: 0, lastKeyAt: 0, timerId: null, hintTimer: null,
      shiftDown: { ShiftLeft: false, ShiftRight: false },
      repeatWarned: 0, shiftTipShown: 0
    };
    const duration = opts.duration || 0;

    // ---------- Hiển thị ----------
    function renderText() {
      let html = '';
      words.forEach((w, wi) => {
        html += '<span class="w' + (w.telex ? ' w-telex' : '') + '" data-w="' + wi + '">';
        if (useIme || w.telex) html += '<span class="w-vi">' + KB.escapeHtml(w.text) + '</span>';
        if (!useIme) {
          html += '<span class="w-keys">';
          for (let i = w.start; i < w.end; i++) {
            const k = keys[i];
            html += '<span class="k' + (k.space ? ' sp' : '') + '" data-i="' + i + '">' + (k.space ? '&nbsp;' : KB.escapeHtml(k.ch)) + '</span>';
          }
          html += '</span>';
        } else if (wi < words.length - 1) {
          html += '<span class="k sp">&nbsp;</span>';
        }
        html += '</span>';
      });
      els.text.innerHTML = html;
      els.text.classList.toggle('mode-ime', useIme);
      els.text.classList.toggle('has-telex', words.some(w => w.telex));
    }

    function spanAt(i) { return els.text.querySelector('.k[data-i="' + i + '"]'); }
    function wordEl(wi) { return els.text.querySelector('.w[data-w="' + wi + '"]'); }

    function updateView() {
      const curW = useIme ? st.word : (keys[st.pos] ? keys[st.pos].w : words.length - 1);
      els.text.querySelectorAll('.k.cur').forEach(e => e.classList.remove('cur'));
      els.text.querySelectorAll('.w.curw').forEach(e => e.classList.remove('curw'));
      const ahead = AHEAD[speed] || 9999;
      els.text.querySelectorAll('.w').forEach(e => {
        const wi = +e.dataset.w;
        e.classList.toggle('later', wi > curW + ahead);
      });
      const we = wordEl(curW);
      if (we) we.classList.add('curw');
      if (!useIme) {
        const sp = spanAt(st.pos);
        if (sp) sp.classList.add('cur');
      }
      scrollToCurrent(we);
      // tiến độ
      const total = useIme ? words.length : keys.length;
      const done = useIme ? st.word : st.pos;
      if (duration) {
        els.progress.style.width = Math.min(100, st.elapsed / duration * 100) + '%';
      } else {
        els.progress.style.width = (total ? done / total * 100 : 0) + '%';
      }
      updateStats();
      scheduleHints();
    }

    function scrollToCurrent(we) {
      if (!we) return;
      const top = we.offsetTop - els.text.offsetTop;
      const lineH = we.offsetHeight || 40;
      const target = Math.max(0, top - lineH * 0.2);
      if (Math.abs(els.text.scrollTop - target) > lineH * 0.6) els.text.scrollTo({ top: target, behavior: 'smooth' });
    }

    function updateStats() {
      const acc = st.keystrokes ? st.correct / st.keystrokes * 100 : 100;
      const min = st.elapsed / 60;
      const wpm = min > 0.05 ? (st.correct / 5) / min : 0;
      els.acc.textContent = Math.round(acc) + '%';
      els.wpm.textContent = Math.round(wpm);
      els.ok.textContent = st.correct;
      els.bad.textContent = st.errors;
      els.timer.textContent = duration ? TM.Stats.fmtSec(duration - st.elapsed) : TM.Stats.fmtSec(st.elapsed);
      els.timer.classList.toggle('low', duration && duration - st.elapsed <= 10);
    }

    // ---------- Gợi ý ngón tay ----------
    function expectedChar() {
      if (useIme) {
        const w = words[st.word];
        if (!w) return null;
        const typed = (els.imeInput.value || '').normalize('NFC');
        const nextCh = w.text[typed.length];
        if (nextCh == null) return ' ';
        return VN.stripMarks(nextCh);
      }
      return keys[st.pos] ? keys[st.pos].ch : null;
    }

    function showHints(force) {
      const ch = expectedChar();
      const allow = mode === 'guide' || (mode === 'practice' && force);
      if (!allow || ch == null) {
        KB.clearHighlight(els.kb);
        TM.Hands.clear(els.hands);
        if (mode === 'test') els.hint.innerHTML = '🧠 Chế độ kiểm tra: con tự gõ, không có gợi ý nhé!';
        else if (mode === 'practice' && ch != null) els.hint.innerHTML = '✋ Nhớ đặt tay ở hàng cơ sở. Gợi ý sẽ hiện nếu con cần.';
        return;
      }
      KB.highlight(els.kb, ch);
      const info = KB.keyInfo(ch);
      if (settings.fingerHints !== false && info) {
        TM.Hands.highlight(els.hands, info.finger, {
          dir: TM.Hands.directionFor(info),
          keyText: ch === ' ' ? '␣' : ch.toUpperCase(),
          extra: info.shift ? info.shiftFinger : null,
          tip: '<span class="hand-side ' + (info.finger[0] === 'L' ? 'left' : 'right') + '">' +
            (ch === ' ' ? '👍 Ngón cái' : (info.finger[0] === 'L' ? '👈 Tay trái' : 'Tay phải 👉')) + '</span>'
        });
      } else TM.Hands.clear(els.hands);
      let msg = KB.describe(ch);
      if (!useIme && keys[st.pos]) {
        const w = words[keys[st.pos].w];
        if (w && w.telex && !keys[st.pos].space) msg += '<br><small>Telex: ' + KB.escapeHtml(VN.explainTelex(w.text)) + '</small>';
      }
      els.hint.innerHTML = msg;
    }

    function scheduleHints() {
      clearTimeout(st.hintTimer);
      if (mode === 'guide') { showHints(true); return; }
      showHints(false);
      if (mode === 'practice') {
        st.hintTimer = setTimeout(() => showHints(true), HINT_DELAY[speed] || 2000);
      }
    }

    // ---------- Đồng hồ ----------
    function startTimer() {
      if (st.timerId) return;
      st.lastTick = performance.now();
      st.timerId = setInterval(tick, 200);
    }
    function stopTimer() { clearInterval(st.timerId); st.timerId = null; }
    function tick() {
      const now = performance.now();
      if (st.paused || st.finished) { st.lastTick = now; return; }
      // tự tạm dừng khi bé rời bàn phím quá lâu
      if (st.lastKeyAt && Date.now() - st.lastKeyAt > IDLE_PAUSE) { pause(true); return; }
      st.elapsed += (now - st.lastTick) / 1000;
      st.lastTick = now;
      if (duration && st.elapsed >= duration) { st.elapsed = duration; updateStats(); finish(true); return; }
      updateStats();
      if (duration) els.progress.style.width = Math.min(100, st.elapsed / duration * 100) + '%';
    }

    // ---------- Xử lý phím ----------
    function banner(html, cls) {
      if (!els.banner) return;
      els.banner.innerHTML = html;
      els.banner.className = 'tp-banner show ' + (cls || '');
      clearTimeout(els.banner._t);
      els.banner._t = setTimeout(() => { els.banner.className = 'tp-banner'; }, 4500);
    }

    function onKeyDown(e) {
      if (st.finished) return;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { st.shiftDown[e.code] = true; KB.flash(els.kb, e.code, true); return; }
      if (e.key === 'Escape') { e.preventDefault(); st.paused ? resume() : pause(); return; }
      if (st.paused) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); resume(); } return; }
      if (e.ctrlKey || e.metaKey || (e.altKey && !e.getModifierState('AltGraph'))) return;

      // Nhấn giữ phím: bỏ qua các lần lặp, nhắc nhẹ
      if (e.repeat) {
        e.preventDefault();
        if (Date.now() - st.repeatWarned > 5000) {
          st.repeatWarned = Date.now();
          banner('✋ Con đang giữ phím đấy! Nhấn nhẹ rồi thả ngón tay ra nhé.', 'warn');
        }
        return;
      }

      if (useIme) {
        // Chế độ dùng UniKey/EVKey: để ô nhập xử lý, chỉ nháy phím
        if (document.activeElement !== els.imeInput) els.imeInput.focus();
        if (e.code && KB.KEYS[e.code]) KB.flash(els.kb, e.code, true);
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        const sp = spanAt(st.pos);
        if (sp && sp.classList.contains('bad')) { sp.classList.remove('bad'); }
        els.hint.innerHTML = '🙂 Không cần xóa đâu! Chữ sai không được ghi vào. Con chỉ cần gõ lại phím đúng.';
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); return; }

      if (VN.isImeEvent(e)) {
        e.preventDefault();
        banner('🔤 <b>Bộ gõ tiếng Việt (UniKey/EVKey) đang bật.</b> Hãy chuyển sang chữ <b>E</b> (tiếng Anh): nhấn <b>Ctrl + Shift</b> hoặc <b>Alt + Z</b>, hoặc bấm vào biểu tượng UniKey. Phím vừa rồi không bị tính là sai.', 'ime');
        return;
      }

      const ch = KB.charFromEvent(e);
      if (ch == null) return;
      if (ch === ' ' || ch === "'" || ch === '/' || ch === '"') e.preventDefault();
      handleChar(ch, e);
    }

    function onKeyUp(e) {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') st.shiftDown[e.code] = false;
    }

    function begin() {
      if (!st.started) {
        st.started = true;
        startTimer();
        TM.Audio.startMusic();
      }
      st.lastKeyAt = Date.now();
    }

    function handleChar(ch, e) {
      const k = keys[st.pos];
      if (!k) return;
      begin();
      st.keystrokes++;
      const expected = k.ch;
      const sp = spanAt(st.pos);
      const info = KB.keyInfo(expected);
      if (!st.errAtPos[st.pos]) st.keyN[expected] = (st.keyN[expected] || 0) + 1;

      if (ch === expected) {
        st.correct++;
        k.state = st.errAtPos[st.pos] ? 'fixed' : 'ok';
        if (sp) { sp.classList.remove('bad', 'shake'); sp.classList.add(k.state); }
        KB.flash(els.kb, info ? info.code : e.code, true);
        // Nhắc dùng đúng phím Shift (tay đối diện)
        if (info && info.shift && e && !st.shiftDown[info.shiftCode] && (st.shiftDown.ShiftLeft || st.shiftDown.ShiftRight) && Date.now() - st.shiftTipShown > 8000) {
          st.shiftTipShown = Date.now();
          banner('💡 Mẹo: chữ <b>' + KB.escapeHtml(expected) + '</b> do tay ' + (info.finger[0] === 'L' ? 'trái' : 'phải') + ' gõ, nên dùng <b>Shift ' + (info.shiftCode === 'ShiftRight' ? 'phải' : 'trái') + '</b> ở tay kia nhé.', 'tip');
        }
        st.pos++;
        const endOfWord = k.space || st.pos === keys.length || (keys[st.pos] && keys[st.pos].w !== k.w);
        if (endOfWord) {
          const w = words[k.w];
          const clean = !keys.slice(w.start, w.end).some((x) => x.state === 'fixed');
          const we = wordEl(k.w);
          if (we) we.classList.add('done', clean ? 'clean' : 'had-err');
          TM.Audio.play(k.space ? 'word' : 'ok');
        } else {
          TM.Audio.play('ok');
        }
        if (st.pos >= keys.length) { updateView(); finish(false); return; }
        updateView();
      } else {
        st.errors++;
        st.errAtPos[st.pos] = (st.errAtPos[st.pos] || 0) + 1;
        st.keyErr[expected] = (st.keyErr[expected] || 0) + 1;
        if (sp) { sp.classList.remove('shake'); void sp.offsetWidth; sp.classList.add('bad', 'shake'); }
        KB.flash(els.kb, e && e.code ? e.code : (KB.keyInfo(ch) || {}).code, false);
        TM.Audio.play('bad');
        // Caps Lock bật làm sai chữ hoa/thường
        if (e && e.getModifierState && e.getModifierState('CapsLock') && ch.toLowerCase() === expected.toLowerCase()) {
          banner('🔠 Phím <b>Caps Lock</b> đang bật nên chữ bị viết hoa. Nhấn Caps Lock (ngón út tay trái) một lần để tắt nhé.', 'warn');
        } else if (mode !== 'test') {
          const pressed = ch === ' ' ? 'phím cách' : '"' + ch + '"';
          els.hint.innerHTML = '🙈 Ôi, con vừa gõ <b>' + KB.escapeHtml(pressed) + '</b>. ' + KB.describe(expected) + ' Thử lại nào!';
        }
        updateStats();
        if (mode !== 'test') {
          // sau khi sai: luôn hiện gợi ý (trừ chế độ kiểm tra)
          clearTimeout(st.hintTimer);
          if (mode === 'practice') {
            const keep = els.hint.innerHTML;
            showHints(true);
            els.hint.innerHTML = keep;
          } else {
            KB.highlight(els.kb, expected);
          }
        }
      }
    }

    // ---------- Chế độ dùng bộ gõ UniKey/EVKey (tiếng Việt) ----------
    function onImeInput() {
      if (st.finished) return;
      begin();
      const raw = els.imeInput.value.normalize('NFC');
      const w = words[st.word];
      if (!w) return;
      const we = wordEl(st.word);
      const isLast = st.word === words.length - 1;
      if (/\s$/.test(raw) || (isLast && raw === w.text)) {
        const typed = raw.trim();
        if (typed === w.text) {
          st.correct += w.text.length + (isLast ? 0 : 1);
          st.keystrokes += w.text.length + (isLast ? 0 : 1);
          (w.text.split('')).forEach(c => { const b = VN.stripMarks(c).toLowerCase(); st.keyN[b] = (st.keyN[b] || 0) + 1; });
          if (we) { we.classList.remove('bad', 'shake'); we.classList.add('done', we.dataset.err ? 'had-err' : 'clean'); }
          st.word++;
          els.imeInput.value = '';
          TM.Audio.play('word');
          if (st.word >= words.length) { updateView(); finish(false); return; }
          updateView();
        } else if (typed.length) {
          st.errors++;
          st.keystrokes++;
          let i = 0;
          while (i < typed.length && typed[i] === w.text[i]) i++;
          const exp = VN.stripMarks(w.text[i] || ' ').toLowerCase();
          st.keyErr[exp] = (st.keyErr[exp] || 0) + 1;
          if (we) { we.dataset.err = '1'; we.classList.remove('shake'); void we.offsetWidth; we.classList.add('bad', 'shake'); }
          TM.Audio.play('bad');
          els.imeInput.value = typed;
          els.hint.innerHTML = '🙈 Từ <b>' + KB.escapeHtml(typed) + '</b> chưa đúng. Hãy sửa thành <b>' + KB.escapeHtml(w.text) + '</b> rồi nhấn phím cách.';
          updateStats();
        } else {
          els.imeInput.value = '';
        }
      } else {
        if (we) we.classList.remove('bad');
        // gợi ý phím gốc tiếp theo
        scheduleHints();
        if (mode !== 'test') els.hint.innerHTML = 'Gõ từ <b>' + KB.escapeHtml(w.text) + '</b> rồi nhấn <b>phím cách</b>. Đang gõ: <b>' + KB.escapeHtml(raw) + '</b>';
      }
    }

    // ---------- Tạm dừng ----------
    function pause(idle) {
      if (st.finished || st.paused) return;
      st.paused = true;
      clearTimeout(st.hintTimer);
      els.pause.classList.add('show');
      els.pause.querySelector('.tp-pause-msg').textContent = idle ? 'Con đi đâu rồi? Đồng hồ đã tạm dừng.' : 'Đang tạm dừng';
      TM.Audio.stopMusic();
    }
    function resume() {
      if (!st.paused) return;
      st.paused = false;
      st.lastKeyAt = Date.now();
      st.lastTick = performance.now();
      els.pause.classList.remove('show');
      if (st.started) TM.Audio.startMusic();
      if (useIme) els.imeInput.focus();
      scheduleHints();
    }

    // ---------- Kết thúc ----------
    function finish(timeUp) {
      if (st.finished) return;
      st.finished = true;
      stopTimer();
      clearTimeout(st.hintTimer);
      detach();
      TM.Audio.stopMusic();
      KB.clearHighlight(els.kb);
      TM.Hands.clear(els.hands);
      const sec = Math.max(1, st.elapsed);
      const acc = st.keystrokes ? st.correct / st.keystrokes * 100 : 0;
      const result = {
        t: Date.now(),
        lessonId: opts.lesson.id,
        title: opts.lesson.title,
        mode: opts.sessionMode || mode,
        lang,
        chars: useIme ? words.slice(0, st.word).reduce((a, w) => a + w.text.length + 1, 0) : st.pos,
        total: useIme ? opts.text.length : keys.length,
        keystrokes: st.keystrokes,
        correct: st.correct,
        errors: st.errors,
        acc: Math.round(acc * 10) / 10,
        wpm: Math.round((st.correct / 5) / (sec / 60) * 10) / 10,
        sec: Math.round(sec),
        keyErr: st.keyErr,
        keyN: st.keyN,
        timeUp: !!timeUp,
        completed: timeUp || (useIme ? st.word >= words.length : st.pos >= keys.length)
      };
      setTimeout(() => opts.onFinish && opts.onFinish(result), 450);
    }

    function quit() {
      st.finished = true;
      stopTimer();
      clearTimeout(st.hintTimer);
      detach();
      TM.Audio.stopMusic();
    }

    // ---------- Gắn / gỡ sự kiện ----------
    const onBlur = () => { if (st.started && !st.finished) pause(); };
    function attach() {
      window.addEventListener('keydown', onKeyDown, true);
      window.addEventListener('keyup', onKeyUp, true);
      window.addEventListener('blur', onBlur);
      if (useIme) els.imeInput.addEventListener('input', onImeInput);
    }
    function detach() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      if (useIme) els.imeInput.removeEventListener('input', onImeInput);
    }

    // ---------- Khởi động ----------
    renderText();
    els.ime.style.display = useIme ? '' : 'none';
    if (useIme) { els.imeInput.value = ''; setTimeout(() => els.imeInput.focus(), 50); }
    els.pause.classList.remove('show');
    attach();
    updateView();
    updateStats();

    return { pause, resume, quit, finish: () => finish(false), state: st, keys, words, handleChar };
  }

  TM.Engine = { create };
})(window.TM);
