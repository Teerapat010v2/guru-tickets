import type http from 'node:http';
import { hashPassword, verifyPassword, hashToken, newToken } from '../../common/auth.ts';
import { sendResetMail } from '../mail/mail.ts';
import { EMAIL, SESSION_HOURS, LOCK_MS } from '../../config.ts';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, PHOTO_BODY, readJson, sessionToken, cookie, clientIp } from '../../common/http.ts';
import { lockedOut, bump } from '../../common/throttle.ts';
import { currentUser } from '../../common/session.ts';
import { parsePhotos, savePhotos } from '../photo/photo.service.ts';
import { setNick } from '../user/user.service.ts';
import { notifyPasswordChanged } from '../notification/notification.service.ts';

const resetHits = new Map();   // อีเมล → { n, at } จำกัดขอลิงก์รีเซ็ต 5 ครั้ง/ชั่วโมง
const failedLogins = new Map();   // อีเมล → { n: จำนวนครั้งที่ใส่รหัสผิด, at: เวลาครั้งล่าสุด }
// ใช้ตรวจรหัสเมื่อไม่มีบัญชี เพื่อให้เวลาตอบใกล้เคียงกัน (กันเดาว่าอีเมลไหนมีบัญชี)
const DUMMY_HASH = await hashPassword('dummy-password-for-timing');

