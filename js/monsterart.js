/* Quái Tro: Sâu Mục, Chuột Tro, Quạ Tro, Mẹ Sâu Mục và bọc trứng — pixel-art vẽ bằng code, tất cả quay mặt sang phải (lật hình khi đi sang trái).
 * Cáo Đuôi Lửa dùng lại hình cáo rừng trong art.js, thêm đuôi lửa lúc chạy. Mỗi khung có 1 điểm ảnh đệm để viền tối không bị cắt. */
import { cv, tex, R, P, line, outline, blob, rng } from './art.js';

export const MPPU = 20;
function atlas(frames, W, H, draw, edge = '#1c1418') {
  const [c, x] = cv(W * frames.length, H);
  frames.forEach((name, i) => { x.save(); x.translate(i * W, 0); x.beginPath(); x.rect(0, 0, W, H); x.clip(); draw(x, name, i); x.restore(); outline(x, i * W, 0, W, H, edge); });
  return { tex: tex(c), cols: frames.length, w: W, h: H, frames: Object.fromEntries(frames.map((n, i) => [n, i])), canvas: c };
}
const EYE = '#ff8a30', EYE2 = '#fff0a0';

// ---- Sâu Mục: mình sâu nhiều đốt màu gỗ mục, rêu xanh, mắt đỏ cam như than hồng
const WORM = { l: '#c8b678', m: '#8e7c46', d: '#5e5030', dd: '#382e1c' };
function drawWorm(c, f, o) {
  const r = rng(o.seed), crawl = f.startsWith('crawl'), ph = crawl ? +f.slice(5) * (Math.PI / 2) : 0, pts = [];
  for (let i = 0; i < o.n; i++) {
    const t = i / (o.n - 1), rad = o.r0 + (o.r1 - o.r0) * t;
    let lift = 0;
    if (crawl) lift = Math.max(0, Math.sin(ph + i * 1.15)) * o.amp;
    else if (f === 'gnaw0' || f === 'gnaw1') lift = Math.sin(Math.PI * Math.min(1, t * 1.1)) * o.amp * 1.1 * (1 - t * 0.4);
    else if (f === 'rear') lift = Math.pow(t, 1.7) * o.amp * 3.6;
    else if (f === 'slam') lift = Math.pow(t, 1.5) * o.amp * 4.2 * (1 - 0.8 * Math.max(0, t - 0.8) * 5);
    pts.push([o.x0 + i * o.dx, o.G - rad - lift, rad]);
  }
  pts.forEach(([x, y, rad], i) => {
    const head = i === pts.length - 1; blob(c, x, y, head ? o.headR : rad, WORM, r);
    if (!head) { R(c, x + rad * 0.55, y - rad * 0.8, 1, rad * 1.2, WORM.dd); R(c, x + rad * 0.55 - 1, y - rad * 0.5, 1, rad * 0.6, WORM.l); }   // đường rãnh giữa các đốt
  });
  for (let k = 0; k < o.n * 2; k++) { const [x, y, rad] = pts[(r() * (o.n - 1)) | 0]; const sx = x + (r() - 0.5) * rad, sy = y - rad * (0.3 + r() * 0.5); R(c, sx, sy, 2, 1, r() < 0.6 ? '#6a9a3a' : '#9a9aa2'); }
  const [hx, hy] = pts[pts.length - 1], hr = o.headR, mouthOpen = f === 'gnaw0' || f === 'rear' || f === 'slam';
  for (let e = 0; e < o.eyes; e++) { const ex = hx + hr * (0.15 + 0.3 * (e % 2)), ey = hy - hr * (0.5 - 0.3 * (e >> 1)); R(c, ex, ey, 2, 2, EYE); P(c, ex, ey, EYE2); }
  const mx = hx + hr * 0.7, my = hy + hr * 0.35, mo = mouthOpen ? Math.ceil(hr * 0.45) : 1;   // hàm
  line(c, mx, my - mo, mx + hr * 0.5, my + 1, '#2a1c10', 1); line(c, mx, my + mo, mx + hr * 0.5, my + 2 + mo * 0.4, '#2a1c10', 1);
  if (mouthOpen) R(c, mx, my - mo + 1, hr * 0.3, mo * 2 - 1, '#5a1a14');
  if (f === 'hurt') { R(c, hx + hr * 0.1, hy - hr * 0.4, hr * 0.5, 2, '#fff'); }
}
export function makeWormAtlas() {
  return atlas(['crawl0', 'crawl1', 'crawl2', 'crawl3', 'gnaw0', 'gnaw1', 'rear'], 40, 22, (c, f) => drawWorm(c, f, { n: 6, x0: 6, dx: 5.4, r0: 3.4, r1: 4.5, headR: 5.2, G: 20, amp: 2.8, eyes: 2, seed: 7 }));
}
export function makeMotherAtlas() {
  return atlas(['crawl0', 'crawl1', 'crawl2', 'crawl3', 'rear', 'slam'], 104, 64, (c, f) => {
    drawWorm(c, f, { n: 8, x0: 14, dx: 11.2, r0: 8, r1: 11.5, headR: 13.5, G: 62, amp: 6, eyes: 4, seed: 19 });
    // gai gỗ mục dọc sống lưng
    const r = rng(5); for (let i = 0; i < 9; i++) { const x = 16 + i * 9.5 + r() * 3, y = 62 - 20 - Math.sin(i * 1.2) * 4 - (f === 'rear' ? i * 1.2 : 0); line(c, x, y + 4, x - 1, y - 4 - r() * 3, '#5e5030', 2); P(c, x - 1, y - 5, '#c8b678'); }
  });
}
// bọc trứng trên lưng Mẹ Sâu Mục (hai khung phập phồng)
export function makeSacAtlas() {
  const pal = { l: '#f0fac8', m: '#bcdc7c', d: '#80a444', dd: '#4a6a28' };
  return atlas(['sac0', 'sac1'], 26, 26, (c, f, i) => {
    const r = rng(11), g = i ? 11 : 10; blob(c, 13, 14, g, pal, r);
    for (const [x, y] of [[9, 12], [15, 16], [12, 19]]) { blob(c, x, y, 2.4, { l: '#a8c860', m: '#6e9438', d: '#3e5a20', dd: '#2a3c14' }, null); P(c, x + 1, y - 1, '#ff8a30'); }
    line(c, 6, 9, 11, 13, '#5a7a30', 1); line(c, 19, 8, 15, 12, '#5a7a30', 1); line(c, 13, 5, 13, 9, '#5a7a30', 1);
  });
}

