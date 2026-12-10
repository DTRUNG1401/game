/* Bố cục bản đồ (thuần dữ liệu + hàm truy vấn, không dùng đồ hoạ):
 * từ TRÁI sang PHẢI:  thung lũng phía tây (chùa, hồ sen, rừng tre)  →  đồi nhà sư  →  làng + trại  →  khu đấu tập  →  đồng ruộng/nông trại
 * phía nam là khu cắm trại lớn; phía bắc là núi. Lưới ô 1x1, x phải, z xuống màn hình. */
import * as THREE from '../lib/three.module.min.js';

// ---------------------------------------------------------------- Hằng số thế giới
export const WORLD = { X0: -98, Z0: -52, W: 182, D: 87 };            // lưới ô 1x1: x -98..84, z -52..35
export const PLAY = { xmin: -80, xmax: 66, zmin: -14.5, zmax: 22.5 };   // vùng được đi lại
export const POND = { cx: 0, cz: -8, rx: 8.2, rz: 3.7 };
export const LAKE = { cx: -55, cz: 8.5, rx: 8.5, rz: 4.6 };           // hồ sen phía tây
export const WATERS = [POND, LAKE];
export const PLAZA = { cx: -27.2, cz: -2.4, rx: 4.4, rz: 3.7 };       // sân thiền của các nhà sư (giữ nguyên chỗ cũ)
export const TEMPLE = { cx: -70, cz: -6, rx: 5.2, rz: 4.4 };          // đồi chùa ở cuối thung lũng
export const FIRE = new THREE.Vector3(-4.5, 0, 0.5);                  // đống lửa chính của làng
export const CAMP2 = new THREE.Vector3(-1, 0, 17.5);                  // đống lửa lớn của khu cắm trại phía nam
export const BRIDGE = { z: -8, half: 9.8, hw: 0.9, peak: 0.95 };
export const ARENA = { x0: 9.5, x1: 22.5, z0: -5, z1: 8.5 };           // khu đấu tập (sân cát có hàng rào)
export const PITCH = THREE.MathUtils.degToRad(40.5);                  // góc nghiêng camera
export const TILT = -PITCH * 0.62;                                    // sprite ngả ra sau một chút để đỡ bị ép dẹt khi nhìn từ trên xuống
// [x, z, loại]: 'dummy' = hình nộm gỗ, 'target' = bia tập bắn
export const DUMMY_SPOTS = [
  [12.4, -2.3, 'dummy'], [16, -3.0, 'dummy'], [19.6, -2.3, 'dummy'],
  [12.4, 5.6, 'dummy'], [16, 6.3, 'dummy'], [19.6, 5.6, 'dummy'],
  [21.3, -3.2, 'target'], [21.3, 5.6, 'target'],
];

export const inEllipse = (x, z, e, pad = 0) => ((x - e.cx) / (e.rx + pad)) ** 2 + ((z - e.cz) / (e.rz + pad)) ** 2;
export const inWater = (x, z, pad = 0) => WATERS.some((w) => inEllipse(x, z, w, pad) < 1);

