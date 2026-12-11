/* Tiếng động của game, tổng hợp bằng code từ lõi audio.js (không file âm thanh).
 * Quy ước chung: mọi tiếng đều dịu — không có tiếng gắt, đột ngột; những tiếng có cao độ (chuông, tiếng chim, bông lửa...) đều rơi vào gam ngũ cung Rê
 * giống nhạc nền nên nghe hoà vào nhạc chứ không "lạc tông". Tiếng ở xa nhỏ đi, trầm đi và lệch về phía nguồn (audio.js: at()).
 * File này chỉ chứa các "công thức" tiếng; việc khi nào phát nằm ở sound.js. */
import { hz, clamp } from './audio.js';

const PENT_HI = [74, 76, 78, 81, 83, 86, 88, 90, 93];   // Rê5 → La6, cho các tia lấp lánh
const CALL_VOL = { sheep: 1, cow: 0.8, chicken: 0.8, deer: 2.2, fox: 0.5, squirrel: 3, rabbit: 1.4, bird: 1, frog: 1 };   // cân độ to giữa các loài (đã đo)
const FORM = {                                           // dải cộng hưởng (tần số, Q, độ lớn) cho từng kiểu giọng
  baa:   [[700, 6, 1], [1180, 8, 0.6], [2600, 10, 0.2]],
  moo:   [[430, 5, 1], [820, 7, 0.55], [2200, 9, 0.12]],
  cluck: [[800, 6, 1], [1700, 8, 0.5], [2800, 10, 0.2]],
  yip:   [[1000, 7, 1], [2300, 9, 0.6]],
  mew:   [[900, 6, 1], [1900, 9, 0.3]],
  ah:    [[700, 7, 1], [1150, 9, 0.55], [2600, 11, 0.15]],
  oo:    [[380, 7, 1], [820, 9, 0.45], [2400, 10, 0.08]],
};

export class Sfx {
  constructor(eng) {
    this.e = eng; this.c = eng.ctx; this.r = eng.r; this.beds = null; this.pitchJit = 1;
  }
  get t() { return this.e.now() + 0.012; }
  // đầu ra cho một tiếng: có vị trí (sp) hoặc ở ngay tai người chơi
  out(sp, wet = 0, vol = 1, bus = 'sfx') { return this.e.dest(bus, sp, wet, vol); }
  pos(x, z, ref = 6, max = 22) { return this.e.at(x, z, ref, max); }
  pick(a) { return a[(this.r() * a.length) | 0]; }

  // ------------------------------------------------------------------ Nhân vật
  // Bước chân theo mặt đất: grass | dirt | stone | wood | sand. k = độ mạnh, side = -1/1 (chân trái/phải lệch tai rất nhẹ)
  step(surface, k = 1, side = 1) {
    const e = this.e, r = this.r; if (!e.room(0)) return;
    const t = this.t, v = (0.85 + r() * 0.3) * k, p = 0.88 + r() * 0.24;
    const out = this.out({ gain: 1, pan: side * 0.08, lp: 99999 }, 0, 1);
    switch (surface) {
      case 'stone':
        e.noiseHit(t, { f: 2800 * p, Q: 1.6, a: 0.002, peak: 0.07 * v, tau: 0.02 }, out);
        e.osc(t, { f: 1800 * p, f2: 1350 * p, glide: 0.02, a: 0.001, peak: 0.025 * v, tau: 0.012 }, out);
        e.osc(t, { f: 135 * p, f2: 90, glide: 0.04, a: 0.002, peak: 0.07 * v, tau: 0.035 }, out);
        break;
      case 'wood':
        e.osc(t, { f: 200 * p, f2: 128 * p, glide: 0.05, a: 0.002, peak: 0.13 * v, tau: 0.05 }, out);
        e.noiseHit(t, { f: 720 * p, Q: 2.5, a: 0.002, peak: 0.07 * v, tau: 0.04 }, out);
        break;
      case 'sand':
        e.noiseHit(t, { f: 3000 * p, Q: 0.5, a: 0.01, peak: 0.06 * v, tau: 0.07 }, out);
        e.osc(t, { f: 100 * p, f2: 70, glide: 0.05, a: 0.004, peak: 0.04 * v, tau: 0.05 }, out);
        break;
      case 'dirt':
        e.noiseHit(t, { f: 950 * p, Q: 0.7, a: 0.003, peak: 0.08 * v, tau: 0.05 }, out);
        e.osc(t, { f: 100 * p, f2: 72, glide: 0.05, a: 0.003, peak: 0.075 * v, tau: 0.045 }, out);
        break;
      default: // grass
        e.noiseHit(t, { f: 1500 * p, Q: 0.8, a: 0.004, peak: 0.12 * v, tau: 0.035 }, out);
        e.noiseHit(t + 0.012, { f: 4200 * p, Q: 0.7, a: 0.004, peak: 0.03 * v, tau: 0.018 }, out);
        e.osc(t, { f: 112 * p, f2: 80, glide: 0.04, a: 0.003, peak: 0.045 * v, tau: 0.04 }, out);
    }
  }

