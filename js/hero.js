/* Nhân vật Aric (Kiếm sĩ Lửa): di chuyển, 4 kỹ năng, hình nộm tập bắn, hiệu ứng chiêu thức. */
import * as THREE from '../lib/three.module.min.js';
import * as A from './art.js';
import * as B from './art2.js';
import * as H from './heroart.js';
import * as F from './fxart.js';
import { TILT, PITCH, DUMMY_SPOTS, groundY, PLAY } from './world.js';
import { Particles } from './fx.js';
import { Sound } from './sound.js';

export const SKILLS = [
  { name: 'Chém Nguyệt', cost: 0, desc: 'Một nhát chém hình trăng khuyết trước mặt', cd: 0.7 },
  { name: 'Cầu Lửa', cost: 18, desc: 'Bắn quả cầu lửa, nổ lan khi trúng đích', cd: 2.4 },
  { name: 'Lướt Gió', cost: 14, desc: 'Lao nhanh về phía trước, để lại tàn ảnh', cd: 2.8 },
  { name: 'Phượng Hoàng Bùng Nổ', cost: 55, desc: 'Dồn lực rồi bùng nổ cột lửa diện rộng', cd: 9 },
];

const SPEED = 4.4;
const SUN = new THREE.Color(1.0, 0.96, 0.86);
const rand = (a, b) => a + Math.random() * (b - a);
const SIN_P = Math.sin(PITCH), COS_P = Math.cos(PITCH);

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
    this.extraTargets = [];                // quái vật và mục tiêu khác (cùng giao diện với hình nộm)
    this.dmgMul = 1; this.lying = false; this.respawnAt = { x: 0.5, z: 6.5 };
    this.unlocked = [true, true, true, true];   // kĩ năng mở dần theo truyện

    // Sprite nhân vật (atlas 12 tư thế x 3 hướng, vẽ chi tiết hơn thế giới: 24 điểm ảnh / đơn vị)
    this.atlas = H.makeHeroAtlas();
    const w = H.HFW / H.HPPU, h = H.HFH / H.HPPU;
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2 - H.HFOOT / H.HPPU, 0);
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
      glow: A.makeGlow(), ring: A.makeRing(), pillar: A.makePillar(), shadow: A.makeShadow(),
      slash: F.makeSlashWave(), star: F.makeStarburst(), streak: F.makeStreak(), comet: F.makeComet(), rune: F.makeRune2(), phoenix: F.makePhoenix(),
    };
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.sparks = new Particles(scene, 1600, true);
    this.dust = new Particles(scene, 320, false);
    this.fbLight = new THREE.PointLight(0xff8a3a, 0, 9, 1.4); scene.add(this.fbLight);
    this.burstLight = new THREE.PointLight(0xffa040, 0, 16, 1.2); scene.add(this.burstLight);
    this.burstT = 0; this.burstPeak = 0;

    // Hình nộm tập bắn
    this.dummyTex = { dummy: A.makeDummy(), target: B.makeTarget() };
    DUMMY_SPOTS.forEach(([x, z, kind]) => this.dummies.push(new Dummy(this, x, z, kind)));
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

    // Ánh kiếm: ba quầng sáng dọc lưỡi + viên sáng ở mũi kiếm (tích lực khi niệm chiêu)
    this.bladeGlows = [0.18, 0.5, 0.85].map(() => this.spr(this.t.glow, 1, 1, 0xff9a45, 0));
    this.orb = this.spr(this.t.glow, 1, 1, 0xffd490, 0);
    this.ghosts = []; this.hot = 0; this.lastTip = null; this.flameT = 0; this.chargeT = 0;
    this.row = 1; this.col = 0;
    this.setFrame(1, 0);
  }

  // ------------------------------------------------------------------ Tiện ích
  setFrame(row, col) {
    const { tex, cols, rows } = this.atlas;
    this.row = row; this.col = col;
    tex.repeat.set(1 / cols, 1 / rows);
    tex.offset.set(col / cols, 1 - (row + 1) / rows);
  }
  later(t, fn) { this.timers.push({ t, fn }); }
  addFx(fn) { this.fx.push(fn); }
  alive() { const a = this.dummies.filter((d) => d.alive); for (const d of this.extraTargets) if (d.alive && d.hittable !== false) a.push(d); return a; }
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
    if (this.hp <= 0) { this.dead = true; this.deadT = 2.4; this.dashState = null; this.ultState = null; Sound.die(); this.hooks.onDeath && this.hooks.onDeath(); } else Sound.hurt();
    return true;
  }
  heal(n) { if (!this.dead) this.hp = Math.min(this.maxHp, this.hp + n); }
  respawn() {
    this.dead = false; this.hp = this.maxHp; this.en = this.maxEn; this.invuln = 1.5; this.pos.set(this.respawnAt.x, 0, this.respawnAt.z); this.lock = 0; this.mesh.rotation.z = 0; this.lying = false;
    Sound.respawn(); this.hooks.onRespawn && this.hooks.onRespawn();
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

  // Sprite cộng sáng hướng về camera: grp đặt vị trí, m xoay trong mặt phẳng nhìn (theo hướng bay)
  spr(texture, w, h, color, opacity = 1) {
    const grp = new THREE.Group(); grp.rotation.x = -PITCH;
    const m = new THREE.Mesh(this.quad, new THREE.MeshBasicMaterial({
      map: texture, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false,
    }));
    m.renderOrder = 20; m.scale.set(w, h, 1); grp.add(m); this.scene.add(grp);
    return { grp, m };
  }
  kill(s) { this.scene.remove(s.grp); s.m.material.dispose(); }
  // Góc trên màn hình của một hướng đi trên mặt đất / một vector bất kỳ trong thế giới
  screenAng(dx, dz) { return Math.atan2(-dz * SIN_P, dx); }
  scr(dx, dy, dz) { return [dx, dy * COS_P - dz * SIN_P]; }
  // Chớp sáng phình to rồi tan
  pop(tx, x, y, z, s0, s1, color, dur, op = 1, rot = 0) {
    const s = this.spr(tx, s0, s0, color, op); s.grp.position.set(x, y, z); s.m.rotation.z = rot; let t = 0;
    this.addFx((dt) => {
      t += dt; const k = t / dur; if (k >= 1) { this.kill(s); return false; }
      s.m.scale.setScalar(s0 + (s1 - s0) * (1 - (1 - k) * (1 - k))); s.m.material.opacity = op * (1 - k * k); return true;
    });
    return s;
  }
  star(x, y, z, size, dur = 0.22, color = 0xfff0c0) { return this.pop(this.t.star, x, y, z, size * 0.55, size, color, dur, 1, Math.random() * 6.28); }
  // Vệt sáng mảnh (tia gió / vệt chém), đầu ở bên phải của texture
  streak(x, y, z, ang, len, wid, color, dur, op = 0.9) {
    const s = this.spr(this.t.streak, len, wid, color, op); s.grp.position.set(x, y, z); s.m.rotation.z = ang; let t = 0;
    this.addFx((dt) => { t += dt; const k = t / dur; if (k >= 1) { this.kill(s); return false; } s.m.material.opacity = op * (1 - k); s.m.scale.x = len * (1 - 0.3 * k); return true; });
  }
  // Vị trí chuôi và mũi kiếm trong thế giới, đúng theo khung hình đang hiển thị (kể cả khi lật hướng)
  swordPts() {
    const m = H.HERO_META[this.row][this.col];
    const P = (px, py) => this.mesh.localToWorld(new THREE.Vector3((px - H.HFW / 2) / H.HPPU, (H.GY - py) / H.HPPU, 0.04));
    return { base: P(m.bx, m.by), tip: P(m.tx, m.ty) };
  }

  // ------------------------------------------------------------------ Kỹ năng
  useSkill(i, ui) {
    if (this.dead || this.cd[i] > 0 || this.lock > 0 || this.ultState) return false;
    if (!this.unlocked[i]) { this.hooks.locked && this.hooks.locked(i); return false; }
    if (this.en < SKILLS[i].cost) { this.hooks.noEnergy && this.hooks.noEnergy(); Sound.noEnergy(); return false; }
    this.en -= SKILLS[i].cost; this.enT = 0; Sound.skill(i);
    [this.slash, this.fireball, this.dashSkill, this.ultimate][i].call(this, ui);
    this.cd[i] = SKILLS[i].cd;
    return true;
  }

  // 1) Chém Nguyệt: kiếm vung một đường sáng, bắn ra sóng chém hình trăng khuyết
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
        d.hit(Math.round(rand(16, 22) * this.dmgMul), a.x, a.z, 1.4); hit++;
        this.burst(d.x, 1.0, d.z, 18, [1, 0.95, 0.6, 1], [1, 0.4, 0.1, 0], 5);
        this.star(d.x, 1.15, d.z, 2.3, 0.24);
      }
      if (hit) { this.hooks.hitstop(0.06); this.hooks.shake(0.07); }
    });
    this.later(0.06, () => this.slashWave(origin, a));
  }
  slashWave(o, a) {
    const y0 = groundY(o.x, o.z) + 1.0, ang = this.screenAng(a.x, a.z);
    const mk = (w, color, op, delay, spd, rot0) => {
      const s = this.spr(this.t.slash, w, w, color, 0); s.m.rotation.z = ang; let t = -delay;
      this.addFx((dt) => {
        t += dt; if (t < 0) return true;
        const k = t / 0.36; if (k >= 1) { this.kill(s); return false; }
        const d = 0.8 + spd * t;
        s.grp.position.set(o.x + a.x * d, y0, o.z + a.z * d);
        const sc = 0.72 + 0.46 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5);
        s.m.scale.set(w * sc, w * sc * 0.92, 1); s.m.rotation.z = ang + rot0 * (1 - k);
        s.m.material.opacity = op * (k < 0.12 ? k / 0.12 : Math.pow(1 - (k - 0.12) / 0.88, 1.3));
        return true;
      });
    };
    mk(5.2, 0xffffff, 1, 0, 6.2, 0.3); mk(6.4, 0xff8a3a, 0.75, 0.04, 5.6, 0.2);
    // tia lửa bắn theo hướng chém
    for (let i = 0; i < 26; i++) {
      const sp = rand(3, 8), sd = rand(-0.5, 0.5), cs = Math.cos(sd), sn = Math.sin(sd);
      this.sparks.emit({ x: o.x + a.x * 0.9, y: y0 + rand(-0.6, 0.6), z: o.z + a.z * 0.9, vx: (a.x * cs - a.z * sn) * sp, vy: rand(-0.3, 0.9), vz: (a.x * sn + a.z * cs) * sp,
        life: rand(0.25, 0.5), s0: rand(0.2, 0.36), s1: 0, c0: [1, 0.92, 0.55, 1], c1: [1, 0.3, 0.06, 0], drag: 2.2 });
    }
  }

  // 2) Cầu Lửa: tích lực ở mũi kiếm rồi bắn quả cầu lửa có đuôi sao chổi
  fireball() {
    this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 3);
    const a = this.aim(10, 40); this.face2(a);
    this.setPose('cast', 0.38); this.lock = 0.38;
    this.later(0.2, () => {
      const ang = this.screenAng(a.x, a.z), x = this.pos.x + a.x * 0.9, z = this.pos.z + a.z * 0.9;
      const p = {
        x, z, dx: a.x, dz: a.z, dist: 0, ang,
        comet: this.spr(this.t.comet, 3.2, 1.6, 0xffe0b0, 0), core: this.spr(this.t.glow, 1.5, 1.5, 0xffe8b0, 0), halo: this.spr(this.t.glow, 4.4, 4.4, 0xff7428, 0),
        ground: this.flat(this.t.glow, 3.0, 0xff7a2a, 0.55, 0.08),
      };
      p.comet.m.rotation.z = ang; this.scene.add(p.ground); this.projectiles.push(p);
      this.burst(x, 1.1, z, 22, [1, 0.9, 0.5, 1], [1, 0.3, 0.05, 0], 4);
      this.star(x, 1.1, z, 2.6, 0.2); this.ring(x, z, 2.2, 0xffb060, 0.25, 0.1);
      this.hooks.shake(0.05);
    });
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i], step = 11 * dt;
      p.x += p.dx * step; p.z += p.dz * step; p.dist += step;
      const y = groundY(p.x, p.z) + 1.05 + Math.sin(p.dist * 3) * 0.04;
      const pulse = 1 + 0.1 * Math.sin(p.dist * 16), fl = 1 + 0.18 * Math.sin(p.dist * 31 + 1.3);
      p.comet.grp.position.set(p.x, y, p.z); p.core.grp.position.set(p.x, y, p.z); p.halo.grp.position.set(p.x, y, p.z);
      const rise = Math.min(1, p.dist / 1.4);   // mới rời tay thì còn mờ, tránh che nhân vật
      p.comet.m.material.opacity = 0.92 * rise; p.core.m.material.opacity = 0.9 * rise; p.halo.m.material.opacity = 0.5 * rise; p.ground.material.opacity = 0.55 * rise;
      p.comet.m.scale.set(3.2 * pulse, 1.6 * fl, 1); p.core.m.scale.setScalar(1.5 * pulse);
      p.ground.position.set(p.x, groundY(p.x, p.z) + 0.07, p.z);
      this.fbLight.position.set(p.x, y, p.z); this.fbLight.intensity = 7 + Math.sin(p.dist * 18);
      // đuôi lửa + tàn lửa + khói
      for (let k = 0; k < 2; k++) {
        const b = rand(0.5, 1.7);
        this.sparks.emit({ x: p.x - p.dx * b, y: y + rand(-0.2, 0.2), z: p.z - p.dz * b, vx: rand(-0.4, 0.4), vy: rand(-0.1, 0.7), vz: rand(-0.4, 0.4), life: rand(0.2, 0.38), s0: rand(0.26, 0.4), s1: 0.03,
          c0: [1, 0.66, 0.2, 0.8], c1: [0.95, 0.16, 0.04, 0], drag: 1.5 });
      }
      this.sparks.emit({ x: p.x - p.dx * rand(0, 0.5), y: y + rand(-0.2, 0.2), z: p.z - p.dz * rand(0, 0.5), vx: rand(-1, 1), vy: rand(0.2, 1.4), vz: rand(-1, 1), life: rand(0.5, 0.9), s0: 0.14, s1: 0, c0: [1, 0.9, 0.5, 1], c1: [1, 0.3, 0.05, 0], g: 2 });
      if (Math.random() < 0.5) this.dust.emit({ x: p.x - p.dx * 0.8, y: y + rand(-0.1, 0.3), z: p.z - p.dz * 0.8, vx: rand(-0.3, 0.3), vy: rand(0.2, 0.7), vz: rand(-0.3, 0.3), life: rand(0.6, 1.0), s0: 0.3, s1: 0.9, c0: [0.3, 0.26, 0.24, 0.4], c1: [0.36, 0.33, 0.3, 0] });
      let boom = p.dist > 12;
      if (!boom && this.world.blocked(p.x, p.z, 0.1)) boom = true;
      if (!boom && this.hooks.shouldBoom && this.hooks.shouldBoom(p.x, p.z)) boom = true;   // bay vào thửa rơm là nổ ngay: bắn từ xa vẫn đốt đúng thửa
      if (!boom) for (const d of this.alive()) if (Math.hypot(d.x - p.x, d.z - p.z) < 0.75) { boom = true; break; }
      if (boom) { this.explode(p.x, p.z); this.kill(p.comet); this.kill(p.core); this.kill(p.halo); this.dispose(p.ground); this.projectiles.splice(i, 1); if (!this.projectiles.length) this.fbLight.intensity = 0; }
    }
  }
  explode(x, z) {
    const y = groundY(x, z); Sound.explode(x, z);
    this.hooks.scare && this.hooks.scare(x, z, 7); this.hooks.explode && this.hooks.explode(x, z, 2.1);
    for (const d of this.alive()) {
      const dist = Math.hypot(d.x - x, d.z - z);
      if (dist < 2.1) d.hit(Math.round(rand(20, 28) * this.dmgMul), (d.x - x) / Math.max(dist, 0.1), (d.z - z) / Math.max(dist, 0.1), 2.4);
    }
    this.pop(this.t.glow, x, y + 0.9, z, 3.2, 9.5, 0xfff2c8, 0.24, 1);          // chớp trắng
    this.pop(this.t.glow, x, y + 0.9, z, 2.4, 7.0, 0xff7a2a, 0.5, 0.9);          // quầng lửa cam
    this.star(x, y + 0.9, z, 6.4, 0.3);
    this.ring(x, z, 5.4, 0xffb060, 0.4); this.ring(x, z, 3.4, 0xfff0c0, 0.26, 0.09);
    this.burst(x, y + 0.7, z, 70, [1, 0.95, 0.55, 1], [1, 0.25, 0.05, 0], 8.5, 5);
    for (let k = 0; k < 18; k++) { // cụm lửa to bốc lên
      const th = rand(0, 6.283), r = rand(0, 1.2);
      this.sparks.emit({ x: x + Math.cos(th) * r, y: y + rand(0.2, 0.8), z: z + Math.sin(th) * r, vx: Math.cos(th) * rand(0.5, 2.4), vy: rand(1, 3.4), vz: Math.sin(th) * rand(0.5, 2.4), life: rand(0.45, 0.85), s0: rand(0.8, 1.3), s1: 0.1, c0: [1, 0.62, 0.18, 0.8], c1: [0.9, 0.12, 0.03, 0], drag: 1.6 });
    }
    for (let k = 0; k < 18; k++) this.dust.emit({ x, y: y + 0.4, z, vx: rand(-1.4, 1.4), vy: rand(0.6, 2.0), vz: rand(-1.4, 1.4), life: rand(0.9, 1.5), s0: 0.7, s1: 2.0, c0: [0.35, 0.3, 0.28, 0.55], c1: [0.4, 0.38, 0.35, 0] });
    const scorch = this.flat(this.t.shadow, 3.6, 0x000000, 0, 0.055); scorch.material.blending = THREE.NormalBlending; scorch.position.x = x; scorch.position.z = z; this.scene.add(scorch);
    let st = 0; this.addFx((dt) => { st += dt; if (st > 3) { this.dispose(scorch); return false; } scorch.material.opacity = Math.min(0.7, st * 5) * (st > 2 ? 3 - st : 1); return true; });
    this.burstLight.position.set(x, y + 1, z); this.burstT = 0.35; this.burstPeak = 16;
    this.hooks.shake(0.18); this.hooks.hitstop(0.06); this.hooks.flash(0.14);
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

  // 3) Lướt Gió: lao nhanh, vệt gió + tàn ảnh sáng
  dashSkill(ui) {
    this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 4.5);
    const m = this.inputDir(ui) || this.face;
    const l = Math.hypot(m.x, m.z) || 1, a = { x: m.x / l, z: m.z / l };
    this.face2(a);
    this.setPose('dash', 0.22); this.lock = 0.22;
    this.dashState = { dx: a.x, dz: a.z, t: 0, dur: 0.22, dist: 5.4 };
    const y = groundY(this.pos.x, this.pos.z);
    this.ring(this.pos.x, this.pos.z, 3.6, 0xcff4ff, 0.3); this.star(this.pos.x, y + 0.9, this.pos.z, 2.6, 0.2, 0xd8f6ff);
    for (let i = 0; i < 16; i++) this.dust.emit({ x: this.pos.x + rand(-0.3, 0.3), y: y + 0.1, z: this.pos.z + rand(-0.2, 0.2), vx: -a.x * rand(0.5, 2.4) + rand(-0.6, 0.6), vy: rand(0.2, 0.9), vz: -a.z * rand(0.5, 2.4) + rand(-0.6, 0.6), life: rand(0.4, 0.8), s0: 0.35, s1: 0.9, c0: [0.8, 0.72, 0.55, 0.6], c1: [0.8, 0.72, 0.55, 0] });
  }
  // Tàn ảnh dùng lại từ một bể mesh (không tạo texture mới mỗi lần)
  spawnGhost() {
    const { tex } = this.atlas;
    let g = this.ghosts.find((q) => !q.on);
    if (!g) {
      if (this.ghosts.length >= 16) return;
      const t = tex.clone(); t.needsUpdate = true;
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ map: t, color: 0xb4e8ff, transparent: true, opacity: 0, alphaTest: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.visible = false; this.scene.add(m); g = { m, t, on: false, life: 0 }; this.ghosts.push(g);
    }
    g.on = true; g.life = 0; g.t.repeat.copy(tex.repeat); g.t.offset.copy(tex.offset);
    g.m.position.copy(this.mesh.position); g.m.rotation.copy(this.mesh.rotation); g.m.scale.copy(this.mesh.scale); g.m.visible = true; g.m.material.opacity = 0.85;
  }
  updateGhosts(dt) {
    for (const g of this.ghosts) {
      if (!g.on) continue;
      g.life += dt; const k = g.life / 0.34;
      if (k >= 1) { g.on = false; g.m.visible = false; continue; }
      g.m.material.opacity = 0.85 * (1 - k) * (1 - k * 0.4);
    }
  }
  updateDash(dt) {
    const d = this.dashState; if (!d) return;
    d.t += dt;
    const total = Math.min(dt, d.dur - (d.t - dt)); const step = (d.dist / d.dur) * Math.max(0, total);
    const sub = Math.ceil(step / 0.2) || 1;
    for (let i = 0; i < sub; i++) this.tryMove((d.dx * step) / sub, (d.dz * step) / sub);
    this.ghostT -= dt;
    if (this.ghostT <= 0) { this.ghostT = 0.03; this.spawnGhost(); }
    const y = groundY(this.pos.x, this.pos.z), ang = this.screenAng(d.dx, d.dz);
    // vệt gió trắng dài phía sau + tàn lửa dưới chân
    {
      const back = rand(0.5, 2.0), side = (Math.random() < 0.5 ? -1 : 1) * rand(0.4, 1.0);   // tránh che thân nhân vật
      this.streak(this.pos.x - d.dx * back - d.dz * side, y + rand(0.3, 1.9), this.pos.z - d.dz * back + d.dx * side, ang, rand(2.2, 3.8), rand(0.08, 0.17), 0xe0f6ff, 0.28, 0.75);
    }
    this.dust.emit({ x: this.pos.x, y: y + 0.15, z: this.pos.z, vx: rand(-0.4, 0.4), vy: rand(0.2, 0.6), vz: rand(-0.4, 0.4), life: 0.5, s0: 0.3, s1: 0.8, c0: [0.85, 0.78, 0.6, 0.5], c1: [0.85, 0.78, 0.6, 0] });
    this.sparks.emit({ x: this.pos.x - d.dx * 0.3, y: y + rand(0.1, 0.5), z: this.pos.z - d.dz * 0.3, vx: rand(-0.4, 0.4), vy: rand(0.3, 1.0), vz: rand(-0.4, 0.4), life: rand(0.3, 0.6), s0: 0.3, s1: 0, c0: [1, 0.8, 0.4, 0.9], c1: [1, 0.3, 0.05, 0], drag: 1 });
    if (d.t >= d.dur) {
      this.dashState = null; this.setPose('idle', 0);
      this.ring(this.pos.x, this.pos.z, 3.0, 0xcff4ff, 0.28); this.star(this.pos.x, y + 0.9, this.pos.z, 2.0, 0.18, 0xd8f6ff);
      for (let i = 0; i < 10; i++) this.dust.emit({ x: this.pos.x + rand(-0.3, 0.3), y: y + 0.1, z: this.pos.z + rand(-0.3, 0.3), vx: d.dx * rand(0.4, 1.8) + rand(-0.6, 0.6), vy: rand(0.2, 0.8), vz: d.dz * rand(0.4, 1.8) + rand(-0.6, 0.6), life: rand(0.4, 0.8), s0: 0.35, s1: 0.9, c0: [0.8, 0.72, 0.55, 0.6], c1: [0.8, 0.72, 0.55, 0] });
    }
  }

  // 4) Phượng Hoàng Bùng Nổ: dồn lực (trận rune + cột sáng) rồi phượng hoàng lửa bay lên, cột lửa nổ khắp vùng
  ultimate() {
    this.hooks.scare && this.hooks.scare(this.pos.x, this.pos.z, 9);
    this.setPose('cast', 0.62); this.lock = 1.05;
    const cx = this.pos.x, cz = this.pos.z, y = groundY(cx, cz);
    this.ultState = { t: 0, fired: false, cx, cz };
    const rune = this.flat(this.t.rune, 1, 0xff9a40, 0, 0.07); rune.position.x = cx; rune.position.z = cz; this.scene.add(rune);
    const rune2 = this.flat(this.t.rune, 1, 0xffe0a0, 0, 0.075); rune2.position.x = cx; rune2.position.z = cz; this.scene.add(rune2);
    const aura = this.spr(this.t.glow, 4, 4, 0xffa050, 0); aura.grp.position.set(cx, y + 1.2, cz);
    const beam = this.spr(this.t.pillar, 2.4, 9, 0xffd890, 0); beam.grp.position.set(cx, y + 4.4, cz - 0.05);
    let t = 0;
    this.addFx((dt) => {
      t += dt;
      const k = Math.min(1, t / 0.6);
      if (t > 1.3) { this.dispose(rune); this.dispose(rune2); this.kill(aura); this.kill(beam); return false; }
      const fade = t < 0.6 ? Math.min(1, t / 0.15) : Math.max(0, 1 - (t - 0.6) / 0.7);
      rune.scale.setScalar(2.4 + 8.6 * (1 - (1 - k) ** 2)); rune.rotation.z += dt * 2.4; rune.material.opacity = 1.0 * fade;
      rune2.scale.setScalar(1.4 + 6.0 * (1 - (1 - k) ** 2)); rune2.rotation.z -= dt * 3.4; rune2.material.opacity = 0.85 * fade;
      aura.m.material.opacity = (t < 0.6 ? k : Math.max(0, 1 - (t - 0.6) / 0.25)) * 0.85; aura.m.scale.setScalar(3 + k * 2.6);
      beam.m.material.opacity = (t < 0.6 ? k * 0.4 : Math.max(0, 1 - (t - 0.6) / 0.2) * 0.4); beam.m.scale.set(1.0 + k * 1.2, 9, 1);
      if (t < 0.6) for (let i = 0; i < 5; i++) { // hạt lửa xoáy vào tâm
        const th = Math.random() * 6.283, r = rand(2.6, 4.6);
        this.sparks.emit({ x: cx + Math.cos(th) * r, y: y + 0.1, z: cz + Math.sin(th) * r, vx: -Math.cos(th) * r * 1.7 - Math.sin(th) * 1.4, vy: rand(1.5, 3.4), vz: -Math.sin(th) * r * 1.7 + Math.cos(th) * 1.4, life: 0.6, s0: 0.28, s1: 0, c0: [1, 0.8, 0.35, 1], c1: [1, 0.3, 0.05, 0], drag: 0.5 });
      }
      return true;
    });
    this.hooks.shake(0.05);
    this.later(0.62, () => { this.setPose('slash', 0.44); this.fireNova(cx, cz); this.phoenix(cx, cz); });
    this.later(1.05, () => { this.ultState = null; });
  }
  // Phượng hoàng lửa xòe cánh bay vọt lên từ tâm trận
  phoenix(cx, cz) {
    const y = groundY(cx, cz);
    const bird = this.spr(this.t.phoenix, 7.0, 4.6, 0xffd29a, 0), halo = this.spr(this.t.glow, 7, 7, 0xff7a28, 0);
    let t = 0;
    this.addFx((dt) => {
      t += dt; const k = t / 1.6;
      if (k >= 1) { this.kill(bird); this.kill(halo); return false; }
      const rise = 1 - Math.pow(1 - Math.min(1, t / 1.1), 2.4), yy = y + 1.8 + rise * 2.3, sc = 0.5 + 0.5 * Math.min(1, t / 0.5);
      const flap = 1 + 0.1 * Math.sin(t * 20), op = k < 0.1 ? k / 0.1 : k > 0.6 ? Math.max(0, (1 - k) / 0.4) : 1;
      bird.grp.position.set(cx, yy, cz + 0.3); halo.grp.position.set(cx, yy - 0.2, cz + 0.2);
      bird.m.scale.set(7.0 * sc * flap, 4.6 * sc * (2 - flap), 1); bird.m.material.opacity = op;
      halo.m.scale.setScalar(4 + 3 * Math.min(1, t / 0.6)); halo.m.material.opacity = 0.32 * op;
      for (let i = 0; i < 4; i++) { // tàn lửa rơi từ cánh
        const s = Math.random() < 0.5 ? -1 : 1, off = rand(0.5, 3.2) * sc;
        this.sparks.emit({ x: cx + s * off, y: yy + rand(-0.6, 0.8) * sc, z: cz + 0.3, vx: s * rand(0.1, 0.8), vy: rand(-1.4, -0.2), vz: rand(-0.3, 0.3), life: rand(0.5, 1.0), s0: rand(0.16, 0.34), s1: 0, c0: [1, 0.85, 0.4, 1], c1: [1, 0.25, 0.05, 0], drag: 0.6 });
      }
      return true;
    });
  }
  fireNova(cx, cz) {
    const y = groundY(cx, cz); this.hooks.explode && this.hooks.explode(cx, cz, 4.8);
    for (const d of this.alive()) {
      const dist = Math.hypot(d.x - cx, d.z - cz);
      if (dist < 4.8) d.hit(Math.round(rand(44, 54) * this.dmgMul), (d.x - cx) / Math.max(dist, 0.1), (d.z - cz) / Math.max(dist, 0.1), 3.4, true);
    }
    this.ring(cx, cz, 11, 0xffd080, 0.55); this.ring(cx, cz, 8, 0xff6a24, 0.45, 0.09); this.ring(cx, cz, 5, 0xfff0c0, 0.3, 0.1);
    this.pop(this.t.glow, cx, y + 1.2, cz, 3, 8.5, 0xffe8b0, 0.22, 0.75);
    this.star(cx, y + 1.4, cz, 7, 0.32);
    // Cột lửa: một cột chính ở giữa + hai vòng quanh
    const col = (px, pz, w, hgt, delay, op) => {
      const m = new THREE.Mesh(this.quad, new THREE.MeshBasicMaterial({ map: this.t.pillar, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0, fog: false, color: 0xffa050 }));
      m.position.set(px, groundY(px, pz), pz); m.rotation.x = TILT; this.scene.add(m);
      let t = -delay;
      this.addFx((dt) => {
        t += dt; if (t < 0) return true;
        const k2 = t / 0.8; if (k2 >= 1) { this.dispose(m); return false; }
        const grow = Math.min(1, t / 0.14);
        m.scale.set(w * (1 - k2 * 0.28), hgt * grow, 1); m.position.y = groundY(px, pz) + (hgt * grow) / 2;
        m.material.opacity = op * (k2 < 0.3 ? 1 : 1 - (k2 - 0.3) / 0.7);
        return true;
      });
    };
    col(cx, cz, 2.4, 8.5, 0, 0.65);
    for (let i = 0; i < 16; i++) {
      const inner = i < 6, ring = inner ? 1.9 : 3.7, n = inner ? 6 : 10, k = inner ? i : i - 6;
      const th = (k / n) * 6.283 + (inner ? 0 : 0.3);
      col(cx + Math.cos(th) * ring, cz + Math.sin(th) * ring, 1.35, inner ? 6.6 : 5.6, (inner ? 0.03 : 0.12) + Math.random() * 0.08, 0.7);
    }
    this.burst(cx, y + 0.4, cz, 100, [1, 0.88, 0.45, 1], [1, 0.25, 0.05, 0], 11, 2.5);
    for (let k = 0; k < 16; k++) { // lửa lớn bốc cao
      const th = rand(0, 6.283), r = rand(0.3, 4);
      this.sparks.emit({ x: cx + Math.cos(th) * r, y: y + rand(0.1, 0.8), z: cz + Math.sin(th) * r, vx: rand(-0.6, 0.6), vy: rand(2, 5.5), vz: rand(-0.6, 0.6), life: rand(0.6, 1.1), s0: rand(0.5, 0.9), s1: 0.08, c0: [1, 0.58, 0.16, 0.55], c1: [0.9, 0.1, 0.02, 0], drag: 1.1 });
    }
    for (let k = 0; k < 26; k++) this.dust.emit({ x: cx + rand(-2.4, 2.4), y: y + 0.3, z: cz + rand(-2.4, 2.4), vx: rand(-1.6, 1.6), vy: rand(1, 3), vz: rand(-1.6, 1.6), life: rand(1, 1.8), s0: 0.9, s1: 2.6, c0: [0.3, 0.26, 0.24, 0.5], c1: [0.38, 0.34, 0.3, 0] });
    // vết cháy xém trên mặt đất
    const scorch = this.flat(this.t.shadow, 9.5, 0x000000, 0, 0.055); scorch.material.blending = THREE.NormalBlending; scorch.position.x = cx; scorch.position.z = cz; this.scene.add(scorch);
    let st = 0; this.addFx((dt) => { st += dt; if (st > 6) { this.dispose(scorch); return false; } scorch.material.opacity = Math.min(0.85, st * 3) * (st > 4 ? (6 - st) / 2 : 1); return true; });
    this.burstLight.position.set(cx, y + 1.5, cz); this.burstT = 0.6; this.burstPeak = 14;
    this.hooks.shake(0.5); this.hooks.hitstop(0.09); this.hooks.flash(0.3);
  }

  // Hiệu ứng bám theo thanh kiếm: quầng sáng dọc lưỡi, vệt chém, tụ lực ở mũi kiếm khi niệm chiêu
  swordFx(dt, pose) {
    const { base, tip } = this.swordPts();
    const show = this.mesh.visible && !this.dead;
    const hotT = this.ultState ? 1 : this.dashState ? 0.8 : this.poseT > 0 ? 0.9 : this.moving ? 0.42 : 0.3;
    this.hot += (hotT - this.hot) * Math.min(1, dt * 10);
    const pulse = 0.88 + 0.12 * Math.sin(performance.now() / 110), hot = this.hot;
    [0.18, 0.5, 0.85].forEach((f, i) => {
      const g = this.bladeGlows[i]; g.grp.visible = show;
      g.grp.position.set(base.x + (tip.x - base.x) * f, base.y + (tip.y - base.y) * f, base.z + (tip.z - base.z) * f + 0.1);
      g.m.material.opacity = (0.2 + 0.5 * hot) * pulse * (i === 1 ? 1 : 0.8);
      g.m.scale.setScalar((0.95 + 0.9 * hot) * (i === 1 ? 1.15 : 0.9));
    });
    // ngọn lửa liếm dọc lưỡi + đốm lửa bay lên từ mũi kiếm
    this.flameT -= dt;
    if (this.flameT <= 0 && show) {
      this.flameT = 0.07 - 0.04 * hot;
      const f = rand(0.25, 1), px = base.x + (tip.x - base.x) * f, py = base.y + (tip.y - base.y) * f, pz = base.z + (tip.z - base.z) * f + 0.08;
      this.sparks.emit({ x: px, y: py, z: pz, vx: rand(-0.3, 0.3), vy: rand(0.5, 1.4), vz: rand(-0.2, 0.2), life: rand(0.3, 0.55), s0: 0.22 + 0.14 * hot, s1: 0, c0: [1, 0.7, 0.22, 0.9], c1: [1, 0.2, 0.04, 0], drag: 0.5 });
    }
    // vệt chém bám theo mũi kiếm khi vung
    const swinging = this.poseT > 0 && this.pose === 'slash';
    if (swinging && this.lastTip) {
      const dx = tip.x - this.lastTip.x, dy = tip.y - this.lastTip.y, dz = tip.z - this.lastTip.z, dist = Math.hypot(dx, dy, dz);
      const n = Math.min(10, Math.ceil(dist / 0.18));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        for (const f of [1, 0.78, 0.55]) {
          const bx = base.x + (tip.x - base.x) * f, by = base.y + (tip.y - base.y) * f, bz = base.z + (tip.z - base.z) * f;
          const lx = this.lastBase.x + (this.lastTip.x - this.lastBase.x) * f, ly = this.lastBase.y + (this.lastTip.y - this.lastBase.y) * f, lz = this.lastBase.z + (this.lastTip.z - this.lastBase.z) * f;
          this.sparks.emit({ x: lx + (bx - lx) * u, y: ly + (by - ly) * u, z: lz + (bz - lz) * u + 0.1, vx: 0, vy: 0.3, vz: 0, life: 0.3, s0: f === 1 ? 0.5 : 0.36, s1: 0.04, c0: f === 1 ? [1, 0.96, 0.78, 1] : [1, 0.7, 0.28, 0.9], c1: [1, 0.3, 0.06, 0], drag: 2 });
        }
      }
      if (dist > 0.6 && this.col !== this.lastCol) { // nét chém sáng khi đổi tư thế
        const [sx, sy] = this.scr(dx, dy, dz);
        this.streak((tip.x + this.lastTip.x) / 2, (tip.y + this.lastTip.y) / 2, (tip.z + this.lastTip.z) / 2 + 0.1, Math.atan2(sy, sx), Math.hypot(sx, sy) * 1.5 + 0.8, 0.36, 0xfff0c8, 0.22, 1);
      }
    }
    this.lastTip = swinging ? tip.clone() : null; this.lastBase = swinging ? base.clone() : null; this.lastCol = this.col;
    // tụ lực ở mũi kiếm khi niệm chiêu (Cầu Lửa / Phượng Hoàng)
    const casting = this.pose === 'cast' && this.poseT > 0, ck = casting ? 1 - this.poseT / this.poseDur : 0;
    const big = this.ultState ? 1.7 : 1;
    if (casting && show) {
      const grow = Math.min(1, ck / 0.55);
      this.orb.grp.visible = true; this.orb.grp.position.set(tip.x, tip.y, tip.z + 0.12);
      this.orb.m.scale.setScalar((0.5 + 1.2 * grow) * big * (0.92 + 0.08 * Math.sin(performance.now() / 45)));
      this.orb.m.material.opacity = this.ultState ? Math.min(1, ck * 1.8) : ck < 0.55 ? 0.35 + 0.65 * grow : Math.max(0, 1 - (ck - 0.55) / 0.2);
      for (let i = 0; i < 2; i++) { // tia lửa hút vào mũi kiếm
        const th = rand(0, 6.283), r = rand(0.6, 1.2) * big, e = rand(-0.6, 1.0);
        this.sparks.emit({ x: tip.x + Math.cos(th) * r, y: tip.y + e * 0.5, z: tip.z + Math.sin(th) * r * 0.6 + 0.1, vx: -Math.cos(th) * r * 2.6, vy: -e * 1.2, vz: -Math.sin(th) * r * 1.6, life: 0.4, s0: 0.2, s1: 0, c0: [1, 0.85, 0.4, 1], c1: [1, 0.3, 0.05, 0], drag: 0.3 });
      }
    } else this.orb.grp.visible = false;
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
    this.setFrame(row, H.POSES.indexOf(pose));
    this.mesh.scale.x = this.flip;
    const bob = !this.poseT && this.moving ? 0 : (pose === 'idle' ? Math.sin(performance.now() / 420) * 0.012 : 0);
    this.mesh.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.shadow.position.set(this.pos.x, this.pos.y + 0.03, this.pos.z + 0.05);
    this.mesh.updateMatrixWorld(true);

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
      this.mesh.visible = true;
      this.deadT -= dt; if (this.deadT <= 0) this.respawn();
    }
    { // nằm xuống khi gục / kiệt sức (cảnh truyện), đứng dậy lại về 0
      const lie = this.dead || this.lying, tz = lie ? -this.flip * 1.45 : 0;
      this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, tz, Math.min(1, dt * (lie ? 8 : 6)));
      if (!lie && Math.abs(this.mesh.rotation.z) < 0.003) this.mesh.rotation.z = 0;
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
    this.swordFx(dt, pose); this.updateGhosts(dt);
    for (let i = this.fx.length - 1; i >= 0; i--) if (!this.fx[i](dt)) this.fx.splice(i, 1);
    this.updateProjectiles(dt);
    if (this.burstT > 0) { this.burstT -= dt; this.burstLight.intensity = Math.max(0, this.burstT) / 0.5 * this.burstPeak; } else this.burstLight.intensity = 0;
    this.sparks.update(dt); this.dust.update(dt);
    for (const d of this.dummies) d.update(dt);
  }
}

