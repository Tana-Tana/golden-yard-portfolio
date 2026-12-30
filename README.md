# Golden yard

Portfolio 3D của Tan: điều khiển chú chó Golden đi quanh sảnh để xem game, đọc blog và liên hệ.
Trang tĩnh, không cần build, chạy bằng GitHub Pages.

## Cập nhật nội dung

Mở `write.html` trên trang của bạn (ví dụ `https://tana-tana.github.io/golden-yard-portfolio/write.html`):

- **Viết bài**: soạn, xem trước, bấm **Đăng bài**. GitHub mở ra với nội dung điền sẵn, bấm **Commit changes**. Sau đó làm **Bước 2** hiện bên dưới để thêm tên file vào `blog/index.json`.
- **Thêm game**: chọn nhà, điền thông tin, bấm **Chép và mở GitHub**, dán đè nội dung cũ rồi **Commit changes**.
- **Thông tin liên hệ**: sửa `site.json`.

Chỉ tài khoản có quyền với repo này mới lưu được. Nội dung mới hiện sau khoảng một phút; khách đang mở trang có thể thấy chậm hơn tối đa 5 phút.

## Bảng dữ liệu (bản trên Claude)

Trên bản Claude, chỉ tài khoản chủ trang thấy nút cây bút ở màn hình chính và trong ba nhà. Nhập đúng mã (chủ trang tự đặt, `lock-39.js`) thì nút này mở bảng để sửa, thêm, xoá, tải ảnh; bấm **Save** là game dùng ngay. Dữ liệu nằm trong kho của trang Claude. Bản GitHub không có kho đó nên đọc `houses/*.json`; chép dữ liệu từ kho về các file này bằng `tools/sync-data.py`. Trên bản Claude, chủ trang bấm nút đám mây cạnh nút cây bút (`sync-43.js`) để Claude làm việc đó.

## Cấu trúc

- `blog/2026-12-29-ten-bai.md`: mỗi bài một file, ngày nằm trong tên file
- `houses/journey.json`: nhà Journey. `milestones` là thành tựu và kinh nghiệm (`kind`: award, role, work), `projects` là game và app tự code (`kind`: game hoặc app)
- `houses/games.json`: nhà Games. `houses/ideas.json`: nhà Ideas. Ô để trống `""` thì trang tự ẩn hoặc báo "coming soon"
- `houses/img/`: ảnh. `play/`: game chơi ngay trong trang, mỗi game một thư mục
- `houses-45.js`, `houses-45.css`: giao diện bên trong ba nhà
- `store-39.js`: chọn nguồn dữ liệu cho ba nhà (kho của Claude hoặc `houses/*.json`). `edit-39.js`, `edit-39.css`: bảng dữ liệu
- `site.json`: tên, họ tên đầy đủ, giới thiệu, số điện thoại, email, link
- `yard-45.js`: sân chơi; `data-38.js`: đọc nội dung (số trong tên file tăng mỗi lần cập nhật để trình duyệt không dùng bản cũ); `golden.glb`: chú chó
- `lib/`: three.js 0.186.1 (giấy phép MIT)

Mọi dữ liệu (chú chó, nhạc, âm thanh, font, thư viện, bài viết, game) nằm trong repo này; trang không gọi máy chủ nào khác.

## Chạy thử trên máy

`python3 -m http.server` rồi mở `http://localhost:8000`.
- `lovely-garden.mp3`: nhạc nền, "Lovely Garden" của kawaiiwork (file do chủ trang cung cấp)
- `sfx-25.mp3`: các tiếng ngắn gộp chung, vị trí từng tiếng nằm ở `SPR` trong `yard-45.js`. Tiếng sủa: "Buddy Bark" của InDaHouse20; pháo hoa: rubberduck và soundmary; đồ vật, nút bấm: Kenney, rubberduck, qubodup, troutsneeze, bart, wubitog (đều CC0). Font Fredoka: giấy phép OFL trong `lib`. `lib/fredoka-vi.woff2` là các chữ tiếng Việt Fredoka không có (ă, đ, ơ, ư, dấu hỏi, dấu nặng, chữ hai dấu), ghép từ chính Fredoka bằng `tools/fredoka-vi.py`
