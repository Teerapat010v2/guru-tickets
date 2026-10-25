import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isStaff } from '../../common/rules.ts';
import { pool, audit } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';

export async function assetRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // เครื่องตรวจสเปคส่งข้อมูลด้วยคีย์ของอุปกรณ์ (ไม่ต้องเข้าสู่ระบบ) — คีย์ 16 ไบต์เดาไม่ได้ และรับเฉพาะฟิลด์ที่กำหนด
  if (req.method === 'POST' && req.url === '/api/assets/collect') {
    const b = await readJson(req), s = b.specs && typeof b.specs === 'object' ? b.specs : {}, key = String(b.key ?? '');
    if (!/^[0-9a-f]{32}$/.test(key)) return send(res, 400, { error: 'invalid_key' });
    const str = (v, n = 160) => String(v ?? '').slice(0, n);
    const specs = { model: str(s.model, 120), cpu: str(s.cpu), os: str(s.os, 120), osBuild: str(s.osBuild, 40), bios: str(s.bios, 60), hostname: str(s.hostname, 60), gpu: str(s.gpu),
      ram: str(s.ram, 200), mac: str(s.mac, 40), ip: str(s.ip, 40), lastBoot: str(s.lastBoot, 30), diskType: str(s.diskType, 20),
      ramGB: Math.min(Math.max(Number(s.ramGB) || 0, 0), 4096), diskGB: Math.min(Math.max(Number(s.diskGB) || 0, 0), 1000000), year: Number(s.year) || null,
      disks: (Array.isArray(s.disks) ? s.disks : []).slice(0, 8).map(d => ({ name: str(d?.name, 80), type: str(d?.type, 20), sizeGB: Math.min(Math.max(Number(d?.sizeGB) || 0, 0), 1000000) })) };
    const r = await pool.query('update assets set specs = $2::jsonb, specs_at = now() where collect_key = $1', [key, JSON.stringify(specs)]);
    if (!r.rowCount) return send(res, 404, { error: 'not_found' });
    return send(res, 200, { ok: true });
  }
  // อินเวนเทอรี่อุปกรณ์ของบริษัทลูกค้า: POST /api/assets = เพิ่ม · /api/assets/:id = แก้ไข/ลบ (ทีมงานทุกบทบาทจัดการได้)
  const assetUrl = req.method === 'POST' && (req.url === '/api/assets' ? [] : req.url.match(/^\/api\/assets\/(A[0-9a-f]{8})$/));
  if (assetUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req), id = assetUrl[1] ?? null, clip = (v, n) => String(v ?? '').trim().slice(0, n);
    const type = String(b.type ?? ''), status = String(b.status ?? 'active'), name = clip(b.name, 100), customerId = String(b.customerId ?? '');
    if (!['computer', 'laptop', 'printer', 'network', 'server', 'cctv', 'other'].includes(type)) return send(res, 400, { error: 'invalid_category' });
    if (!['active', 'repair', 'retired'].includes(status)) return send(res, 400, { error: 'invalid_status' });
    if (!name) return send(res, 400, { error: 'invalid_name' });
    const siteId = b.siteId ? String(b.siteId) : null;
    if (siteId && !(await pool.query('select 1 from sites where id = $1 and customer_id = $2', [siteId, customerId])).rowCount) return send(res, 400, { error: 'invalid_site' });
    const vals = [type, name, clip(b.serial, 60), clip(b.usedBy, 100), status, clip(b.note, 500), siteId];
    try {
      if (id) {
        const r = await pool.query('update assets set type = $2, name = $3, serial = $4, used_by = $5, status = $6, note = $7, site_id = $8, removed = $9 where id = $1 and customer_id = $10', [id, ...vals, b.removed === true, customerId]);
        if (!r.rowCount) return send(res, 404, { error: 'not_found' });
      } else await pool.query('insert into assets (id, customer_id, type, name, serial, used_by, status, note, site_id, collect_key) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [`A${randomBytes(4).toString('hex')}`, customerId, ...vals, randomBytes(16).toString('hex')]);
    } catch (err) { if (err.code === '23503') return send(res, 400, { error: 'invalid_company' }); throw err; }
    await audit(pool, me, id ? (b.removed === true ? 'ลบอุปกรณ์' : 'แก้ไขอุปกรณ์') : 'เพิ่มอุปกรณ์', `${name} (${customerId})`);
    return send(res, 200, { ok: true });
  }
  return false;
}
