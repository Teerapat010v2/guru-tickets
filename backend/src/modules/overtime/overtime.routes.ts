import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager, isStaff } from '../../common/rules.ts';
import { audit, inTx, pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { OT_RATE } from '../../config.ts';
import { notify, dispatchers } from '../notification/notification.service.ts';

// OT ของช่าง: ครั้งละ OT_RATE บาท · ช่างบันทึกของตัวเอง · หัวหน้าทีม/ผู้ดูแลเห็นของช่างทุกคน (รวมยอดเงิน)
// GET /api/overtime?ym=YYYY-MM[&user=รหัส] · POST /api/overtime {date, ticketId?, note?} · POST /api/overtime/:id/delete
//   ลบได้: ผู้ดูแลทุกรายการ · ช่างเจ้าของรายการภายใน 24 ชม. หลังบันทึก (กันแก้ยอดย้อนหลังหลังหัวหน้าตรวจแล้ว)
const YMD = /^\d{4}-\d\d-\d\d$/;

export async function overtimeRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.url.match(/^\/api\/overtime(?:\/(O[0-9a-f]{12})\/delete)?(?:\?([^#]*))?$/);
  if (!m) return false;
  const isGet = req.method === 'GET' && !m[1], isPost = req.method === 'POST';
  if (!isGet && !isPost) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('overtime_logs', 'id'))) return send(res, 400, { error: 'migration_needed' });

  if (isGet) {
    const q = new URLSearchParams(m[2] ?? '');
    const ym = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get('ym') ?? '') ? q.get('ym') : new Date().toLocaleDateString('sv').slice(0, 7);
    const who = isManager(me) ? (q.get('user') && q.get('user') !== 'all' ? q.get('user') : null) : me.id;
    const { rows } = await pool.query(`select o.id, o.user_id, o.ticket_id, to_char(o.worked_on, 'YYYY-MM-DD') as worked_on, o.amount::float8 as amount, o.note, o.created_at, t.subject
      from overtime_logs o left join tickets t on t.id = o.ticket_id
      where to_char(o.worked_on, 'YYYY-MM') = $1 and ($2::text is null or o.user_id = $2) order by o.worked_on desc, o.created_at desc`, [ym, who]);
    return send(res, 200, { ym, rate: OT_RATE, items: rows.map(r => ({ id: r.id, user: r.user_id, ticketId: r.ticket_id, subject: r.subject ?? null, date: r.worked_on, amount: r.amount, note: r.note ?? '', at: r.created_at })) });
  }

  if (!m[1]) {   // บันทึก OT ใหม่ (เฉพาะช่าง)
    if (me.role !== 'technician') return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, 20_000);
    const date = String(b.date ?? ''), note = String(b.note ?? '').trim().slice(0, 300), tid = b.ticketId ? String(b.ticketId) : null;
    if (!YMD.test(date) || Number.isNaN(Date.parse(date))) return send(res, 400, { error: 'invalid_date' });
    const age = (Date.now() - Date.parse(`${date}T00:00:00+07:00`)) / 86400000;
    if (age > 60 || age < -1) return send(res, 400, { error: 'invalid_date' });   // ย้อนหลังได้ไม่เกิน 60 วัน ล่วงหน้าไม่ได้
    if (tid && !(await visibleTicket(me, tid))) return send(res, 400, { error: 'invalid_ticket' });
    const { rows: dup } = await pool.query("select 1 from overtime_logs where user_id = $1 and worked_on = $2 and coalesce(ticket_id, '') = coalesce($3::text, '')", [me.id, date, tid]);
    if (dup.length) return send(res, 409, { error: 'duplicate' });
    const id = `O${randomBytes(6).toString('hex')}`;
    await inTx(async c => {
      await c.query('insert into overtime_logs (id, user_id, ticket_id, worked_on, amount, note) values ($1, $2, $3, $4, $5, $6)', [id, me.id, tid, date, OT_RATE, note || null]);
      await audit(c, me, 'บันทึก OT', `${id} · ${OT_RATE} บาท · ${date}${tid ? ' · ' + tid : ''}${note ? ' · ' + note : ''}`);
      await notify(c, (await dispatchers(c)).filter(x => x !== me.id), 'ช่างบันทึก OT', `${me.name} · ${date} · ${OT_RATE.toLocaleString('en-US')} บาท${tid ? ' · ' + tid : ''}`);
    });
    return send(res, 200, { id, amount: OT_RATE });
  }

  const { rows: [x] } = await pool.query('select id, user_id, worked_on::text as worked_on, amount::float8 as amount, created_at from overtime_logs where id = $1', [m[1]]);
  if (!x) return send(res, 404, { error: 'not_found' });
  const fresh = Date.now() - new Date(x.created_at).getTime() < 24 * 3600000;
  if (!(me.role === 'admin' || (x.user_id === me.id && fresh))) return send(res, 403, { error: 'forbidden' });
  await inTx(async c => {
    await c.query('delete from overtime_logs where id = $1', [x.id]);
    await audit(c, me, 'ลบ OT', `${x.id} · ${x.amount} บาท · ${x.worked_on}${x.user_id !== me.id ? ' · ของ ' + x.user_id : ''}`);
  });
  return send(res, 200, { ok: true });
}
