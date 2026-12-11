/* Giao diện DOM: joystick nổi, 4 nút kỹ năng (đếm hồi chiêu, khoá theo truyện), nút tương tác (E), bảng nhiệm vụ, mũi tên chỉ đường, sổ tay, bàn phím. */
import { SKILLS } from './hero.js';
import { makeSkillIcons } from './art.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || /[?&]touch=1/.test(location.search);
if (isTouch) document.body.classList.add('touch');

export const UI = {
  isTouch, started: false, mode: 'story', stick: { x: 0, y: 0 }, keys: new Set(), onSkill: null, onStart: null, onAct: null, bookHTML: null,
  locked: false,   // đang hội thoại / cắt cảnh: nhân vật đứng yên, bỏ qua phím kỹ năng
  paused: false,   // đang mở sổ tay: dừng thế giới
  // Vector di chuyển trên mặt phẳng thế giới: x sang phải, z xuống dưới màn hình
  move() {
    if (this.locked) return { x: 0, z: 0 };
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
// vào hội thoại giữa chừng thì thả cần ngay, khỏi bị kẹt hướng đi
UI.releaseStick = () => { stickId = null; UI.stick.x = UI.stick.y = 0; knob.style.transform = 'translate(-50%, -50%)'; base.classList.remove('active'); base.style.left = ''; base.style.top = ''; UI.keys.clear(); };

// ---- Nút kỹ năng
const icons = makeSkillIcons();
const buttons = SKILLS.map((s, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'skill s' + i; b.setAttribute('aria-label', s.name);
  b.innerHTML = `<img src="${icons[i]}" alt=""><span class="key">${['J', 'K', 'L', 'U'][i]}</span><span class="cdnum"></span>`;
  b.addEventListener('pointerdown', (e) => { b.classList.add('down'); if (UI.started && !UI.locked && UI.onSkill) UI.onSkill(i); e.preventDefault(); });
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
UI.setSkillLocked = (i, locked) => { buttons[i].classList.toggle('locked', !!locked); if (!locked) { buttons[i].classList.remove('fresh'); void buttons[i].offsetWidth; buttons[i].classList.add('fresh'); setTimeout(() => buttons[i].classList.remove('fresh'), 3600); } };

// ---- Bàn phím
const KEYMAP = { KeyJ: 0, Space: 0, Digit1: 0, KeyK: 1, Digit2: 1, KeyL: 2, Digit3: 2, ShiftLeft: 2, KeyU: 3, KeyI: 3, Digit4: 3, Semicolon: 3 };
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyQ' && !e.repeat && UI.started && UI.mode === 'story') { UI.toggleBook(); return; }
  if (e.code === 'Escape' && !$('book').hidden) { UI.toggleBook(false); return; }
  if (UI.paused) return;
  UI.keys.add(e.code);
  if (e.repeat || !UI.started || UI.locked) return;
  if (e.code === 'KeyE') { if (UI.onAct) UI.onAct(); return; }
  if (e.code in KEYMAP && UI.onSkill) UI.onSkill(KEYMAP[e.code]);
});
addEventListener('keyup', (e) => UI.keys.delete(e.code));
addEventListener('blur', () => UI.keys.clear());

// ---- Thông báo ngắn (xếp hàng để thông báo quan trọng không bị đè mất)
let toastT = null, toastBusyUntil = 0; const toastQ = [];
function showToast(text, ms) {
  const el = $('toast'); el.textContent = text; el.classList.add('show');
  toastBusyUntil = performance.now() + Math.min(ms, 1700);
  clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('show'); nextToast(); }, ms);
}
function nextToast() {
  const n = toastQ.shift(); if (!n) return;
  const wait = toastBusyUntil - performance.now();
  if (wait > 30) { setTimeout(() => showToast(n.text, n.ms), wait + 120); } else showToast(n.text, n.ms);
}
UI.toast = (text, ms = 2600, soft = false) => {
  const busy = performance.now() < toastBusyUntil;
  if (!busy) { showToast(text, ms); return; }
  if (soft) return;                                  // tên khu vực: bỏ qua nếu đang bận
  while (toastQ.length >= 3) toastQ.shift();
  toastQ.push({ text, ms });
  clearTimeout(toastT); toastT = setTimeout(() => { $('toast').classList.remove('show'); nextToast(); }, Math.max(60, toastBusyUntil - performance.now()));
};

