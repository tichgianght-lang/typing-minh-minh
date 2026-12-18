/* =========================================================
 * vietnamese.js — Chuyển chữ tiếng Việt sang chuỗi phím Telex,
 * nhận biết bộ gõ UniKey/EVKey đang bật.
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';

  const TONE_KEY = { '\u0301': 's', '\u0300': 'f', '\u0309': 'r', '\u0303': 'x', '\u0323': 'j' };
  const TONE_NAME = { s: 'sắc', f: 'huyền', r: 'hỏi', x: 'ngã', j: 'nặng' };

  /** Có chứa chữ tiếng Việt có dấu không */
  function hasVietnamese(s) {
    return /[^\x00-\x7F]/.test(s);
  }

  /**
   * Chuyển một từ tiếng Việt sang chuỗi phím Telex.
   * "Việt" -> "Vieejt", "đường" -> "dduwowngf", "Bé" -> "Bes"
   * Dấu thanh được gõ ở cuối từ (cách gõ phổ biến, UniKey/EVKey đều hiểu).
   */
  function wordToTelex(word) {
    let out = '';
    let tone = '';
    let trail = '';
    // Tách dấu câu ở cuối từ để đặt phím dấu thanh trước dấu câu
    const m = word.match(/^(.*?)([.,!?;:"')\]]*)$/);
    let core = m ? m[1] : word;
    trail = m ? m[2] : '';
    for (const ch of core) {
      if (ch === 'đ') { out += 'dd'; continue; }
      if (ch === 'Đ') { out += 'Dd'; continue; }
      const d = ch.normalize('NFD');
      let base = d[0];
      let mod = '';
      for (const mk of d.slice(1)) {
        if (TONE_KEY[mk]) tone = TONE_KEY[mk];
        else if (mk === '\u0302') mod = base.toLowerCase(); // â ê ô -> aa ee oo
        else if (mk === '\u0306' || mk === '\u031B') mod = 'w'; // ă ơ ư -> aw ow uw
      }
      out += base + mod;
    }
    return out + tone + trail;
  }

  /** Chuyển cả câu: giữ nguyên khoảng trắng */
  function textToTelex(text) {
    return text.split(' ').map(wordToTelex).join(' ');
  }

  /** Giải thích chuỗi Telex của một từ cho trẻ */
  function explainTelex(word) {
    const tips = [];
    for (const ch of word) {
      const d = ch.normalize('NFD');
      const lower = ch.toLowerCase();
      if (lower === 'đ') tips.push('đ = d + d');
      for (const mk of d.slice(1)) {
        const b = d[0].toLowerCase();
        if (mk === '\u0302') tips.push((b + '\u0302').normalize('NFC') + ' = ' + b + ' + ' + b);
        if (mk === '\u0306') tips.push('ă = a + w');
        if (mk === '\u031B') tips.push(b === 'o' ? 'ơ = o + w' : 'ư = u + w');
        if (TONE_KEY[mk]) tips.push('dấu ' + TONE_NAME[TONE_KEY[mk]] + ' = ' + TONE_KEY[mk]);
      }
    }
    return Array.from(new Set(tips)).join(' · ').replace(/\u0302/g, '^');
  }

  /**
   * Phát hiện sự kiện phím do bộ gõ tiếng Việt tạo ra:
   *  - ký tự có dấu (UniKey/EVKey gửi ký tự Unicode trực tiếp)
   *  - "Process" / đang soạn chữ (IME trên macOS, bộ gõ của Windows)
   */
  function isImeEvent(e) {
    if (e.isComposing || e.key === 'Process' || e.keyCode === 229) return true;
    if (e.key && e.key.length === 1 && e.key.charCodeAt(0) > 127) return true;
    return false;
  }

  /** Bỏ dấu tiếng Việt (dùng để gợi ý phím gốc) */
  function stripMarks(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  }

  TM.VN = { wordToTelex, textToTelex, explainTelex, isImeEvent, hasVietnamese, stripMarks, TONE_NAME };
})(window.TM);
