/* Quái Tro: Sâu Mục, Chuột Tro, Quạ Tro, Cáo Đuôi Lửa (tinh nhuệ) và Mẹ Sâu Mục (trùm). Mỗi con có cùng giao diện với hình nộm
 * (x, z, alive, hittable, hit()) nên mọi chiêu của Aric đánh trúng chúng qua hero.extraTargets. Quái cắn phá thửa ruộng qua farm.* và cắn Aric qua hero.damage(). */
import * as THREE from '../lib/three.module.min.js';
import { TILT, groundY, PLAY } from './world.js';
import { PPU, makeFoxAtlas } from './art.js';
import * as M from './monsterart.js';
import { Sound } from './sound.js';

const SUN = new THREE.Color(1.0, 0.96, 0.86);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// hp: máu; spd: tốc độ; r: bán kính va chạm; exp: kinh nghiệm khi hạ; dmg: sát thương cắn Aric; plotDmg/gnawEvery: phá ruộng; bar: độ cao thanh máu
const KINDS = {
  worm:   { name: 'Sâu Mục', atlas: 'worm', hp: 30, spd: 1.5, r: 0.42, scale: 1, foot: 2, exp: 4, dmg: 5, reach: 1.05, aggro: 3.2, plotDmg: 3.4, gnawEvery: 0.9, wind: 0.42, atkCd: 1.3, bar: 1.35, num: 1.3, drop: 0.3 },
  rat:    { name: 'Chuột Tro', atlas: 'rat', hp: 18, spd: 3.3, r: 0.3, scale: 0.85, foot: 2, exp: 5, dmg: 4, reach: 0.85, aggro: 2.6, plotDmg: 2.2, gnawEvery: 0.6, wind: 0.2, atkCd: 1.0, zig: 1, bar: 1.1, num: 1.0, drop: 0.3 },
  crow:   { name: 'Quạ Tro', atlas: 'crow', hp: 22, spd: 3.6, r: 0.35, scale: 0.8, foot: 2, exp: 6, plotDmg: 2.8, gnawEvery: 0.7, fly: 2.7, bar: 1.55, num: 1.5, drop: 0.3 },
  fox:    { name: 'Cáo Đuôi Lửa', atlas: 'fox', hp: 120, spd: 4.5, r: 0.55, scale: 1.05, foot: 2, exp: 40, dmg: 12, reach: 1.15, big: true, bar: 2.0, num: 1.7, drop: 1, tinh: 1 },
  mother: { name: 'Mẹ Sâu Mục', atlas: 'mother', hp: 260, spd: 0.95, r: 1.45, scale: 1, foot: 2, exp: 120, dmg: 10, boss: true, big: true, bar: 3.4, num: 3.0, drop: 1, tinh: 2, noKnock: true },
  sac:    { name: 'Bọc trứng', atlas: 'sac', hp: 90, spd: 0, r: 0.6, scale: 1, foot: 0, exp: 0, bar: 2.5, num: 2.2, sac: true, noKnock: true },
};
const AT = {};
const atlasOf = (id) => (AT[id] ||= ({ worm: M.makeWormAtlas, rat: M.makeRatAtlas, crow: M.makeCrowAtlas, mother: M.makeMotherAtlas, sac: M.makeSacAtlas, fox: makeFoxAtlas, flame: M.makeFoxFlameAtlas })[id]());

