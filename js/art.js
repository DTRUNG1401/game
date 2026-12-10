/* Toàn bộ pixel art và texture được vẽ bằng code lúc khởi động (không cần file ảnh). */
import * as THREE from '../lib/three.module.min.js';

export const PPU = 20; // số texel pixel-art trên 1 đơn vị thế giới

// ---------------------------------------------------------------- Tiện ích
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false;
  return [c, x];
}
export function tex(canvas, { smooth = false, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  return t;
}
const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
const P = (c, x, y, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, 1, 1); };
function line(c, x0, y0, x1, y1, col, th = 1) {
  x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    R(c, x0, y0, th, th, col);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
// Viền tối quanh các pixel có màu
function outline(c, x0, y0, w, h, col) {
  const img = c.getImageData(x0, y0, w, h), d = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 40;
  const edge = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
  }
  for (const [x, y] of edge) P(c, x0 + x, y0 + y, col);
}
// Khối tròn đổ bóng (sáng từ góc trên-trái)
function blob(c, cx, cy, rad, pal, r) {
  const x0 = Math.floor(cx - rad), x1 = Math.ceil(cx + rad), y0 = Math.floor(cy - rad), y1 = Math.ceil(cy + rad);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    if (d > rad) continue;
    const lit = (dx * 0.75 + dy) / rad; // -1 (sáng) .. 1 (tối)
    let col = pal.m;
    if (lit < -0.45) col = pal.l; else if (lit > 0.35) col = pal.d;
    if (lit > 0.72 || (d > rad - 1.2 && lit > 0.1)) col = pal.dd;
    if (r && r() < 0.06) col = lit < 0 ? pal.l : pal.d;
    P(c, x, y, col);
  }
}

// ---------------------------------------------------------------- Nhân vật Aric
export const FW = 40, FH = 44;
export const POSES = ['idle', 'idle2', 'walk0', 'walk1', 'walk2', 'walk3', 'slash0', 'slash', 'slash2', 'cast0', 'cast', 'dash'];
export const DIRS = ['side', 'front', 'back'];
const K = {
  skin: '#f6c89c', skinD: '#e0a074', hair: '#8a3416', hairL: '#c8662a', hairD: '#4a1a0c',
  band: '#e8402a', bandD: '#b81e14', steel: '#b4c2de', steelL: '#e2ecfa', steelD: '#7f93bf', steelDD: '#4a5a86',
  tunic: '#d4382a', tunicD: '#9a1e1a', belt: '#6a3c1a', gold: '#f0bc3a', goldD: '#c8861a',
  pants: '#3a4a8a', pantsD: '#262f62', boot: '#6a3a1c', bootD: '#3a2010', glove: '#8a4a22',
  fire: '#ff8a2a', fireL: '#ffd35a', blade: '#fff0dc', bladeD: '#ffae74', eye: '#241526',
};

function sword(c, x0, y0, x1, y1) {
  // Kiếm: chuôi quấn da + đốc tròn, chắn kiếm vàng, thân kiếm có rãnh và mũi nhọn, lửa âm ỉ dọc lưỡi
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
  const at = (t, o = 0) => [x0 + ux * t + nx * o, y0 + uy * t + ny * o];
  const pt = (t, o, col) => { const [px, py] = at(t, o); P(c, px, py, col); };
  // chuôi + đốc
  line(c, ...at(-5), ...at(0), K.belt, 2);
  for (let t = -4; t < 0; t += 2) { pt(t, 1, K.bootD); pt(t, -1, K.glove); }
  const [qx, qy] = at(-6); R(c, qx - 1, qy - 1, 3, 3, K.gold); P(c, qx, qy, K.fire); P(c, qx - 1, qy - 1, K.fireL);
  // chắn kiếm
  line(c, ...at(1, -4), ...at(1, 4), K.gold, 2);
  pt(1, -5, K.goldD); pt(1, 5, K.goldD); pt(0, -4, K.fireL); pt(1, 0, K.fire);
  // thân kiếm
  const bl = l - 2, body = bl * 0.86;
  line(c, ...at(3, 0), ...at(3 + body, 0), K.steel, 3);          // thân
  line(c, ...at(3, -1), ...at(3 + body, -1), '#ffffff', 1);        // mép sáng
  line(c, ...at(3, 1), ...at(3 + body, 1), K.steelD, 1);           // mép tối
  line(c, ...at(5, 0), ...at(2 + body * 0.9, 0), '#9fb0d0', 1);   // rãnh giữa
  line(c, ...at(3 + body, 0), ...at(l + 1, 0), '#ffffff', 2);      // mũi nhọn
  pt(l + 2, 0, '#fff4c2');
  // lửa âm ỉ dọc lưỡi
  for (let t = 6; t < bl; t += 4) { pt(t, 2, K.fire); if ((t / 4) % 2) pt(t + 1, 2, K.fireL); }
}

function drawSide(c, pose) {
  const swing = { idle: 0, idle2: 0, walk0: 3, walk1: 1, walk2: -3, walk3: -1, slash0: -2, slash: 3, slash2: 4, cast0: 0, cast: 0, dash: 6 }[pose];
  const bob = { idle2: 1, walk1: -1, walk3: -1, slash0: 1, slash2: 1, cast0: 1 }[pose] || 0;
  const lean = pose === 'dash' ? 2 : pose === 'slash2' ? 2 : pose === 'slash0' ? -1 : 0;
  const t = { walk0: 0, walk1: 1, walk2: 2, walk3: 1, idle2: 1 }[pose] || 0;
  const liftF = pose === 'walk1' ? 2 : 0, liftB = pose === 'walk3' ? 2 : 0;
  // Khăn đỏ bay phía sau
  const sw = pose === 'dash' ? 4 : t;
  line(c, 16 + lean, 18 + bob, 9 + lean - sw, 21 + bob + sw, K.tunic, 3);
  line(c, 9 + lean - sw, 21 + bob + sw, 5 + lean - sw * 1.5, 25 + bob + sw, K.tunicD, 2);
  // Tóc đuôi ngựa
  line(c, 18 + lean, 8 + bob, 12 + lean - sw, 12 + bob + 1, K.hair, 3);
  line(c, 12 + lean - sw, 13 + bob, 10 + lean - sw * 1.4, 17 + bob + sw, K.hairD, 2);
  // Chân sau
  const leg = (hipX, sh, lift, back) => {
    for (let y = 31; y < 39 - lift; y++) {
      const lx = Math.round(hipX + (sh * (y - 31)) / 8);
      R(c, lx, y, 4, 1, back ? K.pantsD : K.pants);
      P(c, lx + 3, y, K.pantsD);
    }
    const bx = Math.round(hipX + sh);
    R(c, bx, 39 - lift, 6, 2, K.boot); R(c, bx, 41 - lift, 6, 1, K.bootD);
    P(c, bx + 1, 39 - lift, '#7a5230');
    R(c, bx, 38 - lift, 4, 1, K.steelD); P(c, bx + 1, 38 - lift, K.steelL); // ống giày kim loại
  };
  leg(17, -swing, (swing < 0 ? 1 : 0) + liftB, true);
  // Thân: váy tunic + giáp
  R(c, 15 + lean, 29 + bob, 11, 5, K.tunic); R(c, 15 + lean, 33 + bob, 11, 1, K.tunicD);
  R(c, 22 + lean, 29 + bob, 3, 5, K.tunicD);
  R(c, 16 + lean, 19 + bob, 10, 10, K.steel);
  R(c, 16 + lean, 19 + bob, 2, 9, K.steelL); R(c, 23 + lean, 19 + bob, 3, 10, K.steelD);
  R(c, 16 + lean, 27 + bob, 10, 1, K.steelDD);
  R(c, 19 + lean, 22 + bob, 2, 3, K.fire); P(c, 19 + lean, 22 + bob, '#fff1a8'); P(c, 20 + lean, 24 + bob, '#ff4a1a');
  R(c, 16 + lean, 28 + bob, 10, 2, K.belt); R(c, 20 + lean, 28 + bob, 2, 2, K.gold);
  // Chân trước
  leg(21, swing, (swing > 0 ? 1 : 0) + liftF, false);
  // Khăn quanh cổ
  R(c, 17 + lean, 17 + bob, 9, 3, K.tunic); R(c, 17 + lean, 19 + bob, 9, 1, K.tunicD);
  // Đầu
  R(c, 19 + lean, 7 + bob, 8, 10, K.skin); R(c, 19 + lean, 15 + bob, 8, 2, K.skinD);
  R(c, 20 + lean, 11 + bob, 2, 2, K.skinD); // tai
  R(c, 24 + lean, 11 + bob, 2, 2, K.eye); P(c, 24 + lean, 11 + bob, '#ffffff');
  P(c, 24 + lean, 10 + bob, K.hairD); P(c, 25 + lean, 10 + bob, K.hairD);
  P(c, 27 + lean, 12 + bob, K.skin); P(c, 25 + lean, 14 + bob, K.bandD);
  R(c, 17 + lean, 4 + bob, 11, 5, K.hair); R(c, 18 + lean, 4 + bob, 6, 1, K.hairL); R(c, 17 + lean, 5 + bob, 3, 8, K.hair);
  // tóc mái nhọn
  P(c, 28 + lean, 6 + bob, K.hair); P(c, 28 + lean, 7 + bob, K.hair); P(c, 27 + lean, 8 + bob, K.hair);
  P(c, 26 + lean, 9 + bob, K.hair); P(c, 22 + lean, 9 + bob, K.hair);
  R(c, 17 + lean, 8 + bob, 11, 2, K.band); R(c, 17 + lean, 9 + bob, 11, 1, K.bandD);
  line(c, 17 + lean, 8 + bob, 11 + lean - sw, 10 + bob + sw, K.band, 2);
  // Vai giáp
  R(c, 18 + lean, 18 + bob, 6, 4, K.steelL); R(c, 18 + lean, 21 + bob, 6, 1, K.steelD);
  // Tay cầm kiếm + kiếm
  if (pose === 'slash') {
    R(c, 22 + lean, 20, 6, 3, K.tunic); R(c, 27, 20, 3, 3, K.glove);
    sword(c, 29, 21, 39, 17);
  } else if (pose === 'cast') {
    R(c, 22 + lean, 12, 3, 9, K.tunic); R(c, 22 + lean, 10, 3, 3, K.glove);
    sword(c, 23, 11, 23, 0);
  } else if (pose === 'dash') {
    R(c, 17 + lean, 22, 6, 3, K.tunic); R(c, 14 + lean, 24, 4, 3, K.glove);
    sword(c, 15, 26, 2, 33);
  } else if (pose === 'slash0') {
    R(c, 21 + lean, 14, 3, 8, K.tunic); R(c, 21 + lean, 12, 4, 3, K.glove);
    sword(c, 23, 13, 12, 2);
  } else if (pose === 'slash2') {
    R(c, 22 + lean, 22, 6, 3, K.tunic); R(c, 27 + lean, 23, 3, 3, K.glove);
    sword(c, 29, 25, 39, 33);
  } else if (pose === 'cast0') {
    R(c, 21 + lean, 20, 5, 3, K.tunic); R(c, 25 + lean, 19, 3, 3, K.glove);
    sword(c, 27, 20, 36, 13);
  } else {
    const ab = { walk0: 1, walk1: 0, walk2: -1, walk3: 0, idle2: 1 }[pose] || 0;
    R(c, 21 + lean, 21 + bob, 4, 5, K.tunic); R(c, 22 + lean, 25 + bob + ab, 4, 3, K.glove);
    R(c, 21 + lean, 25 + bob + ab, 5, 1, K.steelD); // giáp tay
    sword(c, 25, 26 + bob + ab, 33, 14 + bob + ab);
  }
}