  // Chém Nguyệt: tiếng vung kiếm vút nhẹ + vài tia lấp lánh như ánh trăng
  slash() {
    const e = this.e, t = this.t + 0.04, out = this.out(null, 0.18, 1);
    e.noiseHit(t, { f: 700, f2: 3400, glide: 0.16, Q: 1.1, a: 0.012, peak: 0.2, tau: 0.07 }, out);
    e.noiseHit(t + 0.02, { type: 'highpass', f: 5000, Q: 0.6, a: 0.01, peak: 0.04, tau: 0.05 }, out);
    e.osc(t, { f: 190, f2: 110, glide: 0.12, a: 0.006, peak: 0.12, tau: 0.07 }, out);
    const o2 = this.out(null, 0.45, 1);
    this.chime(t + 0.07, 93, 0.04, o2); this.chime(t + 0.13, 86, 0.032, o2);
  }
  // Cầu Lửa: tích lực (0 → 0,2 s) rồi vụt đi
  fireCast() {
    const e = this.e, t = this.t, out = this.out(null, 0.2, 1);
    e.osc(t, { f: 330, f2: 560, glide: 0.2, a: 0.04, peak: 0.08, tau: 0.06 }, out);
    e.noiseHit(t, { type: 'lowpass', f: 400, f2: 1800, glide: 0.2, Q: 0.8, a: 0.15, peak: 0.1, tau: 0.05 }, out);
    const t2 = t + 0.2;
    e.noiseHit(t2, { f: 500, f2: 1400, glide: 0.5, Q: 0.8, a: 0.02, peak: 0.16, tau: 0.2 }, out);
    for (let i = 0; i < 3; i++) this.pop(t2 + 0.05 + this.r() * 0.3, out, 0.05);
  }
  // Nổ cầu lửa ở (x, z): tiếng trầm tròn + lách tách + chuông lấp lánh
  explode(x, z) {
    const e = this.e; if (!e.room(1)) return;
    const sp = x == null ? null : this.pos(x, z, 9, 40); if (x != null && !sp) return;
    const t = this.t, out = this.out(sp, 0.35, 0.85);
    e.osc(t, { f: 95, f2: 42, glide: 0.25, a: 0.004, peak: 0.38, tau: 0.22 }, out);
    e.noiseHit(t, { type: 'lowpass', f: 1400, f2: 250, glide: 0.4, Q: 0.7, a: 0.004, peak: 0.3, tau: 0.22 }, out);
    const n = e.lite ? 4 : 7;
    for (let i = 0; i < n; i++) this.pop(t + 0.06 + this.r() * 0.6, out, 0.06);
    const o2 = this.out(sp, 0.5, 1);
    this.chime(t + 0.05, 81, 0.05, o2); this.chime(t + 0.12, 78, 0.045, o2); this.chime(t + 0.2, 74, 0.04, o2);
  }
  // Lướt Gió: hai cú vút lên rồi xuống
  dash() {
    const e = this.e, t = this.t, out = this.out(null, 0.2, 1);
    e.noiseHit(t, { f: 400, f2: 2600, glide: 0.1, Q: 1.4, a: 0.01, peak: 0.15, tau: 0.06 }, out);
    e.noiseHit(t + 0.1, { f: 2600, f2: 500, glide: 0.2, Q: 1.2, a: 0.02, peak: 0.13, tau: 0.1 }, out);
    this.chime(t + 0.04, 88, 0.035, this.out(null, 0.5, 1));
  }
  // Phượng Hoàng Bùng Nổ: hợp xướng dâng lên (0,62 s) rồi bùng nổ bằng chuông và tiếng phượng hót
  ultimate() {
    const e = this.e, t = this.t, out = this.out(null, 0.4, 0.5);
    for (const [f, pk] of [[146.8, 0.13], [220, 0.12], [293.7, 0.1]]) e.voice(t, { f, forms: FORM.ah, a: 0.5, peak: pk * 1.6, hold: 0.1, rel: 0.5, vib: { rate: 5, depth: 0.006, delay: 0.2 }, breath: 0.01 }, out);
    e.noiseHit(t, { type: 'highpass', f: 3000, Q: 0.6, a: 0.6, peak: 0.05, tau: 0.1 }, out);
    e.osc(t, { f: 55, a: 0.6, peak: 0.1, tau: 0.1 }, out);
    const b = t + 0.62, ob = this.out(null, 0.5, 0.5);
    e.osc(b, { f: 80, f2: 38, glide: 0.5, a: 0.006, peak: 0.42, tau: 0.5 }, ob);
    e.noiseHit(b, { f: 300, f2: 3500, glide: 0.6, Q: 0.8, a: 0.02, peak: 0.22, tau: 0.3 }, ob);
    [[74, 0.12], [81, 0.1], [86, 0.09], [90, 0.07]].forEach(([m, pk], i) => this.chime(b + i * 0.03, m, pk, ob));
    const n = e.lite ? 4 : 8;
    for (let i = 0; i < n; i++) this.chime(b + 0.15 + i * 0.13 + this.r() * 0.05, this.pick(PENT_HI), 0.03 + this.r() * 0.02, ob, (this.r() - 0.5) * 0.6);
    const c = b + 0.1;   // tiếng phượng hót: hai nốt trượt, mềm
    e.osc(c, { f: 1175, f2: 1568, glide: 0.28, a: 0.03, peak: 0.07, tau: 0.22, vib: { rate: 7, depth: 0.01, delay: 0.1 } }, ob);
    e.osc(c + 0.32, { f: 1568, f2: 1319, glide: 0.3, a: 0.02, peak: 0.06, tau: 0.3, vib: { rate: 7, depth: 0.01, delay: 0.1 } }, ob);
  }
  hurt() {
    const e = this.e, t = this.t, out = this.out(null, 0.1, 0.7);
    e.osc(t, { f: 170, f2: 95, glide: 0.14, a: 0.004, peak: 0.2, tau: 0.08 }, out);
    e.noiseHit(t, { type: 'lowpass', f: 900, Q: 0.7, a: 0.003, peak: 0.1, tau: 0.06 }, out);
  }
  die() {
    const e = this.e, t = this.t, out = this.out(null, 0.5, 0.6);
    [[69, 0], [66, 0.28], [62, 0.56]].forEach(([m, d]) => this.chime(t + d, m, 0.09, out, 0, 'musicbox'));
    e.osc(t + 0.5, { f: 110, f2: 60, glide: 0.5, a: 0.02, peak: 0.16, tau: 0.3 }, out);
  }
  respawn() {
    const t = this.t, out = this.out(null, 0.5, 0.6);
    [74, 78, 81, 86].forEach((m, i) => this.chime(t + i * 0.11, m, 0.1, out, 0, 'musicbox'));
  }
  noEnergy() {
    const e = this.e, t = this.t, out = this.out(null, 0, 1);
    for (let i = 0; i < 2; i++) e.osc(t + i * 0.09, { f: 230, f2: 180, glide: 0.05, a: 0.003, peak: 0.1, tau: 0.045 }, out);
  }
  // Hình nộm gỗ / bia tập bị đánh
  dummyHit(kind, x, z, crit, kill) {
    const e = this.e; if (!e.room(1)) return;
    const sp = this.pos(x, z, 8, 30); if (!sp) return;
    const t = this.t, out = this.out(sp, 0.12, 1), p = 0.92 + this.r() * 0.16;
    if (kind === 'target') {
      e.noiseHit(t, { type: 'lowpass', f: 700 * p, Q: 0.7, a: 0.002, peak: 0.2, tau: 0.04 }, out);
      e.osc(t, { f: 520 * p, a: 0.002, peak: 0.06, tau: 0.1 }, out);
      e.osc(t, { f: 150 * p, f2: 100, glide: 0.06, a: 0.002, peak: 0.12, tau: 0.06 }, out);
    } else {
      e.osc(t, { f: 240 * p, f2: 160 * p, glide: 0.05, a: 0.002, peak: 0.22, tau: 0.05 }, out);
      e.noiseHit(t, { f: 800 * p, Q: 2, a: 0.002, peak: 0.12, tau: 0.035 }, out);
      e.noiseHit(t + 0.01, { type: 'highpass', f: 3000, Q: 0.6, a: 0.004, peak: 0.03, tau: 0.08 }, out);
    }
    if (crit) { const o2 = this.out(sp, 0.4, 1); this.chime(t + 0.02, 81, 0.07, o2); this.chime(t + 0.06, 86, 0.06, o2); }
    if (kill) {
      for (let i = 0; i < 3; i++) e.noiseHit(t + 0.04 + i * 0.05, { type: 'highpass', f: 1500, Q: 0.7, a: 0.002, peak: 0.13, tau: 0.02 }, out);
      e.osc(t + 0.03, { f: 100, f2: 70, glide: 0.2, a: 0.005, peak: 0.14, tau: 0.2 }, out);
      const o3 = this.out(sp, 0.5, 1);
      [90, 86, 81].forEach((m, i) => this.chime(t + 0.12 + i * 0.1, m, 0.06, o3));
    }
  }

