/* Aric - Kiếm sĩ Lửa: pixel-art vẽ bằng code, dùng "bộ xương" 2 xương + đổ bóng tự động.
   Khung 96x74 (rộng để thanh kiếm vung ngang không bị cắt), 12 tư thế x 3 hướng (ngang / mặt trước / mặt sau). Thanh kiếm được vẽ to, sáng, viền tối để luôn nhìn rõ. */
import { cv, tex } from './art.js';

const TOP = 6; // chừa 6 điểm ảnh phía trên cho mũi kiếm / ngọn tóc (mũi kiếm khi niệm chiêu chạm sát mép trên)
export const HFW = 96, HFH = 74, HPPU = 24, GY = 64 + TOP, HFOOT = HFH - GY; // rộng 96: mũi kiếm khi chém ngang dài ra bên phải
export const POSES = ['idle', 'idle2', 'walk0', 'walk1', 'walk2', 'walk3', 'slash0', 'slash', 'slash2', 'cast0', 'cast', 'dash'];
export const DIRS = ['side', 'front', 'back'];
const CX = HFW / 2;

// Bảng màu: tối → sáng
const PAL = {
  skin: ['#b8744c', '#d99a6c', '#f2bc8e', '#ffdcb6'],
  hair: ['#3a0c06', '#7a1c0c', '#b8340f', '#e8601c', '#ffa03a'],
  steel: ['#26305a', '#43578c', '#6f88bc', '#a4bae2'],
  red: ['#6e140e', '#a82418', '#d63c2a', '#f06a4a'],
  gold: ['#9a5c10', '#d89a20', '#f6c848', '#fff0a0'],
  navy: ['#161c44', '#26326a', '#3c4e98', '#5a70c0'],
  leather: ['#2a1608', '#4e2a12', '#764220', '#a0602e'],
  glove: ['#4a2410', '#7a4220', '#a8602e', '#d08848'],
};
const LX = -0.62, LY = -0.78; // hướng tới nguồn sáng (trên-trái)

const Pp = (c, x, y, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, 1, 1); };
const Rr = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
function pick(ramp, b) {
  const n = ramp.length;
  return ramp[Math.max(0, Math.min(n - 1, Math.floor((b * 0.5 + 0.5) * n * 0.999 + 0.35)))];
}
// Xương/chi: hình "viên thuốc" bo tròn, đổ bóng theo hướng sáng
function capsule(c, x0, y0, x1, y1, r0, r1, ramp, bias = 0) {
  const rm = Math.max(r0, r1);
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  for (let y = Math.floor(Math.min(y0, y1) - rm - 1); y <= Math.ceil(Math.max(y0, y1) + rm + 1); y++) {
    for (let x = Math.floor(Math.min(x0, x1) - rm - 1); x <= Math.ceil(Math.max(x0, x1) + rm + 1); x++) {
      const px = x + 0.5, py = y + 0.5;
      const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2));
      const ex = px - (x0 + dx * t), ey = py - (y0 + dy * t), r = r0 + (r1 - r0) * t;
      if (Math.hypot(ex, ey) > r) continue;
      Pp(c, x, y, pick(ramp, (ex * LX + ey * LY) / Math.max(r, 0.8) + bias));
    }
  }
}
function ellipse(c, cx, cy, rx, ry, ramp, bias = 0) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      Pp(c, x, y, pick(ramp, nx * LX + ny * LY + bias));
    }
  }
}
// Đa giác tô theo từng điểm ảnh; fn(x, y) trả về màu
function poly(c, pts, fn) {
  let miny = Infinity, maxy = -Infinity;
  for (const p of pts) { miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
  for (let y = Math.floor(miny); y <= Math.ceil(maxy); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 < xs[k + 1]; x++) Pp(c, x, y, typeof fn === 'function' ? fn(x, y) : fn);
  }
}
function line(c, x0, y0, x1, y1, col, th = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    Rr(c, x0 - (th >> 1), y0 - (th >> 1), th, th, col);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
// Hai xương: tìm khuỷu/đầu gối khi biết gốc và đích (bend = ±1 chọn bên gập)
function ik(sx, sy, hx, hy, l1, l2, bend) {
  let dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 0.01;
  const mx = l1 + l2 - 0.05;
  if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; hx = sx + dx; hy = sy + dy; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return [sx + (dx * a) / d + (-dy / d) * h * bend, sy + (dy * a) / d + (dx / d) * h * bend, hx, hy];
}
// Viền màu (tối hơn chính vùng sát bên) để nhân vật mềm mại, không bị viền đen cứng
function tintOutline(g, x0, y0, w, h, k = 0.36) {
  const d = g.getImageData(x0, y0, w, h).data;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4);
  const edge = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[at(x, y) + 3] > 40) continue;
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      const j = at(x + dx, y + dy);
      if (j >= 0 && d[j + 3] > 40) { edge.push([x, y, d[j], d[j + 1], d[j + 2]]); break; }
    }
  }
  for (const [x, y, r, gg, b] of edge) { g.fillStyle = `rgb(${(r * k) | 0},${(gg * k * 0.88) | 0},${(b * k * 0.9) | 0})`; g.fillRect(x0 + x, y0 + y, 1, 1); }
}

