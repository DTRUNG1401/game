# Làng Xanh — game khám phá pixel (bản thử nghiệm)

Game 2D nhìn từ trên xuống, xoay ngang điện thoại, đi khám phá kiểu cổ điển.
Viết bằng **JavaScript + Phaser 3**, toàn bộ pixel art được vẽ bằng code (không cần file ảnh).

## Chơi thử

Game là web tĩnh, không cần build. Chạy một server bất kỳ trong thư mục này:

```bash
python3 -m http.server 8000
```

Rồi mở `http://localhost:8000` (hoặc `http://<IP-máy>:8000` trên điện thoại cùng mạng Wi-Fi).
Thêm `?touch=1` vào URL để thử điều khiển cảm ứng trên máy tính, `?debug=1` để xem khung va chạm.

### Chơi trên điện thoại qua GitHub Pages
Vào **Settings → Pages**, chọn nhánh cần đăng và thư mục `/ (root)`. Sau vài phút sẽ có link để mở trên điện thoại.

## Điều khiển

| Thiết bị | Di chuyển | Hành động (nói chuyện, đọc biển) |
|---|---|---|
| Điện thoại | Chạm giữ nửa trái màn hình để hiện joystick | Nút **A** (nhấp nháy khi có thứ để tương tác) |
| Máy tính | Phím mũi tên hoặc WASD | Space / Enter / Z / E |

Khi chơi trên điện thoại, nhấn **Bắt đầu** sẽ vào toàn màn hình và khóa chiều ngang (Android Chrome). Nếu cầm dọc, game hiện lời nhắc xoay ngang.

## Nội dung bản thử nghiệm

- Bản đồ làng 40×30 ô: quảng trường, hai ngôi nhà, vườn có hàng rào, ao nước, rừng.
- Nhân vật 4 hướng có hoạt ảnh đi bộ, va chạm với cây, nhà, hàng rào, nước.
- NPC Cụ Mộc, 2 biển báo, 2 cửa nhà có lời thoại.
- 6 viên ngọc xanh giấu quanh bản đồ. Tiến trình được lưu trong `localStorage`.

## Cấu trúc

```
index.html        trang chính và các lớp giao diện (DOM)
css/style.css     giao diện, joystick, hộp thoại, nhắc xoay ngang
js/sprites.js     vẽ toàn bộ pixel art (ô bản đồ, nhân vật, biển, ngọc)
js/world.js       tạo bản đồ làng (có kiểm tra mọi ngọc đều đi tới được)
js/ui.js          joystick ảo, nút A, hộp thoại, HUD
js/game.js        scene Phaser: nhân vật, va chạm, NPC, nhặt ngọc
lib/phaser.min.js Phaser 3.90.0 (bản arcade-physics, giấy phép MIT)
```

## Hướng phát triển tiếp

- Thay bản đồ viết bằng code bằng file Tiled (`.json`) để dựng nhiều khu vực, cửa chuyển cảnh, vào trong nhà.
- Thêm âm thanh, nhạc nền, chu kỳ ngày đêm.
- Đóng gói thành app Android/iOS bằng Capacitor, hoặc thêm manifest PWA để cài lên màn hình chính.
