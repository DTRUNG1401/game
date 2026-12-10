/* Cốt truyện: nạp từng chương, NPC, hội thoại, trang sổ, cột đèn lưu game, tinh thể và cổng, boss, đồng hành, 3 kết thúc.
   Dữ liệu ở js/data/chapters.js. */
import * as THREE from '../lib/three.module.min.js';
import { Arena } from './arena.js';
import { Monster, spawnEnemy } from './enemy.js';
import { makeBiped } from './monster3d.js';
import { CHAPTERS, ENDINGS } from './data/chapters.js';
import { MEMORIES } from './data/memories.js';
import { ARENAS } from './data/arenas.js';
import { HERO, TRAINING } from './data/hero.js';
import { Save } from './save.js';
import * as V from './visuals.js';

export const TOTAL_PAGES = MEMORIES.reduce((n, m) => n + m.pages, 0);
const T = {
  rest: 'Thắp đèn lồng', talk: 'Nói chuyện', lampLit: 'Đèn lồng ấm lên. Máu và năng lượng đầy, đã lưu game.', saved: 'Đã lưu game.',
  pageFound: 'Nhặt được một trang sổ tay!', gateOpen: 'Cổng nước mở ra!', exitOpen: 'Cổng ánh sáng đã mở. Hãy đi tới đó.', objEnd: 'Cầm cự và sống sót',
  immortal: 'Vô Danh không thể bị hạ!', lampHint: 'Ngọn đèn của bà đã hiện ra ở giữa đỉnh núi.', lampAct: 'Thắp đèn của bà',
};
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function distSeg(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)); return Math.hypot(px - (ax + dx * t), pz - (az + dz * t)); }

export class World {
  constructor(ctx) {
    this.ctx = ctx; this.mode = 'none'; this.objs = []; this.npcs = []; this.pages = []; this.crystals = []; this.comp = []; this.exitObj = null; this.finalLamp = null;
    this.phase = 'none'; this.timer = 0; this.boss = null; this.labels = []; this.hintT = 0; this.ending = false;
    this.data = this.fresh(); ctx.shields = []; ctx.world = this;
    ctx.onImmortal = (b) => this.onImmortal(b);
  }
  fresh() { return { chapter: 0, cleared: false, pages: [], burned: [], lamp: 0, comp: { diep: false, tram: false }, unlocked: [true, false, false, false], up: { wave: false, shield: false, fly: false }, sword: false }; }

  // ------------------------------------------------------------------ Khởi động
  start(mode) {
    const c = this.ctx;
    document.body.classList.toggle('training', mode === 'training');
    if (mode === 'training') { this.mode = 'training'; TRAINING.enabled = true; this.loadTraining(); return; }
    this.mode = 'story'; TRAINING.enabled = false;
    if (mode === 'continue' && Save.has()) { this.data = { ...this.fresh(), ...Save.read() }; for (const id of this.data.burned) c.memory.burn(id); }
    else { Save.clear(); this.data = this.fresh(); c.memory.restoreAll(); }
    c.ui.setPages(0, TOTAL_PAGES);
    this.loadChapter(this.data.chapter, { cleared: mode === 'continue' && this.data.cleared });
  }
  loadTraining() {
    const c = this.ctx; this.clearWorld(); c.arena = new Arena(c.scene, ARENAS.training);
    c.enemies = ARENAS.training.enemies.map((e) => spawnEnemy(c, e));
    c.hero.reset(ARENAS.training.spawn); c.snapCamera(); c.hero.unlocked = [true, true, true, true]; c.hero.upg = { wave: false, shield: false }; this.applyStats(true);
    c.ui.setObjective(''); c.ui.setPages(null); c.ui.setGuide(null); c.ui.toast('Sân tập: đánh Sói, Dơi, Gấu; bấm B gọi Sói Chúa. Bừng Sáng sẽ hỏi bạn đốt ký ức nào.', 4200);
    this.syncLocks();
  }
  callBoss() {
    const c = this.ctx; if (this.mode !== 'training') return;
    if (c.enemies.some((e) => e.boss && (e.alive || e.state === 'dead'))) { c.ui.toast('Sói Chúa đang ở đây rồi!', 1500); return; }
    const m = new Monster(c, 'wolfKing', 0, -c.arena.hd + 3.5); m.spawnK = 0; c.enemies.push(m); c.ui.toast('Sói Chúa xuất hiện!', 2000);
    c.particles.burst(m.x, m.z, 50, 8, { size: 0.35, life: 1, c0: [0.8, 0.4, 1, 1], c1: [0.4, 0.1, 0.7, 0] }); c.hooks.shake(0.3);
  }