// ---------------------------------------------------------------- Kiếm lửa (vẽ to, sáng, có viền tối)
const SWORD_LEN = 34;
function sword(c, bx, by, tx, ty, fr = 0) {
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const at = (s, o = 0) => [bx + ux * s + nx * o, by + uy * s + ny * o];
  const hw = (s) => (s < L - 7 ? 3.6 - (s / L) * 1.0 : Math.max(0.3, ((L - s) / 7) * 2.6)); // nửa bề rộng: thon dần rồi nhọn
  const side = Math.sign(nx * LX + ny * LY) || 1;                                          // phía hướng sáng
  const blade = [], under = [];
  for (let s = 3; s <= L; s += 0.5) blade.push(at(s, -hw(s)));
  for (let s = L; s >= 3; s -= 0.5) blade.push(at(s, hw(s)));
  for (let s = 2; s <= L + 1.6; s += 0.5) under.push(at(s, -hw(s) - 1.25));
  for (let s = L + 1.6; s >= 2; s -= 0.5) under.push(at(s, hw(s) + 1.25));
  poly(c, under, '#241a44');
  // chuôi quấn vải đỏ + đầu chuôi vàng
  line(c, ...at(0), ...at(-7), '#241a44', 5);
  line(c, ...at(0), ...at(-7), '#b02a1c', 3);
  for (let s = -1; s >= -7; s -= 2) { const [px, py] = at(s, 0); Pp(c, px, py, '#6a1812'); }
  const [qx, qy] = at(-9); Rr(c, qx - 2, qy - 2, 5, 5, '#241a44'); Rr(c, qx - 1, qy - 1, 3, 3, '#f6c848'); Pp(c, qx - 1, qy - 1, '#fff0a0'); Pp(c, qx + 1, qy + 1, '#ff6a1c');
  // lưỡi kiếm: mép sáng trắng / mặt sáng / rãnh giữa / mặt tối / mép lửa
  poly(c, blade, (x, y) => {
    const px = x + 0.5 - bx, py = y + 0.5 - by, s = px * ux + py * uy, o = (px * nx + py * ny) * side, w = hw(s), r = w ? o / w : 0;
    if (s > L - 7) return r < -0.1 ? '#ffffff' : '#d6e4ff';
    if (r < -0.7) return '#ffffff';
    if (r < -0.2) return '#e6efff';
    if (r < 0.15) return '#b4c6ee';
    if (r < 0.6) return '#8aa4d8';
    return '#ff9a3a';
  });
  // lửa bốc dọc lưỡi: ba lưỡi lửa cuối lưỡi to nhất
  for (let k = 0; k < 6; k++) {
    const s = 8 + k * 4 + (fr % 2) * 2, [px, py] = at(Math.min(s, L - 3), 0), h = 3 + ((k + fr) % 3) + (k > 3 ? 1 : 0);
    for (let i = 0; i < h; i++) { const col = i === 0 ? '#ff5a14' : i < h - 1 ? '#ff9a2a' : '#ffe070'; Pp(c, px + ((i + k) % 2 ? 0 : 1) - 1, py - 2 - i - (side > 0 ? 0 : 0), col); }
  }
  // chắn kiếm vàng
  const g0 = at(1.5, 0);
  line(c, ...at(1.5, -6), ...at(1.5, 6), '#241a44', 5);
  line(c, ...at(1.5, -5), ...at(1.5, 5), '#d89a20', 3);
  line(c, ...at(1, -5), ...at(1, 5), '#fff0a0', 1);
  for (const o of [-6, 6]) { const [ex, ey] = at(2.5, o); Pp(c, ex, ey - 1, '#f6c848'); Pp(c, ex, ey - 2, '#ff8a2a'); }
  Rr(c, g0[0] - 1, g0[1] - 1, 3, 3, '#e8281c'); Pp(c, g0[0] - 1, g0[1] - 1, '#ffc0b0');
  return { bx, by, tx: bx + ux * L, ty: by + uy * L };
}

