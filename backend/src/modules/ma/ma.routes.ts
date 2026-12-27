import type http from 'node:http';
import { nextDueDate, maClash } from './ma-schedule.ts';
import { isManager } from '../../common/rules.ts';
import { PRIORITIES } from '../../config.ts';
import { pool, audit } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { runMaSchedules } from './ma.jobs.ts';
import { notify } from '../notification/notification.service.ts';

export async function maRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // ตารางงาน MA (หัวหน้าทีม/ผู้ดูแล): GET /api/ma-schedules · POST /api/ma-schedules (เพิ่ม) · POST /api/ma-schedules/:id (แก้ หรือ {active} อย่างเดียว = พัก/เปิด) · POST /api/ma-schedules/run (สร้างงานที่ถึงกำหนดของเดือนนี้ทันที)
  const maUrl = req.url.match(/^\/api\/ma-schedules(?:\/(\d{1,10}|run))?$/);
  if (maUrl && ['GET', 'POST'].includes(req.method)) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    // กันตั้งตารางซ้ำ (เดือนละ 2 งานในที่เดียวกัน): ต้องพักหรือลบอันเดิมก่อน
    const clash = async x => maClash((await pool.query('select id, customer_id, site_id, day_of_month, active from ma_schedules where customer_id = $1', [x.customer_id])).rows, x);
    try {
      if (req.method === 'GET') {
        const { rows } = await pool.query('select s.*, (select max(ym) from ma_runs r where r.schedule_id = s.id) as last_ym, (select ticket_id from ma_runs r where r.schedule_id = s.id order by ym desc limit 1) as last_ticket from ma_schedules s order by s.active desc, s.id');
        const now = new Date();
        return send(res, 200, rows.map(r => ({ id: r.id, customerId: r.customer_id, siteId: r.site_id, name: r.name, description: r.description, dayOfMonth: r.day_of_month,
          startTime: r.start_time?.slice(0, 5) ?? '', endTime: r.end_time?.slice(0, 5) ?? '', priority: r.priority, assignee: r.assignee_id, active: r.active, lastTicket: r.last_ticket, next: nextDueDate(now, r.day_of_month, r.last_ym) })));
      }
      if (maUrl[1] === 'run') return send(res, 200, { created: await runMaSchedules() });
      const b = await readJson(req);
      if (maUrl[1] && b.delete === true) {   // ลบตาราง — งานที่สร้างไปแล้วยังอยู่ (ma_runs ลบตามด้วย cascade)
        const r = await pool.query('delete from ma_schedules where id = $1 returning name', [maUrl[1]]);
        if (!r.rowCount) return send(res, 404, { error: 'not_found' });
        await audit(pool, me, 'ลบตารางงาน MA', `#${maUrl[1]} ${r.rows[0].name}`);
        return send(res, 200, { ok: true });
      }
      if (maUrl[1] && Object.keys(b).length === 1 && typeof b.active === 'boolean') {   // พัก/เปิดอย่างเดียว — ประวัติงานที่สร้างไปแล้วไม่ถูกแตะ
        const { rows: [cur] } = await pool.query('select id, customer_id, site_id, day_of_month from ma_schedules where id = $1', [maUrl[1]]);
        if (cur && b.active && await clash(cur)) return send(res, 409, { error: 'ma_duplicate' });
        const r = await pool.query('update ma_schedules set active = $2 where id = $1', [maUrl[1], b.active]);
        if (!r.rowCount) return send(res, 404, { error: 'not_found' });
        await audit(pool, me, b.active ? 'เปิดตารางงาน MA' : 'พักตารางงาน MA', `#${maUrl[1]}`);
        return send(res, 200, { ok: true });
      }
      const name = String(b.name ?? '').trim(), description = String(b.description ?? '').trim().slice(0, 1000), day = Number(b.dayOfMonth), priority = String(b.priority ?? 'medium');
      const startTime = b.startTime ? String(b.startTime) : null, endTime = b.endTime ? String(b.endTime) : null, assignee = b.assignee ? String(b.assignee) : null, siteId = b.siteId ? String(b.siteId) : null;
      if (!name || name.length > 120) return send(res, 400, { error: 'invalid_name' });
      if (!Number.isInteger(day) || day < 1 || day > 31) return send(res, 400, { error: 'invalid_day' });
      if (!PRIORITIES.includes(priority)) return send(res, 400, { error: 'invalid_priority' });
      if (startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return send(res, 400, { error: 'invalid_time' });
      if (endTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) return send(res, 400, { error: 'invalid_time' });
      if (startTime && endTime && endTime <= startTime) return send(res, 400, { error: 'invalid_time_range' });
      if (assignee && !(await pool.query("select 1 from users where id = $1 and role = 'technician' and removed = false", [assignee])).rowCount) return send(res, 400, { error: 'invalid_assignee' });
      if (maUrl[1]) {
        const { rows: [before] } = await pool.query('select assignee_id, customer_id from ma_schedules where id = $1', [maUrl[1]]);
        if (before && b.active !== false && await clash({ id: maUrl[1], customer_id: before.customer_id, site_id: siteId, day_of_month: day })) return send(res, 409, { error: 'ma_duplicate' });
        const r = await pool.query('update ma_schedules set name = $2, description = $3, day_of_month = $4, start_time = $5, priority = $6, assignee_id = $7, site_id = $8, active = $9, end_time = $10 where id = $1',
          [maUrl[1], name, description, day, startTime, priority, assignee, siteId, b.active !== false, endTime]);
        if (!r.rowCount) return send(res, 404, { error: 'not_found' });
        // แจ้งช่างทันทีเมื่อเปลี่ยนมาเป็นช่างประจำ (ไม่รอถึงวันที่กำหนด)
        if (assignee && assignee !== before?.assignee_id) await notify(pool, [assignee], 'คุณได้รับตารางงาน MA ประจำ', `${name} · ทุกวันที่ ${day}`, null, 'home');
        if (assignee && b.active !== false) await runMaSchedules(new Date(), Number(maUrl[1]));   // สร้างงานของเดือนนี้ทันที (ซ้ำไม่ได้ ดู ma_runs)
        await audit(pool, me, 'แก้ตารางงาน MA', `#${maUrl[1]} ${name}`);
      } else {
        const customerId = String(b.customerId ?? '');
        if (!(await pool.query('select 1 from customers where id = $1', [customerId])).rowCount) return send(res, 400, { error: 'invalid_company' });
        if (siteId && !(await pool.query('select 1 from sites where id = $1 and customer_id = $2', [siteId, customerId])).rowCount) return send(res, 400, { error: 'invalid_site' });
        if (b.active !== false && await clash({ customer_id: customerId, site_id: siteId, day_of_month: day })) return send(res, 409, { error: 'ma_duplicate' });
        const { rows: [added] } = await pool.query('insert into ma_schedules (customer_id, site_id, name, description, day_of_month, start_time, priority, assignee_id, active, created_by, end_time) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id',
          [customerId, siteId, name, description, day, startTime, priority, assignee, b.active !== false, me.id, endTime]);
        if (assignee) await notify(pool, [assignee], 'คุณได้รับตารางงาน MA ประจำ', `${name} · ทุกวันที่ ${day}`, null, 'home');
        if (assignee && b.active !== false) await runMaSchedules(new Date(), added.id);   // สร้างงานของเดือนนี้ทันที (ซ้ำไม่ได้ ดู ma_runs)
        await audit(pool, me, 'เพิ่มตารางงาน MA', name);
      }
      return send(res, 200, { ok: true });
    } catch (err) {
      if (err.code === '42P01') return send(res, 503, { error: 'migration_needed' });   // ยังไม่รัน migration 005
      throw err;
    }
  }
  return false;
}
