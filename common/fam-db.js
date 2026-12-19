/* =========================================================
 * fam-db.js — Kho chung Firebase cho các app học tập trong gia đình
 * (lop2/, lop4/ ...). Dùng chung:
 *   - cấu hình Firebase: ../js/firebase-config.js
 *   - mã gia đình đã nhập trong Typing Minh Minh (cùng trình duyệt,
 *     cùng địa chỉ web nên tự dùng lại, không phải nhập lại).
 * Dữ liệu nằm ở families/{mã}/{app}_{nhóm}/{tài liệu}, mỗi tài liệu
 * lưu dạng { j: "<JSON>", at: thời điểm }.
 * Không có mã / không có mạng: app vẫn chạy, chỉ lưu trên máy.
 * ========================================================= */
(function () {
  'use strict';
  const CODE_KEY = 'go10ngon-family-code';
  const clean = c => String(c || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  const getCode = () => { try { return localStorage.getItem(CODE_KEY) || ''; } catch (e) { return ''; } };
  const has = () => !!(window.FB_CONFIG && window.FB_CONFIG.apiKey && window.firebase && firebase.firestore);
  const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r({ code: 'unavailable', message: 'timeout' }), ms))]);

  let fsP = null, lastError = '';
  const errCode = e => String((e && (e.code || e.message)) || e || 'không rõ').replace(/^auth\//, '').slice(0, 80);
  function fs() {
    if (!fsP) fsP = (async () => {
      if (!firebase.apps.length) firebase.initializeApp(window.FB_CONFIG);
      // Dùng long-polling: chạy được cả ở mạng/điện thoại chặn kết nối luồng (WebChannel) của Firestore
      if (!fs.set) { fs.set = 1; try { firebase.firestore().settings({ experimentalForceLongPolling: true, merge: true }); } catch (e) { /* */ } }
      if (window.FB_EMULATOR && !fs.emu) { fs.emu = 1; firebase.auth().useEmulator('http://127.0.0.1:9099'); firebase.firestore().useEmulator('127.0.0.1', 8080); }
      if (!firebase.auth().currentUser) await firebase.auth().signInAnonymously();
      return firebase.firestore();
    })().catch(e => { fsP = null; throw e; });
    return timeout(fsP, 30000).catch(e => { lastError = errCode(e); throw e; });
  }
  const unpack = sn => { let d = null; if (sn.exists) { const x = sn.data(); try { d = typeof x.j === 'string' ? JSON.parse(x.j) : x; } catch (e) { d = null; } } return d; };

  /** Mở kho của một app. Trả về null nếu máy này chưa có mã gia đình. */
  function open(app) {
    const code = clean(getCode());
    if (!has() || code.length < 25) return null;
    const base = 'families/' + code + '/' + app + '_';
    const path = p => { const i = p.indexOf('/'); return base + p.slice(0, i) + '/' + p.slice(i + 1); };
    return {
      doc: p => ({
        get: async () => { const f = await fs(); const sn = await timeout(f.doc(path(p)).get(), 30000).catch(e => { lastError = errCode(e); throw e; }); const d = unpack(sn); return { exists: d != null, data: () => d }; },
        set: async d => { const f = await fs(); await timeout(f.doc(path(p)).set({ j: JSON.stringify(d), at: Date.now() }), 30000).catch(e => { lastError = errCode(e); throw e; }); }
      }),
      collection: c => ({
        get: async () => { const f = await fs(); const q = await timeout(f.collection(base + c).get(), 30000).catch(e => { lastError = errCode(e); throw e; }); return { docs: q.docs.map(sn => { const d = unpack(sn); return { id: sn.id, data: () => d }; }).filter(x => x.data() != null) }; }
      })
    };
  }

  /** Kiểm tra mã: 'ok' nếu đúng mã của gia đình (đã có kho từ Typing Minh Minh). */
  async function check(code) {
    code = clean(code);
    if (code.length < 25 || !has()) return 'bad';
    try { const f = await fs(); const sn = await timeout(f.doc('families/' + code + '/family/main').get(), 30000); return sn.exists ? 'ok' : 'bad'; }
    catch (e) { lastError = errCode(e); try { console.warn('FamDB', e); } catch (x) { /* */ } return (e && e.code === 'permission-denied') ? 'bad' : 'offline'; }
  }

  /** Ô nhập mã gia đình (chỉ hiện khi máy chưa có mã). */
  function codeForm(el) {
    if (!el || getCode() || !has()) return;
    el.innerHTML = '<div style="background:#fff4d6;color:#2a2a2a;border:2px solid #e8c25c;border-radius:16px;padding:12px 16px;margin:12px auto;max-width:900px;font:16px/1.4 system-ui,sans-serif">' +
      '<b>Máy này chưa nối kho chung của gia đình.</b> Kết quả đang chỉ lưu trên máy. Bố mẹ nhập <b>mã gia đình</b> một lần (giống mã trong Typing Minh Minh):<br>' +
      '<input id="famCodeIn" autocomplete="off" spellcheck="false" placeholder="xxxxx-xxxxx-xxxxx-xxxxx-xxxxx" style="font:inherit;padding:8px;border-radius:10px;border:2px solid #ccc;width:min(100%,340px);margin:8px 8px 0 0">' +
      '<button id="famCodeBtn" style="font:inherit;font-weight:700;padding:8px 16px;border-radius:10px;border:0;background:#2f5597;color:#fff;cursor:pointer">Nối kho chung</button> <span id="famCodeMsg"></span></div>';
    const msg = el.querySelector('#famCodeMsg');
    el.querySelector('#famCodeBtn').addEventListener('click', async () => {
      const c = el.querySelector('#famCodeIn').value; msg.textContent = 'Đang kiểm tra…';
      const r = await check(c);
      if (r === 'ok') { try { localStorage.setItem(CODE_KEY, clean(c)); } catch (e) { /* */ } location.reload(); }
      else msg.textContent = r === 'offline' ? 'Chưa kết nối được kho chung (mã lỗi: ' + lastError + '). Bấm thử lại; nếu vẫn lỗi, chụp màn hình gửi Claude.' : 'Mã chưa đúng, bố mẹ kiểm tra lại nhé.';
    });
  }

  // Giữ app mở được khi mất mạng (dùng chung bộ nhớ đệm với Typing Minh Minh)
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
  }

  window.FamDB = { open, check, codeForm, code: getCode, lastError: () => lastError };
})();
