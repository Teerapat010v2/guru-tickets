import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isStaff } from '../../common/rules.ts';
import { pool, audit } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { cleanSpecs } from './asset.specs.ts';
import { techMaCustomers } from './asset.scope.ts';
import { handleScan, scanCustomers, scanPreflight } from './asset.scan.ts';

export async function assetRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // เครื่องตรวจสเปคส่งข้อมูลด้วยคีย์ของอุปกรณ์ (ไม่ต้องเข้าสู่ระบบ) — คีย์ 16 ไบต์เดาไม่ได้ และรับเฉพาะฟิลด์ที่กำหนด
  if (req.method === 'POST' && req.url === '/api/assets/collect') {
    const b = await readJson(req), s = b.specs && typeof b.specs === 'object' ? b.specs : {}, key = String(b.key ?? '');
    if (!/^[0-9a-f]{32}$/.test(key)) return send(res, 400, { error: 'invalid_key' });
    const specs = cleanSpecs(s);
    const r = await pool.query('update assets set specs = $2::jsonb, specs_at = now() where collect_key = $1 returning id, name', [key, JSON.stringify(specs)]);
    if (!r.rowCount) return send(res, 404, { error: 'not_found' });
    const who = await currentUser(req);   // ช่างสแกน QR ในหน้าเว็บ = มีชื่อผู้ทำ · เครื่องตรวจส่งเอง = ไม่มี
    await audit(pool, who ?? { name: 'เครื่องตรวจสเปค', role: 'system' }, 'อัปเดตสเปคอุปกรณ์', `${r.rows[0].name} · ${r.rows[0].id}`);
    return send(res, 200, { ok: true });
  }
  if (req.method === 'OPTIONS' && (req.url === '/api/assets/scan' || req.url === '/api/assets/scan-customers')) return scanPreflight(res);
  if (req.method === 'GET' && req.url === '/api/assets/scan-customers') return scanCustomers(req, res);
  if (req.method === 'POST' && req.url === '/api/assets/scan') return handleScan(req, res);   // Guru Monitor ส่งผลสแกนมาเอง (ต้องเข้าสู่ระบบ)
  // อินเวนเทอรี่อุปกรณ์ของบริษัทลูกค้า: POST /api/assets = เพิ่ม · /api/assets/:id = แก้ไข/ลบ (ทีมงานทุกบทบาทจัดการได้)
  const assetUrl = req.method === 'POST' && (req.url === '/api/assets' ? [] : req.url.match(/^\/api\/assets\/(A[0-9a-f]{8})$/));
  if (assetUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req), id = assetUrl[1] ?? null, clip = (v, n) => String(v ?? '').trim().slice(0, n);
    const type = String(b.type ?? ''), status = String(b.status ?? 'active'), name = clip(b.name, 100), customerId = String(b.customerId ?? '');
    // ช่างเพิ่ม/แก้อุปกรณ์ได้เฉพาะบริษัทที่ตัวเองรับผิดชอบงาน MA
    if (me.role === 'technician' && !(await techMaCustomers(pool, me.id)).includes(customerId)) return send(res, 403, { error: 'forbidden' });
    if (!['computer', 'laptop', 'printer', 'network', 'server', 'cctv', 'other'].includes(type)) return send(res, 400, { error: 'invalid_category' });
    if (!['active', 'repair', 'retired'].includes(status)) return send(res, 400, { error: 'invalid_status' });
    if (!name) return send(res, 400, { error: 'invalid_name' });
    const siteId = b.siteId ? String(b.siteId) : null;
    if (siteId && !(await pool.query('select 1 from sites where id = $1 and customer_id = $2', [siteId, customerId])).rowCount) return send(res, 400, { error: 'invalid_site' });
    const vals = [type, name, clip(b.serial, 60), clip(b.usedBy, 100), status, clip(b.note, 500), siteId];
    let newId = id;
    try {
      if (id) {
        const r = await pool.query('update assets set type = $2, name = $3, serial = $4, used_by = $5, status = $6, note = $7, site_id = $8, removed = $9 where id = $1 and customer_id = $10', [id, ...vals, b.removed === true, customerId]);
        if (!r.rowCount) return send(res, 404, { error: 'not_found' });
      } else {
        // ลงทะเบียนจาก QR ของโปรแกรมบันทึกสเปค: แนบสเปคมาด้วยตอนสร้าง (ไม่ส่ง = ไม่มีสเปค)
        newId = `A${randomBytes(4).toString('hex')}`;
        const specs = b.specs && typeof b.specs === 'object' ? JSON.stringify(cleanSpecs(b.specs)) : null;
        await pool.query('insert into assets (id, customer_id, type, name, serial, used_by, status, note, site_id, collect_key, specs, specs_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::text::jsonb, case when $11::text is null then null else now() end)',
          [newId, customerId, ...vals, randomBytes(16).toString('hex'), specs]);
      }
    } catch (err) { if (err.code === '23503') return send(res, 400, { error: 'invalid_company' }); throw err; }
    await audit(pool, me, id ? (b.removed === true ? 'ลบอุปกรณ์' : 'แก้ไขอุปกรณ์') : 'เพิ่มอุปกรณ์', `${name} (${customerId}) · ${newId}${!id && b.specs ? ' · สแกนจากคิวอาร์' : ''}`);
    return send(res, 200, { ok: true });
  }
  return false;
}
