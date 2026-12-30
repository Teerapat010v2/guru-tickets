import { pool, inTx } from '../../database/pool.ts';
import { schemaHas } from '../../common/schema.ts';
import { isManager } from '../../common/rules.ts';
import { lineViewer } from '../../config.ts';
import { PHOTO_ID } from '../photo/photo.service.ts';

export const TRASH_DAYS = 30;
const TICKET_CHILDREN = ['ratings', 'signoffs', 'comments', 'worklogs', 'ticket_history', 'notifications', 'reports'];

// ลบงานถาวรพร้อมข้อมูลที่ผูกอยู่ (q = client ของธุรกรรม)
export async function purgeTicket(q, id: string) {
  for (const tbl of TICKET_CHILDREN) await q.query(`delete from ${tbl} where ticket_id = $1`, [id]);
  await q.query('delete from photos where id like $1', [`${id}:%`]);
  await q.query('update ma_runs set ticket_id = null where ticket_id = $1', [id]);   // ยังจดว่าเดือนนั้นสร้างงาน MA ไปแล้ว ระบบจะไม่สร้างซ้ำเอง
  await q.query('update line_cases set ticket_id = null where ticket_id = $1', [id]);   // แชท LINE ของลูกค้าเก็บไว้ (ไม่งั้นลบงานไม่ได้: line_cases_ticket_id_fkey)
  await q.query('delete from tickets where id = $1', [id]);
}

// ลบบริษัทถาวร: งาน โปรเจกต์ อุปกรณ์ ตาราง MA คำขอสมัคร สถานที่ · บัญชีผู้ใช้ของบริษัทถูกปิด (ไม่ลบ เพราะมีประวัติอ้างถึงอยู่)
export async function purgeCustomer(q, id: string) {
  for (const { id: t } of (await q.query('select id from tickets where customer_id = $1', [id])).rows) await purgeTicket(q, t);
  await q.query('delete from project_tasks where project_id in (select id from projects where customer_id = $1)', [id]);
  await q.query('delete from projects where customer_id = $1', [id]);
  await q.query('delete from assets where customer_id = $1', [id]);
  await q.query('delete from ma_schedules where customer_id = $1', [id]);   // ma_runs ลบตามอัตโนมัติ
  await q.query('delete from join_requests where customer_id = $1', [id]);
  // LINE: แชทเก็บไว้ (ปลดบริษัท) · การจำว่าคน/กลุ่ม LINE นี้เป็นของบริษัทนี้ลบทิ้ง (บริษัทไม่มีแล้ว — ไม่งั้นลบบริษัทไม่ได้)
  await q.query('update line_cases set customer_id = null where customer_id = $1', [id]);
  await q.query('delete from line_contacts where customer_id = $1', [id]);
  await q.query('delete from line_groups where customer_id = $1', [id]);
  await q.query('delete from sessions where user_id in (select id from users where customer_id = $1)', [id]);
  // อีเมลเดิมต้องว่างให้ใช้ใหม่ได้ (ตารางผู้ใช้เก็บแถวไว้เพราะมีประวัติอ้างถึง)
  await q.query("update users set removed = true, customer_id = null, site_id = null, email = 'removed-' || id || '@removed.invalid' where customer_id = $1", [id]);
  await q.query('delete from sites where customer_id = $1', [id]);
  await q.query('delete from customers where id = $1', [id]);
}

// ลบถาวรของที่อยู่ในถังขยะเกิน 30 วัน (เรียกทุกชั่วโมง) · คืนจำนวนที่ลบ
export async function purgeExpired() {
  if (!(await schemaHas('tickets', 'deleted_at'))) return { tickets: 0, customers: 0 };
  const lim = `now() - interval '${TRASH_DAYS} days'`;
  let tickets = 0, customers = 0;
  for (const { id } of (await pool.query(`select id from tickets where deleted_at < ${lim}`)).rows) { await inTx(c => purgeTicket(c, id)); tickets++; }
  for (const { id, name } of (await pool.query(`select id, name from customers where deleted_at < ${lim}`)).rows) {
    await inTx(async c => { await purgeCustomer(c, id); await c.query("insert into audit_log (actor_name, role, action, detail) values ('ระบบ', 'system', 'ลบบริษัทถาวร (ครบ 30 วันในถังขยะ)', $1)", [name]); });
    customers++;
  }
  return { tickets, customers };
}

