/* Pixel-art cho các khu mới: thung lũng phía tây (chùa, tre, hồ sen, đèn đá), khu cắm trại, khu đấu tập, nông trại.
 * Cùng quy ước với art.js: 20 texel / đơn vị thế giới, vẽ bằng code, ánh sáng từ góc trên-trái. */
import { cvm as cv, tex, rng, R, P, line, outlineAll, blob } from './art.js';

// Mọi sprite ở file này dùng canvas có lề trong suốt 1px (cvm) và viền toàn canvas: viền tối không bị cắt phẳng ở mép ảnh
const outline = (x, _x0, _y0, _w, _h, col) => outlineAll(x, col);

const WOOD = { l: '#c8935a', m: '#a9743f', d: '#6a4326', dd: '#4a2f1a' };
const hash = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;

// ================================================================ THUNG LŨNG PHÍA TÂY
// Chùa ba tầng: bệ đá, cột đỏ, mái ngói cong, đỉnh vàng
function roofTier(x, cx, y0, halfTop, halfBot, h, pal, r) {
  for (let yy = 0; yy < h; yy++) {
    const t = yy / (h - 1), half = Math.round(halfTop + (halfBot - halfTop) * (t ** 0.85));
    for (let xx = cx - half; xx <= cx + half; xx++) {
      const u = (xx - (cx - half)) / Math.max(1, 2 * half);
      let col = u < 0.3 ? pal.l : u > 0.72 ? pal.d : pal.m;
      if ((yy + (xx >> 1)) % 3 === 0) col = u < 0.5 ? pal.m : pal.d;
      if (yy >= h - 2) col = pal.dd;
      if (r && r() < 0.03) col = pal.dd;
      P(x, xx, y0 + yy, col);
    }
  }
  // hai mái hất cong lên ở góc
  for (let k = 0; k < 4; k++) { R(x, cx - halfBot - 1 - k, y0 + h - 2 - k, 2, 2, pal.dd); R(x, cx + halfBot - 1 + k, y0 + h - 2 - k, 2, 2, pal.dd); }
  R(x, cx - halfTop, y0 - 1, halfTop * 2 + 1, 2, pal.l);
}
export function makePagoda() {
  const W = 112, H = 164, [c, x] = cv(W, H), r = rng(77), cx = 56;
  const roof = { l: '#7fb09a', m: '#4f8570', d: '#2f5a4c', dd: '#1d3a32' };
  const stone = ['#c4c9ce', '#a4aab0', '#8a9096'];
  // bệ đá 2 bậc
  R(x, 8, 150, 96, 10, stone[1]); R(x, 8, 150, 96, 2, stone[0]); R(x, 8, 158, 96, 2, stone[2]);
  R(x, 16, 144, 80, 7, stone[1]); R(x, 16, 144, 80, 2, stone[0]);
  for (let i = 0; i < 12; i++) R(x, 10 + i * 8, 152, 1, 6, stone[2]);
  // các tầng từ dưới lên: [chiều rộng thân, y đáy thân, cao thân]
  const tiers = [[72, 144, 28], [54, 108, 24], [38, 76, 20]];
  tiers.forEach(([w, yb, h], i) => {
    const x0 = cx - w / 2, yt = yb - h;
    R(x, x0, yt, w, h, '#efe3c6'); R(x, x0, yt, 5, h, '#fff6dc'); R(x, x0 + w - 6, yt, 6, h, '#c8b88e');
    for (const px of [x0, cx - 2, x0 + w - 4]) { R(x, px, yt, 4, h, '#b8302a'); R(x, px, yt, 1, h, '#e0634a'); R(x, px + 3, yt, 1, h, '#7a1e18'); }
    if (i === 0) { R(x, cx - 9, yt + 6, 18, h - 6, '#3d2514'); R(x, cx - 8, yt + 7, 16, h - 7, '#7a4b28'); R(x, cx, yt + 7, 1, h - 7, '#4a2b14'); for (let k = 0; k < 3; k++) R(x, cx - 7 + k * 5, yt + 7, 1, h - 7, '#5c3519'); P(x, cx - 2, yt + 18, '#f3c43e'); P(x, cx + 2, yt + 18, '#f3c43e'); R(x, cx - 11, yt + 4, 22, 2, '#e8c34a'); }
    else { R(x, cx - 6, yt + 5, 12, h - 8, '#2a1e16'); R(x, cx - 5, yt + 6, 10, h - 10, '#ffd98a'); R(x, cx - 5, yt + 6, 10, 3, '#fff2bd'); R(x, cx, yt + 6, 1, h - 10, '#7a4b28'); R(x, cx - 6, yt + h - 5, 12, 2, '#7a4b28'); }
    R(x, x0 - 1, yb - 1, w + 2, 3, '#8a2a22');                         // xà đỏ dưới mái
  });
  roofTier(x, cx, 116, 24, 46, 14, roof, r);
  roofTier(x, cx, 84, 17, 35, 13, roof, r);
  roofTier(x, cx, 54, 11, 25, 12, roof, r);
  // mái chóp và chóp vàng
  for (let yy = 0; yy < 16; yy++) { const half = Math.round(1 + yy * 0.55); for (let xx = cx - half; xx <= cx + half; xx++) P(x, xx, 40 + yy, xx < cx ? roof.l : xx > cx + half * 0.4 ? roof.d : roof.m); }
  R(x, cx - 1, 14, 3, 26, '#e8c34a'); R(x, cx - 1, 14, 1, 26, '#fff0a0');
  for (const [yy, w] of [[20, 7], [27, 9], [34, 11]]) { R(x, cx - (w >> 1), yy, w, 3, '#e8c34a'); R(x, cx - (w >> 1), yy, w, 1, '#fff0a0'); R(x, cx - (w >> 1), yy + 2, w, 1, '#a8862e'); }
  blob(x, cx, 10, 4, { l: '#fff0a0', m: '#e8c34a', d: '#c8a028', dd: '#a8862e' });
  line(x, cx, 1, cx, 6, '#e8c34a', 1);
  // chuông gió nhỏ dưới các góc mái
  for (const [px, py] of [[10, 129], [102, 129], [20, 97], [92, 97]]) { R(x, px, py, 1, 3, '#a8862e'); R(x, px - 1, py + 3, 3, 3, '#e8c34a'); }
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// Cổng tam quan: 4 cột đỏ, mái ngói hai tầng, tường trắng hai bên
export function makeTamQuan() {
  const W = 156, H = 104, [c, x] = cv(W, H), r = rng(88), cx = 78;
  const roof = { l: '#7fb09a', m: '#4f8570', d: '#2f5a4c', dd: '#1d3a32' };
  // tường trắng + chân đá
  R(x, 6, 58, 144, 38, '#efe3c6'); R(x, 6, 58, 144, 2, '#fff6dc');
  R(x, 6, 90, 144, 10, '#8a9096'); R(x, 6, 90, 144, 2, '#bcc3c8'); R(x, 6, 98, 144, 2, '#6a7078');
  // cổng giữa (cao) và hai cổng nhỏ
  for (const [dx, hw, top] of [[0, 15, 50], [-50, 9, 66], [50, 9, 66]]) {
    R(x, cx + dx - hw, top, hw * 2, 90 - top + 2, '#1c1410');
    R(x, cx + dx - hw + 2, top + 2, hw * 2 - 4, 90 - top - 2, '#6f9a52'); // ánh sáng và cây phía sau
    R(x, cx + dx - hw + 2, top + 2, hw * 2 - 4, 6, '#a8d27a'); R(x, cx + dx - hw + 4, top + 12, 3, 20, '#4f7a3a');
  }
  // cột đỏ
  for (const px of [cx - 22, cx + 18, cx - 60, cx + 56]) {
    const wide = Math.abs(px - cx + 2) < 30 ? 6 : 5, top = wide === 6 ? 40 : 58;
    R(x, px, top, wide, 100 - top, '#b8302a'); R(x, px, top, 1, 100 - top, '#e0634a'); R(x, px + wide - 1, top, 1, 100 - top, '#7a1e18');
    R(x, px - 1, 94, wide + 2, 6, '#6a7078'); R(x, px - 1, 94, wide + 2, 1, '#9aa1a8'); R(x, px - 1, top + 6, wide + 2, 2, '#e8c34a');
  }
  // bảng hiệu vàng ở giữa
  R(x, cx - 12, 44, 24, 8, '#3a1e12'); R(x, cx - 11, 45, 22, 6, '#e8c34a'); for (let i = 0; i < 5; i++) R(x, cx - 9 + i * 4, 47, 2, 2, '#7a1e18');
  // mái ba bậc (giữa cao hơn)
  roofTier(x, cx, 28, 24, 52, 14, roof, r);
  roofTier(x, cx, 10, 10, 30, 14, roof, r);
  roofTier(x, cx - 50, 50, 8, 22, 10, roof, r);
  roofTier(x, cx + 50, 50, 8, 22, 10, roof, r);
  blob(x, cx, 7, 3, { l: '#fff0a0', m: '#e8c34a', d: '#c8a028', dd: '#a8862e' });
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeStoneLantern() {
  const [c, x] = cv(24, 50), r = rng(5);
  const st = { l: '#cfd4d8', m: '#9aa1a8', d: '#6f767e' };
  R(x, 3, 44, 18, 5, st.m); R(x, 3, 44, 18, 1, st.l); R(x, 3, 48, 18, 1, st.d);          // đế
  R(x, 8, 28, 8, 17, st.m); R(x, 8, 28, 2, 17, st.l); R(x, 14, 28, 2, 17, st.d);         // thân cột
  R(x, 5, 26, 14, 3, st.l); R(x, 5, 28, 14, 1, st.d);
  R(x, 4, 12, 16, 14, st.m); R(x, 4, 12, 3, 14, st.l); R(x, 17, 12, 3, 14, st.d);          // hộp đèn
  R(x, 7, 15, 10, 8, '#3a2a1c'); R(x, 8, 16, 8, 6, '#ffcc55'); R(x, 9, 17, 6, 3, '#fff2b0'); R(x, 12, 16, 1, 6, '#6a4326');
  for (let yy = 0; yy < 10; yy++) { const half = 3 + yy; R(x, 12 - half, 3 + yy, half * 2, 1, yy < 3 ? st.l : yy > 7 ? st.d : st.m); } // mái chóp
  R(x, 2, 12, 20, 2, st.l); R(x, 2, 13, 20, 1, st.d);
  blob(x, 12, 3, 2, { l: '#e8ecee', m: st.l, d: st.m, dd: st.d });
  for (let i = 0; i < 8; i++) P(x, 4 + ((r() * 16) | 0), 14 + ((r() * 34) | 0), '#5f8a4a');   // rêu
  outline(x, 0, 0, 24, 50, '#1a1220');
  return tex(c);
}

// Khóm tre: vài thân có đốt, lá xòe ở ngọn (ngọn đu đưa theo gió nhờ shader)
export function makeBamboo(seed = 1) {
  const W = 60, H = 132, [c, x] = cv(W, H), r = rng(seed * 31 + 7);
  const stalks = [[12, 100, 4], [22, 124, 5], [33, 112, 4], [43, 96, 4], [29, 84, 3]].map(([sx, h, w]) => [sx + ((r() * 4) | 0) - 2, h, w]);
  stalks.sort((a, b) => a[1] - b[1]);
  for (const [sx, h, w] of stalks) {
    const top = H - 4 - h;
    for (let yy = top; yy < H - 3; yy++) {
      const node = (yy - top) % 15 < 2;
      for (let k = 0; k < w; k++) {
        const u = k / (w - 1), col = u < 0.3 ? '#b4dc6a' : u > 0.7 ? '#3f7a2a' : '#74b03e';
        P(x, sx + k + Math.round(Math.sin(yy * 0.05 + sx) * 0.8), yy, node ? (u < 0.5 ? '#e0f0a0' : '#2f5a22') : col);
      }
    }
    // lá: những cụm đường chéo mảnh ở ngọn và đốt trên
    const leaf = (lx, ly, dir, len, col) => { for (let i = 0; i < len; i++) { const px = lx + dir * i, py = ly + Math.round(i * 0.45 + (i > len * 0.6 ? 1 : 0)); P(x, px, py, col); if (i < len - 2) P(x, px, py + 1, col); } };
    for (let k = 0; k < 6; k++) {
      const ly = top + 2 + ((k * 7) % 28);
      leaf(sx + 2, ly, k % 2 ? 1 : -1, 8 + ((r() * 6) | 0), r() < 0.5 ? '#9ccd3e' : '#559f36');
      leaf(sx + 2, ly + 2, k % 2 ? -1 : 1, 6 + ((r() * 5) | 0), r() < 0.5 ? '#74b03e' : '#2f7a2f');
    }
  }
  for (let i = 0; i < 18; i++) { const px = 4 + ((r() * 52) | 0); R(x, px, H - 5 - ((r() * 3) | 0), 1, 3, r() < 0.5 ? '#4f9640' : '#2f6a30'); }
  outline(x, 0, 0, W, H, '#1c3a20');
  return tex(c);
}

// Thảm sen nổi trên hồ: tấm ảnh phẳng phủ lên mặt nước (lá sen có khía, vài bông hoa)
export function makeLotusField(wu, hu, seed = 3) {
  const W = Math.round(wu * 20), H = Math.round(hu * 20), [c, x] = cv(W, H), r = rng(seed * 101 + 9);
  const pad = (px, py, rad) => {
    for (let yy = -rad; yy <= rad; yy++) for (let xx = -rad; xx <= rad; xx++) {
      const d = Math.hypot(xx, yy * 1.25); if (d > rad) continue;
      if (xx > 0 && Math.abs(yy) < xx * 0.28 && px > -1) continue;          // khía hình chữ V
      const lit = (xx * 0.6 + yy) / rad;
      P(x, px + xx, py + yy, d > rad - 1 ? '#2f6a30' : lit < -0.35 ? '#7ccf55' : lit > 0.4 ? '#3f8f3a' : '#59b048');
    }
  };
  const cx = W / 2, cy = H / 2, rx = W / 2 - 6, ry = H / 2 - 6, pads = [];
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, u = 0.45 + Math.sqrt(r()) * 0.5, px = Math.round(cx + Math.cos(a) * rx * u), py = Math.round(cy + Math.sin(a) * ry * u);
    if (u < 0.55 && r() < 0.8) continue;
    if (pads.some(([qx, qy]) => Math.hypot(qx - px, (qy - py) * 1.3) < 12)) continue;
    pads.push([px, py]); pad(px, py, 6 + ((r() * 4) | 0));
  }
  for (const [px, py] of pads) if (r() < 0.45) { // bông sen hồng/trắng
    const pink = r() < 0.6, p1 = pink ? '#ff9ec0' : '#ffffff', p2 = pink ? '#e0608a' : '#e8e4f0';
    R(x, px - 2, py - 3, 5, 3, p1); P(x, px - 3, py - 2, p2); P(x, px + 3, py - 2, p2); R(x, px - 1, py - 5, 3, 2, p1); P(x, px, py - 2, '#ffe066'); P(x, px, py - 6, p2);
  }
  return tex(c);
}

// ================================================================ KHU CẮM TRẠI
// Lều chuông (đối xứng nên nhìn hướng nào cũng hợp)
export function makeTent(kind = 'cream') {
  const W = 68, H = 66, [c, x] = cv(W, H), cx = 34;
  const pal = {
    cream: { l: '#f6eed2', m: '#e2d3a6', d: '#b9a574', dd: '#8a7848', trim: '#b8452f' },
    red:   { l: '#ea7a5e', m: '#c0442e', d: '#8e2e20', dd: '#5e1c14', trim: '#f0e4cc' },
    green: { l: '#92c070', m: '#5a8f4a', d: '#3a6a36', dd: '#254a26', trim: '#e8dcb8' },
    blue:  { l: '#86b0e0', m: '#4f7fb8', d: '#35588a', dd: '#243d62', trim: '#f0e4cc' },
  }[kind] || null;
  const ap = 9, by = 58;
  for (let yy = ap; yy <= by; yy++) {
    const t = (yy - ap) / (by - ap), half = Math.round(2 + t * 29);
    for (let xx = cx - half; xx <= cx + half; xx++) {
      const u = (xx - (cx - half)) / Math.max(1, 2 * half);
      let col = u < 0.28 ? pal.l : u > 0.7 ? pal.d : pal.m;
      if (u > 0.9) col = pal.dd;
      P(x, xx, yy, col);
    }
  }
  for (const f of [-0.72, -0.4, 0.4, 0.72]) line(x, cx, ap + 3, Math.round(cx + f * 31), by - 1, f < 0 ? pal.m : pal.dd, 1); // đường may
  // viền chân lều
  for (let xx = 2; xx < W - 2; xx += 4) { const t = 1, half = Math.round(2 + t * 29); if (xx > cx - half - 1 && xx < cx + half) R(x, xx, by - 5, 4, 5, ((xx >> 2) % 2) ? pal.trim : pal.dd); }
  R(x, 3, by, W - 6, 1, pal.dd);
  // cửa vào: tam giác tối, hai tấm vải cuốn hai bên
  for (let yy = 26; yy <= by - 1; yy++) { const t = (yy - 26) / (by - 27), half = Math.round(1 + t * 9); R(x, cx - half, yy, half * 2 + 1, 1, t > 0.8 ? '#241a14' : '#33261c'); }
  for (let yy = 26; yy <= by - 1; yy++) { const t = (yy - 26) / (by - 27), half = Math.round(1 + t * 9); P(x, cx - half - 1, yy, pal.l); P(x, cx - half - 2, yy, pal.l); P(x, cx + half + 1, yy, pal.d); P(x, cx + half + 2, yy, pal.d); }
  R(x, cx - 1, 28, 3, by - 28, '#4a3626');
  // cọc đỉnh và cờ nhỏ
  R(x, cx - 1, 0, 2, 12, '#6a4326'); R(x, cx - 1, 0, 1, 12, '#8a5c34');
  R(x, cx + 1, 1, 8, 5, '#e8c34a'); P(x, cx + 8, 3, 'rgba(0,0,0,0)'); R(x, cx + 6, 2, 2, 3, '#c8a028');
  // dây chằng và cọc
  for (const s of [-1, 1]) { line(x, cx + s * 11, 34, cx + s * 30, by - 3, '#d8c8a0', 1); R(x, cx + s * 30 - 1, by - 3, 3, 5, '#6a4326'); }
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// Mái che nhà bếp: bốn cột, mái sọc đỏ-trắng có diềm răng cưa, bàn dài và đồ ăn bên dưới
export function makeCanopy() {
  const W = 120, H = 84, [c, x] = cv(W, H), r = rng(3);
  R(x, 6, 26, 108, 52, '#2a1e16'); R(x, 6, 26, 108, 3, '#1a120c');
  for (const px of [8, 108]) { R(x, px, 22, 5, 62, WOOD.d); R(x, px, 22, 1, 62, WOOD.m); R(x, px + 4, 22, 1, 62, WOOD.dd); }
  for (const px of [38, 80]) { R(x, px, 28, 3, 40, '#3a2818'); }
  // bàn dài + đồ ăn
  R(x, 14, 58, 92, 7, WOOD.m); R(x, 14, 58, 92, 1, WOOD.l); R(x, 14, 64, 92, 2, WOOD.d);
  for (const px of [18, 56, 98]) R(x, px, 65, 4, 14, WOOD.dd);
  for (let i = 0; i < 6; i++) { const px = 20 + i * 14; R(x, px, 54, 7, 4, i % 2 ? '#e8dcb8' : '#8a5a2e'); R(x, px, 54, 7, 1, '#f6f0dc'); }
  blob(x, 30, 52, 5, { l: '#e0a040', m: '#c0782a', d: '#8a5018', dd: '#5a3010' }, r);   // bánh mì
  R(x, 62, 49, 9, 8, '#4a4f58'); R(x, 62, 49, 9, 2, '#8a8f98'); R(x, 71, 51, 3, 2, '#4a4f58');   // nồi
  R(x, 86, 52, 6, 5, '#c8372d'); R(x, 87, 50, 4, 2, '#3f8f38');                                     // quả/rau
  // ghế đẩu
  for (const px of [24, 52, 84]) { R(x, px, 70, 10, 3, WOOD.l); R(x, px + 1, 73, 2, 6, WOOD.d); R(x, px + 7, 73, 2, 6, WOOD.d); }
  // mái sọc đỏ trắng
  for (let yy = 4; yy < 28; yy++) {
    const t = (yy - 4) / 23, x0 = Math.round(18 - t * 16), x1 = Math.round(102 + t * 16);
    for (let xx = x0; xx <= x1; xx++) { const stripe = Math.floor((xx - 2) / 8) % 2 === 0; let col = stripe ? '#c8402c' : '#f2e8d0'; if (t < 0.12) col = stripe ? '#e06a4c' : '#fff6e0'; if (t > 0.8) col = stripe ? '#9a2e20' : '#d2c8b0'; P(x, xx, yy, col); }
  }
  for (let xx = 2; xx < 118; xx += 8) { const col = Math.floor((xx - 2) / 8) % 2 === 0 ? '#c8402c' : '#f2e8d0', ww = Math.min(8, 118 - xx); R(x, xx, 28, ww, 2, col); R(x, xx + 1, 30, Math.max(0, ww - 2), 2, col); R(x, xx + 2, 32, Math.max(0, ww - 4), 1, col); }
  R(x, 17, 2, 86, 3, '#8a5c34'); R(x, 17, 2, 86, 1, WOOD.l);
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeDryingRack() {
  const W = 66, H = 50, [c, x] = cv(W, H);
  for (const px of [4, 58]) { R(x, px, 5, 4, 44, WOOD.d); R(x, px, 5, 1, 44, WOOD.m); }
  R(x, 2, 5, 62, 3, WOOD.m); R(x, 2, 5, 62, 1, WOOD.l); R(x, 2, 24, 62, 2, WOOD.m);
  for (let i = 0; i < 6; i++) { const fx = 12 + i * 8; R(x, fx + 1, 8, 1, 3, '#d8c8a0'); R(x, fx - 1, 11, 5, 11, '#b4c0c8'); R(x, fx - 1, 11, 2, 11, '#e2e8ec'); R(x, fx + 2, 11, 2, 11, '#8a98a2'); R(x, fx, 21, 3, 3, '#8a98a2'); P(x, fx, 13, '#222'); }
  const cl = ['#c8402c', '#f0e4cc', '#4f7fb8', '#e8c34a'];
  for (let i = 0; i < 4; i++) { const fx = 11 + i * 13; R(x, fx, 26, 9, 16, cl[i]); R(x, fx, 26, 9, 2, '#fff6e0'); R(x, fx + 6, 28, 3, 14, 'rgba(0,0,0,0.18)'); R(x, fx, 40, 9, 2, i % 2 ? '#8a2a22' : '#c8b88e'); }
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeTower() {
  const W = 56, H = 130, [c, x] = cv(W, H), r = rng(21);
  const leg = (x0, x1) => { for (let yy = 40; yy < 126; yy++) { const t = (yy - 40) / 85, px = Math.round(x0 + (x1 - x0) * t); R(x, px, yy, 4, 1, WOOD.m); P(x, px, yy, WOOD.l); P(x, px + 3, yy, WOOD.dd); } };
  leg(13, 5); leg(39, 47);
  for (const [y0, y1] of [[50, 76], [78, 104]]) { // thanh giằng chữ X
    const w0 = (yy) => 13 - (yy - 40) * 8 / 85, w1 = (yy) => 39 + (yy - 40) * 8 / 85;
    line(x, Math.round(w0(y0)) + 4, y0, Math.round(w1(y1)), y1, WOOD.d, 2); line(x, Math.round(w1(y0)), y0, Math.round(w0(y1)) + 4, y1, WOOD.d, 2);
    R(x, Math.round(w0(y1)) + 2, y1, Math.round(w1(y1) - w0(y1)), 2, WOOD.m);
  }
  R(x, 4, 118, 48, 4, WOOD.dd);
  R(x, 6, 36, 44, 6, WOOD.m); R(x, 6, 36, 44, 1, WOOD.l); R(x, 6, 41, 44, 1, WOOD.dd);          // sàn gác
  for (let i = 0; i < 6; i++) R(x, 8 + i * 7, 31, 2, 6, WOOD.d);                                  // lan can
  R(x, 6, 30, 44, 2, WOOD.l); R(x, 6, 31, 44, 1, WOOD.d);
  R(x, 8, 12, 3, 19, WOOD.d); R(x, 45, 12, 3, 19, WOOD.d);
  for (let yy = 0; yy < 14; yy++) { const half = 6 + yy * 2; R(x, 28 - half, 3 + yy, half * 2, 1, yy < 3 ? '#c8402c' : yy > 11 ? '#5e1c14' : '#9a2e20'); }
  R(x, 27, 0, 2, 5, WOOD.d);
  R(x, 22, 20, 12, 10, '#241a14'); R(x, 23, 21, 10, 8, '#ffcc55'); R(x, 25, 22, 6, 5, '#fff2b0');  // đèn/đuốc trên gác
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// Cờ hiệu có ngọn lửa của Aric
export function makeBanner(kind = 'red') {
  const W = 30, H = 76, [c, x] = cv(W, H);
  const cl = kind === 'blue' ? { m: '#3f6fa6', d: '#2a4a74', l: '#6a9ad0' } : kind === 'green' ? { m: '#3f8a4a', d: '#2a5e32', l: '#68b070' } : { m: '#b8302a', d: '#7a1e18', l: '#e0634a' };
  R(x, 3, 3, 3, 72, WOOD.d); R(x, 3, 3, 1, 72, WOOD.m); R(x, 2, 72, 5, 3, WOOD.dd);
  blob(x, 4, 3, 2.4, { l: '#fff0a0', m: '#e8c34a', d: '#c8a028', dd: '#a8862e' });
  R(x, 5, 6, 3, 2, '#e8c34a');
  for (let yy = 0; yy < 44; yy++) {
    let w = 21, notch = 0; if (yy > 36) { notch = (yy - 36) ; }
    for (let xx = 0; xx < w; xx++) { if (yy > 36 && xx > 6 + notch * 0.0 && xx < 14 && yy - 36 > Math.abs(xx - 10) * 0.5 + 0) continue; P(x, 7 + xx, 7 + yy, xx < 4 ? cl.l : xx > 16 ? cl.d : cl.m); }
  }
  R(x, 7, 7, 21, 2, '#e8c34a'); R(x, 7, 7, 3, 36, '#e8c34a'); R(x, 25, 7, 3, 36, '#e8c34a');
  const flame = [[12, 16, 17], [13, 15, 18], [14, 14, 18], [15, 14, 19], [16, 13, 19], [17, 13, 20], [18, 12, 20], [19, 12, 20], [20, 12, 20], [21, 13, 19], [22, 14, 18], [23, 15, 17]];
  flame.forEach(([yy, a, b]) => R(x, 6 + a, 7 + yy + 4, b - a + 1, 1, '#f0a020'));
  flame.slice(4).forEach(([yy, a, b]) => R(x, 6 + a + 2, 7 + yy + 5, Math.max(1, b - a - 3), 1, '#fff2b0'));
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeWoodpile() {
  const W = 44, H = 28, [c, x] = cv(W, H), r = rng(14);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - (row > 1 ? 1 : 0); i++) {
    const px = 3 + i * 6 + (row % 2) * 3, py = 17 - row * 6;
    blob(x, px + 3, py + 3, 3.2, { l: '#d6a468', m: '#a9743f', d: '#6a4326', dd: '#3a2312' }, r);
    P(x, px + 3, py + 3, '#d6a468'); P(x, px + 2, py + 3, '#8a5c34');
  }
  R(x, 2, 23, 40, 2, '#3a2312');
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeNoticeBoard() {
  const W = 46, H = 54, [c, x] = cv(W, H), r = rng(33);
  R(x, 6, 26, 4, 28, WOOD.d); R(x, 36, 26, 4, 28, WOOD.d);
  R(x, 2, 6, 42, 28, WOOD.dd); R(x, 3, 7, 40, 26, WOOD.m); R(x, 3, 7, 40, 2, WOOD.l);
  const papers = [[6, 11, 10, 9, '#f2e8d0'], [19, 10, 9, 11, '#e8d49e'], [31, 12, 10, 8, '#f6f0dc'], [8, 22, 9, 8, '#e8d49e'], [22, 23, 14, 8, '#f2e8d0']];
  for (const [px, py, w, h, col] of papers) { R(x, px, py, w, h, col); R(x, px, py, w, 1, '#fff'); for (let yy = py + 3; yy < py + h - 1; yy += 2) R(x, px + 1, yy, w - 3, 1, '#6a5a3a'); P(x, px + (w >> 1), py, '#c0442e'); }
  R(x, 0, 4, 46, 3, WOOD.l); R(x, 0, 6, 46, 1, WOOD.d);
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// ================================================================ KHU ĐẤU TẬP
export function makeWeaponRack() {
  const W = 60, H = 46, [c, x] = cv(W, H);
  R(x, 4, 14, 4, 30, WOOD.d); R(x, 4, 14, 1, 30, WOOD.m); R(x, 52, 14, 4, 30, WOOD.d); R(x, 52, 14, 1, 30, WOOD.m);
  R(x, 2, 40, 56, 4, WOOD.dd); R(x, 2, 40, 56, 1, WOOD.d);
  R(x, 2, 12, 56, 3, WOOD.m); R(x, 2, 12, 56, 1, WOOD.l); R(x, 4, 26, 52, 2, WOOD.m);
  const sword = (px, len) => { R(x, px, 28 - len + 8, 3, len, '#cfd6dc'); R(x, px, 28 - len + 8, 1, len, '#f2f6f8'); R(x, px + 2, 28 - len + 8, 1, len, '#8a949c'); R(x, px - 2, 26, 7, 2, '#e8c34a'); R(x, px, 22, 3, 4, '#5a3a20'); P(x, px + 1, 21, '#e8c34a'); };
  sword(14, 20); sword(21, 22); sword(28, 20);
  const spear = (px) => { R(x, px, 6, 2, 36, '#8a5c34'); R(x, px, 6, 1, 36, '#c8935a'); R(x, px - 1, 1, 4, 6, '#cfd6dc'); P(x, px, 0, '#f2f6f8'); R(x, px + 2, 1, 1, 5, '#8a949c'); };
  spear(36); spear(41);
  blob(x, 50, 33, 7, { l: '#e0634a', m: '#b8302a', d: '#7a1e18', dd: '#4a1210' }); blob(x, 50, 33, 2.6, { l: '#fff0a0', m: '#e8c34a', d: '#c8a028', dd: '#a8862e' });
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeTarget() {
  const W = 42, H = 58, [c, x] = cv(W, H), cx = 21, cy = 20;
  line(x, 14, 34, 6, 55, WOOD.d, 3); line(x, 28, 34, 36, 55, WOOD.d, 3); line(x, 21, 34, 21, 56, WOOD.m, 3);
  R(x, 12, 38, 18, 2, WOOD.dd);
  for (let yy = -17; yy <= 17; yy++) for (let xx = -17; xx <= 17; xx++) {
    const d = Math.hypot(xx, yy); if (d > 17) continue;
    const lit = (xx * 0.6 + yy) / 17;
    let col = d > 15 ? '#8a6a3a' : d > 12 ? '#e8dcb8' : d > 9 ? '#c0442e' : d > 6 ? '#f0e4cc' : d > 3.4 ? '#c0442e' : '#f0c43a';
    if (lit > 0.5 && d > 12) col = '#c8b88c';
    P(x, cx + xx, cy + yy, col);
  }
  for (const [ax, ay, bx, by] of [[cx + 3, cy - 2, cx + 13, cy - 11], [cx - 6, cy + 4, cx - 15, cy + 12]]) { line(x, ax, ay, bx, by, '#6a4326', 1); P(x, bx, by, '#e8e4dc'); P(x, bx + 1, by - 1, '#c0442e'); P(x, bx - 1, by + 1, '#e8e4dc'); }
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeArmorStand() {
  const W = 34, H = 56, [c, x] = cv(W, H);
  R(x, 16, 36, 3, 16, WOOD.d); R(x, 6, 50, 22, 4, WOOD.dd); R(x, 6, 50, 22, 1, WOOD.d);
  const st = { l: '#e2e8ee', m: '#aab2bb', d: '#7a828c', dd: '#4e555e' };
  R(x, 9, 18, 16, 18, st.m); R(x, 9, 18, 4, 18, st.l); R(x, 21, 18, 4, 18, st.d); R(x, 9, 34, 16, 2, st.dd);
  R(x, 15, 20, 4, 14, st.l); for (let i = 0; i < 3; i++) R(x, 11 + i * 0, 24 + i * 4, 12, 1, st.d);
  R(x, 3, 15, 8, 8, st.m); R(x, 3, 15, 8, 2, st.l); R(x, 23, 15, 8, 8, st.d); R(x, 23, 15, 8, 2, st.m);
  R(x, 9, 32, 16, 3, '#6a4326'); R(x, 15, 32, 4, 3, '#e8c34a');
  R(x, 11, 4, 12, 11, st.m); R(x, 11, 4, 3, 11, st.l); R(x, 20, 4, 3, 11, st.d); R(x, 12, 9, 10, 2, '#241a14'); R(x, 15, 4, 4, 6, st.l);
  R(x, 15, 0, 4, 5, '#b8302a'); R(x, 16, 0, 2, 5, '#e0634a');
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// Khán đài gỗ ba bậc
export function makeStands() {
  const W = 92, H = 56, [c, x] = cv(W, H), r = rng(44);
  for (let i = 0; i < 3; i++) {
    const y = 14 + i * 12, w = 84 - i * 0, x0 = 4;
    R(x, x0, y, w, 12, WOOD.m); R(x, x0, y, w, 2, WOOD.l); R(x, x0, y + 9, w, 3, WOOD.d);
    for (let k = 0; k < 10; k++) R(x, x0 + k * 9, y + 2, 1, 7, WOOD.d);
  }
  for (const px of [4, 40, 82]) R(x, px, 14, 6, 40, WOOD.d);
  R(x, 2, 2, 88, 4, '#9a2e20'); R(x, 2, 2, 88, 1, '#e06a4c'); for (let k = 0; k < 11; k++) R(x, 2 + k * 8, 6, 5, 3, k % 2 ? '#f2e8d0' : '#c8402c');
  for (const px of [6, 82]) R(x, px, 6, 3, 10, WOOD.dd);
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// Hàng rào theo trục z (nhìn nghiêng): một cột + hai thanh ngang vươn lên phía xa
export function makeFenceSide() {
  const W = 12, H = 38, [c, x] = cv(W, H);
  R(x, 4, 14, 4, 22, WOOD.m); R(x, 4, 14, 1, 22, WOOD.l); R(x, 7, 14, 1, 22, WOOD.d); R(x, 4, 13, 4, 1, '#d6a468');
  R(x, 5, 20, 2, 14, WOOD.m); R(x, 5, 6, 2, 14, WOOD.d);
  R(x, 5, 27, 2, 8, WOOD.m);
  return tex(c);
}

// ================================================================ NÔNG TRẠI
export function makeBarn() {
  const W = 132, H = 104, [c, x] = cv(W, H), r = rng(55);
  const wall = { l: '#c8503a', m: '#a83a2a', d: '#7a261c' }, roof = { l: '#8a8f98', m: '#6a6f78', d: '#464b54' };
  R(x, 10, 56, 112, 44, wall.m); R(x, 10, 56, 8, 44, wall.l); R(x, 114, 56, 8, 44, wall.d);
  for (let xx = 12; xx < 120; xx += 5) R(x, xx, 56, 1, 44, wall.d);
  R(x, 8, 94, 116, 8, '#8a9096'); R(x, 8, 94, 116, 2, '#bcc3c8'); R(x, 8, 100, 116, 2, '#6a7078');
  // cổng đôi + chữ X trắng
  R(x, 44, 66, 44, 30, '#f2e8d0'); R(x, 46, 68, 40, 26, wall.m); R(x, 65, 68, 2, 26, '#f2e8d0');
  for (const x0 of [46, 67]) { line(x, x0, 68, x0 + 18, 93, '#f2e8d0', 2); line(x, x0 + 18, 68, x0, 93, '#f2e8d0', 2); }
  // gác xép + cửa sổ rơm
  R(x, 52, 38, 28, 16, '#f2e8d0'); R(x, 54, 40, 24, 12, '#2a1e16'); for (let k = 0; k < 8; k++) R(x, 55 + k * 3, 46 + ((k * 5) % 5), 3, 1, '#e8cc62'); R(x, 54, 40, 24, 3, '#d9b84e');
  line(x, 66, 28, 66, 38, '#6a4326', 2);
  // mái gambrel hai dốc
  const prof = [[0, 24], [4, 30], [10, 36], [18, 44], [28, 54], [34, 60]];
  for (let yy = 4; yy < 56; yy++) {
    const t = yy - 4; let half = 24; for (let i = 0; i < prof.length - 1; i++) if (t >= prof[i][0] && t <= prof[i + 1][0]) half = prof[i][1] + ((t - prof[i][0]) / (prof[i + 1][0] - prof[i][0])) * (prof[i + 1][1] - prof[i][1]);
    if (t > 34) half = 62 + (t - 34) * 0.4;
    half = Math.min(64, Math.round(half));   // mái không tràn ra ngoài khung ảnh
    for (let xx = 66 - half; xx <= 66 + half; xx++) { const u = (xx - (66 - half)) / Math.max(1, 2 * half); let col = u < 0.3 ? roof.l : u > 0.72 ? roof.d : roof.m; if ((yy + (xx >> 2)) % 5 === 0) col = u < 0.5 ? roof.m : roof.d; if (yy > 52) col = '#2e323a'; P(x, xx, yy, col); }
  }
  R(x, 63, 2, 6, 4, '#464b54'); R(x, 65, 0, 2, 4, '#8a8f98');
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeSilo() {
  const W = 48, H = 116, [c, x] = cv(W, H), r = rng(66);
  for (let yy = 14; yy < 112; yy++) for (let xx = 6; xx < 42; xx++) { const u = (xx - 6) / 35; let col = u < 0.25 ? '#e2e8ee' : u > 0.7 ? '#8e98a4' : '#bcc6d0'; if (u > 0.88) col = '#6a7480'; if ((yy - 14) % 16 === 0) col = u < 0.5 ? '#8e98a4' : '#5a6470'; if (r() < 0.015) col = '#8e98a4'; P(x, xx, yy, col); }
  for (let yy = 0; yy < 18; yy++) { const half = Math.round(Math.sqrt(Math.max(0, 1 - ((yy - 17) / 17) ** 2)) * 20); for (let xx = 24 - half; xx <= 24 + half; xx++) { const u = (xx - (24 - half)) / Math.max(1, 2 * half); P(x, xx, yy, u < 0.3 ? '#d86a50' : u > 0.7 ? '#8e2e20' : '#b8452f'); } }
  R(x, 22, 0, 4, 4, '#6a6f78');
  R(x, 17, 90, 14, 22, '#5a3a20'); R(x, 18, 91, 12, 21, '#8a5c34'); R(x, 23, 91, 2, 21, '#5a3a20');
  for (let yy = 22; yy < 110; yy += 5) { R(x, 35, yy, 6, 1, '#6a4326'); } R(x, 35, 22, 1, 88, '#6a4326'); R(x, 40, 22, 1, 88, '#6a4326');
  R(x, 4, 110, 40, 4, '#8a9096'); R(x, 4, 110, 40, 1, '#bcc3c8');
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeCoop() {
  const W = 72, H = 64, [c, x] = cv(W, H), r = rng(9);
  for (const px of [8, 52]) R(x, px, 48, 4, 14, WOOD.dd);                       // chân cao
  R(x, 6, 24, 52, 26, WOOD.m); R(x, 6, 24, 52, 2, WOOD.l); for (let xx = 8; xx < 58; xx += 5) R(x, xx, 26, 1, 24, WOOD.d);
  R(x, 6, 48, 52, 3, WOOD.d);
  R(x, 38, 30, 14, 20, '#2a1e16'); R(x, 39, 31, 12, 19, '#5a3a20');           // cửa
  R(x, 12, 32, 12, 10, '#2a1e16'); R(x, 13, 33, 10, 8, '#ffd98a'); R(x, 18, 33, 1, 8, WOOD.d); R(x, 13, 37, 10, 1, WOOD.d);
  R(x, 56, 34, 10, 10, WOOD.d); R(x, 57, 35, 8, 8, WOOD.m); R(x, 58, 38, 6, 5, '#2a1e16'); R(x, 60, 36, 3, 2, '#e8cc62');   // hộp đẻ trứng
  for (let k = 0; k < 6; k++) R(x, 42 + k * 4, 50 + k * 2, 3, 2, WOOD.l);       // dốc lên chuồng
  line(x, 40, 50, 58, 62, WOOD.d, 2);
  for (let yy = 0; yy < 24; yy++) { const half = 8 + yy * 1.0; for (let xx = Math.round(32 - half); xx <= Math.round(32 + half); xx++) { const u = (xx - (32 - half)) / (2 * half); let col = u < 0.3 ? '#d86a50' : u > 0.72 ? '#8e2e20' : '#b8452f'; if ((yy + (xx >> 1)) % 4 === 0) col = u < 0.5 ? '#b8452f' : '#7e2a1e'; P(x, xx, 1 + yy, yy > 21 ? '#5e1c14' : col); } }
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeCorn() {
  const W = 28, H = 52, [c, x] = cv(W, H), r = rng(2);
  R(x, 13, 10, 3, 42, '#5f9a3a'); R(x, 13, 10, 1, 42, '#8cc050');
  const leaf = (y0, dir, len) => { for (let i = 0; i < len; i++) { const px = 14 + dir * i, py = y0 + Math.round(i * 0.55 - (i > len * 0.6 ? (i - len * 0.6) * 0.9 : 0)); R(x, px, py, 2, 2, i % 3 ? '#74b03e' : '#9ccd3e'); P(x, px, py + 2, '#3f7a2a'); } };
  leaf(34, -1, 11); leaf(30, 1, 11); leaf(24, -1, 10); leaf(20, 1, 10); leaf(14, -1, 8); leaf(12, 1, 8);
  R(x, 15, 24, 5, 12, '#e8cc62'); R(x, 15, 24, 2, 12, '#f6e08a'); R(x, 19, 24, 1, 12, '#b89a30'); R(x, 14, 28, 2, 9, '#7fb04a'); R(x, 19, 30, 2, 8, '#5f9a3a');
  for (let k = 0; k < 3; k++) R(x, 17, 21 + k, 1, 2, '#c8a46a');             // râu ngô
  R(x, 12, 2, 5, 9, '#74b03e'); R(x, 13, 0, 3, 3, '#e8d49e'); for (let k = 0; k < 4; k++) P(x, 11 + k * 2, 3 + (k % 2), '#c8a46a');
  return tex(c);
}

export function makeCabbage() {
  const W = 22, H = 18, [c, x] = cv(W, H), r = rng(7);
  blob(x, 11, 10, 7.5, { l: '#d2ecb0', m: '#8cc060', d: '#5a9a44', dd: '#3a6a30' }, r);
  for (let i = 0; i < 3; i++) line(x, 11, 14, 5 + i * 6, 6, '#e8f6cc', 1);
  R(x, 3, 14, 4, 3, '#5a9a44'); R(x, 15, 14, 4, 3, '#4a8a3a'); R(x, 6, 16, 10, 1, '#3a6a30');
  outline(x, 0, 0, W, H, '#1f3a20');
  return tex(c);
}

export function makeTomato() {
  const W = 24, H = 34, [c, x] = cv(W, H), r = rng(8);
  R(x, 11, 2, 2, 30, '#8a5c34'); R(x, 11, 2, 1, 30, '#c8935a');
  for (const [lx, ly] of [[6, 24], [14, 20], [5, 14], [15, 10], [8, 5]]) { R(x, lx, ly, 6, 3, '#4f8f38'); R(x, lx, ly, 6, 1, '#7ec050'); P(x, lx + 3, ly + 3, '#3a6a30'); }
  for (const [tx, ty] of [[6, 27], [15, 23], [4, 17], [16, 13]]) { blob(x, tx + 2, ty + 2, 2.6, { l: '#ff8a6a', m: '#e0392a', d: '#a8261c', dd: '#701810' }); P(x, tx + 2, ty - 1, '#4f8f38'); }
  R(x, 7, 31, 10, 2, '#3a2a1a');
  return tex(c);
}

export function makeRice() {
  const W = 22, H = 26, [c, x] = cv(W, H);
  for (const [bx, h, d] of [[6, 18, -1], [10, 22, 0], [14, 19, 1], [8, 14, -1], [12, 16, 1]]) {
    for (let i = 0; i < h; i++) { const px = bx + Math.round(d * (i * i) / 70), py = 24 - i; P(x, px, py, i > h - 5 ? '#d9c84a' : i % 4 === 0 ? '#9ccd3e' : '#5fa83a'); P(x, px + 1, py, i > h - 5 ? '#b8a82e' : '#3f8a34'); }
  }
  R(x, 5, 24, 12, 1, '#2a6a62');
  return tex(c);
}

export function makeFruitTree(fruit = 'apple') {
  const W = 60, H = 80, [c, x] = cv(W, H), r = rng(fruit.length * 17);
  const pal = { l: '#b8e060', m: '#6fb04a', d: '#3f8a3a', dd: '#2a5e2e' };
  for (let yy = 52; yy < 78; yy++) { const t = (yy - 52) / 26, w = 7 + Math.round(t * t * 6); for (let xx = 30 - (w >> 1); xx < 30 + (w >> 1) + 1; xx++) { const u = (xx - (30 - w / 2)) / w; P(x, xx, yy, u < 0.3 ? '#9a6e3e' : u > 0.7 ? '#4a2f1a' : '#70492a'); } }
  line(x, 30, 62, 20, 52, '#5e3d22', 3); line(x, 30, 60, 41, 51, '#5e3d22', 3);
  for (const [bx, by, br] of [[30, 40, 15], [16, 34, 12], [44, 34, 12], [30, 24, 15], [20, 18, 9], [41, 18, 9]]) blob(x, bx, by, br, pal, r);
  const col = fruit === 'orange' ? ['#ffb040', '#e87a18', '#a8500c'] : ['#ff7a6a', '#d8302a', '#8a1c18'];
  for (let i = 0; i < 16; i++) { const px = 10 + ((r() * 40) | 0), py = 10 + ((r() * 40) | 0); if (Math.hypot(px - 30, py - 30) > 24) continue; R(x, px, py, 3, 3, col[1]); P(x, px, py, col[0]); P(x, px + 2, py + 2, col[2]); }
  R(x, 24, 76, 12, 2, 'rgba(0,0,0,0)');
  outline(x, 0, 0, W, H, '#1c3a20');
  return tex(c);
}

export function makeBeehive() {
  const W = 26, H = 34, [c, x] = cv(W, H), r = rng(12);
  R(x, 4, 28, 3, 6, WOOD.d); R(x, 19, 28, 3, 6, WOOD.d); R(x, 3, 26, 20, 3, WOOD.m); R(x, 3, 26, 20, 1, WOOD.l);
  for (let i = 0; i < 4; i++) { const yy = 6 + i * 5, half = 6 + (i < 3 ? i * 2 : 6); R(x, 13 - half, yy, half * 2, 5, i % 2 ? '#d9b84e' : '#e8cc62'); R(x, 13 - half, yy, half * 2, 1, '#f6e08a'); R(x, 13 - half, yy + 4, half * 2, 1, '#a8862e'); }
  blob(x, 13, 6, 5, { l: '#f6e08a', m: '#e8cc62', d: '#c8a028', dd: '#a8862e' }, r);
  R(x, 10, 22, 6, 3, '#2a1e16');
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeTrough() {
  const W = 42, H = 22, [c, x] = cv(W, H);
  R(x, 4, 8, 34, 10, WOOD.m); R(x, 4, 8, 34, 2, WOOD.l); R(x, 4, 16, 34, 2, WOOD.d);
  R(x, 6, 9, 30, 4, '#3d88a8'); R(x, 8, 9, 12, 1, '#8ad0e8'); R(x, 6, 9, 30, 1, '#2a6a88');
  R(x, 5, 18, 4, 3, WOOD.dd); R(x, 33, 18, 4, 3, WOOD.dd);
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

export function makeWheelbarrow() {
  const W = 40, H = 26, [c, x] = cv(W, H);
  R(x, 6, 7, 22, 9, WOOD.m); R(x, 6, 7, 22, 2, WOOD.l); R(x, 6, 14, 22, 2, WOOD.d); for (let k = 0; k < 5; k++) R(x, 8 + k * 4, 9, 1, 6, WOOD.d);
  for (let k = 0; k < 6; k++) R(x, 8 + k * 3, 4 + (k % 2), 3, 4, k % 2 ? '#e0a040' : '#e8c060');
  line(x, 26, 12, 38, 8, WOOD.d, 2); line(x, 8, 14, 2, 22, WOOD.d, 2);
  blob(x, 28, 19, 5, { l: '#a9743f', m: '#7a4b28', d: '#4a2f1a', dd: '#2a1a10' }); R(x, 27, 18, 3, 3, '#c8935a');
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}

// Giàn/lều che gà ở sân gà: máng ăn nhỏ
export function makeFeeder() {
  const W = 26, H = 18, [c, x] = cv(W, H), r = rng(4);
  R(x, 3, 9, 20, 6, WOOD.m); R(x, 3, 9, 20, 1, WOOD.l); R(x, 3, 14, 20, 1, WOOD.d);
  for (let i = 0; i < 12; i++) P(x, 5 + ((r() * 16) | 0), 8, '#e8cc62');
  R(x, 4, 15, 3, 2, WOOD.dd); R(x, 19, 15, 3, 2, WOOD.dd);
  outline(x, 0, 0, W, H, '#1a1220');
  return tex(c);
}
