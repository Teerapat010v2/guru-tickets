import type http from 'node:http';
import { isStaff, isManager, canApproveMembers } from '../../common/rules.ts';
import { pool } from '../../database/pool.ts';
import { send } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { PHOTO_ID } from './photo.service.ts';

export async function photoRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // รูปแนบ: ตรวจสิทธิ์จากเจ้าของรูปทุกครั้ง (ลูกค้าไม่เห็นรูปใน work log และในบันทึกภายใน)
  const photoUrl = req.method === 'GET' && req.url.match(/^\/api\/photos\/([^/?]{1,80})$/);
  if (photoUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const pid = decodeURIComponent(photoUrl[1]);
    const [, owner, kind, n] = PHOTO_ID.exec(pid) ?? [];
    let ok = false;
    if ('tcwr'.includes(kind) && await visibleTicket(me, owner)) {
      ok = isStaff(me) || kind === 't' || kind === 'r'
        || (kind === 'c' && (await pool.query("select 1 from comments where id = $1 and ticket_id = $2 and vis = 'public'", [n || '0', owner])).rowCount > 0);
    } else if (kind === 'u') {
      const { rows: [x] } = await pool.query('select role, customer_id from users where id = $1', [owner]);
      ok = !!x && (isStaff(me) || x.role !== 'customer' || x.customer_id === me.customer_id);
    } else if (kind === 'j') {
      const { rows: [x] } = await pool.query('select customer_id from join_requests where id = $1', [owner]);
      ok = !!x && canApproveMembers(me, x.customer_id);
    } else if (kind === 'x') {   // สลิปใบเบิก: เจ้าของใบเบิก หรือหัวหน้าทีม/ผู้ดูแล
      const { rows: [x] } = await pool.query('select user_id from expense_claims where id = $1', [owner]).catch(() => ({ rows: [] }));
      ok = !!x && (x.user_id === me.id || isManager(me));
    } else if (kind === 'p' && n) {
      // หลักฐานขั้นตอนโปรเจกต์: เห็นได้เท่าที่เห็นโปรเจกต์ (กฎเดียวกับ canSeeProject)
      const { rows: [x] } = await pool.query('select p.customer_id, p.owner_id from project_tasks t join projects p on p.id = t.project_id where t.id = $1 and p.id = $2', [n, owner]);
      ok = !!x && (isManager(me) || x.owner_id === me.id || (me.role === 'customer' && x.customer_id === me.customer_id));
    }
    const ph = ok ? (await pool.query('select data from photos where id = $1', [pid])).rows[0] : null;
    if (!ph) return send(res, 404, { error: 'not_found' });
    // รหัสรูปไม่ซ้ำและรูปไม่ถูกแก้ จึงให้เบราว์เซอร์เก็บไว้ได้ (เฉพาะเครื่องนี้)
    res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' });
    res.end(Buffer.from(ph.data.slice(ph.data.indexOf(',') + 1), 'base64'));
    return true;
  }
  return false;
}
