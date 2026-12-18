# Typing Minh Minh

Ứng dụng luyện gõ bàn phím 10 ngón cho trẻ tiểu học (HTML/CSS/JS thuần, không cần build).

- Mở: https://tichgianght-lang.github.io/typing-minh-minh/
- Dữ liệu học tập lưu trên máy và đồng bộ qua Firebase Firestore, mỗi gia đình dùng một mã riêng (không nằm trong kho này).
- Mở `index.html` trực tiếp trên máy cũng chạy được (chỉ lưu trên máy nếu chưa nhập mã gia đình).

## Các app học tập khác (cùng kho, cùng Firebase, cùng mã gia đình)

| Thư mục | Địa chỉ | Dữ liệu trong Firestore |
|---|---|---|
| `lop2/` | https://tichgianght-lang.github.io/typing-minh-minh/lop2/ | `families/{mã}/lop2_results`, `lop2_weeks`, `lop2_focus` |
| `lop4/` | https://tichgianght-lang.github.io/typing-minh-minh/lop4/ | `families/{mã}/lop4_state/main` |

- `common/fam-db.js`: kết nối Firebase dùng chung. Máy đã nhập mã gia đình trong Typing Minh Minh thì các app này tự dùng lại mã đó (cùng địa chỉ web, cùng trình duyệt).
- Mỗi tài liệu lưu dạng `{ j: "<JSON>", at }`.
- **Thêm tuần mới**: thêm đối tượng tuần vào mảng trong `lop2/tuan.json` hoặc `lop4/tuan.json` (cùng định dạng tuần như trong mã), đẩy lên nhánh `main`. Mọi laptop tự thấy tuần mới ở lần mở sau. Bố mẹ vẫn có thể dán JSON ở trang phụ huynh.
- Không đưa mã gia đình hay kết quả học tập vào kho này.
