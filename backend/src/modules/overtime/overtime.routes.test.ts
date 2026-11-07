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

let existing: any = null, dup = false;
const sqls: { sql: string; params: any[] }[] = [];
function setup() {
  const handler = async (sql: string, params: any[] = []) => {
    sqls.push({ sql, params });
    if (/from sessions s/.test(sql)) return { rows: [tokens[params[0]]].filter(Boolean) };
    if (/information_schema\.columns/.test(sql)) return { rows: [{}], rowCount: 1 };
    if (/select 1 from overtime_logs/.test(sql)) return { rows: dup ? [{}] : [] };
    if (/from overtime_logs where id/.test(sql)) return { rows: existing ? [existing] : [] };
    if (/from overtime_logs o left join tickets/.test(sql)) return { rows: [] };
    if (/role in \('team_leader', 'admin'\)/.test(sql)) return { rows: [{ id: 'uL' }, { id: 'uA' }] };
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

test('บันทึก OT: เฉพาะช่าง · วันที่ต้องถูกต้อง · ซ้ำไม่ได้ · ยอด 400 ตายตัวจาก server', async () => {
  setup(); dup = false; sqls.length = 0;
  assert.equal((await call('lead', 'POST', '/api/overtime', { date: today() })).code, 403);
  assert.equal((await call('cust', 'POST', '/api/overtime', { date: today() })).code, 403);
  assert.equal((await call('x', 'POST', '/api/overtime', { date: today() })).code, 401);
  assert.equal((await call('tech', 'POST', '/api/overtime', { date: '2020-01-01' })).body.error, 'invalid_date');
  assert.equal((await call('tech', 'POST', '/api/overtime', { date: 'x' })).body.error, 'invalid_date');
  const r = await call('tech', 'POST', '/api/overtime', { date: today(), amount: 99999, note: 'ซ่อมหลังเลิกงาน' });   // amount จาก client ต้องถูกเมิน
  assert.equal(r.code, 200); assert.equal(r.body.amount, 400); assert.match(r.body.id, /^O[0-9a-f]{12}$/);
  const ins = sqls.find(s => /insert into overtime_logs/.test(s.sql));
  assert.equal(ins?.params[4], 400);
  assert.ok(sqls.some(s => /insert into audit_log/.test(s.sql)));
  dup = true;
  assert.equal((await call('tech', 'POST', '/api/overtime', { date: today() })).code, 409);
  mock.restoreAll();
});

test('ดู OT: ช่างเห็นเฉพาะของตัวเอง · หัวหน้า/แอดมินเห็นทุกคน · ลูกค้าไม่ได้', async () => {
  setup(); sqls.length = 0;
  await call('tech', 'GET', '/api/overtime?ym=2026-11&user=uOther');
  assert.equal(sqls.find(s => /from overtime_logs o left join/.test(s.sql))?.params[1], 'uT');
  sqls.length = 0;
  await call('lead', 'GET', '/api/overtime?ym=2026-11');
  assert.equal(sqls.find(s => /from overtime_logs o left join/.test(s.sql))?.params[1], null);
  sqls.length = 0;
  await call('admin', 'GET', '/api/overtime?ym=2026-11&user=uT');
  assert.equal(sqls.find(s => /from overtime_logs o left join/.test(s.sql))?.params[1], 'uT');
  assert.equal((await call('cust', 'GET', '/api/overtime')).code, 403);
  mock.restoreAll();
});

test('ลบ OT: ผู้ดูแลลบได้ทุกใบ · ช่างลบของตัวเองได้ภายใน 24 ชม. · หัวหน้าลบไม่ได้', async () => {
  setup();
  existing = { id: 'Oabcdefabcdef', user_id: 'uT', worked_on: '2026-11-05', amount: 400, created_at: new Date().toISOString() };
  assert.equal((await call('tech', 'POST', '/api/overtime/Oabcdefabcdef/delete', {})).code, 200);
  assert.equal((await call('lead', 'POST', '/api/overtime/Oabcdefabcdef/delete', {})).code, 403);
  assert.equal((await call('admin', 'POST', '/api/overtime/Oabcdefabcdef/delete', {})).code, 200);
  existing.created_at = new Date(Date.now() - 2 * 86400000).toISOString();
  assert.equal((await call('tech', 'POST', '/api/overtime/Oabcdefabcdef/delete', {})).code, 403);
  assert.equal((await call('admin', 'POST', '/api/overtime/Oabcdefabcdef/delete', {})).code, 200);
  existing = null;
  assert.equal((await call('admin', 'POST', '/api/overtime/Oabcdefabcdef/delete', {})).code, 404);
  mock.restoreAll();
});
