import type http from 'node:http';
import { canAssignTech, isManager, isStaff } from '../../common/rules.ts';
import { audit, inTx, pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { notify } from '../notification/notification.service.ts';

/* รายงานยอดเงินช่างที่เซ็นแล้ว (migration 044): ช่างเลือกช่วงวันที่ → เซ็น → ส่งให้หัวหน้าทีม → หัวหน้าทีมเปิดในแอปแล้วเซ็นอนุมัติ → ลายเซ็นทั้งสองอยู่ใน PDF
   GET  /api/pay-reports            รายการ (ช่าง: ของตัวเอง · หัวหน้าทีม/ผู้ดูแล: ทั้งหมด) ไม่มีตัวลายเซ็น
   GET  /api/pay-reports/:id        พร้อมลายเซ็น
   POST /api/pay-reports            {from, to, total, sig} ช่างเซ็นรายงานของตัวเอง (เซ็นช่วงเดิมซ้ำ = แทนของเดิม และล้างลายเซ็นหัวหน้า)
   POST /api/pay-reports/:id/sign   {sig} หัวหน้าทีม (ช่างในทีม) / ผู้ดูแล เซ็นอนุมัติ
   POST /api/pay-reports/:id/mailed บันทึกว่าส่งอีเมลแล้ว · /:id/delete ลบ (ช่างเจ้าของก่อนหัวหน้าเซ็น · ผู้ดูแลได้ทุกฉบับ)
   POST /api/work-excl              {ticketId, user, on} ผู้ดูแลเอางานที่เสร็จแล้วออกจากประวัติ/ยอดเงินของช่างคนนั้น (on:false = คืนกลับ) */
const YMD = /^\d{4}-\d\d-\d\d$/;
const SIG = /^data:image\/png;base64,[A-Za-z0-9+/=]{100,400000}$/;
const cols = "id::text as id, user_id as user, to_char(day_from, 'YYYY-MM-DD') as from, to_char(day_to, 'YYYY-MM-DD') as to, total, tech_at as \"techAt\", lead_id as \"leadId\", lead_at as \"leadAt\", mailed_at as \"mailedAt\"";

export async function payReportRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (req.method === 'POST' && req.url === '/api/work-excl') return workExcl(req, res);
  const m = req.url.match(/^\/api\/pay-reports(?:\/(\d{1,18})(?:\/(sign|mailed|delete))?)?$/);
  if (!m || (req.method !== 'GET' && req.method !== 'POST')) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('pay_reports', 'tech_sig'))) return send(res, 400, { error: 'migration_needed' });
  const [, id, act] = m;

  if (req.method === 'GET') {
    if (!id) {
      const { rows } = await pool.query(`select ${cols} from pay_reports where $1::text is null or user_id = $1 order by day_to desc, id desc limit 300`, [isManager(me) ? null : me.id]);
      return send(res, 200, { items: rows });
    }
    const { rows: [r] } = await pool.query(`select ${cols}, tech_sig as "techSig", lead_sig as "leadSig" from pay_reports where id = $1`, [id]);
    if (!r || (r.user !== me.id && !isManager(me))) return send(res, 404, { error: 'not_found' });
    return send(res, 200, r);
  }

  const b = await readJson(req, 600_000);
  if (!id) {
    if (me.role !== 'technician') return send(res, 403, { error: 'forbidden' });
    const from = String(b.from ?? ''), to = String(b.to ?? ''), total = Math.round(Number(b.total)), sig = String(b.sig ?? '');
    if (!YMD.test(from) || !YMD.test(to) || from > to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) return send(res, 400, { error: 'invalid_date' });
    if (!Number.isFinite(total) || total < 0 || total > 10_000_000) return send(res, 400, { error: 'invalid_amount' });
    if (!SIG.test(sig)) return send(res, 400, { error: 'invalid_signature' });
    const out = await inTx(async c => {
      const { rows: [r] } = await c.query(`insert into pay_reports (user_id, day_from, day_to, total, tech_sig) values ($1, $2, $3, $4, $5)
        on conflict (user_id, day_from, day_to) do update set total = excluded.total, tech_sig = excluded.tech_sig, tech_at = now(), lead_id = null, lead_sig = null, lead_at = null, mailed_at = null
        returning id::text as id`, [me.id, from, to, total, sig]);
      const { rows: leads } = await c.query("select id from users where removed = false and (role = 'admin' or (role = 'team_leader' and team is not distinct from $1))", [me.team ?? null]);
      await notify(c, leads.map(x => x.id).filter(x => x !== me.id), 'รายงานยอดเงินรอเซ็นอนุมัติ', `${me.name} · ${from} ถึง ${to} · ${total.toLocaleString('en-US')} บาท`, null, `pay:${r.id}`);
      await audit(c, me, 'เซ็นรายงานยอดเงิน', `${from} ถึง ${to} · ${total} บาท`);
      return r;
    });
    return send(res, 200, { ok: true, id: out.id });
  }

  const { rows: [r] } = await pool.query("select p.id::text as id, p.user_id, p.lead_id, to_char(p.day_from, 'YYYY-MM-DD') as day_from, to_char(p.day_to, 'YYYY-MM-DD') as day_to, p.total, u.name, u.team from pay_reports p join users u on u.id = p.user_id where p.id = $1", [id]);
  if (!r) return send(res, 404, { error: 'not_found' });
  const span = `${r.name} · ${r.day_from} ถึง ${r.day_to}`;
  if (act === 'sign') {
    if (!isManager(me) || !canAssignTech(me, { team: r.team })) return send(res, 403, { error: 'forbidden' });
    const sig = String(b.sig ?? '');
    if (!SIG.test(sig)) return send(res, 400, { error: 'invalid_signature' });
    await inTx(async c => {
      await c.query('update pay_reports set lead_id = $2, lead_sig = $3, lead_at = now() where id = $1', [id, me.id, sig]);
      await notify(c, [r.user_id], 'หัวหน้าทีมเซ็นรายงานยอดเงินแล้ว', `${r.day_from} ถึง ${r.day_to} · ${me.name}`, null, `pay:${id}`);
      await audit(c, me, 'เซ็นอนุมัติรายงานยอดเงิน', span);
    });
    return send(res, 200, { ok: true });
  }
  if (act === 'mailed') {
    if (r.user_id !== me.id && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    await pool.query('update pay_reports set mailed_at = now() where id = $1', [id]);
    await audit(pool, me, 'ส่งอีเมลรายงานยอดเงิน', span);
    return send(res, 200, { ok: true });
  }
  if (act === 'delete') {
    if (!(me.role === 'admin' || (r.user_id === me.id && !r.lead_id))) return send(res, 403, { error: 'forbidden' });
    await inTx(async c => { await c.query('delete from pay_reports where id = $1', [id]); await audit(c, me, 'ลบรายงานยอดเงินที่เซ็นแล้ว', `${span} · ยอด ${r.total ?? '?'} บาท · ของ ${r.user_id}`); });
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: 'not_found' });
}

async function workExcl(req, res) {
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (me.role !== 'admin') return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('ticket_tech_excl', 'user_id'))) return send(res, 400, { error: 'migration_needed' });
  const b = await readJson(req, 2_000), tid = String(b.ticketId ?? ''), user = String(b.user ?? ''), on = b.on !== false;
  const { rows: [t] } = await pool.query("select id, subject, status from tickets where id = $1", [tid]);
  if (!t) return send(res, 404, { error: 'not_found' });
  const { rows: [u] } = await pool.query("select name from users where id = $1 and role = 'technician'", [user]);
  if (!u) return send(res, 400, { error: 'invalid_assignee' });
  await inTx(async c => {
    if (on) await c.query('insert into ticket_tech_excl (ticket_id, user_id, by_user) values ($1, $2, $3) on conflict do nothing', [tid, user, me.id]);
    else await c.query('delete from ticket_tech_excl where ticket_id = $1 and user_id = $2', [tid, user]);
    await audit(c, me, on ? 'เอางานออกจากประวัติ/ยอดเงินของช่าง' : 'คืนงานกลับเข้าประวัติ/ยอดเงินของช่าง', `${tid} ${t.subject} · ${u.name}`.slice(0, 300));
  });
  return send(res, 200, { ok: true });
}
