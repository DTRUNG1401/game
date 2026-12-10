/* Bản đồ. Mỗi bản đồ là kích thước, điểm xuất phát và vị trí kẻ địch. */
export const ARENAS = {
  training: {
    name: 'Sân tập',
    halfW: 12, halfD: 7,
    spawn: { x: 0, z: 4 },
    enemies: [
      { type: 'wolf', x: -5, z: -2.5 },
      { type: 'bat', x: 5.5, z: -3 },
      { type: 'bear', x: 0, z: -5 },
    ],
    // Cột đèn lồng (phát sáng; light = có đèn thật chiếu sáng sàn) và tảng đá (s = cỡ, có va chạm)
    lanterns: [{ x: -10.5, z: -5.5, light: true }, { x: 10.5, z: -5.5, light: true }, { x: -10.5, z: 5.5 }, { x: 10.5, z: 5.5 }],
    rocks: [{ x: -9, z: 1.5, s: 1.1 }, { x: 8.5, z: 2.5, s: 1.3 }, { x: -3, z: 6, s: 0.7 }, { x: 4.5, z: -6, s: 0.8 }, { x: -11, z: -2, s: 0.9 }],
    colors: { floor: '#232a3b', tileA: '#2a3246', tileB: '#262d40', line: '#1a2030', wall: '#10131c', wallTop: '#3a4258', sigil: '#e8b84a' },
  },
};
