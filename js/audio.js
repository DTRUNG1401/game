/* Lõi âm thanh của game, dựng hoàn toàn bằng Web Audio API có sẵn trong trình duyệt:
 * không thư viện, không file âm thanh — nhạc và tiếng động đều được tổng hợp bằng code (giống cách vẽ pixel art).
 * File này chỉ lo phần "máy": đồ thị âm thanh, vang, các hàm tạo tiếng cơ bản. Nhạc ở music.js, tiếng động ở sfx.js.
 * Không dùng DOM hay đối tượng của game nên chạy được cả trên OfflineAudioContext (để dựng bản nghe thử và kiểm tra bằng số liệu). */

export const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// bộ sinh số ngẫu nhiên có hạt giống: cùng hạt giống cho cùng kết quả (kiểm thử lặp lại được)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// nhiễu trắng / nhiễu hồng dài vài giây, dùng chung cho mọi tiếng gió, bước chân, tiếng thở của sáo...
function makeNoise(ctx, seconds, pink, r) {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  if (!pink) for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
  else {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
  }
  // nối đầu với đuôi cho vòng lặp liền mạch
  const f = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
  return buf;
}

// đáp ứng xung của căn phòng ảo: đuôi vang tối dần, vài phản xạ sớm khác nhau giữa hai tai
function makeIR(ctx, seconds, seed) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds), buf = ctx.createBuffer(2, len, sr), R = rng(seed + 99);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let y = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, env = Math.pow(1 - t / seconds, 2.2) * Math.exp(-t * 1.5) * Math.min(1, t * 90);
      y += (0.08 + 0.7 * Math.exp(-t * 2.2)) * ((R() * 2 - 1) - y);
      d[i] = y * env;
    }
    for (let k = 0; k < 7; k++) { const at = Math.floor(sr * (0.007 + R() * 0.07)); d[at] += (R() < 0.5 ? -1 : 1) * (0.55 - k * 0.05); }
  }
  return buf;
}

