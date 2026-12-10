/* Sân/bản đồ 3D: sàn đá, tường, đuốc, va chạm trên mặt đất. Dữ liệu lấy từ data/arenas.js. */
import * as THREE from '../lib/three.module.min.js';
import * as V from './visuals.js';

export class Arena {
  constructor(scene, def) {
    this.def = def; this.hw = def.halfW; this.hd = def.halfD; this.solids = [];
    const col = def.colors, PX = 32, hw = this.hw, hd = this.hd;
    // Sàn đá: texture vẽ bằng canvas (nhận bóng đổ)
    const c = document.createElement('canvas'); c.width = hw * 2 * PX; c.height = hd * 2 * PX; const x = c.getContext('2d');
    for (let i = 0; i < hw * 2; i++) for (let j = 0; j < hd * 2; j++) {
      x.fillStyle = (i + j) % 2 ? col.tileA : col.tileB; x.fillRect(i * PX, j * PX, PX, PX);
      x.strokeStyle = col.line; x.lineWidth = 2; x.strokeRect(i * PX + 1, j * PX + 1, PX - 2, PX - 2);
    }
    x.strokeStyle = col.sigil; x.globalAlpha = 0.35; x.lineWidth = 3;     // vòng ấn vàng mờ giữa sân
    const cx = hw * PX, cy = hd * PX;
    for (const r of [3.2, 2.4]) { x.beginPath(); x.arc(cx, cy, r * PX, 0, 6.283); x.stroke(); }
    x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.moveTo(cx + Math.cos(a) * 2.4 * PX, cy + Math.sin(a) * 2.4 * PX); x.lineTo(cx + Math.cos(a) * 3.2 * PX, cy + Math.sin(a) * 3.2 * PX); } x.stroke();
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hd * 2), new THREE.MeshLambertMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    // Tường đá bao quanh (khối thật, đổ bóng)
    const wallMat = new THREE.MeshLambertMaterial({ color: col.tileA }), capMat = new THREE.MeshLambertMaterial({ color: col.wallTop });
    const wall = (w, h, d, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; scene.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04), capMat); cap.position.set(px, py + h / 2, pz); scene.add(cap);
    };
    wall(hw * 2 + 2, 2.6, 1, 0, 1.3, -hd - 0.5);     // tường sau cao
    wall(1, 1.0, hd * 2, -hw - 0.5, 0.5, 0); wall(1, 1.0, hd * 2, hw + 0.5, 0.5, 0);
    wall(hw * 2 + 2, 0.7, 1, 0, 0.35, hd + 0.5);
    // Đuốc ở bốn góc: cột đá + lửa phát sáng (hai góc sau có đèn thật)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const px = sx * (hw - 0.5), pz = sz * (hd - 0.5);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.1, 8), capMat); post.position.set(px, 0.55, pz); post.castShadow = true; scene.add(post);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc860 })); fl.position.set(px, 1.2, pz); scene.add(fl);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.glowTex(), color: 0xffb347, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })); g.scale.setScalar(3); g.position.set(px, 1.2, pz); scene.add(g);
      if (sz < 0) { const l = new THREE.PointLight(0xffa850, 14, 14, 1.6); l.position.set(px, 1.6, pz); scene.add(l); }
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
