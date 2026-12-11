/* Khởi tạo Three.js, vòng lặp chính, camera nghiêng kiểu HD-2D. */
import * as THREE from '../lib/three.module.min.js';
import { World, PLAY, FIRE, PITCH, zoneName } from './world.js';
import { Hero, SKILLS } from './hero.js';
import { Animals } from './animals.js';
import { Post } from './post.js';
import { pointScale } from './fx.js';
import { UI } from './ui.js';
import { Sound } from './sound.js';

THREE.ColorManagement.enabled = false; // màu pixel-art giữ nguyên như đã vẽ (không đổi không gian màu)

const $ = (id) => document.getElementById(id);
function fail(msg) { $('boot-error').textContent = msg; $('boot-error').style.display = 'flex'; }

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
} catch (e) { fail('Thiết bị hoặc trình duyệt này không bật được WebGL nên chưa chạy được game 2.5D.'); throw e; }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOV = 34;
const camera = new THREE.PerspectiveCamera(FOV, 2, 1, 700);
const CAM_DIST = 18.5;
const post = new Post(renderer);
const world = new World(scene, renderer);

// ---- Hooks cho nhân vật (rung màn hình, hit-stop, chớp sáng, số sát thương)
const state = { shake: 0, hitstop: 0, flash: 0 };
const fxLayer = $('fx-layer');
const tmp = new THREE.Vector3();
function project(x, y, z) {
  tmp.set(x, y, z).project(camera);
  return { x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight };
}
const hero = new Hero(scene, world, {
  shake: (m) => { state.shake = Math.max(state.shake, m); },
  hitstop: (t) => { state.hitstop = Math.max(state.hitstop, t); },
  flash: (v) => { state.flash = Math.max(state.flash, v); },
  project,
  scare: (x, z, r) => animals.scare(x, z, r),
  noEnergy: () => UI.toast('Không đủ năng lượng!', 900),
  onDeath: () => UI.toast('Aric gục ngã... đang hồi sinh bên đống lửa', 2400),
  onRespawn: () => UI.toast('Hồi sinh!', 1200),
  damageNumber: (x, y, z, dmg, crit, hurt) => {
    const p = project(x, y, z), el = document.createElement('div');
    el.className = 'dmg' + (crit ? ' crit' : '') + (hurt ? ' hurt' : ''); el.textContent = dmg;
    el.style.left = p.x + (Math.random() - 0.5) * 24 + 'px'; el.style.top = p.y + 'px';
    fxLayer.appendChild(el); el.addEventListener('animationend', () => el.remove());
  },
});

const animals = new Animals(scene, world);
UI.onSkill = (i) => { if (!hero.useSkill(i, UI)) UI.flashSkill(i); };
UI.onStart = () => UI.toast('Dùng 4 kỹ năng ở góc phải để đánh bù nhìn gỗ!', 3800);

// ---- Camera theo nhân vật
const camTarget = new THREE.Vector3(hero.pos.x, 0, hero.pos.z);
function setPointScale(fov) { pointScale.value = (viewH * viewPr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))); }
let viewH = innerHeight, viewPr = 1;
function placeCamera(dt, snap) {
  const tx = Math.max(PLAY.xmin + 8, Math.min(PLAY.xmax - 8, hero.pos.x)), tz = Math.max(PLAY.zmin + 6, Math.min(PLAY.zmax - 4, hero.pos.z));
  const k = snap ? 1 : 1 - Math.pow(0.0015, dt);
  camTarget.x += (tx - camTarget.x) * k; camTarget.z += (tz - camTarget.z) * k;
  const sx = (Math.random() - 0.5) * state.shake, sy = (Math.random() - 0.5) * state.shake;
  camera.position.set(camTarget.x + sx, CAM_DIST * Math.sin(PITCH) + sy, camTarget.z + CAM_DIST * Math.cos(PITCH));
  camera.lookAt(camTarget.x + sx, 0.9, camTarget.z);
  camera.updateMatrixWorld();
}

// ---- Kích thước
let prCap = 2; // tự hạ độ phân giải khi máy yếu bị giật
function resize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, prCap);
  renderer.setPixelRatio(1); renderer.setSize(Math.floor(w * pr), Math.floor(h * pr), false);
  renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  camera.aspect = w / h; camera.updateProjectionMatrix();
  post.setSize(w, h, pr);
  viewH = h; viewPr = pr; setPointScale(camera.fov);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 150));
resize();
placeCamera(0, true);

// ---- Vòng lặp
let last = performance.now(), frames = 0, fpsT = 0, zoneT = 0, zoneNow = null;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  dt *= window.__timeScale ?? 1; // (dùng khi kiểm thử: làm chậm thời gian)
  if (state.hitstop > 0) { state.hitstop -= dt; dt *= 0.08; }
  world.update(dt, camera);
  animals.update(dt, hero);
  hero.update(dt, UI.started ? UI : { move: () => ({ x: 0, z: 0 }) });
  Sound.update(dt, hero, world, animals);
  // báo tên khu vực khi bước vào (kiểm tra 3 lần mỗi giây; đứng yên ở ranh giới sẽ không nhấp nháy vì chỉ báo khi đổi khu)
  zoneT -= dt;
  if (zoneT <= 0) {
    zoneT = 0.35; const zn = zoneName(hero.pos.x, hero.pos.z);
    if (zn !== zoneNow) { const first = zoneNow === null; zoneNow = zn; if (!first && UI.started && zn) { UI.toast(zn, 1700); Sound.ui('zone'); } }
  }
  world.windU.hero.value.set(hero.pos.x, 0, hero.pos.z);
  { // vị trí nhân vật trên màn hình (px của bộ đệm) để đục lỗ những vật che khuất
    tmp.set(hero.pos.x, hero.pos.y + 0.9, hero.pos.z).project(camera);
    const bw = renderer.domElement.width, bh = renderer.domElement.height;
    world.windU.heroS.value.set((tmp.x * 0.5 + 0.5) * bw, (tmp.y * 0.5 + 0.5) * bh, camera.position.distanceTo(hero.pos));
    world.windU.heroR.value = 0.25 * bh;
  }
  state.shake *= Math.pow(0.0004, dt); if (state.shake < 0.002) state.shake = 0;
  state.flash *= Math.pow(0.002, dt);
  placeCamera(dt, false);
  // tâm nét của tilt-shift bám theo nhân vật
  tmp.set(hero.pos.x, hero.pos.y + 0.9, hero.pos.z).project(camera);
  post.u.focusY.value += ((tmp.y * 0.5 + 0.5) - post.u.focusY.value) * 0.5;
  post.u.flash.value = state.flash;
  post.u.time.value = now / 1000;
  UI.setHp(hero.hp, hero.maxHp); UI.setEn(hero.en, hero.maxEn);
  for (let i = 0; i < 4; i++) UI.setCost(i, hero.en >= SKILLS[i].cost);
  for (let i = 0; i < 4; i++) UI.setCd(i, hero.cd[i], SKILLS[i].cd);
  post.render(scene, camera);
  frames++; fpsT += dt;
  if (fpsT > 1) {
    window.__fps = Math.round(frames / fpsT); frames = 0; fpsT = 0;
    if (UI.started && window.__fps < 34 && prCap > 1 && (devicePixelRatio || 1) > 1) { prCap = Math.max(1, prCap - 0.5); resize(); }
  }
}
requestAnimationFrame(loop);
window.G = { animals, scene, world, hero, camera, renderer, post, UI, state, Sound };
