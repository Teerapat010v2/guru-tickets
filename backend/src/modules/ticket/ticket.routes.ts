import type http from 'node:http';
import { sendReportMail, sendInvite, mailStatus, SERVICE_EN } from '../mail/mail.ts';
import { splitEmails } from '../../common/emails.ts';
import { isStaff, isManager, canTransition, canCreateTicket, canAssign, canAssignTech, canWorklog, canResolve, canSignOff, canRate, canReject } from '../../common/rules.ts';
import { CATEGORIES, PRIORITIES, ROUTES, STATUS_TH } from '../../config.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, PHOTO_BODY, readJson } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { validPng, parsePhotos, savePhotos } from '../photo/photo.service.ts';
import { notify, dispatchers, byRole, companyUsers } from '../notification/notification.service.ts';
import { schemaHas } from '../../common/schema.ts';
import { purgeTicket } from '../trash/trash.service.ts';
import { MA_JOB_SQL, openTicketTx, reMail, senderOf, reportRecipients, setTechs, validTechs } from './ticket.service.ts';

// ช่างทุกคนในงาน (ช่างหลัก + ช่างร่วม) — ใช้แจ้งเตือนตอนแก้ไข/เลื่อนนัด/ลบ ให้ช่างร่วมรู้ด้วย ไม่ใช่แค่ช่างหลัก
async function techsOfTicket(q, id: string, assignee: string | null): Promise<string[]> {
  const co = (await schemaHas('ticket_techs', 'user_id')) ? (await q.query('select user_id from ticket_techs where ticket_id = $1', [id])).rows.map(r => r.user_id) : [];
  return [...new Set([assignee, ...co].filter(Boolean))];
}
import { lineStaffReply } from '../line/bot.routes.ts';

// สิ่งที่ทำกับเครื่องในใบรายงาน (ตรงกับ DEV_ACTS ฝั่งหน้าเว็บ)
const DEV_ACTS = ['check', 'fix', 'clean', 'disk', 'win', 'virus', 'soft', 'os', 'mail', 'net', 'backup', 'part'];

