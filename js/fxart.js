/* Hình ảnh hiệu ứng chiêu thức vẽ bằng canvas (dùng cộng sáng): sóng chém, sao nổ, vệt sáng, sao chổi lửa, phượng hoàng, trận rune. */
import { cv, tex } from './art.js';

const TAU = Math.PI * 2;
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// Sóng chém: vầng trăng khuyết trắng nóng -> cam -> đỏ, lồi về bên PHẢI; phía sau có vệt gió/lửa mảnh
export function makeSlashWave() {
  const [c, x] = cv(256, 256), cy = 128;
  const R1 = 120, cx1 = 124, R2 = 138, cx2 = 58;
  // thân trăng: hình tròn lớn trừ hình tròn lệch tâm
  const g = x.createRadialGradient(cx1, cy, R1 * 0.52, cx1, cy, R1);
  g.addColorStop(0, 'rgba(255,50,10,0)'); g.addColorStop(0.45, 'rgba(255,90,20,0.55)'); g.addColorStop(0.78, 'rgba(255,170,60,1)');
  g.addColorStop(0.93, 'rgba(255,235,170,1)'); g.addColorStop(1, 'rgba(255,255,255,1)');
  x.fillStyle = g; x.beginPath(); x.arc(cx1, cy, R1, 0, TAU); x.fill();
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
  x.beginPath(); x.arc(cx2, cy, R2, 0, TAU); x.fill();
  x.globalCompositeOperation = 'lighter';
  // vệt gió mảnh kéo về phía sau (nằm trong lòng trăng)
  const r = rnd(7);
  for (let i = 0; i < 22; i++) {
    const k = (i - 10.5) / 10.5, y = cy + k * 98, edge = cx2 + Math.sqrt(Math.max(0, R2 * R2 - (y - cy) * (y - cy))), len = 40 + r() * 80 * (1 - Math.abs(k) * 0.5);
    if (edge < 20) continue;
    const gg = x.createLinearGradient(edge - len, 0, edge, 0);
    gg.addColorStop(0, 'rgba(255,120,40,0)'); gg.addColorStop(1, `rgba(255,${190 + (r() * 50) | 0},120,${0.35 + r() * 0.3})`);
    x.fillStyle = gg; x.fillRect(edge - len, y, len, 1 + (r() * 2 | 0));
  }
  // mép ngoài trắng sáng + quầng
  x.shadowColor = 'rgba(255,170,70,1)'; x.shadowBlur = 14;
  x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 4; x.beginPath(); x.arc(cx1, cy, R1 - 2, -1.12, 1.12); x.stroke();
  x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,1)'; x.lineWidth = 2; x.beginPath(); x.arc(cx1, cy, R1 - 4, -0.9, 0.9); x.stroke();
  return tex(c, { smooth: true });
}

// Sao nổ: các tia nhọn tỏa ra từ tâm, dùng cho điểm va chạm
export function makeStarburst() {
  const [c, x] = cv(128, 128);
  x.translate(64, 64); x.globalCompositeOperation = 'lighter';
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (i % 2 ? 0.07 : -0.05), t = i % 3, len = t === 0 ? 62 : t === 1 ? 44 : 30, w = t === 0 ? 5.5 : 3.6;
    x.save(); x.rotate(a);
    const g = x.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.5, 'rgba(255,205,110,0.85)'); g.addColorStop(1, 'rgba(255,100,30,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, -w); x.lineTo(len, 0); x.lineTo(0, w); x.closePath(); x.fill(); x.restore();
  }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 28);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,235,170,0.75)'); g.addColorStop(1, 'rgba(255,170,60,0)');
  x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
  return tex(c, { smooth: true });
}

