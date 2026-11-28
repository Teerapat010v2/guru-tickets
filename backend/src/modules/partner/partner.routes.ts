import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { canManagePartners } from '../../common/rules.ts';
import { EMAIL } from '../../config.ts';
import { pool, audit } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';

export async function partnerRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // พาร์ทเนอร์ = ผู้นำงานมาให้ (ชื่อ + ติดต่อ): POST /api/partners = เพิ่ม · /api/partners/:id = แก้ไข/ลบ
  const refUrl = req.method === 'POST' && (req.url === '/api/partners' ? [] : req.url.match(/^\/api\/partners\/(P[0-9a-f]{8})$/));
  if (refUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!canManagePartners(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req), id = refUrl[1] ?? null, clip = (v, n) => String(v ?? '').trim().slice(0, n);
    const name = clip(b.name, 100), email = [...new Set(clip(b.email, 300).toLowerCase().split(/[,;\s]+/).filter(Boolean))].join(', '), phone = clip(b.phone, 20).replace(/[\s-]/g, '');   // อีเมลได้หลายอีเมลคั่นด้วย ,
    if (!name) return send(res, 400, { error: 'invalid_name' });
    if (email && email.split(', ').some(x => !EMAIL.test(x))) return send(res, 400, { error: 'invalid_email' });
    if (phone && !/^\+?\d{9,15}$/.test(phone)) return send(res, 400, { error: 'invalid_phone' });
    const vals = [name, clip(b.contact, 100), phone || null, email || null, clip(b.note, 500)];
    if (id) {
      const r = await pool.query('update partners set name = $2, contact = $3, phone = $4, email = $5, note = $6, removed = $7 where id = $1', [id, ...vals, b.removed === true]);
      if (!r.rowCount) return send(res, 404, { error: 'not_found' });
    } else await pool.query('insert into partners (id, name, contact, phone, email, note) values ($1, $2, $3, $4, $5, $6)', [`P${randomBytes(4).toString('hex')}`, ...vals]);
    await audit(pool, me, id ? (b.removed === true ? 'ลบพาร์ทเนอร์' : 'แก้ไขพาร์ทเนอร์') : 'เพิ่มพาร์ทเนอร์', name);
    return send(res, 200, { ok: true });
  }
  return false;
}
