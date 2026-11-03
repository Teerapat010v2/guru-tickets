// ลิงก์แผนที่ของสถานที่ (Google Maps / Apple Maps / Waze / ลิงก์สั้น maps.app.goo.gl ฯลฯ) — เก็บแยกจากที่อยู่
// '' = ไม่ใส่ · null = ไม่ถูกต้อง · ไม่งั้นคืนลิงก์ที่ตัดช่องว่างแล้ว
// รับเฉพาะ http/https (กัน javascript:, data: ที่จะกลายเป็นลิงก์อันตรายในหน้าเว็บและอีเมล) และไม่มีช่องว่างกลางลิงก์
export function cleanMapUrl(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (s.length > 500 || /\s/.test(s)) return null;
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:' ? s : null; } catch { return null; }
}