function drawFront(c, pose, back) {
  const swing = { walk0: 1, walk2: -1 }[pose] || 0;
  const bob = { idle2: 1, walk1: -1, walk3: -1, slash0: 1, slash2: 1, cast0: 1 }[pose] || 0;
  const crouch = pose === 'dash' ? 2 : 0;
  const apart = pose === 'dash' ? 3 : pose === 'slash' ? 2 : 0;
  // Chân
  const legs = [[15 - apart, (swing === 1 ? 1 : 0) + (pose === 'walk1' ? 2 : 0)], [21 + apart, (swing === -1 ? 1 : 0) + (pose === 'walk3' ? 2 : 0)]];
  for (const [lx, lift] of legs) {
    R(c, lx, 31 + crouch, 4, 8 - lift - crouch, K.pants);
    R(c, lx + 3, 31 + crouch, 1, 8 - lift - crouch, K.pantsD);
    R(c, lx - 1, 39 - lift, 6, 2, K.boot); R(c, lx - 1, 41 - lift, 6, 1, K.bootD); P(c, lx, 39 - lift, '#7a5230');
    R(c, lx - 1, 38 - lift, 6, 1, K.steelD); P(c, lx, 38 - lift, K.steelL); // ống giày kim loại
  }
  const b = bob + crouch;
  // Váy + thân giáp
  R(c, 14, 29 + b, 12, 5, K.tunic); R(c, 14, 33 + b, 12, 1, K.tunicD); R(c, 22, 29 + b, 4, 5, K.tunicD);
  R(c, 15, 19 + b, 10, 10, K.steel); R(c, 15, 19 + b, 2, 9, K.steelL); R(c, 23, 19 + b, 2, 10, K.steelD);
  R(c, 15, 27 + b, 10, 1, K.steelDD);
  if (!back) {
    R(c, 19, 21 + b, 2, 4, K.fire); P(c, 19, 21 + b, '#fff1a8'); P(c, 20, 24 + b, '#ff4a1a'); P(c, 19, 20 + b, K.fireL);
  } else {
    R(c, 15, 19 + b, 10, 10, K.steelD); R(c, 15, 19 + b, 2, 9, K.steel);
    line(c, 24, 18 + b, 16, 29 + b, K.belt, 2); P(c, 16, 29 + b, K.gold); // dây đeo kiếm
    line(c, 26, 12 + b, 17, 28 + b, K.bootD, 3); line(c, 26, 12 + b, 17, 28 + b, K.boot, 1); // vỏ kiếm
    R(c, 27, 10 + b, 2, 3, K.gold);
  }
  R(c, 15, 28 + b, 10, 2, K.belt); R(c, 19, 28 + b, 2, 2, K.gold);
  // Cổ + khăn
  R(c, 14, 17 + b, 12, 3, K.tunic); R(c, 14, 19 + b, 12, 1, K.tunicD);
  if (back) { R(c, 17, 20 + b, 4, 8 + (pose === 'walk1' ? 1 : 0), K.tunic); R(c, 17, 26 + b, 4, 2, K.tunicD); }
  // Đầu
  if (!back) {
    R(c, 15, 7 + b, 10, 10, K.skin); R(c, 15, 15 + b, 10, 2, K.skinD);
    R(c, 14, 11 + b, 1, 3, K.skinD); R(c, 25, 11 + b, 1, 3, K.skinD);
    R(c, 17, 11 + b, 2, 2, K.eye); R(c, 22, 11 + b, 2, 2, K.eye); P(c, 17, 11 + b, '#fff'); P(c, 22, 11 + b, '#fff');
    R(c, 17, 10 + b, 3, 1, K.hairD); R(c, 21, 10 + b, 3, 1, K.hairD);
    R(c, 19, 14 + b, 2, 1, K.bandD);
    R(c, 14, 4 + b, 12, 4, K.hair); R(c, 15, 4 + b, 6, 1, K.hairL);
    R(c, 14, 7 + b, 3, 4, K.hair); R(c, 23, 7 + b, 3, 4, K.hair); // tóc mái
    P(c, 19, 8 + b, K.hair); P(c, 20, 9 + b, K.hair); P(c, 21, 8 + b, K.hair);
    R(c, 14, 7 + b, 12, 1, K.band); R(c, 14, 8 + b, 12, 1, K.bandD);
  } else {
    R(c, 14, 4 + b, 12, 13, K.hair); R(c, 15, 4 + b, 6, 2, K.hairL); R(c, 14, 14 + b, 12, 3, K.hairD);
    R(c, 14, 8 + b, 12, 2, K.band);
    line(c, 24, 9 + b, 27, 15 + b, K.band, 2);
    line(c, 21, 17 + b, 21, 22 + b + (pose === 'walk0' ? 1 : 0), K.hair, 3); // đuôi ngựa
  }
  // Vai
  R(c, 11, 18 + b, 5, 4, K.steelL); R(c, 11, 21 + b, 5, 1, K.steelD);
  R(c, 24, 18 + b, 5, 4, K.steel); R(c, 24, 21 + b, 5, 1, K.steelDD);
  // Tay
  const swL = swing === 1 ? -1 : swing === -1 ? 1 : 0;
  R(c, 11, 22 + b, 3, 4 + swL, K.tunic); R(c, 11, 26 + b + swL, 3, 3, K.glove);
  if (pose === 'slash0') {
    R(c, 26, 12, 3, 10, K.tunic); R(c, 26, 10, 4, 3, K.glove);
    sword(c, 28, 11, 33, 0);
  } else if (pose === 'slash2') {
    R(c, 26, 23, 5, 4, K.tunic); R(c, 29, 26, 4, 3, K.glove);
    sword(c, 31, 28, 38, 36);
  } else if (pose === 'cast0') {
    R(c, 26, 18, 5, 4, K.tunic); R(c, 29, 17, 3, 3, K.glove);
    sword(c, 31, 18, 36, 11);
  } else if (pose === 'slash') {
    R(c, 26, 21 + b, 7, 3, K.tunic); R(c, 32, 21 + b, 3, 3, K.glove);
    sword(c, 34, 22, 39, 18);
  } else if (pose === 'cast') {
    R(c, 26, 11, 3, 11, K.tunic); R(c, 26, 9, 3, 3, K.glove);
    sword(c, 27, 10, 27, 0);
  } else {
    R(c, 26, 22 + b, 3, 4 - swL, K.tunic); R(c, 26, 26 + b - swL, 3, 3, K.glove); R(c, 26, 25 + b - swL, 3, 1, K.steelD);
    if (!back) { // chuôi kiếm trên vai
      R(c, 27, 9 + b, 2, 3, K.gold); R(c, 26, 12 + b, 4, 1, K.gold); R(c, 27, 13 + b, 2, 3, K.belt);
    }
  }
}

export function makeHeroAtlas() {
  const cols = POSES.length, rows = DIRS.length;
  const [c, x] = cv(FW * cols, FH * rows);
  DIRS.forEach((dir, r) => POSES.forEach((pose, i) => {
    x.save(); x.translate(i * FW, r * FH + 1); x.beginPath(); x.rect(0, -1, FW, FH); x.clip();
    if (dir === 'side') drawSide(x, pose); else drawFront(x, pose, dir === 'back');
    x.restore();
    outline(x, i * FW, r * FH, FW, FH, '#1a1220');
  }));
  return { tex: tex(c), cols, rows };
}

// ---------------------------------------------------------------- Cây, bụi, cỏ hoa
export function makeTree(kind, seed) {
  const W = 64, H = 96, [c, x] = cv(W, H), r = rng(seed);
  const pal = [
    { l: '#e2f25a', m: '#9ccd3e', d: '#559f36', dd: '#2f6f32' },   // xanh chanh vàng (ánh nắng)
    { l: '#a4d85e', m: '#55a647', d: '#2f7a3a', dd: '#1c5030' },   // xanh đậm
    { l: '#7fc66a', m: '#3f9a4e', d: '#25683c', dd: '#16452d' },   // thông
  ][kind];
  // Thân cây
  const trunk = (cx, top, w0) => {
    for (let y = top; y < H; y++) {
      const t = (y - top) / (H - top);
      const w = w0 + Math.round(t * t * 8);
      for (let xx = cx - Math.floor(w / 2); xx < cx + Math.ceil(w / 2); xx++) {
        const u = (xx - (cx - w / 2)) / w;
        P(x, xx, y, u < 0.3 ? '#9a6e3e' : u > 0.7 ? '#4a2f1a' : '#70492a');
        if (r() < 0.07) P(x, xx, y, '#3a2414');
      }
    }
  };
  if (kind < 2) {
    trunk(32, 52, 9);
    line(x, 31, 66, 22, 54, '#5e3d22', 3); line(x, 34, 62, 43, 52, '#5e3d22', 3);
    const blobs = kind === 0
      ? [[31, 46, 13], [16, 38, 12], [47, 37, 13], [32, 28, 18], [20, 22, 11], [44, 20, 11], [33, 12, 9]]
      : [[31, 45, 13], [17, 36, 11], [47, 36, 12], [31, 26, 16], [22, 14, 10], [42, 15, 10]];
    blobs.forEach(([bx, by, br]) => blob(x, bx, by, br, pal, r));
    // đốm lá nhỏ
    const img = x.getImageData(0, 0, W, H).data;
    for (let i = 0; i < 160; i++) {
      const px = (r() * W) | 0, py = (r() * 56) | 0;
      if (img[(py * W + px) * 4 + 3] < 200) continue;
      const lit = (px + py) / 100;
      const col = lit < 0.7 ? pal.l : lit > 1.0 ? pal.dd : pal.d;
      R(x, px, py, 2, 1, col);
    }
    // bóng dưới tán lên thân
    x.fillStyle = 'rgba(20,40,20,0.35)'; x.fillRect(26, 52, 14, 5);
  } else {
    trunk(32, 74, 7);
    const tiers = [[8, 80, 54], [18, 66, 44], [27, 52, 34], [38, 40, 24], [48, 26, 14]];
    for (const [top, , w] of tiers) {
      const bot = top + 26;
      for (let y = top; y < bot; y++) {
        const t = (y - top) / (bot - top), half = Math.round((w / 2) * (0.15 + 0.85 * t));
        for (let xx = 32 - half; xx <= 32 + half; xx++) {
          const u = (xx - (32 - half)) / Math.max(1, 2 * half);
          let col = u < 0.3 ? pal.l : u > 0.75 ? pal.d : pal.m;
          if (y > bot - 3) col = pal.dd;
          if (r() < 0.08) col = u < 0.5 ? pal.l : pal.d;
          P(x, xx, y, col);
        }
      }
    }
  }
  return tex(c);
}

export function makeBush(seed, flower) {
  const [c, x] = cv(32, 22), r = rng(seed);
  const pal = { l: '#b7e060', m: '#6bb446', d: '#3b8a3a', dd: '#22583a' };
  blob(x, 10, 13, 8, pal, r); blob(x, 22, 13, 8, pal, r); blob(x, 16, 9, 9, pal, r);
  if (flower) for (let i = 0; i < 7; i++) {
    const px = 6 + ((r() * 20) | 0), py = 5 + ((r() * 11) | 0);
    P(x, px, py, flower); P(x, px + 1, py, flower); P(x, px, py + 1, '#fff6c0');
  }
  return tex(c);
}

export function makeTuft(seed, hue) {
  const [c, x] = cv(14, 12), r = rng(seed);
  const cols = hue === 1 ? ['#e0ef6a', '#9ccd3e', '#5ba53a'] : ['#b9dc5a', '#7cba40', '#3f8f38'];
  for (let i = 0; i < 6; i++) {
    const bx = 2 + i * 2 + ((r() * 2) | 0), h = 5 + ((r() * 6) | 0), lean = ((r() * 3) | 0) - 1;
    for (let y = 0; y < h; y++) P(x, bx + Math.round((lean * y) / h), 11 - y, cols[y > h * 0.6 ? 0 : i % 2 ? 1 : 2]);
  }
  return tex(c);
}

export function makeFlower(petal, center = '#fff3a0') {
  const [c, x] = cv(8, 12);
  line(x, 4, 11, 4, 6, '#4b9a3a', 1); P(x, 3, 9, '#4b9a3a'); P(x, 5, 8, '#4b9a3a');
  P(x, 4, 5, center); P(x, 3, 5, petal); P(x, 5, 5, petal); P(x, 4, 4, petal); P(x, 4, 6, petal);
  P(x, 3, 4, petal); P(x, 5, 4, petal);
  return tex(c);
}

export function makeMushroom() {
  const [c, x] = cv(12, 10);
  R(x, 5, 5, 2, 4, '#efe3c8'); R(x, 2, 2, 8, 4, '#d8402e'); R(x, 3, 1, 6, 1, '#d8402e');
  P(x, 4, 3, '#fff'); P(x, 7, 2, '#fff'); P(x, 8, 4, '#fff'); R(x, 2, 5, 8, 1, '#9a2a20');
  return tex(c);
}

export function makeFern(seed) {
  const [c, x] = cv(26, 16), r = rng(seed);
  for (let k = 0; k < 7; k++) {
    const ang = -Math.PI * (0.1 + (k / 6) * 0.8), len = 8 + r() * 5;
    for (let t = 0; t < len; t++) {
      const px = 13 + Math.cos(ang) * t, py = 15 + Math.sin(ang) * t + t * t * 0.03;
      P(x, px, py, t > len * 0.7 ? '#c6e266' : k % 2 ? '#6bb446' : '#3f8f38');
    }
  }
  return tex(c);
}

// ---------------------------------------------------------------- Vật dụng
export function makeDummy() {
  const [c, x] = cv(32, 44);
  R(x, 14, 20, 4, 24, '#7b5230'); R(x, 14, 20, 1, 24, '#a07040'); R(x, 17, 20, 1, 24, '#4e3018');
  R(x, 4, 24, 24, 4, '#8a5e36'); R(x, 4, 24, 24, 1, '#b08050'); R(x, 4, 27, 24, 1, '#5a3a1c');
  R(x, 9, 6, 14, 14, '#d9b878'); R(x, 9, 6, 3, 14, '#ecd196'); R(x, 20, 6, 3, 14, '#b4965a');
  R(x, 9, 18, 14, 2, '#8a6c3a');
  R(x, 11, 3, 10, 4, '#d9b878'); R(x, 12, 2, 8, 2, '#ecd196');
  for (const [ex, ey] of [[12, 10], [19, 10]]) { line(x, ex, ey, ex + 2, ey + 2, '#3a2412', 1); line(x, ex + 2, ey, ex, ey + 2, '#3a2412', 1); }
  line(x, 13, 15, 19, 15, '#3a2412', 1);
  R(x, 9, 14, 14, 2, '#c8372d'); R(x, 9, 15, 14, 1, '#8e251d');
  R(x, 3, 22, 4, 6, '#d9b878'); R(x, 25, 22, 4, 6, '#d9b878');
  for (let i = 0; i < 10; i++) { P(x, 3 + ((i * 7) % 26), 21 + (i % 3), '#ecd196'); }
  R(x, 8, 41, 16, 3, '#6a4a2a'); R(x, 8, 41, 16, 1, '#8a6a3c');
  outline(x, 0, 0, 32, 44, '#1a1220');
  return tex(c);
}

export function makeLantern() {
  const [c, x] = cv(16, 36);
  R(x, 7, 8, 2, 28, '#5a3a1c'); R(x, 7, 8, 1, 28, '#7a5230');
  R(x, 7, 6, 8, 2, '#5a3a1c'); R(x, 12, 6, 2, 5, '#5a3a1c');
  R(x, 10, 11, 6, 9, '#3a2a1c');
  R(x, 11, 12, 4, 7, '#ffcc55'); R(x, 12, 13, 2, 4, '#fff2b0');
  R(x, 10, 10, 6, 1, '#3a2a1c'); R(x, 10, 20, 6, 1, '#3a2a1c');
  R(x, 5, 34, 6, 2, '#4a2f1a');
  outline(x, 0, 0, 16, 36, '#1a1220');
  return tex(c);
}

export function makeTripod() {
  const [c, x] = cv(36, 40);
  line(x, 4, 39, 17, 8, '#5a3a1c', 2); line(x, 31, 39, 18, 8, '#5a3a1c', 2); line(x, 18, 39, 18, 8, '#6e4a28', 2);
  line(x, 18, 8, 18, 14, '#222', 1);
  blob(x, 18, 22, 8, { l: '#6a6a78', m: '#3a3a46', d: '#22222c', dd: '#14141c' });
  R(x, 11, 14, 14, 2, '#14141c'); R(x, 12, 14, 12, 1, '#9a6a3a');
  outline(x, 0, 0, 36, 40, '#1a1220');
  return tex(c);
}

