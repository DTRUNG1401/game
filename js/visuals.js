/* Hình khối đơn giản (thay bằng ảnh sau này chỉ cần sửa file này). Mọi thứ nằm phẳng trên mặt đất: +x phải, +z xuống màn hình.
   Vật thể có hướng: lấy +x cục bộ là phía trước; quay quanh Y bằng angleOf(dx, dz). */
import * as THREE from '../lib/three.module.min.js';

export const ORDER = { ground: 0, shadow: 1, glow: 2, prop: 3, body: 5, weapon: 7, fx: 400, over: 420 };
export const VIEW = { pitch: 0.6 };   // góc camera so với mặt ngang (rad); đặt bằng setPitch trước khi dựng cảnh
export const setPitch = (deg) => { VIEW.pitch = (deg * Math.PI) / 180; };
// Nhóm "đứng thẳng": quay mặt về camera, gốc ở chân, trục y cục bộ = hướng lên của màn hình
export const upright = () => { const g = new THREE.Group(); g.rotation.x = -VIEW.pitch; return g; };
// Thứ tự vẽ theo chiều sâu (z lớn = gần camera = vẽ sau); local 0..2 để xếp lớp trong cùng một nhân vật
export const depthOrder = (z, local = 0) => 100 + Math.round((z + 40) * 10) * 3 + local;
export function setOrder(obj, base) { obj.traverse((c) => { if (c.isMesh) c.renderOrder = base + (c.userData.l || 0); }); }
export const angleOf = (dx, dz) => Math.atan2(-dz, dx);

function makeMat(color, o) {
  const additive = !!o.additive;
  return new THREE.MeshBasicMaterial({
    color, map: o.map || null, transparent: additive || (o.opacity ?? 1) < 1 || !!o.map, opacity: o.opacity ?? 1,
    depthTest: o.depth !== false, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
function mk(g, color, o = {}) {
  if (!o.upright) g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, makeMat(color, o));
  m.renderOrder = o.order ?? ORDER.prop; m.frustumCulled = false;
  return m;
}
export const disc = (r, color, o) => mk(new THREE.CircleGeometry(r, 28), color, o);
export const rect = (w, d, color, o) => mk(new THREE.PlaneGeometry(w, d), color, o);
export const ring = (inner, outer, color, o) => mk(new THREE.RingGeometry(inner, outer, 40), color, o);
// cung tròn mở rộng đều hai bên hướng +x
export const arc = (inner, outer, deg, color, o) => { const t = (deg * Math.PI) / 180; return mk(new THREE.RingGeometry(inner, outer, 32, 1, -t / 2, t), color, o); };
export const glow = (size, color, o = {}) => mk(new THREE.PlaneGeometry(size, size), color, { additive: true, ...o, map: glowTexture() });
// tia dài `len` xuất phát từ gốc theo +x (scale.x để đổi độ dài nếu len = 1)
export const beam = (len, width, color, o = {}) => { const g = new THREE.PlaneGeometry(len, width); g.translate(len / 2, 0, 0); return mk(g, color, { additive: true, ...o, map: beamTexture() }); };

export function kill(scene, obj) {
  scene.remove(obj);
  obj.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
}

let _glow, _beam;
export function glowTex() { return glowTexture(); }
function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (_glow = new THREE.CanvasTexture(c));
}
function beamTexture() {
  if (_beam) return _beam;
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 4, 64);
  return (_beam = new THREE.CanvasTexture(c));
}

// Biểu tượng kỹ năng (vẽ bằng canvas, trả về data URL)
export function skillIcon(id) {
  const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
  x.lineCap = 'round'; x.strokeStyle = '#ffd35a'; x.fillStyle = '#ffd35a'; x.shadowColor = '#ffb020'; x.shadowBlur = 8;
  if (id === 'chem') {
    x.lineWidth = 5; x.beginPath(); x.moveTo(10, 38); x.lineTo(36, 10); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.arc(24, 26, 16, 3.6, 5.4); x.stroke();
  } else if (id === 'tia') {
    x.lineWidth = 6; x.beginPath(); x.moveTo(6, 24); x.lineTo(42, 24); x.stroke();
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(6, 24); x.lineTo(42, 24); x.stroke();
  } else if (id === 'lao') {
    x.lineWidth = 5; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(10 + i * 11, 12); x.lineTo(20 + i * 11, 24); x.lineTo(10 + i * 11, 36); x.stroke(); }
  } else {
    x.beginPath(); x.arc(24, 24, 8, 0, 6.283); x.fill(); x.lineWidth = 3;
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.beginPath(); x.moveTo(24 + Math.cos(a) * 13, 24 + Math.sin(a) * 13); x.lineTo(24 + Math.cos(a) * 20, 24 + Math.sin(a) * 20); x.stroke(); }
  }
  return c.toDataURL();
}

// Tấm hình đứng thẳng (nhân vật, vật thể): gốc ở chân. Thêm vào nhóm upright().
export function sprite(texture, w, h, o = {}) {
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
  m.renderOrder = o.order ?? ORDER.body; m.frustumCulled = false; return m;
}
