/* Điểm tương tác: mỗi điểm có vùng (tròn / chữ nhật), nhãn hiện trên nút "E" và hành động. Mỗi khung hình chọn điểm gần nhất đang bật. */
import { UI } from './ui.js';

export class Interact {
  constructor(hero) { this.hero = hero; this.items = []; this.cur = null; this.off = false; UI.onAct = () => this.fire(); }
  // it: { x, z, r } hoặc { rect: [x0, x1, z0, z1] } hoặc { test(pos) }; label(): chuỗi | null; act(); prio (số lớn thắng khi gần ngang nhau); dim: nút mờ (chưa làm được)
  add(it) { this.items.push(it); return it; }
  remove(it) { const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1); }
  score(it, p) {
    if (it.rect) { const [x0, x1, z0, z1] = it.rect, m = it.margin ?? 0.5; return p.x > x0 - m && p.x < x1 + m && p.z > z0 - m && p.z < z1 + m ? 0.6 - (it.prio || 0) * 0.01 : null; }
    if (it.test) return it.test(p) ? 0.6 - (it.prio || 0) * 0.01 : null;
    const d = Math.hypot(p.x - it.x, p.z - it.z); return d < (it.r ?? 2) ? d - (it.prio || 0) * 0.5 : null;
  }
  update() {
    if (UI.locked || this.off || this.hero.dead || !UI.started) { this.cur = null; UI.setAction(null); return; }
    const p = this.hero.pos; let best = null, bs = 1e9, lab = null;
    for (const it of this.items) {
      if (it.off) continue;
      const s = this.score(it, p); if (s === null || s >= bs) continue;
      const l = it.label(); if (!l) continue;
      best = it; bs = s; lab = l;
    }
    this.cur = best; UI.setAction(best ? lab : null, !!(best && best.dim && best.dim()));
  }
  fire() { const it = this.cur; if (it && !UI.locked && !this.hero.dead) { if (it.dim && it.dim()) { if (it.deny) it.deny(); return; } it.act(); } }
}
