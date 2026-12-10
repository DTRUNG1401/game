/* Sân/bản đồ 3D: sàn đá, tường, đuốc, va chạm trên mặt đất. Dữ liệu lấy từ data/arenas.js. */
import * as THREE from '../lib/three.module.min.js';
import * as V from './visuals.js';

export class Arena {
  constructor(parent, def) {
    const scene = new THREE.Group(); parent.add(scene); this.group = scene; this.parent = parent; this.lamps = [];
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
    // Cột đèn lồng 3D phát sáng
    const iron = new THREE.MeshLambertMaterial({ color: 0x2a2630 });
    for (const L of def.lanterns || []) {
      const g = new THREE.Group(); g.position.set(L.x, 0, L.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 8), iron); pole.position.y = 1.3;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.25, 8), capMat); base.position.y = 0.12;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), iron); arm.position.set(0.28, 2.55, 0);
      const cage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.34), new THREE.MeshBasicMaterial({ color: 0xffc860 })); cage.position.set(0.56, 2.28, 0);
      const bars = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), new THREE.MeshBasicMaterial({ color: 0x2a2630, wireframe: true })); bars.position.copy(cage.position);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 4), iron); roof.position.set(0.56, 2.62, 0); roof.rotation.y = Math.PI / 4;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.glowTex(), color: 0xffb347, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.75 })); halo.scale.setScalar(3.4); halo.position.copy(cage.position);
      for (const m of [pole, base, arm, roof]) m.castShadow = true;
      g.add(pole, base, arm, cage, bars, roof, halo); scene.add(g);
      if (L.light) { const l = new THREE.PointLight(0xffa850, 16, 15, 1.5); l.position.set(L.x + 0.56, 2.2, L.z); scene.add(l); }
      this.solids.push({ x: L.x, z: L.z, r: 0.35 });
      this.lamps.push({ x: L.x, z: L.z, save: !!L.save, halo, light: L.light });
    }
    this.buildDecor(scene, def, col, capMat);
    // Tảng đá low-poly
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x5a5f73, flatShading: true });
    (def.rocks || []).forEach((R, i) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(R.s, 0), rockMat);
      m.scale.set(1.15, 0.75, 1); m.position.set(R.x, R.s * 0.55, R.z); m.rotation.set(i, i * 1.7, 0); m.castShadow = m.receiveShadow = true; scene.add(m);
      const ol = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x1a1220, side: THREE.BackSide })); ol.scale.setScalar(1.06); m.add(ol);
      this.solids.push({ x: R.x, z: R.z, r: R.s * 0.95 });
    });
  }


  dispose() { this.parent.remove(this.group); this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
  removeSolids(tag) { this.solids = this.solids.filter((s) => s.tag !== tag); this.group.children.filter((c) => c.userData.tag === tag).forEach((c) => this.group.remove(c)); }
  // Vật trang trí theo chủ đề từng vương quốc. kind: barrel crate boat pillar brazier banner tree water gate stall
  buildDecor(scene, def, col, capMat) {
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const add = (m, o, tag) => { m.castShadow = true; m.receiveShadow = true; if (tag) m.userData.tag = tag; scene.add(m); return m; };
    for (const D of def.decor || []) {
      const x = D.x, z = D.z, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = D.rot || 0; scene.add(g);
      const put = (mesh, px, py, pz) => { mesh.position.set(px, py, pz); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh; };
      let r = 0;
      if (D.kind === 'water') { const w = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.d), new THREE.MeshLambertMaterial({ color: D.color || 0x2a6aa0, transparent: true, opacity: 0.85 })); w.rotation.x = -Math.PI / 2; w.position.y = 0.02; w.receiveShadow = true; g.add(w); continue; }
      if (D.kind === 'barrel') { put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.8, 10), lam(0x7a5a3a)), 0, 0.4, 0); put(new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.06, 10), lam(0x3a3a44)), 0, 0.55, 0); r = 0.42; }
      else if (D.kind === 'crate') { put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), lam(0x8a6a44)), 0, 0.45, 0); put(new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.94), lam(0x5a4a34)), 0, 0.9, 0); r = 0.6; }
      else if (D.kind === 'boat') { put(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 1.1), lam(0x7a5436)), 0, 0.35, 0); const bow = put(new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 4), lam(0x7a5436)), 2.0, 0.35, 0); bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), lam(0x3a2a1a)), 0, 1.5, 0); put(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshLambertMaterial({ color: 0xcfc3a0, side: THREE.DoubleSide })), 0.1, 1.7, 0); r = 1.2; }
      else if (D.kind === 'pillar') { const h = D.h || 3; put(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, h, 8), lam(D.color || 0x6a6f84)), 0, h / 2, 0); put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 1.3), capMat), 0, h, 0); put(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 1.3), capMat), 0, 0.12, 0); r = 0.65; }
      else if (D.kind === 'brazier') { put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 6), lam(0x2a2630)), 0, 0.4, 0); put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.2, 0.3, 8), lam(0x2a2630)), 0, 0.9, 0);
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 6), new THREE.MeshBasicMaterial({ color: D.fire || 0xff7a2a })); f.position.set(0, 1.35, 0); g.add(f);
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.glowTex(), color: D.fire || 0xff7a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); h.scale.setScalar(2.6); h.position.set(0, 1.3, 0); g.add(h);
        if (D.light) { const l = new THREE.PointLight(D.fire || 0xff7a2a, 10, 11, 1.5); l.position.set(0, 1.6, 0); g.add(l); } r = 0.4; }
      else if (D.kind === 'banner') { put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 6), lam(0x3a3a46)), 0, 1.7, 0); const f = put(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.8), new THREE.MeshLambertMaterial({ color: D.color || 0x9fd6c8, side: THREE.DoubleSide })), 0.6, 2.5, 0); f.rotation.y = 0.2; r = 0.2; }
      else if (D.kind === 'tree') { put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 2.6, 6), lam(0x3a2a22)), 0, 1.3, 0); for (let i = 0; i < 3; i++) { const b = put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.3, 5), lam(0x3a2a22)), Math.cos(i * 2.1) * 0.5, 2.2 + i * 0.2, Math.sin(i * 2.1) * 0.5); b.rotation.set(Math.sin(i * 2.1) * 0.9, 0, -Math.cos(i * 2.1) * 0.9); } r = 0.35; }
      else if (D.kind === 'stall') { put(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 0.9), lam(0x7a5a3a)), 0, 0.4, 0); const roof = put(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.5), lam(D.color || 0xb04a3a)), 0, 2.0, 0); roof.rotation.x = 0.15; for (const sx of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 5), lam(0x3a2a1a)), sx * 1.1, 1, 0.55); r = 1.0; }
      else if (D.kind === 'hut') { put(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.2), lam(D.wall || 0x8a7a5e)), 0, 0.8, 0); const roof = put(new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.2, 4), lam(D.color || 0x5a3a2c)), 0, 2.2, 0); roof.rotation.y = Math.PI / 4; const door = put(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), new THREE.MeshBasicMaterial({ color: 0xffc060 })), 0, 0.6, 1.11); r = 1.5; }
      if (r > 0) this.solids.push({ x, z, r });
    }
    // Cổng chắn (dãy khối, mở bằng tinh thể)
    for (const G of def.gates || []) {
      const tag = G.id, n = Math.max(1, Math.round(G.len / 0.9)), step = G.len / n;
      for (let i = 0; i < n; i++) {
        const gx = G.axis === 'x' ? G.x + (i + 0.5) * step - G.len / 2 : G.x, gz = G.axis === 'x' ? G.z : G.z + (i + 0.5) * step - G.len / 2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(G.axis === 'x' ? step : 0.8, 2.4, G.axis === 'x' ? 0.8 : step), new THREE.MeshLambertMaterial({ color: G.color || 0x4a6a8a, emissive: 0x112233 }));
        m.position.set(gx, 1.2, gz); m.castShadow = m.receiveShadow = true; m.userData.tag = tag; scene.add(m); this.solids.push({ x: gx, z: gz, r: step * 0.62, tag });
      }
    }
  }

  // Có chạm tường hay vật cản không (hình tròn tâm x,z bán kính r)
  blocked(x, z, r, ghost = false, ignore = null) {
    if (x < -this.hw + r || x > this.hw - r || z < -this.hd + r || z > this.hd - r) return true;
    if (!ghost) for (const s of this.solids) if (s !== ignore && s.r > 0 && Math.hypot(x - s.x, z - s.z) < r + s.r) return true;
    return false;
  }
  clamp(p, m = 0) { p.x = Math.max(-this.hw + m, Math.min(this.hw - m, p.x)); p.z = Math.max(-this.hd + m, Math.min(this.hd - m, p.z)); return p; }
  // Tia bắn thẳng: trả về {t, nx, nz}; nx/nz (pháp tuyến) chỉ có khi chạm tường hoặc vật cản tĩnh (quái bị xuyên qua)
  rayCast(ox, oz, dx, dz, max) {
    let t = max, nx, nz;
    if (dx > 1e-6) { const k = (this.hw - ox) / dx; if (k < t) { t = k; nx = -1; nz = 0; } } else if (dx < -1e-6) { const k = (-this.hw - ox) / dx; if (k < t) { t = k; nx = 1; nz = 0; } }
    if (dz > 1e-6) { const k = (this.hd - oz) / dz; if (k < t) { t = k; nx = 0; nz = -1; } } else if (dz < -1e-6) { const k = (-this.hd - oz) / dz; if (k < t) { t = k; nx = 0; nz = 1; } }
    for (const s of this.solids) {
      if (s.enemy || s.r <= 0) continue;
      const fx = ox - s.x, fz = oz - s.z, b = fx * dx + fz * dz, c = fx * fx + fz * fz - s.r * s.r;
      if (c < 0) continue; const d = b * b - c; if (d < 0) continue;
      const k = -b - Math.sqrt(d);
      if (k >= 0 && k < t) { t = k; const px = ox + dx * k - s.x, pz = oz + dz * k - s.z, l = Math.hypot(px, pz) || 1; nx = px / l; nz = pz / l; }
    }
    return { t: Math.max(0, t), nx, nz };
  }
  // Độ dài tối đa của tia từ (ox,oz) theo hướng (dx,dz) trước khi ra khỏi sân
  rayLength(ox, oz, dx, dz, max) {
    let t = max;
    if (dx > 1e-6) t = Math.min(t, (this.hw - ox) / dx); else if (dx < -1e-6) t = Math.min(t, (-this.hw - ox) / dx);
    if (dz > 1e-6) t = Math.min(t, (this.hd - oz) / dz); else if (dz < -1e-6) t = Math.min(t, (-this.hd - oz) / dz);
    return Math.max(0, t);
  }
}