// ---------------------------------------------------------------------- Hình nộm
const DUMMY_KINDS = { // kích thước sprite (đơn vị thế giới), độ cao thanh máu và con số sát thương
  dummy: { w: 1.6, h: 2.2, barY: 2.55, numY: 2.3, r: 0.45, hp: 140 },
  target: { w: 2.1, h: 2.9, barY: 3.1, numY: 2.7, r: 0.42, hp: 100 },
};
class Dummy {
  constructor(hero, x, z, kind = 'dummy') {
    const K = DUMMY_KINDS[kind] || DUMMY_KINDS.dummy;
    this.kind = kind; this.K = K;
    this.hero = hero; this.x = x; this.z = z; this.max = K.hp; this.hp = this.max; this.alive = true;
    this.wobble = 0; this.flash = 0; this.respawn = 0; this.showT = 0; this.knock = { x: 0, z: 0, t: 0 };
    const w = hero.world;
    this.mesh = w.sprite(hero.dummyTex[kind] || hero.dummyTex.dummy, K.w, K.h);
    this.mesh.position.set(x, 0, z); hero.scene.add(this.mesh);
    this.base = this.mesh.material.color.clone();
    this.col = w.circle(x, z, K.r);
    this.shadow = w.blobShadow(x, z + 0.1, 0.8);
    this.bar = document.createElement('div'); this.bar.className = 'hpbar'; this.bar.innerHTML = '<i></i>';
    document.getElementById('fx-layer').appendChild(this.bar);
    this.fill = this.bar.firstChild;
  }
  hit(dmg, dx, dz, knock = 1.2, crit = false) {
    this.hp -= dmg; this.wobble = 0.55; this.flash = 0.16; this.showT = 3; this.knock = { x: dx, z: dz, t: 0.18, p: knock };
    this.hero.hooks.damageNumber(this.x, this.K.numY, this.z, dmg, crit);
    Sound.dummyHit(this.kind, this.x, this.z, crit, this.hp <= 0);
    if (this.hp <= 0) {
      this.hero.hooks.dummyDown && this.hero.hooks.dummyDown(this);
      this.alive = false; this.respawn = 3.2; this.mesh.visible = false; this.shadow.visible = false; this.col.r = 0;
      this.hero.burst(this.x, 1.0, this.z, 40, [1, 0.9, 0.5, 1], [1, 0.35, 0.1, 0], 6);
      for (let k = 0; k < 16; k++) this.hero.dust.emit({ x: this.x + rand(-0.4, 0.4), y: 0.6 + rand(0, 1.2), z: this.z + rand(-0.4, 0.4), vx: rand(-1.5, 1.5), vy: rand(0.5, 2), vz: rand(-1.5, 1.5), life: rand(0.7, 1.2), s0: 0.3, s1: 0.8, c0: [0.85, 0.7, 0.4, 0.9], c1: [0.7, 0.55, 0.3, 0], g: 3 });
    }
  }
  update(dt) {
    if (!this.alive) {
      this.respawn -= dt;
      if (this.respawn <= 0) { this.alive = true; this.hp = this.max; this.mesh.visible = true; this.shadow.visible = true; this.col.r = this.K.r; this.mesh.scale.set(0.1, 0.1, 1); this.showT = 0; this.flash = 0; this.mesh.material.color.copy(this.base); }
    } else {
      const s = this.mesh.scale.x; if (s < 1) { const n = Math.min(1, s + dt * 4); this.mesh.scale.set(n, n, 1); }
      this.wobble = Math.max(0, this.wobble - dt);
      this.mesh.rotation.z = Math.sin(this.wobble * 28) * this.wobble * 0.32;
      if (this.knock.t > 0) { this.knock.t -= dt; this.mesh.position.x = this.x + this.knock.x * this.knock.p * 0.12 * Math.sin((this.knock.t / 0.18) * Math.PI); this.mesh.position.z = this.z + this.knock.z * this.knock.p * 0.12 * Math.sin((this.knock.t / 0.18) * Math.PI); }
      else this.mesh.position.set(this.x, 0, this.z);
      if (this.flash > 0) { this.flash -= dt; this.mesh.material.color.setRGB(2.2, 2.0, 1.8); if (this.flash <= 0) this.mesh.material.color.copy(this.base); }
    }
    this.showT = Math.max(0, this.showT - dt);
    // thanh máu (DOM)
    if (this.alive && (this.showT > 0 || this.hp < this.max)) {
      const p = this.hero.hooks.project(this.x, this.K.barY, this.z);
      this.bar.style.display = 'block'; this.bar.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      this.fill.style.width = (Math.max(0, this.hp) / this.max) * 100 + '%';
      this.bar.style.opacity = this.showT > 0 ? 1 : 0.55;
    } else this.bar.style.display = 'none';
  }
}