// ---- Chuột Tro
const RAT = { l: '#b4b4be', m: '#82828e', d: '#585864', dd: '#363640' };
export function makeRatAtlas() {
  return atlas(['run0', 'run1', 'gnaw0', 'gnaw1'], 34, 22, (c, f) => {
    const r = rng(23), G = 20, sit = f.startsWith('gnaw'), s1 = f === 'run1' || f === 'gnaw1';
    if (!sit) {
      line(c, 6, 14, 1, 9 + (s1 ? 2 : 0), '#d89a9a', 1); line(c, 1, 9 + (s1 ? 2 : 0), 0, 5 + (s1 ? 2 : 0), '#d89a9a', 1);                       // đuôi
      const sp = f === 'run0' ? 3 : 0;
      R(c, 7 - sp, 17, 3, 3, RAT.d); R(c, 11 + sp, 18, 3, 2, RAT.d); R(c, 20 + sp, 17, 3, 3, RAT.d); R(c, 24 - sp, 18, 3, 2, RAT.d);              // chân
      blob(c, 12, 13, 5.4, RAT, r); blob(c, 19, 13, 4.8, RAT, r); blob(c, 26, 12, 4, RAT, r); blob(c, 30, 13, 2.3, RAT, r);
      blob(c, 24, 7.4, 2.8, { l: '#f0b4b4', m: '#d88a8a', d: '#a85a62', dd: '#6a3a40' }, null); R(c, 23, 6, 1, 2, '#2a1a1a');
      R(c, 27, 10, 2, 2, EYE); P(c, 27, 10, EYE2); P(c, 32, 13, '#2a1418');
      for (let k = 0; k < 5; k++) R(c, 8 + r() * 14, 10 + r() * 3, 2, 1, '#a8a8b2');
    } else {
      line(c, 8, 18, 3, 16, '#d89a9a', 1); line(c, 3, 16, 1, 12, '#d89a9a', 1);
      blob(c, 12, 16, 5.2, RAT, r); R(c, 8, 19, 5, 2, RAT.d); R(c, 14, 19, 5, 2, RAT.d);
      blob(c, 15, 10.5, 4.4, RAT, r); blob(c, 21, 6.4, 3.8, RAT, r); blob(c, 25, 7.4, 2.2, RAT, r);
      blob(c, 19, 2.8, 2.6, { l: '#f0b4b4', m: '#d88a8a', d: '#a85a62', dd: '#6a3a40' }, null);
      R(c, 22, 5, 2, 2, EYE); P(c, 22, 5, EYE2); P(c, 27, 7, '#2a1418');
      R(c, 20 + (s1 ? 2 : 0), 11, 5, 3, RAT.m); R(c, 24 + (s1 ? 1 : 0), 10 + (s1 ? 1 : 0), 2, 3, '#e0c070');   // hai chân trước ôm hạt thóc
      P(c, 26, 9, '#2a1a1a');
    }
  });
}

