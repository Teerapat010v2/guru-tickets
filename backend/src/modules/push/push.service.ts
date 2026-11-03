import webpush from 'web-push';
import { pool } from '../../database/pool.ts';

/* แจ้งเตือนเข้าเครื่อง (Web Push): ส่งถึงมือถือ/คอมที่ผู้ใช้อนุญาตไว้ แม้ไม่ได้เปิดเว็บ
   กุญแจ VAPID: ตั้งใน environment (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY) หรือปล่อยว่างให้ระบบสร้างเองครั้งแรกแล้วเก็บในฐานข้อมูล (ตาราง push_config, migration 016) */

// เซิร์ฟเวอร์จะยิงคำขอไปยัง endpoint ที่เครื่องของผู้ใช้ส่งมา — ต้องเป็นบริการ push ของเบราว์เซอร์จริงเท่านั้น (กัน SSRF: ใครก็ตามที่ล็อกอินได้จะสั่งให้เซิร์ฟเวอร์ยิงไปที่อยู่ภายในไม่ได้)
const PUSH_HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
export function validEndpoint(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 1000) return null;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.port && !u.username && PUSH_HOSTS.some(re => re.test(u.hostname)) ? v : null; } catch { return null; }
}
const b64url = (v: unknown, max = 200) => typeof v === 'string' && v.length >= 8 && v.length <= max && /^[A-Za-z0-9_-]+={0,2}$/.test(v);
export const validKeys = (k: any) => b64url(k?.p256dh, 200) && b64url(k?.auth, 64);

let keys: Promise<{ publicKey: string; privateKey: string } | null> | null = null;
async function loadKeys() {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (pub && priv) return { publicKey: pub, privateKey: priv };
  try {
    let { rows: [r] } = await pool.query('select public_key, private_key from push_config where id = 1');
    if (!r) {
      const k = webpush.generateVAPIDKeys();
      await pool.query('insert into push_config (id, public_key, private_key) values (1, $1, $2) on conflict (id) do nothing', [k.publicKey, k.privateKey]);
      ({ rows: [r] } = await pool.query('select public_key, private_key from push_config where id = 1'));   // อ่านอีกครั้ง: ถ้าอีกเครื่องสร้างพร้อมกัน ใช้ชุดที่ชนะ
    }
    return { publicKey: r.public_key, privateKey: r.private_key };
  } catch (err) { if (err.code === '42P01') return null; throw err; }   // ยังไม่รัน migration 016
}
export function vapidKeys() {
  keys ||= loadKeys().then(k => { if (!k) keys = null; return k; }, e => { keys = null; throw e; });   // ล้มเหลว/ยังไม่มีตาราง: ลองใหม่รอบหน้า
  return keys;
}
const subject = () => process.env.VAPID_SUBJECT || `mailto:${(process.env.MAIL_FROM || '').match(/<([^>]+)>/)?.[1] || process.env.MAIL_FROM || 'helpdesk@example.com'}`;

export interface PushPayload { title: string; body: string; url?: string; tag?: string; }

/* ส่งถึงทุกเครื่องของผู้ใช้ที่ระบุ — ไม่รอผลและไม่ทำให้งานหลักล้ม (ล้มเหลว = แค่บันทึกล็อก) · เครื่องที่ถอนการอนุญาต (404/410) ลบทิ้งเอง */
export async function pushToUsers(userIds: string[], p: PushPayload): Promise<{ sent: number; removed: number; failed: number }> {
  const out = { sent: 0, removed: 0, failed: 0 };
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return out;
  let k, subs;
  try {
    k = await vapidKeys(); if (!k) return out;
    ({ rows: subs } = await pool.query('select endpoint, p256dh, auth from push_subscriptions where user_id = any($1)', [ids]));
  } catch (err) { console.error('push:', err.message); return out; }
  const data = JSON.stringify({ title: p.title.slice(0, 120), body: p.body.slice(0, 240), url: p.url || '/', tag: p.tag });
  await Promise.all(subs.map(async s => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, data,
        { vapidDetails: { subject: subject(), publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 60 * 60 * 24, urgency: 'high', timeout: 10000 });
      out.sent++; pool.query('update push_subscriptions set last_ok_at = now() where endpoint = $1', [s.endpoint]).catch(() => {});
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) { out.removed++; await pool.query('delete from push_subscriptions where endpoint = $1', [s.endpoint]).catch(() => {}); }
      else { out.failed++; console.error('push:', err.statusCode || '', String(err.message).slice(0, 120)); }
    }
  }));
  return out;
}
