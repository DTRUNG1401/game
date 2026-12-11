# Làng Xanh — HD-2D (bản thử nghiệm)

Game khám phá 2.5D phong cách HD-2D (kiểu Octopath Traveler): nhân vật pixel art đặt trong thế giới 3D,
camera nghiêng, tilt-shift, bloom, sương mù, đom đóm. Chơi ngang trên điện thoại hoặc bằng bàn phím.

Công nghệ: **Three.js** (đã đóng gói sẵn trong `lib/`), toàn bộ pixel art được vẽ bằng code (không cần ảnh ngoài).
Âm nhạc và âm thanh cũng do code tạo ra bằng **Web Audio** có sẵn trong trình duyệt (không có tệp âm thanh, không thêm thư viện).
Cần trình duyệt có **WebGL**.

Cốt truyện và định hướng nội dung (nông trại – chăn nuôi – diệt quái lấy kinh nghiệm): [`docs/cot-chuyen.md`](docs/cot-chuyen.md).

**Hiện chơi được Mở đầu + Hồi 1** (bấm *Bắt đầu truyện*): hội thoại, nhiệm vụ, ngày – đêm, quái vật, kinh nghiệm – cấp độ, trồng trọt, trùm cuối Hồi 1,
rồi chơi tự do. Từ Hồi 2 trở đi (chăn nuôi, nấu ăn, Độ No Ấm đầy đủ, lưu game…) **chưa có**.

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

## Truyện: Mở đầu + Hồi 1

| Phần | Diễn biến |
|---|---|
| **Mở đầu — Chuông chiều đầu tiên** | Aric ngã gục bên giếng Làng Xanh. Chuông chiều điểm, ba con Sâu Mục kéo tới — chém chúng (học cách đánh). Sư trưởng Từ Quang cho chiếc cuốc và **Hạt Giống Của Lửa**, gieo cạnh Lửa Làng. Đêm: thư số 1 gửi bà con Đồng Vàng |
| **Hồi 1 — Một nắng hai sương** | Sáng hôm sau gặp Bà Tám ở nông trại phía đông: nhận ba thửa ruộng, hạt giống, bình tưới. Mỗi ngày **cuốc → gieo → tưới** (múc nước ở mương phía bắc). Chiều chuông điểm, Quái Tro tới phá ruộng: đợt 1 sâu – chuột – quạ; đợt 2 có **Cáo Đuôi Lửa** (chạy tới đâu lửa cháy tới đó, dập bằng nước). Ngày thứ ba lúa chín: gặt, Sư trưởng dạy **Cầu Lửa**, đốt rơm thành tro ấm (thửa sau cho nhiều lúa hơn), rồi trùm **Mẹ Sâu Mục** trồi lên từ ruộng lúa nước (phá hai bọc trứng trên lưng trước thì nó mới nổi điên). Sáng sau, mang lúa lên Sân thiền **cúng đầu mùa**, thư số 2, hết Hồi 1 |
| **Sau Hồi 1** | Chơi tự do: ngày và đêm vẫn luân phiên, mỗi chiều vẫn có đợt quái, vẫn lên cấp và gieo gặt |

- **Điều khiển thêm:** **E** (hoặc nút hành động hiện bên phải trên cảm ứng) để cuốc, gieo, tưới, múc nước, gặt, nói chuyện, đọc biển; **Q** hoặc nút sổ tay ở góc phải trên mở *Nhiệm vụ / Túi đồ / Aric*;
  chạm màn hình hoặc bấm Space / Enter / E / J để qua lời thoại.
- **Kĩ năng mở dần theo truyện:** đầu truyện chỉ có Chém Nguyệt; Cầu Lửa học ở ngày gặt đầu tiên; Lướt Gió và Phượng Hoàng "sẽ mở ở các hồi sau".
  Nút **Chơi thử kĩ năng (không truyện)** ở màn hình chính mở sẵn cả bốn để thử trên hình nộm.
- **Kinh nghiệm và cấp độ:** hạ quái, gặt lúa, đốt rơm đều cho kinh nghiệm; tối đa cấp 12; mỗi cấp +10 máu, +5 năng lượng, +4% sát thương.
- **Quái Tro:** Sâu Mục, Chuột Tro, Quạ Tro (bay tới mổ lúa), Cáo Đuôi Lửa, Mẹ Sâu Mục (trùm). Có thể rơi Tro Mịn (rắc khi gieo để thửa cho nhiều lúa hơn) và Tro Tinh.
- **Ngày – đêm:** sáng làm ruộng → chiều chuông điểm, quái tới → đêm (màn tối chuyển cảnh, lúa chỉ lớn nếu đã tưới) → sáng.
- **Chưa có lưu game:** tải lại trang là chơi lại từ đầu (dữ liệu nhân vật đã tách thành dữ liệu thuần để thêm lưu game sau).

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

## Âm nhạc & âm thanh

Âm thanh bắt đầu khi bấm **Bắt đầu** (trình duyệt không cho tự phát tiếng trước cú chạm đầu tiên). Tai nghe hoặc loa nhỏ là đủ, mọi thứ được cân để nhẹ nhàng, không chói.

