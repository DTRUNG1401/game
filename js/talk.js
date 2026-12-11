/* Lớp kể chuyện trên màn hình: hộp thoại có chữ chạy, màn chữ mở đầu, thư của Aric, thẻ chương, màn tối chuyển cảnh.
 * Mọi hàm trả về Promise, xong khi người chơi chạm / bấm tiếp (hoặc hết giờ với thẻ và màn tối). */
import { UI } from './ui.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// khoá mặt: [tên, màu, chữ cái]
export const FACES = {
  aric: ['Aric', '#cf3a2e', 'A'], tuquang: ['Sư trưởng Từ Quang', '#d89a20', 'T'], batam: ['Bà Tám', '#5a7a3a', 'B'], quyet: ['Đội trưởng Quyết', '#8a3a3a', 'Q'],
  dan: ['Dân làng', '#4a6a9a', 'D'], be: ['Em bé', '#4a8a5a', 'E'], sign: ['', '#8a6a3a', '✎'], none: ['', '#5a5a64', '…'],
};
const CPS = 52;   // số chữ mỗi giây

export const Talk = {
  open: false,       // đang có hộp thoại / thư / màn mở đầu → khoá điều khiển nhân vật
  busy: false,       // thêm cả khi đang chạy thẻ chương hay màn tối
  quick: false,      // (kiểm thử) bỏ qua chờ bấm
  _adv: null,

  // lines: [[khoá mặt, nội dung, (tên thay thế)], ...]. opts.sign: kiểu biển báo
  say(lines, opts = {}) {
    return new Promise((resolve) => {
      const box = $('talk'), nameEl = $('talk-name'), textEl = $('talk-text'), face = $('talk-face');
      let i = 0, shown = 0, full = '', timer = 0, t0 = 0, typing = false;
      Talk.open = true; document.body.classList.add('talking'); UI.releaseStick(); box.hidden = false; box.classList.toggle('sign', !!opts.sign);
      const show = () => {
        const [k, text, nm] = lines[i], F = FACES[k] || FACES.none;
        full = text; shown = 0; typing = true; t0 = performance.now();
        nameEl.textContent = nm ?? F[0]; face.style.background = F[1]; face.textContent = F[2];
        textEl.textContent = '';
        cancelAnimationFrame(timer);
        const tick = () => {
          shown = Math.min(full.length, Math.floor(((performance.now() - t0) / 1000) * CPS));
          textEl.textContent = full.slice(0, shown);
          if (shown >= full.length) { typing = false; return; }
          timer = requestAnimationFrame(tick);
        };
        tick();
        if (Sound.ready) Sound.ui('tick');
      };
      const advance = () => {
        if (typing) { cancelAnimationFrame(timer); shown = full.length; textEl.textContent = full; typing = false; return; }
        i++;
        if (i >= lines.length) { finish(); return; }
        show();
      };
      const finish = () => {
        cancelAnimationFrame(timer); box.hidden = true; box.removeEventListener('pointerdown', onPtr); Talk._adv = null;
        document.body.classList.remove('talking'); Talk.open = false; resolve();
      };
      const onPtr = (e) => { e.preventDefault(); e.stopPropagation(); advance(); };
      box.addEventListener('pointerdown', onPtr);
      Talk._adv = advance;
      show();
      if (Talk.quick) { const q = () => { if (!Talk.open || Talk._adv !== advance) return; advance(); if (Talk._adv === advance) setTimeout(q, 5); }; setTimeout(q, 5); }
    });
  },

  // stanzas: [[dòng, dòng, ...], ...]. Mỗi đoạn hiện từng dòng một; chạm để hiện hết / sang đoạn kế.
  async intro(stanzas) {
    const el = $('intro'), p = $('intro-text');
    Talk.open = true; Talk.busy = true; UI.releaseStick(); document.body.classList.add('talking');
    el.classList.remove('out'); el.hidden = false; p.innerHTML = '';
    let skip = false, next = false;
    const onPtr = (e) => { e.preventDefault(); if (!allShown) skip = true; else next = true; };
    let allShown = false; el.addEventListener('pointerdown', onPtr); Talk._adv = () => { if (!allShown) skip = true; else next = true; };
    for (const st of stanzas) {
      p.innerHTML = ''; allShown = false; skip = false; next = false;
      const spans = st.map((t) => { const s = document.createElement('span'); s.textContent = t; p.appendChild(s); return s; });
      for (let k = 0; k < spans.length; k++) {
        spans[k].classList.add('on');
        for (let w = 0; w < (Talk.quick ? 2 : 140) && !skip; w++) await sleep(10);   // ~1,4 s giữa hai dòng
        if (skip) { spans.forEach((s) => s.classList.add('on')); break; }
      }
      allShown = true; skip = false;
      for (let w = 0; w < (Talk.quick ? 2 : 520) && !next; w++) await sleep(10);       // tự sang đoạn kế sau ~5 s nếu không chạm
      p.querySelectorAll('span').forEach((s) => { s.style.opacity = 0; });
      await sleep(Talk.quick ? 5 : 700);
    }
    el.removeEventListener('pointerdown', onPtr); Talk._adv = null;
    el.classList.add('out'); document.body.classList.remove('talking'); Talk.open = false;
    await sleep(Talk.quick ? 5 : 900); el.hidden = true; Talk.busy = false;
  },

  // thư: { to, body, sign }
  letter(L) {
    return new Promise((resolve) => {
      const el = $('letter');
      $('letter-to').textContent = L.to || ''; $('letter-body').textContent = L.body || ''; $('letter-sign').textContent = L.sign || '';
      Talk.open = true; UI.releaseStick(); document.body.classList.add('talking'); el.hidden = false; if (Sound.ready) Sound.ui('letter');
      let ready = false; setTimeout(() => { ready = true; }, Talk.quick ? 5 : 1400);
      const done = () => { if (!ready) return; el.hidden = true; el.removeEventListener('pointerdown', done); Talk._adv = null; document.body.classList.remove('talking'); Talk.open = false; resolve(); };
      el.addEventListener('pointerdown', done); Talk._adv = done;
      if (Talk.quick) setTimeout(done, 20);
    });
  },

  async card(title, sub, ms = 2800) {
    const el = $('card'); $('card-title').textContent = title; $('card-sub').textContent = sub || '';
    Talk.busy = true; el.hidden = false; await sleep(Talk.quick ? 30 : ms); el.hidden = true; Talk.busy = false;
  },

  // màn tối: black = true thì tối dần, false thì sáng dần
  async fade(black, ms = 800) {
    const v = $('veil'); v.style.transitionDuration = ms + 'ms'; v.style.opacity = black ? 1 : 0;
    await sleep(Talk.quick ? 20 : ms + 40);
  },
};

// phím bấm tiếp khi đang có hộp thoại (chạy ở pha "capture" nên chặn được phím kĩ năng)
addEventListener('keydown', (e) => {
  if (!Talk.open || !Talk._adv) return;
  if (['Space', 'Enter', 'KeyE', 'KeyJ', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) Talk._adv(); }
}, true);
