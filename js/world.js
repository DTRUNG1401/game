/* Môi trường 2.5D: địa hình khối (voxel) phủ texture pixel, ao nước, cầu đá, rừng sprite, trại lửa, ánh sáng. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import { Particles, makeAmbient } from './fx.js';

// ---------------------------------------------------------------- Hằng số thế giới
export const WORLD = { W: 100, D: 76, X0: -50, Z0: -52 };          // lưới ô 1x1, x -50..50, z -52..24
export const PLAY = { xmin: -34, xmax: 34, zmin: -14.5, zmax: 15.5 };  // vùng được đi lại (làng ở giữa, đồi phía tây, cánh đồng phía đông, núi phía bắc)
export const POND = { cx: 0, cz: -8, rx: 8.2, rz: 3.7 };
export const PLAZA = { cx: -27.2, cz: -2.4, rx: 4.4, rz: 3.7 };   // sân thiền trên đồi phía tây (bằng phẳng)
export const FIRE = new THREE.Vector3(-4.5, 0, 0.5);
export const BRIDGE = { z: -8, half: 9.8, hw: 0.9, peak: 0.95 };
export const DUMMY_SPOTS = [[6.2, 0.2], [8.6, -2.2], [8.9, 2.8], [4.4, -3.0]];
export const PITCH = THREE.MathUtils.degToRad(40.5);               // góc nghiêng camera
export const TILT = -PITCH * 0.62;                                   // sprite ngả ra sau một chút để đỡ bị ép dẹt khi nhìn từ trên xuống

const SUN = new THREE.Color(1.0, 0.96, 0.86);

const inEllipse = (x, z, e, pad = 0) => ((x - e.cx) / (e.rx + pad)) ** 2 + ((z - e.cz) / (e.rz + pad)) ** 2;

// Đường mòn (đường gấp khúc) để vẽ đất và tránh đặt cỏ/hoa lên
const PATHS = [
  [[0.5, 12.5], [0.8, 8], [-1, 5], [-2.8, 2.6], [-4.5, 0.5]],
  [[-4.5, 0.5], [-7.5, -2.5], [-9.6, -6.2], [-10, -8]],
  [[-1, 5.2], [3, 3.4], [6.3, 0.4]],
  [[6.3, 0.4], [10, -2.8], [10.6, -6.8], [10.4, -8]],
  [[-10, -8], [-12, -9], [-13.2, -9.2]],                       // tới nhà phía tây
  [[10.4, -8], [12.4, -9], [13.2, -9.2]],                      // tới nhà phía đông
  [[-4.5, 0.5], [-7, 3.8], [-10.5, 6.8], [-13.4, 9.2], [-13.6, 10]], // tới nhà tây-nam
  [[0.8, 8], [3, 8.6], [4.6, 9.4]],                            // nhánh ra giếng
  [[6.3, 0.4], [14, 1], [22, 0.8], [33, 0.6]],                 // đường ra cánh đồng
  [[27.75, -13], [27.75, 0.6], [27.75, 10]],                   // lối giữa các thửa ruộng
  [[-10.5, 6.8], [-16, 5.2], [-22, 2.6], [-26.6, -0.6]],       // lối lên đồi
  [[0.5, 12.5], [0.4, 15.5]],
];
const HOUSES = [[-13.2, -10.6, '#b8452f', 1, 1.12], [13.2, -10.6, '#3f6fa6', 2, 1.12], [-13.6, 8.6, '#c9892b', 3, 1.12], [24.5, -12.6, '#8a3a2a', 7, 1.4], [31.5, -12.6, '#3f8a6a', 8, 1.12]];
const nearHouse = (x, z, pad = 0) => HOUSES.some(([hx, hz]) => Math.abs(x - hx) < 3.4 + pad && z > hz - 3.2 - pad && z < hz + 1.8 + pad);
const DIRT_DISCS = [[FIRE.x, FIRE.z, 3.4], [6.8, 0.2, 4.4], [-27.2, -2.4, 2.2]];
function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}
function pathDist(x, z) {
  let m = 99;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) m = Math.min(m, distSeg(x, z, p[i], p[i + 1]));
  return m;
}
function dirtAmount(x, z) { // >0 là đất
  let v = 1.0 - pathDist(x, z);
  for (const [cx, cz, r] of DIRT_DISCS) v = Math.max(v, r - Math.hypot(x - cx, z - cz) - 0.6);
  return v;
}

// ---------------------------------------------------------------- Chiều cao địa hình
const qh = (v) => Math.round(v / 0.4) * 0.4;
const HILLS = [[-27, -2, 7.5, 2.1], [-30.5, 7, 5, 1.6], [-23, 11, 4, 1.0], [-22.5, -10, 4.5, 1.4], [-30, -9, 4, 1.1]];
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
  return h;
}
const PEAKS = [[-26, -36, 15, 7], [-2, -44, 17, 8.5], [22, -40, 15, 7], [42, -32, 12, 6], [-44, -28, 11, 6], [10, -30, 9, 3.5], [-12, -32, 9, 3.5]];
function mountainH(wx, wz, d) {
  let h = Math.min(4.6, 0.8 + 0.7 * d) + (Math.sin(wx * 0.9 + wz * 0.4) * Math.cos(wz * 0.8) * 0.5 + 0.5) * 0.9;
  for (const [cx, cz, r, a] of PEAKS) h += a * Math.exp(-((wx - cx) ** 2 + (wz - cz) ** 2) / (r * r));
  return Math.min(12.4, h);
}
function tileHeight(wx, wz) {
  const e = inEllipse(wx, wz, POND);
  if (e < 0.62) return -0.95;
  if (e < 1.0) return -0.5;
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
export function heightAtTile(wx, wz) { return tileHeight(Math.floor(wx) + 0.5, Math.floor(wz) + 0.5); }
export function bridgeY(x) { const u = x / BRIDGE.half; return Math.max(0, BRIDGE.peak * (1 - u * u)); }
export function onBridge(x, z) { return Math.abs(z - BRIDGE.z) < BRIDGE.hw - 0.15 && Math.abs(x) < BRIDGE.half - 0.2; }
export function groundY(x, z) {
  if (onBridge(x, z)) return bridgeY(x);
  if (x > -18 || x < PLAY.xmin || z < PLAY.zmin || z > PLAY.zmax) return 0;
  return hillH(Math.floor(x) + 0.5, Math.floor(z) + 0.5);
}
// Thửa ruộng: 0 lúa mì, 1 hướng dương, 2 bí ngô, 3 rau non; -1 là không phải ruộng
// Mỗi thửa là hình chữ nhật thẳng hàng; cây trồng thành hàng thẳng theo trục x, cách nhau `sp` theo z, bắt đầu từ z0
export const PLOTS = [
  { x0: 20, x1: 27, z0: -8.5, z1: -1.6, row0: -8.0, sp: 0.55 },   // lúa mì
  { x0: 28.5, x1: 33.2, z0: -8.5, z1: -1.6, row0: -7.6, sp: 1.2 }, // hướng dương
  { x0: 20, x1: 27, z0: 1.8, z1: 8.8, row0: 2.6, sp: 1.5 },       // bí ngô
  { x0: 28.5, x1: 33.2, z0: 1.8, z1: 8.8, row0: 2.4, sp: 0.6 },   // rau non
];
export function farmPlot(x, z) {
  for (let i = 0; i < PLOTS.length; i++) { const p = PLOTS[i]; if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return i; }
  return -1;
}

// ---------------------------------------------------------------- Texture mặt đất
// Hoa văn sân thiền (mạn-đà-la): tâm sen, vòng đỏ, vòng vàng, chỗ ngồi, cánh sen, viền
function plazaColor(wx, wz, r) {
  const dx = (wx - PLAZA.cx) / PLAZA.rx, dz = (wz - PLAZA.cz) / PLAZA.rz;
  const u = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  const sand = ['#ead8a2', '#e2cc92', '#f0e0b0'][(r() * 3) | 0];
  if (u > 0.94) return r() < 0.5 ? '#d9b36a' : '#c99b50';
  if (u > 0.9) return '#a23838';
  if (u > 0.8) { const k = Math.sin(a * 12); return k > 0.4 ? '#f2a94a' : k < -0.7 ? '#e8c66a' : sand; }
  if (u > 0.76) return '#d8a030';
  if (u > 0.62) return Math.sin(a * 8 + 0.4) > 0.55 ? '#f6e8c0' : '#f3e6bc';
  if (u > 0.58) return '#d8a030';
  if (u > 0.26) return Math.abs(Math.sin(a * 4)) < 0.12 ? '#e0b860' : sand;
  if (u > 0.2) return '#a23838';
  return u < 0.09 ? '#d8a030' : '#f4e4b0';
}

function paintGround() {
  const S = 20, [c, x] = A.cv(WORLD.W * S, WORLD.D * S), r = A.rng(4242);
  const greens = ['#a9d44a', '#8cc441', '#74b23e', '#5ea03a', '#488c36', '#38752f'];
  const treeShade = [[11, -1.5, 3.4], [13.5, 3, 2.6], [-12, -2, 3.2], [-14, 4, 2.6], [-9.5, 5.5, 2.2], [-10.5, -6, 2.4], [11, -6.5, 2.4]];
  const B = 4; // khối 4x4 px để nền mượt mà vẫn pixel
  for (let py = 0; py < c.height; py += B) {
    for (let px = 0; px < c.width; px += B) {
      const wx = WORLD.X0 + (px + B / 2) / S, wz = WORLD.Z0 + (py + B / 2) / S;
      const j = (r() - 0.5) * 0.35;
      let col;
      const out = wx < PLAY.xmin || wx > PLAY.xmax || wz < PLAY.zmin || wz > PLAY.zmax;
      const e = inEllipse(wx, wz, POND);
      if (e < 1.0) { // đáy ao
        const t = Math.min(1, (1 - e) * 1.6 + j * 0.3);
        col = t > 0.62 ? '#7d7a52' : t > 0.3 ? '#a5976a' : '#cdb87c';
      } else if (inEllipse(wx, wz, POND, 1.15) < 1.0 && !out) { // bờ cát quanh ao
        col = r() < 0.5 ? '#dcc88c' : '#cdb97c';
      } else if (out) { // nền rừng trên vách, núi đá và tuyết trên cao
        const th = tileHeight(wx, wz);
        if (th > 6.6) col = ['#f4f8fc', '#e2eaf4', '#d0dcea', '#f8fbff'][(r() * 4) | 0];
        else if (th > 4.4) col = ['#7e8088', '#6c6e78', '#8e9096', '#5e6068'][(r() * 4) | 0];
        else col = ['#3d7d36', '#2f6a30', '#265a2c', '#4a8a3a'][Math.min(3, Math.floor((r() + (Math.sin(wx * 0.9) * 0.5 + 0.5)) * 2))];
      } else if (inEllipse(wx, wz, PLAZA) < 1.0) { // sân thiền: cát vàng + hoa văn mạn-đà-la
        col = plazaColor(wx, wz, r);
      } else if (farmPlot(wx, wz) >= 0 && dirtAmount(wx, wz) < -0.3) { // thửa ruộng
        const fp = farmPlot(wx, wz), P0 = PLOTS[fp];
        const ph = (((wz - P0.row0) / P0.sp) % 1 + 1) % 1, ridge = Math.min(ph, 1 - ph) < 0.32;   // luống đất thẳng hàng theo hàng cây
        const edge = Math.min(wx - P0.x0, P0.x1 - wx, wz - P0.z0, P0.z1 - wz) < 0.22;               // viền thửa
        col = edge ? '#8a6a3a' : fp === 0 ? (ridge ? '#c9a845' : '#a8862a') : fp === 1 ? (ridge ? '#7a5230' : '#5c3e22') : fp === 2 ? (ridge ? '#86603a' : '#684826') : (ridge ? '#6cae3c' : '#4a8a30');
        if (!edge && r() < 0.06) col = '#4a3220';
      } else {
        const dirt = dirtAmount(wx, wz) + (r() - 0.5) * 0.35;
        if (dirt > 0.05) {
          col = ['#bb965a', '#a98550', '#c8a468', '#b08c54'][Math.floor(r() * 4)];
          if (Math.hypot(wx - FIRE.x, wz - FIRE.z) < 1.6) col = ['#4a3a2a', '#3a2e22', '#5a4a38'][Math.floor(r() * 3)]; // cháy xém
        } else {
          let n = 0.5 + 0.25 * Math.sin(wx * 0.62 + Math.sin(wz * 0.45) * 2.2) + 0.25 * Math.sin(wz * 0.5 + wx * 0.28);
          n += j + hillH(wx, wz) * 0.22;
          if (hillH(wx, wz) > 1.9 && r() < 0.05) n -= 0.4;
          for (const [tx, tz, tr] of treeShade) { const d = Math.hypot(wx - tx, wz - tz); if (d < tr) n += (1 - d / tr) * 0.7; }
          if (dirt > -0.45) n += 0.28; // viền cỏ khô quanh đường đất
          col = greens[Math.max(0, Math.min(5, Math.floor(n * 6)))];
        }
      }
      x.fillStyle = col; x.fillRect(px, py, B, B);
    }
  }
  // Chi tiết: ngọn cỏ, sỏi, hoa
  for (let i = 0; i < 70000; i++) {
    const px = (r() * c.width) | 0, py = (r() * c.height) | 0;
    const wx = WORLD.X0 + px / S, wz = WORLD.Z0 + py / S;
    const out = wx < PLAY.xmin || wx > PLAY.xmax || wz < PLAY.zmin || wz > PLAY.zmax;
    if (!out && farmPlot(wx, wz) >= 0) continue;
    if (inEllipse(wx, wz, PLAZA) < 1.04) continue;
    if (inEllipse(wx, wz, POND) < 1.05) { if (r() < 0.3) { x.fillStyle = '#6f6c48'; x.fillRect(px, py, 2, 1); } continue; }
    const dirt = dirtAmount(wx, wz);
    if (dirt > 0.1) {
      if (r() < 0.45) { x.fillStyle = r() < 0.5 ? '#d9bb82' : '#8e6c3c'; x.fillRect(px, py, 2, 1); }
      else if (r() < 0.12) { x.fillStyle = '#8c8a80'; x.fillRect(px, py, 2, 2); x.fillStyle = '#b8b6aa'; x.fillRect(px, py, 1, 1); }
    } else {
      const up = r() < 0.5;
      x.fillStyle = out ? (up ? '#4f9640' : '#1f4e28') : (up ? '#c3e35a' : '#3f8a34');
      x.fillRect(px, py, 1, 2 + (r() < 0.3 ? 1 : 0));
    }
  }
  const flowerCols = ['#fff3a0', '#ffffff', '#ff8fb0', '#ffd24a'];
  for (let i = 0; i < 1100; i++) {
    const px = (r() * (c.width - 4)) | 0, py = (r() * (c.height - 4)) | 0;
    const wx = WORLD.X0 + px / S, wz = WORLD.Z0 + py / S;
    if (wx < PLAY.xmin || wx > PLAY.xmax || wz < PLAY.zmin || wz > PLAY.zmax) continue;
    if (dirtAmount(wx, wz) > -0.3 || inEllipse(wx, wz, POND, 1.3) < 1 || farmPlot(wx, wz) >= 0 || inEllipse(wx, wz, PLAZA, 0.2) < 1) continue;
    const fc = flowerCols[(r() * 4) | 0];
    x.fillStyle = fc; x.fillRect(px + 1, py, 1, 3); x.fillRect(px, py + 1, 3, 1);
    x.fillStyle = '#ffeaa0'; x.fillRect(px + 1, py + 1, 1, 1);
  }
  return A.tex(c);
}

// ---------------------------------------------------------------- Lưới địa hình
function buildTerrain(groundTex, cliffTex) {
  const { W, D, X0, Z0 } = WORLD;
  const topP = [], topN = [], topU = [], sideP = [], sideN = [], sideU = [];
  const hts = new Float32Array(W * D);
  for (let iz = 0; iz < D; iz++) for (let ix = 0; ix < W; ix++) hts[iz * W + ix] = tileHeight(X0 + ix + 0.5, Z0 + iz + 0.5);
  const H = (ix, iz) => (ix < 0 || iz < 0 || ix >= W || iz >= D ? null : hts[iz * W + ix]);
  const uv = (x, z) => [(x - X0) / W, 1 - (z - Z0) / D];
  const quad = (P, N, U, a, b, c, d, n, ua, ub, uc, ud) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
    const tris = flip ? [[a, c, b, ua, uc, ub], [a, d, c, ua, ud, uc]] : [[a, b, c, ua, ub, uc], [a, c, d, ua, uc, ud]];
    for (const [p0, p1, p2, u0, u1, u2] of tris) { P.push(...p0, ...p1, ...p2); N.push(...n, ...n, ...n); U.push(...u0, ...u1, ...u2); }
  };
  for (let iz = 0; iz < D; iz++) for (let ix = 0; ix < W; ix++) {
    const h = H(ix, iz), x0 = X0 + ix, x1 = x0 + 1, z0 = Z0 + iz, z1 = z0 + 1;
    quad(topP, topN, topU, [x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0], [0, 1, 0], uv(x0, z0), uv(x0, z1), uv(x1, z1), uv(x1, z0));
    const sides = [[1, 0, [1, 0, 0]], [-1, 0, [-1, 0, 0]], [0, 1, [0, 0, 1]], [0, -1, [0, 0, -1]]];
    for (const [dx, dz, n] of sides) {
      const hn = H(ix + dx, iz + dz);
      if (hn === null || hn >= h) continue;
      let a, b, c, d;
      if (dx === 1) { a = [x1, h, z0]; b = [x1, h, z1]; c = [x1, hn, z1]; d = [x1, hn, z0]; }
      else if (dx === -1) { a = [x0, h, z0]; b = [x0, h, z1]; c = [x0, hn, z1]; d = [x0, hn, z0]; }
      else if (dz === 1) { a = [x0, h, z1]; b = [x1, h, z1]; c = [x1, hn, z1]; d = [x0, hn, z1]; }
      else { a = [x0, h, z0]; b = [x1, h, z0]; c = [x1, hn, z0]; d = [x0, hn, z0]; }
      const u = (p) => [(dx ? p[2] : p[0]) / 3, p[1] / 3];
      quad(sideP, sideN, sideU, a, b, c, d, n, u(a), u(b), u(c), u(d));
    }
  }
  const mk = (P, N, U, map) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map }));
  };
  return [mk(topP, topN, topU, groundTex), mk(sideP, sideN, sideU, cliffTex)];
}

// ---------------------------------------------------------------- Lớp đối tượng
export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.colliders = [];        // vòng tròn chặn đường {x, z, r}
    this.tintables = [];        // sprite chịu ánh lửa trại
    this.monks = [];
    this.sway = [];             // cây đung đưa nhẹ
    this.windU = { heroS: { value: new THREE.Vector3(-9999, -9999, 0) }, heroR: { value: 100 }, fade: { value: 8 }, time: { value: 0 }, hero: { value: new THREE.Vector3(999, 0, 999) } };
    this.houses = []; this.postGlows = [];
    this.time = 0; this.fireX = FIRE.x; this.fireZ = FIRE.z;
    this.build();
  }

  // --- tiện ích sprite
  sprite(texture, w, h, { additive = false, tint = true, shade = true } = {}) {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2, 0);
    const m = new THREE.MeshBasicMaterial({
      map: texture, side: THREE.DoubleSide, alphaTest: additive ? 0 : 0.5,
      transparent: additive, depthWrite: !additive, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    if (shade) m.color.copy(SUN);
    if (!additive) this.fade(m);
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = TILT;
    if (tint && !additive) this.tintables.push({ mesh, base: m.color.clone() });
    return mesh;
  }
  blobShadow(x, z, r, y = 0.03) {
    const m = new THREE.Mesh(this.shadowGeo, new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + groundY(x, z), z); m.scale.set(r * 2, r * 2, 1);
    this.scene.add(m);
    return m;
  }
  // Gió: cỏ/hoa/cây đung đưa, và cúi rạp ra xa khi nhân vật đi qua
  // Mờ dần (đục lỗ) những vật nằm sát camera để không che tầm nhìn khi ở chế độ toàn cảnh
  fade(mat) { return this.wind(mat, 0, 0, true); }
  wind(mat, amp = 0.12, push = 0.45, fadeOnly = false) {
    const U = this.windU;
    const bend = fadeOnly ? '' : `
          #ifdef USE_INSTANCING
          vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          float hg = uv.y * uv.y;
          float wv = sin(uTime * 1.7 + ip.x * 0.8 + ip.y * 0.6) + 0.5 * sin(uTime * 3.1 + ip.x * 1.7 - ip.y * 1.1);
          vec2 dh = ip - uHero.xz; float dd = length(dh);
          float ps = smoothstep(1.5, 0.15, dd);
          transformed.x += (wv * ${amp.toFixed(3)} * hg + ps * ${push.toFixed(3)} * hg * (dh.x / max(dd, 0.05))) / instanceMatrix[0][0];
          #endif`;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.time; sh.uniforms.uHero = U.hero; sh.uniforms.uFade = U.fade; sh.uniforms.uHeroS = U.heroS; sh.uniforms.uHeroR = U.heroR;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uHero; varying float vNear;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          vec4 c0 = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #else
          vec4 c0 = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #endif
          vNear = distance(cameraPosition, c0.xyz);${bend}`);
    };
    mat.customProgramCacheKey = () => 'wind' + amp + '_' + push + fadeOnly;
    return mat;
  }
  circle(x, z, r) { const c = { x, z, r }; this.colliders.push(c); return c; }

  build() {
    const scene = this.scene;
    this.shadowTex = A.makeShadow();
    this.shadowGeo = new THREE.PlaneGeometry(1, 1);

    // Bầu trời/sương mù và ánh sáng
    scene.background = new THREE.Color('#6fa08c');
    scene.fog = new THREE.Fog('#79a894', 25, 66);
    this.hemi = new THREE.HemisphereLight(0xcfe8d8, 0x8a6a3a, 0.95);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd9a0, 1.1);
    this.sun.position.set(-8, 12, 6);
    scene.add(this.sun);
    this.fireLight = new THREE.PointLight(0xff8a3a, 7, 11, 1.4);
    this.fireLight.position.set(FIRE.x, 0.9, FIRE.z);
    scene.add(this.fireLight);
    this.lanternLight = new THREE.PointLight(0xffc060, 2.2, 6, 1.4);
    scene.add(this.lanternLight);

    // Địa hình
    const [tops, sides] = buildTerrain(paintGround(), A.makeCliff());
    scene.add(tops, sides);

    this.buildWater();
    this.buildBridge();
    this.buildForest();
    this.buildProps();
    this.buildVillage();
    this.buildSky();
    this.buildCamp();
    this.buildAtmosphere();
  }

  // --- Ao nước
  buildWater() {
    const g = new THREE.PlaneGeometry(POND.rx * 2 + 2, POND.rz * 2 + 2);
    g.rotateX(-Math.PI / 2);
    this.waterU = { time: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.waterU, transparent: true, fog: false, depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        precision highp float; uniform float time; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        void main(){
          vec2 p = vW.xz;
          vec2 q = (p - vec2(${POND.cx.toFixed(1)}, ${POND.cz.toFixed(1)})) / vec2(${POND.rx.toFixed(1)}, ${POND.rz.toFixed(1)});
          float e = length(q);
          vec3 deep = vec3(0.10, 0.42, 0.48), shallow = vec3(0.36, 0.74, 0.66);
          vec3 c = mix(shallow, deep, smoothstep(1.0, 0.1, e));
          // sóng gợn pixel
          vec2 g = floor(p * 5.0);
          float w1 = sin((g.x * 0.9 + g.y * 1.4) * 0.7 + time * 1.3);
          float w2 = sin((g.x * -0.6 + g.y * 0.8) * 0.9 - time * 1.0);
          c += 0.04 * (w1 + w2);
          // lấp lánh ánh nắng
          float s = step(0.985, h(g + floor(time * 1.5 + h(g) * 4.0)));
          c += s * vec3(1.0, 0.95, 0.7);
          // phản chiếu tán cây (vệt xanh sẫm gần bờ)
          c = mix(c, vec3(0.18, 0.42, 0.32), smoothstep(0.78, 1.0, e) * 0.55);
          gl_FragColor = vec4(c, 0.9);
        }`,
    });
    this.water = new THREE.Mesh(g, m);
    this.water.position.set(POND.cx, -0.22, POND.cz);
    this.scene.add(this.water);
  }

  // --- Cầu đá vòm
  buildBridge() {
    const stone = A.makeStone(3), stoneD = A.makeStone(8, ['#8a9096', '#6a7078', '#a8aeb4']);
    stone.repeat.set(1, 0.5); stoneD.repeat.set(1, 0.5);
    const mat = new THREE.MeshLambertMaterial({ map: stone }), matD = new THREE.MeshLambertMaterial({ map: stoneD });
    const N = 28, len = (BRIDGE.half * 2) / N;
    for (let i = 0; i < N; i++) {
      const x = -BRIDGE.half + (i + 0.5) * len, y = bridgeY(x), slope = Math.atan2(bridgeY(x + 0.1) - bridgeY(x - 0.1), 0.2);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(len * 1.06, 0.4, BRIDGE.hw * 2), mat);
      deck.position.set(x, y - 0.2, BRIDGE.z); deck.rotation.z = slope; this.scene.add(deck);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len * 1.06, 0.42, 0.22), matD);
        rail.position.set(x, y + 0.2, BRIDGE.z + s * (BRIDGE.hw - 0.11)); rail.rotation.z = slope; this.scene.add(rail);
      }
    }
    for (const px of [-7.2, -3.6, 0, 3.6, 7.2]) { // trụ cầu
      const top = bridgeY(px) - 0.4;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.9, top + 1.4, BRIDGE.hw * 1.7), matD);
      pier.position.set(px, (top - 1.4) / 2, BRIDGE.z); this.scene.add(pier);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // cột đầu cầu
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.45), mat);
      post.position.set(sx * (BRIDGE.half - 0.3), 0.55, BRIDGE.z + sz * (BRIDGE.hw - 0.1)); this.scene.add(post);
    }
  }

  // --- Rừng nền (instanced) + cây lớn nổi bật
  buildForest() {
    const scene = this.scene;
    this.treeTex = [A.makeTree(0, 11), A.makeTree(1, 22), A.makeTree(2, 33)];
    const kindSize = [[3.4, 5.1], [3.4, 5.1], [2.8, 4.9]];
    const rnd = A.rng(2024);
    // Rừng nền: instanced theo loại cây
    const spots = [[], [], []];
    for (let x = WORLD.X0 + 1; x < WORLD.X0 + WORLD.W - 1; x += 1.7) for (let z = WORLD.Z0 + 1; z < PLAY.zmin + 3; z += 1.6) {
      const px = x + (rnd() - 0.5) * 1.2, pz = z + (rnd() - 0.5) * 1.0;
      if (nearHouse(px, pz, 0.8)) continue;
      const hh = heightAtTile(px, pz); if (hh > 6.4 || (hh > 4.4 && rnd() < 0.6)) continue;
      const k = hh > 4.4 ? 2 : rnd() < 0.55 ? 1 : rnd() < 0.6 ? 0 : 2;
      spots[k].push([px, hh, pz, 1.1 + rnd() * 0.7]);
    }
    for (let z = PLAY.zmin; z < PLAY.zmax - 1; z += 1.8) for (const side of [-1, 1]) for (let o = 0; o < 9; o++) {
      const px = side * (PLAY.xmax + 0.8 + o * 1.8 + rnd()), pz = z + rnd();
      if (nearHouse(px, pz, 0.8)) continue;
      const k = rnd() < 0.5 ? 1 : rnd() < 0.5 ? 0 : 2;
      spots[k].push([px, heightAtTile(px, pz), pz, 1.1 + rnd() * 0.7]);
    }
    spots.forEach((list, k) => {
      const [w, h] = kindSize[k];
      const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
      const m = this.wind(new THREE.MeshBasicMaterial({ map: this.treeTex[k], alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone().multiplyScalar(0.82) }), 0.07, 0);
      const im = new THREE.InstancedMesh(g, m, list.length);
      const d = new THREE.Object3D();
      list.forEach(([x, y, z, s], i) => {
        d.position.set(x, y - 0.1, z); d.rotation.set(TILT, 0, 0); d.scale.set(s * (rnd() < 0.5 ? -1 : 1), s, 1);
        d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      });
      scene.add(im);
    });

    // Cây lớn nổi bật gần khu chơi
    const hero = [
      [17.6, -2.2, 0, 1.55], [14.6, 3.2, 1, 1.3], [-18.0, -2.4, 0, 1.5], [-14.6, 4.4, 1, 1.35], 
      [-18.2, -6.4, 1, 1.25], [18.4, -6.6, 0, 1.2], [18, -4.6, 1, 1.4],
      
      [-17.8, -4.2, 0, 1.2], [18.4, 0.6, 2, 1.1], [-18.2, 1.8, 2, 1.15], [-6, -11.2, 1, 1.2], [6, -11.4, 0, 1.2],
    ];
    for (const [x, z, k, s] of hero) {
      const [w, h] = kindSize[k];
      const t = this.sprite(this.treeTex[k], w * s, h * s);
      t.position.set(x, 0, z); t.userData.phase = rnd() * 6; this.scene.add(t);
      this.sway.push(t);
      if (z < 11) { this.circle(x, z, 0.55 * s); this.blobShadow(x, z + 0.15, 1.9 * s); }
    }
  }

  // --- Bụi, cỏ, hoa, đá, khúc gỗ, đèn
  buildProps() {
    const scene = this.scene, rnd = A.rng(777);
    const inst = (texture, w, h, positions, scl = [0.8, 1.2], windAmp = 0.16, push = 0.45) => {
      const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
      const m = this.wind(new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN }), windAmp, push);
      const im = new THREE.InstancedMesh(g, m, positions.length); const d = new THREE.Object3D();
      positions.forEach(([x, z], i) => {
        const s = scl[0] + rnd() * (scl[1] - scl[0]);
        d.position.set(x, groundY(x, z), z); d.rotation.set(TILT, 0, 0); d.scale.set(s * (rnd() < 0.5 ? -1 : 1), s, 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      });
      scene.add(im);
    };
    const meadow = (n, margin = 0.35) => {
      const out = [];
      for (let t = 0; t < n * 6 && out.length < n; t++) {
        const x = PLAY.xmin + 0.5 + rnd() * (PLAY.xmax - PLAY.xmin - 1), z = PLAY.zmin + 0.5 + rnd() * (PLAY.zmax - PLAY.zmin - 0.5);
        if (inEllipse(x, z, POND, 1.2) < 1 || inEllipse(x, z, PLAZA, 0.3) < 1 || dirtAmount(x, z) > -margin || Math.hypot(x - FIRE.x, z - FIRE.z) < 2.2 || farmPlot(x, z) >= 0 || nearHouse(x, z)) continue;
        out.push([x, z]);
      }
      return out;
    };
    inst(A.makeTuft(1, 0), 0.7, 0.6, meadow(430));
    inst(A.makeTuft(2, 1), 0.7, 0.6, meadow(300));
    inst(A.makeFern(5), 1.3, 0.8, meadow(75), [0.9, 1.5]);
    inst(A.makeFlower('#ff9ec0'), 0.4, 0.6, meadow(100), [0.8, 1.2], 0.1);
    inst(A.makeFlower('#ffffff'), 0.4, 0.6, meadow(100), [0.8, 1.2], 0.1);
    inst(A.makeFlower('#ffd24a'), 0.4, 0.6, meadow(100), [0.8, 1.2], 0.1);
    inst(A.makeFlower('#8fb8ff'), 0.4, 0.6, meadow(55), [0.8, 1.2], 0.1);
    inst(A.makeMushroom(), 0.55, 0.5, meadow(34), [0.8, 1.2], 0.02);
    // lau sậy/cỏ cao ven ao
    const reeds = [];
    for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2; const px = POND.cx + Math.cos(a) * (POND.rx + 0.6 + rnd() * 0.7), pz = POND.cz + Math.sin(a) * (POND.rz + 0.5 + rnd() * 0.7); if (pz > PLAY.zmin + 0.4 && !onBridge(px, pz)) reeds.push([px, pz]); }
    inst(A.makeTuft(9, 1), 0.9, 0.9, reeds, [1.0, 1.6], 0.22);

    // Bụi cây có thể va chạm
    const bushTex = [A.makeBush(1, '#ff8fb0'), A.makeBush(2, null), A.makeBush(3, '#ffe066')];
    const bushes = [[-8, 3.6], [-6.6, 6.8], [3.6, 7.2], [7.2, 6.2], [13, 1], [-14, 1], [-2.5, -3.4], [9.8, -4.4], [-8.8, -4.6], [14.8, -1.4], [-4, 9.2], [1.8, -5.2]];
    bushes.forEach(([x, z], i) => {
      const s = 0.8 + rnd() * 0.4, b = this.sprite(bushTex[i % 3], 1.6 * s, 1.1 * s);
      b.position.set(x, 0, z); scene.add(b); this.blobShadow(x, z + 0.1, 0.9 * s); // bụi cây: đi xuyên qua được
    });

    // Tảng đá (pixel-art có khối và rêu)
    const rockTex = [A.makeRock(1, 44, 32, true), A.makeRock(2, 36, 26, true), A.makeRock(3, 30, 22, false), A.makeRock(4, 48, 22, true, true), A.makeRock(5, 26, 20, false)];
    const rockSize = [[2.2, 1.6], [1.8, 1.3], [1.5, 1.1], [2.4, 1.1], [1.3, 1.0]];
    const rock = (x, z, s, i = 0) => {
      const k = i % rockTex.length, [rw, rh] = rockSize[k];
      this.place(rockTex[k], rw * s * 0.8, rh * s * 0.8, x, z, { r: (k === 3 ? 0.62 : 0.5) * s * 0.8, dy: -0.1, shadow: 0.9 * s, flip: i % 2 ? -1 : 1 });
    };
    [[-9.2, -3.6, 1.5], [8, -4.6, 1.3], [14, -1.4, 1.7], [-13.5, 8, 1.4], [3, 9.4, 1.1], [-1, -4.2, 0.9], [11.2, 8, 1.2], [-6.5, -4.8, 0.9], [-19.5, 3.6, 1.6], [-21.5, -6.4, 1.5], [18.5, 8.8, 1.2], [-25.2, 8.6, 1.3], [-32, 0.6, 1.5], [32.6, -9.6, 1.4], [-3.4, 13, 1.1], [6.6, 12.6, 1.2], [-10.6, -12.4, 1.2]].forEach(([x, z, s], i) => rock(x, z, s, i));
    // sỏi nhỏ rải rác (không cản đường)
    const pebbles = [];
    for (let i = 0; i < 140; i++) { const x = PLAY.xmin + 1 + rnd() * (PLAY.xmax - PLAY.xmin - 2), z = PLAY.zmin + 1 + rnd() * (PLAY.zmax - PLAY.zmin - 2); if (inEllipse(x, z, POND, 1.1) < 1 || inEllipse(x, z, PLAZA, 0.3) < 1 || farmPlot(x, z) >= 0 || nearHouse(x, z)) continue; pebbles.push([x, z]); }
    inst(A.makeRock(21, 14, 10, false), 0.7, 0.5, pebbles.slice(0, 70), [0.6, 1.2], 0, 0);
    inst(A.makeRock(22, 12, 9, true), 0.6, 0.45, pebbles.slice(70), [0.6, 1.2], 0, 0);

    // Khúc gỗ làm ghế quanh lửa
    const bark = A.makeBark(), ring = A.makeBarrelRing();
    const logMat = [new THREE.MeshLambertMaterial({ map: bark }), new THREE.MeshLambertMaterial({ map: ring }), new THREE.MeshLambertMaterial({ map: ring })];
    const log = (x, z, len, rot, r = 0.34) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), logMat);
      m.rotation.z = Math.PI / 2; const holder = new THREE.Group(); holder.add(m);
      holder.position.set(x, r * 0.95, z); holder.rotation.y = rot; scene.add(holder);
      for (let t = -len / 2 + 0.3; t <= len / 2 - 0.3; t += 0.6) this.circle(x + Math.cos(rot) * t, z - Math.sin(rot) * t, r + 0.05);
      this.blobShadow(x, z + 0.1, len * 0.55);
    };
    log(-7.4, 0.9, 2.4, 0.5); log(-4.2, -2.9, 2.3, -0.2); log(-5.0, 3.7, 2.0, 0.15, 0.3);

    this.buildFarm(inst, rnd);

    // Đèn lồng
    const lt = this.sprite(A.makeLantern(), 0.9, 2.0);
    this.lanternPos = new THREE.Vector3(-1.5, 0, 3.6);
    lt.position.copy(this.lanternPos); scene.add(lt); this.circle(-1.5, 3.6, 0.3);
    this.lanternLight.position.set(-1.5, 1.35, 3.8);
    const glow = this.sprite(A.makeGlow('rgba(255,210,120,1)', 'rgba(255,170,70,0.4)'), 2.4, 2.4, { additive: true });
    glow.material.opacity = 0.6; glow.position.set(-1.5, 0.8, 3.7); glow.rotation.x = -PITCH; scene.add(glow);
    this.lanternGlow = glow;
  }

  place(tex, w, h, x, z, { r = 0, dy = 0, shadow = 1.2, flip = 1, vivid = false } = {}) {
    const s = this.sprite(tex, w, h);
    if (vivid) { s.material.fog = false; s.material.color.set('#ffffff'); this.tintables = this.tintables.filter((t) => t.mesh !== s); }
    s.position.set(x, groundY(x, z) + dy, z); s.scale.x = flip; this.scene.add(s);
    if (shadow) this.blobShadow(x, z + 0.1, shadow);
    if (r) this.circle(x, z, r);
    return s;
  }

  addHouse(x, z, col, seed, sc) {
    const scene = this.scene;
    const tx = A.makeHouse(col, seed);
    const s = this.sprite(tx, 84 / A.PPU * sc, 76 / A.PPU * sc); s.position.set(x, groundY(x, z) - 0.62 * sc, z); scene.add(s);
    this.blobShadow(x + 0.1, z - 0.3, 2.4 * sc);
    for (let t = -1.7 * sc; t <= 1.7 * sc; t += 0.75) this.circle(x + t, z - 0.35 * sc, 0.5);
    for (const wx of [-1.1, 1.1]) {
      const g = this.sprite(A.makeGlow('rgba(255,214,130,1)', 'rgba(255,170,60,0.35)'), 1.6 * sc, 1.6 * sc, { additive: true });
      g.material.opacity = 0.55; g.position.set(x + wx * sc, 1.35 * sc, z + 0.05); g.rotation.x = -PITCH; scene.add(g);
      this.postGlows.push(g);
    }
    this.houses.push({ x: x + 0.7 * sc, y: 3.55 * sc, z: z - 0.3 });
  }

  // --- Làng: nhà, giếng, hàng rào, thùng, rơm, đèn cột, luống hoa
  buildVillage() {
    const scene = this.scene;
    const place = (...a) => this.place(...a);
    // nhà
    for (const [x, z, col, seed, sc] of HOUSES) this.addHouse(x, z, col, seed, sc);
    // giếng, biển chỉ đường
    place(A.makeWell(), 2.0, 2.2, 4.8, 9.6, { r: 0.8, dy: -0.15, shadow: 1.6 });
    place(A.makeSign(), 1.4, 2.0, 2.3, 5.5, { r: 0.25, shadow: 0.7 });
    // hàng rào
    const fenceTex = [A.makeFence(3), A.makeFence(4)];
    const fence = (x, z, i = 0) => {
      place(fenceTex[i % 2], 2.2, 1.1, x, z, { shadow: 0 });
      for (const t of [-0.8, 0, 0.8]) this.circle(x + t, z - 0.05, 0.22);
    };
    [-16.6, -15.4, -11.6, -10.4].forEach((x, i) => fence(x, -8.6, i));
    [10.4, 11.6, 15.4, 16.6].forEach((x, i) => fence(x, -8.6, i));
    [-16.6, -15.4, -11.8, -10.6].forEach((x, i) => fence(x, 10.2, i));
    // thùng, rương, rơm, xe
    const barrel = A.makeBarrel(), crate = A.makeCrate();
    place(barrel, 1.0, 1.2, -11.4, -9.9, { r: 0.38, shadow: 0.6 });
    place(crate, 1.2, 1.1, -15.1, -9.9, { r: 0.42, shadow: 0.7 });
    place(crate, 1.0, 0.95, -15.2, -9.1, { r: 0.38, shadow: 0.6, flip: -1 });
    place(barrel, 1.0, 1.2, 11.5, -9.8, { r: 0.38, shadow: 0.6 });
    place(barrel, 1.0, 1.2, 12.2, -9.2, { r: 0.38, shadow: 0.6, flip: -1 });
    place(A.makeHay(), 1.7, 1.5, 15.4, -9.9, { r: 0.7, shadow: 1.0 });
    place(A.makeCart(), 2.3, 1.45, 15.6, -6.4, { r: 0.85, shadow: 1.2 });
    place(barrel, 1.0, 1.2, -11.1, 9.4, { r: 0.38, shadow: 0.6 });
    place(crate, 1.2, 1.1, -10.2, 9.7, { r: 0.42, shadow: 0.7 });
    place(A.makeCart(), 2.3, 1.45, -9.0, 8.2, { r: 0.85, shadow: 1.2, flip: -1 });
    // gốc cây
    for (const [x, z] of [[9.6, 6.0], [-9.2, -6.2], [14.2, 7.6], [-7.2, 9.4]]) place(A.makeStump(), 1.0, 0.9, x, z, { r: 0.4, shadow: 0.6 });
    // luống hoa
    place(A.makeFlowerBed(1), 2.0, 0.9, -16.0, 8.2, { shadow: 0 });
    place(A.makeFlowerBed(2), 2.0, 0.9, -11.6, 7.4, { shadow: 0 });
    place(A.makeFlowerBed(3), 2.0, 0.9, 11.0, -11.3, { shadow: 0 });
    // cột đèn
    for (const [x, z] of [[2.8, 8.9], [6.8, 8.9], [-11.9, -8.1], [11.9, -8.1], [-9.0, 5.2], [8.3, 4.8]]) {
      place(A.makePost(), 1.1, 2.6, x, z, { r: 0.2, shadow: 0.6 });
      const g = this.sprite(A.makeGlow('rgba(255,210,120,1)', 'rgba(255,170,70,0.4)'), 2.2, 2.2, { additive: true });
      g.material.opacity = 0.5; g.position.set(x + 0.3, 1.55, z + 0.05); g.rotation.x = -PITCH; scene.add(g);
      this.postGlows.push(g);
    }
  }


  // --- Cánh đồng phía đông, đồi phía tây, đồng hoa phía nam
  buildFarm(inst, rnd) {
    const scene = this.scene, place = (...a) => this.place(...a);
    const grid = (x0, x1, z0, z1, dx, dz, jit = 0.25) => { const o = []; for (let x = x0; x < x1; x += dx) for (let z = z0; z < z1; z += dz) o.push([x + (rnd() - 0.5) * jit * dx * 2, z + (rnd() - 0.5) * jit * dz * 2]); return o; };
    // lúa mì vàng (hai kiểu), hướng dương, bí ngô, rau non
    const rows = (pi, dx, margin = 0.45) => { const p = PLOTS[pi], out = []; for (let z = p.row0; z < p.z1 - 0.25; z += p.sp) { const row = []; for (let x = p.x0 + margin; x <= p.x1 - margin + 1e-6; x += dx) row.push([x, z]); out.push(row); } return out; };
    const flat = (rr) => rr.flat(), alt = (rr, k) => rr.filter((_, i) => i % 2 === k).flat();
    const wheat = rows(0, 0.42, 0.4), sun = rows(1, 1.0, 0.55), pump = rows(2, 1.5, 0.7), veg = rows(3, 0.45, 0.4);
    inst(A.makeWheat(1), 0.85, 1.2, alt(wheat, 0), [1.0, 1.0], 0.26);
    inst(A.makeWheat(2), 0.85, 1.2, alt(wheat, 1), [1.0, 1.0], 0.26);
    inst(A.makeSunflower(), 0.9, 1.7, flat(sun), [1.0, 1.0], 0.14);
    inst(A.makePumpkin(), 0.95, 0.75, flat(pump), [1.0, 1.0], 0);
    inst(A.makeTuft(3, 1), 0.8, 0.7, alt(veg, 0), [1.0, 1.0], 0.14);
    inst(A.makeTuft(4, 0), 0.8, 0.7, alt(veg, 1), [1.0, 1.0], 0.14);
    // đồng hoa phía nam và hoa dại ven đồi
    const rect = (n, x0, x1, z0, z1) => { const o = []; for (let i = 0; i < n * 5 && o.length < n; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (dirtAmount(x, z) > -0.3 || farmPlot(x, z) >= 0 || nearHouse(x, z)) continue; o.push([x, z]); } return o; };
    for (const [col, n] of [['#ff9ec0', 90], ['#ffffff', 80], ['#ffd24a', 90], ['#8fb8ff', 70], ['#d79bff', 70], ['#ff6a5a', 50]]) inst(A.makeFlower(col), 0.4, 0.6, rect(n, -33, 33, 11, 15), [0.8, 1.3], 0.1);
    inst(A.makeTuft(11, 1), 0.7, 0.6, rect(160, -33, 33, 10.5, 15.2), [0.8, 1.3], 0.16);
    inst(A.makeFlower('#ffffff'), 0.4, 0.6, rect(60, -33.5, -18, -13.5, 14.5), [0.8, 1.2], 0.1);

    // cối xay gió
    const wx = 17.6, wz = -12.4;
    place(A.makeWindmillTower(), 56 / A.PPU * 1.15, 100 / A.PPU * 1.15, wx, wz, { r: 1.1, shadow: 2.6, dy: -0.18 });
    const bl = new THREE.Mesh(new THREE.PlaneGeometry(72 / A.PPU * 1.55, 72 / A.PPU * 1.55), new THREE.MeshBasicMaterial({ map: A.makeWindmillBlades(), alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone() }));
    bl.rotation.x = TILT; bl.position.set(wx, 4.0, wz + 0.5); scene.add(bl); this.mill = bl;
    this.tintables.push({ mesh: bl, base: bl.material.color.clone() });
    // bù nhìn, rơm, hàng rào quanh ruộng
    place(A.makeScarecrow(), 1.3, 2.0, 23.8, -5.1, { r: 0.25, shadow: 0.8 }); place(A.makeScarecrow(), 1.3, 2.0, 31, 5.4, { r: 0.25, shadow: 0.8, flip: -1 });
    place(A.makeHay(), 1.7, 1.5, 19.2, -3.0, { r: 0.7, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, 19.4, 4.4, { r: 0.7, shadow: 1.0, flip: -1 }); place(A.makeHay(), 1.7, 1.5, 34.4, 0, { r: 0.7, shadow: 1.0 });
    place(A.makeCart(), 2.3, 1.45, 24.2, 0.1, { r: 0.85, shadow: 1.2 });
    const fenceTex = [A.makeFence(3), A.makeFence(4)];
    let fi = 0;
    for (let x = 20.2; x < 33.4; x += 2.2) { if (Math.abs(x - 27.75) < 1.8) continue; place(fenceTex[fi++ % 2], 2.2, 1.1, x, 9.6, { shadow: 0 }); for (const t of [-0.8, 0, 0.8]) this.circle(x + t, 9.55, 0.22); }
    for (let x = 20.2; x < 33.4; x += 2.2) { if (Math.abs(x - 27.75) < 1.8) continue; place(fenceTex[fi++ % 2], 2.2, 1.1, x, -9.4, { shadow: 0 }); for (const t of [-0.8, 0, 0.8]) this.circle(x + t, -9.45, 0.22); }
    place(A.makeSign(), 1.4, 2.0, 13.6, 2.4, { r: 0.25, shadow: 0.7 });
    for (const [x, z] of [[27.2, -9.6], [28.4, 10.2], [16.4, 0.2], [24, 10.4]]) {
      place(A.makePost(), 1.1, 2.6, x, z, { r: 0.2, shadow: 0.6 });
      const g = this.sprite(A.makeGlow('rgba(255,210,120,1)', 'rgba(255,170,70,0.4)'), 2.2, 2.2, { additive: true });
      g.material.opacity = 0.5; g.position.set(x + 0.3, 1.55, z + 0.05); g.rotation.x = -PITCH; scene.add(g); this.postGlows.push(g);
    }

    // đồi phía tây: vòng đá cổ, cây cô độc, đá, hoa
    const cx = -27.2, cz = -2.4;
    // nhà sư ngồi thiền thành vòng quanh vị trưởng lão ở giữa (có hoạt hình: thở, tụng kinh, cúi đầu, lắc nhẹ)
    const NM = 8, ROBES = ['saffron', 'maroon', 'ochre', 'saffron', 'maroon', 'ochre', 'saffron', 'maroon'], SKINS = [0, 1, 2, 1, 0, 2, 1, 0];
    const monk = (view, robe, opts, w, h, x, z, r, flip, ph) => {
      const at = A.makeMonkAtlas(view, robe, opts); at.tex.repeat.set(1 / at.frames, 1);
      const m = place(at.tex, w, h, x, z, { r, shadow: w * 0.62, dy: -0.1, vivid: true, flip });
      m.userData.ph = ph; m.userData.at = at; m.userData.frame = -1; this.monks.push(m);
      return m;
    };
    for (let i = 0; i < NM; i++) {
      const a = (i / NM) * Math.PI * 2 + Math.PI / NM, sn = Math.sin(a), cs = Math.cos(a);
      const x = cx + cs * 3.0, z = cz + sn * 2.5, sv = 0.95 + ((i * 37) % 7) * 0.012;
      const view = sn < -0.5 ? 'front' : sn > 0.5 ? 'back' : 'side';
      monk(view, ROBES[i], { skin: SKINS[i], cushion: i % 2 ? 'gold' : 'maroon', tilt: [0, 1, -1, 0, 1, 0, -1, 1][i] }, 1.6 * sv, 2.05 * sv, x, z, 0.32, view === 'side' ? (cs > 0 ? 1 : -1) : 1, (i % 4) * 0.22 + (i >> 2) * 0.1);
    }
    this.elder = monk('front', 'elder', { skin: 0, cushion: 'lotus' }, 2.0, 2.56, cx, cz - 0.1, 0.45, 1, 0);
    // đồ cúng: lư hương ở giữa phía trước, hai bát sen hai bên
    place(A.makeIncense(), 0.8, 1.04, cx, cz + 1.25, { r: 0.22, shadow: 0.6 });
    place(A.makeLotusBowl(), 0.96, 0.8, cx - 1.35, cz + 0.8, { r: 0.22, shadow: 0.6 });
    place(A.makeLotusBowl(), 0.96, 0.8, cx + 1.35, cz + 0.8, { r: 0.22, shadow: 0.6, flip: -1 });
    this.incensePos = [cx, groundY(cx, cz) + 1.0, cz + 1.25];
    const halo = this.sprite(A.makeGlow('rgba(255,235,170,1)', 'rgba(255,205,120,0.4)'), 4.4, 4.4, { additive: true });
    halo.material.opacity = 0.2; halo.position.set(cx, groundY(cx, cz) + 1.1, cz - 0.05); halo.rotation.x = -PITCH; scene.add(halo); this.halo = halo;
    // sóng âm lan ra mặt sân mỗi nhịp tụng kinh
    this.chantRings = [];
    const ringTex = A.makeRingTex();
    for (let i = 0; i < 3; i++) {
      const rg = this.sprite(ringTex, 1, 1, { additive: true });
      rg.rotation.x = -Math.PI / 2; rg.position.set(cx, groundY(cx, cz) + 0.04, cz); rg.visible = false; rg.material.opacity = 0;
      rg.material.polygonOffset = true; rg.material.polygonOffsetFactor = -2; rg.userData.age = 99;
      scene.add(rg); this.chantRings.push(rg);
    }
    this.plazaC = [cx, cz]; this.lastBeat = -1;
    this.motes = new Particles(scene, 80, true); this.incense = new Particles(scene, 50, false);
    const lone = this.sprite(this.treeTex[1], 3.4 * 1.5, 5.1 * 1.5); lone.position.set(-33.2, groundY(-33.2, -6.5), -6.5); lone.userData.phase = 2; scene.add(lone); this.sway.push(lone);
    this.circle(-33.2, -6.5, 0.8); this.blobShadow(-33.2, -6.3, 2.8);
    const lone2 = this.sprite(this.treeTex[0], 3.4 * 1.3, 5.1 * 1.3); lone2.position.set(-21.4, groundY(-21.4, -8.2), -8.2); lone2.userData.phase = 4; scene.add(lone2); this.sway.push(lone2);
    this.circle(-21.4, -8.2, 0.7); this.blobShadow(-21.4, -8.0, 2.4);
    place(A.makeStump(), 1.0, 0.9, -24.8, 3.6, { r: 0.4, shadow: 0.6 }); place(A.makeStump(), 1.0, 0.9, -32.2, -4.2, { r: 0.4, shadow: 0.6 });
    place(A.makeBarrel(), 1.0, 1.2, -31.6, -5.6, { r: 0.38, shadow: 0.6 });
  }

  // --- Bầu trời, núi xa, mây, bóng mây
  buildSky() {
    const scene = this.scene;
    scene.background = new THREE.Color('#79a894');
    this.skyU = { top: { value: new THREE.Color('#4c97e0') }, mid: { value: new THREE.Color('#9fd0f0') }, hor: { value: new THREE.Color('#d6ecdc') }, sun: { value: new THREE.Vector3(-0.5, 0.55, -0.65).normalize() } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 16), new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `precision highp float; uniform vec3 top, mid, hor, sun; varying vec3 vP;
        void main(){ vec3 d = normalize(vP); float t = clamp(d.y, 0.0, 1.0);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, t)); c = mix(c, top, smoothstep(0.12, 0.7, t));
          float s = max(0.0, dot(d, sun)); c += vec3(1.0, 0.85, 0.55) * (pow(s, 90.0) * 0.9 + pow(s, 8.0) * 0.18);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    dome.renderOrder = -20; dome.frustumCulled = false; scene.add(dome); this.sky = dome;

    // núi xa nhiều lớp (bay màu khói xanh)
    const rnd = A.rng(99);
    const layer = (n, R, col, hMin, hMax, rMin, rMax) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.15, h = hMin + rnd() * (hMax - hMin), r = rMin + rnd() * (rMax - rMin);
        const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + ((rnd() * 3) | 0), 1), new THREE.MeshLambertMaterial({ color: col, flatShading: true, fog: false }));
        m.position.set(Math.cos(a) * R, h / 2 - 6, Math.sin(a) * R * 0.9 - 20); m.rotation.y = rnd() * 6; scene.add(m);
        if (h > 46) { const sh = h * 0.3, cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, sh, 6, 1), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true, fog: false })); cap.position.set(m.position.x, h - sh / 2 - 6 + 0.1, m.position.z); cap.rotation.y = m.rotation.y; scene.add(cap); }
      }
    };
    layer(18, 235, 0x9cb8cc, 38, 70, 30, 55); layer(22, 185, 0x7f9fb0, 28, 54, 26, 46); layer(20, 140, 0x6a8c8e, 18, 36, 22, 36);

    // mây trôi
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: A.makeCloud(i + 1), transparent: true, depthWrite: false, fog: false, opacity: 0.92 }));
      const wd = 70 + rnd() * 90; m.scale.set(wd, wd * 0.42, 1);
      m.position.set(-300 + rnd() * 600, 18 + rnd() * 34, -270 + rnd() * 150); m.renderOrder = -10; m.userData.speed = 1.2 + rnd() * 1.6; scene.add(m); this.clouds.push(m);
    }
    // bóng mây lướt trên mặt đất
    const [cc, cx] = A.cv(256, 256);
    for (let i = 0; i < 14; i++) { const x = rnd() * 256, y = rnd() * 256, r = 28 + rnd() * 34; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const g = cx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, 'rgba(10,30,50,0.9)'); g.addColorStop(1, 'rgba(10,30,50,0)'); cx.fillStyle = g; cx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
    const st = A.tex(cc, { smooth: true, repeat: true }); st.repeat.set(2.4, 1.6); this.cloudShadow = st;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry((PLAY.xmax - PLAY.xmin), (PLAY.zmax - PLAY.zmin)), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0.2, fog: false }));
    sm.rotation.x = -Math.PI / 2; sm.position.set(0, 0.06, (PLAY.zmax + PLAY.zmin) / 2); scene.add(sm);
  }

  // --- Trại lửa (lửa, củi, nồi, tàn lửa)
  buildCamp() {
    const scene = this.scene;
    // củi xếp chéo
    const bark = A.makeBark();
    const lm = new THREE.MeshLambertMaterial({ map: bark, color: 0xb08060 });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8), lm);
      m.rotation.z = Math.PI / 2 - 0.25; const h = new THREE.Group(); h.add(m);
      h.rotation.y = (i / 4) * Math.PI; h.position.set(FIRE.x, 0.16, FIRE.z); scene.add(h);
    }
    // vòng đá quanh lửa
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, rr = 0.92 + (i % 2) * 0.05;
      const sp = this.sprite(A.makeRock(30 + (i % 4), 18, 13, false), 0.62, 0.45); sp.position.set(FIRE.x + Math.cos(a) * rr, 0.0, FIRE.z + Math.sin(a) * rr * 0.9); sp.scale.x = i % 2 ? -1 : 1; scene.add(sp);
    }
    this.circle(FIRE.x, FIRE.z, 0.95);
    this.blobShadow(FIRE.x, FIRE.z, 1.6, 0.025);
    // giá ba chân + nồi
    const tri = this.sprite(A.makeTripod(), 1.8, 2.0);
    tri.position.set(FIRE.x, 0, FIRE.z - 0.1); scene.add(tri);
    // ngọn lửa
    this.flameTex = [0, 1, 2, 3].map((i) => A.makeFlame(i));
    this.flames = [];
    for (let i = 0; i < 3; i++) {
      const f = this.sprite(this.flameTex[i], 1.1 - i * 0.18, 1.55 - i * 0.2, { additive: true });
      f.position.set(FIRE.x + (i - 1) * 0.18, 0.12, FIRE.z + 0.35 + i * 0.03); f.rotation.x = -PITCH * 0.85; scene.add(f);
      this.flames.push(f);
    }
    // quầng sáng
    const gl = this.sprite(A.makeGlow('rgba(255,170,80,1)', 'rgba(255,110,30,0.35)'), 6, 6, { additive: true });
    gl.material.opacity = 0.55; gl.position.set(FIRE.x, 0.2, FIRE.z + 0.5); gl.rotation.x = -PITCH; scene.add(gl); this.fireGlow = gl;
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: A.makeGlow('rgba(255,150,60,1)', 'rgba(255,100,20,0.3)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
    flat.rotation.x = -Math.PI / 2; flat.position.set(FIRE.x, 0.05, FIRE.z); scene.add(flat); this.fireFlat = flat;

    this.ember = new Particles(scene, 120, true);
    this.smoke = new Particles(scene, 90, false);
  }

  // --- Không khí: tia nắng, bóng lá, đom đóm
  buildAtmosphere() {
    const scene = this.scene;
    const rayTex = A.makeRay();
    this.rays = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.PlaneGeometry(2.4 + (i % 3) * 0.9, 20);
      const m = new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const r = new THREE.Mesh(g, m);
      r.position.set(-12 + i * 5.2, 8, -6 + (i % 2) * 5);
      r.rotation.set(0.15, 0.35, -0.62); // chéo từ trên-trái xuống
      r.userData.phase = i * 1.3; scene.add(r); this.rays.push(r);
    }
    const dap = A.makeLeafDapple(); dap.repeat.set(7, 3.4);
    this.dapple = dap;
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(PLAY.xmax * 2, PLAY.zmax - PLAY.zmin), new THREE.MeshBasicMaterial({ map: dap, transparent: true, depthWrite: false, opacity: 0.7, fog: false }));
    dm.rotation.x = -Math.PI / 2; dm.position.set(0, 0.04, (PLAY.zmax + PLAY.zmin) / 2); scene.add(dm);
    this.ambientMat = makeAmbient(scene, 420, { x0: -33, x1: 33, z0: -13, z1: 15 });
  }

  // --- Va chạm
  blocked(x, z, r = 0.3, circles = true) {
    if (x < PLAY.xmin || x > PLAY.xmax || z < PLAY.zmin || z > PLAY.zmax) return true;
    if (inEllipse(x, z, POND, 0) < 1 && !onBridge(x, z)) return true;
    if (inEllipse(x, z, POND, 0.35) < 1 && !onBridge(x, z) && !(Math.abs(z - BRIDGE.z) < BRIDGE.hw + 0.3 && Math.abs(x) < BRIDGE.half + 0.3)) return true;
    if (circles) for (const c of this.colliders) { const rr = c.r + r; if ((c.x - x) ** 2 + (c.z - z) ** 2 < rr * rr) return true; }
    return false;
  }

  // Leo dốc: chỉ bước được lên/xuống tối đa một bậc đồi (0.4)
  climbOk(x0, z0, x1, z1) {
    if (onBridge(x0, z0) || onBridge(x1, z1)) return true;
    return Math.abs(groundY(x1, z1) - groundY(x0, z0)) < 0.55;
  }

  // Đẩy điểm ra khỏi các vật cản tròn (gỗ, cây, đá...) để nhân vật trượt dọc theo vật thay vì bị kẹt
  pushOut(p, r = 0.3) {
    for (let it = 0; it < 3; it++) {
      for (const c of this.colliders) {
        const dx = p.x - c.x, dz = p.z - c.z, rr = c.r + r, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.0001;
        p.x = c.x + (dx / d) * rr; p.z = c.z + (dz / d) * rr;
      }
    }
  }

  // --- Cập nhật mỗi khung hình
  update(dt, camera) {
    this.time += dt;
    const t = this.time;
    this.waterU.time.value = t; this.windU.time.value = t;
    this.ambientMat.uniforms.time.value = t;
    // lửa: nhấp nháy + đổi khung hình
    const fl = 0.85 + 0.15 * Math.sin(t * 17) + 0.08 * Math.sin(t * 29 + 1);
    this.fireLight.intensity = 7 * fl;
    this.fireLight.position.y = 0.9 + 0.08 * Math.sin(t * 13);
    this.flames.forEach((f, i) => {
      const k = Math.floor(t * 9 + i * 1.3) % 4;
      f.material.map = this.flameTex[k];
      f.scale.set(1 + 0.08 * Math.sin(t * 21 + i), 0.92 + 0.14 * Math.sin(t * 15 + i * 2), 1);
    });
    this.fireGlow.material.opacity = 0.42 + 0.18 * fl;
    this.fireFlat.material.opacity = 0.35 + 0.18 * fl;
    this.lanternGlow.material.opacity = 0.5 + 0.12 * Math.sin(t * 3.1);
    this.postGlows.forEach((g, i) => { g.material.opacity = 0.45 + 0.1 * Math.sin(t * 2.7 + i * 1.9); });
    for (const h of this.houses) if (Math.random() < dt * 1.6) this.smoke.emit({ x: h.x, y: h.y, z: h.z, vx: 0.25, vy: 0.55, vz: 0, life: 3.2, s0: 0.3, s1: 1.2, c0: [0.8, 0.8, 0.78, 0.2], c1: [0.85, 0.85, 0.83, 0] });
    this.lanternLight.intensity = 2.0 + 0.25 * Math.sin(t * 3.7);
    // tàn lửa + khói
    if (Math.random() < dt * 22) this.ember.emit({ x: FIRE.x + (Math.random() - 0.5) * 0.5, y: 0.5, z: FIRE.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.5, vy: 0.9 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.4, life: 1.6 + Math.random(), s0: 0.09, s1: 0.02, c0: [1, 0.7, 0.25, 1], c1: [1, 0.25, 0.05, 0], drag: 0.2 });
    if (Math.random() < dt * 4) this.smoke.emit({ x: FIRE.x, y: 1.4, z: FIRE.z - 0.1, vx: 0.15, vy: 0.6, vz: -0.05, life: 3, s0: 0.5, s1: 1.8, c0: [0.62, 0.62, 0.6, 0.16], c1: [0.7, 0.7, 0.68, 0] });
    this.ember.update(dt); this.smoke.update(dt);
    // cây đung đưa, nắng lay động, bóng lá trôi
    // nhà sư: chu kỳ 6s = hít vào → tụng kinh (miệng mấp máy, thỉnh thoảng cúi đầu) → thở ra → cúi chào
    for (const m of this.monks) {
      const T = (t + m.userData.ph) % 6, at = m.userData.at;
      let f;
      if (T < 0.6) f = 0; else if (T < 1.4) f = 1;
      else if (T < 4.2) { const beat = Math.floor((T - 1.4) * 3.2); f = beat % 6 === 5 ? 3 : beat % 2 === 0 ? 2 : 1; }
      else if (T < 4.9) f = 0; else if (T < 5.5) f = 4; else f = 5;
      if (f !== m.userData.frame) { m.userData.frame = f; at.tex.offset.x = f / at.frames; }
      m.rotation.z = Math.sin(t * 0.9 + m.userData.ph * 5) * 0.028;
    }
    // sóng âm + đom đóm vàng + khói hương quanh sân thiền
    if (this.elder) {
      const [pcx, pcz] = this.plazaC, T = t % 6, chanting = T > 1.4 && T < 4.2;
      const beatIdx = Math.floor(t / 0.95);
      if (chanting && beatIdx !== this.lastBeat) {
        this.lastBeat = beatIdx;
        const rg = this.chantRings.find((r) => r.userData.age > 2.8);
        if (rg) { rg.userData.age = 0; rg.visible = true; }
      }
      for (const rg of this.chantRings) {
        if (rg.userData.age > 2.8) { rg.visible = false; continue; }
        rg.userData.age += dt; const k = rg.userData.age / 2.8;
        rg.scale.set(1.6 + k * 8.4, (1.6 + k * 8.4) * 0.84, 1); rg.material.opacity = 0.26 * (1 - k) * (1 - k);
      }
      this.halo.material.opacity = 0.1 + 0.04 * Math.sin(t * 1.05) + (chanting ? 0.04 : 0);
      if (Math.random() < dt * 9) {
        const a = Math.random() * Math.PI * 2, rr = 0.6 + Math.random() * 2.8;
        this.motes.emit({ x: pcx + Math.cos(a) * rr, y: groundY(pcx, pcz) + 0.3, z: pcz + Math.sin(a) * rr * 0.85, vx: (Math.random() - 0.5) * 0.12, vy: 0.22 + Math.random() * 0.25, vz: (Math.random() - 0.5) * 0.1, life: 3.2 + Math.random() * 1.6, s0: 0.1, s1: 0.03, c0: [1, 0.86, 0.45, 0.85], c1: [1, 0.7, 0.3, 0], drag: 0.1 });
      }
      if (Math.random() < dt * 5) {
        const [ix, iy, iz] = this.incensePos;
        this.incense.emit({ x: ix + (Math.random() - 0.5) * 0.18, y: iy, z: iz, vx: 0.03 + (Math.random() - 0.5) * 0.04, vy: 0.4, vz: 0, life: 3, s0: 0.1, s1: 0.5, c0: [0.95, 0.95, 0.9, 0.22], c1: [0.95, 0.95, 0.9, 0], drag: 0.3 });
      }
      this.motes.update(dt); this.incense.update(dt);
    }
    for (const s of this.sway) s.rotation.z = Math.sin(t * 0.8 + s.userData.phase) * 0.012;
    for (const r of this.rays) r.material.opacity = 0.07 + 0.05 * Math.sin(t * 0.5 + r.userData.phase);
    this.dapple.offset.set(t * 0.004, t * 0.002);
    this.cloudShadow.offset.set(t * 0.006, t * 0.0025);
    if (this.mill) this.mill.rotation.z -= dt * 0.55;
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 340) c.position.x = -340; c.quaternion.copy(camera.quaternion); }
    this.sky.position.copy(camera.position);
    // sprite gần lửa ám màu cam
    for (const { mesh, base } of this.tintables) {
      const d = Math.hypot(mesh.position.x - FIRE.x, mesh.position.z - FIRE.z);
      const f = Math.max(0, 1 - d / 8.5) ** 2 * fl;
      mesh.material.color.setRGB(base.r * (1 + 0.55 * f), base.g * (1 + 0.2 * f), base.b * (1 - 0.15 * f));
    }
  }
}
