/* =========================================================
 * keyboard.js — Bàn phím QWERTY, ánh xạ 10 ngón, vẽ bàn phím ảo
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';

  // ----- 10 ngón tay -----
  // id: L5 = út trái, L4 = áp út trái, L3 = giữa trái, L2 = trỏ trái, L1 = cái trái
  //     R1 = cái phải, R2 = trỏ phải, R3 = giữa phải, R4 = áp út phải, R5 = út phải
  const FINGERS = {
    L5: { hand: 'trái', name: 'ngón út', color: '#c58af9', short: 'Út' },
    L4: { hand: 'trái', name: 'ngón áp út', color: '#6cb4ff', short: 'Áp út' },
    L3: { hand: 'trái', name: 'ngón giữa', color: '#5ed39a', short: 'Giữa' },
    L2: { hand: 'trái', name: 'ngón trỏ', color: '#ffad5c', short: 'Trỏ' },
    L1: { hand: 'trái', name: 'ngón cái', color: '#f59fc0', short: 'Cái' },
    R1: { hand: 'phải', name: 'ngón cái', color: '#f59fc0', short: 'Cái' },
    R2: { hand: 'phải', name: 'ngón trỏ', color: '#ffd84d', short: 'Trỏ' },
    R3: { hand: 'phải', name: 'ngón giữa', color: '#5ed39a', short: 'Giữa' },
    R4: { hand: 'phải', name: 'ngón áp út', color: '#6cb4ff', short: 'Áp út' },
    R5: { hand: 'phải', name: 'ngón út', color: '#c58af9', short: 'Út' }
  };

  // Phím ở hàng cơ sở của mỗi ngón (vị trí "nhà")
  const HOME_KEY = { L5: 'KeyA', L4: 'KeyS', L3: 'KeyD', L2: 'KeyF', R2: 'KeyJ', R3: 'KeyK', R4: 'KeyL', R5: 'Semicolon', L1: 'Space', R1: 'Space' };

  // ----- Bố cục bàn phím (US QWERTY) -----
  // [code, chữ thường, chữ khi giữ Shift, độ rộng (đơn vị phím), ngón]
  const ROWS = [
    [
      ['Backquote', '`', '~', 1, 'L5'], ['Digit1', '1', '!', 1, 'L5'], ['Digit2', '2', '@', 1, 'L4'], ['Digit3', '3', '#', 1, 'L3'],
      ['Digit4', '4', '$', 1, 'L2'], ['Digit5', '5', '%', 1, 'L2'], ['Digit6', '6', '^', 1, 'R2'], ['Digit7', '7', '&', 1, 'R2'],
      ['Digit8', '8', '*', 1, 'R3'], ['Digit9', '9', '(', 1, 'R4'], ['Digit0', '0', ')', 1, 'R5'], ['Minus', '-', '_', 1, 'R5'],
      ['Equal', '=', '+', 1, 'R5'], ['Backspace', 'Xóa', null, 2, 'R5']
    ],
    [
      ['Tab', 'Tab', null, 1.5, 'L5'], ['KeyQ', 'q', 'Q', 1, 'L5'], ['KeyW', 'w', 'W', 1, 'L4'], ['KeyE', 'e', 'E', 1, 'L3'],
      ['KeyR', 'r', 'R', 1, 'L2'], ['KeyT', 't', 'T', 1, 'L2'], ['KeyY', 'y', 'Y', 1, 'R2'], ['KeyU', 'u', 'U', 1, 'R2'],
      ['KeyI', 'i', 'I', 1, 'R3'], ['KeyO', 'o', 'O', 1, 'R4'], ['KeyP', 'p', 'P', 1, 'R5'], ['BracketLeft', '[', '{', 1, 'R5'],
      ['BracketRight', ']', '}', 1, 'R5'], ['Backslash', '\\', '|', 1.5, 'R5']
    ],
    [
      ['CapsLock', 'Caps', null, 1.75, 'L5'], ['KeyA', 'a', 'A', 1, 'L5'], ['KeyS', 's', 'S', 1, 'L4'], ['KeyD', 'd', 'D', 1, 'L3'],
      ['KeyF', 'f', 'F', 1, 'L2'], ['KeyG', 'g', 'G', 1, 'L2'], ['KeyH', 'h', 'H', 1, 'R2'], ['KeyJ', 'j', 'J', 1, 'R2'],
      ['KeyK', 'k', 'K', 1, 'R3'], ['KeyL', 'l', 'L', 1, 'R4'], ['Semicolon', ';', ':', 1, 'R5'], ['Quote', "'", '"', 1, 'R5'],
      ['Enter', 'Enter', null, 2.25, 'R5']
    ],
    [
      ['ShiftLeft', 'Shift', null, 2.25, 'L5'], ['KeyZ', 'z', 'Z', 1, 'L5'], ['KeyX', 'x', 'X', 1, 'L4'], ['KeyC', 'c', 'C', 1, 'L3'],
      ['KeyV', 'v', 'V', 1, 'L2'], ['KeyB', 'b', 'B', 1, 'L2'], ['KeyN', 'n', 'N', 1, 'R2'], ['KeyM', 'm', 'M', 1, 'R2'],
      ['Comma', ',', '<', 1, 'R3'], ['Period', '.', '>', 1, 'R4'], ['Slash', '/', '?', 1, 'R5'], ['ShiftRight', 'Shift', null, 2.75, 'R5']
    ],
    [
      ['ControlLeft', 'Ctrl', null, 1.5, null], ['MetaLeft', '', null, 1.25, null], ['AltLeft', 'Alt', null, 1.25, null],
      ['Space', 'Space', null, 6.25, 'R1'],
      ['AltRight', 'Alt', null, 1.25, null], ['ContextMenu', '', null, 1.25, null], ['ControlRight', 'Ctrl', null, 1.5, null]
    ]
  ];

  // Bảng tra cứu
  const KEYS = {};       // code -> info
  const CHAR_MAP = {};   // ký tự -> { code, shift }
  ROWS.forEach((row, r) => row.forEach(([code, lo, up, w, finger]) => {
    KEYS[code] = { code, lo, up, w, finger, row: r };
    if (lo && lo.length === 1) CHAR_MAP[lo] = { code, shift: false };
    if (up && up.length === 1) CHAR_MAP[up] = { code, shift: true };
  }));
  CHAR_MAP[' '] = { code: 'Space', shift: false };
  CHAR_MAP['\n'] = { code: 'Enter', shift: false };

  const ROW_NAMES = ['hàng phím số', 'hàng phím trên', 'hàng phím cơ sở', 'hàng phím dưới', 'hàng phím cách'];

  /** Đổi sự kiện bàn phím thành ký tự theo vị trí phím QWERTY vật lý (không phụ thuộc bộ gõ) */
  function charFromEvent(e) {
    if (e.code === 'Space') return ' ';
    const k = KEYS[e.code];
    if (k && k.lo && k.lo.length === 1) {
      let ch = e.shiftKey ? k.up : k.lo;
      // Caps Lock chỉ ảnh hưởng chữ cái
      if (/^Key/.test(e.code) && e.getModifierState && e.getModifierState('CapsLock')) {
        ch = e.shiftKey ? k.lo : k.up;
      }
      return ch;
    }
    // Không có mã phím (bàn phím lạ / sự kiện do bộ gõ gửi): dùng e.key nếu là ký tự ASCII
    if (e.key && e.key.length === 1 && e.key.charCodeAt(0) < 128) return e.key;
    return null;
  }

  /** Thông tin cách gõ một ký tự: phím, ngón, có cần Shift không, Shift bên nào */
  function keyInfo(ch) {
    const m = CHAR_MAP[ch];
    if (!m) return null;
    const k = KEYS[m.code];
    const info = { char: ch, code: m.code, finger: k.finger, shift: m.shift, row: k.row };
    if (ch === ' ') info.finger = 'R1';
    if (m.shift) {
      // Phím do tay trái gõ → dùng Shift phải, và ngược lại
      const leftHand = k.finger && k.finger[0] === 'L';
      info.shiftCode = leftHand ? 'ShiftRight' : 'ShiftLeft';
      info.shiftFinger = leftHand ? 'R5' : 'L5';
    }
    return info;
  }

  function fingerLabel(fid) {
    const f = FINGERS[fid];
    if (!f) return '';
    return f.name + ' tay ' + f.hand;
  }

  function keyLabel(ch) {
    if (ch === ' ') return 'phím cách (Space)';
    if (ch === ';') return 'phím chấm phẩy ( ; )';
    if (ch === ',') return 'phím dấu phẩy ( , )';
    if (ch === '.') return 'phím dấu chấm ( . )';
    if (/[A-Z]/.test(ch)) return 'chữ hoa ' + ch;
    if (/[a-z]/.test(ch)) return 'phím ' + ch.toUpperCase();
    return 'phím " ' + ch + ' "';
  }

  /** Câu hướng dẫn thân thiện cho một ký tự */
  function describe(ch) {
    const info = keyInfo(ch);
    if (!info) return '';
    if (ch === ' ') return 'Nhấn <b>phím cách</b> bằng <b>ngón cái</b> nhé!';
    let s = 'Gõ <b>' + escapeHtml(keyLabel(ch)) + '</b> bằng <b>' + fingerLabel(info.finger) + '</b>';
    if (info.shift) s += ', tay kia giữ <b>Shift ' + (info.shiftCode === 'ShiftRight' ? 'phải' : 'trái') + '</b> bằng ngón út';
    return s + '.';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ----- Vẽ bàn phím ảo -----
  function render(container) {
    container.innerHTML = '';
    container.classList.add('vkb');
    ROWS.forEach((row) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'vkb-row';
      row.forEach(([code, lo, up, w, finger]) => {
        const el = document.createElement('div');
        el.className = 'vkey';
        el.dataset.code = code;
        el.style.flexGrow = w;
        el.style.flexBasis = (w * 40) + 'px';
        if (finger) el.style.setProperty('--fc', FINGERS[finger].color);
        else el.classList.add('vkey-mute');
        if (code === 'KeyF' || code === 'KeyJ') el.classList.add('bump');
        if (['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'].includes(code)) el.classList.add('home');
        let label;
        if (/^Key/.test(code)) label = '<span class="kmain">' + up + '</span>';
        else if (up) label = '<span class="kup">' + escapeHtml(up) + '</span><span class="klo">' + escapeHtml(lo) + '</span>';
        else label = '<span class="kword">' + escapeHtml(lo) + '</span>';
        el.innerHTML = label;
        rowEl.appendChild(el);
      });
      container.appendChild(rowEl);
    });
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('class', 'vkb-arrow');
    container.appendChild(arrow);
    container.dataset.ready = '1';
    return container;
  }

  function keyEl(container, code) {
    return container.querySelector('.vkey[data-code="' + code + '"]');
  }

  /** Tô sáng phím cần gõ (và Shift nếu cần), vẽ mũi tên từ phím "nhà" đến phím đích */
  function highlight(container, ch, opts) {
    opts = opts || {};
    clearHighlight(container);
    if (ch == null) return;
    const info = keyInfo(ch);
    if (!info) return;
    const el = keyEl(container, info.code);
    if (el) el.classList.add('target');
    if (ch === ' ') { const s = keyEl(container, 'Space'); if (s) s.classList.add('target'); }
    if (info.shift) { const s = keyEl(container, info.shiftCode); if (s) s.classList.add('target', 'target-shift'); }
    if (opts.arrow !== false) drawArrow(container, info);
  }

  function drawArrow(container, info) {
    const svg = container.querySelector('.vkb-arrow');
    if (!svg) return;
    svg.innerHTML = '';
    const home = HOME_KEY[info.finger];
    if (!home || home === info.code) return;
    const a = keyEl(container, home), b = keyEl(container, info.code);
    if (!a || !b) return;
    const cr = container.getBoundingClientRect();
    const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (!cr.width) return;
    const x1 = ar.left + ar.width / 2 - cr.left, y1 = ar.top + ar.height / 2 - cr.top;
    const x2 = br.left + br.width / 2 - cr.left, y2 = br.top + br.height / 2 - cr.top;
    svg.setAttribute('viewBox', '0 0 ' + cr.width + ' ' + cr.height);
    const color = FINGERS[info.finger].color;
    svg.innerHTML =
      '<defs><marker id="ah" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="10" refY="7" orient="auto"><path d="M0,0 L14,7 L0,14 z" fill="#c2255c"/></marker></defs>' +
      '<circle cx="' + x1 + '" cy="' + y1 + '" r="16" fill="none" stroke="' + color + '" stroke-width="3" stroke-dasharray="4 3"/>' +
      '<line class="arrow-line" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#c2255c" stroke-width="3" stroke-linecap="round" marker-end="url(#ah)"/>';
  }

  function clearHighlight(container) {
    container.querySelectorAll('.vkey.target').forEach(el => el.classList.remove('target', 'target-shift'));
    const svg = container.querySelector('.vkb-arrow');
    if (svg) svg.innerHTML = '';
  }

  /** Nháy phím khi được nhấn (đúng: xanh, sai: đỏ) */
  function flash(container, code, ok) {
    const el = keyEl(container, code);
    if (!el) return;
    const cls = ok ? 'press-ok' : 'press-bad';
    el.classList.remove('press-ok', 'press-bad');
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 300);
  }

  /** Tô màu các phím của một ngón tay (dùng ở bài "Hai bàn tay, mười ngón") */
  function showFinger(container, fid) {
    container.querySelectorAll('.vkey').forEach(el => {
      const k = KEYS[el.dataset.code];
      const on = fid && k && (k.finger === fid || (el.dataset.code === 'Space' && (fid === 'L1' || fid === 'R1')));
      el.classList.toggle('dim', !!fid && !on);
      el.classList.toggle('finger-on', !!on);
    });
  }

  /** Đổi tô màu ngón trên phím (bật/tắt) */
  function setColored(container, on) { container.classList.toggle('uncolored', !on); }

  TM.KB = {
    FINGERS, HOME_KEY, ROWS, KEYS, CHAR_MAP, ROW_NAMES,
    charFromEvent, keyInfo, fingerLabel, keyLabel, describe, escapeHtml,
    render, highlight, clearHighlight, flash, showFinger, setColored, keyEl
  };
})(window.TM);
