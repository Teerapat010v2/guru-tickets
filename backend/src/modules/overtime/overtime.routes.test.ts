import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { pool } from '../../database/pool.ts';
import { hashToken } from '../../common/auth.ts';
import { cookie } from '../../common/http.ts';
import { overtimeRoutes } from './overtime.routes.ts';

const USERS: Record<string, any> = {
  tech: { id: 'uT', name: 'ช่าง', role: 'technician', team: 'a', customer_id: null, approver: false },
  lead: { id: 'uL', name: 'หัวหน้า', role: 'team_leader', team: 'a', customer_id: null, approver: false },
  admin: { id: 'uA', name: 'แอดมิน', role: 'admin', team: null, customer_id: null, approver: false },
  cust: { id: 'uC', name: 'ลูกค้า', role: 'customer', team: null, customer_id: 'C1', approver: false },
};
const tokens = Object.fromEntries(Object.keys(USERS).map(k => [hashToken(k), USERS[k]]));
const TECHS: Record<string, any> = { uT: { id: 'uT', name: 'ช่าง', role: 'technician', team: 'a' }, uZ: { id: 'uZ', name: 'ช่างทีมอื่น', role: 'technician', team: 'b' } };

let existing: any = null, dup = false, rateRow: number | null = null;
const sqls: { sql: string; params: any[] }[] = [];
function setup() {
  const handler = async (sql: string, params: any[] = []) => {
    sqls.push({ sql, params });
    if (/from sessions s/.test(sql)) return { rows: [tokens[params[0]]].filter(Boolean) };
    if (/information_schema\.columns/.test(sql)) return { rows: [{}], rowCount: 1 };
    if (/select 1 from overtime_logs/.test(sql)) return { rows: dup ? [{}] : [] };
    if (/role = 'technician' and not removed/.test(sql)) return { rows: [TECHS[params[0]]].filter(Boolean) };
    if (/from overtime_logs o join users u/.test(sql)) return { rows: existing ? [existing] : [] };
    if (/from overtime_logs o left join tickets/.test(sql)) return { rows: [] };
    if (/role in \('team_leader', 'admin'\)/.test(sql)) return { rows: [{ id: 'uL' }, { id: 'uA' }] };
    if (/from ot_settings/.test(sql)) return { rows: rateRow === null ? [] : [{ rate: rateRow }] };
    if (/to_jsonb\(users\)->>'line_user_id'/.test(sql)) return { rows: params[0].map((id: string) => ({ id, line: null })) };
    return { rows: [], rowCount: 1 };
  };
  mock.method(pool, 'query', handler);
  mock.method(pool, 'connect', async () => ({ query: handler, release() {} }));
}
async function call(as: string, method: string, url: string, body?: any) {
  const req: any = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
  req.method = method; req.url = url; req.headers = { cookie: cookie(as, 100).split(';')[0] };
  const out: any = { code: 0, body: null };
  const res: any = { writeHead(c: number) { out.code = c; }, end(b: any) { try { out.body = JSON.parse(b); } catch { out.body = b; } }, setHeader() {} };
  const handled = await overtimeRoutes(req, res);
  return { handled, ...out };
}
const today = () => new Date().toLocaleDateString('sv');
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString('sv');
const insert = () => sqls.find(s => /insert into overtime_logs/.test(s.sql));

test('ช่างขอ OT: รออนุมัติ · ยอด 400 ตายตัวจาก server · วันที่/ซ้ำ/สิทธิ์', async () => {
  setup(); dup = false; sqls.length = 0;
  assert.equal((await call('cust', 'POST', '/api/overtime', { date: today() })).code, 403);
  assert.equal((await call('x', 'POST', '/api/overtime', { date: today() })).code, 401);
  assert.equal((await call('tech', 'POST', '/api/overtime', { date: '2020-01-01' })).body.error, 'invalid_date');
  assert.equal((await call('tech', 'POST', '/api/overtime', { date: inDays(3) })).body.error, 'invalid_date');   // ช่างขอล่วงหน้าไม่ได้
  const r = await call('tech', 'POST', '/api/overtime', { date: today(), amount: 99999, note: 'ซ่อมหลังเลิกงาน' });
  assert.equal(r.code, 200); assert.equal(r.body.amount, 400); assert.equal(r.body.status, 'pending'); assert.match(r.body.id, /^O[0-9a-f]{12}$/);
  assert.equal(insert()?.params[4], 400); assert.equal(insert()?.params[6], 'pending'); assert.equal(insert()?.params[7], 'request');
  dup = true;
  assert.equal((await call('tech', 'POST', '/api/overtime', { date: today() })).code, 409);
  mock.restoreAll();
});

test('หัวหน้า/ผู้ดูแลมอบหมาย OT ให้ช่าง: อนุมัติทันที · ต้องมีเหตุผล · หัวหน้าให้ได้เฉพาะช่างในทีม', async () => {
  setup(); dup = false; sqls.length = 0;
  assert.equal((await call('lead', 'POST', '/api/overtime', { date: today(), user: 'uT' })).body.error, 'invalid_text');
  assert.equal((await call('lead', 'POST', '/api/overtime', { date: today(), user: 'nobody', note: 'x' })).body.error, 'invalid_assignee');
  assert.equal((await call('lead', 'POST', '/api/overtime', { date: today(), user: 'uZ', note: 'เข้าออฟฟิศวันหยุด' })).code, 403);   // ช่างทีมอื่น
  const r = await call('lead', 'POST', '/api/overtime', { date: inDays(5), user: 'uT', note: 'เข้าออฟฟิศวันหยุด' });   // ล่วงหน้าได้
  assert.equal(r.code, 200); assert.equal(r.body.status, 'approved');
  assert.equal(insert()?.params[1], 'uT'); assert.equal(insert()?.params[6], 'approved'); assert.equal(insert()?.params[7], 'assigned'); assert.equal(insert()?.params[8], 'uL');
  assert.equal((await call('admin', 'POST', '/api/overtime', { date: today(), user: 'uZ', note: 'งานด่วน' })).code, 200);   // ผู้ดูแลให้ได้ทุกทีม
  mock.restoreAll();
});

