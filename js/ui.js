/* Giao diện DOM: thanh máu/năng lượng, ô kỹ năng đếm hồi chiêu, joystick, bàn phím, bảng chọn ký ức, sổ ký ức. */
import { SKILLS } from './data/hero.js';
import { T } from './data/text.js';
import { skillIcon, VIEW } from './visuals.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || /[?&]touch=1/.test(location.search);
if (isTouch) document.body.classList.add('touch');

export const UI = {
  isTouch, started: false, modal: false, stick: { x: 0, y: 0 }, keys: new Set(), onSkill: null, onAim: null, onBoss: null, onStart: null, onJournal: null,
  // Bàn phím: 8 hướng. Cần ảo: mọi hướng (độ dài vector = tốc độ 0..1)
  move() {
    if (this.modal) return { x: 0, z: 0 };
    let x = 0, z = 0; const k = this.keys;
    if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) z -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) z += 1;
    if (x || z) { const l = Math.hypot(x, z); return { x: x / l, z: z / l }; }
    const m = Math.hypot(this.stick.x, this.stick.y), DEAD = 0.15;       // cần ảo: mọi hướng, tốc độ theo độ nghiêng
    if (m < DEAD) return { x: 0, z: 0 };
    const f = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
    return { x: this.stick.x * f, z: this.stick.y * f };
  },
};

// ---- Thanh máu / năng lượng
const bars = { hp: $('bar-hp'), en: $('bar-en') };
const lastBar = { hp: -1, en: -1 };
function setBar(k, v, max, label) {
  const r = Math.round(v);
  if (lastBar[k] === r) return; lastBar[k] = r;
  bars[k].firstChild.style.width = Math.max(0, Math.min(100, (v / max) * 100)) + '%';
  bars[k].querySelector('span').textContent = `${label} ${r}/${max}`;
}
UI.setHp = (v, max) => setBar('hp', v, max, T.hp);
UI.setEnergy = (v, max) => setBar('en', v, max, T.energy);
UI.flashEnergy = () => { const b = bars.en; b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); };

// ---- Joystick nổi nửa trái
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
  ox = e.clientX; oy = e.clientY; base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('active'); moveStick(e); e.preventDefault();
});
zone.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) { moveStick(e); e.preventDefault(); } });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, endStick);

// ---- Ô kỹ năng
const buttons = SKILLS.map((s, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'skill s' + i; b.setAttribute('aria-label', s.name);
  b.innerHTML = `<img src="${skillIcon(s.id)}" alt=""><span class="key">${s.key}</span>${s.cost ? `<span class="cost">${s.cost}</span>` : ''}<span class="cdnum"></span>${i === 0 ? '<span class="combo"></span>' : ''}`;
  // Chạm: tự nhắm địch gần nhất. Giữ và kéo: chọn hướng, thả tay để tung chiêu.
  let drag = null; const DRAG_PX = 16;
  const dirOf = (e) => { const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0, z = dy / Math.sin(VIEW.pitch), l = Math.hypot(dx, z) || 1; return { mode: 'dir', x: dx / l, z: z / l }; };
  b.addEventListener('pointerdown', (e) => {
    if (!UI.started || UI.modal || drag) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dir: null }; b.classList.add('down');
    try { b.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
    e.preventDefault();
  });
  b.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > DRAG_PX) { drag.dir = dirOf(e); if (UI.onAim && s.id !== 'bung') UI.onAim(i, drag.dir); }
    e.preventDefault();
  });
  const end = (e, cast) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; b.classList.remove('down'); if (UI.onAim) UI.onAim(i, null);
    if (cast && UI.started && !UI.modal && UI.onSkill) UI.onSkill(i, d.dir && s.id !== 'bung' ? d.dir : { mode: 'auto' });
  };
  b.addEventListener('pointerup', (e) => end(e, true)); b.addEventListener('pointercancel', (e) => end(e, false));
  $('skills').appendChild(b); return b;
});
const lastCd = [-1, -1, -1, -1];
UI.setCd = (i, remain, total) => {
  const f = Math.round((total > 0 ? remain / total : 0) * 100) / 100;
  if (lastCd[i] === f && remain > 0.05) return; lastCd[i] = f;
  const b = buttons[i]; b.style.setProperty('--cd', f); b.classList.toggle('cooling', remain > 0.02);
  b.querySelector('.cdnum').textContent = remain > 0.02 ? (remain >= 1 ? Math.ceil(remain) : remain.toFixed(1)) : '';
};
UI.setAffordable = (i, ok) => buttons[i].classList.toggle('poor', !ok);
UI.setCombo = (n) => { const el = buttons[0].querySelector('.combo'); el.textContent = n ? `${n}/3` : ''; };
UI.flashSkill = (i) => { const b = buttons[i]; b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); };

