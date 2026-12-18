/* =========================================================
 * illustrations.js — Hình minh họa tư thế ngồi (SVG tự vẽ)
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';

  const POSTURE_STEPS = [
    { id: 'back', icon: '🧍', title: 'Ngồi thẳng lưng', text: 'Lưng thẳng, tựa nhẹ vào ghế. Không cúi gập người xuống bàn phím.' },
    { id: 'feet', icon: '🦶', title: 'Hai chân đặt thoải mái', text: 'Hai bàn chân đặt phẳng trên sàn (hoặc trên một chiếc ghế kê chân nếu chân chưa chạm sàn).' },
    { id: 'elbow', icon: '💪', title: 'Khuỷu tay để tự nhiên', text: 'Hai khuỷu tay thả lỏng sát người, cánh tay gập gần thành góc vuông.' },
    { id: 'eyes', icon: '👀', title: 'Mắt cách màn hình vừa đủ', text: 'Mắt cách màn hình khoảng 50–70 cm (một sải tay). Mắt nhìn hơi xuống màn hình.' },
    { id: 'wrist', icon: '🤲', title: 'Cổ tay thả lỏng', text: 'Cổ tay thẳng, nâng nhẹ, không tì mạnh xuống bàn. Các ngón tay cong nhẹ như đang ôm quả trứng.' }
  ];

  function postureSvg() {
    return '' +
      '<svg viewBox="0 0 420 300" class="posture-svg" role="img" aria-label="Tư thế ngồi đúng">' +
      '<rect x="0" y="268" width="420" height="32" fill="#f3e9dc"/>' +
      // ghế
      '<g class="p-chair" fill="#c9a27e"><rect x="62" y="96" width="12" height="110" rx="5"/><rect x="66" y="196" width="100" height="12" rx="5"/><rect x="78" y="206" width="8" height="62"/><rect x="150" y="206" width="8" height="62"/></g>' +
      // bàn
      '<g fill="#a47148"><rect x="210" y="176" width="200" height="10" rx="3"/><rect x="225" y="186" width="9" height="82"/><rect x="390" y="186" width="9" height="82"/></g>' +
      // màn hình
      '<g><rect x="318" y="150" width="10" height="26" fill="#888"/><rect x="296" y="170" width="54" height="6" rx="2" fill="#888"/><rect x="286" y="70" width="76" height="82" rx="6" fill="#4d4d6b"/><rect x="292" y="76" width="64" height="66" rx="3" fill="#a8dcff"/></g>' +
      // bàn phím
      '<rect x="236" y="168" width="58" height="8" rx="2" fill="#666"/>' +
      // bé
      '<g class="p-kid" stroke-linecap="round" stroke-linejoin="round">' +
      // thân (lưng thẳng)
      '<line class="p-back" x1="122" y1="104" x2="116" y2="192" stroke="#4d96ff" stroke-width="26"/>' +
      // đùi + cẳng chân + bàn chân
      '<g class="p-feet"><line x1="118" y1="194" x2="196" y2="196" stroke="#3d5a80" stroke-width="20"/><line x1="196" y1="196" x2="198" y2="262" stroke="#3d5a80" stroke-width="16"/><path d="M190,264 L222,264" stroke="#333" stroke-width="10"/></g>' +
      // cánh tay
      '<g class="p-elbow"><line x1="126" y1="116" x2="146" y2="166" stroke="#4d96ff" stroke-width="13"/><line x1="146" y1="166" x2="214" y2="166" stroke="#f7c6a3" stroke-width="11"/></g>' +
      '<g class="p-wrist"><line x1="210" y1="166" x2="240" y2="164" stroke="#f7c6a3" stroke-width="10"/><circle cx="242" cy="164" r="7" fill="#f7c6a3" stroke="none"/></g>' +
      // đầu
      '<circle cx="132" cy="70" r="27" fill="#f7c6a3"/><path d="M106,62 C108,36 156,34 160,60 C150,50 120,50 106,62 Z" fill="#3b2a20"/>' +
      '<circle cx="146" cy="70" r="3" fill="#333"/><path d="M144,84 Q150,88 154,83" stroke="#c0504d" stroke-width="2" fill="none"/>' +
      '</g>' +
      // tầm mắt
      '<g class="p-eyes"><line x1="150" y1="70" x2="290" y2="100" stroke="#ff7aa8" stroke-width="2.5" stroke-dasharray="6 5"/><text x="214" y="72" font-size="14" fill="#d6336c" text-anchor="middle" font-weight="700">50–70 cm</text></g>' +
      // nhãn
      '<g class="p-labels" font-size="13" font-weight="700" fill="#333">' +
      '<text class="l-back" x="20" y="150">Lưng thẳng</text>' +
      '<text class="l-feet" x="214" y="252">Chân chạm sàn</text>' +
      '<text class="l-elbow" x="152" y="146">Khuỷu tay ~ 90°</text>' +
      '<text class="l-wrist" x="246" y="200">Cổ tay thả lỏng</text>' +
      '</g></svg>';
  }

  // Bàn tay đặt trên hàng phím cơ sở (minh hoạ đơn giản)
  TM.Illus = { POSTURE_STEPS, postureSvg };
})(window.TM);
