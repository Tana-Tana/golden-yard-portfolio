# Golden yard

Portfolio 3D của Tan: điều khiển chú chó Golden đi quanh sảnh để xem game, đọc blog và liên hệ.
Trang tĩnh, không cần build, chạy bằng GitHub Pages.

## Cập nhật nội dung

Mở `write.html` trên trang của bạn (ví dụ `https://tana-tana.github.io/golden-yard-portfolio/write.html`):

- **Viết bài**: soạn, xem trước, bấm **Đăng bài**. GitHub mở ra với nội dung điền sẵn, bấm **Commit changes**. Sau đó làm **Bước 2** hiện bên dưới để thêm tên file vào `blog/index.json`.
- **Thêm game**: điền thông tin, dán link hoặc tải file HTML lên để chơi ngay trong trang. Tối đa 7 game. Cũng có **Bước 2** để thêm tên vào `games/index.json`.
- **Thông tin liên hệ**: sửa `site.json`.

Chỉ tài khoản có quyền với repo này mới lưu được. Nội dung mới hiện sau khoảng một phút; khách đang mở trang có thể thấy chậm hơn tối đa 5 phút.

## Cấu trúc

- `blog/2026-12-29-ten-bai.md`: mỗi bài một file, ngày nằm trong tên file
- `games/01-ten-game.json`: mỗi game một file, số đầu là thứ tự nhà
- `site.json`: tên, họ tên đầy đủ, giới thiệu, số điện thoại, email, link
- `yard-31.js`: sân chơi; `data-26.js`: đọc nội dung (số trong tên file tăng mỗi lần cập nhật để trình duyệt không dùng bản cũ); `golden.glb`: chú chó
- `lib/`: three.js 0.186.1 (giấy phép MIT)

Mọi dữ liệu (chú chó, nhạc, âm thanh, font, thư viện, bài viết, game) nằm trong repo này; trang không gọi máy chủ nào khác.

## Chạy thử trên máy

`python3 -m http.server` rồi mở `http://localhost:8000`.
- `tune-5.mp3`, `tune-6.mp3`: nhạc nền lofi không lời, "First Snow" và "Snow Drift" (đã cắt đoạn dạo đầu gần im lặng) trong album Winter Lofi của HoliznaCC0 (CC0)
- `popup.mp3`: nhạc trong popup Blog và Contact, "Cozy Puzzle Stage Select" của MintoDog (OpenGameArt, CC0)
- `sfx-25.mp3`: các tiếng ngắn gộp chung, vị trí từng tiếng nằm ở `SPR` trong `yard-31.js`. Tiếng sủa: "Buddy Bark" của InDaHouse20; pháo hoa: rubberduck và soundmary; đồ vật, nút bấm: Kenney, rubberduck, qubodup, troutsneeze, bart, wubitog (đều CC0). Font Fredoka: giấy phép OFL trong `lib`
