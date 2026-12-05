import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { pool } from '../../database/pool.ts';
import { hashToken } from '../../common/auth.ts';
import { cookie } from '../../common/http.ts';
import { assetRoutes } from './asset.routes.ts';
import { goodSpec, cleanModel, prepareScan } from './asset.scan.ts';

const USERS: Record<string, any> = {
  admin: { id: 'uA', name: 'แอดมิน', role: 'admin', team: null, customer_id: null, approver: false },
  cust: { id: 'uC', name: 'ลูกค้า', role: 'customer', team: null, customer_id: 'C1', approver: false },
};
const tokens = Object.fromEntries(Object.keys(USERS).map(k => [hashToken(k), USERS[k]]));
const qr = (over: any = {}) => ({ v: 1, kind: 'laptop', specs: { model: 'To be filled by O.E.M. ThinkPad T14', hostname: 'PC-01', serial: 'SN123', mac: 'AA:BB:CC:00:11:22', ram: '16 GB', ramGB: 16, ...over } });

let notes: any[][] = [], scans: Map<string, any>, assets: any[], inserts: any[][], updates: any[][], customerExists: boolean;
function setup(existing: any[] = []) {
  notes = []; scans = new Map(); assets = existing; inserts = []; updates = []; customerExists = true;
  const handler = async (sql: string, params: any[] = []) => {
    if (/from sessions s/.test(sql)) return { rows: [tokens[params[0]]].filter(Boolean) };
    if (/information_schema\.columns/.test(sql)) return { rows: [{}], rowCount: 1 };
    if (/role in \('team_leader', 'admin'\)/.test(sql)) return { rows: [{ id: 'uL' }] };
    if (/id = any\(\$1\) and removed = false/.test(sql)) return { rows: [{ id: 'uL', line: null }] };
    if (/^insert into notifications/.test(sql)) { notes.push(params); return { rows: [], rowCount: 1 }; }
    if (/from customers where id/.test(sql)) return { rows: customerExists ? [{ name: 'บริษัท ก' }] : [], rowCount: customerExists ? 1 : 0 };
    if (/from asset_scans where scan_id/.test(sql)) { const s = scans.get(params[0]); return { rows: s ? [s] : [] }; }
    if (/lower\(btrim\(serial\)\)/.test(sql)) return { rows: assets.filter(a => a.serial.toLowerCase() === params[1]).slice(0, 1) };
    if (/specs->>'hostname'/.test(sql)) return { rows: assets.filter(a => a.hostname === params[1]).slice(0, 1) };
    if (/regexp_replace/.test(sql)) return { rows: assets.filter(a => a.mac === params[1]).slice(0, 1) };
    if (/from sites where customer_id/.test(sql)) return { rows: [{ id: 'S1' }] };
    if (/^update assets set specs/.test(sql)) { updates.push(params); return { rows: [], rowCount: 1 }; }
    if (/^insert into assets/.test(sql)) { inserts.push(params); return { rows: [], rowCount: 1 }; }
    if (/^insert into asset_scans/.test(sql)) { scans.set(params[0], { asset_id: params[1], created: params[2] }); return { rows: [], rowCount: 1 }; }
    return { rows: [], rowCount: 1 };
  };
  mock.method(pool, 'query', handler);
  mock.method(pool, 'connect', async () => ({ query: handler, release() {} }));
}
async function call(as: string, body: any, key?: string, method = 'POST', url = '/api/assets/scan') {
  const req: any = Readable.from(method === 'POST' ? [JSON.stringify(body)] : []);
  req.method = method; req.url = url; req.headers = key !== undefined ? { 'x-scan-key': key } : { cookie: cookie(as, 100).split(';')[0] }; req.socket = { remoteAddress: '10.0.0.9' };
  const out: any = { code: 0, body: null };
  const res: any = { writeHead(c: number) { out.code = c; }, end(b: any) { try { out.body = JSON.parse(b); } catch { out.body = b; } }, setHeader() {} };
  const handled = await assetRoutes(req, res);
  return { handled, ...out };
}
const body = (over: any = {}) => ({ scanId: 'inst:1', customer: 'C1', source: 'guru-monitor', qr: qr(), spec: { user: 'somchai' }, ...over });

test('กรองค่า BIOS ขยะ และตัดข้อความ O.E.M. ออกจากชื่อรุ่น', () => {
  assert.equal(goodSpec('To be filled by O.E.M.'), '');
  assert.equal(goodSpec('Default string'), '');
  assert.equal(goodSpec('0'), '');
  assert.equal(goodSpec(' SN 1 '), 'SN 1');
  assert.equal(cleanModel('To be filled by O.E.M. ThinkPad T14'), 'ThinkPad T14');
  const p: any = prepareScan(qr({ serial: 'System Serial Number' }), { board: { serial: 'BOARD9' } });
  assert.equal(p.serial, 'BOARD9');
  assert.equal(prepareScan(qr({ model: 'HP ProOne 440' }), {})?.kind, 'computer');   // All-in-One ไม่ใช่โน้ตบุ๊ก
  assert.equal(prepareScan({ v: 1 }, {}), null);
});

