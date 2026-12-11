/* Cốt truyện Mở đầu + Hồi 1 ("Hạt Giống Của Lửa"): kịch bản bất đồng bộ chạy theo thời gian trò chơi (update(dt)), điều khiển
 * hội thoại, nhân vật phụ, ánh sáng, đợt quái theo chuông chiều, ruộng, nhiệm vụ. Xem docs/cot-chuyen.md để biết nguyên tác. */
import { UI } from './ui.js';
import { Talk } from './talk.js';
import { Sound } from './sound.js';
import { PITCH } from './world.js';
import { makeGlow } from './art.js';
import * as F from './farmart.js';
import { ITEMS } from './rpg.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const touch = () => UI.isTouch;
const WELL = [4.8, 9.6], MOUND = [-2.9, -0.9], PLAZA_C = [-27.2, -2.4], PADDY = [52.7, -5.05];

const INTRO = [
  ['Có những ngọn lửa sinh ra để sưởi ấm.', 'Có những ngọn lửa sinh ra để thiêu đốt.', 'Và có những ngọn lửa — như lửa của Aric — chưa biết mình thuộc loại nào.'],
  ['Bảy mùa gặt đã qua, anh không dám chạm vào một chiếc cuốc.', 'Mọi thứ anh chạm vào đều cháy.'],
  ['Chiều nay, bên một cái giếng lạ,', 'đôi chân anh thôi không nghe lời nữa…'],
];
// biển báo: [x, z, nhãn nút, nội dung]
const SIGNS = [
  [2.3, 5.5, 'Đọc biển', 'LÀNG XANH\nĐến rồi thì ở lại ăn bát cơm.'],
  [-34.6, 0.4, 'Đọc biển', 'ĐƯỜNG LÊN CHÙA\nĐèn đá tắt thì đừng đi một mình.'],
  [7.8, 3.6, 'Đọc biển', 'KHU ĐẤU TẬP\nRút kiếm trước, nói chuyện sau. (Đội Tuần Làng)'],
  [22.9, 2.6, 'Đọc biển', 'NÔNG TRẠI BÀ TÁM\nCấm đốt rơm khi chưa hỏi bà.'],
  [7.6, -2.4, 'Đọc bảng', 'LỆNH SĂN QUÁI\nSâu Mục: 4 đồng một con. Sói Tro: 20 đồng một con.\n— Đội Tuần Làng'],
  [3.4, 13.7, 'Đọc bảng', 'KHU CẮM TRẠI\nCủi khô ở sau lều. Ai về muộn nhớ khều lại đống lửa.'],
];
const IDLE = {
  batam: ['Rơm đừng giẫm, đất thì cứ giẫm cho chặt.', 'Tưới sớm thì lúa mát, tưới trưa thì lúa luộc. Nhớ chưa?', 'Bình nước hết thì ra mương múc. Đừng có nhìn tôi như thế.'],
  quyet: ['Chuông điểm là có việc. Không điểm thì luyện kiếm.', 'Sân tập còn mấy hình nộm. Đánh cho đã tay, không ai phạt.'],
  tuquang: ['Lửa nào cũng đói. Chỉ có người đói mới nhớ ra điều đó.', 'Ngồi xuống một lát. Gió chiều chưa vội.'],
  nong: ['Mùa này ruộng đẹp thế mà quạ cứ về mổ. Trời!', 'Cậu kiếm sĩ đấy à? Cái bình tưới cầm ngược rồi kìa.'],
  co: ['Hôm nay trời êm. Tôi thích những hôm trời êm.', 'Chợ phiên ấy à? Chưa đâu, đợi làng no ấm hơn nữa đã.'],
  be: ['Anh Aric ơi, lửa của anh có nóng không?', 'Em nghe tiếng chuông là em chạy vào nhà liền!'],
};

export class Story {
  constructor(c) {
    Object.assign(this, c);   // world, hero, monsters, farm, rpg, npcs, interact, day, cam, project, hooks
    this.timers = []; this.waits = []; this.ev = {}; this.cine = false; this.drive = null; this.walk = null; this.running = false; this.active = false;
    this.title = ''; this.objFn = null; this.target = null; this.hintFn = null; this.done = []; this.letters = []; this.talkOk = {}; this.free = false;
    this.dayNo = 1; this.raidNo = 0; this.pulse = 0; this.phase = 'idle'; this.mound = null; this.seed = 0; this.t = 0; this.signsOn = false; this.ceremonyReady = false; this.dummyToday = 0; this.mustBurn = false;
    this.buildInteractions();
  }

  // ---------------------------------------------------------------- nền tảng kịch bản
  sleep(s) { return new Promise((res) => this.timers.push({ t: s, res })); }
  until(fn, max = 1e9) { return new Promise((res) => this.waits.push({ fn, res, t: max })); }
  event(name) { return this.until(() => this.ev[name]).then(() => { this.ev[name] = false; }); }
  abort() { this.timers.length = 0; this.waits.length = 0; this.drive = null; this.walk = null; this.cine = false; this.lock(false); }
  lock(v) { this.cine = v; document.body.classList.toggle('cine', v); }
  toast(t, ms = 2800) { UI.toast(t, ms); }
  quest(title, objFn, target = null) { if (title !== this.title) { this.title = title; UI.bookNew(); Sound.story('quest'); } this.objFn = objFn; this.target = target; }
  finishQuest(title) { if (!this.done.includes(title)) this.done.push(title); }
  hint(fn) { this.hintFn = fn; }
  say(lines, o) { return Talk.say(lines, o); }
  narrate(text) { return Talk.say([['none', text]], { sign: true }); }
  focus(x, z) { this.cam.focus = x == null ? null : { x, z }; }
  walkHero(x, z, spd = 0.7, max = 14) { return new Promise((res) => { const h = this.hero; this.walk = { x, z, t: 0, max, res }; this.drive = { move: () => { const dx = x - h.pos.x, dz = z - h.pos.z, d = Math.hypot(dx, dz); return d < 0.3 ? { x: 0, z: 0 } : { x: (dx / d) * spd, z: (dz / d) * spd }; } }; }); }
  appear(n) { n.fade = 0; n.fadeTo = 1; n.mesh.visible = false; n.shadow.visible = false; return n; }
  npc(look, o) { return this.npcs.by[o.id] || this.npcs.add(look, o); }
  face(a, b) { a.faceTo(b.x ?? b.pos.x, b.z ?? b.pos.z); }
  work(kind, dur, face) { return new Promise((res) => { if (!this.farm.work(kind, dur, face, res)) res(); }); }
  async fade(black, ms) { await Talk.fade(black, ms); }