// ---------------------------------------------------------------- Hướng nhìn thẳng / quay lưng
// Mỗi tư thế: b = nhấp nhô, h = bàn tay cầm kiếm (lệch x so với CX, y), a = góc lưỡi kiếm (0 = hướng lên, dương = nghiêng sang phải),
// fs = hệ số rút ngắn của lưỡi (kiếm chĩa về phía camera), l = nhấc chân [trái, phải], al = tay còn lại, sw = vạt khăn/áo choàng đung đưa
const FB = {
  idle: { b: 0, h: [13, 47], a: 18, fs: 1, l: [0, 0], al: 0, sw: 0 },
  idle2: { b: 1, h: [13, 48], a: 20, fs: 1, l: [0, 0], al: 1, sw: 1 },
  walk0: { b: 0, h: [13, 47], a: 16, fs: 1, l: [0, 2], al: -2, sw: 2 },
  walk1: { b: -1, h: [13, 46], a: 18, fs: 1, l: [0, 0], al: 0, sw: 0 },
  walk2: { b: 0, h: [13, 47], a: 20, fs: 1, l: [2, 0], al: 2, sw: -2 },
  walk3: { b: -1, h: [13, 46], a: 18, fs: 1, l: [0, 0], al: 0, sw: 0 },
  slash0: { b: 1, h: [11, 32], a: 28, fs: 1, l: [0, 0], al: 2, sw: 1 },
  slash: { b: 0, h: [14, 40], a: 84, fs: 0.82, l: [0, 0], al: -1, sw: 3 },
  slash2: { b: 1, h: [14, 44], a: 130, fs: 0.9, l: [0, 0], al: 2, sw: 2 },
  cast0: { b: 1, h: [12, 38], a: 14, fs: 1, l: [0, 0], al: 1, sw: 1 },
  cast: { b: 0, h: [10, 28], a: 5, fs: 0.88, l: [0, 0], al: 0, sw: 0 },
  dash: { b: 3, h: [12, 52], a: 112, fs: 0.95, l: [0, 0], al: 0, sw: 4 },
};
const BACK_FLAME = ['....r....', '....or...', '...roo...', '...ooor..', '..rooyor.', '..ooyyoo.', '.royyyyor', '.oyyyyyyo', '.oyyyyyyo', '..oyyyyo.', '...roor..'];
const FLAME_EMBLEM = ['..o..', '.ooo.', '.oyo.', 'ooyoo', 'oyyyo', 'ooyoo', '.ooo.'];
function emblem(c, x, y) {
  FLAME_EMBLEM.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') Pp(c, x + i, y + j, ch === 'y' ? '#ffe070' : '#ff8a1c'); }));
}

function hairSpikes(c, hx, hy) {
  // Tóc lửa: gốc nâu đỏ, ngọn cam bừng sáng, các lọn hất lên và nghiêng không đối xứng
  const col = (x, y) => PAL.hair[Math.max(0, Math.min(4, Math.floor((Math.hypot((x - hx) * 0.9, (y - hy + 1) * 1.0) - 4.2) / 2.6)))];
  const sp = [
    [[-7, -2], [-3, -7], [-9, -11], [-14, -10]], [[-5, -6], [0, -8], [-3, -15], [-8, -13]], [[-1, -8], [5, -7], [5, -17], [1, -14]],
    [[3, -7], [8, -4], [13, -12], [8, -12]], [[7, -3], [10, 1], [15, -4], [14, -8]], [[-9, 1], [-7, -3], [-15, -2], [-13, 3]], [[9, 3], [8, -1], [16, 2], [12, 6]],
  ];
  for (const q of sp) poly(c, q.map(([a, b]) => [hx + a, hy + b]), col);
  ellipse(c, hx, hy - 1.5, 8.6, 7.8, PAL.hair, -0.25);
}

function headFront(c, hx, hy, back, sw) {
  if (!back) {
    hairSpikes(c, hx, hy);
    ellipse(c, hx, hy + 1.5, 6.9, 7.0, PAL.skin);
    // mái tóc nhọn phủ trán + tóc mai hai bên mặt
    const hcol = (x, y) => PAL.hair[Math.max(0, Math.min(4, Math.floor((Math.hypot(x - hx, (y - hy) * 0.9) - 2) / 2.7)))];
    poly(c, [[hx - 8.6, hy - 9], [hx + 8.6, hy - 9], [hx + 8.8, hy + 0.5], [hx + 6.6, hy + 4.5], [hx + 5.2, hy - 1.5], [hx + 2.6, hy + 1.2], [hx + 0.2, hy - 2.2], [hx - 2.4, hy + 1.2], [hx - 5.2, hy - 1.5], [hx - 6.6, hy + 4.5], [hx - 8.8, hy + 0.5]], hcol);
    // băng trán đỏ + huy hiệu lửa vàng
    Rr(c, hx - 8, hy - 5, 16, 2, '#d63c2a'); Rr(c, hx - 8, hy - 5, 16, 1, '#f06a4a'); Rr(c, hx - 8, hy - 4, 16, 1, '#8e1c14');
    Rr(c, hx - 2, hy - 6, 4, 4, '#d89a20'); Rr(c, hx - 1, hy - 5, 2, 2, '#ff8a1c'); Pp(c, hx - 2, hy - 6, '#fff0a0');
    // mặt: mắt to ánh hổ phách, lông mày, má hồng, miệng cười
    for (const sx of [-1, 1]) {
      const ex = hx + sx * 3.4 - 1;
      Rr(c, ex - 0.5, hy - 0.2, 4, 1, '#3a1410');
      Rr(c, ex, hy + 0.8, 3, 3, '#f0a02c'); Rr(c, ex, hy + 2.8, 3, 1, '#b8581c'); Rr(c, ex + (sx < 0 ? 1 : 1), hy + 0.8, 1, 2, '#2a1018'); Pp(c, ex, hy + 0.8, '#ffffff'); Pp(c, ex + 2, hy + 1.8, '#fff0c0');
      Rr(c, ex - 0.5, hy - 2.2, 4, 1, '#6a2410');
      Pp(c, hx + sx * 5 - (sx > 0 ? 0 : 0), hy + 4.6, '#f0907c');
    }
    Pp(c, hx, hy + 4, '#c88050'); Rr(c, hx - 1, hy + 6, 3, 1, '#a8503c'); Pp(c, hx - 2, hy + 5, '#a8503c'); Pp(c, hx + 2, hy + 5, '#a8503c');
  } else {
    hairSpikes(c, hx, hy);
    ellipse(c, hx, hy + 1.8, 8.4, 8.2, PAL.hair, 0.25);
    // vài lọn tóc chảy xuống gáy (đường cong nhẹ) cho tóc có khối
    for (const [ox, bend] of [[-5, -1], [5, 1]]) {
      for (let k = 0; k < 9; k++) { const t = k / 8; Pp(c, hx + ox + bend * t * 1.2, hy - 1 + k, PAL.hair[1]); }
    }
    // băng trán buộc nút phía sau, hai đuôi băng ngắn bay theo gió
    Rr(c, hx - 8, hy - 5, 16, 3, '#d63c2a'); Rr(c, hx - 8, hy - 5, 16, 1, '#f06a4a'); Rr(c, hx - 8, hy - 3, 16, 1, '#8e1c14');
    poly(c, [[hx - 2, hy - 2], [hx - 0.5, hy - 2], [hx - 4.5 + sw, hy + 5], [hx - 7 + sw, hy + 4]], () => '#c8301e');
    poly(c, [[hx + 0.5, hy - 2], [hx + 2, hy - 2], [hx + 7.5 + sw, hy + 4], [hx + 5 + sw, hy + 5]], () => '#a82418');
    Rr(c, hx - 2, hy - 6, 5, 4, '#a82418'); Rr(c, hx - 2, hy - 6, 5, 1, '#f06a4a'); Pp(c, hx, hy - 4, '#f6c848'); Pp(c, hx, hy - 3, '#d89a20');
  }
}

