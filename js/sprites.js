/* Hình vẽ nhân vật/vật thể nhìn nghiêng (vẽ bằng canvas, tạm thời). Muốn dùng ảnh thật: thay các hàm này trả về THREE.Texture. */
import * as THREE from '../lib/three.module.min.js';

const W = 64, H = 96;
function canvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
function shape(x, fill, draw, line = '#1a1220') { x.beginPath(); draw(x); x.fillStyle = fill; x.fill(); x.lineWidth = 2.5; x.strokeStyle = line; x.stroke(); }
const ell = (cx, cy, rx, ry) => (x) => x.ellipse(cx, cy, rx, ry, 0, 0, 6.283);
const rr = (a, b, w, h, r) => (x) => x.roundRect(a, b, w, h, r);

function lamp(x, lx, ly) {
  const g = x.createRadialGradient(lx, ly, 0, lx, ly, 14); g.addColorStop(0, 'rgba(255,225,130,0.95)'); g.addColorStop(1, 'rgba(255,200,80,0)');
  x.fillStyle = g; x.fillRect(lx - 14, ly - 14, 28, 28);
  shape(x, '#ffd35a', rr(lx - 4, ly - 5, 8, 10, 2), '#7a4a10');
}

// Trung nhìn từ ba phía: 'front' (xuống), 'back' (lên), 'side' (nhìn sang phải; lật cho bên trái)
export function heroTextures() {
  const out = {};
  for (const view of ['front', 'back', 'side']) {
    const [c, x] = canvas();
    const side = view === 'side', back = view === 'back';
    // chân
    shape(x, '#2a2438', rr(side ? 24 : 21, 76, 9, 17, 3)); shape(x, '#2a2438', rr(side ? 32 : 34, 76, 9, 17, 3));
    // áo choàng / thân
    shape(x, '#3b4a72', side ? rr(19, 36, 28, 44, 12) : rr(16, 36, 32, 44, 12));
    if (!back) shape(x, '#c9a14a', rr(side ? 20 : 17, 62, side ? 26 : 30, 5, 2), '#6a4a14'); // đai lưng
    if (back) shape(x, '#2f3b5c', rr(20, 40, 24, 38, 10), '#1a1220');
    // tay áo
    if (!side) { shape(x, '#34426a', ell(13, 52, 5, 13)); shape(x, '#34426a', ell(51, 52, 5, 13)); }
    // đầu
    shape(x, back ? '#241c30' : '#e6c196', ell(side ? 33 : 32, 22, 13, 14));
    if (!back) {
      shape(x, '#241c30', (g) => { g.ellipse(side ? 30 : 32, 15, 14, 9, 0, 3.14, 6.283); g.lineTo(side ? 18 : 18, 18); }, '#1a1220');
      x.fillStyle = '#1a1220';
      if (side) x.fillRect(40, 21, 3, 4); else { x.fillRect(26, 22, 3, 4); x.fillRect(35, 22, 3, 4); }
    } else shape(x, '#241c30', ell(32, 20, 13, 12));
    // đèn lồng đeo bên hông
    lamp(x, side ? 20 : back ? 50 : 14, 66);
    out[view] = tex(c);
  }
  return out;
}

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
