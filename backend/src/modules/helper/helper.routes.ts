import type http from 'node:http';
import { isStaff } from '../../common/rules.ts';
import { send } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { newNonce, ack, status } from './helper.service.ts';

export async function helperRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (req.method !== 'GET' || !req.url.startsWith('/api/helper/')) return false;
  // ตัวช่วย Outlook เรียกกลับ: ไม่มีคุกกี้ ตอบเหมือนกันเสมอ (ไม่บอกว่ารหัสถูกหรือไม่)
  const a = req.url.match(/^\/api\/helper\/ack\?t=([0-9a-f]{24})&v=(\d{1,3})$/);
  if (a) { ack(a[1], Number(a[2])); return send(res, 200, { ok: true }); }
  // GET (ไม่ใช่ POST) เพื่อไม่ให้นับเป็นการแก้ไขข้อมูล (POST สำเร็จทุกครั้งทำให้ทุกเครื่องโหลดข้อมูลใหม่)
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (req.url === '/api/helper/nonce') {
    const t = newNonce(me.id);
    return t ? send(res, 200, { t }) : send(res, 429, { error: 'too_many_attempts' });
  }
  const s = req.url.match(/^\/api\/helper\/status\?t=([0-9a-f]{24})$/);
  if (s) { const r = status(s[1], me.id); return r ? send(res, 200, r) : send(res, 404, { error: 'not_found' }); }
  return false;
}
