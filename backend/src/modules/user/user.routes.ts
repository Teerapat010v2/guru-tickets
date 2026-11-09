import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { hashPassword, hashToken } from '../../common/auth.ts';
import { canManageTeam, canAssignTech } from '../../common/rules.ts';
import { EMAIL, ROLES, CATEGORIES } from '../../config.ts';
import { audit, inTx, pool } from '../../database/pool.ts';
import { send, PHOTO_BODY, readJson, sessionToken } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { parsePhotos, savePhotos } from '../photo/photo.service.ts';
import { setNick } from './user.service.ts';
import { notifyPasswordChanged } from '../notification/notification.service.ts';

export async function userRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // บัญชีผู้ใช้: POST /api/users = เพิ่ม · POST /api/users/:id = แก้ไข/ปิดบัญชี
  // ผู้ดูแลจัดการได้ทุกบทบาท · หัวหน้าทีมจัดการได้เฉพาะช่าง (หน้าทีมช่าง)
  const userUrl = req.method === 'POST' && (req.url === '/api/users' ? [] : req.url.match(/^\/api\/users\/([\w-]{1,40})$/));
  if (userUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    // Contact Person (approver) เพิ่มพนักงานของบริษัทตัวเองได้ทันที — ไม่แก้ไข/ลบ และห้ามเลือกบริษัทอื่น
    const rep = me.role === 'customer' && !!me.approver;
    if (me.role !== 'admin' && !canManageTeam(me) && !rep) return send(res, 403, { error: 'forbidden' });
    const id = userUrl[1];
    const b = await readJson(req, PHOTO_BODY);
    const name = String(b.name ?? '').trim(), nick = String(b.nick ?? '').trim().slice(0, 20);
    const email = String(b.email ?? '').trim().toLowerCase();
    const role = String(b.role ?? '');
    const password = String(b.password ?? '');
    const phone = String(b.phone ?? '').replace(/[\s-]/g, '');
    const customerId = role === 'customer' ? String(b.customerId ?? '') : null;
    const siteId = role === 'customer' && b.siteId ? String(b.siteId) : null;
    const isTech = role === 'technician';
    // หัวหน้าทีมเพิ่มช่างได้เฉพาะเข้าทีมตัวเอง
    const team = isTech || role === 'team_leader' ? (me.role === 'admin' ? String(b.team ?? '').trim().slice(0, 20) : me.team) || 'T1' : null;
    const skills = isTech && Array.isArray(b.skills) ? [...new Set(b.skills.filter(k => CATEGORIES.includes(k)))] : [];
    const approver = role === 'customer' && b.approver === true;   // Contact Person: อนุมัติพนักงานของบริษัทตัวเองได้
    const removed = b.removed === true;
    const photos = parsePhotos(b.photo ? [b.photo] : [], 1);
    if (photos === null) return send(res, 400, { error: 'invalid_photo' });
    if (rep && (role !== 'customer' || customerId !== me.customer_id || b.approver === true)) return send(res, 403, { error: 'forbidden' });
    if (me.role !== 'admin' && !isTech && !rep) return send(res, 403, { error: 'forbidden' });
    if (!name || name.length > 100) return send(res, 400, { error: 'invalid_name' });
    if (email.length > 100 || !EMAIL.test(email)) return send(res, 400, { error: 'invalid_email' });
    if (phone && !/^\+?\d{9,15}$/.test(phone)) return send(res, 400, { error: 'invalid_phone' });
    if (!ROLES.includes(role)) return send(res, 400, { error: 'invalid_role' });
    // บัญชีใหม่ต้องมีรหัส · บัญชีเดิมเว้นว่าง = ใช้รหัสเดิม (ยาวสุด 200 ตามที่หน้าเข้าสู่ระบบรับ)
    if ((!id || password) && (password.length < 8 || password.length > 200)) return send(res, 400, { error: 'invalid_new_password' });
    if (role === 'customer' && !customerId) return send(res, 400, { error: 'invalid_company' });
    // กันผู้ดูแลล็อกตัวเองออก — จึงมีผู้ดูแลเหลืออย่างน้อย 1 คนเสมอ
    if (id === me.id && (role !== me.role || removed)) return send(res, 400, { error: 'self_lockout' });
    try {
      let savedId = id;
      const saved = await inTx(async c => {
        if (siteId && !(await c.query('select 1 from sites where id = $1 and customer_id = $2', [siteId, customerId])).rowCount) return 'invalid_site';
        if (id && rep) {
          // ตัวแทนแก้ได้เฉพาะพนักงานลูกค้าของบริษัทตัวเอง (ไม่ใช่ตัวแทนคนอื่นหรือตัวเอง)
          const { rows: [x] } = await c.query('select role, customer_id, approver from users where id = $1', [id]);
          if (id === me.id || x?.role !== 'customer' || x.customer_id !== me.customer_id || x.approver) return 'forbidden';
        }
        if (id && me.role !== 'admin' && !rep) {
          // หัวหน้าทีมแก้ได้เฉพาะบัญชีที่เป็นช่าง "ในทีมตัวเอง" (เหมือนการมอบหมายงานและอนุมัติ OT) — ไม่งั้นตั้งรหัสช่างทีมอื่นแล้วย้ายเข้าทีมตัวเองได้
          const { rows: [x] } = await c.query('select role, team from users where id = $1', [id]);
          if (x?.role !== 'technician' || !canAssignTech(me, x)) return 'forbidden';
        }
        const hash = password ? await hashPassword(password) : null;
        let uid = id;
        if (id) {
          const r = await c.query(`update users set name = $2, email = $3, role = $4, team = $5, customer_id = $6, site_id = $7, approver = $8,
                                     removed = $9, phone = $10, skills = $11, password_hash = coalesce($12, password_hash) where id = $1`,
            [id, name, email, role, team, customerId, siteId, approver, removed, phone || null, skills, hash]);
          if (!r.rowCount) return 'not_found';
          // ตั้งรหัสใหม่ = ออกจากระบบทุกเครื่องของคนนั้น (ยกเว้นเครื่องที่กำลังใช้อยู่)
          if (hash) await c.query('delete from sessions where user_id = $1 and token_hash <> $2', [id, hashToken(sessionToken(req))]);
        } else {
          await c.query(`insert into users (id, name, email, role, team, customer_id, site_id, approver, phone, skills, password_hash)
                         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [uid = `u${randomBytes(4).toString('hex')}`, name, email, role, team, customerId, siteId, approver, phone || null, skills, hash]);
        }
        savedId = uid;
        if (photos.length) {
          await c.query('delete from photos where id like $1', [`${uid}:u:%`]);
          await savePhotos(c, uid, 'u', photos);
        }
        await audit(c, me, id ? (removed ? 'ปิดบัญชี' : 'แก้ไขบัญชี') : 'เพิ่มบัญชี', `${email} (${role})${hash && id ? ' ตั้งรหัสใหม่' : ''}`);
        return 'ok';
      });
      if (saved === 'ok' && b.nick !== undefined && !(await setNick(savedId, nick))) return send(res, 503, { error: 'migration_needed' });
      if (saved === 'ok' && id && password && id !== me.id) await notifyPasswordChanged(pool, id, `${me.name} ตั้งรหัสผ่านใหม่ให้บัญชีของคุณ`);
      const code = { ok: 200, not_found: 404, forbidden: 403 }[saved] ?? 400;
      return send(res, code, saved === 'ok' ? { ok: true } : { error: saved });
    } catch (err) {
      if (err.code === '23505') {                                                       // อีเมลซ้ำ
        // ผู้ดูแล/หัวหน้าทีมเห็นว่าอีเมลเป็นของใคร (รวมบัญชีที่ปิดไว้ ซึ่งยังถือครองอีเมลนี้) เพื่อไปแก้ไข/เปิดใช้ต่อได้ · Contact Person ไม่เห็น (กันเดาอีเมลข้ามบริษัท)
        const { rows: [o] } = me.role === 'admin' || canManageTeam(me) ? await pool.query('select id, name, role, removed from users where email = $1', [email]) : { rows: [] };
        return send(res, 409, o ? { error: 'email_taken', existing: o } : { error: 'email_taken' });
      }
      if (err.code === '23503') return send(res, 400, { error: 'invalid_company' });   // บริษัทไม่มีอยู่จริง
      throw err;
    }
  }
  return false;
}
