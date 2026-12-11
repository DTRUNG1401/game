/* Cầu nối giữa game và âm thanh.
 *  - Khởi động trong cử chỉ chạm đầu tiên (nút "Bắt đầu") vì trình duyệt không cho tự phát tiếng.
 *  - Theo dõi nhân vật, động vật, nhà sư, lửa, nước để phát đúng lúc, đúng chỗ (nhạc đổi theo khu vực, bước chân theo mặt đất...).
 *  - Nút loa ở góc phải trên: bật/tắt tiếng + chỉnh to nhỏ ba nhóm (nhạc nền, hiệu ứng, môi trường); phím M để tắt/bật nhanh.
 * Mọi hàm công khai đều "nuốt" lỗi: âm thanh hỏng thì game vẫn chạy bình thường. */
import { AudioEngine, clamp } from './audio.js';
import { Music, catOf } from './music.js';
import { Sfx } from './sfx.js';
import { zoneName, POND, LAKE, TEMPLE, PLAZA, PLOTS, farmPlot, channelDist, onBridge, dirtAmount, inArena, inEllipse } from './layout.js';

const KEY = 'langxanh.sound.v1';
const DEF = { muted: false, music: 0.7, sfx: 0.75, amb: 0.7 };
const cfg = { ...DEF };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* không đọc được thì dùng mặc định */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* bỏ qua */ } };
const volGain = (v) => Math.min(1.7, (v / 0.7) ** 2);   // thanh trượt 0..1 → hệ số khuếch đại (0,7 = mức chuẩn đã cân)

const S = {
  ctx: null, eng: null, music: null, sfx: null, on: false, run: false, hidden: false, errors: 0,
  cat: 'village', zn: '', zoneT: 0, stepK: 0, surfT: 0, surf: 'grass', slow: 0,
  an: new WeakMap(), bucket: 2, anT: 0, warmT: 0,
  mk: { beat: -1, prevT: null }, nextPop: 0, nextCk: 0, nextBell: 0, nextPlop: 0, gap: {}, ducking: null, muteTimer: null,
};
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const fail = (e) => { S.errors++; if (S.errors <= 3) console.warn('[sound]', e); };

// khoảng cách hai lần phát tiếng gọi tự nhiên của từng loài (giây); [0, 0] = chỉ kêu khi có động tác
const CALL = { sheep: [12, 32], cow: [22, 50], chicken: [6, 15], deer: [35, 80], fox: [45, 110], squirrel: [18, 45], bird: [6, 16], rabbit: [0, 0], frog: [0, 0] };
const GREET = new Set(['sheep', 'cow', 'deer', 'fox', 'chicken']);
const STARTLE = new Set(['sheep', 'cow', 'deer', 'fox', 'chicken', 'squirrel']);
// khoảng nghỉ tối thiểu (giây) giữa hai tiếng của cùng một loài, bất kể con nào kêu: đàn đông không kêu rần rần
const GAP = { sheep: 3.5, cow: 6, chicken: 4, deer: 8, fox: 10, squirrel: 6, bird: 2.5, rabbit: 4, frog: 1.2 };
const WIND = { valley: 0.7, plaza: 0.5, village: 0.75, camp: 0.7, training: 0.8, farm: 1 };

function surfaceAt(x, z) {
  if (onBridge(x, z)) return 'wood';
  if (inArena(x, z, 0)) return 'sand';
  if (inEllipse(x, z, PLAZA, 0.4) < 1 || inEllipse(x, z, TEMPLE, 0.8) < 1) return 'stone';
  const pi = farmPlot(x, z);
  if (pi >= 0) return PLOTS[pi].soil === false ? 'grass' : 'dirt';
  return dirtAmount(x, z) > 0.05 ? 'dirt' : 'grass';
}

