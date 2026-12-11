/* Nhân vật phụ (dân làng, Bà Tám, Đội trưởng Quyết, Sư trưởng Từ Quang): pixel-art vẽ bằng code, cùng phong cách với thú vật.
 * Mỗi nhân vật là một dải 5 khung nhìn chính diện: đứng 1, đứng 2 (thở), bước 1, bước 2, nói (giơ tay, há miệng). Quay sang hai bên bằng cách lật hình. */
import { cv, tex, R, P, line, outline } from './art.js';

export const NPC_PPU = 20;
export const NPC_FRAMES = ['idle0', 'idle1', 'walk0', 'walk1', 'talk'];
const W = 30, H = 44, GROUND = 42;       // khung 30x44, bàn chân chạm hàng 42 (còn 2 điểm ảnh đệm phía dưới cho viền)

const SKIN = { a: ['#f0c49a', '#d29c70', '#a0724c'], b: ['#e0a878', '#bf8458', '#8c5e3c'], c: ['#c98a5c', '#a46a40', '#744a2c'] };
// bảng màu: [sáng, vừa, tối]
const RAMP = {
  brown: ['#b08046', '#86592c', '#5a3a1c'], black: ['#4e4e58', '#34343e', '#20202a'], blue: ['#7a9abc', '#56789c', '#3a5878'], tan: ['#b89466', '#8e6c42', '#684c2c'],
  pink: ['#e08aa8', '#bc6486', '#8c4264'], green: ['#8ab868', '#629444', '#426a2c'], red: ['#c4503a', '#9c3426', '#6a2018'], leather: ['#86442e', '#62301e', '#40200f'],
  iron: ['#a8aeb8', '#7a808c', '#4e5460'], saffron: ['#f6b04a', '#dc8c24', '#a8620e'], maroon: ['#b04646', '#862c2c', '#5c1c1c'], white: ['#f4f0e4', '#d8d2c0', '#a8a290'],
  straw: ['#f0dc92', '#d4b862', '#a08840'], gray: ['#eceaf0', '#bebcc8', '#8a8896'], darkhair: ['#5a4a4a', '#34262a', '#1c1216'],
};
export const NPC_LOOKS = {
  batam:  { skin: 'b', hair: 'gray', hairStyle: 'bun', hat: 'conical', top: 'brown', bottom: 'black', neck: '#c04a3a', frown: true, prop: 'hoe' },
  quyet:  { skin: 'c', hair: 'darkhair', hairStyle: 'short', band: '#c0342a', top: 'leather', bottom: 'black', plates: true, frown: true, prop: 'spear', tall: 1 },
  nong:   { skin: 'b', hair: 'darkhair', hairStyle: 'short', hat: 'straw', top: 'blue', bottom: 'tan' },
  co:     { skin: 'a', hair: 'darkhair', hairStyle: 'bun', top: 'pink', bottom: 'pink', skirt: true, neck: '#fff', prop: 'basket' },
  be:     { skin: 'a', hair: 'darkhair', hairStyle: 'short', top: 'green', bottom: 'tan', small: true },
  tuquang: { skin: 'b', bald: true, beard: true, top: 'saffron', bottom: 'saffron', skirt: true, sash: 'maroon', prop: 'staff' },
};

function shade(c, x, y, w, h, [l, m, d]) { R(c, x, y, w, h, m); R(c, x, y, 1, h, l); if (w > 3) R(c, x + w - 1, y, 1, h, d); R(c, x, y + h - 1, w, 1, d); }

