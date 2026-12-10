/* Toàn bộ pixel art được vẽ bằng code lúc khởi động, không cần file ảnh.
 * Mỗi ô (tile) là 16x16 px. Nhân vật cũng 16x16 px. */
(function (G) {
  'use strict';

  const TILE = 16;

  // ---- Chỉ số ô trong tileset -------------------------------------------
  const T = {
    GRASS: 0, GRASS2: 1, FLOWERS: 2, PATH: 3, WATER: 4, WATER2: 5, SAND: 6, COBBLE: 7,
    TREE: 8, BUSH: 9, ROCK: 10, ROOF: 11, WALL: 12, WINDOW: 13, DOOR: 14, FENCE: 15,
  };
  // Những ô chặn đường (nằm trên lớp "objects" hoặc là nước).
  const SOLID = [T.WATER, T.WATER2, T.TREE, T.BUSH, T.ROCK, T.ROOF, T.WALL, T.WINDOW, T.DOOR, T.FENCE];
  const TILE_COUNT = 16;

  // ---- Tiện ích vẽ -------------------------------------------------------
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function canvas(w, h, willRead) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: !!willRead });
    ctx.imageSmoothingEnabled = false;
    return [c, ctx];
  }
  const px = (c, x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

  // Bảng màu
  const C = {
    grass: '#5aa84a', grassD: '#488f3e', grassL: '#74c25a',
    dirt: '#c9a46a', dirtD: '#b08a52', dirtL: '#dcc08c',
    sand: '#e6d194', sandD: '#cdb676',
    water: '#3f82d4', waterD: '#2f66b4', waterL: '#7cb8f2',
    cobble: '#9ca2a8', cobbleD: '#7b8187', cobbleL: '#bcc1c6',
    leaf: '#2f7d3a', leafD: '#1f5a2b', leafL: '#58b150', trunk: '#7a4a24', trunkD: '#54301a',
    roof: '#b8453a', roofD: '#8c3028', roofL: '#d6685c',
    wall: '#eadcb4', wallD: '#c9b98c', wallDD: '#a89a70',
    glass: '#86c8ee', glassD: '#4f95c4', wood: '#7a4a24', woodD: '#54301a',
    fence: '#b4844a', fenceD: '#7e5a2e',
    rock: '#8a8f96', rockD: '#62676e', rockL: '#b3b8be',
    bush: '#3d9a49', bushD: '#277036', bushL: '#66c05c',
    outline: '#1b1b2f',
  };

  // ---- Các hàm vẽ từng loại ô -------------------------------------------
  function drawGrass(c, seed, tufts) {
    rect(c, 0, 0, 16, 16, C.grass);
    const r = rng(seed);
    for (let i = 0; i < 10; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, C.grassD);
    for (let i = 0; i < 6; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, C.grassL);
    if (tufts) {
      for (let i = 0; i < 3; i++) {
        const x = 2 + ((r() * 11) | 0), y = 3 + ((r() * 10) | 0);
        px(c, x, y, C.grassD); px(c, x - 1, y - 1, C.grassD); px(c, x + 1, y - 1, C.grassD);
      }
    }
  }
  function drawFlowers(c) {
    drawGrass(c, 11, false);
    const spots = [[3, 4, '#f4d03f'], [10, 3, '#f06c86'], [6, 10, '#ffffff'], [12, 11, '#f4d03f']];
    for (const [x, y, col] of spots) {
      px(c, x, y, '#fff3b0');
      px(c, x - 1, y, col); px(c, x + 1, y, col); px(c, x, y - 1, col); px(c, x, y + 1, col);
    }
  }
  function drawPath(c) {
    rect(c, 0, 0, 16, 16, C.dirt);
    const r = rng(77);
    for (let i = 0; i < 12; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, C.dirtD);
    for (let i = 0; i < 8; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, C.dirtL);
    for (let i = 0; i < 3; i++) {
      const x = (r() * 14) | 0, y = (r() * 14) | 0;
      rect(c, x, y, 2, 1, C.dirtD);
    }
  }
  function drawWater(c, frame) {
    rect(c, 0, 0, 16, 16, C.water);
    const marks = frame === 0
      ? [[2, 3], [9, 2], [5, 9], [11, 12]]
      : [[5, 4], [12, 3], [1, 10], [8, 13]];
    for (const [x, y] of marks) {
      rect(c, x, y, 3, 1, C.waterL);
      px(c, x + 3, y + 1, C.waterD);
    }
    for (let i = 0; i < 4; i++) px(c, (i * 5 + frame * 3) % 16, (i * 7 + 4) % 16, C.waterD);
  }
  function drawSand(c) {
    rect(c, 0, 0, 16, 16, C.sand);
    const r = rng(5);
    for (let i = 0; i < 12; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, C.sandD);
  }
  function drawCobble(c) {
    rect(c, 0, 0, 16, 16, C.cobbleD);
    // Các viên đá xếp so le
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 4 : 0;
      for (let x = -4 + off; x < 16; x += 8) {
        rect(c, x + 1, row * 4 + 1, 6, 3, C.cobble);
        rect(c, x + 1, row * 4 + 1, 6, 1, C.cobbleL);
      }
    }
  }
  function shadow(c, cx, cy, rx) {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(cx - rx, cy, rx * 2, 1);
    c.fillRect(cx - rx + 1, cy - 1, rx * 2 - 2, 1);
    c.fillRect(cx - rx + 1, cy + 1, rx * 2 - 2, 1);
  }
  function blob(c, cx, cy, rad, mid, dark, light, seed) {
    const r = rng(seed);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > rad) continue;
        let col = mid;
        const lit = dx + dy;
        if (lit > rad * 0.35) col = dark;
        else if (lit < -rad * 0.55) col = light;
        if (d > rad - 1.1) col = (lit > 0) ? dark : mid; // viền
        px(c, x, y, col);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = r() * Math.PI * 2, d = r() * rad * 0.7;
      px(c, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), light);
    }
  }
  function drawTree(c) {
    shadow(c, 8, 14, 5);
    rect(c, 7, 10, 3, 5, C.trunk);
    rect(c, 9, 10, 1, 5, C.trunkD);
    px(c, 6, 14, C.trunkD); px(c, 10, 14, C.trunkD);
    blob(c, 8, 6.5, 7, C.leaf, C.leafD, C.leafL, 3);
  }
  function drawBush(c) {
    shadow(c, 8, 13, 6);
    blob(c, 8, 9, 5.5, C.bush, C.bushD, C.bushL, 9);
    px(c, 6, 8, '#e8546a'); px(c, 10, 10, '#e8546a'); px(c, 8, 6, '#e8546a');
  }
  function drawRock(c) {
    shadow(c, 8, 13, 6);
    blob(c, 8, 9, 5.5, C.rock, C.rockD, C.rockL, 21);
  }
  function drawRoof(c) {
    rect(c, 0, 0, 16, 16, C.roof);
    for (let row = 0; row < 4; row++) {
      const y = row * 4 + 3;
      rect(c, 0, y, 16, 1, C.roofD);
      const off = row % 2 ? 4 : 0;
      for (let x = off; x < 16; x += 8) rect(c, x, y - 3, 1, 3, C.roofD);
      rect(c, 0, y - 3, 16, 1, C.roofL);
    }
  }
  function drawWall(c) {
    rect(c, 0, 0, 16, 16, C.wall);
    for (let x = 3; x < 16; x += 5) rect(c, x, 0, 1, 16, C.wallD);
    rect(c, 0, 14, 16, 2, C.wallDD);
    rect(c, 0, 0, 16, 1, C.wallDD); // bóng mái hiên
  }
  function drawWindow(c) {
    drawWall(c);
    rect(c, 3, 3, 10, 9, C.woodD);
    rect(c, 4, 4, 8, 7, C.glass);
    rect(c, 4, 4, 8, 2, '#b8e2f6');
    rect(c, 7, 4, 2, 7, C.woodD);
    rect(c, 4, 7, 8, 1, C.woodD);
    rect(c, 2, 12, 12, 2, C.wood);
  }
  function drawDoor(c) {
    drawWall(c);
    rect(c, 3, 2, 10, 14, C.woodD);
    rect(c, 4, 3, 8, 13, C.wood);
    rect(c, 7, 3, 1, 13, C.woodD);
    rect(c, 4, 8, 8, 1, C.woodD);
    px(c, 10, 10, '#f4d03f'); px(c, 10, 11, '#c9a227');
  }
  function drawFence(c) {
    rect(c, 0, 6, 16, 2, C.fence);
    rect(c, 0, 7, 16, 1, C.fenceD);
    rect(c, 0, 10, 16, 2, C.fence);
    rect(c, 0, 11, 16, 1, C.fenceD);
    for (const x of [1, 13]) {
      rect(c, x, 3, 2, 11, C.fence);
      rect(c, x + 1, 3, 1, 11, C.fenceD);
      px(c, x, 3, '#d9a86a');
    }
    shadow(c, 8, 15, 7);
  }

  // ---- Nhân vật ----------------------------------------------------------
  // 16x16, '.' là trong suốt. Viền đen được thêm tự động.
  const HERO = {
    down: [
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhssssshh...', '....sesssses....', '....ssssssss....', '.....ssssss.....',
        '...TttttttttT...', '...sttttttttts..', '...sBBBBBBBBs...', '....tttttttt....',
        '....pppppppp....', '....ppp..ppp....', '....bbb..bbb....', '................',
      ],
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhssssshh...', '....sesssses....', '....ssssssss....', '.....ssssss.....',
        '...TttttttttT...', '...sttttttttts..', '...sBBBBBBBBs...', '....tttttttt....',
        '....pppppppp....', '....bbb..ppp....', '.........bbb....', '................',
      ],
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhssssshh...', '....sesssses....', '....ssssssss....', '.....ssssss.....',
        '...TttttttttT...', '...sttttttttts..', '...sBBBBBBBBs...', '....tttttttt....',
        '....pppppppp....', '....ppp..bbb....', '....bbb.........', '................',
      ],
    ],
    up: [
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhHHHHhh....', '....hhhhhhhh....', '....hhhhhhhh....', '.....ssssss.....',
        '...TttttttttT...', '...sttttttttts..', '...sBBBBBBBBs...', '....tttttttt....',
        '....pppppppp....', '....ppp..ppp....', '....bbb..bbb....', '................',
      ],
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhHHHHhh....', '....hhhhhhhh....', '....hhhhhhhh....', '.....ssssss.....',
        '...TttttttttT...', '...sttttttttts..', '...sBBBBBBBBs...', '....tttttttt....',
        '....pppppppp....', '....bbb..ppp....', '.........bbb....', '................',
      ],
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhHHHHhh....', '....hhhhhhhh....', '....hhhhhhhh....', '.....ssssss.....',
        '...TttttttttT...', '...sttttttttts..', '...sBBBBBBBBs...', '....tttttttt....',
        '....pppppppp....', '....ppp..bbb....', '....bbb.........', '................',
      ],
    ],
    left: [
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhhHHHhh....', '....sesshhhh....', '....ssssshhh....', '.....sssss......',
        '.....TttttT.....', '.....ttttts.....', '.....BBBBBB.....', '.....tttttt.....',
        '.....pppppp.....', '......pppp......', '......bbbb......', '................',
      ],
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhhHHHhh....', '....sesshhhh....', '....ssssshhh....', '.....sssss......',
        '.....TttttT.....', '.....ttttts.....', '.....BBBBBB.....', '.....tttttt.....',
        '.....pppppp.....', '.....pp...pp....', '....bbb...bb....', '................',
      ],
      [
        '................', '.....hhhhhh.....', '....hHHHHHHh....', '....hHHHHHHh....',
        '....hhhHHHhh....', '....sesshhhh....', '....ssssshhh....', '.....sssss......',
        '.....TttttT.....', '.....ttttts.....', '.....BBBBBB.....', '.....tttttt.....',
        '.....pppppp.....', '....pp...pp.....', '...bb...bbb.....', '................',
      ],
    ],
  };

  const PALETTES = {
    hero: { h: '#6b3e1f', H: '#8a5a2b', s: '#f2c9a0', e: '#1b1b2f', t: '#3f9b4a', T: '#2a6e35', B: '#c99a3a', p: '#3a4a8c', b: '#5a3b22' },
    elder: { h: '#e8e8f0', H: '#ffffff', s: '#f2c9a0', e: '#1b1b2f', t: '#7d4fb3', T: '#58348a', B: '#f4d03f', p: '#58348a', b: '#3a2a22' },
  };

  function drawSprite(ctx, rows, pal, ox, oy) {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = rows[y][x];
        if (ch !== '.') px(ctx, ox + x, oy + y, pal[ch]);
      }
    }
    // Viền: ô trong suốt kề ô có màu -> tô màu viền
    const img = ctx.getImageData(ox, oy, 16, 16);
    const d = img.data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && d[(y * 16 + x) * 4 + 3] > 0;
    const edge = [];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) px(ctx, ox + x, oy + y, C.outline);
  }

  function drawSign(c) {
    shadow(c, 8, 14, 5);
    rect(c, 7, 8, 2, 7, C.trunk);
    rect(c, 8, 8, 1, 7, C.trunkD);
    rect(c, 2, 2, 12, 8, C.outline);
    rect(c, 3, 3, 10, 6, '#c8975a');
    rect(c, 3, 3, 10, 1, '#e0b97c');
    rect(c, 4, 5, 8, 1, C.trunkD);
    rect(c, 4, 7, 6, 1, C.trunkD);
  }
  function drawGem(c) {
    const o = C.outline;
    // Hình thoi 10x10
    const rows = [
      '....oo....', '...oLLo...', '..oLLwwo..', '.oLLwwCCo.', 'oLLwCCCCCo',
      'oLCCCCCCDo', '.oCCCCCDo.', '..oCCCDo..', '...oCDo...', '....oo....',
    ];
    const pal = { o, L: '#9ff3f6', w: '#ffffff', C: '#3fd0d8', D: '#2a8fb0' };
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const ch = rows[y][x];
        if (ch !== '.') px(c, 3 + x, 3 + y, pal[ch]);
      }
    }
  }
  function drawShadowBlob(c) {
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fillRect(2, 0, 6, 1);
    c.fillRect(0, 1, 10, 2);
    c.fillRect(2, 3, 6, 1);
  }

  // ---- Tạo toàn bộ texture cho Phaser -----------------------------------
  function createTextures(scene) {
    const tex = scene.textures;

    // Tileset: một dải 16 ô
    const [tc, tctx] = canvas(TILE * TILE_COUNT, TILE);
    const tiles = [
      (c) => drawGrass(c, 1, false), (c) => drawGrass(c, 2, true), drawFlowers, drawPath,
      (c) => drawWater(c, 0), (c) => drawWater(c, 1), drawSand, drawCobble,
      drawTree, drawBush, drawRock, drawRoof, drawWall, drawWindow, drawDoor, drawFence,
    ];
    tiles.forEach((fn, i) => {
      tctx.save();
      tctx.translate(i * TILE, 0);
      tctx.beginPath(); tctx.rect(0, 0, TILE, TILE); tctx.clip();
      fn(tctx);
      tctx.restore();
    });
    tex.addCanvas('tiles', tc);

    // Spritesheet nhân vật: 3 hướng x 3 khung (phải = lật ngang hướng trái)
    function makeChar(key, pal) {
      const [c, ctx] = canvas(16 * 3, 16 * 3, true); // drawSprite đọc lại pixel để vẽ viền
      ['down', 'up', 'left'].forEach((dir, row) => {
        HERO[dir].forEach((rows, col) => drawSprite(ctx, rows, pal, col * 16, row * 16));
      });
      const t = tex.addCanvas(key, c);
      ['down', 'up', 'left'].forEach((dir, row) => {
        for (let col = 0; col < 3; col++) t.add(dir + col, 0, col * 16, row * 16, 16, 16);
      });
    }
    makeChar('hero', PALETTES.hero);
    makeChar('elder', PALETTES.elder);

    const [sc, sctx] = canvas(16, 16); drawSign(sctx); tex.addCanvas('sign', sc);
    const [gc, gctx] = canvas(16, 16); drawGem(gctx); tex.addCanvas('gem', gc);
    const [bc, bctx] = canvas(10, 4); drawShadowBlob(bctx); tex.addCanvas('shadow', bc);

    // Biểu tượng ngọc cho HUD (DOM)
    G.gemIconURL = gc.toDataURL();
  }

  G.TILE = TILE;
  G.T = T;
  G.SOLID = SOLID;
  G.rng = rng;
  G.createTextures = createTextures;
})(window.G = window.G || {});
