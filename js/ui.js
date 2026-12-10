/* Giao diện DOM: joystick ảo, nút A, hộp thoại, HUD, toast.
 * Dùng DOM thay vì vẽ chữ trong canvas để tiếng Việt có dấu luôn sắc nét. */
(function (G) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const isTouch = matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window || /[?&]touch=1/.test(location.search);
  if (isTouch) document.body.classList.add('touch');

  const UI = {
    isTouch,
    started: false,
    dialogOpen: false,
    stick: { x: 0, y: 0 },   // -1..1, đã chuẩn hoá theo bán kính cần
    onAction: null,           // game gán hàm xử lý nút A
    onStart: null,
  };

  // ---- Joystick nổi: xuất hiện ở chỗ ngón cái chạm trong nửa trái màn hình ----
  const zone = $('stick-zone');
  const base = $('stick-base');
  const knob = $('stick-knob');
  let RADIUS = 40;   // tính lại theo kích thước cần mỗi lần chạm (cần co theo màn hình)
  let stickId = null, ox = 0, oy = 0;

  function placeBase(x, y) {
    base.style.left = x + 'px';
    base.style.top = y + 'px';
  }
  function resetBase() {
    base.style.left = '';
    base.style.top = '';
  }
  function moveStick(e) {
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
    knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    UI.stick.x = dx / RADIUS;
    UI.stick.y = dy / RADIUS;
  }
  function endStick(e) {
    if (e.pointerId !== stickId) return;
    stickId = null;
    UI.stick.x = UI.stick.y = 0;
    knob.style.transform = 'translate(-50%, -50%)';
    base.classList.remove('active');
    resetBase();
  }
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    RADIUS = Math.max(24, base.offsetWidth * 0.42);
    try { zone.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
    ox = e.clientX; oy = e.clientY;
    placeBase(ox, oy);
    base.classList.add('active');
    moveStick(e);
    e.preventDefault();
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    moveStick(e);
    e.preventDefault();
  });
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  zone.addEventListener('lostpointercapture', endStick);

  // ---- Nút A ----
  const btnA = $('btn-a');
  btnA.addEventListener('pointerdown', (e) => {
    btnA.classList.add('down');
    if (UI.onAction) UI.onAction();
    e.preventDefault();
  });
  const upA = () => btnA.classList.remove('down');
  btnA.addEventListener('pointerup', upA);
  btnA.addEventListener('pointercancel', upA);
  btnA.addEventListener('pointerleave', upA);

  UI.setHint = function (on) { btnA.classList.toggle('hint', !!on); };

  // ---- HUD & toast ----
  UI.setGems = function (n, total) { $('hud-count').textContent = n + '/' + total; };
  UI.refreshIcons = function () { $('hud-gem').src = G.gemIconURL; };

  let toastTimer = null;
  UI.toast = function (text, ms) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2200);
  };

  // ---- Hộp thoại (gõ chữ từng ký tự) ----
  const box = $('dialog');
  const nameEl = $('dialog-name');
  const textEl = $('dialog-text');
  const nextEl = $('dialog-next');
  let lines = [], lineIdx = 0, typing = null, fullText = '', charIdx = 0, doneCb = null;

  function typeLine() {
    fullText = lines[lineIdx];
    charIdx = 0;
    textEl.textContent = '';
    nextEl.style.visibility = 'hidden';
    clearInterval(typing);
    typing = setInterval(() => {
      charIdx++;
      textEl.textContent = fullText.slice(0, charIdx);
      if (charIdx >= fullText.length) finishTyping();
    }, 24);
  }
  function finishTyping() {
    clearInterval(typing);
    typing = null;
    textEl.textContent = fullText;
    nextEl.style.visibility = 'visible';
  }

  UI.say = function (name, textLines, cb) {
    lines = textLines.slice();
    lineIdx = 0;
    doneCb = cb || null;
    nameEl.textContent = name || '';
    box.hidden = false;
    UI.dialogOpen = true;
    document.body.classList.add('talking');
    typeLine();
  };
  UI.advance = function () {
    if (!UI.dialogOpen) return;
    if (typing) { finishTyping(); return; }
    lineIdx++;
    if (lineIdx < lines.length) { typeLine(); return; }
    box.hidden = true;
    UI.dialogOpen = false;
    document.body.classList.remove('talking');
    const cb = doneCb;
    doneCb = null;
    if (cb) cb();
  };
  box.addEventListener('pointerdown', (e) => {
    if (UI.onAction) UI.onAction();
    e.preventDefault();
  });

  // ---- Màn hình bắt đầu ----
  $('btn-start').addEventListener('click', () => {
    if (isTouch) {
      // Toàn màn hình + khoá ngang (Android Chrome hỗ trợ; iOS sẽ bỏ qua).
      try {
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        const p = req && req.call(el);
        const lock = () => screen.orientation && screen.orientation.lock &&
          screen.orientation.lock('landscape').catch(() => {});
        if (p && p.then) p.then(lock).catch(() => {}); else lock();
      } catch (_) { /* bỏ qua */ }
    }
    UI.started = true;
    document.body.classList.add('playing');
    if (UI.onStart) UI.onStart();
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  G.UI = UI;
})(window.G = window.G || {});
