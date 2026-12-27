import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../../common/auth.ts';
import { canManagePartners } from '../../common/rules.ts';
import { EMAIL } from '../../config.ts';
import { audit, inTx } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { cleanMapUrl } from './map-url.ts';
import { lockMaFees } from '../ticket/ticket.service.ts';

export async function customerRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // บริษัทลูกค้า และสถานที่ — หัวหน้าทีม/ผู้ดูแล
  // POST /api/customers = เพิ่ม (พร้อมสถานที่แรก และContact Personถ้าระบุ) · /api/customers/:id = แก้ไข
  // POST /api/customers/:id/sites = เพิ่มสถานที่ · /api/customers/:id/sites/:sid = แก้ไขสถานที่
  const custUrl = req.method === 'POST' && req.url.match(/^\/api\/customers(?:\/([\w-]{1,40})(?:\/sites(?:\/([\w-]{1,40}))?)?)?$/);
  if (custUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!canManagePartners(me)) return send(res, 403, { error: 'forbidden' });
    const [path, cid, sid] = custUrl;
    const b = await readJson(req);
    const txt = (v, n = 100) => String(v ?? '').trim().slice(0, n);
    const siteOf = x => ({ name: txt(x?.name), address: txt(x?.address, 300), contact: txt(x?.contact), phone: txt(x?.phone, 20), mapUrl: cleanMapUrl(x?.mapUrl), fee: x?.onsiteFee === '' || x?.onsiteFee == null ? null : Number(x.onsiteFee) });
    // ลิงก์แผนที่เก็บคอลัมน์ map_url (migration 015): ยังไม่รัน migration = บันทึกส่วนอื่นได้ตามเดิม แต่ถ้าใส่ลิงก์จะแจ้งให้รัน migration
    const hasMap = await schemaHas('sites', 'map_url');
    const hasExtra = await schemaHas('customers', 'onsite_fee');
    const baht = v => v == null ? 'ไม่ระบุ' : `${v} บาท`, feeLog = (was, now) => (was ?? null) === now ? '' : ` · เบี้ยเลี้ยง On-site ${baht(was)} → ${baht(now)}`;
    try {
      const out = await inTx(async c => {
        if (path.includes('/sites')) {
          const s = siteOf(b);
          if (!s.name || !s.address) return 'invalid_site';
          if (s.mapUrl === null) return 'invalid_map_url';
          if (s.mapUrl && !hasMap) return 'migration_needed';
          if (s.fee !== null && !(Number.isInteger(s.fee) && s.fee >= 0 && s.fee <= 1_000_000)) return 'invalid_fee';
          const hasSiteFee = await schemaHas('sites', 'onsite_fee');
          if (s.fee !== null && !hasSiteFee) return 'migration_needed';
          let was = null;
          if (sid) {
            was = (await c.query("select (to_jsonb(s)->>'onsite_fee')::int as fee from sites s where id = $1 and customer_id = $2 for update", [sid, cid])).rows[0]?.fee ?? null;
            if (hasExtra && was !== s.fee) await lockMaFees(c, cid);
            const r = hasMap
              ? await c.query('update sites set name = $3, address = $4, contact = $5, phone = $6, map_url = $7 where id = $1 and customer_id = $2', [sid, cid, s.name, s.address, s.contact || null, s.phone || null, s.mapUrl || null])
              : await c.query('update sites set name = $3, address = $4, contact = $5, phone = $6 where id = $1 and customer_id = $2', [sid, cid, s.name, s.address, s.contact || null, s.phone || null]);
            if (!r.rowCount) return 'not_found';
            if (hasSiteFee) await c.query('update sites set onsite_fee = $3 where id = $1 and customer_id = $2', [sid, cid, s.fee]);   // ว่าง = ใช้ค่าของบริษัท
          } else {
            const nid = `S${randomBytes(4).toString('hex')}`;
            if (hasMap) await c.query('insert into sites (id, customer_id, name, address, contact, phone, map_url) values ($1, $2, $3, $4, $5, $6, $7)',
              [nid, cid, s.name, s.address, s.contact || null, s.phone || null, s.mapUrl || null]);
            else await c.query('insert into sites (id, customer_id, name, address, contact, phone) values ($1, $2, $3, $4, $5, $6)',
              [nid, cid, s.name, s.address, s.contact || null, s.phone || null]);
            if (hasSiteFee && s.fee !== null) await c.query('update sites set onsite_fee = $2 where id = $1', [nid, s.fee]);
            await audit(c, me, 'เพิ่มสถานที่', s.name + feeLog(null, s.fee));
            return { ok: true, id: nid };   // หน้าเว็บใช้รหัสนี้เลือกสาขาใหม่ต่อได้ทันที (เช่น ฟอร์มโปรเจกต์)
          }
          await audit(c, me, 'แก้ไขสถานที่', s.name + feeLog(was, s.fee));
          return 'ok';
        }
        const d = { name: txt(b.name), contract: ['ma', 'oncall', 'project'].includes(b.contract) ? b.contract : null,
          contact: txt(b.contact), phone: txt(b.phone, 20), email: txt(b.email, 300),   // หลายอีเมลคั่นด้วยจุลภาคได้
          engName: txt(b.engName, 150), website: txt(b.website, 200),
          fee: b.onsiteFee === '' || b.onsiteFee == null ? null : Number(b.onsiteFee) };
        if (!d.name) return 'invalid_name';
        if (d.fee !== null && !(Number.isInteger(d.fee) && d.fee >= 0 && d.fee <= 1_000_000)) return 'invalid_fee';
        if ((d.engName || d.website || d.fee !== null) && !hasExtra) return 'migration_needed';   // ช่องเพิ่มต้องรัน migration 017 ก่อน
        let id = cid, was = null;
        if (cid) {
          if (hasExtra) {
            was = (await c.query('select onsite_fee from customers where id = $1 for update', [cid])).rows[0]?.onsite_fee ?? null;
            if (was !== d.fee) await lockMaFees(c, cid);
          }
          const r = hasExtra
            ? await c.query('update customers set name = $2, contract = $3, contact = $4, phone = $5, email = $6, eng_name = $7, website = $8, onsite_fee = $9 where id = $1',
              [cid, d.name, d.contract, d.contact || null, d.phone || null, d.email || null, d.engName || null, d.website || null, d.fee])
            : await c.query('update customers set name = $2, contract = $3, contact = $4, phone = $5, email = $6 where id = $1',
              [cid, d.name, d.contract, d.contact || null, d.phone || null, d.email || null]);
          if (!r.rowCount) return 'not_found';
        } else {
          const s = siteOf(b.site);
          if (!s.name || !s.address) return 'invalid_site';
          if (s.mapUrl === null) return 'invalid_map_url';
          if (s.mapUrl && !hasMap) return 'migration_needed';
          id = `C${randomBytes(4).toString('hex')}`;
          if (hasExtra) await c.query('insert into customers (id, name, contract, contact, phone, email, eng_name, website, onsite_fee) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
            [id, d.name, d.contract, d.contact || null, d.phone || null, d.email || null, d.engName || null, d.website || null, d.fee]);
          else await c.query('insert into customers (id, name, contract, contact, phone, email) values ($1, $2, $3, $4, $5, $6)',
            [id, d.name, d.contract, d.contact || null, d.phone || null, d.email || null]);
          if (hasMap) await c.query('insert into sites (id, customer_id, name, address, contact, phone, map_url) values ($1, $2, $3, $4, $5, $6, $7)',
            [`S${randomBytes(4).toString('hex')}`, id, s.name, s.address, d.contact || null, d.phone || null, s.mapUrl || null]);
          else await c.query('insert into sites (id, customer_id, name, address, contact, phone) values ($1, $2, $3, $4, $5, $6)',
            [`S${randomBytes(4).toString('hex')}`, id, s.name, s.address, d.contact || null, d.phone || null]);
        }
        if (b.shortName !== undefined) await c.query("update customers set short_name = $2 where id = $1", [id, txt(b.shortName, 60) || null]).catch(() => {});   // ตัวย่อ (migration 033)
        // Contact Person = บัญชีลูกค้าคนแรกของบริษัท (approver) เข้าระบบด้วยอีเมลและรหัสผ่านเริ่มต้นที่ตั้งให้
        // Contact Person (ไม่บังคับ): ไม่ใส่รหัสผ่าน = สุ่มให้ ตัวแทนตั้งเองด้วย "ลืมรหัสผ่าน" · ไม่มีชื่อผู้ติดต่อ = ใช้ชื่อหน้าอีเมล
        const rep = txt(b.repEmail).toLowerCase(), repPw = String(b.repPassword ?? '') || randomBytes(18).toString('base64url');
        if (rep) {
          if (!EMAIL.test(rep)) return 'invalid_email';
          if (repPw.length < 8 || repPw.length > 200) return 'invalid_new_password';
          const { rows: [s0] } = await c.query('select id from sites where customer_id = $1 order by id limit 1', [id]);
          await c.query(`insert into users (id, name, email, role, customer_id, site_id, approver, password_hash)
                         values ($1, $2, $3, 'customer', $4, $5, true, $6)`, [`u${randomBytes(4).toString('hex')}`, d.contact || rep.split('@')[0], rep, id, s0?.id ?? null, await hashPassword(repPw)]);
        }
        await audit(c, me, cid ? 'แก้ไขบริษัทลูกค้า' : 'เพิ่มบริษัทลูกค้า', d.name + (rep ? ` · ตัวแทน ${rep}` : '') + feeLog(was, d.fee));
        return { id };
      });
      if (typeof out === 'object') return send(res, 200, out);
      return send(res, out === 'ok' ? 200 : out === 'not_found' ? 404 : 400, out === 'ok' ? { ok: true } : { error: out });
    } catch (err) {
      if (err.code === '23505') return send(res, 409, { error: 'email_taken' });
      if (err.code === '23503') return send(res, 404, { error: 'not_found' });   // บริษัทของสถานที่ไม่มีอยู่จริง
      throw err;
    }
  }
  return false;
}
