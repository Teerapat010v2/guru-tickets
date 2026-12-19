import { replyLine } from './line.ts';
import { STATUS_TH } from '../../config.ts';
import { pool } from '../../database/pool.ts';
import { openTicketTx } from '../ticket/ticket.service.ts';

export const lineCodes = new Map();   // รหัสผูก LINE 6 หลัก → { uid, at } อายุ 10 นาที (หน่วยความจำ process เดียว)
// ข้อความนี้คือรหัสผูก LINE ที่ยังใช้ได้ไหม — webhook ของเอไอ (/api/line-bot/callback) ใช้ดักรหัสก่อนส่งให้เอไอ เพราะ LINE ไม่ได้เรียก /api/line/webhook แล้ว
export const isLinkCode = (ev): boolean => {
  const t = ev?.type === 'message' && ev.message?.type === 'text' ? String(ev.message.text ?? '').trim() : '';
  const hit = /^\d{6}$/.test(t) && lineCodes.get(t);
  return !!hit && Date.now() - hit.at <= 600000;
};
/* แชท LINE: รหัส 6 หลัก = ผูกบัญชี · "แจ้ง <ปัญหา>" = เปิดงาน (ลูกค้าที่ผูกแล้ว) · "สถานะ" = ดูงานที่ยังไม่จบ
   shortcut: รับเฉพาะข้อความตัวอักษร (รูปใน LINE ยังไม่รับ) · จำกัด 5 งาน/ชั่วโมง/คน กันสแปม — ย้ายไปฐานข้อมูลเมื่อมีหลาย instance */
export const lineTickets = new Map();   // lineId → เวลาที่เปิดงานล่าสุด[]
export const LINE_HELP = 'พิมพ์ "แจ้ง <ปัญหาที่พบ>" เพื่อแจ้งงาน หรือ "สถานะ" เพื่อดูงานของคุณ';
export async function handleLineEvent(ev) {
  if (ev.type !== 'message' || ev.message?.type !== 'text' || !ev.source?.userId) return;
  const text = ev.message.text.trim(), lineId = ev.source.userId, tok = ev.replyToken, say = m => replyLine(tok, m);
  if (/^\d{6}$/.test(text)) {
    const hit = lineCodes.get(text);
    if (!hit || Date.now() - hit.at > 600000) return say('รหัสไม่ถูกต้องหรือหมดอายุ — กดเชื่อมต่อ LINE ในหน้าเว็บเพื่อขอรหัสใหม่');
    lineCodes.delete(text);
    try {
      await pool.query('update users set line_user_id = null where line_user_id = $1', [lineId]);   // LINE เดียวผูกได้บัญชีเดียว
      const { rows: [u] } = await pool.query('update users set line_user_id = $2 where id = $1 returning name', [hit.uid, lineId]);
      return say(`เชื่อมต่อ LINE กับบัญชี ${u.name} แล้ว จากนี้การแจ้งเตือนงานจะส่งมาที่นี่\n${LINE_HELP}`);
    } catch (err) { console.error('line:', err.message); return say('ระบบยังไม่พร้อมเชื่อมต่อ LINE (ผู้ดูแลต้องรัน migration 007)'); }
  }
  const { rows: [u] } = await pool.query("select * from users where to_jsonb(users)->>'line_user_id' = $1 and removed = false", [lineId]);
  if (!u) return say('ยังไม่ได้เชื่อมต่อบัญชี — เข้าเว็บ Guru IT Service Desk › ฉัน › แก้ไขข้อมูลของฉัน › เชื่อมต่อ LINE แล้วพิมพ์รหัส 6 หลักที่นี่');
  if (text === 'สถานะ') {
    const { rows } = await pool.query("select id, subject, status from tickets where to_jsonb(tickets)->>'deleted_at' is null and status <> 'closed' and (customer_id = $1 or assignee_id = $2) order by created_at desc limit 5", [u.customer_id, u.id]);
    return say(rows.length ? rows.map(r => `${r.id} ${r.subject} — ${STATUS_TH[r.status] ?? r.status}`).join('\n') : 'ไม่มีงานที่ยังไม่จบ');
  }
  const m = /^แจ้ง(?:เหตุ|ปัญหา)?\s+([\s\S]+)$/.exec(text);
  if (!m) return say(LINE_HELP);
  if (u.role !== 'customer') return say('การแจ้งงานผ่าน LINE ใช้ได้เฉพาะบัญชีลูกค้า — ทีมงานเปิดงานในหน้าเว็บ');
  const recent = (lineTickets.get(lineId) ?? []).filter(t => Date.now() - t < 3600000);
  if (recent.length >= 5) return say('แจ้งงานบ่อยเกินไป — กรุณารอสักครู่ หรือโทรหาทีมงาน');
  const desc = m[1].trim().slice(0, 2000), first = desc.split('\n')[0].trim();
  const id = await openTicketTx(u, { type: 'service', customerId: u.customer_id, location: null, category: 'other',
    subject: first.length > 60 ? `${first.slice(0, 57)}…` : first, priority: 'medium', siteId: u.site_id }, desc, [], null);
  lineTickets.set(lineId, [...recent, Date.now()]);
  return say(id ? `รับเรื่องแล้ว เลขงาน ${id} — ทีมงานจะติดต่อกลับ ติดตามได้ด้วยคำว่า "สถานะ"` : 'เปิดงานไม่สำเร็จ ลองใหม่อีกครั้ง');
}
