import { schemaHas } from '../../common/schema.ts';
import { ROUTES } from '../../config.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { savePhotos } from '../photo/photo.service.ts';
import { notify, dispatchers, byRole } from '../notification/notification.service.ts';

// ผู้รับอีเมลใบรายงานเมื่องานเสร็จ: งาน MA → หัวหน้าพนักงานของบริษัท (ไม่มีก็อีเมลบริษัท) · งานแจ้งเหตุ → ผู้แจ้ง (ไม่มีอีเมลก็ตามกติกา MA)
// งาน MA = มีเช็กลิสต์ในใบรายงาน หรือชื่อขึ้นต้น "ตรวจเช็ก MA" (ที่ปุ่มสร้างงาน MA ตั้งให้)
/* เงื่อนไขเดียวกันในภาษา SQL (t = tickets, r = reports แบบ left join) */
export const MA_JOB_SQL = "(t.subject ~ '^(ตรวจเช็ก MA|IT Maintenance Service)' or coalesce(to_jsonb(r)->>'checklist', '') <> '')";
/* เรียกก่อนเปลี่ยนค่า On-site ของบริษัท/สถานที่: ตรึงค่าเดิมไว้ที่ tickets.fee ของงาน MA ที่ออกใบรายงานแล้ว ยอดเงินย้อนหลังจึงไม่เปลี่ยนตาม (งานที่ยังไม่มีค่าเลย = ไม่ตรึง ใช้ค่าใหม่ที่ตั้ง) */
export async function lockMaFees(c, customerId: string) {
  if (!(await schemaHas('tickets', 'fee'))) return;
  await c.query(`update tickets u set fee = x.fee from (
      select t.id, coalesce(nullif((to_jsonb(s)->>'onsite_fee')::int, 0), nullif(cu.onsite_fee, 0)) as fee
        from tickets t join customers cu on cu.id = t.customer_id join reports r on r.ticket_id = t.id left join sites s on s.id = t.site_id and s.customer_id = t.customer_id
       where t.customer_id = $1 and t.fee is null and ${MA_JOB_SQL}) x
    where u.id = x.id and x.fee is not null`, [customerId]);
}
/* เปิดงานใหม่ (ใช้ร่วมกันระหว่างหน้าเว็บและแชท LINE): คืนเลขงาน หรือ null ถ้าสถานที่ไม่ใช่ของบริษัทนี้ */
/* tx = client ของธุรกรรมที่เปิดอยู่แล้ว (ผู้เรียกอยู่ใน inTx ต้องส่งมา ไม่งั้นจะขอการเชื่อมต่อเส้นที่สองจนรอกันเอง) */
export const openTicketTx = (me, t, desc, photos, route, assignedNow = false, tx = null) => (tx ? fn => fn(tx) : inTx)(async c => {
  // สถานที่ต้องเป็นของบริษัทเดียวกับงาน
  if (t.siteId && !(await c.query('select 1 from sites where id = $1 and customer_id = $2', [t.siteId, t.customerId])).rowCount) return null;
  if ((await c.query("select 1 from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is not null", [t.customerId])).rowCount) return null;   // บริษัทอยู่ในถังขยะ
  // ล็อกสั้น ๆ กันสองคนได้เลขงานเดียวกัน (ผู้ใช้ของแอปสร้าง sequence เองไม่ได้)
  await c.query("select pg_advisory_xact_lock(hashtext('ticket_id'))");
  const { rows: [{ n }] } = await c.query("select coalesce(max(substr(id, 3)::bigint), 1000) + 1 as n from tickets");
  const tid = `T-${n}`;
  await c.query(`insert into tickets (id, type, customer_id, site_id, location, subject, category, priority, status)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, 'new')`, [tid, t.type, t.customerId, t.siteId, t.location, t.subject, t.category, t.priority]);
  await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user) values ($1, null, 'new', $2)", [tid, me.id]);
  if (desc) await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1, $2, 'public', $3)", [tid, me.id, desc]);
  await savePhotos(c, tid, 't', photos);
  await audit(c, me, `เปิดงาน ${tid}`, t.subject);
  // แจ้งคนกระจายงาน (ยกเว้นคนที่เปิดงานเอง)
  const title = (t.type === 'complaint' ? 'มีเรื่องร้องเรียนใหม่' : 'มีแจ้งเหตุใหม่') + (t.priority === 'urgent' ? ' · ด่วนมาก' : '');
  const { rows: [co] } = await c.query('select name from customers where id = $1', [t.customerId]);
  const to = me.role === 'customer' && ROUTES.includes(route) ? await byRole(c, route) : await dispatchers(c);
  if (!assignedNow) await notify(c, to.filter(x => x !== me.id), title, `${t.subject} · ${co?.name ?? '-'}`, tid);
  return tid;
});
// ช่างผู้รับผิดชอบงาน (ผู้ส่งอีเมลใบรายงาน) — ไม่มีก็ใช้ชื่อกลางของระบบ
// เซ็นหรือให้คะแนนหลังส่งอีเมลแล้ว = ต้องส่งใบรายงานฉบับใหม่ (ไม่ throw ถ้ายังไม่รัน migration 008)
export const reMail = id => pool.query('update reports set mailed_at = null, mailed_by = null where ticket_id = $1', [id]).catch(err => { if (err.code !== '42703') throw err; });
export const senderOf = async (q, ticketId) => (await q.query('select u.name, u.email, u.phone from tickets t join users u on u.id = t.assignee_id where t.id = $1', [ticketId])).rows[0] ?? null;
export async function reportRecipients(q, ticketId) {
  const { rows: [t] } = await q.query(`select t.subject, t.customer_id, c.email as cemail, to_jsonb(r) -> 'checklist' as cl,
      (select u.email from ticket_history h join users u on u.id = h.by_user where h.ticket_id = t.id and h.from_status is null order by h.id limit 1) as reporter
    from tickets t join customers c on c.id = t.customer_id left join reports r on r.ticket_id = t.id where t.id = $1`, [ticketId]);
  if (!t) return [];
  const isMA = t.cl != null || /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(t.subject);
  if (!isMA && t.reporter) return [t.reporter];
  const { rows: reps } = await q.query("select email from users where customer_id = $1 and role = 'customer' and approver and removed = false and email is not null", [t.customer_id]);
  return [...new Set((reps.length ? reps.map(r => r.email) : [t.cemail]).filter(Boolean))];
}

