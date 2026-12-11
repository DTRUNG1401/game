/* Trồng trọt Hồi 1: ba thửa Bà Tám cho mượn. Mỗi thửa đi qua: bỏ hoang → cuốc → gieo → (tưới) → mầm → (tưới) → lúa non → (qua đêm) → chín → gặt → rơm → đốt thành tro.
 * Quái cắn phá thửa (farm.damage), cáo và Cầu Lửa làm cháy lúa (farm.ignite / onExplode); bình tưới múc ở mương để tưới và dập lửa. */
import * as THREE from '../lib/three.module.min.js';
import { PLOTS, CHANNEL, groundY, TILT, PITCH } from './world.js';
import { PPU, cv, tex, R, P, line, rng, makeWheat, makeGlow } from './art.js';
import * as F from './farmart.js';
import { Sound } from './sound.js';

export const MINE = [0, 1, 2];          // ba thửa cho mượn: lúa mì, hướng dương, ngô
const SEEDS = 2, CAN_MAX = 3;
const LIVE = new Set(['sown', 'sprout', 'growing', 'ripe']);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const PLOT_NAME = ['thửa lúa mì', 'thửa hướng dương', 'thửa ngô'];

// ---- Hình mặt đất phủ lên từng thửa, theo trạng thái
function drawGround(kind, w, d, p, seed) {
  const W = Math.round(w * PPU), H = Math.round(d * PPU), [c, x] = cv(W, H), r = rng(seed);
  const speck = (cols, n) => { for (let i = 0; i < n; i++) P(x, r() * W, r() * H, cols[(r() * cols.length) | 0]); };
  const rowsY = []; for (let z = 0.45; z < d - 0.2; z += 0.62) rowsY.push(Math.round(z * PPU));
  if (kind === 'fallow') {
    R(x, 0, 0, W, H, '#7d6e3e'); speck(['#6c5e32', '#8c7c48', '#74663a'], W * H * 0.18);
    for (let i = 0; i < W * H / 55; i++) { const px = r() * W, py = r() * H; R(x, px, py, 1, 3, '#7e9a3a'); P(x, px + 1, py + 1, '#a8c850'); P(x, px - 1, py + 2, '#5e7a2a'); }   // cỏ dại
    for (let i = 0; i < 10; i++) R(x, r() * W, r() * H, 2, 1, '#9a9488');
  } else if (kind === 'tilled' || kind === 'sown') {
    R(x, 0, 0, W, H, '#5c3f26'); speck(['#4e3420', '#6a4a2e'], W * H * 0.12);
    rowsY.forEach((y) => { R(x, 0, y - 2, W, 2, '#8a6238'); R(x, 0, y, W, 3, '#3e2a18'); R(x, 0, y - 1, W, 1, '#a07a48'); });
    if (kind === 'sown') rowsY.forEach((y) => { for (let px = 4; px < W - 3; px += 7 + ((r() * 3) | 0)) { R(x, px, y + 1, 2, 1, '#e8d8a0'); P(x, px + 1, y, '#fff0c8'); } });
  } else if (kind === 'stubble') {
    R(x, 0, 0, W, H, '#9a7c44'); speck(['#7e6232', '#b8984e'], W * H * 0.14);
    rowsY.forEach((y) => { R(x, 0, y, W, 2, '#6e5528'); for (let px = 1; px < W; px += 2 + ((r() * 3) | 0)) { R(x, px, y - 3 - ((r() * 3) | 0), 1, 4, r() < 0.5 ? '#e0c060' : '#c8a444'); } });
    for (let i = 0; i < 18; i++) { const px = r() * (W - 14), py = r() * (H - 3); R(x, px, py, 9 + r() * 5, 2, '#e8cc6a'); R(x, px + 1, py + 2, 8, 1, '#a88a3a'); }   // rơm nằm ngang
  } else if (kind === 'ash') {
    R(x, 0, 0, W, H, '#4a4036'); speck(['#3a322a', '#5e5448', '#2a241e'], W * H * 0.2);
    for (let i = 0; i < 26; i++) { const px = r() * W, py = r() * H, s = 3 + r() * 6; R(x, px, py, s, s * 0.6, '#6a6054'); R(x, px + 1, py + 1, s - 2, 1, '#8a8072'); }
    rowsY.forEach((y) => R(x, 0, y, W, 1, '#2e2820'));
    for (let i = 0; i < 40; i++) P(x, r() * W, r() * H, '#d8a050');
  }
  return tex(c);
}

