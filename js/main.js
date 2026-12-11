/* Khởi tạo Three.js, vòng lặp chính, camera nghiêng kiểu HD-2D, và nối các phần của truyện (kinh nghiệm, quái, ruộng, nhân vật phụ, ánh sáng, kịch bản). */
import * as THREE from '../lib/three.module.min.js';
import { World, PLAY, FIRE, PITCH, zoneName } from './world.js';
import { Hero, SKILLS } from './hero.js';
import { Animals } from './animals.js';
import { Post } from './post.js';
import { pointScale } from './fx.js';
import { UI } from './ui.js';
import { Sound } from './sound.js';
import { Talk } from './talk.js';
import { Rpg, ITEMS } from './rpg.js';
import { Npcs } from './npcs.js';
import { Interact } from './interact.js';
import { Daylight } from './daylight.js';
import { Monsters } from './monsters.js';
import { Farm } from './farm.js';
import { Story } from './story.js';

THREE.ColorManagement.enabled = false; // màu pixel-art giữ nguyên như đã vẽ (không đổi không gian màu)

const $ = (id) => document.getElementById(id);
function fail(msg) { $('boot-error').textContent = msg; $('boot-error').style.display = 'flex'; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
const shake = (m) => { state.shake = Math.max(state.shake, m); };
const flash = (v) => { state.flash = Math.max(state.flash, v); };
// chữ nổi trên đầu: sát thương, +EXP, vật phẩm, lên cấp (cls: '', 'crit', 'hurt', 'exp', 'item', 'lvup')
function floatText(x, y, z, text, cls = '') {
  const p = project(x, y, z), el = document.createElement('div');
  el.className = 'dmg' + (cls ? ' ' + cls : ''); el.textContent = text;
  el.style.left = p.x + (Math.random() - 0.5) * 24 + 'px'; el.style.top = p.y + 'px';
  fxLayer.appendChild(el); el.addEventListener('animationend', () => el.remove());
}

let story = null, farm = null;   // được tạo ở dưới; các hook bên dưới chỉ chạy sau đó
const hero = new Hero(scene, world, {
  shake,
  hitstop: (t) => { state.hitstop = Math.max(state.hitstop, t); },
  flash,
  project,
  scare: (x, z, r) => animals.scare(x, z, r),
  noEnergy: () => UI.toast('Không đủ năng lượng!', 900),
  onDeath: () => UI.toast(UI.mode === 'story' ? 'Aric gục ngã… dân làng đưa anh về chỗ nghỉ.' : 'Aric gục ngã... đang hồi sinh bên đống lửa', 2400),
  onRespawn: () => UI.toast(UI.mode === 'story' ? 'Aric tỉnh lại.' : 'Hồi sinh!', 1400),
  damageNumber: (x, y, z, dmg, crit, hurt) => floatText(x, y, z, dmg, (crit ? 'crit' : '') + (hurt ? ' hurt' : '')),
  explode: (x, z, r) => { if (farm) farm.onExplode(x, z, r); },
  shouldBoom: (x, z) => !!farm && farm.stubbleAt(x, z),
  locked: () => UI.toast('Kĩ năng này chưa học — sẽ mở ở các hồi sau.', 1800),
  dummyDown: (d) => { if (UI.mode === 'story' && story && story.dummyToday < 6) { story.dummyToday++; rpg.gainExp(2, d.x, d.z, 'dummy'); } },
});

const animals = new Animals(scene, world);

// ---- Tiến trình nhân vật: kinh nghiệm, cấp độ, túi đồ
const rpg = new Rpg(hero, {
  exp: (n, x, z) => floatText(x ?? hero.pos.x, 2.3, z ?? hero.pos.z, '+' + n + ' EXP', 'exp'),
  levelUp: (lv) => {
    UI.toast(`Lên cấp ${lv}! Máu, năng lượng và sức mạnh đều tăng.`, 3400); Sound.story('level');
    hero.ring(hero.pos.x, hero.pos.z, 2.6, 0xffe08a, 0.7); hero.burst(hero.pos.x, 0.9, hero.pos.z, 36, [1, 0.92, 0.5, 1], [1, 0.5, 0.1, 0], 4.5, 1);
    floatText(hero.pos.x, 2.8, hero.pos.z, 'CẤP ' + lv, 'lvup'); flash(0.1);
  },
  change: () => UI.setLevel(rpg.level, rpg.progress()),
  item: (id, n) => { UI.toast(`Nhận: ${ITEMS[id] ? ITEMS[id].n : id}${n > 1 ? ' ×' + n : ''}`, 2000); Sound.story('pickup'); },
});
UI.setLevel(rpg.level, rpg.progress());

const npcs = new Npcs(world);
const interact = new Interact(hero);
const day = new Daylight(world, post, scene);

// ---- Ruộng: các hook báo cho người chơi biết chuyện gì vừa xảy ra
farm = new Farm(world, hero, rpg, {
  toast: (t, ms) => UI.toast(t, ms),
  ruined: () => UI.toast('Một thửa ruộng bị phá hết! Cuốc đất rồi gieo lại.', 3200),
  fireWarn: () => UI.toast('Lửa lan trong ruộng! Múc nước ở mương rồi bấm E để dập lửa.', 4400),
  watered: (pl, grew) => { if (grew) UI.toast('Mầm đã vươn thành lúa non.', 1800); },
  harvested: (pl, n) => { rpg.gainExp(8, pl.cx, pl.cz, 'harvest'); floatText(pl.cx, 1.6, pl.cz, '+' + n + ' lúa', 'item'); },
  burned: (pl) => {
    rpg.add('tro', 3, true); rpg.gainExp(10, pl.cx, pl.cz, 'burn'); rpg.addWarm(4);
    floatText(pl.cx, 1.6, pl.cz, '+3 Tro Mịn', 'item'); UI.toast('Rơm đã hoá tro ấm — đất thửa này sẽ cho nhiều lúa hơn.', 3000);
  },
});
farm.bind(interact);

// ---- Quái vật: thưởng kinh nghiệm và vật rơi khi hạ
const monsters = new Monsters(scene, world, hero, {
  project, shake, flash,
  say: (t) => UI.toast(t, 2800),
  bossBar: (name, f, sac) => UI.setBoss(name, f, sac),
  kill: (m) => {
    const K = m.K; if (m.sac) return;
    rpg.gainExp(K.exp, m.x, m.z, 'kill'); rpg.kills[K.name] = (rpg.kills[K.name] || 0) + 1;
    if (K.drop && Math.random() < K.drop) { rpg.add('tro', 1, true); floatText(m.x, 1.5, m.z, '+1 Tro Mịn', 'item'); }
    if (K.tinh) { rpg.add('trotinh', K.tinh, true); floatText(m.x, 2.1, m.z, `+${K.tinh} Tro Tinh`, 'item'); }
  },
});
monsters.farm = farm;

UI.onSkill = (i) => { if (!hero.useSkill(i, UI)) UI.flashSkill(i); };

// ---- Camera theo nhân vật (hoặc theo điểm nhìn của đoạn truyện: cam.focus)
const camTarget = new THREE.Vector3(hero.pos.x, 0, hero.pos.z);
function setPointScale(fov) { pointScale.value = (viewH * viewPr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))); }
let viewH = innerHeight, viewPr = 1;
const cam = { focus: null, snap: () => placeCamera(0, true) };
function placeCamera(dt, snap) {
  const f = cam.focus, px = f ? f.x : hero.pos.x, pz = f ? f.z : hero.pos.z;
  const tx = clamp(px, PLAY.xmin + 8, PLAY.xmax - 8), tz = clamp(pz, PLAY.zmin + 6, PLAY.zmax - 4);
  const k = snap ? 1 : 1 - Math.pow(f ? 0.05 : 0.0015, dt);
  camTarget.x += (tx - camTarget.x) * k; camTarget.z += (tz - camTarget.z) * k;
  const sx = (Math.random() - 0.5) * state.shake, sy = (Math.random() - 0.5) * state.shake;
  camera.position.set(camTarget.x + sx, CAM_DIST * Math.sin(PITCH) + sy, camTarget.z + CAM_DIST * Math.cos(PITCH));
  camera.lookAt(camTarget.x + sx, 0.9, camTarget.z);
  camera.updateMatrixWorld();
}