export function makeFlame(frame) {
  const [c, x] = cv(24, 34), r = rng(900 + frame * 17);
  const layers = [['#e2381c', 1, 1], ['#ff7a1c', 0.74, 0.86], ['#ffc23a', 0.5, 0.66], ['#fff4b8', 0.26, 0.42]];
  for (const [col, wS, hS] of layers) {
    const h = 32 * hS;
    for (let i = 0; i < h; i++) {
      const t = i / h, y = 33 - i;
      const half = Math.max(0.5, 9 * wS * Math.sin(Math.PI * Math.pow(Math.min(1, 0.12 + t * 0.9), 0.75)) * (1 - t * 0.6));
      const sway = Math.sin(frame * 1.7 + t * 4) * 2.2 * t + (r() - 0.5) * 0.8;
      R(x, Math.round(12 + sway - half), y, Math.max(1, Math.round(half * 2)), 1, col);
    }
  }
  return tex(c);
}

export function makeBarrelRing() { // họa tiết gỗ tròn cho khúc củi
  const [c, x] = cv(32, 32);
  R(x, 0, 0, 32, 32, '#8a5a30');
  for (let i = 15; i > 0; i -= 3) { x.strokeStyle = i % 6 ? '#a87444' : '#6a4222'; x.lineWidth = 1; x.beginPath(); x.arc(16, 16, i, 0, 7); x.stroke(); }
  return tex(c);
}
export function makeBark() {
  const [c, x] = cv(32, 32), r = rng(5);
  R(x, 0, 0, 32, 32, '#6e4a2a');
  for (let i = 0; i < 50; i++) { const px = (r() * 32) | 0; R(x, px, (r() * 28) | 0, 1, 3 + ((r() * 8) | 0), r() < 0.5 ? '#4e321c' : '#8c6238'); }
  return tex(c, { repeat: true });
}
export function makeStone(seed, base = ['#9aa1a8', '#7a828a', '#bcc3c8']) {
  const [c, x] = cv(32, 32), r = rng(seed);
  R(x, 0, 0, 32, 32, base[1]);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 4 : 0;
    for (let sx = -8 + off; sx < 32; sx += 12) {
      R(x, sx + 1, row * 8 + 1, 10, 6, base[0]); R(x, sx + 1, row * 8 + 1, 10, 1, base[2]);
      if (r() < 0.5) R(x, sx + 3 + ((r() * 4) | 0), row * 8 + 3, 2, 1, '#6b8a4a'); // rêu
    }
  }
  return tex(c, { repeat: true });
}
export function makeCliff() {
  const [c, x] = cv(64, 64), r = rng(77);
  const strata = ['#7a6040', '#6a5236', '#8a6c48', '#5a4630'];
  for (let y = 0; y < 64; y += 8) {
    R(x, 0, y, 64, 8, strata[(y / 8) % 4]);
    for (let i = 0; i < 16; i++) P(x, (r() * 64) | 0, y + ((r() * 8) | 0), r() < 0.5 ? '#a08258' : '#3e301e');
  }
  for (let i = 0; i < 70; i++) { const px = (r() * 64) | 0; R(x, px, 0, 1, 2 + ((r() * 5) | 0), '#4a8a38'); } // rêu/cỏ trên mép
  R(x, 0, 0, 64, 2, '#5aa23c');
  return tex(c, { repeat: true });
}
export function makeLeafDapple() {
  const [c, x] = cv(256, 256), r = rng(33);
  x.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const px = r() * 256, py = r() * 256, rad = 10 + r() * 26;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rad);
      g.addColorStop(0, 'rgba(10,40,30,0.55)'); g.addColorStop(1, 'rgba(10,40,30,0)');
      x.fillStyle = g; x.fillRect(px + ox - rad, py + oy - rad, rad * 2, rad * 2);
    }
  }
  return tex(c, { smooth: true, repeat: true });
}

