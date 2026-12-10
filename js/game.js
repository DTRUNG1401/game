(function (G) {
  'use strict';

  const { TILE, T, SOLID, UI, world } = G;
  const TILES_HIGH = 11;                     // muốn thấy khoảng 11 ô theo chiều dọc
  const SPEED = 72;                          // px/giây
  const REACH = 22;                          // khoảng cách tối đa để tương tác
  const SAVE_KEY = 'lang-xanh-save-v1';

  const center = (tx, ty) => [tx * TILE + TILE / 2, ty * TILE + TILE / 2];

  function loadSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { gems: [] }; } catch (_) { return { gems: [] }; }
  }
  function writeSave(s) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (_) { /* bỏ qua */ }
  }

  class WorldScene extends Phaser.Scene {
    constructor() { super('world'); }

    create() {
      G.createTextures(this);
      UI.refreshIcons();

      this.save = loadSave();
      this.facing = 'down';
      this.interactables = [];
      this.hintOn = false;

      this.buildTilemap();
      this.buildAnimations();
      this.buildActors();
      this.buildInput();

      // Camera
      const cam = this.cameras.main;
      cam.setBounds(0, 0, world.MAP_W * TILE, world.MAP_H * TILE);
      cam.startFollow(this.player, true, 0.14, 0.14);
      cam.setRoundPixels(true);
      // Khung game phủ kín màn hình (không viền đen); zoom nguyên để pixel luôn sắc nét
      const applyZoom = () => {
        cam.setZoom(Math.max(1, Math.round(this.scale.height / (TILES_HIGH * TILE))));
      };
      applyZoom();
      this.scale.on('resize', applyZoom);

      UI.setGems(this.save.gems.length, world.GEMS.length);
      UI.onAction = () => this.doAction();
      UI.onStart = () => UI.toast('Hãy tìm Cụ Mộc ở quảng trường!', 3200);

      // Mặt nước nhấp nhô
      this.waterFrame = 0;
      this.time.addEvent({ delay: 550, loop: true, callback: () => this.animateWater() });

      G.scene = this; // tiện cho việc kiểm thử
    }

    // ---------------------------------------------------------------- Bản đồ
    buildTilemap() {
      const data = G.mapData = world.buildMap();
      const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: world.MAP_W, height: world.MAP_H });
      const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0);
      this.groundLayer = map.createBlankLayer('ground', tileset, 0, 0, world.MAP_W, world.MAP_H);
      this.objectsLayer = map.createBlankLayer('objects', tileset, 0, 0, world.MAP_W, world.MAP_H);
      this.groundLayer.setDepth(0);
      this.objectsLayer.setDepth(1);

      this.waterCells = [];
      for (let y = 0; y < world.MAP_H; y++) {
        for (let x = 0; x < world.MAP_W; x++) {
          this.groundLayer.putTileAt(data.ground[y][x], x, y);
          if (data.ground[y][x] === T.WATER) this.waterCells.push([x, y]);
          if (data.objects[y][x] !== -1) this.objectsLayer.putTileAt(data.objects[y][x], x, y);
        }
      }
      this.groundLayer.setCollision([T.WATER, T.WATER2]);
      this.objectsLayer.setCollision(SOLID);
      this.physics.world.setBounds(0, 0, world.MAP_W * TILE, world.MAP_H * TILE);
    }

    animateWater() {
      this.waterFrame ^= 1;
      const idx = this.waterFrame ? T.WATER2 : T.WATER;
      for (const [x, y] of this.waterCells) this.groundLayer.putTileAt(idx, x, y);
    }

    // ------------------------------------------------------------ Hoạt ảnh
    buildAnimations() {
      const make = (key, tex, dir) => {
        if (this.anims.exists(key)) return;
        this.anims.create({
          key,
          frames: [1, 0, 2, 0].map((i) => ({ key: tex, frame: dir + i })),
          frameRate: 8,
          repeat: -1,
        });
      };
      for (const dir of ['down', 'up', 'left']) make('walk-' + dir, 'hero', dir);
    }

    // ------------------------------------------------------------ Nhân vật & vật thể
    buildActors() {
      const [sx, sy] = [world.SPAWN[0] * TILE, world.SPAWN[1] * TILE + TILE / 2];
      this.player = this.physics.add.sprite(sx, sy, 'hero', 'down0');
      this.player.body.setSize(10, 6).setOffset(3, 10);
      this.player.setCollideWorldBounds(true);
      this.playerShadow = this.add.image(sx, sy + 6, 'shadow');
      this.physics.add.collider(this.player, this.objectsLayer);
      this.physics.add.collider(this.player, this.groundLayer);

      // NPC: Cụ Mộc
      const [nx, ny] = center(...world.NPC);
      this.npc = this.physics.add.staticSprite(nx, ny, 'elder', 'down0');
      this.npc.body.setSize(10, 6).setOffset(3, 10);
      this.npc.setDepth(ny);
      this.add.image(nx, ny + 6, 'shadow').setDepth(ny - 0.5);
      this.physics.add.collider(this.player, this.npc);
      this.interactables.push({
        x: nx, y: ny,
        activate: () => this.talkToElder(),
      });

      // Biển báo
      const signText = [
        ['Làng Xanh\n← Nhà bà Tám     Nhà ông Bảy →\n↓ Ao cá'],
        ['Ao làng. Nước khá sâu, đi chậm kẻo ngã!'],
      ];
      world.SIGNS.forEach((tile, i) => {
        const [x, y] = center(...tile);
        const s = this.physics.add.staticSprite(x, y, 'sign');
        s.body.setSize(10, 6).setOffset(3, 10);
        s.setDepth(y);
        this.physics.add.collider(this.player, s);
        this.interactables.push({ x, y, activate: () => UI.say('Biển báo', signText[i]) });
      });

      // Cửa nhà (ô cửa đã chặn sẵn trên bản đồ, ở đây chỉ thêm lời thoại)
      const doorText = [
        ['Cửa khóa. Chắc bà Tám đang đi chợ.'],
        ['Bên trong có tiếng ngáy khò khò...\nĐừng làm phiền ông Bảy.'],
      ];
      world.DOORS.forEach((tile, i) => {
        const [x, y] = center(...tile);
        this.interactables.push({ x, y, activate: () => UI.say('', doorText[i]) });
      });

      // Ngọc xanh
      this.gems = this.physics.add.group({ allowGravity: false });
      world.GEMS.forEach((tile, i) => {
        if (this.save.gems.includes(i)) return;
        const [x, y] = center(...tile);
        const gem = this.gems.create(x, y, 'gem');
        gem.setData('index', i);
        gem.body.setSize(12, 12);
        gem.setDepth(y + 20);
        this.tweens.add({ targets: gem, y: y - 3, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      });
      this.physics.add.overlap(this.player, this.gems, (_p, gem) => this.collectGem(gem));
    }

    collectGem(gem) {
      if (!gem.active) return;
      const i = gem.getData('index');
      const { x, y } = gem;
      gem.destroy();
      this.save.gems.push(i);
      writeSave(this.save);
      const n = this.save.gems.length, total = world.GEMS.length;
      UI.setGems(n, total);
      UI.toast(n >= total ? 'Đủ ' + total + ' viên ngọc! Về gặp Cụ Mộc nhé.' : 'Nhặt được ngọc xanh! (' + n + '/' + total + ')');
      // Tia lấp lánh
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const p = this.add.rectangle(x, y, 2, 2, 0x9ff3f6).setDepth(10000);
        this.tweens.add({
          targets: p, x: x + Math.cos(a) * 16, y: y + Math.sin(a) * 16, alpha: 0,
          duration: 380, onComplete: () => p.destroy(),
        });
      }
    }

    talkToElder() {
      const n = this.save.gems.length, total = world.GEMS.length;
      // Quay mặt về phía người chơi
      this.faceSprite(this.npc, this.player.x - this.npc.x, this.player.y - this.npc.y);
      let lines;
      if (n === 0) {
        lines = [
          'Chào lữ khách trẻ! Ta là Cụ Mộc, trưởng làng Xanh.',
          'Đêm qua gió lớn đã thổi tung ' + total + ' viên ngọc xanh của làng ra khắp nơi.',
          'Cháu hãy đi quanh làng, vào rừng, ra bờ ao tìm giúp ta nhé!',
        ];
      } else if (n < total) {
        lines = [
          'Cháu đã tìm được ' + n + '/' + total + ' viên ngọc rồi đấy.',
          'Đừng bỏ sót những góc khuất sau hàng cây nhé!',
        ];
      } else {
        lines = [
          'Tuyệt vời! Cháu đã tìm đủ cả ' + total + ' viên ngọc!',
          'Làng Xanh mang ơn cháu. Nhưng cuộc phiêu lưu thật sự... mới chỉ bắt đầu.',
        ];
      }
      UI.say('Cụ Mộc', lines, () => this.npc.setFrame('down0').setFlipX(false));
    }

    faceSprite(sprite, dx, dy) {
      let dir;
      if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left';
      else dir = dy > 0 ? 'down' : 'up';
      sprite.setFrame((dir === 'right' ? 'left' : dir) + '0').setFlipX(dir === 'right');
    }

    // ------------------------------------------------------------ Điều khiển
    buildInput() {
      const kb = this.input.keyboard;
      this.cursors = kb.createCursorKeys();
      this.keys = kb.addKeys('W,A,S,D');
      // Dùng sự kiện keydown (không dùng JustDown) để không mất lần bấm nhanh
      kb.on('keydown', (e) => {
        if (e.repeat) return;
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ' || e.code === 'KeyE') this.doAction();
      });
    }

    nearestInteractable() {
      let best = null, bestD = REACH;
      for (const it of this.interactables) {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, it.x, it.y);
        if (d <= bestD) { best = it; bestD = d; }
      }
      return best;
    }

    doAction() {
      if (!UI.started) return;
      if (UI.dialogOpen) { UI.advance(); return; }
      const it = this.nearestInteractable();
      if (it) {
        this.player.body.setVelocity(0, 0);
        it.activate();
      }
    }

    update() {
      const p = this.player;

      // Bóng và độ sâu bám theo chân nhân vật
      p.setDepth(p.y);
      this.playerShadow.setPosition(p.x, p.y + 6).setDepth(p.y - 0.5);

      if (!UI.started || UI.dialogOpen) {
        p.body.setVelocity(0, 0);
        p.anims.stop();
        p.setFrame((this.facing === 'right' ? 'left' : this.facing) + '0').setFlipX(this.facing === 'right');
        return;
      }

      // Hướng đi: bàn phím + cần analog
      let vx = 0, vy = 0;
      const k = this.keys, c = this.cursors;
      if (c.left.isDown || k.A.isDown) vx -= 1;
      if (c.right.isDown || k.D.isDown) vx += 1;
      if (c.up.isDown || k.W.isDown) vy -= 1;
      if (c.down.isDown || k.S.isDown) vy += 1;
      if (vx || vy) {
        const l = Math.hypot(vx, vy);
        vx /= l; vy /= l;
      } else {
        const m = Math.hypot(UI.stick.x, UI.stick.y);
        const DEAD = 0.18;
        if (m > DEAD) {
          const scale = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
          vx = UI.stick.x * scale;
          vy = UI.stick.y * scale;
        }
      }
      p.body.setVelocity(vx * SPEED, vy * SPEED);

      const moving = Math.abs(vx) + Math.abs(vy) > 0.05;
      if (moving) {
        if (Math.abs(vx) > Math.abs(vy) * 1.2) this.facing = vx > 0 ? 'right' : 'left';
        else if (Math.abs(vy) > Math.abs(vx) * 1.2) this.facing = vy > 0 ? 'down' : 'up';
        const dir = this.facing === 'right' ? 'left' : this.facing;
        p.setFlipX(this.facing === 'right');
        p.anims.play('walk-' + dir, true);
      } else {
        p.anims.stop();
        p.setFrame((this.facing === 'right' ? 'left' : this.facing) + '0').setFlipX(this.facing === 'right');
      }

      // Nút A nhấp nháy khi có thứ để tương tác
      const near = !!this.nearestInteractable();
      if (near !== this.hintOn) { this.hintOn = near; UI.setHint(near); }
    }
  }

  const config = {
    type: Phaser.AUTO,
    parent: 'game',
    width: '100%',
    height: '100%',
    backgroundColor: '#14181f',
    pixelArt: true,
    roundPixels: true,
    autoFocus: false, // không tự gọi window.focus() (bị chặn khi nhúng trong khung iframe)
    scale: { mode: Phaser.Scale.RESIZE },
    physics: { default: 'arcade', arcade: { debug: /[?&]debug=1/.test(location.search) } },
    scene: [WorldScene],
  };

  G.game = new Phaser.Game(config);

  // Khi xoay điện thoại hoặc đổi cỡ cửa sổ, Phaser (chế độ RESIZE) có lúc không áp dụng kích thước mới,
  // nên chủ động làm mới. Gọi lại sau một lúc vì trình duyệt điện thoại cập nhật kích thước hơi trễ.
  let resizeTimer = null;
  const queueRefresh = () => {
    clearTimeout(resizeTimer);
    const run = () => G.game.scale.refresh();
    resizeTimer = setTimeout(() => { run(); setTimeout(run, 350); }, 60);
  };
  window.addEventListener('resize', queueRefresh);
  window.addEventListener('orientationchange', queueRefresh);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', queueRefresh);
})(window.G = window.G || {});