// ---- Cốt truyện
story = new Story({ world, hero, monsters, farm, rpg, npcs, interact, day, cam, project, hooks: { shake, flash } });
UI.bookHTML = (tab) => story.bookHTML(tab);
UI.onStart = (mode) => story.start(mode);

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
const IDLE_INPUT = { move: () => ({ x: 0, z: 0 }) };
let last = performance.now(), frames = 0, fpsT = 0, zoneT = 0, zoneNow = null;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  dt *= window.__timeScale ?? 1; // (dùng khi kiểm thử: làm chậm thời gian)
  UI.locked = Talk.open || Talk.busy || story.cine;   // đang hội thoại / cắt cảnh: nhân vật đứng yên
  if (!UI.paused) {                                    // mở sổ tay thì cả thế giới dừng lại
    if (state.hitstop > 0) { state.hitstop -= dt; dt *= 0.08; }
    world.update(dt, camera);
    animals.update(dt, hero);
    hero.update(dt, story.drive || (UI.started ? UI : IDLE_INPUT));
    monsters.update(dt); farm.update(dt); npcs.update(dt);
    interact.update(); story.update(dt); day.update(dt);
    Sound.update(dt, hero, world, animals);
    // báo tên khu vực khi bước vào (kiểm tra 3 lần mỗi giây; đứng yên ở ranh giới sẽ không nhấp nháy vì chỉ báo khi đổi khu)
    zoneT -= dt;
    if (zoneT <= 0) {
      zoneT = 0.35; const zn = zoneName(hero.pos.x, hero.pos.z);
      if (zn !== zoneNow) { const first = zoneNow === null; zoneNow = zn; if (!first && UI.started && !UI.locked && zn) { UI.toast(zn, 1700, true); Sound.ui('zone'); } }
    }
    state.shake *= Math.pow(0.0004, dt); if (state.shake < 0.002) state.shake = 0;
    state.flash *= Math.pow(0.002, dt);
  }
  world.windU.hero.value.set(hero.pos.x, 0, hero.pos.z);
  { // vị trí nhân vật trên màn hình (px của bộ đệm) để đục lỗ những vật che khuất
    tmp.set(hero.pos.x, hero.pos.y + 0.9, hero.pos.z).project(camera);
    const bw = renderer.domElement.width, bh = renderer.domElement.height;
    world.windU.heroS.value.set((tmp.x * 0.5 + 0.5) * bw, (tmp.y * 0.5 + 0.5) * bh, camera.position.distanceTo(hero.pos));
    world.windU.heroR.value = 0.25 * bh;
  }
  placeCamera(UI.paused ? 0 : dt, false);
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
window.G = { animals, scene, world, hero, camera, renderer, post, UI, state, Sound, rpg, story, farm, monsters, npcs, day, Talk, interact, cam };
