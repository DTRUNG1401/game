/* Kẻ địch. Giai đoạn 1 chỉ có hình nộm; Bóng Thú sẽ dùng cùng giao diện (x, z, r, alive, hit). */
import * as V from './visuals.js';
import * as THREE from '../lib/three.module.min.js';
import { ENEMIES } from './data/enemies.js';
import { RIGS } from './monster3d.js';
import { T } from './data/text.js';

export class Dummy {
  constructor(ctx, typeId, x, z) {
    const def = ENEMIES[typeId]; this.ctx = ctx; this.def = def;
    this.hx = x; this.hz = z; this.x = x; this.z = z; this.r = def.radius; this.max = def.hp; this.hp = def.hp; this.alive = true;
    this.ox = 0; this.oz = 0; this.ovx = 0; this.ovz = 0; this.flashT = 0; this.respawn = 0; this.showT = 0; this.spawnK = 1;
    this.collider = { x, z, r: def.radius, enemy: true }; ctx.arena.solids.push(this.collider);
    // Hình nộm 3D dựng từ khối cơ bản (viền đen kiểu hoạt hình)
    this.root = new THREE.Group(); this.mats = [];
    const outline = new THREE.MeshBasicMaterial({ color: 0x1a1220, side: THREE.BackSide });
    const part = (geo, color, x, y, z, rx = 0) => {
      const mat = new THREE.MeshLambertMaterial({ color, emissive: 0x000000 }); this.mats.push(mat);
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; m.receiveShadow = true;
      const ol = new THREE.Mesh(geo, outline); ol.scale.setScalar(1.1); m.add(ol); this.root.add(m); return m;
    };
    part(new THREE.CylinderGeometry(0.6, 0.66, 0.14, 18), 0x5a4a38, 0, 0.07, 0);                 // đế
    part(new THREE.CylinderGeometry(0.09, 0.1, 1.9, 10), 0x7a5a34, 0, 1.05, 0);                  // cọc
    part(new THREE.BoxGeometry(1.4, 0.13, 0.13), 0x7a5a34, 0, 1.35, 0);                           // tay ngang
    part(new THREE.CylinderGeometry(0.2, 0.25, 0.7, 12), 0xc9a86a, 0, 0.85, 0);                  // bó rơm
    [[0.52, 0x6b4a2b], [0.43, 0xefe2c0], [0.33, 0xc94a3a], [0.21, 0xefe2c0], [0.1, 0xc94a3a]].forEach(([r, col], i) =>   // bia tròn hướng về camera
      part(new THREE.CylinderGeometry(r, r, 0.06, 20), col, 0, 1.95, 0.05 + i * 0.025, Math.PI / 2));
    ctx.scene.add(this.root);
    this.bar = document.createElement('div'); this.bar.className = 'hpbar'; this.bar.innerHTML = '<i></i>';
    document.getElementById('fx-layer').appendChild(this.bar); this.fill = this.bar.firstChild;
    this.place();
  }
  place() { this.x = this.hx + this.ox; this.z = this.hz + this.oz; this.root.position.set(this.x, 0, this.z); this.collider.x = this.hx; this.collider.z = this.hz; }
  // o: { dx, dz, knock, crit }
  hit(dmg, o = {}) {
    if (!this.alive) return;
    this.hp -= dmg; this.flashT = 0.12; this.showT = 3;
    const k = o.knock || 0.4; this.ovx += (o.dx || 0) * k * 5; this.ovz += (o.dz || 0) * k * 5;
    this.ctx.hooks.number(this.x, this.z, dmg, !!o.crit, false, 2.6);
    this.ctx.particles.burst(this.x, this.z, 8, 3.5, { size: 0.18, life: 0.4 });
    if (this.hp <= 0) {
      this.alive = false; this.respawn = this.def.respawn; this.root.visible = false; this.collider.r = 0; this.bar.style.display = 'none';
      this.ctx.particles.burst(this.x, this.z, 40, 6, { size: 0.3, life: 1 });
      this.ctx.hooks.toast(T.dummyDown);
    }
  }
  update(dt) {
    if (!this.alive) {
      this.respawn -= dt;
      if (this.respawn <= 0) { this.alive = true; this.hp = this.max; this.root.visible = true; this.collider.r = this.r; this.spawnK = 0; this.ox = this.oz = this.ovx = this.ovz = 0; this.showT = 0; }
      return;
    }
    // lò xo kéo về chỗ cũ sau khi bị đẩy lùi
    this.ovx += (-this.ox * 40 - this.ovx * 6) * dt; this.ovz += (-this.oz * 40 - this.ovz * 6) * dt;
    this.ox += this.ovx * dt; this.oz += this.ovz * dt;
    if (this.spawnK < 1) this.spawnK = Math.min(1, this.spawnK + dt * 4);
    this.root.scale.setScalar(0.2 + 0.8 * this.spawnK);
    this.root.rotation.z = -this.ovx * 0.05; this.root.rotation.x = this.ovz * 0.05;
    this.place();
    if (this.flashT > 0) this.flashT -= dt;
    for (const m of this.mats) m.emissive.setScalar(this.flashT > 0 ? 1 : 0);
    this.showT = Math.max(0, this.showT - dt);
    if (this.hp < this.max || this.showT > 0) {
      const p = this.ctx.hooks.project(this.x, this.z, 3.0);
      this.bar.style.display = 'block'; this.bar.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      this.fill.style.width = (Math.max(0, this.hp) / this.max) * 100 + '%';
    } else this.bar.style.display = 'none';
  }
}

