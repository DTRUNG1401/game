/* Nhạc nền của game: "Hoàng Hôn Làng Xanh".
 * Cung Rê trưởng (gam ngũ cung D E F# A B, thêm Đô# ở hợp âm La), nhịp 6/8, nốt móc đơn dài 0,37 giây, mỗi ô nhịp 2,22 giây,
 * vòng hợp âm 8 ô nhịp:  Dmaj9 | Bm7 | Gmaj7 | Asus4 | Dmaj7 | F#m7 | Gmaj7 | A   (cuối vòng là La → trở về Rê nghe như "về nhà").
 * Bài dài 32 ô nhịp (~71 giây): giai điệu A | giai điệu B (cao hơn) | giai điệu A có chuông vọng quãng tám | khúc nghỉ chỉ có chuông gió.
 * Mỗi khu vực của bản đồ có một cách phối riêng (nhạc cụ, độ dày), chuyển khu thì hoà dần vào nhau trong ~3 giây.
 * Mọi nốt đều do code tạo ra từ lõi audio.js, không có file nhạc. */
import { hz } from './audio.js';

export const EIGHTH = 60 / (54 * 3);   // một nốt móc đơn: nốt đen chấm = 54 nhịp/phút
export const BAR = EIGHTH * 6;
const LOOK = 0.6;                       // lên lịch trước bấy nhiêu giây (đủ để không vấp khi khung hình chậm)

// ---------------------------------------------------------------- Dữ liệu bản nhạc (số midi: 60 = Đô giữa, 69 = La 440 Hz)
const ROOT  = [38, 47, 43, 45, 38, 42, 43, 45];                 // nốt trầm chính mỗi ô nhịp
const FIFTH = [45, 42, 50, 52, 45, 49, 50, 52];                 // nốt trầm thứ hai (nhịp 2 của 6/8)
const PAD = [[57, 62, 64, 66], [59, 62, 66, 69], [55, 59, 62, 66], [57, 62, 64, 69], [57, 62, 66, 69], [57, 61, 64, 66], [55, 59, 62, 66], [57, 61, 64, 69]];
const ARP = [
  [50, 57, 62, 64, 66, 69], [54, 57, 59, 62, 66, 69], [50, 55, 59, 62, 66, 69], [52, 57, 62, 64, 69, 71],
  [50, 57, 61, 62, 66, 69], [54, 57, 61, 64, 66, 69], [50, 55, 59, 62, 66, 69], [52, 57, 61, 64, 69, 73],
];
const ARP_PAT = [[0, 1, 3, 4, 5, 4], [0, 2, 3, 4, 5, 3]];       // ô chẵn / ô lẻ rải khác nhau một chút
const ARP_VEL = [1, 0.55, 0.75, 0.95, 0.55, 0.7];                // nhịp mạnh (1 và 4) rõ hơn
// giai điệu: mỗi ô nhịp là danh sách [nốt, số nốt móc đơn]; tổng mỗi ô = 6
const MEL_A = [
  [[69, 3], [66, 1], [69, 2]], [[71, 3], [69, 1], [66, 2]], [[74, 3], [71, 1], [69, 2]], [[64, 2], [66, 1], [69, 3]],
  [[69, 3], [66, 1], [69, 1], [71, 1]], [[73, 3], [71, 1], [69, 2]], [[74, 2], [71, 2], [69, 2]], [[64, 4], [66, 2]],
];
const MEL_B = [
  [[74, 3], [76, 1], [78, 2]], [[78, 3], [76, 1], [74, 2]], [[71, 2], [74, 2], [78, 2]], [[76, 3], [74, 1], [69, 2]],
  [[74, 3], [78, 1], [81, 2]], [[81, 3], [78, 1], [76, 2]], [[74, 2], [71, 2], [69, 2]], [[69, 6]],
];
const toGrid = (bars) => bars.map((b) => { const g = new Array(6).fill(null); let p = 0; for (const [m, n] of b) { g[p] = [m, n]; p += n; } return g; });
const GRID_A = toGrid(MEL_A), GRID_B = toGrid(MEL_B);
const CHIMES = [74, 76, 78, 81, 83, 86, 88, 90, 93];             // chuông gió: cùng gam ngũ cung, từ Rê5 lên La6

