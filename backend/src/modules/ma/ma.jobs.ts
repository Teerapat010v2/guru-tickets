import { purgeExpired } from '../trash/trash.service.ts';
import { remindPayReports } from '../payreport/payreport.jobs.ts';
import { monthKey, dueDateThisMonth, isDue } from './ma-schedule.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { bumpRev } from '../../common/rev.ts';
import { notify, dispatchers, companyUsers } from '../notification/notification.service.ts';

// ---------- งาน MA ประจำเดือน (ตาราง ma_schedules) ----------
// ตัวสร้างงานทำงานที่ server เอง (ตอนเริ่มและทุกชั่วโมง) ไม่ต้องเปิดเบราว์เซอร์ · (ตาราง, เดือน) ซ้ำไม่ได้จาก ma_runs จึงไม่สร้างงานซ้ำ
// ยังไม่รัน migration 005 = ข้ามเงียบๆ
// onlyId: สร้างงานของเดือนนี้ให้ตารางนั้นทันที (แม้ยังไม่ถึงวันที่กำหนด) — ใช้ตอนบันทึกตารางพร้อมช่าง
export async function runMaSchedules(now = new Date(), onlyId = null) {
  let rows;
  try { rows = (await pool.query(`select s.*, c.name as cname, st.name as sname from ma_schedules s join customers c on c.id = s.customer_id left join sites st on st.id = s.site_id where s.active and to_jsonb(c)->>'deleted_at' is null and ($1::bigint is null or s.id = $1)`, [onlyId])).rows; }
  catch (err) { if (err.code !== '42P01') console.error('ma:', err.message); return 0; }
  const ym = monthKey(now), months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const hasPlan = (await pool.query("select 1 from information_schema.columns where table_name = 'tickets' and column_name = 'planned_on'")).rowCount > 0;
  let made = 0;
  // เตือนล่วงหน้า 3 วัน: ตารางที่ยังไม่มีช่างประจำและเดือนนี้ยังไม่ถึงวันสร้างงาน (เตือนครั้งเดียวต่อตารางต่อเดือน)
  for (const sch of rows) {
    if (sch.assignee_id || isDue(now, sch.day_of_month)) continue;
    const days = Math.ceil((new Date(`${dueDateThisMonth(now, sch.day_of_month)}T00:00:00+07:00`).getTime() - now.getTime()) / 86400000);
    if (days < 0 || days > 3) continue;
    const body = `${sch.cname}${sch.sname ? ' · ' + sch.sname : ''} · ${sch.name} (ตาราง #${sch.id} เดือน ${ym})`, title = 'ตารางงาน MA ยังไม่มีช่างประจำ · ถึงกำหนดอีก ' + days + ' วัน';
    try { if (!(await pool.query('select 1 from notifications where body = $1 and title like $2 limit 1', [body, 'ตารางงาน MA ยังไม่มีช่างประจำ%'])).rowCount) await inTx(async c => notify(c, await dispatchers(c), title, body)); } catch (err) { console.error('ma remind:', err.message); }
  }
  for (const sch of rows) {
    if (!onlyId && !isDue(now, sch.day_of_month)) continue;
    try {
      await inTx(async c => {
        const ins = await c.query('insert into ma_runs (schedule_id, ym) values ($1, $2) on conflict do nothing', [sch.id, ym]);
        if (!ins.rowCount) return;   // เดือนนี้สร้างแล้ว
        await c.query("select pg_advisory_xact_lock(hashtext('ticket_id'))");
        const { rows: [{ n }] } = await c.query("select coalesce(max(substr(id, 3)::bigint), 1000) + 1 as n from tickets");
        const tid = `T-${n}`, subject = `IT Maintenance Service ${months[now.getMonth()]} ${now.getFullYear() + 543} · ${sch.name}`.slice(0, 120);
        // ไม่ได้ตั้งเวลาเริ่มก็วางไว้ 09:00 — งานที่ไม่มีวันนัดจะไม่ขึ้นในปฏิทินของช่าง
        // เวลาสิ้นสุดใช้ end_time ของตาราง ถ้าไม่มี (ตารางเก่า) ใช้ เริ่ม + 3 ชั่วโมงเหมือนเดิม
        const start = sch.start_time || '09:00', plan = hasPlan ? [dueDateThisMonth(now, sch.day_of_month), start, sch.end_time?.slice(0, 5) || new Date(new Date(`1970-01-01T${start}Z`).getTime() + 3 * 3600000).toISOString().slice(11, 16)] : null;
        await c.query(`insert into tickets (id, type, customer_id, site_id, subject, category, priority, status, assignee_id${plan ? ', planned_on, planned_from, planned_to' : ''})
                       values ($1, 'service', $2, $3, $4, 'other', $5, $6, $7${plan ? ', $8, $9, $10' : ''})`,
          [tid, sch.customer_id, sch.site_id, subject, sch.priority, sch.assignee_id ? 'assigned' : 'new', sch.assignee_id, ...(plan ?? [])]);
        const by = sch.created_by ?? sch.assignee_id ?? 'system';
        await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, null, 'new', $2, 'สร้างอัตโนมัติจากตารางงาน MA ประจำเดือน')", [tid, by]);
        if (sch.assignee_id) await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user) values ($1, 'new', 'assigned', $2)", [tid, by]);
        if (sch.description) await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1, $2, 'internal', $3)", [tid, by, sch.description]);
        await c.query('update ma_runs set ticket_id = $3 where schedule_id = $1 and ym = $2', [sch.id, ym, tid]);
        await notify(c, [sch.assignee_id], 'มีงาน MA ประจำเดือนนี้', subject, tid);
        if (!sch.assignee_id) await notify(c, await dispatchers(c), 'งาน MA เดือนนี้ยังไม่ได้มอบหมายช่าง', subject, tid);   // กันลืม: เดิมไม่มีใครถูกแจ้งเลยเมื่อไม่มีช่างประจำ
        if (plan) await notify(c, await companyUsers(c, sch.customer_id), 'ช่างจะเข้าไปที่สถานที่ของคุณ', `${subject} · ${plan[0]} ${String(plan[1]).slice(0, 5)}–${plan[2]}`, tid);
        await audit(c, { name: 'ระบบ', role: 'system' }, `สร้างงาน MA ประจำเดือน ${tid}`, `ตาราง #${sch.id} เดือน ${ym}`);
        made++;
      });
    } catch (err) { console.error(`ma schedule #${sch.id}:`, err.message); }
  }
  bumpRev();   // งานอัตโนมัติไม่ผ่าน POST จึงไม่เพิ่มเลขแก้ไข — ให้หน้าเว็บที่เปิดอยู่เห็นการแจ้งเตือนใหม่
  return made;
}

