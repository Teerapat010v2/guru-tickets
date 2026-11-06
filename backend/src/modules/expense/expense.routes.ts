import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager, isStaff } from '../../common/rules.ts';
import { audit, inTx, pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { notify, dispatchers } from '../notification/notification.service.ts';
import { parsePhotos, savePhotos } from '../photo/photo.service.ts';

// ใบเบิกค่าเดินทาง (น้ำมัน/ทางด่วน/ที่จอดรถ/อื่น ๆ) พร้อมรูปสลิป เป็นหลักฐานเบิกเงิน
//   ทีมงานทุกคนยื่นของตัวเอง · หัวหน้าทีม/ผู้ดูแลเห็นทั้งหมดและอนุมัติ/ปฏิเสธ/จ่ายแล้ว · ลบได้เฉพาะของตัวเองที่ยังรออนุมัติ (ผู้ดูแลลบได้ทุกใบ)
// GET /api/expenses?ym=YYYY-MM | ?from=YYYY-MM-DD&to=YYYY-MM-DD (ไม่เกิน 93 วัน · ใช้ทำสรุปรายสัปดาห์/รายเดือน) [&user=รหัส] · GET /api/expenses/:id/history (ประวัติของใบเบิกจากบันทึกตรวจสอบ)
//   POST /api/expenses (แนบรูปได้ 7 รูป) · POST /api/expenses/:id/delete · POST /api/expenses/:id/decide
export const CLAIM_KINDS = ['fuel', 'toll', 'parking', 'other'];
const STATUSES = ['approved', 'rejected', 'paid'];
export const CLAIM_MAX_PHOTOS = 7;
export const PAY_MAX_PHOTOS = 3;   // สลิปโอนเงินที่หัวหน้าทีม/ผู้ดูแลแนบตอนกด "จ่ายแล้ว" (รหัสรูป ใบเบิก:x1:สุ่ม)
const YMD = /^\d{4}-\d\d-\d\d$/;
const KIND_TH = { fuel: 'ค่าน้ำมัน', toll: 'ทางด่วน', parking: 'ที่จอดรถ', other: 'อื่น ๆ' };

export async function expenseRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.url.match(/^\/api\/expenses(?:\/(X[0-9a-f]{12})\/(delete|decide|history))?(?:\?([^#]*))?$/);
  if (!m) return false;
  const isGet = req.method === 'GET' && !m[1], isHist = req.method === 'GET' && m[2] === 'history', isPost = req.method === 'POST' && m[2] !== 'history';
  if (!isGet && !isHist && !(isPost && (!m[1] || m[2]))) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('expense_claims', 'id'))) return send(res, 400, { error: 'migration_needed' });

  if (isGet) {
    const q = new URLSearchParams(m[3] ?? '');
    const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get('ym') ?? '') ? q.get('ym') : new Date().toISOString().slice(0, 7);
    let from: string | null = null, to: string | null = null;
    if (YMD.test(q.get('from') ?? '') && YMD.test(q.get('to') ?? '')) {
      from = q.get('from'); to = q.get('to');
      const span = (Date.parse(to) - Date.parse(from)) / 86400000;
      if (!(span >= 0 && span <= 93)) return send(res, 400, { error: 'invalid_date' });
    }
    const who = isManager(me) ? (q.get('user') && q.get('user') !== 'all' ? q.get('user') : null) : me.id;
    const { rows } = await pool.query(`select c.id, c.user_id, c.ticket_id, c.kind, to_char(c.spent_on, 'YYYY-MM-DD') as spent_on, c.amount::float8 as amount, c.note, c.status,
        c.decided_by, c.decided_at, c.decision_note, c.created_at, t.subject,
        coalesce((select json_agg(p.id order by p.id) from photos p where p.id like c.id || ':x:%'), '[]') as photo_ids,
        coalesce((select json_agg(p.id order by p.id) from photos p where p.id like c.id || ':x1:%'), '[]') as pay_photo_ids
      from expense_claims c left join tickets t on t.id = c.ticket_id
      where ${from ? 'c.spent_on between $1::date and $3::date' : "to_char(c.spent_on, 'YYYY-MM') = $1"} and ($2::text is null or c.user_id = $2) order by c.spent_on desc, c.created_at desc`, from ? [from, who, to] : [ym, who]);
    return send(res, 200, { ym, from, to, claims: rows.map(r => ({ id: r.id, user: r.user_id, ticketId: r.ticket_id, subject: r.subject ?? null, kind: r.kind, date: r.spent_on, amount: r.amount, note: r.note ?? '',
      status: r.status, decidedBy: r.decided_by, decidedAt: r.decided_at, decisionNote: r.decision_note ?? '', at: r.created_at, photos: r.photo_ids, payPhotos: r.pay_photo_ids })) });
  }

  if (!m[1]) {   // ยื่นใบเบิกใหม่ (เฉพาะช่าง)
    if (me.role !== 'technician') return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, 8_000_000);   // 7 รูปสลิป
    const kind = CLAIM_KINDS.includes(b.kind) ? b.kind : 'fuel', date = String(b.date ?? ''), amount = Math.round(Number(b.amount) * 100) / 100;
    const note = String(b.note ?? '').trim().slice(0, 300), tid = b.ticketId ? String(b.ticketId) : null;
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) return send(res, 400, { error: 'invalid_date' });
    const age = (Date.now() - Date.parse(`${date}T00:00:00+07:00`)) / 86400000;
    if (age > 120 || age < -1) return send(res, 400, { error: 'invalid_date' });   // ย้อนหลังได้ไม่เกิน 120 วัน ล่วงหน้าไม่ได้
    if (!(amount > 0 && amount <= 100000)) return send(res, 400, { error: 'invalid_amount' });
    const photos = parsePhotos(b.photos, CLAIM_MAX_PHOTOS);
    if (!photos) return send(res, 400, { error: 'invalid_photo' });
    if (!photos.length) return send(res, 400, { error: 'need_photo' });   // ต้องมีรูปสลิปเป็นหลักฐาน
    if (tid && !(await visibleTicket(me, tid))) return send(res, 400, { error: 'invalid_ticket' });
    const id = `X${randomBytes(6).toString('hex')}`;
    await inTx(async c => {
      await c.query('insert into expense_claims (id, user_id, ticket_id, kind, spent_on, amount, note) values ($1, $2, $3, $4, $5, $6, $7)', [id, me.id, tid, kind, date, amount, note || null]);
      await savePhotos(c, id, 'x', photos);
      await audit(c, me, `ยื่นใบเบิก${KIND_TH[kind]}`, `${id} · ${amount} บาท · ${date}${note ? ' · ' + note : ''} · รูป ${photos.length}`);
      await notify(c, (await dispatchers(c)).filter(x => x !== me.id), 'มีใบเบิกใหม่รออนุมัติ', `${me.name} · ${KIND_TH[kind]} ${amount.toLocaleString('en-US')} บาท`);
    });
    return send(res, 200, { id });
  }

  const { rows: [x] } = await pool.query('select id, user_id, status, kind, amount::float8 as amount from expense_claims where id = $1', [m[1]]);
  if (!x) return send(res, 404, { error: 'not_found' });
  if (m[2] === 'history') {   // ประวัติของใบเบิก: เจ้าของใบเบิกหรือหัวหน้าทีม/ผู้ดูแลเท่านั้น
    if (!(isManager(me) || x.user_id === me.id)) return send(res, 403, { error: 'forbidden' });
    const { rows } = await pool.query('select at, actor_name as actor, role, action, detail from audit_log where detail like $1 order by at asc, id asc', [`${x.id} · %`]);
    return send(res, 200, { events: rows.map(r => ({ at: r.at, actor: r.actor, role: r.role, action: r.action, note: String(r.detail ?? '').split(' · ').slice(2).join(' · ') })) });
  }
  if (m[2] === 'delete') {
    if (!(me.role === 'admin' || (x.user_id === me.id && x.status === 'pending'))) return send(res, 403, { error: 'forbidden' });
    await inTx(async c => {
      await c.query('delete from photos where id like $1 or id like $2', [`${x.id}:x:%`, `${x.id}:x1:%`]);
      await c.query('delete from expense_claims where id = $1', [x.id]);
      await audit(c, me, `ลบใบเบิก${KIND_TH[x.kind]}`, `${x.id} · ${x.amount} บาท`);
    });
    return send(res, 200, { ok: true });
  }
  // decide
  if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
  const b = await readJson(req, 4_000_000), status = String(b.status ?? ''), note = String(b.note ?? '').trim().slice(0, 300);
  if (!STATUSES.includes(status)) return send(res, 400, { error: 'invalid_status' });
  if (status === 'rejected' && !note) return send(res, 400, { error: 'invalid_text' });
  if (x.status !== (status === 'paid' ? 'approved' : 'pending')) return send(res, 409, { error: 'invalid_state' });   // อนุมัติ/ปฏิเสธได้จากรออนุมัติ · จ่ายแล้วได้จากอนุมัติแล้วเท่านั้น (กันกดซ้ำ/ย้อนสถานะ)   // ปฏิเสธต้องบอกเหตุผล
  if (x.user_id === me.id && me.role !== 'admin') return send(res, 403, { error: 'forbidden' });   // ห้ามอนุมัติใบเบิกของตัวเอง (ยกเว้นผู้ดูแล)
  const slips = status === 'paid' ? parsePhotos(b.photos, PAY_MAX_PHOTOS) : [];   // สลิปโอนเงินแนบได้เฉพาะตอนจ่ายแล้ว
  if (!slips) return send(res, 400, { error: 'invalid_photo' });
  await inTx(async c => {
    await c.query('update expense_claims set status = $2, decided_by = $3, decided_at = now(), decision_note = $4 where id = $1', [x.id, status, me.id, note || null]);
    if (slips.length) await savePhotos(c, x.id, 'x1', slips);
    await audit(c, me, `${status === 'approved' ? 'อนุมัติ' : status === 'paid' ? 'จ่ายแล้ว' : 'ปฏิเสธ'}ใบเบิก${KIND_TH[x.kind]}`, `${x.id} · ${x.amount} บาท${note ? ' · ' + note : ''}${slips.length ? ` · สลิปโอน ${slips.length}` : ''}`);
    await notify(c, [x.user_id], status === 'approved' ? 'ใบเบิกได้รับอนุมัติ' : status === 'paid' ? slips.length ? 'ใบเบิกจ่ายเงินแล้ว · มีสลิปโอน' : 'ใบเบิกจ่ายเงินแล้ว' : 'ใบเบิกไม่ผ่าน', `${KIND_TH[x.kind]} ${x.amount.toLocaleString('en-US')} บาท${note ? ' · ' + note : ''}`);
  });
  return send(res, 200, { ok: true });
}