export async function ticketRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // รูปลายเซ็นลูกค้าในใบรายงาน: โหลดเฉพาะตอนเปิดใบรายงาน (เดิมส่งมาใน /api/state ทุกครั้ง ~8KB ต่อใบ = ครึ่งหนึ่งของข้อมูลทั้งหมด)
  // ?v= = เวลาที่เซ็น (เซ็นใหม่ = ลิงก์ใหม่) จึงให้เบราว์เซอร์เก็บไว้ได้ · สิทธิ์เดียวกับการเห็นงาน
  const sigUrl = req.method === 'GET' ? req.url.match(/^\/api\/tickets\/(T-\d{1,10})\/signature(?:\?v=\d{1,15})?$/) : null;
  if (sigUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!(await visibleTicket(me, sigUrl[1]))) return send(res, 404, { error: 'not_found' });
    const { rows: [s] } = await pool.query('select signature from signoffs where ticket_id = $1', [sigUrl[1]]);
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(s?.signature ?? '');
    if (!m) return send(res, 404, { error: 'not_found' });
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' });
    res.end(Buffer.from(m[1], 'base64'));
    return true;
  }
  if (req.method === 'POST' && req.url === '/api/tickets') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!canCreateTicket(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, PHOTO_BODY);
    const type = b.type === 'complaint' ? 'complaint' : 'service';
    const desc = String(b.desc ?? '').trim();
    const photos = parsePhotos(b.photos);
    if (desc.length > 2000) return send(res, 400, { error: 'invalid_text' });
    if (!photos) return send(res, 400, { error: 'invalid_photo' });
    /* งานพิเศษ (migration 054): ช่าง/แอดมินบันทึกเอง — ชื่องาน + อธิบายการทำงาน + รูปหลักฐาน ≥ 1 + ค่างาน (ใส่เอง) · วันที่/สถานที่ไม่บังคับ
       ปิดงานทันที (ไม่ต้องเซ็นรับ) มอบให้ผู้บันทึกเอง · วันที่ทำงาน = วันที่ของใบรายงาน (ใช้นับยอดเงิน) */
    if (b.special === true) {
      if (me.role !== 'technician' && me.role !== 'admin') return send(res, 403, { error: 'forbidden' });
      if (!(await schemaHas('tickets', 'job_kind')) || !(await schemaHas('tickets', 'fee'))) return send(res, 400, { error: 'migration_needed' });
      const subject = String(b.subject ?? '').trim(), fee = Math.round(Number(b.fee)), date = String(b.date ?? '');
      if (!subject || subject.length > 120) return send(res, 400, { error: 'invalid_subject' });
      if (!desc) return send(res, 400, { error: 'invalid_text' });
      if (!photos.length) return send(res, 400, { error: 'special_photos' });
      if (b.fee === '' || b.fee == null || !Number.isFinite(fee) || fee < 0 || fee > 1_000_000) return send(res, 400, { error: 'invalid_amount' });
      const day = date && /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date && date >= '2000-01-01' && date <= '2100-12-31' ? date : '';
      if (date && !day) return send(res, 400, { error: 'invalid_date' });
      const id = await openTicketTx(me, { type: 'service', customerId: null, siteId: null, location: String(b.location ?? '').trim().slice(0, 100) || null, category: 'other', subject, priority: 'medium' }, desc, photos, undefined, true);
      if (!id) return send(res, 400, { error: 'invalid_site' });
      await inTx(async c => {
        await c.query("update tickets set job_kind = 'special', fee = $2, assignee_id = $3, status = 'closed', version = version + 1 where id = $1", [id, fee, me.id]);
        await setTechs(c, id, [me.id]);
        await c.query(`insert into reports (ticket_id, no, summary, parts, hours, by_user, at)
                       values ($1, 'SR-' || extract(year from now())::int || '-' || lpad(nextval('report_seq')::text, 4, '0'), $2, '', 0, $3, coalesce($4::date + time '12:00', now()))`, [id, desc.slice(0, 2000), me.id, day || null]);
        await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, 'new', 'closed', $2, $3)", [id, me.id, `บันทึกงานพิเศษ (ไม่ต้องเซ็นรับ): ${desc}`.slice(0, 500)]);
        // วันที่ที่ลงตอนสร้าง = วันของงานทุกที่ (ประวัติ/รายการ/รายงาน) ไม่ใช่เวลาที่กดบันทึก
        if (day) {
          await c.query("update ticket_history set at = $2::date + time '12:00' where ticket_id = $1", [id, day]);
          await c.query("update tickets set created_at = $2::date + time '12:00' where id = $1", [id, day]);
        }
        await audit(c, me, `งานพิเศษ ${id}`, `${subject} · ${fee} บาท`);
        await notify(c, (await dispatchers(c)).filter(u => u !== me.id), 'มีการบันทึกงานพิเศษ', `${subject} · ${fee} บาท · ${me.name}`, id);
      });
      return send(res, 200, { id });
    }
    let t, techs: any[] = [], techBranch = '', techJob = false;
    if (me.role === 'customer') {
      // ลูกค้าเล่าปัญหาช่องเดียว: บรรทัดแรกเป็นหัวข้อ ทีมงานแก้หมวดทีหลังได้ · ร้องเรียนให้ความสำคัญสูงเสมอ
      // แนบรูปอย่างเดียวได้ (ไม่ต้องพิมพ์)
      if (!desc && !photos.length) return send(res, 400, { error: 'invalid_text' });
      const first = desc.split('\n')[0].trim() || 'แจ้งปัญหาพร้อมรูปภาพ';
      // หมวดที่หน้าเว็บเดาจากข้อความ (ไม่ถูกก็ใช้ "อื่น ๆ")
      t = { type, customerId: me.customer_id, location: null, category: CATEGORIES.includes(b.category) && type === 'service' ? b.category : 'other',
        subject: first.length > 60 ? `${first.slice(0, 57)}…` : first,
        priority: type === 'complaint' ? 'high' : b.urgent === true ? 'urgent' : 'medium' };
    } else {
      // ฟอร์มเดียว เลือกชนิดงานก่อน: งาน MA (ชื่อขึ้นต้น "ตรวจเช็ก MA" · ไม่ต้องเลือกประเภทปัญหา · มอบช่างได้หลายคน) หรืองานบริการ (ช่างคนเดียว)
      const ma = b.kind === 'ma', techSelf = me.role === 'technician';
      if (techSelf && b.kind && b.kind !== 'service') return send(res, 403, { error: 'forbidden' });   // ช่างบันทึกได้เฉพาะงานบริการ
      t = { type, customerId: String(b.customerId ?? ''), location: String(b.location ?? '').trim().slice(0, 100) || null,
        category: ma ? 'other' : String(b.category ?? ''), subject: String(b.subject ?? '').trim(), priority: String(b.priority ?? '') };
      if (techSelf) t.type = 'service';
      // งานช่าง (migration 047): ช่างบันทึกเอง หรือหัวหน้าทีม/แอดมินสร้าง (เลือก งานช่าง ในงานช่าง/บริการ) — ไม่บังคับบริษัท แต่บังคับสาขา
      techJob = b.techJob === true && !ma && t.type === 'service';
      if (techJob) {
        if (!(await schemaHas('tickets', 'branch_id'))) return send(res, 400, { error: 'migration_needed' });
        techBranch = String(b.branchId ?? '');
        if (!techBranch || !(await pool.query('select 1 from branches where id = $1', [techBranch])).rowCount) return send(res, 400, { error: 'tech_job_branch' });
        if (!t.customerId) t.customerId = null;
      }
      if (ma && !/^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(t.subject)) t.subject = `IT Maintenance Service · ${t.subject}`.replace(/ · $/, '');
      if (!t.subject || t.subject.length > 120) return send(res, 400, { error: 'invalid_subject' });
      if (!CATEGORIES.includes(t.category)) return send(res, 400, { error: 'invalid_category' });
      if (!PRIORITIES.includes(t.priority)) return send(res, 400, { error: 'invalid_priority' });
      // ช่างบันทึกเอง = มอบให้ตัวเองเท่านั้น · หัวหน้าทีม/แอดมิน: งาน MA และงานบริการ มอบช่างได้หลายคน
      techs = techSelf ? [{ id: me.id, name: me.name }] : await validTechs(me, Array.isArray(b.techIds) ? b.techIds : [], canAssignTech);
      if (!techs) return send(res, 400, { error: 'invalid_assignee' });
      if (techs.length > 1 && !(await schemaHas('ticket_techs', 'user_id'))) return send(res, 400, { error: 'migration_needed' });
    }
    t.siteId = b.siteId ? String(b.siteId) : null;
    try {
      const id = await openTicketTx(me, t, desc, photos, b.route, techs.length > 0);   // มอบช่างทันที = ไม่ต้องแจ้งหัวหน้าว่ามีงานใหม่ที่ยังไม่มีคนรับ
      if (!id) return send(res, 400, { error: 'invalid_site' });
      if (techs.length) await inTx(async c => {   // มอบหมายช่างทันทีที่สร้าง: คนแรก = ช่างหลัก
        await c.query("update tickets set assignee_id = $2, status = 'assigned', version = version + 1 where id = $1", [id, techs[0].id]);
        await setTechs(c, id, techs.map(x => x.id));
        const names = techs.map(x => x.name).join(', ');
        await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, 'new', 'assigned', $2, $3)", [id, me.id, `มอบหมายให้ ${names}`]);
        await audit(c, me, `มอบหมาย ${id}`, `→ ${names}`);
        await notify(c, techs.map(x => x.id).filter(x => x !== me.id), `ได้รับมอบหมาย${/^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(t.subject) ? ' MA' : 'งาน'}แล้ว`, t.subject, id);
      });
      // งานช่าง: ติดป้ายในงาน (migration 047) — ปิดงานไม่ต้องเซ็นรับ แต่ต้องมีรูป ≥ 2 + งานที่ทำ (ดู resolve)
      if (techJob && await schemaHas('tickets', 'job_kind')) await pool.query("update tickets set job_kind = 'tech', branch_id = $2 where id = $1", [id, techBranch || null]);
      if (me.role === 'technician') { const bad = await setJobFee(me, id, b.techJob === true ? TECH_JOB_FEE : TECH_SELF_FEE); if (bad && bad !== 'migration_needed') return send(res, 200, { id, feeError: bad }); }   // ช่างบันทึกเอง: เบี้ยเลี้ยงคงที่ เลือกเองไม่ได้
      else if (techJob && (b.fee === undefined || b.fee === null || b.fee === '')) { const bad = await setJobFee(me, id, TECH_JOB_FEE); if (bad && bad !== 'migration_needed') return send(res, 200, { id, feeError: bad }); }   // งานช่างที่หัวหน้าทีม/แอดมินสร้างโดยไม่ใส่เบี้ยเลี้ยง = 200
      else if (b.kind !== 'ma' && b.fee !== undefined && b.fee !== null && b.fee !== '') { const bad = await setJobFee(me, id, b.fee); if (bad && bad !== 'migration_needed') return send(res, 200, { id, feeError: bad }); }   // เบี้ยเลี้ยงงานบริการที่ระบุตอนสร้าง
      return send(res, 200, { id });
    } catch (err) {
      if (err.code === '23503') return send(res, 400, { error: 'invalid_company' });   // บริษัทไม่มีอยู่จริง
      throw err;
    }
  }
  // การกระทำกับงาน: ตรวจสิทธิ์ทุกครั้งที่ server
  const act = req.method === 'POST' ? req.url.match(/^\/api\/tickets\/(T-\d{1,10})\/(status|assign|comments|uncomment|worklog|resolve|signoff|rating|schedule|mode|emailreport|mailed|edit|delete|invite|fee)$/) : null;
  if (act) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const [, id, action] = act;
    const t = await visibleTicket(me, id);
    if (!t) return send(res, 404, { error: 'not_found' });
    const body = await readJson(req, PHOTO_BODY);
    const text = String(body.text ?? '').trim();
    const photos = parsePhotos(body.photos);
    if (!photos) return send(res, 400, { error: 'invalid_photo' });
    const reason = String(body.reason ?? '').trim().slice(0, 500) || null;

    if (action === 'status') {
      const to = String(body.to ?? '');
      // ทำเสร็จต้องมีใบรายงาน ใช้ /resolve เท่านั้น
      if (to === 'resolved') return send(res, 400, { error: 'use_resolve' });
      const reject = to === 'in_progress' && canReject(me, t);
      if (!canTransition(me, t, to) && !reject) return send(res, 403, { error: 'forbidden' });
      if (reject && !reason) return send(res, 400, { error: 'invalid_text' });   // ลูกค้าต้องบอกว่ายังพบปัญหาอะไร
      const done = await inTx(async c => {
        // เงื่อนไข status เดิมกันคนสองคนเปลี่ยนสถานะพร้อมกัน
        const r = await c.query('update tickets set status = $2, version = version + 1 where id = $1 and status = $3', [id, to, t.status]);
        if (r.rowCount === 0) return false;
        if (reject) await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1, $2, 'public', $3)", [id, me.id, `ยังไม่เรียบร้อย: ${reason}`]);
        await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, $2, $3, $4, $5)',
          [id, t.status, to, me.id, reject ? `ลูกค้าแจ้งว่ายังไม่เรียบร้อย: ${reason}` : reason]);
        await audit(c, me, reject ? `ลูกค้าส่งงานกลับ ${id}` : `เปลี่ยนสถานะ ${id}`, `→ ${STATUS_TH[to]}${reason ? ` · ${reason}` : ''}`);
        return true;
      });
      return done ? send(res, 200, { ok: true }) : send(res, 409, { error: 'status_changed' });
    }
    if (action === 'assign') {
      if (!canAssign(me, t)) return send(res, 403, { error: 'forbidden' });
      if (body.fee !== undefined) { const bad = await setJobFee(me, id, body.fee); if (bad) return send(res, 400, { error: bad }); }   // เบี้ยเลี้ยงงานที่ไม่ใช่ MA: แอดมินระบุเอง (ไม่บังคับ)
      // หัวหน้าทีม/ผู้ดูแลรับงานเองได้ (สร้างงานในปฏิทินให้ตัวเอง) · ที่เหลือต้องเป็นช่าง
      if (Array.isArray(body.techIds) && body.techIds.length > 1) {   // มอบช่างหลายคน (งาน MA และงานบริการ)
        const subj = (await pool.query('select subject from tickets where id = $1', [id])).rows[0]?.subject ?? '';
        if (!(await schemaHas('ticket_techs', 'user_id'))) return send(res, 400, { error: 'migration_needed' });
        const list = await validTechs(me, body.techIds, canAssignTech);
        if (!list || list.length < 2) return send(res, 400, { error: 'invalid_assignee' });
        const ok = await inTx(async c => {
          const { rows: before } = await c.query('select assignee_id as u from tickets where id = $1 union select user_id from ticket_techs where ticket_id = $1', [id]);
          const r = await c.query("update tickets set assignee_id = $2, status = case when status = 'new' then 'assigned' else status end, version = version + 1 where id = $1 and status = $3", [id, list[0].id, t.status]);
          if (!r.rowCount) return false;
          await notify(c, before.map(x => x.u).filter(x => x && !list.some(l => l.id === x) && x !== me.id), 'คุณไม่ได้อยู่ในงานนี้แล้ว', subj, id);   // ช่างที่ถูกถอดออกต้องรู้
          await setTechs(c, id, list.map(x => x.id));
          const names = list.map(x => x.name).join(', ');
          await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, $2, $3, $4, $5)', [id, t.status, t.status === 'new' ? 'assigned' : t.status, me.id, `มอบหมายให้ ${names}`]);
          await audit(c, me, `มอบหมาย ${id}`, `→ ${names}`);
          await notify(c, list.map(x => x.id).filter(x => x !== me.id), /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(subj) ? 'ได้รับมอบหมาย MA แล้ว' : 'ได้รับมอบหมายงานแล้ว', subj, id);
          return true;
        });
        return ok ? send(res, 200, { ok: true }) : send(res, 409, { error: 'status_changed' });
      }
      const aid = String(body.assigneeId ?? (Array.isArray(body.techIds) ? body.techIds[0] : '') ?? ''), self = isManager(me) && aid === me.id;
      const { rows: [tech] } = await pool.query(
        "select id, name, team from users where id = $1 and (role = 'technician' or $2::boolean) and removed = false", [aid, self]);
      if (!tech || !(self || canAssignTech(me, tech))) return send(res, 400, { error: 'invalid_assignee' });
      const done = await inTx(async c => {
        const r = await c.query(
          "update tickets set assignee_id = $2, status = case when status = 'new' then 'assigned' else status end, version = version + 1 where id = $1 and status = $3",
          [id, tech.id, t.status]);
        if (r.rowCount === 0) return false;
        await setTechs(c, id, [tech.id]);   // มอบหมายใหม่เป็นคนเดียว = ล้างรายชื่อช่างเดิม
        await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, $2, $3, $4, $5)',
          [id, t.status, t.status === 'new' ? 'assigned' : t.status, me.id, `มอบหมายให้ ${tech.name}`]);
        await audit(c, me, `มอบหมาย ${id}`, `→ ${tech.name}`);
        const { rows: [x] } = await c.query('select t.subject, t.priority, t.location, s.name as site from tickets t left join sites s on s.id = t.site_id where t.id = $1', [id]);
        if (!self) await notify(c, [tech.id], `ได้รับมอบหมาย${/^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(x.subject) ? ' MA' : 'งาน'}แล้ว${x.priority === 'urgent' ? ' · ด่วนมาก' : ''}`,
          `${x.subject} · ${x.site ?? '-'}${x.location ? ` · ${x.location}` : ''}`, id);
        return true;
      });
      return done ? send(res, 200, { ok: true }) : send(res, 409, { error: 'status_changed' });
    }
    if (action === 'resolve') {
      if (!canResolve(me, t)) return send(res, 403, { error: 'forbidden' });
      const summary = String(body.summary ?? '').trim();
      const parts = String(body.parts ?? '').trim().slice(0, 1000);
      const hours = Number(body.hours ?? 0);
      if (!summary || summary.length > 2000) return send(res, 400, { error: 'invalid_text' });
      if (!Number.isFinite(hours) || hours < 0 || hours > 999) return send(res, 400, { error: 'invalid_hours' });
      // งานช่าง (migration 047): ไม่ต้องให้ลูกค้าเซ็น → ปิดงานทันที · แต่ต้องเขียนงานที่ทำ และมีรูปอย่างน้อย 2 รูป
      const techJob = (await pool.query("select to_jsonb(t) ->> 'job_kind' as k from tickets t where id = $1", [id])).rows[0]?.k === 'tech';
      if (techJob && summary.length < 10) return send(res, 400, { error: 'tech_job_summary' });
      if (techJob && photos.length < 2) return send(res, 400, { error: 'tech_job_photos' });
      const km = body.km === '' || body.km == null ? null : Number(body.km);   // ระยะทาง (กม.) ไม่กรอกได้
      if (km !== null && (!Number.isFinite(km) || km < 0 || km > 9999)) return send(res, 400, { error: 'invalid_km' });
      // เช็กลิสต์ MA (ไม่ส่ง = ไม่มี): จำกัดจำนวนแถวและความยาวข้อความ
      const c0 = body.checklist && typeof body.checklist === 'object' ? body.checklist : null;
      const checklist = c0 && {
        hw: (Array.isArray(c0.hw) ? c0.hw : []).slice(0, 20).map(x => ({ item: String(x?.item ?? '').slice(0, 60), ok: x?.ok === true, note: String(x?.note ?? '').slice(0, 200) })),
        pc: (Array.isArray(c0.pc) ? c0.pc : []).slice(0, 20).map(x => ({ name: String(x?.name ?? '').slice(0, 60), disk: x?.disk === true, win: x?.win === true, virus: x?.virus === true, note: String(x?.note ?? '').slice(0, 200) })),
        notes: String(c0.notes ?? '').slice(0, 500),
      };
      // อุปกรณ์ที่ทำ (ติ๊กจากอินเวนเทอรี่ของบริษัทนี้เท่านั้น): เก็บชื่อ/ผู้ใช้ไว้ในใบรายงาน แม้ภายหลังเครื่องถูกแก้ชื่อหรือลบ
      const d0 = Array.isArray(body.devices) ? body.devices.slice(0, 80) : [];
      let devices = null;
      if (d0.length) {
        const want = [...new Set(d0.map(x => String(x?.id ?? '')).filter(x => /^A[0-9a-f]{8}$/.test(x)))];
        const { rows: ar } = want.length ? await pool.query('select id, type, name, used_by, coalesce(to_jsonb(assets) #>> \'{specs,hostname}\', \'\') as host from assets where customer_id = $1 and id = any($2) and not removed', [t.customer_id, want]) : { rows: [] };
        const A = Object.fromEntries(ar.map(x => [x.id, x])), seen = new Set();
        devices = d0.filter(x => A[x?.id] && !seen.has(x.id) && seen.add(x.id)).map(x => ({ id: x.id, type: A[x.id].type, name: A[x.id].name, host: A[x.id].host, user: A[x.id].used_by,
          acts: [...new Set((Array.isArray(x.acts) ? x.acts : []).filter(k => DEV_ACTS.includes(k)))], note: String(x?.note ?? '').trim().slice(0, 200) }));
        if (!devices.length) devices = null;
      }
      const done = await inTx(async c => {
        const to = techJob ? 'closed' : 'resolved';
        const r = await c.query('update tickets set status = $3, version = version + 1 where id = $1 and status = $2', [id, t.status, to]);
        if (r.rowCount === 0) return false;
        // ก่อนเขียนทับ: เก็บใบรายงาน/ลายเซ็น/คะแนนเดิมลง audit (ชั่วโมง ชิ้นส่วน เกี่ยวกับเงิน ห้ามหายเงียบๆ)
        const { rows: [old] } = await c.query('select r.no, r.summary, r.parts, r.hours::float8 as hours, r.by_user, r.at, s.name as signer, s.at as signed_at, g.score from reports r left join signoffs s on s.ticket_id = r.ticket_id left join ratings g on g.ticket_id = r.ticket_id where r.ticket_id = $1', [id]);
        if (old) await audit(c, me, `เก็บใบรายงานเดิมก่อนออกใหม่ ${id}`, JSON.stringify({ no: old.no, summary: old.summary, parts: old.parts, hours: old.hours, by: old.by_user, at: old.at, signer: old.signer, signedAt: old.signed_at, score: old.score }));
        // งานที่เคยลงนามแล้วถูกเปิดใหม่: ลายเซ็นและคะแนนเดิมใช้กับใบรายงานใหม่ไม่ได้
        await c.query('delete from ratings where ticket_id = $1', [id]);
        await c.query('delete from signoffs where ticket_id = $1', [id]);
        await c.query(`insert into reports (ticket_id, no, summary, parts, hours, by_user)
                       values ($1, 'SR-' || extract(year from now())::int || '-' || lpad(nextval('report_seq')::text, 4, '0'), $2, $3, $4, $5)
                       on conflict (ticket_id) do update set summary = excluded.summary, parts = excluded.parts,
                         hours = excluded.hours, by_user = excluded.by_user, at = now()`, [id, summary, parts, hours, me.id]);
        // คอลัมน์ checklist ต้องรัน migrations/004 ก่อน — งานทั่วไปที่ไม่มีเช็กลิสต์จึงไม่แตะคอลัมน์นี้
        if (checklist) await c.query('update reports set checklist = $2::jsonb where ticket_id = $1', [id, JSON.stringify(checklist)]);
        // คอลัมน์ km ต้องรัน migrations/011 ก่อน — ใส่เฉพาะเมื่อช่างกรอกระยะทาง
        if (km !== null) await c.query('update reports set km = $2 where ticket_id = $1', [id, km]);
        await c.query('update reports set devices = $2::jsonb where ticket_id = $1', [id, devices && JSON.stringify(devices)]);
        await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, $2, $3, $4, $5)',
          [id, t.status, to, me.id, (techJob ? `ปิดงานช่าง (ไม่ต้องเซ็นรับ): ${summary}` : summary).slice(0, 500)]);
        // รูปหลังซ่อมของใบรายงานใหม่แทนชุดเดิม (งานที่ถูกเปิดซ้ำแล้วทำเสร็จอีกครั้ง)
        await c.query('delete from photos where id like $1', [`${id}:r:%`]);
        await savePhotos(c, id, 'r', photos);
        await audit(c, me, `ออกใบรายงาน ${id}`, techJob ? 'งานช่าง → ปิดงาน (ไม่ต้องเซ็นรับ)' : '→ รอลูกค้าเซ็นรับ');
        const { rows: [x] } = await c.query('select subject, customer_id from tickets where id = $1', [id]);
        // หัวหน้าทีม/ผู้ดูแลรู้ว่ามีใบรายงานรอตรวจ (พิมพ์ PDF/ส่งอีเมลได้จากใบรายงาน)
        await notify(c, (await dispatchers(c)).filter(u => u !== me.id), 'ช่างออกใบรายงานแล้ว', `${x.subject} · ${techJob ? `งานช่าง ปิดแล้ว (รูป ${photos.length})` : body.checklist ? 'มีเช็กลิสต์ MA' : 'รอลูกค้าเซ็นรับ'}`, id);
        // ให้ลูกค้าเซ็นในแอป: แจ้งทุกคนในบริษัท · เซ็นหน้างานทันที (signNow) ไม่ต้องแจ้ง
        if (!techJob && body.signNow !== true) await notify(c, await companyUsers(c, x.customer_id), 'งานเสร็จแล้ว · กรุณาเซ็นรับ', x.subject, id);
        return true;
      });
      return done ? send(res, 200, { ok: true }) : send(res, 409, { error: 'status_changed' });
    }
    if (action === 'signoff') {
      const { rows: [rep] } = await pool.query(
        'select s.via, s.at from reports r left join signoffs s on s.ticket_id = r.ticket_id where r.ticket_id = $1', [id]);
      const sState = { report: !!rep, signed: rep?.via ? { via: rep.via, at: rep.at } : null, rated: false };
      if (!canSignOff(me, t, sState)) return send(res, 403, { error: 'forbidden' });
      const name = String(body.name ?? '').trim().slice(0, 100);
      const position = String(body.position ?? '').trim().slice(0, 100);
      const sig = String(body.signature ?? '');
      if (!name) return send(res, 400, { error: 'invalid_name' });
      if (!validPng(sig)) return send(res, 400, { error: 'invalid_signature' });
      // ลูกค้าลงนามเอง = app · ช่างยื่นเครื่องให้เซ็นหน้างาน = onsite
      const via = me.role === 'customer' ? 'app' : 'onsite';
      const label = via === 'app' ? 'ลูกค้าลงนามรับงาน' : 'ลูกค้าลงนามรับงานหน้างาน';
      const done = await inTx(async c => {
        const r = await c.query("update tickets set status = 'closed', version = version + 1 where id = $1 and status = 'resolved'", [id]);
        if (r.rowCount === 0) return false;
        await c.query('insert into signoffs (ticket_id, name, position, via, by_user, signature) values ($1, $2, $3, $4, $5, $6)',
          [id, name, position, via, me.id, sig]);
        await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1, $2, $3, $4, $5)',
          [id, 'resolved', 'closed', me.id, `${label} (${name})`]);
        await audit(c, me, `${label} ${id}`, name);
        return true;
      });
      if (done) {
        await reMail(id);
        // ส่งใบรายงานให้ลูกค้าอัตโนมัติ — ส่งไม่ได้ก็ไม่ทำให้การปิดงานล้ม
        const { rows: [m] } = await pool.query("select r.no, r.summary, r.parts, r.hours, to_jsonb(r) -> 'checklist' as checklist, t.subject from tickets t join reports r on r.ticket_id = t.id where t.id = $1", [id]);
        const to = await reportRecipients(pool, id), sender = await senderOf(pool, id);
        Promise.all(to.map(a => sendReportMail(a, { no: m?.no, subject: m?.subject, summary: m?.summary, parts: m?.parts, hours: m?.hours, signName: name, checklist: m?.checklist }, sender)))
          .catch(err => console.error('mail:', err.message));
      }
      return done ? send(res, 200, { ok: true }) : send(res, 409, { error: 'status_changed' });
    }
    if (action === 'rating') {
      const { rows: [rep] } = await pool.query(`
        select s.via, s.at, (rt.ticket_id is not null) as rated
        from reports r
        left join signoffs s on s.ticket_id = r.ticket_id
        left join ratings rt on rt.ticket_id = r.ticket_id
        where r.ticket_id = $1`, [id]);
      const sState = { report: !!rep, signed: rep?.via ? { via: rep.via, at: rep.at } : null, rated: !!rep?.rated };
      if (!canRate(me, t, sState)) return send(res, 403, { error: 'forbidden' });
      const score = Number(body.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) return send(res, 400, { error: 'invalid_score' });
      const comment = String(body.comment ?? '').trim().slice(0, 500);
      const via = me.role === 'customer' ? 'app' : 'onsite';
      const r = await pool.query(
        'insert into ratings (ticket_id, score, comment, by_user, via) values ($1, $2, $3, $4, $5) on conflict (ticket_id) do nothing',
        [id, score, comment, me.id, via]);
      if (r.rowCount) await reMail(id);
      return r.rowCount ? send(res, 200, { ok: true }) : send(res, 409, { error: 'already_rated' });
    }
    if (action === 'schedule') {
      // วางแผนงานในปฏิทิน: หัวหน้าทีม/ผู้ดูแลเท่านั้น · ไม่ส่งวันที่ = ล้างแผน
      // ช่างวางนัดงานช่างของตัวเองได้ (งานที่ช่างสร้างเอง — ช่างอยู่ในงานนั้น) · งานอื่นหัวหน้าทีม/ผู้ดูแลเท่านั้น
      const ownTechJob = me.role === 'technician' && (await pool.query("select to_jsonb(t) ->> 'job_kind' as k from tickets t where id = $1", [id])).rows[0]?.k === 'tech' && (await techsOfTicket(pool, id, t.assignee_id)).includes(me.id);
      if (!(isManager(me) || ownTechJob) || t.status === 'closed') return send(res, 403, { error: 'forbidden' });
      const date = String(body.date ?? ''), from = String(body.from ?? ''), to = String(body.to ?? '');
      if (!date) {
        await pool.query('update tickets set planned_on = null, planned_from = null, planned_to = null where id = $1', [id]);
        return send(res, 200, { ok: true });
      }
      if (!/^\d{4}-\d\d-\d\d$/.test(date) || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date || date < '2000-01-01' || date > '2100-12-31') return send(res, 400, { error: 'invalid_date' });   // กันปี พ.ศ. ที่หลุดมาเป็น ค.ศ.
      const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!hm.test(from) || !hm.test(to)) return send(res, 400, { error: 'invalid_time' });
      if (from >= to) return send(res, 400, { error: 'invalid_range' });
      await pool.query('update tickets set planned_on = $2, planned_from = $3, planned_to = $4 where id = $1', [id, date, from, to]);
      const { rows: [m] } = await pool.query('select subject from tickets where id = $1', [id]);
      // แจ้งเตือนในแอป: พนักงานของบริษัทนั้นรู้ว่าช่างจะเข้า · ช่างที่รับงานเห็นนัดใหม่
      const when = `${date} ${from}–${to}`;
      await notify(pool, await companyUsers(pool, t.customer_id), 'ช่างจะเข้าไปที่สถานที่ของคุณ', `${m?.subject} · ${when}`, id);
      await notify(pool, (await techsOfTicket(pool, id, t.assignee_id)).filter(u => u !== me.id), 'มีนัดหมายงาน', `${m?.subject} · ${when}`, id);
      await audit(pool, me, `วางแผนงาน ${id}`, `${date} ${from}-${to}`);
      return send(res, 200, { ok: true });
    }
    if (action === 'emailreport') {
      // หัวหน้าทีม/ผู้ดูแลส่งใบรายงานทางอีเมลตามกติกา reportRecipients (MA → หัวหน้าพนักงาน · แจ้งเหตุ → ผู้แจ้ง)
      if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
      const { rows: [m] } = await pool.query(`select r.no, r.summary, r.parts, r.hours, to_jsonb(r) -> 'checklist' as checklist, t.subject, s.name as sname
                                              from tickets t join reports r on r.ticket_id = t.id left join signoffs s on s.ticket_id = t.id where t.id = $1`, [id]);
      if (!m) return send(res, 404, { error: 'not_found' });
      const to = await reportRecipients(pool, id), sender = await senderOf(pool, id);
      if (!to.length) return send(res, 400, { error: 'no_recipient' });
      // ส่งเป็นจดหมายฉบับเดียวถึงผู้รับทุกคน (เดิมส่งแยกทีละที่อยู่ — Support ได้สำเนาซ้ำทุกฉบับ และถ้าล้มกลางทางจะส่งไปแล้วบางคนโดยไม่รู้)
      let sent = 0;
      try { if (await sendReportMail(to.join(', '), { no: m.no, subject: m.subject, summary: m.summary, parts: m.parts, hours: m.hours, signName: m.sname || '-', checklist: m.checklist }, sender)) sent = to.length; }
      catch (err) { console.error('mail:', err.code || '', err.message); return send(res, 502, { error: 'mail_failed' }); }
      if (!sent) return send(res, 503, { error: 'mail_off' });   // ยังไม่ตั้ง SMTP — เดิมตอบ 200 ว่าส่ง 0 ที่อยู่
      await audit(pool, me, `ส่งใบรายงานทางอีเมล ${id}`, `${sent}/${to.length} ที่อยู่`);
      return send(res, 200, { sent, total: to.length });
    }
    if (action === 'mailed') {
      // ช่างกด "ส่งอีเมลยืนยัน" แล้ว (ระบบรู้แค่ว่ากดปุ่ม ไม่รู้ว่าอีเมลถูกส่งจริงหรือไม่ — ส่งจากแอปอีเมลของช่างเอง)
      const { rows: [rep] } = await pool.query('select by_user from reports where ticket_id = $1', [id]);
      if (!rep) return send(res, 404, { error: 'not_found' });
      if (!isManager(me) && !(isStaff(me) && (rep.by_user === me.id || t.assignee_id === me.id))) return send(res, 403, { error: 'forbidden' });
      await pool.query('update reports set mailed_at = now(), mailed_by = $2 where ticket_id = $1', [id, me.id]);
      await audit(pool, me, `กดส่งอีเมลยืนยัน ${id}`, '');
      return send(res, 200, { ok: true });
    }
    if (action === 'edit') {
      // แก้รายละเอียดงาน (หัวข้อ ประเภท ความสำคัญ บริษัท สถานที่ รูปแบบงาน) — หัวหน้าทีม/ผู้ดูแล · ทุกสถานะ ยกเว้นปิดแล้ว (ใบรายงานส่งลูกค้าไปแล้ว)
      if (!isManager(me) || t.status === 'closed') return send(res, 403, { error: 'forbidden' });
      const subject = String(body.subject ?? '').trim(), category = String(body.category ?? ''), priority = String(body.priority ?? '');
      const location = String(body.location ?? '').trim().slice(0, 100) || null, siteId = body.siteId ? String(body.siteId) : null;
      // ย้ายบริษัทได้ (เลือกผิดตอนสร้าง) · รูปแบบงาน ลงพื้นที่/รีโมท แก้ในฟอร์มเดียวกัน
      const cust = body.customerId ? String(body.customerId) : t.customer_id, mode = ['onsite', 'remote'].includes(body.mode) ? body.mode : null;
      if (!subject || subject.length > 120) return send(res, 400, { error: 'invalid_subject' });
      if (!CATEGORIES.includes(category)) return send(res, 400, { error: 'invalid_category' });
      if (!PRIORITIES.includes(priority)) return send(res, 400, { error: 'invalid_priority' });
      if (cust !== t.customer_id && !(await pool.query("select 1 from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is null", [cust])).rowCount) return send(res, 400, { error: 'invalid_company' });
      if (siteId && !(await pool.query('select 1 from sites where id = $1 and customer_id = $2', [siteId, cust])).rowCount) return send(res, 400, { error: 'invalid_site' });
      const prevMode = (await pool.query('select work_mode from tickets where id = $1', [id])).rows[0]?.work_mode ?? 'remote';
      await pool.query('update tickets set subject = $2, category = $3, priority = $4, location = $5, site_id = $6, customer_id = $7, work_mode = coalesce($8, work_mode), version = version + 1 where id = $1', [id, subject, category, priority, location, siteId, cust, mode]);
      if (body.fee !== undefined) { const bad = await setJobFee(me, id, body.fee); if (bad) return send(res, 400, { error: bad }); }
      await audit(pool, me, `แก้ไขงาน ${id}`, subject + (cust !== t.customer_id ? ` · ย้ายบริษัท ${t.customer_id} → ${cust}` : ''));
      if (mode && mode !== prevMode) await audit(pool, me, `รูปแบบงาน ${id}`, mode);   // ทีมเลือกรูปแบบงานเอง = เอไอ/การนำเข้าจาก LINE จะไม่เปลี่ยนทับ
      await notify(pool, (await techsOfTicket(pool, id, t.assignee_id)).filter(u => u !== me.id), 'งานถูกแก้ไข', subject, id);
      return send(res, 200, { ok: true });
    }
    if (action === 'delete') {
      // ลบงาน: หัวหน้าทีม/ผู้ดูแล · ย้ายเข้าถังขยะ (กู้คืนได้ 30 วัน แล้วระบบลบถาวรเอง) · งานที่มีใบรายงานก็ลบได้ แต่ต้องกู้ได้
      // ถ้ายังไม่ได้รัน migration 018 = ลบถาวรเหมือนเดิม และห้ามลบงานที่มีใบรายงาน
      if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
      const { rows: [x] } = await pool.query('select t.subject, c.name as customer, exists(select 1 from reports r where r.ticket_id = t.id) as has_report from tickets t left join customers c on c.id = t.customer_id where t.id = $1', [id]);
      if (!x) return send(res, 404, { error: 'not_found' });
      const bin = await schemaHas('tickets', 'deleted_at');
      if (!bin && x.has_report) return send(res, 409, { error: 'has_report' });
      await inTx(async c => {
        if (bin) await c.query('update tickets set deleted_at = now() where id = $1', [id]);
        else await purgeTicket(c, id);
        await audit(c, me, `ลบงาน ${id}${bin ? ' (ย้ายเข้าถังขยะ)' : ''}`, `${x.subject} · ${x.customer}`);
        await notify(c, (await techsOfTicket(c, id, t.assignee_id)).filter(u => u !== me.id), 'งานถูกลบ', x.subject);
      });
      return send(res, 200, { ok: true });
    }
    if (action === 'fee') {   // แก้เบี้ยเลี้ยงของงานภายหลัง: หัวหน้าทีม/ผู้ดูแล ก่อนปิดงาน · งาน MA = ผู้ดูแลเท่านั้น แก้ได้แม้ปิดแล้ว (ว่าง = ใช้ค่า On-site ของบริษัท)
      const { rows: [{ ma }] } = await pool.query(`select ${MA_JOB_SQL} as ma from tickets t left join reports r on r.ticket_id = t.id where t.id = $1`, [id]);
      if (ma ? me.role !== 'admin' : !isManager(me) || t.status === 'closed') return send(res, 403, { error: 'forbidden' });
      const bad = await setJobFee(me, id, body.fee ?? null, ma);
      return bad ? send(res, 400, { error: bad }) : send(res, 200, { ok: true });
    }
    if (action === 'invite') {
      // ระบบส่งคำเชิญนัดหมาย (ไฟล์ปฏิทิน .ics) เองในนาม Support — ถึง = ลูกค้า · สำเนา (ผู้เข้าร่วมเสริม) = ช่างทุกคนในงาน — หัวหน้าทีม/ผู้ดูแล · ต้องมีช่างและวันเวลา · ต้องตั้งอีเมลของระบบ (SMTP) ให้ใช้ได้
      // ผู้รับฝั่งลูกค้าใช้กติกาเดียวกับเมลใบรายงาน: งาน MA → Contact Person (ไม่มี → อีเมลบริษัท) · งานอื่น → ผู้แจ้ง · ไม่มีอีเมลลูกค้าเลย → ส่งถึงช่างแทน
      if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
      const { rows: [x] } = await pool.query(`select t.subject, t.category, t.location, t.customer_id, t.assignee_id, t.planned_on, t.planned_from, t.planned_to, coalesce(nullif(to_jsonb(c)->>'eng_name', ''), c.name) as customer, c.email as cemail,
          s.name as site, s.address, s.lat, s.lng, to_jsonb(s)->>'map_url' as map_url,
          (select u2.email from ticket_history h join users u2 on u2.id = h.by_user where h.ticket_id = t.id and h.from_status is null and u2.role = 'customer' order by h.id limit 1) as reporter
        from tickets t join customers c on c.id = t.customer_id left join sites s on s.id = t.site_id where t.id = $1`, [id]);
      if (!x) return send(res, 404, { error: 'not_found' });   // งานถูกลบระหว่างกด
      if (!x.assignee_id) return send(res, 400, { error: 'no_assignee' });
      if (!x.planned_on) return send(res, 400, { error: 'no_plan' });
      // ช่างทุกคนในงาน (ช่างหลักก่อน) · ชื่อเล่น (ภาษาอังกฤษ) → ชื่ออังกฤษ → ชื่อจริง
      const co = await schemaHas('ticket_techs', 'user_id');
      const { rows: engs } = await pool.query(`select to_jsonb(u)->>'nickname' as nick, to_jsonb(u)->>'eng_name' as engn, u.name, u.email from users u
          where u.id = $2${co ? ' or u.id in (select user_id from ticket_techs where ticket_id = $1)' : ''} order by (u.id = $2) desc, u.name`, [id, x.assignee_id]);
      const { rows: apprs } = await pool.query("select email from users where customer_id = $1 and role = 'customer' and approver and removed = false and email is not null", [x.customer_id]);
      const ma = /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(x.subject);
      const side = [...new Set(ma || !x.reporter ? (apprs.length ? apprs.map(r => r.email) : splitEmails(x.cemail)) : [x.reporter])].filter(Boolean);
      const techMails = [...new Set(engs.map(e => e.email).filter(Boolean))].filter(e => !side.includes(e));
      const required = side.length ? side : techMails;
      const optional = side.length ? techMails : [];   // Support เป็นผู้ส่ง ไม่ใส่สำเนา
      if (!required.length) return send(res, 400, { error: 'no_recipient' });
      const st = await mailStatus();
      if (st.state !== 'ok') return send(res, st.state === 'off' ? 503 : 502, { error: st.state === 'off' ? 'mail_off' : 'mail_failed' });
      // ลายเซ็นท้ายเมล = คนที่กดส่ง (ชื่ออังกฤษถ้ามี)
      const { rows: [snd] } = await pool.query("select coalesce(nullif(to_jsonb(u)->>'eng_name', ''), u.name) as name, u.phone, u.email from users u where u.id = $1", [me.id]);
      // แผนที่: ลิงก์ที่ใส่ไว้ > ลิงก์ที่วางไว้ในช่องที่อยู่ > พิกัด > ค้นจากที่อยู่ · ชื่อสถานที่ไม่ใส่คำว่า "ที่ตั้งหลัก" (เมลภาษาอังกฤษ)
      const link = v => /^https?:\/\/\S+$/i.test(String(v ?? '').trim()), addr = x.address && !link(x.address) && x.address.trim() !== '-' ? x.address.trim() : '';
      const map = x.map_url || (link(x.address) ? x.address.trim() : '') || (x.lat && x.lng ? `https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}` : addr ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}` : '');
      const place = [x.site && x.site !== 'ที่ตั้งหลัก' ? x.site : '', x.location].filter(Boolean).join(' – ');
      try {
        await sendInvite({ ticketId: id, subject: x.subject, customer: x.customer, engineers: engs.map(e => e.engn || (/^[\x20-\x7E]+$/.test(e.name) ? e.name : '') || e.name || e.nick), service: SERVICE_EN[x.category] ?? SERVICE_EN.other, place, address: addr, mapUrl: map, sender: { name: snd?.name || me.name, phone: snd?.phone ?? '', email: snd?.email ?? '' }, date: x.planned_on.toLocaleDateString('sv-SE'),
          from: String(x.planned_from).slice(0, 5), to: String(x.planned_to).slice(0, 5), required, optional }, body.meeting === true);
      } catch (err) { console.error('invite:', err.message); return send(res, 502, { error: 'mail_failed' }); }
      await audit(pool, me, `ส่งคำเชิญนัดหมาย ${id}`, `${body.meeting === true ? 'แบบมีทติ้ง' : 'อีเมลปกติ'} · ถึง ${required.length} · สำเนา ${optional.length}`);
      return send(res, 200, { ok: true, to: required, cc: optional, meeting: body.meeting === true });
    }
    if (action === 'mode') {
      // ไปหน้างานหรือรีโมท: หัวหน้าทีม/ผู้ดูแล หรือช่างที่รับงานนั้น
      if (!isManager(me) && !(me.role === 'technician' && t.assignee_id === me.id)) return send(res, 403, { error: 'forbidden' });
      if (!['onsite', 'remote'].includes(body.mode)) return send(res, 400, { error: 'invalid_mode' });
      await pool.query('update tickets set work_mode = $2 where id = $1', [id, body.mode]);
      await audit(pool, me, `รูปแบบงาน ${id}`, body.mode);
      return send(res, 200, { ok: true });
    }
    if (action === 'comments') {
      // ลูกค้าโพสต์ได้เฉพาะความเห็นสาธารณะ
      const vis = body.vis === 'internal' ? 'internal' : 'public';
      if (vis === 'internal' && !isStaff(me)) return send(res, 403, { error: 'forbidden' });
      // ส่งรูปอย่างเดียวได้
      if ((!text && !photos.length) || text.length > 2000) return send(res, 400, { error: 'invalid_text' });
      let pids: string[] = [];
      await inTx(async c => {
        const { rows: [cm] } = await c.query('insert into comments (ticket_id, by_user, vis, text) values ($1, $2, $3, $4) returning id', [id, me.id, vis, text]);
        pids = await savePhotos(c, id, `c${cm.id}`, photos);
        await audit(c, me, `ส่งความเห็น ${id}`, `${vis === 'public' ? 'ถึงลูกค้า' : 'ภายในทีม'}${text ? ' · ' + text.slice(0, 80) : ''}${photos.length ? ` · รูป ${photos.length}` : ''}`);
        const { rows: [x] } = await c.query('select subject, customer_id, assignee_id from tickets where id = $1', [id]);
        // แชทแจ้งฝั่งตรงข้าม: ลูกค้า → ช่าง (หรือหัวหน้าถ้ายังไม่มอบหมาย) · ทีมงาน → บริษัทลูกค้า (internal → ทีมงานด้วยกัน)
        // ช่างทุกคนในงาน (งาน MA หลายช่าง) ได้รับข้อความด้วย · ยังไม่มอบหมาย = หัวหน้าทีม/ผู้ดูแล
        const coTechs = x.assignee_id && (await schemaHas('ticket_techs', 'user_id')) ? (await c.query('select user_id from ticket_techs where ticket_id = $1', [id])).rows.map(r => r.user_id) : [];
        const staffSide = x.assignee_id ? [...new Set([x.assignee_id, ...coTechs])] : await dispatchers(c);
        const who = me.role === 'customer' ? staffSide : vis === 'public' ? await companyUsers(c, x.customer_id) : staffSide;
        await notify(c, who.filter(u => u !== me.id), `ข้อความใหม่ · ${me.name}`, `${id} · ${text ? text.slice(0, 120) : 'ส่งรูปภาพ'}`, id);
        // ลูกค้าส่งคำขอถึงบทบาทที่ระบุ (เช่น ขอเลื่อนนัด → หัวหน้าทีม)
        if (me.role === 'customer' && ROUTES.includes(body.route)) await notify(c, await byRole(c, body.route), 'ลูกค้าขอเลื่อนนัด', `${x.subject} · ${text}`, id);
      });
      // งานจาก LINE: ทีมงานตอบลูกค้า = ส่งเข้า LINE ให้ + ขึ้นสถานะ "กำลังทำ" อัตโนมัติ
      const line = vis === 'public' && isStaff(me) ? await lineStaffReply(id, me, text, pids, body.lineSkip === true) : null;
      return send(res, 200, line ? { ok: true, line } : { ok: true });
    }
    if (action === 'uncomment') {   // ช่างลบบันทึกภายในของตัวเอง (ลูกค้าไม่เห็นอยู่แล้ว) · ข้อความถึงลูกค้าหรือของคนอื่นลบไม่ได้
      const cid = Number(body.commentId);
      if (!isStaff(me) || !Number.isInteger(cid)) return send(res, 403, { error: 'forbidden' });
      let gone = 0;
      await inTx(async c => {
        gone = (await c.query("delete from comments where id = $1 and ticket_id = $2 and vis = 'internal' and by_user = $3", [cid, id, me.id])).rowCount ?? 0;
        if (!gone) return;
        await c.query('delete from photos where id like $1', [`${id}:c${cid}:%`]);
        await audit(c, me, `ลบบันทึกภายใน ${id}`, '');
      });
      return gone ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
    }
    if (action === 'worklog') {
      if (!canWorklog(me, t)) return send(res, 403, { error: 'forbidden' });
      if ((!text && !photos.length) || text.length > 2000) return send(res, 400, { error: 'invalid_text' });
      await inTx(async c => {
        const { rows: [w] } = await c.query('insert into worklogs (ticket_id, by_user, text) values ($1, $2, $3) returning id', [id, me.id, text]);
        const pids = await savePhotos(c, id, `w${w.id}`, photos);
        if (pids.length) await c.query('update worklogs set photo_ids = $2 where id = $1', [w.id, pids]);
        await audit(c, me, `บันทึก Work log ${id}`, `${text.slice(0, 80)}${pids.length ? ` · รูป ${pids.length}` : ''}`);
      });
      return send(res, 200, { ok: true });
    }
  }
  return false;
}

/* งานบริการที่ช่างบันทึกเอง: เบี้ยเลี้ยงคงที่ 150 บาท (ช่างเปลี่ยนไม่ได้ · หัวหน้าทีม/แอดมินแก้ได้ภายหลัง) */
export const TECH_SELF_FEE = 150;
/* "งานช่าง" ที่ช่างบันทึกเอง (ส่ง techJob:true · เจ้าของสั่ง 1 ธ.ค. 2026): เป็นงานบริการเหมือนกัน แต่เบี้ยเลี้ยงคงที่ 200 บาท */
export const TECH_JOB_FEE = 200;
/* เบี้ยเลี้ยงต่องาน (บาท ต่อช่างหนึ่งคน): ว่าง/null = ไม่มี · เฉพาะงานที่ไม่ใช่ MA (งาน MA ใช้ค่า On-site ของบริษัท) · คืนรหัสข้อผิดพลาด หรือ '' ถ้าสำเร็จ */
async function setJobFee(me, id: string, v: unknown, ma = false) {
  if (!(await schemaHas('tickets', 'fee'))) return 'migration_needed';
  const fee = v === null || v === '' ? null : Math.round(Number(v));
  if (fee !== null && (!Number.isFinite(fee) || fee < 0 || fee > 1_000_000)) return 'invalid_amount';
  const { rows: [t] } = await pool.query('select subject, fee from tickets where id = $1', [id]);
  if (!t || (!ma && /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(t.subject)) || (t.fee ?? null) === fee) return '';
  const none = ma ? 'ตามค่า On-site ของบริษัท' : 'ไม่มี';
  await pool.query('update tickets set fee = $2, version = version + 1 where id = $1', [id, fee]);
  await audit(pool, me, `เบี้ยเลี้ยงงาน ${id}`, `${fee === null ? none : `${fee} บาท/ช่าง`} (เดิม ${t.fee == null ? none : `${t.fee} บาท`})`);
  return '';
}