// ---------------------------------------------------------------- Hiệu ứng ánh sáng
export function makeGlow(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const [c, x] = cv(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return tex(c, { smooth: true });
}
export function makeShadow() {
  const [c, x] = cv(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(10,20,10,0.55)'); g.addColorStop(0.6, 'rgba(10,20,10,0.35)'); g.addColorStop(1, 'rgba(10,20,10,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return tex(c, { smooth: true });
}
export function makeRay() {
  const [c, x] = cv(32, 128);
  const g = x.createLinearGradient(0, 0, 32, 0);
  g.addColorStop(0, 'rgba(255,230,160,0)'); g.addColorStop(0.5, 'rgba(255,230,160,1)'); g.addColorStop(1, 'rgba(255,230,160,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 128);
  x.globalCompositeOperation = 'destination-in';
  const v = x.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = v; x.fillRect(0, 0, 32, 128);
  return tex(c, { smooth: true });
}
export function makeCrescent() {
  const [c, x] = cv(128, 128);
  // Vầng trăng khuyết: hai cung tròn lệch tâm
  x.save();
  x.beginPath(); x.arc(70, 64, 58, -1.15, 1.15); x.arc(40, 64, 66, 1.0, -1.0, true); x.closePath();
  const g = x.createLinearGradient(10, 0, 120, 0);
  g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.5, 'rgba(255,190,90,0.95)'); g.addColorStop(1, 'rgba(255,255,230,1)');
  x.fillStyle = g; x.fill();
  x.restore();
  x.globalCompositeOperation = 'lighter';
  x.beginPath(); x.arc(70, 64, 56, -1.1, 1.1); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.stroke();
  return tex(c, { smooth: true });
}
export function makeRing() {
  const [c, x] = cv(128, 128);
  const g = x.createRadialGradient(64, 64, 34, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.9)'); g.addColorStop(0.8, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return tex(c, { smooth: true });
}
export function makeRune() {
  const [c, x] = cv(256, 256);
  x.translate(128, 128);
  x.strokeStyle = '#fff'; x.lineWidth = 3;
  for (const rad of [120, 108, 70]) { x.beginPath(); x.arc(0, 0, rad, 0, 7); x.stroke(); }
  x.lineWidth = 2;
  for (let k = 0; k < 2; k++) { // sao 6 cánh
    x.beginPath();
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + k * Math.PI / 3 - Math.PI / 2; x.lineTo(Math.cos(a) * 108, Math.sin(a) * 108); }
    x.closePath(); x.stroke();
  }
  for (let i = 0; i < 24; i++) { // vạch chữ cổ
    const a = (i / 24) * Math.PI * 2;
    x.save(); x.rotate(a); x.translate(0, -114); x.fillStyle = '#fff'; x.fillRect(-2, -5, 4, 10 + (i % 3) * 3); x.restore();
  }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 70);
  g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
  return tex(c, { smooth: true });
}
export function makePillar() {
  const [c, x] = cv(32, 128), r = rng(9);
  for (let y = 0; y < 128; y++) {
    const t = y / 127, half = 15 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
    const g = x.createLinearGradient(16 - half, 0, 16 + half, 0);
    g.addColorStop(0, 'rgba(255,60,20,0)'); g.addColorStop(0.3, 'rgba(255,140,40,0.9)'); g.addColorStop(0.5, 'rgba(255,240,170,1)'); g.addColorStop(0.7, 'rgba(255,140,40,0.9)'); g.addColorStop(1, 'rgba(255,60,20,0)');
    x.fillStyle = g; x.globalAlpha = Math.max(0, 1 - Math.pow(t, 2.2)); x.fillRect(16 - half, y, half * 2, 1);
  }
  x.globalAlpha = 1;
  return tex(c, { smooth: true });
}
export function makeFireball() {
  const [c, x] = cv(32, 32);
  const rings = [[14, '#e2381c'], [11, '#ff7a1c'], [8, '#ffc23a'], [4, '#fff4b8']];
  for (const [rad, col] of rings) { x.fillStyle = col; x.beginPath(); x.arc(16, 16, rad, 0, 7); x.fill(); }
  return tex(c);
}

// ---------------------------------------------------------------- Biểu tượng kỹ năng (dataURL)
export function makeSkillIcons() {
  const mk = (draw) => { const [c, x] = cv(24, 24); draw(x); return c.toDataURL(); };
  return [
    mk((x) => { // Chém trăng khuyết
      line(x, 5, 19, 19, 4, '#9db0cc', 3); line(x, 5, 18, 19, 3, '#fff', 1);
      x.strokeStyle = '#ffb347'; x.lineWidth = 2; x.beginPath(); x.arc(14, 14, 9, 3.6, 5.5); x.stroke();
      R(x, 3, 19, 4, 3, '#f3c43e');
    }),
    mk((x) => { // Cầu lửa
      line(x, 2, 20, 10, 12, 'rgba(255,120,40,0.6)', 3);
      for (const [r, col] of [[8, '#e2381c'], [6, '#ff7a1c'], [4, '#ffc23a'], [2, '#fff4b8']]) { x.fillStyle = col; x.beginPath(); x.arc(15, 10, r, 0, 7); x.fill(); }
    }),
    mk((x) => { // Lướt gió
      for (const [y, w] of [[6, 12], [11, 17], [16, 12]]) { R(x, 22 - w, y, w, 2, '#bfe9ff'); R(x, 22 - w, y, 3, 2, '#5ab4ff'); }
      line(x, 14, 4, 20, 11, '#fff', 2); line(x, 20, 11, 14, 19, '#fff', 2);
    }),
    mk((x) => { // Phượng hoàng
      x.fillStyle = '#ff7a1c'; x.beginPath(); x.moveTo(12, 3); x.lineTo(15, 10); x.lineTo(22, 8); x.lineTo(16, 14); x.lineTo(19, 21); x.lineTo(12, 17); x.lineTo(5, 21); x.lineTo(8, 14); x.lineTo(2, 8); x.lineTo(9, 10); x.closePath(); x.fill();
      x.fillStyle = '#ffd23a'; x.beginPath(); x.moveTo(12, 8); x.lineTo(14, 13); x.lineTo(12, 17); x.lineTo(10, 13); x.closePath(); x.fill();
    }),
  ];
}

// ---------------------------------------------------------------- Làng: nhà, giếng, hàng rào, đồ vật
export function makeHouse(roof = '#b8452f', seed = 1) {
  const W = 84, H = 76, [c, x] = cv(W, H), r = rng(seed);
  const rf = { l: '#e0795a', m: roof, d: '#7e2a1e' };
  const wall = { l: '#ecd7a6', m: '#d3b57e', d: '#a98659' };
  // nền đá
  R(x, 12, 56, 60, 6, '#8b8f94'); for (let i = 0; i < 14; i++) R(x, 12 + i * 4 + (r() * 2 | 0), 57 + (i % 2) * 3, 3, 2, i % 3 ? '#a4a8ad' : '#6f7479');
  // tường ván gỗ
  R(x, 13, 28, 58, 28, wall.m); R(x, 13, 28, 6, 28, wall.l); R(x, 65, 28, 6, 28, wall.d);
  for (let yy = 30; yy < 56; yy += 4) R(x, 13, yy, 58, 1, wall.d);
  for (let i = 0; i < 40; i++) P(x, 14 + (r() * 56 | 0), 29 + (r() * 26 | 0), r() < 0.5 ? wall.l : wall.d);
  // khung gỗ
  R(x, 12, 26, 2, 32, '#5a3a20'); R(x, 70, 26, 2, 32, '#5a3a20'); R(x, 12, 54, 60, 2, '#5a3a20');
  // cửa
  R(x, 36, 36, 14, 20, '#3d2514'); R(x, 37, 37, 12, 19, '#7a4b28'); for (let i = 0; i < 4; i++) R(x, 37 + i * 3, 37, 1, 19, '#5c3519');
  R(x, 37, 45, 12, 1, '#4a2b14'); P(x, 46, 46, '#f3c43e'); R(x, 35, 34, 16, 2, '#5a3a20');
  // cửa sổ sáng đèn
  for (const wx of [18, 56]) {
    R(x, wx - 1, 35, 12, 12, '#5a3a20'); R(x, wx, 36, 10, 10, '#ffd98a'); R(x, wx, 36, 10, 3, '#fff2bd');
    R(x, wx + 4, 36, 1, 10, '#5a3a20'); R(x, wx, 40, 10, 1, '#5a3a20'); R(x, wx - 2, 47, 14, 2, '#5a3a20');
    R(x, wx, 49, 3, 2, '#e0556a'); R(x, wx + 4, 49, 3, 2, '#ffd24a'); R(x, wx + 8, 49, 2, 2, '#fff'); // chậu hoa
  }
  // ống khói
  R(x, 56, 4, 9, 18, '#7b6a62'); R(x, 56, 4, 3, 18, '#9a8a80'); R(x, 55, 3, 11, 3, '#5d4f48');
  // mái (tam giác trên tường, rộng hơn tường)
  for (let yy = 8; yy < 30; yy++) {
    const t = (yy - 8) / 22, half = Math.round(10 + t * 33);
    for (let xx = 42 - half; xx <= 42 + half; xx++) {
      const u = (xx - (42 - half)) / Math.max(1, 2 * half);
      let col = u < 0.35 ? rf.l : u > 0.75 ? rf.d : rf.m;
      if ((yy + (xx >> 1)) % 4 === 0) col = u < 0.5 ? rf.m : rf.d;
      if (yy >= 28) col = rf.d;
      P(x, xx, yy, col);
    }
  }
  line(x, 42, 7, 42, 9, '#5a3a20', 2);
  for (let xx = 0; xx < 4; xx++) P(x, 36 + xx * 4, 9, '#f6d49a');
  return tex(c);
}

export function makeWell() {
  const [c, x] = cv(40, 44), r = rng(5);
  // thành giếng xây đá: các hàng gạch so le
  R(x, 5, 30, 30, 13, '#8f949b');
  for (let row = 0; row < 3; row++) {
    const y = 31 + row * 4, off = row % 2 ? 4 : 0;
    R(x, 5, y + 3, 30, 1, '#5d6269');
    for (let bx = 5 - off; bx < 35; bx += 8) {
      const x0 = Math.max(5, bx), x1 = Math.min(35, bx + 8);
      R(x, x0, y, x1 - x0, 3, row === 1 ? '#a3a8af' : '#9a9fa6'); R(x, x0, y, x1 - x0, 1, '#b9bec5');
      if (bx > 5) R(x, bx, y, 1, 4, '#5d6269');
    }
  }
  R(x, 5, 30, 4, 13, '#b4b9c0'); R(x, 31, 30, 4, 13, '#6c7178');
  for (let i = 0; i < 14; i++) P(x, 6 + (r() * 28 | 0), 30 + (r() * 12 | 0), r() < 0.5 ? '#6f8a4a' : '#7c8188');
  // miệng giếng: viền đá + mặt nước
  R(x, 4, 27, 32, 4, '#c5cad0'); R(x, 4, 27, 32, 1, '#dfe3e7'); R(x, 4, 30, 32, 1, '#7a7f86');
  R(x, 7, 28, 26, 2, '#1d3a4a'); R(x, 9, 28, 10, 1, '#3d7a96');
  // hai trụ gỗ đỡ mái
  R(x, 6, 12, 4, 18, '#6a4326'); R(x, 6, 12, 1, 18, '#8a5c34'); R(x, 9, 12, 1, 18, '#4a2b14');
  R(x, 30, 12, 4, 18, '#6a4326'); R(x, 30, 12, 1, 18, '#8a5c34'); R(x, 33, 12, 1, 18, '#4a2b14');
  // trục cuốn + dây + gàu
  R(x, 8, 15, 24, 2, '#8a5c34'); R(x, 8, 15, 24, 1, '#b07a42'); R(x, 13, 14, 14, 4, '#7a5230'); R(x, 13, 14, 14, 1, '#a9743f');
  R(x, 19, 18, 1, 8, '#d8c48a'); R(x, 21, 18, 1, 8, '#b8a46a');
  R(x, 17, 24, 6, 4, '#7a5230'); R(x, 17, 24, 6, 1, '#a9743f'); R(x, 17, 26, 6, 1, '#4a4f58');
  R(x, 33, 14, 5, 2, '#6a4326'); R(x, 37, 12, 2, 6, '#8a5c34'); // tay quay
  // mái ngói đỏ hai dốc
  for (let yy = 0; yy < 11; yy++) {
    const half = 7 + yy * 1.45, x0 = Math.round(20 - half), w = Math.round(half * 2);
    const base = yy % 3 === 2 ? '#8e2e20' : '#c0442e';
    R(x, x0, 1 + yy, w, 1, base);
    if (yy % 3 === 2) for (let k = x0 + 2; k < x0 + w - 1; k += 4) P(x, k, 1 + yy, '#6e2016');
    P(x, x0, 1 + yy, '#e06a4c'); P(x, x0 + w - 1, 1 + yy, '#6e2016');
  }
  R(x, 11, 0, 18, 2, '#e06a4c'); R(x, 11, 1, 18, 1, '#a63826');
  R(x, 3, 11, 34, 2, '#6a2418'); R(x, 3, 11, 34, 1, '#8e2e20');
  return tex(c);
}

export function makeSign() {
  const [c, x] = cv(28, 40);
  R(x, 12, 10, 4, 30, '#6a4326'); R(x, 12, 10, 1, 30, '#8a5c34');
  R(x, 3, 8, 21, 8, '#a9743f'); R(x, 3, 8, 21, 1, '#c8935a'); R(x, 3, 15, 21, 1, '#6a4326');
  for (let i = 0; i < 4; i++) R(x, 6 + i * 4, 11, 2, 1, '#4a2b14');
  R(x, 8, 19, 18, 7, '#9a6a38'); R(x, 8, 19, 18, 1, '#c8935a'); R(x, 8, 25, 18, 1, '#6a4326');
  for (let i = 0; i < 3; i++) R(x, 11 + i * 4, 22, 2, 1, '#4a2b14');
  return tex(c);
}

export function makeFence(seed = 3) { // một đoạn rào dài 2 đơn vị
  const [c, x] = cv(44, 22), r = rng(seed);
  R(x, 2, 8, 40, 2, '#8a5c34'); R(x, 2, 14, 40, 2, '#8a5c34'); R(x, 2, 8, 40, 1, '#b8844c');
  for (const px of [3, 20, 38]) {
    R(x, px, 3, 4, 19, '#a9743f'); R(x, px, 3, 1, 19, '#c8935a'); R(x, px + 3, 3, 1, 19, '#6a4326'); R(x, px, 2, 4, 1, '#d6a468');
  }
  for (let i = 0; i < 18; i++) P(x, 2 + (r() * 40 | 0), 4 + (r() * 17 | 0), '#6a4326');
  return tex(c);
}

export function makeBarrel() {
  const [c, x] = cv(20, 24);
  R(x, 3, 4, 14, 18, '#8a5a2e'); R(x, 2, 7, 16, 12, '#8a5a2e'); R(x, 3, 4, 3, 18, '#b07a42'); R(x, 13, 4, 4, 18, '#5e3a1c');
  R(x, 2, 7, 16, 2, '#4a4f58'); R(x, 2, 16, 16, 2, '#4a4f58'); R(x, 4, 2, 12, 3, '#6a4326'); R(x, 5, 2, 10, 2, '#9a6a38');
  return tex(c);
}

export function makeCrate() {
  const [c, x] = cv(24, 22);
  R(x, 2, 4, 20, 17, '#b8844c'); R(x, 2, 4, 20, 2, '#d6a468'); R(x, 2, 19, 20, 2, '#6a4326');
  R(x, 2, 4, 2, 17, '#6a4326'); R(x, 20, 4, 2, 17, '#6a4326'); line(x, 4, 6, 20, 19, '#8a5c34', 2); line(x, 20, 6, 4, 19, '#8a5c34', 1);
  return tex(c);
}

export function makeHay() {
  const [c, x] = cv(32, 28), r = rng(9);
  const pal = { l: '#f4dd7a', m: '#d9b84e', d: '#a8862e', dd: '#7a5c1c' };
  blob(x, 16, 16, 12, pal, r);
  for (let i = 0; i < 30; i++) { const px = 6 + (r() * 20 | 0), py = 6 + (r() * 16 | 0); R(x, px, py, 3, 1, r() < 0.5 ? pal.l : pal.d); }
  R(x, 5, 20, 22, 2, '#7a5c1c'); R(x, 6, 14, 20, 1, '#7a5c1c');
  return tex(c);
}

export function makeStump() {
  const [c, x] = cv(20, 18);
  R(x, 3, 6, 14, 10, '#6a4326'); R(x, 3, 6, 4, 10, '#8a5c34'); R(x, 13, 6, 4, 10, '#4a2f1a');
  R(x, 2, 15, 16, 2, '#3a2312'); R(x, 4, 3, 12, 5, '#d6a468'); R(x, 6, 4, 8, 3, '#c28d52'); R(x, 8, 5, 4, 1, '#8a5c34');
  return tex(c);
}

export function makePost() { // cột đèn gỗ treo lồng đèn
  const [c, x] = cv(22, 52);
  R(x, 9, 12, 4, 40, '#6a4326'); R(x, 9, 12, 1, 40, '#8a5c34'); R(x, 9, 8, 12, 3, '#6a4326');
  R(x, 17, 11, 1, 3, '#3a2312'); R(x, 14, 14, 7, 9, '#2a1a10'); R(x, 15, 15, 5, 7, '#ffcf6a'); R(x, 16, 16, 3, 5, '#fff2bd');
  R(x, 14, 13, 7, 2, '#3a2312'); R(x, 14, 22, 7, 1, '#3a2312');
  return tex(c);
}

export function makeFlowerBed(seed = 1) {
  const [c, x] = cv(40, 18), r = rng(seed);
  R(x, 2, 8, 36, 9, '#6a4326'); R(x, 2, 8, 36, 2, '#8a5c34'); R(x, 2, 15, 36, 2, '#4a2f1a');
  R(x, 3, 10, 34, 5, '#4a3320');
  const cols = ['#ff7aa0', '#ffd24a', '#ffffff', '#9fc2ff', '#ff9a4a'];
  for (let i = 0; i < 16; i++) { const px = 4 + (i * 2.1 | 0) + (r() * 2 | 0), py = 3 + (r() * 6 | 0); line(x, px, py + 4, px, 11, '#3f8f38', 1); P(x, px, py, cols[i % 5]); P(x, px + 1, py + 1, cols[i % 5]); P(x, px - 1, py + 1, cols[i % 5]); P(x, px, py + 1, '#fff3a0'); }
  return tex(c);
}

export function makeCart() {
  const [c, x] = cv(44, 28);
  R(x, 6, 9, 30, 10, '#a9743f'); R(x, 6, 9, 30, 2, '#d6a468'); R(x, 6, 18, 30, 2, '#6a4326');
  for (let i = 0; i < 5; i++) R(x, 8 + i * 6, 11, 1, 8, '#7a4b28');
  R(x, 34, 12, 8, 2, '#6a4326'); R(x, 4, 12, 2, 5, '#6a4326');
  for (const wx of [13, 29]) { blob(x, wx, 21, 5, { l: '#a9743f', m: '#7a4b28', d: '#4a2f1a', dd: '#2a1a10' }); R(x, wx - 1, 20, 3, 3, '#c8935a'); }
  for (let i = 0; i < 6; i++) { R(x, 9 + i * 4, 5, 3, 5, '#e0a040'); R(x, 9 + i * 4, 5, 3, 1, '#f6d070'); } // rơm/rau củ
  return tex(c);
}

// ---------------------------------------------------------------- Động vật (atlas 1 hàng, hướng sang phải)
function animalAtlas(frames, w, h, drawFn, edge = '#241a14') {
  const [c, x] = cv(w * frames.length, h);
  frames.forEach((name, i) => {
    x.save(); x.translate(i * w, 0); x.beginPath(); x.rect(0, 0, w, h); x.clip();
    drawFn(x, name);
    x.restore();
    outline(x, i * w, 0, w, h, edge);
  });
  return { tex: tex(c), cols: frames.length, w, h, frames: Object.fromEntries(frames.map((n, i) => [n, i])) };
}

export const DEER_FRAMES = ['stand', 'walk0', 'walk1', 'run0', 'run1', 'graze', 'graze2', 'alert'];
export function makeDeerAtlas(kind = 'doe') { // doe: nai cái, buck: nai đực có gạc, fawn: nai con có đốm
  const buck = kind === 'buck', fawn = kind === 'fawn';
  const coat = fawn ? '#c98a4c' : '#b87a40', coatD = '#8a5426', coatL = '#d9a064', belly = '#efd8a8', dark = '#3a2414', antler = '#eadcb4';
  return animalAtlas(DEER_FRAMES, 46, 38, (c, pose) => {
    const run = pose.startsWith('run'), lowered = run ? 1 : 0;
    const gnd = 36;
    // chân: [x, độ lệch phần dưới, nhấc]
    const legs = {
      stand: [[11, 0, 0], [14, 0, 0], [30, 0, 0], [33, 0, 0]],
      alert: [[11, 0, 0], [14, 0, 0], [30, 0, 0], [33, 0, 0]],
      graze: [[11, 0, 0], [14, 0, 0], [29, 1, 0], [32, 0, 0]], graze2: [[11, 0, 0], [14, 0, 0], [29, 1, 0], [32, 0, 0]],
      walk0: [[11, -2, 0], [14, 2, 2], [30, 2, 0], [33, -2, 2]],
      walk1: [[11, 2, 2], [14, -2, 0], [30, -2, 2], [33, 2, 0]],
      run0: [[10, -5, 0], [13, -3, 2], [31, 5, 0], [34, 3, 2]],
      run1: [[11, 3, 3], [14, 5, 1], [30, -3, 3], [33, -5, 1]],
    }[pose];
    const by = lowered;
    // đuôi trắng
    R(c, 6, 14 + by, 4, 3, '#f6eedc'); P(c, 5, 15 + by, '#f6eedc');
    // chân sau (xa) rồi thân
    const leg = (lx, off, lift, far) => {
      const top = 24 + by, bot = gnd - lift;
      for (let y = top; y < bot; y++) { const o = Math.round((off * (y - top)) / (bot - top)); R(c, lx + o, y, 2, 1, far ? coatD : coat); }
      R(c, lx + off - (far ? 0 : 0), bot - 1, 3, 2, dark);
    };
    leg(legs[0][0], legs[0][1], legs[0][2], true); leg(legs[2][0], legs[2][1], legs[2][2], true);
    R(c, 8, 14 + by, 28, 11, coat); R(c, 9, 13 + by, 26, 1, coat); R(c, 8, 14 + by, 28, 3, coatD);
    R(c, 10, 22 + by, 24, 3, belly); R(c, 8, 17 + by, 3, 6, coatL); R(c, 34, 16 + by, 3, 8, coatL);
    R(c, 12, 14 + by, 14, 1, coatL);
    if (fawn) for (const [sx, sy] of [[12, 16], [17, 15], [22, 17], [27, 15], [31, 17], [15, 19], [25, 20]]) P(c, sx, sy + by, '#fff6dc');
    leg(legs[1][0], legs[1][1], legs[1][2], false); leg(legs[3][0], legs[3][1], legs[3][2], false);
    // cổ + đầu
    const head = (hx, hy, down) => {
      if (!down) {
        R(c, hx, hy, 7, 6, coat); R(c, hx, hy, 7, 2, coatD); R(c, hx + 6, hy + 2, 4, 3, coatL); P(c, hx + 9, hy + 2, dark);
        P(c, hx + 4, hy + 1, '#fff'); P(c, hx + 4, hy + 2, dark);
        R(c, hx - 1, hy - 3, 2, 4, coatD); R(c, hx + 2, hy - 3, 2, 4, coat); P(c, hx - 1, hy - 3, '#e8b0a0');
        if (buck) { line(c, hx + 2, hy - 3, hx - 1, hy - 6, antler, 1); line(c, hx + 3, hy - 3, hx + 5, hy - 6, antler, 1); P(c, hx, hy - 5, antler); P(c, hx - 2, hy - 5, antler); P(c, hx + 4, hy - 5, antler); P(c, hx + 6, hy - 5, antler); }
      } else {
        R(c, hx, hy, 6, 6, coat); R(c, hx, hy, 6, 2, coatD); R(c, hx + 1, hy + 5, 5, 3, coatL); P(c, hx + 5, hy + 7, dark);
        P(c, hx + 1, hy + 2, '#fff'); P(c, hx + 1, hy + 3, dark);
        R(c, hx - 3, hy - 2, 2, 4, coatD); R(c, hx - 1, hy - 2, 2, 3, coat);
        if (buck) { line(c, hx - 2, hy - 2, hx + 2, hy - 7, antler, 1); line(c, hx - 1, hy - 2, hx - 5, hy - 5, antler, 1); P(c, hx, hy - 5, antler); }
      }
    };
    if (pose === 'graze' || pose === 'graze2') {
      line(c, 33, 16, 40, 28, coat, 5); line(c, 33, 16, 40, 28, coatD, 1);
      head(38 + (pose === 'graze2' ? 1 : 0), 28 + (pose === 'graze2' ? 1 : 0), true);
    } else if (pose === 'alert') {
      line(c, 33, 17, 37, 6, coat, 5); line(c, 31, 17, 35, 8, coatD, 1);
      head(35, 2 + 6 - 4 + 0, false);
    } else if (run) {
      line(c, 33, 16, 38, 8, coat, 5);
      head(37, 6, false);
    } else {
      line(c, 33, 16, 37, 9, coat, 5); line(c, 31, 16, 35, 10, coatD, 1);
      head(36, 6, false);
    }
  });
}

export const RABBIT_FRAMES = ['sit', 'eat0', 'eat1', 'alert', 'hop'];
export function makeRabbitAtlas(kind = 'brown') {
  const pal = kind === 'white' ? { f: '#f2efe8', d: '#c9c4b8', l: '#ffffff' } : kind === 'grey' ? { f: '#a8a39a', d: '#7a766e', l: '#d0ccc2' } : { f: '#b8895a', d: '#8a6038', l: '#e0b88a' };
  return animalAtlas(RABBIT_FRAMES, 26, 22, (c, pose) => {
    const g = 20;
    const body = (bx, by, bw, bh) => { R(c, bx, by, bw, bh, pal.f); R(c, bx - 1, by + 2, bw + 2, bh - 3, pal.f); R(c, bx + 1, by + bh - 3, bw - 2, 3, pal.l); };
    if (pose === 'hop') {
      body(5, 9, 13, 7); R(c, 3, 11, 5, 5, pal.d);
      R(c, 17, 7, 6, 6, pal.f); R(c, 22, 9, 2, 3, pal.l); P(c, 23, 9, '#e8909a'); P(c, 20, 9, '#1a1018'); P(c, 20, 8, '#fff');
      R(c, 9, 5, 8, 2, pal.f); R(c, 9, 6, 8, 1, '#e8a0a8');                           // tai vuốt ra sau
      R(c, 0, 14, 7, 2, pal.d); R(c, 18, 15, 5, 2, pal.d); R(c, 1, 11, 3, 3, '#fff');  // chân duỗi, đuôi
      return;
    }
    // ngồi
    const alert = pose === 'alert', low = pose === 'eat0' || pose === 'eat1';
    body(6, 9, 11, 9); R(c, 5, 11, 5, 7, pal.d); R(c, 2, 12, 3, 3, '#fff'); R(c, 6, 17, 8, 2, pal.d);
    const hx = low ? 15 : 14, hy = low ? 11 : alert ? 3 : 5 + 1;
    R(c, hx, hy, 7, 6, pal.f); R(c, hx + 6, hy + 2, 2, 3, pal.l); P(c, hx + 7, hy + 2, '#e8909a'); P(c, hx + 4, hy + 1, '#1a1018'); P(c, hx + 4, hy, '#fff');
    if (low) {
      R(c, hx - 3, hy - 2, 6, 2, pal.f); R(c, hx - 3, hy - 1, 6, 1, '#e8a0a8');             // tai cụp
      if (pose === 'eat1') P(c, hx + 7, hy + 4, '#e8909a');
      P(c, hx + 8, hy + 5 + (pose === 'eat1' ? 1 : 0), '#7ec04a'); P(c, hx + 9, hy + 5, '#5ba53a');
      R(c, 15, 16, 4, 3, pal.f);
    } else {
      const ey = alert ? -2 : 0;
      R(c, hx + 1, hy - 7 + ey, 2, 8, pal.f); R(c, hx + 4, hy - 6 + ey, 2, 7, pal.f);
      P(c, hx + 1, hy - 5 + ey, '#e8a0a8'); P(c, hx + 1, hy - 4 + ey, '#e8a0a8'); P(c, hx + 4, hy - 4 + ey, '#e8a0a8'); P(c, hx + 4, hy - 3 + ey, '#e8a0a8');
      R(c, 15, alert ? 13 : 15, 3, 4, pal.f);
    }
  });
}

export const BIRD_FRAMES = ['stand', 'peck', 'fly0', 'fly1'];
export function makeBirdAtlas(kind = 'sparrow') {
  const pal = { sparrow: { b: '#9a7650', w: '#6b4c30', u: '#d8c29a', h: '#7a5a3a' }, robin: { b: '#7a6a58', w: '#5a4c40', u: '#e0582a', h: '#6a5a4a' }, blue: { b: '#4a88d8', w: '#2f5fa8', u: '#f0e4c8', h: '#3c76c4' } }[kind];
  return animalAtlas(BIRD_FRAMES, 18, 16, (c, pose) => {
    const fly = pose.startsWith('fly'), peck = pose === 'peck';
    const hy = peck ? 6 : 3, hx = peck ? 11 : 10;
    R(c, 4, peck ? 6 : 5, 9, 6, pal.b); R(c, 5, peck ? 9 : 8, 8, 3, pal.u);
    R(c, 0, peck ? 3 : 6, 5, 2, pal.w);                                         // đuôi
    R(c, hx, hy, 5, 5, pal.h); P(c, hx + 3, hy + 1, '#111'); P(c, hx + 3, hy, '#fff');
    R(c, hx + 5, hy + 2, 2, 1, '#f0b830'); if (peck) P(c, hx + 6, hy + 3, '#f0b830');
    if (!fly) { R(c, 6, 11, 1, 3, '#4a3a2a'); R(c, 9, 11, 1, 3, '#4a3a2a'); R(c, 5, 14, 3, 1, '#4a3a2a'); R(c, 8, 14, 3, 1, '#4a3a2a'); }
    if (pose === 'fly0') { line(c, 8, 6, 5, 0, pal.w, 2); line(c, 9, 6, 11, 0, pal.w, 2); }
    else if (pose === 'fly1') { line(c, 7, 8, 3, 13, pal.w, 2); line(c, 9, 8, 13, 13, pal.w, 2); }
    else R(c, 5, peck ? 7 : 6, 6, 3, pal.w);
  });
}

export const FROG_FRAMES = ['sit', 'hop', 'croak'];
export function makeFrogAtlas() {
  return animalAtlas(FROG_FRAMES, 14, 11, (c, pose) => {
    const g = '#5aa83a', gd = '#3a7a2a', gl = '#9ad060';
    if (pose === 'hop') {
      R(c, 2, 3, 8, 4, g); R(c, 8, 2, 3, 3, g); P(c, 9, 2, '#fff'); P(c, 10, 3, '#111'); R(c, 0, 6, 4, 1, gd); R(c, 10, 6, 3, 1, gd); R(c, 3, 3, 5, 1, gl);
      return;
    }
    R(c, 2, 4, 9, 5, g); R(c, 3, 3, 7, 1, g); R(c, 3, 4, 6, 1, gl); R(c, 3, 8, 9, 1, gd);
    R(c, 8, 1, 3, 3, g); P(c, 9, 1, '#fff'); P(c, 10, 2, '#111'); R(c, 1, 7, 4, 3, gd); R(c, 9, 8, 3, 2, gd);
    P(c, 4, 5, gd); P(c, 6, 6, gd); P(c, 7, 4, gd);
    if (pose === 'croak') { R(c, 9, 5, 4, 4, '#f4e07a'); R(c, 10, 6, 2, 2, '#fff2a0'); }
  });
}

export const FOX_FRAMES = ['stand', 'walk0', 'walk1', 'run0', 'run1', 'sniff', 'sit', 'alert'];
export function makeFoxAtlas() {
  const c1 = '#e0762a', c2 = '#a8481a', c3 = '#f2a458', wh = '#fff0dc', sock = '#3a2218';
  return animalAtlas(FOX_FRAMES, 46, 30, (c, pose) => {
    const gnd = 28, run = pose.startsWith('run'), sit = pose === 'sit';
    const legs = {
      stand: [[14, 0, 0], [17, 0, 0], [30, 0, 0], [33, 0, 0]], alert: [[14, 0, 0], [17, 0, 0], [30, 0, 0], [33, 0, 0]], sniff: [[14, 0, 0], [17, 0, 0], [31, 1, 0], [34, 0, 0]],
      walk0: [[14, -2, 0], [17, 2, 2], [30, 2, 0], [33, -2, 2]], walk1: [[14, 2, 2], [17, -2, 0], [30, -2, 2], [33, 2, 0]],
      run0: [[12, -5, 0], [15, -3, 2], [32, 5, 0], [35, 3, 2]], run1: [[14, 3, 3], [17, 5, 1], [31, -3, 3], [34, -5, 1]], sit: [[10, 0, 0], [13, 0, 0], [33, 0, 0], [35, 0, 0]],
    }[pose];
    const by = run ? 2 : 0;
    // đuôi to, chóp trắng
    const ty = run ? 11 : sit ? 18 : 12;
    if (run) { R(c, 0, ty, 12, 6, c1); R(c, 0, ty + 4, 12, 2, c2); R(c, 0, ty, 3, 6, wh); }
    else if (sit) { R(c, 1, 18, 11, 8, c1); R(c, 1, 22, 11, 3, c2); R(c, 1, 22, 3, 4, wh); R(c, 3, 16, 5, 3, c1); }
    else { R(c, 1, 8, 12, 8, c1); R(c, 2, 6, 8, 4, c1); R(c, 1, 12, 12, 4, c2); R(c, 1, 8, 3, 5, wh); R(c, 3, 6, 3, 2, c3); }
    const leg = (lx, off, lift, far) => {
      const top = 20 + by, bot = gnd - lift;
      for (let y = top; y < bot; y++) { const o = Math.round((off * (y - top)) / (bot - top)); R(c, lx + o, y, 2, 1, y > bot - 4 ? sock : (far ? c2 : c1)); }
    };
    if (sit) {
      R(c, 10, 15, 12, 12, c1); R(c, 10, 19, 12, 8, c2); R(c, 12, 22, 9, 5, c1);       // mông ngồi
      R(c, 24, 14, 9, 13, c1); R(c, 25, 18, 7, 9, wh);                                  // ngực trắng
      R(c, 31, 25, 2, 3, sock); R(c, 34, 25, 2, 3, sock);
      R(c, 31, 6, 9, 8, c1); R(c, 38, 9, 5, 3, c3); R(c, 43, 9, 1, 2, sock); R(c, 33, 3, 2, 4, c1); R(c, 37, 3, 2, 4, c1); R(c, 33, 3, 2, 2, sock); R(c, 37, 3, 2, 2, sock); P(c, 36, 8, '#fff'); P(c, 37, 8, '#1a1018'); R(c, 33, 12, 6, 2, wh);
      return;
    }
    leg(legs[0][0], legs[0][1], legs[0][2], true); leg(legs[2][0], legs[2][1], legs[2][2], true);
    R(c, 11, 13 + by, 25, 9, c1); R(c, 11, 13 + by, 25, 3, c2); R(c, 13, 20 + by, 21, 3, wh); R(c, 33, 15 + by, 4, 7, wh);
    leg(legs[1][0], legs[1][1], legs[1][2], false); leg(legs[3][0], legs[3][1], legs[3][2], false);
    const head = (hx, hy, down) => {
      R(c, hx, hy, 8, 7, c1); R(c, hx, hy, 8, 2, c2); R(c, hx + 1, hy + 5, 6, 2, wh);
      if (!down) { R(c, hx + 7, hy + 2, 5, 3, c3); R(c, hx + 11, hy + 2, 2, 2, sock); } else { R(c, hx + 6, hy + 3, 4, 4, c3); R(c, hx + 9, hy + 5, 2, 2, sock); }
      R(c, hx + 1, hy - 4, 2, 5, c1); R(c, hx + 4, hy - 4, 2, 5, c1); R(c, hx + 1, hy - 4, 2, 2, sock); R(c, hx + 4, hy - 4, 2, 2, sock);
      P(c, hx + 5, hy + 2, '#fff'); P(c, hx + 6, hy + 2, '#1a1018');
    };
    if (pose === 'sniff') { line(c, 35, 16, 38, 22, c1, 5); head(36, 19, true); }
    else if (pose === 'alert') { line(c, 35, 15, 37, 10, c1, 5); R(c, 33, 12, 5, 4, wh); head(35, 4, false); }
    else if (run) { line(c, 36, 16, 39, 12, c1, 5); head(37, 7, false); }
    else { line(c, 35, 15, 37, 11, c1, 5); R(c, 34, 14, 4, 4, wh); head(36, 6, false); }
  });
}

export const SQUIRREL_FRAMES = ['sit', 'eat0', 'eat1', 'alert', 'walk0', 'walk1', 'run0', 'run1'];
export function makeSquirrelAtlas() {
  const f = '#b4602c', fd = '#86401a', fl = '#e8b078', belly = '#f2dcb8';
  return animalAtlas(SQUIRREL_FRAMES, 26, 26, (c, pose) => {
    const run = pose.startsWith('run'), walk = pose.startsWith('walk');
    if (run || walk) {
      const st = run ? 3 : 1, a = pose.endsWith('1') ? 1 : 0;
      R(c, 4 - st + 1, run ? 5 : 3, 6, run ? 9 : 11, fl); R(c, 3 - st, run ? 7 : 5, 5, 8, f); R(c, 1 - st + 1, run ? 9 : 7, 4, 5, fd);   // đuôi
      R(c, 7, 13, 12, 6, f); R(c, 8, 17, 10, 2, belly); R(c, 7, 13, 12, 2, fd);
      R(c, 18, 10, 6, 6, f); R(c, 23, 12, 2, 2, fl); P(c, 24, 12, '#1a1018'); P(c, 21, 11, '#1a1018'); R(c, 19, 8, 2, 3, f); R(c, 22, 8, 2, 3, f); P(c, 19, 8, '#3a1a0a');
      R(c, 5 - a * 2, 19, 5, 2, fd); R(c, 17 + a * 2, 19, 5, 2, fd); R(c, 8 + a, 18, 3, 3, f);
      return;
    }
    // ngồi thẳng, đuôi cong lên sau lưng
    R(c, 2, 7, 6, 14, f); R(c, 1, 3, 6, 10, fl); R(c, 3, 1, 6, 6, f); R(c, 6, 0, 3, 3, fl); R(c, 1, 11, 3, 8, fd);
    R(c, 7, 11, 9, 11, f); R(c, 12, 13, 4, 8, belly); R(c, 7, 11, 9, 2, fd); R(c, 6, 20, 9, 3, fd);
    const hy = pose === 'alert' ? 2 : 5;
    R(c, 12, hy, 7, 7, f); R(c, 18, hy + 3, 2, 2, fl); P(c, 19, hy + 3, '#1a1018'); P(c, 16, hy + 2, '#fff'); P(c, 17, hy + 2, '#1a1018');
    R(c, 12, hy - 3, 2, 4, f); R(c, 16, hy - 3, 2, 4, f); P(c, 12, hy - 3, '#3a1a0a'); P(c, 16, hy - 3, '#3a1a0a');
    if (pose.startsWith('eat')) {
      const m = pose === 'eat1' ? 1 : 0;
      R(c, 16, 13 + m, 4, 2, fd); R(c, 17, 11 + m, 4, 4, '#8a5a2a'); R(c, 17, 10 + m, 4, 2, '#5a3a1a'); P(c, 18, 14 + m, '#c89a5a');
    } else { R(c, 15, 15, 4, 3, fd); }
  });
}

export function makeFishAtlas(kind = 'koi') {
  const body = kind === 'koi' ? '#ff8a2a' : '#7aa0b8', dark = kind === 'koi' ? '#d4561a' : '#4a6a82', pat = kind === 'koi' ? '#fff4e0' : '#a8c4d4';
  const [c, x] = cv(24 * 4, 12);
  // nhìn từ trên xuống, 3 nhịp vẫy đuôi (hướng sang phải)
  for (let i = 0; i < 3; i++) {
    const ox = i * 24, ty = [-1, 0, 1][i];
    R(x, ox + 6, 3, 11, 6, body); R(x, ox + 5, 4, 13, 4, body); R(x, ox + 17, 4, 4, 4, body); R(x, ox + 21, 5, 1, 2, dark);
    R(x, ox + 8, 3, 4, 3, pat); R(x, ox + 13, 5, 3, 4, pat);
    R(x, ox + 10, 1, 4, 2, dark); R(x, ox + 10, 9, 4, 2, dark);
    R(x, ox + 1, 4 + ty, 5, 4, dark); R(x, ox + 0, 3 + ty * 2, 2, 6 - ty * 2 + ty * 2, dark);
    P(x, ox + 19, 4, '#111');
  }
  // nhìn nghiêng khi nhảy khỏi mặt nước
  const ox = 72;
  R(x, ox + 6, 3, 12, 6, body); R(x, ox + 5, 4, 14, 4, body); R(x, ox + 6, 7, 11, 2, pat);
  R(x, ox + 1, 1, 5, 3, dark); R(x, ox + 1, 8, 5, 3, dark); R(x, ox + 3, 4, 3, 4, dark); R(x, ox + 10, 1, 4, 3, dark);
  P(x, ox + 18, 4, '#111'); P(x, ox + 18, 3, '#fff');
  return { tex: tex(c), cols: 4 };
}

// ---------------------------------------------------------------- Cánh đồng, cối xay gió, mây, đá cổ
export function makeWheat(seed = 1) {
  const [c, x] = cv(14, 20), r = rng(seed);
  const stalk = ['#d8b84a', '#c4a038', '#e8cc62'];
  for (let i = 0; i < 5; i++) {
    const bx = 1 + i * 3 + ((r() * 2) | 0), h = 12 + ((r() * 7) | 0), lean = ((r() * 3) | 0) - 1;
    for (let y = 0; y < h; y++) P(x, bx + Math.round((lean * y) / h), 19 - y, y < 4 ? '#8ca83c' : stalk[1]);
    const tx = bx + lean, ty = 19 - h;
    R(x, tx - 1, ty - 1, 3, 4, stalk[2]); P(x, tx, ty - 3, stalk[2]); P(x, tx - 1, ty, stalk[0]); P(x, tx + 1, ty + 1, stalk[0]); P(x, tx, ty - 2, '#f6e08a');
  }
  return tex(c);
}

export function makeSunflower() {
  const [c, x] = cv(16, 30);
  line(x, 8, 29, 8, 9, '#4b9a3a', 2);
  R(x, 3, 20, 5, 2, '#5ab044'); R(x, 9, 15, 5, 2, '#5ab044'); P(x, 3, 19, '#5ab044'); P(x, 13, 14, '#5ab044');
  const cx = 8, cy = 6;
  for (let a = 0; a < 12; a++) { const ang = (a / 12) * Math.PI * 2; const px = Math.round(cx + Math.cos(ang) * 5), py = Math.round(cy + Math.sin(ang) * 5); R(x, px - 1, py - 1, 3, 3, a % 2 ? '#ffd02a' : '#ffbe1a'); }
  for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + yy * yy <= 10) P(x, cx + xx, cy + yy, (xx + yy) % 2 ? '#6a3e1a' : '#4a2a10');
  return tex(c);
}

