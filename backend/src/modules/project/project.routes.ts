import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager, canEditProject } from '../../common/rules.ts';
import { CATEGORIES } from '../../config.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, readJson, PHOTO_BODY } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { notify, dispatchers, companyUsers } from '../notification/notification.service.ts';
import { parsePhotos } from '../photo/photo.service.ts';

export async function projectRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // โปรเจกต์: POST /api/projects = สร้าง (หัวหน้าทีม/ผู้ดูแล) · /api/projects/:id/tasks = เพิ่มขั้นตอน · /tasks/:tid = ติ๊กเสร็จ/ยกเลิก
  const pjUrl = req.method === 'POST' && req.url.match(/^\/api\/projects(?:\/([\w-]{1,40})\/tasks(?:\/(\d{1,18}))?)?$/);
  if (pjUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const [, pid, taskId] = pjUrl;
    const b = await readJson(req, PHOTO_BODY);
    if (!pid) {
      if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
      const name = String(b.name ?? '').trim(), due = String(b.due ?? ''), category = String(b.category ?? '');
      const customerId = String(b.customerId ?? ''), siteId = String(b.siteId ?? ''), ownerId = String(b.ownerId ?? '');
      const tasks = (Array.isArray(b.tasks) ? b.tasks : []).map(x => String(x ?? '').trim().slice(0, 120)).filter(Boolean);
      if (!name || name.length > 120) return send(res, 400, { error: 'invalid_name' });
      if (!CATEGORIES.includes(category)) return send(res, 400, { error: 'invalid_category' });
      if (!/^\d{4}-\d\d-\d\d$/.test(due) || Number.isNaN(Date.parse(due))) return send(res, 400, { error: 'invalid_date' });
      if (tasks.length > 50) return send(res, 400, { error: 'invalid_text' });
      const out = await inTx(async c => {
        const { rows: [site] } = await c.query('select s.id, cu.name as cust from sites s join customers cu on cu.id = s.customer_id where s.id = $1 and s.customer_id = $2', [siteId, customerId]);
        if (!site) return 'invalid_site';
        if (!(await c.query("select 1 from users where id = $1 and role = 'technician' and removed = false", [ownerId])).rowCount) return 'invalid_assignee';
        const id = `PJ${randomBytes(4).toString('hex')}`;
        await c.query('insert into projects (id, name, category, customer_id, site_id, owner_id, due) values ($1, $2, $3, $4, $5, $6, $7)',
          [id, name, category, customerId, siteId, ownerId, due]);
        for (let i = 0; i < tasks.length; i++) await c.query('insert into project_tasks (project_id, position, text) values ($1, $2, $3)', [id, i + 1, tasks[i]]);
        await notify(c, [ownerId], 'ได้รับมอบหมายโปรเจกต์', `${name} · ${site.cust}`, null, 'projects');
        await audit(c, me, 'สร้างโปรเจกต์', name);
        return { id };
      });
      return typeof out === 'object' ? send(res, 200, out) : send(res, 400, { error: out });
    }
    const { rows: [p] } = await pool.query('select id, name, customer_id, owner_id from projects where id = $1', [pid]);
    if (!p) return send(res, 404, { error: 'not_found' });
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
      const { rows: [t] } = await c.query('update project_tasks set done = $3 where id = $1 and project_id = $2 returning text', [taskId, pid, done]);
      if (!t) return false;
      await audit(c, me, `โปรเจกต์ ${p.name}`, `${done ? '✓' : '↺'} ${t.text}`);
      // ขั้นสุดท้ายเสร็จ: แจ้งลูกค้าของบริษัทและหัวหน้าทีม/ผู้ดูแล
      const { rows: [s] } = await c.query('select count(*) filter (where not done)::int as left from project_tasks where project_id = $1', [pid]);
      if (done && s.left === 0)
        await notify(c, [...await companyUsers(c, p.customer_id), ...await dispatchers(c)].filter(x => x !== me.id), 'โปรเจกต์เสร็จแล้ว', p.name, null, 'projects');
      return true;
    });
    return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
  }
  return false;
}