// ---------------------------------------------------------------- Đường mòn (đường gấp khúc) để vẽ đất và tránh đặt cỏ/hoa lên
export const PATHS = [
  [[0.5, 12.5], [0.8, 8], [-1, 5], [-2.8, 2.6], [-4.5, 0.5]],                       // từ phía nam lên đống lửa
  [[-4.5, 0.5], [-7.5, -2.5], [-9.6, -6.2], [-10, -8]],
  [[-1, 5.2], [3, 3.4], [6.3, 0.8]],                                                // nhánh sang khu đấu tập
  [[6.3, 0.8], [7.6, -2.6], [8.2, -6.4], [10.4, -8]],                               // vòng phía tây sân tập lên nhà phía đông
  [[-10, -8], [-12, -9], [-13.2, -9.2]],                                            // tới nhà phía tây
  [[10.4, -8], [12.4, -9], [13.2, -9.2]],                                           // tới nhà phía đông
  [[-4.5, 0.5], [-7, 3.8], [-10.5, 6.8], [-13.4, 9.2], [-13.6, 10]],                // tới nhà tây-nam
  [[0.8, 8], [3, 8.6], [4.6, 9.4]],                                                 // nhánh ra giếng
  [[6.3, 0.8], [9.5, 0.8], [22.5, 0.8], [26, 0.8], [64, 0.8]],                      // đường chính ra khu đấu tập và đồng ruộng
  [[24.3, -11], [24.3, 12]], [[33.75, -10], [33.75, 10]], [[39.95, -10], [39.95, 10]], [[48.45, -10], [48.45, 10]], [[56.95, -10], [56.95, 10]], // lối giữa các thửa
  [[-10.5, 6.8], [-16, 5.2], [-22, 2.6], [-26.6, -0.6]],                            // lối lên đồi nhà sư
  [[-31.6, -2.4], [-36, -2], [-42, -1], [-48, -0.4], [-54, -0.6], [-60, -2.4], [-64.4, -4.6]], // đường hành hương xuống thung lũng, tới chùa
  [[-42, -1], [-40.6, 5], [-41, 11], [-40.6, 16.4]],                                // nhánh tới nhà ẩn sĩ
  [[0.5, 12.5], [0.4, 17.5]],                                                       // xuống khu cắm trại
  [[0.4, 17.5], [-6, 16.4], [-13, 15.6]], [[0.4, 17.5], [8, 17.4], [14, 17.6], [21, 18.4]], // trong khu cắm trại
  [[-13, 15.6], [-26, 14.2], [-34, 13.4]],                                          // nối khu cắm trại tới đồi và thung lũng phía nam
  [[21, 18.4], [24.3, 12]],                                                         // nối khu cắm trại tới nông trại
  [[16, 8.5], [14, 14], [8, 17.4]],                                                 // từ sân tập xuống trại
];

// Nhà ở (mỗi mục: x, z, màu mái, hạt giống, cỡ)
export const HOUSES = [
  [-13.2, -10.6, '#b8452f', 1, 1.12], [13.2, -10.6, '#3f6fa6', 2, 1.12], [-13.6, 8.6, '#c9892b', 3, 1.12],
  [24.5, -12.6, '#8a3a2a', 7, 1.4], [31.5, -12.6, '#3f8a6a', 8, 1.12],
  [54.8, -12.6, '#7a4a8a', 9, 1.12],                       // nhà nông phía đông
  [-40.8, 16.8, '#8a6a3a', 10, 0.95],                      // nhà ẩn sĩ
];
// Công trình lớn khác (chỉ để tránh đặt cỏ/cây lên): [x, z, nửa chiều rộng]
export const BLOCKS = [[17.6, -12.4, 2.0], [41.5, -12.4, 3.6], [47.4, -12.6, 1.8], [-70, -6, 3.4], [-38.5, -1.4, 3.4]];
export const nearHouse = (x, z, pad = 0) =>
  HOUSES.some(([hx, hz]) => Math.abs(x - hx) < 3.4 + pad && z > hz - 3.2 - pad && z < hz + 1.8 + pad) ||
  BLOCKS.some(([bx, bz, hw]) => Math.abs(x - bx) < hw + pad && z > bz - 3.2 - pad && z < bz + 1.8 + pad);

// Đĩa đất nện: [x, z, bán kính]
export const DIRT_DISCS = [
  [FIRE.x, FIRE.z, 4.4], [-27.2, -2.4, 2.2],
  [CAMP2.x, CAMP2.z, 8.0], [9.5, 17.5, 4.6], [-10.5, 18.8, 3.4], [16, 14.2, 2.4],
  [-40.8, 18.4, 3.0], [-64.2, -4.6, 2.2],
];

