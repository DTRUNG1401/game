/* Động vật: nai, thỏ, chim, ếch, cáo, sóc, cá, cùng cừu, bò, gà trong chuồng. Mỗi con có hành vi riêng: đi dạo, gặm cỏ, uống nước, mổ thóc, nhìn quanh, bỏ chạy/bay khi bị dọa. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import { TILT, PLAY, POND, LAKE, groundY } from './world.js';
import { Particles } from './fx.js';

const SUN = new THREE.Color(1.0, 0.96, 0.86);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// thông số từng loài
const SPECIES = {
  deer:   { w: 2.5, h: 2.05, foot: 2, r: 0.45, walk: 0.9, run: 4.6, fear: 5.2, look: 8, hop: false, eat: 'graze', rate: 1 },
  rabbit: { w: 1.25, h: 1.05, foot: 2, r: 0.2, walk: 1.5, run: 5.2, fear: 3.8, look: 6, hop: true, eat: 'eat', rate: 1.2 },
  bird:   { w: 0.9, h: 0.8, foot: 1, r: 0.1, walk: 0.5, run: 0, fear: 3.2, look: 4, hop: false, eat: 'peck', rate: 1.5, fly: true },
  fox:    { w: 2.3, h: 1.5, foot: 2, r: 0.35, walk: 1.2, run: 5.0, fear: 5, look: 7, hop: false, eat: 'sniff', rate: 1 },
  squirrel: { w: 1.25, h: 1.25, foot: 2, r: 0.15, walk: 1.7, run: 5.4, fear: 4, look: 5, hop: false, eat: 'eat', rate: 1.3 },
  sheep:  { w: 2.3, h: 1.8, foot: 2, r: 0.4, walk: 0.7, run: 3.8, fear: 5, look: 6, hop: false, eat: 'graze', rate: 1.6 },
  cow:    { w: 2.7, h: 2.1, foot: 2, r: 0.55, walk: 0.55, run: 3.2, fear: 5, look: 7, hop: false, eat: 'graze', rate: 1.6 },
  chicken: { w: 1.1, h: 1.1, foot: 1, r: 0.12, walk: 0.9, run: 4.0, fear: 3, look: 4, hop: false, eat: 'peck', rate: 1.8 },
  frog:   { w: 0.72, h: 0.55, foot: 1, r: 0.1, walk: 1.0, run: 2.8, fear: 1.9, look: 3, hop: true, eat: 'croak', rate: 1 },
};

class Animal {
  constructor(sys, kind, atlas, x, z, scale = 1, opts = {}) {
    this.sys = sys; this.kind = kind; this.sp = SPECIES[kind]; this.atlas = atlas; this.opts = opts;
    this.home = { x, z }; this.pos = new THREE.Vector3(x, 0, z); this.s = scale;
    this.dir = { x: Math.random() < 0.5 ? -1 : 1, z: 0 }; this.flip = this.dir.x;
    this.state = 'idle'; this.t = rnd(0.5, 3); this.target = null; this.fly = 0; this.hopT = 0; this.animT = rnd(0, 5);
    // Atlas có vùng đệm trong suốt quanh khung gốc (atlas.pad): phóng khung theo tỉ lệ đệm để điểm ảnh giữ nguyên cỡ,
    // dịch ngang để thân vẫn nằm đúng tâm, và hạ đáy thêm phần đệm phía dưới để chân vẫn chạm đất.
    const pad = atlas.pad || [0, 0, 0, 0], kx = atlas.w ? atlas.w / atlas.w0 : 1, ky = atlas.h ? atlas.h / atlas.h0 : 1;
    const w = this.sp.w * scale * kx, h = this.sp.h * scale * ky;
    const g = new THREE.PlaneGeometry(w, h); g.translate(((pad[1] - pad[0]) / 2) * (this.sp.w * scale / (atlas.w0 || atlas.w || 1)), h / 2 - (this.sp.foot + pad[3]) / A.PPU * scale, 0);
    this.tex = atlas.tex.clone(); this.tex.needsUpdate = true;
    this.tex.repeat.set(1 / atlas.cols, 1);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone().multiplyScalar(0.92) });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.rotation.x = TILT; sys.scene.add(this.mesh);
    this.shadow = sys.world.blobShadow(x, z, 0.5 * this.sp.w * scale);
    sys.world.tintables.push({ mesh: this.mesh, base: this.mat.color.clone() });
    this.frame('stand' in atlas.frames ? 'stand' : 'sit');
  }
  frame(name) {
    const i = this.atlas.frames[name] ?? 0;
    this.tex.offset.set(i / this.atlas.cols, 0);
  }
  free(x, z) {
    const w = this.sys.world, b = this.opts.bounds;
    if (b && (x < b[0] || x > b[1] || z < b[2] || z > b[3])) return false;
    if (x < PLAY.xmin + 0.6 || x > PLAY.xmax - 0.6 || z < PLAY.zmin + 0.6 || z > PLAY.zmax - 0.6) return false;
    return !w.blocked(x, z, this.sp.r);
  }
  step(dx, dz) { // thử đi, trượt theo trục; trả về true nếu đi được
    const nx = this.pos.x + dx, nz = this.pos.z + dz;
    const w = this.sys.world, px = this.pos.x, pz = this.pos.z;
    if (this.fly > 0.2 || (this.free(nx, nz) && w.climbOk(px, pz, nx, nz))) { this.pos.x = nx; this.pos.z = nz; return true; }
    if (this.free(nx, pz) && w.climbOk(px, pz, nx, pz)) { this.pos.x = nx; return true; }
    if (this.free(px, nz) && w.climbOk(px, pz, px, nz)) { this.pos.z = nz; return true; }
    return false;
  }
  setDir(dx, dz) { const l = Math.hypot(dx, dz) || 1; this.dir.x = dx / l; this.dir.z = dz / l; if (Math.abs(dx) > 0.05) this.flip = dx < 0 ? -1 : 1; }
  pickTarget() {
    const h = this.home, R = this.kind === 'deer' ? 6 : this.kind === 'frog' ? 1.8 : 3.5;
    for (let i = 0; i < 12; i++) {
      let x = h.x + rnd(-R, R), z = h.z + rnd(-R, R), drink = false;
      const W = this.opts.water || POND;
      if (this.kind === 'deer' && Math.random() < 0.3) { // đi uống nước ở bờ ao/hồ
        const a = W === POND ? rnd(0.35, 1.3) * (Math.random() < 0.5 ? 1 : -1) + Math.PI / 2 : rnd(0, Math.PI * 2);
        x = W.cx + Math.cos(a) * (W.rx + 1.1); z = W.cz + Math.sin(a) * (W.rz + 1.1); drink = true;
      }
      if (this.kind === 'frog') { const a = rnd(0.2, 2.9); x = W.cx + Math.cos(a) * (W.rx + 0.8); z = W.cz + Math.sin(a) * (W.rz + 0.8); }
      if (this.free(x, z)) { this.target = { x, z, drink }; return true; }
    }
    return false;
  }
  scare(fromX, fromZ) {
    if (this.state === 'flee' || this.state === 'fly') return;
    let dx = this.pos.x - fromX, dz = this.pos.z - fromZ;
    if (this.sp.fly) { this.state = 'fly'; this.fly = 0.01; this.t = rnd(1.8, 3.0); this.setDir(dx + rnd(-1, 1), dz + rnd(-1, 1)); return; }
    this.state = 'flee'; this.t = rnd(1.0, 1.8); this.setDir(dx + rnd(-0.6, 0.6), dz + rnd(-0.6, 0.6));
  }
  update(dt, hero) {
    const sp = this.sp, hx = hero.pos.x - this.pos.x, hz = hero.pos.z - this.pos.z, d = Math.hypot(hx, hz);
    this.animT += dt; this.t -= dt;
    // Chỉ sợ khi nhân vật tấn công gần đó (xem Animals.scare); đi lại gần thì vẫn bình thản
    let fr = null, bob = 0, moving = 0;

    switch (this.state) {
      case 'idle': {
        const near = d < sp.look;
        if (near) this.setDir(hx, hz);
        fr = near && this.kind !== 'frog' ? (this.kind === 'bird' ? 'stand' : 'alert') : (this.kind === 'bird' ? 'stand' : this.kind === 'frog' ? (Math.sin(this.animT * 2.1) > 0.9 ? 'croak' : 'sit') : this.kind === 'rabbit' ? 'sit' : 'stand');
        if (this.kind === 'bird' && Math.sin(this.animT * 7) > 0.97) this.flip *= -1;
        if (this.t <= 0) {
          if (Math.random() < 0.55 * sp.rate && !near) { this.state = 'eat'; this.t = rnd(3, 6); }
          else if (this.pickTarget()) { this.state = 'walk'; this.t = 8; }
          else this.t = rnd(1, 3);
        }
        break;
      }
      case 'eat': { // gặm cỏ / mổ thóc / quạc quạc
        const e = sp.eat;
        if (e === 'graze') fr = Math.floor(this.animT * 2.4) % 2 ? 'graze2' : 'graze';
        else if (e === 'eat') fr = Math.floor(this.animT * 5) % 2 ? 'eat1' : 'eat0';
        else if (e === 'sniff') fr = Math.floor(this.animT * 1.1) % 3 === 0 ? 'sit' : (Math.floor(this.animT * 3) % 2 ? 'sniff' : 'stand');
        else if (e === 'peck') fr = Math.sin(this.animT * 9) > 0.1 ? 'peck' : 'stand';
        else fr = Math.floor(this.animT * 1.6) % 3 === 0 ? 'croak' : 'sit';
        if (e !== 'croak' && e !== 'sniff' && Math.random() < dt * 3) this.sys.bits.emit({ x: this.pos.x + this.flip * this.sp.w * 0.3, y: 0.08, z: this.pos.z + 0.05, vx: rnd(-0.3, 0.3), vy: rnd(0.5, 1.1), vz: 0, life: 0.5, s0: 0.06, s1: 0.02, c0: [0.5, 0.78, 0.25, 1], c1: [0.4, 0.65, 0.2, 0], g: 3 });
        if (d < sp.look && Math.random() < dt * 0.6) { this.state = 'idle'; this.t = rnd(0.6, 1.4); }
        else if (this.t <= 0) { this.state = 'idle'; this.t = rnd(0.5, 2); }
        break;
      }
      case 'walk': {
        const tg = this.target; if (!tg) { this.state = 'idle'; this.t = 1; break; }
        const dx = tg.x - this.pos.x, dz = tg.z - this.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.25 || this.t <= 0) {
          if (tg.drink) { const W = this.opts.water || POND; this.state = 'eat'; this.t = rnd(3, 5); this.setDir(W.cx - this.pos.x, W.cz - this.pos.z); }
          else { this.state = 'idle'; this.t = rnd(1, 3); }
          this.target = null; break;
        }
        this.setDir(dx, dz);
        const hop = sp.hop;
        let v = sp.walk;
        if (hop) { this.hopT += dt; const c = this.hopT % 0.55; moving = c < 0.3 ? 1 : 0; v = moving ? sp.walk * 2.2 : 0; if (moving) bob = Math.sin((c / 0.3) * Math.PI) * 0.28; fr = moving ? 'hop' : (this.kind === 'frog' ? 'sit' : 'sit'); }
        else { fr = Math.floor(this.animT * 4) % 2 ? 'walk1' : 'walk0'; if (this.kind === 'bird') fr = Math.floor(this.animT * 5) % 2 ? 'peck' : 'stand'; }
        if (!this.step(this.dir.x * v * dt, this.dir.z * v * dt)) { this.state = 'idle'; this.t = rnd(0.5, 1.5); this.target = null; }
        break;
      }
      case 'flee': {
        const v = sp.run;
        if (sp.hop) { this.hopT += dt; const c = this.hopT % 0.4; moving = c < 0.26; fr = moving ? 'hop' : 'sit'; if (moving) bob = Math.sin((c / 0.26) * Math.PI) * 0.34; this.step(this.dir.x * (moving ? v * 1.6 : 0) * dt, this.dir.z * (moving ? v * 1.6 : 0) * dt); }
        else { fr = Math.floor(this.animT * 9) % 2 ? 'run1' : 'run0'; bob = Math.abs(Math.sin(this.animT * 9 * Math.PI)) * 0.1; if (!this.step(this.dir.x * v * dt, this.dir.z * v * dt)) this.setDir(this.dir.z + rnd(-1, 1), -this.dir.x + rnd(-1, 1)); }
        if (this.t <= 0) { this.state = 'idle'; this.t = rnd(1.5, 3); }
        break;
      }
      case 'fly': { // chim bay đi rồi đáp xuống chỗ khác
        this.fly = Math.min(1, this.fly + dt * 1.2); fr = Math.floor(this.animT * 14) % 2 ? 'fly1' : 'fly0';
        this.pos.x += this.dir.x * 4.2 * dt; this.pos.z += this.dir.z * 4.2 * dt;
        if (this.pos.x < PLAY.xmin + 1 || this.pos.x > PLAY.xmax - 1) this.dir.x *= -1;
        if (this.pos.z < PLAY.zmin + 1 || this.pos.z > PLAY.zmax - 1) this.dir.z *= -1;
        if (Math.abs(this.dir.x) > 0.05) this.flip = this.dir.x < 0 ? -1 : 1;
        if (this.t <= 0) { // hạ cánh nếu chỗ trống và xa người
          if (this.free(this.pos.x, this.pos.z) && Math.hypot(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z) > 4.5) { this.state = 'land'; }
          else this.t = 0.4;
        }
        break;
      }
      case 'land': {
        this.fly = Math.max(0, this.fly - dt * 1.6); fr = this.fly > 0.3 ? (Math.floor(this.animT * 14) % 2 ? 'fly1' : 'fly0') : 'stand';
        if (this.fly <= 0) { this.state = 'idle'; this.t = rnd(0.5, 2); this.home = { x: this.pos.x, z: this.pos.z }; }
        break;
      }
    }
    if (fr) this.frame(fr);
    const y = groundY(this.pos.x, this.pos.z) + bob + (this.fly > 0 ? (0.3 + this.fly * 2.2 + Math.sin(this.animT * 6) * 0.06) : 0);
    this.mesh.position.set(this.pos.x, y, this.pos.z);
    this.mesh.scale.x = this.flip;
    this.shadow.position.set(this.pos.x, groundY(this.pos.x, this.pos.z) + 0.03, this.pos.z + 0.05);
    const sc = (0.5 * this.sp.w * this.s * 2) * (1 - this.fly * 0.35) * (1 - Math.min(0.5, bob * 0.8));
    this.shadow.scale.set(sc, sc, 1);
  }
}

const SPLASH = [0.7, 0.9, 1, 0.9];
class Fish {
  constructor(sys, atlas, scale, water = POND) {
    this.sys = sys; this.s = scale; this.cols = atlas.cols; this.W = water;
    const w = 1.1 * scale * (atlas.w / atlas.w0), h = 0.55 * scale;
    this.flatTex = atlas.tex.clone(); this.flatTex.needsUpdate = true; this.flatTex.repeat.set(1 / 4, 1);
    this.sideTex = atlas.tex.clone(); this.sideTex.needsUpdate = true; this.sideTex.repeat.set(1 / 4, 1); this.sideTex.offset.set(3 / 4, 0);
    const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2);
    this.flat = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.flatTex, alphaTest: 0.4, transparent: true, opacity: 0.78, depthWrite: false, color: new THREE.Color(0.8, 0.95, 0.9), side: THREE.DoubleSide }));
    this.flat.renderOrder = 2; sys.scene.add(this.flat);
    const g2 = new THREE.PlaneGeometry(w * 0.95, h * 1.2); g2.translate(0, h * 0.6, 0);
    this.side = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: this.sideTex, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone() }));
    this.side.rotation.x = TILT; this.side.visible = false; sys.scene.add(this.side);
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.78;
    this.x = water.cx + Math.cos(a) * water.rx * r; this.z = water.cz + Math.sin(a) * water.rz * r;
    this.ang = Math.random() * Math.PI * 2; this.turn = 0; this.turnT = 0; this.speed = rnd(0.5, 0.9); this.t = rnd(0, 9);
    this.jumpIn = rnd(3, 10); this.jump = 0; this.panic = 0; this.rippleT = rnd(0, 2);
  }
  scare() { this.panic = 2; }
  update(dt) {
    this.t += dt; this.turnT -= dt; this.panic = Math.max(0, this.panic - dt);
    const sys = this.sys, WY = -0.19;
    if (this.jump > 0) {
      this.jump += dt; const u = this.jump / 0.85;
      if (u >= 1) { this.jump = 0; this.side.visible = false; this.flat.visible = true; sys.ripple(this.x, this.z, 1.5); sys.splash(this.x, this.z); this.jumpIn = rnd(5, 13); }
      else {
        const hgt = Math.sin(u * Math.PI) * 0.95, dir = Math.cos(this.ang) >= 0 ? 1 : -1;
        this.x += Math.cos(this.ang) * 1.3 * dt; this.z += Math.sin(this.ang) * 1.3 * dt * 0.6;
        this.side.position.set(this.x, WY + hgt, this.z); this.side.scale.x = dir;
        this.side.rotation.z = -dir * (0.9 - 1.8 * u) * 0.9;
        return;
      }
    }
    // bơi: đổi hướng từ từ, quay vào giữa ao khi gần bờ
    if (this.turnT <= 0) { this.turn = rnd(-1.2, 1.2); this.turnT = rnd(0.8, 2.5); }
    const W = this.W, qx = (this.x - W.cx) / (W.rx * 0.86), qz = (this.z - W.cz) / (W.rz * 0.8), e = Math.hypot(qx, qz);
    let ang = this.ang + this.turn * dt;
    if (e > 1) { const want = Math.atan2(-(this.z - W.cz), -(this.x - W.cx)); let d = want - ang; d = Math.atan2(Math.sin(d), Math.cos(d)); ang += d * Math.min(1, dt * 3); }
    this.ang = ang;
    const v = this.speed * (this.panic > 0 ? 3 : 1);
    this.x += Math.cos(ang) * v * dt; this.z += Math.sin(ang) * v * dt;
    const k = Math.floor(this.t * (this.panic > 0 ? 14 : 6)) % 4; // 0,1,2,1
    this.flatTex.offset.set([0, 1, 2, 1][k] / 4, 0);
    this.flat.position.set(this.x, WY, this.z); this.flat.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
    this.rippleT -= dt; if (this.rippleT <= 0) { this.rippleT = rnd(1.5, 3.5); sys.ripple(this.x, this.z, 0.6); }
    this.jumpIn -= dt;
    if (this.jumpIn <= 0 && this.panic <= 0) { // nhảy lên khỏi mặt nước
      this.jump = 0.001; this.flat.visible = false; this.side.visible = true; sys.ripple(this.x, this.z, 1.3); sys.splash(this.x, this.z);
    }
  }
}

export class Animals {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.list = [];
    this.bits = new Particles(scene, 120, false);
    const doe = A.makeDeerAtlas('doe'), buck = A.makeDeerAtlas('buck'), fawn = A.makeDeerAtlas('fawn');
    const rab = ['brown', 'grey', 'white', 'brown', 'grey', 'brown'].map((k) => A.makeRabbitAtlas(k));
    const birds = ['sparrow', 'robin', 'blue', 'sparrow', 'robin', 'sparrow', 'blue'].map((k) => A.makeBirdAtlas(k));
    const frog = A.makeFrogAtlas();
    const add = (kind, atlas, x, z, s = 1, opts) => this.list.push(new Animal(this, kind, atlas, x, z, s, opts));
    const rim = (W, a, pad = 0.8) => [W.cx + Math.cos(a) * (W.rx + pad), W.cz + Math.sin(a) * (W.rz + pad)];
    // nai: đàn ở bờ hồ sen phía tây, đàn nhỏ ở đồng cỏ gần làng, một đàn ở bãi cỏ phía nam sân tập
    add('deer', buck, -58.4, 2.0, 1, { water: LAKE }); add('deer', doe, -56.6, 2.8, 0.95, { water: LAKE }); add('deer', fawn, -57.4, 1.2, 0.6, { water: LAKE });
    add('deer', doe, -43.6, 6.2, 0.95, { water: LAKE }); add('deer', fawn, -44.4, 7.6, 0.6, { water: LAKE });
    add('deer', buck, -14.6, 1.6, 1); add('deer', doe, -13.3, 3.2, 0.95); add('deer', fawn, -14.4, 4.0, 0.6);
    add('deer', doe, 17.6, 13.4, 0.95); add('deer', fawn, 18.8, 14.6, 0.6);
    // thỏ: khắp thung lũng, làng, bãi cỏ quanh sân tập, mép ruộng và khu trại
    [[3.2, 8.4], [-9.2, -4.8], [6.4, 11.4], [-10.8, 3.8], [8.6, -5.6], [-2.4, -4.6],
     [-38.6, 7.8], [-62.4, 3.6], [-35.6, 14.4], [-66.0, 1.8], [-48.6, 3.0], [-64.2, 19.2],
     [31.0, 10.8], [45.4, 10.8], [60.2, 10.6], [6.0, 20.6], [-10.2, 21.0], [-24.4, 12.4]].forEach(([x, z], i) => add('rabbit', rab[i % rab.length], x, z));
    // chim
    [[-0.4, 6.6], [6.2, 5.6], [-6.2, 7.6], [10.4, -6.4], [-9.8, -4.0], [2.0, -5.4], [-3.6, 9.4],
     [-34.0, 4.2], [-48.0, 2.6], [-59.4, -2.0], [-44.2, 14.0], [-66.0, 6.4], [28.6, 0.2], [50.4, 0.4], [39.0, -9.4],
     [-6.0, 19.0], [7.4, 19.8], [14.2, 15.8], [24.0, 12.2], [-26.0, 8.6]].forEach(([x, z], i) => add('bird', birds[i % birds.length], x, z));
    // ếch ở bờ ao và bờ hồ sen
    [-6, -2.6, 1.2, 5.4].forEach((x) => { const a = Math.acos(THREE.MathUtils.clamp(x / (POND.rx + 0.8), -1, 1)); add('frog', frog, ...rim(POND, a)); });
    [0.4, 1.3, 2.2, 2.9, 3.6, 4.5].forEach((a) => add('frog', frog, ...rim(LAKE, a), 1, { water: LAKE }));
    // gia súc trong ba chuồng phía nam các thửa ruộng: cừu, bò, gà
    const pen = (x0, x1, z0, z1) => ({ bounds: [x0 + 0.9, x1 - 0.9, z0 + 0.9, z1 - 0.8] });
    const sheepP = pen(26, 38, 11.7, 20.8), cowP = pen(40, 52, 11.7, 20.8), henP = pen(54, 63.6, 11.7, 18.6);
    const sheepW = A.makeSheepAtlas('white'), sheepB = A.makeSheepAtlas('black'), cowH = A.makeCowAtlas('holstein'), cowB = A.makeCowAtlas('brown');
    [[28.4, 14.2, sheepW], [30.6, 16.4, sheepW], [33.0, 14.0, sheepB], [35.4, 17.2, sheepW], [29.4, 18.8, sheepW], [32.4, 18.8, sheepB], [36.0, 13.6, sheepW]]
      .forEach(([x, z, at], i) => add('sheep', at, x, z, 0.88 + (i % 3) * 0.04, sheepP));
    [[43.0, 14.6, cowH, 1], [46.4, 17.6, cowB, 0.95], [49.4, 14.0, cowH, 1.0], [44.2, 18.8, cowB, 0.92]].forEach(([x, z, at, sc]) => add('cow', at, x, z, sc, cowP));
    const hens = ['white', 'brown', 'red', 'white', 'brown', 'red', 'white', 'brown'].map((k) => A.makeChickenAtlas(k));
    [[56.4, 13.4], [57.8, 14.8], [55.6, 16.4], [59.0, 13.0], [61.8, 14.0], [58.6, 17.0], [62.0, 16.8], [56.0, 12.6]].forEach(([x, z], i) => add('chicken', hens[i], x, z, 0.9, henP));
    // cáo (thung lũng tre, làng, bãi cỏ phía nam sân tập), sóc (gần cây to)
    const fox = A.makeFoxAtlas(), sq = A.makeSquirrelAtlas();
    add('fox', fox, -6.2, 9.0, 1); add('fox', fox, -60.5, 18.6, 0.95); add('fox', fox, 21.0, 19.0, 0.95);
    [[6.4, 0.2], [-9.0, 7.8], [8.2, 9.8], [-11.4, -2.4], [-56.6, -7.0], [-62.0, 12.6], [-38.0, 4.6], [-12.4, 18.6], [58.6, -9.4], [18.4, 10.6]]
      .forEach(([x, z]) => add('squirrel', sq, x, z, 0.9));
    // cá: trong ao và hồ sen
    this.fish = []; this.ripples = [];
    this.rippleTex = A.makeRing();
    const koi = A.makeFishAtlas('koi'), blue = A.makeFishAtlas('blue');
    for (let i = 0; i < 8; i++) this.fish.push(new Fish(this, i % 4 === 3 ? blue : koi, rnd(0.8, 1.15)));
    for (let i = 0; i < 10; i++) this.fish.push(new Fish(this, i % 3 === 2 ? blue : koi, rnd(0.8, 1.2), LAKE));
    // đặt lại về chỗ trống
    for (const a of this.list) { if (!a.free(a.pos.x, a.pos.z) && a.kind !== 'bird') a.pickTarget() && (a.pos.x = a.target.x, a.pos.z = a.target.z); }
  }
  ripple(x, z, size = 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.rippleTex, transparent: true, depthWrite: false, opacity: 0.55, color: 0xd8f4ee }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, -0.17, z); m.renderOrder = 3; this.scene.add(m);
    this.ripples.push({ m, t: 0, size });
  }
  splash(x, z) { for (let i = 0; i < 9; i++) this.bits.emit({ x, y: -0.1, z, vx: rnd(-0.9, 0.9), vy: rnd(1.4, 2.6), vz: rnd(-0.5, 0.5), life: rnd(0.4, 0.7), s0: 0.07, s1: 0.03, c0: [0.85, 0.97, 1, 1], c1: [0.7, 0.9, 1, 0], g: 7 }); }
  scare(x, z, r) { for (const f of this.fish) if (Math.hypot(f.x - x, f.z - z) < r + 1) f.scare(); for (const a of this.list) if (Math.hypot(a.pos.x - x, a.pos.z - z) < r) a.scare(x, z); }
  update(dt, hero) {
    for (const a of this.list) a.update(dt, hero);
    for (const f of this.fish) f.update(dt);
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i]; r.t += dt; const k = r.t / 1.1;
      if (k >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.ripples.splice(i, 1); continue; }
      r.m.scale.setScalar(0.25 + r.size * k); r.m.material.opacity = 0.55 * (1 - k);
    }
    this.bits.update(dt);
  }
}
