import { pool, inTx } from '../../database/pool.ts';
import { schemaHas } from '../../common/schema.ts';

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