  // ------------------------------------------------------------------ Giao diện
  ui(kind) {
    const t = this.t, out = this.out(null, 0.45, kind === 'start' ? 0.7 : 1);
    if (kind === 'start') [74, 81, 86].forEach((m, i) => this.chime(t + i * 0.09, m, 0.09, out, 0, 'musicbox'));
    else if (kind === 'zone') { this.chime(t, 81, 0.06, out, 0, 'kalimba'); this.chime(t + 0.14, 86, 0.06, out, 0, 'kalimba'); }
    else if (kind === 'on') { this.chime(t, 81, 0.07, out); this.chime(t + 0.1, 86, 0.06, out); }
    else if (kind === 'tick') this.e.osc(t, { f: 880, a: 0.002, peak: 0.05, tau: 0.03 }, this.out(null, 0, 1));
  }

  // ------------------------------------------------------------------ Động vật (peak là độ lớn khi đứng sát; xa thì at() hạ xuống)
  // kind: deer rabbit bird fox squirrel sheep cow chicken frog; v = biến thể (cừu non, nai con, loại chim...); alert = tiếng chào ngắn
  call(kind, x, z, v = 0, alert = false) {
    const e = this.e, r = this.r; if (!e.room(0)) return false;
    const reach = { cow: 30, sheep: 24, deer: 18, chicken: 18, fox: 22, bird: 22, frog: 18, squirrel: 14, rabbit: 10 }[kind] || 16;
    const sp = this.pos(x, z, 5, reach); if (!sp) return false;
    const t = this.t, out = this.out(sp, kind === 'frog' ? 0.25 : 0.18, CALL_VOL[kind] * (kind === 'bird' ? [1.7, 1.6, 1.8][v] || 1.7 : kind === 'deer' && v ? 0.45 : 1));
    switch (kind) {
      case 'sheep': { // be-ee: giọng rung nhẹ, cừu non cao hơn
        const f = 300 * (v ? 1.3 : 1) * (0.92 + r() * 0.16), n = alert ? 1 : (r() < 0.35 ? 2 : 1);
        for (let i = 0; i < n; i++) e.voice(t + i * 0.8, { f, f2: f * 0.84, glide: 0.55, forms: FORM.baa, a: 0.03, peak: 0.5, hold: alert ? 0.3 : 0.5, rel: 0.2, vib: { rate: 24, depth: 0.045, delay: 0.02 }, breath: 0.03 }, out);
        break;
      }
      case 'cow': { // mooo: trầm, dài
        const f = 128 * (0.94 + r() * 0.12);
        e.voice(t, { f, f2: f * 0.74, glide: 1.1, forms: FORM.moo, a: 0.12, peak: 0.6, hold: alert ? 0.5 : 1.0, rel: 0.45, vib: { rate: 5.5, depth: 0.012, delay: 0.3 }, breath: 0.02 }, out);
        break;
      }
      case 'chicken': { // cục tác: vài tiếng ngắn liên tiếp
        const n = alert ? 2 : 2 + ((r() * 3) | 0), f = 520 * (0.9 + r() * 0.2);
        for (let i = 0; i < n; i++) e.voice(t + i * (0.11 + r() * 0.05), { f: f * (1 - i * 0.03), f2: f * 0.7, glide: 0.07, forms: FORM.cluck, a: 0.004, peak: 0.5, hold: 0.045, rel: 0.06, breath: 0.08 }, out);
        if (!alert && r() < 0.4) e.voice(t + n * 0.14 + 0.05, { f: 470, f2: 330, glide: 0.2, forms: FORM.cluck, a: 0.01, peak: 0.55, hold: 0.12, rel: 0.1, breath: 0.08 }, out);
        break;
      }
      case 'deer': { // khịt mũi nhẹ rồi tiếng kêu nhỏ; nai con cao hơn
        e.noiseHit(t, { type: 'lowpass', f: 1400, f2: 500, glide: 0.18, Q: 0.8, a: 0.02, peak: 0.12, tau: 0.09 }, out);
        if (!alert || r() < 0.5) e.voice(t + 0.2, { f: 640 * (v ? 1.35 : 1), f2: 520 * (v ? 1.35 : 1), glide: 0.25, forms: FORM.mew, a: 0.03, peak: 0.25, hold: 0.12, rel: 0.12, vib: { rate: 6, depth: 0.01, delay: 0.05 }, breath: 0.04 }, out);
        break;
      }
      case 'fox': { // gâu gâu nhỏ: hai ba tiếng "yip" cao
        const n = 2 + ((r() * 2) | 0);
        for (let i = 0; i < n; i++) e.voice(t + i * 0.19, { f: 720, f2: 1150, glide: 0.09, forms: FORM.yip, a: 0.01, peak: 0.4, hold: 0.08, rel: 0.08, breath: 0.04 }, out);
        break;
      }
      case 'squirrel': { // chít chít: chuỗi tiếng tách rất nhỏ
        const n = 4 + ((r() * 3) | 0);
        for (let i = 0; i < n; i++) e.noiseHit(t + i * 0.055, { f: 3400 * (0.95 + r() * 0.1), Q: 5, a: 0.002, peak: 0.08, tau: 0.008 }, out);
        e.osc(t + n * 0.055, { f: 2400, f2: 3100, glide: 0.05, a: 0.003, peak: 0.03, tau: 0.04 }, out);
        break;
      }
      case 'rabbit': // tiếng kêu rất khẽ (hiếm)
        e.osc(t, { f: 1900, f2: 1500, glide: 0.06, a: 0.004, peak: 0.05, tau: 0.03 }, out);
        break;
      case 'bird': this.bird(t, v, out); break;
      case 'frog': { // ộp oạp: chuỗi xung ngắn, xung cuối to hơn
        const n = 6 + ((r() * 3) | 0), f = 250 * (0.9 + r() * 0.2);
        for (let i = 0; i < n; i++) e.osc(t + i * 0.032, { f, f2: f * 0.8, glide: 0.02, a: 0.003, peak: 0.1 + (i === n - 1 ? 0.06 : 0), tau: 0.014 }, out);
        if (r() < 0.5) for (let i = 0; i < 4; i++) e.osc(t + 0.4 + i * 0.034, { f: f * 1.15, f2: f * 0.9, glide: 0.02, a: 0.003, peak: 0.08, tau: 0.014 }, out);
        break;
      }
    }
    return true;
  }
  bird(t, v, out) {
    const e = this.e, r = this.r;
    if (v === 0) { // chim sẻ: vài tiếng chip
      const n = 3 + ((r() * 3) | 0);
      for (let i = 0; i < n; i++) e.osc(t + i * (0.09 + r() * 0.03), { f: 3000 + r() * 1000, f2: 3600 + r() * 900, glide: 0.03, a: 0.003, peak: 0.06, tau: 0.03 }, out);
    } else if (v === 1) { // chim cổ đỏ: ba bốn nốt huýt theo gam ngũ cung
      const n = 3 + ((r() * 2) | 0); let k = (r() * 4) | 0;
      for (let i = 0; i < n; i++) {
        const m = [86, 88, 90, 93, 95][clamp(k + ((r() * 3) | 0) - 1, 0, 4)]; k = clamp(k + ((r() * 3) | 0) - 1, 0, 4);
        e.osc(t + i * 0.16, { f: hz(m), f2: hz(m) * 0.96, glide: 0.12, a: 0.01, peak: 0.065, tau: 0.07, vib: { rate: 9, depth: 0.006, delay: 0.03 } }, out);
      }
    } else { // chim xanh: hai nốt gù ấm
      e.osc(t, { f: hz(93), f2: hz(92), glide: 0.18, a: 0.02, peak: 0.055, tau: 0.1 }, out);
      e.osc(t + 0.24, { f: hz(90), f2: hz(89), glide: 0.2, a: 0.02, peak: 0.05, tau: 0.12 }, out);
    }
  }
  // Chim vỗ cánh bay lên (sợ hãi): chuỗi tiếng phập mềm, thưa dần
  flutter(x, z) {
    const e = this.e; if (!e.room(0)) return;
    const sp = this.pos(x, z, 5, 22); if (!sp) return;
    const t = this.t, out = this.out(sp, 0.1, 1.8); let d = 0;
    for (let i = 0; i < 7; i++) { e.noiseHit(t + d, { f: 1500 + this.r() * 1100, Q: 0.8, a: 0.003, peak: 0.07, tau: 0.02 }, out); d += 0.04 + i * 0.006; }
  }
  // Thỏ / ếch / sóc nhảy xuống đất: tiếng bịch rất khẽ
  thump(x, z, big = false) {
    const e = this.e; if (!e.room(0)) return;
    const sp = this.pos(x, z, 4, 12); if (!sp) return;
    e.osc(this.t, { f: big ? 120 : 150, f2: big ? 70 : 90, glide: 0.04, a: 0.002, peak: big ? 0.1 : 0.06, tau: 0.03 }, this.out(sp, 0, 1));
  }
  // Cá nhảy: nước tõm (trả về true nếu đủ gần để nghe thấy)
  plop(x, z, big = true) {
    const e = this.e; if (!e.room(0)) return false;
    const sp = this.pos(x, z, 6, 26); if (!sp) return false;
    const t = this.t, out = this.out(sp, 0.3, 1), k = big ? 1 : 0.6;
    e.osc(t, { f: 620, f2: 260, glide: 0.07, a: 0.002, peak: 0.16 * k, tau: 0.035 }, out);
    e.noiseHit(t, { f: 1100, Q: 1, a: 0.003, peak: 0.08 * k, tau: 0.06 }, out);
    if (big) e.osc(t + 0.1, { f: 1500, f2: 900, glide: 0.04, a: 0.002, peak: 0.04, tau: 0.03 }, out);
    return true;
  }

