/* Ánh sáng theo thời gian trong ngày: ban ngày → hoàng hôn → đêm. Chủ yếu đổi màu bầu trời, sương mù và lớp tô màu hậu kỳ
 * (sprite không nhận ánh sáng nên cả khung hình được nhuộm đều một lượt; nguồn sáng như lửa, đèn vẫn giữ độ sáng nhờ `keep`). */
import * as THREE from '../lib/three.module.min.js';

const C = (h) => new THREE.Color(h);
const PAL = [
  { name: 'day',   hs: C(0xcfe8d8), hg: C(0x8a6a3a), hi: 0.95, sc: C(0xffd9a0), si: 1.1, fog: C('#79a894'), top: C('#4c97e0'), mid: C('#9fd0f0'), hor: C('#d6ecdc'), cloud: C('#ffffff'), tint: [1.05, 1.0, 0.93], keep: 0, ray: 1 },
  { name: 'dusk',  hs: C(0xf0c4a4), hg: C(0x8a5a3a), hi: 0.95, sc: C(0xff9a58), si: 1.1, fog: C('#c08a74'), top: C('#5a5aa8'), mid: C('#f08c5a'), hor: C('#ffc27a'), cloud: C('#ffb08a'), tint: [1.1, 0.86, 0.74], keep: 0.4, ray: 0.3 },
  { name: 'night', hs: C(0x8a9ad0), hg: C(0x4a4a6a), hi: 0.95, sc: C(0x9aa8e0), si: 0.9, fog: C('#34446e'), top: C('#10183e'), mid: C('#22346a'), hor: C('#46568e'), cloud: C('#7a86b8'), tint: [0.5, 0.62, 0.98], keep: 0.8, ray: 0 },
];
const tmp = new THREE.Color();

export class Daylight {
  constructor(world, post, scene) { this.w = world; this.post = post; this.scene = scene; this.k = 0; this.goal = 0; this.rate = 0; this.apply(0); }
  // k: 0 ban ngày, 1 hoàng hôn, 2 đêm (số lẻ là giữa hai mốc)
  set(k) { this.k = this.goal = k; this.rate = 0; this.apply(k); }
  go(k, secs = 4) { this.goal = k; this.rate = Math.abs(k - this.k) / Math.max(0.05, secs); }
  get name() { return PAL[Math.round(this.k)].name; }
  update(dt) {
    if (this.k === this.goal) return;
    const d = this.goal - this.k, st = this.rate * dt;
    this.k = Math.abs(d) <= st ? this.goal : this.k + Math.sign(d) * st;
    this.apply(this.k);
  }
  apply(k) {
    const w = this.w, a = PAL[Math.min(2, Math.floor(k))], b = PAL[Math.min(2, Math.floor(k) + 1)], t = k - Math.floor(k);
    const col = (key, dst) => dst.copy(a[key]).lerp(b[key], t);
    const num = (key) => a[key] + (b[key] - a[key]) * t;
    col('hs', w.hemi.color); col('hg', w.hemi.groundColor); w.hemi.intensity = num('hi');
    col('sc', w.sun.color); w.sun.intensity = num('si');
    col('fog', this.scene.fog.color); this.scene.background.copy(this.scene.fog.color);
    col('top', w.skyU.top.value); col('mid', w.skyU.mid.value); col('hor', w.skyU.hor.value);
    col('cloud', tmp); for (const c of w.clouds) c.material.color.copy(tmp);
    this.post.u.tint.value.set(a.tint[0] + (b.tint[0] - a.tint[0]) * t, a.tint[1] + (b.tint[1] - a.tint[1]) * t, a.tint[2] + (b.tint[2] - a.tint[2]) * t);
    this.post.u.keep.value = num('keep'); w.rayK = num('ray');
  }
}