test('อนุมัติ/ปฏิเสธ OT: เฉพาะหัวหน้า/ผู้ดูแล · ปฏิเสธต้องมีเหตุผล · ตัดสินได้เฉพาะรออนุมัติ · หัวหน้าเฉพาะทีมตัวเอง', async () => {
  setup();
  existing = { id: 'Oabcdefabcdef', user_id: 'uT', team: 'a', status: 'pending', source: 'request', created_by: 'uT', worked_on: '2026-11-05', amount: 400, created_at: new Date().toISOString() };
  const u = '/api/overtime/Oabcdefabcdef/decide';
  assert.equal((await call('tech', 'POST', u, { status: 'approved' })).code, 403);
  assert.equal((await call('lead', 'POST', u, { status: 'rejected' })).body.error, 'invalid_text');
  assert.equal((await call('lead', 'POST', u, { status: 'x' })).body.error, 'invalid_status');
  assert.equal((await call('lead', 'POST', u, { status: 'approved' })).code, 200);
  existing.team = 'b';
  assert.equal((await call('lead', 'POST', u, { status: 'approved' })).code, 403);
  assert.equal((await call('admin', 'POST', u, { status: 'rejected', note: 'ไม่ตรงกับตารางงาน' })).code, 200);
  existing.status = 'approved';
  assert.equal((await call('admin', 'POST', u, { status: 'rejected', note: 'x' })).code, 409);
  mock.restoreAll();
});

test('ดู OT: ช่างเห็นเฉพาะของตัวเอง · หัวหน้า/แอดมินเห็นทุกคน · ลูกค้าไม่ได้', async () => {
  setup(); sqls.length = 0;
  const q = () => sqls.find(s => /from overtime_logs o left join/.test(s.sql))?.params[1];
  await call('tech', 'GET', '/api/overtime?ym=2026-11&user=uOther'); assert.equal(q(), 'uT'); sqls.length = 0;
  await call('lead', 'GET', '/api/overtime?ym=2026-11'); assert.equal(q(), null); sqls.length = 0;
  await call('admin', 'GET', '/api/overtime?ym=2026-11&user=uT'); assert.equal(q(), 'uT');
  assert.equal((await call('cust', 'GET', '/api/overtime')).code, 403);
  mock.restoreAll();
});

test('ลบ OT: ผู้ดูแลทุกใบ · ช่างเฉพาะของตัวเองที่รออนุมัติ · หัวหน้าเฉพาะที่มอบหมายเองภายใน 24 ชม.', async () => {
  setup();
  const del = (as: string) => call(as, 'POST', '/api/overtime/Oabcdefabcdef/delete', {});
  existing = { id: 'Oabcdefabcdef', user_id: 'uT', team: 'a', status: 'pending', source: 'request', created_by: 'uT', worked_on: '2026-11-05', amount: 400, created_at: new Date(Date.now() - 5 * 86400000).toISOString() };
  assert.equal((await del('tech')).code, 200);          // รออนุมัติ ลบเองได้
  assert.equal((await del('lead')).code, 403);          // ไม่ใช่ใบที่หัวหน้าสร้าง
  existing.status = 'approved';
  assert.equal((await del('tech')).code, 403);          // อนุมัติแล้วช่างลบเองไม่ได้
  assert.equal((await del('admin')).code, 200);
  existing.source = 'assigned'; existing.created_by = 'uL'; existing.created_at = new Date().toISOString();
  assert.equal((await del('lead')).code, 200);          // หัวหน้าที่มอบหมายเอง ภายใน 24 ชม.
  existing.created_at = new Date(Date.now() - 2 * 86400000).toISOString();
  assert.equal((await del('lead')).code, 403);
  existing = null;
  assert.equal((await del('admin')).code, 404);
  mock.restoreAll();
});

test('อัตรา OT: ผู้ดูแลตั้งได้ · ใช้กับรายการใหม่ · คนอื่นตั้งไม่ได้ · ค่าผิด = 400', async () => {
  setup(); dup = false; sqls.length = 0; rateRow = null;
  assert.equal((await call('tech', 'POST', '/api/overtime/rate', { rate: 500 })).code, 403);
  assert.equal((await call('lead', 'POST', '/api/overtime/rate', { rate: 500 })).code, 403);
  assert.equal((await call('admin', 'POST', '/api/overtime/rate', { rate: -5 })).body.error, 'invalid_amount');
  assert.equal((await call('admin', 'POST', '/api/overtime/rate', { rate: 12.5 })).body.error, 'invalid_amount');
  const r = await call('admin', 'POST', '/api/overtime/rate', { rate: 500 });
  assert.equal(r.code, 200); assert.equal(r.body.rate, 500);
  assert.ok(sqls.some(x => /insert into ot_settings/.test(x.sql) && x.params[0] === 500));
  rateRow = 500;
  assert.equal((await call('tech', 'GET', '/api/overtime?ym=2026-11')).body.rate, 500);
  sqls.length = 0;
  const o = await call('tech', 'POST', '/api/overtime', { date: today(), note: 'ทดสอบอัตราใหม่' });
  assert.equal(o.body.amount, 500); assert.equal(insert()?.params[4], 500);
  rateRow = null;
  assert.equal((await call('tech', 'GET', '/api/overtime?ym=2026-11')).body.rate, 400);   // ยังไม่ตั้ง = ค่าเริ่มต้น
});