  // ------------------------------------------------------------------ Nhà sư và chốn thiền
  // mõ gỗ: tiếng "cốc" rỗng; accent = nhịp nhấn
  mo(x, z, accent = false) {
    const e = this.e; if (!e.room(0)) return;
    const sp = this.pos(x, z, 6, 28); if (!sp) return;
    const t = this.t, out = this.out(sp, 0.3, 0.8), a = accent ? 1.5 : 1, f = hz(accent ? 86 : 81);   // La4/Si4 trượt xuống một quãng ba thứ: vẫn trong gam ngũ cung của nhạc
    e.osc(t, { f: f * 0.5, f2: f * 0.42, glide: 0.04, a: 0.002, peak: 0.12 * a, tau: 0.045 }, out);
    e.noiseHit(t, { f: f * 0.75, Q: 6, a: 0.002, peak: 0.18 * a, tau: 0.03 }, out);
  }
  // chuông bát khi cúi lạy
  bowl(x, z, m = 62, peak = 0.12) {
    const e = this.e; if (!e.room(1)) return;
    const sp = this.pos(x, z, 7, 34); if (!sp) return;
    const t = this.t, out = this.out(sp, 0.5, 0.8), f = hz(m);
    e.osc(t, { f, a: 0.02, peak, tau: 1.25 }, out);
    e.osc(t, { f: f * 1.0045, a: 0.02, peak: peak * 0.8, tau: 1.1 }, out);
    e.osc(t, { f: f * 2.71, a: 0.01, peak: peak * 0.26, tau: 0.65 }, out);
    e.osc(t, { f: f * 5.41, a: 0.005, peak: peak * 0.09, tau: 0.3 }, out);
  }
  // chuông chùa trên đồi: trầm, ngân dài
  templeBell(x, z) {
    const e = this.e; if (!e.room(1)) return;
    const sp = this.pos(x, z, 16, 70); if (!sp) return;
    const t = this.t, out = this.out(sp, 0.55, 0.55), f = hz(50);
    e.noiseHit(t, { f: 900, Q: 1.5, a: 0.002, peak: 0.05, tau: 0.03 }, out);
    e.osc(t, { f, a: 0.004, peak: 0.18, tau: 2.2 }, out);
    e.osc(t, { f: f * 2.01, a: 0.004, peak: 0.08, tau: 1.5 }, out);
    e.osc(t, { f: f * 2.74, a: 0.004, peak: 0.05, tau: 1.0 }, out);
    e.osc(t, { f: f * 5.1, a: 0.004, peak: 0.02, tau: 0.5 }, out);
    e.osc(t, { f: f * 1.003, a: 0.004, peak: 0.1, tau: 2.0 }, out);   // hai tần số gần nhau → tiếng ngân "wuu-wuu"
  }

