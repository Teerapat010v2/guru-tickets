import type http from 'node:http';
import { COOKIE } from '../config.ts';

// no-store: ข้อมูลหลังล็อกอินห้ามถูกแคชโดย proxy/เบราว์เซอร์ที่ใช้ร่วมกัน · nosniff: เบราว์เซอร์ห้ามเดาชนิดไฟล์เอง
export const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(JSON.stringify(body));
  return true;
};
// IP ของผู้ใช้: ผ่าน Next/Cloudflare (ต่อจาก localhost) ใช้ค่าที่ proxy ส่งมา · ต่อตรงใช้ที่อยู่ของ socket (ไม่เชื่อ header จากภายนอก)
// TRUST_PROXY=1 (Render หลัง Vercel: socket เป็น IP ของ proxy ทุกคนจะถูกนับเป็นคนเดียว) เชื่อ x-forwarded-for ตัวแรก — ปลอมได้ ใช้เฉพาะช่วงทดลอง
export const clientIp = (req: http.IncomingMessage) => {
  const a = req.socket.remoteAddress ?? '';
  if (process.env.TRUST_PROXY !== '1' && !/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a)) return a;
  const f = req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for'];
  return String((Array.isArray(f) ? f[0] : f) ?? a).split(',')[0].trim().slice(0, 64) || a;
};
// ข้อมูลจากเบราว์เซอร์ไม่น่าเชื่อถือ: จำกัดขนาด (ภาษาไทย 1 ตัว = 3 ไบต์ ข้อความ 2000 ตัวจึงเกิน 4 KB) และถ้า JSON เสียให้ถือว่าว่าง
// max: ลายเซ็นเป็นรูป PNG แบบ base64 จึงต้องใหญ่กว่าข้อความทั่วไป · คำสั่งที่แนบรูปได้ใช้ PHOTO_BODY
export const PHOTO_BODY = 4_000_000;
export const readJson = (req: http.IncomingMessage, max = 262144) => new Promise<Record<string, any>>(resolve => {
  let s = '';
  req.on('data', c => { s += c; if (s.length > max) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
});
export const sessionToken = req => (req.headers.cookie ?? '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1] ?? null;
export const cookie = (value, maxAge) => `${COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`;