// กันลืม: งานยังไม่มีช่างเกิน 4 ชม. → แจ้งหัวหน้า · ช่างรับงานแล้วเกิน 4 ชม. ยังไม่กดเริ่ม → แจ้งช่าง (ซ้ำได้ไม่เกินวันละครั้งต่องาน)
export async function runReminders() {
  const H4 = 4 * 3600000, now = Date.now();
  const { rows } = await pool.query(`select t.id, t.subject, t.status, t.assignee_id,
      (select min(h.at) from ticket_history h where h.ticket_id = t.id) as created,
      (select max(h.at) from ticket_history h where h.ticket_id = t.id and h.to_status = 'assigned') as assigned_at,
      to_char(t.planned_on, 'YYYY-MM-DD') as planned_on, to_char(t.planned_from, 'HH24:MI') as planned_from
    from tickets t where t.status in ('new', 'assigned') and to_jsonb(t)->>'deleted_at' is null`);
  const sent = (id, title) => pool.query("select 1 from notifications where ticket_id = $1 and title = $2 and at > now() - interval '24 hours' limit 1", [id, title]).then(r => r.rowCount > 0);
  for (const t of rows) {
    if (t.status === 'new' && !t.assignee_id && t.created && now - t.created > H4 && !(await sent(t.id, 'ยังไม่มีช่างรับงาน')))
      await notify(pool, await dispatchers(pool), 'ยังไม่มีช่างรับงาน', t.subject, t.id);
    // งานที่นัดไว้ล่วงหน้า: ยังไม่ถึงเวลานัดก็ยังไม่ต้องเตือนให้กดเริ่ม (เวลานัดเป็นเวลาไทย)
    const startAt = t.planned_on ? Date.parse(`${t.planned_on}T${t.planned_from || '00:00'}:00+07:00`) : null;
    if (t.status === 'assigned' && t.assignee_id && t.assigned_at && now - t.assigned_at > H4 && !(startAt && now < startAt) && !(await sent(t.id, 'ยังไม่ได้กดเริ่มงาน')))
      await notify(pool, [t.assignee_id], 'ยังไม่ได้กดเริ่มงาน', t.subject, t.id);
  }
}

export function startJobs() {
  const purge = () => purgeExpired().then(r => { if (r.tickets || r.customers) console.log('ถังขยะ: ลบถาวร', r); }).catch(err => console.error('trash:', err.message));
  setTimeout(purge, 30000); setInterval(purge, 3600000);
  setTimeout(() => runMaSchedules().catch(err => console.error('ma:', err.message)), 15000);
  setInterval(() => runMaSchedules().catch(err => console.error('ma:', err.message)), 3600000);
  const payDue = () => remindPayReports().then(n => { if (n) console.log('เตือนส่งรายงานการทำงาน:', n, 'คน'); }).catch(err => console.error('pay remind:', err.message));
  setTimeout(payDue, 20000); setInterval(payDue, 10 * 60000);
  setInterval(() => runReminders().catch(err => console.error('remind:', err.message)), 3600000);
}
