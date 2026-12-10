/* Khởi tạo Three.js (camera trực giao nhìn từ trên xuống), vòng lặp, kết nối các phần. */
import * as THREE from '../lib/three.module.min.js';
import { Arena } from './arena.js';
import { Hero } from './hero.js';
import { spawnEnemy, Monster, EnemyShots } from './enemy.js';
import { Memory } from './memory.js';
import { Particles, pointScale } from './particles.js';
import { UI } from './ui.js';
import { ARENAS } from './data/arenas.js';
import { TRAINING, CAMERA } from './data/hero.js';
import * as V from './visuals.js';
import { T } from './data/text.js';

const $ = (id) => document.getElementById(id);
V.setPitch(CAMERA.pitchDeg);
const PITCH = V.VIEW.pitch, DIST = CAMERA.distance, SIN = Math.sin(PITCH), COS = Math.cos(PITCH);

THREE.ColorManagement.enabled = false; // màu giữ nguyên như đã chọn
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('boot-error').textContent = T.noWebgl; $('boot-error').style.display = 'flex'; throw e; }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(0x0e1118);
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CAMERA.fov, 2, 1, 120);
// Ánh sáng: ánh trăng/mặt trời mờ đổ bóng + ánh sáng môi trường (đèn ở đuốc nằm trong arena.js)
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(-7, 13, 8); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -13, near: 1, far: 40 });
scene.add(new THREE.AmbientLight(0xaab4d8, 1.5), sun);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const arena = new Arena(scene, ARENAS.training);
const memory = new Memory();
const particles = new Particles(scene, 1800);
const smoke = new Particles(scene, 700, { additive: false });   // khói tan của quái

// ---- Hiệu ứng chung (rung, dừng khung, chớp, số sát thương, chiếu tọa độ)
const state = { shake: 0, hitstop: 0, flash: 0, paused: false };
const tmp = new THREE.Vector3();
const project = (x, z, y = 0) => { tmp.set(x, y, z).project(camera); return { x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight }; };
const hooks = {
  shake: (m) => { state.shake = Math.max(state.shake, m); },
  hitstop: (t) => { state.hitstop = Math.max(state.hitstop, t); },
  flash: (v) => { state.flash = Math.max(state.flash, v); },
  project, toast: (t, ms) => UI.toast(t, ms),
  number: (x, z, dmg, crit, hurt, y = 1.6) => {
    const p = project(x, z, y), el = document.createElement('div');
    el.className = 'dmg' + (crit ? ' crit' : '') + (hurt ? ' hurt' : ''); el.textContent = dmg;
    el.style.left = p.x + (Math.random() - 0.5) * 24 + 'px'; el.style.top = p.y + 'px';
    $('fx-layer').appendChild(el); el.addEventListener('animationend', () => el.remove());
  },
};

// ---- Hỏi ký ức trước Bừng Sáng
function askMemory(done) {
  const ignore = TRAINING.enabled;
  let list = memory.choices(3, { ignoreChapter: ignore });
  if (list.length < 3 && TRAINING.enabled) { memory.restoreAll(); list = memory.choices(3, { ignoreChapter: ignore }); UI.toast(T.memoryAutoRestore, 2400); }
  if (!list.length) { UI.toast(T.noMemoryLeft, 2000); done(true); return; }
  state.paused = true;
  UI.openChoice({
    list, locked: memory.locked(), canReset: TRAINING.enabled,
    onPick: (id) => { memory.burn(id); state.paused = false; const m = memory.all().find((x) => x.id === id); UI.toast(T.memoryBurnedToast + m.name, 2600); done(true); },
    onCancel: () => { state.paused = false; done(false); },
    onReset: () => { memory.restoreAll(); state.paused = false; askMemory(done); },
  });
}

const ctx = { scene, arena, particles, smoke, hooks, ui: UI, memory, enemies: [], askMemory, hero: null };
const shots = new EnemyShots(ctx);
ctx.shoot = (x, y, z, dx, dz, sp, dmg) => shots.fire(x, y, z, dx, dz, sp, dmg);
ctx.slam = (x, z, radius) => {   // đập đất: sóng xung kích + bụi
  const ring = V.ring(0.5, 0.7, 0xb06aff, { additive: true, opacity: 0.9 }); ring.position.set(x, 0.06, z); scene.add(ring);
  const fl = V.glow(radius * 2.2, 0x8a3aff, { opacity: 0.6 }); fl.position.set(x, 0.05, z); scene.add(fl); let t = 0;
  ctx.fx.push((dt) => { t += dt; const k = t / 0.45; if (k >= 1) { V.kill(scene, ring); V.kill(scene, fl); return false; } ring.scale.setScalar(1 + radius * 1.6 * k); ring.material.opacity = 0.9 * (1 - k); fl.material.opacity = 0.6 * (1 - k); return true; });
  particles.burst(x, z, 30, 7, { size: 0.3, c0: [0.8, 0.5, 1, 1], c1: [0.4, 0.1, 0.7, 0] }); hooks.shake(0.35);
  for (let i = 0; i < 14; i++) smoke.emit({ x: x + rand2(-radius, radius) * 0.7, z: z + rand2(-radius, radius) * 0.7, y: 0.2, vx: rand2(-1, 1), vz: rand2(-1, 1), vy: rand2(0.5, 1.5), life: 0.9, s0: 0.5, s1: 1.6, c0: [0.35, 0.3, 0.38, 0.7], c1: [0.2, 0.18, 0.22, 0] });
};
ctx.fx = []; const rand2 = (a, b) => a + Math.random() * (b - a);
ctx.enemies = ARENAS.training.enemies.map((e) => spawnEnemy(ctx, e));
const hero = new Hero(ctx, ARENAS.training.spawn); ctx.hero = hero;

