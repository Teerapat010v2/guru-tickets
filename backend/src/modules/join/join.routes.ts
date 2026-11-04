import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../../common/auth.ts';
import { canApproveMembers } from '../../common/rules.ts';
import { EMAIL } from '../../config.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, PHOTO_BODY, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { parsePhotos, savePhotos } from '../photo/photo.service.ts';
import { notify } from '../notification/notification.service.ts';

export async function joinRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // สมัครผ่านลิงก์ชวน: ผู้สมัครตั้งรหัสเอง บัญชีจะถูกปิดไว้ก่อนจนกว่าContact Personจะยอมรับ
  // shortcut: ลิงก์ใช้รหัสบริษัทตรง ๆ — ระบบจริงควรใช้โทเคนที่ยกเลิก/หมดอายุได้
  const joinUrl = req.url.match(/^\/api\/join\/([\w-]{1,40})$/);
  if (joinUrl) {
    const cid = joinUrl[1];
    const { rows: [co] } = await pool.query("select id, name from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is null", [cid]);
    if (!co) return send(res, 404, { error: 'not_found' });
    if (req.method === 'GET') {
      const { rows: sites } = await pool.query('select id, name from sites where customer_id = $1 order by id', [cid]);
      return send(res, 200, { id: co.id, name: co.name, sites });
    }
    if (req.method !== 'POST') return send(res, 404, { error: 'not_found' });
    const b = await readJson(req, PHOTO_BODY);
    const name = String(b.name ?? '').trim(), email = String(b.email ?? '').trim().toLowerCase(), phone = String(b.phone ?? '').replace(/[\s-]/g, '');
    const password = String(b.password ?? '');
    const photos = parsePhotos(b.photo ? [b.photo] : [], 1);
    if (!name || name.length > 80) return send(res, 400, { error: 'invalid_name' });
    if (email.length > 100 || !EMAIL.test(email)) return send(res, 400, { error: 'invalid_email' });
    if (phone && !/^0\d{8,9}$/.test(phone)) return send(res, 400, { error: 'invalid_phone' });   // เบอร์โทรไม่บังคับ
    if (password.length < 8 || password.length > 200) return send(res, 400, { error: 'invalid_new_password' });
    if (!photos) return send(res, 400, { error: 'invalid_photo' });
    const out = await inTx(async c => {
      await c.query('select 1 from customers where id = $1 for update', [cid]);   // กันส่งคำขอซ้ำพร้อมกัน
      const { rows: [site] } = b.siteId
        ? await c.query('select id from sites where id = $1 and customer_id = $2', [String(b.siteId), cid])
        : await c.query('select id from sites where customer_id = $1 order by id limit 1', [cid]);
      if (b.siteId && !site) return 'invalid_site';
      const { rows: [q] } = await c.query(`select count(*)::int as n, count(*) filter (where email = $2 or ($3 <> '' and phone = $3))::int as dup
                                           from join_requests where customer_id = $1 and status = 'pending'`, [cid, email, phone]);
      if (q.dup) return 'join_pending';
      if (q.n >= 50) return 'join_busy';   // กันคนนอกยิงคำขอไม่หยุด
      if ((await c.query('select 1 from users where email = $1', [email])).rowCount) return 'email_taken';
      const uid = `u${randomBytes(4).toString('hex')}`;
      await c.query(`insert into users (id, name, email, role, customer_id, site_id, phone, password_hash, removed)
                     values ($1, $2, $3, 'customer', $4, $5, $6, $7, true)`, [uid, name, email, cid, site?.id ?? null, phone || null, await hashPassword(password)]);
      const id = `J${randomBytes(4).toString('hex')}`;
      const [photoId] = await savePhotos(c, id, 'j', photos);
      await c.query('insert into join_requests (id, customer_id, site_id, name, email, phone, photo_id) values ($1, $2, $3, $4, $5, $6, $7)',
        [id, cid, site?.id ?? null, name, email, phone, photoId ?? null]);
      const { rows: aps } = await c.query("select id from users where customer_id = $1 and role = 'customer' and approver and removed = false", [cid]);
      await notify(c, aps.map(a => a.id), 'คำขอเข้าใช้งานใหม่', `${name} ขอเข้าใช้งานในนาม ${co.name}`, null, 'home');
      return 'ok';
    });
    const code = { ok: 200, join_pending: 409, join_busy: 429, email_taken: 409 }[out] ?? 400;
    return send(res, code, out === 'ok' ? { ok: true } : { error: out });
  }
  // Contact Personกดยอมรับ/ปฏิเสธคำขอสมัคร: ยอมรับ = เปิดบัญชีที่รอไว้ · ปฏิเสธ = ลบบัญชีที่รอไว้ (อีเมลจะใช้สมัครใหม่ได้)
  const jrUrl = req.method === 'POST' && req.url.match(/^\/api\/join-requests\/(J[0-9a-f]{1,16})$/);
  if (jrUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const b = await readJson(req);
    const ok = b.ok === true;
    const { rows: [r] } = await pool.query("select * from join_requests where id = $1 and status = 'pending'", [jrUrl[1]]);
    if (!r || !canApproveMembers(me, r.customer_id)) return send(res, 404, { error: 'not_found' });
    const done = await inTx(async c => {
      const u = await c.query("update join_requests set status = $2, decided_by = $3, decided_at = now() where id = $1 and status = 'pending'",
        [r.id, ok ? 'approved' : 'rejected', me.id]);
      if (!u.rowCount) return false;
      const { rows: [acc] } = await c.query('select id from users where email = $1 and customer_id = $2 and removed = true', [r.email, r.customer_id]);
      if (acc && ok) {
        await c.query('update users set removed = false where id = $1', [acc.id]);
        // รูปที่แนบตอนสมัครเป็นรูปโปรไฟล์
        if (r.photo_id) await c.query('insert into photos (id, data) select $1, data from photos where id = $2', [`${acc.id}:u:${randomBytes(6).toString('hex')}`, r.photo_id]);
      } else if (acc) {
        await c.query('delete from users where id = $1', [acc.id]);
      }
      const { rows: [co] } = await c.query('select name from customers where id = $1', [r.customer_id]);
      await audit(c, me, `${ok ? 'อนุมัติ' : 'ปฏิเสธ'}สมาชิกใหม่`, `${r.name} · ${co.name}`);
      return true;
    });
    return done ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
  }
  return false;
}