function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}
// Chỉ mục đoạn đường theo ô: mỗi ô chỉ giữ các đoạn nằm trong vòng 2 đơn vị (nhanh hơn hẳn khi vẽ nền)
const SEGS = [];
for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) SEGS.push([p[i], p[i + 1]]);
const PIDX = new Array(WORLD.W * WORLD.D);
for (const [a, b] of SEGS) {
  const x0 = Math.floor(Math.min(a[0], b[0]) - 3 - WORLD.X0), x1 = Math.floor(Math.max(a[0], b[0]) + 3 - WORLD.X0);
  const z0 = Math.floor(Math.min(a[1], b[1]) - 3 - WORLD.Z0), z1 = Math.floor(Math.max(a[1], b[1]) + 3 - WORLD.Z0);
  for (let iz = Math.max(0, z0); iz <= Math.min(WORLD.D - 1, z1); iz++) for (let ix = Math.max(0, x0); ix <= Math.min(WORLD.W - 1, x1); ix++) {
    if (distSeg(WORLD.X0 + ix + 0.5, WORLD.Z0 + iz + 0.5, a, b) < 2.75) (PIDX[iz * WORLD.W + ix] ||= []).push([a, b]);
  }
}
export function pathDist(x, z) {
  const ix = Math.floor(x - WORLD.X0), iz = Math.floor(z - WORLD.Z0);
  const list = ix >= 0 && iz >= 0 && ix < WORLD.W && iz < WORLD.D ? PIDX[iz * WORLD.W + ix] : null;
  if (!list) return 99;
  let m = 99;
  for (const [a, b] of list) m = Math.min(m, distSeg(x, z, a, b));
  return m;
}
export function dirtAmount(x, z) { // >0 là đất
  let v = 1.0 - pathDist(x, z);
  for (const [cx, cz, r] of DIRT_DISCS) { const d = r - Math.hypot(x - cx, z - cz) - 0.6; if (d > v) v = d; }
  return v;
}

