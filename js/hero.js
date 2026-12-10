/* Nhân vật Aric (Kiếm sĩ Lửa): di chuyển, 4 kỹ năng, hình nộm tập bắn, hiệu ứng chiêu thức. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import { TILT, PITCH, DUMMY_SPOTS, groundY, PLAY } from './world.js';
import { Particles } from './fx.js';

export const SKILLS = [
  { name: 'Chém Nguyệt', desc: 'Một nhát chém hình trăng khuyết trước mặt', cd: 0.7 },
  { name: 'Cầu Lửa', desc: 'Bắn quả cầu lửa, nổ lan khi trúng đích', cd: 2.4 },
  { name: 'Lướt Gió', desc: 'Lao nhanh về phía trước, để lại tàn ảnh', cd: 2.8 },
  { name: 'Phượng Hoàng Bùng Nổ', desc: 'Dồn lực rồi bùng nổ cột lửa diện rộng', cd: 9 },
];

export const SKILLS_TRUNG = [
  { name: 'Chém kiếm', desc: 'Combo 3 nhát, nhát cuối đẩy lùi', cd: 0.28 },
  { name: 'Tia sáng', desc: 'Chỉa kiếm bắn tia sáng liên tục 2,5 giây, chạm vật cản thì phản ngược lại', cd: 5 },
  { name: 'Lao quang', desc: 'Bắn vệt sáng rồi dịch chuyển tới cuối vệt hoặc sát vật cản', cd: 4 },
  { name: 'Bừng Sáng', desc: 'Bay lên, chỉa kiếm xuống bắn 3 tia liên tục trong 4,5 giây', cd: 20 },
];
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
const SPEED = 4.4;
const SUN = new THREE.Color(1.0, 0.96, 0.86);
const rand = (a, b) => a + Math.random() * (b - a);

export class Hero {
  constructor(scene, world, hooks) {
    this.scene = scene; this.world = world; this.hooks = hooks;
    this.pos = new THREE.Vector3(0.5, 0, 6.5);
    this.face = { x: 0, z: -1 };
    this.flip = 1;
    this.cds = { aric: [0, 0, 0, 0], trung: [0, 0, 0, 0] }; this.cd = this.cds.aric; this.kind = 'aric'; this.skills = SKILLS;
    this.comboI = 0; this.comboT = 0; this.chan = null; this.flyS = null; this.liftY = 0;
    this.lock = 0; this.pose = 'idle'; this.poseT = 0;
    this.walkT = 0; this.moving = false;
    this.timers = []; this.fx = []; this.projectiles = []; this.dashState = null; this.ultState = null; this.ghostT = 0;
    this.dummies = [];

    // Sprite nhân vật (atlas 6 tư thế x 3 hướng)
    this.atlases = { aric: A.makeHeroAtlas('aric'), trung: A.makeHeroAtlas('trung') }; this.atlas = this.atlases.aric;
    const w = A.FW / A.PPU, h = A.FH / A.PPU;
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2 - 3 / A.PPU, 0);
    this.geo = g;
    this.mat = new THREE.MeshBasicMaterial({ map: this.atlas.tex, alphaTest: 0.5, side: THREE.DoubleSide, color: SUN.clone() });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.rotation.x = TILT;
    scene.add(this.mesh);
    this.shadow = world.blobShadow(0, 0, 0.7);
    this.base = SUN.clone();
    world.tintables.push({ mesh: this.mesh, base: this.base });

    // Texture dùng chung cho hiệu ứng
    this.t = {
      glow: A.makeGlow(), crescent: A.makeCrescent(), ring: A.makeRing(), rune: A.makeRune(), pillar: A.makePillar(),
      fireball: A.makeFireball(), shadow: A.makeShadow(), beam: A.makeBeam(),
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
  setPose(p, t) { this.pose = p; this.poseT = t; }
  face2(a) { this.face = { x: a.x, z: a.z }; if (Math.abs(a.x) > 0.15) this.flip = a.x < 0 ? -1 : 1; }
  tryMove(dx, dz) {
    const w = this.world;
    if (!w.blocked(this.pos.x + dx, this.pos.z, 0.32)) this.pos.x += dx;
    if (!w.blocked(this.pos.x, this.pos.z + dz, 0.32)) this.pos.z += dz;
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
    if (this.cd[i] > 0 || this.lock > 0 || this.ultState || this.chan || this.flyS) return false;
    const set = this.kind === 'trung' ? [this.tSlash, this.tBeam, this.tDash, this.tFly] : [this.slash, this.fireball, this.dashSkill, this.ultimate];
    set[i].call(this, ui);
    this.cd[i] = this.skills[i].cd;
    return true;
  }
  // Đổi giữa Aric và Trung (người giữ ngọn đèn)
  switchTo(kind) {
    if (this.kind === kind || this.lock > 0 || this.chan || this.flyS || this.dashState || this.ultState) return false;
    this.kind = kind; this.atlas = this.atlases[kind]; this.mat.map = this.atlas.tex; this.mat.needsUpdate = true;
    this.skills = kind === 'trung' ? SKILLS_TRUNG : SKILLS; this.cd = this.cds[kind]; this.comboI = 0; this.comboT = 0;
    this.burst(this.pos.x, 1.1, this.pos.z, 30, kind === 'trung' ? [1, 0.9, 0.5, 1] : [1, 0.6, 0.3, 1], [1, 0.4, 0.1, 0], 5);
    this.ring(this.pos.x, this.pos.z, 3, kind === 'trung' ? 0xffe08a : 0xff9a40, 0.4); this.hooks.flash(0.15);
    return true;
  }

  // 1) Chém Nguyệt
  slash() {
    const a = this.aim(3.4, 70); this.face2(a);
    this.setPose('slash', 0.34); this.lock = 0.34;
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

  // ================================================================== Kỹ năng của Trung
  // Tia bắn thẳng từ (x,z) theo (dx,dz); quái và hình nộm xuyên qua được, tường/vật cản chặn lại và trả về pháp tuyến
  rayMarch(x, z, dx, dz, max) {
    const w = this.world, saved = this.dummies.map((d) => d.col.r); this.dummies.forEach((d) => { d.col.r = 0; });
    let t = 0, hit = false, nx = 0, nz = 0; const step = 0.08;
    while (t < max) {
      if (w.blocked(x + dx * (t + step), z + dz * (t + step), 0.05)) {
        hit = true; const px = x + dx * t, pz = z + dz * t, fx = !w.blocked(px + dx * step, pz, 0.05), fz = !w.blocked(px, pz + dz * step, 0.05);
        if (fx && !fz) { nx = 0; nz = -Math.sign(dz) || 1; } else if (fz && !fx) { nx = -Math.sign(dx) || 1; nz = 0; } else { nx = -dx; nz = -dz; }
        break;
      }
      t += step;
    }
    this.dummies.forEach((d, i) => { d.col.r = saved[i]; });
    return { t, hit, nx, nz };
  }
  beamPath(a, maxLen, bounces) {
    const segs = []; let x = this.pos.x + a.x * 0.8, z = this.pos.z + a.z * 0.8, dx = a.x, dz = a.z, left = maxLen;
    for (let k = 0; k <= bounces && left > 0.1; k++) {
      const h = this.rayMarch(x, z, dx, dz, left);
      segs.push({ x0: x, z0: z, x1: x + dx * h.t, z1: z + dz * h.t, dx, dz, len: h.t, hit: h.hit });
      left -= h.t; if (!h.hit) break;
      const dot = dx * h.nx + dz * h.nz; x += dx * h.t + h.nx * 0.12; z += dz * h.t + h.nz * 0.12; dx -= 2 * dot * h.nx; dz -= 2 * dot * h.nz;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    }
    return segs;
  }
  stripe(color, y) {
    const m = new THREE.Mesh(this.quad, new THREE.MeshBasicMaterial({ map: this.t.beam, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.visible = false; this.scene.add(m); return m;
  }
  placeStripe(m, sg, width, op) {
    m.visible = sg.len > 0.05; m.position.set((sg.x0 + sg.x1) / 2, m.position.y, (sg.z0 + sg.z1) / 2); m.rotation.z = Math.atan2(-sg.dz, sg.dx); m.scale.set(sg.len + 0.3, width, 1); m.material.opacity = op;
  }
  tSlash() {
    const i = this.comboT > 0 ? this.comboI : 0, a = this.aim(3.4, 70); this.face2(a);
    this.comboI = (i + 1) % 3; this.comboT = 0.8;
    const dmg = [10, 10, 20][i], range = [2.5, 2.5, 3.0][i], knock = [0.5, 0.5, 2.6][i];
    this.setPose('slash', 0.28); this.lock = 0.26; this.tryMove(a.x * [0.2, 0.2, 0.5][i], a.z * [0.2, 0.2, 0.5][i]);
    const o = this.pos.clone();
    this.later(0.07, () => {
      let hit = 0;
      for (const d of this.alive()) {
        const dx = d.x - o.x, dz = d.z - o.z, dist = Math.hypot(dx, dz); if (dist > range) continue;
        if ((dx * a.x + dz * a.z) / Math.max(dist, 0.001) < Math.cos(THREE.MathUtils.degToRad(70)) && dist > 0.9) continue;
        d.hit(dmg, a.x, a.z, knock, i === 2); hit++; this.burst(d.x, 1.0, d.z, i === 2 ? 22 : 10, [1, 0.92, 0.5, 1], [1, 0.6, 0.15, 0], 4.5);
      }
      if (hit) { this.hooks.hitstop(i === 2 ? 0.09 : 0.05); this.hooks.shake(i === 2 ? 0.16 : 0.06); }
    });
    const ang = Math.atan2(-a.z * 0.65, a.x), size = i === 2 ? 4.4 : 3.4, grp = new THREE.Group(), m = this.billboard(this.t.crescent, size, i === 2 ? 0xfff0a0 : 0xffd35a, 0);
    grp.add(m); grp.rotation.x = -PITCH; grp.position.set(this.pos.x + a.x * 1.15, groundY(this.pos.x, this.pos.z) + 0.95, this.pos.z + a.z * 1.15); this.scene.add(grp);
    let t = 0, sgn = i % 2 ? -1 : 1;
    this.addFx((dt) => { t += dt; const k = t / 0.24; if (k >= 1) { this.scene.remove(grp); m.material.dispose(); return false; } m.scale.set(size * (0.7 + 0.5 * k), size * (0.7 + 0.5 * k), 1); m.rotation.z = ang + sgn * (0.55 - 1.1 * k); m.material.opacity = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8; return true; });
  }
  tBeam() {
    const a = this.aim(12, 40); this.face2(a);
    this.chan = { t: 0, dur: 2.5, tick: 0, a, bounces: 4, width: 0.8, dmg: 8, meshes: Array.from({ length: 5 }, () => [this.stripe(0xffc040, 0.9), this.stripe(0xffffff, 0.92)]) };
    this.lock = 2.6; this.hooks.shake(0.06);
  }
  updateChan(dt) {
    const c = this.chan; c.t += dt; this.lock = Math.max(this.lock, 0.1); this.setPose('point', 0.1);
    const segs = this.beamPath(c.a, 24, c.bounces), on = c.t >= 0.15, w = on ? (0.9 + 0.12 * Math.sin(c.t * 45)) * Math.min(1, (c.t - 0.15) / 0.1) * Math.max(0, Math.min(1, (c.dur - c.t) / 0.25)) : 0;
    c.meshes.forEach(([wide, core], k) => { const sg = segs[k]; if (!sg || !on) { wide.visible = core.visible = false; return; } this.placeStripe(wide, sg, 1.7 * w, 0.8); this.placeStripe(core, sg, 0.55 * w, 1); });
    if (on) {
      for (const sg of segs) { const d = Math.random() * sg.len; this.sparks.emit({ x: sg.x0 + sg.dx * d, y: 0.9 + rand(-0.2, 0.2), z: sg.z0 + sg.dz * d, vx: rand(-0.6, 0.6), vy: rand(0, 0.6), vz: rand(-0.6, 0.6), life: 0.35, s0: 0.2, s1: 0, c0: [1, 0.9, 0.45, 1], c1: [1, 0.5, 0.1, 0] }); if (sg.hit) this.burst(sg.x1, 0.9, sg.z1, 2, [1, 0.9, 0.5, 1], [1, 0.4, 0.1, 0], 3); }
      c.tick -= dt;
      if (c.tick <= 0) { c.tick = 0.25; for (const d of this.alive()) for (const sg of segs) if (distSeg(d.x, d.z, sg.x0, sg.z0, sg.x1, sg.z1) <= c.width / 2 + 0.45) { d.hit(c.dmg, sg.dx, sg.dz, 0.4); break; } this.hooks.shake(0.03); }
    }
    if (c.t >= c.dur) { for (const [a, b] of c.meshes) { this.scene.remove(a); this.scene.remove(b); a.material.dispose(); b.material.dispose(); } this.chan = null; this.lock = 0.05; }
  }
  tDash(ui) {
    const m = this.inputDir(ui) || this.face, l = Math.hypot(m.x, m.z) || 1, a = { x: m.x / l, z: m.z / l }; this.face2(a);
    const h = this.rayMarch(this.pos.x, this.pos.z, a.x, a.z, 8.4), len = Math.max(0, Math.min(8, h.t - 0.35)), sx = this.pos.x, sz = this.pos.z, ex = sx + a.x * len, ez = sz + a.z * len;
    this.setPose('dash', 0.25); this.lock = 0.25;
    for (const d of this.alive()) if (distSeg(d.x, d.z, sx, sz, ex, ez) <= 0.9 + 0.45) { d.hit(30, a.x, a.z, 1.6, true); this.burst(d.x, 1, d.z, 16, [1, 0.9, 0.5, 1], [1, 0.4, 0.1, 0], 5); this.hooks.hitstop(0.05); }
    const sg = { x0: sx, z0: sz, x1: ex, z1: ez, dx: a.x, dz: a.z, len }, wide = this.stripe(0xffc040, 0.9), core = this.stripe(0xffffff, 0.92); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / 0.4; if (k >= 1) { for (const q of [wide, core]) { this.scene.remove(q); q.material.dispose(); } return false; } this.placeStripe(wide, sg, 1.8 * (1 - k * 0.7), 0.8 * (1 - k)); this.placeStripe(core, sg, 0.55 * (1 - k * 0.7), 1 - k); return true; });
    for (let k = 0; k < 6; k++) { const f = k / 6; this.mesh.position.set(sx + (ex - sx) * f, this.pos.y, sz + (ez - sz) * f); this.spawnGhost(); }
    this.pos.x = ex; this.pos.z = ez; this.burst(ex, 1, ez, 24, [1, 0.92, 0.5, 1], [1, 0.45, 0.1, 0], 5); this.hooks.shake(0.12);
  }
  tFly() {
    this.flyS = { t: 0, dur: 4.5, rx: this.pos.x + this.face.x * 2, rz: this.pos.z + this.face.z * 2, acc: 0, ph: 0 };
    const r = this.flat(this.t.ring, 1.9, 0xffd35a, 0.9, 0.08); r.position.set(this.flyS.rx, 0.08, this.flyS.rz); this.scene.add(r); this.flyS.ret = r;
    this.lock = 5; this.burst(this.pos.x, 1, this.pos.z, 40, [1, 0.9, 0.5, 1], [1, 0.5, 0.1, 0], 6); this.hooks.flash(0.3);
  }
  updateFly(dt, ui) {
    const f = this.flyS, m = ui.move(); f.t += dt; this.lock = Math.max(this.lock, 0.1); this.setPose('fly', 0.1);
    f.rx = Math.max(PLAY.xmin, Math.min(PLAY.xmax, f.rx + m.x * 7 * dt)); f.rz = Math.max(PLAY.zmin, Math.min(PLAY.zmax, f.rz + m.z * 7 * dt));
    f.ret.position.set(f.rx, 0.08, f.rz); f.ret.rotation.z += dt * 1.8; f.ret.scale.setScalar(1.9 + Math.sin(f.t * 12) * 0.1);
    const to = { x: f.rx - this.pos.x, z: f.rz - this.pos.z }; if (Math.hypot(to.x, to.z) > 0.2) this.face2(to);
    f.acc += dt;
    while (f.acc >= 1 / 3 && f.t < f.dur - 0.2) { f.acc -= 1 / 3; f.ph += 0.9; for (let k = 0; k < 3; k++) { const an = f.ph + k * 2.094; this.skyBeam(f.rx + Math.cos(an) * 0.8, f.rz + Math.sin(an) * 0.8); } }
    if (f.t >= f.dur) { this.scene.remove(f.ret); f.ret.material.dispose(); this.flyS = null; this.lock = 0.2; this.burst(this.pos.x, 1, this.pos.z, 20, [1, 0.9, 0.5, 1], [1, 0.5, 0.1, 0], 4); }
  }
  skyBeam(x, z) {
    for (const d of this.alive()) if (Math.hypot(d.x - x, d.z - z) <= 0.7 + 0.45) d.hit(8, d.x - x, d.z - z, 0.3);
    const y = groundY(x, z), m = new THREE.Mesh(this.quad, new THREE.MeshBasicMaterial({ map: this.t.pillar, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9, fog: false, color: 0xffe08a }));
    m.position.set(x, y + 3, z); m.rotation.x = TILT; m.scale.set(0.9, 6, 1); this.scene.add(m);
    const fl = this.billboard(this.t.glow, 2.2, 0xfff0b0, 0.9); fl.rotation.x = -PITCH; fl.position.set(x, y + 0.4, z); this.scene.add(fl);
    this.burst(x, y + 0.3, z, 6, [1, 0.92, 0.5, 1], [1, 0.5, 0.1, 0], 3); let t = 0;
    this.addFx((dt) => { t += dt; const k = t / 0.16; if (k >= 1) { this.scene.remove(m); m.material.dispose(); this.dispose(fl); return false; } m.material.opacity = 0.9 * (1 - k); fl.material.opacity = 0.9 * (1 - k); m.scale.x = 0.9 * (1 - 0.4 * k); return true; });
    this.hooks.shake(0.03);
  }

  // ------------------------------------------------------------------ Cập nhật
  update(dt, ui) {
    for (const k in this.cds) for (let i = 0; i < 4; i++) this.cds[k][i] = Math.max(0, this.cds[k][i] - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    if (this.chan) this.updateChan(dt);
    if (this.flyS) this.updateFly(dt, ui);
    this.liftY += ((this.flyS ? 2.2 : 0) - this.liftY) * Math.min(1, dt * 8);
    this.lock = Math.max(0, this.lock - dt);
    this.poseT = Math.max(0, this.poseT - dt);
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }

    // Di chuyển
    this.moving = false;
    if (this.dashState) this.updateDash(dt);
    else if (this.lock <= 0) {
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
    let pose = this.poseT > 0 ? this.pose : this.moving ? (Math.floor(this.walkT * 6) % 2 ? 'walk1' : 'walk0') : 'idle';
    const ax = Math.abs(this.face.x), az = Math.abs(this.face.z);
    const row = az > ax * 1.15 ? (this.face.z > 0 ? 1 : 2) : 0;
    this.setFrame(row, A.POSES.indexOf(pose));
    this.mesh.scale.x = this.flip;
    const bob = !this.poseT && this.moving ? Math.abs(Math.sin(this.walkT * 6 * Math.PI)) * 0.04 : (pose === 'idle' ? Math.sin(performance.now() / 420) * 0.012 : 0);
    this.mesh.position.set(this.pos.x, this.pos.y + bob + this.liftY, this.pos.z);
    this.shadow.position.set(this.pos.x, this.pos.y + 0.03, this.pos.z + 0.05);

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
