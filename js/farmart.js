/* Pixel-art cho trồng trọt: mầm lúa, lúa đang lớn, dụng cụ (cuốc, bình tưới, liềm), mô đất Hạt Giống Của Lửa. */
import { cv, tex, R, P, line, outline, rng } from './art.js';

const E = '#1f2a14';
// mầm lúa mới nhú: thân ngắn, hai lá nhỏ (12x12)
export function makeSprout() {
  const [c, x] = cv(12, 12);
  R(x, 5, 6, 2, 6, '#3f9a2c'); R(x, 6, 6, 1, 6, '#6fcf3a');
  R(x, 1, 4, 4, 2, '#58b838'); R(x, 0, 3, 3, 2, '#8ae25a'); R(x, 7, 3, 4, 2, '#58b838'); R(x, 9, 2, 3, 2, '#8ae25a'); R(x, 4, 2, 2, 3, '#a8f070');
  outline(x, 0, 0, 12, 12, E); return tex(c);
}
// lúa non cao hơn: một chùm lá xanh (14x18)
export function makeGrowing() {
  const [c, x] = cv(14, 18), r = rng(5);
  const blades = [[2, 9, -1], [4, 13, -1], [6, 15, 0], [8, 14, 1], [10, 12, 1], [12, 8, 1]];
  for (const [bx, h, lean] of blades) for (let y = 0; y < h; y++) { const o = Math.round((lean * y) / 6); R(x, bx + o, 17 - y, 2, 1, y > h - 4 ? '#9ae85a' : y % 3 ? '#4fae34' : '#3a8a2a'); }
  R(x, 5, 14, 4, 4, '#3a8a2a'); R(x, 6, 12, 2, 3, '#6fcf3a'); if (r() > 2) P(x, 0, 0, '#fff');
  outline(x, 0, 0, 14, 18, E); return tex(c);
}

// Dụng cụ: gốc cán (điểm cầm) nằm ở giữa đáy ảnh để quay quanh tay
export function makeHoe() { // 32x34, lưỡi cuốc quay sang phải
  const [c, x] = cv(32, 34);
  for (let y = 5; y < 33; y++) { R(x, 15, y, 3, 1, '#8a5a2e'); P(x, 15, y, '#b07a44'); }
  R(x, 15, 31, 3, 2, '#5a3a1c');
  R(x, 13, 3, 12, 5, '#8c8c9c'); R(x, 13, 3, 12, 1, '#c8c8d8'); R(x, 22, 6, 6, 5, '#7a7a88'); R(x, 23, 10, 5, 2, '#5a5a66'); R(x, 12, 5, 3, 3, '#5a3a1c');
  outline(x, 0, 0, 32, 34, '#2a1a10'); return tex(c);
}
export function makeSickle() { // 30x30, liềm cong
  const [c, x] = cv(30, 30);
  for (let y = 12; y < 29; y++) { R(x, 14, y, 3, 1, '#8a5a2e'); P(x, 14, y, '#b07a44'); }
  for (let i = 0; i < 13; i++) { const a = -1.9 + i * 0.2, px = 15 + Math.cos(a) * 11 + 4, py = 12 + Math.sin(a) * 11 + 3; R(x, px, py, 3, 2, i > 9 ? '#e8e8f8' : '#b8b8cc'); }
  outline(x, 0, 0, 30, 30, '#2a1a10'); return tex(c);
}
export function makeCan() { // 36x28, bình tưới nhìn nghiêng, vòi sang phải (gốc ở giữa)
  const [c, x] = cv(36, 28);
  R(x, 7, 9, 17, 15, '#5f8fae'); R(x, 7, 9, 17, 3, '#8ab8d4'); R(x, 7, 21, 17, 3, '#3f6a86'); R(x, 9, 12, 2, 9, '#7aaac8');                       // thân
  R(x, 6, 7, 19, 3, '#4a7694'); R(x, 9, 4, 13, 3, '#4a7694'); R(x, 11, 3, 9, 2, '#2c4a60');                                                  // miệng + quai
  R(x, 2, 11, 5, 3, '#3f6a86'); R(x, 1, 13, 3, 8, '#3f6a86'); R(x, 2, 20, 5, 3, '#3f6a86');                                                   // tay cầm
  line(x, 24, 20, 33, 8, '#4a7694', 3); R(x, 31, 5, 5, 4, '#2c4a60'); R(x, 32, 6, 3, 2, '#9ad0f0');                                         // vòi + đầu hoa sen
  outline(x, 0, 0, 36, 28, '#14222c'); return tex(c);
}

// Hạt Giống Của Lửa: mô đất nhỏ với một hạt ấm như than hồng (32x20); sau khi nảy mầm: chồi lửa (28x34)
export function makeSeedMound() {
  const [c, x] = cv(32, 20), r = rng(3);
  for (let yy = 0; yy < 12; yy++) { const w = Math.round(6 + yy * 1.9); R(x, 16 - w / 2, 8 + yy, w, 1, yy < 3 ? '#8a6a42' : yy < 8 ? '#6a4c2c' : '#4a321c'); }
  for (let k = 0; k < 14; k++) P(x, 6 + r() * 20, 10 + r() * 9, r() < 0.5 ? '#3e2a18' : '#9a7a4e');
  R(x, 13, 5, 6, 5, '#7a2a10'); R(x, 14, 4, 4, 5, '#d8501a'); R(x, 15, 5, 2, 3, '#ffb040'); P(x, 15, 5, '#fff0b0');
  outline(x, 0, 0, 32, 20, '#2a180c'); return tex(c);
}
export function makeFireSprout() {
  const [c, x] = cv(28, 34);
  for (let y = 0; y < 20; y++) { R(x, 13, 33 - y, 3, 1, y < 8 ? '#5a8a2a' : '#7ab83a'); }
  R(x, 4, 17, 9, 4, '#58b838'); R(x, 2, 15, 6, 3, '#8ae25a'); R(x, 16, 13, 9, 4, '#58b838'); R(x, 20, 11, 6, 3, '#8ae25a');
  R(x, 10, 6, 9, 8, '#ff9a30'); R(x, 12, 3, 5, 5, '#ffcf60'); R(x, 13, 1, 3, 4, '#fff0b0'); R(x, 9, 9, 3, 6, '#ff6a20'); R(x, 18, 9, 3, 6, '#ff6a20');
  R(x, 8, 31, 14, 3, '#5a3a20'); R(x, 10, 29, 10, 3, '#7a5430');
  outline(x, 0, 0, 28, 34, '#2a180c'); return tex(c);
}