export function makePumpkin() {
  const [c, x] = cv(18, 14);
  const pal = { l: '#ffb04a', m: '#ee8420', d: '#c05a14', dd: '#8a3a0c' };
  blob(x, 6, 8, 5, pal, null); blob(x, 12, 8, 5, pal, null); blob(x, 9, 7, 6, pal, null);
  R(x, 8, 1, 2, 3, '#4a7a2a'); P(x, 10, 2, '#4a7a2a'); line(x, 9, 4, 9, 12, '#c05a14', 1);
  R(x, 1, 11, 5, 1, '#4b9a3a'); R(x, 12, 11, 5, 1, '#4b9a3a');
  return tex(c);
}

export function makeScarecrow() {
  const [c, x] = cv(26, 40);
  R(x, 12, 14, 3, 26, '#6a4326'); R(x, 2, 15, 22, 3, '#8a5c34'); R(x, 2, 15, 22, 1, '#a9743f');
  R(x, 7, 14, 12, 14, '#c0442e'); R(x, 7, 14, 12, 3, '#e0634a'); R(x, 7, 24, 12, 3, '#7a2a1e'); R(x, 6, 20, 14, 2, '#3a2312'); R(x, 12, 20, 2, 2, '#f0bc3a');
  for (const px of [1, 21]) { R(x, px, 17, 4, 4, '#e8cc62'); P(x, px, 21, '#e8cc62'); P(x, px + 2, 21, '#d8b84a'); P(x, px + 3, 21, '#e8cc62'); }
  R(x, 8, 4, 10, 10, '#e8d29a'); R(x, 8, 4, 3, 10, '#f4e4b0'); R(x, 15, 4, 3, 10, '#c8b078');
  P(x, 10, 8, '#222'); P(x, 15, 8, '#222'); R(x, 11, 11, 4, 1, '#222'); P(x, 11, 12, '#222'); P(x, 14, 12, '#222');
  R(x, 5, 2, 16, 3, '#6a4326'); R(x, 9, -0, 8, 3, '#8a5c34'); R(x, 9, 2, 8, 1, '#c0442e');
  return tex(c);
}

