import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager, canEditProject } from '../../common/rules.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, readJson, PHOTO_BODY } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { notify, dispatchers, companyUsers } from '../notification/notification.service.ts';
import { parsePhotos } from '../photo/photo.service.ts';
import { schemaHas } from '../../common/schema.ts';
import { EMAIL } from '../../config.ts';
import { mailStatus, sendProjectReportMail } from '../mail/mail.ts';

// ประเภทงานโปรเจกต์: cctv กล้องวงจรปิด · server เซิร์ฟเวอร์ · computer คอมพิวเตอร์ · appdev พัฒนาแอป · หรือพิมพ์เอง (อื่นๆ) เก็บเป็นข้อความ
// ค่าจากฟอร์มโปรเจกต์ (สร้าง/แก้ไขใช้ชุดเดียวกัน) · บริษัท สถานที่ ประเภท ไม่บังคับ · ช่างอย่างน้อย 1 คน (คนแรก = ผู้รับผิดชอบหลัก)
function readProjectForm(b) {
  const name = String(b.name ?? '').trim(), due = String(b.due ?? ''), category = String(b.category ?? '').trim();
  const customerId = String(b.customerId ?? ''), siteId = String(b.siteId ?? ''), location = String(b.location ?? '').trim();   // location = สถานที่อื่น/ที่อยู่/ลิงก์แผนที่
  const raw = Array.isArray(b.techIds) ? b.techIds : b.ownerId ? [b.ownerId] : [];
  const techIds = [...new Set(raw.map(x => String(x ?? '')).filter(Boolean))];
  const err = !name || name.length > 120 ? 'invalid_name'
    : category.length > 60 ? 'invalid_category'
    : !/^\d{4}-\d\d-\d\d$/.test(due) || Number.isNaN(Date.parse(due)) || due < '2000-01-01' || due > '2100-12-31' ? 'invalid_date'   // กันปี พ.ศ. ที่หลุดมาเป็น ค.ศ. (เช่น 2569)
    : location.length > 300 ? 'invalid_text'
    : !techIds.length || techIds.length > 20 ? 'invalid_assignee' : '';
  const dayFee = b.dayFee === undefined || b.dayFee === null || b.dayFee === '' ? null : Math.round(Number(b.dayFee));
  const feeErr = dayFee !== null && (!Number.isFinite(dayFee) || dayFee < 0 || dayFee > 1_000_000) ? 'invalid_amount' : '';
  const branchId = String(b.branchId ?? '');   // สาขา (migration 045) · ว่าง = ไม่ระบุ
  // เบี้ยเลี้ยงรายช่าง: เฉพาะช่างที่อยู่ในโปรเจกต์ · ค่าว่าง = ใช้ค่ากลาง (dayFee)
  const techFees: Record<string, number> = {};
  let tfErr = '';
  for (const [k, v] of Object.entries(b.techFees && typeof b.techFees === 'object' ? b.techFees : {})) {
    if (v === null || v === '' || v === undefined || !techIds.includes(k)) continue;
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > 1_000_000) tfErr = 'invalid_amount'; else techFees[k] = n;
  }
  return { err: err || feeErr || tfErr, name, due, category, customerId, siteId, location, techIds, dayFee, techFees, branchId };
}

// ตรวจบริษัท/สถานที่/ช่างในฐานข้อมูล → คืนชื่อบริษัท ('' = ไม่ระบุ) หรือรหัสข้อผิดพลาด
async function checkRefs(c, f) {
  let cust = '';
  if (f.customerId) {
    const { rows: [cu] } = await c.query("select name from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is null", [f.customerId]);
    if (!cu) return { error: 'invalid_customer' };
    cust = cu.name;
    if (f.siteId && !(await c.query('select 1 from sites where id = $1 and customer_id = $2', [f.siteId, f.customerId])).rowCount) return { error: 'invalid_site' };
  } else if (f.siteId) return { error: 'invalid_site' };
  const { rows } = await c.query("select id from users where id = any($1) and role = 'technician' and removed = false", [f.techIds]);
  if (rows.length !== f.techIds.length) return { error: 'invalid_assignee' };
  if (f.branchId && !(await c.query('select 1 from branches where id = $1', [f.branchId])).rowCount) return { error: 'invalid_site' };
  return { cust };
}

