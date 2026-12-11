/* Nhân vật phụ trong thế giới: đứng thở, đi bộ tới một điểm, quay mặt, nói chuyện. Có va chạm nhẹ để nhân vật không đi xuyên qua. */
import * as THREE from '../lib/three.module.min.js';
import { TILT, groundY } from './world.js';
import { makeNpcAtlas, NPC_PPU } from './npcart.js';

const SUN = new THREE.Color(1.0, 0.96, 0.86);
const atlasCache = {};

export class Npc {
  constructor(world, look, o = {}) {
    this.world = world; this.look = look; this.id = o.id || look; this.name = o.name || '';
    const at = (atlasCache[look] ||= makeNpcAtlas(look)); this.at = at;
    this.scale = o.scale ?? 1;
    const w = (at.w / NPC_PPU) * this.scale, h = (at.h / NPC_PPU) * this.scale;
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - (at.foot / NPC_PPU) * this.scale, 0);
    this.tex = at.tex.clone(); this.tex.needsUpdate = true; this.tex.repeat.set(1 / at.cols, 1);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone().multiplyScalar(0.96) });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.rotation.x = TILT; world.scene.add(this.mesh);
    this.x = o.x; this.z = o.z; this.flip = o.flip || 1; this.speed = 1.6;
    this.shadow = world.blobShadow(this.x, this.z, 0.55 * this.scale);
    this.tint = { mesh: this.mesh, base: this.mat.color.clone() }; world.tintables.push(this.tint);
    this.col = o.collide === false ? null : world.circle(this.x, this.z, 0.4 * this.scale);
    this.t = Math.random() * 5; this.dest = null; this.done = null; this.talk = 0; this.shown = true; this.fade = 1; this.fadeTo = 1;
    this.frame('idle0'); this.place();
  }
  frame(name) { const i = this.at.frames[name] ?? 0; if (i !== this._f) { this._f = i; this.tex.offset.set(i / this.at.cols, 0); } }
  place(bob = 0) {
    const y = groundY(this.x, this.z);
    this.mesh.position.set(this.x, y + bob, this.z); this.mesh.scale.set(this.flip, 1, 1);
    this.shadow.position.set(this.x, y + 0.03, this.z + 0.05);
    if (this.col) { this.col.x = this.x; this.col.z = this.z; }
  }
  faceTo(x, z) { if (Math.abs(x - this.x) > 0.05) this.flip = x < this.x ? -1 : 1; }
  // đi bộ tới (x, z); trả về Promise khi tới nơi
  walkTo(x, z, speed = 1.7) {
    if (this.done) this.done();
    this.dest = { x, z }; this.speed = speed;
    return new Promise((res) => { this.done = () => { this.done = null; res(); }; });
  }
  say(sec = 2.5) { this.talk = sec; }
  show(v) { this.shown = v; this.fadeTo = v ? 1 : 0; }
  hide() { this.shown = false; this.fade = this.fadeTo = 0; this.mesh.visible = false; this.shadow.visible = false; if (this.col) this.col.r = 0; }
  setPos(x, z) { this.x = x; this.z = z; this.dest = null; if (this.done) this.done(); this.place(); }
  update(dt) {
    this.t += dt;
    let bob = 0, f;
    if (this.dest) {
      const dx = this.dest.x - this.x, dz = this.dest.z - this.z, d = Math.hypot(dx, dz);
      if (d < 0.12) { this.dest = null; if (this.done) this.done(); }
      else {
        const st = Math.min(d, this.speed * dt); this.x += (dx / d) * st; this.z += (dz / d) * st; this.faceTo(this.dest.x, this.dest.z);
        const k = Math.floor(this.t * 5.5) % 2; f = k ? 'walk1' : 'walk0'; bob = k ? 0.04 : 0;
      }
    }
    if (!f) {
      if (this.talk > 0) { this.talk -= dt; f = Math.floor(this.t * 3.2) % 3 === 2 ? 'idle0' : 'talk'; }
      else f = Math.floor(this.t * 1.5) % 2 ? 'idle1' : 'idle0';
    }
    this.frame(f);
    // hiện/ẩn mờ dần
    if (this.fade !== this.fadeTo) {
      this.fade += Math.sign(this.fadeTo - this.fade) * Math.min(Math.abs(this.fadeTo - this.fade), dt * 2.2);
      this.mesh.visible = this.fade > 0.02; this.shadow.visible = this.mesh.visible;
      const s = 0.85 + 0.15 * this.fade; this.mesh.scale.y = s;
      if (this.col) this.col.r = this.fade > 0.5 ? 0.4 * this.scale : 0;
    }
    this.place(bob);
    this.mesh.scale.y = 0.85 + 0.15 * this.fade;
  }
  dispose() {
    const w = this.world; w.scene.remove(this.mesh); w.scene.remove(this.shadow); this.mesh.geometry.dispose(); this.mat.dispose(); this.tex.dispose();
    w.tintables = w.tintables.filter((t) => t !== this.tint);
    if (this.col) { const i = w.colliders.indexOf(this.col); if (i >= 0) w.colliders.splice(i, 1); }
  }
}

export class Npcs {
  constructor(world) { this.world = world; this.list = []; this.by = {}; }
  add(look, o = {}) { const n = new Npc(this.world, look, o); this.list.push(n); if (n.id) this.by[n.id] = n; return n; }
  remove(n) { const i = this.list.indexOf(n); if (i >= 0) this.list.splice(i, 1); if (this.by[n.id] === n) delete this.by[n.id]; n.dispose(); }
  update(dt) { for (const n of this.list) n.update(dt); }
}