  // ------------------------------------------------------------------ Lửa, dế, chuông gió
  pop(t, out, pk = 0.05) {   // tiếng nổ tí tách của củi
    const f = 1800 + this.r() * 2600;
    this.e.noiseHit(t, { type: 'highpass', f, Q: 0.7, a: 0.001, peak: pk * (0.5 + this.r() * 0.8), tau: 0.008 + this.r() * 0.018 }, out);
  }
  crackle(x, z, k = 1) {
    const e = this.e; if (!e.room(0)) return;
    const sp = this.pos(x, z, 3.5, 16); if (!sp) return;
    const out = this.out(sp, 0.05, 1), t = this.t, n = 1 + ((this.r() * 3) | 0);
    for (let i = 0; i < n; i++) this.pop(t + i * (0.02 + this.r() * 0.05), out, 0.05 * k);
  }
  cricket(pan = 0, k = 1) {
    const e = this.e; if (!e.room(0)) return;
    const t = this.t, out = this.out({ gain: 1, pan, lp: 99999 }, 0.08, 1, 'amb'), f = 4300 + this.r() * 350;
    for (let i = 0; i < 3; i++) e.osc(t + i * 0.042, { f, a: 0.002, peak: 0.02 * k, tau: 0.008 }, out);
  }
  // chuông lấp lánh (dùng cho kỹ năng, giao diện...)
  chime(t, m, peak, out, pan = 0, kind = 'glock') {
    const e = this.e; let dst = out;
    if (pan && this.c.createStereoPanner) { const p = this.c.createStereoPanner(); p.pan.value = pan; p.connect(out); dst = p; }
    e.sample(t, e.bell(m, kind), { peak }, dst);
  }