export async function projectRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // โปรเจกต์: POST /api/projects = สร้าง (หัวหน้าทีม/ผู้ดูแล) · /api/projects/:id = แก้ไข · /api/projects/:id/tasks = เพิ่มขั้นตอน
  //           /tasks/:tid = ติ๊กเสร็จ/ยกเลิก (บันทึกเวลาที่ติ๊ก) · แนบ/ลบรูป · {delete:true} ลบขั้นตอน
  const rpUrl = req.method === 'POST' && req.url.match(/^\/api\/projects\/([\w-]{1,40})\/reports(\/mail)?$/);
  if (rpUrl) return rpUrl[2] ? mailDailyReport(req, res, rpUrl[1]) : dailyReport(req, res, rpUrl[1]);
  const vsUrl = req.method === 'POST' && req.url.match(/^\/api\/projects\/([\w-]{1,40})\/visits$/);
  if (vsUrl) return projectVisit(req, res, vsUrl[1]);
  const pjUrl = req.method === 'POST' && req.url.match(/^\/api\/projects(?:\/([\w-]{1,40})(?:\/tasks(?:\/(\d{1,18}))?)?)?$/);
  if (!pjUrl) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  const [path, pid, taskId] = pjUrl, isTasks = path.includes('/tasks');
  const b = await readJson(req, PHOTO_BODY);
  const team = await schemaHas('projects', 'tech_ids');   // migration 038: ช่างหลายคน + ประเภทไม่บังคับ + เวลาติ๊ก
  const hasLoc = team || await schemaHas('projects', 'location');

  if (!pid) {
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    const f = readProjectForm(b);
    const tasks = (Array.isArray(b.tasks) ? b.tasks : []).map(x => String(x ?? '').trim().slice(0, 120)).filter(Boolean);
    if (f.err) return send(res, 400, { error: f.err });
    if (tasks.length > 50) return send(res, 400, { error: 'invalid_text' });
    if ((!hasLoc && (!f.customerId || f.location)) || (!team && f.techIds.length > 1)) return send(res, 400, { error: 'migration_needed' });
    const out = await inTx(async c => {
      const r = await checkRefs(c, f);
      if (r.error) return r.error;
      const id = `PJ${randomBytes(4).toString('hex')}`, owner = f.techIds[0];
      if (team) await c.query('insert into projects (id, name, category, customer_id, site_id, owner_id, due, location, tech_ids) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [id, f.name, f.category || null, f.customerId || null, f.siteId || null, owner, f.due, f.location || null, f.techIds]);
      else if (hasLoc) await c.query('insert into projects (id, name, category, customer_id, site_id, owner_id, due, location) values ($1, $2, $3, $4, $5, $6, $7, $8)',
        [id, f.name, f.category || 'other', f.customerId || null, f.siteId || null, owner, f.due, f.location || null]);
      else await c.query('insert into projects (id, name, category, customer_id, site_id, owner_id, due) values ($1, $2, $3, $4, $5, $6, $7)',
        [id, f.name, f.category || 'other', f.customerId, f.siteId || null, owner, f.due]);
      for (let i = 0; i < tasks.length; i++) await c.query('insert into project_tasks (project_id, position, text) values ($1, $2, $3)', [id, i + 1, tasks[i]]);
      await notify(c, f.techIds, 'ได้รับมอบหมายโปรเจกต์', r.cust ? `${f.name} · ${r.cust}` : f.name, null, 'projects');
      if (f.dayFee !== null && await schemaHas('projects', 'day_fee')) await c.query('update projects set day_fee = $2 where id = $1', [id, f.dayFee]);
      if (Object.keys(f.techFees).length && await schemaHas('projects', 'tech_fees')) await c.query('update projects set tech_fees = $2::jsonb where id = $1', [id, JSON.stringify(f.techFees)]);
      if (await schemaHas('projects', 'branch_id')) await c.query('update projects set branch_id = $2 where id = $1', [id, f.branchId || null]);
      await audit(c, me, 'สร้างโปรเจกต์', f.name);
      return { id };
    });
    return typeof out === 'object' ? send(res, 200, out) : send(res, 400, { error: out });
  }

  const { rows: [p] } = await pool.query(`select id, name, customer_id, owner_id, ${team ? 'tech_ids' : "'{}'::text[] as tech_ids"} from projects where id = $1`, [pid]);
  if (!p) return send(res, 404, { error: 'not_found' });

  if (!isTasks) {
    // แก้ไขโปรเจกต์: หัวหน้าทีม/ผู้ดูแล — ชื่อ ประเภท บริษัท สถานที่ กำหนดเสร็จ ช่าง · {delete:true} = ลบโปรเจกต์ทั้งหมด (ขั้นตอน + รูปหลักฐาน)
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (b.delete === true) {
      if (me.role !== 'admin') return send(res, 403, { error: 'forbidden' });   // ลบโปรเจกต์ได้เฉพาะผู้ดูแลระบบ
      await inTx(async c => {
        await c.query('delete from photos where id in (select proof from project_tasks where project_id = $1 and proof is not null)', [pid]);
        if (await schemaHas('project_reports', 'photos')) await c.query('delete from photos where id in (select unnest(photos) from project_reports where project_id = $1)', [pid]);
        await c.query('delete from project_tasks where project_id = $1', [pid]);
        await c.query('delete from projects where id = $1', [pid]);
        const techs = [...new Set([p.owner_id, ...(p.tech_ids ?? [])])].filter(x => x && x !== me.id);
        if (techs.length) await notify(c, techs, 'โปรเจกต์ถูกลบ', p.name, null, 'projects');
        await audit(c, me, 'ลบโปรเจกต์', p.name);
      });
      return send(res, 200, { ok: true });
    }
    if (!team) return send(res, 400, { error: 'migration_needed' });
    const f = readProjectForm(b);
    if (f.err) return send(res, 400, { error: f.err });
    const out = await inTx(async c => {
      const r = await checkRefs(c, f);
      if (r.error) return r.error;
      await c.query('update projects set name = $2, category = $3, customer_id = $4, site_id = $5, owner_id = $6, due = $7, location = $8, tech_ids = $9 where id = $1',
        [pid, f.name, f.category || null, f.customerId || null, f.siteId || null, f.techIds[0], f.due, f.location || null, f.techIds]);
      const added = f.techIds.filter(x => !(p.tech_ids ?? []).includes(x) && x !== p.owner_id);
      if (added.length) await notify(c, added, 'ได้รับมอบหมายโปรเจกต์', r.cust ? `${f.name} · ${r.cust}` : f.name, null, 'projects');
      if (await schemaHas('projects', 'day_fee')) await c.query('update projects set day_fee = $2 where id = $1', [pid, f.dayFee]);   // ว่าง = ไม่มี
      if (await schemaHas('projects', 'tech_fees')) await c.query('update projects set tech_fees = $2::jsonb where id = $1', [pid, JSON.stringify(f.techFees)]);
      if (await schemaHas('projects', 'branch_id')) await c.query('update projects set branch_id = $2 where id = $1', [pid, f.branchId || null]);
      await audit(c, me, 'แก้ไขโปรเจกต์', f.name);
      return { ok: true };
    });
    return typeof out === 'object' ? send(res, 200, out) : send(res, 400, { error: out });
  }

  if (!canEditProject(me, p)) return send(res, 403, { error: 'forbidden' });
  if (!taskId) {
    const text = String(b.text ?? '').trim();
    if (!text || text.length > 120) return send(res, 400, { error: 'invalid_text' });
    await inTx(async c => {
      await c.query('select 1 from projects where id = $1 for update', [pid]);   // กันสองคนได้ลำดับเดียวกัน
      await c.query('insert into project_tasks (project_id, position, text) select $1, coalesce(max(position), 0) + 1, $2 from project_tasks where project_id = $1', [pid, text]);
    });
    return send(res, 200, { ok: true });
  }
  if (b.delete === true) {
    // ลบขั้นตอน (พร้อมรูปหลักฐาน)
    const ok = await inTx(async c => {
      const { rows: [t] } = await c.query('delete from project_tasks where id = $1 and project_id = $2 returning text, proof', [taskId, pid]);
      if (!t) return false;
      if (t.proof) await c.query('delete from photos where id = $1', [t.proof]);
      await audit(c, me, `โปรเจกต์ ${p.name}`, `ลบขั้นตอน: ${t.text}`);
      return true;
    });
    return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
  }
  // สลับลำดับขั้นตอน: {move: -1} ขึ้น · {move: 1} ลง (สลับตำแหน่งกับขั้นที่ติดกัน · เรียงเลขใหม่ 1..n ทั้งโปรเจกต์ กันเลขซ้ำของข้อมูลเก่า)
  // ลากไปวาง: {moveTo: ลำดับใหม่ เริ่ม 0}
  if (b.move === -1 || b.move === 1 || (Number.isInteger(b.moveTo) && b.moveTo >= 0 && b.moveTo < 500)) {
    const ok = await inTx(async c => {
      await c.query('select 1 from projects where id = $1 for update', [pid]);
      const { rows } = await c.query('select id::text as id, text from project_tasks where project_id = $1 order by position, id', [pid]);
      const i = rows.findIndex(r => r.id === String(taskId));
      if (i < 0) return false;
      const j = Math.min(Math.max(Number.isInteger(b.moveTo) ? b.moveTo : i + b.move, 0), rows.length - 1);
      if (j === i) return true;   // ที่เดิม / อยู่บนสุด-ล่างสุดแล้ว
      const [t] = rows.splice(i, 1); rows.splice(j, 0, t);
      for (let k = 0; k < rows.length; k++) await c.query('update project_tasks set position = $2 where id = $1', [rows[k].id, k + 1]);
      await audit(c, me, `โปรเจกต์ ${p.name}`, `ย้ายขั้นตอนไปลำดับที่ ${j + 1}: ${t.text}`);
      return true;
    });
    return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
  }
  // หลักฐาน: {photo: dataURL} แนบรูปแทนรูปเดิม · {photo: null} ลบรูป
  if (b.photo !== undefined) {
    if (b.photo !== null && !parsePhotos([b.photo], 1)) return send(res, 400, { error: 'invalid_photo' });
    const ok = await inTx(async c => {
      const { rows: [t] } = await c.query('select proof from project_tasks where id = $1 and project_id = $2 for update', [taskId, pid]);
      if (!t) return false;
      if (t.proof) await c.query('delete from photos where id = $1', [t.proof]);
      // รหัส = เจ้าของ(รหัสโปรเจกต์):p<รหัสขั้นตอน>:สุ่ม — ให้ /api/photos ตรวจสิทธิ์ได้
      const proof = b.photo ? `${pid}:p${taskId}:${randomBytes(6).toString('hex')}` : null;
      if (proof) await c.query('insert into photos (id, data) values ($1, $2)', [proof, b.photo]);
      await c.query('update project_tasks set proof = $3 where id = $1 and project_id = $2', [taskId, pid, proof]);
      await audit(c, me, `โปรเจกต์ ${p.name}`, proof ? '📎 แนบรูปหลักฐานขั้นตอน' : 'ลบรูปหลักฐานขั้นตอน');
      return true;
    });
    return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
  }
  // แก้เวลาที่ทำเสร็จของขั้นตอนที่ติ๊กแล้ว (ติ๊กช้ากว่าที่ทำจริง): {doneAt: ISO}
  if (b.doneAt !== undefined) {
    const at = new Date(typeof b.doneAt === 'string' ? b.doneAt : NaN);
    if (!team || isNaN(+at) || at.getFullYear() < 2000 || +at > Date.now() + 5 * 60000) return send(res, 400, { error: 'invalid_date' });
    const { rows: [cur] } = await pool.query('select done_by from project_tasks where id = $1 and project_id = $2', [taskId, pid]);
    if (cur?.done_by && cur.done_by !== me.id && me.role !== 'admin') return send(res, 403, { error: 'not_yours' });   // แก้เวลาได้เฉพาะคนที่ติ๊ก
    const { rows: [t] } = await pool.query('update project_tasks set done_at = $3 where id = $1 and project_id = $2 and done returning text', [taskId, pid, at]);
    if (!t) return send(res, 404, { error: 'not_found' });
    await audit(pool, me, `โปรเจกต์ ${p.name}`, `แก้เวลาเสร็จ: ${t.text} → ${at.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' })}`);
    return send(res, 200, { ok: true });
  }
  const done = b.done === true;
  const ok = await inTx(async c => {
    // คนที่ติ๊กเสร็จเท่านั้นยกเลิกการติ๊กได้ (ผู้ดูแลระบบแก้ให้ได้) · ขั้นที่เสร็จแล้วคนอื่นติ๊กทับไม่ได้ (เวลา/ชื่อคนทำไม่เปลี่ยน)
    if (team) {
      const { rows: [cur] } = await c.query('select done, done_by from project_tasks where id = $1 and project_id = $2 for update', [taskId, pid]);
      if (!cur) return false;
      if (cur.done === done) return 'same';
      if (!done && cur.done_by && cur.done_by !== me.id && me.role !== 'admin') return 'not_yours';
    }
    const { rows: [t] } = team
      ? await c.query('update project_tasks set done = $3, done_at = case when $3 then now() end, done_by = case when $3 then $4 end where id = $1 and project_id = $2 returning text', [taskId, pid, done, me.id])
      : await c.query('update project_tasks set done = $3 where id = $1 and project_id = $2 returning text', [taskId, pid, done]);
    if (!t) return false;
    if (done) await logVisit(c, pid, me.id, me.id);   // ติ๊กขั้นตอน = มาทำงานโปรเจกต์วันนี้
    await audit(c, me, `โปรเจกต์ ${p.name}`, `${done ? '✓' : '↺'} ${t.text}`);
    // ขั้นสุดท้ายเสร็จ: แจ้งลูกค้าของบริษัทและหัวหน้าทีม/ผู้ดูแล
    const { rows: [s] } = await c.query('select count(*) filter (where not done)::int as left from project_tasks where project_id = $1', [pid]);
    if (done && s.left === 0)
      await notify(c, [...(p.customer_id ? await companyUsers(c, p.customer_id) : []), ...await dispatchers(c)].filter(x => x !== me.id), 'โปรเจกต์เสร็จแล้ว', p.name, null, 'projects');
    return true;
  });
  if (ok === 'not_yours') return send(res, 403, { error: 'not_yours' });
  return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
}

