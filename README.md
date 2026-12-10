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

## Bản đồ

Bản đồ trải dài từ tây sang đông (kéo dài khoảng 146 đơn vị), các khu nối với nhau bằng đường mòn. Khi bước vào một khu, tên khu hiện lên ở giữa màn hình.

| Khu | Có gì |
|---|---|
| **Thung lũng Thiền** (tây) | Chùa trên bệ đá (Chùa trên đồi), Hồ Sen có cá koi, đường hành hương thắp đèn đá, rừng tre, am ẩn sĩ, vòng đá menhir, nai bên hồ |
| **Đồi nhà sư** (giữa) | Cổng tam quan, Sân thiền mandala với đoàn nhà sư đang tụng kinh |
| **Làng Xanh** | Nhà dân, giếng, ao nước + cầu đá cong, đống lửa chính, đèn lồng |
| **Khu cắm trại** (nam) | Sáu lều, lều chỉ huy, đống lửa trại, mái che bếp có bàn ăn dài, giá phơi, tháp canh, cờ hiệu |
| **Khu đấu tập** | Sân có hàng rào và hai cổng, hình nộm, bia bắn, giá vũ khí, người nộm giáp, khán đài |
| **Đồng ruộng & nông trại** (đông) | 10 thửa (lúa mì, hướng dương, ngô, lúa nước, bí ngô, rau, bắp cải, cà chua), mương dẫn nước có cầu ván, vườn táo cam, tổ ong, cối xay gió, kho thóc, tháp chứa lúa, ba chuồng cừu / bò / gà |

Có nhiều loài vật: nai, thỏ, chim, ếch, cáo, sóc, cá (ao và hồ sen), cừu, bò, gà.

## Cấu trúc

- `js/layout.js` — số liệu bản đồ thuần (kích thước, ranh giới, đường mòn, thửa ruộng, khu vực) và các hàm truy vấn địa hình
- `js/world.js` — dựng địa hình, nước, cầu, rừng, làng, lửa trại, va chạm
- `js/zones.js` — dựng từng khu: đồi nhà sư, thung lũng tây, khu cắm trại, khu đấu tập, nông trại
- `js/art.js` — vẽ pixel art bằng canvas (cây, đạo cụ, động vật, nhà sư)
- `js/art2.js` — pixel art cho các khu mới (chùa, tre, lều, nhà kho, cây trồng…); mỗi sprite có lề trong suốt 1px để viền không bị cắt
- `js/heroart.js` — ảnh hoạt hoạ của Aric: 12 tư thế × 3 hướng nhìn
- `js/hero.js` — nhân vật, 4 kĩ năng, hình nộm và bia tập
- `js/animals.js` — động vật: hành vi, khung hoạt hoạ, cá
- `js/fxart.js`, `js/fx.js` — hiệu ứng kĩ năng, hạt, đom đóm
- `js/post.js` — hậu kỳ: tilt-shift, bloom, chỉnh màu
- `js/ui.js` — joystick, nút kĩ năng, bàn phím
- `js/main.js` — vòng lặp, camera, renderer