// Vệt sáng mảnh: đầu (bên phải) dày và sáng, đuôi (bên trái) nhọn dần
export function makeStreak() {
  const [c, x] = cv(128, 24);
  x.globalCompositeOperation = 'lighter';
  const g = x.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.55)'); g.addColorStop(0.93, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(0, 12); x.quadraticCurveTo(70, 1, 128, 6); x.lineTo(128, 18); x.quadraticCurveTo(70, 23, 0, 12); x.fill();
  const g2 = x.createLinearGradient(0, 0, 128, 0);
  g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.93, 'rgba(255,255,255,1)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g2; x.beginPath(); x.moveTo(30, 12); x.quadraticCurveTo(80, 8, 128, 10); x.lineTo(128, 14); x.quadraticCurveTo(80, 16, 30, 12); x.fill();
  return tex(c, { smooth: true });
}

// Sao chổi lửa: đầu cầu lửa ở bên PHẢI, đuôi lửa lượn sóng kéo về bên trái
export function makeComet() {
  const [c, x] = cv(256, 128);
  x.globalCompositeOperation = 'lighter';
  const layers = [[0, 'rgba(255,40,10,0)', 'rgba(255,80,20,0.7)', 56], [1, 'rgba(255,90,20,0)', 'rgba(255,150,40,0.85)', 42], [2, 'rgba(255,180,60,0)', 'rgba(255,235,150,0.95)', 26]];
  for (const [i, a, b, half] of layers) {
    const g = x.createLinearGradient(6 + i * 26, 0, 200, 0); g.addColorStop(0, a); g.addColorStop(1, b);
    const R = half * 0.62;
    x.fillStyle = g; x.beginPath(); x.moveTo(6 + i * 26, 64);
    x.bezierCurveTo(50, 64 - half * 0.9 - 8, 110, 64 - half * 0.55 + 10 * (i - 1), 196, 64 - R);
    x.arc(196, 64, R, -Math.PI / 2, Math.PI / 2);
    x.bezierCurveTo(110, 64 + half * 0.55 - 10 * (i - 1), 50, 64 + half * 0.9 + 8, 6 + i * 26, 64);
    x.fill();
  }
  const g = x.createRadialGradient(196, 64, 0, 196, 64, 46);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,245,190,1)'); g.addColorStop(0.62, 'rgba(255,170,50,0.95)'); g.addColorStop(1, 'rgba(255,70,15,0)');
  x.fillStyle = g; x.beginPath(); x.arc(196, 64, 46, 0, TAU); x.fill();
  return tex(c, { smooth: true });
}

// Trận rune: nhiều vòng đồng tâm, ngôi sao 6 cánh, vạch chữ cổ, có quầng sáng
export function makeRune2() {
  const [c, x] = cv(256, 256);
  x.translate(128, 128); x.strokeStyle = '#fff'; x.fillStyle = '#fff';
  x.shadowColor = 'rgba(255,255,255,0.9)'; x.shadowBlur = 8;
  x.lineWidth = 5; for (const rad of [122, 106]) { x.beginPath(); x.arc(0, 0, rad, 0, TAU); x.stroke(); }
  x.lineWidth = 3.5; x.beginPath(); x.arc(0, 0, 64, 0, TAU); x.stroke();
  x.lineWidth = 3; for (let k = 0; k < 2; k++) {
    x.beginPath();
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + k * Math.PI / 3 - Math.PI / 2; x.lineTo(Math.cos(a) * 106, Math.sin(a) * 106); }
    x.closePath(); x.stroke();
  }
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; x.save(); x.rotate(a); x.translate(0, -114); x.fillRect(-2.5, -6, 5, 12 + (i % 3) * 4); x.restore(); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; x.save(); x.rotate(a); x.translate(0, -85); x.rotate(Math.PI / 4); x.fillRect(-5, -5, 10, 10); x.restore(); }
  x.shadowBlur = 0;
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 80);
  g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.5, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
  return tex(c, { smooth: true });
}