// ช่างหลายคนในงานเดียว (ตาราง ticket_techs จาก migration 019): คนแรก = ช่างหลัก (tickets.assignee_id) ที่เหลือบันทึกใน ticket_techs
// ยังไม่รัน migration = ใช้ได้แค่ช่างคนเดียวเหมือนเดิม
export const MAX_TECHS = 8;
export async function setTechs(c, ticketId: string, ids: string[]) {
  if (await schemaHas('ticket_techs', 'user_id')) {
    await c.query('delete from ticket_techs where ticket_id = $1', [ticketId]);
    for (const u of ids) await c.query('insert into ticket_techs (ticket_id, user_id) values ($1, $2) on conflict do nothing', [ticketId, u]);
  }
}
// ตรวจรายชื่อช่าง: ต้องเป็นช่างที่ยังใช้งาน และผู้สั่งมีสิทธิ์มอบหมาย (canAssignTech) · คืนรายชื่อไม่ซ้ำ หรือ null ถ้ามีคนไม่ผ่าน
export async function validTechs(me, ids: unknown, canAssignTech) {
  const list = [...new Set((Array.isArray(ids) ? ids : []).map(String))].slice(0, MAX_TECHS);
  if (!list.length) return [];
  // หัวหน้าทีม/ผู้ดูแลเลือกตัวเองเป็นผู้ทำงานได้ (ฟอร์มสร้างงานจากปฏิทิน)
  const { rows } = await pool.query("select id, name, team from users where id = any($1) and (role = 'technician' or (id = $2 and role in ('team_leader', 'admin'))) and removed = false", [list, me.id]);
  if (rows.length !== list.length || !rows.every(r => canAssignTech(me, r))) return null;
  return list.map(id => rows.find(r => r.id === id));
}
