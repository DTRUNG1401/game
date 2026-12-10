/* Trạng thái ký ức: cái nào đã bị đốt, cờ thế giới đang bật. Có thể lưu/nạp (dùng cho giai đoạn lưu game). */
import { MEMORIES, LOCKED_MEMORY } from './data/memories.js';

export class Memory {
  constructor() { this.burned = new Set(); this.chapter = 0; }
  all() { return MEMORIES; }
  locked() { return LOCKED_MEMORY; }
  isBurned(id) { return this.burned.has(id); }
  flag(name) { return MEMORIES.some((m) => m.flag === name && this.burned.has(m.id)); }
  // Chọn ngẫu nhiên tối đa n ký ức còn nguyên và được phép đốt ở chương hiện tại.
  choices(n = 3, { ignoreChapter = false } = {}) {
    const pool = MEMORIES.filter((m) => !this.burned.has(m.id) && (ignoreChapter || m.fromChapter <= this.chapter));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, n);
  }
  burn(id) { if (MEMORIES.some((m) => m.id === id)) this.burned.add(id); }
  restore(id) { this.burned.delete(id); }
  restoreAll() { this.burned.clear(); }
  toJSON() { return { burned: [...this.burned], chapter: this.chapter }; }
  load(d) { this.burned = new Set((d && d.burned) || []); this.chapter = (d && d.chapter) || 0; }
}
