import type http from 'node:http';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { isStaff } from '../../common/rules.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { notify, dispatchers } from '../notification/notification.service.ts';
import { send, readJson, clientIp } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { cleanSpecs } from './asset.specs.ts';
import { techMaCustomers } from './asset.scope.ts';

/* Guru Monitor ส่งผลสแกนสเปคเครื่องมาเอง (POST /api/assets/scan) — ใช้กติกาเดียวกับการสแกน QR ในหน้าเว็บ (registerScan / cleanScan ใน app.ts)
   scanId = กุญแจกันซ้ำ: ส่งซ้ำได้ assetId เดิม ไม่สร้างเครื่องใหม่ (ตาราง asset_scans, migration 051) */
const JUNK = /^(to be filled by o\.?e\.?m\.?|default string|system (product name|serial number|manufacturer|version)|not (specified|available|applicable)|n\/a|none|unknown|o\.?e\.?m\.?|oem|type1(productconfigid|serial)|0+|123456789\d*|x+|-+)$/i;
export const goodSpec = (v: unknown): string => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t && !JUNK.test(t) ? t : ''; };
export const cleanModel = (v: unknown): string => String(v ?? '').split(/\s+/).filter(Boolean).join(' ').replace(/(to be filled by o\.?e\.?m\.?\s*)+/gi, '').replace(/\b(default string|system product name)\b/gi, '').replace(/\s+/g, ' ').trim();
// QR เดาว่าเป็นโน้ตบุ๊กถ้ามีแบตเตอรี่ — All-in-One จึงขึ้นผิดประเภท: รุ่นที่เป็น AIO ถือเป็นคอมพิวเตอร์ตั้งโต๊ะ
const AIO = /all[\s-]*in[\s-]*one|\baio\b|imac|proone|eliteone|ideacentre\s*(aio|ad)|f0[a-z0-9]{2}\d{3}[a-z]{2,4}|aspire\s*[cz]\d|veriton\s*z|vivo\s*aio|v\d{3}\s*aio/i;
const TYPES = ['computer', 'laptop', 'printer', 'network', 'server', 'cctv', 'other'];
const macKey = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^0-9a-f]/g, '');

/** qr = ก้อนเดียวกับที่ QR เก็บ · spec = ผลสแกนเต็ม (ไม่บังคับ) */
export function prepareScan(qr: any, spec: any) {
  const raw = qr?.specs && typeof qr.specs === 'object' ? qr.specs : null;
  if (!raw) return null;
  const board = spec?.board && typeof spec.board === 'object' ? spec.board : {};
  const serial = goodSpec(raw.serial) || goodSpec(board.serial);
  const model = goodSpec(cleanModel(raw.model)) || goodSpec(board.product ? `${goodSpec(board.vendor)} ${goodSpec(board.product)}`.trim() : '') || goodSpec(raw.hostname);
  const specs = cleanSpecs({ ...raw, serial, model });
  const kind = qr.kind === 'laptop' && AIO.test(`${specs.model} ${specs.hostname}`) ? 'computer' : String(qr.kind ?? '');
  return { specs, serial, model, kind: TYPES.includes(kind) ? kind : 'computer', hostname: specs.hostname.toLowerCase().trim(), mac: macKey(specs.mac), usedBy: String(spec?.user || raw.user || '').trim().slice(0, 100) };
}

/* ไฟล์พกพา Guru-Spec-Scan ส่งเข้าเองจากเครื่องลูกค้า: ยืนยันตัวด้วยคีย์ใน header x-scan-key (SCAN_KEY ใน .env, อย่างน้อย 24 ตัว) แทนการล็อกอิน
   คีย์ทำได้แค่ 2 อย่าง: ดูรายชื่อบริษัท (id + ชื่อ) และส่งสเปคเครื่อง · เปิดให้เรียกข้ามโดเมนเพราะหน้ารายงานเปิดจากไฟล์ในเครื่อง */
const SCANNER = { id: 'uscan-portable', name: 'Guru-Spec-Scan', role: 'system' };
const sha = (s: unknown) => createHash('sha256').update(String(s)).digest();
const keyGiven = (req: http.IncomingMessage) => req.headers['x-scan-key'] !== undefined;
const keyOk = (req: http.IncomingMessage) => { const want = process.env.SCAN_KEY ?? '', got = String(req.headers['x-scan-key'] ?? ''); return want.length >= 24 && timingSafeEqual(sha(want), sha(got)); };
const fails = new Map<string, { n: number; at: number }>();   // คีย์ผิดซ้ำจาก IP เดิม = ปิดชั่วคราว 10 นาที
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-scan-key', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '600' };
const fail = (res, code: number, error: string, h = {}) => send(res, code, { error: error.slice(0, 200) }, h);

export async function scanCustomers(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (!keyGiven(req)) return fail(res, 401, 'not_signed_in', CORS);
  const ip = clientIp(req), f = fails.get(ip);
  if (f && f.n >= 10 && Date.now() - f.at < 600000) return fail(res, 429, 'too many attempts', CORS);
  if (!keyOk(req)) { fails.set(ip, { n: (f && Date.now() - f.at < 600000 ? f.n : 0) + 1, at: Date.now() }); return fail(res, 401, 'bad_key', CORS); }
  fails.delete(ip);
  const { rows } = await pool.query("select id, name from customers where to_jsonb(customers)->>'deleted_at' is null order by name");
  return send(res, 200, { customers: rows }, CORS);
}

