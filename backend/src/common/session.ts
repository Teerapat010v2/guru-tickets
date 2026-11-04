import { hashToken } from './auth.ts';
import { isManager } from './rules.ts';
import { pool } from '../database/pool.ts';
import { sessionToken } from './http.ts';

export const scopeOf = u => (isManager(u) ? 'all' : u.role);

// ผู้ใช้ที่เข้าสู่ระบบอยู่ (จาก session ที่ยังไม่หมดอายุ) หรือ null
export async function currentUser(req) {
  const t = sessionToken(req);
  if (!t) return null;
  const { rows: [u] } = await pool.query(
    `select u.id, u.name, u.role, u.team, u.customer_id, u.approver from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() and u.removed = false`, [hashToken(t)]);
  return u ?? null;
}

// งานที่ผู้ใช้มีสิทธิ์เห็น (ไม่มีสิทธิ์ = null) — ใช้ตรวจทุกการกระทำ ไม่เชื่อค่าจากเบราว์เซอร์
export async function visibleTicket(me, id) {
  const { rows: [t] } = await pool.query(
    `select t.id, t.status, t.assignee_id, t.customer_id from tickets t
     where t.id = $1 and to_jsonb(t)->>'deleted_at' is null
        and not exists (select 1 from customers c where c.id = t.customer_id and to_jsonb(c)->>'deleted_at' is not null)   -- งาน/บริษัทในถังขยะ = ไม่มีสิทธิ์เห็น
        and (($2 = 'all')
        or ($2 = 'technician' and t.assignee_id = $3)
        or ($2 = 'customer' and t.customer_id = $4))`, [id, scopeOf(me), me.id, me.customer_id]);
  return t ?? null;
}
