/* =========================================================
 * curriculum.js — GIÁO TRÌNH 7 CẤP ĐỘ + bộ tạo bài tập tự động
 *
 * CÁCH THÊM BÀI MỚI (xem thêm HUONG-DAN-MO-RONG-GIAO-TRINH.md):
 *   Thêm một đối tượng vào mảng "lessons" của cấp độ mong muốn:
 *   {
 *     id: '3-8',                 // mã bài, KHÔNG trùng, không đổi sau khi bé đã học
 *     title: 'Tên bài',
 *     type: 'drill',             // drill | tour | posture | fingers | homeplace | timed
 *     newKeys: 'ei',             // các phím mới của bài (ứng dụng tự cộng dồn phím đã học)
 *     plan: ['new','pair','mix','words'],  // các phần của bài, xem GENERATORS bên dưới
 *     intro: 'Lời giới thiệu cho bé',
 *     texts: ['câu 1', 'câu 2']  // (tuỳ chọn) văn bản cố định của riêng bài
 *   }
 * ========================================================= */
window.TM = window.TM || {};

(function (TM) {
  'use strict';

  const LEVELS = [
    {
      id: 1, title: 'Làm quen với bàn phím', icon: '⌨️', color: '#ff9f68',
      desc: 'Biết bàn phím, tư thế ngồi, 10 ngón tay và cách đặt tay.',
      lessons: [
        { id: '1-1', title: 'Bàn phím QWERTY', type: 'tour', intro: 'Cùng khám phá bàn phím máy tính nhé! Bấm thử bất kỳ phím nào trên bàn phím thật hoặc nhấp chuột vào bàn phím trên màn hình.' },
        { id: '1-2', title: 'Tư thế ngồi đúng', type: 'posture', intro: 'Ngồi đúng giúp con gõ nhanh hơn, không mỏi lưng và không hại mắt.' },
        { id: '1-3', title: 'Hai bàn tay, mười ngón', type: 'fingers', intro: 'Mỗi ngón tay có một "đội phím" riêng. Bấm vào từng ngón tay để xem đội phím của ngón đó.' },
        { id: '1-4', title: 'Đặt tay vào hàng phím cơ sở', type: 'homeplace', intro: 'Hàng phím cơ sở là "ngôi nhà" của các ngón tay. Sau mỗi lần gõ, ngón tay lại về nhà.' },
        { id: '1-5', title: 'Phím cách – ngón cái', type: 'drill', newKeys: ' fj', plan: ['space'], intro: 'Phím cách (Space) dài nhất bàn phím. Hai ngón cái nghỉ trên phím cách, nhấn bằng ngón cái nhé!' }
      ]
    },
    {
      id: 2, title: 'Hàng phím cơ sở', icon: '🏠', color: '#ffc94d',
      desc: 'A S D F – J K L ; và G H.',
      lessons: [
        { id: '2-1', title: 'Phím F và J', type: 'drill', newKeys: 'fj', plan: ['new', 'new', 'mix'], intro: 'Sờ thấy gờ nổi nhỏ trên F và J không? Đó là chỗ của hai ngón trỏ. Không cần nhìn cũng tìm được!' },
        { id: '2-2', title: 'Phím D và K', type: 'drill', newKeys: 'dk', plan: ['new', 'pair', 'mix'], intro: 'Ngón giữa tay trái ở D, ngón giữa tay phải ở K.' },
        { id: '2-3', title: 'Phím S và L', type: 'drill', newKeys: 'sl', plan: ['new', 'pair', 'mix'], intro: 'Ngón áp út tay trái ở S, ngón áp út tay phải ở L.' },
        { id: '2-4', title: 'Phím A và ;', type: 'drill', newKeys: 'a;', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón út tay trái ở A, ngón út tay phải ở phím chấm phẩy ;' },
        { id: '2-5', title: 'Phối hợp hai tay', type: 'drill', newKeys: '', plan: ['alt', 'mix', 'words'], intro: 'Tay trái gõ một phím, tay phải gõ một phím – như hai bạn chơi bóng chuyền!' },
        { id: '2-6', title: 'Phím G và H', type: 'drill', newKeys: 'gh', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón trỏ trái bước sang phải để gõ G, ngón trỏ phải bước sang trái để gõ H. Gõ xong nhớ về F và J nhé!' },
        { id: '2-7', title: 'Từ trên hàng cơ sở', type: 'drill', newKeys: '', plan: ['words', 'words', 'mix'], intro: 'Chỉ với hàng cơ sở, con đã gõ được nhiều từ tiếng Anh: dad, sad, glass, flash...' },
        { id: '2-8', title: 'Thử thách hàng cơ sở', type: 'drill', newKeys: '', plan: ['mix', 'words', 'mix', 'words'], intro: 'Ôn lại toàn bộ hàng cơ sở. Cố gắng không nhìn bàn phím nhé!' }
      ]
    },
    {
      id: 3, title: 'Hàng phím trên', icon: '⬆️', color: '#7bd389',
      desc: 'Q W E R T – Y U I O P.',
      lessons: [
        { id: '3-1', title: 'Phím E và I', type: 'drill', newKeys: 'ei', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón giữa vươn lên một chút: tay trái gõ E, tay phải gõ I. Xong lại về D và K.' },
        { id: '3-2', title: 'Phím R và U', type: 'drill', newKeys: 'ru', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón trỏ vươn lên: tay trái gõ R, tay phải gõ U.' },
        { id: '3-3', title: 'Phím T và Y', type: 'drill', newKeys: 'ty', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón trỏ vươn lên chéo vào giữa: tay trái gõ T, tay phải gõ Y.' },
        { id: '3-4', title: 'Phím W và O', type: 'drill', newKeys: 'wo', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón áp út vươn lên: tay trái gõ W, tay phải gõ O.' },
        { id: '3-5', title: 'Phím Q và P', type: 'drill', newKeys: 'qp', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón út vươn lên: tay trái gõ Q, tay phải gõ P. Ngón út hơi yếu nên cần luyện nhiều hơn một chút!' },
        { id: '3-6', title: 'Hàng trên + hàng cơ sở', type: 'drill', newKeys: '', plan: ['words', 'mix', 'words'], intro: 'Bây giờ con gõ được rất nhiều từ: tree, house, water, party...' },
        { id: '3-7', title: 'Thử thách hàng trên', type: 'drill', newKeys: '', plan: ['words', 'words', 'words'], intro: 'Gõ thật chính xác, không cần vội!' }
      ]
    },
    {
      id: 4, title: 'Hàng phím dưới', icon: '⬇️', color: '#5ec8e5',
      desc: 'Z X C V B – N M , .',
      lessons: [
        { id: '4-1', title: 'Phím V và M', type: 'drill', newKeys: 'vm', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón trỏ co xuống: tay trái gõ V, tay phải gõ M.' },
        { id: '4-2', title: 'Phím B và N', type: 'drill', newKeys: 'bn', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón trỏ co xuống chéo vào giữa: tay trái gõ B, tay phải gõ N.' },
        { id: '4-3', title: 'Phím C và dấu phẩy', type: 'drill', newKeys: 'c,', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón giữa co xuống: tay trái gõ C, tay phải gõ dấu phẩy ( , ).' },
        { id: '4-4', title: 'Phím X và dấu chấm', type: 'drill', newKeys: 'x.', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón áp út co xuống: tay trái gõ X, tay phải gõ dấu chấm ( . ).' },
        { id: '4-5', title: 'Phím Z', type: 'drill', newKeys: 'z', plan: ['new', 'pair', 'mix', 'words'], intro: 'Ngón út tay trái co xuống gõ Z: zoo, zebra, lazy!' },
        { id: '4-6', title: 'Thử thách hàng dưới', type: 'drill', newKeys: '', plan: ['words', 'mix', 'words'], intro: 'Ôn tập cả ba hàng phím. Con giỏi lắm!' }
      ]
    },
    {
      id: 5, title: 'Toàn bộ chữ cái', icon: '🔤', color: '#a48cf0',
      desc: 'Từ ngắn, từ dài, cụm từ và câu đơn giản.',
      lessons: [
        { id: '5-1', title: 'Từ ngắn', type: 'drill', newKeys: '', plan: ['short', 'short', 'short'], intro: 'Những từ 2–4 chữ cái. Gõ đều tay như gõ trống nhé!' },
        { id: '5-2', title: 'Từ dài hơn', type: 'drill', newKeys: '', plan: ['long', 'long'], intro: 'Những từ dài hơn. Nhìn màn hình, không nhìn tay!' },
        { id: '5-3', title: 'Cụm từ', type: 'drill', newKeys: '', plan: ['phrases'], intro: 'Ghép các từ thành cụm: a red hat, my blue bike...' },
        { id: '5-4', title: 'Câu đơn giản', type: 'drill', newKeys: '', plan: ['sentLower'], intro: 'Gõ những câu tiếng Anh ngắn, chưa cần chữ hoa.' },
        { id: '5-5', title: 'Ôn tập toàn bộ chữ cái', type: 'drill', newKeys: '', plan: ['alphabet', 'words', 'sentLower'], intro: 'Bài ôn có đủ 26 chữ cái. Con làm được!' }
      ]
    },
    {
      id: 6, title: 'Gõ chữ thực tế', icon: '📝', color: '#ff7aa8',
      desc: 'Chữ hoa, phím Shift, dấu câu, câu tiếng Anh và tiếng Việt.',
      lessons: [
        { id: '6-1', title: 'Shift trái – chữ hoa tay phải', type: 'drill', newKeys: 'JKLHUIOPYNM', plan: ['capsR', 'capsWordsR'], intro: 'Muốn gõ chữ hoa của tay phải (J, K, L, H, U...), ngón út tay TRÁI giữ Shift trái, rồi tay phải gõ chữ.' },
        { id: '6-2', title: 'Shift phải – chữ hoa tay trái', type: 'drill', newKeys: 'ASDFGQWERTZXCVB', plan: ['capsL', 'capsWordsL'], intro: 'Chữ hoa của tay trái (A, S, D, F, T...): ngón út tay PHẢI giữ Shift phải, tay trái gõ chữ.' },
        { id: '6-3', title: 'Dấu câu ? ! \' :', type: 'drill', newKeys: '?!\':"', plan: ['punct'], intro: 'Dấu chấm hỏi (?) và dấu chấm than (!) cần giữ Shift. Câu hỏi kết thúc bằng dấu ?' },
        { id: '6-4', title: 'Câu tiếng Anh đơn giản', type: 'drill', newKeys: '', plan: ['sentEn'], intro: 'Câu có chữ hoa đầu câu và dấu câu cuối câu.' },
        { id: '6-5', title: 'Đoạn văn tiếng Anh ngắn', type: 'drill', newKeys: '', plan: ['paraEn'], intro: 'Một câu chuyện nhỏ bằng tiếng Anh. Gõ chậm mà chắc nhé!' },
        { id: '6-6', title: 'Làm quen gõ tiếng Việt (Telex)', type: 'drill', lang: 'vi', newKeys: '', plan: ['wordsVi'], intro: 'Gõ tiếng Việt kiểu Telex: aa = â, ee = ê, oo = ô, aw = ă, ow = ơ, uw = ư, dd = đ. Dấu: s sắc, f huyền, r hỏi, x ngã, j nặng.' },
        { id: '6-7', title: 'Câu tiếng Việt đơn giản', type: 'drill', lang: 'vi', newKeys: '', plan: ['sentVi'], intro: 'Gõ những câu tiếng Việt ngắn, có dấu.' },
        { id: '6-8', title: 'Đoạn văn tiếng Việt ngắn', type: 'drill', lang: 'vi', newKeys: '', plan: ['paraVi'], intro: 'Một đoạn văn ngắn bằng tiếng Việt. Cố lên!' }
      ]
    },
    {
      id: 7, title: 'Tăng tốc độ', icon: '🚀', color: '#4d96ff',
      desc: 'Gõ theo thời gian, đoạn văn dài hơn, kiểm tra tốc độ.',
      lessons: [
        { id: '7-1', title: 'Gõ 1 phút', type: 'timed', duration: 60, minWpm: 8, plan: ['words'], intro: 'Gõ trong 1 phút. Đúng quan trọng hơn nhanh: cần đạt độ chính xác cao và khoảng 8 từ/phút.' },
        { id: '7-2', title: 'Đoạn văn ngắn tính giờ', type: 'timed', duration: 120, minWpm: 10, plan: ['speedEn'], textLevel: 1, intro: 'Gõ đoạn văn trong 2 phút.' },
        { id: '7-3', title: 'Gõ 3 phút', type: 'timed', duration: 180, minWpm: 10, plan: ['sentEn', 'words'], intro: 'Giữ nhịp đều trong 3 phút. Nếu mỏi tay, thả lỏng vai nhé.' },
        { id: '7-4', title: 'Đoạn văn khó hơn', type: 'timed', duration: 180, minWpm: 12, plan: ['speedEn'], textLevel: 3, intro: 'Đoạn văn dài hơn, có chữ hoa và dấu câu.' },
        { id: '7-5', title: 'Kiểm tra tốc độ 5 phút', type: 'timed', duration: 300, minWpm: 12, plan: ['speedEn', 'paraEn'], textLevel: 4, forceTest: true, intro: 'Bài kiểm tra lớn! Không có gợi ý ngón tay. Hít thở sâu và bắt đầu nhé.' },
        { id: '7-6', title: 'Phím số (nâng cao – không bắt buộc)', type: 'drill', optional: true, newKeys: '1234567890', plan: ['digits', 'numbers'], intro: 'Hàng phím số ở trên cùng. Ngón tay vươn lên xa, nhớ quay về hàng cơ sở!' }
      ]
    }
  ];

  // ---- Tính tập phím đã học (cộng dồn) cho từng bài ----
  const HOME = 'asdfjkl;';
  (function computePools() {
    let pool = new Set();
    LEVELS.forEach(lv => lv.lessons.forEach(ls => {
      ls.level = lv.id;
      if (ls.type === 'drill' || ls.type === 'timed') {
        (ls.newKeys || '').split('').forEach(c => { if (/[a-z;,.]/.test(c)) pool.add(c); });
        ls.pool = Array.from(pool).join('');
      }
    }));
  })();

  // ===================== BỘ TẠO BÀI TẬP =====================
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (arr) => arr[rnd(arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function lettersOf(pool) { return pool.replace(/[^a-z;,.]/g, '').split(''); }
  function letterSet(pool) { return new Set(pool.replace(/[^a-z]/g, '').split('')); }

  function wordsFor(pool, opts) {
    opts = opts || {};
    const set = letterSet(pool);
    return TM.TEXTS.words.filter(w => {
      if (opts.min && w.length < opts.min) return false;
      if (opts.max && w.length > opts.max) return false;
      for (const c of w) if (!set.has(c)) return false;
      return true;
    });
  }

  // Độ khó: 1 dễ, 2 vừa, 3 khó
  function groupLen(diff) { return diff === 1 ? 2 + rnd(2) : diff === 2 ? 3 + rnd(3) : 4 + rnd(4); }

  const GENERATORS = {
    // Phím cách: các nhóm f / j ngắn
    space(ctx) {
      const out = [];
      for (let i = 0; i < 12; i++) out.push(pick(['f', 'j', 'ff', 'jj', 'fj', 'jf', 'f', 'j']));
      return out;
    },
    // Phím mới: lặp lại có nhịp
    new(ctx) {
      const keys = ctx.newKeys.filter(c => c !== ' ');
      const out = [];
      const d = ctx.diff;
      keys.forEach(k => {
        out.push(k.repeat(3), k.repeat(d === 1 ? 2 : 3));
      });
      for (let i = 0; i < (d === 1 ? 6 : 8); i++) {
        let g = '';
        const len = d === 1 ? 2 + rnd(2) : 3 + rnd(2);
        for (let j = 0; j < len; j++) g += pick(keys);
        out.push(g);
      }
      return out;
    },
    // Phím mới ghép với phím cũ
    pair(ctx) {
      const keys = ctx.newKeys.filter(c => c !== ' ');
      const old = ctx.letters.filter(c => !keys.includes(c));
      const out = [];
      for (let i = 0; i < 12; i++) {
        const n = pick(keys), o = old.length ? pick(old) : pick(keys);
        out.push(pick([n + o, o + n, n + o + n, o + n + o, n + n + o]));
      }
      return out;
    },
    // Xen kẽ tay trái – tay phải
    alt(ctx) {
      const L = ctx.letters.filter(c => 'qwertasdfgzxcvb'.includes(c));
      const R = ctx.letters.filter(c => 'yuiophjkl;nm,.'.includes(c));
      const out = [];
      for (let i = 0; i < 12; i++) {
        let g = '';
        const len = groupLen(ctx.diff);
        for (let j = 0; j < len; j++) g += (j % 2 === 0) ? pick(L) : pick(R);
        out.push(g);
      }
      return out;
    },
    // Nhóm ngẫu nhiên, ưu tiên phím mới
    mix(ctx) {
      const keys = ctx.newKeys.filter(c => c !== ' ' && /[a-z;,.]/.test(c));
      const out = [];
      for (let i = 0; i < 14; i++) {
        let g = '';
        const len = groupLen(ctx.diff);
        for (let j = 0; j < len; j++) {
          // dấu , . ; chỉ đứng cuối nhóm cho tự nhiên
          let c = (keys.length && Math.random() < 0.4) ? pick(keys) : pick(ctx.letters);
          if (/[;,.]/.test(c) && j < len - 1) c = pick(ctx.letters.filter(x => /[a-z]/.test(x)) || ['f']);
          g += c;
        }
        out.push(g);
      }
      return out;
    },
    // Từ thật
    words(ctx) {
      const maxLen = ctx.diff === 1 ? 5 : ctx.diff === 2 ? 7 : 12;
      let list = wordsFor(ctx.pool, { max: maxLen });
      if (list.length < 6) list = wordsFor(ctx.pool);
      if (list.length < 4) return GENERATORS.mix(ctx);
      const keys = ctx.newKeys.filter(c => /[a-z]/.test(c));
      const withNew = keys.length ? list.filter(w => keys.some(k => w.includes(k))) : [];
      const out = [];
      for (let i = 0; i < 14; i++) out.push((withNew.length && Math.random() < 0.6) ? pick(withNew) : pick(list));
      // Thêm dấu câu đã học cho tự nhiên
      if (ctx.letters.includes(',')) for (let i = 1; i < out.length - 1; i += 4) out[i] += ',';
      if (ctx.letters.includes('.')) out[out.length - 1] += '.';
      return out;
    },
    short(ctx) { return shuffle(wordsFor(ctx.pool, { max: 4 })).slice(0, 16); },
    long(ctx) { return shuffle(wordsFor(ctx.pool, { min: 5 })).slice(0, 12); },
    phrases(ctx) { return shuffle(TM.TEXTS.phrases).slice(0, 6); },
    sentLower(ctx) { return shuffle(TM.TEXTS.sentencesLower).slice(0, 4); },
    alphabet(ctx) {
      return [pick(['the quick brown fox jumps over the lazy dog', 'pack my box with five dozen big jugs', 'a quick zebra jumps over six lazy brown dogs', 'the five boxing wizards jump quickly'])];
    },
    capsR(ctx) {
      const caps = 'JKLHUIOPYNM'.split('');
      const out = [];
      for (let i = 0; i < 12; i++) out.push(pick(caps) + pick(ctx.letters.filter(c => /[a-z]/.test(c))));
      return out;
    },
    capsWordsR() { return shuffle(['Jack', 'Kate', 'Lily', 'Hoa', 'Uyen', 'Ivy', 'Oscar', 'Peter', 'Yen', 'Nam', 'Minh', 'Linh', 'Hanoi', 'London', 'Mai', 'Ken', 'Lan']).slice(0, 10); },
    capsL(ctx) {
      const caps = 'ASDFGQWERTZXCVB'.split('');
      const out = [];
      for (let i = 0; i < 12; i++) out.push(pick(caps) + pick(ctx.letters.filter(c => /[a-z]/.test(c))));
      return out;
    },
    capsWordsL() { return shuffle(['Anna', 'Sam', 'Duc', 'Fred', 'Grace', 'Tom', 'Rose', 'Emma', 'Will', 'Zoe', 'Ben', 'Chau', 'Viet', 'Tu', 'Ha', 'Sun', 'Bella']).slice(0, 10); },
    punct() {
      return shuffle(['Yes!', 'No?', 'Wow!', 'Why?', 'I\'m fine.', 'Let\'s go!', 'Look: a cat!', 'Who is it?', 'It\'s me!', 'Hi, Nam!', 'Stop!', 'Is it red?', 'Say "hello".']).slice(0, 8);
    },
    sentEn() { return shuffle(TM.TEXTS.sentencesEn).slice(0, 5); },
    paraEn() { return [pick(TM.TEXTS.paragraphsEn)]; },
    speedEn(ctx) {
      const lv = ctx.lesson.textLevel || 1;
      const arr = TM.TEXTS.speedEn;
      const i = Math.min(arr.length - 1, Math.max(0, lv - 1 + rnd(2)));
      return [arr[i]];
    },
    wordsVi() { return shuffle(TM.TEXTS.wordsVi).slice(0, 12); },
    sentVi() { return shuffle(TM.TEXTS.sentencesVi).slice(0, 3); },
    paraVi() { return [pick(TM.TEXTS.paragraphsVi)]; },
    digits() {
      const out = [];
      for (let i = 0; i < 12; i++) { let g = ''; for (let j = 0; j < 2 + rnd(3); j++) g += rnd(10); out.push(g); }
      return out;
    },
    numbers() { return shuffle(TM.TEXTS.numbers).slice(0, 4); },
    // Luyện phím yếu: ctx.weakKeys
    weak(ctx) {
      const keys = ctx.weakKeys.filter(c => /[a-z;,.]/.test(c));
      if (!keys.length) return GENERATORS.mix(ctx);
      const out = [];
      const list = TM.TEXTS.words.filter(w => keys.some(k => w.includes(k)) && [...w].every(c => ctx.letters.includes(c)));
      for (let i = 0; i < 8; i++) {
        let g = '';
        for (let j = 0; j < 3; j++) g += Math.random() < 0.7 ? pick(keys) : pick(ctx.letters.filter(c => /[a-z]/.test(c)));
        out.push(g);
      }
      for (let i = 0; i < 8 && list.length; i++) out.push(pick(list));
      return shuffle(out);
    }
  };

  /**
   * Tạo nội dung bài tập.
   * targetLen: số ký tự mong muốn (với bài tính giờ, tạo dài hơn đủ dùng)
   * Trả về chuỗi văn bản (tiếng Việt có dấu nếu lesson.lang === 'vi').
   */
  function generate(lesson, settings, extra) {
    extra = extra || {};
    const diff = settings.difficulty || 2;
    const pool = lesson.pool || 'asdfjkl;';
    const ctx = {
      lesson, diff, pool,
      letters: lettersOf(pool).length ? lettersOf(pool) : HOME.split(''),
      newKeys: (lesson.newKeys || '').split(''),
      weakKeys: extra.weakKeys || []
    };
    if (lesson.texts && lesson.texts.length) {
      return shuffle(lesson.texts).join(' ').trim();
    }
    const plan = lesson.plan || ['mix'];
    const timed = lesson.type === 'timed' || extra.timed;
    let target = timed ? Math.max(600, (extra.duration || lesson.duration || 60) * 5) : (settings.length || 80);
    // Bài văn bản cố định (đoạn văn, câu): không cắt giữa câu
    const sentencePlans = ['phrases', 'sentLower', 'alphabet', 'sentEn', 'paraEn', 'speedEn', 'sentVi', 'paraVi', 'numbers', 'punct'];
    let parts = [];
    let guard = 0;
    while (guard++ < 40) {
      for (const seg of plan) {
        const gen = GENERATORS[seg] || GENERATORS.mix;
        const items = gen(ctx);
        parts.push(items.join(' '));
        const total = parts.join(' ').length;
        if (total >= target) break;
      }
      if (parts.join(' ').length >= target) break;
    }
    let text = parts.join(' ').replace(/\s+/g, ' ').trim();
    const isSentence = plan.every(p => sentencePlans.includes(p));
    if (!timed && !isSentence && text.length > target) {
      // cắt ở ranh giới nhóm/từ gần nhất
      const cut = text.lastIndexOf(' ', target);
      text = text.slice(0, cut > target * 0.6 ? cut : target).trim();
    }
    if (!timed && isSentence && text.length > target * 1.6) {
      // giữ trọn câu nhưng không quá dài
      const sentences = text.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g) || [text];
      let acc = '';
      for (const s of sentences) { if (acc.length >= target) break; acc += (acc ? ' ' : '') + s.trim(); }
      text = acc;
    }
    return text;
  }

  // ---- Tra cứu ----
  function allLessons() {
    const out = [];
    LEVELS.forEach(lv => lv.lessons.forEach(l => out.push(l)));
    return out;
  }
  function findLesson(id) { return allLessons().find(l => l.id === id) || null; }
  function nextLesson(id) {
    const all = allLessons();
    const i = all.findIndex(l => l.id === id);
    return i >= 0 && i < all.length - 1 ? all[i + 1] : null;
  }
  function levelOf(id) { return LEVELS.find(lv => lv.lessons.some(l => l.id === id)); }

  /** Tập phím mà bé đã học (dựa vào bài đã mở) */
  function poolUpTo(lessonId) {
    const l = findLesson(lessonId);
    return (l && l.pool) || HOME;
  }

  TM.Curriculum = { LEVELS, GENERATORS, generate, allLessons, findLesson, nextLesson, levelOf, poolUpTo, wordsFor, shuffle, pick };
})(window.TM);
