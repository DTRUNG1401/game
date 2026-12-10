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
  // ---- Boss các chương
  alpha: {
    name: 'Bóng Thú đầu đàn', rig: 'alpha', hp: 420, radius: 1.1, speed: 4.0, aggro: 40, knockResist: 0.9, boss: true, armor: true, rage: true, silentDeath: true,
    attack: { kind: 'swipe', damage: 15, range: 3.2, windup: 0.55, strike: 0.25, recover: 0.7, cd: 1.5, leap: 4.2, arcDeg: 110, keys: [0.4, 0.55] },
  },
  priest: {
    name: 'Đại tư tế Thủy', rig: 'priest', hp: 520, radius: 0.8, speed: 2.6, aggro: 40, knockResist: 0.9, boss: true, armor: true, rage: true, silentDeath: true, melee: true,
    attacks: [
      { kind: 'shoot', damage: 10, range: 11, windup: 0.8, recover: 0.5, cd: 2.2, projSpeed: 6.5, fan: 3, fanDeg: 20, keys: [0.55, 0.7] },
      { kind: 'slam', damage: 18, range: 3.0, windup: 0.9, strike: 0.25, recover: 0.7, cd: 2.0, radius: 2.8, keys: [0.65, 0.82] },
    ],
  },
  general: {
    name: 'Tướng Hỏa', rig: 'general', hp: 680, radius: 0.95, speed: 3.6, aggro: 40, knockResist: 0.9, boss: true, armor: true, rage: true, silentDeath: true,
    attacks: [
      { kind: 'swipe', damage: 18, range: 3.4, windup: 0.5, strike: 0.25, recover: 0.6, cd: 1.3, arcDeg: 120, keys: [0.4, 0.55] },
      { kind: 'slam', damage: 22, range: 3.4, windup: 0.9, strike: 0.25, recover: 0.8, cd: 2.2, radius: 3.0, keys: [0.65, 0.82] },
    ],
  },
  earthKing: {
    name: 'Vua Thổ giáp đá', rig: 'earthKing', hp: 900, radius: 1.2, speed: 2.4, aggro: 40, knockResist: 0.95, boss: true, armor: true, rage: true, silentDeath: true,
    attacks: [
      { kind: 'slam', damage: 24, range: 3.6, windup: 1.0, strike: 0.25, recover: 0.8, cd: 2.0, radius: 3.4, keys: [0.65, 0.82] },
      { kind: 'shoot', damage: 12, range: 12, windup: 0.9, recover: 0.5, cd: 2.4, projSpeed: 5.5, fan: 5, fanDeg: 16, keys: [0.55, 0.7] },
    ],
  },
  nameless: {
    name: 'Vô Danh', rig: 'nameless', hp: 1500, radius: 0.85, speed: 4.2, aggro: 60, knockResist: 1, boss: true, armor: true, rage: true, silentDeath: true, immortal: true,
    attacks: [
      { kind: 'swipe', damage: 16, range: 3.3, windup: 0.45, strike: 0.25, recover: 0.5, cd: 1.0, arcDeg: 130, keys: [0.4, 0.55] },
      { kind: 'shoot', damage: 12, range: 14, windup: 0.6, recover: 0.4, cd: 1.5, projSpeed: 8, fan: 3, fanDeg: 24, keys: [0.55, 0.7] },
      { kind: 'slam', damage: 20, range: 3.2, windup: 0.8, strike: 0.25, recover: 0.6, cd: 1.8, radius: 3.2, keys: [0.65, 0.82] },
    ],
  },
};
