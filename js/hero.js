/* Trung, người giữ ngọn đèn: di chuyển 8 hướng và 4 kỹ năng. Số liệu lấy từ data/hero.js. */
import * as THREE from '../lib/three.module.min.js';
import { HERO, SKILLS, TRAINING, SPRITE } from './data/hero.js';
import { T } from './data/text.js';
import * as V from './visuals.js';

const rand = (a, b) => a + Math.random() * (b - a);
const GOLD = [1, 0.85, 0.4, 1], GOLD_END = [1, 0.6, 0.15, 0], WHITE_C = new THREE.Color(0xffffff);
const ease = (k) => 1 - (1 - k) * (1 - k);
// Góc (độ) của lớp tay theo thời gian chém: 0 -> -60 -> 80 -> 0 trong 0,25 giây
function swingAngle(t) {
  if (t >= 0.25) return 0;
  if (t < 0.08) return (-60 * t) / 0.08;
  if (t < 0.16) return -60 + (140 * (t - 0.08)) / 0.08;
  return 80 * (1 - (t - 0.16) / 0.09);
}
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// khoảng cách từ điểm tới đoạn thẳng
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export class Hero {
  constructor(ctx, spawn) {
    this.ctx = ctx; this.stats = { ...HERO }; this.skills = structuredClone(SKILLS);
    this.pos = { x: spawn.x, z: spawn.z }; this.face = { x: 0, z: 1 }; this.flip = 1;
    this.hp = this.stats.maxHp; this.energy = this.stats.maxEnergy; this.cd = [0, 0, 0, 0];
    this.state = 'free'; this.lock = 0; this.iframes = 0; this.invuln = false; this.lift = 0; this.flashT = 0;
    this.combo = { i: 0, window: 0, swing: null, queued: false };
    this.dash = null; this.fly = null; this.fx = []; this.timers = []; this.walkT = 0; this.moving = false; this.runK = 0; this.combatK = 0; this.combatT = 0; this.speedK = 0; this.moveDir = { x: 0, z: 0 }; this.lastStep = 0;
    this.buildVisual();
  }

  // ------------------------------------------------------------------ Hình dạng (đổi bằng ảnh sau này)
  buildVisual() {
    const sc = this.ctx.scene;
    this.shadow = V.disc(0.42, 0x000000, { opacity: 0.35, order: V.ORDER.shadow });
    this.aura = V.glow(6, 0xffc860, { opacity: 0.28, order: V.ORDER.glow });
    // Hai lớp ảnh PNG 320x320 chồng đúng một chỗ: thân, và tay cầm kiếm (ở trên, xoay quanh vai)
    this.up = V.upright();                       // gốc = điểm chân
    this.char = new THREE.Group(); this.up.add(this.char);   // lật ngang quanh điểm chân
    const k = SPRITE.height / (SPRITE.bodyBottom - SPRITE.bodyTop), size = SPRITE.px * k;   // đơn vị thế giới / pixel ảnh
    const loader = new THREE.TextureLoader(), load = (f) => { const t = loader.load(f); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
    const layer = (file, ox, oy, order) => {     // (ox, oy) = điểm trên ảnh dùng làm gốc của lớp
      const g = new THREE.PlaneGeometry(size, size); g.translate((SPRITE.px / 2 - ox) * k, (oy - SPRITE.px / 2) * k, 0);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: load(file), transparent: true, depthTest: false, depthWrite: false }));
      m.userData.l = order; m.frustumCulled = false; return m;
    };
    this.body = layer(SPRITE.body, SPRITE.feet[0], SPRITE.feet[1], 0);
    this.pivot = new THREE.Group();              // vai: tâm xoay của lớp tay
    this.pivot.position.set((SPRITE.shoulder[0] - SPRITE.feet[0]) * k, (SPRITE.feet[1] - SPRITE.shoulder[1]) * k, 0);
    this.hand = layer(SPRITE.hand, SPRITE.shoulder[0], SPRITE.shoulder[1], 1);
    this.pivot.add(this.hand); this.char.add(this.body, this.pivot);
    this.flashables = [this.body.material, this.hand.material];
    // Dạng ánh sáng khi Lao quang
    this.orb = V.upright(); const og = V.glow(2.4, 0xfff0b0, { upright: true, order: V.ORDER.fx }), oc = V.disc(0.3, 0xffffff, { upright: true, additive: true, order: V.ORDER.fx + 1 });
    this.orb.add(og, oc); og.position.y = oc.position.y = 0.8; this.orb.visible = false;
    // Vòng ngắm Bừng Sáng (nằm trên mặt đất)
    this.reticle = new THREE.Group();
    this.reticle.add(V.ring(0.85, 0.95, 0xffd35a, { additive: true, order: V.ORDER.over }), V.ring(0.4, 0.46, 0xfff0b0, { additive: true, order: V.ORDER.over }), V.disc(0.08, 0xffffff, { additive: true, order: V.ORDER.over }));
    for (let i = 0; i < 4; i++) { const t = V.rect(0.3, 0.07, 0xffd35a, { additive: true, order: V.ORDER.over }); t.position.set(Math.cos(i * 1.5708) * 1.15, 0, Math.sin(i * 1.5708) * 1.15); t.rotation.y = -i * 1.5708; this.reticle.add(t); }
    this.reticle.visible = false;
    // Xem trước hướng khi giữ-kéo nút chiêu
    this.aimG = new THREE.Group(); this.aimLine = V.beam(1, 1, 0xffe08a, { opacity: 0.55, order: V.ORDER.shadow + 1 });
    this.aimArc = V.arc(0.6, 1, 130, 0xffe08a, { additive: true, opacity: 0.5, order: V.ORDER.shadow + 1 }); this.aimG.add(this.aimLine, this.aimArc); this.aimG.visible = false;
    sc.add(this.shadow, this.aura, this.up, this.orb, this.reticle, this.aimG);
    this.syncVisual(0);
  }
  syncVisual(dt) {
    const L = this.lift, p = this.pos, f = this.face;
    if (Math.abs(f.x) > 0.2) this.flip = f.x < 0 ? -1 : 1;
    this.char.scale.x = this.flip;               // quay trái: lật cả hai lớp quanh điểm chân
    // ---- Chuyển động: chạy, tư thế chiến đấu, lao tới khi chém
    const now = performance.now() / 1000, sw = this.combo.swing;
    this.runK += ((this.moving ? this.speedK : 0) - this.runK) * Math.min(1, dt * 12);
    this.combatK += ((this.combatT > 0 ? 1 : 0) - this.combatK) * Math.min(1, dt * 8);
    const ph = this.walkT * 11, step = Math.sin(ph), hop = Math.abs(step);
    const attack = sw ? Math.sin(Math.min(1, sw.t / 0.25) * Math.PI) : 0;           // 0..1..0 trong nhát chém
    const mx = this.moving ? this.moveDir.x : 0;
    const bob = hop * 0.1 * this.runK                                                 // nhún theo nhịp bước
      + Math.abs(Math.sin(now * 9)) * 0.035 * this.combatK * (1 - this.runK)          // nảy chân khi sẵn sàng đánh
      + Math.sin(now * 2.6) * 0.012 * (1 - this.combatK) * (1 - this.runK);           // thở khi đứng yên
    this.up.position.set(p.x, L * 1.8 + bob, p.z); this.up.scale.setScalar(1 + 0.2 * L);
    // nghiêng người về hướng chạy, lắc nhẹ theo bước, ngả tới trước khi chém (đã nhân flip để luôn ngả về phía trước)
    this.char.rotation.z = -mx * 0.14 * this.runK - step * 0.05 * this.runK - this.flip * attack * 0.18;
    this.char.position.x = this.flip * attack * 0.22;
    const sq = 1 + (hop - 0.5) * 0.07 * this.runK - attack * 0.04;                    // co giãn: chạm đất thì bè ra
    this.char.scale.set(this.flip / sq, sq, 1);
    V.setOrder(this.up, V.depthOrder(p.z));      // xếp trước/sau theo vị trí chân
    // bụi dưới chân mỗi khi chạm đất
    const stepIdx = Math.floor(ph / Math.PI);
    if (this.moving && stepIdx !== this.lastStep) { this.lastStep = stepIdx; this.ctx.particles.emit({ x: p.x - this.face.x * 0.15, z: p.z - this.face.z * 0.15 + 0.05, vx: -this.face.x * 0.6 + rand(-0.3, 0.3), vz: -this.face.z * 0.6 + rand(-0.3, 0.3), life: 0.35, s0: 0.2, s1: 0, c0: [0.8, 0.72, 0.55, 0.5], c1: [0.8, 0.72, 0.55, 0], drag: 3 }); }
    this.shadow.position.set(p.x, 0, p.z); this.shadow.scale.setScalar((1 - 0.25 * L) * (1 - bob * 0.8)); this.shadow.material.opacity = 0.35 - 0.15 * L;
    this.aura.position.set(p.x, 0, p.z); this.orb.position.set(p.x, 0, p.z);
    // Chém: chỉ xoay lớp tay quanh vai, 0 -> -60 (giơ) -> 80 (chém) -> 0 độ trong 0,25 giây
    // Tay cầm kiếm: khi không chém thì đung đưa theo bước chạy, giơ cao hơn khi đang chiến đấu
    const s = this.combo.swing, idleDeg = this.runK * (-12 + step * 16) + this.combatK * -22 + Math.sin(now * 2.6) * 3, deg = s ? swingAngle(s.t) : idleDeg;
    this.pivot.rotation.z = (-deg * Math.PI) / 180;
    this.up.visible = !this.dash; this.orb.visible = !!this.dash;
    const as = this.aimSel; this.aimG.visible = !!as && this.state === 'free';
    if (this.aimG.visible) {
      const S = this.skills[as.i], C = this.skills[0].combo;
      this.aimG.position.set(p.x, 0.05, p.z); this.aimG.rotation.y = V.angleOf(as.dir.x, as.dir.z);
      this.aimArc.visible = as.i === 0; this.aimLine.visible = as.i !== 0;
      if (as.i === 0) this.aimArc.scale.set(C.range[0] + 0.3, 1, C.range[0] + 0.3);
      else { const len = as.i === 1 ? S.length : S.bodies * this.stats.bodyLength; this.aimLine.scale.set(len, S.width, 1); }
    }
    const fl = this.flashT > 0 ? 4 : 1; for (const m of this.flashables) m.color.setScalar(fl);
  }

  // ------------------------------------------------------------------ Tiện ích
  later(t, fn) { this.timers.push({ t, fn }); }
  addFx(fn) { this.fx.push(fn); }
  alive() { return this.ctx.enemies.filter((e) => e.alive); }
  setFace(a) { const l = Math.hypot(a.x, a.z) || 1; this.face = { x: a.x / l, z: a.z / l }; }
  inputDir(ui) { const m = ui.move(); return Math.hypot(m.x, m.z) > 0.2 ? m : null; }
  // Tự ngắm nhẹ: nếu có kẻ địch trong nón hẹp quanh hướng nhìn thì quay về phía nó
  aim(range, deg) {
    let best = null, bestA = Infinity; const lim = (deg * Math.PI) / 180;
    for (const e of this.alive()) {
      const dx = e.x - this.pos.x, dz = e.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > range + e.r || d < 0.01) continue;
      const a = Math.abs(wrapAngle(V.angleOf(dx, dz) - V.angleOf(this.face.x, this.face.z)));
      if (a < lim && a < bestA) { bestA = a; best = { x: dx / d, z: dz / d }; }
    }
    return best || { ...this.face };
  }
  tryMove(dx, dz) {
    const a = this.ctx.arena, r = this.stats.radius, g = this.state === 'dash'; // lúc lao quang xuyên qua kẻ địch, chỉ bị tường chặn
    if (!a.blocked(this.pos.x + dx, this.pos.z, r, g)) this.pos.x += dx;
    if (!a.blocked(this.pos.x, this.pos.z + dz, r, g)) this.pos.z += dz;
  }
  spend(cost) {
    if (this.energy < cost) { this.ctx.ui.flashEnergy(); this.ctx.hooks.toast(T.notEnoughEnergy, 1200); return false; }
    this.energy -= cost; return true;
  }
  hurt(dmg) {
    if (this.invuln || this.iframes > 0 || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - dmg); this.iframes = 0.6; this.flashT = 0.12;
    this.ctx.hooks.number(this.pos.x, this.pos.z, dmg, false, true, 2); this.ctx.hooks.shake(0.1);
    return true;
  }
  heal(v) { this.hp = Math.min(this.stats.maxHp, this.hp + v); }
  restoreEnergy(v = this.stats.maxEnergy) { this.energy = Math.min(this.stats.maxEnergy, this.energy + v); }

  // Chọn hướng tung chiêu: aim.mode = 'dir' (kéo nút), 'auto' (chạm nút: địch gần nhất), 'key' (phím tắt: hướng nhìn + tự ngắm nhẹ)
  nearest(range) {
    let best = null, bd = range;
    for (const e of this.alive()) { const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z) - e.r; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  pickDir(range, assistDeg, autoRange, fallback = this.face) {
    const a = this.aimReq || { mode: 'key' };
    if (a.mode === 'dir') return { x: a.x, z: a.z };
    if (a.mode === 'auto') {
      const e = this.nearest(autoRange);
      if (e) { const dx = e.x - this.pos.x, dz = e.z - this.pos.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; }
      return { ...fallback };
    }
    return assistDeg ? this.aim(range, assistDeg) : { ...fallback };
  }
  setAim(i, dir) { this.aimSel = dir ? { i, dir } : null; }

  useSkill(i, aim = { mode: 'key' }) {
    this.aimReq = aim; this.combatT = 1.5;   // vào tư thế chiến đấu
    if (this.hp <= 0) return false;
    if (i === 0) return this.slashSkill();
    if (this.state !== 'free' || this.lock > 0 || this.cd[i] > 0) return false;
    return [null, this.beamSkill, this.dashSkill, this.flightSkill][i].call(this);
  }

  // ------------------------------------------------------------------ 1) Chém kiếm (combo 3 nhát)
  slashSkill() {
    const c = this.combo;
    if (c.swing) { c.queued = true; return true; }
    if (this.state !== 'free' || this.lock > 0) return false;
    this.startSwing(c.window > 0 ? c.i : 0); return true;
  }
  startSwing(i) {
    const S = this.skills[0].combo, c = this.combo;
    const a = this.pickDir(S.range[i] + 1, 60, this.stats.autoAimRange[0]); this.setFace(a);
    c.i = i; c.window = 0; c.queued = false; c.swing = { i, t: 0, dur: S.recover[i], hit: false, sign: i % 2 ? -1 : 1 };
    this.ctx.ui.setCombo(i + 1);
    this.tryMove(a.x * S.lunge[i], a.z * S.lunge[i]);
    // vệt chém vàng
    const big = i === 2, m = V.arc(0.6, S.range[i] + 0.3, S.arcDeg[i], big ? 0xffe08a : 0xffc850, { additive: true, opacity: 0, order: V.ORDER.fx });
    m.position.set(this.pos.x, 0.5, this.pos.z); m.rotation.y = V.angleOf(a.x, a.z) + c.swing.sign * 0.5; this.ctx.scene.add(m);
    let t = 0; const dur = S.recover[i] * 0.9, rot0 = m.rotation.y, face0 = V.angleOf(a.x, a.z);
    this.addFx((dt) => {
      t += dt; const k = t / dur;
      if (k >= 1) { V.kill(this.ctx.scene, m); return false; }
      m.position.x = this.pos.x; m.position.z = this.pos.z; m.position.y = 0.5;
      m.rotation.y = rot0 - c.swing.sign * 1.0 * ease(k) + 0 * face0; m.scale.setScalar(0.85 + 0.25 * k);
      m.material.opacity = (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8) * (big ? 1 : 0.8); return true;
    });
  }
  swingHit(sw) {
    const S = this.skills[0].combo, i = sw.i, a = this.face; let n = 0;
    for (const e of this.alive()) {
      const dx = e.x - this.pos.x, dz = e.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > S.range[i] + e.r) continue;
      const ang = Math.abs(wrapAngle(V.angleOf(dx, dz) - V.angleOf(a.x, a.z)));
      if (d > e.r + 0.5 && ang > (S.arcDeg[i] * Math.PI) / 360) continue;
      e.hit(S.damage[i], { dx: dx / (d || 1), dz: dz / (d || 1), knock: S.knockback[i], crit: i === 2 }); n++;
      this.ctx.particles.burst(e.x - dx / (d || 1) * e.r, e.z - dz / (d || 1) * e.r, i === 2 ? 22 : 10, 5, { size: 0.2 });
    }
    if (n) { this.ctx.hooks.hitstop(i === 2 ? 0.09 : 0.05); this.ctx.hooks.shake(i === 2 ? 0.2 : 0.07); }
    else if (i === 2) this.ctx.hooks.shake(0.04);
  }

  // ------------------------------------------------------------------ 2) Tia sáng (xuyên)
  beamSkill() {
    const S = this.skills[1]; if (!this.spend(S.cost)) return false;
    const a = this.pickDir(S.length, this.stats.aimAssistDeg, this.stats.autoAimRange[1]); this.setFace(a);
    this.cd[1] = S.cd; this.lock = S.windup + 0.12; this.state = 'free';
    const o = { x: this.pos.x, z: this.pos.z };
    // tụ sáng trước khi bắn
    const charge = V.glow(1.8, 0xffe08a, { opacity: 0, order: V.ORDER.fx }); this.ctx.scene.add(charge); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / S.windup; if (k >= 1) { V.kill(this.ctx.scene, charge); return false; } charge.position.set(this.pos.x + a.x * 0.8, 0.8, this.pos.z + a.z * 0.8); charge.material.opacity = k; return true; });
    this.later(S.windup, () => this.fireBeam(o, a, S));
    return true;
  }
  fireBeam(o, a, S) {
    const sx = o.x + a.x * 0.5, sz = o.z + a.z * 0.5, len = this.ctx.arena.rayLength(sx, sz, a.x, a.z, S.length), ex = sx + a.x * len, ez = sz + a.z * len;
    for (const e of this.alive()) if (distSeg(e.x, e.z, sx, sz, ex, ez) <= S.width / 2 + e.r) {
      e.hit(S.damage, { dx: a.x, dz: a.z, knock: 1.2 }); this.ctx.particles.burst(e.x, e.z, 14, 5, { size: 0.22 });
    }
    const g = new THREE.Group(); g.position.set(sx, 0.8, sz); g.rotation.y = V.angleOf(a.x, a.z);
    const wide = V.beam(1, S.width * 1.6, 0xffc040, { opacity: 0.7, order: V.ORDER.fx }), core = V.beam(1, S.width * 0.45, 0xffffff, { order: V.ORDER.fx + 1 });
    g.add(wide, core); g.scale.x = Math.max(len, 0.01); this.ctx.scene.add(g);
    for (let i = 0; i < 26; i++) { const d = Math.random() * len; this.ctx.particles.emit({ x: sx + a.x * d, z: sz + a.z * d, vx: rand(-1, 1) - a.x * 2, vz: rand(-1, 1) - a.z * 2, life: rand(0.3, 0.6), s0: 0.2, s1: 0, drag: 2 }); }
    this.ctx.particles.burst(sx, sz, 12, 4, { size: 0.25 });
    let t = 0; this.addFx((dt) => { t += dt; const k = t / 0.28; if (k >= 1) { V.kill(this.ctx.scene, g); return false; } wide.scale.y = core.scale.y = 1 - k * 0.8; g.children.forEach((c) => { c.material.opacity = 1 - k; }); return true; });
    this.ctx.hooks.shake(0.08);
  }

  // ------------------------------------------------------------------ 3) Lao quang (bất tử khi lao)
  dashSkill() {
    const S = this.skills[2]; if (!this.spend(S.cost)) return false;
    const m = this.pickDir(0, 0, this.stats.autoAimRange[2], this.inputDir(this.ctx.ui) || this.face), l = Math.hypot(m.x, m.z) || 1, a = { x: m.x / l, z: m.z / l }; this.setFace(a);
    this.cd[2] = S.cd; this.invuln = true; this.state = 'dash';
    this.dash = { dx: a.x, dz: a.z, t: 0, dur: S.duration, dist: S.bodies * this.stats.bodyLength, moved: 0, sx: this.pos.x, sz: this.pos.z, hit: new Set(), ghost: 0 };
    this.ctx.particles.burst(this.pos.x, this.pos.z, 16, 4, { size: 0.25 });
    return true;
  }
  updateDash(dt) {
    const d = this.dash, S = this.skills[2];
    d.t += dt;
    const want = Math.min(d.dist - d.moved, (d.dist / d.dur) * dt), n = Math.max(1, Math.ceil(want / 0.15)), px = this.pos.x, pz = this.pos.z;
    for (let i = 0; i < n; i++) this.tryMove((d.dx * want) / n, (d.dz * want) / n);
    d.moved += Math.hypot(this.pos.x - px, this.pos.z - pz);
    for (const e of this.alive()) if (!d.hit.has(e) && distSeg(e.x, e.z, d.sx, d.sz, this.pos.x, this.pos.z) <= S.width / 2 + e.r) {
      d.hit.add(e); e.hit(S.damage, { dx: d.dx, dz: d.dz, knock: 1.6, crit: true });
      this.ctx.particles.burst(e.x, e.z, 18, 6, { size: 0.24 }); this.ctx.hooks.hitstop(0.05); this.ctx.hooks.shake(0.12);
    }
    d.ghost -= dt; if (d.ghost <= 0) { d.ghost = 0.025; this.spawnTrail(); }
    this.ctx.particles.emit({ x: this.pos.x + rand(-0.2, 0.2), z: this.pos.z + rand(-0.2, 0.2), vx: -d.dx * 1.5, vz: -d.dz * 1.5, life: 0.4, s0: 0.3, s1: 0 });
    if (d.t >= d.dur || d.moved >= d.dist - 0.01) {
      this.state = 'free'; this.invuln = false; this.dash = null; this.lock = 0.06;
      this.ctx.particles.burst(this.pos.x, this.pos.z, 18, 4.5, { size: 0.26 });
    }
  }
  spawnTrail() {
    const g = V.glow(1.5, 0xffd35a, { opacity: 0.8, order: V.ORDER.fx }); g.position.set(this.pos.x, 0.7, this.pos.z); this.ctx.scene.add(g); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / 0.3; if (k >= 1) { V.kill(this.ctx.scene, g); return false; } g.material.opacity = 0.8 * (1 - k); g.scale.setScalar(1 - 0.5 * k); return true; });
  }

  // ------------------------------------------------------------------ 4) Bừng Sáng (hỏi ký ức trước, rồi bay lên)
  flightSkill() {
    const S = this.skills[3];
    this.state = 'asking'; // chặn các kỹ năng khác trong lúc game tạm dừng
    this.ctx.askMemory((ok) => { if (ok) this.startFlight(S); else this.state = 'free'; });
    return true;
  }
  startFlight(S) {
    this.state = 'fly'; this.invuln = true; this.cd[3] = S.cd;
    this.fly = { t: 0, dur: this.stats.flyDuration, rx: this.pos.x + this.face.x * 2, rz: this.pos.z + this.face.z * 2, acc: 0 };
    this.ctx.arena.clamp(this.fly, 0.5); this.reticle.visible = true;
    this.ctx.particles.burst(this.pos.x, this.pos.z, 40, 6, { size: 0.3, life: 0.9 }); this.ctx.hooks.flash(0.4); this.ctx.hooks.toast(T.flying, 1800);
  }
  updateFly(dt) {
    const f = this.fly, S = this.skills[3], m = this.ctx.ui.move();
    f.t += dt; f.rx += m.x * S.reticleSpeed * dt; f.rz += m.z * S.reticleSpeed * dt; this.ctx.arena.clamp(f, 0.3);
    this.lift = Math.min(f.t / S.liftTime, 1, (f.dur - f.t) / S.liftTime + 0.0001); this.lift = Math.max(0, Math.min(1, this.lift));
    this.reticle.position.set(f.rx, 0, f.rz); this.reticle.rotation.y += dt * 1.8; this.reticle.scale.setScalar(1 + Math.sin(f.t * 12) * 0.05);
    const to = { x: f.rx - this.pos.x, z: f.rz - this.pos.z }; if (Math.hypot(to.x, to.z) > 0.2) this.setFace(to);
    f.acc += dt; const step = 1 / S.beamsPerSec;
    while (f.acc >= step && f.t < f.dur - S.liftTime * 0.5) { f.acc -= step; this.skyBeam(f.rx, f.rz, S); }
    if (f.t >= f.dur) { this.fly = null; this.state = 'free'; this.invuln = false; this.reticle.visible = false; this.lift = 0; this.lock = 0.2; this.ctx.hooks.toast(T.landed, 1200); }
  }
  skyBeam(x, z, S) {
    for (const e of this.alive()) if (Math.hypot(e.x - x, e.z - z) <= S.radius + e.r) e.hit(S.damage, { dx: e.x - x, dz: e.z - z, knock: 0.3 });
    // cột sáng đứng thẳng rơi từ trời xuống chỗ ngắm
    const col = V.upright(); col.position.set(x, 0, z);
    const w = V.beam(7, 0.7, 0xffc040, { upright: true, opacity: 0.85, order: V.ORDER.fx }), c = V.beam(7, 0.22, 0xffffff, { upright: true, order: V.ORDER.fx + 1 });
    w.rotation.z = c.rotation.z = Math.PI / 2; col.add(w, c); this.ctx.scene.add(col);
    const fl = V.glow(2.6, 0xfff0b0, { order: V.ORDER.fx + 1 }); fl.position.set(x, 0.3, z); this.ctx.scene.add(fl);
    const rg = V.ring(0.6, 0.7, 0xffd35a, { additive: true, order: V.ORDER.fx }); rg.position.set(x, 0.05, z); this.ctx.scene.add(rg);
    this.ctx.particles.burst(x, z, 12, 5, { size: 0.22, life: 0.5 });
    let t = 0; this.addFx((dt) => {
      t += dt; const k = t / 0.16;
      if (k >= 1) { V.kill(this.ctx.scene, col); V.kill(this.ctx.scene, fl); V.kill(this.ctx.scene, rg); return false; }
      col.children.forEach((q) => { q.material.opacity = 1 - k; q.scale.y = 1 - k * 0.5; }); fl.material.opacity = 1 - k; rg.scale.setScalar(1 + k * 1.6); rg.material.opacity = 1 - k; return true;
    });
    this.ctx.hooks.shake(0.04);
  }

  // ------------------------------------------------------------------ Cập nhật mỗi khung hình
  update(dt, ui) {
    for (let i = 0; i < 4; i++) this.cd[i] = Math.max(0, this.cd[i] - dt);
    this.combatT = Math.max(0, this.combatT - dt);
    this.lock = Math.max(0, this.lock - dt); this.iframes = Math.max(0, this.iframes - dt); this.flashT = Math.max(0, this.flashT - dt);
    if (TRAINING.enabled) this.energy = Math.min(this.stats.maxEnergy, this.energy + TRAINING.energyRegen * dt);
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }

    // chuỗi chém
    const c = this.combo;
    if (c.swing) {
      const s = c.swing; s.t += dt;
      if (!s.hit && s.t >= 0.08) { s.hit = true; this.swingHit(s); }
      if (s.t >= s.dur) {
        c.swing = null;
        if (c.queued && s.i < 2) this.startSwing(s.i + 1);
        else if (s.i === 2) { c.i = 0; c.window = 0; this.ui_combo(0); }
        else { c.i = s.i + 1; c.window = this.skills[0].combo.window; }
      }
    } else if (c.window > 0) { c.window -= dt; if (c.window <= 0) { c.i = 0; this.ui_combo(0); } }

    this.moving = false;
    if (this.state === 'dash') this.updateDash(dt);
    else if (this.state === 'fly') this.updateFly(dt);
    else if (!c.swing && this.lock <= 0 && this.state === 'free') {
      const m = ui.move();
      if (Math.hypot(m.x, m.z) > 0.2) {
        const sp = this.stats.speed * dt; this.tryMove(m.x * sp, m.z * sp); // m dài 0..1: cần ảo nghiêng ít thì đi chậm
        this.setFace(m); this.moving = true; this.speedK = Math.min(1, Math.hypot(m.x, m.z)); this.moveDir = { x: this.face.x, z: this.face.z }; this.walkT += dt * (0.6 + 0.6 * this.speedK);
      }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) if (!this.fx[i](dt)) this.fx.splice(i, 1);
    this.syncVisual(dt);
  }
  ui_combo(n) { this.ctx.ui.setCombo(n); }
}