/* บันทึกว่าใครมาทำงานโปรเจกต์วันไหน (migration 044 · ยังไม่รัน = ข้าม) — วันละครั้งต่อคน */
const bkkDay = () => new Date().toLocaleDateString('sv', { timeZone: 'Asia/Bangkok' });
async function logVisit(c, pid, userId, by, day = bkkDay(), note = '') {
  if (!(await schemaHas('project_visits', 'day'))) return;
  await c.query('insert into project_visits (project_id, user_id, day, by_user, note) values ($1, $2, $3, $4, $5) on conflict (project_id, user_id, day) do nothing', [pid, userId, day, by, note]);
}
/* ลงชื่อมาทำงาน: POST /api/projects/:id/visits {day?, user?, note?} · {day, user, delete: true} = ลบ
   ช่างในโปรเจกต์ลงชื่อตัวเอง · หัวหน้าทีม/ผู้ดูแลลงหรือลบให้ช่างคนไหนก็ได้ · ช่างลบได้เฉพาะของตัวเอง */
async function projectVisit(req, res, pid) {
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!(await schemaHas('project_visits', 'day'))) return send(res, 400, { error: 'migration_needed' });
  const b = await readJson(req, 4_000);
  const { rows: [p] } = await pool.query("select id, name, owner_id, coalesce(tech_ids, '{}') as tech_ids from projects where id = $1", [pid]);
  if (!p) return send(res, 404, { error: 'not_found' });
  if (!canEditProject(me, p)) return send(res, 403, { error: 'forbidden' });
  const user = String(b.user || me.id), day = String(b.day || bkkDay()), note = clip(b.note, 200);
  if (user !== me.id && !isManager(me)) return send(res, 403, { error: 'forbidden' });
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)) || day < '2000-01-01' || day > bkkDay()) return send(res, 400, { error: 'invalid_date' });
  const { rows: [u] } = await pool.query('select name from users where id = $1 and removed = false', [user]);
  if (!u) return send(res, 400, { error: 'invalid_assignee' });
  await inTx(async c => {
    if (b.delete === true) await c.query('delete from project_visits where project_id = $1 and user_id = $2 and day = $3', [pid, user, day]);
    else await logVisit(c, pid, user, me.id, day, note);
    await audit(c, me, `โปรเจกต์ ${p.name}`, `${b.delete === true ? 'ลบการมาทำงาน' : 'บันทึกมาทำงาน'} ${u.name} · ${day}`);
  });
  return send(res, 200, { ok: true });
}

