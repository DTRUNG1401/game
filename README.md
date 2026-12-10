# Làng Xanh — HD-2D (bản thử nghiệm)

Game khám phá 2.5D phong cách HD-2D (kiểu Octopath Traveler): nhân vật pixel art đặt trong thế giới 3D,
camera nghiêng, tilt-shift, bloom, sương mù, đom đóm. Chơi ngang trên điện thoại hoặc bằng bàn phím.

Công nghệ: **Three.js** (đã đóng gói sẵn trong `lib/`), toàn bộ pixel art được vẽ bằng code (không cần ảnh ngoài).
Cần trình duyệt có **WebGL**.

## Chạy thử

```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

## Nhân vật: Aric, Kiếm sĩ Lửa — 4 kĩ năng

| Nút | Phím | Kĩ năng | Hồi |
|---|---|---|---|
| 1 | J / Space / 1 | Chém Nguyệt — chém cung trăng phía trước | 0.7s |
| 2 | K / 2 | Cầu Lửa — đạn lửa nổ lan | 2.4s |
| 3 | L / 3 / Shift | Lướt Gió — lao nhanh, để lại tàn ảnh | 2.8s |
| 4 | U / I / 4 / ; | Phượng Hoàng Bùng Nổ — vòng lửa diện rộng | 9s |

Di chuyển: joystick ảo bên trái (cảm ứng) hoặc WASD / phím mũi tên. Có thể đánh vào các hình nộm để thử.

## Môi trường

Khoảng rừng với ao nước, cầu đá cong, lửa trại, đèn lồng, cây/bụi/hoa/nấm, vách đá, tia nắng xuyên tán lá.

## Cấu trúc

- `js/art.js` — vẽ pixel art bằng canvas (nhân vật, cây, đạo cụ, hiệu ứng)
- `js/world.js` — địa hình, nước, cầu, rừng, lửa trại, va chạm
- `js/hero.js` — nhân vật, 4 kĩ năng, hình nộm
- `js/fx.js` — hạt, đom đóm
- `js/post.js` — hậu kỳ: tilt-shift, bloom, chỉnh màu
- `js/ui.js` — joystick, nút kĩ năng, bàn phím
- `js/main.js` — vòng lặp, camera, renderer

## Nhân vật thứ hai: Trung, người giữ ngọn đèn
Bấm **Q** hoặc **Tab** (hoặc chạm ảnh đại diện góc trái trên) để đổi giữa Aric và Trung. Trung có 4 chiêu riêng: Chém kiếm (combo 3 nhát), Tia sáng (tia 2,5 giây, nảy khi chạm vật cản), Lao quang (dịch chuyển tới cuối vệt sáng), Bừng Sáng (bay lên, bắn 3 tia xuống vòng ngắm). Hình vẽ và chiêu của Trung nằm trong `js/art.js` và `js/hero.js`.