// ---------------------------------------------------------------- Phối khí theo khu vực (0 → 1)
const BASE = { pad: 0, bass: 0, chime: 0, perc: 0, bowl: 0, a_harp: 0, a_guitar: 0, a_pluck: 0, a_kal: 0, m_bell: 0, m_box: 0, m_flute: 0, m_hum: 0, m_pluck: 0 };
const Z = {
  village:  { ...BASE, pad: 0.55, bass: 0.55, chime: 0.18, a_harp: 0.9, m_bell: 0.85, m_flute: 0.3 },
  valley:   { ...BASE, pad: 0.8, bass: 0.35, chime: 0.4, bowl: 0.5, a_harp: 0.55, m_bell: 0.3, m_flute: 1, m_hum: 0.35 },
  plaza:    { ...BASE, pad: 0.7, bass: 0.3, chime: 0.45, bowl: 0.8, a_harp: 0.18, m_bell: 0.3, m_hum: 0.8 },
  camp:     { ...BASE, pad: 0.45, bass: 0.6, chime: 0.08, perc: 0.2, a_guitar: 0.75, m_hum: 0.55, m_flute: 0.25, m_pluck: 0.2 },
  training: { ...BASE, pad: 0.5, bass: 0.6, chime: 0.05, perc: 0.65, a_pluck: 0.7, m_pluck: 0.8, m_bell: 0.25 },
  farm:     { ...BASE, pad: 0.45, bass: 0.5, chime: 0.3, perc: 0.3, a_kal: 0.85, m_box: 0.85, m_flute: 0.2 },
};
const CAT = {
  'Chùa trên đồi': 'valley', 'Hồ Sen': 'valley', 'Thung lũng Thiền': 'valley', 'Sân thiền của các nhà sư': 'plaza', 'Đồi nhà sư': 'plaza',
  'Khu cắm trại': 'camp', 'Khu đấu tập': 'training', 'Đồng ruộng & nông trại': 'farm',
};
export const catOf = (zoneName) => CAT[zoneName] || 'village';

// độ lớn gốc của từng lớp (trước khi nhân với độ đậm của khu)
const LV = { pad: 0.034, bass: 0.18, arp: 0.31, mel: 0.105, chime: 0.07, drum: 0.3, shaker: 0.1, bowl: 0.12 };
const ARPK = { harp: 1, guitar: 1, pluck: 2, kalimba: 0.23 };   // chỉnh cho các loại đàn có độ lớn ngang nhau

