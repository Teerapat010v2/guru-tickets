import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { pool } from '../../database/pool.ts';
import { hashToken } from '../../common/auth.ts';
import { cookie } from '../../common/http.ts';
import { expenseRoutes } from './expense.routes.ts';

const USERS: Record<string, any> = {
  tech: { id: 'uT', name: 'ช่าง', role: 'technician', team: 'a', customer_id: null, approver: false },
  lead: { id: 'uL', name: 'หัวหน้า', role: 'team_leader', team: 'a', customer_id: null, approver: false },
  admin: { id: 'uA', name: 'แอดมิน', role: 'admin', team: null, customer_id: null, approver: false },
  cust: { id: 'uC', name: 'ลูกค้า', role: 'customer', team: null, customer_id: 'C1', approver: false },
};
const tokens = Object.fromEntries(Object.keys(USERS).map(k => [hashToken(k), USERS[k]]));
const JPEG = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from('ffd8ff', 'hex'), Buffer.alloc(120, 1)]).toString('base64');

let claim: any = { id: 'Xabcdefabcdef', user_id: 'uT', status: 'pending', kind: 'fuel', amount: 350 };
const sqls: string[] = [], listSql: { sql: string; params: any[] }[] = [];
function setup() {
  const handler = async (sql: string, params: any[] = []) => {
    sqls.push(sql);
    if (/from sessions s/.test(sql)) return { rows: [tokens[params[0]]].filter(Boolean) };
    if (/information_schema\.columns/.test(sql)) return { rows: [{}], rowCount: 1 };
    if (/from expense_claims where id/.test(sql)) return { rows: [claim] };
    if (/from audit_log where detail like/.test(sql)) return { rows: [{ at: '2026-11-05T10:00:00Z', actor: 'ช่าง', role: 'technician', action: 'ยื่นใบเบิกค่าน้ำมัน', detail: 'Xabcdefabcdef · 350 บาท · 2026-11-05 · ไป-กลับ · รูป 2' }] };
    if (/from expense_claims c left join tickets/.test(sql)) { listSql.push({ sql, params }); return { rows: [] }; }
    if (/role in \('team_leader', 'admin'\)/.test(sql)) return { rows: [{ id: 'uL' }, { id: 'uA' }] };
    if (/to_jsonb\(users\)->>'line_user_id'/.test(sql)) return { rows: params[0].map((id: string) => ({ id, line: null })) };
    if (/from tickets t/.test(sql)) return { rows: [{ id: 'T-2001', status: 'new', assignee_id: 'uT', customer_id: 'C1' }] };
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
  const handled = await expenseRoutes(req, res);
  return { handled, ...out };
}
const today = () => new Date().toLocaleDateString('sv');
const good = (over: any = {}) => ({ kind: 'fuel', date: today(), amount: 350, photos: [JPEG], note: 'ไป-กลับ', ...over });

test('ยื่นใบเบิก: ต้องมีรูปสลิป จำนวนเงินและวันที่ถูกต้อง · ลูกค้ายื่นไม่ได้', async () => {
  setup();
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ photos: [] }))).body.error, 'need_photo');
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ amount: 0 }))).body.error, 'invalid_amount');
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ amount: 999999 }))).body.error, 'invalid_amount');
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ date: '2020-01-01' }))).body.error, 'invalid_date');
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ date: 'x' }))).body.error, 'invalid_date');
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ photos: ['data:image/png;base64,AAAA'] }))).body.error, 'invalid_photo');
  assert.equal((await call('cust', 'POST', '/api/expenses', good())).code, 403);
  assert.equal((await call('lead', 'POST', '/api/expenses', good())).code, 403);   // หัวหน้า/แอดมินยื่นเองไม่ได้ ดูและอนุมัติเท่านั้น
  assert.equal((await call('x', 'POST', '/api/expenses', good())).code, 401);
  mock.restoreAll();
});

test('ยื่นใบเบิกสำเร็จ: บันทึกใบเบิก+รูป+ประวัติ และแจ้งหัวหน้า · ผูกงานที่เห็นได้', async () => {
  setup(); sqls.length = 0;
  const r = await call('tech', 'POST', '/api/expenses', good({ ticketId: 'T-2001' }));
  assert.equal(r.code, 200); assert.match(r.body.id, /^X[0-9a-f]{12}$/);
  assert.ok(sqls.some(q => /insert into expense_claims/.test(q)));
  assert.ok(sqls.some(q => /insert into photos/.test(q)));
  assert.ok(sqls.some(q => /insert into audit_log/.test(q)));
  assert.ok(sqls.some(q => /insert into notifications/.test(q)));
  mock.restoreAll();
});

test('อนุมัติ: ช่างทำไม่ได้ · ปฏิเสธต้องมีเหตุผล · หัวหน้าอนุมัติใบเบิกตัวเองไม่ได้ · ผู้ดูแลได้', async () => {
  setup();
  const url = '/api/expenses/Xabcdefabcdef/decide';
  assert.equal((await call('tech', 'POST', url, { status: 'approved' })).code, 403);
  assert.equal((await call('lead', 'POST', url, { status: 'rejected' })).body.error, 'invalid_text');
  assert.equal((await call('lead', 'POST', url, { status: 'bogus' })).body.error, 'invalid_status');
  assert.equal((await call('lead', 'POST', url, { status: 'approved' })).code, 200);
  claim = { ...claim, user_id: 'uL' };
  assert.equal((await call('lead', 'POST', url, { status: 'approved' })).code, 403);   // ใบเบิกของตัวเอง
  assert.equal((await call('admin', 'POST', url, { status: 'approved' })).code, 200);
  claim = { ...claim, user_id: 'uT' };
  mock.restoreAll();
});

