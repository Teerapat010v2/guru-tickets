import type http from 'node:http';
import { isManager } from '../../common/rules.ts';
import { audit, inTx, pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { lineViewer } from '../../config.ts';
import { schemaHas } from '../../common/schema.ts';
import { purgeCustomer, purgeTicket, TRASH_DAYS } from './trash.service.ts';

// ถังขยะ (หัวหน้าทีม/ผู้ดูแล): ดูรายการ · กู้คืน · ลบถาวรทันที (ผู้ดูแลเท่านั้น) · ครบ 30 วันระบบลบเอง (purgeExpired)
// GET /api/trash · POST /api/trash/customers/:id/trash|restore|purge · POST /api/trash/tickets/:id/restore|purge
export async function trashRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.url.match(/^\/api\/trash(?:\/(customers|tickets)\/([\w-]{1,40})\/(trash|restore|purge))?$/);
  if (!m || !((req.method === 'GET' && !m[1]) || (req.method === 'POST' && m[1]))) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('tickets', 'deleted_at'))) return send(res, 400, { error: 'migration_needed' });
  const left = `greatest(0, ceil(extract(epoch from (deleted_at + interval '${TRASH_DAYS} days' - now())) / 86400))::int as days_left`;
  if (!m[1]) {
    const [cs, ts] = await Promise.all([
      pool.query(`select id, name, deleted_at, ${left}, (select count(*)::int from tickets t where t.customer_id = customers.id) as tickets from customers where deleted_at is not null order by deleted_at desc`),
      // type … checklist: ให้หน้าเว็บแยกประเภทด้วย typeOf ตัวเดียวกับหน้าอื่น
      pool.query(`select t.id, t.subject, c.name as customer, t.type, to_jsonb(t)->>'job_kind' as "jobKind",
          exists (select 1 from line_cases lc where lc.ticket_id = t.id) as line,
          (select h.by_user from ticket_history h where h.ticket_id = t.id order by h.at, h.id limit 1) as by,
          exists (select 1 from reports r where r.ticket_id = t.id and to_jsonb(r)->>'checklist' is not null) as checklist, t.deleted_at, ${left.replace(/deleted_at/g, 't.deleted_at')} from tickets t left join customers c on c.id = t.customer_id where t.deleted_at is not null and ($1::boolean or not exists (select 1 from line_cases lc where lc.ticket_id = t.id)) order by t.deleted_at desc`, [lineViewer(me)])]);
    return send(res, 200, { days: TRASH_DAYS, customers: cs.rows, tickets: ts.rows });
  }
  const [, kind, id, act] = m, tbl = kind;
  if (kind === 'tickets' && act === 'trash') return false;   // ลบงานใช้ /api/tickets/:id (action delete) เดิม
  if (act === 'purge' && me.role !== 'admin') return send(res, 403, { error: 'forbidden' });
  const b = act === 'purge' || act === 'trash' ? await readJson(req) : {};
  const { rows: [x] } = await pool.query(kind === 'customers' ? 'select id, name as label, deleted_at from customers where id = $1' : 'select id, subject as label, deleted_at from tickets where id = $1', [id]);
  if (!x || (kind === 'tickets' && !lineViewer(me) && (await pool.query('select 1 from line_cases where ticket_id = $1 limit 1', [id])).rowCount)) return send(res, 404, { error: 'not_found' });   // งาน LINE: เฉพาะ LINE_VIEWERS
  const label = `${kind === 'customers' ? 'บริษัท' : 'งาน'} ${x.label}`;
  // บริษัทพักของงาน LINE เป็นของระบบ ลบแล้วงานจาก LINE ที่ยังไม่รู้บริษัทเปิดไม่ได้ (เกิดจริง 16–18/11)
  if (kind === 'customers' && id === 'C-LINE-UNKNOWN' && act !== 'restore') return send(res, 409, { error: 'system_customer' });
  if (act === 'trash') {
    if (x.deleted_at) return send(res, 409, { error: 'already_trashed' });
    await inTx(async c => {
      await c.query('update customers set deleted_at = now() where id = $1', [id]);
      await c.query('delete from sessions where user_id in (select id from users where customer_id = $1)', [id]);   // บัญชีของบริษัทนี้ต้องเข้าใหม่หลังกู้คืน
      await audit(c, me, 'ย้ายบริษัทเข้าถังขยะ', x.label);
    });
    return send(res, 200, { ok: true });
  }
  if (!x.deleted_at) return send(res, 409, { error: 'not_trashed' });
  if (act === 'restore') {
    if (kind === 'tickets' && (await pool.query('select 1 from tickets t join customers c on c.id = t.customer_id where t.id = $1 and c.deleted_at is not null', [id])).rowCount) return send(res, 409, { error: 'company_trashed' });   // กู้บริษัทก่อน
    await inTx(async c => { await c.query(`update ${tbl} set deleted_at = null where id = $1`, [id]); await audit(c, me, `กู้คืน${label}`, null); });
    return send(res, 200, { ok: true });
  }
  if (String(b.confirm ?? '').trim() !== x.label) return send(res, 400, { error: 'confirm_mismatch' });   // ลบถาวรต้องพิมพ์ชื่อยืนยัน
  await inTx(async c => { await (kind === 'customers' ? purgeCustomer(c, id) : purgeTicket(c, id)); await audit(c, me, `ลบถาวร${label}`, null); });
  return send(res, 200, { ok: true });
}