/* รายงานความคืบหน้าประจำวัน: POST /api/projects/:id/reports
   {day, done, issue, next, photos: [dataURL ใหม่], keep: [รหัสรูปเดิมที่เก็บไว้]} = ส่ง/แก้รายงานของวันนั้น (วันละหนึ่งฉบับต่อโปรเจกต์) · {day, delete: true} = ลบ
   ช่างในโปรเจกต์และหัวหน้าทีม/ผู้ดูแลส่งได้ · ส่งแล้วแจ้งลูกค้าของบริษัท หัวหน้าทีม และช่างคนอื่นในโปรเจกต์ */
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
async function dailyReport(req, res, pid) {
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!(await schemaHas('project_reports', 'day'))) return send(res, 400, { error: 'migration_needed' });
  const b = await readJson(req, PHOTO_BODY);
  const { rows: [p] } = await pool.query("select id, name, customer_id, owner_id, coalesce(tech_ids, '{}') as tech_ids from projects where id = $1", [pid]);
  if (!p) return send(res, 404, { error: 'not_found' });
  if (!canEditProject(me, p)) return send(res, 403, { error: 'forbidden' });
  const day = String(b.day ?? ''), today = new Date().toLocaleDateString('sv', { timeZone: 'Asia/Bangkok' });
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)) || day < '2000-01-01' || day > today) return send(res, 400, { error: 'invalid_date' });
  // หลายคนเขียนรายงานวันเดียวกันได้ (คนละฉบับ · migration 044) · หัวหน้าทีม/ผู้ดูแลแก้/ลบของคนอื่นได้ด้วย {by}
  const multi = await schemaHas('project_visits', 'day'), who = multi && b.by && String(b.by) !== me.id ? String(b.by) : me.id;
  if (who !== me.id && !isManager(me)) return send(res, 403, { error: 'forbidden' });
  const { rows: [old] } = multi
    ? await pool.query('select id, photos from project_reports where project_id = $1 and day = $2 and by_user = $3', [pid, day, who])
    : await pool.query('select id, photos from project_reports where project_id = $1 and day = $2', [pid, day]);
  if (who !== me.id && !old) return send(res, 404, { error: 'not_found' });
  if (b.delete === true) {
    if (!old) return send(res, 404, { error: 'not_found' });
    await inTx(async c => {
      if (old.photos.length) await c.query('delete from photos where id = any($1)', [old.photos]);
      await c.query('delete from project_reports where id = $1', [old.id]);
      await audit(c, me, `โปรเจกต์ ${p.name}`, `ลบรายงานประจำวัน ${day}`);
    });
    return send(res, 200, { ok: true });
  }
  const done = clip(b.done, 3000), issue = clip(b.issue, 2000), next = clip(b.next, 2000);
  if (!done) return send(res, 400, { error: 'invalid_text' });
  const keep = [...new Set((Array.isArray(b.keep) ? b.keep : []).map(String))].filter(x => old?.photos.includes(x));   // ไม่ซ้ำ = ไม่เกินจำนวนรูปเดิม
  const add = Array.isArray(b.photos) && b.photos.length ? parsePhotos(b.photos, 4 - keep.length) : [];
  if (!add) return send(res, 400, { error: 'invalid_photo' });
  const out = await inTx(async c => {
    const { rows: [{ total, fin }] } = await c.query('select count(*)::int as total, count(*) filter (where done)::int as fin from project_tasks where project_id = $1', [pid]);
    const pct = total ? Math.round(fin * 100 / total) : 0;
    const { rows: [r] } = await c.query(`insert into project_reports (project_id, day, pct, done_text, issue, next_text, by_user) values ($1,$2,$3,$4,$5,$6,$7)
      on conflict (project_id, day${multi ? ', by_user' : ''}) do update set pct = excluded.pct, done_text = excluded.done_text, issue = excluded.issue, next_text = excluded.next_text, by_user = excluded.by_user, at = now()
      returning id`, [pid, day, pct, done, issue, next, who]);
    await logVisit(c, pid, who, me.id, day);
    const drop = (old?.photos ?? []).filter(x => !keep.includes(x));
    if (drop.length) await c.query('delete from photos where id = any($1)', [drop]);
    const ids = [...keep];
    for (const data of add) {   // รหัส = โปรเจกต์:d<รหัสรายงาน>:สุ่ม — ให้ /api/photos ตรวจสิทธิ์ได้
      const id = `${pid}:d${r.id}:${randomBytes(6).toString('hex')}`;
      await c.query('insert into photos (id, data) values ($1, $2)', [id, data]);
      ids.push(id);
    }
    await c.query('update project_reports set photos = $2 where id = $1', [r.id, ids]);
    await audit(c, me, `โปรเจกต์ ${p.name}`, `${old ? 'แก้' : 'ส่ง'}รายงานประจำวัน ${day} · ${pct}%`);
    const dTh = new Date(day + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Asia/Bangkok' });
    const to = [...(p.customer_id ? await companyUsers(c, p.customer_id) : []), ...await dispatchers(c), p.owner_id, ...p.tech_ids].filter(x => x && x !== me.id);
    if (!old) await notify(c, to, 'รายงานความคืบหน้าประจำวัน', `${p.name} · ${dTh} · ${pct}%`, null, `pj:${pid}`);
    return { ok: true, id: r.id, pct };
  });
  return send(res, 200, out);
}

