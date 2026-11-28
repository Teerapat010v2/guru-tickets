import { hashToken } from './auth.ts';
import { isManager } from './rules.ts';
import { pool } from '../database/pool.ts';
import { schemaHas } from './schema.ts';
import { sessionToken } from './http.ts';
import { SESSION_HOURS, lineViewer } from '../config.ts';

export const scopeOf = u => (isManager(u) ? 'all' : u.role);

// ผู้ใช้ที่เข้าสู่ระบบอยู่ (จาก session ที่ยังไม่หมดอายุ) หรือ null
export async function currentUser(req) {
  const t = sessionToken(req);
  if (!t) return null;
  const { rows: [u] } = await pool.query(
    `select u.id, u.name, u.role, u.team, u.customer_id, u.approver from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() and u.removed = false`, [hashToken(t)]);
  // ต่ออายุแบบเลื่อนไปข้างหน้า: ใช้งานอยู่ = ไม่หลุด (อัปเดตอย่างมากวันละครั้งต่อ session)
  if (u) pool.query("update sessions set expires_at = now() + make_interval(hours => $2) where token_hash = $1 and expires_at < now() + make_interval(hours => $2 - 24)", [hashToken(t), SESSION_HOURS]).catch(() => {});
  return u ?? null;
}

// งานที่ผู้ใช้มีสิทธิ์เห็น (ไม่มีสิทธิ์ = null) — ใช้ตรวจทุกการกระทำ ไม่เชื่อค่าจากเบราว์เซอร์
export async function visibleTicket(me, id) {
  // ช่างร่วมงาน (migration 019) เห็นและทำงานได้เหมือนช่างหลัก: คืนงานโดยตั้งช่างหลัก = ตัวเขาเอง ให้กฎสิทธิ์เดิมใช้ได้ทั้งหมด
  const co = await schemaHas('ticket_techs', 'user_id'), isCo = co ? "exists (select 1 from ticket_techs x where x.ticket_id = t.id and x.user_id = $3)" : 'false';
  const { rows: [t] } = await pool.query(
    `select t.id, t.status, case when $2 = 'technician' and ${isCo} then $3 else t.assignee_id end as assignee_id, t.customer_id from tickets t
     where t.id = $1 and to_jsonb(t)->>'deleted_at' is null
        and not exists (select 1 from customers c where c.id = t.customer_id and to_jsonb(c)->>'deleted_at' is not null)   -- งาน/บริษัทในถังขยะ = ไม่มีสิทธิ์เห็น
        and ($5::boolean or not exists (select 1 from line_cases lc where lc.ticket_id = t.id))   -- งานจาก LINE: เฉพาะบัญชีที่กำหนด (LINE_VIEWERS) เท่านั้น
        and (($2 = 'all')
        or ($2 = 'technician' and (($5::boolean and t.status not in ('resolved', 'closed') and exists (select 1 from line_cases lc where lc.ticket_id = t.id)) or t.assignee_id = $3 or ${isCo}))   -- ช่าง: ทิกเก็ต LINE ที่ยังเปิดอยู่ (เข้าไปรับงาน/ร่วมทำได้)
        or ($2 = 'customer' and t.customer_id = $4))`, [id, scopeOf(me), me.id, me.customer_id, lineViewer(me)]);
  return t ?? null;
}
