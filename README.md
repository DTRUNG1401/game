# Người Giữ Ngọn Đèn

Nhập vai hành động 3D, camera phối cảnh kiểu Liên Quân: chếch xuống 50°, cố định, bám theo Trung (chỉnh `CAMERA` trong `js/data/hero.js`). Di chuyển và va chạm tính trên mặt đất (x, z). Công nghệ: **Three.js** (đã đóng gói sẵn trong `lib/`), HTML/CSS/JS thuần, không cần build.
Cần trình duyệt có WebGL. Mọi chữ trong game là tiếng Việt.

## Chạy thử

```bash
python3 -m http.server 8000   # rồi mở http://localhost:8000  (thêm ?touch=1 để thử giao diện cảm ứng)
```

## Tiến độ

- [x] Giai đoạn 1: Trung (di chuyển 8 hướng, 4 chiêu), sân tập 3 hình nộm 500 máu, hệ thống ký ức
- [ ] Giai đoạn 2: Bóng Thú, cột đèn lồng, lưu game
- [ ] Giai đoạn 3: Chương 0 · [ ] 4: Chương 1-4 · [ ] 5: Chương 5 và 3 kết

## Điều khiển

| | Bàn phím | Cảm ứng |
|---|---|---|
| Di chuyển | WASD / mũi tên | Cần ảo nửa trái (mọi hướng) |
| Chém kiếm | J (hoặc 1) | Nút 1 |
| Tia sáng | K (hoặc 2) | Nút 2 |
| Lao quang | L (hoặc 3) | Nút 3 |
| Bừng Sáng | I (hoặc 4) | Nút 4 |
| Sổ ký ức | M | Nút "Ký ức" |

Cảm ứng: **chạm** nút chiêu = tự nhắm địch gần nhất; **giữ và kéo** = chọn hướng (có vạch xem trước), thả tay để tung chiêu. Khi đang Bừng Sáng, cần ảo điều khiển vòng ngắm.

## Dữ liệu dễ sửa (`js/data/`)

| File | Nội dung |
|---|---|
| `hero.js` | Chỉ số Trung, 4 kỹ năng (sát thương, tốn năng lượng, hồi chiêu, tầm...), cấu hình sân tập |
| `memories.js` | Danh sách ký ức, hậu quả (cờ thế giới), số trang sổ, câu của bà (không thể đốt) |
| `enemies.js` | Kẻ địch (hiện có hình nộm) |
| `arenas.js` | Bản đồ, điểm xuất phát, vị trí kẻ địch, màu |
| `text.js` | Toàn bộ chữ giao diện |

## Mã nguồn (`js/`)

`main.js` vòng lặp/camera · `hero.js` Trung và 4 kỹ năng · `hero3d.js` mô hình 3D có xương và hoạt ảnh của Trung · `enemy.js` kẻ địch · `arena.js` nền và va chạm · `memory.js` trạng thái ký ức ·
`ui.js` giao diện · `visuals.js` hình khối/hiệu ứng (chỗ duy nhất cần sửa khi thay bằng ảnh) · `particles.js` hạt sáng vàng.

## Quái 3D (sân tập)
- Sói Bóng (60 máu, vồ 10), Dơi Bóng (40 máu, bắn cầu tối 8), Gấu Giáp Đêm (150 máu, đập đất 25): `js/monster3d.js` (mô hình) và `js/data/enemies.js` (chỉ số).
- Sói Chúa (boss, 600 máu, đánh 20): bấm **B** hoặc nút "Gọi Sói Chúa".
- Quái bị hạ sẽ tan thành khói; Trung gục thì hồi sinh tại điểm xuất phát.

## Chiêu kéo dài
- **Tia sáng (K)**: chỉa kiếm, tia liên tục 2,5 giây (8 sát thương mỗi 0,25 giây), xuyên quái; chạm tường hoặc vật cản thì phản ngược lại (tối đa 4 lần).
- **Lao quang (L)**: bắn vệt sáng rồi dịch chuyển tới cuối vệt (8 thân người) hoặc dừng sát vật cản / tường; bất tử khi lao, chém mọi thứ trên đường.
- **Bừng Sáng (I)**: bay 4,5 giây, kiếm chỉa xuống, bắn liên tục 3 tia vào vòng ngắm.
Mọi số nằm trong `js/data/hero.js`.

## Bản chơi đầy đủ (giai đoạn 2 đến 5)
Màn hình đầu có 3 nút: **Chơi mới**, **Tiếp tục** (đọc bản lưu), **Sân tập** (như giai đoạn 1).
- Cột đèn lồng có dấu hiệu lưu: lại gần bấm **E** (hoặc nút "Thắp đèn lồng") để hồi đầy máu, năng lượng và lưu game. Game cũng tự lưu khi vào chương và khi thắng boss.
- Chương 0 Làng chài → 1 Thủy quốc (tia nảy thắp tinh thể mở cổng) → 2 Hỏa quốc (Diệp gia nhập, nhát chém cuối phóng sóng sáng) → 3 Thổ quốc (Trầm gia nhập, Lao quang để lại khiên sáng) → 4 Phong quốc (Vô Danh không thể hạ, cầm cự 60 giây, Bừng Sáng bay 6 giây) → 5 Đỉnh Nhật Lặn (thắp đèn của bà, chọn kết thúc).
- 12 trang sổ tay rải trong các chương; nhặt đủ số trang thì ký ức tương ứng được khôi phục. Ký ức đã đốt đổi lời thoại và thế giới (xem `js/data/memories.js`).
- 3 kết thúc: trả ánh sáng (thiếu trang), trả ánh sáng đủ 12 trang (nhớ tên Diệp), giữ ánh sáng.
- Dữ liệu: `js/data/chapters.js` (chương, lời thoại, quái, phần thưởng, kết thúc), `js/data/enemies.js` (quái và boss), `js/story.js` (điều khiển cốt truyện), `js/save.js` (lưu game).