function frontView(c, pose, back) {
  const P0 = FB[pose], b = P0.b, sw = P0.sw;
  const SHO = 37 + b, HIP = 47 + b, HEAD = 26 + b;
  const dark = pose === 'dash' ? 0 : 0;
  // --- áo choàng: nhìn trước thì ở sau lưng; nhìn từ sau thì phủ lên lưng
  const capeCol = (x, y) => {
    const f = Math.sin((x + sw * 2) * 0.9) > 0.55;
    const idx = (y > HIP + 5 ? 1 : 2) + (f ? -1 : 0) - (back ? 1 : 0);
    return PAL.red[Math.max(0, Math.min(3, idx))];
  };
  const drawCape = () => {
    poly(c, [[CX - 10, SHO - 1], [CX + 10, SHO - 1], [CX + 15 + sw, HIP + 9], [CX - 15 + sw, HIP + 9]], capeCol);
    Rr(c, CX - 15 + sw, HIP + 8, 30, 1, '#f6c848');
    if (back) { // phù hiệu lửa lớn thêu ở lưng áo choàng + viền vàng hai bên
      BACK_FLAME.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') Pp(c, CX - 4 + i, SHO + 5 + j, ch === 'y' ? '#ffe070' : ch === 'r' ? '#c8481c' : '#ff8a1c'); }));
      for (let y = SHO; y <= HIP + 8; y++) { const k = (y - SHO) / (HIP + 9 - SHO); Pp(c, CX - 10 - k * 5 + sw * k, y, '#d89a20'); Pp(c, CX + 10 + k * 5 + sw * k, y, '#d89a20'); }
    }
  };
  if (!back) drawCape();
  // --- chân
  const lift = P0.l;
  [[CX - 4, lift[0]], [CX + 4, lift[1]]].forEach(([lx, lf]) => {
    const knee = [lx, 54 - lf * 0.5], ank = [lx, 60 - lf];
    capsule(c, lx, HIP + 2, knee[0], knee[1], 3, 2.7, PAL.navy);
    capsule(c, knee[0], knee[1], ank[0], ank[1], 2.7, 2.4, PAL.navy);
    capsule(c, knee[0], knee[1] + 1.5, ank[0], ank[1] - 0.5, 2.3, 2.1, PAL.steel, -0.2);          // giáp ống chân
    Rr(c, lx - 2, 55 - lf, 5, 1, '#f6c848');
    poly(c, [[lx - 4, 59 - lf], [lx + 4, 59 - lf], [lx + 5, 63 - lf], [lx - 5, 63 - lf]], (x, y) => pick(PAL.leather, (x < lx ? 0.5 : -0.3) + (y < 61 - lf ? 0.2 : -0.35)));
    Rr(c, lx - 4, 59 - lf, 9, 1, '#d89a20');
  });
  // --- váy áo + giáp hông
  poly(c, [[CX - 8, HIP - 3], [CX + 8, HIP - 3], [CX + 11, HIP + 8], [CX - 11, HIP + 8]], (x, y) => {
    const fold = Math.abs(x - CX) % 5 === 2;
    return pick(PAL.red, (x < CX ? 0.1 : -0.3) - (fold ? 0.5 : 0) - (y - HIP) * 0.04);
  });
  Rr(c, CX - 11, HIP + 7, 22, 1, '#f6c848');
  ellipse(c, CX - 10, HIP + 1, 2.6, 4, PAL.steel); ellipse(c, CX + 10, HIP + 1, 2.6, 4, PAL.steel);
  // --- thân giáp
  poly(c, [[CX - 8.5, SHO - 1], [CX + 8.5, SHO - 1], [CX + 6.5, HIP - 2], [CX - 6.5, HIP - 2]], (x, y) => {
    const u = (x - CX) / 8.5, v = (y - SHO) / (HIP - SHO);
    return pick(PAL.steel, (back ? -0.15 : 0) - u * 0.75 - v * 0.35 + (y < SHO + 2 ? 0.25 : 0));
  });
  if (!back) {
    poly(c, [[CX - 3.4, SHO + 2], [CX + 3.4, SHO + 2], [CX + 2.8, HIP - 3], [CX - 2.8, HIP - 3]], (x) => pick(PAL.red, (x < CX ? 0.2 : -0.3)));
    emblem(c, CX - 2, SHO + 3);
    Rr(c, CX - 9, SHO, 18, 1, '#f6c848'); Rr(c, CX - 4, SHO + 2, 1, HIP - SHO - 5, '#f6c848'); Rr(c, CX + 3, SHO + 2, 1, HIP - SHO - 5, '#d89a20');
  } else {
    Rr(c, CX - 1, SHO + 1, 2, HIP - SHO - 3, '#33426e');
  }
  // đai lưng + khóa
  Rr(c, CX - 8, HIP - 3, 16, 3, '#4e2a12'); Rr(c, CX - 8, HIP - 3, 16, 1, '#764220');
  Rr(c, CX - 2, HIP - 4, 5, 5, '#d89a20'); Rr(c, CX - 1, HIP - 3, 3, 3, '#ff8a1c'); Pp(c, CX, HIP - 2, '#ffe070');
  if (back) drawCape();
  // --- khăn quàng cổ
  poly(c, [[CX - 8, SHO - 4], [CX + 8, SHO - 4], [CX + 9, SHO], [CX - 9, SHO]], (x, y) => pick(PAL.red, (y < SHO - 2 ? 0.45 : -0.1) + (x < CX ? 0.2 : -0.2)));
  // --- tay trái (không cầm kiếm)
  const SL = [CX - 11, SHO + 1], HL = [CX - 13, HIP + 3 + P0.al];
  { const [ex, ey, hx, hy] = ik(SL[0], SL[1], HL[0], HL[1], 7.2, 7.2, 1);
    capsule(c, SL[0], SL[1], ex, ey, 2.5, 2.3, PAL.red);
    capsule(c, ex, ey, hx, hy, 2.3, 2.0, PAL.steel, -0.25); Rr(c, hx - 2, hy - 2, 4, 1, '#f6c848');
    ellipse(c, hx, hy + 1.5, 2.2, 2.1, PAL.glove); }
  // --- tay phải cầm kiếm
  const SR = [CX + 11, SHO + 1], hand = [CX + P0.h[0], P0.h[1]];
  const ex2 = ik(SR[0], SR[1], hand[0], hand[1], 7.2, 7.2, -1);
  capsule(c, SR[0], SR[1], ex2[0], ex2[1], 2.5, 2.3, PAL.red);
  capsule(c, ex2[0], ex2[1], ex2[2], ex2[3], 2.3, 2.0, PAL.steel, -0.25); Rr(c, ex2[2] - 2, ex2[3] - 2, 4, 1, '#f6c848');
  // --- vai giáp (tấm giáp bo tròn, viền vàng, đinh tán)
  for (const [px, sd] of [[CX - 12, -1], [CX + 12, 1]]) {
    ellipse(c, px, SHO + 0.5, 5.0, 3.9, PAL.gold); ellipse(c, px, SHO + 0.5, 4.1, 3.0, PAL.steel, -0.2);
    Rr(c, px - 3, SHO - 1, 5, 1, '#a4bae2'); Pp(c, px + sd * 2, SHO + 1, '#f6c848'); Pp(c, px - sd * 1, SHO + 2, '#2a3a68');
  }
  // kiếm: vẽ SAU vai giáp để luôn nhìn rõ; bàn tay nắm chuôi che phần đầu chuôi
  const ang = (P0.a * Math.PI) / 180, len = SWORD_LEN * P0.fs;
  const meta = sword(c, ex2[2], ex2[3], ex2[2] + Math.sin(ang) * len, ex2[3] - Math.cos(ang) * len, pose === 'idle2' ? 1 : 0);
  ellipse(c, ex2[2], ex2[3], 2.7, 2.6, PAL.glove);
  // --- cổ + đầu
  Rr(c, CX - 2, SHO - 5, 5, 4, '#b8744c');
  headFront(c, CX, HEAD, back, sw);
  return meta;
}