  // ---------------------------------------------------------------- cập nhật mỗi khung hình
  update(dt) {
    this.t += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; q.t -= dt; if (q.t <= 0) { this.timers.splice(i, 1); q.res(); } }
    for (let i = this.waits.length - 1; i >= 0; i--) {
      const q = this.waits[i]; q.t -= dt; let ok = false;
      try { ok = q.fn(); } catch (e) { console.error(e); ok = true; }
      if (ok || q.t <= 0) { this.waits.splice(i, 1); q.res(!!ok); }
    }
    if (this.walk) {
      const w = this.walk, h = this.hero; w.t += dt; const d = Math.hypot(w.x - h.pos.x, w.z - h.pos.z);
      if (d < 0.3 || w.t > w.max) { if (d >= 0.3) { h.pos.x = w.x; h.pos.z = w.z; } this.walk = null; this.drive = null; w.res(); }
    }
    if (this.active) {
      UI.setTracker(this.title, this.objFn ? this.objFn() : '', this.rpg.warm > 0 ? Math.round(this.rpg.warm) : null);
      UI.hint(this.hintFn && !UI.locked && !this.cine ? this.hintFn() : null);
      this.updateMarker();
    }
    this.fireLook(dt);
  }
  updateMarker() {
    const t = !UI.locked && !this.cine && UI.started && this.target ? this.target() : null;
    if (!t) { UI.setMarker(null); return; }
    const p = this.project(t.x, 1.6 + 0.12 * Math.sin(this.t * 4), t.z), W = innerWidth, H = innerHeight, m = 34, top = 96;
    if (p.x > m && p.x < W - m && p.y > top && p.y < H - m - 40) { UI.setMarker({ x: p.x, y: p.y - 22, edge: false }); return; }
    const cx = W / 2, cy = H / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((W / 2 - m) / Math.abs(dx || 1e-3), (H / 2 - m - 40) / Math.abs(dy || 1e-3));
    UI.setMarker({ x: cx + dx * k, y: Math.max(top - 20, cy + dy * k), edge: true, ang: (Math.atan2(dy, dx) * 180) / Math.PI });
  }
  // Lửa Làng lớn dần theo Độ No Ấm; bừng sáng khi cúng đầu mùa
  fireLook(dt) {
    const w = this.world, F0 = w.fires[0]; if (!F0) return;
    this.pulse = Math.max(0, this.pulse - dt * 0.5);
    if (this.mound) this.moundGlow.material.opacity = (this.seed >= 2 ? 0.5 : 0.28) + 0.12 * Math.sin(this.t * 2.2);
    const b = 1 + this.rpg.warm * 0.0045 + this.pulse * 0.9; if (b < 1.001) return;
    for (const f of F0.flames) f.scale.multiplyScalar(b);
    F0.glow.scale.setScalar(b); F0.glow.material.opacity = Math.min(1, F0.glow.material.opacity * (0.9 + 0.3 * b)); F0.flat.scale.setScalar(b);
    w.fireLight.intensity *= 1 + (b - 1) * 1.3;
  }

  // ---------------------------------------------------------------- tương tác cố định: biển báo, nhân vật, hạt giống, lễ cúng
  buildInteractions() {
    const add = (it) => this.interact.add(it);
    for (const [x, z, label, text] of SIGNS) add({ x, z, r: 2.0, prio: 0, label: () => (this.signsOn ? label : null), act: () => Talk.say([['sign', text]], { sign: true }) });
    add({ x: MOUND[0] + 0.3, z: MOUND[1] + 0.3, r: 1.7, prio: 1, label: () => (this.mound && !this.cine ? 'Xem hạt giống' : null), act: () => this.seedTalk() });
    add({ x: PLAZA_C[0], z: PLAZA_C[1] + 1.8, r: 3.4, prio: 5, label: () => (this.ceremonyReady ? 'Dâng lúa cúng đầu mùa' : null), act: () => { this.ev.ceremony = true; } });
    for (const id of ['batam', 'quyet', 'tuquang', 'nong', 'co', 'be']) add({
      test: (p) => { const n = this.npcs.by[id]; return !!n && n.fade > 0.8 && Math.hypot(p.x - n.x, p.z - n.z) < 2.4; }, prio: 3,
      label: () => (this.talkOk[id] ? 'Nói chuyện' : this.npcs.by[id] && this.signsOn && !this.cine && IDLE[id] ? 'Chào' : null),
      act: () => { if (this.talkOk[id]) this.ev['talk_' + id] = true; else this.idleTalk(id); },
    });
  }
  async idleTalk(id) {
    const n = this.npcs.by[id], list = IDLE[id]; if (!n || !list) return;
    this.face(n, this.hero); const line = list[(this.idleN = ((this.idleN ?? -1) + 1)) % list.length];
    n.say(2.5); await this.say([[id === 'nong' || id === 'co' ? 'dan' : id, line, n.name || undefined]]);
  }
  async seedTalk() {
    const lines = ['Hạt giống nằm yên dưới lớp đất ấm. Có tiếng gì đó như tim đập rất khẽ.', 'Mầm nhỏ bắt đầu ló lên, đầu ngọn đỏ như than hồng.', 'Chồi non xanh, ngọn đỏ. Nó nhìn Aric, hoặc Aric tưởng vậy.'];
    await this.say([['sign', lines[Math.min(2, this.seed)]]], { sign: true });
  }
  addMound() {
    const w = this.world, [x, z] = MOUND;
    this.mound = w.place(F.makeSeedMound(), 1.6, 1.0, x, z, { shadow: 0.7 });
    this.moundGlow = w.sprite(makeGlow('rgba(255,160,70,1)', 'rgba(255,90,20,0.3)'), 2.4, 2.4, { additive: true }); this.moundGlow.material.opacity = 0.3;
    this.moundGlow.position.set(x, 0.3, z + 0.1); this.moundGlow.rotation.x = -PITCH; w.scene.add(this.moundGlow);
    this.seed = 1;
  }
  sproutMound() {
    const w = this.world, [x, z] = MOUND; this.mound.visible = false;
    this.sprout = w.place(F.makeFireSprout(), 1.4, 1.7, x, z, { shadow: 0.7 }); this.seed = 2; this.pulse = 0.8;
    this.hero.burst(x, 0.8, z, 40, [1, 0.9, 0.5, 1], [1, 0.3, 0.05, 0], 5, 2);
  }

  // ---------------------------------------------------------------- bắt đầu
  start(mode) {
    this.active = true; this.signsOn = true;
    if (mode === 'sandbox') {
      this.hero.unlocked = [true, true, true, true]; this.farm.enabled = false; this.farm.setAll('ripe'); UI.setTracker('', ''); this.active = false;
      for (let i = 1; i < 4; i++) UI.setSkillLocked(i, false);
      this.toast('Dùng 4 kỹ năng ở góc phải để đánh bù nhìn gỗ!', 3800); return;
    }
    this.run(async () => { await this.prologue(); await this.act1(); });
  }
  run(fn) { this.running = true; return fn().catch((e) => console.error('story', e)).then(() => { this.running = false; }); }
  lockSkills() { this.hero.unlocked = [true, false, false, false]; for (let i = 1; i < 4; i++) UI.setSkillLocked(i, true); }
  unlockSkill(i) { this.hero.unlocked[i] = true; UI.setSkillLocked(i, false); }

  // ================================================================= MỞ ĐẦU — Chuông chiều đầu tiên
  async prologue() {
    const { hero, world, day, rpg, monsters, farm } = this, K = (a, b) => (touch() ? a : b);
    this.phase = 'intro'; this.signsOn = false; this.lockSkills(); this.lock(true);
    $('veil').style.transitionDuration = '0ms'; $('veil').style.opacity = 1;
    hero.pos.set(-6.5, 0, 7.4); hero.face2({ x: 1, z: 0.25 }); hero.respawnAt = { x: 1.6, z: 8.0 }; this.cam.snap(); day.set(1);
    this.quest('Chuông chiều đầu tiên', () => '', null);
    // dân làng đứng quanh giếng
    const batam = this.npc('batam', { id: 'batam', name: 'Bà Tám', x: 8.0, z: 11.6, flip: -1 });
    const quyet = this.npc('quyet', { id: 'quyet', name: 'Đội trưởng Quyết', x: 11.8, z: 7.6, flip: -1, scale: 1.06 });
    const nong = this.npc('nong', { id: 'nong', name: 'Dân làng', x: 9.6, z: 13.4, flip: -1 });
    const co = this.npc('co', { id: 'co', name: 'Cô Mơ', x: -1.2, z: 13.6, flip: 1 });
    const be = this.npc('be', { id: 'be', name: 'Tí', x: 8.6, z: 6.0, flip: -1, scale: 0.72 });
    for (const n of [batam, quyet, nong, co, be]) n.hide();
    await this.sleep(0.3);
    await Talk.intro(INTRO);
    await this.fade(false, 2000);
    this.phase = 'arrive';
    await this.walkHero(3.1, 9.2, 0.55, 14);
    hero.face2({ x: 1, z: 0.1 });
    await this.sleep(0.5); hero.lying = true; Sound.story('thud'); await this.sleep(1.6);
    for (const [n, x, z] of [[batam, 6.6, 9.2], [nong, 6.9, 11.2], [co, 1.0, 11.4], [be, 5.9, 7.7]]) { n.show(true); n.setPos(n.x, n.z); n.flip = -1; n.walkTo(x, z, 1.7); }
    quyet.show(true); quyet.walkTo(9.6, 8.2, 1.6);
    await this.sleep(3.4);
    await this.say([['dan', 'Kiếm sĩ lửa à? …Nhìn thanh kiếm kia kìa. Vẫn còn đỏ.', 'Dân làng'], ['batam', 'Tránh ra hết đi, đừng đứng sát nó. Lửa bén tay bây giờ.'], ['quyet', '…Đứng xa ra. Chờ xem.']]);
    // chuông chiều đầu tiên
    this.phase = 'bell';
    day.go(1.35, 3); Sound.story('bell'); this.hooks.shake(0.06); await this.sleep(3.6);
    await this.narrate('Đoong… đoong… đoong. Tiếng chuông chiều đầu tiên vang trên Làng Xanh.');
    this.toast('Chuông chiều đã điểm — Quái Tro đang kéo đến!', 3600);
    await this.say([['quyet', 'Chuông chiều! Vào nhà đi, cả làng — mau!']]);
    for (const [n, x, z] of [[batam, 14, 14], [nong, 13, 16], [co, -6, 17], [be, 2, 17.5]]) n.walkTo(x, z, 4.2);
    quyet.walkTo(14.5, 3.4, 2.2);
    monsters.spawn('worm', 11.4, 12.4); await this.sleep(0.9); monsters.spawn('worm', -1.4, 13.6); await this.sleep(0.9); monsters.spawn('worm', 5.0, 15.2);
    await this.narrate('Aric chưa kịp nghĩ gì thì tay đã rút kiếm, chân đã đứng dậy.');
    hero.lying = false; this.lock(false); this.phase = 'tutorial';
    this.quest('Chuông chiều đầu tiên', () => `Hạ lũ Sâu Mục (còn ${monsters.count()})`, () => { const m = monsters.list.find((q) => q.alive); return m ? { x: m.x, z: m.z } : null; });
    this.hint(() => K('Cần trái để đi · chạm nút Chém Nguyệt (đỏ, bên phải) để chém.', 'WASD để đi · J hoặc Space để Chém Nguyệt.'));
    await this.sleep(1.5); await this.until(() => monsters.count() === 0, 120); if (monsters.count()) monsters.retreat();
    this.hint(null); this.finishQuest('Hạ lũ Sâu Mục');
    await this.sleep(1.2);
    this.toast('Trời yên. Làng bình an.', 2800); day.go(1.5, 3);
    // Sư trưởng
    this.phase = 'elder'; this.lock(true); this.target = null; this.quest('Chuông chiều đầu tiên', () => '', null);
    await this.narrate('Aric chống kiếm đứng được một lúc, rồi gối khuỵu xuống lần nữa. Lần này anh không đứng dậy nổi.');
    hero.lying = true; hero.heal(40);
    const elder = this.npc('tuquang', { id: 'tuquang', name: 'Sư trưởng Từ Quang', x: -8.4, z: 5.6, flip: 1 }); this.appear(elder);
    if (world.elder) world.elder.visible = false;
    await this.sleep(0.4); await elder.walkTo(1.9, 8.6, 1.9); elder.faceTo(hero.pos.x, hero.pos.z); elder.say(6);
    hero.lying = false; await this.sleep(0.5);
    await this.say([
      ['tuquang', 'Dậy rồi à? Ăn bát cháo đã. Có thực mới vực được đạo.'], ['aric', '…Tôi không cần cứu. Tôi chỉ cần đi khỏi đây trước khi—'],
      ['tuquang', 'Trước khi ngọn lửa trong con thiêu làng ta? Nó không muốn thiêu ai. Nghe kĩ đi — nó đang kêu đói.'], ['aric', '…Đói?'],
      ['tuquang', 'Lửa nào cũng đói. Lửa đói thì thiêu cả nhà, lửa no thì sưởi cả làng. Con muốn thử cho nó ăn no không?'],
      ['tuquang', 'Cầm lấy. Một chiếc cuốc cũ và một nắm hạt nhỏ, ấm như than hồng. Bắt đầu từ cái này.'],
    ]);
    rpg.add('cuoc'); await this.sleep(0.6); rpg.add('hatlua'); await this.sleep(0.8);
    // gieo hạt cạnh Lửa Làng
    this.phase = 'plant';
    this.quest('Chuông chiều đầu tiên', () => 'Gieo Hạt Giống Của Lửa cạnh Lửa Làng', null);
    await this.say([['tuquang', 'Chỗ nào ấm nhất làng thì hạt giống nằm chỗ đó. Con theo ta ra Lửa Làng.']]);
    elder.walkTo(-0.4, 1.6, 1.8); await this.walkHero(-1.8, -0.3, 0.7, 16); hero.face2({ x: -1, z: -0.2 });
    await this.until(() => !elder.dest, 8);
    await this.say([['tuquang', 'Cuốc một nhát cho đất mềm. Rồi đặt hạt xuống — nhẹ tay, đừng nắm chặt quá.']]);
    await this.work('till', 1.4, { x: MOUND[0], z: MOUND[1] }); await this.work('sow', 1.0, { x: MOUND[0], z: MOUND[1] });
    this.addMound(); rpg.take('hatlua'); Sound.story('quest'); this.pulse = 0.4;
    this.toast('Hạt Giống Của Lửa đã được gieo.', 2600); await this.sleep(1.2);
    await this.say([['tuquang', 'Muốn dạy lửa biết no, trước hết hãy nuôi một hạt giống.'], ['aric', '…Con chưa từng cầm cuốc.'],
      ['tuquang', 'Mai con sang nông trại phía đông, tìm Bà Tám. Bà dữ miệng nhưng không dữ lòng. Bà sẽ dạy — dạy rất lớn tiếng.']]);
    elder.walkTo(-9.5, 5.2, 1.9); this.finishQuest('Chuông chiều đầu tiên'); await this.sleep(2.2); elder.show(false);
    // đêm
    this.phase = 'night'; day.go(2, 4); await this.sleep(2.6); await this.fade(true, 1600);
    await this.narrate('Đêm đó Lửa Làng chập chờn như đang thở. Dưới đất, hạt giống khẽ ấm lên.');
    this.letters.push(1);
    await Talk.letter({ to: 'Gửi bà con Đồng Vàng,', body: 'tôi chưa dám ký tên ở cuối thư này.\n\nTôi đang ở một ngôi làng có cái giếng, có đàn gà, và có một bà dọa sẽ bắt tôi đi bộ ra khỏi làng nếu tôi đốt ruộng bà.\n\nTôi nghĩ bà nói thật.', sign: '(chưa ký tên)' });
    await Talk.card('Hồi 1 — Mùa Gieo', '“Một nắng hai sương”', 3400);
    // sáng hôm sau
    day.set(0); hero.pos.set(1.6, 0, 8.4); hero.face2({ x: 1, z: 0.2 }); hero.hp = hero.maxHp; hero.en = hero.maxEn; this.cam.snap();
    for (const n of [quyet, nong, co, be]) n.show(true);
    batam.show(false); nong.setPos(3.4, 11.8); co.setPos(-5.4, 3.2); be.setPos(-1.6, 3.0); quyet.setPos(9.9, 6.8); nong.flip = co.flip = 1;
    this.signsOn = true; await this.fade(false, 1600); this.lock(false);
  }

  // ================================================================= HỒI 1 — Mùa Gieo
  async act1() {
    const { hero, farm, rpg, day, monsters } = this;
    this.phase = 'meetBatam'; this.dayNo = 1;
    const batam = this.npcs.by.batam; batam.setPos(28.0, 0.9); batam.flip = -1; this.appear(batam); batam.show(true);
    this.quest('Chiếc cuốc đầu tiên', () => 'Tìm Bà Tám ở nông trại phía đông (đi theo đường chính ra khỏi làng)', () => ({ x: batam.x, z: batam.z }));
    this.toast('Sáng hôm sau. Đường chính chạy thẳng ra nông trại phía đông.', 3600);
    this.talkOk.batam = true; await this.event('talk_batam'); this.talkOk.batam = false; this.target = null;
    this.lock(true); batam.faceTo(hero.pos.x, hero.pos.z); batam.say(8); hero.face2({ x: batam.x - hero.pos.x, z: batam.z - hero.pos.z });
    await this.say([
      ['batam', 'Cậu là cái người ngã ngoài giếng hôm qua đấy hả? Nghe nói cậu có lửa.'], ['aric', '…Vâng. Tôi sẽ không—'],
      ['batam', 'Cậu mà đốt ruộng tôi thì cậu đi bộ ra khỏi làng đấy. Giờ cầm cuốc cho đúng — tay trái ở dưới. Một nắng hai sương mới có hạt gạo.'],
      ['batam', 'Ba thửa này cho cậu mượn. Hạt giống đây, bình tưới đây. Nước múc ở mương phía bắc, đừng có đổ lung tung. Tối thì nằm tạm kho thóc cho gần ruộng.'],
    ]);
    rpg.add('hat', 10); await this.sleep(0.5); rpg.add('binh'); farm.can = 3; await this.sleep(0.5); this.lock(false);
    this.finishQuest('Chiếc cuốc đầu tiên'); hero.respawnAt = { x: 27.2, z: 1.4 };   // gục ngã thì được đưa về kho thóc cạnh ruộng
    for (;;) {
      this.phase = 'day' + this.dayNo;
      if (farm.plots.some((p) => p.state === 'ripe')) { await this.harvestDay(); break; }
      await this.careDay();
      await this.dusk();
      await this.night();
    }
    await this.finale();
    await this.freeLoop();
  }

  // việc đồng áng trong ngày: cuốc → gieo → tưới cho đến khi cả ba thửa đã tưới
  choresDone() { return this.farm.plots.every((p) => p.wet && ['sown', 'sprout', 'growing', 'ripe'].includes(p.state)); }
  careObjective() {
    const P = this.farm.plots, n = (f) => P.filter(f).length, live = ['sown', 'sprout', 'growing'];
    const till = n((p) => ['fallow', 'ash', 'stubble'].includes(p.state)), sow = n((p) => p.state === 'tilled'), wet = n((p) => live.includes(p.state) && !p.wet);
    const parts = []; if (till) parts.push(`cuốc ${till} thửa`); if (sow) parts.push(`gieo ${sow} thửa`); if (wet) parts.push(`tưới ${wet} thửa`);
    if (this.farm.can <= 0 && (wet || n((p) => p.state === 'sown' && !p.wet))) parts.push('(bình hết nước — múc ở mương)');
    return parts.length ? 'Việc hôm nay: ' + parts.join(', ') : 'Xong việc đồng áng. Chiều sắp xuống…';
  }
  nextPlotTarget() {
    const P = this.farm.plots, h = this.hero, need = P.filter((p) => ['fallow', 'ash', 'stubble', 'tilled'].includes(p.state) || (['sown', 'sprout', 'growing'].includes(p.state) && !p.wet));
    if (!need.length) return null;
    if (this.farm.can <= 0 && need.every((p) => ['sown', 'sprout', 'growing'].includes(p.state))) return { x: h.pos.x, z: -9.2 };
    let best = need[0], bd = 1e9; for (const p of need) { const d = Math.hypot(p.cx - h.pos.x, p.cz - h.pos.z); if (d < bd) { bd = d; best = p; } }
    return { x: best.cx, z: best.cz };
  }
  async careDay(first) {
    const { farm, rpg } = this;
    // luôn đủ hạt để gieo lại mọi thửa đang trống (mỗi thửa 2 hạt) — tránh kẹt khi quái phá hết ruộng
    const need = farm.plots.filter((p) => ['fallow', 'ash', 'stubble', 'tilled'].includes(p.state)).length * 2, want = Math.max(4, need);
    if (rpg.count('hat') < want) rpg.add('hat', want - rpg.count('hat'), true);
    this.quest('Một nắng hai sương', () => this.careObjective(), () => (this.choresDone() ? null : this.nextPlotTarget()));
    if (!this.raidNo) this.hint(() => { const near = farm.at(this.hero.pos.x, this.hero.pos.z, 1.2); return near && farm.plots.some((p) => ['fallow', 'tilled'].includes(p.state)) ? (touch() ? 'Chạm nút hành động bên phải để cuốc, gieo, tưới.' : 'Bấm E để cuốc, gieo, tưới.') : null; });
    await this.until(() => this.choresDone(), this.free ? 300 : 1e9);
    this.hint(null);
    this.toast(this.choresDone() ? 'Xong việc đồng áng. Chiều xuống rồi…' : 'Trời đã về chiều…', 2800);
  }

  async dusk() {
    const { monsters, day, farm, hero } = this;
    this.phase = 'dusk' + this.raidNo; day.go(1, 5); await this.sleep(5.5);
    this.raidNo++; const n = this.raidNo;
    Sound.story('bell'); this.toast('Chuông chiều đã điểm — Quái Tro đang kéo đến!', 3600); this.hooks.shake(0.05);
    this.quest('Giữ ruộng', () => (monsters.count() ? `Quái Tro đang phá ruộng — hạ chúng (còn ${monsters.count()})` : 'Trời yên…'), () => { const m = monsters.list.find((q) => q.alive && !q.sac && !q.K.fly); return m ? { x: m.x, z: m.z } : null; });
    this.hint(() => (n === 1 ? (touch() ? 'Quái cắn phá ruộng — chạy tới và chém chúng! (Chém: nút đỏ)' : 'Quái cắn phá ruộng — chạy tới và chém chúng! (J / Space)') : null));
    const spawn = (kind, o = {}) => { if (kind === 'crow') { const pl = farm.pickTarget(40, -5); const x = pl ? pl.x : 40 + rand(-6, 6); return monsters.spawn('crow', x + rand(-3, 3), -16 - rand(0, 2), { y: 2.7 }); } return monsters.spawn(kind, 62.5 + rand(0, 1.8), rand(-0.6, 1.0)); };
    let fox = null;
    const lvl = this.rpg.level;
    if (n === 2) { // đợt có Cáo Đuôi Lửa
      fox = spawn('fox'); this.toast('Cáo Đuôi Lửa! Nó chạy tới đâu, lửa theo tới đó — dập lửa bằng nước (E).', 4200);
      await this.sleep(1.6); spawn('worm'); await this.sleep(2.2); spawn('worm'); await this.sleep(2); spawn('rat');
    } else {
      const W = n === 1 ? { worm: 3, rat: 2, crow: 2 } : { worm: 2 + Math.floor(lvl / 2), rat: 1 + (lvl > 3 ? 1 : 0), crow: 1 + (lvl > 2 ? 1 : 0) };
      const list = []; for (const [k, c] of Object.entries(W)) for (let i = 0; i < c; i++) list.push(k);
      list.sort(() => Math.random() - 0.5);
      if (!this.free && n > 2 && lvl >= 3 && Math.random() < 0.3) list.unshift('fox');
      for (const k of list) { spawn(k); await this.sleep(k === 'crow' ? 1.3 : 2.2); }
    }
    await this.until(() => monsters.count() === 0 && farm.totalFires() === 0, 170);
    if (monsters.count()) { monsters.retreat(); this.toast('Trời tối hẳn — Quái Tro lùi vào bóng tối.', 2800); }
    this.hint(null); await this.sleep(1.0);
    if (n === 2 && fox && !fox.alive) await this.batamLine();
    const ruined = farm.plots.filter((p) => !['sown', 'sprout', 'growing', 'ripe'].includes(p.state)).length;
    this.toast(ruined ? 'Ruộng có thửa bị phá — sáng mai gieo lại.' : 'Trời yên. Làng bình an.', 3000);
    await this.sleep(2.4);
  }
  // sau đợt cáo: lời tử tế đầu tiên của Bà Tám
  async batamLine() {
    const { hero } = this, batam = this.npcs.by.batam; this.lock(true);
    batam.setPos(hero.pos.x - 6, Math.min(hero.pos.z + 2.4, 1.2)); this.appear(batam); batam.show(true); await batam.walkTo(hero.pos.x - 1.7, hero.pos.z + 0.4, 1.9);
    batam.faceTo(hero.pos.x, hero.pos.z); hero.face2({ x: -1, z: 0.3 }); await this.sleep(1.0);
    await this.say([['batam', '…'], ['batam', 'Cậu nhớ rửa mặt trước khi vào ăn cơm.']]);
    await this.narrate('Đó là lời tử tế đầu tiên của bà.'); this.lock(false);
    batam.walkTo(28, 0.9, 1.9);
  }

  async night() {
    const { farm, hero, day, rpg } = this;
    this.phase = 'night' + this.dayNo; day.go(2, 3); await this.sleep(3.4); await this.fade(true, 1300);
    farm.newDay(); this.dayNo++; day.set(0); this.dummyToday = 0;
    hero.pos.set(27.2, 0, 1.2); hero.face2({ x: 1, z: 0 }); hero.hp = hero.maxHp; hero.en = hero.maxEn; hero.lying = false; this.cam.snap();
    const sprouts = farm.plots.filter((p) => p.state === 'sprout').length, ripe = farm.plots.filter((p) => p.state === 'ripe').length;
    await this.sleep(0.4); await this.fade(false, 1300);
    this.toast(ripe ? `Lúa đã chín vàng ở ${ripe} thửa!` : sprouts ? `Mầm đã nhú ở ${sprouts} thửa ruộng.` : `Sáng ngày ${this.dayNo}.`, 3400); Sound.story('dawn');
  }

  // ---------------------------------------------------------------- ngày gặt: gặt → Sư trưởng dạy Cầu Lửa → đốt rơm → trùm Mẹ Sâu Mục
  async harvestDay() {
    const { farm, hero, rpg, monsters, day } = this;
    this.phase = 'harvest';
    const left = () => farm.plots.filter((p) => p.state === 'ripe').length;
    this.quest('Vụ gặt đầu tiên', () => (left() ? `Thu hoạch lúa chín (còn ${left()} thửa)` : 'Đã gặt xong.'), () => { const p = farm.plots.find((q) => q.state === 'ripe'); return p ? { x: p.cx, z: p.cz } : null; });
    this.hint(() => (touch() ? 'Đứng trong thửa lúa chín, chạm nút hành động để gặt.' : 'Đứng trong thửa lúa chín, bấm E để gặt.'));
    this.mustBurn = true; farm.lockStubble = true;
    await this.until(() => left() === 0);
    this.hint(null); await this.sleep(1.2);
    // Sư trưởng tới thăm ruộng
    const elder = this.npc('tuquang', { id: 'tuquang', name: 'Sư trưởng Từ Quang', x: 22, z: 1.2, flip: 1 }), batam = this.npcs.by.batam;
    elder.setPos(hero.pos.x - 7, 1.0); this.appear(elder); elder.show(true); this.lock(true);
    await elder.walkTo(hero.pos.x - 1.8, hero.pos.z + 0.3, 2.0); elder.faceTo(hero.pos.x, hero.pos.z); hero.face2({ x: -1, z: 0.1 });
    batam.setPos(hero.pos.x + 3.4, 1.0); this.appear(batam); batam.show(true); batam.walkTo(hero.pos.x + 1.8, hero.pos.z + 0.4, 1.7);
    await this.sleep(1.6);
    await this.say([
      ['tuquang', 'Lúa chín rồi. Hạt lúa nặng hay nhẹ, con?'], ['aric', 'Nhỏ hơn con tưởng. …Nhưng nặng hơn.'],
      ['tuquang', 'Phần rơm còn lại, trả cho đất bằng lửa. Nhưng đừng đốt như cách xưa của con. Lửa nhỏ, có tên, có chỗ để đi.'],
      ['aric', '…Lửa của con chưa bao giờ nhỏ được.'], ['tuquang', 'Lửa lớn chỉ là lửa nhỏ chưa được ai dạy. Thử đi.'],
      ['batam', 'Rơm của tôi đấy nhé! Cháy lan sang thửa khác là cậu đi bộ ra khỏi làng.'], ['tuquang', 'Cầu Lửa. Bắn vào đúng thửa rơm đã gặt, và đứng xa ra.'],
    ]);
    this.unlockSkill(1); Sound.story('level'); this.toast('Học được kĩ năng mới: Cầu Lửa', 3400); await this.sleep(0.6);
    this.lock(false); elder.walkTo(hero.pos.x - 9, 1.0, 1.8); batam.walkTo(28.0, 0.9, 1.9);
    farm.lockStubble = false;
    this.quest('Trả rơm cho đất', () => (farm.plots.some((p) => p.state === 'stubble') ? `Dùng Cầu Lửa đốt rơm (còn ${farm.plots.filter((p) => p.state === 'stubble').length} thửa) — đứng xa rồi bắn vào thửa` : 'Rơm đang cháy…'), () => { const p = farm.plots.find((q) => q.state === 'stubble'); return p ? { x: p.cx, z: p.cz } : null; });
    this.hint(() => (touch() ? 'Chạm nút Cầu Lửa (cam) rồi bắn vào thửa rơm: lửa nổ sẽ đốt rơm thành tro.' : 'Bấm K (Cầu Lửa) và bắn vào thửa rơm: lửa nổ sẽ đốt rơm thành tro.'));
    await this.sleep(2.2); elder.show(false);
    await this.until(() => !farm.plots.some((p) => p.state === 'stubble' || p.state === 'burning'));
    this.hint(null); this.mustBurn = false; this.finishQuest('Vụ gặt đầu tiên'); await this.sleep(1.2);
    this.toast('Tro ấm giữ lại trong đất. Thửa này sẽ cho nhiều lúa hơn.', 3400);
    await this.sleep(2.4);
    await this.bossDusk();
    await this.night();
  }

  async bossDusk() {
    const { monsters, day, hero, farm } = this;
    this.phase = 'boss'; day.go(1.2, 5); await this.sleep(5.4);
    Sound.story('bell'); this.toast('Chuông chiều đã điểm — đêm trước lễ cúng đầu mùa.', 3600); await this.sleep(2.6);
    this.lock(true); this.focus(PADDY[0], PADDY[1]); await this.sleep(1.4);
    this.toast('Mặt đất rung lên — có thứ gì đó đang trồi lên giữa ruộng lúa nước!', 4200); Sound.story('rumble'); this.hooks.shake(0.2);
    const m = monsters.spawn('mother', PADDY[0], PADDY[1], { exact: true, leash: [49.6, 55.8, -8.0, -2.0] });
    await this.sleep(3.2); this.focus(null); this.lock(false);
    this.quest('Mẹ Sâu Mục', () => (m.phase === 1 ? 'Phá hai bọc trứng xanh trên lưng Mẹ Sâu Mục trước!' : 'Hạ Mẹ Sâu Mục — nó đang nổi điên!'), () => (m.alive ? { x: m.x, z: m.z } : null));
    this.hint(() => (m.alive && m.phase === 1 ? 'Chém / bắn vào hai bọc trứng trên lưng nó. Tránh vòng đỏ dưới chân!' : null));
    await this.until(() => !m.alive); this.hint(null);
    this.hooks.flash && this.hooks.flash(0.2); await this.sleep(2.2);
    // Đội trưởng Quyết
    const q = this.npcs.by.quyet; this.lock(true);
    q.setPos(hero.pos.x - 9, Math.min(hero.pos.z, 1.0)); this.appear(q); q.show(true); await q.walkTo(hero.pos.x - 1.9, hero.pos.z + 0.4, 2.4); q.faceTo(hero.pos.x, hero.pos.z);
    await this.say([['quyet', 'Tôi nghe tiếng gầm từ tận cổng làng. Anh hạ nó một mình?'], ['aric', '…Tôi đứng ở ruộng.'],
      ['quyet', 'Ở đây không ai hỏi anh từ đâu tới. Chỉ hỏi chiều nay chuông điểm, anh đứng ở đâu.'], ['quyet', 'Anh đứng ở ruộng. Vậy là đủ để tôi nhớ tên anh, Aric.']]);
    this.lock(false); q.walkTo(hero.pos.x - 10, 1.0, 2.4); this.finishQuest('Mẹ Sâu Mục');
    this.toast('Mẹ Sâu Mục đã ngã. Mai là lễ cúng đầu mùa.', 3200); await this.sleep(3);
  }

  // ---------------------------------------------------------------- lễ cúng đầu mùa, thư số 2, hết Hồi 1
  async finale() {
    const { hero, rpg, day, world, farm } = this;
    this.phase = 'ceremony';
    const elder = this.npc('tuquang', { id: 'tuquang', name: 'Sư trưởng Từ Quang', x: PLAZA_C[0] + 0.2, z: PLAZA_C[1] + 1.2, flip: 1 });
    elder.setPos(PLAZA_C[0] + 0.3, PLAZA_C[1] + 2.0); this.appear(elder); elder.show(true); elder.flip = -1;
    this.ceremonyReady = true; if (rpg.count('lua') < 1) rpg.add('lua', 3, true);
    this.quest('Cúng đầu mùa', () => `Mang lúa (${rpg.count('lua')}) tới Sân thiền trên đồi phía tây để cúng đầu mùa`, () => ({ x: PLAZA_C[0], z: PLAZA_C[1] + 1.8 }));
    this.hint(() => (hero.pos.x > -10 ? 'Đường lên Sân thiền: đi về phía tây, qua Lửa Làng, lên đồi.' : null));
    await this.event('ceremony'); this.hint(null); this.ceremonyReady = false; this.lock(true); this.target = null;
    hero.face2({ x: elder.x - hero.pos.x, z: elder.z - hero.pos.z }); elder.faceTo(hero.pos.x, hero.pos.z);
    await this.say([['tuquang', 'Lúa đầu mùa đấy. Con đặt xuống trước Lửa Làng, không cần nói gì cả.']]);
    const n = Math.min(rpg.count('lua'), 6); rpg.take('lua', n); await this.narrate(`Aric đặt ${n} bó lúa đầu tiên xuống sân thiền. Gió dừng lại một nhịp.`);
    // chuông, Lửa Làng bừng sáng
    Sound.story('ceremony'); this.focus(world.fires[0].x, world.fires[0].z); this.pulse = 1.0; this.hooks.flash && this.hooks.flash(0.12);
    await this.sleep(2.8); rpg.addWarm(25); this.pulse = 0.6; await this.sleep(1.4);
    this.hooks.shake(0.18); Sound.story('roar');
    await this.narrate('Từ phía thung lũng, một tiếng gầm nghèn nghẹn vọng lại… như thể có ai đó cũng đang đói.');
    this.focus(null); await this.sleep(0.4);
    await this.say([['tuquang', 'Hôm nay con cho lửa ăn bát cơm đầu tiên. Nó ợ một tiếng rồi đấy.']]);
    this.sproutMound(); Sound.story('level'); this.toast('Hạt Giống Của Lửa vừa nảy chồi.', 3600); await this.sleep(2.4);
    this.toast(`Độ No Ấm của Làng: ${Math.round(rpg.warm)}`, 3200);
    await this.sleep(2.4); this.lock(false);
    this.finishQuest('Cúng đầu mùa'); this.lock(true);
    await this.fade(true, 1400);
    this.letters.push(2);
    await Talk.letter({ to: 'Gửi bà con Đồng Vàng,', body: 'hôm nay tôi gặt vụ đầu tiên trong đời.\n\nHạt lúa nhỏ hơn tôi tưởng. Nặng hơn tôi tưởng.', sign: 'A.' });
    await Talk.card('Hết Hồi 1 — Mùa Gieo', 'Hồi 2 — Mùa Lớn: sắp có. Làng vẫn mở cho bạn tiếp tục chăm ruộng và giữ làng.', 4600);
    day.set(0); hero.pos.set(PLAZA_C[0] + 1.2, 0, PLAZA_C[1] + 3.4); this.cam.snap(); await this.fade(false, 1400); this.lock(false);
    elder.walkTo(PLAZA_C[0] + 0.3, PLAZA_C[1] + 2.0, 1); this.talkOk.tuquang = false;
  }

  // ---------------------------------------------------------------- sau Hồi 1: chơi tự do (vẫn có ngày, đợt quái, kinh nghiệm)
  async freeLoop() {
    this.free = true; this.phase = 'free'; this.signsOn = true;
    this.quest('Làng Xanh — chơi tự do', () => 'Chăm ruộng, giữ làng, lên cấp. (Hồi 2 — Mùa Lớn: sắp có)', null);
    for (;;) {
      if (this.farm.plots.some((p) => p.state === 'ripe')) { this.quest('Làng Xanh — chơi tự do', () => 'Lúa chín rồi: thu hoạch, rồi đốt rơm bằng Cầu Lửa.', null); await this.until(() => !this.farm.plots.some((p) => p.state === 'ripe'), 240); }
      else await this.careDay();
      await this.dusk(); await this.night();
    }
  }

  // ---------------------------------------------------------------- sổ tay (Q)
  bookHTML(tab) {
    const rpg = this.rpg, hero = this.hero, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    if (tab === 'bag') {
      const rows = Object.keys(rpg.items).map((id) => `<div class="row"><span>${esc(ITEMS[id]?.n || id)}${ITEMS[id]?.key ? ' <small class="muted">(vật quan trọng)</small>' : ''}<br><small class="muted">${esc(ITEMS[id]?.d || '')}</small></span><b>${ITEMS[id]?.key ? '' : '×' + rpg.items[id]}</b></div>`).join('');
      return `<h4>Túi đồ</h4>${rows || '<p class="muted">Chưa có gì.</p>'}<div class="row"><span>Bình tưới</span><b>${this.farm.can}/3</b></div>`;
    }
    if (tab === 'hero') {
      const need = rpg.need(), sk = ['Chém Nguyệt', 'Cầu Lửa', 'Lướt Gió', 'Phượng Hoàng Bùng Nổ'];
      const kills = Object.entries(rpg.kills).map(([k, v]) => `${esc(k)} ×${v}`).join(' · ') || 'chưa hạ con nào';
      return `<h4>Aric, Kiếm sĩ Lửa — cấp ${rpg.level}</h4>
        <div class="row"><span>Kinh nghiệm</span><b>${rpg.exp}${need ? ' / ' + need : ' (tối đa)'}</b></div>
        <div class="row"><span>Máu · Năng lượng</span><b>${hero.maxHp} · ${hero.maxEn}</b></div>
        <div class="row"><span>Sát thương</span><b>+${Math.round((hero.dmgMul - 1) * 100)}%</b></div>
        <div class="row"><span>Độ No Ấm của Làng</span><b>${Math.round(rpg.warm)}</b></div>
        <h4>Kĩ năng</h4><ul>${sk.map((n, i) => `<li class="${hero.unlocked[i] ? '' : 'done'}">${n}${hero.unlocked[i] ? '' : ' — chưa học (Hồi ' + (i + 1) + ')'}</li>`).join('')}</ul>
        <h4>Đã hạ</h4><p class="muted">${kills}</p>`;
    }
    const act = this.title ? `<h4>${esc(this.title)}</h4><ul><li>${esc((this.objFn ? this.objFn() : '') || '…')}</li></ul>` : '<p class="muted">Chưa có nhiệm vụ.</p>';
    const done = this.done.length ? `<h4>Đã xong</h4><ul>${this.done.map((d) => `<li class="done">${esc(d)}</li>`).join('')}</ul>` : '';
    const L = ['', 'Gửi bà con Đồng Vàng, tôi chưa dám ký tên ở cuối thư này. Tôi đang ở một ngôi làng có cái giếng, có đàn gà, và có một bà dọa sẽ bắt tôi đi bộ ra khỏi làng nếu tôi đốt ruộng bà. Tôi nghĩ bà nói thật.', 'Hôm nay tôi gặt vụ đầu tiên trong đời. Hạt lúa nhỏ hơn tôi tưởng. Nặng hơn tôi tưởng.'];
    const letters = this.letters.length ? `<h4>Thư gửi Đồng Vàng</h4>${this.letters.map((i) => `<div class="letter">${esc(L[i])}</div>`).join('')}` : '';
    return act + done + letters;
  }

  // ---------------------------------------------------------------- tiện ích kiểm thử
  debug() { return { phase: this.phase, title: this.title, obj: this.objFn ? this.objFn() : '', day: this.dayNo, raids: this.raidNo, free: this.free, cine: this.cine, running: this.running, talk: this.talkOk, timers: this.timers.length, waits: this.waits.length, letters: this.letters.length, done: this.done }; }
}