// งานในถังขยะที่ผู้ใช้เปิดดูได้: หัวหน้าทีม/ผู้ดูแลเท่านั้น · งาน LINE เฉพาะ LINE_VIEWERS (กฎเดียวกับรายการ) · ไม่มีสิทธิ์/ไม่ได้อยู่ในถังขยะ = null
export async function trashedTicket(me, id: string) {
  if (!isManager(me)) return null;
  const { rows: [t] } = await pool.query(
    `select to_jsonb(t) as t from tickets t where t.id = $1 and to_jsonb(t)->>'deleted_at' is not null
       and ($2::boolean or not exists (select 1 from line_cases lc where lc.ticket_id = t.id))`, [id, lineViewer(me)]);
  return t?.t ?? null;
}

// รายละเอียดงานในถังขยะ (อ่านอย่างเดียว) — t = แถวจาก trashedTicket
export async function trashDetail(t) {
  const q = async (sql: string, args: any[] = [t.id]): Promise<any[]> => (await pool.query(sql, args)).rows;
  const [[c], [s], techs, history, comments, worklogs, [report], line, phs, [del]] = await Promise.all([
    q("select name from customers where id = $1 and id <> 'C-LINE-UNKNOWN'", [t.customer_id]), q('select name from sites where id = $1', [t.site_id]),
    q('select user_id from ticket_techs where ticket_id = $1 order by user_id'),
    q('select from_status as "from", to_status as "to", by_user as by, reason, at from ticket_history where ticket_id = $1 order by at, id'),
    q("select id, by_user as by, vis, text, at, to_jsonb(comments)->>'author' as author from comments where ticket_id = $1 order by at, id"),
    q('select by_user as by, text, photo_ids as photos, at from worklogs where ticket_id = $1 order by at, id'),
    q("select r.no, r.summary, r.parts, r.hours::float as hours, r.by_user as by, r.at, to_jsonb(r)->'checklist' is not null and to_jsonb(r)->>'checklist' is not null as checklist, s.name as signed, s.at as \"signedAt\" from reports r left join signoffs s on s.ticket_id = r.ticket_id where r.ticket_id = $1"),
    q('select display_name as name, detail from line_cases where ticket_id = $1 order by created_at, id'),
    q('select id from photos where id like $1 order by id', [`${t.id}:%`]),
    q('select actor_name as by from audit_log where action = $1 order by at desc limit 1', [`ลบงาน ${t.id} (ย้ายเข้าถังขยะ)`]),
  ]);
  const P: Record<string, string[]> = {};
  for (const { id } of phs) { const [, , kind, n] = PHOTO_ID.exec(id) ?? []; if (kind) (P[kind + n] ??= []).push(id); }
  return {
    id: t.id, type: t.type, jobKind: t.job_kind ?? null, subject: t.subject, category: t.category, priority: t.priority, status: t.status, mode: t.work_mode, fee: t.fee ?? null, resolution: t.resolution ?? '',
    customer: c?.name ?? '', site: s?.name ?? '', location: t.location ?? '', techs: techs.length ? techs.map(x => x.user_id) : t.assignee_id ? [t.assignee_id] : [],
    plan: t.planned_on ? { date: t.planned_on, from: t.planned_from?.slice(0, 5) ?? '', to: t.planned_to?.slice(0, 5) ?? '' } : null,
    created: t.created_at, deleted: t.deleted_at, deletedBy: del?.by ?? '', line: line.length ? { name: line[0].name, msg: line.map(x => x.detail).filter(Boolean).join('\n') } : null,
    photos: P.t ?? [], history, comments: comments.map(x => ({ ...x, photos: P['c' + x.id] ?? [] })), worklogs: worklogs.map(w => ({ ...w, photos: w.photos ?? [] })), report: report ? { ...report, photos: P.r ?? [] } : null,
  };
}

// รายละเอียดบริษัทในถังขยะ: ข้อมูลติดต่อ สถานที่ และงานของบริษัท
export async function trashCompany(id: string) {
  const { rows: [c] } = await pool.query('select id, name, contact, phone, email, deleted_at as deleted from customers where id = $1 and deleted_at is not null', [id]);
  if (!c) return null;
  const [s, t] = await Promise.all([pool.query('select name, address from sites where customer_id = $1 order by name', [id]), pool.query('select id, subject, status, created_at as created from tickets where customer_id = $1 order by created_at, id', [id])]);
  return { ...c, sites: s.rows, tickets: t.rows };
}
