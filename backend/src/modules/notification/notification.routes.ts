import type http from 'node:http';
import { pool, audit } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { isManager } from '../../common/rules.ts';
import { notify } from './notification.service.ts';

export async function notificationRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // หัวหน้าทีม/ผู้ดูแลส่งข้อความถึงช่างรายคนหรือทุกคน: ใช้ระบบแจ้งเตือนเดิม · หัวเรื่อง "ข้อความใหม่…" ทำให้แสดงเป็นแชท (สีแดง เสียงติ้ง)
  // to = "all" (ช่างที่ยังใช้งานทุกคน) หรือรายการ id ช่าง · ตอบกลับไม่ได้ในนี้ ใช้แชทในงานหรือโทรผ่าน Teams
  if (req.method === 'POST' && req.url === '/api/team/message') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req);
    const text = String(b.text ?? '').trim();
    if (!text || text.length > 500) return send(res, 400, { error: 'invalid_text' });
    const all = b.to === 'all';
    const ids = Array.isArray(b.to) && b.to.length && b.to.length <= 200 && b.to.every(x => typeof x === 'string') ? b.to.map(x => x.slice(0, 40)) : null;
    if (!all && !ids) return send(res, 400, { error: 'invalid_to' });
    const { rows } = await pool.query("select id from users where role = 'technician' and removed = false and ($1::text[] is null or id = any($1))", [all ? null : ids]);
    if (!rows.length) return send(res, 400, { error: 'no_technician' });
    await notify(pool, rows.map(r => r.id), `ข้อความใหม่จาก${me.role === 'admin' ? 'ผู้ดูแล' : 'หัวหน้าทีม'}`, text);
    await audit(pool, me, 'ส่งข้อความถึงช่าง', `${rows.length} คน`);
    return send(res, 200, { ok: true, sent: rows.length });
  }

  // การแจ้งเตือนของฉัน: GET = รายการล่าสุด (หน้าเว็บถามทุก 30 วินาที) · POST read = อ่านแล้ว (ระบุ id หรือทั้งหมด)
  if (req.url === '/api/notifications' || req.url === '/api/notifications/read') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (req.method === 'GET' && req.url === '/api/notifications') {
      const { rows } = await pool.query('select id, title, body, ticket_id, go, read, at from notifications where to_user = $1 order by at desc limit 100', [me.id]);
      return send(res, 200, { notifs: rows.map(x => ({ id: x.id, to: me.id, title: x.title, body: x.body, ticketId: x.ticket_id, go: x.go, read: x.read, at: x.at })) });
    }
    if (req.method === 'POST' && req.url === '/api/notifications/read') {
      const b = await readJson(req);
      const id = typeof b.id === 'string' ? b.id.slice(0, 40) : null;
      await pool.query('update notifications set read = true where to_user = $1 and read = false and ($2::text is null or id = $2)', [me.id, id]);
      return send(res, 200, { ok: true });
    }
  }
  return false;
}
