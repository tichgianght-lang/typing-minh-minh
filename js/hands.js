/* =========================================================
 * hands.js — Hình minh họa hai bàn tay (SVG), tô sáng ngón tay
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  // Hình học một bàn tay TRÁI nhìn từ trên xuống (ngón út bên trái, ngón cái bên phải)
  // [fingerIndex 5..1, x, y(top), width, height, rotate]
  const LEFT_SHAPE = [
    [5, 22, 70, 30, 78, -8],
    [4, 60, 36, 34, 106, -3],
    [3, 101, 22, 36, 118, 0],
    [2, 144, 38, 34, 102, 4],
    [1, 186, 118, 34, 76, 38]
  ];
  const HOME_LETTER = { L5: 'A', L4: 'S', L3: 'D', L2: 'F', L1: '␣', R1: '␣', R2: 'J', R3: 'K', R4: 'L', R5: ';' };

  function el(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function buildHand(side) {
    const g = el('g', { class: 'hand hand-' + side });
    const inner = el('g', {});
    if (side === 'R') inner.setAttribute('transform', 'translate(250,0) scale(-1,1)');
    // Lòng bàn tay
    inner.appendChild(el('path', {
      class: 'palm',
      d: 'M24,150 C20,120 30,108 52,106 L178,108 C200,110 212,130 210,160 L204,206 C200,226 180,236 150,236 L70,236 C42,236 28,222 26,200 Z'
    }));
    LEFT_SHAPE.forEach(([n, x, y, w, h, rot]) => {
      const fid = side + n;
      const fg = el('g', { class: 'finger', 'data-f': fid });
      const cx = x + w / 2, by = y + h;
      const tr = el('g', { class: 'finger-move' });
      tr.setAttribute('style', 'transform-origin:' + cx + 'px ' + by + 'px; transform: rotate(' + rot + 'deg)');
      const anim = el('g', { class: 'finger-anim' });
      anim.appendChild(el('rect', { class: 'finger-body', x: x, y: y, width: w, height: h + 20, rx: w / 2, ry: w / 2 }));
      anim.appendChild(el('ellipse', { class: 'nail', cx: cx, cy: y + 15, rx: w * 0.3, ry: 10 }));
      // Nhãn chữ trên đầu ngón (phím hàng cơ sở)
      const t = el('text', { class: 'finger-key', x: cx, y: y + 20, 'text-anchor': 'middle' });
      if (side === 'R') t.setAttribute('transform', 'translate(' + (2 * cx) + ',0) scale(-1,1)');
      t.textContent = HOME_LETTER[fid];
      anim.appendChild(t);
      tr.appendChild(anim);
      fg.appendChild(tr);
      fg.style.setProperty('--fc', TM.KB.FINGERS[fid].color);
      inner.appendChild(fg);
    });
    g.appendChild(inner);
    const label = el('text', { class: 'hand-label', x: 125, y: 262, 'text-anchor': 'middle' });
    label.textContent = side === 'L' ? 'Tay trái' : 'Tay phải';
    g.appendChild(label);
    return g;
  }

  function render(container) {
    container.innerHTML = '';
    container.classList.add('hands');
    const svg = el('svg', { viewBox: '0 0 560 272', class: 'hands-svg', role: 'img', 'aria-label': 'Hai bàn tay' });
    const L = buildHand('L');
    const R = buildHand('R');
    L.setAttribute('transform', 'translate(10,4)');
    R.setAttribute('transform', 'translate(300,4)');
    svg.appendChild(L); svg.appendChild(R);
    container.appendChild(svg);
    const tip = document.createElement('div');
    tip.className = 'hands-tip';
    container.appendChild(tip);
    return container;
  }

  /**
   * Tô sáng ngón tay. dir: 'up' (vươn lên hàng trên), 'down' (co xuống hàng dưới), 'side', 'home'
   * extra: ngón phụ (ví dụ ngón út giữ Shift)
   */
  function highlight(container, fid, opts) {
    opts = opts || {};
    clear(container);
    const svg = container.querySelector('svg');
    if (!svg || !fid) return;
    const ids = fid === 'R1' || fid === 'L1' ? ['L1', 'R1'] : [fid];
    ids.forEach(id => {
      const f = svg.querySelector('.finger[data-f="' + id + '"]');
      if (!f) return;
      f.classList.add('on');
      if (opts.dir) f.classList.add('dir-' + opts.dir);
      const t = f.querySelector('.finger-key');
      if (t && opts.keyText) t.textContent = opts.keyText;
    });
    if (opts.extra) {
      const f2 = svg.querySelector('.finger[data-f="' + opts.extra + '"]');
      if (f2) { f2.classList.add('on', 'on-extra'); const t2 = f2.querySelector('.finger-key'); if (t2) t2.textContent = '⇧'; }
    }
    svg.querySelectorAll('.hand').forEach(h => h.classList.toggle('active', !!h.querySelector('.finger.on:not(.on-extra)')));
    const tip = container.querySelector('.hands-tip');
    if (tip) tip.innerHTML = opts.tip || '';
  }

  function clear(container) {
    const svg = container.querySelector('svg');
    if (!svg) return;
    svg.querySelectorAll('.finger').forEach(f => {
      f.classList.remove('on', 'on-extra', 'dir-up', 'dir-down', 'dir-side', 'dir-far', 'dir-home');
      const t = f.querySelector('.finger-key');
      if (t) t.textContent = HOME_LETTER[f.dataset.f];
    });
    svg.querySelectorAll('.hand').forEach(h => h.classList.remove('active'));
    const tip = container.querySelector('.hands-tip');
    if (tip) tip.innerHTML = '';
  }

  /** Tô màu "nhiệt" cho ngón yếu: map fid -> 0..1 */
  function setHeat(container, heat) {
    const svg = container.querySelector('svg');
    if (!svg) return;
    svg.querySelectorAll('.finger').forEach(f => {
      const v = heat[f.dataset.f] || 0;
      f.classList.toggle('weak', v > 0.05);
      f.style.setProperty('--heat', String(Math.min(1, v)));
    });
  }

  /** Cho phép bấm vào ngón tay */
  function onFingerClick(container, cb) {
    container.querySelectorAll('.finger').forEach(f => {
      f.style.cursor = 'pointer';
      f.addEventListener('click', () => cb(f.dataset.f));
    });
  }

  /** Hướng di chuyển ngón tay từ phím "nhà" tới phím đích */
  function directionFor(info) {
    if (!info) return 'home';
    if (info.char === ' ') return 'home';
    const home = TM.KB.HOME_KEY[info.finger];
    if (home === info.code) return 'home';
    if (info.row <= 1) return info.row === 0 ? 'far' : 'up';
    if (info.row === 3) return 'down';
    return 'side';
  }

  TM.Hands = { render, highlight, clear, setHeat, onFingerClick, directionFor, HOME_LETTER };
})(window.TM);
