/* Chỉ số của Trung và 4 kỹ năng. Mọi con số cân bằng nằm ở đây. */
export const HERO = {
  name: 'Trung',
  title: 'Người giữ ngọn đèn',
  maxHp: 100,
  maxEnergy: 100,
  speed: 4.6,          // đơn vị thế giới / giây
  radius: 0.38,
  bodyLength: 1.0,     // "một thân người" (dùng cho tầm Lao quang)
  aimAssistDeg: 14,    // phím tắt trên máy tính: tự ngắm nhẹ về phía kẻ địch gần hướng nhìn
  autoAimRange: [8, 16, 10], // chạm nút chiêu: tự nhắm địch gần nhất trong tầm này (Chém, Tia sáng, Lao quang)
  flyDuration: 4.5,      // giây Bừng Sáng (chương 4 nâng lên 6)
};

export const SKILLS = [
  {
    id: 'chem', name: 'Chém kiếm', key: 'J', cost: 0, cd: 0,
    desc: 'Combo 3 nhát. Nhát cuối đẩy lùi. Không tốn năng lượng.',
    combo: {
      damage: [10, 10, 20],
      knockback: [0.4, 0.4, 3.0],
      range: [1.9, 1.9, 2.3],
      arcDeg: [130, 130, 170],
      recover: [0.28, 0.28, 0.42],   // thời gian mỗi nhát
      window: 0.7,                   // thời gian nối nhát tiếp theo
      lunge: [0.2, 0.2, 0.45],
    },
  },
  {
    id: 'tia', name: 'Tia sáng', key: 'K', cost: 15, cd: 2,
    desc: 'Chỉa kiếm, bắn tia sáng thẳng liên tục khoảng 2,5 giây, xuyên mọi kẻ địch.',
    damage: 8, tick: 0.25, duration: 2.5, length: 14, width: 0.8, windup: 0.15, bounces: 0,
  },
  {
    id: 'lao', name: 'Phản quang', key: 'L', cost: 20, cd: 3,
    desc: 'Tia sáng dài hơn, kéo 3,5 giây. Chạm tường hoặc vật cản thì phản sang hướng khác.',
    damage: 8, tick: 0.25, duration: 3.5, length: 26, width: 0.9, windup: 0.15, bounces: 4,
  },
  {
    id: 'bung', name: 'Bừng Sáng', key: 'I', cost: 0, cd: 30,
    desc: 'Đốt một ký ức, bay lên trời, kiếm chỉa xuống bắn liên tục 3 tia vào vòng ngắm trong 4,5 giây. Bất tử khi bay.',
    damage: 8, volleysPerSec: 3, beamsPerVolley: 3, spread: 0.8, radius: 0.7, reticleSpeed: 7, liftTime: 0.35,
  },
];

// Sân tập: năng lượng tự hồi (ngoài sân tập chỉ cột đèn lồng mới hồi).
export const TRAINING = { enabled: true, energyRegen: 12, hpRegen: 5 };

// Camera phối cảnh kiểu Liên Quân: chếch từ trên xuống, góc cố định, không xoay, bám theo Trung.
// pitchDeg: góc nghiêng so với mặt ngang · fov: góc mở (độ) · distance: khoảng cách tới điểm nhìn
export const CAMERA = { pitchDeg: 50, fov: 35, distance: 18 };