// ---- Nút tương tác, gợi ý, bảng nhiệm vụ, mũi tên chỉ đường, thanh trùm
const act = $('act'), actLabel = $('act-label'), hintEl = $('hint'), tracker = $('tracker'), marker = $('marker'), boss = $('boss');
let actTxt = null;
UI.setAction = (label, dim = false) => {
  const key = label ? label + (dim ? '|d' : '') : null; if (key === actTxt) return; actTxt = key;
  act.hidden = !label; actLabel.textContent = label || ''; act.classList.toggle('dim', !!dim);
};
act.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (UI.started && !UI.locked && UI.onAct) UI.onAct(); });
let hintTxt = null;
UI.hint = (text) => { if (text === hintTxt) return; hintTxt = text; hintEl.hidden = !text; hintEl.textContent = text || ''; };
let trKey = '';
UI.setTracker = (title, obj, warm) => {
  const key = (title || '') + '|' + (obj || '') + '|' + (warm ?? ''); if (key === trKey) return;
  const changed = (trKey.split('|')[1] || '') !== (obj || ''); trKey = key;
  tracker.hidden = !title; if (!title) return;
  $('tr-title').textContent = title; $('tr-obj').textContent = obj || ''; $('tr-obj').style.display = obj ? '' : 'none';
  $('tr-warm').textContent = warm == null ? '' : 'Độ No Ấm của Làng: ' + warm;
  UI.layout();
  if (changed) { tracker.classList.remove('pulse'); void tracker.offsetWidth; tracker.classList.add('pulse'); }
};
UI.layout = () => { const h = $('hud').getBoundingClientRect(); if (h.height) tracker.style.top = Math.round(h.bottom + 6) + 'px'; };
addEventListener('resize', () => UI.layout());
UI.setMarker = (m) => { // m: null | { x, y, edge, ang } toạ độ màn hình; ang tính bằng độ (0 = chỉ sang phải)
  if (!m) { if (!marker.hidden) marker.hidden = true; return; }
  marker.hidden = false; marker.classList.toggle('edge', !!m.edge);
  marker.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) rotate(${m.edge ? m.ang.toFixed(1) : 0}deg)`;
};
let bossKey = '';
UI.setBoss = (name, f, sac) => {
  const key = name ? `${name}|${Math.round(f * 100)}|${sac == null ? '-' : Math.round(sac * 100)}` : ''; if (key === bossKey) return; bossKey = key;
  boss.hidden = !name; if (!name) return;
  $('boss-name').textContent = name; $('boss-fill').style.width = Math.max(0, f) * 100 + '%';
  const u = $('boss-sac'); u.style.display = sac == null ? 'none' : ''; if (sac != null) u.style.width = Math.max(0, sac) * 100 + '%';
};
let lvKey = '';
UI.setLevel = (lv, frac) => {
  const key = lv + '|' + Math.round(frac * 100); if (key === lvKey) return; lvKey = key;
  $('lv-badge').textContent = lv; $('xp-fill').style.width = Math.min(100, frac * 100) + '%';
};

// ---- Sổ tay (Q)
let bookTab = 'quest';
function renderBook() {
  $('book-body').innerHTML = UI.bookHTML ? UI.bookHTML(bookTab) : '';
  document.querySelectorAll('#book .tabs button[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === bookTab));
}
UI.toggleBook = (force) => {
  const open = force === undefined ? $('book').hidden : force;
  if (open && (UI.locked || !UI.started)) return;
  $('book').hidden = !open; UI.paused = open; if (open) { UI.releaseStick(); renderBook(); $('btn-book').classList.remove('new'); } Sound.ui(open ? 'on' : 'tick');
};
$('btn-book').addEventListener('click', () => UI.toggleBook());
$('book-close').addEventListener('click', () => UI.toggleBook(false));
$('book').addEventListener('pointerdown', (e) => { if (e.target === $('book')) UI.toggleBook(false); });
document.querySelectorAll('#book .tabs button[data-tab]').forEach((b) => b.addEventListener('click', () => { bookTab = b.dataset.tab; renderBook(); Sound.ui('tick'); }));
UI.bookNew = () => $('btn-book').classList.add('new');

// ---- Màn hình bắt đầu
$('skill-list').innerHTML = SKILLS.map((s, i) => `<li><img src="${icons[i]}" alt=""><b>${s.name}</b><span>${s.desc} · ${s.cost ? s.cost + " năng lượng" : "không tốn năng lượng"}</span><kbd>${['J', 'K', 'L', 'U'][i]}</kbd></li>`).join('');
function begin(mode) {
  if (UI.started) return;
  if (isTouch) {
    try {
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen, p = req && req.call(el);
      const lock = () => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {});
      if (p && p.then) p.then(lock).catch(() => {}); else lock();
    } catch (_) { /* bỏ qua */ }
  }
  Sound.start();   // phải gọi ngay trong lần chạm này thì trình duyệt mới cho phát tiếng
  UI.mode = mode; UI.started = true; document.body.classList.add('playing'); document.body.classList.toggle('story', mode === 'story');
  UI.layout();
  if (UI.onStart) UI.onStart(mode);
}
$('btn-start').addEventListener('click', () => begin('story'));
$('btn-sandbox').addEventListener('click', () => begin('sandbox'));
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Thanh máu trong khung nhân vật
let lastHp = -1;
UI.setHp = (hp, max) => {
  const v = Math.ceil(hp) + '/' + max; if (v === lastHp) return; lastHp = v;
  const f = $('hp-fill'), t = $('hp-text'); if (!f) return;
  f.style.width = Math.max(0, (hp / max) * 100) + '%'; t.textContent = Math.ceil(hp) + '/' + max;
  f.parentNode.classList.toggle('low', hp / max < 0.3);
};

// Thanh năng lượng + nút kỹ năng mờ đi khi thiếu năng lượng
let lastEn = -1;
UI.setEn = (en, max) => {
  const v = Math.floor(en) + '/' + max; if (v === lastEn) return; lastEn = v;
  const f = $('en-fill'), t = $('en-text'); if (!f) return;
  f.style.width = (en / max) * 100 + '%'; t.textContent = Math.floor(en) + '/' + max;
};
const costState = [true, true, true, true];
UI.setCost = (i, ok) => { if (costState[i] === ok) return; costState[i] = ok; buttons[i].classList.toggle('noen', !ok); };
