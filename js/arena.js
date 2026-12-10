/* Sân/bản đồ nhìn từ trên xuống: nền, tường, va chạm. Dữ liệu lấy từ data/arenas.js. */
import * as THREE from '../lib/three.module.min.js';
import * as V from './visuals.js';

export class Arena {
  constructor(scene, def) {
    this.def = def; this.hw = def.halfW; this.hd = def.halfD; this.solids = [];
    const col = def.colors, PX = 32;
    // Nền lát đá vẽ bằng canvas
    const w = this.hw * 2 + 6, d = this.hd * 2 + 6;
    const c = document.createElement('canvas'); c.width = w * PX; c.height = d * PX; const x = c.getContext('2d');
    x.fillStyle = col.wall; x.fillRect(0, 0, c.width, c.height);
    const ox = 3 * PX, oy = 3 * PX;
    for (let i = 0; i < this.hw * 2; i++) for (let j = 0; j < this.hd * 2; j++) {
      x.fillStyle = (i + j) % 2 ? col.tileA : col.tileB; x.fillRect(ox + i * PX, oy + j * PX, PX, PX);
      x.strokeStyle = col.line; x.lineWidth = 2; x.strokeRect(ox + i * PX + 1, oy + j * PX + 1, PX - 2, PX - 2);
    }
    x.strokeStyle = col.wallTop; x.lineWidth = 6; x.strokeRect(ox - 3, oy - 3, this.hw * 2 * PX + 6, this.hd * 2 * PX + 6);
    // Vòng ấn vàng mờ ở giữa sân
    x.strokeStyle = col.sigil; x.globalAlpha = 0.3; x.lineWidth = 3;
    const cx = ox + this.hw * PX, cy = oy + this.hd * PX;
    for (const r of [3.2, 2.4]) { x.beginPath(); x.arc(cx, cy, r * PX, 0, 6.283); x.stroke(); }
    x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.moveTo(cx + Math.cos(a) * 2.4 * PX, cy + Math.sin(a) * 2.4 * PX); x.lineTo(cx + Math.cos(a) * 3.2 * PX, cy + Math.sin(a) * 3.2 * PX); } x.stroke();
    const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.LinearFilter;
    const floor = V.rect(w, d, 0xffffff, { map: tex, order: V.ORDER.ground }); floor.material.transparent = false;
    scene.add(floor);
    // Tường phía sau (đứng thẳng, nhìn nghiêng thấy rõ chiều sâu)
    const wc = document.createElement('canvas'); wc.width = w * 32; wc.height = 128; const wx = wc.getContext('2d');
    wx.fillStyle = col.tileB; wx.fillRect(0, 0, wc.width, 128);
    for (let r = 0; r < 4; r++) for (let q = 0; q < wc.width / 64 + 1; q++) { wx.fillStyle = (r + q) % 2 ? col.tileA : col.tileB; wx.fillRect(q * 64 - (r % 2) * 32, r * 32, 62, 30); }
    wx.fillStyle = 'rgba(0,0,0,0.35)'; wx.fillRect(0, 96, wc.width, 32);
    const back = V.rect(w, 3, 0xffffff, { map: new THREE.CanvasTexture(wc), upright: true, order: V.ORDER.ground + 1 }); back.material.transparent = false;
    back.position.set(0, 1.5, -this.hd); scene.add(back);
    // Đuốc ở bốn góc cho ánh sáng ấm
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const g = V.glow(5, 0xffb347, { opacity: 0.35, order: V.ORDER.glow }); g.position.set(sx * (this.hw - 0.4), 0, sz * (this.hd - 0.4)); scene.add(g);
      const t = V.disc(0.22, 0xffd27a, { order: V.ORDER.prop }); t.position.copy(g.position); scene.add(t);
    }
  }
  // Có chạm tường hay vật cản không (hình tròn tâm x,z bán kính r)
  blocked(x, z, r, ghost = false) {
    if (x < -this.hw + r || x > this.hw - r || z < -this.hd + r || z > this.hd - r) return true;
    if (!ghost) for (const s of this.solids) if (s.r > 0 && Math.hypot(x - s.x, z - s.z) < r + s.r) return true;
    return false;
  }
  clamp(p, m = 0) { p.x = Math.max(-this.hw + m, Math.min(this.hw - m, p.x)); p.z = Math.max(-this.hd + m, Math.min(this.hd - m, p.z)); return p; }
  // Độ dài tối đa của tia từ (ox,oz) theo hướng (dx,dz) trước khi ra khỏi sân
  rayLength(ox, oz, dx, dz, max) {
    let t = max;
    if (dx > 1e-6) t = Math.min(t, (this.hw - ox) / dx); else if (dx < -1e-6) t = Math.min(t, (-this.hw - ox) / dx);
    if (dz > 1e-6) t = Math.min(t, (this.hd - oz) / dz); else if (dz < -1e-6) t = Math.min(t, (-this.hd - oz) / dz);
    return Math.max(0, t);
  }
}
