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
  flyDuration: 4,      // giây Bừng Sáng (chương 4 nâng lên 6)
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
    desc: 'Bắn tia thẳng xuyên mọi kẻ địch.',
    damage: 25, length: 14, width: 0.8, windup: 0.12,
  },
  {
    id: 'lao', name: 'Lao quang', key: 'L', cost: 20, cd: 4,
    desc: 'Hóa ánh sáng lao đi 4 thân người, chém mọi thứ trên đường. Bất tử khi lao.',
    damage: 30, bodies: 4, duration: 0.2, width: 1.0,
  },
  {
    id: 'bung', name: 'Bừng Sáng', key: 'I', cost: 0, cd: 30,
    desc: 'Đốt một ký ức, bay lên trời, bắn 5 tia mỗi giây xuống vòng ngắm. Bất tử khi bay.',
    damage: 15, beamsPerSec: 5, radius: 0.95, reticleSpeed: 7, liftTime: 0.35,
  },
];

// Sân tập: năng lượng tự hồi (ngoài sân tập chỉ cột đèn lồng mới hồi).
export const TRAINING = { enabled: true, energyRegen: 12 };

// Camera kiểu MOBA, cố định, bám theo Trung. Góc nghiêng so với mặt ngang (90 = nhìn thẳng từ trên xuống, càng nhỏ càng nhìn ngang) và chiều cao khung nhìn.
export const CAMERA = { pitchDeg: 50, height: 8.5 };

// Ảnh nhân vật: hai lớp PNG cùng khổ, vẽ chồng đúng một chỗ (tọa độ tính bằng pixel ảnh, gốc ở góc trên trái).
export const SPRITE = {
  body: 'assets/trung_than.png', hand: 'assets/trung_tay_kiem.png', px: 320,
  feet: [138, 286],      // điểm chân
  shoulder: [160, 174],  // vai: tâm xoay lớp tay
  bodyTop: 24, bodyBottom: 289, // phần ảnh có hình, để thu phóng
  height: 2.0,           // chiều cao nhân vật (đơn vị thế giới), xấp xỉ hình nộm
};
