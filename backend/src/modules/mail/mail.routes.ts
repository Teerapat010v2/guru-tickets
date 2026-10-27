import type http from 'node:http';
import { isStaff } from '../../common/rules.ts';
import { send } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { mailStatus } from './mail.ts';

export async function mailRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // อีเมลของระบบพร้อมส่งเองหรือไม่ (ok | failed | off) — หน้าเว็บถามก่อนเลือกว่าจะให้ระบบส่งคำเชิญเอง หรือเปิดร่างใน Outlook
  if (req.method === 'GET' && req.url === '/api/mail/status') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
    return send(res, 200, await mailStatus());
  }
  return false;
}