export function makeWindmillTower() {
  const W = 56, H = 100, [c, x] = cv(W, H), r = rng(31);
  for (let y = 20; y < 96; y++) {
    const t = (y - 20) / 76, half = Math.round(9 + t * 13);
    for (let xx = 28 - half; xx <= 28 + half; xx++) {
      const u = (xx - (28 - half)) / (2 * half);
      let col = u < 0.3 ? '#f0e4cc' : u > 0.72 ? '#a8946c' : '#d8c8a0';
      if ((y + (xx >> 1)) % 7 === 0) col = u < 0.5 ? '#c8b88c' : '#8a7850';
      if (r() < 0.03) col = '#8a7850';
      P(x, xx, y, col);
    }
  }
  R(x, 21, 74, 14, 22, '#6a4326'); R(x, 22, 75, 12, 21, '#8a5c34'); R(x, 27, 75, 1, 21, '#5a3a20'); R(x, 22, 84, 12, 1, '#5a3a20');
  R(x, 24, 40, 8, 10, '#3a2a1a'); R(x, 25, 41, 6, 8, '#ffd98a'); R(x, 27, 41, 2, 8, '#5a3a20'); R(x, 25, 45, 6, 1, '#5a3a20');
  for (let y = 4; y < 22; y++) { const half = Math.round(5 + ((y - 4) / 18) * 12); for (let xx = 28 - half; xx <= 28 + half; xx++) P(x, xx, y, xx < 28 - half * 0.3 ? '#d8603e' : xx > 28 + half * 0.4 ? '#8e2e20' : '#b8452f'); }
  R(x, 25, 0, 6, 5, '#7e2a1e'); R(x, 24, 18, 8, 3, '#5a3a20');
  return tex(c);
}
export function makeWindmillBlades() {
  const S = 72, [c, x] = cv(S, S), cx = 36, cy = 36;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.25, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    line(x, cx, cy, cx + ux * 33, cy + uy * 33, '#6a4326', 3);
    for (let t = 8; t < 33; t++) for (let w = 0; w < 7; w++) { const o = 2 + w; P(x, Math.round(cx + ux * t + nx * o), Math.round(cy + uy * t + ny * o), ((t + w) % 3) ? '#f0e4cc' : '#c8b88c'); }
    for (let t = 8; t < 33; t += 5) line(x, cx + ux * t + nx * 2, cy + uy * t + ny * 2, cx + ux * t + nx * 8, cy + uy * t + ny * 8, '#8a5c34', 1);
  }
  R(x, cx - 3, cy - 3, 7, 7, '#8a5c34'); R(x, cx - 2, cy - 2, 5, 5, '#c8935a'); P(x, cx, cy, '#f0bc3a');
  return tex(c);
}

export function makeCloud(seed = 1) {
  const W = 96, H = 40, [c, x] = cv(W, H), r = rng(seed);
  const pal = { l: '#ffffff', m: '#f2f6fa', d: '#d6e0ee', dd: '#b8c8de' };
  const n = 5 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) { const bx = 14 + (i / (n - 1)) * (W - 28), by = 22 - Math.sin((i / (n - 1)) * Math.PI) * 8 + (r() - 0.5) * 4; blob(x, bx, by, 8 + r() * 6, pal, r); }
  blob(x, W / 2, 20, 12, pal, r);
  R(x, 6, 30, W - 12, 4, 'rgba(0,0,0,0)');
  return tex(c, { smooth: true });
}

export function makeMenhir(seed = 1) {
  const [c, x] = cv(18, 38), r = rng(seed);
  for (let y = 2; y < 36; y++) {
    const half = Math.round(4 + Math.sin(y * 0.3 + seed) * 1 + (y > 30 ? 2 : 0) - (y < 6 ? (6 - y) : 0));
    for (let xx = 9 - half; xx <= 9 + half; xx++) { const u = (xx - (9 - half)) / (2 * half + 1); P(x, xx, y, u < 0.3 ? '#b4b8bc' : u > 0.72 ? '#6a6f76' : '#8e949a'); if (r() < 0.06) P(x, xx, y, '#6a6f76'); }
  }
  for (let i = 0; i < 6; i++) P(x, 5 + ((r() * 8) | 0), 14 + ((r() * 16) | 0), '#4f7a40'); // rêu
  line(x, 7, 12, 11, 12, '#5a5f66', 1); line(x, 8, 15, 10, 15, '#5a5f66', 1); P(x, 9, 18, '#5a5f66');  // chữ khắc
  return tex(c);
}

// ---------------------------------------------------------------- Đá (pixel-art có khối, mặt cắt, rêu)
export function makeRock(seed = 1, w = 36, h = 26, moss = true, flat = false) {
  const [c, x] = cv(w, h), r = rng(seed * 977 + 13);
  const tones = ['#d6dadc', '#b4babf', '#949ba2', '#737a83', '#555c66', '#3c424b'];
  const cx = (w - 1) / 2, hw = w / 2 - 1.5, base = h - 3, ht = (flat ? 0.55 : 1) * (h - 5);
  const wob = Array.from({ length: w }, () => (r() - 0.5) * 1.6);
  // mặt cắt: vài đường chia khối rock thành các mảng sáng/tối
  const cuts = [];
  for (let i = 0; i < 4; i++) cuts.push({ a: (r() - 0.5) * 2, b: (r() - 0.5) * 2 + 0.3, c: (r() - 0.5) * 0.8, s: r() < 0.5 ? 1 : -1 });
  for (let xx = 0; xx < w; xx++) {
    const u = (xx - cx) / hw; if (Math.abs(u) > 1) continue;
    const top = Math.round(base - ht * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.5) + wob[xx] * 0.6);
    for (let yy = top; yy <= base; yy++) {
      const v = (yy - top) / Math.max(1, base - top + 1);           // 0 đỉnh -> 1 đáy
      let lit = 0.5 - u * 0.42 - (0.5 - v) * 0.35 + (v > 0.82 ? 0.28 : 0);   // sáng từ trái-trên, tối dần ở đáy
      for (const k of cuts) { const f = k.a * u + k.b * (v - 0.5) + k.c; if (f > 0) lit += 0.12 * k.s; }
      lit += (r() - 0.5) * 0.12;
      let col = tones[Math.max(0, Math.min(5, Math.floor(lit * 5.2)))];
      if (yy === top && u < 0.2) col = tones[0];
      if (moss && v < 0.38 && (Math.sin(xx * 1.7 + seed) + (r() - 0.5) * 1.4 + 1 - v * 2.2) > 0.55) col = ['#9ad05a', '#6eb044', '#4b8e36'][(v < 0.12 ? 0 : v < 0.26 ? 1 : 2)];
      P(x, xx, yy, col);
    }
  }
  // vết nứt + chấm khoáng
  for (let i = 0; i < 2; i++) { const sx = (cx + (r() - 0.5) * hw) | 0, sy = (base - ht * (0.2 + r() * 0.4)) | 0; line(x, sx, sy, sx + ((r() * 5) | 0) - 2, sy + 3 + ((r() * 3) | 0), '#3c424b', 1); }
  for (let i = 0; i < w * 0.5; i++) { const px = (r() * w) | 0, py = ((base - ht) + r() * ht) | 0; const d = x.getImageData(px, py, 1, 1).data; if (d[3] > 200 && r() < 0.5) P(x, px, py, r() < 0.5 ? '#e6e9eb' : '#555c66'); }
  // bóng đổ dưới chân
  for (let xx = 1; xx < w - 1; xx++) { const d = x.getImageData(xx, base, 1, 1).data; if (d[3] > 200) { P(x, xx, base + 1, '#2c3138'); if (xx % 2) P(x, xx, base + 2, '#3a4f33'); } }
  outline(x, 0, 0, w, h, '#22262c');
  return tex(c);
}