export async function handleScan(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  let me: any, h = {};
  if (keyGiven(req)) {
    h = CORS;
    const ip = clientIp(req), f = fails.get(ip);
    if (f && f.n >= 10 && Date.now() - f.at < 600000) return fail(res, 429, 'too many attempts', h);
    if (!keyOk(req)) { fails.set(ip, { n: (f && Date.now() - f.at < 600000 ? f.n : 0) + 1, at: Date.now() }); return fail(res, 401, 'bad_key', h); }
    fails.delete(ip); me = SCANNER;
  } else {
    me = await currentUser(req);
    if (!me) return fail(res, 401, 'not_signed_in');
    if (!isStaff(me)) return fail(res, 403, 'forbidden');
  }
  const b = await readJson(req, 1_000_000);
  const scanId = typeof b.scanId === 'string' ? b.scanId.trim() : '', customerId = typeof b.customer === 'string' ? b.customer.trim() : '';
  if (!scanId || scanId.length > 120) return fail(res, 422, 'invalid scanId', h);
  if (!customerId || customerId.length > 40) return fail(res, 422, 'unknown customer', h);
  const cust = (await pool.query("select name from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is null", [customerId])).rows[0];
  if (!cust) return fail(res, 422, 'unknown customer', h);
  // ช่างจัดการอุปกรณ์ได้เฉพาะบริษัทที่ตัวเองรับผิดชอบงาน MA (เหมือนการเพิ่มอุปกรณ์ในหน้าเว็บ)
  if (me.role === 'technician' && !(await techMaCustomers(pool, me.id)).includes(customerId)) return fail(res, 403, 'forbidden', h);
  const p = prepareScan(b.qr, b.spec);
  if (!p) return fail(res, 422, 'qr.specs is missing', h);
  const out = await inTx(async c => {
    await c.query('select pg_advisory_xact_lock(hashtext($1))', ['asset_scan:' + scanId]);   // ส่งซ้ำพร้อมกัน = ทำทีละครั้ง
    const { rows: [seen] } = await c.query('select asset_id from asset_scans where scan_id = $1', [scanId]);
    if (seen) return { ok: true, assetId: seen.asset_id, created: false, dup: true };
    // หาเครื่องของบริษัทนี้: Serial จริง → ชื่อเครื่อง → MAC
    const find = async (sql: string, v: string) => v ? (await c.query(sql, [customerId, v])).rows[0] : undefined;
    const base = 'select id from assets where customer_id = $1 and removed = false and ';
    const found = await find(base + "lower(btrim(serial)) = $2 order by created_at limit 1", p.serial.toLowerCase())
      ?? await find(base + "lower(btrim(specs->>'hostname')) = $2 order by created_at limit 1", p.hostname)
      ?? await find(base + "regexp_replace(lower(coalesce(specs->>'mac', '')), '[^0-9a-f]', '', 'g') = $2 order by created_at limit 1", p.mac);
    let assetId: string, created: boolean;
    if (found) {
      assetId = found.id; created = false;
      // สเปคอัปเดตทับ · สิ่งที่คนพิมพ์เอง (ผู้ใช้งาน Serial) เติมเฉพาะที่ยังว่าง · หมายเหตุและสถานะไม่แตะ
      await c.query("update assets set specs = $2::jsonb, specs_at = now(), used_by = case when used_by = '' then $3 else used_by end, serial = case when serial = '' then $4 else serial end where id = $1",
        [assetId, JSON.stringify(p.specs), p.usedBy, p.serial]);
    } else {
      assetId = `A${randomBytes(4).toString('hex')}`; created = true;
      const sites = (await c.query('select id from sites where customer_id = $1 limit 2', [customerId])).rows;   // มีสถานที่เดียว = ใส่ให้เลย (เหมือนฟอร์มเพิ่มอุปกรณ์)
      await c.query("insert into assets (id, customer_id, type, name, serial, used_by, status, note, site_id, collect_key, specs, specs_at) values ($1, $2, $3, $4, $5, $6, 'active', '', $7, $8, $9::jsonb, now())",
        [assetId, customerId, p.kind, (p.model || 'ไม่ทราบรุ่น').slice(0, 100), p.serial, p.usedBy, sites.length === 1 ? sites[0].id : null, randomBytes(16).toString('hex'), JSON.stringify(p.specs)]);
    }
    await c.query('insert into asset_scans (scan_id, asset_id, created) values ($1, $2, $3)', [scanId, assetId, created]);
    await c.query("delete from asset_scans where at < now() - interval '90 days'");   // เก็บกันซ้ำไว้ 90 วัน (ขั้นต่ำที่ขอ 30 วัน)
    await audit(c, me, created ? 'เพิ่มอุปกรณ์' : 'อัปเดตสเปคอุปกรณ์', `${(p.model || p.hostname || assetId).slice(0, 80)} (${customerId}) · ${assetId} · จาก Guru Monitor scan ${scanId.slice(0, 60)}`);
    return { ok: true, assetId, created };
  });
  const { dup, ...reply } = out as any;
  if (!dup) {   // แจ้งหัวหน้าทีม/ผู้ดูแลในแอปว่ามีอุปกรณ์ถูกเพิ่ม/อัปเดตจากการสแกน (ส่งซ้ำ = ไม่แจ้งซ้ำ) · แจ้งไม่สำเร็จไม่ทำให้การบันทึกล้ม
    try { await notify(pool, (await dispatchers(pool)).filter(id => id !== me.id), reply.created ? 'เพิ่มอุปกรณ์ใหม่จากการสแกน' : 'อัปเดตอุปกรณ์แล้ว', `${p.model || p.hostname || reply.assetId} · ${cust.name ?? customerId}`, null, `dev:${customerId}`); } catch (err) { console.error('scan notify:', err.message); }
  }
  return send(res, 200, reply, h);
}

export const scanPreflight = (res: http.ServerResponse) => { res.writeHead(204, CORS); res.end(); return true; };