// Phượng hoàng giương cánh (nhìn thẳng, đầu hướng lên): lông cánh xòe quạt, đuôi dài, mào ba chùm
export function makePhoenix() {
  const W = 512, H = 336, cx = 256, [c, x] = cv(W, H);
  x.globalCompositeOperation = 'lighter';
  x.shadowColor = 'rgba(255,110,25,0.95)'; x.shadowBlur = 16;
  const feather = (sx, sy, tx, ty, w, bend, hot) => {
    const dx = tx - sx, dy = ty - sy, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, mx = (sx + tx) / 2, my = (sy + ty) / 2;
    const g = x.createLinearGradient(sx, sy, tx, ty);
    g.addColorStop(0, hot); g.addColorStop(0.45, 'rgba(255,175,55,0.92)'); g.addColorStop(0.85, 'rgba(255,85,25,0.75)'); g.addColorStop(1, 'rgba(255,40,10,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(sx, sy);
    x.quadraticCurveTo(mx + nx * (w + bend), my + ny * (w + bend), tx, ty);
    x.quadraticCurveTo(mx - nx * (w - bend), my - ny * (w - bend), sx, sy); x.fill();
  };
  for (const s of [-1, 1]) {
    // cánh: lớp lông phía sau (dài, đỏ) rồi lớp phía trước (ngắn, vàng)
    for (let pass = 0; pass < 2; pass++) {
      const n = pass ? 7 : 9;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), k = pass ? 0.78 : 1;
        const tx = cx + s * (252 - 120 * t - (pass ? 28 : 0)) * (pass ? 0.92 : 1), ty = 26 + 196 * Math.pow(t, 1.12) + (pass ? 30 : 0);
        const sx = cx + s * (20 + 22 * t), sy = 128 + 46 * t;
        feather(sx, sy, tx, ty, (22 - 9 * t) * k, s * -6, pass ? 'rgba(255,250,215,0.98)' : 'rgba(255,215,130,0.9)');
      }
    }
  }
  // đuôi: ba dải lông dài lượn sóng
  for (const [ox, ex, len, w, b] of [[0, 0, 150, 17, 10], [-10, -58, 124, 13, -12], [10, 58, 124, 13, 12], [-6, -28, 138, 11, 8], [6, 28, 138, 11, -8]]) {
    feather(cx + ox, 196, cx + ex, 196 + len, w, b, 'rgba(255,240,190,0.95)');
  }
  // thân + cổ + đầu
  const body = x.createLinearGradient(0, 70, 0, 215); body.addColorStop(0, 'rgba(255,255,235,1)'); body.addColorStop(0.5, 'rgba(255,205,110,1)'); body.addColorStop(1, 'rgba(255,100,30,0.85)');
  x.fillStyle = body; x.beginPath(); x.ellipse(cx, 152, 25, 58, 0, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(cx, 92, 14, 24, 0, 0, TAU); x.fill();
  const head = x.createRadialGradient(cx, 66, 2, cx, 66, 24); head.addColorStop(0, 'rgba(255,255,255,1)'); head.addColorStop(0.6, 'rgba(255,225,150,1)'); head.addColorStop(1, 'rgba(255,130,40,0.8)');
  x.fillStyle = head; x.beginPath(); x.arc(cx, 66, 22, 0, TAU); x.fill();
  // mỏ + mào ba chùm lông
  x.fillStyle = 'rgba(255,225,120,1)'; x.beginPath(); x.moveTo(cx - 7, 70); x.lineTo(cx, 98); x.lineTo(cx + 7, 70); x.fill();
  feather(cx, 52, cx - 26, 8, 8, 5, 'rgba(255,240,190,0.95)'); feather(cx, 48, cx, -2, 8, 0, 'rgba(255,245,200,0.95)'); feather(cx, 52, cx + 26, 8, 8, -5, 'rgba(255,240,190,0.95)');
  // mắt (khoét rỗng để lộ nền)
  x.shadowBlur = 0; x.globalCompositeOperation = 'destination-out';
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * 9, 62, 3.2, 4.6, s * 0.35, 0, TAU); x.fill(); }
  return tex(c, { smooth: true });
}
