import { randomBytes } from 'node:crypto';

// ตรวจว่าเครื่องนี้ติดตั้งตัวช่วย Outlook แล้วหรือยัง: หน้าเว็บขอรหัสครั้งเดียว → เปิด guru-outlook://ping?cb=…&t=รหัส → ตัวช่วย (ถ้ามี) เรียกกลับพร้อมเลขรุ่น → หน้าเว็บถามผล
// shortcut: เก็บในหน่วยความจำ หมดอายุ 5 นาที รีสตาร์ตแล้วหาย — ใช้แค่ช่วงตรวจ/ติดตั้ง
export const TTL = 5 * 60000, MAX = 1000;
const pending = new Map<string, { uid: string; at: number; v: number | null }>();

const sweep = (now: number) => { for (const [k, p] of pending) if (now - p.at >= TTL) pending.delete(k); };

export function newNonce(uid: string, now = Date.now()): string | null {
  sweep(now);
  if (pending.size >= MAX) return null;
  const t = randomBytes(12).toString('hex');
  pending.set(t, { uid, at: now, v: null });
  return t;
}
// ตัวช่วยเรียกกลับ (ไม่มีคุกกี้) — ยอมรับเฉพาะรหัสที่ออกให้ไว้และยังไม่หมดอายุ
export function ack(t: string, v: number, now = Date.now()) {
  const p = pending.get(t);
  if (p && now - p.at < TTL) { p.v = v; console.log(`helper: ack user=${p.uid} v=${v} after=${now - p.at}ms`); }   // บันทึกไว้ไล่ปัญหา "ติดตั้งแล้วเปิดไม่ได้" (ตัวช่วยถูกเรียกจริงไหม)
}
// เฉพาะเจ้าของรหัสถามผลได้ · ยังไม่ตอบ = { v: null } · ไม่มีรหัส/หมดอายุ/ไม่ใช่เจ้าของ = undefined
export function status(t: string, uid: string, now = Date.now()) {
  const p = pending.get(t);
  return p && p.uid === uid && now - p.at < TTL ? { v: p.v } : undefined;
}
