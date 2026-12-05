import type http from 'node:http';
import { nextDueDate, dueDateThisMonth, monthKey } from '../ma/ma-schedule.ts';
import { isStaff, isManager } from '../../common/rules.ts';
import { pool } from '../../database/pool.ts';
import { send } from '../../common/http.ts';
import { scopeOf, currentUser } from '../../common/session.ts';
import { lineViewer } from '../../config.ts';
import { PHOTO_ID } from '../photo/photo.service.ts';
import { techMaCustomers } from '../asset/asset.scope.ts';
import { schemaHas } from '../../common/schema.ts';

export async function stateRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // ข้อมูลทั้งหมดที่ผู้ใช้คนนี้มีสิทธิ์เห็น ในรูปแบบเดียวกับที่หน้าเว็บใช้ (แทนข้อมูลที่เคยอยู่ในเครื่อง)
  // shortcut: ส่งทุกงานที่เห็นได้พร้อมลายเซ็นในครั้งเดียว — แบ่งหน้า/โหลดเฉพาะงานที่เปิดเมื่อมีงานหลายพันรายการ
  if (req.method === 'GET' && req.url === '/api/state') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const staff = isStaff(me);
    // ฐานข้อมูลอาจอยู่คนละภูมิภาคกับเซิร์ฟเวอร์ (เช่น Render สหรัฐ ↔ Supabase เกาหลี: ไปกลับครั้งละ ~150 ms) จึงเริ่มทุกคำสั่งที่ไม่ขึ้นต่อกันพร้อมกัน
    // แล้วค่อยรอผล (เดิมรอทีละคำสั่ง ~12 รอบต่อเนื่อง → ตอนนี้ 3 รอบ) · early: กันคำสั่งที่ล้มก่อนถึงจุดที่รอผล ไม่ให้เป็น unhandled rejection
    const early = <T>(p: Promise<T>): Promise<T> => { p.catch(() => {}); return p; };
    const none = { rows: [] as any[] };
    const tolerant = <T>(p: Promise<T>, empty: T): Promise<T> => p.catch(err => { if (err.code !== '42P01') throw err; return empty; });   // ตารางจาก migration ที่ยังไม่รัน = ว่าง
    const joinCols = 'id, customer_id, site_id, name, email, phone, photo_id, at';
    // คำขอสมัครที่รออนุมัติ: ผู้ดูแล/หัวหน้าทีม: เห็นของทุกบริษัท (ดูเท่านั้น) · Contact Person: เฉพาะบริษัทตัวเอง
    const joinsP = early(isManager(me)
      ? pool.query(`select ${joinCols} from join_requests where status = 'pending' order by at`)
      : me.role === 'customer' && me.approver
        ? pool.query(`select ${joinCols} from join_requests where customer_id = $1 and status = 'pending' order by at`, [me.customer_id]) : Promise.resolve(none));
    // ช่าง: บริษัทที่มีงานของตัวเอง + บริษัทที่รับผิดชอบงาน MA (เห็นอุปกรณ์ได้เฉพาะกลุ่มหลัง)
    const maCustP = early(me.role === 'technician' ? techMaCustomers(pool, me.id) : Promise.resolve([] as string[]));
    const proofColP = early(schemaHas('project_tasks', 'proof')), pjLocP = early(schemaHas('projects', 'location')), mailGateP = early(schemaHas('reports', 'mailed_at'));
    const coP = early(schemaHas('ticket_techs', 'user_id'));   // งานหลายช่าง (migration 019)
    const tksP = early(coP.then(co => pool.query(`
      select t.* from tickets t
      where to_jsonb(t)->>'deleted_at' is null   -- งาน/บริษัทที่อยู่ในถังขยะไม่แสดง
        and not exists (select 1 from customers c where c.id = t.customer_id and to_jsonb(c)->>'deleted_at' is not null)
        and ($4::boolean or not exists (select 1 from line_cases lc where lc.ticket_id = t.id))   -- งานจาก LINE: เห็นเฉพาะบัญชีที่กำหนด (LINE_VIEWERS) เท่านั้น
        and (($1 = 'all') or ($1 = 'technician' and (($4::boolean and exists (select 1 from line_cases lc where lc.ticket_id = t.id)) or t.assignee_id = $2${co ? ' or exists (select 1 from ticket_techs x where x.ticket_id = t.id and x.user_id = $2)' : ''}))
          or ($1 = 'customer' and t.customer_id = $3))
      order by t.created_at desc`, [scopeOf(me), me.id, me.customer_id, lineViewer(me)])));
    const usP = early(pool.query('select id, name, role, team, phone, email, customer_id, site_id, approver, skills, removed, to_jsonb(users)->>\'nickname\' as nickname, to_jsonb(users)->>\'eng_name\' as eng_name, (to_jsonb(users)->>\'line_user_id\') is not null as line_linked from users order by name'));
    const csP = early(pool.query("select id, name, contract, contact, phone, email, to_jsonb(customers)->>'eng_name' as eng_name, to_jsonb(customers)->>'short_name' as short_name, to_jsonb(customers)->>'website' as website, to_jsonb(customers)->>'onsite_fee' as onsite_fee, to_jsonb(customers)->>'branch_id' as branch_id from customers where to_jsonb(customers)->>'deleted_at' is null order by name"));
    const ssP = early(pool.query("select id, customer_id, name, address, contact, phone, lat, lng, to_jsonb(s)->>'map_url' as map_url, to_jsonb(s)->>'onsite_fee' as onsite_fee from sites s where not exists (select 1 from customers c where c.id = s.customer_id and to_jsonb(c)->>'deleted_at' is not null) order by id"));
    const notesP = early(pool.query('select id, title, body, ticket_id, go, read, at from notifications where to_user = $1 order by at desc limit 100', [me.id]));
    // บันทึกตรวจสอบ: หัวหน้าทีม/ผู้ดูแลเท่านั้น (ล่าสุด 300 รายการ)
    const auditP = early(isManager(me) ? pool.query('select at, actor_name as actor, role, action, detail from audit_log order by at desc, id desc limit 300') : Promise.resolve(none));
    // โปรเจกต์: หัวหน้าทีม/ผู้ดูแลเห็นทั้งหมด · ช่างเห็นที่ตัวเองรับผิดชอบ · ลูกค้าเห็นของบริษัทตัวเอง (กฎเดียวกับ canSeeProject)
    // รูปหลักฐานขั้นตอน ใช้ได้เมื่อรัน migration 014 แล้วเท่านั้น (ยังไม่รัน = ไม่มีรูป ข้อมูลอื่นยังขึ้น)
    const pjsP = early(Promise.all([proofColP, pjLocP]).then(([proofCol, pjLoc]) => pool.query(`select p.id, p.name, p.category, to_jsonb(p)->>'day_fee' as day_fee, coalesce(to_jsonb(p)->'tech_fees', '{}'::jsonb) as tech_fees, to_jsonb(p)->>'branch_id' as branch_id, p.customer_id, p.site_id, p.owner_id, to_char(p.due, 'YYYY-MM-DD') as due, p.created_at, ${pjLoc ? 'p.location' : 'null::text'} as location,
                         coalesce(to_jsonb(p)->'tech_ids', '[]'::jsonb) as tech_ids,
                         coalesce(json_agg(json_build_object('id', t.id, 'text', t.text, 'done', t.done, 'proof', ${proofCol ? 't.proof' : 'null'}, 'doneAt', to_jsonb(t)->'done_at', 'doneBy', to_jsonb(t)->'done_by') order by t.position, t.id) filter (where t.id is not null), '[]') as tasks
                  from projects p left join project_tasks t on t.project_id = p.id
                  where not exists (select 1 from customers c where c.id = p.customer_id and to_jsonb(c)->>'deleted_at' is not null)
                    and ($1 = 'all' or ($1 = 'technician' and (p.owner_id = $2 or coalesce(to_jsonb(p)->'tech_ids', '[]'::jsonb) ? $2)) or ($1 = 'customer' and p.customer_id = $3))
                  group by p.id order by p.due, p.id`, [scopeOf(me), me.id, me.customer_id])));
    // พาร์ทเนอร์ (ผู้นำงานมาให้): ผู้ดูแล/หัวหน้าทีมเท่านั้น · ตารางมาจาก migration 009 (ยังไม่รัน = รายการว่าง)
    const partnersP = early(isManager(me) ? tolerant(pool.query('select id, name, contact, phone, email, note from partners where not removed order by name'), none) : Promise.resolve(none));
    // อินเวนเทอรี่: ทีมงานเห็นทุกบริษัท · Contact Person เห็นเฉพาะบริษัทตัวเอง (ตารางจาก migration 010)
    const assetsP = early(tolerant((async () => {
      const cols = 'id, customer_id as customer, site_id as site, type, name, serial, used_by as "usedBy", status, note';
      // สเปคและคีย์ของเครื่องตรวจ: ทีมงานเท่านั้น (to_jsonb ไม่ทำให้ error ถ้ายังไม่ได้รัน migration 012)
      // ช่างเห็นอุปกรณ์ของบริษัทที่รับผิดชอบงาน MA + บริษัทที่มีงานค้างของตัวเอง (ติ๊กเครื่องในใบรายงาน) · หัวหน้าทีม/ผู้ดูแลเห็นทุกบริษัท
      if (staff) return pool.query(`select ${cols}, to_jsonb(assets) -> 'specs' as specs, to_jsonb(assets) ->> 'specs_at' as "specsAt", to_jsonb(assets) ->> 'collect_key' as "collectKey" from assets where not removed and ($1::text[] is null or customer_id = any($1)
          or customer_id in (select t.customer_id from tickets t where t.status <> 'closed' and (t.assignee_id = $2 or exists (select 1 from ticket_techs x where x.ticket_id = t.id and x.user_id = $2)))) order by customer_id, type, name`,
        [me.role === 'technician' ? await maCustP : null, me.id]);
      if (me.role === 'customer' && me.approver) return pool.query(`select ${cols} from assets where customer_id = $1 and not removed order by type, name`, [me.customer_id]);
      return none;
    })(), none));
    // ตาราง MA ที่ตั้งให้ช่างคนนี้ประจำ: บอกว่าเดือนนี้ไปแล้วหรือยังและครั้งถัดไปวันไหน
    // เดือนนี้ "ไปแล้ว" ต่อเมื่องานของเดือนนี้ปิดแล้ว (ไม่ใช่แค่สร้างงานไว้แล้ว)
    const now = new Date(), ym = monthKey(now);
    const maDueP = early(me.role === 'technician' ? tolerant(pool.query(`select s.customer_id, s.day_of_month, (select max(ym) from ma_runs r where r.schedule_id = s.id) as last_ym,
          (select t.status from ma_runs r join tickets t on t.id = r.ticket_id where r.schedule_id = s.id and r.ym = $2) as cur_status
          from ma_schedules s where s.active and s.assignee_id = $1`, [me.id, ym]), none) : Promise.resolve(none));

    // รอบที่ 1: รายการงาน + ผู้ใช้ + คำขอสมัคร (ทุกอย่างข้างบนวิ่งอยู่พร้อมกันแล้ว)
    const { rows: tks } = await tksP;
    const ids = tks.map(t => t.id);
    const TT: Record<string, string[]> = {};
    const LN: Record<string, any> = {};   // งานที่บอท LINE ส่งเข้ามา (แท็บ LINE ของหัวหน้าทีม/ผู้ดูแล)
    /* งานเดียวมีได้หลายรอบบทสนทนา (line_cases หลายแถว): เวลาแจ้ง = รอบแรก · ผลวิเคราะห์/สรุป = รอบล่าสุดที่มีสรุป · วิธีแก้/ข้อความรวมทุกรอบ
       (เดิมไม่เรียงลำดับ แถวไหนมาทีหลังก็ทับ — บางงานขึ้นสรุปว่างหรือเวลาแจ้งผิด) */
    for (const r of (await tolerant(pool.query('select ticket_id, line_user_id, group_id, display_name, group_name, company_text, by_bot, solution, detail, ai_note, to_jsonb(line_cases) -> \'ai\' as ai_json, created_at, (select url from line_chat_links k where k.line_id = coalesce(group_id, line_user_id)) as chat_url from line_cases where ticket_id = any($1) order by created_at, id', [ids]), none as any)).rows ?? []) {
      const p = LN[r.ticket_id];
      if (me.role === 'customer') { LN[r.ticket_id] = { name: p?.name ?? r.display_name }; continue; }
      const hasSum = r.ai_json && r.ai_json.summary;
      LN[r.ticket_id] = { name: p?.name ?? r.display_name, uid: p?.uid ?? r.line_user_id, gid: p?.gid ?? r.group_id, chat: p?.chat ?? r.chat_url, group: p?.group ?? r.group_name, claimed: r.company_text ?? p?.claimed ?? null,
        byBot: !!(p?.byBot || r.by_bot), solution: r.solution ?? p?.solution ?? null, msg: [p?.msg, r.detail].filter(Boolean).join('\n') || null,
        ai: hasSum ? r.ai_note : p?.ai ?? r.ai_note, analysis: hasSum ? r.ai_json : p?.analysis ?? r.ai_json ?? null, at: p?.at ?? r.created_at };
    }
    if (await coP) for (const r of (await pool.query('select ticket_id, user_id from ticket_techs where ticket_id = any($1) order by user_id', [ids])).rows) (TT[r.ticket_id] ??= []).push(r.user_id);
    // งานที่แอดมินเอาออกจากประวัติ/ยอดเงินของช่างบางคน (migration 044) — ทีมงานเท่านั้น
    const EX: Record<string, string[]> = {};
    if (staff && await schemaHas('ticket_tech_excl', 'user_id')) for (const r of (await pool.query('select ticket_id, user_id from ticket_tech_excl where ticket_id = any($1)', [ids])).rows) (EX[r.ticket_id] ??= []).push(r.user_id);
    const [us, joinsR] = await Promise.all([usP, joinsP]);
    const joins = joinsR.rows;
    // รอบที่ 2: ข้อมูลของแต่ละงาน + รูป (ต้องรู้รหัสงาน/ผู้ใช้ก่อน)
    const [hist, cmts, wls, reps, { rows: phs }] = await Promise.all([
      pool.query('select ticket_id, from_status, to_status, by_user, reason, at from ticket_history where ticket_id = any($1) order by at, id', [ids]),
      // ลูกค้าเห็นเฉพาะความเห็นสาธารณะ และไม่เห็น work log (ข้อมูลภายใน)
      pool.query(`select id, ticket_id, by_user, vis, text, at, to_jsonb(comments) ->> 'author' as author from comments where ticket_id = any($1) ${staff ? '' : "and vis = 'public'"} order by at, id`, [ids]),
      staff ? pool.query('select id, ticket_id, by_user, text, photo_ids, at from worklogs where ticket_id = any($1) order by at, id', [ids]) : Promise.resolve(none),
      pool.query(`select r.ticket_id, r.no, r.summary, r.parts, r.hours, r.by_user, r.at, to_jsonb(r) -> 'checklist' as checklist, to_jsonb(r) -> 'devices' as devices, to_jsonb(r) ->> 'mailed_at' as mailed_at, to_jsonb(r) ->> 'km' as km,
                         s.name as s_name, s.position as s_position, s.via as s_via, s.by_user as s_by, s.at as s_at,
                         rt.score, rt.comment as r_comment, rt.by_user as r_by, rt.via as r_via, rt.at as r_at
                  from reports r left join signoffs s on s.ticket_id = r.ticket_id left join ratings rt on rt.ticket_id = r.ticket_id
                  where r.ticket_id = any($1)`, [ids]),
      // รหัสรูปของงาน ผู้ใช้ และคำขอสมัคร (ไม่ส่งตัวรูป — หน้าเว็บโหลดทีละรูปจาก /api/photos/:id ซึ่งตรวจสิทธิ์อีกชั้น)
      // shortcut: split_part ใช้ดัชนีไม่ได้ — ย้ายเป็นคอลัมน์เจ้าของรูปเมื่อรูปมีหลายหมื่น
      pool.query('select id from photos where split_part(id, \':\', 1) = any($1) order by id', [[...ids, ...us.rows.map(u => u.id), ...joins.map(j => j.id)]]),
    ]);
    const [cs, ss] = await Promise.all([csP, ssP]);
    const P = {};
    for (const { id } of phs) { const [, owner, kind, n] = PHOTO_ID.exec(id) ?? []; if (owner) (P[`${owner}:${kind}${n}`] ||= []).push(id); }
    const by = (rows, k = 'ticket_id') => rows.reduce((m, r) => ((m[r[k]] ||= []).push(r), m), {});
    const H = by(hist.rows), C = by(cmts.rows), W = by(wls.rows), R = Object.fromEntries(reps.rows.map(r => [r.ticket_id, r]));
    const tickets = tks.map(t => {
      const r = R[t.id], history = (H[t.id] ?? []).map(h => ({ from: h.from_status, to: h.to_status, by: h.by_user, at: h.at, reason: h.reason }));
      return {
        id: t.id, type: t.type, customer: t.customer_id, siteId: t.site_id, location: t.location ?? '', subject: t.subject, mode: t.work_mode ?? 'onsite', fee: t.fee ?? null, jobKind: t.job_kind ?? null, branch: t.branch_id ?? null,
        category: t.category, priority: t.priority, status: t.status, assignee: me.role === 'technician' && TT[t.id]?.includes(me.id) ? me.id : t.assignee_id, techs: TT[t.id] ?? (t.assignee_id ? [t.assignee_id] : []), excl: EX[t.id] ?? [], version: t.version, line: t.id in LN ? LN[t.id] : null,
        resolution: staff ? (t.resolution ?? '') : '',   // กล่องการแก้ไขปัญหา (migration 046) — ทีมงานเห็นเท่านั้น
        plan: t.planned_on ? { date: t.planned_on.toLocaleDateString('sv-SE'), from: t.planned_from.slice(0, 5), to: t.planned_to.slice(0, 5) } : null, missionId: null, photos: P[`${t.id}:t`] ?? [],
        history, comments: (C[t.id] ?? []).map(c => ({ by: c.by_user, vis: c.vis, text: c.text, at: c.at, ...(c.author ? { author: c.author } : {}), photos: P[`${t.id}:c${c.id}`] ?? [] })),
        worklogs: (W[t.id] ?? []).map(w => ({ by: w.by_user, text: w.text, at: w.at, photos: w.photo_ids })),
        report: r ? {
          no: r.no, summary: r.summary, parts: r.parts, hours: Number(r.hours), by: r.by_user, at: r.at, photos: P[`${t.id}:r`] ?? [], checklist: r.checklist ?? null, devices: r.devices ?? null, mailedAt: r.mailed_at ?? null, km: r.km == null ? null : Number(r.km),
          signoff: r.s_via ? { name: r.s_name, position: r.s_position ?? '', via: r.s_via, by: r.s_by, at: r.s_at, sig: `/api/tickets/${r.ticket_id}/signature?v=${new Date(r.s_at).getTime()}` } : null,
          // ปิดงานโดยไม่มีลายเซ็น: เหตุผลอยู่ในประวัติการเปลี่ยนสถานะครั้งล่าสุด
          closedNoSign: !r.s_via && t.status === 'closed' ? history.findLast(h => h.to === 'closed')?.reason ?? '' : undefined,
        } : null,
        rating: r?.score != null ? { score: r.score, comment: r.r_comment, by: r.r_by, via: r.r_via, at: r.r_at } : null,
      };
    });
    // บริษัทที่เห็นได้: หัวหน้าทีม/ผู้ดูแลเห็นทั้งหมด · ช่างเห็นเฉพาะที่มีงานของตัวเอง + บริษัท MA ที่รับผิดชอบ · ลูกค้าเห็นบริษัทตัวเอง
    const maCust = await maCustP;
    const seeCust = new Set(isManager(me) ? cs.rows.map(c => c.id) : me.role === 'customer' ? [me.customer_id] : [...tks.map(t => t.customer_id), ...maCust]);
    const sites = by(ss.rows.filter(s => seeCust.has(s.customer_id)), 'customer_id');
    const customers = Object.fromEntries(cs.rows.filter(c => seeCust.has(c.id)).map(c => [c.id, {
      id: c.id, name: c.name, contract: c.contract, contact: c.contact ?? '', phone: c.phone ?? '', email: c.email ?? '', engName: c.eng_name ?? '', shortName: c.short_name ?? '', website: c.website ?? '', branch: c.branch_id ?? null, onsiteFee: staff && c.onsite_fee != null ? Number(c.onsite_fee) : null,   // ข้อมูลภายใน: ทีมงานเท่านั้น
      sites: (sites[c.id] ?? []).map(s => ({ id: s.id, name: s.name, address: s.address, contact: s.contact ?? '', phone: s.phone ?? '', lat: s.lat, lng: s.lng, mapUrl: s.map_url ?? '', onsiteFee: me.role !== 'customer' && s.onsite_fee != null ? Number(s.onsite_fee) : null })),
    }]));
    /* ช่างบันทึกงานบริการของตัวเองได้ (ไปบริษัทไหนมา) → ต้องเลือกได้ทุกบริษัท: ส่งเฉพาะชื่อ + สถานที่ (ไม่มีผู้ติดต่อ/เบอร์/อีเมล/ค่า On-site)
       lite = ใช้เลือกในฟอร์มเท่านั้น หน้า "บริษัทลูกค้า" ของช่างยังแสดงเฉพาะบริษัทที่เห็นอยู่เดิม */
    if (me.role === 'technician') for (const c of cs.rows) if (!seeCust.has(c.id)) customers[c.id] = {
      id: c.id, name: c.name, contract: c.contract, contact: '', phone: '', email: '', engName: c.eng_name ?? '', shortName: c.short_name ?? '', website: '', onsiteFee: null, lite: true,
      sites: ss.rows.filter(x => x.customer_id === c.id).map(x => ({ id: x.id, name: x.name, address: x.address, contact: '', phone: '', lat: x.lat, lng: x.lng, mapUrl: x.map_url ?? '' })),
    };
    // ข้อมูลติดต่อเต็ม: หัวหน้าทีม/ผู้ดูแลเห็นทุกคน · ช่างเห็นทีมงาน · ลูกค้าเห็นคนในบริษัทตัวเอง · คนอื่นเห็นแค่ชื่อ (ลูกค้าบริษัทอื่นไม่เห็นเลย)
    const users = {};
    for (const u of us.rows) {
      const full = isManager(me) || (me.role === 'technician' && u.role !== 'customer') || (me.role === 'customer' && u.customer_id === me.customer_id && (!u.removed || !!me.approver));   // บัญชีที่ปิด/รออนุมัติ: เห็นช่องทางติดต่อเฉพาะผู้อนุมัติ
      if (!full && u.role === 'customer' && !seeCust.has(u.customer_id)) continue;
      users[u.id] = full
        ? { id: u.id, name: u.name, role: u.role, team: u.team, phone: u.phone ?? '', email: u.email ?? '', customer: u.customer_id, siteId: u.site_id, approver: u.approver, nick: u.nickname ?? '', engName: u.eng_name ?? '', line: u.id === me.id && u.line_linked, skills: u.skills, removed: u.removed }
        : { id: u.id, name: u.name, role: u.role, team: u.team, customer: u.customer_id, nick: u.nickname ?? '', engName: u.eng_name ?? '', line: u.id === me.id && u.line_linked, skills: [], removed: u.removed };
      users[u.id].photo = P[`${u.id}:u`]?.at(-1) ?? null;
    }
    const [pjs, notes, auditRows] = await Promise.all([pjsP, notesP, auditP]);
    // รายงานความคืบหน้าประจำวันของโปรเจกต์ที่เห็นได้ (migration 040) — ล่าสุด 90 วันต่อโปรเจกต์
    const RP = {};
    if (pjs.rows.length && await schemaHas('project_reports', 'day'))
      for (const r of (await pool.query(`select * from (select id, project_id, to_char(day, 'YYYY-MM-DD') as day, pct, done_text, issue, next_text, photos, by_user, at, to_jsonb(project_reports)->>'mailed_at' as mailed_at, coalesce(to_jsonb(project_reports)->'mailed_to', '[]'::jsonb) as mailed_to,
          row_number() over (partition by project_id order by day desc) as n from project_reports where project_id = any($1)) x where n <= 90 order by day desc`, [pjs.rows.map(p => p.id)])).rows)
        (RP[r.project_id] ??= []).push({ id: r.id, day: r.day, pct: r.pct, done: r.done_text, issue: r.issue, next: r.next_text, photos: r.photos, by: r.by_user, at: r.at, mailedAt: r.mailed_at, mailedTo: r.mailed_to });
    // ใครมาทำงานโปรเจกต์วันไหน (migration 044) — ย้อนหลัง 400 วัน
    const VS = {};
    if (pjs.rows.length && await schemaHas('project_visits', 'day'))
      for (const v of (await pool.query("select project_id, user_id, to_char(day, 'YYYY-MM-DD') as day, note, by_user, at from project_visits where project_id = any($1) and day > current_date - 400 order by day desc, at", [pjs.rows.map(p => p.id)])).rows)
        (VS[v.project_id] ??= []).push({ user: v.user_id, day: v.day, note: v.note, by: v.by_user, at: v.at });
    const projects = pjs.rows.map(p => ({ id: p.id, name: p.name, category: p.category, customer: p.customer_id, siteId: p.site_id,
      owner: p.owner_id, techs: p.tech_ids?.length ? p.tech_ids : p.owner_id ? [p.owner_id] : [], due: p.due, createdAt: p.created_at, location: p.location ?? '', dayFee: p.day_fee != null ? Number(p.day_fee) : null, techFees: isManager(me) ? p.tech_fees ?? {} : me.role === 'technician' && p.tech_fees?.[me.id] != null ? { [me.id]: p.tech_fees[me.id] } : {},   // เบี้ยเลี้ยงรายคน: ช่างเห็นเฉพาะของตัวเอง ลูกค้าไม่เห็น
         branch: p.branch_id ?? null, tasks: p.tasks, reports: RP[p.id] ?? [], visits: VS[p.id] ?? [] }));
    // สาขา (migration 045): ทีมงานเห็นทุกสาขา · ลูกค้าเห็นเฉพาะสาขาของโปรเจกต์ที่เห็นได้
    const brIds = new Set(projects.map(p => p.branch).filter(Boolean));
    const branches = (await tolerant(pool.query('select id, name, address, note from branches order by name'), none)).rows.filter(b => staff || brIds.has(b.id));
    const notifs = notes.rows.map(n => ({ id: n.id, to: me.id, title: n.title, body: n.body, ticketId: n.ticket_id, go: n.go, read: n.read, at: n.at }));
    const joinRequests = joins.map(j => ({ id: j.id, customer: j.customer_id, siteId: j.site_id, name: j.name, email: j.email, phone: j.phone,
      photo: j.photo_id, at: j.at, status: 'pending' }));
    // รูปทั้งหมดที่หน้าเว็บอ้างถึงได้ (ตรงกับที่ /api/photos/:id ยอมให้โหลด)
    const photoIds = [...tickets.flatMap(t => [...t.photos, ...t.comments.flatMap(c => c.photos), ...t.worklogs.flatMap(w => w.photos), ...(t.report?.photos ?? [])]),
      ...Object.values<any>(users).map(u => u.photo).filter(Boolean), ...joinRequests.map(j => j.photo).filter(Boolean),
      ...projects.flatMap(p => p.tasks.map(t => t.proof)).filter(Boolean), ...projects.flatMap(p => p.reports.flatMap(r => r.photos))];
    // เปิดบังคับ "ส่งอีเมลยืนยัน" หลังจบงานได้ก็ต่อเมื่อรัน migration 008 แล้ว (ไม่งั้นทุกใบรายงานเก่าจะค้างส่ง)
    const mailGate = await mailGateP;
    const partners = (await partnersP).rows;
    const assets = (await assetsP).rows;
    const maDue = (await maDueP).rows
      .map(r => ({ customerId: r.customer_id, next: r.last_ym === ym && !['resolved', 'closed'].includes(r.cur_status) ? dueDateThisMonth(now, r.day_of_month) : nextDueDate(now, r.day_of_month, r.last_ym) }));
    const dmUnread = staff && (await schemaHas('dm_messages', 'text')) ? (await pool.query('select count(*)::int as n from dm_messages where to_user = $1 and read_at is null', [me.id])).rows[0].n : 0;
    return send(res, 200, { branches, dmUnread, me: me.id, users, customers, tickets, audit: auditRows.rows, projects, notifs, joinRequests, photoIds, mailGate, partners, assets, maDue, lineChat: me.role === 'customer' ? null : (process.env.LINE_OA_CHAT || 'https://chat.line.biz/'), maCust: me.role === 'technician' ? await maCustP : [], lineOk: lineViewer(me) });
  }
  return false;
}
