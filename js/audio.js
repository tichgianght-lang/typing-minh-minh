/* =========================================================
 * audio.js — Âm thanh tổng hợp bằng Web Audio (không cần file mp3,
 * chạy offline). Có 4 chủ đề âm thanh và nhạc nền nhẹ nhàng.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';

  let ctx = null, master = null, sfxGain = null, musicGain = null;
  const state = { sfx: true, music: false, volume: 0.7, sfxVolume: 0.8, musicVolume: 0.35, theme: 'chuong' };

  const THEMES = {
    chuong: { name: '🔔 Chuông leng keng', wave: 'sine', ok: [880, 1046], bad: 220, decay: 0.25 },
    go: { name: '🪵 Mộc cầm gỗ', wave: 'triangle', ok: [523, 659], bad: 196, decay: 0.15 },
    game: { name: '👾 Trò chơi 8-bit', wave: 'square', ok: [659, 784], bad: 165, decay: 0.08 },
    em: { name: '🌙 Êm dịu', wave: 'sine', ok: [440, 554], bad: 174, decay: 0.35 }
  };

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();
    sfxGain.connect(master); musicGain.connect(master); master.connect(ctx.destination);
    applyVolumes();
    return true;
  }

  function applyVolumes() {
    if (!ctx) return;
    master.gain.value = state.volume;
    sfxGain.gain.value = state.sfxVolume;
    musicGain.gain.value = state.musicVolume * 0.5;
  }

  function tone(freq, start, dur, opts) {
    opts = opts || {};
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opts.wave || 'sine';
    o.frequency.setValueAtTime(freq, start);
    if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, start + dur);
    const peak = (opts.gain || 0.25) * (o.type === 'square' ? 0.35 : 1);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(opts.out || sfxGain);
    o.start(start); o.stop(start + dur + 0.05);
  }

  function th() { return THEMES[state.theme] || THEMES.chuong; }

  let okStep = 0;
  const SFX = {
    // Gõ đúng: nốt nhạc vui, cao dần nhẹ theo chuỗi gõ đúng
    ok() {
      const t = th();
      const scale = [0, 2, 4, 7, 9, 12];
      const f = t.ok[0] * Math.pow(2, scale[okStep % scale.length] / 12);
      okStep++;
      tone(f, ctx.currentTime, t.decay, { wave: t.wave, gain: 0.16 });
    },
    // Gõ sai: tiếng "bụp" trầm, nhẹ nhàng – không gây sợ
    bad() {
      okStep = 0;
      const t = th();
      tone(t.bad, ctx.currentTime, 0.18, { wave: 'sine', gain: 0.18, slideTo: t.bad * 0.8 });
    },
    // Hoàn thành một từ
    word() {
      const t = th(), n = ctx.currentTime;
      tone(t.ok[1], n, 0.12, { wave: t.wave, gain: 0.12 });
      tone(t.ok[1] * 1.5, n + 0.07, 0.18, { wave: t.wave, gain: 0.1 });
    },
    // Hoàn thành bài: giai điệu chúc mừng
    finish() {
      const t = th(), n = ctx.currentTime;
      const notes = [523, 659, 784, 1046, 784, 1046];
      const times = [0, 0.12, 0.24, 0.36, 0.52, 0.64];
      notes.forEach((f, i) => tone(f, n + times[i], i === notes.length - 1 ? 0.6 : 0.2, { wave: t.wave === 'square' ? 'square' : 'triangle', gain: 0.18 }));
      tone(261, n, 0.9, { wave: 'sine', gain: 0.12 });
    },
    // Nhận huy hiệu / thành tích mới: tiếng lấp lánh
    reward() {
      const n = ctx.currentTime;
      [1046, 1318, 1568, 2093, 1568, 2093, 2637].forEach((f, i) => tone(f, n + i * 0.07, 0.25, { wave: 'sine', gain: 0.1 }));
    },
    click() { tone(660, ctx.currentTime, 0.05, { wave: 'sine', gain: 0.06 }); },
    pop() { tone(500, ctx.currentTime, 0.12, { wave: 'sine', gain: 0.18, slideTo: 1200 }); },
    tick() { tone(1200, ctx.currentTime, 0.03, { wave: 'sine', gain: 0.05 }); }
  };

  function play(name) {
    if (!state.sfx) return;
    if (!ensure()) return;
    try { SFX[name] && SFX[name](); } catch (e) { /* bỏ qua */ }
  }

  // ---------- Nhạc nền: giai điệu ngũ cung nhẹ nhàng, tự sinh ----------
  let musicTimer = null, nextTime = 0, beat = 0;
  const BPM = 76;
  const PENTA = [0, 2, 4, 7, 9];
  const CHORDS = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];

  function scheduleMusic() {
    const spb = 60 / BPM / 2; // nốt móc đơn
    while (nextTime < ctx.currentTime + 0.4) {
      const bar = Math.floor(beat / 8) % CHORDS.length;
      const chord = CHORDS[bar];
      if (beat % 8 === 0) {
        chord.forEach(f => tone(f / 2, nextTime, spb * 7.5, { wave: 'sine', gain: 0.05, out: musicGain }));
      }
      // giai điệu thưa, ngẫu nhiên nhẹ trong âm giai ngũ cung
      if (beat % 2 === 0 || Math.random() < 0.25) {
        if (Math.random() < 0.7) {
          const deg = PENTA[Math.floor(Math.random() * PENTA.length)];
          const f = 523.25 * Math.pow(2, deg / 12) * (Math.random() < 0.3 ? 0.5 : 1);
          tone(f, nextTime, spb * 1.8, { wave: 'triangle', gain: 0.045, out: musicGain });
        }
      }
      nextTime += spb;
      beat++;
    }
  }

  function startMusic() {
    if (!state.music || musicTimer) return;
    if (!ensure()) return;
    nextTime = ctx.currentTime + 0.1;
    musicTimer = setInterval(scheduleMusic, 120);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function configure(s) {
    if (!s) return;
    if ('sfx' in s) state.sfx = !!s.sfx;
    if ('music' in s) state.music = !!s.music;
    if ('volume' in s) state.volume = +s.volume;
    if ('sfxVolume' in s) state.sfxVolume = +s.sfxVolume;
    if ('musicVolume' in s) state.musicVolume = +s.musicVolume;
    if ('theme' in s && THEMES[s.theme]) state.theme = s.theme;
    applyVolumes();
    if (!state.music) stopMusic();
  }

  // Trình duyệt chỉ cho phát âm thanh sau khi người dùng tương tác
  function unlock() { ensure(); }

  TM.Audio = { play, startMusic, stopMusic, configure, unlock, THEMES, state, isMusicOn: () => !!musicTimer };
})(window.TM);