class Mon {
  constructor(sys, kind, x, z, o = {}) {
    const K = { ...KINDS[kind] };
    if (o.baby) Object.assign(K, { hp: 14, scale: 0.72, exp: 1, dmg: 3, name: 'Sâu con', drop: 0, r: 0.32, spd: 1.8, plotDmg: 1.4, aggro: 6, bar: 1.0 });
    this.sys = sys; this.kind = kind; this.K = K; this.o = o; this.world = sys.world;
    this.x = x; this.z = z; this.y = o.y || 0; this.max = K.hp; this.hp = K.hp; this.alive = true; this.hittable = false; this.sac = !!K.sac;
    this.flip = o.flip || (x > 30 ? -1 : 1); this.age = 0; this.t = 0; this.flash = 0; this.stun = 0; this.kn = 0; this.knx = 0; this.knz = 0;
    this.atk = rand(0.5, 1.1); this.gt = 0; this.plot = null; this.anger = 0; this.showT = 0; this.grow = 0; this.dying = 0; this.gone = false;
    this.state = K.fly ? 'in' : (K.sac || K.boss) ? 'move' : 'spawn'; this.f = ''; this.dead = 0; this.combo = 0;
    const at = this.at = atlasOf(K.atlas), pad = at.pad || [0, 0, 0, 0], s = K.scale;
    const pw = (at.w / PPU) * s, ph = (at.h / PPU) * s;
    const g = new THREE.PlaneGeometry(pw, ph); g.translate(((pad[1] - pad[0]) / 2 / PPU) * s, ph / 2 - (((K.foot || 0) + pad[3]) / PPU) * s, 0);
    this.tex = at.tex.clone(); this.tex.needsUpdate = true; this.tex.repeat.set(1 / at.cols, 1);
    this.base = SUN.clone().multiplyScalar(0.95); if (kind === 'fox') this.base.setRGB(1.12, 0.8, 0.66);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, color: this.base.clone() });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.rotation.x = TILT; sys.scene.add(this.mesh);
    this.shadow = sys.world.blobShadow(x, z, K.sac ? 0.01 : Math.max(0.45, K.r * 1.5 * s)); this.shadow.visible = !K.sac;
    if (kind === 'fox') { // ngọn lửa ở đuôi
      const fa = atlasOf('flame'), fg = new THREE.PlaneGeometry(fa.w / PPU * 1.15, fa.h / PPU * 1.15); fg.translate(0, fa.h / PPU * 0.5, 0);
      this.ftex = fa.tex.clone(); this.ftex.needsUpdate = true; this.ftex.repeat.set(1 / fa.cols, 1);
      this.flame = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: this.ftex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      this.flame.position.set(-1.0, 0.5, 0.05); this.flame.rotation.z = 0.5; this.mesh.add(this.flame);
    }
    this.bar = document.createElement('div'); this.bar.className = 'hpbar' + (K.big ? ' big' : ''); this.bar.innerHTML = '<i></i>'; this.bar.style.display = 'none';
    document.getElementById('fx-layer').appendChild(this.bar); this.fill = this.bar.firstChild;
    this.setFrame(K.fly ? 'fly0' : kind === 'worm' ? 'crawl0' : kind === 'rat' ? 'run0' : kind === 'fox' ? 'stand' : kind === 'sac' ? 'sac0' : 'crawl0');
    if (kind === 'mother') { this.sacs = []; this.mstate = 'rise'; this.mt = 2.0; this.babyT = 5; this.slamT = 4; this.phase = 1; }
    if (kind === 'fox') { this.fstate = 'enter'; this.ft = 0; this.fires = 0; this.lungeDir = null; }
    this.place();
  }

  setFrame(name) { const i = this.at.frames[name] ?? 0; if (i !== this._fi) { this._fi = i; this.tex.offset.set(i / this.at.cols, 0); } }
  place() {
    const gy = groundY(this.x, this.z), s = this.grow < 1 ? 0.2 + 0.8 * this.grow : 1, sc = this.K.scale;
    this.mesh.position.set(this.x, gy + this.y, this.z); this.mesh.scale.set(this.flip, s, 1);
    this.shadow.position.set(this.x, gy + 0.03, this.z + 0.05);
    const sh = clamp(1 - this.y / 4, 0.3, 1) * Math.max(0.45, this.K.r * 1.5 * sc) * 2; this.shadow.scale.set(sh, sh, 1);
  }

  // ---- nhận đòn
  hit(dmg, dx, dz, knock = 1.2, crit = false) {
    if (!this.alive || !this.hittable) return;
    const K = this.K;
    if (this.kind === 'mother') { if (this.phase === 1) dmg = Math.max(1, Math.round(dmg * 0.25)); }
    this.hp -= dmg; this.flash = 0.13; this.showT = 3.5; this.sys.hero.hooks.damageNumber(this.x, K.num + this.y, this.z, dmg, crit);
    Sound.mon(this.hp <= 0 ? 'die' : 'hit', this.kind, this.x, this.z, crit);
    if (!K.noKnock && this.hp > 0) { const l = Math.hypot(dx, dz) || 1; this.knx = (dx / l) * knock * 3.4; this.knz = (dz / l) * knock * 3.4; this.kn = 0.2; this.stun = K.big ? 0.12 : 0.28; }
    this.anger = 4;
    if (this.kind === 'crow' && this.state === 'peck') { this.state = 'out'; this.t = 0; }
    if (this.hp <= 0) this.die();
  }
  ashPuff(big) {
    const h = this.sys.hero, n = big ? 80 : 26, y = (this.K.sac ? 1.3 : 0.7) + this.y;
    h.burst(this.x, y, this.z, n, [0.84, 0.82, 0.76, 1], [0.5, 0.48, 0.45, 0], big ? 6.5 : 3.6, 1.2);
    for (let k = 0; k < (big ? 26 : 9); k++) h.dust.emit({ x: this.x + rand(-0.5, 0.5), y: y - 0.3 + rand(0, 0.8), z: this.z + rand(-0.4, 0.4), vx: rand(-1, 1), vy: rand(0.4, 1.4), vz: rand(-1, 1), life: rand(0.8, 1.5), s0: 0.35, s1: big ? 1.7 : 1.0, c0: [0.62, 0.6, 0.56, 0.6], c1: [0.55, 0.53, 0.5, 0] });
  }
  die() {
    this.alive = false; this.hittable = false; this.dying = 0.01; this.bar.style.display = 'none';
    const K = this.K;
    if (this.sac) { // bọc trứng nổ ra nước nhầy xanh
      const h = this.sys.hero;
      h.burst(this.x, 1.3 + this.y, this.z, 40, [0.75, 0.95, 0.4, 1], [0.3, 0.5, 0.1, 0], 5, 3);
      h.ring(this.x, this.z, 3.2, 0xb8e060, 0.4); this.sys.hooks.shake && this.sys.hooks.shake(0.14);
    } else this.ashPuff(!!K.boss || !!K.big);
    if (this.sys.hooks.kill) this.sys.hooks.kill(this);
    if (this.kind === 'mother') for (const s of this.sacs) if (s.alive) s.hp = 0, s.die();
  }
  remove() {
    if (this.gone) return; this.gone = true; this.bar.remove(); this.clearTele();
    this.sys.scene.remove(this.mesh); this.sys.scene.remove(this.shadow); this.mesh.geometry.dispose(); this.mat.dispose(); this.tex.dispose(); if (this.ftex) this.ftex.dispose();
  }

  // ---- di chuyển (trượt dọc vật cản; quạ bay thì bỏ qua va chạm)
  stepBy(dx, dz) {
    const K = this.K;
    if (K.fly) { this.x += dx; this.z += dz; return; }
    const w = this.world, r = K.r * (K.boss ? 0.55 : 0.8), nx = this.x + dx, nz = this.z + dz;
    if (!w.blocked(nx, nz, r, true) && w.climbOk(this.x, this.z, nx, nz)) { this.x = nx; this.z = nz; return; }
    if (!w.blocked(nx, this.z, r, true)) { this.x = nx; return; }
    if (!w.blocked(this.x, nz, r, true)) this.z = nz;
  }
  go(dx, dz, sp, dt, noMove) { // (dx,dz): hướng chuẩn hoá
    let vx = noMove ? 0 : dx * sp, vz = noMove ? 0 : dz * sp;
    if (this.K.zig) { const a = Math.sin(this.age * 6 + this.o.ph) * 0.55, c = Math.cos(a), s = Math.sin(a); const rx = vx * c - vz * s; vz = vx * s + vz * c; vx = rx; }
    if (!this.K.fly) for (const o of this.sys.list) {
      if (o === this || !o.alive || o.K.fly || o.sac) continue;
      const ex = this.x - o.x, ez = this.z - o.z, d2 = ex * ex + ez * ez, rr = (this.K.r + o.K.r) * 1.05;
      if (d2 < rr * rr && d2 > 1e-4) { const d = Math.sqrt(d2), k = (rr - d) / rr; vx += (ex / d) * k * 2.4; vz += (ez / d) * k * 2.4; }
    }
    if (this.kn > 0) { this.kn -= dt; vx += this.knx * (this.kn / 0.2); vz += this.knz * (this.kn / 0.2); }
    this.stepBy(vx * dt, vz * dt);
    if (Math.abs(dx) > 0.12 && !noMove) this.flip = dx < 0 ? -1 : 1;
  }
  free(dt) { this.go(0, 0, 0, dt, true); }   // đứng yên nhưng vẫn chịu đẩy lùi và đẩy nhau

  // ---- AI từng loài
  crawl(dt) { // Sâu Mục, Chuột Tro, sâu con
    const K = this.K, h = this.sys.hero, farm = this.sys.farm;
    const dxh = h.pos.x - this.x, dzh = h.pos.z - this.z, dh = Math.hypot(dxh, dzh) || 1e-3;
    this.atk -= dt; this.anger -= dt;
    const worm = this.kind === 'worm';
    const walkFrame = () => this.setFrame(worm ? 'crawl' + (Math.floor(this.age * 6) % 4) : 'run' + (Math.floor(this.age * 12) % 2));
    if (this.stun > 0) { this.stun -= dt; this.free(dt); return; }
    if (this.state === 'windup') {
      this.setFrame(worm ? 'rear' : 'run1'); this.t -= dt; this.free(dt);
      if (this.t <= 0) {
        if (!h.dead && dh < K.reach + 0.45) { if (h.damage(K.dmg, dxh / dh, dzh / dh)) Sound.mon('bite', this.kind, this.x, this.z); }
        this.state = 'move'; this.atk = K.atkCd;
      }
      return;
    }
    const hunt = !h.dead && (dh < K.aggro || this.anger > 0 || !farm || !farm.anyLive());
    if (hunt) {
      if (dh < K.reach && this.atk <= 0) { this.state = 'windup'; this.t = K.wind; this.flip = dxh < 0 ? -1 : 1; Sound.mon('call', this.kind, this.x, this.z); return; }
      this.state = 'move'; this.go(dxh / dh, dzh / dh, K.spd, dt, dh < K.reach * 0.75); walkFrame(); return;
    }
    if (!this.plot || !farm.liveAt(this.plot)) this.plot = farm.pickTarget(this.x, this.z);
    if (!this.plot) { this.state = 'move'; this.go(1, 0, K.spd * 0.5, dt); walkFrame(); return; }
    const dx = this.plot.x - this.x, dz = this.plot.z - this.z, d = Math.hypot(dx, dz) || 1e-3;
    if (d > 0.55) { this.state = 'move'; this.go(dx / d, dz / d, K.spd, dt); walkFrame(); }
    else {
      this.state = 'gnaw'; this.free(dt); this.setFrame('gnaw' + (Math.floor(this.age * 5) % 2));
      this.gt -= dt; if (this.gt <= 0) { this.gt = K.gnawEvery; farm.damage(this.plot.i, K.plotDmg, this.x, this.z); Sound.mon('gnaw', this.kind, this.x, this.z); }
    }
  }

  fly(dt) { // Quạ Tro: bay tới thửa ruộng, đáp xuống mổ, bay đi
    const K = this.K, farm = this.sys.farm; this.t -= dt;
    const bob = Math.sin(this.age * 5) * 0.12;
    if (this.state === 'in') {
      if (!this.plot || !farm.liveAt(this.plot)) this.plot = farm.pickTarget(this.x, this.z);
      if (!this.plot) { this.state = 'out'; return; }
      const dx = this.plot.x - this.x, dz = this.plot.z - this.z, d = Math.hypot(dx, dz) || 1e-3;
      this.y += (K.fly + bob - this.y) * Math.min(1, dt * 3); this.go(dx / d, dz / d, K.spd, dt); this.setFrame(Math.floor(this.age * 9) % 2 ? 'fly1' : 'fly0');
      if (d < 0.5) { this.state = 'land'; this.t = 0.8; }
    } else if (this.state === 'land') {
      this.y = Math.max(0, this.y - (K.fly / 0.8) * dt); this.setFrame('dive');
      if (this.y <= 0.02) { this.y = 0; this.state = 'peck'; this.t = 3.6; this.gt = 0.4; this.hittable = true; Sound.mon('call', 'crow', this.x, this.z); }
    } else if (this.state === 'peck') {
      this.setFrame(Math.floor(this.age * 3.4) % 2 ? 'peck' : 'stand'); this.hittable = true;
      this.gt -= dt; if (this.gt <= 0) { this.gt = K.gnawEvery; if (this.plot && farm.liveAt(this.plot)) farm.damage(this.plot.i, K.plotDmg, this.x, this.z); else this.t = 0; }
      if (this.t <= 0) this.state = 'out';
    } else { // out: bay đi theo hướng bắc
      this.hittable = this.y < 0.5 && this.t > -0.5;
      this.y = Math.min(K.fly + 0.4, this.y + dt * 3.4); if (this.y > 0.6) this.hittable = false;
      this.go(0.25, -1, K.spd * 1.2, dt); this.setFrame(Math.floor(this.age * 11) % 2 ? 'fly1' : 'fly0');
      if (this.z < PLAY.zmin - 5) { this.alive = false; this.dead = 1; this.bar.style.display = 'none'; }
    }
    if (this.state !== 'peck' && this.state !== 'land') this.hittable = false;
  }

  // Cáo Đuôi Lửa: chạy ngang ruộng để lại lửa, dừng thở, vồ Aric, thở hổn hển (lúc ấy dễ đánh)
  fox(dt) {
    const K = this.K, h = this.sys.hero, farm = this.sys.farm;
    const dxh = h.pos.x - this.x, dzh = h.pos.z - this.z, dh = Math.hypot(dxh, dzh) || 1e-3;
    this.ft -= dt; this.anger -= dt;
    const run = () => this.setFrame('run' + (Math.floor(this.age * 11) % 2));
    if (this.flame) {
      const on = this.fstate === 'dash' || this.fstate === 'enter' || this.fstate === 'lunge';
      this.flame.visible = true; this.flame.scale.setScalar(on ? 1 : 0.55);
      this.ftex.offset.set((Math.floor(this.age * 10) % 3) / 3, 0); this.flame.rotation.z = 0.5 + Math.sin(this.age * 14) * 0.12;
    }
    if (this.stun > 0 && this.fstate !== 'lunge') { this.stun -= dt; this.free(dt); return; }
    switch (this.fstate) {
      case 'enter': { // chạy từ rìa phía đông vào thửa ruộng
        if (!this.plot || !farm.liveAt(this.plot)) this.plot = farm.pickTarget(this.x, this.z);
        if (!this.plot) { this.fstate = 'pause'; this.ft = 1; break; }
        const dx = this.plot.x - this.x, dz = this.plot.z - this.z, d = Math.hypot(dx, dz) || 1e-3;
        this.go(dx / d, dz / d, K.spd, dt); run(); this.igniteTrail(dt);
        if (d < 0.8) { this.fstate = 'pause'; this.ft = 1.0; Sound.mon('call', 'fox', this.x, this.z); }
        break;
      }
      case 'dash': {
        if (!this.plot) this.plot = farm.pickTarget(this.x, this.z, 'fox');
        if (!this.plot) { this.fstate = 'pause'; this.ft = 1; break; }
        const dx = this.plot.x - this.x, dz = this.plot.z - this.z, d = Math.hypot(dx, dz) || 1e-3;
        this.go(dx / d, dz / d, K.spd, dt); run(); this.igniteTrail(dt);
        if (d < 0.8 || this.ft <= 0) { this.fstate = 'pause'; this.ft = 0.95; this.plot = null; }
        break;
      }
      case 'pause': { // đứng nhìn quanh: đây là lúc dễ đánh
        this.setFrame(this.ft > 0.4 ? 'alert' : 'stand'); this.free(dt);
        if (this.ft <= 0) {
          if (!h.dead && (dh < 6 || this.anger > 0)) { this.fstate = 'tele'; this.ft = 0.55; this.lungeDir = { x: dxh / dh, z: dzh / dh }; this.flip = dxh < 0 ? -1 : 1; Sound.mon('call', 'fox', this.x, this.z, true); }
          else { this.plot = farm.pickTarget(this.x, this.z, 'fox'); this.fstate = 'dash'; this.ft = 3.4; }
        }
        break;
      }
      case 'tele': { // báo hiệu trước khi vồ
        this.setFrame('alert'); this.free(dt); this.base.setRGB(1.35, 0.7, 0.55);
        const l = this.lungeDir; if (l && this.ft > 0.15) { const nx = dxh / dh, nz = dzh / dh; l.x += (nx - l.x) * 0.2; l.z += (nz - l.z) * 0.2; }
        if (this.ft <= 0) { this.fstate = 'lunge'; this.ft = 0.5; this.hitDone = false; Sound.mon('lunge', 'fox', this.x, this.z); }
        break;
      }
      case 'lunge': {
        const l = this.lungeDir; this.base.setRGB(1.12, 0.8, 0.66); this.go(l.x, l.z, 8.4, dt); run(); this.flip = l.x < 0 ? -1 : 1;
        if (!this.hitDone && !h.dead && dh < K.reach + 0.3) { this.hitDone = true; if (h.damage(K.dmg, l.x, l.z)) Sound.mon('bite', 'fox', this.x, this.z); }
        if (this.ft <= 0) { this.fstate = 'tired'; this.ft = 1.5; this.stun = 0; }
        break;
      }
      case 'tired': { // thở hổn hển
        this.setFrame('sit'); this.free(dt);
        if (this.ft <= 0) { this.plot = farm.pickTarget(this.x, this.z, 'fox'); this.fstate = 'dash'; this.ft = 3.4; }
        break;
      }
      default: this.fstate = 'pause'; this.ft = 0.5;
    }
  }
  igniteTrail(dt) {
    this.fires -= dt;
    if (this.fires <= 0) { this.fires = 0.2; this.sys.farm.ignite(this.x - this.flip * 0.5, this.z); }
    this.sys.hero.sparks.emit({ x: this.x - this.flip * 1.0, y: 0.6, z: this.z, vx: -this.flip * rand(0.2, 1.2), vy: rand(0.3, 1.2), vz: rand(-0.4, 0.4), life: rand(0.3, 0.6), s0: 0.28, s1: 0, c0: [1, 0.8, 0.3, 1], c1: [1, 0.25, 0.05, 0], drag: 1 });
  }

  // Mẹ Sâu Mục: trồi lên, vỗ xuống (báo hiệu bằng vòng đỏ), đẻ sâu con; phá hai bọc trứng trên lưng thì nổi điên
  mother(dt) {
    const K = this.K, h = this.sys.hero, sys = this.sys;
    const dxh = h.pos.x - this.x, dzh = h.pos.z - this.z, dh = Math.hypot(dxh, dzh) || 1e-3;
    this.mt -= dt;
    if (this.mstate === 'rise') {
      this.grow = clamp(1 - this.mt / 2.0, 0, 1); this.hittable = false; this.setFrame('crawl0');
      if (Math.random() < dt * 30) h_dust(h, this.x + rand(-2, 2), this.z + rand(-0.8, 0.8));
      if (this.mt <= 0) { this.grow = 1; this.mstate = 'move'; this.hittable = true; this.sacs.forEach((s) => (s.hittable = true)); sys.hooks.shake && sys.hooks.shake(0.3); this.slamT = 3.5; }
      return;
    }
    const enraged = this.phase === 2;
    if (this.phase === 1 && this.sacs.every((s) => !s.alive)) { // vỡ hai bọc trứng
      this.phase = 2; this.mstate = 'roar'; this.mt = 1.3; this.slamT = 2; sys.hooks.shake && sys.hooks.shake(0.45); sys.hooks.flash && sys.hooks.flash(0.2); Sound.mon('roar', 'mother', this.x, this.z);
      sys.hooks.say && sys.hooks.say('Mẹ Sâu Mục gào lên — nó nổi điên rồi!');
    }
    this.slamT -= dt;
    if (this.mstate === 'roar') { this.setFrame('rear'); this.base.setRGB(1.3, 0.85, 0.75); if (this.mt <= 0) this.mstate = 'move'; return; }
    if (this.mstate === 'tele') { // vỗ xuống: vòng đỏ ở chỗ Aric đứng lúc bắt đầu
      this.setFrame('rear'); this.free(dt);
      if (this.mt <= 0) {
        this.mstate = 'slam'; this.mt = 0.3; this.setFrame('slam');
        sys.hooks.shake && sys.hooks.shake(0.3); Sound.mon('slam', 'mother', this.slamAt.x, this.slamAt.z);
        h.ring(this.slamAt.x, this.slamAt.z, 4.2, 0xd8b070, 0.35);
        for (let k = 0; k < 16; k++) h_dust(h, this.slamAt.x + rand(-1.5, 1.5), this.slamAt.z + rand(-1.5, 1.5));
        if (!h.dead && Math.hypot(h.pos.x - this.slamAt.x, h.pos.z - this.slamAt.z) < 2.1) h.damage(18, h.pos.x - this.slamAt.x, h.pos.z - this.slamAt.z);
        this.combo--; this.clearTele();
      } else if (this.teleM) { this.teleM.material.opacity = 0.45 + 0.4 * Math.sin(this.age * 18); this.teleM.scale.setScalar(4.2 - 0.6 * (1 - this.mt / 1.1)); }
      return;
    }
    if (this.mstate === 'slam') { this.free(dt); if (this.mt <= 0) { this.mstate = 'move'; this.slamT = this.combo > 0 ? 0.25 : (enraged ? 3.0 : 4.6); } return; }
    // di chuyển chậm về phía Aric (không đi quá xa thửa lúa nước)
    const sp = K.spd * (enraged ? 1.5 : 1);
    this.go(dxh / dh, dzh / dh, sp, dt, dh < 2.3); this.setFrame('crawl' + (Math.floor(this.age * (enraged ? 6 : 4)) % 4));
    if (this.o.leash) { const L = this.o.leash; this.x = clamp(this.x, L[0], L[1]); this.z = clamp(this.z, L[2], L[3]); }
    if (this.slamT <= 0 && dh < 7) {
      this.mstate = 'tele'; this.mt = enraged ? 0.85 : 1.1; this.slamAt = { x: h.pos.x, z: h.pos.z }; if (this.combo <= 0) this.combo = enraged ? 2 : 1;
      this.teleM = h.flat(h.t.ring, 4.2, 0xff4a22, 0.6, 0.09); this.teleM.position.set(this.slamAt.x, groundY(this.slamAt.x, this.slamAt.z) + 0.09, this.slamAt.z); sys.scene.add(this.teleM);
      Sound.mon('windup', 'mother', this.x, this.z);
    }
    if (!enraged) {
      this.babyT -= dt;
      if (this.babyT <= 0) { this.babyT = 7; if (sys.countKind('worm') < 5) { const a = rand(0, 6.28); sys.spawn('worm', this.x + Math.cos(a) * 2.2, this.z + Math.sin(a) * 2.0, { baby: true }); Sound.mon('spawn', 'mother', this.x, this.z); } }
    }
  }
  clearTele() { if (this.teleM) { this.sys.hero.dispose(this.teleM); this.teleM = null; } }
  sacUpdate(dt) { // bọc trứng bám trên lưng Mẹ Sâu Mục
    const P = this.o.parent; if (!P || !P.alive) return;
    const sx = P.flip, bobY = 0.07 * Math.sin(this.age * 3 + this.o.idx);
    this.x = P.x + sx * this.o.ox; this.z = P.z + this.o.oz; this.y = 1.45 + this.o.oy + bobY;
    this.setFrame(Math.floor(this.age * 2.4 + this.o.idx) % 2 ? 'sac1' : 'sac0'); this.flip = sx; this.grow = P.grow;
    this.hittable = P.mstate !== 'rise';
  }

  update(dt) {
    if (this.dead) return;
    this.age += dt;
    if (this.dying) { // tan thành tro: co lại rồi biến mất
      this.dying += dt; const k = clamp(this.dying / 0.45, 0, 1); this.mesh.scale.set(this.flip * (1 - k * 0.5), 1 - k, 1); this.mesh.position.y = groundY(this.x, this.z) + this.y;
      this.shadow.visible = false; this.mesh.visible = k < 1; if (this.dying > 0.5) this.dead = 1;
      return;
    }
    if (this.state === 'spawn') { // trồi ra khỏi bóng tối
      this.grow = clamp(this.grow + dt * 2.2, 0, 1); this.setFrame(this.kind === 'worm' ? 'crawl0' : 'run0');
      if (Math.random() < dt * 14) h_dust(this.sys.hero, this.x + rand(-0.4, 0.4), this.z + rand(-0.2, 0.2), true);
      if (this.grow >= 1) { this.state = 'move'; this.hittable = true; }
    } else {
      if (this.grow < 1 && !this.K.boss) this.grow = clamp(this.grow + dt * 3, 0, 1);
      if (this.sac) this.sacUpdate(dt);
      else if (this.K.fly) this.fly(dt);
      else if (this.kind === 'fox') { this.hittable = true; this.fox(dt); }
      else if (this.kind === 'mother') this.mother(dt);
      else this.crawl(dt);
    }
    // nháy trắng khi trúng đòn
    if (this.flash > 0) { this.flash -= dt; const f = 1 + 1.4 * clamp(this.flash / 0.13, 0, 1); this.mat.color.setRGB(this.base.r * f, this.base.g * f, this.base.b * f); }
    else if (this.mat.color.r !== this.base.r || this.mat.color.g !== this.base.g) this.mat.color.copy(this.base);
    this.x = clamp(this.x, PLAY.xmin + 0.3, PLAY.xmax - 0.1); this.z = clamp(this.z, PLAY.zmin - (this.K.fly ? 6 : -0.3), PLAY.zmax - 0.3);
    this.place();
    this.showT = Math.max(0, this.showT - dt);
    const show = this.alive && !this.K.boss && (this.showT > 0 || this.hp < this.max) && this.mesh.visible;
    if (show) {
      const p = this.sys.hooks.project(this.x, this.K.bar + this.y, this.z);
      this.bar.style.display = 'block'; this.bar.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; this.fill.style.width = (Math.max(0, this.hp) / this.max) * 100 + '%';
      this.bar.style.opacity = this.showT > 0 ? 1 : 0.55;
    } else this.bar.style.display = 'none';
  }
}
function h_dust(h, x, z, dark) {
  h.dust.emit({ x, y: 0.15, z, vx: rand(-0.8, 0.8), vy: rand(0.4, 1.2), vz: rand(-0.6, 0.6), life: rand(0.5, 0.9), s0: 0.3, s1: 0.9, c0: dark ? [0.25, 0.22, 0.2, 0.7] : [0.55, 0.45, 0.32, 0.7], c1: dark ? [0.3, 0.27, 0.25, 0] : [0.55, 0.45, 0.32, 0] });
}