  // ------------------------------------------------------------------ Dọn và dựng chương
  clearWorld() {
    const c = this.ctx;
    for (const e of c.enemies) e.dispose(); c.enemies.length = 0;
    for (const o of this.objs) { c.scene.remove(o); }
    this.objs = []; for (const l of this.labels) l.el.remove(); this.labels = []; this.npcs = []; this.pages = []; this.crystals = []; this.comp = []; this.exitObj = null; this.finalLamp = null; this.boss = null;
    c.shields.length = 0; if (c.arena) c.arena.dispose();
    c.shotsClear();
  }
  add(o) { this.ctx.scene.add(o); this.objs.push(o); return o; }
  label(text, getPos) {
    const el = document.createElement('div'); el.className = 'npcname'; el.textContent = text; document.getElementById('fx-layer').appendChild(el); this.labels.push({ el, getPos }); return el;
  }
  applyStats(training = false) {
    const h = this.ctx.hero, d = this.data, k = training ? 0 : d.lamp;
    h.stats.maxHp = HERO.maxHp + 15 * k; h.stats.maxEnergy = HERO.maxEnergy + 20 * k; h.stats.flyDuration = training ? HERO.flyDuration : (d.up.fly ? 6 : HERO.flyDuration);
    h.upg = training ? { wave: false, shield: false } : { wave: d.up.wave, shield: d.up.shield };
    h.hp = h.stats.maxHp; h.energy = h.stats.maxEnergy;
  }
  syncLocks() { const h = this.ctx.hero; for (let i = 0; i < 4; i++) this.ctx.ui.setLocked(i, !h.unlocked[i]); }

  loadChapter(idx, { cleared = false } = {}) {
    const c = this.ctx, ch = CHAPTERS[idx], d = this.data; this.clearWorld();
    d.chapter = idx; d.cleared = cleared; c.memory.chapter = idx; this.ch = ch; this.idx = idx; this.phase = 'intro'; this.timer = 0; this.ending = false; this.spawned = false; this.bossStarted = false; this.gateOpen = false; this.hintT = 0;
    c.arena = new Arena(c.scene, ch.arena); c.hero.reset(ch.arena.spawn); c.snapCamera();
    c.hero.unlocked = d.unlocked.slice(); this.applyStats(); this.syncLocks(); c.ui.setPages(d.pages.length, TOTAL_PAGES);
    // NPC
    for (const n of ch.npcs || []) { if (n.join && d.comp[n.join]) continue; this.makeNpc(n); }
    // Trang sổ
    (ch.pages || []).forEach((p, i) => { const key = `${idx}-${i}`; if (!d.pages.includes(key)) this.makePage(key, p); });
    // Tinh thể
    for (const cr of ch.arena.crystals || []) this.makeCrystal(cr);
    // Đồng hành
    if (d.comp.diep && idx >= 2) this.makeCompanion('diep'); if (d.comp.tram && idx === 3) this.makeCompanion('tram');
    // Cổng thoát
    if (ch.arena.exit) this.makeExit(ch.arena.exit);
    if (cleared) { this.finishChapter(true); c.hooks.flash(0.3); c.ui.banner(ch.name, ch.place); this.save(); return; }
    this.save();
    c.ui.banner(ch.name, ch.place, 3600); c.hooks.flash(0.5);
    c.state.paused = true;
    c.ui.openDialog(this.resolve(ch.intro), () => { c.state.paused = false; this.afterIntro(); });
  }
  afterIntro() {
    const ch = this.ch, d = this.data;
    this.phase = 'explore'; this.maybeSpawn();
    if (ch.survive) this.startBoss(true);
  }
  maybeSpawn() {
    const ch = this.ch, d = this.data; if (this.spawned) return;
    if (ch.spawnAfter === 'sword' && !d.sword) return;
    this.spawned = true; this.phase = 'minions';
    for (const e of ch.waves || []) { const m = new Monster(this.ctx, e.type, e.x, e.z); m.def = { ...m.def, respawn: 1e9 }; m.spawnK = 0; this.ctx.enemies.push(m); }
    if (!ch.waves || !ch.waves.length) this.phase = 'wait';
  }

