import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { pool } from '../../database/pool.ts';
import { hashToken } from '../../common/auth.ts';
import { cookie } from '../../common/http.ts';
import { toolRoutes } from './tools.routes.ts';

const USERS: Record<string, any> = {
  tech: { id: 'uT', name: 'ช่าง', role: 'technician', team: 'a', customer_id: null, approver: false },
  lead: { id: 'uL', name: 'หัวหน้า', role: 'team_leader', team: 'a', customer_id: null, approver: false },
  cust: { id: 'uC', name: 'ลูกค้า', role: 'customer', team: null, customer_id: 'C1', approver: false },
};
const tokens = Object.fromEntries(Object.keys(USERS).map(k => [hashToken(k), USERS[k]]));
const rows: Record<string, any> = {
  Taaaaaaaaaa: { id: 'Taaaaaaaaaa', scope: 'user', owner_id: 'uL', title: 'ของหัวหน้า', file_data: null },
  Tbbbbbbbbbb: { id: 'Tbbbbbbbbbb', scope: 'team', owner_id: 'uL', title: 'ส่วนกลาง', file_type: 'text/plain', file_name: 'a.txt', file_data: 'data:text/plain;base64,aGk=' },
};
const sqls: string[] = [];
function setup() {
  const handler = async (sql: string, params: any[] = []) => {
    sqls.push(sql);
    if (/from sessions s/.test(sql)) return { rows: [tokens[params[0]]].filter(Boolean) };
    if (/information_schema\.columns/.test(sql)) return { rows: [{}], rowCount: 1 };
    if (/select count\(\*\)/.test(sql)) return { rows: [{ n: 0 }] };
    if (/from tools where id/.test(sql)) return { rows: [rows[params[0]]].filter(Boolean) };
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
  const handled = await toolRoutes(req, res);
  return { handled, ...out };
}

test('เพิ่มเครื่องมือ: ลิงก์ต้องเป็น http/https · ส่วนกลางเฉพาะหัวหน้า/ผู้ดูแล · ลูกค้าใช้ไม่ได้', async () => {
  setup();
  assert.equal((await call('tech', 'POST', '/api/tools', { title: 'x', url: 'javascript:alert(1)' })).body.error, 'invalid_url');
  assert.equal((await call('tech', 'POST', '/api/tools', { title: '', url: 'https://a.com' })).body.error, 'invalid_name');
  assert.equal((await call('tech', 'POST', '/api/tools', { title: 'x', url: 'https://a.com', scope: 'team' })).code, 403);
  assert.equal((await call('tech', 'POST', '/api/tools', { title: 'x', url: 'https://a.com' })).code, 200);
  assert.equal((await call('lead', 'POST', '/api/tools', { title: 'x', url: 'https://a.com', scope: 'team' })).code, 200);
  assert.equal((await call('cust', 'POST', '/api/tools', { title: 'x', url: 'https://a.com' })).code, 403);
  assert.equal((await call('x', 'GET', '/api/tools')).code, 401);
  mock.restoreAll();
});

test('ไฟล์: ใหญ่เกิน 50 MB ไม่ผ่าน · ไฟล์ปกติบันทึกได้', async () => {
  setup();
  const big = 'data:application/pdf;base64,' + Buffer.alloc(50 * 1024 * 1024 + 10, 1).toString('base64');
  assert.equal((await call('tech', 'POST', '/api/tools', { title: 'f', file: { name: 'a.pdf', data: big } })).body.error, 'file_too_large');
  assert.equal((await call('tech', 'POST', '/api/tools', { title: 'f', file: { name: 'a.pdf', data: 'not-a-data-url' } })).body.error, 'invalid_file');
  assert.equal((await call('tech', 'POST', '/api/tools', { title: 'f', file: { name: 'a.txt', data: 'data:text/plain;base64,aGk=' } })).code, 200);
  mock.restoreAll();
});

test('ลบ/ดาวน์โหลด: ของส่วนตัวคนอื่นเห็นไม่ได้ · ส่วนกลางลบได้เฉพาะหัวหน้า/ผู้ดูแล', async () => {
  setup();
  assert.equal((await call('tech', 'POST', '/api/tools/Taaaaaaaaaa/delete', {})).code, 404);
  assert.equal((await call('tech', 'POST', '/api/tools/Tbbbbbbbbbb/delete', {})).code, 403);
  assert.equal((await call('lead', 'POST', '/api/tools/Tbbbbbbbbbb/delete', {})).code, 200);
  assert.equal((await call('lead', 'POST', '/api/tools/Taaaaaaaaaa/delete', {})).code, 200);
  assert.equal((await call('tech', 'GET', '/api/tools/Tbbbbbbbbbb/file')).code, 200);
  assert.equal((await call('tech', 'GET', '/api/tools/Taaaaaaaaaa/file')).code, 404);
  mock.restoreAll();
});
