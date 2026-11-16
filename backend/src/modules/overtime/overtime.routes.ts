import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { canAssignTech, isManager, isStaff } from '../../common/rules.ts';
import { audit, inTx, pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { OT_RATE } from '../../config.ts';
import { notify, dispatchers } from '../notification/notification.service.ts';

// OT ครั้งละ OT_RATE บาท · นับเป็นเงินเฉพาะที่อนุมัติแล้ว
//   ช่างยื่นขอเอง (source=request → รออนุมัติ) · หัวหน้าทีม/ผู้ดูแลมอบหมายให้ช่าง เช่น เข้าออฟฟิศวันหยุด (source=assigned → อนุมัติทันที แจ้งช่าง)
//   หัวหน้าทีม/ผู้ดูแลเห็นของช่างทุกคนพร้อมยอด · หัวหน้าทีมมอบหมาย/อนุมัติได้เฉพาะช่างในทีมตัวเอง ผู้ดูแลได้ทุกคน
// GET /api/overtime?ym=YYYY-MM[&user=รหัส] · POST /api/overtime {date, ticketId?, note?, user? (หัวหน้า/ผู้ดูแลระบุช่าง)}
//   POST /api/overtime/:id/amount {amount} — หัวหน้า/ผู้ดูแลแก้ยอดเงินของรายการ (ไม่นับที่ไม่ผ่าน) · แจ้งช่างถ้าอนุมัติแล้ว
//   POST /api/overtime/:id/decide {status: approved|rejected, note} · POST /api/overtime/:id/delete
//   ลบได้: ผู้ดูแลทุกรายการ · ช่างเจ้าของรายการที่ยังรออนุมัติ · หัวหน้าที่มอบหมายเองภายใน 24 ชม.
const YMD = /^\d{4}-\d\d-\d\d$/;
const ST_TH = { approved: 'อนุมัติ', rejected: 'ปฏิเสธ' };
const AMT_MAX = 100_000;
// ยอดเงิน OT ที่หัวหน้า/ผู้ดูแลกำหนดเองได้: จำนวนเต็มบาท 0–100,000 · คืน null ถ้าไม่ถูกต้อง
const parseAmount = (v: unknown): number | null => { const n = Number(v); return v !== '' && v !== null && Number.isInteger(n) && n >= 0 && n <= AMT_MAX ? n : null; };
const given = (v: unknown) => v !== undefined && v !== null && v !== '';
/* อัตรา OT ต่อครั้ง: ผู้ดูแลตั้งได้ (ตาราง ot_settings · migration 036) · ไม่มี/อ่านไม่ได้ = ค่าเริ่มต้น OT_RATE */
async function otRate(): Promise<number> {
  try { const r = await pool.query('select rate::float8 as rate from ot_settings where id = 1'); const v = Number(r.rows?.[0]?.rate); return Number.isFinite(v) ? v : OT_RATE; } catch { return OT_RATE; }
}

export async function overtimeRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // POST /api/overtime/rate {rate} — ผู้ดูแลระบบเปลี่ยนอัตรา OT ต่อครั้ง (มีผลกับรายการใหม่ · รายการเดิมคงยอดเดิม)
  if (req.method === 'POST' && req.url === '/api/overtime/rate') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role !== 'admin') return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, 2_000), rate = parseAmount(b.rate);
    if (rate === null) return send(res, 400, { error: 'invalid_amount' });
    const old = await otRate();
    await inTx(async c => {
      await c.query('insert into ot_settings (id, rate, updated_by, updated_at) values (1, $1, $2, now()) on conflict (id) do update set rate = excluded.rate, updated_by = excluded.updated_by, updated_at = now()', [rate, me.id]);
      await audit(c, me, 'เปลี่ยนอัตรา OT ต่อครั้ง', `${old} → ${rate} บาท`);
    });
    return send(res, 200, { ok: true, rate });
  }
  const m = req.url.match(/^\/api\/overtime(?:\/(O[0-9a-f]{12})\/(delete|decide|amount))?(?:\?([^#]*))?$/);
  if (!m) return false;
  const isGet = req.method === 'GET' && !m[1], isPost = req.method === 'POST';
  if (!isGet && !isPost) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('overtime_logs', 'status'))) return send(res, 400, { error: 'migration_needed' });

  if (isGet) {
    const q = new URLSearchParams(m[3] ?? '');
    const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get('ym') ?? '') ? q.get('ym') : new Date().toLocaleDateString('sv').slice(0, 7);
    const who = isManager(me) ? (q.get('user') && q.get('user') !== 'all' ? q.get('user') : null) : me.id;
    const { rows } = await pool.query(`select o.id, o.user_id, o.ticket_id, to_char(o.worked_on, 'YYYY-MM-DD') as worked_on, o.amount::float8 as amount, o.note, o.status, o.source, o.created_by,
        o.decided_by, o.decided_at, o.decision_note, o.created_at, t.subject
      from overtime_logs o left join tickets t on t.id = o.ticket_id
      where to_char(o.worked_on, 'YYYY-MM') = $1 and ($2::text is null or o.user_id = $2) order by o.worked_on desc, o.created_at desc`, [ym, who]);
    return send(res, 200, { ym, rate: await otRate(), items: rows.map(r => ({ id: r.id, user: r.user_id, ticketId: r.ticket_id, subject: r.subject ?? null, date: r.worked_on, amount: r.amount, note: r.note ?? '',
      status: r.status, source: r.source, createdBy: r.created_by, decidedBy: r.decided_by, decidedAt: r.decided_at, decisionNote: r.decision_note ?? '', at: r.created_at })) });
  }

  if (!m[1]) {   // ช่างยื่นขอ หรือ หัวหน้า/ผู้ดูแลมอบหมายให้ช่าง
    const b = await readJson(req, 20_000), manager = isManager(me);
    if (!manager && me.role !== 'technician') return send(res, 403, { error: 'forbidden' });
    const date = String(b.date ?? ''), note = String(b.note ?? '').trim().slice(0, 300), tid = b.ticketId ? String(b.ticketId) : null;
    if (!YMD.test(date) || Number.isNaN(Date.parse(date))) return send(res, 400, { error: 'invalid_date' });
    const age = (Date.now() - Date.parse(`${date}T00:00:00+07:00`)) / 86400000;
    if (manager ? (age > 60 || age < -60) : (age > 60 || age < -1)) return send(res, 400, { error: 'invalid_date' });   // ช่างขอย้อนหลังได้ไม่เกิน 60 วัน ล่วงหน้าไม่ได้ · หัวหน้ามอบหมายล่วงหน้าได้ 60 วัน
    let target = me;
    if (manager) {
      const { rows: [t] } = await pool.query("select id, name, role, team from users where id = $1 and role = 'technician' and not removed", [String(b.user ?? '')]);
      if (!t) return send(res, 400, { error: 'invalid_assignee' });
      if (!canAssignTech(me, t)) return send(res, 403, { error: 'forbidden' });
      if (!note) return send(res, 400, { error: 'invalid_text' });   // มอบหมายต้องบอกเหตุผล เช่น เข้าออฟฟิศวันหยุด
      target = t;
    }
    const amount = manager && given(b.amount) ? parseAmount(b.amount) : await otRate();   // หัวหน้า/ผู้ดูแลกำหนดยอดเองได้ตอนมอบหมาย · ช่างขอเอง = ยอดมาตรฐาน
    if (amount === null) return send(res, 400, { error: 'invalid_amount' });
    if (tid && !(await visibleTicket(target, tid))) return send(res, 400, { error: 'invalid_ticket' });
    const { rows: dup } = await pool.query("select 1 from overtime_logs where user_id = $1 and worked_on = $2 and coalesce(ticket_id, '') = coalesce($3::text, '') and status <> 'rejected'", [target.id, date, tid]);
    if (dup.length) return send(res, 409, { error: 'duplicate' });
    const id = `O${randomBytes(6).toString('hex')}`, status = manager ? 'approved' : 'pending', source = manager ? 'assigned' : 'request';
    await inTx(async c => {
      await c.query(`insert into overtime_logs (id, user_id, ticket_id, worked_on, amount, note, status, source, created_by, decided_by, decided_at)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, ${manager ? 'now()' : 'null'})`, [id, target.id, tid, date, amount, note || null, status, source, me.id, manager ? me.id : null]);
      await audit(c, me, manager ? 'มอบหมาย OT' : 'ขอ OT', `${id} · ${amount} บาท · ${date}${manager ? ' · ให้ ' + target.name : ''}${tid ? ' · ' + tid : ''}${note ? ' · ' + note : ''}`);
      if (manager) await notify(c, [target.id], 'ได้รับมอบหมาย OT', `${date} · ${amount.toLocaleString('en-US')} บาท${note ? ' · ' + note : ''}`);
      else await notify(c, (await dispatchers(c)).filter(x => x !== me.id), 'มีคำขอ OT รออนุมัติ', `${me.name} · ${date} · ${amount.toLocaleString('en-US')} บาท${note ? ' · ' + note : ''}`);
    });
    return send(res, 200, { id, amount: amount, status });
  }

  const { rows: [x] } = await pool.query(`select o.id, o.user_id, o.status, o.source, o.created_by, o.worked_on::text as worked_on, o.amount::float8 as amount, o.created_at, u.team as team
    from overtime_logs o join users u on u.id = o.user_id where o.id = $1`, [m[1]]);
  if (!x) return send(res, 404, { error: 'not_found' });

  if (m[2] === 'amount') {   // แก้ยอดเงินของรายการ (หัวหน้าเฉพาะช่างในทีมตัวเอง · ผู้ดูแลทุกทีม)
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, 20_000), amt = parseAmount(b.amount);
    if (amt === null) return send(res, 400, { error: 'invalid_amount' });
    if (x.status === 'rejected') return send(res, 409, { error: 'invalid_state' });
    if (!canAssignTech(me, { team: x.team })) return send(res, 403, { error: 'forbidden' });
    if (amt !== x.amount) await inTx(async c => {
      await c.query('update overtime_logs set amount = $2 where id = $1', [x.id, amt]);
      await audit(c, me, 'แก้ยอด OT', `${x.id} · ${x.amount} → ${amt} บาท · ${x.worked_on}`);
      if (x.status === 'approved') await notify(c, [x.user_id], 'ยอด OT ถูกปรับ', `${x.worked_on} · ${x.amount.toLocaleString('en-US')} → ${amt.toLocaleString('en-US')} บาท`);
    });
    return send(res, 200, { ok: true, amount: amt });
  }

  if (m[2] === 'decide') {
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, 20_000), status = String(b.status ?? ''), note = String(b.note ?? '').trim().slice(0, 300);
    if (!ST_TH[status]) return send(res, 400, { error: 'invalid_status' });
    if (status === 'rejected' && !note) return send(res, 400, { error: 'invalid_text' });
    if (x.status !== 'pending') return send(res, 409, { error: 'invalid_state' });
    if (!canAssignTech(me, { team: x.team })) return send(res, 403, { error: 'forbidden' });   // หัวหน้าอนุมัติได้เฉพาะช่างในทีมตัวเอง
    const fixed = status === 'approved' && given(b.amount) ? parseAmount(b.amount) : null;   // อนุมัติพร้อมปรับยอดได้
    if (status === 'approved' && given(b.amount) && fixed === null) return send(res, 400, { error: 'invalid_amount' });
    const amt = fixed ?? x.amount;
    await inTx(async c => {
      await c.query('update overtime_logs set status = $2, decided_by = $3, decided_at = now(), decision_note = $4, amount = $5 where id = $1', [x.id, status, me.id, note || null, amt]);
      await audit(c, me, `${ST_TH[status]} OT`, `${x.id} · ${amt} บาท${amt !== x.amount ? ` (ขอ ${x.amount})` : ''} · ${x.worked_on}${note ? ' · ' + note : ''}`);
      await notify(c, [x.user_id], status === 'approved' ? 'OT ได้รับอนุมัติ' : 'OT ไม่ผ่าน', `${x.worked_on} · ${amt.toLocaleString('en-US')} บาท${note ? ' · ' + note : ''}`);
    });
    return send(res, 200, { ok: true });
  }

  const fresh = Date.now() - new Date(x.created_at).getTime() < 24 * 3600000;
  const own = x.user_id === me.id && x.status === 'pending', creator = isManager(me) && x.created_by === me.id && fresh;
  if (!(me.role === 'admin' || own || creator)) return send(res, 403, { error: 'forbidden' });
  await inTx(async c => {
    await c.query('delete from overtime_logs where id = $1', [x.id]);
    await audit(c, me, 'ลบ OT', `${x.id} · ${x.amount} บาท · ${x.worked_on}${x.user_id !== me.id ? ' · ของ ' + x.user_id : ''}`);
    if (x.user_id !== me.id) await notify(c, [x.user_id], 'OT ถูกยกเลิก', `${x.worked_on} · ${x.amount.toLocaleString('en-US')} บาท`);
  });
  return send(res, 200, { ok: true });
}
