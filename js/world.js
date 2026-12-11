/* Môi trường 2.5D: địa hình khối (voxel) phủ texture pixel, ao/hồ nước, cầu đá, rừng sprite, lửa trại, ánh sáng.
 * Số liệu bố cục nằm ở layout.js; nội dung từng khu (đồi nhà sư, thung lũng, trại, sân tập, nông trại) nằm ở zones.js. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import { Particles, makeAmbient } from './fx.js';
import {
  WORLD, PLAY, POND, LAKE, WATERS, PLAZA, TEMPLE, FIRE, CAMP2, BRIDGE, ARENA, PITCH, TILT, PLOTS, CHANNEL,
  inEllipse, inWater, nearHouse, dirtAmount, heightGrid, heightAtTile, bridgeY, onBridge, groundY, farmPlot, channelDist, inArena, HOUSES,
} from './layout.js';
import { buildMonkHill, buildWest, buildCamp, buildTraining, buildFarm } from './zones.js';

export * from './layout.js';

const SUN = new THREE.Color(1.0, 0.96, 0.86);
// Sprite của art2.js có lề trong suốt 1px (trái/phải/trên): phóng khung theo lề để điểm ảnh giữ nguyên cỡ, đáy vẫn chạm đất
const texFit = (t) => { const im = t && t.image; return im && im.userW ? [im.width / im.userW, im.height / im.userH] : [1, 1]; };
const K_AREA = 2.6; // hệ số nhân số lượng cỏ/hoa/đá vì bản đồ rộng hơn bản cũ khoảng 2,6 lần

// ---------------------------------------------------------------- Texture mặt đất (vẽ theo từng mảnh để không vượt giới hạn texture của điện thoại)
const CHUNK = 46, S = 20, B = 4;   // 46 ô mỗi mảnh (920 px); 20 px mỗi ô; khối vẽ 4x4 px để nền mượt mà vẫn pixel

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
// Sân lát đá của chùa: phiến vuông 0.8, viền đá sẫm, ít rêu
function templeColor(wx, wz, r) {
  const u = Math.sqrt(inEllipse(wx, wz, TEMPLE));
  if (u > 0.93) return r() < 0.5 ? '#767c82' : '#6a7077';
  const gx = (wx + 100) * 1.25, gz = (wz + 100) * 1.25, fx = gx % 1, fz = gz % 1;
  if (fx < 0.1 || fz < 0.1) return '#7c8288';
  const h = (Math.floor(gx) * 7 + Math.floor(gz) * 13) % 5;
  if (r() < 0.04) return '#6f9a52';
  if (u < 0.2) return h % 2 ? '#d8b878' : '#caa968';     // tâm sân: đá vàng nhạt
  return ['#b9bec3', '#aeb3b9', '#c4c8cc', '#a6abb2', '#b4b9bf'][h];
}
// Sân đấu tập: cát được cào thành vệt, vòng tròn tỉ thí ở giữa, nền đất nện sát hàng rào
function arenaColor(wx, wz, r) {
  const e = Math.min(wx - ARENA.x0, ARENA.x1 - wx, wz - ARENA.z0, ARENA.z1 - wz);
  if (e < 0.55) return r() < 0.5 ? '#a98550' : '#b9945a';
  const cx = (ARENA.x0 + ARENA.x1) / 2, cz = (ARENA.z0 + ARENA.z1) / 2, d = Math.hypot(wx - cx, wz - cz);
  if (Math.abs(d - 3.3) < 0.14 || d < 0.3) return '#8a6a3a';
  if (Math.abs(Math.abs(wx - cx) - 5.2) < 0.08 && Math.abs(wz - cz) < 3.6) return '#c4a468';     // vạch kẻ hai bên
  const rake = Math.floor(wz * 2.5) % 2 === 0;
  const base = rake ? ['#e8d49e', '#e2cd96', '#eedaa6'] : ['#dcc68c', '#d4be84', '#e0ca92'];
  return base[(r() * 3) | 0];
}
const LANES = [24.3, 33.75, 39.95, 48.45, 56.95];

function paintChunk(ci, c0, c1) {
  const wT = c1 - c0, [c, x] = A.cv(wT * S, WORLD.D * S), r = A.rng(4242 + ci * 977);
  const gx0 = WORLD.X0 + c0, hg = heightGrid();
  const th = (wx, wz) => hg[Math.floor(wz - WORLD.Z0) * WORLD.W + Math.floor(wx - WORLD.X0)];
  const greens = ['#a9d44a', '#8cc441', '#74b23e', '#5ea03a', '#488c36', '#38752f'];
  const treeShade = [[-12, -2, 3.2], [-14, 4, 2.6], [-9.5, 5.5, 2.2], [-10.5, -6, 2.4]];
  for (let py = 0; py < c.height; py += B) {
    for (let px = 0; px < c.width; px += B) {
      const wx = gx0 + (px + B / 2) / S, wz = WORLD.Z0 + (py + B / 2) / S;
      const j = (r() - 0.5) * 0.35;
      let col;
      const out = wx < PLAY.xmin || wx > PLAY.xmax || wz < PLAY.zmin || wz > PLAY.zmax;
      let ew = 99, wb = POND;
      for (const w of WATERS) { const e = inEllipse(wx, wz, w); if (e < ew) { ew = e; wb = w; } }
      if (ew < 1.0) { // đáy ao / hồ
        const t = Math.min(1, (1 - ew) * 1.6 + j * 0.3);
        col = t > 0.62 ? '#7d7a52' : t > 0.3 ? '#a5976a' : '#cdb87c';
      } else if (!out && inEllipse(wx, wz, wb, 1.15) < 1.0) { // bờ cát quanh nước
        col = r() < 0.5 ? '#dcc88c' : '#cdb97c';
      } else if (out) { // nền rừng trên vách, núi đá và tuyết trên cao
        const t = th(wx, wz);
        if (t > 6.6) col = ['#f4f8fc', '#e2eaf4', '#d0dcea', '#f8fbff'][(r() * 4) | 0];
        else if (t > 4.4) col = ['#7e8088', '#6c6e78', '#8e9096', '#5e6068'][(r() * 4) | 0];
        else col = ['#3d7d36', '#2f6a30', '#265a2c', '#4a8a3a'][Math.min(3, Math.floor((r() + (Math.sin(wx * 0.9) * 0.5 + 0.5)) * 2))];
      } else if (inEllipse(wx, wz, PLAZA) < 1.0) { // sân thiền: cát vàng + hoa văn mạn-đà-la
        col = plazaColor(wx, wz, r);
      } else if (inEllipse(wx, wz, TEMPLE) < 1.0) { // sân chùa lát đá
        col = templeColor(wx, wz, r);
      } else if (inArena(wx, wz)) { // sân đấu tập
        col = arenaColor(wx, wz, r);
      } else if (channelDist(wx, wz) < 0.35 && wx > 24 && wx < 65) { // mương nước tưới
        const d = channelDist(wx, wz), lane = LANES.some((l) => Math.abs(wx - l) < 0.75);
        if (d > 0.05) col = r() < 0.5 ? '#6a4a2a' : '#7a5a34';              // bờ mương
        else if (lane) col = Math.floor(wx * 4) % 2 ? '#a9743f' : '#8a5c34';  // cầu ván bắc qua mương
        else col = r() < 0.07 ? '#bfe8f4' : ['#4a9cc0', '#5eb2d2', '#3c88aa'][(r() * 3) | 0];
      } else {
        const fp = farmPlot(wx, wz), dirt = dirtAmount(wx, wz);
        if (fp >= 0 && PLOTS[fp].soil !== false && dirt < -0.3) { // thửa ruộng
          const P0 = PLOTS[fp];
          const ph = (((wz - P0.row0) / P0.sp) % 1 + 1) % 1, ridge = Math.min(ph, 1 - ph) < 0.32;   // luống thẳng hàng theo hàng cây
          const edge = Math.min(wx - P0.x0, P0.x1 - wx, wz - P0.z0, P0.z1 - wz) < 0.22;               // viền thửa
          if (P0.water) col = edge ? '#7a5a34' : r() < 0.05 ? '#d8f2ee' : ridge ? P0.ridge : P0.furrow; // ruộng lúa nước
          else { col = edge ? '#8a6a3a' : ridge ? P0.ridge : P0.furrow; if (!edge && r() < 0.06) col = '#4a3220'; }
        } else {
          const d2 = dirt + (r() - 0.5) * 0.35;
          if (d2 > 0.05) {
            col = ['#bb965a', '#a98550', '#c8a468', '#b08c54'][Math.floor(r() * 4)];
            if (Math.hypot(wx - FIRE.x, wz - FIRE.z) < 1.6 || Math.hypot(wx - CAMP2.x, wz - CAMP2.z) < 1.9) col = ['#4a3a2a', '#3a2e22', '#5a4a38'][Math.floor(r() * 3)]; // cháy xém
          } else {
            let n = 0.5 + 0.25 * Math.sin(wx * 0.62 + Math.sin(wz * 0.45) * 2.2) + 0.25 * Math.sin(wz * 0.5 + wx * 0.28);
            const hh = th(wx, wz);
            n += j + hh * 0.22;
            if (hh > 1.9 && r() < 0.05) n -= 0.4;
            for (const [tx, tz, tr] of treeShade) { const d = Math.hypot(wx - tx, wz - tz); if (d < tr) n += (1 - d / tr) * 0.7; }
            if (d2 > -0.45) n += 0.28; // viền cỏ khô quanh đường đất
            col = greens[Math.max(0, Math.min(5, Math.floor(n * 6)))];
          }
        }
      }
      x.fillStyle = col; x.fillRect(px, py, B, B);
    }
  }
  // Chi tiết: ngọn cỏ, sỏi, hoa (mật độ như bản cũ)
  const px2 = c.width * c.height / (2000 * 1520);
  const skip = (wx, wz) => {
    const fp = farmPlot(wx, wz);
    return (fp >= 0 && PLOTS[fp].soil !== false) || inEllipse(wx, wz, PLAZA) < 1.04 || inEllipse(wx, wz, TEMPLE) < 1.0 || inArena(wx, wz, 0.2) || (wx > 24 && channelDist(wx, wz) < 0.8);
  };
  for (let i = 0; i < 70000 * px2; i++) {
    const px = (r() * c.width) | 0, py = (r() * c.height) | 0;
    const wx = gx0 + px / S, wz = WORLD.Z0 + py / S;
    const out = wx < PLAY.xmin || wx > PLAY.xmax || wz < PLAY.zmin || wz > PLAY.zmax;
    if (!out && skip(wx, wz)) continue;
    let ew = 99; for (const w of WATERS) ew = Math.min(ew, inEllipse(wx, wz, w));
    if (ew < 1.05) { if (r() < 0.3) { x.fillStyle = '#6f6c48'; x.fillRect(px, py, 2, 1); } continue; }
    const dirt = out ? -9 : dirtAmount(wx, wz);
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
  for (let i = 0; i < 1100 * px2; i++) {
    const px = (r() * (c.width - 4)) | 0, py = (r() * (c.height - 4)) | 0;
    const wx = gx0 + px / S, wz = WORLD.Z0 + py / S;
    if (wx < PLAY.xmin || wx > PLAY.xmax || wz < PLAY.zmin || wz > PLAY.zmax) continue;
    if (dirtAmount(wx, wz) > -0.3 || inWater(wx, wz, 1.3) || skip(wx, wz)) continue;
    const fc = flowerCols[(r() * 4) | 0];
    x.fillStyle = fc; x.fillRect(px + 1, py, 1, 3); x.fillRect(px, py + 1, 3, 1);
    x.fillStyle = '#ffeaa0'; x.fillRect(px + 1, py + 1, 1, 1);
  }
  return A.tex(c);
}

// ---------------------------------------------------------------- Lưới địa hình (chia mảnh theo trục x: mỗi mảnh có texture + lưới riêng, camera chỉ vẽ mảnh nhìn thấy)
function buildTerrain(chunks, cliffTex) {
  const { W, D, X0, Z0 } = WORLD, hts = heightGrid();
  const H = (ix, iz) => (ix < 0 || iz < 0 || ix >= W || iz >= D ? null : hts[iz * W + ix]);
  const mk = (P, N, U, map) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map }));
  };
  const quad = (P, N, U, a, b, c, d, n, ua, ub, uc, ud) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
    const tris = flip ? [[a, c, b, ua, uc, ub], [a, d, c, ua, ud, uc]] : [[a, b, c, ua, ub, uc], [a, c, d, ua, uc, ud]];
    for (const [p0, p1, p2, u0, u1, u2] of tris) { P.push(...p0, ...p1, ...p2); N.push(...n, ...n, ...n); U.push(...u0, ...u1, ...u2); }
  };
  const meshes = [];
  for (const { c0, c1, tex } of chunks) {
    const topP = [], topN = [], topU = [], sideP = [], sideN = [], sideU = [], cw = c1 - c0;
    const uv = (x, z) => [(x - (X0 + c0)) / cw, 1 - (z - Z0) / D];
    for (let iz = 0; iz < D; iz++) for (let ix = c0; ix < c1; ix++) {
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
    meshes.push(mk(topP, topN, topU, tex));
    if (sideP.length) meshes.push(mk(sideP, sideN, sideU, cliffTex));
  }
  return meshes;
}

// ---------------------------------------------------------------- Lớp đối tượng
export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.colliders = [];        // vòng tròn chặn đường {x, z, r}
    this.tintables = [];        // sprite chịu ánh lửa trại
    this.monks = [];
    this.sway = [];             // cây đung đưa nhẹ
    this.flutter = [];          // cờ phấp phới
    this.shadowBatch = [];      // bóng của vật tĩnh gộp thành một lần vẽ
    this.windU = { heroS: { value: new THREE.Vector3(-9999, -9999, 0) }, heroR: { value: 100 }, fade: { value: 8 }, time: { value: 0 }, hero: { value: new THREE.Vector3(999, 0, 999) } };
    this.houses = []; this.postGlows = [];
    this.time = 0; this.fireX = FIRE.x; this.fireZ = FIRE.z;
    this.build();
  }

  // --- tiện ích sprite
  sprite(texture, w, h, { additive = false, tint = true, shade = true } = {}) {
    const [kx, ky] = texFit(texture);
    const g = new THREE.PlaneGeometry(w * kx, h * ky);
    g.translate(0, (h * ky) / 2, 0);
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
  // bóng động (nhân vật, thú, hình nộm): một mesh riêng để di chuyển được
  blobShadow(x, z, r, y = 0.03) {
    const m = new THREE.Mesh(this.shadowGeo, new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + groundY(x, z), z); m.scale.set(r * 2, r * 2, 1);
    this.scene.add(m);
    return m;
  }
  // bóng của vật đứng yên: gom hết vào một InstancedMesh cuối lúc dựng cảnh
  staticShadow(x, z, r, y = 0.03) { this.shadowBatch.push([x, z, r, y]); }
  flushShadows() {
    const list = this.shadowBatch; if (!list.length) return;
    const im = new THREE.InstancedMesh(this.shadowGeo, new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }), list.length);
    const d = new THREE.Object3D(); d.rotation.x = -Math.PI / 2;
    list.forEach(([x, z, r, y], i) => { d.position.set(x, y + groundY(x, z), z); d.scale.set(r * 2, r * 2, 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    this.scene.add(im); this.shadowBatch = [];
  }
  // Gió: cỏ/hoa/cây đung đưa, và cúi rạp ra xa khi nhân vật đi qua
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

  // Sprite gieo hàng loạt bằng InstancedMesh (cỏ, hoa, cây trồng, hàng rào...). positions: [x, z, (y)]
  instSprites(texture, w, h, positions, scl = [0.8, 1.2], windAmp = 0.16, push = 0.45, rnd = Math.random, flipRand = true) {
    if (!positions.length) return null;
    const [kx, ky] = texFit(texture);
    const g = new THREE.PlaneGeometry(w * kx, h * ky); g.translate(0, (h * ky) / 2, 0);
    const m = this.wind(new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN }), windAmp, push);
    const im = new THREE.InstancedMesh(g, m, positions.length); const d = new THREE.Object3D();
    positions.forEach(([x, z, y0], i) => {
      const s = scl[0] + rnd() * (scl[1] - scl[0]);
      d.position.set(x, y0 ?? groundY(x, z), z); d.rotation.set(TILT, 0, 0); d.scale.set(s * (flipRand && rnd() < 0.5 ? -1 : 1), s, 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    });
    this.scene.add(im);
    return im;
  }

  place(tex, w, h, x, z, { r = 0, dy = 0, shadow = 1.2, flip = 1, vivid = false, tint = true } = {}) {
    const s = this.sprite(tex, w, h, { tint });
    if (vivid) { s.material.fog = false; s.material.color.set('#ffffff'); this.tintables = this.tintables.filter((t) => t.mesh !== s); }
    s.position.set(x, groundY(x, z) + dy, z); s.scale.x = flip; this.scene.add(s);
    if (shadow) this.staticShadow(x, z + 0.1, shadow);
    if (r) this.circle(x, z, r);
    return s;
  }
  // cột đèn gỗ có quầng sáng nhấp nháy
  lampPost(x, z) {
    this.place(A.makePost(), 1.1, 2.6, x, z, { r: 0.2, shadow: 0.6 });
    const g = this.sprite(A.makeGlow('rgba(255,210,120,1)', 'rgba(255,170,70,0.4)'), 2.2, 2.2, { additive: true });
    g.material.opacity = 0.5; g.position.set(x + 0.3, groundY(x, z) + 1.55, z + 0.05); g.rotation.x = -PITCH; this.scene.add(g);
    this.postGlows.push(g);
  }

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
    const chunks = [];
    for (let c0 = 0, ci = 0; c0 < WORLD.W; c0 += CHUNK, ci++) { const c1 = Math.min(WORLD.W, c0 + CHUNK); chunks.push({ c0, c1, tex: paintChunk(ci, c0, c1) }); }
    for (const m of buildTerrain(chunks, A.makeCliff())) scene.add(m);

    this.buildWater();
    this.buildBridge();
    this.buildForest();
    this.buildProps();
    this.buildVillage();
    buildMonkHill(this);   // đồi nhà sư (giữ nguyên chỗ)
    buildWest(this);       // thung lũng phía tây: hồ sen, rừng tre, chùa, đèn đá
    buildCamp(this);       // khu cắm trại lớn phía nam
    buildTraining(this);   // khu đấu tập
    buildFarm(this);       // đồng ruộng, nông trại, chuồng trại
    this.buildSky();
    this.buildFires();
    this.buildAtmosphere();
    this.flushShadows();
  }

  // --- Ao + hồ nước
  buildWater() {
    this.waterU = { time: { value: 0 } };
    for (const w of WATERS) {
      const g = new THREE.PlaneGeometry(w.rx * 2 + 2, w.rz * 2 + 2);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.ShaderMaterial({
        uniforms: { time: this.waterU.time, cen: { value: new THREE.Vector2(w.cx, w.cz) }, rad: { value: new THREE.Vector2(w.rx, w.rz) } },
        transparent: true, fog: false, depthWrite: false,
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `
        precision highp float; uniform float time; uniform vec2 cen, rad; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        void main(){
          vec2 p = vW.xz;
          vec2 q = (p - cen) / rad;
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
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(w.cx, -0.22, w.cz);
      this.scene.add(mesh);
      if (w === POND) this.water = mesh;
    }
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
    this.treeSize = [[3.4, 5.1], [3.4, 5.1], [2.8, 4.9]];
    const kindSize = this.treeSize;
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
      const px = side < 0 ? PLAY.xmin - 0.8 - o * 1.8 - rnd() : PLAY.xmax + 0.8 + o * 1.8 + rnd(), pz = z + rnd();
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

    // Cây lớn nổi bật quanh làng
    const hero = [
      [-18.0, -2.4, 0, 1.5], [-14.6, 4.4, 1, 1.35], [-18.2, -6.4, 1, 1.25], [-17.8, -4.2, 0, 1.2], [-18.2, 1.8, 2, 1.15],
      [-6, -11.2, 1, 1.2], [6, -11.4, 0, 1.2],
    ];
    for (const [x, z, k, s] of hero) this.bigTree(x, z, k, s, rnd);
  }
  // cây lớn riêng lẻ (có va chạm, bóng, đung đưa)
  bigTree(x, z, k, s, rnd = Math.random) {
    const [w, h] = this.treeSize[k];
    const t = this.sprite(this.treeTex[k], w * s, h * s);
    t.position.set(x, groundY(x, z), z); t.userData.phase = rnd() * 6; this.scene.add(t);
    this.sway.push(t);
    this.circle(x, z, 0.55 * s); this.staticShadow(x, z + 0.15, 1.9 * s);
    return t;
  }

  // --- Bụi, cỏ, hoa, đá, khúc gỗ, đèn
  buildProps() {
    const scene = this.scene, rnd = A.rng(777);
    const inst = (texture, w, h, positions, scl, windAmp, push) => this.instSprites(texture, w, h, positions, scl, windAmp, push, rnd);
    const grassOk = (x, z, margin = 0.35) => !(inWater(x, z, 1.2) || inEllipse(x, z, PLAZA, 0.3) < 1 || inEllipse(x, z, TEMPLE, 0.1) < 1 || dirtAmount(x, z) > -margin ||
      farmPlot(x, z) >= 0 || nearHouse(x, z) || inArena(x, z, 0.4) || (x > 24 && channelDist(x, z) < 1.0));
    const meadow = (n, margin = 0.35) => {
      const out = [];
      for (let t = 0; t < n * 6 && out.length < n; t++) {
        const x = PLAY.xmin + 0.5 + rnd() * (PLAY.xmax - PLAY.xmin - 1), z = PLAY.zmin + 0.5 + rnd() * (PLAY.zmax - PLAY.zmin - 0.5);
        if (!grassOk(x, z, margin)) continue;
        out.push([x, z]);
      }
      return out;
    };
    this.meadow = meadow; this.grassOk = grassOk;
    const K = K_AREA;
    inst(A.makeTuft(1, 0), 0.7, 0.6, meadow(Math.round(430 * K)));
    inst(A.makeTuft(2, 1), 0.7, 0.6, meadow(Math.round(300 * K)));
    inst(A.makeFern(5), 1.3, 0.8, meadow(Math.round(75 * K)), [0.9, 1.5]);
    inst(A.makeFlower('#ff9ec0'), 0.4, 0.6, meadow(Math.round(100 * K)), [0.8, 1.2], 0.1);
    inst(A.makeFlower('#ffffff'), 0.4, 0.6, meadow(Math.round(100 * K)), [0.8, 1.2], 0.1);
    inst(A.makeFlower('#ffd24a'), 0.4, 0.6, meadow(Math.round(100 * K)), [0.8, 1.2], 0.1);
    inst(A.makeFlower('#8fb8ff'), 0.4, 0.6, meadow(Math.round(55 * K)), [0.8, 1.2], 0.1);
    inst(A.makeMushroom(), 0.55, 0.5, meadow(Math.round(34 * K)), [0.8, 1.2], 0.02);
    // lau sậy/cỏ cao ven nước
    const reeds = [];
    for (const w of WATERS) for (let i = 0; i < (w === POND ? 70 : 90); i++) { const a = rnd() * Math.PI * 2; const px = w.cx + Math.cos(a) * (w.rx + 0.6 + rnd() * 0.7), pz = w.cz + Math.sin(a) * (w.rz + 0.5 + rnd() * 0.7); if (pz > PLAY.zmin + 0.4 && !onBridge(px, pz) && !inWater(px, pz, 0.3)) reeds.push([px, pz]); }
    inst(A.makeTuft(9, 1), 0.9, 0.9, reeds, [1.0, 1.6], 0.22);

    // Bụi cây (đi xuyên qua được)
    const bushTex = [A.makeBush(1, '#ff8fb0'), A.makeBush(2, null), A.makeBush(3, '#ffe066')];
    const bushes = [[-8, 3.6], [-6.6, 6.8], [3.6, 7.2], [7.2, 6.2], [-14, 1], [-2.5, -3.4], [-8.8, -4.6], [-4, 9.2], [1.8, -5.2], [8.0, -4.4]];
    bushes.forEach(([x, z], i) => {
      const s = 0.8 + rnd() * 0.4, b = this.sprite(bushTex[i % 3], 1.6 * s, 1.1 * s);
      b.position.set(x, groundY(x, z), z); scene.add(b); this.staticShadow(x, z + 0.1, 0.9 * s);
    });
    this.bushTex = bushTex;

    // Tảng đá (pixel-art có khối và rêu)
    const rockTex = [A.makeRock(1, 44, 32, true), A.makeRock(2, 36, 26, true), A.makeRock(3, 30, 22, false), A.makeRock(4, 48, 22, true, true), A.makeRock(5, 26, 20, false)];
    const rockSize = [[2.2, 1.6], [1.8, 1.3], [1.5, 1.1], [2.4, 1.1], [1.3, 1.0]];
    this.rockTex = rockTex; this.rockSize = rockSize;
    this.rock = (x, z, s, i = 0) => {
      const k = i % rockTex.length, [rw, rh] = rockSize[k];
      this.place(rockTex[k], rw * s * 0.8, rh * s * 0.8, x, z, { r: (k === 3 ? 0.62 : 0.5) * s * 0.8, dy: -0.1, shadow: 0.9 * s, flip: i % 2 ? -1 : 1 });
    };
    [[-9.2, -3.6, 1.5], [-1, -4.2, 0.9], [-6.5, -4.8, 0.9], [3, 9.4, 1.1], [-19.5, 3.6, 1.6], [-21.5, -6.4, 1.5], [-25.2, 8.6, 1.3], [-32, 0.6, 1.5], [-10.6, -12.4, 1.2], [4.6, -4.6, 1.1]]
      .forEach(([x, z, s], i) => this.rock(x, z, s, i));
    // sỏi nhỏ rải rác (không cản đường)
    const pebbles = [];
    for (let i = 0; i < Math.round(140 * K); i++) { const x = PLAY.xmin + 1 + rnd() * (PLAY.xmax - PLAY.xmin - 2), z = PLAY.zmin + 1 + rnd() * (PLAY.zmax - PLAY.zmin - 2); if (inWater(x, z, 1.1) || inEllipse(x, z, PLAZA, 0.3) < 1 || inEllipse(x, z, TEMPLE, 0) < 1 || farmPlot(x, z) >= 0 || nearHouse(x, z) || inArena(x, z, 0.3)) continue; pebbles.push([x, z]); }
    const hp = pebbles.length >> 1;
    inst(A.makeRock(21, 14, 10, false), 0.7, 0.5, pebbles.slice(0, hp), [0.6, 1.2], 0, 0);
    inst(A.makeRock(22, 12, 9, true), 0.6, 0.45, pebbles.slice(hp), [0.6, 1.2], 0, 0);

    // Khúc gỗ làm ghế quanh lửa
    const bark = A.makeBark(), ring = A.makeBarrelRing();
    const logMat = [new THREE.MeshLambertMaterial({ map: bark }), new THREE.MeshLambertMaterial({ map: ring }), new THREE.MeshLambertMaterial({ map: ring })];
    this.log = (x, z, len, rot, r = 0.34) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), logMat);
      m.rotation.z = Math.PI / 2; const holder = new THREE.Group(); holder.add(m);
      holder.position.set(x, groundY(x, z) + r * 0.95, z); holder.rotation.y = rot; scene.add(holder);
      for (let t = -len / 2 + 0.3; t <= len / 2 - 0.3; t += 0.6) this.circle(x + Math.cos(rot) * t, z - Math.sin(rot) * t, r + 0.05);
      this.staticShadow(x, z + 0.1, len * 0.55);
    };
    this.log(-7.4, 0.9, 2.4, 0.5); this.log(-4.2, -2.9, 2.3, -0.2); this.log(-5.0, 3.7, 2.0, 0.15, 0.3);

    // Đèn lồng
    const lt = this.sprite(A.makeLantern(), 0.9, 2.0);
    this.lanternPos = new THREE.Vector3(-1.5, 0, 3.6);
    lt.position.copy(this.lanternPos); scene.add(lt); this.circle(-1.5, 3.6, 0.3);
    this.lanternLight.position.set(-1.5, 1.35, 3.8);
    const glow = this.sprite(A.makeGlow('rgba(255,210,120,1)', 'rgba(255,170,70,0.4)'), 2.4, 2.4, { additive: true });
    glow.material.opacity = 0.6; glow.position.set(-1.5, 0.8, 3.7); glow.rotation.x = -PITCH; scene.add(glow);
    this.lanternGlow = glow;
  }

  addHouse(x, z, col, seed, sc) {
    const scene = this.scene;
    const tx = A.makeHouse(col, seed);
    const gy = groundY(x, z);
    const s = this.sprite(tx, 84 / A.PPU * sc, 76 / A.PPU * sc); s.position.set(x, gy - 0.62 * sc, z); scene.add(s);
    this.staticShadow(x + 0.1, z - 0.3, 2.4 * sc);
    for (let t = -1.7 * sc; t <= 1.7 * sc; t += 0.75) this.circle(x + t, z - 0.35 * sc, 0.5);
    for (const wx of [-1.1, 1.1]) {
      const g = this.sprite(A.makeGlow('rgba(255,214,130,1)', 'rgba(255,170,60,0.35)'), 1.6 * sc, 1.6 * sc, { additive: true });
      g.material.opacity = 0.55; g.position.set(x + wx * sc, gy + 1.35 * sc, z + 0.05); g.rotation.x = -PITCH; scene.add(g);
      this.postGlows.push(g);
    }
    this.houses.push({ x: x + 0.7 * sc, y: gy + 3.55 * sc, z: z - 0.3 });
  }

  // --- Làng: nhà, giếng, hàng rào, thùng, rơm, đèn cột, luống hoa
  buildVillage() {
    const place = (...a) => this.place(...a);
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
    place(A.makeCart(), 2.3, 1.45, 20.2, -7.6, { r: 0.85, shadow: 1.2 });
    place(barrel, 1.0, 1.2, -11.1, 9.4, { r: 0.38, shadow: 0.6 });
    place(crate, 1.2, 1.1, -10.2, 9.7, { r: 0.42, shadow: 0.7 });
    place(A.makeCart(), 2.3, 1.45, -9.0, 8.2, { r: 0.85, shadow: 1.2, flip: -1 });
    // gốc cây
    for (const [x, z] of [[-9.2, -6.2], [-7.2, 9.4], [7.0, 8.6]]) place(A.makeStump(), 1.0, 0.9, x, z, { r: 0.4, shadow: 0.6 });
    // luống hoa
    place(A.makeFlowerBed(1), 2.0, 0.9, -16.0, 8.2, { shadow: 0 });
    place(A.makeFlowerBed(2), 2.0, 0.9, -11.6, 7.4, { shadow: 0 });
    place(A.makeFlowerBed(3), 2.0, 0.9, 11.0, -11.3, { shadow: 0 });
    // cột đèn
    for (const [x, z] of [[2.8, 8.9], [6.8, 8.9], [-11.9, -8.1], [11.9, -8.1], [-9.0, 5.2], [7.6, 4.0]]) this.lampPost(x, z);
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

    // núi xa nhiều lớp (bay màu khói xanh), vòng quanh tâm bản đồ
    const rnd = A.rng(99), CX = (PLAY.xmin + PLAY.xmax) / 2;
    const layer = (n, R, col, hMin, hMax, rMin, rMax) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.15, h = hMin + rnd() * (hMax - hMin), r = rMin + rnd() * (rMax - rMin);
        const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + ((rnd() * 3) | 0), 1), new THREE.MeshLambertMaterial({ color: col, flatShading: true, fog: false }));
        m.position.set(CX + Math.cos(a) * R * 1.12, h / 2 - 6, Math.sin(a) * R * 0.9 - 20); m.rotation.y = rnd() * 6; scene.add(m);
        if (h > 46) { const sh = h * 0.3, cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, sh, 6, 1), new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true, fog: false })); cap.position.set(m.position.x, h - sh / 2 - 6 + 0.1, m.position.z); cap.rotation.y = m.rotation.y; scene.add(cap); }
      }
    };
    layer(22, 235, 0x9cb8cc, 38, 70, 30, 55); layer(26, 185, 0x7f9fb0, 28, 54, 26, 46); layer(24, 140, 0x6a8c8e, 18, 36, 22, 36);

    // mây trôi
    this.clouds = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: A.makeCloud(i + 1), transparent: true, depthWrite: false, fog: false, opacity: 0.92 }));
      const wd = 70 + rnd() * 90; m.scale.set(wd, wd * 0.42, 1);
      m.position.set(-300 + rnd() * 600, 18 + rnd() * 34, -270 + rnd() * 150); m.renderOrder = -10; m.userData.speed = 1.2 + rnd() * 1.6; scene.add(m); this.clouds.push(m);
    }
    // bóng mây lướt trên mặt đất
    const [cc, cx] = A.cv(256, 256);
    for (let i = 0; i < 14; i++) { const x = rnd() * 256, y = rnd() * 256, r = 28 + rnd() * 34; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const g = cx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, 'rgba(10,30,50,0.9)'); g.addColorStop(1, 'rgba(10,30,50,0)'); cx.fillStyle = g; cx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
    const st = A.tex(cc, { smooth: true, repeat: true });
    const pw = PLAY.xmax - PLAY.xmin, pd = PLAY.zmax - PLAY.zmin;
    st.repeat.set(2.4 * pw / 68, 1.6 * pd / 30); this.cloudShadow = st;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0.2, fog: false }));
    sm.rotation.x = -Math.PI / 2; sm.position.set(CX, 0.06, (PLAY.zmax + PLAY.zmin) / 2); scene.add(sm);
  }

  // --- Lửa trại (lửa, củi, nồi, tàn lửa): đống lửa chính của làng và đống lửa lớn của khu cắm trại
  buildFires() {
    const scene = this.scene;
    this.flameTex = [0, 1, 2, 3].map((i) => A.makeFlame(i));
    this.fires = [];
    const bark = A.makeBark();
    const lm = new THREE.MeshLambertMaterial({ map: bark, color: 0xb08060 });
    const addFire = (P, k = 1) => {
      for (let i = 0; i < 4; i++) { // củi xếp chéo
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * k, 0.13 * k, 1.1 * k, 8), lm);
        m.rotation.z = Math.PI / 2 - 0.25; const h = new THREE.Group(); h.add(m);
        h.rotation.y = (i / 4) * Math.PI; h.position.set(P.x, 0.16, P.z); scene.add(h);
      }
      for (let i = 0; i < 10; i++) { // vòng đá quanh lửa
        const a = (i / 10) * Math.PI * 2, rr = (0.92 + (i % 2) * 0.05) * k;
        const sp = this.sprite(A.makeRock(30 + (i % 4), 18, 13, false), 0.62 * k, 0.45 * k); sp.position.set(P.x + Math.cos(a) * rr, 0.0, P.z + Math.sin(a) * rr * 0.9); sp.scale.x = i % 2 ? -1 : 1; scene.add(sp);
      }
      this.circle(P.x, P.z, 0.95 * k);
      this.blobShadow(P.x, P.z, 1.6 * k, 0.025);
      const tri = this.sprite(A.makeTripod(), 1.8 * k, 2.0 * k); tri.position.set(P.x, 0, P.z - 0.1); scene.add(tri); // giá ba chân + nồi
      const flames = [];
      for (let i = 0; i < 3; i++) { // ngọn lửa
        const f = this.sprite(this.flameTex[i], (1.1 - i * 0.18) * k, (1.55 - i * 0.2) * k, { additive: true });
        f.position.set(P.x + (i - 1) * 0.18 * k, 0.12, P.z + 0.35 * k + i * 0.03); f.rotation.x = -PITCH * 0.85; scene.add(f); flames.push(f);
      }
      const gl = this.sprite(A.makeGlow('rgba(255,170,80,1)', 'rgba(255,110,30,0.35)'), 6 * k, 6 * k, { additive: true }); // quầng sáng
      gl.material.opacity = 0.55; gl.position.set(P.x, 0.2, P.z + 0.5); gl.rotation.x = -PITCH; scene.add(gl);
      const flat = new THREE.Mesh(new THREE.PlaneGeometry(9 * k, 9 * k), new THREE.MeshBasicMaterial({ map: A.makeGlow('rgba(255,150,60,1)', 'rgba(255,100,20,0.3)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
      flat.rotation.x = -Math.PI / 2; flat.position.set(P.x, 0.05, P.z); scene.add(flat);
      this.fires.push({ x: P.x, z: P.z, k, ph: this.fires.length * 2.7, flames, glow: gl, flat });
      return this.fires[this.fires.length - 1];
    };
    const f1 = addFire(FIRE, 1); this.fireGlow = f1.glow; this.fireFlat = f1.flat; this.flames = f1.flames;
    addFire(CAMP2, 1.25);
    this.ember = new Particles(scene, 200, true);
    this.smoke = new Particles(scene, 160, false);
  }

  // --- Không khí: tia nắng, bóng lá, đom đóm
  buildAtmosphere() {
    const scene = this.scene;
    const rayTex = A.makeRay();
    this.rays = [];
    for (let i = 0; i < 14; i++) {
      const g = new THREE.PlaneGeometry(2.4 + (i % 3) * 0.9, 20);
      const m = new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const r = new THREE.Mesh(g, m);
      r.position.set(PLAY.xmin + 6 + i * 10.2, 8, -6 + (i % 2) * 5 + (i % 3) * 4);
      r.rotation.set(0.15, 0.35, -0.62); // chéo từ trên-trái xuống
      r.userData.phase = i * 1.3; scene.add(r); this.rays.push(r);
    }
    const pw = PLAY.xmax - PLAY.xmin, pd = PLAY.zmax - PLAY.zmin;
    const dap = A.makeLeafDapple(); dap.repeat.set(7 * pw / 68, 3.4 * pd / 30);
    this.dapple = dap;
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), new THREE.MeshBasicMaterial({ map: dap, transparent: true, depthWrite: false, opacity: 0.7, fog: false }));
    dm.rotation.x = -Math.PI / 2; dm.position.set((PLAY.xmin + PLAY.xmax) / 2, 0.04, (PLAY.zmax + PLAY.zmin) / 2); scene.add(dm);
    this.ambientMat = makeAmbient(scene, 1100, { x0: PLAY.xmin, x1: PLAY.xmax, z0: PLAY.zmin + 1, z1: PLAY.zmax });
  }

  // --- Va chạm
  blocked(x, z, r = 0.3, circles = true) {
    if (x < PLAY.xmin || x > PLAY.xmax || z < PLAY.zmin || z > PLAY.zmax) return true;
    if (inEllipse(x, z, LAKE, 0.35) < 1) return true;
    if (x > CHANNEL.x0 - 0.2 && x < CHANNEL.x1 + 0.2 && Math.abs(z - CHANNEL.z) < CHANNEL.hw - 0.05 && !LANES.some((l) => Math.abs(x - l) < 0.75)) return true; // mương tưới: chỉ qua được ở các cầu ván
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
    for (const F of this.fires) {
      const ff = 0.85 + 0.15 * Math.sin(t * 17 + F.ph) + 0.08 * Math.sin(t * 29 + 1 + F.ph); F.fl = ff;
      F.flames.forEach((f, i) => {
        const k = Math.floor(t * 9 + i * 1.3 + F.ph) % 4;
        f.material.map = this.flameTex[k];
        f.scale.set(1 + 0.08 * Math.sin(t * 21 + i + F.ph), 0.92 + 0.14 * Math.sin(t * 15 + i * 2 + F.ph), 1);
      });
      F.glow.material.opacity = 0.42 + 0.18 * ff;
      F.flat.material.opacity = 0.35 + 0.18 * ff;
      // tàn lửa + khói
      if (Math.random() < dt * 22) this.ember.emit({ x: F.x + (Math.random() - 0.5) * 0.5, y: 0.5, z: F.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.5, vy: 0.9 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.4, life: 1.6 + Math.random(), s0: 0.09, s1: 0.02, c0: [1, 0.7, 0.25, 1], c1: [1, 0.25, 0.05, 0], drag: 0.2 });
      if (Math.random() < dt * 4) this.smoke.emit({ x: F.x, y: 1.4, z: F.z - 0.1, vx: 0.15, vy: 0.6, vz: -0.05, life: 3, s0: 0.5, s1: 1.8, c0: [0.62, 0.62, 0.6, 0.16], c1: [0.7, 0.7, 0.68, 0] });
    }
    this.lanternGlow.material.opacity = 0.5 + 0.12 * Math.sin(t * 3.1);
    this.postGlows.forEach((g, i) => { g.material.opacity = 0.45 + 0.1 * Math.sin(t * 2.7 + i * 1.9); });
    for (const h of this.houses) if (Math.random() < dt * 1.6) this.smoke.emit({ x: h.x, y: h.y, z: h.z, vx: 0.25, vy: 0.55, vz: 0, life: 3.2, s0: 0.3, s1: 1.2, c0: [0.8, 0.8, 0.78, 0.2], c1: [0.85, 0.85, 0.83, 0] });
    this.lanternLight.intensity = 2.0 + 0.25 * Math.sin(t * 3.7);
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
    for (const f of this.flutter) { const u = f.userData; f.rotation.z = Math.sin(t * u.sp + u.phase) * u.amp; f.scale.x = u.flip * (1 + 0.05 * Math.sin(t * u.sp * 1.7 + u.phase)); }
    const rk = this.rayK ?? 1;
    for (const r of this.rays) r.material.opacity = (0.07 + 0.05 * Math.sin(t * 0.5 + r.userData.phase)) * rk;
    this.dapple.offset.set(t * 0.004, t * 0.002);
    this.cloudShadow.offset.set(t * 0.006, t * 0.0025);
    if (this.mill) this.mill.rotation.z -= dt * 0.55;
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 340) c.position.x = -340; c.quaternion.copy(camera.quaternion); }
    this.sky.position.copy(camera.position);
    // sprite gần lửa ám màu cam (chỉ cập nhật khi đang chịu ánh lửa hoặc vừa rời ra)
    for (const it of this.tintables) {
      const { mesh, base } = it;
      let f = 0;
      for (const F of this.fires) {
        const d = Math.hypot(mesh.position.x - F.x, mesh.position.z - F.z);
        if (d < 8.5 * F.k) f = Math.max(f, (1 - d / (8.5 * F.k)) ** 2 * F.fl);
      }
      if (f === 0) { if (it.lit) { mesh.material.color.copy(base); it.lit = false; } continue; }
      it.lit = true;
      mesh.material.color.setRGB(base.r * (1 + 0.55 * f), base.g * (1 + 0.2 * f), base.b * (1 - 0.15 * f));
    }
  }
}
