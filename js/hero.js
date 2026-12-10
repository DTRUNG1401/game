/* Trung, người giữ ngọn đèn: di chuyển 8 hướng và 4 kỹ năng. Số liệu lấy từ data/hero.js. */
import * as THREE from '../lib/three.module.min.js';
import { HERO, SKILLS, TRAINING } from './data/hero.js';
import { HeroRig } from './hero3d.js';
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
    this.pos = { x: spawn.x, z: spawn.z }; this.face = { x: 0, z: 1 }; this.flip = 1;
    this.hp = this.stats.maxHp; this.energy = this.stats.maxEnergy; this.cd = [0, 0, 0, 0]; this.unlocked = [true, true, true, true]; this.upg = { wave: false, shield: false };
    this.state = 'free'; this.lock = 0; this.iframes = 0; this.invuln = false; this.lift = 0; this.flashT = 0;
    this.combo = { i: 0, window: 0, swing: null, queued: false };
    this.dash = null; this.fly = null; this.fx = []; this.timers = []; this.chan = null; this.pointK = 0; this.dead = false; this.respawnT = 0; this.spawn = { x: spawn.x, z: spawn.z }; this.walkT = 0; this.flyK = 0; this.hurtT = 0; this.cast = null; this.moving = false; this.runK = 0; this.combatK = 0; this.combatT = 0; this.speedK = 0; this.moveDir = { x: 0, z: 0 }; this.lastStep = 0;
    this.buildVisual();
  }

  // ------------------------------------------------------------------ Hình dạng (đổi bằng ảnh sau này)
  buildVisual() {
    const sc = this.ctx.scene;
    this.aura = V.glow(6, 0xffc860, { opacity: 0.22 });
    this.rig = new HeroRig(); this.up = this.rig.root;   // mô hình 3D có xương, gốc ở chân
    // Dạng ánh sáng khi Lao quang
    this.orb = V.upright(); const og = V.glow(2.4, 0xfff0b0, { upright: true }), oc = V.disc(0.3, 0xffffff, { upright: true, additive: true });
    this.orb.add(og, oc); og.position.y = oc.position.y = 0.8; this.orb.visible = false;
    // Vòng ngắm Bừng Sáng (nằm trên mặt đất)
    this.reticle = new THREE.Group();
    this.reticle.position.y = 0.05; this.reticle.add(V.ring(0.85, 0.95, 0xffd35a, { additive: true }), V.ring(0.4, 0.46, 0xfff0b0, { additive: true }), V.disc(0.08, 0xffffff, { additive: true }));
    for (let i = 0; i < 4; i++) { const t = V.rect(0.3, 0.07, 0xffd35a, { additive: true }); t.position.set(Math.cos(i * 1.5708) * 1.15, 0, Math.sin(i * 1.5708) * 1.15); t.rotation.y = -i * 1.5708; this.reticle.add(t); }
    this.reticle.visible = false;
    // Xem trước hướng khi giữ-kéo nút chiêu
    this.aimG = new THREE.Group(); this.aimLine = V.beam(1, 1, 0xffe08a, { opacity: 0.55 });
    this.aimArc = V.arc(0.6, 1, 130, 0xffe08a, { additive: true, opacity: 0.5 }); this.aimG.add(this.aimLine, this.aimArc); this.aimG.visible = false;
    sc.add(this.aura, this.up, this.orb, this.reticle, this.aimG);
    this.syncVisual(0);
  }
  syncVisual(dt) {
    const L = this.lift, p = this.pos, f = this.face, now = performance.now() / 1000, sw = this.combo.swing;
    this.runK += ((this.moving ? this.speedK : 0) - this.runK) * Math.min(1, dt * 12);
    this.combatK += ((this.combatT > 0 ? 1 : 0) - this.combatK) * Math.min(1, dt * 8);
    this.pointK += ((this.state === 'channel' && this.chan && this.chan.t >= 0 ? 1 : 0) - this.pointK) * Math.min(1, dt * 14);
    this.flyK += ((this.state === 'fly' ? 1 : 0) - this.flyK) * Math.min(1, dt * 10);
    const ph = this.walkT * 11, hop = Math.abs(Math.sin(ph)), bob = 0;
    this.rig.update({
      dt, face: f, ph, run: this.runK, combat: this.combatK, time: now, fly: this.flyK, hurt: Math.max(0, this.hurtT / 0.25),
      swing: sw ? { i: sw.i, u: Math.min(1, sw.t / sw.dur) } : null, cast: null, point: this.pointK,
    });
    this.rig.setFlash(this.flashT > 0);
    this.up.position.set(p.x, L * 1.8, p.z);
    const stepIdx = Math.floor(ph / Math.PI);    // bụi dưới chân mỗi khi chạm đất
    if (this.moving && stepIdx !== this.lastStep) { this.lastStep = stepIdx; this.ctx.particles.emit({ x: p.x - f.x * 0.15, z: p.z - f.z * 0.15 + 0.05, vx: -f.x * 0.6 + rand(-0.3, 0.3), vz: -f.z * 0.6 + rand(-0.3, 0.3), life: 0.35, s0: 0.2, s1: 0, c0: [0.8, 0.72, 0.55, 0.5], c1: [0.8, 0.72, 0.55, 0], drag: 3 }); }
    this.aura.position.set(p.x, 0.04, p.z); this.orb.position.set(p.x, 0, p.z);
    // Chém: chỉ xoay lớp tay quanh vai, 0 -> -60 (giơ) -> 80 (chém) -> 0 độ trong 0,25 giây
    this.up.visible = !this.dash; this.orb.visible = !!this.dash;
    const as = this.aimSel; this.aimG.visible = !!as && this.state === 'free';
    if (this.aimG.visible) {
      const S = this.skills[as.i], C = this.skills[0].combo;
      this.aimG.position.set(p.x, 0.05, p.z); this.aimG.rotation.y = V.angleOf(as.dir.x, as.dir.z);
      this.aimArc.visible = as.i === 0; this.aimLine.visible = as.i !== 0;
      if (as.i === 0) this.aimArc.scale.set(C.range[0] + 0.3, 1, C.range[0] + 0.3);
      else { const len = as.i === 1 ? S.length : S.bodies * this.stats.bodyLength; this.aimLine.scale.set(len, S.width, 1); }
    }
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
    this.hp = Math.max(0, this.hp - dmg); this.iframes = 0.6; this.flashT = 0.12; this.hurtT = 0.25;
    this.ctx.hooks.number(this.pos.x, this.pos.z, dmg, false, true, 2.6); this.ctx.hooks.shake(0.1);
    if (this.hp <= 0) this.down();
    return true;
  }
  // Gục: nằm yên một lúc rồi đứng dậy ở điểm xuất phát (chưa có màn hình thua; sẽ làm khi có cột đèn lưu game)
  down() {
    this.dead = true; this.respawnT = 2.6; this.combo.swing = null; this.combo.queued = false; this.dash = null; this.fly = null; this.cast = null; this.endChannel(); this.state = 'free'; this.reticle.visible = false; this.lift = 0; this.invuln = false;
    this.ctx.hooks.toast(T.heroDown, 2400);
  }
  // Đặt lại khi sang chương mới / sân mới
  reset(spawn) {
    this.endChannel(); this.pos.x = spawn.x; this.pos.z = spawn.z; this.spawn = { x: spawn.x, z: spawn.z }; this.face = { x: 1, z: 0 };
    this.dead = false; this.state = 'free'; this.dash = null; this.fly = null; this.cast = null; this.lift = 0; this.invuln = false; this.lock = 0; this.iframes = 1; this.cd = [0, 0, 0, 0];
    this.combo.swing = null; this.combo.queued = false; this.combo.window = 0; this.reticle.visible = false; this.hp = this.stats.maxHp; this.energy = this.stats.maxEnergy;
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
    if (this.hp <= 0 || this.dead) return false;
    if (!this.unlocked[i]) { this.ctx.hooks.toast(T.skillLocked, 1400); return false; }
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
    const big = i === 2, m = V.arc(0.6, S.range[i] + 0.3, S.arcDeg[i], big ? 0xffe08a : 0xffc850, { additive: true, opacity: 0 });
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
    if (i === 2 && this.upg.wave) this.lightWave(a);
    if (n) { this.ctx.hooks.hitstop(i === 2 ? 0.09 : 0.05); this.ctx.hooks.shake(i === 2 ? 0.2 : 0.07); }
    else if (i === 2) this.ctx.hooks.shake(0.04);
  }

  // Nâng cấp chương 2: nhát chém cuối phóng sóng sáng bay thẳng
  lightWave(a) {
    const g = new THREE.Group(), arc = V.arc(0.3, 1.3, 120, 0xffe08a, { additive: true, opacity: 0.95 }); g.add(arc); g.position.set(this.pos.x + a.x, 0.6, this.pos.z + a.z); g.rotation.y = V.angleOf(a.x, a.z); this.ctx.scene.add(g);
    const hit = new Set(); let d = 0;
    this.addFx((dt) => {
      const sp = 14 * dt; d += sp; g.position.x += a.x * sp; g.position.z += a.z * sp;
      this.ctx.particles.emit({ x: g.position.x, z: g.position.z, vx: rand(-0.5, 0.5), vz: rand(-0.5, 0.5), life: 0.3, s0: 0.2, s1: 0 });
      for (const e of this.alive()) if (!hit.has(e) && Math.hypot(e.x - g.position.x, e.z - g.position.z) < 1.3 + e.r) { hit.add(e); e.hit(15, { dx: a.x, dz: a.z, knock: 0.8, crit: true }); this.ctx.particles.burst(e.x, e.z, 10, 5, { size: 0.22 }); }
      if (d > 10 || this.ctx.arena.blocked(g.position.x, g.position.z, 0.1, true)) { V.kill(this.ctx.scene, g); return false; }
      return true;
    });
  }

  // ------------------------------------------------------------------ 2) Tia sáng: tia kéo dài, chỉa kiếm ra trước
  beamSkill() { return this.channelSkill(1); }  // Tia sáng: chạm tường / vật cản thì phản ngược lại
  channelSkill(i) {
    const S = this.skills[i]; if (!this.spend(S.cost)) return false;
    const a = this.pickDir(S.length, this.stats.aimAssistDeg, this.stats.autoAimRange[i]); this.setFace(a);
    this.cd[i] = S.cd + S.duration; this.state = 'channel';
    const groups = [];
    for (let k = 0; k <= S.bounces; k++) {
      const g = new THREE.Group(), wide = V.beam(1, 1.6, 0xffc040, { opacity: 0.7 }), core = V.beam(1, 0.45, 0xffffff, {});
      g.add(wide, core); g.visible = false; this.ctx.scene.add(g); groups.push(g);
    }
    this.chan = { i, S, a, t: 0, tick: 0, groups };
    this.ctx.hooks.shake(0.06);
    return true;
  }
  // Đường đi của tia: thẳng, gặp tường / vật cản tĩnh thì phản xạ
  beamPath(a, maxLen, bounces) {
    const segs = []; let x = this.pos.x + a.x * 1.0, z = this.pos.z + a.z * 1.0, dx = a.x, dz = a.z, left = maxLen;
    for (let k = 0; k <= bounces && left > 0.05; k++) {
      const h = this.ctx.arena.rayCast(x, z, dx, dz, left), hit = h.nx !== undefined;
      segs.push({ x0: x, z0: z, x1: x + dx * h.t, z1: z + dz * h.t, dx, dz, len: h.t, hit });
      left -= h.t; if (!hit) break;
      const dot = dx * h.nx + dz * h.nz; x += dx * h.t + h.nx * 0.05; z += dz * h.t + h.nz * 0.05; dx -= 2 * dot * h.nx; dz -= 2 * dot * h.nz;
    }
    return segs;
  }
  endChannel() {
    const c = this.chan; this.lastBeam = null; if (!c) return;
    for (const g of c.groups) V.kill(this.ctx.scene, g);
    this.chan = null; if (this.state === 'channel') { this.state = 'free'; this.lock = 0.1; }
  }
  updateChannel(dt) {
    const c = this.chan, S = c.S; c.t += dt; this.combatT = 1.5; this.lastBeam = null;
    const segs = this.beamPath(c.a, S.length, S.bounces), on = c.t >= S.windup;
    const grow = Math.min(1, (c.t - S.windup) / 0.1), fade = Math.max(0, Math.min(1, (S.duration - c.t) / 0.25)), w = (0.92 + 0.12 * Math.sin(c.t * 45)) * grow * fade;
    c.groups.forEach((g, k) => {
      const sg = segs[k]; if (!sg || !on) { g.visible = false; return; }
      g.visible = true; g.position.set(sg.x0, 0.85, sg.z0); g.rotation.y = V.angleOf(sg.dx, sg.dz); g.scale.set(Math.max(sg.len, 0.01), 1, Math.max(w, 0.01) * S.width);
    });
    if (on) {
      this.lastBeam = segs; const P = this.ctx.particles;
      for (const sg of segs) { const d = Math.random() * sg.len; P.emit({ x: sg.x0 + sg.dx * d, z: sg.z0 + sg.dz * d, vx: rand(-1, 1), vz: rand(-1, 1), life: 0.35, s0: 0.18, s1: 0, drag: 2 }); if (sg.hit) P.emit({ x: sg.x1, z: sg.z1, vx: rand(-3, 3), vz: rand(-3, 3), life: 0.4, s0: 0.28, s1: 0, drag: 3 }); }
      c.tick -= dt;
      if (c.tick <= 0) {
        c.tick = S.tick;
        for (const e of this.alive()) for (const sg of segs) if (distSeg(e.x, e.z, sg.x0, sg.z0, sg.x1, sg.z1) <= S.width / 2 + e.r) {
          e.hit(S.damage, { dx: sg.dx, dz: sg.dz, knock: 0.25 }); P.burst(e.x, e.z, 5, 4, { size: 0.2 }); break;
        }
        this.ctx.hooks.shake(0.03);
      }
    }
    if (c.t >= S.duration || this.dead) this.endChannel();
  }

  // ------------------------------------------------------------------ 3) Lao quang (bất tử khi lao)
  dashSkill() {
    const S = this.skills[2]; if (!this.spend(S.cost)) return false;
    const m = this.pickDir(0, 0, this.stats.autoAimRange[2], this.inputDir(this.ctx.ui) || this.face), l = Math.hypot(m.x, m.z) || 1, a = { x: m.x / l, z: m.z / l }; this.setFace(a);
    this.cd[2] = S.cd; this.invuln = true; this.state = 'dash';
    // Tầm lao: tới hết tầm hoặc sát vật cản / tường (quái thì xuyên qua)
    const maxD = S.bodies * this.stats.bodyLength, hitD = this.ctx.arena.rayCast(this.pos.x, this.pos.z, a.x, a.z, maxD + 1).t, dist = Math.max(0, Math.min(maxD, hitD - this.stats.radius - 0.1));
    this.lightPath(a, dist, S.width);
    this.dash = { dx: a.x, dz: a.z, t: 0, dur: S.duration, dist, moved: 0, sx: this.pos.x, sz: this.pos.z, hit: new Set(), ghost: 0 };
    this.ctx.particles.burst(this.pos.x, this.pos.z, 16, 4, { size: 0.25 });
    return true;
  }
  // Vệt tia sáng từ chỗ đứng tới điểm đến, mờ dần
  lightPath(a, len, width) {
    if (len < 0.05) return;
    const g = new THREE.Group(), wide = V.beam(1, 1.6, 0xffc040, { opacity: 0.7 }), core = V.beam(1, 0.45, 0xffffff, {});
    g.add(wide, core); g.position.set(this.pos.x, 0.85, this.pos.z); g.rotation.y = V.angleOf(a.x, a.z); g.scale.set(len, 1, width); this.ctx.scene.add(g);
    for (let i = 0; i < 20; i++) { const d = Math.random() * len; this.ctx.particles.emit({ x: this.pos.x + a.x * d, z: this.pos.z + a.z * d, vx: rand(-1, 1), vz: rand(-1, 1), life: rand(0.3, 0.5), s0: 0.2, s1: 0, drag: 2 }); }
    let t = 0; this.addFx((dt) => { t += dt; const k = t / 0.4; if (k >= 1) { V.kill(this.ctx.scene, g); return false; } g.scale.z = width * (1 - k * 0.8); g.children.forEach((c) => { c.material.opacity = 1 - k; }); return true; });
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
      if (this.upg.shield) this.lightShield();
      this.ctx.particles.burst(this.pos.x, this.pos.z, 18, 4.5, { size: 0.26 });
    }
  }
  // Nâng cấp chương 3: Lao quang để lại khiên sáng, chặn đạn của quái trong 4 giây
  lightShield() {
    const sh = { x: this.pos.x, z: this.pos.z, r: 1.6, t: 4 }, ring = V.ring(1.4, 1.6, 0xffe08a, { additive: true }), fl = V.glow(3.4, 0xffd35a, { opacity: 0.35 });
    ring.position.set(sh.x, 0.06, sh.z); fl.position.set(sh.x, 0.5, sh.z); this.ctx.scene.add(ring, fl); (this.ctx.shields ||= []).push(sh);
    this.addFx((dt) => {
      sh.t -= dt; ring.rotation.y += dt * 1.5; fl.material.opacity = 0.35 * Math.min(1, sh.t / 0.6) + 0.05 * Math.sin(sh.t * 12);
      if (sh.t <= 0) { V.kill(this.ctx.scene, ring); V.kill(this.ctx.scene, fl); const i = this.ctx.shields.indexOf(sh); if (i >= 0) this.ctx.shields.splice(i, 1); return false; }
      return true;
    });
  }
  spawnTrail() {
    const g = V.glow(1.5, 0xffd35a, { opacity: 0.8 }); g.position.set(this.pos.x, 0.7, this.pos.z); this.ctx.scene.add(g); let t = 0;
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
    this.reticle.position.set(f.rx, 0.05, f.rz); this.reticle.rotation.y += dt * 1.8; this.reticle.scale.setScalar(1 + Math.sin(f.t * 12) * 0.05);
    const to = { x: f.rx - this.pos.x, z: f.rz - this.pos.z }; if (Math.hypot(to.x, to.z) > 0.2) this.setFace(to);
    f.acc += dt; const step = 1 / S.volleysPerSec;
    while (f.acc >= step && f.t < f.dur - S.liftTime * 0.5) {
      f.acc -= step; f.ph = (f.ph || 0) + 0.9;
      for (let k = 0; k < S.beamsPerVolley; k++) { const an = f.ph + (k * Math.PI * 2) / S.beamsPerVolley; this.skyBeam(f.rx + Math.cos(an) * S.spread, f.rz + Math.sin(an) * S.spread, S); }
    }
    this.updateSwordRay(f);
    if (f.t >= f.dur) { this.fly = null; this.state = 'free'; this.invuln = false; this.reticle.visible = false; if (this.swordRay) this.swordRay.visible = false; this.lift = 0; this.lock = 0.2; this.ctx.hooks.toast(T.landed, 1200); }
  }
  // Tia mảnh nối mũi kiếm với vòng ngắm trong lúc bay
  updateSwordRay(f) {
    if (!this.swordRay) { this.swordRay = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); this.ctx.scene.add(this.swordRay); }
    const r = this.swordRay, h = { x: this.pos.x + this.face.x * 0.5, y: this.lift * 1.8 + 1.0, z: this.pos.z + this.face.z * 0.5 }, t = { x: f.rx, y: 0.1, z: f.rz };
    const dx = t.x - h.x, dy = t.y - h.y, dz = t.z - h.z, len = Math.hypot(dx, dy, dz) || 1;
    r.visible = this.lift > 0.3; r.position.set((h.x + t.x) / 2, (h.y + t.y) / 2, (h.z + t.z) / 2); r.scale.set(1 + 0.4 * Math.sin(f.t * 40), len, 1 + 0.4 * Math.sin(f.t * 40));
    r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  }
  skyBeam(x, z, S) {
    for (const e of this.alive()) if (Math.hypot(e.x - x, e.z - z) <= S.radius + e.r) e.hit(S.damage, { dx: e.x - x, dz: e.z - z, knock: 0.3 });
    // cột sáng đứng thẳng rơi từ trời xuống chỗ ngắm
    const col = V.upright(); col.position.set(x, 0, z);
    const w = V.beam(7, 0.7, 0xffc040, { upright: true, opacity: 0.85 }), c = V.beam(7, 0.22, 0xffffff, { upright: true });
    w.rotation.z = c.rotation.z = Math.PI / 2; col.add(w, c); this.ctx.scene.add(col);
    const fl = V.glow(2.6, 0xfff0b0, {}); fl.position.set(x, 0.3, z); this.ctx.scene.add(fl);
    const rg = V.ring(0.6, 0.7, 0xffd35a, { additive: true }); rg.position.set(x, 0.05, z); this.ctx.scene.add(rg);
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
    this.combatT = Math.max(0, this.combatT - dt); this.hurtT = Math.max(0, this.hurtT - dt);
    if (this.cast) { this.cast.t += dt; if (this.cast.t >= this.cast.dur) this.cast = null; }
    this.lock = Math.max(0, this.lock - dt); this.iframes = Math.max(0, this.iframes - dt); this.flashT = Math.max(0, this.flashT - dt);
    if (this.dead) {
      this.respawnT -= dt; this.hurtT = 0.25;
      if (this.respawnT <= 0) { this.dead = false; this.hp = this.stats.maxHp; this.pos.x = this.spawn.x; this.pos.z = this.spawn.z; this.iframes = 2; this.ctx.hooks.toast(T.heroBack, 1500); }
      for (let i = this.fx.length - 1; i >= 0; i--) if (!this.fx[i](dt)) this.fx.splice(i, 1);
      this.syncVisual(dt); return;
    }
    if (TRAINING.enabled) this.hp = Math.min(this.stats.maxHp, this.hp + TRAINING.hpRegen * dt);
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
    else if (this.state === 'channel') this.updateChannel(dt);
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