**Nhạc chủ đề "Hoàng Hôn Làng Xanh"** — nhịp 6/8 chậm (54 nhịp/phút), cung Rê trưởng ngũ cung, vòng 8 hợp âm
(Dmaj9 · Bm7 · Gmaj7 · Asus4 · Dmaj7 · F#m7 · Gmaj7 · A). Bài dài 32 ô nhịp (~71 giây) rồi lặp: giai điệu A → giai điệu B (cao hơn)
→ giai điệu A có chuông vọng quãng tám → khúc nghỉ chỉ còn chuông gió. Mọi nốt đều nằm trong một gam nên các lớp nhạc không bao giờ "chọi" nhau.

**Mỗi khu một cách phối** (đổi mượt trong ~3 giây khi bước qua ranh giới):

| Khu | Màu nhạc |
|---|---|
| Làng Xanh | đàn hạc rải, chuông ngân giai điệu, sáo nhẹ |
| Thung lũng Thiền · Chùa · Hồ Sen | nền dày, sáo dẫn giai điệu, chuông gió, chuông bát |
| Đồi nhà sư · Sân thiền | giọng ngân như tiếng người ngân nga, chuông bát, chuông gió |
| Khu cắm trại | guitar rải, giọng ngân, nhịp trống rất nhẹ |
| Khu đấu tập | đàn dây gảy dẫn giai điệu, nhịp trống rõ hơn |
| Đồng ruộng & nông trại | kalimba rải, hộp nhạc, sáo, lắc hạt |

**Tiếng nhân vật** — bước chân đổi theo mặt đất (cỏ, đất, đá, ván cầu, cát sân đấu), bốn chiêu (chém, cầu lửa, lướt gió, phượng hoàng), trúng đòn lên hình nộm
(đòn chí mạng và hạ gục nghe khác nhau), bị thương, ngã, hồi sinh, hết năng lượng. Chiêu cuối làm nhạc nền dịu xuống một lúc để tiếng nổ nổi lên.

**Tiếng động vật** — cừu, bò, gà, nai, cáo, sóc, chim, ếch, mỗi loài một giọng riêng (tổng hợp từ các dải cộng hưởng, tiếng ngực/mũi): kêu thưa theo từng loài,
chào khi Aric lại gần, giật mình khi bị doạ; chim vỗ cánh, thỏ nhảy lộp bộp, cá nhảy "tõm". Càng xa càng nhỏ, trầm và lệch về một bên tai.

**Nhà sư và môi trường** — mõ gỗ gõ đúng nhịp tụng kinh của sư trưởng, chuông bát khi các sư cúi lạy, tiếng ngân nền của cả nhóm, chuông chùa vọng từ xa;
gió, nước hồ, suối, lửa tí tách, dế về chiều.

**Điều khiển** — nút loa ở góc phải trên mở bảng chỉnh (tắt/bật + ba thanh trượt: Nhạc nền, Hiệu ứng, Môi trường); phím **M** tắt/bật nhanh.
Cài đặt được nhớ lại cho lần sau. Âm thanh tự tạm dừng khi chuyển sang tab khác và tiếp tục khi quay lại.
Máy yếu (ít nhân CPU hoặc ít RAM) tự dùng **chế độ nhẹ** (bớt vài lớp nhạc, vang ngắn hơn); có thể bắt buộc bằng `?lite=1` sau địa chỉ trang.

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
- `js/audio.js` — lõi âm thanh: bộ trộn ba kênh (nhạc / hiệu ứng / môi trường), vang, âm thanh theo vị trí, đàn gảy, chuông, giọng tổng hợp. Không phụ thuộc game nên chạy được cả khi dựng thử ngoài màn hình
- `js/music.js` — bản nhạc "Hoàng Hôn Làng Xanh" và cách phối theo từng khu
- `js/sfx.js` — tiếng bước chân, kĩ năng, động vật, nhà sư, gió/nước/lửa
- `js/sound.js` — cầu nối với game (nhân vật, động vật, khu vực), nút loa, bảng chỉnh âm lượng, phím M
- `js/story.js` — kịch bản Mở đầu + Hồi 1 (chạy bất đồng bộ theo thời gian game): ngày – đêm, đợt quái, trùm, lễ cúng, thư, chơi tự do
- `js/talk.js` — hộp thoại có chữ chạy, màn chữ mở đầu, thư, thẻ chương, màn tối chuyển cảnh
- `js/npcs.js`, `js/npcart.js` — nhân vật phụ (đi bộ, quay mặt, nói chuyện, va chạm nhẹ) và pixel art của họ
- `js/monsters.js`, `js/monsterart.js` — Quái Tro: hành vi, chỉ số, thanh máu, Mẹ Sâu Mục; pixel art quái
- `js/farm.js`, `js/farmart.js` — ba thửa ruộng: cuốc, gieo, tưới, lớn qua đêm, gặt, đốt rơm, lửa lan, quạ phá; hình cây trồng theo từng trạng thái
- `js/rpg.js` — kinh nghiệm, cấp độ, túi đồ, Độ No Ấm (dữ liệu thuần, sẵn sàng để lưu game)
- `js/interact.js` — điểm tương tác và nút "E"
- `js/daylight.js` — đổi màu trời theo buổi (sáng, chiều, đêm)
- `js/ui.js` — joystick, nút kĩ năng, bàn phím
- `js/main.js` — vòng lặp, camera, renderer