function person(c, pose, o) {
  const skin = SKIN[o.skin] || SKIN.a;
  const walk = pose.startsWith('walk'), talk = pose === 'talk', breathe = pose === 'idle1' ? 1 : 0;
  const lift = pose === 'walk0' ? 1 : pose === 'walk1' ? 2 : 0;     // chân nào nhấc lên
  const bob = walk ? (pose === 'walk0' ? 0 : -1) : -breathe * 0;
  const gy = GROUND;
  const cx = 15;

  // vật cầm phía sau (cán cuốc, giáo, gậy) vẽ trước thân
  const behind = (fn) => fn();
  if (o.prop === 'hoe') behind(() => { line(c, cx + 9, gy - 26 + bob, cx + 13, gy - 1, '#7a5230', 1); line(c, cx + 9, gy - 27 + bob, cx + 10, gy - 28 + bob, '#7a5230', 1); R(c, cx + 5, gy - 31 + bob, 6, 2, '#9aa0a8'); R(c, cx + 5, gy - 29 + bob, 2, 3, '#7a808c'); });
  if (o.prop === 'spear') behind(() => { R(c, cx - 12, gy - 38 + bob, 1, 38, '#7a5230'); R(c, cx - 13, gy - 42 + bob, 3, 5, '#cfd6e0'); P(c, cx - 12, gy - 43 + bob, '#fff'); R(c, cx - 13, gy - 37 + bob, 3, 2, '#c0342a'); });
  if (o.prop === 'staff') behind(() => { R(c, cx - 11, gy - 40, 2, 40, '#8a6238'); R(c, cx - 12, gy - 40, 4, 1, '#e8c050'); R(c, cx - 13, gy - 43, 1, 3, '#e8c050'); R(c, cx - 8, gy - 43, 1, 3, '#e8c050'); R(c, cx - 13, gy - 43, 6, 1, '#e8c050'); R(c, cx - 11, gy - 44, 2, 2, '#e8c050'); });

  // chân (hoặc váy dài che chân)
  const bot = RAMP[o.bottom] || RAMP.tan;
  if (o.skirt) {
    for (let y = 0; y < 13; y++) { const w = 12 + Math.round(y * 0.35); shade(c, cx - Math.floor(w / 2), gy - 13 + y + (walk && lift ? 0 : 0), w, 1, bot); }
    R(c, cx - 7, gy - 1, 14, 1, bot[2]);
    if (walk) { R(c, cx - 4 + (lift === 1 ? -1 : 2), gy - 1, 3, 1, '#3a2a20'); }
    else { R(c, cx - 4, gy - 1, 3, 1, '#3a2a20'); R(c, cx + 1, gy - 1, 3, 1, '#3a2a20'); }
  } else {
    const lx = cx - 5, rx = cx + 1, lh = lift === 1 ? 7 : 10, rh = lift === 2 ? 7 : 10;
    shade(c, lx, gy - 11, 4, lh, bot); shade(c, rx, gy - 11, 4, rh, bot);
    R(c, lx - 1, gy - 1 - (10 - lh), 5, 2, '#2a1c14'); R(c, rx, gy - 1 - (10 - rh), 5, 2, '#2a1c14');
  }

  // thân + đai
  const top = RAMP[o.top] || RAMP.brown, ty = gy - 26 + bob;
  shade(c, cx - 6, ty, 12, 14, top);
  if (o.plates) { shade(c, cx - 8, ty - 1, 4, 5, RAMP.iron); shade(c, cx + 4, ty - 1, 4, 5, RAMP.iron); R(c, cx - 3, ty + 3, 6, 5, RAMP.iron[1]); R(c, cx - 3, ty + 3, 6, 1, RAMP.iron[0]); }
  if (o.sash) { for (let i = 0; i < 12; i++) { const x = cx + 5 - Math.round(i * 0.85), y = ty + Math.floor(i * 1.1); R(c, x, y, 2, 2, RAMP[o.sash][i % 4 < 2 ? 1 : 0]); } R(c, cx - 6, ty + 12, 12, 2, RAMP[o.sash][1]); }
  else R(c, cx - 6, ty + 11, 12, 2, o.plates ? '#2a1c14' : RAMP.leather[1]);
  if (o.neck) R(c, cx - 3, ty - 1, 6, 2, o.neck);
  if (o.skin && !o.sash) { /* áo kín cổ */ } else if (o.sash) { R(c, cx - 6, ty, 5, 6, skin[1]); R(c, cx - 6, ty, 1, 6, skin[0]); }   // vai trần của nhà sư

  // tay
  const armY = ty + 1 + breathe;
  const arm = (x, up) => {
    if (up) { shade(c, x, armY - 5, 3, 9, top); R(c, x, armY - 8, 3, 3, skin[1]); R(c, x, armY - 8, 1, 3, skin[0]); }
    else { shade(c, x, armY, 3, 10, top); R(c, x, armY + 10, 3, 3, skin[1]); R(c, x, armY + 10, 1, 3, skin[0]); }
  };
  arm(cx - 9, false);
  if (o.prop === 'basket') { arm(cx + 6, false); R(c, cx + 5, armY + 9, 8, 5, '#a8743a'); R(c, cx + 5, armY + 9, 8, 1, '#d8a860'); R(c, cx + 6, armY + 6, 1, 4, '#8a5a2a'); R(c, cx + 12, armY + 6, 1, 4, '#8a5a2a'); R(c, cx + 6, armY + 6, 7, 1, '#8a5a2a'); }
  else arm(cx + 6, talk);
  if (o.prop === 'hoe' || o.prop === 'staff' || o.prop === 'spear') {
    const hx = o.prop === 'hoe' ? cx + 7 : cx - 10; R(c, hx, armY + 9, 3, 3, skin[1]);
  }

  // đầu
  const hy = ty - 12 + breathe;
  R(c, cx - 4, hy + 8, 8, 3, skin[2]);                               // cổ
  c.fillStyle = skin[1]; c.fillRect(cx - 5, hy, 10, 10); R(c, cx - 4, hy - 1, 8, 1, skin[1]); R(c, cx - 4, hy + 10, 8, 1, skin[1]);
  R(c, cx - 5, hy, 2, 10, skin[0]); R(c, cx + 3, hy + 1, 2, 9, skin[2]);
  P(c, cx - 6, hy + 5, skin[1]); P(c, cx + 5, hy + 5, skin[1]);       // tai
  // tóc / mũ
  const hair = RAMP[o.hair] || RAMP.darkhair;
  if (!o.bald && !o.hat) {
    R(c, cx - 5, hy - 2, 10, 4, hair[1]); R(c, cx - 5, hy - 2, 10, 1, hair[0]); R(c, cx - 5, hy, 2, 5, hair[1]); R(c, cx + 3, hy, 2, 4, hair[2]);
    if (o.hairStyle === 'bun') { R(c, cx - 2, hy - 5, 5, 4, hair[1]); R(c, cx - 2, hy - 5, 5, 1, hair[0]); }
    if (o.hairStyle === 'short') { R(c, cx - 5, hy - 2, 10, 1, hair[0]); }
  }
  if (o.band) { R(c, cx - 5, hy + 1, 10, 2, o.band); R(c, cx + 4, hy + 2, 3, 4, o.band); P(c, cx + 6, hy + 6, o.band); }
  if (o.bald) { R(c, cx - 3, hy - 1, 3, 1, '#f6d8b0'); P(c, cx - 2, hy, '#fff0d0'); }
  if (o.hat === 'conical') {   // nón lá
    for (let y = 0; y < 8; y++) { const w = 6 + y * 3; shade(c, cx - Math.floor(w / 2), hy - 7 + y, w, 1, RAMP.straw); }
    R(c, cx - 12, hy, 24, 1, RAMP.straw[2]); R(c, cx - 5, hy + 1, 1, 7, '#c04a3a'); R(c, cx + 4, hy + 1, 1, 7, '#c04a3a');
    if (o.hairStyle === 'bun') R(c, cx - 5, hy + 1, 2, 3, RAMP.gray[1]);
  }
  if (o.hat === 'straw') {     // mũ rơm
    R(c, cx - 8, hy, 16, 2, RAMP.straw[1]); R(c, cx - 8, hy, 16, 1, RAMP.straw[0]); R(c, cx - 5, hy - 4, 10, 4, RAMP.straw[1]); R(c, cx - 5, hy - 4, 10, 1, RAMP.straw[0]); R(c, cx - 5, hy - 1, 10, 1, '#b04a30');
  }
  // mặt
  const eyeY = hy + 5;
  if (o.frown) { line(c, cx - 4, eyeY - 2, cx - 2, eyeY - 1, '#3a2a2a', 1); line(c, cx + 3, eyeY - 2, cx + 1, eyeY - 1, '#3a2a2a', 1); }
  R(c, cx - 3, eyeY, 2, 2, '#2a1a1a'); R(c, cx + 1, eyeY, 2, 2, '#2a1a1a'); P(c, cx - 3, eyeY, '#fff'); P(c, cx + 1, eyeY, '#fff');
  if (o.beard) { R(c, cx - 2, hy + 8, 4, 4, '#f4f0e4'); R(c, cx - 1, hy + 11, 2, 2, '#e0dccc'); R(c, cx - 4, eyeY - 3, 3, 1, '#f4f0e4'); R(c, cx + 1, eyeY - 3, 3, 1, '#f4f0e4'); }
  if (talk) R(c, cx - 1, hy + 8, 3, 2, '#5a1a1a'); else if (o.frown) R(c, cx - 2, hy + 8, 4, 1, '#6a3a30'); else R(c, cx - 1, hy + 8, 3, 1, '#8a3a30');
  if (!o.frown && !talk) { P(c, cx - 2, hy + 7, '#8a3a30'); P(c, cx + 2, hy + 7, '#8a3a30'); }
}

export function makeNpcAtlas(look) {
  const o = NPC_LOOKS[look] || NPC_LOOKS.nong, [c, x] = cv(W * NPC_FRAMES.length, H);
  NPC_FRAMES.forEach((name, i) => { x.save(); x.translate(i * W, 0); x.beginPath(); x.rect(0, 0, W, H); x.clip(); person(x, name, o); x.restore(); outline(x, i * W, 0, W, H, '#241a14'); });
  return { tex: tex(c), cols: NPC_FRAMES.length, w: W, h: H, foot: H - GROUND, frames: Object.fromEntries(NPC_FRAMES.map((n, i) => [n, i])), canvas: c };
}