// ---------------------------------------------------------------- Góc nhìn ngang (quay mặt sang phải; sang trái thì lật ảnh)
// h = bàn tay cầm kiếm [dx so với CX, y], a = góc lưỡi (0 = chĩa lên, dương = nghiêng ra phía trước), ln = thân nghiêng ra trước,
// n / f = bàn chân gần / xa camera [dx, dy so với vị trí đứng], fh = bàn tay còn lại [dx, dy], eb = chiều gập khuỷu, sw = áo choàng bay
const SB = {
  idle: { b: 0, h: [10, 47], a: 30, ln: 0, n: [2, 0], f: [-2, 0], fh: [2, 3], eb: 1, sw: 0 },
  idle2: { b: 1, h: [10, 48], a: 33, ln: 0, n: [2, 0], f: [-2, 0], fh: [1, 4], eb: 1, sw: 1 },
  walk0: { b: 0, h: [10, 47], a: 28, ln: 0, n: [6, 0], f: [-6, -1], fh: [6, 1], eb: 1, sw: 2 },
  walk1: { b: -1, h: [10, 46], a: 30, ln: 0, n: [1, 0], f: [2, -5], fh: [1, 3], eb: 1, sw: 0 },
  walk2: { b: 0, h: [10, 47], a: 32, ln: 0, n: [-6, -1], f: [6, 0], fh: [-5, 2], eb: 1, sw: -2 },
  walk3: { b: -1, h: [10, 46], a: 30, ln: 0, n: [2, -5], f: [1, 0], fh: [1, 3], eb: 1, sw: 0 },
  slash0: { b: 1, h: [-5, 34], a: -24, ln: -1, n: [3, 0], f: [-5, 0], fh: [6, -3], eb: 1, sw: 1 },
  slash: { b: 1, h: [13, 38], a: 92, ln: 2, n: [8, 0], f: [-7, 0], fh: [-5, 1], eb: 1, sw: 3 },
  slash2: { b: 2, h: [12, 45], a: 124, ln: 3, n: [7, 0], f: [-6, 0], fh: [-6, 3], eb: 1, sw: 3 },
  cast0: { b: 1, h: [9, 36], a: 8, ln: 0, n: [3, 0], f: [-3, 0], fh: [9, -2], eb: 1, sw: 1 },
  cast: { b: 0, h: [11, 32], a: 72, ln: 1, n: [5, 0], f: [-5, 0], fh: [11, -7], eb: 1, sw: 1 },
  dash: { b: 3, h: [7, 47], a: -78, ln: 5, n: [9, -1], f: [-9, -3], fh: [-8, 2], eb: 1, sw: 6 },
};