// ---- Quạ Tro
const CROW = { l: '#6e6e82', m: '#464656', d: '#2c2c38', dd: '#1a1a22' };
export function makeCrowAtlas() {
  return atlas(['stand', 'peck', 'fly0', 'fly1', 'dive'], 38, 34, (c, f) => {
    const r = rng(31), G = 32;
    const body = (x, y) => { blob(c, x, y, 6.4, CROW, r); blob(c, x + 6, y - 2, 5, CROW, r); };
    const tail = (x, y, dy) => { R(c, x - 9, y + dy, 9, 3, CROW.d); R(c, x - 11, y + dy + 1, 4, 2, CROW.dd); };
    const head = (x, y, down) => {
      blob(c, x, y, 4.4, CROW, r);
      R(c, x + 3, y - 1 + (down ? 2 : 0), 7, 3, '#4a3a30'); R(c, x + 8, y + (down ? 3 : 0), 3, 2, '#e0a040');   // mỏ
      R(c, x + 1, y - 2, 2, 2, EYE); P(c, x + 1, y - 2, EYE2);
    };
    if (f === 'stand') { R(c, 15, 26, 2, 6, '#5a4a38'); R(c, 21, 26, 2, 6, '#5a4a38'); R(c, 13, 31, 5, 1, '#5a4a38'); R(c, 19, 31, 5, 1, '#5a4a38'); tail(10, 21, 1); body(17, 20); head(27, 11, false); }
    else if (f === 'peck') { R(c, 15, 26, 2, 6, '#5a4a38'); R(c, 21, 26, 2, 6, '#5a4a38'); R(c, 13, 31, 5, 1, '#5a4a38'); R(c, 19, 31, 5, 1, '#5a4a38'); tail(9, 17, -2); body(16, 19); head(28, 23, true); }
    else if (f === 'fly0') {   // cánh giương lên
      tail(11, 20, 2); body(18, 19); head(28, 14, false);
      for (let k = 0; k < 6; k++) line(c, 17 - k * 1.2, 15, 7 - k * 1.6 + k * 0.6, 2 + k * 1.2, k % 2 ? CROW.d : CROW.m, 2);
      line(c, 18, 15, 30, 3, CROW.d, 3); line(c, 15, 15, 24, 1, CROW.m, 2);
    } else if (f === 'fly1') {  // cánh vỗ xuống
      tail(11, 20, 2); body(18, 17); head(28, 12, false);
      line(c, 17, 20, 6, 30, CROW.d, 3); line(c, 20, 21, 12, 32, CROW.m, 2); line(c, 20, 21, 29, 31, CROW.d, 3); line(c, 18, 20, 4, 27, CROW.m, 2);
    } else {                    // sà xuống, cánh xếp ra sau
      for (let k = 0; k < 5; k++) line(c, 22 - k, 12 + k * 0.5, 4 + k, 8 + k * 2.4, CROW.d, 2);
      body(17, 20); R(c, 6, 25, 5, 3, CROW.d); head(29, 26, true); R(c, 22, 29, 1, 3, '#5a4a38'); R(c, 18, 28, 1, 3, '#5a4a38');
    }
  });
}

// ---- Cáo Đuôi Lửa: chỉ là một dải lửa hình giọt nước dựng sẵn, gắn vào đuôi cáo lúc chạy (xem monsters.js)
export function makeFoxFlameAtlas() {
  return atlas(['f0', 'f1', 'f2'], 22, 26, (c, f, i) => {
    const sway = [0, 1.4, -1.2][i];
    for (let y = 0; y < 22; y++) {
      const t = y / 22, w = Math.round(2 + 7 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.15 * t)), cx = 11 + sway * (1 - t);
      const col = t < 0.28 ? '#fff2b0' : t < 0.5 ? '#ffc84a' : t < 0.78 ? '#ff7a22' : '#c8321a';
      R(c, cx - w / 2, 24 - y - 1, w, 1, col);
    }
    R(c, 10 + sway * 0.3, 20, 2, 3, '#fff8d8');
  }, '#7a1a0a');
}