// ---------------------------------------------------------------- Gia súc: cừu, bò, gà (cùng bộ khung hình với nai)
const LIVE_FRAMES = ['stand', 'walk0', 'walk1', 'run0', 'run1', 'graze', 'graze2', 'alert'];
function livestockLegs(pose, xs) { // xs: [hậu xa, hậu gần, trước xa, trước gần]
  const tbl = {
    stand: [[0, 0], [0, 0], [0, 0], [0, 0]], alert: [[0, 0], [0, 0], [0, 0], [0, 0]], graze: [[0, 0], [0, 0], [0, 0], [0, 0]], graze2: [[0, 0], [0, 0], [0, 0], [0, 0]],
    walk0: [[-2, 0], [2, 2], [2, 0], [-2, 2]], walk1: [[2, 2], [-2, 0], [-2, 2], [2, 0]],
    run0: [[-4, 0], [-2, 2], [4, 0], [2, 2]], run1: [[3, 3], [4, 1], [-3, 3], [-4, 1]],
  }[pose];
  return xs.map((x, i) => [x, tbl[i][0], tbl[i][1]]);
}

export function makeSheepAtlas(kind = 'white') {
  const wool = kind === 'black' ? { l: '#6a6a72', m: '#4a4a52', d: '#34343a', dd: '#22222a' } : { l: '#ffffff', m: '#f0ece0', d: '#cdc7b6', dd: '#a8a290' };
  const face = kind === 'black' ? '#c8b8a8' : '#4a3a30', faceD = kind === 'black' ? '#a89888' : '#2e231c', leg = '#3a2e26';
  return animalAtlas(LIVE_FRAMES, 46, 36, (c, pose) => {
    const run = pose.startsWith('run'), by = run ? 1 : 0, gnd = 34;
    const L = livestockLegs(pose, [14, 17, 30, 33]);
    const drawLeg = ([lx, off, lift], far) => { for (let y = 25 + by; y < gnd - lift; y++) R(c, lx + Math.round((off * (y - 25)) / (gnd - 25 - lift)), y, 2, 1, far ? faceD : leg); };
    drawLeg(L[0], true); drawLeg(L[2], true);
    const r = rng(7);
    blob(c, 22, 18 + by, 9.5, wool, r); blob(c, 14, 17 + by, 7.5, wool, r); blob(c, 31, 17 + by, 7.5, wool, r); blob(c, 22, 12 + by, 7, wool, r); blob(c, 11, 20 + by, 5, wool, r); blob(c, 33, 20 + by, 5, wool, r);
    drawLeg(L[1], false); drawLeg(L[3], false);
    const head = (hx, hy, down) => {
      blob(c, hx - 1, hy - 1, 4.2, wool, r);                                   // chỏm len trên đầu
      R(c, hx, hy, 7, 8, face); R(c, hx, hy, 7, 2, faceD);
      if (down) { R(c, hx + 1, hy + 6, 6, 3, face); P(c, hx + 6, hy + 8, '#e8a0a0'); P(c, hx + 2, hy + 2, '#fff'); P(c, hx + 2, hy + 3, '#111'); R(c, hx - 3, hy + 1, 3, 2, faceD); }
      else { R(c, hx + 5, hy + 4, 3, 3, face); P(c, hx + 7, hy + 4, '#e8a0a0'); P(c, hx + 4, hy + 2, '#fff'); P(c, hx + 5, hy + 2, '#111'); R(c, hx - 2, hy + 1, 3, 2, faceD); }
    };
    if (pose === 'graze' || pose === 'graze2') { const m = pose === 'graze2' ? 1 : 0; line(c, 32, 17, 38, 26, face, 4); head(37 + m, 26 + m, true); }
    else if (pose === 'alert') { line(c, 33, 16, 36, 9, face, 4); head(34, 4, false); }
    else head(35 + (run ? 1 : 0), 12 + by, false);
    R(c, 7, 17 + by, 3, 3, wool.m); // đuôi ngắn
  });
}

export function makeCowAtlas(kind = 'holstein') {
  const body = kind === 'brown' ? '#b8743c' : '#f4f2ec', bodyD = kind === 'brown' ? '#8a5226' : '#cfcbc0', patch = kind === 'brown' ? '#e8d4b0' : '#2a2a30';
  return animalAtlas(LIVE_FRAMES, 54, 42, (c, pose) => {
    const run = pose.startsWith('run'), by = run ? 1 : 0, gnd = 40;
    const L = livestockLegs(pose, [12, 15, 36, 39]);
    const drawLeg = ([lx, off, lift], far) => { for (let y = 27 + by; y < gnd - lift; y++) R(c, lx + Math.round((off * (y - 27)) / (gnd - 27 - lift)), y, 3, 1, far ? bodyD : body); R(c, lx + off - 0, gnd - lift - 2, 3, 3, '#2a2a2e'); };
    drawLeg(L[0], true); drawLeg(L[2], true);
    // đuôi
    line(c, 8, 14 + by, 5, 26, bodyD, 1); R(c, 4, 26, 3, 4, '#2a2a30');
    // thân
    R(c, 9, 13 + by, 33, 15, body); R(c, 10, 12 + by, 31, 1, body); R(c, 9, 13 + by, 33, 3, bodyD); R(c, 11, 25 + by, 29, 3, bodyD);
    for (const [px, py, pw, ph] of [[13, 14, 8, 7], [24, 16, 9, 8], [33, 13, 6, 6], [18, 22, 6, 4], [10, 20, 4, 5]]) R(c, px, py + by, pw, ph, patch);
    R(c, 20, 27 + by, 8, 4, '#f0a8a0'); R(c, 21, 30 + by, 2, 2, '#e08a88'); R(c, 25, 30 + by, 2, 2, '#e08a88'); // bầu vú
    drawLeg(L[1], false); drawLeg(L[3], false);
    const head = (hx, hy, down) => {
      R(c, hx, hy, 10, 10, body); R(c, hx, hy, 10, 2, bodyD); R(c, hx + 1, hy + 1, 4, 4, patch);
      if (!down) { R(c, hx + 8, hy + 5, 4, 5, '#f0a8a0'); P(c, hx + 10, hy + 7, '#c07070'); P(c, hx + 6, hy + 3, '#fff'); P(c, hx + 7, hy + 3, '#111'); R(c, hx - 3, hy + 1, 4, 3, bodyD); R(c, hx + 1, hy - 3, 2, 3, '#e8dcc0'); R(c, hx + 6, hy - 3, 2, 3, '#e8dcc0'); }
      else { R(c, hx + 2, hy + 8, 8, 4, '#f0a8a0'); P(c, hx + 4, hy + 11, '#c07070'); P(c, hx + 3, hy + 3, '#fff'); P(c, hx + 3, hy + 4, '#111'); R(c, hx - 3, hy + 2, 4, 3, bodyD); R(c, hx, hy - 3, 2, 3, '#e8dcc0'); }
    };
    if (pose === 'graze' || pose === 'graze2') { const m = pose === 'graze2' ? 1 : 0; line(c, 40, 17, 46, 30, body, 6); head(44 + m, 29 + m, true); }
    else if (pose === 'alert') { line(c, 40, 16, 44, 9, body, 6); head(41, 3, false); }
    else head(41 + (run ? 1 : 0), 10 + by, false);
  });
}

export const CHICKEN_FRAMES = ['stand', 'walk0', 'walk1', 'run0', 'run1', 'peck', 'alert'];
export function makeChickenAtlas(kind = 'white') {
  const pal = { white: { b: '#f6f2e8', d: '#d2ccbc', w: '#e4dece' }, brown: { b: '#c08040', d: '#8a5a28', w: '#a86e30' }, red: { b: '#a8502a', d: '#7a3418', w: '#8e4020' } }[kind];
  return animalAtlas(CHICKEN_FRAMES, 22, 22, (c, pose) => {
    const run = pose.startsWith('run'), peck = pose === 'peck', alert = pose === 'alert';
    const a = pose.endsWith('0') || pose === 'walk0' ? 1 : -1, ly = run ? 1 : 0;
    // chân
    const legX = pose.startsWith('walk') || run ? [8 + a * 2, 11 - a * 2] : [8, 11];
    for (const lx of legX) { R(c, lx, 16, 1, 4, '#e8a830'); R(c, lx - 1, 20, 3, 1, '#e8a830'); }
    // thân + đuôi + cánh
    const bx = peck ? 5 : 4, by = peck ? 8 : 7;
    R(c, bx, by, 11, 9, pal.b); R(c, bx - 1, by + 2, 13, 6, pal.b); R(c, bx + 2, by + 4, 7, 4, pal.w); R(c, bx + 2, by + 4, 7, 1, pal.d);
    R(c, bx - 2, by - 3 + (peck ? -1 : 0), 3, 7, pal.d); R(c, bx - 1, by - 4 + (peck ? -1 : 0), 2, 3, pal.b);    // đuôi dựng
    R(c, bx + 9, by + 6, 3, 3, pal.d);
    // cổ + đầu
    const hx = peck ? 14 : alert ? 13 : 13, hy = peck ? 14 : alert ? 1 : 4;
    if (peck) { line(c, bx + 9, by + 1, hx + 1, hy, pal.b, 3); } else R(c, bx + 8, hy + 3, 4, by - hy, pal.b);
    R(c, hx, hy, 5, 5, pal.b); R(c, hx + 5, hy + 1, 2, 2, '#f0a020'); P(c, hx + 3, hy + 1, '#111'); P(c, hx + 2, hy, '#fff');
    R(c, hx + 1, hy - 2, 3, 2, '#e03a2a'); P(c, hx + 5, hy + 3, '#e03a2a'); P(c, hx + 5, hy + 4, '#e03a2a');   // mào + yếm
  }, '#2a1c14');
}

// ---------------------------------------------------------------- Nhà sư ngồi thiền (hoạt hình 6 khung)
export const MONK_ROBES = {
  saffron: ['#ef8a1e', '#ffc04e', '#a8540e'],
  maroon: ['#b8302e', '#e2584a', '#701618'],
  ochre: ['#e0a020', '#ffd65a', '#9a6a10'],
  elder: ['#fff1cc', '#ffffff', '#cdb27a'],
};
export const MONK_SKIN = [
  ['#f2bc90', '#ffd9b0', '#c88a62'],
  ['#dc9e70', '#f2bc8e', '#a86c44'],
  ['#bc7c54', '#d89c70', '#8a5232'],
];
const MONK_CUSHION = {
  maroon: ['#a83030', '#e06050', '#5a1414', '#f0c050'],
  gold: ['#d8a030', '#ffe080', '#8a5c14', '#fff0b0'],
  lotus: ['#f4a0b8', '#ffd8e4', '#c0587a', '#fff0b0'],
};
// các khung: nhịp thở (lift), miệng tụng kinh (mouth), cúi đầu (bow), chuỗi hạt đung đưa (bead)
export const MONK_FRAMES = [
  { lift: 0, mouth: 0, bow: 0, bead: 0 },
  { lift: 1, mouth: 0, bow: 0, bead: 0 },
  { lift: 1, mouth: 1, bow: 0, bead: 0 },
  { lift: 0, mouth: 1, bow: 1, bead: 1 },
  { lift: 0, mouth: 0, bow: 1, bead: 1 },
  { lift: 0, mouth: 0, bow: 0, bead: 1 },
];
const MFW = 32, MFH = 41;

// viền màu (tối hơn chính màu vùng sát bên) thay vì viền đen, để không ra cảm giác tượng đá
function tintOutline(g, x0, y0, w, h, k = 0.4) {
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
  for (const [x, y, r, gg, b] of edge) { g.fillStyle = `rgb(${(r * k) | 0},${(gg * k * 0.85) | 0},${(b * k * 0.8) | 0})`; g.fillRect(x0 + x, y0 + y, 1, 1); }
}