// ---- Bảng chọn ký ức (game tạm dừng)
const mc = $('memory-choice');
$('mc-title').textContent = T.memoryChoiceTitle; $('mc-hint').textContent = T.memoryChoiceHint;
$('mc-cancel').textContent = T.memoryCancel; $('mc-reset').textContent = T.memoryRestoreAll;
let choiceKeys = null;
function closeChoice() { mc.classList.remove('open'); UI.modal = false; choiceKeys = null; UI.keys.clear(); }
// o: { list, locked, canReset, onPick(id), onCancel(), onReset() }
UI.openChoice = (o) => {
  UI.modal = true; UI.stick.x = UI.stick.y = 0; mc.classList.add('open');
  const cards = $('mc-cards'); cards.innerHTML = '';
  o.list.forEach((m, i) => {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'mcard';
    c.innerHTML = `<kbd>${i + 1}</kbd><b></b><span></span><em></em>`;
    c.querySelector('b').textContent = m.name; c.querySelector('span').textContent = m.text; c.querySelector('em').textContent = `${T.memoryEffect}: ${m.effect}`;
    c.addEventListener('click', () => { closeChoice(); o.onPick(m.id); });
    cards.appendChild(c);
  });
  $('mc-locked').textContent = `🔒 “${o.locked.text}” — ${T.memoryLocked}.`;
  $('mc-reset').style.display = o.canReset ? '' : 'none';
  $('mc-reset').onclick = () => { closeChoice(); o.onReset(); };
  $('mc-cancel').onclick = () => { closeChoice(); o.onCancel(); };
  choiceKeys = (code) => { const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[code]; if (n !== undefined && o.list[n]) { closeChoice(); o.onPick(o.list[n].id); } else if (code === 'Escape') { closeChoice(); o.onCancel(); } };
};

// ---- Sổ ký ức
const mj = $('memory-journal');
$('mj-title').textContent = T.memoryJournalTitle; $('mj-close').textContent = T.memoryClose; $('mj-reset').textContent = T.memoryRestoreAll;
$('btn-memory').textContent = T.memoryButton;
function closeJournal() { mj.classList.remove('open'); UI.modal = false; UI.keys.clear(); }
// o: { memories, burned(id), locked, canReset, onReset() }
UI.openJournal = (o) => {
  UI.modal = true; UI.stick.x = UI.stick.y = 0; mj.classList.add('open');
  const ul = $('mj-list'); ul.innerHTML = '';
  const row = (cls, name, state, text, extra) => {
    const li = document.createElement('li'); li.className = cls;
    li.innerHTML = '<b></b><i></i><span></span>' + (extra ? '<em></em>' : '');
    li.querySelector('b').textContent = name; li.querySelector('i').textContent = state; li.querySelector('span').textContent = text;
    if (extra) li.querySelector('em').textContent = extra; ul.appendChild(li);
  };
  row('locked', o.locked.name, `🔒 ${T.memoryLocked}`, `“${o.locked.text}”`);
  for (const m of o.memories) {
    const b = o.burned(m.id);
    row(b ? 'burned' : '', m.name, b ? T.memoryBurned : T.memoryIntact, m.text, b ? `${T.memoryEffect}: ${m.effect}` : '');
  }
  $('mj-reset').style.display = o.canReset ? '' : 'none';
  $('mj-reset').onclick = () => { o.onReset(); closeJournal(); UI.openJournal(o); };
  $('mj-close').onclick = closeJournal;
};
$('btn-boss').textContent = T.bossButton;
$('btn-boss').addEventListener('click', () => { if (UI.started && !UI.modal && UI.onBoss) UI.onBoss(); });
$('btn-memory').addEventListener('click', () => { if (UI.started && !UI.modal && UI.onJournal) UI.onJournal(); });

// ---- Bàn phím
const KEYMAP = { KeyJ: 0, Digit1: 0, KeyK: 1, Digit2: 1, KeyL: 2, Digit3: 2, KeyI: 3, Digit4: 3 };
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (UI.modal) { if (choiceKeys) choiceKeys(e.code); else if (e.code === 'Escape' || e.code === 'KeyM') closeJournal(); return; }
  UI.keys.add(e.code);
  if (!e.repeat && e.code in KEYMAP && UI.started && UI.onSkill) UI.onSkill(KEYMAP[e.code], { mode: 'key' });
  if (!e.repeat && e.code === 'KeyB' && UI.started && UI.onBoss) UI.onBoss();
  if (!e.repeat && e.code === 'KeyM' && UI.started && UI.onJournal) UI.onJournal();
});
addEventListener('keyup', (e) => UI.keys.delete(e.code));
addEventListener('blur', () => UI.keys.clear());

// ---- Thông báo ngắn
let toastT = null;
UI.toast = (text, ms = 2600) => { const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); };

// ---- Màn hình bắt đầu
$('t-name').textContent = T.gameTitle; $('t-stage').textContent = T.stageTitle; $('btn-start').textContent = T.start;
$('t-help-touch').textContent = T.helpTouch; $('t-help-desk').textContent = T.helpDesk; $('rotate-text').textContent = T.rotate;
$('skill-list').innerHTML = SKILLS.map((s) => `<li><img src="${skillIcon(s.id)}" alt=""><b>${s.name}</b><span>${s.desc}</span><kbd>${s.key}</kbd></li>`).join('');
$('btn-start').addEventListener('click', () => {
  if (isTouch) {
    try {
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen, p = req && req.call(el);
      const lock = () => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {});
      if (p && p.then) p.then(lock).catch(() => {}); else lock();
    } catch (_) { /* bỏ qua */ }
  }
  UI.started = true; document.body.classList.add('playing'); if (UI.onStart) UI.onStart();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