// Gọi Sói Chúa (phím B hoặc nút trên màn hình)
function callBoss() {
  if (ctx.enemies.some((e) => e.boss && (e.alive || e.state === 'dead'))) { UI.toast(T.bossHere, 1500); return; }
  const m = new Monster(ctx, 'wolfKing', 0, -arena.hd + 3.5); m.spawnK = 0; ctx.enemies.push(m); UI.toast(T.bossCalled, 2000);
  particles.burst(m.x, m.z, 50, 8, { size: 0.35, life: 1, c0: [0.8, 0.4, 1, 1], c1: [0.4, 0.1, 0.7, 0] }); hooks.shake(0.3);
}
UI.onBoss = callBoss;

UI.onSkill = (i, aim) => { if (!hero.useSkill(i, aim)) UI.flashSkill(i); };
UI.onAim = (i, dir) => hero.setAim(i, dir);
UI.onStart = () => { UI.toast(T.tutorial, 4200); };
UI.onJournal = () => {
  state.paused = true;
  const open = () => UI.openJournal({ memories: memory.all(), locked: memory.locked(), burned: (id) => memory.isBurned(id), canReset: TRAINING.enabled, onReset: () => memory.restoreAll() });
  open();
  const wait = setInterval(() => { if (!UI.modal) { state.paused = false; clearInterval(wait); } }, 100);
};

// ---- Camera bám nhân vật, giới hạn trong sân
const cam = { x: hero.pos.x, z: hero.pos.z };
let halfW = 10, halfH = DIST * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)); // nửa khung nhìn tại điểm nhìn
function placeCamera(dt, snap) {
  let tx = hero.pos.x, tz = hero.pos.z;
  if (hero.fly) { tx = (hero.pos.x + hero.fly.rx) / 2; tz = (hero.pos.z + hero.fly.rz) / 2; }
  const mx = Math.max(0, arena.hw + 1 - halfW), mz = Math.max(0, arena.hd + 1 - halfH / SIN);
  tx = Math.max(-mx, Math.min(mx, tx)); tz = Math.max(-mz, Math.min(mz, tz));
  const k = snap ? 1 : 1 - Math.pow(0.001, dt);
  cam.x += (tx - cam.x) * k; cam.z += (tz - cam.z) * k;
  const sx = (Math.random() - 0.5) * state.shake, sz = (Math.random() - 0.5) * state.shake;
  camera.position.set(cam.x + sx, DIST * SIN, cam.z + sz + DIST * COS); camera.lookAt(cam.x + sx, 0.9, cam.z + sz); camera.updateMatrixWorld();
}

let prCap = 2;
function resize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, prCap);
  renderer.setPixelRatio(1); renderer.setSize(Math.floor(w * pr), Math.floor(h * pr), false);
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  halfW = halfH * (w / h); camera.aspect = w / h; camera.updateProjectionMatrix();
  pointScale.value = (h * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)));
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 150));
resize(); placeCamera(0, true);

// ---- Vòng lặp
let last = performance.now(), frames = 0, fpsT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  dt *= window.__timeScale ?? 1; // dùng khi kiểm thử
  if (!state.paused) {
    if (state.hitstop > 0) { state.hitstop -= dt; dt *= 0.08; }
    hero.update(dt, UI.started ? UI : { move: () => ({ x: 0, z: 0 }) });
    for (const e of ctx.enemies) e.update(dt);
    for (let i = ctx.enemies.length - 1; i >= 0; i--) if (ctx.enemies[i].remove) { ctx.enemies[i].dispose(); ctx.enemies.splice(i, 1); }
    shots.update(dt); for (let i = ctx.fx.length - 1; i >= 0; i--) if (!ctx.fx[i](dt)) ctx.fx.splice(i, 1);
    particles.update(dt); smoke.update(dt);
    state.shake *= Math.pow(0.0005, dt); if (state.shake < 0.002) state.shake = 0;
    state.flash *= Math.pow(0.02, dt);
    placeCamera(dt, false);
  }
  $('flash').style.opacity = state.flash > 0.01 ? Math.min(0.6, state.flash) : 0;
  UI.setHp(hero.hp, hero.stats.maxHp); UI.setEnergy(hero.energy, hero.stats.maxEnergy);
  for (let i = 0; i < 4; i++) { UI.setCd(i, hero.cd[i], hero.skills[i].cd); UI.setAffordable(i, hero.energy >= hero.skills[i].cost); }
  renderer.render(scene, camera);
  frames++; fpsT += dt;
  if (fpsT > 1) { window.__fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; if (UI.started && window.__fps < 34 && prCap > 1 && (devicePixelRatio || 1) > 1) { prCap = Math.max(1, prCap - 0.5); resize(); } }
}
requestAnimationFrame(loop);
window.G = { scene, hero, ctx, memory, arena, UI, state, camera };