export class Farm {
  constructor(world, hero, rpg, hooks = {}) {
    this.world = world; this.hero = hero; this.rpg = rpg; this.hooks = hooks; this.scene = world.scene;
    this.enabled = true; this.can = 0; this.busy = null; this.patches = []; this.fireCap = 26; this.warned = false;
    this.plots = []; this.tx = {};
    const rnd = rng(4242);
    for (const i of MINE) {
      const p = PLOTS[i], w = p.x1 - p.x0, d = p.z1 - p.z0, pl = { i, p, w, d, cx: (p.x0 + p.x1) / 2, cz: (p.z0 + p.z1) / 2, state: 'fallow', hp: 100, wet: false, fertile: false, burn: null, name: PLOT_NAME[i] };
      this.tx[i] = {}; for (const k of ['fallow', 'tilled', 'sown', 'stubble', 'ash']) this.tx[i][k] = drawGround(k, w, d, p, 100 + i * 17 + k.length);
      const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
      pl.ov = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: this.tx[i].fallow, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      pl.ov.position.set(pl.cx, 0.02, pl.cz); this.scene.add(pl.ov);
      // cây trồng thẳng hàng; xáo vị trí để khi thửa bị phá thì cây mất đi ngẫu nhiên
      const pts = []; for (let z = p.z0 + 0.5; z < p.z1 - 0.35; z += 0.62) for (let x = p.x0 + 0.5; x <= p.x1 - 0.5 + 1e-6; x += 0.5) pts.push([x + (rnd() - 0.5) * 0.12, z + (rnd() - 0.5) * 0.1]);
      for (let k = pts.length - 1; k > 0; k--) { const j = (rnd() * (k + 1)) | 0; [pts[k], pts[j]] = [pts[j], pts[k]]; }
      pl.n = pts.length; pl.im = {
        sprout: world.instSprites(F.makeSprout(), 0.6, 0.6, pts, [0.9, 1.15], 0.08, 0.3, rnd),
        growing: world.instSprites(F.makeGrowing(), 0.75, 0.95, pts, [0.9, 1.15], 0.14, 0.4, rnd),
        ripeA: world.instSprites(makeWheat(1), 0.85, 1.2, pts.filter((_, k) => k % 2 === 0), [1, 1], 0.26, 0.45, rnd),
        ripeB: world.instSprites(makeWheat(2), 0.85, 1.2, pts.filter((_, k) => k % 2 === 1), [1, 1], 0.26, 0.45, rnd),
      };
      pl.nAB = [Math.ceil(pts.length / 2), Math.floor(pts.length / 2)];
      for (const k in pl.im) pl.im[k].visible = false;
      this.plots.push(pl);
    }
    this.byI = Object.fromEntries(this.plots.map((q) => [q.i, q]));
    // dụng cụ cầm tay
    this.pivot = new THREE.Group(); this.pivot.visible = false; this.scene.add(this.pivot);
    const mk = (map, ox, oy, w, h) => { const g = new THREE.PlaneGeometry(w, h); g.translate(ox, oy, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(1.0, 0.96, 0.86) })); m.visible = false; this.pivot.add(m); return m; };
    this.toolMesh = { till: mk(F.makeHoe(), 0, 0.8, 1.5, 1.6), harvest: mk(F.makeSickle(), 0, 0.7, 1.4, 1.4), water: mk(F.makeCan(), 0, 0, 1.6, 1.25) };
    // ngọn lửa đám cháy: dùng chung một bể mesh
    this.flameTex = world.flameTex; this.pool = [];
    this.glowTex = makeGlow('rgba(255,190,90,1)', 'rgba(255,110,30,0.35)');
    for (let i = 0; i < this.fireCap + 6; i++) {
      const f = world.sprite(this.flameTex[i % 4], 1.15, 1.6, { additive: true }); f.rotation.x = -PITCH * 0.85; f.visible = false; this.scene.add(f);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: this.glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }));
      gl.rotation.x = -Math.PI / 2; gl.visible = false; this.scene.add(gl);
      this.pool.push({ f, gl, used: false });
    }
    for (const pl of this.plots) this.visual(pl);
  }

  // ---------------------------------------------------------------- trạng thái
  setAll(state) { for (const pl of this.plots) { pl.state = state; pl.hp = 100; pl.wet = false; this.visual(pl); } }
  visual(pl) {
    const st = pl.state, ground = (st === 'burning') ? 'stubble' : (LIVE.has(st) ? (st === 'sown' ? 'sown' : 'tilled') : st);
    pl.ov.material.map = this.tx[pl.i][ground];
    const wet = pl.wet && LIVE.has(st), k = wet ? 0.7 : 1; pl.ov.material.color.setRGB(k, k * 0.97, k * 0.94);
    const frac = clamp(pl.hp / 100, 0.1, 1);
    pl.im.sprout.visible = st === 'sprout'; pl.im.growing.visible = st === 'growing'; pl.im.ripeA.visible = pl.im.ripeB.visible = st === 'ripe';
    pl.im.sprout.count = pl.im.growing.count = Math.max(1, Math.ceil(pl.n * frac));
    pl.im.ripeA.count = Math.max(1, Math.ceil(pl.nAB[0] * frac)); pl.im.ripeB.count = Math.max(1, Math.ceil(pl.nAB[1] * frac));
  }
  isLive(pl) { return LIVE.has(pl.state) && pl.hp > 0; }
  anyLive() { return this.enabled && this.plots.some((q) => this.isLive(q)); }
  liveAt(t) { return !!t && this.isLive(this.byI[t.i]); }
  count(state) { return this.plots.filter((q) => q.state === state).length; }
  firesIn(pl) { let n = 0; for (const f of this.patches) if (f.kind === 'wild' && f.plot === pl) n++; return n; }
  totalFires() { return this.patches.filter((f) => f.kind === 'wild').length; }
  at(x, z, m = 0.4) { return this.plots.find((q) => x > q.p.x0 - m && x < q.p.x1 + m && z > q.p.z0 - m && z < q.p.z1 + m) || null; }
  // (x, z) đang nằm trong thửa rơm chờ đốt? (quả cầu lửa bay vào đó thì nổ ngay)
  stubbleAt(x, z) { return this.enabled && this.plots.some((q) => q.state === 'stubble' && x > q.p.x0 && x < q.p.x1 && z > q.p.z0 && z < q.p.z1); }
  // điểm ngẫu nhiên trong một thửa còn lúa, ưu tiên thửa gần
  pickTarget(x, z) {
    if (!this.enabled) return null;
    let best = null, bs = 1e9;
    for (const q of this.plots) { if (!this.isLive(q)) continue; const s = Math.hypot(q.cx - x, q.cz - z) + rand(0, 9); if (s < bs) { bs = s; best = q; } }
    return best ? { i: best.i, x: rand(best.p.x0 + 0.8, best.p.x1 - 0.8), z: rand(best.p.z0 + 0.8, best.p.z1 - 0.8) } : null;
  }
  damage(i, amt, x, z) {
    const pl = this.byI[i]; if (!pl || !this.isLive(pl) || !this.enabled) return;
    pl.hp -= amt; this.visual(pl);
    this.hero.dust.emit({ x, y: 0.4, z, vx: rand(-0.6, 0.6), vy: rand(0.6, 1.4), vz: rand(-0.4, 0.4), life: 0.6, s0: 0.14, s1: 0.04, c0: [0.5, 0.75, 0.25, 0.9], c1: [0.6, 0.8, 0.3, 0], g: 3 });
    if (this.hooks.hurt) this.hooks.hurt(pl);
    if (pl.hp <= 0) this.ruin(pl);
  }
  ruin(pl) {
    pl.state = 'tilled'; pl.hp = 100; pl.wet = false; pl.fertile = false;
    for (const f of this.patches) if (f.plot === pl && f.kind === 'wild') f.life = Math.min(f.life, 0.3);
    this.visual(pl); this.rpg.flags.ruined = (this.rpg.flags.ruined || 0) + 1;
    if (this.hooks.ruined) this.hooks.ruined(pl); else if (this.hooks.toast) this.hooks.toast('Một thửa ruộng bị phá hết! Cuốc đất, gieo lại.', 3200);
  }
  // sang ngày mới: hạt nảy, mầm lớn, lúa chín (chỉ thửa đã tưới trong ngày); đất khô lại
  newDay() {
    for (const pl of this.plots) {
      if (pl.state === 'sown' && pl.wet) pl.state = 'sprout';
      else if (pl.state === 'growing' && pl.wet) pl.state = 'ripe';
      pl.wet = false; this.visual(pl);
    }
    this.can = this.rpg.has('binh') ? CAN_MAX : 0;
  }

  // ---------------------------------------------------------------- lửa
  // đám cháy: wild = lan trong ruộng, phá lúa; straw = rơm đang đốt, vô hại
  addPatch(x, z, kind, life) {
    const slot = this.pool.find((s) => !s.used); if (!slot) return null;
    slot.used = true; const f = { x, z, kind, life, age: 0, ph: rand(0, 6), plot: this.at(x, z, 0.3), slot, spread: rand(1.6, 2.4) };
    slot.f.visible = true; slot.gl.visible = true; this.patches.push(f);
    this.hero.burst(x, 0.5, z, 6, [1, 0.8, 0.3, 1], [1, 0.3, 0.05, 0], 2.2, 2);
    return f;
  }
  ignite(x, z) {
    if (!this.enabled) return;
    const pl = this.at(x, z, 0.2); if (!pl || !this.isLive(pl)) return;
    for (const f of this.patches) if (Math.hypot(f.x - x, f.z - z) < 0.9) return;
    if (this.firesIn(pl) >= 14) return;
    if (this.addPatch(clamp(x, pl.p.x0 + 0.3, pl.p.x1 - 0.3), clamp(z, pl.p.z0 + 0.3, pl.p.z1 - 0.3), 'wild', rand(8, 11))) {
      Sound.farm('ignite', x, z);
      if (!this.warned && this.hooks.fireWarn) { this.warned = true; this.hooks.fireWarn(pl); }
    }
  }
  // dập lửa quanh (x, z): trả về số đám đã tắt
  douse(x, z, r = 2.8) {
    let n = 0;
    for (const f of this.patches) {
      if (f.life > 0.2 && f.kind === 'wild' && Math.hypot(f.x - x, f.z - z) < r) {
        f.life = 0.15; n++;
        for (let k = 0; k < 4; k++) this.world.smoke.emit({ x: f.x + rand(-0.3, 0.3), y: 0.4, z: f.z + rand(-0.2, 0.2), vx: rand(-0.1, 0.1), vy: rand(0.6, 1.2), vz: 0, life: 1.2, s0: 0.4, s1: 1.3, c0: [0.85, 0.85, 0.85, 0.5], c1: [0.9, 0.9, 0.9, 0] });
      }
    }
    return n;
  }
  // chiêu lửa nổ ở (x, z) bán kính r: đốt rơm của thửa đã gặt; nổ trong ruộng đang có lúa thì gây cháy
  onExplode(x, z, r) {
    if (!this.enabled) return;
    for (const pl of this.plots) {
      const m = Math.max(0.5, r * 0.4);
      if (!(x > pl.p.x0 - m && x < pl.p.x1 + m && z > pl.p.z0 - m && z < pl.p.z1 + m)) continue;
      if (pl.state === 'stubble') this.burn(pl);
      else if (this.isLive(pl)) { const n = r > 3 ? 4 : 2; for (let k = 0; k < n; k++) this.ignite(clamp(x + rand(-1.2, 1.2), pl.p.x0 + 0.3, pl.p.x1 - 0.3), clamp(z + rand(-1.2, 1.2), pl.p.z0 + 0.3, pl.p.z1 - 0.3)); }
    }
  }
  burn(pl) {
    if (pl.state !== 'stubble') return false;
    pl.state = 'burning'; pl.burn = { t: 0, dur: 3.6, n: 0 }; this.visual(pl); Sound.farm('burn', pl.cx, pl.cz);
    if (this.hooks.burning) this.hooks.burning(pl);
    return true;
  }

  // ---------------------------------------------------------------- hành động có dụng cụ
  work(kind, dur, face, cb) {
    if (this.busy || this.hero.dead || !this.enabled) return false;
    const h = this.hero;
    if (face) { const ax = face.x - h.pos.x, az = face.z - h.pos.z, l = Math.hypot(ax, az); if (l > 0.3) h.face2({ x: ax / l, z: az / l }); }
    h.lock = Math.max(h.lock, dur + 0.05);
    this.busy = { kind, t: 0, dur, cb, hits: 0, x: h.pos.x, z: h.pos.z };
    const tk = kind === 'douse' || kind === 'dip' ? 'water' : kind; for (const k in this.toolMesh) this.toolMesh[k].visible = k === tk;
    this.pivot.visible = tk in this.toolMesh;
    return true;
  }
  animTool(dt) {
    const b = this.busy, h = this.hero, f = h.flip, K = b.kind;
    b.t += dt; const u = b.t / b.dur;
    const tool = this.pivot, baseX = h.pos.x + f * 0.5, baseY = h.pos.y + 0.5;
    if (K === 'till' || K === 'harvest') {
      const swings = K === 'till' ? 3 : 4, ph = (u * swings) % 1, ang = ph < 0.6 ? 1.0 - (ph / 0.6) * 1.9 : -0.9 + ((ph - 0.6) / 0.4) * 1.9;   // giơ lên rồi bổ xuống
      tool.position.set(baseX, baseY, h.pos.z + 0.12); tool.rotation.set(TILT, 0, -f * ang); tool.scale.set(f, 1, 1);
      const idx = Math.floor(u * swings);
      if (ph > 0.6 && idx >= b.hits && u < 1) {
        b.hits = idx + 1; const hx = h.pos.x + f * 0.95, hz = h.pos.z + 0.05;
        Sound.farm(K, hx, hz);
        if (K === 'till') for (let k = 0; k < 9; k++) h.dust.emit({ x: hx + rand(-0.3, 0.3), y: 0.15, z: hz + rand(-0.2, 0.2), vx: rand(-1, 1) + f * 0.6, vy: rand(0.8, 1.8), vz: rand(-0.6, 0.6), life: rand(0.4, 0.7), s0: 0.22, s1: 0.4, c0: [0.45, 0.3, 0.18, 0.9], c1: [0.4, 0.28, 0.16, 0], g: 4 });
        else for (let k = 0; k < 10; k++) h.sparks.emit({ x: hx + rand(-0.4, 0.4), y: 0.5 + rand(0, 0.5), z: hz + rand(-0.3, 0.3), vx: rand(-1.2, 1.2), vy: rand(0.8, 2), vz: rand(-0.6, 0.6), life: rand(0.5, 0.9), s0: 0.14, s1: 0.05, c0: [1, 0.85, 0.4, 1], c1: [0.9, 0.6, 0.2, 0], g: 3 });
      }
    } else if (K === 'water' || K === 'douse' || K === 'dip') {
      const tilt = K === 'dip' ? (u < 0.5 ? u * 2 : (1 - u) * 2) * 0.9 : (u < 0.2 ? u / 0.2 : u > 0.85 ? (1 - u) / 0.15 : 1) * 0.75;
      tool.position.set(baseX + f * 0.15, baseY + (K === 'dip' ? -tilt * 0.45 : 0.2), h.pos.z + 0.12); tool.rotation.set(TILT, 0, -f * tilt); tool.scale.set(f, 1, 1);
      const sx = tool.position.x + f * 0.6, sy = tool.position.y + 0.25 - tilt * 0.3;
      if (K === 'dip') { if (b.hits < 1 && u > 0.35) { b.hits = 1; Sound.farm('dip', sx, h.pos.z); } if (Math.random() < dt * 24) h.dust.emit({ x: sx - f * 0.2, y: 0.2, z: h.pos.z + 0.5, vx: rand(-0.6, 0.6), vy: rand(1, 2), vz: rand(-0.3, 0.3), life: 0.5, s0: 0.12, s1: 0.05, c0: [0.7, 0.9, 1, 0.9], c1: [0.7, 0.9, 1, 0], g: 5 }); }
      else if (u > 0.2 && u < 0.85) {
        if (Math.random() < dt * 60) h.dust.emit({ x: sx, y: sy, z: h.pos.z + 0.15, vx: f * rand(0.5, 1.4), vy: rand(-0.2, 0.4), vz: rand(-0.2, 0.2), life: rand(0.5, 0.8), s0: 0.1, s1: 0.06, c0: [0.62, 0.84, 1, 0.95], c1: [0.55, 0.78, 1, 0], g: 5 });
        if (b.hits < 3 && u > 0.3 + b.hits * 0.18) { b.hits++; Sound.farm(K === 'douse' ? 'douse' : 'pour', sx, h.pos.z); }
      }
    } else if (K === 'sow') {
      if (u > 0.15 && u < 0.9 && Math.random() < dt * 40) h.sparks.emit({ x: h.pos.x + f * rand(0.5, 1.8), y: 1.0 + rand(0, 0.3), z: h.pos.z + rand(-0.8, 0.8), vx: f * rand(0.3, 1), vy: rand(0.5, 1.2), vz: rand(-0.3, 0.3), life: rand(0.5, 0.8), s0: 0.1, s1: 0.06, c0: [0.95, 0.88, 0.55, 1], c1: [0.8, 0.7, 0.4, 0], g: 6, drag: 0.5 });
      if (b.hits < 3 && u > 0.2 + b.hits * 0.22) { b.hits++; Sound.farm('sow', h.pos.x + f, h.pos.z); }
    }
    if (b.t >= b.dur) { this.pivot.visible = false; this.busy = null; b.cb && b.cb(); }
  }
  cancel() { if (this.busy) { this.pivot.visible = false; this.busy = null; this.hero.lock = 0; } }

  // ---- Nút tương tác trên từng thửa + mương nước
  bind(interact) {
    const rpg = this.rpg, h = this.hero;
    const note = (t, ms = 1800) => this.hooks.toast && this.hooks.toast(t, ms);
    const hasCan = () => rpg.has('binh');
    for (const pl of this.plots) {
      interact.add({
        rect: [pl.p.x0, pl.p.x1, pl.p.z0, pl.p.z1], margin: 0.9, prio: 1,
        label: () => {
          if (!this.enabled || this.busy || (pl.state === 'burning')) return null;
          if (this.firesIn(pl) && hasCan()) return 'Dập lửa';
          switch (pl.state) {
            case 'fallow': case 'ash': return rpg.has('cuoc') ? 'Cuốc đất' : null;
            case 'stubble': return rpg.has('cuoc') && !this.lockStubble ? 'Cuốc rơm vào đất' : null;
            case 'tilled': return rpg.has('hat') ? `Gieo hạt${rpg.has('tro') ? ' + Tro' : ''}` : 'Hết hạt giống';
            case 'sown': case 'sprout': case 'growing': return pl.wet || !hasCan() ? null : `Tưới nước (${this.can}/${CAN_MAX})`;
            case 'ripe': return 'Thu hoạch';
          }
          return null;
        },
        dim: () => (this.firesIn(pl) ? this.can <= 0 : pl.state === 'tilled' ? rpg.count('hat') < SEEDS : ['sown', 'sprout', 'growing'].includes(pl.state) ? this.can <= 0 : false),
        deny: () => note(pl.state === 'tilled' ? 'Không đủ hạt giống — hỏi Bà Tám.' : 'Bình hết nước — ra mương múc thêm (đi dọc bờ mương phía bắc).', 2200),
        act: () => this.plotAct(pl),
      });
    }
    // bờ mương: múc nước
    interact.add({
      test: (p) => this.enabled && p.x > CHANNEL.x0 + 0.2 && p.x < CHANNEL.x1 - 0.2 && p.z < -8.85 && p.z > -9.8, prio: 4,
      label: () => (this.enabled && hasCan() && !this.busy && this.can < CAN_MAX ? 'Múc nước' : null),
      act: () => this.work('dip', 1.0, { x: h.pos.x, z: CHANNEL.z }, () => { this.can = CAN_MAX; note('Bình đã đầy nước.', 1500); if (this.hooks.dip) this.hooks.dip(); }),
    });
  }
  plotAct(pl) {
    const rpg = this.rpg, h = this.hero, near = { x: clamp(h.pos.x, pl.p.x0, pl.p.x1), z: clamp(h.pos.z, pl.p.z0, pl.p.z1) };
    if (this.firesIn(pl) && rpg.has('binh')) {
      if (this.can <= 0) return;
      this.work('douse', 1.1, near, () => { this.can--; const n = this.douse(h.pos.x + h.flip * 0.6, h.pos.z, 3.0); if (n && this.hooks.doused) this.hooks.doused(pl, n); });
      return;
    }
    switch (pl.state) {
      case 'fallow': case 'ash': case 'stubble':
        this.work('till', 1.5, near, () => { const ash = pl.state === 'ash'; pl.state = 'tilled'; pl.fertile = pl.fertile || ash; pl.wet = false; this.visual(pl); if (this.hooks.tilled) this.hooks.tilled(pl); });
        break;
      case 'tilled':
        if (rpg.count('hat') < SEEDS) return;
        this.work('sow', 1.1, near, () => {
          rpg.take('hat', SEEDS); if (rpg.take('tro', 1)) pl.fertile = true;
          pl.state = 'sown'; pl.hp = 100; pl.wet = false; this.visual(pl); if (this.hooks.sown) this.hooks.sown(pl);
        });
        break;
      case 'sown': case 'sprout': case 'growing':
        if (pl.wet || this.can <= 0) return;
        this.work('water', 1.5, near, () => {
          this.can--; pl.wet = true; const was = pl.state;
          if (pl.state === 'sprout') pl.state = 'growing';
          this.visual(pl); this.sparkle(pl, was !== pl.state);
          if (this.hooks.watered) this.hooks.watered(pl, was !== pl.state);
        });
        break;
      case 'ripe':
        this.work('harvest', 1.6, near, () => {
          const n = Math.max(1, Math.round(6 * (pl.hp / 100) * (pl.fertile ? 1.5 : 1)));
          rpg.add('lua', n); rpg.add('hat', 1, true);
          pl.state = 'stubble'; pl.hp = 100; pl.wet = false; pl.fertile = false; this.visual(pl);
          for (let k = 0; k < 24; k++) h.sparks.emit({ x: pl.cx + rand(-pl.w / 2, pl.w / 2), y: 0.6, z: pl.cz + rand(-pl.d / 2, pl.d / 2), vx: rand(-0.5, 0.5), vy: rand(1, 2.4), vz: rand(-0.5, 0.5), life: rand(0.6, 1.1), s0: 0.16, s1: 0.04, c0: [1, 0.9, 0.4, 1], c1: [0.9, 0.6, 0.2, 0], g: 2 });
          if (this.hooks.harvested) this.hooks.harvested(pl, n);
        });
        break;
    }
  }
  sparkle(pl, grew) {
    const h = this.hero;
    for (let k = 0; k < (grew ? 36 : 16); k++) h.sparks.emit({ x: rand(pl.p.x0 + 0.3, pl.p.x1 - 0.3), y: rand(0.2, 0.5), z: rand(pl.p.z0 + 0.3, pl.p.z1 - 0.3), vx: 0, vy: rand(0.6, 1.6), vz: 0, life: rand(0.7, 1.3), s0: 0.14, s1: 0.03, c0: grew ? [0.7, 1, 0.5, 1] : [0.6, 0.85, 1, 1], c1: grew ? [0.4, 0.8, 0.2, 0] : [0.5, 0.7, 1, 0], drag: 0.6 });
    if (grew) Sound.farm('grow', pl.cx, pl.cz);
  }

  // ---------------------------------------------------------------- mỗi khung hình
  update(dt) {
    if (this.busy && (this.hero.dead || this.hero.sinceHit < 0.12)) this.cancel();   // bị đánh hoặc ngã thì bỏ dở việc
    if (this.busy) this.animTool(dt);
    // đám cháy
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const f = this.patches[i], s = f.slot; f.age += dt; f.life -= dt;
      const k = f.life < 1.2 ? clamp(f.life / 1.2, 0, 1) : clamp(f.age / 0.4, 0, 1), fl = 0.85 + 0.15 * Math.sin(f.age * 17 + f.ph);
      s.f.position.set(f.x, groundY(f.x, f.z), f.z + 0.1); s.f.material.map = this.flameTex[Math.floor(f.age * 9 + f.ph) % 4];
      const big = f.kind === 'straw' ? 1.3 : 1; s.f.scale.set(big * (0.6 + 0.4 * k) * (1 + 0.08 * Math.sin(f.age * 21)), big * (0.5 + 0.5 * k) * fl, 1);
      s.gl.position.set(f.x, 0.07, f.z); s.gl.material.opacity = 0.5 * k * fl; s.gl.scale.setScalar(big * (0.8 + 0.4 * k));
      if (Math.random() < dt * 5) this.hero.sparks.emit({ x: f.x + rand(-0.3, 0.3), y: 0.6, z: f.z + rand(-0.2, 0.2), vx: rand(-0.3, 0.3), vy: rand(0.8, 1.8), vz: rand(-0.2, 0.2), life: rand(0.6, 1.1), s0: 0.1, s1: 0.02, c0: [1, 0.7, 0.25, 1], c1: [1, 0.25, 0.05, 0], drag: 0.3 });
      if (Math.random() < dt * 1.6) this.world.smoke.emit({ x: f.x, y: 1.1, z: f.z, vx: 0.2, vy: 0.7, vz: 0, life: 2.2, s0: 0.35, s1: 1.3, c0: [0.35, 0.34, 0.33, 0.28], c1: [0.4, 0.4, 0.4, 0] });
      if (f.kind === 'wild' && f.plot && this.isLive(f.plot)) {
        f.plot.hp -= 1.6 * dt; f.spread -= dt;
        if (f.spread <= 0) { f.spread = rand(1.8, 2.6); if (Math.random() < 0.5 && f.life > 2) { const a = rand(0, 6.28), d = rand(0.9, 1.4); this.ignite(f.x + Math.cos(a) * d, f.z + Math.sin(a) * d * 0.8); } }
        if (f.plot.hp <= 0) this.ruin(f.plot); else if (Math.floor(f.age * 4) !== Math.floor((f.age - dt) * 4)) { f.plot.vis = (f.plot.vis || 0) + 1; if (f.plot.vis % 5 === 0) this.visual(f.plot); }
      }
      if (f.life <= 0) { s.used = false; s.f.visible = false; s.gl.visible = false; this.patches.splice(i, 1); }
    }
    // rơm đang cháy → tro
    for (const pl of this.plots) {
      if (!pl.burn) continue;
      const b = pl.burn; b.t += dt;
      if (b.t < b.dur - 0.6) { b.n -= dt; if (b.n <= 0) { b.n = 0.09; this.addPatch(rand(pl.p.x0 + 0.3, pl.p.x1 - 0.3), rand(pl.p.z0 + 0.3, pl.p.z1 - 0.3), 'straw', rand(1.8, 2.8)); } }
      if (b.t >= b.dur) {
        pl.burn = null; pl.state = 'ash'; pl.fertile = true; pl.hp = 100; this.visual(pl);
        for (let k = 0; k < 22; k++) this.hero.dust.emit({ x: rand(pl.p.x0, pl.p.x1), y: 0.3, z: rand(pl.p.z0, pl.p.z1), vx: rand(-0.4, 0.4), vy: rand(0.4, 1.2), vz: rand(-0.4, 0.4), life: rand(1, 1.8), s0: 0.5, s1: 1.3, c0: [0.4, 0.38, 0.36, 0.5], c1: [0.45, 0.43, 0.4, 0] });
        if (this.hooks.burned) this.hooks.burned(pl);
      }
    }
  }
}
