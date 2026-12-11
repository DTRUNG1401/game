/* Tiến trình nhân vật: kinh nghiệm, cấp độ, túi đồ, Độ No Ấm của làng. Toàn bộ trạng thái là dữ liệu thuần (toJSON/fromJSON) để sau này lưu game. */
export const LEVEL_EXP = { 2: 30, 3: 80, 4: 150, 5: 250, 6: 380, 7: 540, 8: 740, 9: 980, 10: 1260, 11: 1600, 12: 2000 }; // kinh nghiệm cộng dồn để đạt cấp
export const MAX_LEVEL = 12;
export const ITEMS = {
  hat: { n: 'Hạt giống lúa', d: 'Gieo vào thửa đã cuốc.' },
  lua: { n: 'Lúa', d: 'Mẻ lúa gặt được. Để dành cúng đầu mùa.' },
  tro: { n: 'Tro Mịn', d: 'Rắc khi gieo: thửa ruộng cho nhiều lúa hơn.' },
  trotinh: { n: 'Tro Tinh', d: 'Tro quý rơi từ quái tinh nhuệ. Dùng ở các hồi sau.' },
  hatlua: { n: 'Hạt Giống Của Lửa', d: 'Hạt giống kì lạ, hơi ấm như than hồng.', key: true },
  cuoc: { n: 'Chiếc cuốc', d: 'Cán gỗ cũ của Sư trưởng. Tay trái ở dưới.', key: true },
  binh: { n: 'Bình tưới', d: 'Múc nước ở mương, tưới được ba thửa.', key: true },
};

export class Rpg {
  constructor(hero, hooks = {}) {
    this.hero = hero; this.hooks = hooks;
    this.level = 1; this.exp = 0; this.items = {}; this.warm = 0; this.flags = {}; this.kills = {};
    this.apply(false);
  }
  need(lv = this.level + 1) { return LEVEL_EXP[lv]; }
  // phần trăm tiến độ tới cấp kế tiếp (0..1); cấp tối đa thì đầy
  progress() {
    const a = LEVEL_EXP[this.level] || 0, b = LEVEL_EXP[this.level + 1];
    return b ? Math.max(0, Math.min(1, (this.exp - a) / (b - a))) : 1;
  }
  // chỉ số theo cấp: +10 máu, +5 năng lượng, +4% sát thương mỗi cấp
  apply(full) {
    const h = this.hero, lv = this.level;
    h.maxHp = 100 + 10 * (lv - 1); h.maxEn = 100 + 5 * (lv - 1); h.dmgMul = 1 + 0.04 * (lv - 1);
    if (full) { h.hp = h.maxHp; h.en = h.maxEn; } else { h.hp = Math.min(h.hp, h.maxHp); h.en = Math.min(h.en, h.maxEn); }
  }
  gainExp(n, x, z, why) {
    if (!(n > 0)) return;
    this.exp += n;
    if (this.hooks.exp) this.hooks.exp(n, x, z, why);
    let up = 0;
    while (this.level < MAX_LEVEL && this.exp >= LEVEL_EXP[this.level + 1]) { this.level++; up++; }
    if (up) { this.apply(true); if (this.hooks.levelUp) this.hooks.levelUp(this.level); }
    if (this.hooks.change) this.hooks.change();
  }
  count(id) { return this.items[id] || 0; }
  has(id) { return this.count(id) > 0; }
  add(id, n = 1, quiet = false) { this.items[id] = this.count(id) + n; if (!quiet && this.hooks.item) this.hooks.item(id, n); if (this.hooks.change) this.hooks.change(); }
  take(id, n = 1) { if (this.count(id) < n) return false; this.items[id] -= n; if (this.items[id] <= 0) delete this.items[id]; if (this.hooks.change) this.hooks.change(); return true; }
  addWarm(n) { this.warm = Math.max(0, Math.min(100, this.warm + n)); if (this.hooks.change) this.hooks.change(); }
  toJSON() { return { level: this.level, exp: this.exp, items: this.items, warm: this.warm, flags: this.flags, kills: this.kills }; }
  fromJSON(d) { Object.assign(this, { level: d.level, exp: d.exp, items: d.items || {}, warm: d.warm || 0, flags: d.flags || {}, kills: d.kills || {} }); this.apply(false); if (this.hooks.change) this.hooks.change(); }
}