test('ลบ: ช่างลบได้เฉพาะของตัวเองที่ยังรออนุมัติ · ผู้ดูแลลบได้ทุกใบ', async () => {
  setup();
  const url = '/api/expenses/Xabcdefabcdef/delete';
  claim = { ...claim, status: 'approved' };
  assert.equal((await call('tech', 'POST', url, {})).code, 403);
  assert.equal((await call('admin', 'POST', url, {})).code, 200);
  claim = { ...claim, status: 'pending' };
  assert.equal((await call('tech', 'POST', url, {})).code, 200);
  claim = { ...claim, user_id: 'uOther' };
  assert.equal((await call('tech', 'POST', url, {})).code, 403);
  mock.restoreAll();
});

test('เส้นทางอื่นไม่ถูกจับ', async () => {
  setup();
  assert.equal((await call('tech', 'GET', '/api/other')).handled, false);
  assert.equal((await call('tech', 'PUT', '/api/expenses')).handled, false);
  mock.restoreAll();
});

test('แนบสลิปได้สูงสุด 7 รูป (8 รูปไม่ผ่าน)', async () => {
  setup(); sqls.length = 0;
  assert.equal((await call('tech', 'POST', '/api/expenses', good({ photos: Array(8).fill(JPEG) }))).body.error, 'invalid_photo');
  const r = await call('tech', 'POST', '/api/expenses', good({ photos: Array(7).fill(JPEG) }));
  assert.equal(r.code, 200);
  assert.equal(sqls.filter(q => /insert into photos/.test(q)).length >= 1, true);
  mock.restoreAll();
});

test('ดูรายการเป็นช่วงวันที่ (สรุปรายสัปดาห์): ช่วงเกิน 93 วันหรือกลับด้านไม่ผ่าน · ช่างเห็นเฉพาะของตัวเอง', async () => {
  setup(); listSql.length = 0;
  assert.equal((await call('tech', 'GET', '/api/expenses?from=2026-11-03&to=2026-11-09')).code, 200);
  assert.match(listSql.at(-1).sql, /between \$1::date and \$3::date/);
  assert.deepEqual(listSql.at(-1).params, ['2026-11-03', 'uT', '2026-11-09']);   // ช่างถูกบังคับให้เห็นของตัวเอง
  assert.equal((await call('lead', 'GET', '/api/expenses?from=2026-11-03&to=2026-11-09')).code, 200);
  assert.equal(listSql.at(-1).params[1], null);   // หัวหน้าเห็นทั้งทีม
  assert.equal((await call('lead', 'GET', '/api/expenses?from=2026-01-01&to=2026-12-31')).body.error, 'invalid_date');
  assert.equal((await call('lead', 'GET', '/api/expenses?from=2026-11-09&to=2026-11-03')).body.error, 'invalid_date');
  mock.restoreAll();
});

test('ประวัติของใบเบิก: เจ้าของและหัวหน้าดูได้ · คนอื่นดูไม่ได้', async () => {
  setup();
  claim = { ...claim, user_id: 'uT', status: 'pending' };
  const r = await call('tech', 'GET', '/api/expenses/Xabcdefabcdef/history');
  assert.equal(r.code, 200);
  assert.equal(r.body.events[0].action, 'ยื่นใบเบิกค่าน้ำมัน');
  assert.equal(r.body.events[0].note, '2026-11-05 · ไป-กลับ · รูป 2');
  assert.equal((await call('lead', 'GET', '/api/expenses/Xabcdefabcdef/history')).code, 200);
  claim = { ...claim, user_id: 'uOther' };
  assert.equal((await call('tech', 'GET', '/api/expenses/Xabcdefabcdef/history')).code, 403);
  claim = { ...claim, user_id: 'uT' };
  mock.restoreAll();
});

test('จ่ายแล้ว: แนบสลิปโอนได้สูงสุด 3 รูป และช่างได้แจ้งเตือน · ช่างอนุมัติ/แนบเองไม่ได้', async () => {
  setup(); sqls.length = 0;
  const url = '/api/expenses/Xabcdefabcdef/decide';
  claim = { ...claim, user_id: 'uT', status: 'pending' };
  assert.equal((await call('lead', 'POST', url, { status: 'paid' })).code, 409);   // ยังไม่อนุมัติ จ่ายไม่ได้
  claim = { ...claim, status: 'approved' };
  assert.equal((await call('lead', 'POST', url, { status: 'rejected', note: 'x' })).code, 409);   // อนุมัติแล้วย้อนเป็นไม่ผ่านไม่ได้
  assert.equal((await call('tech', 'POST', url, { status: 'paid', photos: [JPEG] })).code, 403);
  assert.equal((await call('lead', 'POST', url, { status: 'paid', photos: Array(4).fill(JPEG) })).body.error, 'invalid_photo');
  const r = await call('lead', 'POST', url, { status: 'paid', photos: [JPEG, JPEG] });
  assert.equal(r.code, 200);
  assert.equal(sqls.filter(q => /insert into photos/.test(q)).length, 2);
  assert.ok(sqls.some(q => /insert into notifications/.test(q)));
  mock.restoreAll();
});
