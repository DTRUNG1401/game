/* Kẻ địch. Mọi chỉ số ở đây. rig: tên mô hình trong js/monster3d.js. attack.kind: pounce (vồ), shoot (bắn cầu tối), slam (đập đất), swipe (vuốt). */
export const ENEMIES = {
  dummy: { name: 'Hình nộm', hp: 500, radius: 0.5, respawn: 3 },
  wolf: {
    name: 'Sói Bóng', rig: 'wolf', hp: 60, radius: 0.55, speed: 3.9, aggro: 10, knockResist: 0, respawn: 8,
    attack: { kind: 'pounce', damage: 10, range: 2.9, windup: 0.45, strike: 0.3, recover: 0.5, cd: 1.5, leap: 2.8, keys: [0.4, 0.55] },
  },
  bat: {
    name: 'Dơi Bóng', rig: 'bat', hp: 40, radius: 0.4, speed: 3.2, aggro: 12, knockResist: 0.2, respawn: 8, fly: 1.9,
    attack: { kind: 'shoot', damage: 8, range: 9, windup: 0.7, recover: 0.4, cd: 2.4, projSpeed: 7, keep: [4.5, 7], keys: [0.6, 0.7] },
  },
  bear: {
    name: 'Gấu Giáp Đêm', rig: 'bear', hp: 150, radius: 1.0, speed: 2.1, aggro: 9, knockResist: 0.75, respawn: 10, armor: true,
    attack: { kind: 'slam', damage: 25, range: 2.6, windup: 0.95, strike: 0.25, recover: 0.8, cd: 2.4, radius: 2.7, keys: [0.65, 0.82] },
  },
  wolfKing: {
    name: 'Sói Chúa', rig: 'wolfKing', hp: 600, radius: 1.1, speed: 4.3, aggro: 40, knockResist: 0.9, boss: true, armor: true,
    attack: { kind: 'swipe', damage: 20, range: 3.3, windup: 0.5, strike: 0.25, recover: 0.6, cd: 1.3, leap: 4.5, arcDeg: 110, keys: [0.4, 0.55] },
  },
};
