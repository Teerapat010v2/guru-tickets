import { randomBytes } from 'node:crypto';
import { pushLine, quotaLow } from '../line/line.ts';
import { pushToUsers } from '../push/push.service.ts';
import { LINE_VIEWERS } from '../../config.ts';

// การแจ้งเตือน: server สร้างเองตามการกระทำ (ผู้ใช้ส่งแจ้งเตือนหาคนอื่นตรง ๆ ไม่ได้) · ข้ามบัญชีที่ปิดแล้ว
export async function notify(q, toIds, title, body, ticketId = null, go = null, pushUrl: string | null = null) {
  let to = [...new Set(toIds.filter(Boolean))];
  // งานจาก LINE / เรื่องรอยืนยันจาก LINE: แจ้งเฉพาะบัญชีที่เห็นงาน LINE ได้ (LINE_VIEWERS)
  if (to.length && (go === 'linecases' || (ticketId && (await q.query("select 1 from line_cases where ticket_id = $1 union all select 1 from ticket_history where ticket_id = $1 and by_user = 'ubot-line' limit 1", [ticketId])).rowCount))) to = (await q.query("select id from users where id = any($1) and (role in ('admin', 'technician') or id = any($2))", [to, LINE_VIEWERS])).rows.map(r => r.id);   // ผู้ดูแลระบบ + บัญชีใน LINE_VIEWERS
  if (!to.length) return;
  const { rows } = await q.query("select id, role, to_jsonb(users)->>'line_user_id' as line from users where id = any($1) and removed = false", [to]);
  for (const { id, role, line } of rows) {
    await q.query('insert into notifications (id, to_user, title, body, ticket_id, go) values ($1, $2, $3, $4, $5, $6)',
      [`N${randomBytes(6).toString('hex')}`, id, title.slice(0, 200), body.slice(0, 500), ticketId, go]);
    // ทีมงาน (ช่าง/หัวหน้าทีม/ผู้ดูแล) ใช้แจ้งเตือนในเว็บ+เข้าเครื่องแทน LINE (push นับโควต้า OA) · เปิดกลับด้วย LINE_STAFF_PUSH=1 · ลูกค้ายังได้ LINE
    if (line && (role === 'customer' || process.env.LINE_STAFF_PUSH === '1') && !(await quotaLow())) pushLine(line, `${title}\n${body}\n${process.env.APP_URL || 'http://localhost:3000'}`).catch(err => console.error('line:', err.message));
  }
  // แจ้งเตือนเข้าเครื่อง (Web Push) ถึงทุกเครื่องที่ผู้ใช้อนุญาต: หน่วงสั้นๆ ให้ธุรกรรมที่เรียกอยู่บันทึกเสร็จก่อน ไม่งั้นเปิดจากแจ้งเตือนแล้วยังไม่เห็นข้อมูล · ไม่รอผล ไม่ทำให้งานหลักล้ม
  const url = pushUrl ?? (ticketId ? `/?open=${encodeURIComponent(ticketId)}` : '/');
  setTimeout(() => pushToUsers(rows.map(r => r.id), { title, body, url, tag: ticketId || undefined }).catch(err => console.error('push:', err.message)), 1000);
}
// แจ้งเจ้าของบัญชีทุกครั้งที่รหัสผ่านถูกเปลี่ยน (เปลี่ยนเอง / รีเซ็ตทางลิงก์ / ผู้ดูแลตั้งให้) — ถ้าไม่ใช่เจ้าตัวทำ จะรู้ทันที
export async function notifyPasswordChanged(q, userId, how: string) {
  const at = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  try { await notify(q, [userId], 'รหัสผ่านของคุณถูกเปลี่ยนแล้ว', `${how} · ${at} — ถ้าไม่ใช่คุณ แจ้งผู้ดูแลระบบทันที`); }
  catch (err) { console.error('pwNotice:', err.message); }
}
// หัวหน้าทีมและผู้ดูแลที่ยังใช้งานอยู่ (คนกระจายงาน)
export const dispatchers = async q => (await q.query("select id from users where role in ('team_leader', 'admin') and removed = false")).rows.map(r => r.id);
export const byRole = async (q, role) => (await q.query('select id from users where role = $1 and removed = false', [role])).rows.map(r => r.id);
export const companyUsers = async (q, cid) => (await q.query("select id from users where role = 'customer' and customer_id = $1", [cid])).rows.map(r => r.id);