function boot(c, ax, ay, ramp, rot, bias) {
  const co = Math.cos(rot), si = Math.sin(rot);
  const T = (pts) => pts.map(([x, y]) => [ax + x * co - y * si, ay + x * si + y * co]);
  poly(c, T([[-3.4, -4], [2.6, -4], [2.8, -0.5], [7.4, 0.8], [7.8, 3.4], [-3.6, 3.4]]), (x, y) => pick(ramp, ((y - ay) < 0 ? 0.2 : -0.3) + ((x - ax) < 1 ? 0.35 : -0.15) + bias));
  poly(c, T([[-3.5, 3.4], [7.8, 3.4], [7.8, 4.4], [-3.5, 4.4]]), '#2a1608');                 // đế giày
  poly(c, T([[-3.4, -4], [2.6, -4], [2.6, -2.8], [-3.4, -2.8]]), bias < -0.2 ? '#9a5c10' : '#f6c848'); // cổ giày vàng
}
function legSide(c, hx, hy, ax, ay, far) {
  const [kx, ky, fx, fy] = ik(hx, hy, ax, ay, 7.4, 7.2, -1), bias = far ? -0.55 : 0;
  capsule(c, hx, hy, kx, ky, 3.3, 2.9, PAL.navy, bias);
  capsule(c, kx, ky, fx, fy, 2.9, 2.4, PAL.navy, bias);
  capsule(c, kx + 0.4, ky + 1.2, fx, fy - 1.5, 2.3, 2.0, PAL.steel, bias - 0.2);               // giáp ống chân
  ellipse(c, kx + 1, ky, 2.2, 2.2, PAL.gold, bias);                                           // giáp đầu gối
  boot(c, fx, fy, PAL.leather, fy < 59 ? 0.45 : 0, bias);
}