export async function authRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (req.method === 'POST' && req.url === '/api/login') {
    const { email, password } = await readJson(req);
    const e = String(email ?? '').trim().toLowerCase();
    const pw = String(password ?? '');
    if (e.length > 100 || !EMAIL.test(e)) return send(res, 400, { error: 'invalid_email' });
    // ล็อก 3 ชั้น: คู่ IP+อีเมล 10 ครั้ง (คนนอกล็อกบัญชีคนอื่นไม่ได้) · IP เดียว 30 ครั้ง (กันไล่เดาหลายอีเมล) · อีเมลเดียวจากทุก IP 100 ครั้ง (กันเดาแบบกระจาย IP)
    const ip = clientIp(req), pair = `${ip}|${e}`, byIp = `ip:${ip}`;
    if (lockedOut(failedLogins, pair, 10) || lockedOut(failedLogins, byIp, 30) || lockedOut(failedLogins, e, 100)) return send(res, 429, { error: 'too_many_attempts' });
    if (!pw || pw.length > 200) return send(res, 400, { error: 'invalid_password' });

    const { rows: [u] } = await pool.query(
      'select id, name, role, password_hash, removed, customer_id from users where email = $1', [e]);
    const ok = await verifyPassword(pw, u?.password_hash ?? DUMMY_HASH);
    if (!u || !u.password_hash || !ok) {
      for (const k of [pair, byIp, e]) bump(failedLogins, k);
      return send(res, 401, { error: 'bad_credentials' });
    }
    failedLogins.delete(pair); failedLogins.delete(e);
    // บัญชีที่ยังรอContact Personยอมรับ: บอกให้รอเฉพาะเมื่อรหัสถูก จึงไม่เปิดเผยว่าอีเมลไหนมีบัญชี
    if (u.removed) {
      const { rowCount } = await pool.query("select 1 from join_requests where email = $1 and customer_id = $2 and status = 'pending'", [e, u.customer_id]);
      return send(res, rowCount ? 403 : 401, { error: rowCount ? 'pending_approval' : 'bad_credentials' });
    }

    // บริษัทอยู่ในถังขยะ: บัญชีลูกค้าของบริษัทนั้นเข้าไม่ได้จนกว่าจะกู้คืน
    if (u.customer_id && (await pool.query("select 1 from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is not null", [u.customer_id])).rowCount) return send(res, 403, { error: 'company_removed' });
    await pool.query('delete from sessions where expires_at < now()');
    await audit(pool, u, 'เข้าสู่ระบบ', null);
    const token = newToken();
    await pool.query(
      "insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(hours => $3))",
      [hashToken(token), u.id, SESSION_HOURS]);
    return send(res, 200, { id: u.id, name: u.name, role: u.role },
      { 'set-cookie': cookie(token, SESSION_HOURS * 3600) });
  }
  // ลืมรหัสผ่าน: ตอบเหมือนกันเสมอ (ไม่บอกว่าอีเมลมีในระบบ) · โทเคนใช้ครั้งเดียว หมดอายุ 30 นาที เก็บเฉพาะแฮช
  // ต้องรัน migrations/005 ก่อน และตั้ง SMTP + APP_URL ใน .env ไม่งั้นลิงก์ไม่ถูกส่ง (ดู backend/README.md)
  if (req.method === 'POST' && req.url === '/api/forgot') {
    const e = String((await readJson(req)).email ?? '').trim().toLowerCase();
    if (e.length > 100 || !EMAIL.test(e)) return send(res, 400, { error: 'invalid_email' });
    const hit = resetHits.get(e), now = Date.now();
    if (hit && now - hit.at < 3600000 && hit.n >= 5) return send(res, 429, { error: 'too_many_attempts' });
    resetHits.set(e, { n: (hit && now - hit.at < 3600000 ? hit.n : 0) + 1, at: hit && now - hit.at < 3600000 ? hit.at : now });
    try {
      const { rows: [u] } = await pool.query('select id from users where email = $1 and removed = false', [e]);
      if (u) {
        const token = newToken();
        await pool.query("insert into password_resets (token_hash, user_id, expires_at) values ($1, $2, now() + interval '30 minutes')", [hashToken(token), u.id]);
        const sent = await sendResetMail(e, `${process.env.APP_URL || `http://localhost:${process.env.WEB_PORT || 3000}`}/?reset=${token}`);
        if (!sent) console.warn('reset: ไม่ได้ส่งอีเมล (ยังไม่ตั้ง SMTP_HOST)');
      }
    } catch (err) { console.error('forgot:', err.message); }
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && req.url === '/api/reset') {
    const b = await readJson(req), token = String(b.token ?? ''), password = String(b.password ?? '');
    if (password.length < 8 || password.length > 200) return send(res, 400, { error: 'invalid_new_password' });
    if (!token || token.length > 100) return send(res, 400, { error: 'invalid_reset_token' });
    let ok;
    try { ok = await inTx(async c => {
      const { rows: [r] } = await c.query('select user_id from password_resets where token_hash = $1 and used_at is null and expires_at > now() for update', [hashToken(token)]);
      if (!r) return false;
      await c.query('update password_resets set used_at = now() where token_hash = $1', [hashToken(token)]);
      await c.query('update users set password_hash = $2 where id = $1 and removed = false', [r.user_id, await hashPassword(password)]);
      await c.query('delete from sessions where user_id = $1', [r.user_id]);
      await c.query("insert into audit_log (actor_name, role, action, detail) select name, role, 'รีเซ็ตรหัสผ่านทางอีเมล', null from users where id = $1", [r.user_id]);
      return r.user_id;
    }); } catch (err) { if (err.code === '42P01') return send(res, 503, { error: 'migration_needed' }); throw err; }
    if (ok) await notifyPasswordChanged(pool, ok, 'ตั้งรหัสผ่านใหม่ผ่านลิงก์รีเซ็ต');
    return ok ? send(res, 200, { ok: true }) : send(res, 400, { error: 'invalid_reset_token' });
  }
  if (req.method === 'POST' && req.url === '/api/logout') {
    const t = sessionToken(req);
    if (t) await pool.query('delete from sessions where token_hash = $1', [hashToken(t)]);
    return send(res, 200, { ok: true }, { 'set-cookie': cookie('', 0) });
  }
  if (req.method === 'GET' && req.url === '/api/me') {
    const u = await currentUser(req);
    return u ? send(res, 200, { id: u.id, name: u.name, role: u.role }) : send(res, 401, { error: 'not_signed_in' });
  }
  // แก้ข้อมูลของตัวเอง (ทุกบทบาท): ชื่อ เบอร์ รูป ได้เลย · เปลี่ยนอีเมลเข้าระบบหรือรหัสผ่านต้องยืนยันรหัสปัจจุบัน
  if (req.method === 'POST' && req.url === '/api/me') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const b = await readJson(req, PHOTO_BODY);
    const name = String(b.name ?? '').trim(), email = String(b.email ?? '').trim().toLowerCase(), nick = String(b.nick ?? '').trim().slice(0, 20);
    const phone = String(b.phone ?? '').replace(/[\s-]/g, ''), current = String(b.currentPassword ?? ''), next = String(b.newPassword ?? '');
    const photos = parsePhotos(b.photo ? [b.photo] : [], 1);
    if (photos === null) return send(res, 400, { error: 'invalid_photo' });
    if (!name || name.length > 100) return send(res, 400, { error: 'invalid_name' });
    if (email.length > 100 || !EMAIL.test(email)) return send(res, 400, { error: 'invalid_email' });
    if (phone && !/^\+?\d{9,15}$/.test(phone)) return send(res, 400, { error: 'invalid_phone' });
    if (next && (next.length < 8 || next.length > 200)) return send(res, 400, { error: 'invalid_new_password' });
    if (next && next === current) return send(res, 400, { error: 'password_same' });   // รหัสใหม่ต้องไม่ซ้ำรหัสเดิม
    const { rows: [row] } = await pool.query('select email, password_hash from users where id = $1', [me.id]);
    if (email !== row.email || next) {
      const lock = failedLogins.get(row.email);
      if (lock?.n >= 10 && Date.now() - lock.at < LOCK_MS) return send(res, 429, { error: 'too_many_attempts' });
      if (!current || current.length > 200 || !(await verifyPassword(current, row.password_hash ?? DUMMY_HASH))) {
        failedLogins.set(row.email, { n: (Date.now() - (lock?.at ?? 0) < LOCK_MS ? lock.n : 0) + 1, at: Date.now() });
        return send(res, 403, { error: 'wrong_password' });   // 403 ไม่ใช่ 401 — ไม่ให้หน้าเว็บเข้าใจว่า session หมดอายุ
      }
      failedLogins.delete(row.email);
    }
    try {
      await inTx(async c => {
        await c.query('update users set name = $2, email = $3, phone = $4, password_hash = coalesce($5, password_hash) where id = $1',
          [me.id, name, email, phone || null, next ? await hashPassword(next) : null]);
        if (next) await c.query('delete from sessions where user_id = $1 and token_hash <> $2', [me.id, hashToken(sessionToken(req))]);
        if (photos.length || b.removePhoto === true) await c.query('delete from photos where id like $1', [`${me.id}:u:%`]);
        if (photos.length) await savePhotos(c, me.id, 'u', photos);
        await audit(c, me, 'แก้ไขข้อมูลของตัวเอง', `${email !== row.email ? 'เปลี่ยนอีเมล ' : ''}${next ? 'เปลี่ยนรหัสผ่าน' : ''}`.trim() || null);
      });
    } catch (err) {
      if (err.code === '23505') return send(res, 409, { error: 'email_taken' });
      throw err;
    }
    if (next) await notifyPasswordChanged(pool, me.id, 'เปลี่ยนรหัสผ่านด้วยตัวเอง');
    if (b.nick !== undefined && !(await setNick(me.id, nick))) return send(res, 503, { error: 'migration_needed' });
    return send(res, 200, { ok: true });
  }
  return false;
}