/* ส่งรายงานประจำวันทางอีเมลพร้อม PDF (หน้าเว็บสร้าง PDF แล้วส่งมา): POST /api/projects/:id/reports/mail {day, to: [อีเมล], pdf: dataURL}
   ช่างในโปรเจกต์และหัวหน้าทีม/ผู้ดูแล · สำเนาถึง Support เสมอ · ตอบกลับเข้าอีเมลคนส่ง · อีเมลระบบยังไม่ตั้ง = mail_off (หน้าเว็บเปิดร่างใน Outlook แทน) */
async function mailDailyReport(req, res, pid) {
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!(await schemaHas('project_reports', 'mailed_at'))) return send(res, 400, { error: 'migration_needed' });
  const b = await readJson(req, 12_000_000);
  const { rows: [p] } = await pool.query("select p.id, p.name, p.customer_id, p.owner_id, coalesce(p.tech_ids, '{}') as tech_ids, c.name as cust, to_jsonb(c)->>'eng_name' as eng from projects p left join customers c on c.id = p.customer_id where p.id = $1", [pid]);
  if (!p) return send(res, 404, { error: 'not_found' });
  if (!canEditProject(me, p)) return send(res, 403, { error: 'forbidden' });
  const { rows: [r] } = await pool.query("select id, to_char(day, 'YYYY-MM-DD') as day, pct, done_text, issue, next_text from project_reports where project_id = $1 and day = $2 and ($3::text is null or by_user = $3) order by (by_user = $4) desc nulls last limit 1", [pid, String(b.day ?? ''), b.by ? String(b.by) : null, me.id]);
  if (!r) return send(res, 404, { error: 'not_found' });
  const to = [...new Set((Array.isArray(b.to) ? b.to : []).map(x => String(x ?? '').trim().toLowerCase()).filter(Boolean))];
  if (!to.length || to.length > 10 || to.some(x => x.length > 120 || !EMAIL.test(x))) return send(res, 400, { error: 'invalid_email' });
  const m = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.pdf ?? '')), pdf = m ? Buffer.from(m[1], 'base64') : null;
  if (!pdf || pdf.length < 100 || pdf.length > 9_000_000 || pdf.subarray(0, 5).toString() !== '%PDF-') return send(res, 400, { error: 'invalid_file' });
  if ((await mailStatus()).state !== 'ok') return send(res, 503, { error: 'mail_off' });
  const { rows: [sender] } = await pool.query('select name, email, phone from users where id = $1', [me.id]);
  const safe = String(p.name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'Project';
  try {
    await sendProjectReportMail(to, { project: p.name, customer: p.eng || p.cust || '', day: r.day, pct: r.pct, done: r.done_text, issue: r.issue, next: r.next_text }, pdf, `Progress Report - ${safe} - ${r.day}.pdf`, sender);
  } catch (err) {
    console.error('project mail:', err.message);
    return send(res, 502, { error: 'mail_failed' });
  }
  await pool.query('update project_reports set mailed_at = now(), mailed_to = $2 where id = $1', [r.id, to]);
  await audit(pool, me, `โปรเจกต์ ${p.name}`, `ส่งอีเมลรายงานประจำวัน ${r.day} → ${to.join(', ')}`.slice(0, 300));
  return send(res, 200, { ok: true, to });
}
