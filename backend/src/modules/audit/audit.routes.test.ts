import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { pool } from '../../database/pool.ts';
import { hashToken } from '../../common/auth.ts';
import { cookie } from '../../common/http.ts';
import { auditRoutes } from './audit.routes.ts';

const USERS: Record<string, any> = {
  tech: { id: 'uT', name: 'ช่าง', role: 'technician', team: 'a', customer_id: null, approver: false },
  lead: { id: 'uL', name: 'หัวหน้า', role: 'team_leader', team: 'a', customer_id: null, approver: false },
};
const tokens = Object.fromEntries(Object.keys(USERS).map(k => [hashToken(k), USERS[k]]));
const calls: { sql: string; params: any[] }[] = [];
function setup() {
  mock.method(pool, 'query', async (sql: string, params: any[] = []) => {
    if (/from sessions s/.test(sql)) return { rows: [tokens[params[0]]].filter(Boolean) };
    if (/from audit_log\s+where/.test(sql)) { calls.push({ sql, params }); return { rows: Array.from({ length: 101 }, (_, i) => ({ at: '2026-11-06', actor: 'a', role: 'technician', action: 'x' + i, detail: null })) }; }
    return { rows: [] };
  });
}
async function call(as: string, url: string) {
  const req: any = Readable.from([]); req.method = 'GET'; req.url = url; req.headers = { cookie: cookie(as, 100).split(';')[0] };
  const out: any = { code: 0, body: null };
  const res: any = { writeHead(c: number) { out.code = c; }, end(b: any) { try { out.body = JSON.parse(b); } catch { out.body = b; } }, setHeader() {} };
  return { handled: await auditRoutes(req, res), ...out };
}

test('ประวัติทั้งระบบ: เฉพาะหัวหน้าทีม/ผู้ดูแล · กรองและแบ่งหน้า', async () => {
  setup(); calls.length = 0;
  assert.equal((await call('tech', '/api/audit')).code, 403);
  assert.equal((await call('x', '/api/audit')).code, 401);
  const r = await call('lead', '/api/audit?q=100%25_x&actor=ช่าง&from=2026-11-01&to=bad&offset=100');
  assert.equal(r.code, 200); assert.equal(r.body.rows.length, 100); assert.equal(r.body.more, true);
  assert.equal(calls.at(-1).params[0], '%100\\%\\_x%');   // % และ _ ถูกหลีก ไม่ใช่ wildcard
  assert.equal(calls.at(-1).params[3], '2026-11-01'); assert.equal(calls.at(-1).params[4], null); assert.equal(calls.at(-1).params[6], 100);
  assert.equal(r.body.actors, undefined);   // หน้าถัดไปไม่ส่งรายชื่อซ้ำ
  mock.restoreAll();
});

test('รายงานยอดเงิน: บันทึกได้เฉพาะของตัวเอง/หัวหน้า · เห็นในประวัติเฉพาะผู้ดูแล', async () => {
  setup(); calls.length = 0;
  const post = async (as: string, body: unknown) => {
    const req: any = Readable.from([Buffer.from(JSON.stringify(body))]); req.method = 'POST'; req.url = '/api/audit/pay'; req.headers = { cookie: cookie(as, 100).split(';')[0], 'content-type': 'application/json' };
    let code = 0; const res: any = { writeHead(c: number) { code = c; }, end() {}, setHeader() {} };
    await auditRoutes(req, res); return code;
  };
  const d = { kind: 'print', from: '2026-12-01', to: '2026-12-23' };
  assert.equal(await post('tech', { ...d, uid: 'uL' }), 403);
  assert.equal(await post('tech', { ...d, uid: 'uT', kind: 'x' }), 400);
  await call('lead', '/api/audit?offset=100');
  assert.equal(calls.at(-1).params[7], false);   // หัวหน้าทีมไม่เห็นรายการยอดเงิน
  mock.restoreAll();
});
