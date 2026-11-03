import { pool } from '../database/pool.ts';

// มีคอลัมน์จาก migration นั้นแล้วหรือยัง — จำผลที่ "มีแล้ว" ไว้ตลอด (คอลัมน์ไม่หายไปเอง) ส่วน "ยังไม่มี" ตรวจใหม่ทุก 60 วินาที (เผื่อเพิ่งรัน migration)
// ใช้ให้โค้ดทำงานได้ทั้งก่อนและหลังรัน migration (ผู้ใช้ของแอปแก้โครงสร้างตารางไม่ได้ ต้องรันด้วยบัญชี postgres)
const seen: Record<string, true | number> = {};
export async function schemaHas(table: string, column: string): Promise<boolean> {
  const k = `${table}.${column}`, c = seen[k];
  if (c === true) return true;
  if (typeof c === 'number' && Date.now() - c < 60_000) return false;
  const ok = (await pool.query('select 1 from information_schema.columns where table_name = $1 and column_name = $2', [table, column])).rowCount > 0;
  seen[k] = ok ? true : Date.now();
  return ok;
}
