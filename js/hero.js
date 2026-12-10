/* Nhân vật Aric (Kiếm sĩ Lửa): di chuyển, 4 kỹ năng, hình nộm tập bắn, hiệu ứng chiêu thức. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import { TILT, PITCH, DUMMY_SPOTS, groundY, PLAY } from './world.js';
import { Particles } from './fx.js';

export const SKILLS = [
  { name: 'Chém Nguyệt', cost: 0, desc: 'Một nhát chém hình trăng khuyết trước mặt', cd: 0.7 },
  { name: 'Cầu Lửa', cost: 18, desc: 'Bắn quả cầu lửa, nổ lan khi trúng đích', cd: 2.4 },
  { name: 'Lướt Gió', cost: 14, desc: 'Lao nhanh về phía trước, để lại tàn ảnh', cd: 2.8 },
  { name: 'Phượng Hoàng Bùng Nổ', cost: 55, desc: 'Dồn lực rồi bùng nổ cột lửa diện rộng', cd: 9 },
];

const SPEED = 4.4;
const SUN = new THREE.Color(1.0, 0.96, 0.86);
const rand = (a, b) => a + Math.random() * (b - a);

const world_flames = (hero) => hero.world.flameTex;

export class Hero {
  constructor(scene, world, hooks) {
    this.scene = scene; this.world = world; this.hooks = hooks;
    this.pos = new THREE.Vector3(0.5, 0, 6.5);
    this.face = { x: 0, z: -1 };
    this.flip = 1;
    this.cd = [0, 0, 0, 0];
    this.lock = 0; this.pose = 'idle'; this.poseT = 0;
    this.walkT = 0; this.moving = false;
    this.timers = []; this.fx = []; this.projectiles = []; this.dashState = null; this.ultState = null; this.ghostT = 0;
    this.dummies = [];

    // Sprite nhân vật (atlas 6 tư thế x 3 hướng)
    this.atlas = A.makeHeroAtlas();
    const w = A.FW / A.PPU, h = A.FH / A.PPU;
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2 - 3 / A.PPU, 0);
    this.geo = g;
    this.mat = new THREE.MeshBasicMaterial({ map: this.atlas.tex, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone().multiplyScalar(0.8) });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.rotation.x = TILT;
    scene.add(this.mesh);
    this.shadow = world.blobShadow(0, 0, 0.7);
    this.base = SUN.clone().multiplyScalar(0.8);
    world.tintables.push({ mesh: this.mesh, base: this.base });

    // Texture dùng chung cho hiệu ứng
    this.t = {
      glow: A.makeGlow(), crescent: A.makeCrescent(), ring: A.makeRing(), rune: A.makeRune(), pillar: A.makePillar(),
      fireball: A.makeFireball(), shadow: A.makeShadow(),
    };
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.sparks = new Particles(scene, 600, true);
    this.dust = new Particles(scene, 200, false);
    this.fbLight = new THREE.PointLight(0xff8a3a, 0, 9, 1.4); scene.add(this.fbLight);
    this.burstLight = new THREE.PointLight(0xffa040, 0, 16, 1.2); scene.add(this.burstLight);
    this.burstT = 0; this.burstPeak = 0;

    // Hình nộm tập bắn
    this.dummyTex = A.makeDummy();
    DUMMY_SPOTS.forEach(([x, z]) => this.dummies.push(new Dummy(this, x, z)));
    // Năng lượng lửa: quầng sáng, vòng sáng dưới chân, đèn, tàn lửa
    // Ngọn lửa nhỏ bốc quanh người (thay cho quầng sáng tròn)
    this.auraG = new THREE.Group(); this.auraG.rotation.x = -PITCH; scene.add(this.auraG);
    this.wisps = [];
    for (let i = 0; i < 4; i++) {
      const m = this.billboard(world.flameTex[i % 4], 0.5, 0xffa860, 0);
      this.auraG.add(m); this.wisps.push({ m, ph: i * 1.7, ox: [-0.34, 0.36, -0.18, 0.2][i], oy: [-0.1, -0.2, 0.55, 0.45][i] });
    }
    this.auraLight = new THREE.PointLight(0xff8a3a, 0.5, 5, 1.6); scene.add(this.auraLight);
    this.energy = 0.35; this.emberT = 0;
    this.maxEn = 100; this.en = 100;
    this.maxHp = 100; this.hp = 100; this.invuln = 0; this.sinceHit = 99; this.dead = false; this.deadT = 0;
    this.setFrame(1, 0);
  }

  // ------------------------------------------------------------------ Tiện ích
  setFrame(row, col) {
    const { tex, cols, rows } = this.atlas;
    tex.repeat.set(1 / cols, 1 / rows);
    tex.offset.set(col / cols, 1 - (row + 1) / rows);
  }
  later(t, fn) { this.timers.push({ t, fn }); }
  addFx(fn) { this.fx.push(fn); }
  alive() { return this.dummies.filter((d) => d.alive); }
  inputDir(ui) { const m = ui.move(); return Math.hypot(m.x, m.z) > 0.2 ? m : null; }

  // Tự ngắm nhẹ: nếu có hình nộm gần hướng nhìn thì quay về phía nó
  aim(range, halfDeg) {
    let best = null, bestD = range;
    for (const d of this.alive()) {
      const dx = d.x - this.pos.x, dz = d.z - this.pos.z, dist = Math.hypot(dx, dz);
      if (dist > bestD || dist < 0.01) continue;
      const cos = (dx * this.face.x + dz * this.face.z) / dist;
      if (Math.acos(Math.max(-1, Math.min(1, cos))) > THREE.MathUtils.degToRad(halfDeg)) continue;
      best = { x: dx / dist, z: dz / dist }; bestD = dist;
    }
    return best || { x: this.face.x, z: this.face.z };
  }
  // Nhận sát thương (từ quái, bẫy...). dx,dz: hướng đòn đánh để bị đẩy lùi
  damage(n, dx = 0, dz = 0) {
    if (this.dead || this.invuln > 0) return false;
    this.hp = Math.max(0, this.hp - n); this.invuln = 0.8; this.sinceHit = 0;
    const l = Math.hypot(dx, dz) || 1; this.tryMove((dx / l) * 0.5, (dz / l) * 0.5);
    this.hooks.shake(0.12); this.hooks.hitstop(0.05);
    this.hooks.damageNumber(this.pos.x, this.pos.y + 1.9, this.pos.z, n, false, true);
    this.burst(this.pos.x, 1.0, this.pos.z, 12, [1, 0.3, 0.2, 1], [0.6, 0.05, 0.05, 0], 3.5);
    if (this.hp <= 0) { this.dead = true; this.deadT = 2.4; this.dashState = null; this.ultState = null; this.hooks.onDeath && this.hooks.onDeath(); }
    return true;
  }
  heal(n) { if (!this.dead) this.hp = Math.min(this.maxHp, this.hp + n); }
  respawn() {
    this.dead = false; this.hp = this.maxHp; this.en = this.maxEn; this.invuln = 1.5; this.pos.set(0.5, 0, 6.5); this.lock = 0; this.mesh.rotation.z = 0;
    this.hooks.onRespawn && this.hooks.onRespawn();
  }
  setPose(p, t) { this.pose = p; this.poseT = t; this.poseDur = Math.max(t, 0.001); }
  face2(a) { this.face = { x: a.x, z: a.z }; if (Math.abs(a.x) > 0.15) this.flip = a.x < 0 ? -1 : 1; }
  tryMove(dx, dz) {
    const w = this.world;
    const R = 0.32, ox = this.pos.x, oz = this.pos.z;
    if (!w.blocked(ox + dx, oz, R, false) && w.climbOk(ox, oz, ox + dx, oz)) this.pos.x += dx;
    if (!w.blocked(this.pos.x, oz + dz, R, false) && w.climbOk(this.pos.x, oz, this.pos.x, oz + dz)) this.pos.z += dz;
    w.pushOut(this.pos, R);
    // nếu đẩy ra lại rơi vào ao/biên thì quay về chỗ cũ
    if (w.blocked(this.pos.x, this.pos.z, R)) { this.pos.x = ox; this.pos.z = oz; }
  }
  groundPoint(x, z, y = 0) { return new THREE.Vector3(x, groundY(x, z) + y, z); }

  // Quả cầu/tia sáng hướng về camera
  billboard(texture, size, color, opacity = 1) {
    const m = new THREE.Mesh(this.quad, new THREE.MeshBasicMaterial({
      map: texture, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
    m.scale.set(size, size, 1);
    return m;
  }
  flat(texture, size, color, opacity = 1, y = 0.06) {
    const m = this.billboard(texture, size, color, opacity); m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
  }
  dispose(m) { this.scene.remove(m); m.material.dispose(); }

  // ------------------------------------------------------------------ Kỹ năng
  useSkill(i, ui) {
    if (this.dead || this.cd[i] > 0 || this.lock > 0 || this.ultState) return false;
    if (this.en < SKILLS[i].cost) { this.hooks.noEnergy && this.hooks.noEnergy(); return false; }
    this.en -= SKILLS[i].cost; this.enT = 0;
    [this.slash, this.fireball, this.dashSkill, this.ultimate][i].call(this, ui);
    this.cd[i] = SKILLS[i].cd;
    return true;
  }

  // 1) Chém Nguyệt
  slash() {
    const a = this.aim(3.4, 70); this.face2(a);
    this.setPose('slash', 0.34); this.lock = 0.34; this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 3.5);
    this.tryMove(a.x * 0.3, a.z * 0.3);
    const origin = this.pos.clone();
    this.later(0.09, () => {
      let hit = 0;
      for (const d of this.alive()) {
        const dx = d.x - origin.x, dz = d.z - origin.z, dist = Math.hypot(dx, dz);
        if (dist > 2.7) continue;
        const cos = (dx * a.x + dz * a.z) / Math.max(dist, 0.001);
        if (cos < Math.cos(THREE.MathUtils.degToRad(80)) && dist > 0.9) continue;
        d.hit(Math.round(rand(16, 22)), a.x, a.z, 1.4); hit++;
        this.burst(d.x, 1.0, d.z, 14, [1, 0.9, 0.5, 1], [1, 0.4, 0.1, 0], 4.5);
      }
      if (hit) { this.hooks.hitstop(0.06); this.hooks.shake(0.07); }
    });
    // Vệt chém hình trăng khuyết (hướng về camera)
    const ang = Math.atan2(-a.z * 0.65, a.x);
    const mk = (size, color, op, delay) => {
      const grp = new THREE.Group(); const m = this.billboard(this.t.crescent, size, color, 0);
      grp.add(m); grp.rotation.x = -PITCH;
      grp.position.set(this.pos.x + a.x * 1.15, groundY(this.pos.x, this.pos.z) + 0.95 + a.z * 0.15 * -0.5, this.pos.z + a.z * 1.15);
      this.scene.add(grp); let t = -delay;
      this.addFx((dt) => {
        t += dt; if (t < 0) return true;
        const k = t / 0.26; if (k >= 1) { this.scene.remove(grp); m.material.dispose(); return false; }
        const s = size * (0.62 + 0.7 * Math.sin(k * Math.PI * 0.5));
        m.scale.set(s, s, 1); m.rotation.z = ang + (0.55 - 1.1 * k);
        m.material.opacity = op * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8);
        return true;
      });
    };
    mk(3.5, 0xffc27a, 1, 0); mk(4.3, 0xff7a3a, 0.6, 0.04);
  }

  // 2) Cầu Lửa
  fireball() {
    this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 3);
    const a = this.aim(10, 40); this.face2(a);
    this.setPose('cast', 0.38); this.lock = 0.38;
    this.later(0.2, () => {
      const p = {
        x: this.pos.x + a.x * 0.9, z: this.pos.z + a.z * 0.9, dx: a.x, dz: a.z, dist: 0,
        core: this.billboard(this.t.fireball, 0.95, 0xffffff, 1), halo: this.billboard(this.t.glow, 2.6, 0xff8a3a, 0.7),
      };
      p.core.material.alphaTest = 0.4; p.core.material.blending = THREE.NormalBlending;
      p.core.rotation.x = -PITCH; p.halo.rotation.x = -PITCH;
      this.scene.add(p.core, p.halo); this.projectiles.push(p);
      this.burst(p.x, 1.1, p.z, 10, [1, 0.8, 0.4, 1], [1, 0.3, 0.05, 0], 3);
      this.hooks.shake(0.04);
    });
    // Hào quang trên tay lúc niệm
    const glow = this.billboard(this.t.glow, 1.6, 0xff9a40, 0.0); glow.rotation.x = -PITCH;
    glow.position.set(this.pos.x + a.x * 0.7, groundY(this.pos.x, this.pos.z) + 1.35, this.pos.z + a.z * 0.7); this.scene.add(glow); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / 0.38; if (k >= 1) { this.dispose(glow); return false; } glow.material.opacity = Math.sin(k * Math.PI) * 0.9; return true; });
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i], step = 11 * dt;
      p.x += p.dx * step; p.z += p.dz * step; p.dist += step;
      const y = groundY(p.x, p.z) + 1.05 + Math.sin(p.dist * 3) * 0.04;
      p.core.position.set(p.x, y, p.z); p.halo.position.set(p.x, y, p.z);
      const pulse = 1 + 0.12 * Math.sin(p.dist * 14); p.core.scale.set(0.95 * pulse, 0.95 * pulse, 1);
      this.fbLight.position.set(p.x, y, p.z); this.fbLight.intensity = 6 + Math.sin(p.dist * 18);
      for (let k = 0; k < 2; k++) this.sparks.emit({ x: p.x - p.dx * rand(0, 0.4), y: y + rand(-0.12, 0.12), z: p.z - p.dz * rand(0, 0.4), vx: rand(-0.4, 0.4), vy: rand(-0.2, 0.5), vz: rand(-0.4, 0.4), life: rand(0.25, 0.45), s0: 0.34, s1: 0, c0: [1, 0.7, 0.2, 0.9], c1: [1, 0.2, 0.05, 0] });
      let boom = p.dist > 12;
      if (!boom && this.world.blocked(p.x, p.z, 0.1)) boom = true;
      if (!boom) for (const d of this.alive()) if (Math.hypot(d.x - p.x, d.z - p.z) < 0.75) { boom = true; break; }
      if (boom) { this.explode(p.x, p.z); this.dispose(p.core); this.dispose(p.halo); this.projectiles.splice(i, 1); if (!this.projectiles.length) this.fbLight.intensity = 0; }
    }
  }
  explode(x, z) {
    const y = groundY(x, z);
    this.hooks.scare && this.hooks.scare(x, z, 7);
    for (const d of this.alive()) {
      const dist = Math.hypot(d.x - x, d.z - z);
      if (dist < 2.1) d.hit(Math.round(rand(20, 28)), (d.x - x) / Math.max(dist, 0.1), (d.z - z) / Math.max(dist, 0.1), 2.4);
    }
    this.burst(x, y + 0.7, z, 46, [1, 0.9, 0.45, 1], [1, 0.25, 0.05, 0], 7, 6);
    for (let k = 0; k < 14; k++) this.dust.emit({ x, y: y + 0.4, z, vx: rand(-1.2, 1.2), vy: rand(0.6, 1.8), vz: rand(-1.2, 1.2), life: rand(0.8, 1.4), s0: 0.6, s1: 1.8, c0: [0.35, 0.3, 0.28, 0.5], c1: [0.4, 0.38, 0.35, 0] });
    this.ring(x, z, 4.4, 0xff9a40, 0.36);
    const fl = this.billboard(this.t.glow, 3.4, 0xffe0a0, 1); fl.rotation.x = -PITCH; fl.position.set(x, y + 0.9, z); this.scene.add(fl); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / 0.22; if (k >= 1) { this.dispose(fl); return false; } fl.material.opacity = 1 - k; fl.scale.setScalar(3.4 + k * 2); return true; });
    this.burstLight.position.set(x, y + 1, z); this.burstT = 0.3; this.burstPeak = 14;
    this.hooks.shake(0.14); this.hooks.hitstop(0.05); this.hooks.flash(0.1);
  }
  ring(x, z, radius, color, dur, y = 0.07) {
    const m = this.flat(this.t.ring, 1, color, 0.95, y); m.position.x = x; m.position.z = z; this.scene.add(m); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / dur; if (k >= 1) { this.dispose(m); return false; } const e = 1 - (1 - k) ** 3; m.scale.set(0.6 + radius * e, 0.6 + radius * e, 1); m.material.opacity = 0.95 * (1 - k); return true; });
  }
  burst(x, y, z, n, c0, c1, speed, grav = 3) {
    for (let i = 0; i < n; i++) {
      const th = Math.random() * 6.283, ph = Math.random() * 3.1416 - 1.2, s = rand(0.35, 1) * speed;
      this.sparks.emit({ x, y, z, vx: Math.cos(th) * Math.cos(ph) * s, vy: Math.abs(Math.sin(ph)) * s * 0.9 + 0.5, vz: Math.sin(th) * Math.cos(ph) * s, life: rand(0.35, 0.8), s0: rand(0.16, 0.3), s1: 0, c0, c1, g: grav, drag: 1.2 });
    }
  }

  // 3) Lướt Gió
  dashSkill(ui) {
    this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 4.5);
    const m = this.inputDir(ui) || this.face;
    const l = Math.hypot(m.x, m.z) || 1, a = { x: m.x / l, z: m.z / l };
    this.face2(a);
    this.setPose('dash', 0.22); this.lock = 0.22;
    this.dashState = { dx: a.x, dz: a.z, t: 0, dur: 0.22, dist: 5.4 };
    const y = groundY(this.pos.x, this.pos.z);
    for (let i = 0; i < 12; i++) this.dust.emit({ x: this.pos.x + rand(-0.3, 0.3), y: y + 0.1, z: this.pos.z + rand(-0.2, 0.2), vx: -a.x * rand(0.5, 2) + rand(-0.6, 0.6), vy: rand(0.2, 0.9), vz: -a.z * rand(0.5, 2) + rand(-0.6, 0.6), life: rand(0.4, 0.8), s0: 0.35, s1: 0.9, c0: [0.8, 0.72, 0.55, 0.6], c1: [0.8, 0.72, 0.55, 0] });
  }
  spawnGhost() {
    const { tex, cols, rows } = this.atlas, t = tex.clone(); t.needsUpdate = true;
    t.repeat.copy(tex.repeat); t.offset.copy(tex.offset);
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ map: t, color: 0x7fd0ff, transparent: true, opacity: 0.7, alphaTest: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.copy(this.mesh.position); m.rotation.copy(this.mesh.rotation); m.scale.copy(this.mesh.scale);
    this.scene.add(m); let life = 0;
    this.addFx((dt) => { life += dt; const k = life / 0.3; if (k >= 1) { this.scene.remove(m); m.material.dispose(); t.dispose(); return false; } m.material.opacity = 0.65 * (1 - k); return true; });
  }
  updateDash(dt) {
    const d = this.dashState; if (!d) return;
    d.t += dt;
    const total = Math.min(dt, d.dur - (d.t - dt)); const step = (d.dist / d.dur) * Math.max(0, total);
    const sub = Math.ceil(step / 0.2) || 1;
    for (let i = 0; i < sub; i++) this.tryMove((d.dx * step) / sub, (d.dz * step) / sub);
    this.ghostT -= dt;
    if (this.ghostT <= 0) { this.ghostT = 0.035; this.spawnGhost(); }
    const y = groundY(this.pos.x, this.pos.z);
    this.dust.emit({ x: this.pos.x, y: y + 0.15, z: this.pos.z, vx: rand(-0.4, 0.4), vy: rand(0.2, 0.6), vz: rand(-0.4, 0.4), life: 0.5, s0: 0.3, s1: 0.8, c0: [0.85, 0.78, 0.6, 0.5], c1: [0.85, 0.78, 0.6, 0] });
    if (d.t >= d.dur) { this.dashState = null; this.setPose('idle', 0); }
  }

  // 4) Phượng Hoàng Bùng Nổ
  ultimate() {
    this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 9);
    const a = { x: this.face.x, z: this.face.z };
    this.setPose('cast', 0.62); this.lock = 1.05;
    const cx = this.pos.x, cz = this.pos.z, y = groundY(cx, cz);
    this.ultState = { t: 0, fired: false, cx, cz };
    const rune = this.flat(this.t.rune, 1, 0xff8a3a, 0, 0.07); rune.position.x = cx; rune.position.z = cz; this.scene.add(rune);
    const aura = this.billboard(this.t.glow, 4, 0xffa050, 0); aura.rotation.x = -PITCH; aura.position.set(cx, y + 1.2, cz); this.scene.add(aura);
    let t = 0;
    this.addFx((dt) => {
      t += dt;
      const k = Math.min(1, t / 0.6);
      if (t > 1.2) { this.dispose(rune); this.dispose(aura); return false; }
      const fade = t < 0.6 ? Math.min(1, t / 0.15) : Math.max(0, 1 - (t - 0.6) / 0.6);
      rune.scale.setScalar(2 + 7 * (1 - (1 - k) ** 2)); rune.rotation.z += dt * 2.6; rune.material.opacity = 0.9 * fade;
      aura.material.opacity = (t < 0.6 ? k : Math.max(0, 1 - (t - 0.6) / 0.25)) * 0.8; aura.scale.setScalar(3 + k * 2.2);
      if (t < 0.6) for (let i = 0; i < 3; i++) { // hạt lửa xoáy vào tâm
        const th = Math.random() * 6.283, r = rand(2.4, 3.6);
        this.sparks.emit({ x: cx + Math.cos(th) * r, y: y + 0.1, z: cz + Math.sin(th) * r, vx: -Math.cos(th) * r * 1.6, vy: rand(1.5, 3.2), vz: -Math.sin(th) * r * 1.6, life: 0.55, s0: 0.2, s1: 0, c0: [1, 0.75, 0.3, 1], c1: [1, 0.3, 0.05, 0], drag: 0.5 });
      }
      return true;
    });
    this.hooks.shake(0.04);
    this.later(0.62, () => { this.setPose('slash', 0.44); this.fireNova(cx, cz); });
    this.later(1.05, () => { this.ultState = null; });
  }
  fireNova(cx, cz) {
    const y = groundY(cx, cz);
    for (const d of this.alive()) {
      const dist = Math.hypot(d.x - cx, d.z - cz);
      if (dist < 4.8) d.hit(Math.round(rand(44, 54)), (d.x - cx) / Math.max(dist, 0.1), (d.z - cz) / Math.max(dist, 0.1), 3.4, true);
    }
    this.ring(cx, cz, 10, 0xffb050, 0.5); this.ring(cx, cz, 7, 0xff5a20, 0.4, 0.09);
    // Cột lửa
    for (let i = 0; i < 14; i++) {
      const ring = i < 6 ? 1.7 : 3.4, n = i < 6 ? 6 : 8, k = i < 6 ? i : i - 6;
      const th = (k / n) * 6.283 + (i < 6 ? 0 : 0.3), px = cx + Math.cos(th) * ring, pz = cz + Math.sin(th) * ring;
      const m = new THREE.Mesh(this.quad, new THREE.MeshBasicMaterial({ map: this.t.pillar, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0, fog: false, color: 0xff8a40 }));
      const w = 1.5, hgt = 5.2; m.position.set(px, groundY(px, pz), pz); m.rotation.x = TILT; this.scene.add(m);
      let t = -(i < 6 ? 0.0 : 0.1) - Math.random() * 0.08;
      this.addFx((dt) => {
        t += dt; if (t < 0) return true;
        const k2 = t / 0.7; if (k2 >= 1) { this.dispose(m); return false; }
        const grow = Math.min(1, t / 0.14);
        m.scale.set(w * (1 - k2 * 0.3), hgt * grow, 1); m.position.y = groundY(px, pz) + (hgt * grow) / 2;
        m.material.opacity = 0.8 * (k2 < 0.25 ? 1 : 1 - (k2 - 0.25) / 0.75);
        return true;
      });
    }
    this.burst(cx, y + 0.4, cz, 90, [1, 0.85, 0.4, 1], [1, 0.25, 0.05, 0], 10, 2.5);
    for (let k = 0; k < 22; k++) this.dust.emit({ x: cx + rand(-2, 2), y: y + 0.3, z: cz + rand(-2, 2), vx: rand(-1.5, 1.5), vy: rand(1, 2.8), vz: rand(-1.5, 1.5), life: rand(1, 1.8), s0: 0.8, s1: 2.4, c0: [0.3, 0.26, 0.24, 0.45], c1: [0.38, 0.34, 0.3, 0] });
    // vết cháy xém trên mặt đất
    const scorch = this.flat(this.t.shadow, 9, 0x000000, 0, 0.055); scorch.material.blending = THREE.NormalBlending; scorch.position.x = cx; scorch.position.z = cz; this.scene.add(scorch);
    let st = 0; this.addFx((dt) => { st += dt; if (st > 6) { this.dispose(scorch); return false; } scorch.material.opacity = Math.min(0.85, st * 3) * (st > 4 ? (6 - st) / 2 : 1); return true; });
    this.burstLight.position.set(cx, y + 1.5, cz); this.burstT = 0.7; this.burstPeak = 20;
    this.hooks.shake(0.5); this.hooks.hitstop(0.09); this.hooks.flash(0.55);
  }

  // ------------------------------------------------------------------ Cập nhật
  update(dt, ui) {
    for (let i = 0; i < 4; i++) this.cd[i] = Math.max(0, this.cd[i] - dt);
    this.lock = Math.max(0, this.lock - dt);
    this.poseT = Math.max(0, this.poseT - dt);
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }

    // Di chuyển
    this.moving = false;
    if (this.dashState) this.updateDash(dt);
    else if (this.lock <= 0 && !this.dead) {
      const m = ui.move(), mag = Math.min(1, Math.hypot(m.x, m.z));
      if (mag > 0.12) {
        const l = Math.hypot(m.x, m.z), dx = m.x / l, dz = m.z / l, sp = SPEED * mag;
        this.tryMove(dx * sp * dt, dz * sp * dt);
        this.face2({ x: dx, z: dz }); this.moving = true; this.walkT += dt * (0.6 + mag * 0.6);
      }
    }
    const targetY = groundY(this.pos.x, this.pos.z);
    this.pos.y += (targetY - this.pos.y) * Math.min(1, dt * 14);

    // Chọn khung hình
    let pose;
    if (this.poseT > 0) {
      const k = 1 - this.poseT / this.poseDur;
      if (this.pose === 'slash') pose = k < 0.22 ? 'slash0' : k < 0.62 ? 'slash' : 'slash2';
      else if (this.pose === 'cast') pose = k < 0.45 ? 'cast0' : 'cast';
      else pose = this.pose;
    } else if (this.moving) pose = 'walk' + (Math.floor(this.walkT * 7) % 4);
    else pose = Math.floor(performance.now() / 520) % 2 ? 'idle2' : 'idle';
    const ax = Math.abs(this.face.x), az = Math.abs(this.face.z);
    const row = az > ax * 1.15 ? (this.face.z > 0 ? 1 : 2) : 0;
    this.setFrame(row, A.POSES.indexOf(pose));
    this.mesh.scale.x = this.flip;
    const bob = !this.poseT && this.moving ? 0 : (pose === 'idle' ? Math.sin(performance.now() / 420) * 0.012 : 0);
    this.mesh.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.shadow.position.set(this.pos.x, this.pos.y + 0.03, this.pos.z + 0.05);

    // Năng lượng: hồi dần sau khi ngừng dùng chiêu, nhanh hơn gần lửa trại
    this.enT = (this.enT ?? 0) + dt;
    if (!this.dead && this.enT > 0.6) {
      const nearF = Math.hypot(this.pos.x - this.world.fireX, this.pos.z - this.world.fireZ) < 3.4;
      this.en = Math.min(this.maxEn, this.en + (nearF ? 22 : 11) * dt);
    }
    // Máu: nháy khi bị đánh, hồi gần lửa trại / sau một lúc không bị đánh, ngã khi hết máu
    this.invuln = Math.max(0, this.invuln - dt); this.sinceHit += dt;
    if (!this.dead) {
      const nearFire = Math.hypot(this.pos.x - this.world.fireX, this.pos.z - this.world.fireZ) < 3.4;
      if (nearFire) this.heal(12 * dt); else if (this.sinceHit > 4) this.heal(2 * dt);
      this.mesh.visible = !(this.invuln > 0 && Math.floor(this.invuln * 14) % 2);
    } else {
      this.mesh.visible = true; this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, -this.flip * 1.45, Math.min(1, dt * 8));
      this.deadT -= dt; if (this.deadT <= 0) this.respawn();
    }

    // Năng lượng lửa quanh nhân vật (mạnh hơn khi dùng chiêu / chạy / lướt)
    const wantE = this.ultState ? 1 : this.dashState ? 0.85 : this.poseT > 0 ? 0.8 : this.moving ? 0.5 : 0.32;
    this.energy += (wantE - this.energy) * Math.min(1, dt * 6);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260);
    const e = this.energy, py = this.pos.y, tt = performance.now() / 1000;
    this.auraG.position.set(this.pos.x, py + 0.7, this.pos.z + 0.05);
    this.wisps.forEach((w, i) => {
      const k = Math.floor(tt * 8 + w.ph) % 4, f = 0.6 + 0.4 * Math.sin(tt * 11 + w.ph * 3);
      w.m.material.map = world_flames(this)[k];
      w.m.position.set(w.ox * this.flip, w.oy + 0.1 * Math.sin(tt * 3 + w.ph), 0);
      w.m.scale.set(0.34 + 0.3 * e, 0.5 + 0.5 * e, 1);
      w.m.material.opacity = (0.06 + 0.3 * e) * f;
    });
    this.auraLight.position.set(this.pos.x, py + 1.1, this.pos.z + 0.4); this.auraLight.intensity = 0.2 + 1.0 * e;
    this.emberT -= dt;
    if (this.emberT <= 0) {
      this.emberT = 0.2 - 0.14 * e;
      this.sparks.emit({ x: this.pos.x + (Math.random() - 0.5) * 0.8, y: py + 0.2 + Math.random() * 1.0, z: this.pos.z + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 0.5, vy: 0.7 + Math.random() * (0.8 + e), vz: (Math.random() - 0.5) * 0.3, life: 0.7 + Math.random() * 0.7,
        s0: 0.05 + 0.03 * e, s1: 0.01, c0: [1, 0.7, 0.3, 0.8], c1: [1, 0.25, 0.05, 0], drag: 0.3 });
    }

    // Hiệu ứng
    for (let i = this.fx.length - 1; i >= 0; i--) if (!this.fx[i](dt)) this.fx.splice(i, 1);
    this.updateProjectiles(dt);
    if (this.burstT > 0) { this.burstT -= dt; this.burstLight.intensity = Math.max(0, this.burstT) / 0.5 * this.burstPeak; } else this.burstLight.intensity = 0;
    this.sparks.update(dt); this.dust.update(dt);
    for (const d of this.dummies) d.update(dt);
  }
}

// ---------------------------------------------------------------------- Hình nộm
class Dummy {
  constructor(hero, x, z) {
    this.hero = hero; this.x = x; this.z = z; this.max = 140; this.hp = this.max; this.alive = true;
    this.wobble = 0; this.flash = 0; this.respawn = 0; this.showT = 0; this.knock = { x: 0, z: 0, t: 0 };
    const w = hero.world;
    this.mesh = w.sprite(hero.dummyTex, 1.6, 2.2);
    this.mesh.position.set(x, 0, z); hero.scene.add(this.mesh);
    this.base = this.mesh.material.color.clone();
    this.col = w.circle(x, z, 0.45);
    this.shadow = w.blobShadow(x, z + 0.1, 0.8);
    this.bar = document.createElement('div'); this.bar.className = 'hpbar'; this.bar.innerHTML = '<i></i>';
    document.getElementById('fx-layer').appendChild(this.bar);
    this.fill = this.bar.firstChild;
  }
  hit(dmg, dx, dz, knock = 1.2, crit = false) {
    this.hp -= dmg; this.wobble = 0.55; this.flash = 0.16; this.showT = 3; this.knock = { x: dx, z: dz, t: 0.18, p: knock };
    this.hero.hooks.damageNumber(this.x, 2.3, this.z, dmg, crit);
    if (this.hp <= 0) {
      this.alive = false; this.respawn = 3.2; this.mesh.visible = false; this.shadow.visible = false; this.col.r = 0;
      this.hero.burst(this.x, 1.0, this.z, 40, [1, 0.9, 0.5, 1], [1, 0.35, 0.1, 0], 6);
      for (let k = 0; k < 16; k++) this.hero.dust.emit({ x: this.x + rand(-0.4, 0.4), y: 0.6 + rand(0, 1.2), z: this.z + rand(-0.4, 0.4), vx: rand(-1.5, 1.5), vy: rand(0.5, 2), vz: rand(-1.5, 1.5), life: rand(0.7, 1.2), s0: 0.3, s1: 0.8, c0: [0.85, 0.7, 0.4, 0.9], c1: [0.7, 0.55, 0.3, 0], g: 3 });
    }
  }
  update(dt) {
    if (!this.alive) {
      this.respawn -= dt;
      if (this.respawn <= 0) { this.alive = true; this.hp = this.max; this.mesh.visible = true; this.shadow.visible = true; this.col.r = 0.45; this.mesh.scale.set(0.1, 0.1, 1); this.showT = 0; this.flash = 0; this.base.copy(this.mesh.material.color); }
    } else {
      const s = this.mesh.scale.x; if (s < 1) { const n = Math.min(1, s + dt * 4); this.mesh.scale.set(n, n, 1); }
      this.wobble = Math.max(0, this.wobble - dt);
      this.mesh.rotation.z = Math.sin(this.wobble * 28) * this.wobble * 0.32;
      if (this.knock.t > 0) { this.knock.t -= dt; this.mesh.position.x = this.x + this.knock.x * this.knock.p * 0.12 * Math.sin((this.knock.t / 0.18) * Math.PI); this.mesh.position.z = this.z + this.knock.z * this.knock.p * 0.12 * Math.sin((this.knock.t / 0.18) * Math.PI); }
      else this.mesh.position.set(this.x, 0, this.z);
      if (this.flash > 0) { this.flash -= dt; this.mesh.material.color.setRGB(2.2, 2.0, 1.8); }
    }
    this.showT = Math.max(0, this.showT - dt);
    // thanh máu (DOM)
    if (this.alive && (this.showT > 0 || this.hp < this.max)) {
      const p = this.hero.hooks.project(this.x, 2.55, this.z);
      this.bar.style.display = 'block'; this.bar.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      this.fill.style.width = (Math.max(0, this.hp) / this.max) * 100 + '%';
      this.bar.style.opacity = this.showT > 0 ? 1 : 0.55;
    } else this.bar.style.display = 'none';
  }
}
