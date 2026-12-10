/* Kẻ địch. Giai đoạn 1 chỉ có hình nộm; Bóng Thú sẽ dùng cùng giao diện (x, z, r, alive, hit). */
import * as V from './visuals.js';
import * as THREE from '../lib/three.module.min.js';
import { ENEMIES } from './data/enemies.js';
import { T } from './data/text.js';

export class Dummy {
  constructor(ctx, typeId, x, z) {
    const def = ENEMIES[typeId]; this.ctx = ctx; this.def = def;
    this.hx = x; this.hz = z; this.x = x; this.z = z; this.r = def.radius; this.max = def.hp; this.hp = def.hp; this.alive = true;
    this.ox = 0; this.oz = 0; this.ovx = 0; this.ovz = 0; this.flashT = 0; this.respawn = 0; this.showT = 0; this.spawnK = 1;
    this.collider = { x, z, r: def.radius }; ctx.arena.solids.push(this.collider);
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

export function spawnEnemy(ctx, e) { return new Dummy(ctx, e.type, e.x, e.z); }
