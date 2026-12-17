// ตรวจความถูกต้องของข้อมูล (อ่านอย่างเดียว: ธุรกรรม READ ONLY ไม่แก้อะไร) · ไม่พิมพ์ชื่อ/อีเมล/ข้อความลูกค้า มีแต่เลขงานและตัวเลข
const { pool } = await import('file:///opt/guru-service-desk/backend/src/database/pool.ts');
const c = await pool.connect();
await c.query('begin read only');
const out = [];
const run = async (name, sql, fmt = r => r.rows) => {
  try { const r = await c.query(sql); out.push([name, fmt(r)]); }
  catch (e) { out.push([name, 'ERR ' + e.message.slice(0, 120)]); await c.query('rollback').catch(() => {}); await c.query('begin read only'); }
};
const ids = r => ({ n: r.rowCount, ids: r.rows.slice(0, 15).map(x => x.id) });
const live = "to_jsonb(t)->>'deleted_at' is null";

await run('A1 งานทั้งหมดตามสถานะ (ไม่รวมถังขยะ)', `select status, count(*)::int n from tickets t where ${live} group by 1 order by 1`);
await run('A2 งานในถังขยะ', `select count(*)::int n, min(to_jsonb(t)->>'deleted_at') oldest from tickets t where not (${live})`);
await run('B1 เลขงาน: ต่ำสุด/สูงสุด/จำนวนแถว (รวมถังขยะ)', `select min(substr(id,3)::int) lo, max(substr(id,3)::int) hi, count(*)::int n from tickets where id ~ '^T-[0-9]+$'`);
await run('B2 เลขงานที่ขาดหาย (ไม่มีแถวในตาราง)', `select g as id from generate_series((select min(substr(id,3)::int) from tickets where id ~ '^T-[0-9]+$'), (select max(substr(id,3)::int) from tickets where id ~ '^T-[0-9]+$')) g where not exists (select 1 from tickets where id = 'T-' || g) limit 40`, r => ({ n: r.rowCount, ids: r.rows.map(x => 'T-' + x.id) }));
await run('C1 กำลังทำ/มอบหมายแล้ว แต่ไม่มีช่าง', `select id from tickets t where ${live} and status in ('assigned','in_progress','pending') and assignee_id is null`, ids);
await run('C2 สถานะ new แต่มีช่างหลักแล้ว', `select id from tickets t where ${live} and status = 'new' and assignee_id is not null`, ids);
await run('C3 งานค้าง ที่ช่างหลักถูกปิดบัญชี/ไม่ใช่ทีมงาน', `select t.id from tickets t join users u on u.id = t.assignee_id where ${live} and t.status in ('new','assigned','in_progress','pending') and (u.removed or u.role = 'customer')`, ids);
await run('C4 ช่างหลักไม่อยู่ในรายชื่อช่างของงาน (ticket_techs มีแต่ไม่มีช่างหลัก)', `select t.id from tickets t where ${live} and t.assignee_id is not null and exists (select 1 from ticket_techs x where x.ticket_id = t.id) and not exists (select 1 from ticket_techs x where x.ticket_id = t.id and x.user_id = t.assignee_id)`, ids);
await run('C5 งานที่มีช่างร่วมแต่ช่างร่วมถูกปิดบัญชี (งานยังไม่จบ)', `select distinct t.id from tickets t join ticket_techs x on x.ticket_id = t.id join users u on u.id = x.user_id where ${live} and t.status in ('new','assigned','in_progress','pending') and u.removed`, ids);
await run('D1 งานที่ไม่มีประวัติเลย', `select t.id from tickets t where ${live} and not exists (select 1 from ticket_history h where h.ticket_id = t.id)`, ids);
await run('D2 สถานะงาน ไม่ตรงกับรายการประวัติล่าสุด', `select t.id from tickets t join lateral (select to_status from ticket_history h where h.ticket_id = t.id order by at desc, id desc limit 1) l on true where ${live} and l.to_status <> t.status`, ids);
await run('D3 ประวัติสะดุด (from_status ไม่ตรงกับ to_status ก่อนหน้า)', `select distinct ticket_id as id from (select ticket_id, from_status, lag(to_status) over (partition by ticket_id order by at, id) prev, row_number() over (partition by ticket_id order by at, id) rn from ticket_history) s where rn > 1 and from_status is distinct from prev`, ids);
await run('D4 ประวัติแถวแรกไม่ใช่ "new"', `select ticket_id as id from (select ticket_id, to_status, row_number() over (partition by ticket_id order by at, id) rn from ticket_history) s where rn = 1 and to_status <> 'new'`, ids);
await run('E1 งานเสร็จ/ปิด แต่ไม่มีใบรายงาน', `select id, status from tickets t where ${live} and status in ('resolved','closed') and not exists (select 1 from reports r where r.ticket_id = t.id)`, r => ({ n: r.rowCount, byStatus: r.rows.reduce((a, x) => (a[x.status] = (a[x.status] || 0) + 1, a), {}), ids: r.rows.slice(0, 15).map(x => x.id) }));
await run('E2 มีใบรายงาน แต่งานยังไม่เสร็จ', `select t.id from tickets t join reports r on r.ticket_id = t.id where ${live} and t.status not in ('resolved','closed')`, ids);
await run('E3 ใบรายงาน: ชั่วโมงติดลบ/มากผิดปกติ', `select ticket_id as id, hours from reports where hours < 0 or hours > 100`, r => ({ n: r.rowCount, rows: r.rows.slice(0, 10) }));
await run('E4 เลขใบรายงานล่าสุด vs ตัวนับ', `select (select max(no) from reports) as max_no, (select last_value from report_seq) as seq, (select count(*)::int from reports) as n`);
await run('F1 เบี้ยเลี้ยงต่องาน (tickets.fee) ผิดช่วง', `select id, fee from tickets where fee is not null and (fee < 0 or fee > 1000000)`, r => ({ n: r.rowCount, rows: r.rows.slice(0, 10) }));
await run('F2 รวมเบี้ยเลี้ยงต่องาน แยกสถานะ', `select status, count(*) filter (where fee > 0)::int jobs, coalesce(sum(fee), 0)::int total from tickets t where ${live} group by 1 order by 1`);
await run('F3 ใบเบิก: ยอดรวมตามสถานะ', `select status, count(*)::int n, coalesce(sum(amount), 0)::numeric(12,2) total from expense_claims group by 1 order by 1`);
await run('F4 ใบเบิกผิดปกติ (ยอด<=0 / อนุมัติหรือจ่ายแล้วไม่มีผู้อนุมัติ / ผูกงานที่ไม่มี)', `select id, status, amount from expense_claims where amount <= 0 or (status in ('approved','paid','rejected') and (decided_by is null or decided_at is null))`, r => ({ n: r.rowCount, rows: r.rows.slice(0, 10) }));
await run('F5 ใบเบิกที่งานถูกลบ/ไม่ผูกงาน', `select count(*) filter (where ticket_id is null)::int no_ticket, count(*)::int total from expense_claims`);
await run('F6 OT: ยอดรวมตามสถานะ', `select status, source, count(*)::int n, coalesce(sum(amount), 0)::numeric(12,2) total from overtime_logs group by 1, 2 order by 1, 2`);
await run('F7 OT ผิดปกติ (ยอด<=0 / อนุมัติแล้วไม่มีผู้อนุมัติในรายการที่ช่างขอ)', `select id, status, amount from overtime_logs where amount <= 0 or (source = 'request' and status <> 'pending' and decided_by is null)`, r => ({ n: r.rowCount, rows: r.rows.slice(0, 10) }));
await run('F8 รายงานยอดเงินช่าง (pay_reports): จำนวนและสถานะลายเซ็น', `select count(*)::int n, count(*) filter (where lead_sig is not null)::int lead_signed, coalesce(sum(total), 0)::int sum_total, count(*) filter (where total < 0)::int negative from pay_reports`);
await run('F9 เบี้ยเลี้ยง/ระยะทางติดลบ (บริษัท สถานที่ รายงาน)', `select (select count(*)::int from customers where coalesce((to_jsonb(customers)->>'onsite_fee')::numeric, 0) < 0) cust_fee_neg, (select count(*)::int from sites where coalesce((to_jsonb(sites)->>'onsite_fee')::numeric, 0) < 0) site_fee_neg, (select count(*)::int from reports where coalesce((to_jsonb(reports)->>'km')::numeric, 0) < 0) km_neg, (select count(*)::int from projects where coalesce((to_jsonb(projects)->>'day_fee')::numeric, 0) < 0) day_fee_neg`);
await run('G1 ความเห็น/บันทึกงาน ที่ผู้เขียนไม่มีในระบบ', `select (select count(*)::int from comments x where not exists (select 1 from users u where u.id = x.by_user)) comments_orphan, (select count(*)::int from worklogs x where not exists (select 1 from users u where u.id = x.by_user)) worklogs_orphan, (select count(*)::int from ticket_history x where not exists (select 1 from users u where u.id = x.by_user)) history_orphan`);
await run('G2 รูปที่เจ้าของ (งาน) ไม่มีแล้ว', `select count(*)::int n from photos p where p.id ~ '^T-[0-9]+:' and not exists (select 1 from tickets t where t.id = split_part(p.id, ':', 1))`);
await run('H1 งานในถังขยะที่ผูก LINE (ทำให้ล้างถังไม่ได้ ทุกชั่วโมง)', `select count(*)::int n from tickets t where not (${live}) and exists (select 1 from line_cases lc where lc.ticket_id = t.id)`);
await run('H2 ข้อความช่างรอส่งถึงลูกค้า (ai.pending)', `select count(*)::int cases, coalesce(sum(jsonb_array_length(ai->'pending')), 0)::int msgs, min((ai->'pending'->0->>'at')) oldest_at from line_cases where jsonb_typeof(ai->'pending') = 'array' and jsonb_array_length(ai->'pending') > 0`);
await run('H3 งานจาก LINE ที่เปิดอยู่ ไม่มีช่างรับ นานกว่า 1 วัน', `select t.id from tickets t join line_cases lc on lc.ticket_id = t.id where ${live} and t.status in ('new','assigned') and t.assignee_id is null and t.created_at < now() - interval '1 day'`, ids);
await run('I1 บันทึกตรวจสอบ (audit_log)', `select count(*)::int n, min(at) first, max(at) last from audit_log`);
await run('I2 งานซ้ำ (บริษัท+หัวข้อเดียวกัน สร้างห่างกันไม่เกิน 2 นาที)', `select a.id from tickets a join tickets b on b.id > a.id and b.customer_id = a.customer_id and b.subject = a.subject and abs(extract(epoch from (b.created_at - a.created_at))) < 120`, ids);
await run('J1 โครงสร้าง: คำสั่ง DB ที่แอปใช้ลบได้ (สิทธิ์ DELETE ของ guru_app บนตารางสำคัญ)', `select table_name, string_agg(privilege_type, ',' order by privilege_type) privs from information_schema.role_table_grants where grantee = 'guru_app' and table_name in ('tickets','ticket_history','reports','signoffs','audit_log','expense_claims','overtime_logs','pay_reports') group by 1 order by 1`);

await c.query('rollback'); c.release(); await pool.end();
for (const [n, v] of out) console.log('## ' + n + '\n' + JSON.stringify(v));
