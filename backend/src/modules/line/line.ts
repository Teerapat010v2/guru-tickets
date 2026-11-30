// LINE Messaging API: ส่งแจ้งเตือนเข้า LINE ของผู้ใช้ที่ผูกบัญชีแล้ว + ตรวจลายเซ็น webhook
// ตั้งค่าใน .env: LINE_CHANNEL_TOKEN (Channel access token) · LINE_CHANNEL_SECRET · LINE_OA_ID (เช่น @guruit ใช้แสดงในหน้าเว็บ)
import { createHmac, timingSafeEqual } from 'node:crypto';

export const lineEnabled = () => !!process.env.LINE_CHANNEL_TOKEN;

export async function pushLine(to, text) {
  if (!lineEnabled() || !to) return false;
  const r = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}` },
    body: JSON.stringify({ to, messages: [{ type: 'text', text: String(text).slice(0, 4900) }] }),
  });
  if (!r.ok) console.error('line:', r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

export async function replyLine(replyToken, text) {
  if (!lineEnabled() || !replyToken) return false;
  const r = await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}` },
    body: JSON.stringify({ replyToken, messages: [{ type: 'text', text: String(text).slice(0, 4900) }] }),
  });
  if (!r.ok) console.error('line:', r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

/* ส่งข้อความหลายแบบ (ข้อความ + ปุ่ม Flex / Quick Reply) · reply = ไม่นับโควต้า OA (ใช้ replyToken ได้ครั้งเดียว อายุ ~1 นาที) · push = นับโควต้า */
async function lineCall(path: string, body: unknown) {
  if (!lineEnabled()) return false;
  const r = await fetch(`https://api.line.me/v2/bot/message/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}` },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  }).catch(err => { console.error('line:', (err as Error).message); return null; });
  if (r && !r.ok) console.error('line:', r.status, (await r.text()).slice(0, 200));
  return !!r?.ok;
}
export const replyMessages = (replyToken: string, messages: unknown[]) => replyToken ? lineCall('reply', { replyToken, messages: messages.slice(0, 5) }) : Promise.resolve(false);
export const pushMessages = (to: string, messages: unknown[]) => to ? lineCall('push', { to, messages: messages.slice(0, 5) }) : Promise.resolve(false);

/* รูปที่ลูกค้าส่งใน LINE → dataURL (เก็บในตาราง photos แบบเดียวกับรูปที่แนบจากเว็บ)
   ไฟล์จริงใหญ่เกิน ~1 MB = ใช้รูปย่อ (preview) ของ LINE แทน · LINE เก็บไฟล์ไว้ไม่กี่วัน จึงต้องดึงทันทีที่ได้รับข้อความ */
const IMG_MAX = 1_000_000;
async function lineBlob(url: string) {
  const r = await fetch(url, { headers: { authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}` }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok) return null;
  const type = (r.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!/^image\/(jpeg|png)$/.test(type)) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return { type, buf };
}
export async function lineImage(messageId: string): Promise<string | null> {
  if (!lineEnabled() || !/^\d{1,30}$/.test(messageId)) return null;
  const base = `https://api-data.line.me/v2/bot/message/${messageId}/content`;
  let b = await lineBlob(base);
  if (!b || b.buf.length > IMG_MAX) b = await lineBlob(`${base}/preview`);
  if (!b || !b.buf.length || b.buf.length > IMG_MAX) return null;
  return `data:${b.type};base64,${b.buf.toString('base64')}`;
}

/* ลิงก์รูปสาธารณะสำหรับส่งรูปเข้า LINE (LINE ต้องโหลดรูปจาก https ได้เอง โดยไม่ล็อกอิน)
   ลายเซ็น HMAC ของรหัสรูป — เดารหัสอื่นไม่ได้ · ใช้ได้เฉพาะรูปในความเห็นของงาน */
const imgKey = () => process.env.LINE_CHANNEL_SECRET || process.env.LINE_CHANNEL_TOKEN || '';
export const lineImgSig = (photoId: string) => createHmac('sha256', imgKey()).update('line-img:' + photoId).digest('base64url').slice(0, 32);
export function lineImgOk(photoId: string, sig: string) {
  if (!imgKey() || !sig) return false;
  const a = Buffer.from(lineImgSig(photoId)), b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

// webhook ของ LINE ส่ง HMAC-SHA256(secret, raw body) แบบ base64 มาใน header x-line-signature
export function validSignature(raw, header, secret = process.env.LINE_CHANNEL_SECRET) {
  if (!secret || !header) return false;
  const mac = createHmac('sha256', secret).update(raw).digest(), got = Buffer.from(header, 'base64');
  return got.length === mac.length && timingSafeEqual(got, mac);
}
