import { pool } from '../../database/pool.ts';

/* ชื่อเล่นเขียนแยกจากข้อมูลหลัก: ยังไม่รัน migration 006 ก็บันทึกอย่างอื่นได้ (คืน false เมื่อมีชื่อเล่นแต่ยังไม่มีคอลัมน์) */
export async function setNick(id, nick) {
  try { await pool.query('update users set nickname = $2 where id = $1', [id, nick || null]); return true; }
  catch (err) { if (err.code === '42703') return !nick; throw err; }
}
