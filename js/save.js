/* Lưu và nạp game (localStorage). Dữ liệu: chương hiện tại, trang sổ đã nhặt, ký ức đã đốt, cấp đèn, đồng hành, chiêu đã mở. */
const KEY = 'nguoi-giu-ngon-den-save-v1';
export const Save = {
  has() { try { return !!localStorage.getItem(KEY); } catch (_) { return false; } },
  read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } },
  write(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (_) { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch (_) { /* bỏ qua */ } },
};