export class Monsters {
  constructor(scene, world, hero, hooks = {}) {
    this.scene = scene; this.world = world; this.hero = hero; this.hooks = hooks; this.farm = null;
    this.list = []; this.targets = []; hero.extraTargets = this.targets;
  }
  // vị trí trống gần (x, z) cho quái bò
  freeSpot(x, z, r = 0.45) {
    for (let i = 0; i < 24; i++) { const a = rand(0, 6.28), d = i ? rand(0.3, 0.6) * i : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!this.world.blocked(px, pz, r, true)) return [px, pz]; }
    return [x, z];
  }
  spawn(kind, x, z, o = {}) {
    if (!KINDS[kind].fly && !o.exact) [x, z] = this.freeSpot(x, z, KINDS[kind].r);
    const m = new Mon(this, kind, x, z, { ph: rand(0, 6), ...o });
    if (kind === 'mother') { // hai bọc trứng
      [[-0.9, -0.05, 0.0], [0.55, 0.15, 0.15]].forEach(([ox, oz, oy], idx) => { const s = new Mon(this, 'sac', x, z, { parent: m, ox, oz, oy, idx, exact: true }); s.grow = 1; m.sacs.push(s); this.list.push(s); this.targets.push(s); });
    }
    this.list.push(m); this.targets.push(m); return m;
  }
  countKind(kind) { let n = 0; for (const m of this.list) if (m.alive && m.kind === kind) n++; return n; }
  // số quái còn sống (không tính bọc trứng)
  count() { let n = 0; for (const m of this.list) if (m.alive && !m.sac) n++; return n; }
  get boss() { return this.list.find((m) => m.kind === 'mother' && m.alive) || null; }
  // quái bỏ chạy khi trời tối hẳn
  retreat() { for (const m of this.list) if (m.alive && !m.K.boss && !m.sac) { m.alive = false; m.hittable = false; m.dying = 0.01; m.bar.style.display = 'none'; } }
  clear() { for (const m of this.list) m.remove(); this.list.length = 0; this.targets.length = 0; }
  update(dt) {
    for (const m of this.list) m.update(dt);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      if (m.dead) { m.remove(); this.list.splice(i, 1); const j = this.targets.indexOf(m); if (j >= 0) this.targets.splice(j, 1); }
    }
    const b = this.boss;
    if (this.hooks.bossBar) {
      if (b) { const sacMax = b.sacs.reduce((a, s) => a + s.max, 0), sacNow = b.sacs.reduce((a, s) => a + Math.max(0, s.hp), 0); this.hooks.bossBar(b.K.name, b.hp / b.max, b.phase === 1 ? sacNow / sacMax : null); }
      else this.hooks.bossBar(null);
    }
  }
}
