import type http from 'node:http';
import { nextDueDate, dueDateThisMonth, monthKey } from '../ma/ma-schedule.ts';
import { isStaff, isManager } from '../../common/rules.ts';
import { pool } from '../../database/pool.ts';
import { send } from '../../common/http.ts';
import { scopeOf, currentUser } from '../../common/session.ts';
import { PHOTO_ID } from '../photo/photo.service.ts';
import { techMaCustomers } from '../asset/asset.scope.ts';

export async function stateRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // ข้อมูลทั้งหมดที่ผู้ใช้คนนี้มีสิทธิ์เห็น ในรูปแบบเดียวกับที่หน้าเว็บ (js/app.js) ใช้ — โหลดใหม่หลังทุกการกระทำ
  // shortcut: ส่งทุกงานที่เห็นได้พร้อมลายเซ็นในครั้งเดียว — แบ่งหน้า/โหลดเฉพาะงานที่เปิดเมื่อมีงานหลายพันรายการ
  if (req.method === 'GET' && req.url === '/api/state') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const staff = isStaff(me);
    const { rows: tks } = await pool.query(`
      select t.* from tickets t
      where ($1 = 'all') or ($1 = 'technician' and t.assignee_id = $2) or ($1 = 'customer' and t.customer_id = $3)
      order by t.created_at desc`, [scopeOf(me), me.id, me.customer_id]);
    const ids = tks.map(t => t.id);
    const [hist, cmts, wls, reps, us, cs, ss] = await Promise.all([
      pool.query('select ticket_id, from_status, to_status, by_user, reason, at from ticket_history where ticket_id = any($1) order by at, id', [ids]),
      // ลูกค้าเห็นเฉพาะความเห็นสาธารณะ และไม่เห็น work log (ข้อมูลภายใน)
      pool.query(`select id, ticket_id, by_user, vis, text, at from comments where ticket_id = any($1) ${staff ? '' : "and vis = 'public'"} order by at, id`, [ids]),
      staff ? pool.query('select id, ticket_id, by_user, text, photo_ids, at from worklogs where ticket_id = any($1) order by at, id', [ids]) : { rows: [] },
      pool.query(`select r.ticket_id, r.no, r.summary, r.parts, r.hours, r.by_user, r.at, to_jsonb(r) -> 'checklist' as checklist, to_jsonb(r) ->> 'mailed_at' as mailed_at, to_jsonb(r) ->> 'km' as km,
                         s.name as s_name, s.position as s_position, s.via as s_via, s.by_user as s_by, s.at as s_at, s.signature,
                         rt.score, rt.comment as r_comment, rt.by_user as r_by, rt.via as r_via, rt.at as r_at
                  from reports r left join signoffs s on s.ticket_id = r.ticket_id left join ratings rt on rt.ticket_id = r.ticket_id
                  where r.ticket_id = any($1)`, [ids]),
      pool.query('select id, name, role, team, phone, email, customer_id, site_id, approver, skills, removed, to_jsonb(users)->>\'nickname\' as nickname, (to_jsonb(users)->>\'line_user_id\') is not null as line_linked from users order by name'),
      pool.query('select id, name, contract, contact, phone, email from customers order by name'),
      pool.query('select id, customer_id, name, address, contact, phone, lat, lng from sites order by id'),
    ]);
    // คำขอสมัครที่รออนุมัติ: เฉพาะContact Personนั้น
    const joinCols = 'id, customer_id, site_id, name, email, phone, photo_id, at';
    const joins = isManager(me)   // ผู้ดูแล/หัวหน้าทีม: เห็นคำขอที่รอยืนยันของทุกบริษัท (ดูเท่านั้น) · Contact Person: เฉพาะบริษัทตัวเอง
      ? (await pool.query(`select ${joinCols} from join_requests where status = 'pending' order by at`)).rows
      : me.role === 'customer' && me.approver
        ? (await pool.query(`select ${joinCols} from join_requests where customer_id = $1 and status = 'pending' order by at`, [me.customer_id])).rows : [];
    // รหัสรูปของงาน ผู้ใช้ และคำขอสมัคร (ไม่ส่งตัวรูป — หน้าเว็บโหลดทีละรูปจาก /api/photos/:id ซึ่งตรวจสิทธิ์อีกชั้น)
    // shortcut: split_part ใช้ดัชนีไม่ได้ — ย้ายเป็นคอลัมน์เจ้าของรูปเมื่อรูปมีหลายหมื่น
    const { rows: phs } = await pool.query('select id from photos where split_part(id, \':\', 1) = any($1) order by id',
      [[...ids, ...us.rows.map(u => u.id), ...joins.map(j => j.id)]]);
    const P = {};
    for (const { id } of phs) { const [, owner, kind, n] = PHOTO_ID.exec(id) ?? []; if (owner) (P[`${owner}:${kind}${n}`] ||= []).push(id); }
    const by = (rows, k = 'ticket_id') => rows.reduce((m, r) => ((m[r[k]] ||= []).push(r), m), {});
    const H = by(hist.rows), C = by(cmts.rows), W = by(wls.rows), R = Object.fromEntries(reps.rows.map(r => [r.ticket_id, r]));
    const tickets = tks.map(t => {
      const r = R[t.id], history = (H[t.id] ?? []).map(h => ({ from: h.from_status, to: h.to_status, by: h.by_user, at: h.at, reason: h.reason }));
      return {
        id: t.id, type: t.type, customer: t.customer_id, siteId: t.site_id, location: t.location ?? '', subject: t.subject, mode: t.work_mode ?? 'onsite',
        category: t.category, priority: t.priority, status: t.status, assignee: t.assignee_id, version: t.version,
        plan: t.planned_on ? { date: t.planned_on.toLocaleDateString('sv-SE'), from: t.planned_from.slice(0, 5), to: t.planned_to.slice(0, 5) } : null, missionId: null, photos: P[`${t.id}:t`] ?? [],
        history, comments: (C[t.id] ?? []).map(c => ({ by: c.by_user, vis: c.vis, text: c.text, at: c.at, photos: P[`${t.id}:c${c.id}`] ?? [] })),
        worklogs: (W[t.id] ?? []).map(w => ({ by: w.by_user, text: w.text, at: w.at, photos: w.photo_ids })),
        report: r ? {
          no: r.no, summary: r.summary, parts: r.parts, hours: Number(r.hours), by: r.by_user, at: r.at, photos: P[`${t.id}:r`] ?? [], checklist: r.checklist ?? null, mailedAt: r.mailed_at ?? null, km: r.km == null ? null : Number(r.km),
          signoff: r.s_via ? { name: r.s_name, position: r.s_position ?? '', via: r.s_via, by: r.s_by, at: r.s_at, sig: r.signature } : null,
          // ปิดงานโดยไม่มีลายเซ็น: เหตุผลอยู่ในประวัติการเปลี่ยนสถานะครั้งล่าสุด
          closedNoSign: !r.s_via && t.status === 'closed' ? history.findLast(h => h.to === 'closed')?.reason ?? '' : undefined,
        } : null,
        rating: r?.score != null ? { score: r.score, comment: r.r_comment, by: r.r_by, via: r.r_via, at: r.r_at } : null,
      };
    });
    // บริษัทที่เห็นได้: หัวหน้าทีม/ผู้ดูแลเห็นทั้งหมด · ช่างเห็นเฉพาะที่มีงานของตัวเอง · ลูกค้าเห็นบริษัทตัวเอง
    // ช่าง: บริษัทที่มีงานของตัวเอง + บริษัทที่รับผิดชอบงาน MA (เห็นอุปกรณ์ได้เฉพาะกลุ่มหลัง)
    const maCust = me.role === 'technician' ? await techMaCustomers(pool, me.id) : [];
    const seeCust = new Set(isManager(me) ? cs.rows.map(c => c.id) : me.role === 'customer' ? [me.customer_id] : [...tks.map(t => t.customer_id), ...maCust]);
    const sites = by(ss.rows.filter(s => seeCust.has(s.customer_id)), 'customer_id');
    const customers = Object.fromEntries(cs.rows.filter(c => seeCust.has(c.id)).map(c => [c.id, {
      id: c.id, name: c.name, contract: c.contract, contact: c.contact ?? '', phone: c.phone ?? '', email: c.email ?? '',
      sites: (sites[c.id] ?? []).map(s => ({ id: s.id, name: s.name, address: s.address, contact: s.contact ?? '', phone: s.phone ?? '', lat: s.lat, lng: s.lng })),
    }]));
    // ข้อมูลติดต่อเต็ม: หัวหน้าทีม/ผู้ดูแลเห็นทุกคน · ช่างเห็นทีมงาน · ลูกค้าเห็นคนในบริษัทตัวเอง · คนอื่นเห็นแค่ชื่อ (ลูกค้าบริษัทอื่นไม่เห็นเลย)
    const users = {};
    for (const u of us.rows) {
      const full = isManager(me) || (me.role === 'technician' && u.role !== 'customer') || (me.role === 'customer' && u.customer_id === me.customer_id);
      if (!full && u.role === 'customer' && !seeCust.has(u.customer_id)) continue;
      users[u.id] = full
        ? { id: u.id, name: u.name, role: u.role, team: u.team, phone: u.phone ?? '', email: u.email ?? '', customer: u.customer_id, siteId: u.site_id, approver: u.approver, nick: u.nickname ?? '', line: u.id === me.id && u.line_linked, skills: u.skills, removed: u.removed }
        : { id: u.id, name: u.name, role: u.role, team: u.team, customer: u.customer_id, nick: u.nickname ?? '', line: u.id === me.id && u.line_linked, skills: [], removed: u.removed };
      users[u.id].photo = P[`${u.id}:u`]?.at(-1) ?? null;
    }
    // โปรเจกต์: หัวหน้าทีม/ผู้ดูแลเห็นทั้งหมด · ช่างเห็นที่ตัวเองรับผิดชอบ · ลูกค้าเห็นของบริษัทตัวเอง (กฎเดียวกับ canSeeProject)
    // รูปหลักฐานขั้นตอน ใช้ได้เมื่อรัน migration 014 แล้วเท่านั้น (ยังไม่รัน = ไม่มีรูป ข้อมูลอื่นยังขึ้น)
    const proofCol = (await pool.query("select 1 from information_schema.columns where table_name = 'project_tasks' and column_name = 'proof'")).rowCount > 0;
    const [pjs, notes, auditRows] = await Promise.all([
      pool.query(`select p.id, p.name, p.category, p.customer_id, p.site_id, p.owner_id, to_char(p.due, 'YYYY-MM-DD') as due, p.created_at,
                         coalesce(json_agg(json_build_object('id', t.id, 'text', t.text, 'done', t.done, 'proof', ${proofCol ? 't.proof' : 'null'}) order by t.position, t.id) filter (where t.id is not null), '[]') as tasks
                  from projects p left join project_tasks t on t.project_id = p.id
                  where $1 = 'all' or ($1 = 'technician' and p.owner_id = $2) or ($1 = 'customer' and p.customer_id = $3)
                  group by p.id order by p.due, p.id`, [scopeOf(me), me.id, me.customer_id]),
      pool.query('select id, title, body, ticket_id, go, read, at from notifications where to_user = $1 order by at desc limit 100', [me.id]),
      // บันทึกตรวจสอบ: หัวหน้าทีม/ผู้ดูแลเท่านั้น (ล่าสุด 300 รายการ)
      isManager(me) ? pool.query('select at, actor_name as actor, role, action, detail from audit_log order by at desc, id desc limit 300') : { rows: [] },
    ]);
    const projects = pjs.rows.map(p => ({ id: p.id, name: p.name, category: p.category, customer: p.customer_id, siteId: p.site_id,
      owner: p.owner_id, due: p.due, createdAt: p.created_at, tasks: p.tasks }));
    const notifs = notes.rows.map(n => ({ id: n.id, to: me.id, title: n.title, body: n.body, ticketId: n.ticket_id, go: n.go, read: n.read, at: n.at }));
    const joinRequests = joins.map(j => ({ id: j.id, customer: j.customer_id, siteId: j.site_id, name: j.name, email: j.email, phone: j.phone,
      photo: j.photo_id, at: j.at, status: 'pending' }));
    // รูปทั้งหมดที่หน้าเว็บอ้างถึงได้ (ตรงกับที่ /api/photos/:id ยอมให้โหลด)
    const photoIds = [...tickets.flatMap(t => [...t.photos, ...t.comments.flatMap(c => c.photos), ...t.worklogs.flatMap(w => w.photos), ...(t.report?.photos ?? [])]),
      ...Object.values<any>(users).map(u => u.photo).filter(Boolean), ...joinRequests.map(j => j.photo).filter(Boolean),
      ...projects.flatMap(p => p.tasks.map(t => t.proof)).filter(Boolean)];
    // เปิดบังคับ "ส่งอีเมลยืนยัน" หลังจบงานได้ก็ต่อเมื่อรัน migration 008 แล้ว (ไม่งั้นทุกใบรายงานเก่าจะค้างส่ง)
    const mailGate = (await pool.query("select 1 from information_schema.columns where table_name = 'reports' and column_name = 'mailed_at'")).rowCount > 0;
    // พาร์ทเนอร์ (ผู้นำงานมาให้): ผู้ดูแล/หัวหน้าทีมเท่านั้น · ตารางมาจาก migration 009 (ยังไม่รัน = รายการว่าง)
    let partners = [];
    if (isManager(me)) { try { partners = (await pool.query('select id, name, contact, phone, email, note from partners where not removed order by name')).rows; } catch (err) { if (err.code !== '42P01') throw err; } }
    // อินเวนเทอรี่: ทีมงานเห็นทุกบริษัท · Contact Person เห็นเฉพาะบริษัทตัวเอง (ตารางจาก migration 010)
    let assets = [];
    try {
      const cols = 'id, customer_id as customer, site_id as site, type, name, serial, used_by as "usedBy", status, note';
      // สเปคและคีย์ของเครื่องตรวจ: ทีมงานเท่านั้น (to_jsonb ไม่ทำให้ error ถ้ายังไม่ได้รัน migration 012)
      // ช่างเห็นเฉพาะอุปกรณ์ของบริษัทที่ตัวเองรับผิดชอบงาน MA · หัวหน้าทีม/ผู้ดูแลเห็นทุกบริษัท
      if (isStaff(me)) assets = (await pool.query(`select ${cols}, to_jsonb(assets) -> 'specs' as specs, to_jsonb(assets) ->> 'specs_at' as "specsAt", to_jsonb(assets) ->> 'collect_key' as "collectKey" from assets where not removed and ($1::text[] is null or customer_id = any($1)) order by customer_id, type, name`,
        [me.role === 'technician' ? maCust : null])).rows;
      else if (me.role === 'customer' && me.approver) assets = (await pool.query(`select ${cols} from assets where customer_id = $1 and not removed order by type, name`, [me.customer_id])).rows;
    } catch (err) { if (err.code !== '42P01') throw err; }
    // ตาราง MA ที่ตั้งให้ช่างคนนี้ประจำ: บอกว่าเดือนนี้ไปแล้วหรือยังและครั้งถัดไปวันไหน
    let maDue = [];
    if (me.role === 'technician') {
      // เดือนนี้ "ไปแล้ว" ต่อเมื่องานของเดือนนี้ปิดแล้ว (ไม่ใช่แค่สร้างงานไว้แล้ว)
      const now = new Date(), ym = monthKey(now);
      try { maDue = (await pool.query(`select s.customer_id, s.day_of_month, (select max(ym) from ma_runs r where r.schedule_id = s.id) as last_ym,
          (select t.status from ma_runs r join tickets t on t.id = r.ticket_id where r.schedule_id = s.id and r.ym = $2) as cur_status
          from ma_schedules s where s.active and s.assignee_id = $1`, [me.id, ym])).rows
        .map(r => ({ customerId: r.customer_id, next: r.last_ym === ym && !['resolved', 'closed'].includes(r.cur_status) ? dueDateThisMonth(now, r.day_of_month) : nextDueDate(now, r.day_of_month, r.last_ym) })); }
      catch (err) { if (err.code !== '42P01') throw err; }
    }
    return send(res, 200, { me: me.id, users, customers, tickets, audit: auditRows.rows, projects, notifs, joinRequests, photoIds, mailGate, partners, assets, maDue });
  }
  return false;
}
