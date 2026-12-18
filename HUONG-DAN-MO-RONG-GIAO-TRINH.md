# Hướng dẫn thêm, sửa và mở rộng giáo trình

Có hai cách, từ dễ đến nâng cao.

---

## Cách 1 – Không cần sửa mã: "Bài học riêng" trong Khu phụ huynh

Khu phụ huynh → **💌 Bài học riêng** → nhập *Tên bài*, chọn *Tiếng Anh* hoặc *Tiếng Việt có dấu*, dán nội dung → **Thêm bài**.
Bài hiện cho cả 3 bé ở Bản đồ bài học → **Bài của bố mẹ**, học được ở cả 3 chế độ Hướng dẫn / Luyện tập / Kiểm tra, kết quả được tính vào thống kê.

**Nhập nhiều bài một lúc:** chuẩn bị file `.json` như mẫu `mau/bai-hoc-mau.json`:

```json
{
  "customLessons": [
    { "title": "Từ vựng Unit 5", "lang": "en", "text": "apple banana orange mango" },
    { "title": "Câu ca dao", "lang": "vi", "text": "Công cha như núi Thái Sơn." }
  ]
}
```

rồi bấm **⬆️ Nhập bài học**. Nút **⬇️ Xuất bài học** lưu các bài đã soạn ra file để dùng ở máy khác.

Lưu ý nội dung: chỉ dùng ký tự có trên bàn phím (chữ, số, dấu câu thông thường). Dấu nháy cong “ ” ‘ ’ và gạch dài – — được tự đổi thành dấu thẳng.

---

## Cách 2 – Sửa mã nguồn (cho bài cố định, có trong bản đồ)

Mở file bằng Notepad (hoặc VS Code), sửa, lưu với mã hoá **UTF-8**, rồi tải lại trang Chrome (F5). Nên sao chép cả thư mục ra bản dự phòng trước khi sửa.

### 2.1. Thêm từ, câu, đoạn văn — `js/texts.js`

| Danh sách | Dùng ở |
|---|---|
| `words` | từ tiếng Anh chữ thường; ứng dụng **tự lọc** những từ chỉ gồm phím bé đã học, nên từ mới tự xuất hiện ở đúng cấp |
| `phrases` | cụm từ (bài 5-3) |
| `sentencesLower` | câu chữ thường (5-4, 5-5) |
| `sentencesEn` | câu có chữ hoa, dấu câu (6-4, 7-3) |
| `paragraphsEn` | đoạn văn tiếng Anh (6-5, 7-5, gõ theo thời gian) |
| `wordsVi`, `sentencesVi`, `paragraphsVi` | tiếng Việt (6-6, 6-7, 6-8, gõ theo thời gian) |
| `speedEn` | đoạn văn cấp 7, xếp **từ dễ đến khó** |
| `numbers` | bài phím số (7-6) |

Ví dụ thêm câu tiếng Việt: thêm dòng `'Em đi học đúng giờ.',` vào mảng `sentencesVi`.

### 2.2. Thêm hoặc sửa bài trong giáo trình — `js/curriculum.js`

Mỗi cấp độ trong mảng `LEVELS` có danh sách `lessons`. Thêm một bài:

```js
{ id: '3-8', title: 'Từ có Q và P', type: 'drill', newKeys: '', plan: ['words', 'words'],
  intro: 'Gõ những từ có chữ Q và P nhé!' },
```

| Trường | Ý nghĩa |
|---|---|
| `id` | mã bài, **không trùng**, **không đổi** sau khi bé đã học (tiến độ lưu theo mã này) |
| `title`, `intro` | tên bài và lời giới thiệu cho bé |
| `type` | `drill` (luyện gõ), `timed` (tính giờ, thêm `duration` giây và `minWpm`), hoặc các bài giới thiệu có sẵn `tour`, `posture`, `fingers`, `homeplace` |
| `newKeys` | các phím mới của bài. Ứng dụng **tự cộng dồn** phím của các bài trước để biết bé đã học những phím nào |
| `plan` | các phần của bài, ghép lần lượt cho đủ số ký tự |
| `texts` | (tuỳ chọn) danh sách văn bản cố định của riêng bài, thay cho `plan` |
| `lang: 'vi'` | bài tiếng Việt (Telex / UniKey) |
| `optional: true` | bài không bắt buộc, không chặn bài sau |
| `forceTest: true` | chỉ cho làm ở chế độ Kiểm tra |

Các phần dùng được trong `plan` (định nghĩa trong `GENERATORS`):

| Tên | Tạo ra |
|---|---|
| `new` | lặp phím mới: `fff jjj fjf` |
| `pair` | phím mới ghép phím cũ: `fd df kfk` |
| `alt` | xen kẽ tay trái – tay phải |
| `mix` | nhóm ngẫu nhiên, ưu tiên phím mới |
| `words` | từ thật chỉ gồm phím đã học (ưu tiên từ có phím mới) |
| `short`, `long` | từ ngắn (≤ 4 chữ), từ dài (≥ 5 chữ) |
| `phrases`, `sentLower`, `alphabet` | cụm từ, câu chữ thường, câu đủ 26 chữ cái |
| `capsL`, `capsR`, `capsWordsL`, `capsWordsR` | chữ hoa tay trái / tay phải |
| `punct`, `sentEn`, `paraEn`, `speedEn` | dấu câu, câu, đoạn văn tiếng Anh |
| `wordsVi`, `sentVi`, `paraVi` | từ, câu, đoạn văn tiếng Việt |
| `digits`, `numbers` | phím số |
| `space` | luyện phím cách |

Muốn thêm kiểu bài tập mới: viết thêm một hàm trong `GENERATORS` trả về mảng các nhóm chữ, rồi dùng tên hàm trong `plan`.

### 2.3. Thêm huy hiệu — `js/stats.js`

Thêm vào mảng `BADGES` `{ id, icon, name, desc }`, rồi thêm điều kiện trong hàm `checkBadges` (ví dụ `if (...) give('ma-huy-hieu')`).

### 2.4. Đổi màu, cỡ chữ — `css/style.css`

Các màu chính nằm ở đầu file (`:root`). Màu từng ngón tay nằm trong `js/keyboard.js` (`FINGERS`).

### 2.5. Kiểm tra sau khi sửa

Nhấn **F12** trong Chrome → thẻ *Console*: nếu có dòng chữ đỏ là file vừa sửa bị lỗi cú pháp (thường do thiếu dấu phẩy `,` hoặc dấu nháy `'`). Sửa lại rồi nhấn F5.
