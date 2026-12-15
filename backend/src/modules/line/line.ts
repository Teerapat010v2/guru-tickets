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

/* โควต้าข้อความของเดือนนี้ (LINE ตอบเลขจริง) · จำไว้ 5 นาที · limit null = ไม่จำกัด · ถามไม่ได้ = null (ปล่อยส่งตามปกติ) */
let quotaMemo: { at: number; v: { limit: number | null; used: number } | null } = { at: 0, v: null };
export async function lineQuota() {
  if (!lineEnabled()) return null;
  if (Date.now() - quotaMemo.at < 5 * 60 * 1000) return quotaMemo.v;
  let v = null;
  try {
    const [q, u] = await Promise.all([lineJson('GET', 'https://api.line.me/v2/bot/message/quota'), lineJson('GET', 'https://api.line.me/v2/bot/message/quota/consumption')]);
    v = { limit: q.type === 'limited' ? Number(q.value) : null, used: Number(u.totalUsage) || 0 };
  } catch (err) { console.error('line quota:', (err as Error).message); }
  quotaMemo = { at: Date.now(), v };
  return v;
}
/* เหลือไม่ถึง 20% = ข้อความที่ไม่จำเป็น (รับงาน/เสร็จงาน เมนูอัตโนมัติ แจ้งเตือนลูกค้า) หยุดส่ง เก็บโควต้าไว้ให้เอไอและปุ่ม "ส่งทันที" */
export const lowQuota = (q: { limit: number | null; used: number } | null) => !!q?.limit && (q.limit - q.used) / q.limit < 0.2;
export const quotaLow = async () => lowQuota(await lineQuota());

/* รูปที่ลูกค้าส่งใน LINE → dataURL (เก็บในตาราง photos แบบเดียวกับรูปที่แนบจากเว็บ)
   ไฟล์จริงใหญ่เกิน ~1 MB = ใช้รูปย่อ (preview) ของ LINE แทน · LINE เก็บไฟล์ไว้ไม่กี่วัน จึงต้องดึงทันทีที่ได้รับข้อความ */
const IMG_MAX = 1_000_000;
async function lineBlob(url: string) {
  const r = await fetch(url, { headers: { authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}` }, signal: AbortSignal.timeout(15000) }).catch(err => { console.error('line image:', (err as Error).message); return null; });
  if (!r?.ok) { if (r) console.error('line image:', r.status, (await r.text()).slice(0, 150)); return null; }
  const type = (r.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!/^image\/(jpeg|png)$/.test(type)) { console.error('line image: ชนิดไฟล์ไม่รองรับ', type); return null; }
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

/* Rich menu (แถบเมนูใต้ช่องพิมพ์ในแชท LINE): แตะแล้วลูกค้าส่งคำว่า "เมนู" → บอทตอบภาพ 4 ปุ่ม
   สถานะอ่านจาก LINE เองโดยหาชื่อเมนู (ไม่เก็บในฐานข้อมูล) · เปิด = ลบของเก่าชื่อเดียวกันก่อน แล้วสร้างใหม่ + อัปโหลดภาพ + ตั้งเป็นค่าเริ่มต้นของทุกคน */
const RICH_NAME = 'guru-it-menu';
const lineJson = async (method: string, url: string, body?: unknown, raw?: { type: string; data: Buffer }) => {
  const r = await fetch(url, { method, headers: { authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}`, ...(raw ? { 'content-type': raw.type } : body ? { 'content-type': 'application/json' } : {}) },
    body: (raw ? raw.data : body ? JSON.stringify(body) : undefined) as any, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`LINE ${method} ${url.split('/v2/bot/')[1]} ตอบ ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.status === 204 || !(r.headers.get('content-type') ?? '').includes('json') ? {} : await r.json() as any;
};
const richIds = async () => ((await lineJson('GET', 'https://api.line.me/v2/bot/richmenu/list')).richmenus ?? []).filter((m: any) => m.name === RICH_NAME).map((m: any) => m.richMenuId as string);
export async function richMenuState(): Promise<boolean> { if (!lineEnabled()) return false; try { return (await richIds()).length > 0; } catch { return false; } }
export async function setRichMenu(on: boolean, image: Buffer) {
  if (!lineEnabled()) throw new Error('ยังไม่ได้ตั้ง LINE_CHANNEL_TOKEN');
  const old = await richIds();
  if (old.length) await lineJson('DELETE', 'https://api.line.me/v2/bot/user/all/richmenu').catch(() => {});   // ยกเลิกค่าเริ่มต้นก่อนลบ (ไม่มีค่าเริ่มต้น = ข้าม)
  for (const id of old) await lineJson('DELETE', `https://api.line.me/v2/bot/richmenu/${id}`);
  if (!on) return;
  const { richMenuId } = await lineJson('POST', 'https://api.line.me/v2/bot/richmenu', { size: { width: 2500, height: 843 }, selected: true, name: RICH_NAME, chatBarText: 'เมนูแจ้งปัญหา IT',
    areas: [{ bounds: { x: 0, y: 0, width: 2500, height: 843 }, action: { type: 'message', text: 'เมนู' } }] });
  try {
    await lineJson('POST', `https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`, undefined, { type: 'image/jpeg', data: image });
    await lineJson('POST', `https://api.line.me/v2/bot/user/all/richmenu/${richMenuId}`);
  } catch (e) { await lineJson('DELETE', `https://api.line.me/v2/bot/richmenu/${richMenuId}`).catch(() => {}); throw e; }   // ไม่ทิ้งเมนูครึ่งๆกลางๆ ไว้ที่ LINE
}
