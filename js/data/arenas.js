/* Bản đồ. Mỗi bản đồ là kích thước, điểm xuất phát và vị trí kẻ địch. */
export const ARENAS = {
  training: {
    name: 'Sân tập',
    halfW: 12, halfD: 7,
    spawn: { x: 0, z: 4 },
    enemies: [
      { type: 'dummy', x: -5, z: -2 },
      { type: 'dummy', x: 0, z: -4.5 },
      { type: 'dummy', x: 5, z: -2 },
    ],
    colors: { floor: '#232a3b', tileA: '#2a3246', tileB: '#262d40', line: '#1a2030', wall: '#10131c', wallTop: '#3a4258', sigil: '#e8b84a' },
  },
};
