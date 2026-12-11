/* Giao diện DOM: joystick nổi, 4 nút kỹ năng (có đếm hồi chiêu), bàn phím, số sát thương. */
import { SKILLS } from './hero.js';
import { makeSkillIcons } from './art.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || /[?&]touch=1/.test(location.search);
if (isTouch) document.body.classList.add('touch');

export const UI = {
  isTouch, started: false, stick: { x: 0, y: 0 }, keys: new Set(), onSkill: null, onStart: null,
  // Vector di chuyển trên mặt phẳng thế giới: x sang phải, z xuống dưới màn hình
  move() {
    let x = 0, z = 0; const k = this.keys;
    if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) z -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) z += 1;
    if (x || z) { const l = Math.hypot(x, z); return { x: x / l, z: z / l }; }
    const m = Math.hypot(this.stick.x, this.stick.y), DEAD = 0.16;
    if (m < DEAD) return { x: 0, z: 0 };
    const s = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
    return { x: this.stick.x * s, z: this.stick.y * s };
  },
};

// ---- Joystick nổi ở nửa trái màn hình
const zone = $('stick-zone'), base = $('stick-base'), knob = $('stick-knob');
let RADIUS = 40, stickId = null, ox = 0, oy = 0;
function moveStick(e) {
  let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy);
  if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  UI.stick.x = dx / RADIUS; UI.stick.y = dy / RADIUS;
}
function endStick(e) {
  if (e.pointerId !== stickId) return;
  stickId = null; UI.stick.x = UI.stick.y = 0;
  knob.style.transform = 'translate(-50%, -50%)'; base.classList.remove('active'); base.style.left = ''; base.style.top = '';
}
zone.addEventListener('pointerdown', (e) => {
  if (stickId !== null) return;
  stickId = e.pointerId; RADIUS = Math.max(24, base.offsetWidth * 0.42);
  try { zone.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
  ox = e.clientX; oy = e.clientY; base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('active');
  moveStick(e); e.preventDefault();
});
zone.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) { moveStick(e); e.preventDefault(); } });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, endStick);

// ---- Nút kỹ năng
const icons = makeSkillIcons();
const buttons = SKILLS.map((s, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'skill s' + i; b.setAttribute('aria-label', s.name);
  b.innerHTML = `<img src="${icons[i]}" alt=""><span class="key">${['J', 'K', 'L', 'U'][i]}</span><span class="cdnum"></span>`;
  b.addEventListener('pointerdown', (e) => { b.classList.add('down'); if (UI.started && UI.onSkill) UI.onSkill(i); e.preventDefault(); });
  const up = () => b.classList.remove('down');
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up);
  $('skills').appendChild(b);
  return b;
});
const lastCd = [-1, -1, -1, -1];
UI.setCd = (i, remain, total) => {
  const f = Math.round((total > 0 ? remain / total : 0) * 100) / 100;
  if (lastCd[i] === f && remain > 0.05) return;
  lastCd[i] = f;
  const b = buttons[i];
  b.style.setProperty('--cd', f);
  b.classList.toggle('cooling', remain > 0.02);
  b.querySelector('.cdnum').textContent = remain > 0.02 ? (remain >= 1 ? Math.ceil(remain) : remain.toFixed(1)) : '';
};
UI.flashSkill = (i) => { const b = buttons[i]; b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); };

// ---- Bàn phím
const KEYMAP = { KeyJ: 0, Space: 0, Digit1: 0, KeyK: 1, Digit2: 1, KeyL: 2, Digit3: 2, ShiftLeft: 2, KeyU: 3, KeyI: 3, Digit4: 3, Semicolon: 3 };
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  UI.keys.add(e.code);
  if (!e.repeat && e.code in KEYMAP && UI.started && UI.onSkill) UI.onSkill(KEYMAP[e.code]);
});
addEventListener('keyup', (e) => UI.keys.delete(e.code));
addEventListener('blur', () => UI.keys.clear());

// ---- Thông báo ngắn
let toastT = null;
UI.toast = (text, ms = 2600) => { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); };

// ---- Màn hình bắt đầu
$('skill-list').innerHTML = SKILLS.map((s, i) => `<li><img src="${icons[i]}" alt=""><b>${s.name}</b><span>${s.desc} · ${s.cost ? s.cost + " năng lượng" : "không tốn năng lượng"}</span><kbd>${['J', 'K', 'L', 'U'][i]}</kbd></li>`).join('');
$('btn-start').addEventListener('click', () => {
  if (isTouch) {
    try {
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen, p = req && req.call(el);
      const lock = () => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {});
      if (p && p.then) p.then(lock).catch(() => {}); else lock();
    } catch (_) { /* bỏ qua */ }
  }
  Sound.start();   // phải gọi ngay trong lần chạm này thì trình duyệt mới cho phát tiếng
  UI.started = true; document.body.classList.add('playing');
  if (UI.onStart) UI.onStart();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Thanh máu trong khung nhân vật
let lastHp = -1;
UI.setHp = (hp, max) => {
  const v = Math.ceil(hp); if (v === lastHp) return; lastHp = v;
  const f = $('hp-fill'), t = $('hp-text'); if (!f) return;
  f.style.width = Math.max(0, (hp / max) * 100) + '%'; t.textContent = v + '/' + max;
  f.parentNode.classList.toggle('low', hp / max < 0.3);
};

// Thanh năng lượng + nút kỹ năng mờ đi khi thiếu năng lượng
let lastEn = -1;
UI.setEn = (en, max) => {
  const v = Math.floor(en); if (v === lastEn) return; lastEn = v;
  const f = $('en-fill'), t = $('en-text'); if (!f) return;
  f.style.width = (en / max) * 100 + '%'; t.textContent = v + '/' + max;
};
const costState = [true, true, true, true];
UI.setCost = (i, ok) => { if (costState[i] === ok) return; costState[i] = ok; buttons[i].classList.toggle('noen', !ok); };