// Đàn dây gảy (Karplus-Strong): dây ảo mất năng lượng dần, nốt cao tắt nhanh hơn nốt thấp như đàn thật.
// Trả về dữ liệu mono và tốc độ phát để cao độ khớp chính xác.
const KS = {
  harp:   { t60: (f) => clamp(4.6 - f * 0.0042, 1.5, 4.2), bright: 0.5, pos: 0.27, gain: 1.0 },
  guitar: { t60: (f) => clamp(2.8 - f * 0.0026, 1.0, 2.6), bright: 0.34, pos: 0.16, gain: 1.15 },
  pluck:  { t60: (f) => clamp(2.2 - f * 0.002, 0.9, 2.0), bright: 0.72, pos: 0.4, gain: 0.9 },
};
function renderPluck(sr, f, kind, r) {
  const P = KS[kind] || KS.harp, N = Math.max(3, Math.round(sr / f + 0.5)), t60 = P.t60(f), seconds = Math.min(3.6, t60 * 0.85 + 0.15);
  const len = Math.floor(sr * seconds), out = new Float32Array(len), d = new Float32Array(N);
  let lp = 0; for (let i = 0; i < N; i++) { lp += P.bright * ((r() * 2 - 1) - lp); d[i] = lp; }
  const pk = Math.max(1, Math.floor(N * P.pos)); // vị trí gảy: triệt bớt một số hoạ âm
  const c = d.slice(); for (let i = 0; i < N; i++) d[i] = c[i] - 0.55 * c[(i + pk) % N];
  let rms = 0; for (let i = 0; i < N; i++) rms += d[i] * d[i]; rms = Math.sqrt(rms / N) || 1; for (let i = 0; i < N; i++) d[i] /= rms * 2.6;
  const loop = Math.pow(0.001, 1 / (t60 * f)); // hao hụt mỗi vòng để tắt 60 dB sau t60 giây
  let p = 0, lpOut = 0;
  for (let i = 0; i < len; i++) {
    const a = d[p], b = d[(p + 1) % N]; d[p] = (a + b) * 0.5 * loop;
    lpOut += 0.62 * (a - lpOut); out[i] = lpOut * P.gain; p = (p + 1) % N;
  }
  const fi = Math.floor(sr * 0.002), fo = Math.floor(sr * 0.25);
  for (let i = 0; i < fi; i++) out[i] *= i / fi;
  for (let i = 0; i < fo; i++) out[len - 1 - i] *= i / fo;
  return { data: out, rate: (f * (N - 0.5)) / sr }; // vòng hồi tiếp thật dài N-0.5 mẫu (trung bình hai mẫu liền nhau) → chỉnh tốc độ phát cho đúng cao độ
}
// Chuông / hộp nhạc / chuông gió: các hoạ âm lệch (không nguyên) tắt với tốc độ khác nhau
const BELLS = {
  glock:    { r: [1, 2.76, 5.4, 8.9], a: [1, 0.34, 0.14, 0.05], d: [2.6, 1.1, 0.45, 0.2], len: 3.0 },
  musicbox: { r: [1, 2.756, 5.404], a: [1, 0.2, 0.07], d: [1.7, 0.38, 0.14], len: 2.0 },
  kalimba:  { r: [1, 3.9, 8.7], a: [1, 0.3, 0.08], d: [0.55, 0.12, 0.05], len: 1.5 },
};
function renderBell(sr, f, kind) {
  const B = BELLS[kind] || BELLS.glock, len = Math.floor(sr * B.len), out = new Float32Array(len);
  for (let k = 0; k < B.r.length; k++) {
    const w = (2 * Math.PI * f * B.r[k]) / sr; if (f * B.r[k] > sr * 0.45) continue;
    const c2 = 2 * Math.cos(w), amp = B.a[k], dec = Math.exp(-1 / (sr * B.d[k]));
    let y1 = Math.sin(-w), y2 = Math.sin(-2 * w), env = amp; // dao động bằng công thức truy hồi (rẻ hơn gọi sin mỗi mẫu)
    for (let i = 0; i < len; i++) { const y = c2 * y1 - y2; y2 = y1; y1 = y; out[i] += y * env; env *= dec; }
  }
  const fi = Math.floor(sr * 0.0015), fo = Math.floor(sr * 0.3);
  for (let i = 0; i < fi; i++) out[i] *= i / fi;
  for (let i = 0; i < fo; i++) out[len - 1 - i] *= i / fo;
  return { data: out, rate: 1 };
}

