/* Hình nộm tập (vẽ bằng canvas, tạm thời). Muốn dùng ảnh thật: thay hàm này trả về THREE.Texture. */
import * as THREE from '../lib/three.module.min.js';

const W = 64, H = 96;
function canvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
function shape(x, fill, draw, line = '#1a1220') { x.beginPath(); draw(x); x.fillStyle = fill; x.fill(); x.lineWidth = 2.5; x.strokeStyle = line; x.stroke(); }
const ell = (cx, cy, rx, ry) => (x) => x.ellipse(cx, cy, rx, ry, 0, 0, 6.283);
const rr = (a, b, w, h, r) => (x) => x.roundRect(a, b, w, h, r);

// Hình nộm tập: cọc gỗ, tay ngang, bia tròn
export function dummyTexture() {
  const [c, x] = canvas();
  shape(x, '#4a3a2a', ell(32, 90, 22, 5), '#1a1220');
  shape(x, '#7a5a34', rr(28, 40, 8, 52, 2));
  shape(x, '#7a5a34', rr(6, 54, 52, 8, 3));
  shape(x, '#c9a86a', rr(26, 56, 12, 22, 4));
  const rings = [[22, '#6b4a2b'], [19, '#efe2c0'], [14, '#c94a3a'], [9, '#efe2c0'], [4.5, '#c94a3a']];
  rings.forEach(([r, col], i) => shape(x, col, ell(32, 32, r, r), i === 0 ? '#1a1220' : col));
  return tex(c);
}