function headSide(c, hx, hy, sw) {
  const hcol = (x, y) => PAL.hair[Math.max(0, Math.min(4, Math.floor((Math.hypot((x - hx + 1) * 0.9, (y - hy + 1)) - 4.2) / 2.6)))];
  // lọn tóc lửa hất ra sau và lên trên
  const sp = [
    [[-5, -3], [-1, -8], [-6, -13], [-11, -10]], [[-3, -7], [3, -9], [1, -17], [-3, -14]], [[2, -8], [8, -6], [10, -13], [6, -13]],
    [[-7, 1], [-7, -3], [-14, -2], [-12, 3]], [[-6, 4], [-7, 1], [-13, 6], [-10, 8]],
  ];
  for (const q of sp) poly(c, q.map(([a, b]) => [hx + a, hy + b]), hcol);
  ellipse(c, hx - 1.5, hy - 1.2, 8.4, 7.7, PAL.hair, -0.25);
  // băng trán đỏ: đuôi băng bay về phía sau
  poly(c, [[hx - 8, hy - 5], [hx - 7.5, hy - 2.6], [hx - 13 - sw, hy + 0.5], [hx - 18 - sw * 1.3, hy - 1.5], [hx - 13 - sw, hy - 4.2]], (x, y) => pick(PAL.red, 0.2 - (y - hy) * 0.1));
  poly(c, [[hx - 8, hy - 3], [hx - 7, hy - 0.5], [hx - 11 - sw, hy + 4], [hx - 15 - sw * 1.2, hy + 3]], () => pick(PAL.red, -0.4));
  // mặt nhìn nghiêng
  ellipse(c, hx + 1.6, hy + 1.8, 6.5, 6.7, PAL.skin);
  Pp(c, hx + 8, hy + 3, '#f2bc8e'); Pp(c, hx + 8, hy + 4, '#d99a6c'); Pp(c, hx + 7, hy + 4, '#d99a6c');   // mũi
  ellipse(c, hx - 1.5, hy + 2.6, 1.6, 2.1, PAL.skin, -0.3); Pp(c, hx - 1.5, hy + 2.6, '#b8744c');          // tai
  // tóc mái phủ trán, chĩa ra trước
  poly(c, [[hx - 9, hy - 9], [hx + 7, hy - 9], [hx + 9.4, hy - 3.2], [hx + 7.2, hy - 5], [hx + 8, hy + 0.4], [hx + 4.8, hy - 2.6], [hx + 3.6, hy + 1.3], [hx + 0.6, hy - 3], [hx - 2.2, hy + 3], [hx - 4.6, hy + 0.8], [hx - 9, hy + 4]], hcol);
  Rr(c, hx - 8, hy - 5, 17, 2, '#d63c2a'); Rr(c, hx - 8, hy - 5, 17, 1, '#f06a4a'); Rr(c, hx - 8, hy - 4, 17, 1, '#8e1c14');
  Rr(c, hx + 5, hy - 6, 4, 4, '#d89a20'); Rr(c, hx + 6, hy - 5, 2, 2, '#ff8a1c'); Pp(c, hx + 5, hy - 6, '#fff0a0');
  // mắt, mày, má, miệng
  Rr(c, hx + 2.5, hy - 0.4, 5, 1, '#3a1410'); Rr(c, hx + 3, hy + 0.6, 4, 3, '#f0a02c'); Rr(c, hx + 3, hy + 2.6, 4, 1, '#b8581c');
  Rr(c, hx + 6, hy + 0.6, 1, 2, '#2a1018'); Pp(c, hx + 3, hy + 0.6, '#ffffff'); Pp(c, hx + 5, hy + 1.6, '#fff0c0');
  Rr(c, hx + 3, hy - 2.4, 4, 1, '#6a2410');
  Pp(c, hx + 3, hy + 4.4, '#f0907c'); Pp(c, hx + 4, hy + 4.4, '#f0907c');
  Rr(c, hx + 5, hy + 6, 3, 1, '#a8503c'); Pp(c, hx + 8, hy + 5, '#a8503c');
}

