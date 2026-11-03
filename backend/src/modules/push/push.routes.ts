import type http from 'node:http';
import { pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { lockedOut, bump, type Fails } from '../../common/throttle.ts';
import { vapidKeys, validEndpoint, validKeys, pushToUsers } from './push.service.ts';

const testUses: Fails = new Map();   // ปุ่มทดสอบ: 5 ครั้งต่อ 15 นาทีต่อคน (กันกดรัวจนอีเมล/มือถือถูกถล่ม)
export async function pushRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // GET /api/push/key = กุญแจสาธารณะ (หน้าเว็บใช้สมัครรับแจ้งเตือน) · POST /api/push/subscribe | /unsubscribe | /test (ของตัวเองเท่านั้น)
  if (!req.url?.startsWith('/api/push/')) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (req.method === 'GET' && req.url === '/api/push/key') {
    const k = await vapidKeys();
    return k ? send(res, 200, { publicKey: k.publicKey }) : send(res, 503, { error: 'migration_needed' });
  }
  if (req.method !== 'POST') return false;
  const b = await readJson(req);
  if (req.url === '/api/push/subscribe') {
    const endpoint = validEndpoint(b.endpoint);
    if (!endpoint || !validKeys(b.keys)) return send(res, 400, { error: 'invalid_subscription' });
    // เครื่องเดียวกัน (endpoint เดียวกัน) เปลี่ยนผู้ใช้ได้ — เจ้าของล่าสุดชนะ
    await pool.query(`insert into push_subscriptions (endpoint, user_id, p256dh, auth, ua) values ($1, $2, $3, $4, $5)
                      on conflict (endpoint) do update set user_id = $2, p256dh = $3, auth = $4, ua = $5`,
      [endpoint, me.id, b.keys.p256dh, b.keys.auth, String(req.headers['user-agent'] ?? '').slice(0, 200)]);
    return send(res, 200, { ok: true });
  }
  if (req.url === '/api/push/unsubscribe') {
    const endpoint = typeof b.endpoint === 'string' ? b.endpoint.slice(0, 1000) : '';
    await pool.query('delete from push_subscriptions where endpoint = $1 and user_id = $2', [endpoint, me.id]);
    return send(res, 200, { ok: true });
  }
  if (req.url === '/api/push/test') {
    if (lockedOut(testUses, me.id, 5)) return send(res, 429, { error: 'too_many' });
    bump(testUses, me.id);
    const r = await pushToUsers([me.id], { title: 'ทดสอบการแจ้งเตือน', body: 'ถ้าเห็นข้อความนี้ แปลว่าเครื่องนี้รับแจ้งเตือนจาก Guru ได้แล้ว', url: '/', tag: 'push-test' });
    return send(res, 200, r);
  }
  return false;
}