export class AudioEngine {
  constructor(ctx, { seed = (Math.random() * 1e9) | 0, lite = false, dest = null } = {}) {
    this.ctx = ctx; this.sr = ctx.sampleRate; this.r = rng(seed); this.lite = lite;
    this.v = { sfx: 0, music: 0 }; this.grp = 'sfx'; this.cap = lite ? 44 : 72;   // đếm số nguồn âm đang chạy riêng cho nhạc và cho hiệu ứng
    this.listener = { x: 0, z: 0 };
    const c = ctx;
    // chuỗi cuối: master → lọc bỏ rung trầm và tiếng chói → nén nhẹ → loa
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 30; hp.Q.value = 0.5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 10500; lp.Q.value = 0.4;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = 0.015; comp.release.value = 0.35;
    this.master.connect(hp); hp.connect(lp); lp.connect(comp); comp.connect(dest || c.destination);
    // vang chung
    this.verbIn = c.createGain(); this.verb = c.createConvolver(); this.verb.buffer = makeIR(c, lite ? 1.2 : 2.1, seed);
    this.verbOut = c.createGain(); this.verbOut.gain.value = 0.9;
    this.verbIn.connect(this.verb); this.verb.connect(this.verbOut); this.verbOut.connect(this.master);
    // ba kênh: nhạc, hiệu ứng, môi trường (mỗi kênh gửi một phần vào vang)
    this.bus = {};
    for (const [name, send] of [['music', 0.34], ['sfx', 0.16], ['amb', 0.1]]) {
      const g = c.createGain(), s = c.createGain(); s.gain.value = send;
      g.connect(this.master); g.connect(s); s.connect(this.verbIn);
      this.bus[name] = { in: g, vol: 1 };
    }
    this.noise = makeNoise(c, 3, false, this.r); this.pink = makeNoise(c, 3, true, this.r);
    // sóng thanh môn mềm cho giọng người/thú (hoạ âm giảm theo 1/n^1.3)
    const re = new Float32Array(26), im = new Float32Array(26); for (let n = 1; n < 26; n++) im[n] = 1 / Math.pow(n, 1.3);
    this.glottal = c.createPeriodicWave(re, im);
    this.cache = new Map();
  }
  now() { return this.ctx.currentTime; }
  setBus(name, v, tc = 0.06) { const b = this.bus[name]; b.vol = v; b.in.gain.setTargetAtTime(v, this.now(), tc); }
  get voices() { return this.v.sfx + this.v.music; }
  // đủ chỗ cho tiếng hiệu ứng mới? (ưu tiên thấp bị bỏ trước khi quá tải; nhạc nền có phần riêng nên không chiếm chỗ của hiệu ứng)
  room(prio = 0) { return this.v.sfx < this.cap * (prio ? 1 : 0.78); }
  track(src) { const g = this.grp, v = this.v; v[g]++; src.onended = () => { v[g]--; }; }

  // Âm thanh có vị trí: khoảng cách tới người nghe (nhân vật) → âm lượng, độ trầm, lệch trái/phải. Quá xa thì trả về null (khỏi tạo node).
  at(x, z, ref = 6, max = 22) {
    const dx = x - this.listener.x, dz = z - this.listener.z, d = Math.hypot(dx, dz);
    if (d > max) return null;
    const gain = (1 / (1 + (d / ref) * (d / ref))) * clamp((max - d) / (max * 0.28), 0, 1);
    if (gain < 0.015) return null;
    return { gain, pan: clamp(dx / 9, -1, 1) * 0.85, lp: clamp(15000 / (1 + d * 0.3), 1700, 15000), d };
  }
  // Nút đầu vào của một tiếng: gain → (lọc thông thấp theo khoảng cách) → (lệch tai) → kênh; wet: gửi thêm vào vang
  dest(bus = 'sfx', sp = null, wet = 0, vol = 1) {
    const c = this.ctx, head = c.createGain(); head.gain.value = vol * (sp ? sp.gain : 1); let tail = head;
    if (sp && sp.lp < 14000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = sp.lp; f.Q.value = 0.4; tail.connect(f); tail = f; }
    if (sp && sp.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = sp.pan; tail.connect(p); tail = p; }
    tail.connect(this.bus[bus].in);
    if (wet > 0) { const w = c.createGain(); w.gain.value = wet; tail.connect(w); w.connect(this.verbIn); }
    return head;
  }

