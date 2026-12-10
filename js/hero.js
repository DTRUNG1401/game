/* Trung, người giữ ngọn đèn: di chuyển 8 hướng và 4 kỹ năng. Số liệu lấy từ data/hero.js. */
import * as THREE from '../lib/three.module.min.js';
import { HERO, SKILLS, TRAINING } from './data/hero.js';
import { T } from './data/text.js';
import * as V from './visuals.js';

const rand = (a, b) => a + Math.random() * (b - a);
const GOLD = [1, 0.85, 0.4, 1], GOLD_END = [1, 0.6, 0.15, 0], WHITE_C = new THREE.Color(0xffffff);
const ease = (k) => 1 - (1 - k) * (1 - k);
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
    this.pos = { x: spawn.x, z: spawn.z }; this.face = { x: 0, z: 1 }; this.angle = V.angleOf(0, 1);
    this.hp = this.stats.maxHp; this.energy = this.stats.maxEnergy; this.cd = [0, 0, 0, 0];
    this.state = 'free'; this.lock = 0; this.iframes = 0; this.invuln = false; this.lift = 0; this.flashT = 0;
    this.combo = { i: 0, window: 0, swing: null, queued: false };
    this.dash = null; this.fly = null; this.fx = []; this.timers = []; this.walkT = 0; this.moving = false;
    this.buildVisual();
  }

  // ------------------------------------------------------------------ Hình dạng (đổi bằng ảnh sau này)
  buildVisual() {
    const sc = this.ctx.scene; this.flashables = [];
    const reg = (m) => { this.flashables.push({ m: m.material, base: m.material.color.clone() }); return m; };
    this.shadow = V.disc(0.42, 0x000000, { opacity: 0.35, order: V.ORDER.shadow });
    this.aura = V.glow(6, 0xffc860, { opacity: 0.3, order: V.ORDER.glow });
    this.bodyRoot = new THREE.Group(); this.dir = new THREE.Group(); this.bodyRoot.add(this.dir);
    const cloak = reg(V.disc(0.44, 0x3b4a72, { order: V.ORDER.body })); cloak.scale.set(0.85, 1, 1.15);
    const hair = reg(V.disc(0.27, 0x201a2a, { order: V.ORDER.body + 1 }));
    const head = reg(V.disc(0.2, 0xe6c196, { order: V.ORDER.body + 2 })); head.position.x = 0.07;
    const lamp = V.disc(0.09, 0xffd35a, { order: V.ORDER.body + 1 }); lamp.position.set(-0.4, 0, -0.26);
    const lampGlow = V.glow(1.2, 0xffd060, { opacity: 0.8, order: V.ORDER.body }); lampGlow.position.copy(lamp.position);
    this.pivot = new THREE.Group(); this.restAngle = -0.5; this.pivot.rotation.y = this.restAngle;
    const blade = reg(V.rect(1.0, 0.1, 0xffe08a, { order: V.ORDER.weapon })); blade.position.x = 0.8;
    const bladeGlow = V.rect(1.1, 0.3, 0xffc040, { additive: true, opacity: 0.4, order: V.ORDER.weapon }); bladeGlow.position.x = 0.8;
    const guard = reg(V.rect(0.08, 0.3, 0xb08a3a, { order: V.ORDER.weapon })); guard.position.x = 0.3;
    this.pivot.add(bladeGlow, blade, guard);
    this.dir.add(cloak, hair, head, lamp, lampGlow, this.pivot);
    // Dạng ánh sáng khi Lao quang
    this.orb = new THREE.Group();
    this.orb.add(V.glow(2.2, 0xfff0b0, { order: V.ORDER.fx }), V.disc(0.28, 0xffffff, { additive: true, order: V.ORDER.fx + 1 })); this.orb.visible = false;
    // Vòng ngắm Bừng Sáng
    this.reticle = new THREE.Group();
    this.reticle.add(V.ring(0.85, 0.95, 0xffd35a, { additive: true, order: V.ORDER.over }), V.ring(0.4, 0.46, 0xfff0b0, { additive: true, order: V.ORDER.over }), V.disc(0.08, 0xffffff, { additive: true, order: V.ORDER.over }));
    for (let i = 0; i < 4; i++) { const t = V.rect(0.3, 0.07, 0xffd35a, { additive: true, order: V.ORDER.over }); t.position.set(Math.cos(i * 1.5708) * 1.15, 0, Math.sin(i * 1.5708) * 1.15); t.rotation.y = -i * 1.5708; this.reticle.add(t); }
    this.reticle.visible = false;
    sc.add(this.shadow, this.aura, this.bodyRoot, this.orb, this.reticle);
    this.syncVisual(0);
  }
  syncVisual(dt) {
    const L = this.lift, p = this.pos;
    this.bodyRoot.position.set(p.x, 0, p.z - L * 1.4); this.bodyRoot.scale.setScalar(1 + 0.35 * L);
    this.shadow.position.set(p.x, 0, p.z); this.shadow.scale.setScalar(1 - 0.25 * L); this.shadow.material.opacity = 0.35 - 0.15 * L;
    this.aura.position.set(p.x, 0, p.z - L * 1.4); this.orb.position.set(p.x, 0, p.z);
    const target = V.angleOf(this.face.x, this.face.z);
    this.angle += wrapAngle(target - this.angle) * Math.min(1, dt * 22);
    this.dir.rotation.y = this.angle;
    const bob = this.moving ? Math.sin(this.walkT * 12) * 0.04 : Math.sin(performance.now() / 380) * 0.015;
    this.dir.scale.set(1 + bob, 1, 1 - bob);
    // vung kiếm
    const s = this.combo.swing;
    this.pivot.rotation.y = s ? this.restAngle + s.sign * (1.5 - 3.0 * ease(Math.min(1, s.t / (s.dur * 0.75)))) : this.restAngle;
    this.bodyRoot.visible = !this.dash;
    this.orb.visible = !!this.dash;
    for (const f of this.flashables) f.m.color.copy(this.flashT > 0 ? WHITE_C : f.base);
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
    this.ctx.hooks.number(this.pos.x, this.pos.z - 0.8, dmg, false, true); this.ctx.hooks.shake(0.1);
    return true;
  }
  heal(v) { this.hp = Math.min(this.stats.maxHp, this.hp + v); }
  restoreEnergy(v = this.stats.maxEnergy) { this.energy = Math.min(this.stats.maxEnergy, this.energy + v); }

  useSkill(i) {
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
    const a = this.aim(S.range[i] + 1, 60); this.setFace(a);
    c.i = i; c.window = 0; c.queued = false; c.swing = { i, t: 0, dur: S.recover[i], hit: false, sign: i % 2 ? -1 : 1 };
    this.ctx.ui.setCombo(i + 1);
    this.tryMove(a.x * S.lunge[i], a.z * S.lunge[i]);
    // vệt chém vàng
    const big = i === 2, m = V.arc(0.6, S.range[i] + 0.3, S.arcDeg[i], big ? 0xffe08a : 0xffc850, { additive: true, opacity: 0, order: V.ORDER.fx });
    m.position.set(this.pos.x, 0, this.pos.z); m.rotation.y = V.angleOf(a.x, a.z) + c.swing.sign * 0.5; this.ctx.scene.add(m);
    let t = 0; const dur = S.recover[i] * 0.9, rot0 = m.rotation.y, face0 = V.angleOf(a.x, a.z);
    this.addFx((dt) => {
      t += dt; const k = t / dur;
      if (k >= 1) { V.kill(this.ctx.scene, m); return false; }
      m.position.x = this.pos.x; m.position.z = this.pos.z;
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
    const a = this.aim(S.length, this.stats.aimAssistDeg); this.setFace(a);
    this.cd[1] = S.cd; this.lock = S.windup + 0.12; this.state = 'free';
    const o = { x: this.pos.x, z: this.pos.z };
    // tụ sáng trước khi bắn
    const charge = V.glow(1.8, 0xffe08a, { opacity: 0, order: V.ORDER.fx }); this.ctx.scene.add(charge); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / S.windup; if (k >= 1) { V.kill(this.ctx.scene, charge); return false; } charge.position.set(this.pos.x + a.x * 0.8, 0, this.pos.z + a.z * 0.8); charge.material.opacity = k; return true; });
    this.later(S.windup, () => this.fireBeam(o, a, S));
    return true;
  }
  fireBeam(o, a, S) {
    const sx = o.x + a.x * 0.5, sz = o.z + a.z * 0.5, len = this.ctx.arena.rayLength(sx, sz, a.x, a.z, S.length), ex = sx + a.x * len, ez = sz + a.z * len;
    for (const e of this.alive()) if (distSeg(e.x, e.z, sx, sz, ex, ez) <= S.width / 2 + e.r) {
      e.hit(S.damage, { dx: a.x, dz: a.z, knock: 1.2 }); this.ctx.particles.burst(e.x, e.z, 14, 5, { size: 0.22 });
    }
    const g = new THREE.Group(); g.position.set(sx, 0, sz); g.rotation.y = V.angleOf(a.x, a.z);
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
    const m = this.inputDir(this.ctx.ui) || this.face, l = Math.hypot(m.x, m.z) || 1, a = { x: m.x / l, z: m.z / l }; this.setFace(a);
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
    const g = V.glow(1.5, 0xffd35a, { opacity: 0.8, order: V.ORDER.fx }); g.position.set(this.pos.x, 0, this.pos.z); this.ctx.scene.add(g); let t = 0;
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
    const sx = this.bodyRoot.position.x, sz = this.bodyRoot.position.z, dx = x - sx, dz = z - sz, len = Math.hypot(dx, dz) || 0.01;
    const g = new THREE.Group(); g.position.set(sx, 0, sz); g.rotation.y = V.angleOf(dx, dz); g.scale.x = len;
    const w = V.beam(1, 0.5, 0xffc040, { opacity: 0.8, order: V.ORDER.fx }), c = V.beam(1, 0.14, 0xffffff, { order: V.ORDER.fx + 1 }); g.add(w, c); this.ctx.scene.add(g);
    const fl = V.glow(2.6, 0xfff0b0, { order: V.ORDER.fx + 1 }); fl.position.set(x, 0, z); this.ctx.scene.add(fl);
    const rg = V.ring(0.6, 0.7, 0xffd35a, { additive: true, order: V.ORDER.fx }); rg.position.set(x, 0, z); this.ctx.scene.add(rg);
    this.ctx.particles.burst(x, z, 12, 5, { size: 0.22, life: 0.5 });
    let t = 0; this.addFx((dt) => {
      t += dt; const k = t / 0.16;
      if (k >= 1) { V.kill(this.ctx.scene, g); V.kill(this.ctx.scene, fl); V.kill(this.ctx.scene, rg); return false; }
      g.children.forEach((q) => { q.material.opacity = 1 - k; }); fl.material.opacity = 1 - k; rg.scale.setScalar(1 + k * 1.6); rg.material.opacity = 1 - k; return true;
    });
    this.ctx.hooks.shake(0.04);
  }

  // ------------------------------------------------------------------ Cập nhật mỗi khung hình
  update(dt, ui) {
    for (let i = 0; i < 4; i++) this.cd[i] = Math.max(0, this.cd[i] - dt);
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
        const sp = this.stats.speed * dt; this.tryMove(m.x * sp, m.z * sp); this.setFace(m); this.moving = true; this.walkT += dt;
      }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) if (!this.fx[i](dt)) this.fx.splice(i, 1);
    this.syncVisual(dt);
  }
  ui_combo(n) { this.ctx.ui.setCombo(n); }
}
