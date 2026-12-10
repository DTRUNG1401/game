/* Nội dung từng khu vực của bản đồ. Mỗi hàm nhận `world` (đối tượng World) rồi đặt sprite, va chạm, ánh sáng.
 * Bố cục từ trái sang phải: thung lũng (chùa, hồ sen, rừng tre) → đồi nhà sư → làng → khu đấu tập → đồng ruộng.  Khu cắm trại lớn ở phía nam. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import * as B from './art2.js';
import { Particles } from './fx.js';
import {
  PLAY, PLAZA, TEMPLE, LAKE, CAMP2, ARENA, PLOTS, PATHS, DIRT_DISCS, PITCH, TILT,
  groundY, inEllipse, inWater, dirtAmount, nearHouse,
} from './layout.js';

const lerpPath = (poly, x) => { // z của đường gấp khúc tại x (poly đi từ trái sang phải)
  for (let i = 0; i < poly.length - 1; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[i + 1]; if (x >= Math.min(x0, x1) && x <= Math.max(x0, x1)) return z0 + ((x - x0) / (x1 - x0 || 1)) * (z1 - z0); }
  return poly[poly.length - 1][1];
};

// Camera nhìn từ phía nam lên: vật cao đứng ngay phía nam nhân vật sẽ che mất nhân vật.
// WALK = các điểm lấy mẫu dọc lối đi, sân và đĩa đất; clearSouth() cấm đặt cây/tre cao trong dải 9 đơn vị ngay phía nam chúng (nhân vật cao ~1,8 bị che nếu vật cao 6,6 đứng gần hơn ~5,6 đơn vị).
const WALK = [];
for (const poly of PATHS) for (let i = 0; i < poly.length - 1; i++) {
  const a = poly[i], b = poly[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
  for (let k = 0; k <= n; k++) WALK.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
}
for (const [x, z, r] of DIRT_DISCS) { WALK.push([x, z]); for (let a = 0; a < 6.3; a += 1.0) WALK.push([x + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6]); }
for (const E of [PLAZA, TEMPLE]) for (let a = 0; a < 6.3; a += 0.7) WALK.push([E.cx + Math.cos(a) * E.rx * 0.8, E.cz + Math.sin(a) * E.rz * 0.8]);
const clearSouth = (x, z, reach = 9.0, half = 3.2) => !WALK.some(([qx, qz]) => Math.abs(x - qx) < half && z > qz - 0.3 && z < qz + reach);
// gieo điểm ngẫu nhiên, cách nhau tối thiểu minD, và thỏa điều kiện ok
function scatter(rnd, rect, n, minD, ok, existing = []) {
  const out = []; const all = existing.slice();
  for (let t = 0; t < n * 40 && out.length < n; t++) {
    const x = rect[0] + rnd() * (rect[1] - rect[0]), z = rect[2] + rnd() * (rect[3] - rect[2]);
    if (!ok(x, z)) continue;
    if (all.some(([qx, qz]) => (qx - x) ** 2 + (qz - z) ** 2 < minD * minD)) continue;
    out.push([x, z]); all.push([x, z]);
  }
  return out;
}
// cờ hiệu phấp phới
function banner(world, x, z, kind = 'red', flip = 1) {
  const tx = (world._bannerTex ||= {})[kind] ||= B.makeBanner(kind);
  const s = world.sprite(tx, 1.5, 3.8); s.position.set(x, groundY(x, z), z); s.scale.x = flip; world.scene.add(s);
  s.userData = { phase: x * 1.7 + z, sp: 2.1 + (x % 1) * 0.6, amp: 0.05, flip };
  world.flutter.push(s); world.circle(x, z, 0.16);
  return s;
}
// hàng rào theo trục x (instanced): từ xa đến xb tại z, bỏ qua các lối cổng
function fenceX(world, xa, xb, z, gaps = [], rnd = Math.random) {
  const tex = (world._fenceTex ||= [A.makeFence(3), A.makeFence(4)]), lists = [[], []];
  let i = 0;
  for (let x = xa + 1.1; x < xb + 1.0; x += 2.2, i++) {
    if (gaps.some((g) => Math.abs(x - g) < 1.7)) continue;
    lists[i % 2].push([x, z]);
    for (const t of [-0.8, 0, 0.8]) world.circle(x + t, z - 0.05, 0.22);
  }
  lists.forEach((l, k) => world.instSprites(tex[k], 2.2, 1.1, l, [1, 1], 0, 0, rnd, false));
}
// hàng rào theo trục z: các cột nghiêng cách nhau 1.1
function fenceZ(world, x, za, zb, gaps = [], rnd = Math.random) {
  const tex = (world._fenceSide ||= B.makeFenceSide()), list = [];
  for (let z = za; z <= zb + 0.01; z += 1.1) { if (gaps.some(([g0, g1]) => z > g0 && z < g1)) continue; list.push([x, z]); world.circle(x, z - 0.1, 0.32); }
  world.instSprites(tex, 0.6, 1.9, list, [1, 1], 0, 0, rnd, false);
}
const tentTex = {};
function tent(world, kind, x, z, s = 1) {
  const t = world.place((tentTex[kind] ||= B.makeTent(kind)), 3.4 * s, 3.3 * s, x, z, { r: 1.0 * s, shadow: 2.5 * s, dy: -0.24 * s });
  return t;
}
// đèn đá có quầng sáng
function stoneLantern(world, x, z) {
  world.place((world._stoneLantern ||= B.makeStoneLantern()), 1.2, 2.5, x, z, { r: 0.22, shadow: 0.7 });
  const g = world.sprite(A.makeGlow('rgba(255,214,130,1)', 'rgba(255,170,60,0.35)'), 2.0, 2.0, { additive: true });
  g.material.opacity = 0.5; g.position.set(x, groundY(x, z) + 1.35, z + 0.05); g.rotation.x = -PITCH; world.scene.add(g); world.postGlows.push(g);
}

// ================================================================ ĐỒI NHÀ SƯ (giữ nguyên chỗ cũ)
export function buildMonkHill(world) {
  const scene = world.scene, place = (...a) => world.place(...a);
  const cx = PLAZA.cx, cz = PLAZA.cz;
  // nhà sư ngồi thiền thành vòng quanh vị trưởng lão ở giữa (có hoạt hình: thở, tụng kinh, cúi đầu, lắc nhẹ)
  const NM = 8, ROBES = ['saffron', 'maroon', 'ochre', 'saffron', 'maroon', 'ochre', 'saffron', 'maroon'], SKINS = [0, 1, 2, 1, 0, 2, 1, 0];
  const monk = (view, robe, opts, w, h, x, z, r, flip, ph) => {
    const at = A.makeMonkAtlas(view, robe, opts); at.tex.repeat.set(1 / at.frames, 1);
    const m = place(at.tex, w, h, x, z, { r, shadow: w * 0.62, dy: -0.1, vivid: true, flip });
    m.userData.ph = ph; m.userData.at = at; m.userData.frame = -1; world.monks.push(m);
    return m;
  };
  for (let i = 0; i < NM; i++) {
    const a = (i / NM) * Math.PI * 2 + Math.PI / NM, sn = Math.sin(a), cs = Math.cos(a);
    const x = cx + cs * 3.0, z = cz + sn * 2.5, sv = 0.95 + ((i * 37) % 7) * 0.012;
    const view = sn < -0.5 ? 'front' : sn > 0.5 ? 'back' : 'side';
    monk(view, ROBES[i], { skin: SKINS[i], cushion: i % 2 ? 'gold' : 'maroon', tilt: [0, 1, -1, 0, 1, 0, -1, 1][i] }, 1.6 * sv, 2.05 * sv, x, z, 0.32, view === 'side' ? (cs > 0 ? 1 : -1) : 1, (i % 4) * 0.22 + (i >> 2) * 0.1);
  }
  world.elder = monk('front', 'elder', { skin: 0, cushion: 'lotus' }, 2.0, 2.56, cx, cz - 0.1, 0.45, 1, 0);
  // đồ cúng: lư hương ở giữa phía trước, hai bát sen hai bên
  place(A.makeIncense(), 0.8, 1.04, cx, cz + 1.25, { r: 0.22, shadow: 0.6 });
  place(A.makeLotusBowl(), 0.96, 0.8, cx - 1.35, cz + 0.8, { r: 0.22, shadow: 0.6 });
  place(A.makeLotusBowl(), 0.96, 0.8, cx + 1.35, cz + 0.8, { r: 0.22, shadow: 0.6, flip: -1 });
  world.incensePos = [cx, groundY(cx, cz) + 1.0, cz + 1.25];
  const halo = world.sprite(A.makeGlow('rgba(255,235,170,1)', 'rgba(255,205,120,0.4)'), 4.4, 4.4, { additive: true });
  halo.material.opacity = 0.2; halo.position.set(cx, groundY(cx, cz) + 1.1, cz - 0.05); halo.rotation.x = -PITCH; scene.add(halo); world.halo = halo;
  // sóng âm lan ra mặt sân mỗi nhịp tụng kinh
  world.chantRings = [];
  const ringTex = A.makeRingTex();
  for (let i = 0; i < 3; i++) {
    const rg = world.sprite(ringTex, 1, 1, { additive: true });
    rg.rotation.x = -Math.PI / 2; rg.position.set(cx, groundY(cx, cz) + 0.04, cz); rg.visible = false; rg.material.opacity = 0;
    rg.material.polygonOffset = true; rg.material.polygonOffsetFactor = -2; rg.userData.age = 99;
    scene.add(rg); world.chantRings.push(rg);
  }
  world.plazaC = [cx, cz]; world.lastBeat = -1;
  world.motes = new Particles(scene, 80, true); world.incense = new Particles(scene, 50, false);
  const lone = world.sprite(world.treeTex[1], 3.4 * 1.5, 5.1 * 1.5); lone.position.set(-33.2, groundY(-33.2, -6.5), -6.5); lone.userData.phase = 2; scene.add(lone); world.sway.push(lone);
  world.circle(-33.2, -6.5, 0.8); world.staticShadow(-33.2, -6.3, 2.8);
  const lone2 = world.sprite(world.treeTex[0], 3.4 * 1.3, 5.1 * 1.3); lone2.position.set(-21.4, groundY(-21.4, -8.2), -8.2); lone2.userData.phase = 4; scene.add(lone2); world.sway.push(lone2);
  world.circle(-21.4, -8.2, 0.7); world.staticShadow(-21.4, -8.0, 2.4);
  place(A.makeStump(), 1.0, 0.9, -24.8, 3.6, { r: 0.4, shadow: 0.6 }); place(A.makeStump(), 1.0, 0.9, -32.2, -4.2, { r: 0.4, shadow: 0.6 });
  place(A.makeBarrel(), 1.0, 1.2, -31.6, -5.6, { r: 0.38, shadow: 0.6 });
  // vài đèn đá dẫn lối lên sân thiền
  for (const [x, z] of [[-24.8, -0.2], [-24.6, -4.4]]) stoneLantern(world, x, z);
}

// ================================================================ THUNG LŨNG PHÍA TÂY
export function buildWest(world) {
  const scene = world.scene, place = (...a) => world.place(...a), rnd = A.rng(4711);
  const pilgrim = PATHS.find((p) => p[0][0] === -31.6);

  // --- Chùa trên đồi (sân lát đá cao 2.0) + cổng tam quan ở đầu đường hành hương
  place(B.makePagoda(), 5.6, 8.2, TEMPLE.cx, TEMPLE.cz - 0.9, { shadow: 3.6, dy: -0.14 });
  for (const dx of [-2.2, -1.1, 0, 1.1, 2.2]) world.circle(TEMPLE.cx + dx, TEMPLE.cz - 1.0, 0.6);
  place(A.makeIncense(), 0.8, 1.04, TEMPLE.cx, TEMPLE.cz + 1.9, { r: 0.22, shadow: 0.6 });
  place(A.makeLotusBowl(), 0.96, 0.8, TEMPLE.cx - 1.7, TEMPLE.cz + 1.5, { r: 0.22, shadow: 0.6 });
  place(A.makeLotusBowl(), 0.96, 0.8, TEMPLE.cx + 1.7, TEMPLE.cz + 1.5, { r: 0.22, shadow: 0.6, flip: -1 });
  for (const [dx, dz] of [[-3.6, 1.2], [3.6, 1.2], [-3.6, -2.6], [3.6, -2.6]]) stoneLantern(world, TEMPLE.cx + dx, TEMPLE.cz + dz);
  banner(world, TEMPLE.cx - 3.9, TEMPLE.cz - 3.0, 'red'); banner(world, TEMPLE.cx + 3.9, TEMPLE.cz - 3.0, 'red', -1);
  const gx = -38.5, gz = -1.4;
  place(B.makeTamQuan(), 7.8, 5.2, gx, gz, { shadow: 4.2, dy: -0.14 });
  for (const dx of [-3.6, -2.95, -2.3, 2.3, 2.95, 3.6]) world.circle(gx + dx, gz - 0.1, 0.42);
  place(A.makeSign(), 1.4, 2.0, -34.6, 0.4, { r: 0.25, shadow: 0.7 });

  // --- Đèn đá thành hàng dọc đường hành hương
  for (const x of [-35.5, -42, -45.5, -49, -52.5, -56, -59.5, -62.2]) {
    const z = lerpPath(pilgrim, x);
    stoneLantern(world, x, z - 1.4); stoneLantern(world, x + 0.6, z + 1.4);
  }

  // --- Hồ sen: thảm lá sen phẳng trên mặt nước
  const lotus = new THREE.Mesh(new THREE.PlaneGeometry(LAKE.rx * 2 - 0.6, LAKE.rz * 2 - 0.6), new THREE.MeshBasicMaterial({ map: B.makeLotusField(LAKE.rx * 2 - 0.6, LAKE.rz * 2 - 0.6, 5), transparent: true, alphaTest: 0.2, depthWrite: false, color: new THREE.Color(1.0, 0.96, 0.9) }));
  lotus.rotation.x = -Math.PI / 2; lotus.position.set(LAKE.cx, -0.19, LAKE.cz); lotus.renderOrder = 2; scene.add(lotus);
  // thuyền nan / bến gỗ nhỏ ở bờ đông hồ
  for (const [x, z, f] of [[-45.3, 7.2, 1], [-45.0, 10.2, -1]]) place(A.makeStump(), 1.0, 0.9, x, z, { r: 0.4, shadow: 0.6, flip: f });
  place(A.makeBarrel(), 1.0, 1.2, -45.1, 8.7, { r: 0.38, shadow: 0.6 });

  // --- Rừng tre (instanced, đung đưa theo gió và cúi khi nhân vật chạm)
  const bamTex = [B.makeBamboo(1), B.makeBamboo(2), B.makeBamboo(3)];
  const avoid = (x, z) => dirtAmount(x, z) < -0.7 && !inWater(x, z, 2.2) && inEllipse(x, z, TEMPLE, 2.2) > 1 && !nearHouse(x, z, 1);
  // Tre cao chỉ ở dải phía bắc (nằm sau lưng nhân vật); ô lưới va chạm kín để nhân vật không chui vào đứng trong bụi tre (sẽ bị che hoàn toàn).
  const groves = [[-54, -41, -13.4, -5.2, 85], [-68, -60, -14, -8, 30], [-79, -72, -14, 0, 30]];
  for (const [x0, x1, z0, z1, n] of groves) {
    const pts = scatter(rnd, [x0, x1, z0, z1], n, 1.05, (x, z) => avoid(x, z) && clearSouth(x, z, 8.0, 2.4));
    for (let k = 0; k < 3; k++) world.instSprites(bamTex[k], 3.0, 6.6, pts.filter((_, i) => i % 3 === k), [0.8, 1.1], 0.2, 0.55, rnd);
    for (let x = x0 + 0.8; x < x1; x += 1.8) for (let z = PLAY.zmin + 0.4; z < z1 - 0.2; z += 1.8) if (avoid(x, z)) world.circle(x, z, 1.1);
  }
  // Góc tây-nam: chỉ trồng măng tre thấp (cao ~3) để không che nhân vật
  const shoots = scatter(rnd, [-79, -66, 11, 21.5], 70, 0.9, (x, z) => avoid(x, z) && inEllipse(x, z, LAKE, 1.4) > 1);
  for (let k = 0; k < 3; k++) world.instSprites(bamTex[k], 3.0, 6.6, shoots.filter((_, i) => i % 3 === k), [0.36, 0.5], 0.14, 0.45, rnd);
  // --- Vòng đá cổ
  const mc = [-52.5, 19.4], menh = [A.makeMenhir(1), A.makeMenhir(2), A.makeMenhir(3)];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3; place(menh[i % 3], 0.9 + (i % 2) * 0.2, 1.9 + (i % 3) * 0.2, mc[0] + Math.cos(a) * 3.1, mc[1] + Math.sin(a) * 2.5, { r: 0.35, shadow: 0.9 }); }
  world.rock(mc[0], mc[1] + 0.2, 1.0, 3);

  // --- Nhà ẩn sĩ (nhà được dựng ở buildVillage từ HOUSES) + vườn nhỏ
  place(A.makeFlowerBed(2), 2.0, 0.9, -43.6, 18.8, { shadow: 0 });
  place(B.makeWoodpile(), 2.2, 1.4, -37.6, 17.8, { r: 0.7, shadow: 1.2 });
  place(B.makeDryingRack(), 3.3, 2.5, -37.0, 20.8, { r: 0.8, shadow: 1.4 });
  place(A.makeBarrel(), 1.0, 1.2, -43.2, 16.6, { r: 0.38, shadow: 0.6 });
  stoneLantern(world, -42.4, 19.6);

  // --- Cây rải trong thung lũng (có va chạm). Camera nhìn từ phía nam nên cây lớn ở gần camera che gần nửa màn hình:
  // phía bắc lối đi (z < -3.5, nằm phía sau nhân vật) trồng cây lớn; còn lại chỉ trồng cây non thấp (≤ 3,7 đơn vị) và không đứng ngay trước lối đi.
  const NORTH = -3.5;
  const treeAt = (x, z, k, s) => world.bigTree(x, z, k, z < NORTH ? s : Math.min(s, 0.45 + (s % 1) * 0.3), rnd);
  const treeOk = (x, z) => z < NORTH || clearSouth(x, z, 3.5, 2.0);
  const bigs = [[-47.5, 15.6, 1, 1.8], [-61.8, 15.4, 0, 1.7], [-65.8, 12.2, 1, 1.6], [-50.2, -4.6, 1, 1.5], [-63.8, 1.4, 2, 1.4], [-36.8, 10.4, 0, 1.55], [-44.6, 3.6, 2, 1.45], [-36.0, 21.0, 1, 1.5]].filter(([x, z]) => treeOk(x, z));
  for (const [x, z, k, s] of bigs) treeAt(x, z, k, s);
  const treeAvoid = (x, z) => avoid(x, z) && treeOk(x, z) && !groves.some(([x0, x1, z0, z1]) => x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1) && Math.hypot(x - mc[0], z - mc[1]) > 4.4 && inEllipse(x, z, LAKE, 0.5) > 1 && inEllipse(x, z, TEMPLE, 3) > 1 && Math.abs(x - gx) > 4.4;
  const trees = scatter(rnd, [PLAY.xmin + 1, -33, PLAY.zmin + 1, PLAY.zmax - 1], 34, 3.6, treeAvoid, bigs.map(([x, z]) => [x, z]));
  trees.forEach(([x, z], i) => treeAt(x, z, i % 3, 0.95 + rnd() * 0.35));

  // --- Bụi, đá, hoa dại trong thung lũng
  const vtx = world.bushTex;
  scatter(rnd, [PLAY.xmin + 1, -34, PLAY.zmin + 1, PLAY.zmax - 1], 38, 2.6, treeAvoid).forEach(([x, z], i) => {
    const s = 0.85 + rnd() * 0.5, b = world.sprite(vtx[i % 3], 1.6 * s, 1.1 * s); b.position.set(x, groundY(x, z), z); scene.add(b); world.staticShadow(x, z + 0.1, 0.9 * s);
  });
  scatter(rnd, [PLAY.xmin + 2, -34, PLAY.zmin + 2, PLAY.zmax - 2], 16, 4, treeAvoid).forEach(([x, z], i) => world.rock(x, z, 0.9 + rnd() * 0.8, i));
  const wild = (col, n) => world.instSprites(A.makeFlower(col), 0.4, 0.6, scatter(rnd, [PLAY.xmin + 1, -34, PLAY.zmin + 1, PLAY.zmax - 0.5], n, 0.3, (x, z) => avoid(x, z) && dirtAmount(x, z) < -0.3), [0.8, 1.3], 0.1, 0.45, rnd);
  for (const [col, n] of [['#ff9ec0', 120], ['#ffffff', 120], ['#ffd24a', 100], ['#d79bff', 90], ['#8fb8ff', 80]]) wild(col, n);
  // sen/lau quanh hồ đã có ở buildProps; thêm vài khóm hoa sen hồng ven bờ
  world.instSprites(A.makeFlower('#ff9ec0'), 0.5, 0.7, scatter(rnd, [LAKE.cx - LAKE.rx - 2, LAKE.cx + LAKE.rx + 2, LAKE.cz - LAKE.rz - 2, LAKE.cz + LAKE.rz + 2], 40, 0.5, (x, z) => inEllipse(x, z, LAKE, 1.3) > 1 && inEllipse(x, z, LAKE, 2.6) < 1), [1, 1.5], 0.1, 0.4, rnd);
}

// ================================================================ KHU CẮM TRẠI
export function buildCamp(world) {
  const place = (...a) => world.place(...a), rnd = A.rng(2468), C = CAMP2;
  // lều quanh đống lửa lớn (lều chuông đối xứng, hướng nào cũng đẹp)
  const T = [['cream', -7.6, 15.3], ['red', -8.4, 20.2], ['green', -2.6, 21.6], ['blue', 4.6, 21.0], ['cream', 6.8, 14.4], ['red', -5.2, 12.9]];
  for (const [k, x, z] of T) tent(world, k, x, z, 1.0);
  tent(world, 'red', -10.6, 0.2, 1.1);   // lều chỉ huy bên đống lửa làng
  // ghế gỗ quanh lửa
  world.log(C.x - 4.4, C.z + 0.6, 2.3, 0.45); world.log(C.x + 4.2, C.z - 0.2, 2.2, -0.3); world.log(C.x - 0.8, C.z + 3.5, 2.5, 0.05); world.log(C.x + 2.4, C.z - 3.2, 2.0, 0.25, 0.3);
  // bếp ngoài trời: mái che + bàn dài
  place(B.makeCanopy(), 6.0, 4.2, 11.4, 21.4, { shadow: 3.4 });
  for (const dx of [-2.2, -1.1, 0, 1.1, 2.2]) world.circle(11.4 + dx, 20.5, 0.5);
  place(B.makeDryingRack(), 3.3, 2.5, 15.6, 20.4, { r: 0.8, shadow: 1.4 });
  place(A.makeBarrel(), 1.0, 1.2, 7.6, 19.6, { r: 0.38, shadow: 0.6 }); place(A.makeBarrel(), 1.0, 1.2, 8.4, 20.2, { r: 0.38, shadow: 0.6, flip: -1 });
  place(A.makeCrate(), 1.2, 1.1, 14.6, 18.2, { r: 0.42, shadow: 0.7 }); place(A.makeCrate(), 1.0, 0.95, 15.7, 18.6, { r: 0.38, shadow: 0.6, flip: -1 });
  place(A.makeHay(), 1.7, 1.5, 9.4, 15.0, { r: 0.7, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, 10.8, 15.6, { r: 0.7, shadow: 1.0, flip: -1 });
  place(B.makeWoodpile(), 2.2, 1.4, -11.4, 17.2, { r: 0.7, shadow: 1.2 });
  place(A.makeCart(), 2.3, 1.45, -12.0, 14.0, { r: 0.85, shadow: 1.2 });
  place(B.makeNoticeBoard(), 2.3, 2.7, 3.4, 13.7, { r: 0.4, shadow: 1.0 });
  // tháp canh bằng gỗ ở góc tây-nam của trại
  place(B.makeTower(), 2.8, 6.5, -13.6, 20.6, { shadow: 2.2, dy: -0.14 });
  world.circle(-14.1, 20.4, 0.5); world.circle(-13.1, 20.4, 0.5);
  const tg = world.sprite(A.makeGlow('rgba(255,200,110,1)', 'rgba(255,160,60,0.4)'), 2.4, 2.4, { additive: true });
  tg.material.opacity = 0.55; tg.position.set(-13.6, groundY(-13.6, 20.6) + 4.5, 20.65); tg.rotation.x = -PITCH; world.scene.add(tg); world.postGlows.push(tg);
  // cờ hiệu và đèn
  banner(world, -3.0, 13.8, 'red'); banner(world, 4.2, 14.6, 'red', -1); banner(world, 1.4, 22.0, 'green');
  for (const [x, z] of [[-6.4, 17.8], [5.0, 18.2], [-1.0, 13.4], [11.4, 16.6]]) world.lampPost(x, z);
  // bụi cây ven trại
  const bt = world.bushTex;
  [[-11.2, 12.6], [-9.2, 22.0], [1.0, 22.2], [9.8, 22.0], [16.8, 15.2], [17.4, 21.4], [-14.8, 17.0], [-6.6, 22.0]].forEach(([x, z], i) => {
    const s = 0.9 + rnd() * 0.5, b = world.sprite(bt[i % 3], 1.6 * s, 1.1 * s); b.position.set(x, groundY(x, z), z); world.scene.add(b); world.staticShadow(x, z + 0.1, 0.9 * s);
  });
  // hai cây non ở hai bên trại
  for (const [x, z, k, s] of [[-17.4, 20.4, 1, 0.8], [19.2, 20.6, 0, 0.8]]) world.bigTree(x, z, k, s, rnd);
}

// ================================================================ KHU ĐẤU TẬP
export function buildTraining(world) {
  const place = (...a) => world.place(...a), rnd = A.rng(1357), { x0, x1, z0, z1 } = ARENA;
  const gateZ = [-0.7, 2.3];
  // hàng rào bao quanh, có hai cổng (tây và đông) hướng ra đường chính
  fenceX(world, x0, x1, z0, [], rnd); fenceX(world, x0, x1, z1, [], rnd);
  fenceZ(world, x0, z0 + 0.4, z1, [gateZ], rnd); fenceZ(world, x1, z0 + 0.4, z1, [gateZ], rnd);
  // cờ hiệu ở bốn góc và hai bên cổng
  for (const [x, z, f] of [[x0 - 0.3, z0 - 0.2, 1], [x1 + 0.3, z0 - 0.2, -1], [x0 - 0.3, z1 + 0.1, 1], [x1 + 0.3, z1 + 0.1, -1]]) banner(world, x, z, 'red', f);
  // chỉ treo phía bắc cổng: cờ cao ở phía nam đường đi sẽ che mất nhân vật khi bước qua cổng
  { const z = gateZ[0] - 0.5; banner(world, x0 - 0.1, z, 'red', 1); banner(world, x1 + 0.1, z, 'red', -1); }
  // giá vũ khí phía sau hàng rào bắc, khán đài ở giữa
  place(B.makeStands(), 4.6, 2.8, 16, z0 - 1.5, { shadow: 3.0 });
  for (const dx of [-1.8, -0.6, 0.6, 1.8]) world.circle(16 + dx, z0 - 1.6, 0.5);
  for (const x of [11.4, 20.6]) place(B.makeWeaponRack(), 3.0, 2.3, x, z0 - 0.9, { r: 0.7, shadow: 1.6 });
  // trong sân: người nộm mặc giáp, bó rơm, thùng nước
  for (const [x, z] of [[x0 + 1.2, z0 + 1.6], [x0 + 1.2, z1 - 1.5]]) place(B.makeArmorStand(), 1.7, 2.8, x, z, { r: 0.35, shadow: 0.9 });
  place(A.makeHay(), 1.7, 1.5, x1 - 1.4, z1 - 1.0, { r: 0.7, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, x1 - 2.8, z1 - 0.8, { r: 0.7, shadow: 1.0, flip: -1 });
  place(A.makeBarrel(), 1.0, 1.2, x0 + 0.8, z0 + 0.7, { r: 0.38, shadow: 0.6 });
  // biển chỉ đường + bảng thông báo + đèn ở cổng
  place(A.makeSign(), 1.4, 2.0, x0 - 1.7, 3.6, { r: 0.25, shadow: 0.7 });
  place(B.makeNoticeBoard(), 2.3, 2.7, x0 - 1.9, -2.4, { r: 0.4, shadow: 1.0 });
  world.lampPost(x1 + 1.2, 3.8); world.lampPost(x0 - 1.4, 5.0);
  // cây bóng mát phía bắc sân
  for (const [x, z, k, s] of [[22.7, -8.8, 1, 1.35], [5.8, -7.0, 0, 1.2]]) world.bigTree(x, z, k, s, rnd);
}

// ================================================================ ĐỒNG RUỘNG + NÔNG TRẠI
export function buildFarm(world) {
  const scene = world.scene, place = (...a) => world.place(...a), rnd = A.rng(9090);
  const rowsOf = (i, dx, margin = 0.45) => { const p = PLOTS[i], out = []; for (let z = p.row0; z < p.z1 - 0.25; z += p.sp) { const row = []; for (let x = p.x0 + margin; x <= p.x1 - margin + 1e-6; x += dx) row.push([x, z]); out.push(row); } return out; };
  const alt = (rr, k) => rr.filter((_, i) => i % 2 === k).flat();
  const inst = (tx, w, h, pts, scl = [1, 1], amp = 0.14, push = 0.45) => world.instSprites(tx, w, h, pts, scl, amp, push, rnd);
  const idx = (c) => PLOTS.findIndex((p) => p.crop === c);
  // --- Cây trồng thẳng hàng trong từng thửa
  const wheat = rowsOf(idx('wheat'), 0.42, 0.4);
  inst(A.makeWheat(1), 0.85, 1.2, alt(wheat, 0), [1, 1], 0.26); inst(A.makeWheat(2), 0.85, 1.2, alt(wheat, 1), [1, 1], 0.26);
  inst(A.makeSunflower(), 0.9, 1.7, rowsOf(idx('sunflower'), 1.0, 0.55).flat());
  inst(B.makeCorn(), 1.4, 2.6, rowsOf(idx('corn'), 0.9, 0.55).flat(), [0.95, 1.1], 0.16);
  inst(B.makeRice(), 1.1, 1.3, rowsOf(idx('rice'), 0.5, 0.45).flat(), [1, 1.1], 0.18);
  inst(A.makePumpkin(), 0.95, 0.75, rowsOf(idx('pumpkin'), 1.5, 0.7).flat(), [1, 1], 0);
  const veg = rowsOf(idx('veg'), 0.45, 0.4);
  inst(A.makeTuft(3, 1), 0.8, 0.7, alt(veg, 0)); inst(A.makeTuft(4, 0), 0.8, 0.7, alt(veg, 1));
  inst(B.makeCabbage(), 1.1, 0.9, rowsOf(idx('cabbage'), 0.95, 0.6).flat(), [1, 1.1], 0);
  inst(B.makeTomato(), 1.2, 1.7, rowsOf(idx('tomato'), 0.95, 0.6).flat(), [1, 1.1], 0.1);
  // vườn cây ăn quả: táo và cam trồng thành hàng
  const oi = idx('orchard'), op = PLOTS[oi];
  const apple = B.makeFruitTree('apple'), orange = B.makeFruitTree('orange');
  let k = 0;
  for (let z = op.row0; z < op.z1 - 0.3; z += op.sp) for (let x = op.x0 + 1.3; x < op.x1 - 0.8; x += 2.3) {
    const t = world.sprite(k++ % 2 ? orange : apple, 3.0, 4.0); t.position.set(x, groundY(x, z), z); t.userData.phase = rnd() * 6; scene.add(t); world.sway.push(t);
    world.circle(x, z, 0.35); world.staticShadow(x, z + 0.1, 1.5);
  }
  // đồng hoa + tổ ong
  const fi = idx('flowers'), fp = PLOTS[fi];
  const fcols = ['#ff9ec0', '#ffffff', '#ffd24a', '#d79bff', '#ff6a5a'];
  fcols.forEach((c, j) => { const pts = []; for (let z = fp.row0 + j * 0.18; z < fp.z1 - 0.2; z += fp.sp) for (let x = fp.x0 + 0.4; x < fp.x1 - 0.3; x += 0.55 * 2.4 / 1.0) pts.push([x + (rnd() - 0.5) * 0.3 + j * 0.25, z + (rnd() - 0.5) * 0.2]); inst(A.makeFlower(c), 0.45, 0.65, pts, [0.9, 1.3], 0.1); });
  for (const [x, z] of [[59.2, 8.0], [60.7, 8.3], [62.3, 8.0], [63.6, 8.4]]) place(B.makeBeehive(), 1.3, 1.7, x, z, { r: 0.35, shadow: 0.9 });
  // --- Công trình: cối xay gió, kho thóc, silo (nhà nông nằm trong HOUSES)
  const wx = 17.6, wz = -12.4;
  place(A.makeWindmillTower(), 56 / A.PPU * 1.15, 100 / A.PPU * 1.15, wx, wz, { r: 1.1, shadow: 2.6, dy: -0.18 });
  const bl = new THREE.Mesh(new THREE.PlaneGeometry(72 / A.PPU * 1.55, 72 / A.PPU * 1.55), new THREE.MeshBasicMaterial({ map: A.makeWindmillBlades(), alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(1.0, 0.96, 0.86) }));
  bl.rotation.x = TILT; bl.position.set(wx, 4.0, wz + 0.5); scene.add(bl); world.mill = bl;
  world.tintables.push({ mesh: bl, base: bl.material.color.clone() });
  place(B.makeBarn(), 6.6, 5.2, 41.5, -11.2, { shadow: 3.8, dy: -0.05 });
  for (const dx of [-2.6, -1.3, 0, 1.3, 2.6]) world.circle(41.5 + dx, -11.5, 0.6);
  place(B.makeSilo(), 2.4, 5.8, 47.4, -11.6, { r: 1.0, shadow: 2.0, dy: -0.05 });
  place(A.makeHay(), 1.7, 1.5, 44.4, -11.0, { r: 0.7, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, 38.0, -10.8, { r: 0.7, shadow: 1.0, flip: -1 });
  // bù nhìn, rơm, xe, xe cút kít
  for (const [x, z, f] of [[29.6, -5.1, 1], [37.0, -5.2, -1], [44.2, -5.0, 1], [29.8, 5.4, -1], [44.2, 5.4, 1]]) place(A.makeScarecrow(), 1.3, 2.0, x, z, { r: 0.25, shadow: 0.8, flip: f });
  place(A.makeHay(), 1.7, 1.5, 65.2, 3.0, { r: 0.7, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, 65.2, 5.4, { r: 0.7, shadow: 1.0, flip: -1 });
  place(A.makeCart(), 2.3, 1.45, 31.4, -0.7, { r: 0.85, shadow: 1.2 });
  place(B.makeWheelbarrow(), 2.0, 1.3, 45.6, -0.5, { r: 0.5, shadow: 0.9 }); place(B.makeWheelbarrow(), 2.0, 1.3, 53.4, 9.5 - 0.1, { r: 0.5, shadow: 0.9, flip: -1 });
  place(A.makeBarrel(), 1.0, 1.2, 36.4, -9.0, { r: 0.38, shadow: 0.6 }); place(A.makeBarrel(), 1.0, 1.2, 37.2, -8.8, { r: 0.38, shadow: 0.6, flip: -1 });
  place(A.makeSign(), 1.4, 2.0, 22.9, 2.6, { r: 0.25, shadow: 0.7 });
  // đèn dọc lối
  for (const [x, z] of [[25.2, 8.6], [33.0, -0.2], [39.2, 10.4], [47.7, -0.2], [56.2, 10.4], [24.0, -9.0]]) world.lampPost(x, z);
  // --- Hàng rào phía nam các thửa + chuồng trại
  const lanes = [24.3, 33.75, 39.95, 48.45, 56.95];
  fenceX(world, 25, 65, 9.7, lanes, rnd);
  const pens = [{ x0: 26, x1: 38, z0: 11.7, z1: 20.8, gate: 33.75 }, { x0: 40, x1: 52, z0: 11.7, z1: 20.8, gate: 48.45 }, { x0: 54, x1: 63.6, z0: 11.7, z1: 18.6, gate: 56.95 }];
  for (const p of pens) {
    fenceX(world, p.x0, p.x1, p.z0, [p.gate], rnd); fenceX(world, p.x0, p.x1, p.z1, [], rnd);
    fenceZ(world, p.x0, p.z0, p.z1, [], rnd); fenceZ(world, p.x1, p.z0, p.z1, [], rnd);
  }
  const [sheep, cow, hens] = pens;
  place(B.makeTrough(), 2.1, 1.1, 36.0, 19.2, { r: 0.5, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, 27.8, 19.6, { r: 0.7, shadow: 1.0 });
  place(B.makeTrough(), 2.1, 1.1, 50.0, 19.2, { r: 0.5, shadow: 1.0 }); place(A.makeHay(), 1.7, 1.5, 41.8, 19.6, { r: 0.7, shadow: 1.0, flip: -1 }); place(A.makeHay(), 1.7, 1.5, 42.6, 18.6, { r: 0.7, shadow: 1.0 });
  place(B.makeCoop(), 3.6, 3.2, 60.4, 15.8, { r: 0.9, shadow: 2.0 }); place(B.makeFeeder(), 1.3, 0.9, 58.0, 16.6, { shadow: 0.6 }); place(B.makeFeeder(), 1.3, 0.9, 62.0, 17.8, { shadow: 0.6, flip: -1 });
  world.pens = { sheep, cow, hens };
}