function applyVolumes(instant) {
  const e = S.eng; if (!e) return;
  const tc = instant ? 0.001 : 0.08, n = e.now();
  e.setBus('music', volGain(cfg.music), tc); e.setBus('sfx', volGain(cfg.sfx), tc); e.setBus('amb', volGain(cfg.amb), tc);
  e.master.gain.setTargetAtTime(cfg.muted ? 0 : 0.9, n, cfg.muted ? 0.05 : 0.12);
}
function resumeCtx() {
  if (!S.ctx || cfg.muted || S.hidden) return;
  if (S.ctx.state !== 'running') { const p = S.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
}
const ready = () => S.on && S.run && !cfg.muted;

// ---------------------------------------------------------------- bước chân, nền môi trường, nhà sư
function footsteps(hero) {
  const k = Math.floor(hero.walkT * 3.5);
  if (hero.moving && !hero.dead && k !== S.stepK) {
    if (S.eng.now() > S.surfT) { S.surfT = S.eng.now() + 0.25; S.surf = surfaceAt(hero.pos.x, hero.pos.z); }
    S.sfx.step(S.surf, 1, k & 1 ? 1 : -1);
  }
  S.stepK = k;
}
function nearestFire(world, x, z) {
  let best = null, bd = 1e9;
  for (const F of world.fires || []) { const d = Math.hypot(F.x - x, F.z - z); if (d < bd) { bd = d; best = F; } }
  return { F: best, d: bd };
}
function environment(now, hero, world) {   // 10 lần mỗi giây
  const sfx = S.sfx, x = hero.pos.x, z = hero.pos.z;
  const gust = 0.65 + 0.35 * Math.sin(now * 0.37) * Math.sin(now * 0.23 + 1.3);
  sfx.bed('wind', (WIND[S.cat] ?? 0.7) * gust, 0, 0.6);
  let wg = 0, wp = 0;
  for (const W of [POND, LAKE]) {
    const u = Math.sqrt(inEllipse(x, z, W, 0)), d = Math.max(0, (u - 1) * (W.rx + W.rz) / 2), g = Math.pow(clamp(1 - d / 16, 0, 1), 1.5);
    if (g > wg) { wg = g; wp = clamp((W.cx - x) / 12, -1, 1) * 0.7; }
  }
  sfx.bed('water', wg, wp, 0.4);
  sfx.bed('brook', Math.pow(clamp(1 - Math.max(channelDist(x, z), 0) / 9, 0, 1), 1.5), 0, 0.4);
  const { F, d } = nearestFire(world, x, z), fg = F ? Math.pow(clamp(1 - d / 14, 0, 1), 1.6) : 0;
  sfx.bed('fire', fg, F ? clamp((F.x - x) / 8, -1, 1) * 0.7 : 0, 0.4);
  if (F && fg > 0.06 && now > S.nextPop) { S.nextPop = now + 0.1 + Math.random() * 0.5 / (fg + 0.2); sfx.crackle(F.x, F.z, 1); }
  S.fireG = fg;
  // dế về chiều (không ở thung lũng nước và sân thiền; nhỏ đi khi gần lửa)
  if ((S.cat === 'village' || S.cat === 'camp' || S.cat === 'training' || S.cat === 'farm') && now > S.nextCk) {
    S.nextCk = now + 0.5 + Math.random() * 1.5; sfx.cricket((Math.random() - 0.5) * 1.4, 1 - fg * 0.85);
  }
  // chuông chùa vọng từ xa
  if (now > S.nextBell) {
    S.nextBell = now + 42 + Math.random() * 35;
    if (Math.hypot(x - TEMPLE.cx, z - TEMPLE.cz) < 52) sfx.templeBell(TEMPLE.cx, TEMPLE.cz);
  }
  // tụng kinh: đoạn tụng của sư trưởng (giây 1,4 → 4,2 trong chu kỳ 6 giây) + tiếng ngân nền của cả nhóm
  if (world.elder && world.plazaC) {
    const [pcx, pcz] = world.plazaC, dd = Math.hypot(x - pcx, z - pcz), T = world.time % 6;
    const sm = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    const env = sm(1.2, 1.7, T) * (1 - sm(4.1, 4.7, T));
    sfx.bed('chant', Math.pow(clamp(1 - dd / 30, 0, 1), 1.4) * (0.28 + 0.72 * env), clamp((pcx - x) / 10, -1, 1) * 0.6, 0.25);
  }
}
function monks(hero, world) {   // mỗi khung hình, bám theo hoạt hoạ của sư trưởng
  const el = world.elder, pc = world.plazaC; if (!el || !pc) return;
  const d = Math.hypot(hero.pos.x - pc[0], hero.pos.z - pc[1]), T = world.time % 6, m = S.mk;
  if (d > 34) { m.prevT = null; m.beat = -1; return; }
  const ex = el.position.x, ez = el.position.z;
  if (T > 1.4 && T < 4.2) {
    const beat = Math.floor((T - 1.4) * 3.2);
    if (beat !== m.beat) { m.beat = beat; if (beat % 2 === 0 || beat % 6 === 5) S.sfx.mo(ex, ez, beat % 6 === 5); }
  } else m.beat = -1;
  if (m.prevT != null && m.prevT < 4.9 && T >= 4.9) S.sfx.bowl(ex, ez, 62, 0.12);   // cúi lạy → chuông bát
  m.prevT = T;
}

// ---------------------------------------------------------------- động vật
const frameIdx = (a) => Math.round(a.tex.offset.x * a.atlas.cols);
// cho một con vật cất tiếng: tốn "xu" trong túi chung, tôn trọng khoảng nghỉ của loài; chỉ tính khi tiếng đủ gần để nghe thấy
function speak(a, v, alert, cost, now) {
  if (S.bucket < cost || now < (S.gap[a.kind] || 0)) return false;
  if (!S.sfx.call(a.kind, a.pos.x, a.pos.z, v, alert)) return false;
  S.bucket -= cost; S.gap[a.kind] = now + (GAP[a.kind] || 3) * (1 + Math.random() * 0.5);
  return true;
}
function creatures(now, hero, animals) {
  const sfx = S.sfx, hx = hero.pos.x, hz = hero.pos.z, list = animals.list;
  S.bucket = Math.min(2, S.bucket + 0.06);   // tối đa ~0,6 tiếng kêu mỗi giây: chuồng gia súc đông vẫn thưa và dễ chịu
  for (let i = 0; i < list.length; i++) {
    const a = list[i], dx = a.pos.x - hx, dz = a.pos.z - hz;
    if (dx * dx + dz * dz > 900) { const s0 = S.an.get(a); if (s0) s0.st = a.state; continue; }
    let s = S.an.get(a);
    if (!s) { const c = CALL[a.kind] || [0, 0]; s = { st: a.state, fr: -1, next: now + (c[1] ? rnd(2, c[1]) : 1e9), greet: 0, croak: 0 }; S.an.set(a, s); }
    const F = a.atlas.frames, fi = frameIdx(a), v = a.kind === 'bird' ? i % 3 : (a.kind === 'deer' && a.s < 0.7 ? 1 : 0);
    // đổi trạng thái → phản ứng
    if (a.state !== s.st) {
      if (a.state === 'fly') { sfx.flutter(a.pos.x, a.pos.z); if (Math.random() < 0.5) speak(a, v, false, 0.5, now); }
      else if (a.state === 'flee') {
        if (a.sp.hop) sfx.thump(a.pos.x, a.pos.z, a.kind === 'rabbit');
        else if (STARTLE.has(a.kind) && Math.random() < 0.7) speak(a, v, true, 0.5, now);
      }
      s.st = a.state;
    }
    // ếch kêu đúng lúc hình ếch há miệng; thỏ/ếch nhảy chạm đất
    if (fi !== s.fr) {
      if (a.kind === 'frog' && F.croak === fi && now > s.croak && speak(a, 0, false, 1, now)) s.croak = now + 2.4 + Math.random() * 3;
      else if (a.sp.hop && F.hop === s.fr && fi !== F.hop) sfx.thump(a.pos.x, a.pos.z, false);
      else if (F.alert === fi && now > s.greet && GREET.has(a.kind) && Math.random() < 0.5 && speak(a, v, true, 1, now)) s.greet = now + 30;
      s.fr = fi;
    }
    // tiếng gọi tự nhiên, thưa
    if (now > s.next && (a.state === 'idle' || a.state === 'eat' || a.state === 'walk')) {
      const c = CALL[a.kind]; s.next = now + rnd(c[0], c[1]);
      speak(a, v, false, 1, now);
    }
  }
  // Cá nhảy: chỉ phát tiếng "tõm" lúc cá chạm lại mặt nước, và thưa (khoảng 1,6–4 giây một tiếng) để bên hồ nghe như giọt nước chứ không dồn dập
  for (const f of animals.fish) {
    const jumping = f.jump > 0;
    if (jumping === !!f._snd) continue;
    f._snd = jumping;
    if (!jumping && now > S.nextPlop && sfx.plop(f.x, f.z, true)) S.nextPlop = now + rnd(1.6, 4);
  }
}

// ---------------------------------------------------------------- nút loa
function wireDom() {
  const $ = (id) => document.getElementById(id), btn = $('btn-sound'), panel = $('sound-panel');
  if (!btn || !panel) return;
  const toggle = $('snd-toggle'), sync = () => {
    document.body.classList.toggle('muted', cfg.muted);
    btn.setAttribute('aria-pressed', String(cfg.muted)); btn.title = cfg.muted ? 'Đang tắt tiếng' : 'Âm thanh';
    toggle.textContent = cfg.muted ? 'Bật tiếng' : 'Tắt tiếng';
    for (const k of ['music', 'sfx', 'amb']) { const r = $('vol-' + k); r.value = Math.round(cfg[k] * 100); r.style.setProperty('--v', r.value + '%'); }
  };
  Sound._sync = sync; sync();
  const show = (v) => { panel.hidden = !v; btn.setAttribute('aria-expanded', String(v)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); show(panel.hidden); });
  toggle.addEventListener('click', () => Sound.setMuted(!cfg.muted));
  for (const k of ['music', 'sfx', 'amb']) {
    $('vol-' + k).addEventListener('input', (e) => { Sound.setVolume(k, e.target.value / 100); e.target.style.setProperty('--v', e.target.value + '%'); });
  }
  document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) show(false); }, true);
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) { Sound.setMuted(!cfg.muted); if (Sound.ready) Sound.ui('tick'); } });
}
// ---------------------------------------------------------------- giao diện công khai của game
export const Sound = {
  cfg,
  get ready() { return ready(); },
  get started() { return S.on; },
  // gọi trong sự kiện chạm/click của nút Bắt đầu
  start() {
    try {
      if (S.on) { resumeCtx(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (_) { /* bỏ qua */ } }
      const ctx = new AC({ latencyHint: 'interactive' });
      const lite = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3 || /[?&]lite=1/.test(location.search);
      const eng = new AudioEngine(ctx, { lite });
      S.ctx = ctx; S.eng = eng; S.sfx = new Sfx(eng); S.music = new Music(eng); S.sfx.initBeds();
      S.run = ctx.state === 'running';
      ctx.onstatechange = () => { S.run = ctx.state === 'running'; };
      document.addEventListener('visibilitychange', () => {
        S.hidden = document.hidden;
        if (S.hidden) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else resumeCtx();
      });
      // trên điện thoại, hệ điều hành có thể tự tạm dừng âm thanh (cuộc gọi, khoá màn hình...): chạm lần sau sẽ bật lại
      document.addEventListener('pointerdown', () => { if (S.on && ctx.state !== 'running') resumeCtx(); }, true);
      S.on = true; applyVolumes(true);
      S.music.setZone(S.cat, true); S.music.start();
      if (Sound._sync) Sound._sync();
      if (cfg.muted) Sound.setMuted(true);
      else { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); S.sfx.ui('start'); }
    } catch (e) { fail(e); S.on = false; }
  },
  setMuted(m) {
    try {
      cfg.muted = !!m; save(); if (Sound._sync) Sound._sync();
      if (!S.eng) return;
      clearTimeout(S.muteTimer);
      if (cfg.muted) { applyVolumes(false); S.muteTimer = setTimeout(() => { if (cfg.muted && S.ctx.state === 'running') { const p = S.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }, 400); }
      else { resumeCtx(); applyVolumes(false); }
    } catch (e) { fail(e); }
  },
  setVolume(name, v) { try { cfg[name] = clamp(v, 0, 1); save(); applyVolumes(false); } catch (e) { fail(e); } },

  // mỗi khung hình
  update(dt, hero, world, animals) {
    if (!ready()) return;
    try {
      const e = S.eng, now = e.now();
      e.listener.x = hero.pos.x; e.listener.z = hero.pos.z;
      S.zoneT -= dt;
      if (S.zoneT <= 0) {
        S.zoneT = 0.4; S.zn = zoneName(hero.pos.x, hero.pos.z); const cat = catOf(S.zn);
        if (cat !== S.cat) { S.cat = cat; S.music.setZone(cat); }
      }
      footsteps(hero); monks(hero, world);
      S.anT -= dt;
      if (S.anT <= 0) { S.anT = 0.1; environment(now, hero, world); creatures(now, hero, animals); }
      if (now > S.warmT) { S.warmT = now + 0.06; S.music.warmStep(); }
    } catch (err) { fail(err); }
  },

  // sự kiện từ nhân vật và thế giới
  skill(i) {
    if (!ready()) return;
    try {
      const s = S.sfx; [s.slash, s.fireCast, s.dash, s.ultimate][i].call(s);
      if (i === 3) { S.music.duck(0.5, 0.05); clearTimeout(S.ducking); S.ducking = setTimeout(() => S.music && S.music.duck(1, 0.6), 2200); }
    } catch (e) { fail(e); }
  },
  explode(x, z) { if (ready()) try { S.sfx.explode(x, z); } catch (e) { fail(e); } },
  hurt() { if (ready()) try { S.sfx.hurt(); } catch (e) { fail(e); } },
  die() { if (ready()) try { S.sfx.die(); } catch (e) { fail(e); } },
  respawn() { if (ready()) try { S.sfx.respawn(); } catch (e) { fail(e); } },
  noEnergy() { if (ready()) try { S.sfx.noEnergy(); } catch (e) { fail(e); } },
  dummyHit(kind, x, z, crit, kill) { if (ready()) try { S.sfx.dummyHit(kind, x, z, crit, kill); } catch (e) { fail(e); } },
  ui(kind) { if (ready()) try { S.sfx.ui(kind); } catch (e) { fail(e); } },
  // quái vật / trồng trọt: có vị trí (nghe nhỏ dần theo khoảng cách); truyện: ngay tai người chơi
  mon(what, kind, x, z, strong) { if (ready()) try { S.sfx.mon(what, kind, x, z, strong); } catch (e) { fail(e); } },
  farm(what, x, z) { if (ready()) try { S.sfx.farm(what, x, z); } catch (e) { fail(e); } },
  story(what) {
    if (!ready()) return;
    try {
      S.sfx.story(what);
      // những khoảnh khắc lớn: nhạc nền lùi xuống một lúc cho tiếng chuông / tiếng gầm nổi lên
      const DUCK = { bell: [0.55, 6000], ceremony: [0.55, 7000], rumble: [0.5, 4500], roar: [0.5, 3800] }[what];
      if (DUCK) { S.music.duck(DUCK[0], 0.1); clearTimeout(S.ducking); S.ducking = setTimeout(() => S.music && S.music.duck(1, 0.8), DUCK[1]); }
    } catch (e) { fail(e); }
  },

  // số liệu cho kiểm thử
  debug() { return { on: S.on, run: S.run, state: S.ctx && S.ctx.state, cat: S.cat, zone: S.zn, voices: S.eng ? { ...S.eng.v } : null, errors: S.errors, bucket: S.bucket, fireG: S.fireG, surf: S.surf, music: S.music ? { slot: S.music.slot, mix: { ...S.music.mix } } : null }; },
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireDom); else wireDom();