  // ---- bao hình: lên nhanh, rồi tắt theo hàm mũ (tau = hằng số thời gian)
  _env(g, t, { a = 0.005, peak = 0.2, hold = 0, tau = 0.1 }) {
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a);
    if (hold) g.setValueAtTime(peak, t + a + hold);
    g.setTargetAtTime(0, t + a + hold, tau);
    return t + a + hold + tau * 7;
  }
  // Âm thuần: f → f2 (trượt cao độ theo hàm mũ trong `glide` giây), rung tiếng (vib), bao hình
  osc(t, o, out) {
    const c = this.ctx, s = c.createOscillator(), g = c.createGain();
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide ?? 0.1));
    if (o.det) s.detune.value = o.det;
    const end = this._env(g.gain, t, o);
    if (o.vib) {
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib.rate; lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(o.f * o.vib.depth, t + (o.vib.delay ?? 0.15)); l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(end + 0.05);
    }
    s.connect(g); g.connect(out); this.track(s); s.start(t); s.stop(end + 0.02);
    return end;
  }
  // Nhiễu qua bộ lọc (bước chân, gió, tiếng vút, tiếng nổ...): f → f2 quét tần số
  noiseHit(t, o, out) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = o.pink ? this.pink : this.noise; s.loop = true;
    f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, t); f.Q.value = o.Q ?? 1;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide ?? 0.15));
    const end = this._env(g.gain, t, o);
    s.connect(f); f.connect(g); g.connect(out); this.track(s); s.start(t, this.r() * 2); s.stop(end + 0.02);
    return end;
  }
  // Giọng (người tụng kinh, cừu, bò, gà...): nguồn thanh môn + các dải cộng hưởng (formant) có thể đổi dần từ nguyên âm này sang nguyên âm khác.
  // o: f→f2 (glide), forms [[tần số, Q, độ lớn]...], forms2 (đích), vib {rate, depth, delay}, breath (tiếng thở), a, peak, hold, rel
  voice(t, o, out) {
    const c = this.ctx, s = c.createOscillator(), mix = c.createGain(), dur = (o.a ?? 0.08) + (o.hold ?? 0.2);
    s.setPeriodicWave(this.glottal); s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide ?? dur));
    // tiếng thở (nhiễu) dùng chung một nguồn cho hai dải cộng hưởng đầu; máy yếu (lite) bỏ qua cho nhẹ
    let ng = null;
    if (o.breath && !this.lite) { const n = c.createBufferSource(); ng = c.createGain(); n.buffer = this.noise; n.loop = true; ng.gain.value = o.breath; n.connect(ng); n.start(t, this.r() * 2); n.stop(t + dur + (o.rel ?? 0.2) * 7 + 0.05); }
    o.forms.forEach((fm, i) => {
      const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(fm[0], t); b.Q.value = fm[1]; g.gain.value = fm[2];
      if (o.forms2 && o.forms2[i]) b.frequency.linearRampToValueAtTime(o.forms2[i][0], t + (o.glide ?? dur));
      s.connect(b); b.connect(g); g.connect(mix);
      if (ng && i < 2) ng.connect(b);
    });
    const g = c.createGain(); mix.connect(g); g.connect(out);
    const end = this._env(g.gain, t, { a: o.a ?? 0.08, peak: o.peak ?? 0.2, hold: o.hold ?? 0.2, tau: (o.rel ?? 0.2) / 3 });
    if (o.vib) {
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib.rate; lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(o.f * o.vib.depth, t + (o.vib.delay ?? 0.15)); l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(end + 0.05);
    }
    this.track(s); s.start(t); s.stop(end + 0.02);
    return end;
  }
  // Phát một bộ đệm tạo sẵn (nốt đàn gảy, chuông...)
  sample(t, b, { peak = 0.3, rate = 1, det = 0 }, out) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b.buf; s.playbackRate.value = b.rate * rate; if (det) s.detune.value = det; g.gain.value = peak;
    s.connect(g); g.connect(out); this.track(s); s.start(t);
  }
  // Nốt đàn gảy / chuông cho cao độ midi m (dựng một lần rồi nhớ lại)
  pluck(m, kind = 'harp') {
    const key = kind + m; let b = this.cache.get(key);
    if (!b) { const r = renderPluck(this.sr, hz(m), kind, rng(m * 131 + 7)); b = this._buf(r); this.cache.set(key, b); }
    return b;
  }
  bell(m, kind = 'glock') {
    const key = 'b:' + kind + m; let b = this.cache.get(key);
    if (!b) { b = this._buf(renderBell(this.sr, hz(m), kind)); this.cache.set(key, b); }
    return b;
  }
  _buf(r) { const buf = this.ctx.createBuffer(1, r.data.length, this.sr); buf.getChannelData(0).set(r.data); return { buf, rate: r.rate }; }
}