// ---------------------------------------------------------------- Quái có hoạt ảnh và AI
const rand = (a, b) => a + Math.random() * (b - a);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Monster {
  constructor(ctx, typeId, x, z) {
    const def = ENEMIES[typeId]; this.ctx = ctx; this.def = def; this.typeId = typeId; this.attacks = def.attacks || [def.attack]; this.atk = this.attacks[0]; this.floor = def.immortal ? 1 : 0;
    this.x = x; this.z = z; this.home = { x, z }; this.r = def.radius; this.max = def.hp; this.hp = def.hp; this.alive = true; this.boss = !!def.boss;
    this.face = { x: 0, z: 1 }; this.yaw = 0; this.ph = Math.random() * 6; this.state = 'idle'; this.t = 0; this.cd = 1; this.stun = 0; this.flashT = 0; this.hitU = 0;
    this.kx = 0; this.kz = 0; this.dead = 0; this.respawn = 0; this.showT = 0; this.spawnK = 0; this.moveK = 0; this.count = 0; this.hitDone = false;
    this.collider = { x, z, r: def.fly ? 0 : def.radius, enemy: true }; ctx.arena.solids.push(this.collider);
    this.rig = RIGS[def.rig](); ctx.scene.add(this.rig.root);
    this.bar = document.createElement('div'); this.bar.className = 'hpbar' + (this.boss ? ' boss' : ''); this.bar.innerHTML = '<i></i>' + (this.boss ? `<b>${def.name}</b>` : '');
    document.getElementById('fx-layer').appendChild(this.bar); this.fill = this.bar.querySelector('i');
    this.place();
  }
  place() { this.rig.root.position.set(this.x, 0, this.z); this.collider.x = this.x; this.collider.z = this.z; }
  hero() { return this.ctx.hero; }
  move(dx, dz) {
    const a = this.ctx.arena, r = this.def.fly ? 0.3 : this.r;
    if (!a.blocked(this.x + dx, this.z, r, false, this.collider)) this.x += dx;
    if (!a.blocked(this.x, this.z + dz, r, false, this.collider)) this.z += dz;
  }
  setFace(dx, dz) { const l = Math.hypot(dx, dz) || 1; this.face = { x: dx / l, z: dz / l }; }

  // o: { dx, dz, knock, crit }
  hit(dmg, o = {}) {
    if (!this.alive) return;
    if (this.shielded) { this.ctx.hooks.number(this.x, this.z, 0, false, false, this.r * 1.8 + 0.6); this.flashT = 0.05; return; }
    this.hp -= dmg; this.flashT = 0.12; this.showT = 4;
    this.ctx.hooks.number(this.x, this.z, dmg, !!o.crit, false, (this.def.fly || 0) + this.r * 1.8 + 0.6);
    this.ctx.particles.burst(this.x, this.z, 8, 3.5, { size: 0.18, life: 0.4 });
    if (this.hp <= this.floor && this.floor) { this.hp = this.floor; if (this.ctx.onImmortal) this.ctx.onImmortal(this); }
    if (this.hp <= 0) { this.die(); return; }
    const k = (o.knock || 0.4) * (1 - this.def.knockResist);
    if (!this.def.armor) { this.state = 'hit'; this.t = 0; this.stun = 0.3; this.cd = Math.max(this.cd, 0.6); this.hitDone = true; }
    this.kx += (o.dx || 0) * k * 5; this.kz += (o.dz || 0) * k * 5;
  }
  dispose() { this.ctx.scene.remove(this.rig.root); this.bar.remove(); const i = this.ctx.arena.solids.indexOf(this.collider); if (i >= 0) this.ctx.arena.solids.splice(i, 1); }
  die() {
    this.alive = false; this.state = 'dead'; this.dead = 0; this.collider.r = 0; this.bar.style.display = 'none';
    this.ctx.particles.burst(this.x, this.z, 24, 5, { size: 0.3, life: 0.9, c0: [0.7, 0.35, 1, 1], c1: [0.4, 0.1, 0.7, 0] });
    this.ctx.hooks.hitstop(this.boss ? 0.15 : 0.07); this.ctx.hooks.shake(this.boss ? 0.4 : 0.12);
    if (this.boss && !this.def.silentDeath) this.ctx.hooks.toast(`${this.def.name} đã tan thành khói!`, 2200);
  }
  smoke(dt, k) {   // tan thành khói: khói tím đen bốc lên từ thân quái
    const n = Math.round(60 * dt * (1 - k * 0.5)), h = (this.def.fly || 0.9) * 0.7;
    for (let i = 0; i < n; i++) this.ctx.smoke.emit({ x: this.x + rand(-this.r, this.r), z: this.z + rand(-this.r, this.r), y: h + rand(0, 1.2) * this.r, vx: rand(-0.4, 0.4), vz: rand(-0.4, 0.4), vy: rand(0.8, 2), life: rand(0.8, 1.4), s0: 0.5 * this.r + 0.3, s1: 1.6 * this.r + 0.8, c0: [0.28, 0.14, 0.4, 0.8], c1: [0.1, 0.05, 0.16, 0], drag: 0.8 });
    if (Math.random() < 0.6) this.ctx.particles.emit({ x: this.x + rand(-this.r, this.r), z: this.z + rand(-this.r, this.r), vx: rand(-0.5, 0.5), vz: rand(-0.5, 0.5), life: 0.7, s0: 0.2, s1: 0, c0: [0.8, 0.4, 1, 1], c1: [0.5, 0.1, 0.8, 0] });
  }

  startAttack() { this.atk = this.attacks[this.count % this.attacks.length]; this.state = 'attack'; this.t = 0; this.hitDone = false; this.count++; this.fx = this.atk.kind; this.cd = this.atk.cd * (this.def.rage && this.hp < this.max * 0.5 ? 0.7 : 1); }
  atkLength() { const a = this.atk; return a.windup + (a.strike || 0.2) + a.recover; }

  update(dt) {
    const h = this.hero(), rig = this.rig; const a = this.state === 'attack' ? this.atk : this.attacks[this.count % this.attacks.length];
    if (!this.alive) {
      if (this.state === 'dead') {
        this.dead += dt / 1.2; this.smoke(dt, this.dead); this.hitU = 0;
        rig.fade(Math.max(0, 1 - this.dead * this.dead)); this.upd(dt, 0);
        if (this.dead >= 1) { rig.root.visible = false; this.state = 'gone'; this.respawn = this.def.respawn; if (this.boss) this.remove = true; }
      } else if (this.state === 'gone' && !this.boss) {
        this.respawn -= dt;
        if (this.respawn <= 0) { this.alive = true; this.hp = this.max; this.x = this.home.x; this.z = this.home.z; this.state = 'idle'; this.spawnK = 0; this.dead = 0; this.collider.r = this.def.fly ? 0 : this.r; rig.fade(1); rig.root.visible = true; this.showT = 0; }
      }
      return;
    }
    // đẩy lùi
    if (Math.hypot(this.kx, this.kz) > 0.05) { this.move(this.kx * dt, this.kz * dt); const d = Math.exp(-dt * 9); this.kx *= d; this.kz *= d; }
    if (this.spawnK < 1) this.spawnK = Math.min(1, this.spawnK + dt * 2.5);
    this.cd -= dt; this.flashT -= dt;
    const dx = h.pos.x - this.x, dz = h.pos.z - this.z, dist = Math.hypot(dx, dz), heroOk = h.hp > 0;
    let moving = 0;
    if (this.state === 'hit') { this.stun -= dt; this.hitU = Math.max(0, this.stun / 0.3); if (this.stun <= 0) { this.state = 'idle'; this.hitU = 0; } }
    else if (this.state === 'attack') this.doAttack(dt, dx, dz, dist);
    else if (heroOk && dist < this.def.aggro) {
      this.setFace(dx, dz);
      const sp = this.def.speed;
      if (this.def.stand) { this.state = 'idle'; if (this.cd <= 0 && dist < a.range) this.startAttack(); }
      else if (a.kind === 'shoot' && a.keep) {              // dơi: bay lượn giữ khoảng cách, bắn từ xa
        const [lo, hi] = a.keep, tang = Math.sin(performance.now() / 1400 + this.ph);
        let f = dist > hi ? 1 : dist < lo ? -1 : 0;
        this.move((dx / dist * f + (-dz / dist) * tang * 0.8) * sp * dt, (dz / dist * f + (dx / dist) * tang * 0.8) * sp * dt); moving = Math.abs(f) + 0.5;
        if (this.cd <= 0 && dist < a.range) this.startAttack();
      } else if (dist > a.range * 0.85) { this.move((dx / dist) * sp * dt, (dz / dist) * sp * dt); moving = 1; this.state = 'walk'; }
      else if (this.cd <= 0) this.startAttack();
      else this.state = 'idle';
    } else this.state = 'idle';
    if (this.state === 'walk' && !moving) this.state = 'idle';
    this.upd(dt, moving);
    // thanh máu
    this.showT = Math.max(0, this.showT - dt);
    if (this.hp < this.max || this.showT > 0) {
      const p = this.ctx.hooks.project(this.x, this.z, (this.def.fly || 0) + this.r * 2 + 1.2);
      this.bar.style.display = 'block'; this.bar.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; this.fill.style.width = (Math.max(0, this.hp) / this.max) * 100 + '%';
    } else this.bar.style.display = 'none';
  }

  doAttack(dt, dx, dz, dist) {
    const a = this.atk, h = this.hero(); this.t += dt;
    const W = a.windup, S = a.strike || 0.2, tot = W + S + a.recover;
    if (this.t < W && a.kind !== 'shoot') this.setFace(dx, dz);            // đang gồng: vẫn xoay theo Trung
    if (a.kind === 'shoot' && this.t < W) this.setFace(dx, dz);
    const striking = this.t >= W && this.t < W + S;
    const heroIn = (rad) => h.hp > 0 && Math.hypot(h.pos.x - this.x, h.pos.z - this.z) < rad + 0.38;
    const leap = (this.typeId === 'wolf') || (this.boss && a.leap && this.count % 3 === 0);
    if (a.kind === 'pounce' || (a.kind === 'swipe' && leap)) {
      if (striking) {                                        // bật người ra trước
        const l = (a.leap || 3) / S * dt; this.move(this.face.x * l, this.face.z * l);
        if (!this.hitDone && heroIn(this.r + 0.5)) { this.hitDone = true; if (h.hurt(a.damage)) this.hit_fx(h); }
      }
    } else if (a.kind === 'swipe') {
      if (!this.hitDone && this.t >= W) {
        this.hitDone = true; const to = Math.atan2(h.pos.x - this.x, h.pos.z - this.z), ang = Math.abs(wrapA(to - Math.atan2(this.face.x, this.face.z)));
        this.ctx.particles.burst(this.x + this.face.x * 2, this.z + this.face.z * 2, 16, 6, { size: 0.3, c0: [0.8, 0.4, 1, 1], c1: [0.4, 0.1, 0.7, 0] });
        this.ctx.hooks.shake(0.1);
        if (heroIn(a.range) && ang < (a.arcDeg * Math.PI) / 360) { if (h.hurt(a.damage)) this.hit_fx(h); }
      }
    } else if (a.kind === 'slam') {
      if (!this.hitDone && this.t >= W) {
        this.hitDone = true; const cx = this.x + this.face.x * 1.7, cz = this.z + this.face.z * 1.7;
        this.ctx.slam(cx, cz, a.radius);
        if (h.hp > 0 && Math.hypot(h.pos.x - cx, h.pos.z - cz) < a.radius + 0.38) { if (h.hurt(a.damage)) this.hit_fx(h); }
      }
    } else if (a.kind === 'shoot') {
      if (!this.hitDone && this.t >= W) {
        this.hitDone = true; const sx = this.x + this.face.x * 0.8, sz = this.z + this.face.z * 0.8, tx = h.pos.x - sx, tz = h.pos.z - sz, l = Math.hypot(tx, tz) || 1;
        const n = a.fan || 1, base = Math.atan2(tz, tx);
        for (let i = 0; i < n; i++) { const an = base + (n > 1 ? (i - (n - 1) / 2) * (a.fanDeg || 18) * Math.PI / 180 : 0); this.ctx.shoot(sx, (this.def.fly || 1.4), sz, Math.cos(an), Math.sin(an), a.projSpeed, a.damage); }
      }
    }
    if (this.t >= tot) { this.state = 'idle'; this.t = 0; }
  }
  hit_fx(h) { this.ctx.hooks.shake(0.18); this.ctx.hooks.hitstop(0.05); const dx = h.pos.x - this.x, dz = h.pos.z - this.z, l = Math.hypot(dx, dz) || 1; h.tryMove((dx / l) * 0.6, (dz / l) * 0.6); }

  upd(dt, moving) {
    const rig = this.rig;
    this.moveK += ((moving ? 1 : 0) - this.moveK) * Math.min(1, dt * 8);
    this.ph += dt * (this.def.speed * 2.6) * (moving ? 1 : 0);
    const want = Math.atan2(this.face.x, this.face.z); this.yaw += wrapA(want - this.yaw) * (1 - Math.exp(-dt * 12));
    this.place(); rig.root.rotation.y = this.yaw;
    const a = this.atk, tot = this.atkLength(), st = this.state === 'attack' ? 'attack' : this.state === 'hit' ? 'hit' : this.state === 'dead' ? 'dead' : this.moveK > 0.2 ? 'walk' : 'idle';
    const s = { dt, time: performance.now() / 1000, ph: this.ph, move: this.moveK, state: st, kind: this.atk.kind, u: st === 'attack' ? Math.min(1, this.t / tot) : 0, hit: this.hitU, dead: Math.min(1, this.dead) };
    if (st === 'attack') {   // đổi thời gian thật (gồng/ra đòn/thu về) sang các mốc của hoạt ảnh trong rig
      const [k1, k2] = a.keys || [0.4, 0.6], W = a.windup, S = a.strike || 0.2, t = this.t;
      s.u = t < W ? (t / W) * k1 : t < W + S ? k1 + ((t - W) / S) * (k2 - k1) : Math.min(1, k2 + ((t - W - S) / a.recover) * (1 - k2));
    }
    rig.update(s); rig.setFlash(this.flashT > 0);
    const k = this.alive ? 0.3 + 0.7 * this.spawnK : 1; rig.root.scale.setScalar(k);
  }
}