  // ------------------------------------------------------------------ Nền môi trường chạy liên tục (gió, nước, mương, lửa, tụng kinh)
  initBeds() {
    if (this.beds) return this.beds;
    const e = this.e, c = this.c, beds = {};
    const chain = (src, nodes, pan) => {
      let tail = src;
      for (const n of nodes) { tail.connect(n); tail = n; }
      const g = c.createGain(); g.gain.value = 0; tail.connect(g); tail = g;
      let p = null;
      if (pan && c.createStereoPanner) { p = c.createStereoPanner(); g.connect(p); tail = p; }
      tail.connect(e.bus.amb.in);
      const w = c.createGain(); w.gain.value = 0.25; tail.connect(w); w.connect(e.verbIn);
      return { g, p };
    };
    const loop = (buf) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, this.r() * 2); return s; };
    const bq = (type, f, Q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; };
    beds.wind = chain(loop(e.pink), [bq('bandpass', 550, 0.3)], false);
    beds.water = chain(loop(e.pink), [bq('bandpass', 800, 0.5)], true);
    beds.brook = chain(loop(e.noise), [bq('bandpass', 1800, 1.2), bq('lowpass', 3500, 0.5)], true);
    beds.fire = chain(loop(e.pink), [bq('lowpass', 260, 0.7)], true);
    // tụng kinh: nhiều giọng trầm "ôm" trên nền Rê, cộng hưởng nguyên âm u/o
    const mix = c.createGain(); mix.gain.value = 1;
    for (const [f, a, det] of [[73.4, 0.5, -5], [110, 0.35, 4], [146.8, 0.5, -3], [220, 0.22, 6]]) {
      const o = c.createOscillator(), g = c.createGain(); o.setPeriodicWave(e.glottal); o.frequency.value = f; o.detune.value = det; g.gain.value = a;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 4.6 + this.r() * 1.2; lg.gain.value = f * 0.004; lfo.connect(lg); lg.connect(o.frequency); lfo.start();
      o.connect(g); g.connect(mix); o.start();
    }
    const fs = c.createGain(); fs.gain.value = 1;
    for (const [fr, Q, a] of FORM.oo) { const b = bq('bandpass', fr, Q), g = c.createGain(); g.gain.value = a; mix.connect(b); b.connect(g); g.connect(fs); }
    beds.chant = chain(fs, [], true);
    this.beds = beds; return beds;
  }
  // gain: độ lớn 0..1 (đã nhân theo khoảng cách), pan: -1..1
  bed(name, gain, pan = 0, tc = 0.35) {
    const b = this.beds && this.beds[name]; if (!b) return;
    const k = { wind: 0.06, water: 0.15, brook: 0.07, fire: 0.1, chant: 0.25 }[name] || 0.05, n = this.e.now();
    b.g.gain.setTargetAtTime(gain * k, n, tc);
    if (b.p) b.p.pan.setTargetAtTime(pan, n, 0.3);
  }
}