// ---------------------------------------------------------------- Chiều cao địa hình
const qh = (v) => Math.round(v / 0.4) * 0.4;
const HILLS = [
  // đồi nhà sư (giữ nguyên)
  [-27, -2, 7.5, 2.1], [-30.5, 7, 5, 1.6], [-23, 11, 4, 1.0], [-22.5, -10, 4.5, 1.4], [-30, -9, 4, 1.1],
  // thung lũng phía tây: các gò thấp bao quanh rừng tre, hồ và chùa
  [-40, -11, 5.5, 1.2], [-47, -12.5, 5, 1.5], [-52, -11, 5, 1.0], [-61, -12.5, 4.5, 1.3],
  [-46, 17, 5, 1.0], [-36, 20, 4.5, 1.1], [-62, 19.5, 5, 1.2], [-72, 16, 5.5, 1.5], [-77, 6, 4, 1.2], [-70, 22, 4, 1.0],
];
function plateau(u, top, h) { // đồi bằng phẳng có bậc thang thoải bao quanh
  if (u < 1) return top;
  if (u < 1.35) return Math.max(h, top - 0.4);
  if (u < 1.8) return Math.max(h, top - 0.8);
  if (u < 2.25) return Math.max(h, top - 1.2);
  if (u < 2.7) return Math.max(h, top - 1.6);
  return h;
}
function hillH(wx, wz) {
  if (wx > -18) return 0;
  let h = 0;
  for (const [cx, cz, r, a] of HILLS) h += a * Math.exp(-((wx - cx) ** 2 + (wz - cz) ** 2) / (r * r));
  h *= Math.min(1, (-18 - wx) / 3);
  h = qh(h); if (h < 0.4) h = 0;
  const u = inEllipse(wx, wz, PLAZA);
  if (u < 1) return 2.0;
  if (u < 1.35) return Math.max(h, 1.6);
  if (u < 1.8) return Math.max(h, 1.2);
  const t = inEllipse(wx, wz, TEMPLE);
  if (t < 2.7) return plateau(t, 2.0, h);
  return h;
}
const PEAKS = [
  [-26, -36, 15, 7], [-2, -44, 17, 8.5], [22, -40, 15, 7], [42, -32, 12, 6], [-44, -28, 11, 6], [10, -30, 9, 3.5], [-12, -32, 9, 3.5],
  [-62, -38, 14, 7.5], [-84, -30, 12, 6.5], [-70, -26, 8, 3.5], [64, -38, 14, 7], [80, -30, 11, 6], [54, -28, 8, 3.5], [-94, -8, 9, 4.5], [78, 4, 9, 4.5],
];
function mountainH(wx, wz, d) {
  let h = Math.min(4.6, 0.8 + 0.7 * d) + (Math.sin(wx * 0.9 + wz * 0.4) * Math.cos(wz * 0.8) * 0.5 + 0.5) * 0.9;
  for (const [cx, cz, r, a] of PEAKS) h += a * Math.exp(-((wx - cx) ** 2 + (wz - cz) ** 2) / (r * r));
  return Math.min(12.4, h);
}
export function tileHeight(wx, wz) {
  for (const w of WATERS) { const e = inEllipse(wx, wz, w); if (e < 0.62) return -0.95; if (e < 1.0) return -0.5; }
  const dxo = Math.max(PLAY.xmin - wx, wx - PLAY.xmax, 0), dzs = Math.max(wz - PLAY.zmax, 0), dzn = Math.max(PLAY.zmin - wz, 0);
  const o = Math.max(dxo, dzs, dzn);
  if (o <= 0) return hillH(wx, wz);
  const n = Math.sin(wx * 1.7) * Math.cos(wz * 1.3) * 0.5 + 0.5;
  let h = Math.min(3.2, 0.8 + 0.5 * Math.max(dxo, dzs) + n * 0.4);
  if (dzs >= dxo && dzs > dzn) h = Math.min(h, 0.4 + 0.15 * dzs);
  if (dxo <= 0 && dzs <= 0) h = 0;
  if (dzn > 0) h = Math.max(h, mountainH(wx, wz, dzn));
  return qh(h);
}
// Bảng độ cao theo ô (tính một lần)
let HGRID = null;
export function heightGrid() {
  if (!HGRID) {
    const { W, D, X0, Z0 } = WORLD;
    HGRID = new Float32Array(W * D);
    for (let iz = 0; iz < D; iz++) for (let ix = 0; ix < W; ix++) HGRID[iz * W + ix] = tileHeight(X0 + ix + 0.5, Z0 + iz + 0.5);
  }
  return HGRID;
}
export function heightAtTile(wx, wz) {
  const ix = Math.floor(wx - WORLD.X0), iz = Math.floor(wz - WORLD.Z0);
  if (ix < 0 || iz < 0 || ix >= WORLD.W || iz >= WORLD.D) return tileHeight(Math.floor(wx) + 0.5, Math.floor(wz) + 0.5);
  return heightGrid()[iz * WORLD.W + ix];
}
export function bridgeY(x) { const u = x / BRIDGE.half; return Math.max(0, BRIDGE.peak * (1 - u * u)); }
export function onBridge(x, z) { return Math.abs(z - BRIDGE.z) < BRIDGE.hw - 0.15 && Math.abs(x) < BRIDGE.half - 0.2; }
export function groundY(x, z) {
  if (onBridge(x, z)) return bridgeY(x);
  if (x > -18 || x < PLAY.xmin || z < PLAY.zmin || z > PLAY.zmax) return 0;
  return Math.max(0, heightAtTile(x, z));
}