function sideView(c, pose) {
  const P0 = SB[pose], b = P0.b, ln = P0.ln, sw = P0.sw;
  const SHO = 37 + b, HIP = 47 + b, HEAD = 26 + b, GROUND = 60;
  // --- áo choàng bay phía sau (dài ra khi chạy / lướt)
  const cx0 = CX - 4 + ln * 0.6;
  poly(c, [[cx0 + 1, SHO - 1], [CX + 1 + ln * 0.4, SHO - 1], [CX + 1, HIP + 4], [CX - 4 - sw * 1.7, HIP + 8], [CX - 10 - sw * 2.6, HIP + 5.5], [CX - 8.5 - sw * 1.6, HIP + 1], [CX - 6 - sw * 0.6, SHO + 6]], (x, y) => {
    const f = Math.sin(((x - CX) + (y - HIP) * 0.6 + sw) * 0.85) > 0.5;
    return PAL.red[Math.max(0, Math.min(3, (y > HIP + 3 ? 1 : 2) + (f ? -1 : 0) + (x > CX - 5 ? 0 : 0)))];
  });
  Pp(c, CX - 10 - sw * 2.6, HIP + 5, '#f6c848'); Rr(c, CX - 6 - sw * 2, HIP + 7, 4, 1, '#d89a20');
  // --- chân xa (tối), tay xa
  const hipY = HIP + 3;
  legSide(c, CX - 0.5, hipY, CX + P0.f[0], GROUND + P0.f[1], true);
  const SFx = CX - 1 + ln, SFy = SHO + 1, hF = [CX + P0.fh[0], HIP + 2 + P0.fh[1]];
  { const [ex, ey, hx, hy] = ik(SFx, SFy, hF[0], hF[1], 7.2, 7.2, 1);
    capsule(c, SFx, SFy, ex, ey, 2.4, 2.2, PAL.red, -0.7); capsule(c, ex, ey, hx, hy, 2.2, 2.0, PAL.steel, -0.75);
    ellipse(c, hx, hy + 1, 2.0, 2.0, PAL.glove, -0.5); }
  // --- chân gần
  legSide(c, CX + 0.8, hipY, CX + P0.n[0], GROUND + P0.n[1], false);
  // --- váy áo + giáp hông
  poly(c, [[CX - 6, HIP - 3], [CX + 6.5, HIP - 3], [CX + 8 + P0.n[0] * 0.25, HIP + 6], [CX - 7 + P0.f[0] * 0.2, HIP + 6]], (x, y) => pick(PAL.red, (x < CX ? 0.25 : -0.3) - (Math.abs(x - CX) % 4 === 1 ? 0.45 : 0) - (y - HIP) * 0.04));
  Rr(c, CX - 7 + (P0.f[0] * 0.2 | 0), HIP + 5, 15 + (P0.n[0] * 0.25 | 0), 1, '#f6c848');
  ellipse(c, CX + 1, HIP + 1, 3.4, 4.4, PAL.steel);
  // --- thân giáp (nhìn nghiêng): lưng sáng, ngực tối hơn
  poly(c, [[CX - 6 + ln, SHO - 1], [CX + 6.5 + ln, SHO - 1], [CX + 5.5, HIP - 2], [CX - 5.5, HIP - 2]], (x, y) => {
    const u = (x - CX) / 7, v = (y - SHO) / (HIP - SHO);
    return pick(PAL.steel, -u * 0.7 - v * 0.3 + (y < SHO + 2 ? 0.25 : 0));
  });
  poly(c, [[CX + 2.4 + ln, SHO + 1], [CX + 6.5 + ln, SHO + 1], [CX + 5.5, HIP - 3], [CX + 2, HIP - 3]], (x) => pick(PAL.red, x < CX + 4 ? 0.1 : -0.3));
  Rr(c, CX + 2 + ln * 0.5, SHO + 2, 1, HIP - SHO - 5, '#f6c848'); Rr(c, CX - 6 + ln, SHO, 13, 1, '#f6c848');
  // đai lưng + khóa
  Rr(c, CX - 6, HIP - 3, 12, 3, '#4e2a12'); Rr(c, CX - 6, HIP - 3, 12, 1, '#764220');
  Rr(c, CX + 2, HIP - 4, 4, 5, '#d89a20'); Rr(c, CX + 3, HIP - 3, 2, 3, '#ff8a1c'); Pp(c, CX + 3, HIP - 2, '#ffe070');
  // --- khăn quàng: cổ + đuôi khăn bay ra sau
  poly(c, [[CX - 6 + ln, SHO - 4], [CX + 6 + ln, SHO - 4], [CX + 7 + ln, SHO], [CX - 7 + ln, SHO]], (x, y) => pick(PAL.red, (y < SHO - 2 ? 0.45 : -0.1) + (x < CX ? 0.2 : -0.2)));
  poly(c, [[CX - 6 + ln, SHO - 3], [CX - 6 + ln, SHO + 1], [CX - 11 - sw * 2 + ln, SHO + 4 - sw * 0.4], [CX - 16 - sw * 2.4 + ln, SHO + 2 - sw * 0.4], [CX - 11 - sw * 2 + ln, SHO - 1]], (x, y) => pick(PAL.red, 0.1 - (y - SHO) * 0.08));
  // --- đầu
  Rr(c, CX - 1 + ln, SHO - 5, 4, 4, '#b8744c');
  headSide(c, CX + 1 + ln * 1.1, HEAD, sw);
  // --- tay cầm kiếm (gần camera, vẽ sau cùng)
  const S = [CX + 1 + ln, SHO + 1], hand = [CX + P0.h[0], P0.h[1]];
  const ex2 = ik(S[0], S[1], hand[0], hand[1], 7.2, 7.2, P0.eb);
  capsule(c, S[0], S[1], ex2[0], ex2[1], 2.6, 2.4, PAL.red);
  capsule(c, ex2[0], ex2[1], ex2[2], ex2[3], 2.4, 2.1, PAL.steel, -0.2);
  ellipse(c, S[0] - 0.5, SHO + 0.4, 4.6, 3.8, PAL.gold); ellipse(c, S[0] - 0.5, SHO + 0.4, 3.7, 2.9, PAL.steel, -0.2);
  Rr(c, S[0] - 3, SHO - 1, 4, 1, '#a4bae2'); Pp(c, S[0] + 1, SHO + 1, '#f6c848');
  const ang = (P0.a * Math.PI) / 180, len = SWORD_LEN;
  const meta = sword(c, ex2[2], ex2[3], ex2[2] + Math.sin(ang) * len, ex2[3] - Math.cos(ang) * len, pose === 'idle2' ? 1 : 0);
  ellipse(c, ex2[2], ex2[3], 2.7, 2.6, PAL.glove);
  return meta;
}

// ---------------------------------------------------------------- Lắp atlas
export const HERO_META = []; // HERO_META[hàng][cột] = { bx, by, tx, ty } toạ độ pixel (trong khung) của chuôi và mũi kiếm
export function makeHeroAtlas() {
  const cols = POSES.length, rows = DIRS.length;
  const [cvs, g] = cv(HFW * cols, HFH * rows);
  DIRS.forEach((dir, r) => {
    HERO_META[r] = [];
    POSES.forEach((pose, i) => {
      g.save(); g.translate(i * HFW, r * HFH + TOP); g.beginPath(); g.rect(0, -TOP, HFW, HFH); g.clip();
      const m = dir === 'side' ? sideView(g, pose) : frontView(g, pose, dir === 'back');
      g.restore();
      tintOutline(g, i * HFW, r * HFH, HFW, HFH, 0.34);
      HERO_META[r][i] = { bx: m.bx, by: m.by + TOP, tx: m.tx, ty: m.ty + TOP };
    });
  });
  return { tex: tex(cvs), cols, rows };
}