test('สแกน: 401 ไม่ล็อกอิน · 403 ลูกค้า · 422 ไม่รู้จักบริษัท/ข้อมูลไม่ครบ', async () => {
  setup();
  assert.equal((await call('x', body())).code, 401);
  assert.equal((await call('cust', body())).code, 403);
  assert.equal((await call('admin', body({ scanId: '' }))).code, 422);
  assert.equal((await call('admin', body({ qr: { v: 1 } }))).body.error, 'qr.specs is missing');
  customerExists = false;
  const r = await call('admin', body());
  assert.equal(r.code, 422); assert.equal(r.body.error, 'unknown customer');
  assert.equal(inserts.length, 0);
  mock.restoreAll();
});

test('สแกน: ไม่เจอเครื่อง = สร้างใหม่ · ส่ง scanId ซ้ำ = assetId เดิม ไม่สร้างซ้ำ', async () => {
  setup();
  const a = await call('admin', body());
  assert.equal(a.code, 200); assert.equal(a.body.created, true); assert.match(a.body.assetId, /^A[0-9a-f]{8}$/);
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0][2], 'laptop'); assert.equal(inserts[0][3], 'ThinkPad T14'); assert.equal(inserts[0][4], 'SN123'); assert.equal(inserts[0][5], 'somchai'); assert.equal(inserts[0][6], 'S1');
  const b = await call('admin', body());
  assert.equal(b.code, 200); assert.equal(b.body.created, false); assert.equal(b.body.assetId, a.body.assetId);
  assert.equal(inserts.length, 1);
  mock.restoreAll();
});

test('สแกน: เจอเครื่องเดิมด้วย Serial / ชื่อเครื่อง / MAC = อัปเดตสเปค ไม่สร้างใหม่', async () => {
  setup([{ id: 'Aaaaaaaaa', serial: 'sn123', hostname: 'old', mac: 'x' }]);
  let r = await call('admin', body({ scanId: 'inst:2' }));
  assert.deepEqual([r.body.assetId, r.body.created], ['Aaaaaaaaa', false]);
  setup([{ id: 'Abbbbbbbb', serial: '', hostname: 'pc-01', mac: 'x' }]);
  r = await call('admin', body({ scanId: 'inst:3', qr: qr({ serial: 'Default string' }) }));
  assert.equal(r.body.assetId, 'Abbbbbbbb');
  assert.equal(updates[0][3], '');   // Serial ขยะไม่ถูกเติมลงเครื่อง
  setup([{ id: 'Acccccccc', serial: '', hostname: 'other', mac: 'aabbcc001122' }]);
  r = await call('admin', body({ scanId: 'inst:4', qr: qr({ serial: '', hostname: 'zzz' }) }));
  assert.equal(r.body.assetId, 'Acccccccc');
  assert.equal(inserts.length, 0);
  mock.restoreAll();
});

test('ไฟล์พกพา: ใช้คีย์ x-scan-key แทนล็อกอิน · คีย์ผิด 401 · ดูรายชื่อบริษัทได้ · มี CORS', async () => {
  process.env.SCAN_KEY = 'k'.repeat(32);
  setup();
  const heads: any[] = [];
  const raw = async (key: string, method: string, url: string) => {
    const req: any = Readable.from(method === 'POST' ? [JSON.stringify(body())] : []); req.method = method; req.url = url; req.headers = { 'x-scan-key': key }; req.socket = { remoteAddress: '10.0.0.9' };
    const out: any = {}; const res: any = { writeHead(c: number, h: any) { out.code = c; heads.push(h); }, end(b: any) { try { out.body = JSON.parse(b); } catch { out.body = b; } }, setHeader() {} };
    await assetRoutes(req, res); return out;
  };
  assert.equal((await raw('wrong', 'POST', '/api/assets/scan')).code, 401);
  const ok = await raw('k'.repeat(32), 'POST', '/api/assets/scan');
  assert.equal(ok.code, 200); assert.equal(ok.body.created, true);
  assert.equal(heads.at(-1)['access-control-allow-origin'], '*');
  assert.equal((await raw('k'.repeat(32), 'OPTIONS', '/api/assets/scan')).code, 204);
  assert.equal((await raw('k'.repeat(32), 'GET', '/api/assets/scan-customers')).code, 200);
  assert.equal((await raw('wrong', 'GET', '/api/assets/scan-customers')).code, 401);
  delete process.env.SCAN_KEY;
  assert.equal((await raw('k'.repeat(32), 'POST', '/api/assets/scan')).code, 401);   // ไม่ตั้ง SCAN_KEY = ปิด
  mock.restoreAll();
});

test('สแกน: แจ้งเตือนในแอปถึงหัวหน้า/ผู้ดูแล (ไม่แจ้งซ้ำเมื่อส่ง scanId เดิม)', async () => {
  setup();
  await call('admin', body({ scanId: 'inst:9' }));
  assert.equal(notes.length, 1); assert.equal(notes[0][1], 'uL'); assert.match(notes[0][2], /เพิ่มอุปกรณ์ใหม่/); assert.equal(notes[0][5], 'dev:C1');
  await call('admin', body({ scanId: 'inst:9' }));
  assert.equal(notes.length, 1);
  mock.restoreAll();
});