// ---------------------------------------------------------------- Thửa ruộng
// Mỗi thửa là hình chữ nhật thẳng hàng; cây trồng thành hàng thẳng theo trục x, cách nhau `sp` theo z, bắt đầu từ row0
// ridge/furrow: màu luống và rãnh đất khi vẽ nền; soil=false: thửa là cỏ (vườn cây ăn quả, đồng hoa)
export const PLOTS = [
  { crop: 'wheat',     x0: 26,   x1: 33,   z0: -8.5, z1: -1.6, row0: -8.0, sp: 0.55, ridge: '#c9a845', furrow: '#a8862a' },
  { crop: 'sunflower', x0: 34.5, x1: 39.2, z0: -8.5, z1: -1.6, row0: -7.6, sp: 1.2,  ridge: '#7a5230', furrow: '#5c3e22' },
  { crop: 'corn',      x0: 40.7, x1: 47.7, z0: -8.5, z1: -1.6, row0: -7.7, sp: 1.15, ridge: '#8a6e3a', furrow: '#64502a' },
  { crop: 'rice',      x0: 49.2, x1: 56.2, z0: -8.5, z1: -1.6, row0: -8.0, sp: 0.7,  ridge: '#5fb6b0', furrow: '#4a9aa0', water: true },
  { crop: 'orchard',   x0: 57.7, x1: 64.4, z0: -8.5, z1: -1.6, row0: -7.2, sp: 2.5,  soil: false },
  { crop: 'pumpkin',   x0: 26,   x1: 33,   z0: 1.8,  z1: 8.8,  row0: 2.6,  sp: 1.5,  ridge: '#86603a', furrow: '#684826' },
  { crop: 'veg',       x0: 34.5, x1: 39.2, z0: 1.8,  z1: 8.8,  row0: 2.4,  sp: 0.6,  ridge: '#6cae3c', furrow: '#4a8a30' },
  { crop: 'cabbage',   x0: 40.7, x1: 47.7, z0: 1.8,  z1: 8.8,  row0: 2.6,  sp: 1.0,  ridge: '#7a5a34', furrow: '#5a3e22' },
  { crop: 'tomato',    x0: 49.2, x1: 56.2, z0: 1.8,  z1: 8.8,  row0: 2.5,  sp: 1.1,  ridge: '#6e4a2c', furrow: '#503420' },
  { crop: 'flowers',   x0: 57.7, x1: 64.4, z0: 1.8,  z1: 8.8,  row0: 2.4,  sp: 0.9,  soil: false },
];
export function farmPlot(x, z) {
  if (x < 25.5 || x > 65) return -1;
  for (let i = 0; i < PLOTS.length; i++) { const p = PLOTS[i]; if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return i; }
  return -1;
}
// Mương nước tưới tiêu chạy dọc phía bắc các thửa (vẽ lên nền)
export const CHANNEL = { z: -10.1, x0: 24.4, x1: 64.4, hw: 0.45 };
export function channelDist(x, z) { // khoảng cách tới mặt nước mương (âm = ở trong)
  if (x < CHANNEL.x0 - CHANNEL.hw || x > CHANNEL.x1 + CHANNEL.hw) return 9;
  const dz = Math.abs(z - CHANNEL.z) - CHANNEL.hw;
  const ex = Math.max(CHANNEL.x0 - x, x - CHANNEL.x1, 0);
  return ex > 0 ? Math.hypot(ex, Math.max(dz, 0)) : dz;
}
export const inArena = (x, z, pad = 0) => x > ARENA.x0 - pad && x < ARENA.x1 + pad && z > ARENA.z0 - pad && z < ARENA.z1 + pad;

// ---------------------------------------------------------------- Tên các khu vực (hiện thông báo khi bước vào)
export const ZONES = [
  { name: 'Chùa trên đồi', test: (x, z) => inEllipse(x, z, TEMPLE, 1.4) < 1 },
  { name: 'Hồ Sen', test: (x, z) => inEllipse(x, z, LAKE, 1.5) < 1 },
  { name: 'Sân thiền của các nhà sư', test: (x, z) => inEllipse(x, z, PLAZA, 1.2) < 1 },
  { name: 'Khu đấu tập', test: (x, z) => inArena(x, z, 1.5) },
  { name: 'Đồng ruộng & nông trại', test: (x, z) => x > 24 },
  { name: 'Khu cắm trại', test: (x, z) => z > 12.5 && x > -16 && x < 24 },
  { name: 'Thung lũng Thiền', test: (x) => x < -36 },
  { name: 'Đồi nhà sư', test: (x) => x < -18 },
  { name: 'Làng Xanh', test: () => true },
];
export function zoneName(x, z) { for (const zn of ZONES) if (zn.test(x, z)) return zn.name; return ''; }