  // ------------------------------------------------------------------ Đối tượng
  resolve(lines) {
    const m = this.ctx.memory;
    return lines.map((l) => { let who = l.who, text = l.text; for (const a of l.alt || []) { if ((!a.if || m.flag(a.if)) && (!a.unless || !m.flag(a.unless))) { who = a.who || who; text = a.text; break; } } return { who, text }; });
  }
  makeNpc(n) {
    const rig = makeBiped(n.style); rig.root.position.set(n.x, 0, n.z); this.add(rig.root);
    const o = { ...n, rig, done: false, yaw: 0, collider: { x: n.x, z: n.z, r: 0.5 } }; this.ctx.arena.solids.push(o.collider); this.npcs.push(o);
    this.label(n.name, () => ({ x: n.x, z: n.z, y: 2.7 }));
  }
  makePage(key, p) {
    const g = new THREE.Group(); g.position.set(p.x, 0.9, p.z);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.38), new THREE.MeshBasicMaterial({ color: 0xffe08a })); book.rotation.x = 0.4; g.add(book);
    const gl = V.glow(2.2, 0xffd35a, { upright: true, opacity: 0.8 }); g.add(gl); this.add(g); this.pages.push({ key, x: p.x, z: p.z, g });
  }
  makeCrystal(cr) {
    const g = new THREE.Group(); g.position.set(cr.x, 1.0, cr.z);
    const mat = new THREE.MeshLambertMaterial({ color: 0x4a7aa0, emissive: 0x112a40 }), m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), mat); m.scale.set(0.8, 1.3, 0.8); m.castShadow = true; g.add(m);
    const gl = V.glow(2.6, 0x7fe3ff, { upright: true, opacity: 0.2 }); g.add(gl); this.add(g);
    const col = { x: cr.x, z: cr.z, r: 0.4, enemy: true }; this.ctx.arena.solids.push(col);
    this.crystals.push({ id: cr.id, x: cr.x, z: cr.z, g, m, mat, gl, lit: false });
  }
  makeExit(e) {
    const g = new THREE.Group(); g.position.set(e.x, 0, e.z); g.rotation.y = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 8, 24), new THREE.MeshBasicMaterial({ color: 0x555566 })); ring.position.y = 1.5; g.add(ring);
    const gl = V.glow(4.2, 0xffc860, { upright: true, opacity: 0 }); gl.position.y = 1.5; g.add(gl); this.add(g);
    this.exitObj = { x: e.x, z: e.z, ring, gl, open: false };
  }
  makeCompanion(who) {
    const st = who === 'diep' ? { robe: 0xb03a2a, trim: 0xffc060, helm: 'none', weapon: 'none', glow: 0x222222, scale: 0.95, cape: 0x5a1a14 } : { robe: 0x5a4a30, trim: 0xd9b25a, helm: 'hood', weapon: 'staff', glow: 0xffd24a, scale: 0.95, cape: 0x2e2416 };
    const rig = makeBiped(st), h = this.ctx.hero.pos, c = { who, rig, x: h.x - 1.2, z: h.z + 0.8, cd: 2, ph: 0, move: 0, yaw: 0, color: who === 'diep' ? 0xff7a3a : 0xe8c25a, dmg: who === 'diep' ? 8 : 10, rate: who === 'diep' ? 2.6 : 3.4 };
    rig.root.position.set(c.x, 0, c.z); this.add(rig.root); this.comp.push(c);
    this.label(who === 'diep' ? 'Diệp' : 'Trầm', () => ({ x: c.x, z: c.z, y: 2.7 }));
  }

  // ------------------------------------------------------------------ Lưu
  snapshot() { const d = this.data; d.burned = [...this.ctx.memory.burned]; return d; }
  save() { if (this.mode === 'story') Save.write(this.snapshot()); }
  restoreByPages() {
    const n = this.data.pages.length, mem = this.ctx.memory; let cum = 0; const back = [];
    for (const m of MEMORIES) { cum += m.pages; if (cum <= n && mem.isBurned(m.id)) { mem.restore(m.id); back.push(m.name); } }
    return back;
  }
  collectPage(p) {
    const c = this.ctx; this.data.pages.push(p.key); c.scene.remove(p.g); this.pages.splice(this.pages.indexOf(p), 1);
    c.particles.burst(p.x, p.z, 24, 5, { size: 0.28 }); c.hooks.flash(0.2); c.ui.setPages(this.data.pages.length, TOTAL_PAGES);
    const back = this.restoreByPages(); c.ui.toast(back.length ? `${T.pageFound} Ký ức trở lại: ${back.join(', ')}.` : `${T.pageFound} (${this.data.pages.length}/${TOTAL_PAGES})`, 3200);
    this.save();
  }

  // ------------------------------------------------------------------ Chiến đấu / tiến trình
  startBoss(survive = false) {
    const c = this.ctx, B = this.ch.boss; if (this.boss || this.bossStarted) return; this.bossStarted = true;
    const go = () => {
      c.state.paused = false;
      const m = new Monster(c, B.type, B.x, B.z); m.spawnK = 0; m.def = { ...m.def, respawn: 1e9 }; if (B.hp) { m.max = m.hp = B.hp; } this.boss = m; c.enemies.push(m);
      c.particles.burst(m.x, m.z, 50, 8, { size: 0.35, life: 1, c0: [0.8, 0.4, 1, 1], c1: [0.4, 0.1, 0.7, 0] }); c.hooks.shake(0.3);
      this.phase = survive ? 'survive' : B.finale ? 'finale' : 'boss'; this.timer = survive ? this.ch.survive : 0;
    };
    c.state.paused = true; c.ui.openDialog(this.resolve(B.intro), go);
  }
  onImmortal(b) {
    const c = this.ctx;
    if (this.phase === 'survive') { if (!this.immT || performance.now() - this.immT > 3500) { this.immT = performance.now(); c.ui.toast(T.immortal, 1800); } return; }
    if (this.phase === 'finale' && !this.finalLamp) {
      b.shielded = true; b.cd = 1e9; this.phase = 'lamp'; c.hooks.shake(0.5); c.hooks.flash(0.6); c.ui.toast(T.lampHint, 3500); this.makeFinalLamp();
    }
  }
  makeFinalLamp() {
    const g = new THREE.Group(); g.position.set(0, 0, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x4a3a30 })); base.position.y = 0.15; g.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), new THREE.MeshBasicMaterial({ color: 0x8a7a6a })); body.position.y = 0.65; g.add(body);
    const gl = V.glow(4, 0xffc860, { upright: true, opacity: 0.2 }); gl.position.y = 0.7; g.add(gl); this.add(g);
    this.finalLamp = { x: 0, z: 0, body, gl }; this.ctx.arena.solids.push({ x: 0, z: 0, r: 0.5, enemy: true });
  }
  bossDead() {
    const c = this.ctx, B = this.ch.boss; this.phase = 'cut';
    c.state.paused = true;
    c.ui.openDialog(this.resolve(B.outro), () => { c.state.paused = false; this.finishChapter(false); });
  }
  finishChapter(silent) {
    const c = this.ctx, d = this.data, ch = this.ch; this.phase = 'done'; d.cleared = true;
    if (!silent && ch.reward) {
      const noUp = c.memory.flag('khongNangCapDen');
      if (ch.reward.lamp && !noUp) { d.lamp += ch.reward.lamp; }
      if (ch.reward.up && ch.reward.up !== 'fly') d.up[ch.reward.up] = true; else if (ch.reward.up === 'fly') d.up.fly = true;
      this.applyStats();
      c.ui.toast(noUp ? 'Trung không nhớ cách chăm đèn nên đèn không sáng thêm. ' + (ch.reward.up ? ch.reward.text : '') : ch.reward.text, 4200);
    }
    if (this.exitObj) this.openExit();
    this.save();
  }
  openExit() { const e = this.exitObj; if (!e || e.open) return; e.open = true; e.ring.material.color.set(0xffd35a); e.gl.material.opacity = 0.55; this.ctx.ui.toast(T.exitOpen, 3000); }
  openGate() {
    const c = this.ctx; for (const g of c.arena.def.gates || []) c.arena.removeSolids(g.id);
    c.hooks.shake(0.3); c.hooks.flash(0.3); c.ui.toast(T.gateOpen, 2400); this.gateOpen = true;
  }

  // ------------------------------------------------------------------ Tương tác
  target() {
    const h = this.ctx.hero.pos; if (this.ending || this.ctx.state.paused || this.ctx.hero.dead) return null;
    const n = this.npcs.find((o) => dist2(h, o) < 2.4 && !(this.phase === 'minions' && false)); if (n) return { kind: 'npc', o: n, label: T.talk + ' ' + n.name };
    if (this.finalLamp && dist2(h, this.finalLamp) < 2.2) return { kind: 'final', label: T.lampAct };
    if (this.mode === 'story') { const l = this.ctx.arena.lamps.find((l) => l.save && dist2(h, l) < 2.4); if (l) return { kind: 'lamp', o: l, label: T.rest }; }
    return null;
  }
  act() {
    const t = this.cur; if (!t) return; const c = this.ctx;
    if (t.kind === 'lamp') {
      const h = c.hero; h.hp = h.stats.maxHp; h.energy = h.stats.maxEnergy; c.particles.burst(t.o.x, 1.5, 30, 5, { size: 0.3 }); c.hooks.flash(0.3);
      c.ui.toast(T.lampLit, 3000); this.save();
    } else if (t.kind === 'npc') {
      const n = t.o; c.state.paused = true;
      const lines = this.resolve(n.done && n.after ? n.after : n.dialog);
      c.ui.openDialog(lines, () => {
        c.state.paused = false;
        if (!n.done) {
          n.done = true;
          if (n.give === 'sword') { this.data.sword = true; this.data.unlocked = [true, true, true, true]; c.hero.unlocked = [true, true, true, true]; this.syncLocks(); c.hooks.flash(0.5); this.maybeSpawn(); this.save(); }
          if (n.join) { this.data.comp[n.join] = true; this.makeCompanion(n.join); n.rig.root.visible = false; this.ctx.arena.solids.splice(this.ctx.arena.solids.indexOf(n.collider), 1); this.npcs.splice(this.npcs.indexOf(n), 1); this.removeLabel(n.name, true); this.maybeSpawn(); }
          else this.maybeSpawn();
        }
      });
    } else if (t.kind === 'final') this.finalScene();
  }
  removeLabel(name, firstOnly) { const i = this.labels.findIndex((l) => l.el.textContent === name); if (i >= 0) { this.labels[i].el.remove(); this.labels.splice(i, 1); } }
  finalScene() {
    const c = this.ctx, m = c.memory; c.state.paused = true;
    const lines = this.resolve([
      { who: 'Trung', text: 'Ngọn đèn của bà... Mình đã thắp nó.' },
      { who: 'Bà Lụa', text: 'Đèn không đuổi được đêm, nó chỉ giúp người ta thấy đường. Con là người chọn đường, Trung ạ.' },
      { who: 'Vô Danh', text: 'Ta từng đứng đúng chỗ này. Hãy chọn: trả ánh sáng, hoặc giữ nó cho riêng ngươi.',
        alt: [{ if: 'quenBaiRu', text: 'Ta từng nghe bài ru của bà ngươi. Giờ ngươi cũng không nhớ nó. Hãy chọn.' }] },
    ]);
    c.ui.openDialog(lines, () => {
      c.ui.ask({
        title: 'Ngươi chọn gì?', text: 'Trung đứng giữa ánh sáng của ngọn đèn, và quyết định số phận của mặt trời.',
        options: [
          { label: 'Trả ánh sáng', fn: () => this.endGame(this.data.pages.length >= TOTAL_PAGES ? 'returnFull' : 'returnLess') },
          { label: 'Giữ ánh sáng', fn: () => this.endGame('keep') },
        ],
      });
    });
  }
  endGame(key) {
    const c = this.ctx, E = ENDINGS[key]; this.ending = true; c.hooks.flash(1);
    this.data.ending = key; this.save();
    c.ui.ask({ title: E.title, text: E.text, options: [{ label: 'Về màn hình chính', fn: () => location.reload() }] });
  }

  // ------------------------------------------------------------------ Cập nhật mỗi khung hình
  update(dt) {
    if (this.mode === 'none') return;
    const c = this.ctx, h = c.hero, t = performance.now() / 1000;
    for (const o of this.pages) { o.g.position.y = 0.9 + Math.sin(t * 2 + o.x) * 0.15; o.g.rotation.y += dt * 1.5; }
    for (const l of this.labels) { const p = l.getPos(); const s = c.hooks.project(p.x, p.z, p.y); l.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`; }
    for (const n of this.npcs) {
      const dx = h.pos.x - n.x, dz = h.pos.z - n.z; if (Math.hypot(dx, dz) < 6) n.yaw += (((Math.atan2(dx, dz) - n.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
      n.rig.root.rotation.y = n.yaw; n.rig.update({ dt, time: t, ph: 0, move: 0, state: 'idle', u: 0, hit: 0, dead: 0, kind: 'x' });
    }
    if (this.mode === 'training') { this.updateCompanions(dt); this.guide(null); c.ui.setAct(null); return; }
    for (const p of [...this.pages]) if (Math.hypot(h.pos.x - p.x, h.pos.z - p.z) < 1.1) this.collectPage(p);
    this.updateCompanions(dt);
    // Tinh thể: tia sáng nảy trúng thì sáng
    if (this.crystals.length) {
      if (h.lastBeam) for (const cr of this.crystals) if (!cr.lit && h.lastBeam.some((s) => distSeg(cr.x, cr.z, s.x0, s.z0, s.x1, s.z1) < 0.9)) {
        cr.lit = true; cr.mat.color.set(0xaaf0ff); cr.mat.emissive.set(0x44ccff); cr.gl.material.opacity = 0.9; c.particles.burst(cr.x, cr.z, 20, 5, { size: 0.28 }); c.ui.toast('Tinh thể sáng lên!', 1500);
        if (this.crystals.every((q) => q.lit)) this.openGate();
      }
      for (const cr of this.crystals) cr.m.rotation.y += dt * (cr.lit ? 3 : 0.6);
      if (!this.gateOpen) { this.hintT += dt; if (this.hintT > 45 && this.ch.hint) { this.hintT = -9999; c.ui.toast(this.ch.hint, 6000); } }
    }
    for (const e of c.enemies) { if (!e.alive && !e.counted) { e.counted = true; if (!e.boss) { h.restoreEnergy(8); h.heal(3); } } if (e.state === 'gone') e.remove = true; }
    // Tiến trình
    const gateOk = !this.crystals.length || this.gateOpen;
    if (this.phase === 'minions' || this.phase === 'wait') {
      const left = c.enemies.filter((e) => e.alive && !e.boss).length;
      if (left === 0 && gateOk && !this.boss) this.startBoss();
    }
    if (this.phase === 'boss' && this.boss && !this.boss.alive) this.bossDead();
    if (this.phase === 'survive' && this.boss) {
      this.timer -= dt;
      if (this.timer <= 0) { this.boss.shielded = true; this.boss.cd = 1e9; c.shotsClear(); this.phase = 'cut'; c.state.paused = true; c.ui.openDialog(this.resolve(this.ch.boss.outro), () => { c.state.paused = false; this.boss.hp = 0; this.boss.die(); this.finishChapter(false); }); }
    }
    // Cổng thoát
    const ex = this.exitObj; if (ex) { ex.ring.rotation.z += dt * 0.5; if (ex.open && dist2(h.pos, ex) < 1.6 && this.phase === 'done') this.nextChapter(); }
    // Mục tiêu, nút tương tác, mũi tên
    this.cur = this.target(); c.ui.setAct(this.cur ? this.cur.label : null);
    this.objective();
  }
  nextChapter() {
    if (this.idx + 1 >= CHAPTERS.length) return;
    this.phase = 'moving'; const c = this.ctx; c.hooks.flash(0.8);
    this.loadChapter(this.idx + 1);
  }
  objective() {
    const c = this.ctx, ch = this.ch; let txt = '', target = null;
    const talk = this.npcs.find((n) => n.mustTalk && !n.done);
    if (this.phase === 'intro') txt = '';
    else if (talk) { txt = ch.objectiveTalk || `Nói chuyện với ${talk.name}`; target = talk; }
    else if (this.phase === 'explore' || this.phase === 'minions' || this.phase === 'wait') {
      const left = c.enemies.filter((e) => e.alive && !e.boss);
      if (this.crystals.length && !this.gateOpen) { const cr = this.crystals.find((q) => !q.lit); txt = `Thắp sáng ${this.crystals.length - this.crystals.filter((q) => q.lit).length} tinh thể bằng Tia sáng nảy`; target = cr; if (left.length) txt = `Hạ quái (${left.length}) và ` + txt.toLowerCase(); }
      else if (left.length) { txt = `Hạ bầy Bóng Thú (${left.length})`; target = left[0]; }
    } else if (this.phase === 'boss' || this.phase === 'finale') { txt = `Hạ ${this.ch.boss.type === 'nameless' ? 'Vô Danh' : c.enemies.find((e) => e.boss)?.def.name || 'boss'}`; target = this.boss; }
    else if (this.phase === 'survive') { txt = `${T.objEnd}: ${Math.max(0, Math.ceil(this.timer))} giây`; target = null; }
    else if (this.phase === 'lamp') { txt = T.lampAct + ' ở giữa đỉnh núi'; target = this.finalLamp; }
    else if (this.phase === 'done') { if (this.exitObj) { txt = ch.next; target = this.exitObj; } }
    c.ui.setObjective(txt);
    const hidden = this.idx === 0 && c.memory.flag('banDoLangBiXoa');   // ký ức "bản đồ làng" bị đốt: không còn nhớ đường trong làng
    this.guide(hidden ? null : target);
  }
  guide(t) {
    const c = this.ctx; if (!t || !c.hero) { c.ui.setGuide(null); return; }
    const a = c.hooks.project(c.hero.pos.x, c.hero.pos.z, 1), b = c.hooks.project(t.x, t.z, 1), d = Math.hypot(b.x - a.x, b.y - a.y);
    c.ui.setGuide(d < 140 ? null : Math.atan2(b.y - a.y, b.x - a.x));
  }
  updateCompanions(dt) {
    const c = this.ctx, h = c.hero.pos, t = performance.now() / 1000;
    for (const m of this.comp) {
      const side = m.who === 'diep' ? -1.3 : 1.3, tx = h.x - c.hero.face.x * 1.6 + side * 0.6, tz = h.z - c.hero.face.z * 1.6, dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
      let mv = 0;
      if (d > 0.6) { const sp = Math.min(d * 3, 5.2) * dt, nx = m.x + (dx / d) * sp, nz = m.z + (dz / d) * sp; if (!c.arena.blocked(nx, nz, 0.3)) { m.x = nx; m.z = nz; } mv = Math.min(1, d / 2); m.ph += dt * 9; }
      m.move += (mv - m.move) * Math.min(1, dt * 8);
      const e = c.enemies.filter((q) => q.alive && !q.shielded && Math.hypot(q.x - m.x, q.z - m.z) < 10).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
      const face = e ? Math.atan2(e.x - m.x, e.z - m.z) : (d > 0.6 ? Math.atan2(dx, dz) : m.yaw);
      m.yaw += (((face - m.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8);
      m.cd -= dt; let st = 'idle', u = 0;
      if (e && m.cd <= 0) { m.cd = m.rate; m.shot = 0.45; this.companionShot(m, e); }
      if (m.shot > 0) { m.shot -= dt; st = 'attack'; u = 1 - m.shot / 0.45; }
      m.rig.root.position.set(m.x, 0, m.z); m.rig.root.rotation.y = m.yaw; m.rig.update({ dt, time: t, ph: m.ph, move: m.move, state: st, u: u * 0.7, hit: 0, dead: 0, kind: 'shoot' });
    }
  }
  companionShot(m, e) {
    const c = this.ctx, dx = e.x - m.x, dz = e.z - m.z, l = Math.hypot(dx, dz) || 1, a = { x: dx / l, z: dz / l };
    const g = new THREE.Group(), core = V.beam(1, 0.35, m.color, { opacity: 0.9 }); g.add(core); g.position.set(m.x, 1.3, m.z); g.rotation.y = V.angleOf(a.x, a.z); g.scale.x = l; c.scene.add(g);
    e.hit(m.dmg, { dx: a.x, dz: a.z, knock: 0.4 }); c.particles.burst(e.x, e.z, 10, 4, { size: 0.22, c0: [1, 0.6, 0.2, 1], c1: [1, 0.2, 0.05, 0] });
    let t = 0; c.fx.push((dt) => { t += dt; if (t > 0.18) { V.kill(c.scene, g); return false; } core.material.opacity = 0.9 * (1 - t / 0.18); return true; });
  }
}
