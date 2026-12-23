import type http from 'node:http';
import { isManager } from '../../common/rules.ts';
import { pool, audit } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';

// ประวัติการกระทำทั้งระบบ (หัวหน้าทีม/ผู้ดูแลเท่านั้น) · GET /api/audit?q=คำค้น&actor=ชื่อ&role=บทบาท&from=YYYY-MM-DD&to=YYYY-MM-DD&offset=0
//   ค้นคำในชื่อการกระทำและรายละเอียด (เช่น รหัสงาน T-2001 หรือรหัสอุปกรณ์ A1b2c3d4 = ประวัติของงาน/เครื่องนั้น) · ครั้งละ 100 รายการ
const YMD = /^\d{4}-\d\d-\d\d$/;
const PAGE = 100;
// การเปิดดู/ปริ้นรายงานยอดเงิน: บันทึกลงประวัติ แต่เฉพาะผู้ดูแล (admin) เท่านั้นที่เห็น
const PAY_LOG = 'รายงานยอดเงิน';
const PAY_KINDS: Record<string, string> = { view: 'เปิดดู', print: 'ปริ้น', pdf: 'ดาวน์โหลด PDF', mail: 'ส่งอีเมล' };
// ประเภทของรายการ (คำแรกที่ตรงชนะ · ไม่ตรงเลย = other) — หน้าเว็บใช้แบ่งแท็บและคอลัมน์ "เรื่อง"
const CATS: [string, string][] = [
  ['money', 'ยอดเงิน|OT|ใบเบิก|เบี้ยเลี้ยง'],
  ['delete', '^ลบ|กู้คืน|ถังขยะ'],
  ['project', 'โปรเจกต์|ตารางงาน MA|Work log|วางแผนงาน'],
  ['ticket', '^(เปิดงาน|รับงาน|ปิดงาน|มอบหมาย|แก้ไขงาน|ร่วมทำงาน|รูปแบบงาน|งานพิเศษ|ส่งความเห็น|ออกใบรายงาน|ส่งใบรายงาน|เก็บใบรายงาน|บันทึกการแก้ไข|ลูกค้ากด|AI มอบงาน|ตอบทางแชท|ยืนยันเคส|ปฏิเสธเคส|กดส่งอีเมล|ส่งคำเชิญ|ส่งข้อความถึงช่าง|เอไอย้าย|เปลี่ยนบริษัทงาน)'],
  ['line', 'LINE|เอไอ|^AI'],
  ['user', 'เข้าสู่ระบบ|รหัสผ่าน|ผู้ใช้|สิทธิ์|สมาชิก|ข้อมูลของตัวเอง'],
  ['company', 'บริษัท|สาขา|สถานที่'],
];
const CAT_SQL = `case ${CATS.map(([k, re]) => `when action ~ '${re}' then '${k}'`).join(' ')} else 'other' end`;
const like = (s: string) => `%${s.replace(/[\\%_]/g, c => '\\' + c)}%`;

export async function auditRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (req.method === 'POST' && req.url === '/api/audit/pay') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const b = await readJson(req), uid = String(b.uid ?? '').slice(0, 64), kind = PAY_KINDS[b.kind], from = String(b.from ?? ''), to = String(b.to ?? '');
    if (!kind || !YMD.test(from) || !YMD.test(to)) return send(res, 400, { error: 'invalid_log' });
    if (me.role === 'customer' || (uid !== me.id && !isManager(me))) return send(res, 403, { error: 'forbidden' });
    const { rows: [u] } = await pool.query('select name from users where id = $1', [uid]);
    if (!u) return send(res, 404, { error: 'not_found' });
    const th = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('th-TH', { timeZone: 'UTC' });
    await audit(pool, me, `${PAY_LOG}: ${kind}`, `ของ ${u.name} · ช่วง ${th(from)} – ${th(to)}`);
    return send(res, 200, { ok: true });
  }
  const m = req.url.match(/^\/api\/audit(?:\?([^#]*))?$/);
  if (!m || req.method !== 'GET') return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
  const q = new URLSearchParams(m[1] ?? '');
  const text = (q.get('q') ?? '').trim().slice(0, 80), actor = (q.get('actor') ?? '').trim().slice(0, 100), role = (q.get('role') ?? '').trim().slice(0, 20);
  const from = YMD.test(q.get('from') ?? '') ? q.get('from') : null, to = YMD.test(q.get('to') ?? '') ? q.get('to') : null;
  const cat = [...CATS.map(c => c[0]), 'other'].includes(q.get('cat') ?? '') ? q.get('cat') : null;
  const offset = Math.max(0, Math.min(100000, Math.floor(Number(q.get('offset'))) || 0));
  const { rows } = await pool.query(`select at, actor_name as actor, role, action, detail, ${CAT_SQL} as cat from audit_log
    where ($1::text is null or action ilike $1 escape '\\' or coalesce(detail, '') ilike $1 escape '\\')
      and ($2::text is null or actor_name = $2) and ($3::text is null or role = $3)
      and ($4::date is null or at >= $4::date) and ($5::date is null or at < $5::date + 1) and ($8 or action not like $9) and ($10::text is null or ${CAT_SQL} = $10)
    order by at desc, id desc limit $6 offset $7`, [text ? like(text) : null, actor || null, role || null, from, to, PAGE + 1, offset, me.role === 'admin', PAY_LOG + '%', cat]);
  const actors = offset ? undefined : (await pool.query('select actor_name as name, role, count(*)::int as n from audit_log where $1 or action not like $2 group by actor_name, role order by n desc limit 100', [me.role === 'admin', PAY_LOG + '%'])).rows;
  return send(res, 200, { rows: rows.slice(0, PAGE), more: rows.length > PAGE, actors });
}