export function spawnEnemy(ctx, e) { return e.type === 'dummy' ? new Dummy(ctx, e.type, e.x, e.z) : new Monster(ctx, e.type, e.x, e.z); }

// Đạn của quái (cầu tối của Dơi Bóng)
export class EnemyShots {
  constructor(ctx) { this.ctx = ctx; this.list = []; }
  fire(x, y, z, dx, dz, speed, damage) {
    const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1a0828 }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.glowTex(), color: 0xc02a70, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95 })); halo.scale.setScalar(1.3);
    g.add(core, halo); g.position.set(x, y, z); this.ctx.scene.add(g); this.list.push({ g, x, y, z, dx, dz, speed, damage, t: 0 });
  }
  clear() { for (const s of this.list) this.ctx.scene.remove(s.g); this.list.length = 0; }
  update(dt) {
    const h = this.ctx.hero, ar = this.ctx.arena;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]; s.t += dt; s.x += s.dx * s.speed * dt; s.z += s.dz * s.speed * dt; s.y = Math.max(0.9, s.y - dt * 0.6);
      s.g.position.set(s.x, s.y, s.z);
      this.ctx.smoke.emit({ x: s.x, z: s.z, y: s.y, vx: rand(-0.3, 0.3), vz: rand(-0.3, 0.3), vy: 0.2, life: 0.5, s0: 0.3, s1: 0.6, c0: [0.25, 0.1, 0.35, 0.7], c1: [0.1, 0.05, 0.15, 0] });
      for (const sh of this.ctx.shields || []) if (Math.hypot(sh.x - s.x, sh.z - s.z) < sh.r) s.t = 99;
      let boom = s.t > 3 || Math.abs(s.x) > ar.hw || Math.abs(s.z) > ar.hd;
      if (!boom && h.hp > 0 && Math.hypot(h.pos.x - s.x, h.pos.z - s.z) < 0.6 && Math.abs(s.y - (h.pos.y || 0) - 1.1) < 1.3) { h.hurt(s.damage); boom = true; }
      if (boom) { this.ctx.particles.burst(s.x, s.z, 14, 4, { size: 0.25, c0: [0.9, 0.3, 0.7, 1], c1: [0.5, 0.1, 0.4, 0] }); this.ctx.scene.remove(s.g); this.list.splice(i, 1); }
    }
  }
}
