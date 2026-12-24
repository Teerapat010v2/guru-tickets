import type http from 'node:http';
import { COOKIE } from '../config.ts';

// no-store: ข้อมูลหลังล็อกอินห้ามถูกแคชโดย proxy/เบราว์เซอร์ที่ใช้ร่วมกัน · nosniff: เบราว์เซอร์ห้ามเดาชนิดไฟล์เอง
export const send = (res, code, body, headers = {}) => {
  const out = JSON.stringify(body);   // แปลงก่อนส่งหัว: แปลงไม่ได้ (ใหญ่เกิน) ยังตอบ 500 ได้
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(out);
  return true;
};
// IP ของผู้ใช้ (ใช้นับครั้งที่ล็อกอินผิด): เชื่อ header เฉพาะเมื่อคำขอมาจาก proxy ในเครื่องเดียวกัน (Caddy → Next → API = loopback)
// และอ่านเฉพาะ X-Real-IP ที่ Caddy ตั้งให้จากการตรวจแล้ว (Caddy เชื่อ CF-Connecting-IP เฉพาะคำขอที่มาจากช่วง IP ของ Cloudflare)
// ต่อตรงเข้า API ได้จากเครื่องอื่น = ใช้ที่อยู่ของ socket เสมอ ไม่เชื่อ header ที่ผู้เรียกใส่เอง (เดิม TRUST_PROXY=1 เชื่อทุกคน → ปลอม IP หลบตัวจำกัดได้)
export const clientIp = (req: http.IncomingMessage) => {
  const a = req.socket.remoteAddress ?? '';
  if (!/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a)) return a;
  const h = req.headers['x-real-ip'], v = String((Array.isArray(h) ? h[0] : h) ?? '').trim();
  return /^[0-9a-fA-F:.]{3,45}$/.test(v) ? v : a;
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
