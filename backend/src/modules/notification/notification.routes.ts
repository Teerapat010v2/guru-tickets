import type http from 'node:http';
import { pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';

export async function notificationRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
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
