import type http from 'node:http';
import { isStaff } from '../../common/rules.ts';
import { pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { notify } from '../notification/notification.service.ts';

// แชทส่วนตัวระหว่างทีมงาน (หัวหน้าทีม/ผู้ดูแล/ช่าง) ไม่เกี่ยวกับงาน — ลูกค้าใช้แชทในงานเหมือนเดิม
// GET /api/dm = รายการคนที่คุยด้วย + ข้อความที่ยังไม่อ่าน · GET /api/dm/:id = ข้อความกับคนนั้น (และทำเครื่องหมายว่าอ่านแล้ว) · POST /api/dm {to, text} = ส่ง
export async function dmRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.url.match(/^\/api\/dm(?:\/([\w-]{1,40}))?$/);
  if (!m || !['GET', 'POST'].includes(req.method) || (req.method === 'POST' && m[1])) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('dm_messages', 'text'))) return send(res, 400, { error: 'migration_needed' });
  if (req.method === 'POST') {
    const b = await readJson(req), text = String(b.text ?? '').trim();
    if (!text || text.length > 2000) return send(res, 400, { error: 'invalid_text' });
    const { rows: [to] } = await pool.query("select id from users where id = $1 and role <> 'customer' and removed = false and id <> $2", [String(b.to ?? ''), me.id]);
    if (!to) return send(res, 400, { error: 'invalid_recipient' });
    await pool.query('insert into dm_messages (from_user, to_user, text) values ($1, $2, $3)', [me.id, to.id, text]);
    await notify(pool, [to.id], `ข้อความใหม่ · ${me.name}`, text, null, `dm:${me.id}`, `/?dm=${encodeURIComponent(me.id)}`);
    return send(res, 200, { ok: true });
  }
  if (m[1]) {
    const { rows } = await pool.query(`select id, from_user, text, at, read_at from dm_messages
      where (from_user = $1 and to_user = $2) or (from_user = $2 and to_user = $1) order by at desc, id desc limit 200`, [me.id, m[1]]);
    await pool.query('update dm_messages set read_at = now() where to_user = $1 and from_user = $2 and read_at is null', [me.id, m[1]]);
    return send(res, 200, { messages: rows.reverse().map(r => ({ id: r.id, mine: r.from_user === me.id, text: r.text, at: r.at, read: r.read_at != null })) });
  }
  const { rows } = await pool.query(`select distinct on (peer) peer, text, at, mine,
      (select count(*)::int from dm_messages x where x.to_user = $1 and x.from_user = peer and x.read_at is null) as unread
    from (select case when from_user = $1 then to_user else from_user end as peer, id, text, at, from_user = $1 as mine from dm_messages where from_user = $1 or to_user = $1) t
    order by peer, at desc, id desc`, [me.id]);
  return send(res, 200, { peers: rows.map(r => ({ id: r.peer, text: r.text, at: r.at, mine: r.mine, unread: r.unread })) });
}