function drawMonkFrame(g, ox, view, o, f) {
  const [b, l, d] = o.robe, [sk, skL, skD] = o.skin, cu = o.cushion;
  const back = view === 'back', side = view === 'side', front = view === 'front';
  const lift = f.lift, bow = f.bow;
  const dark = '#2a1812', brown = '#4a2e1c', blush = '#f2907c', lip = '#b4503c', lipD = '#7a2a22';
  const gold = o.elder ? '#d8a030' : '#f6d060';
  const rr = (x, y, w, h, col) => R(g, ox + x, y, w, h, col);
  const pp = (x, y, col) => P(g, ox + x, y, col);
  const sx = 0;
  // --- đệm ngồi
  rr(5, 35, 22, 1, cu[1]); rr(2, 36, 28, 1, cu[0]); rr(1, 37, 30, 1, cu[0]); rr(2, 38, 28, 1, cu[2]); rr(5, 39, 22, 1, cu[2]);
  for (let k = 4; k < 29; k += 4) pp(k, 37, cu[3]);
  // --- chân khoanh tròn
  [[9, 15], [6, 21], [4, 25], [3, 27], [3, 27], [4, 25], [6, 21], [9, 15]].forEach(([x0, w], i) => {
    const y = 29 + i, xx = x0 + (side ? -1 : 0);
    rr(xx, y, w, 1, i === 0 ? l : i > 5 ? d : b);
    if (i > 0 && i < 6) { rr(xx, y, 2, 1, l); rr(xx + w - 2, y, 2, 1, d); }
  });
  line(g, ox + 9, 31, ox + 16, 35, d, 1); line(g, ox + 23, 31, ox + 17, 35, d, 1);
  rr(8, 33, 4, 1, l); rr(21, 33, 4, 1, l);
  if (front) { rr(10, 34, 5, 2, sk); rr(10, 34, 5, 1, skL); rr(10, 36, 5, 1, skD); rr(17, 34, 5, 2, sk); rr(17, 34, 5, 1, skL); rr(17, 36, 5, 1, skD); }
  // --- thân áo
  const top = 14 - lift;
  for (let y = top; y <= 29; y++) {
    const x0 = (y <= 15 ? 9 : y >= 27 ? 7 : 8) + sx + (side ? 2 : 0), x1 = (y <= 15 ? 22 : y >= 27 ? 24 : 23) + sx - (side ? 2 : 0);
    rr(x0, y, x1 - x0 + 1, 1, y >= 27 ? d : b); rr(x0, y, 1, 1, l); rr(x1 - 1, y, 2, 1, d);
    if (y >= 27) rr(x0, y, 2, 1, b);
  }
  if (!side) {
    for (let y = 22; y <= 28; y++) pp(13, y, d);
    for (let y = 18; y <= 28; y++) { pp(18, y, l); pp(19, y, d); }
  }
  rr(8 + sx, 26, 16, 1, '#7a4a1a'); pp(16 + sx, 27, '#7a4a1a'); pp(17 + sx, 28, '#7a4a1a'); // dây lưng
  // --- đầu + cổ
  const tl = o.tilt || 0;
  const hy = 3 - lift + bow, hx = 11 + tl + sx;
  rr(hx + 3, hy + 11, 4, 2, skD); // cổ
  if (front && !o.elder) {
    // vai phải để trần (bên trái người xem): chữ V da + tay trần
    for (let y = top; y <= 21; y++) { const xe = 15 - (y - top), xl = y <= 15 ? 9 : 8; if (xe >= xl) { rr(xl, y, xe - xl + 1, 1, sk); pp(xl, y, skL); pp(xe + 1, y, gold); } }
    for (let y = top + 1; y <= 22; y++) { rr(5, y, 4, 1, sk); pp(5, y, skL); pp(8, y, skD); }
    for (let i = 0; i < 5; i++) { rr(6 + i, 23 + i, 4, 1, sk); pp(6 + i, 23 + i, skL); pp(9 + i, 23 + i, skD); }
    // tay áo bên kia + hai bàn tay kết ấn trong lòng
    for (let y = top + 1; y <= 22; y++) { rr(23, y, 4, 1, b); pp(23, y, l); pp(26, y, d); }
    for (let i = 0; i < 5; i++) { rr(22 - i, 23 + i, 4, 1, b); pp(22 - i, 23 + i, l); pp(25 - i, 23 + i, d); }
    rr(22, 23, 5, 1, l);
    rr(14, 27, 5, 1, sk); rr(12, 28, 9, 1, sk); rr(12, 29, 9, 1, skD); rr(12, 28, 9, 1, sk); pp(14, 27, skL); pp(15, 26, skL); pp(16, 26, skL); pp(13, 28, skL);
    // chuỗi hạt trên tay phải
    const bx = f.bead ? 1 : 0;
    for (const [px, py] of [[9, 26], [10, 28], [12, 29], [13, 28]]) pp(px + bx * (py > 27 ? 1 : 0), py + (f.bead ? 1 : 0), brown);
  } else if (front) {
    // trưởng lão: áo kín hai vai, dải áo đỏ vàng vắt chéo, chuỗi tràng hạt dài
    for (let y = top + 1; y <= 22; y++) { rr(5, y, 4, 1, b); pp(5, y, l); pp(8, y, d); rr(23, y, 4, 1, b); pp(23, y, l); pp(26, y, d); }
    for (let i = 0; i < 5; i++) { rr(6 + i, 23 + i, 4, 1, b); rr(22 - i, 23 + i, 4, 1, b); pp(6 + i, 23 + i, l); pp(25 - i, 23 + i, d); }
    line(g, ox + 22, top + 1, ox + 10, 25, o.sash, 3); line(g, ox + 22, top + 1, ox + 10, 25, gold, 1);
    for (let i = 0; i < 3; i++) rr(13 + i, 14 - lift + i, 6 - 2 * i, 1, skD);
    rr(14, 27, 5, 1, sk); rr(12, 28, 9, 1, sk); rr(12, 29, 9, 1, skD); pp(15, 26, skL); pp(16, 26, skL); pp(13, 28, skL);
    for (const [px, py] of [[12, 15], [11, 17], [11, 19], [12, 21], [14, 23], [17, 24], [19, 23]]) pp(px, py - lift + (f.bead ? 1 : 0) * (py > 22 ? 1 : 0), brown);
  } else if (back) {
    // nhìn từ sau: vai trần bên phải, tay áo bên trái, nếp lưng áo
    for (let y = top; y <= top + 3; y++) rr(17 + (y - top), y, 6 - (y - top), 1, sk);
    for (let y = top + 1; y <= 22; y++) { rr(5, y, 4, 1, b); pp(5, y, l); pp(8, y, d); rr(23, y, 4, 1, sk); pp(23, y, skL); pp(26, y, skD); }
    for (let i = 0; i < 5; i++) { rr(6 + i, 23 + i, 4, 1, b); pp(6 + i, 23 + i, l); rr(21 - i, 23 + i, 4, 1, sk); pp(24 - i, 23 + i, skD); }
    for (let y = top + 5; y <= 28; y++) pp(15, y, d);
    for (let i = 0; i < 8; i++) { pp(11 + i, top + 6 + i, d); pp(12 + i, top + 6 + i, l); }
    rr(9, 24, 14, 1, d); rr(9, 25, 14, 1, l);
  } else { // side
    for (let y = top + 1; y <= 22; y++) { rr(9 + sx, y, 4, 1, b); pp(9 + sx, y, l); pp(12 + sx, y, d); }
    for (let i = 0; i < 5; i++) { rr(8 + sx - i, 23 + i, 4, 1, b); pp(8 + sx - i, 23 + i, l); }
    rr(2 + sx, 28, 5, 1, sk); rr(2 + sx, 27, 5, 1, skL); rr(2 + sx, 29, 5, 1, skD);
    line(g, ox + 20 + sx, top + 1, ox + 11 + sx, 24, gold, 1);
    for (const [px, py] of [[4, 25], [5, 26], [7, 26]]) pp(px + sx, py + (f.bead ? 1 : 0), brown);
  }
  // đầu (hình bầu dục 11 hàng)
  [[2, 6], [1, 8], [0, 10], [0, 10], [0, 10], [0, 10], [0, 10], [0, 10], [0, 10], [1, 8], [2, 6]].forEach(([o0, w], i) => rr(hx + o0, hy + i, w, 1, sk));
  rr(hx + 2, hy, 3, 1, skL); rr(hx + 1, hy + 1, 2, 1, skL); rr(hx, hy + 2, 1, 6, skL); rr(hx + 9, hy + 2, 1, 7, skD); rr(hx + 8, hy + 1, 1, 1, skD); rr(hx + 7, hy + 9, 2, 1, skD); rr(hx + 5, hy + 10, 1, 1, skD);
  pp(hx + 3, hy + 1, '#fff2dc'); pp(hx + 4, hy + 1, '#fff2dc');
  const brow = o.elder ? '#eeeeea' : brown;
  if (front) {
    rr(hx - 1, hy + 4, 1, 3, sk); rr(hx + 10, hy + 4, 1, 3, skD); pp(hx - 1, hy + 5, skD);
    rr(hx + 1, hy + 3, 3, 1, brow); rr(hx + 6, hy + 3, 3, 1, brow);
    pp(hx + 1, hy + 4, dark); pp(hx + 2, hy + 5, dark); pp(hx + 3, hy + 4, dark); pp(hx + 6, hy + 4, dark); pp(hx + 7, hy + 5, dark); pp(hx + 8, hy + 4, dark);
    pp(hx + 5, hy + 6, skD); pp(hx + 4, hy + 7, skD); pp(hx + 4, hy + 5, skL);
    pp(hx + 1, hy + 6, blush); pp(hx + 8, hy + 6, blush);
    if (f.mouth) { rr(hx + 3, hy + 8, 4, 1, lip); rr(hx + 4, hy + 9, 2, 1, lipD); } else { rr(hx + 3, hy + 8, 4, 1, lip); pp(hx + 2, hy + 7, lip); pp(hx + 7, hy + 7, lip); }
    if (o.elder) { rr(hx + 1, hy + 7, 3, 1, '#f4f4f0'); rr(hx + 6, hy + 7, 3, 1, '#f4f4f0'); rr(hx + 2, hy + 9, 6, 1, '#f4f4f0'); rr(hx + 3, hy + 10, 4, 2, '#f4f4f0'); rr(hx + 4, hy + 12, 2, 1, '#d8d8d2'); if (f.mouth) rr(hx + 4, hy + 8, 2, 1, lipD); }
  } else if (side) {
    rr(hx + 6, hy + 4, 2, 3, skD); pp(hx + 7, hy + 5, skD);
    rr(hx + 1, hy + 3, 3, 1, brow); pp(hx + 1, hy + 4, dark); pp(hx + 2, hy + 5, dark); pp(hx + 3, hy + 4, dark);
    pp(hx - 1, hy + 6, sk); pp(hx - 1, hy + 5, skL); pp(hx, hy + 7, skD); pp(hx + 1, hy + 6, blush);
    if (f.mouth) { rr(hx + 1, hy + 8, 3, 1, lip); rr(hx + 1, hy + 9, 2, 1, lipD); } else rr(hx + 1, hy + 8, 3, 1, lip);
    if (o.elder) { rr(hx, hy + 9, 4, 3, '#f4f4f0'); rr(hx + 1, hy + 7, 3, 1, '#f4f4f0'); }
  } else { // sau gáy
    rr(hx - 1, hy + 4, 1, 3, sk); rr(hx + 10, hy + 4, 1, 3, skD); rr(hx + 6, hy + 3, 3, 6, skD); rr(hx + 3, hy + 9, 5, 2, skD);
  }
}

// atlas nhà sư: view 'front' | 'back' | 'side'; pal: màu áo; opts: {skin, cushion, tilt, elder}
export function makeMonkAtlas(view = 'front', pal = 'saffron', opts = {}) {
  const [c, g] = cv(MFW * MONK_FRAMES.length, MFH);
  const o = {
    robe: MONK_ROBES[pal], skin: MONK_SKIN[opts.skin || 0], cushion: MONK_CUSHION[opts.cushion || 'maroon'],
    tilt: opts.tilt || 0, elder: pal === 'elder', sash: '#c0442e',
  };
  MONK_FRAMES.forEach((f, i) => { drawMonkFrame(g, i * MFW, view, o, f); tintOutline(g, i * MFW, 0, MFW, MFH, 0.4); });
  return { tex: tex(c), frames: MONK_FRAMES.length, w: MFW, h: MFH };
}

// Đồ cúng quanh vòng thiền: lư hương, bát sen, vòng sóng âm
export function makeIncense() {
  const [c, x] = cv(20, 26);
  R(x, 7, 4, 1, 12, '#9a6a34'); R(x, 10, 2, 1, 14, '#9a6a34'); R(x, 13, 5, 1, 11, '#9a6a34');
  P(x, 7, 3, '#ff8a3a'); P(x, 10, 1, '#ffb050'); P(x, 13, 4, '#ff8a3a');
  R(x, 4, 16, 12, 1, '#e0b84c'); R(x, 3, 17, 14, 3, '#b88a2c'); R(x, 3, 17, 14, 1, '#f4d078'); R(x, 5, 20, 10, 2, '#8a5c14'); R(x, 5, 16, 10, 1, '#d8d0c0');
  R(x, 4, 22, 3, 1, '#5a3a0c'); R(x, 13, 22, 3, 1, '#5a3a0c');
  outline(x, 0, 0, 20, 26, '#3a2410');
  return tex(c);
}
export function makeLotusBowl() {
  const [c, x] = cv(24, 20);
  R(x, 6, 5, 4, 7, '#f08aa8'); R(x, 14, 5, 4, 7, '#f08aa8'); R(x, 10, 2, 4, 10, '#f8a8c0'); R(x, 10, 2, 2, 8, '#ffd8e4');
  R(x, 3, 8, 4, 4, '#e07090'); R(x, 17, 8, 4, 4, '#e07090'); P(x, 11, 6, '#ffe070'); P(x, 12, 6, '#ffe070');
  R(x, 3, 12, 18, 2, '#e06a4c'); R(x, 4, 14, 16, 3, '#c0442e'); R(x, 7, 17, 10, 2, '#8a2a1c'); R(x, 4, 14, 3, 3, '#e06a4c');
  outline(x, 0, 0, 24, 20, '#3a1410');
  return tex(c);
}
export function makeRingTex() {
  const [c, x] = cv(128, 128);
  const g = x.createRadialGradient(64, 64, 30, 64, 64, 63);
  g.addColorStop(0, 'rgba(255,214,120,0)'); g.addColorStop(0.55, 'rgba(255,214,120,0.0)'); g.addColorStop(0.78, 'rgba(255,224,140,0.9)'); g.addColorStop(0.9, 'rgba(255,200,100,0.35)'); g.addColorStop(1, 'rgba(255,200,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return tex(c, { smooth: true });
}
