import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager, canEditProject } from '../../common/rules.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, readJson, PHOTO_BODY } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { notify, dispatchers, companyUsers } from '../notification/notification.service.ts';
import { parsePhotos } from '../photo/photo.service.ts';
import { schemaHas } from '../../common/schema.ts';

// ประเภทงานโปรเจกต์: cctv กล้องวงจรปิด · server เซิร์ฟเวอร์ · computer คอมพิวเตอร์ · appdev พัฒนาแอป · หรือพิมพ์เอง (อื่นๆ) เก็บเป็นข้อความ
// ค่าจากฟอร์มโปรเจกต์ (สร้าง/แก้ไขใช้ชุดเดียวกัน) · บริษัท สถานที่ ประเภท ไม่บังคับ · ช่างอย่างน้อย 1 คน (คนแรก = ผู้รับผิดชอบหลัก)
function readProjectForm(b) {
  const name = String(b.name ?? '').trim(), due = String(b.due ?? ''), category = String(b.category ?? '').trim();
  const customerId = String(b.customerId ?? ''), siteId = String(b.siteId ?? ''), location = String(b.location ?? '').trim();   // location = สถานที่อื่น/ที่อยู่/ลิงก์แผนที่
  const raw = Array.isArray(b.techIds) ? b.techIds : b.ownerId ? [b.ownerId] : [];
  const techIds = [...new Set(raw.map(x => String(x ?? '')).filter(Boolean))];
  const err = !name || name.length > 120 ? 'invalid_name'
    : category.length > 60 ? 'invalid_category'
    : !/^\d{4}-\d\d-\d\d$/.test(due) || Number.isNaN(Date.parse(due)) ? 'invalid_date'
    : location.length > 300 ? 'invalid_text'
    : !techIds.length || techIds.length > 20 ? 'invalid_assignee' : '';
  return { err, name, due, category, customerId, siteId, location, techIds };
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
  return { cust };
}

export async function projectRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // โปรเจกต์: POST /api/projects = สร้าง (หัวหน้าทีม/ผู้ดูแล) · /api/projects/:id = แก้ไข · /api/projects/:id/tasks = เพิ่มขั้นตอน
  //           /tasks/:tid = ติ๊กเสร็จ/ยกเลิก (บันทึกเวลาที่ติ๊ก) · แนบ/ลบรูป · {delete:true} ลบขั้นตอน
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
  const done = b.done === true;
  const ok = await inTx(async c => {
    // ติ๊กเสร็จ = บันทึกเวลาและคนที่ติ๊ก · ยกเลิก = ล้างเวลา
    const { rows: [t] } = team
      ? await c.query('update project_tasks set done = $3, done_at = case when $3 then now() end, done_by = case when $3 then $4 end where id = $1 and project_id = $2 returning text', [taskId, pid, done, me.id])
      : await c.query('update project_tasks set done = $3 where id = $1 and project_id = $2 returning text', [taskId, pid, done]);
    if (!t) return false;
    await audit(c, me, `โปรเจกต์ ${p.name}`, `${done ? '✓' : '↺'} ${t.text}`);
    // ขั้นสุดท้ายเสร็จ: แจ้งลูกค้าของบริษัทและหัวหน้าทีม/ผู้ดูแล
    const { rows: [s] } = await c.query('select count(*) filter (where not done)::int as left from project_tasks where project_id = $1', [pid]);
    if (done && s.left === 0)
      await notify(c, [...(p.customer_id ? await companyUsers(c, p.customer_id) : []), ...await dispatchers(c)].filter(x => x !== me.id), 'โปรเจกต์เสร็จแล้ว', p.name, null, 'projects');
    return true;
  });
  return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
}