export class Music {
  constructor(eng) {
    this.eng = eng; this.c = eng.ctx; this.r = eng.r; this.lite = eng.lite;
    // đầu ra của nhạc nền: bớt một chút vùng ù ở ~330 Hz, thêm chút "không khí" ở âm cao để rõ hơn trên loa điện thoại
    this.out = this.c.createGain(); this.out.gain.value = 0;
    const eq1 = this.c.createBiquadFilter(); eq1.type = 'peaking'; eq1.frequency.value = 330; eq1.Q.value = 0.8; eq1.gain.value = -2.5;
    const eq2 = this.c.createBiquadFilter(); eq2.type = 'highshelf'; eq2.frequency.value = 2600; eq2.gain.value = 3.5;
    this.out.connect(eq1); eq1.connect(eq2); eq2.connect(eng.bus.music.in);
    const layer = (wet, pan) => {
      const c = this.c, g = c.createGain(); let tail = g;
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; }
      tail.connect(this.out);
      if (wet) { const w = c.createGain(); w.gain.value = wet; tail.connect(w); w.connect(eng.verbIn); }
      return g;
    };
    this.L = { pad: layer(0.2), bass: layer(0), arp: layer(0.22), mel: layer(0.36, 0.08), chime: layer(0.6), perc: layer(0.1), bowl: layer(0.5) };
    this.cat = 'village'; this.goal = { ...Z.village }; this.mix = { ...Z.village }; this.tau = 3;
    this.slot = 0; this.t0 = 0; this.timer = null; this.running = false; this.chimeI = 4; this.log = null; this.warmQ = [];
  }

  // chọn cách phối theo khu vực; now = đổi ngay (khi bắt đầu hoặc khi dựng bản nghe thử)
  setZone(cat, now = false) {
    if (!Z[cat]) cat = 'village';
    this.cat = cat; this.goal = { ...Z[cat] }; this.warmQ = []; this.warmCat = null;
    if (now) this.mix = { ...Z[cat] };
  }
  // bắt đầu phát từ thời điểm t (giây của đồng hồ âm thanh), tiếng nhạc hiện dần trong fade giây
  begin(t = this.eng.now() + 0.08, fade = 2.5) {
    this.t0 = t; this.slot = 0; this.running = true;
    const g = this.out.gain, n = this.eng.now();
    g.cancelScheduledValues(n); g.setValueAtTime(fade > 0 ? 0.0001 : 1, n);
    if (fade > 0) g.linearRampToValueAtTime(1, t + fade);
    this.pump();
  }
  start() { if (this.timer) return; this.begin(); this.timer = setInterval(() => this.pump(), 90); }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.running = false; }
  duck(v, tc = 0.25) { this.out.gain.setTargetAtTime(v, this.eng.now(), tc); }   // hạ nhạc nền tạm thời để nghe rõ tiếng khác (v = 1: bình thường)

  // lên lịch mọi nốt sẽ vang trong khoảng LOOK giây tới
  pump() {
    if (!this.running) return;
    const now = this.eng.now(), E = EIGHTH;
    // nếu bị treo lâu (tab ẩn...) thì bỏ qua phần đã lỡ chứ không dồn cục
    let s = this.slot;
    const lag = now - (this.t0 + s * E);
    if (lag > 0.5) { s += Math.ceil(lag / E); this.slot = s; }
    const prevG = this.eng.grp; this.eng.grp = 'music';
    while (this.t0 + s * E < now + LOOK) { this._slot(s, this.t0 + s * E); s++; }
    this.eng.grp = prevG; this.slot = s;
  }

  _slot(s, t) {
    const E = EIGHTH, bar = (s / 6) | 0, pos = s % 6, ch = bar & 7, sec = (bar >> 3) & 3, r = this.r, L = this.L, m = this.mix, lite = this.lite;
    const k = 1 - Math.exp(-E / this.tau);
    for (const key in m) m[key] += (this.goal[key] - m[key]) * k;
    const lg = this.log;
    // --- thảm âm (pad): mỗi ô nhịp một hợp âm, vào chậm ra chậm, các hợp âm nối nhau
    if (pos === 0 && m.pad > 0.03) { this._pad(t, PAD[ch], LV.pad * m.pad * (sec === 3 ? 1.15 : 1), BAR); if (lg) lg.push(['pad', t, PAD[ch][0]]); }
    // --- trầm: nhịp 1 là nốt gốc, nhịp 2 (vị trí 3) là nốt nền phụ
    if (m.bass > 0.03) {
      if (pos === 0) { this._bass(t, ROOT[ch], LV.bass * m.bass, 1.1); if (lg) lg.push(['bass', t, ROOT[ch]]); }
      else if (pos === 3 && sec !== 3) { this._bass(t, FIFTH[ch], LV.bass * m.bass * 0.55, 0.8); if (lg) lg.push(['bass', t, FIFTH[ch]]); }
    }
    // --- rải hợp âm (arpeggio): 6 nốt mỗi ô nhịp
    const ai = ARP_PAT[ch & 1][pos], an = ARP[ch][ai], av = ARP_VEL[pos] * (sec === 3 ? 1.15 : 1);
    const aj = t + (r() - 0.5) * 0.014, apan = (ai - 2.5) * 0.09;
    for (const [key, kind, bank] of [['a_harp', 'harp', 'pluck'], ['a_guitar', 'guitar', 'pluck'], ['a_pluck', 'pluck', 'pluck'], ['a_kal', 'kalimba', 'bell']]) {
      const w = m[key]; if (w < 0.04) continue;
      const peak = LV.arp * ARPK[kind] * w * av * (0.9 + r() * 0.2);
      this._note(aj, bank === 'pluck' ? this.eng.pluck(an, kind) : this.eng.bell(an, kind), peak, L.arp, apan);
      if (lg) lg.push(['arp:' + kind, aj, an]);
    }
    // --- giai điệu
    if (sec !== 3) {
      const tok = (sec === 1 ? GRID_B : GRID_A)[ch][pos];
      if (tok) this._melody(t, tok[0], tok[1] * E, sec === 2, lg);
    }
    // --- chuông gió ngẫu nhiên
    if (m.chime > 0.03 && r() < m.chime * (sec === 3 ? 0.8 : 0.34) * (lite ? 0.7 : 1)) this._chime(t + r() * 0.2, LV.chime * (0.7 + m.chime * 0.6), lg);
    // --- nhịp trống / lục lạc
    if (m.perc > 0.03) {
      if (pos === 0) { this._drum(t, LV.drum * m.perc); if (lg) lg.push(['drum', t, 0]); }
      else if (pos === 3) this._drum(t, LV.drum * m.perc * 0.55);
      else if (pos === 4 && this.cat === 'training') this._drum(t, LV.drum * m.perc * 0.25);
      if (pos !== 0 && pos !== 3 && this.cat !== 'training') this._shaker(t + (r() - 0.5) * 0.01, LV.shaker * m.perc * (pos === 1 || pos === 4 ? 1 : 0.7));
    }
    // --- chuông xoay (bát đồng): đổ chuông ở đầu mỗi 4 ô nhịp, nhịp 2 của vòng thì thưa hơn
    if (m.bowl > 0.03 && pos === 0 && (bar & 3) === 0) { this._bowl(t, 62, LV.bowl * m.bowl); if (lg) lg.push(['bowl', t, 62]); }
    else if (m.bowl > 0.03 && pos === 0 && (bar & 3) === 2 && r() < 0.5) { this._bowl(t, ch === 2 ? 55 : 57, LV.bowl * m.bowl * 0.7); if (lg) lg.push(['bowl', t, ch === 2 ? 55 : 57]); }
  }

  // ---------------------------------------------------------------- Nhạc cụ
  // phát một nốt từ bộ đệm dựng sẵn qua nút lệch tai riêng
  _note(t, buf, peak, out, pan = 0) {
    const c = this.c; let dst = out;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(out); dst = p; }
    this.eng.sample(t, buf, { peak }, dst);
  }
  _pad(t, notes, peak, dur) {
    const c = this.c, g = c.createGain(), f = c.createBiquadFilter(), end = t + dur + 1.95;
    f.type = 'lowpass'; f.Q.value = 0.3;
    f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1500, t + 1.3); f.frequency.linearRampToValueAtTime(700, t + dur + 1.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.9); g.gain.setValueAtTime(peak, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 1.9);
    f.connect(g); g.connect(this.L.pad);
    const layers = this.lite ? [['triangle', 0, 1]] : [['triangle', -4, 1], ['sawtooth', 5, 0.2]];
    for (const n of notes) for (const [type, det, a] of layers) {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = hz(n); o.detune.value = det; og.gain.value = a;
      o.connect(og); og.connect(f); this.eng.track(o); o.start(t); o.stop(end);
    }
  }
  _bass(t, n, peak, len) {   // tam giác + hoạ âm 2, 3 để vẫn nghe rõ trên loa điện thoại (loa nhỏ không phát nổi âm dưới 100 Hz)
    const e = this.eng, f = hz(n), out = this.L.bass, tau = len * 0.32;
    e.osc(t, { type: 'triangle', f, a: 0.02, peak, tau }, out);
    e.osc(t, { f: f * 2, a: 0.02, peak: peak * 0.42, tau: tau * 0.8 }, out);
    e.osc(t, { f: f * 3, a: 0.02, peak: peak * 0.12, tau: tau * 0.5 }, out);
  }
  _melody(t, m, len, echo, lg) {
    const e = this.eng, w = this.mix, out = this.L.mel, r = this.r, base = LV.mel * (0.92 + r() * 0.16);
    if (w.m_bell > 0.04) { this._note(t, e.bell(m, 'glock'), base * 0.62 * w.m_bell, out); if (lg) lg.push(['mel:bell', t, m]); }
    if (w.m_box > 0.04) { this._note(t, e.bell(m, 'musicbox'), base * 0.7 * w.m_box, out); if (lg) lg.push(['mel:box', t, m]); }
    if (w.m_pluck > 0.04) { this._note(t, e.pluck(m, 'pluck'), base * 5 * w.m_pluck, out); if (lg) lg.push(['mel:pluck', t, m]); }
    if (w.m_flute > 0.04) { this._flute(t, m, len, base * 0.8 * w.m_flute); if (lg) lg.push(['mel:flute', t, m]); }
    if (w.m_hum > 0.04) { this._hum(t, m, len, base * 1.5 * w.m_hum); if (lg) lg.push(['mel:hum', t, m]); }
    // chuông vọng quãng tám: nốt dài được nhắc lại nhỏ hơn, cao hơn một quãng tám
    if (echo && len > EIGHTH * 1.5 && m + 12 <= 93 && w.m_bell + w.m_box + w.m_flute > 0.2) {
      this._note(t + EIGHTH * 2, e.bell(m + 12, 'glock'), base * 0.3, this.L.chime, (r() - 0.5) * 0.5);
      if (lg) lg.push(['echo', t + EIGHTH * 2, m + 12]);
    }
  }
  _flute(t, m, len, peak) {
    const e = this.eng, f = hz(m), out = this.L.mel, hold = Math.max(0.06, len - 0.12);
    e.osc(t, { f, a: 0.075, peak, hold, tau: 0.1, vib: { rate: 5.2, depth: 0.0045, delay: 0.3 } }, out);
    e.osc(t, { f: f * 2, a: 0.09, peak: peak * 0.15, hold, tau: 0.09 }, out);
    e.noiseHit(t, { f: f * 2.4, Q: 1.4, a: 0.05, peak: peak * 0.06, hold, tau: 0.09 }, out);
    e.noiseHit(t, { f: f * 3, Q: 3, a: 0.004, peak: peak * 0.1, tau: 0.03 }, out);   // hơi thổi lúc bắt đầu nốt
  }
  _hum(t, m, len, peak) {   // giọng ngân "u…" (miệng khép): hai ba dải cộng hưởng thấp
    const hold = Math.max(0.06, len - 0.2);
    this.eng.voice(t, { f: hz(m), forms: [[330, 7, 1], [820, 9, 0.32], [2500, 12, 0.07]], a: 0.14, peak: peak * 1.6, hold, rel: 0.4, vib: { rate: 5.1, depth: 0.006, delay: 0.3 }, breath: 0.012 }, this.L.mel);
  }
  _chime(t, peak, lg) {
    const e = this.eng, r = this.r, out = this.L.chime, n = r() < 0.3 ? (r() < 0.35 ? 3 : 2) : 1;
    this.chimeI = Math.max(0, Math.min(CHIMES.length - 1, this.chimeI + Math.round((r() - 0.5) * 5)));
    const pan = (r() - 0.5) * 1.1;
    for (let i = 0; i < n; i++) {
      const idx = Math.max(0, this.chimeI - i), tt = t + i * (0.09 + r() * 0.07);
      this._note(tt, e.bell(CHIMES[idx], 'glock'), peak * (1 - i * 0.22), out, pan);
      if (lg) lg.push(['chime', tt, CHIMES[idx]]);
    }
  }
  _drum(t, peak) {   // trống khung: thump trầm tròn, không gắt
    const e = this.eng, out = this.L.perc;
    e.osc(t, { f: 175, f2: 72, glide: 0.07, a: 0.003, peak, tau: 0.085 }, out);
    e.noiseHit(t, { type: 'bandpass', f: 520, Q: 0.7, a: 0.002, peak: peak * 0.35, tau: 0.025 }, out);
  }
  _shaker(t, peak) {
    const e = this.eng, out = this.L.perc;
    e.noiseHit(t, { type: 'highpass', f: 5200, Q: 0.6, a: 0.004, peak, tau: 0.022 }, out);
    if (!this.lite) e.noiseHit(t + 0.045, { type: 'highpass', f: 6200, Q: 0.6, a: 0.003, peak: peak * 0.55, tau: 0.018 }, out);
  }
  _bowl(t, m, peak) {   // chuông bát: các hoạ âm lệch + hai tần số gần nhau tạo tiếng "ngân wah-wah"
    const e = this.eng, f = hz(m), out = this.L.bowl;
    e.osc(t, { f, a: 0.02, peak, tau: 1.25 }, out);
    e.osc(t, { f: f * 1.0045, a: 0.02, peak: peak * 0.8, tau: 1.1 }, out);
    e.osc(t, { f: f * 2.71, a: 0.01, peak: peak * 0.26, tau: 0.65 }, out);
    e.osc(t, { f: f * 5.41, a: 0.005, peak: peak * 0.09, tau: 0.3 }, out);
  }

  // dựng sẵn từng nốt đàn gảy/chuông cho khu hiện tại (một nốt mỗi lần gọi, để game không bị giật khung hình)
  warmStep() {
    if (!this.warmQ.length) {
      if (this.warmCat === this.cat) return false;   // khu này đã dựng đủ
      this.warmCat = this.cat;
      const q = [];
      for (const [key, kind, bank] of [['a_harp', 'harp', 'pluck'], ['a_guitar', 'guitar', 'pluck'], ['a_pluck', 'pluck', 'pluck'], ['a_kal', 'kalimba', 'bell']]) {
        if (this.goal[key] > 0.04) for (const row of ARP) for (const n of row) q.push([bank, n, kind]);
      }
      if (this.goal.m_bell > 0.04) for (const n of [64, 66, 69, 71, 73, 74, 76, 78, 81]) q.push(['bell', n, 'glock']);
      for (const n of CHIMES) q.push(['bell', n, 'glock']);
      this.warmQ = q.reverse();
    }
    const j = this.warmQ.pop(); if (!j) return false;
    if (j[0] === 'pluck') this.eng.pluck(j[1], j[2]); else this.eng.bell(j[1], j[2]);
    return this.warmQ.length > 0;
  }
}
