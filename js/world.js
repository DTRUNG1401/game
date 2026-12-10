/* Tạo bản đồ làng bằng code (cố định, không ngẫu nhiên giữa các lần chạy).
 * Sau này có thể thay bằng file Tiled (.json) mà không phải đổi phần còn lại. */
(function (G) {
  'use strict';

  const { T } = G;
  const MAP_W = 40, MAP_H = 30;

  // Vị trí đặc biệt (toạ độ ô)
  const SPAWN = [20, 17];                 // giữa hai ô đường phía nam quảng trường
  const NPC = [21, 13];
  const SIGNS = [[18, 10], [24, 19]];
  const GEMS = [[13, 10], [35, 4], [24, 21], [5, 24], [36, 11], [23, 26]];
  const DOORS = [[8, 7], [31, 8]];

  function buildMap() {
    const r = G.rng(20260101);
    const grid = (v) => Array.from({ length: MAP_H }, () => Array(MAP_W).fill(v));
    const ground = grid(T.GRASS);
    const objects = grid(-1);
    const keep = grid(false);   // true = không đặt cây/bụi (đường, nhà...)
    const house = grid(false);  // true = không đục xuyên khi mở lối
    const inside = (x, y) => x >= 2 && y >= 2 && x < MAP_W - 2 && y < MAP_H - 2;

    // 1. Nền cỏ, chấm hoa rải rác
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const v = r();
        ground[y][x] = v < 0.16 ? T.GRASS2 : v < 0.21 ? T.FLOWERS : T.GRASS;
      }
    }

    // 2. Đường đất: trục dọc x=19..20, trục ngang y=14..15
    for (let y = 2; y < MAP_H - 2; y++) for (const x of [19, 20]) { ground[y][x] = T.PATH; keep[y][x] = true; }
    for (let x = 2; x < MAP_W - 2; x++) for (const y of [14, 15]) { ground[y][x] = T.PATH; keep[y][x] = true; }

    // 3. Quảng trường lát đá
    for (let y = 12; y <= 16; y++) for (let x = 17; x <= 22; x++) { ground[y][x] = T.COBBLE; keep[y][x] = true; }

    // 4. Nhà (mái 2 hàng + tường 1 hàng, cửa ở giữa)
    function placeHouse(x0, y0, doorX) {
      for (let dx = 0; dx < 5; dx++) {
        objects[y0][x0 + dx] = T.ROOF;
        objects[y0 + 1][x0 + dx] = T.ROOF;
        objects[y0 + 2][x0 + dx] = [T.WALL, T.WINDOW, T.DOOR, T.WINDOW, T.WALL][dx];
      }
      for (let y = y0 - 1; y <= y0 + 3; y++) {
        for (let x = x0 - 1; x <= x0 + 5; x++) { keep[y][x] = true; if (y <= y0 + 2 && x >= x0 && x < x0 + 5) house[y][x] = true; }
      }
      // lối nhỏ từ cửa xuống đường ngang
      for (let y = y0 + 3; y <= 13; y++) { ground[y][doorX] = T.PATH; keep[y][doorX] = true; }
    }
    placeHouse(6, 5, 8);    // cửa tại (8,7)
    placeHouse(29, 6, 31);  // cửa tại (31,8)

    // 5. Vườn có hàng rào (chừa cổng ở giữa cạnh dưới)
    for (let y = 9; y <= 12; y++) {
      for (let x = 11; x <= 15; x++) {
        keep[y][x] = true;
        const edge = x === 11 || x === 15 || y === 9 || y === 12;
        if (edge) { if (!(y === 12 && x === 13)) objects[y][x] = T.FENCE; }
        else ground[y][x] = T.FLOWERS;
      }
    }

    // 6. Ao nước + viền cát
    const cx = 30, cy = 22, rx = 5.5, ry = 3.5;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 1) { ground[y][x] = T.WATER; keep[y][x] = true; }
      }
    }
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (ground[y][x] === T.WATER) continue;
        let near = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy, xx = x + dx;
          if (yy >= 0 && xx >= 0 && yy < MAP_H && xx < MAP_W && ground[yy][xx] === T.WATER) near = true;
        }
        if (near) { ground[y][x] = T.SAND; keep[y][x] = true; }
      }
    }

    // 7. Cây, bụi, đá: viền rừng dày + rải rác bên trong
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (!inside(x, y)) { objects[y][x] = T.TREE; continue; }
        if (keep[y][x] || objects[y][x] !== -1) continue;
        let pTree = 0.05;
        if (y <= 4 && x >= 23) pTree = 0.4;            // rừng đông bắc
        if (x <= 12 && y >= 19) pTree = 0.3;            // rừng tây nam
        if (x >= 22 && y >= 26) pTree = 0.2;
        const v = r();
        if (v < pTree) objects[y][x] = T.TREE;
        else if (v < pTree + 0.03) objects[y][x] = T.BUSH;
        else if (v < pTree + 0.045) objects[y][x] = T.ROCK;
      }
    }

    // 8. Dọn quanh các điểm quan trọng (người chơi, NPC, biển, ngọc)
    const points = [SPAWN, NPC, ...SIGNS, ...GEMS];
    for (const [px, py] of points) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = px + dx, y = py + dy;
        if (inside(x, y) && !house[y][x] && objects[y][x] !== T.FENCE) objects[y][x] = -1;
      }
    }

    const solid = (x, y) =>
      !(x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) ||
      objects[y][x] !== -1 || ground[y][x] === T.WATER || ground[y][x] === T.WATER2;

    function reachable() {
      const seen = grid(false);
      const q = [[SPAWN[0], SPAWN[1]]];
      seen[SPAWN[1]][SPAWN[0]] = true;
      for (let i = 0; i < q.length; i++) {
        const [x, y] = q[i];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (!solid(nx, ny) && !seen[ny][nx]) { seen[ny][nx] = true; q.push([nx, ny]); }
        }
      }
      return seen;
    }

    // 9. Nếu ngọc nào bị rừng chặn kín, mở một lối chữ L về đường chính
    function carve(x0, y0, x1, y1) {
      const clear = (x, y) => { if (inside(x, y) && !house[y][x]) objects[y][x] = -1; };
      let x = x0, y = y0;
      clear(x, y);
      while (x !== x1) { x += Math.sign(x1 - x); clear(x, y); }
      while (y !== y1) { y += Math.sign(y1 - y); clear(x, y); }
    }
    for (const [gx, gy] of GEMS) {
      if (!reachable()[gy][gx]) carve(gx, gy, gx, 14);
      if (!reachable()[gy][gx]) carve(gx, gy, 20, gy);
    }

    return { ground, objects, MAP_W, MAP_H, solid, reachable };
  }

  G.world = { MAP_W, MAP_H, SPAWN, NPC, SIGNS, GEMS, DOORS, buildMap };
})(window.G = window.G || {});
