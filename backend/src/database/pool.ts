import pg from 'pg';
import { sslFor } from './ssl.ts';

// ตัด ?sslmode=… ออกจาก URL: pg แปลค่านี้เป็นการตรวจใบรับรองเข้มงวดแล้วทับค่า ssl ที่เราตั้ง
const url = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
url?.searchParams.delete('sslmode');
export const pool = new pg.Pool({ connectionString: url?.toString(), ssl: url ? sslFor(url.hostname) : undefined });
// การเชื่อมต่อที่ว่างอยู่หลุด (Postgres รีสตาร์ต/ตัดการเชื่อมต่อ): จดไว้ pool ต่อใหม่เอง — ไม่ดักไว้ = backend ล่มทั้งตัว (เคยเกิด 1 ธ.ค.)
pool.on('error', err => console.error('db: การเชื่อมต่อที่ว่างหลุด', err.message));

// บันทึกตรวจสอบ (เพิ่มอย่างเดียว) — q คือ pool หรือ client ของธุรกรรม
export const audit = (q, me, action, detail = null) =>
  q.query('insert into audit_log (actor_name, role, action, detail) values ($1, $2, $3, $4)', [me.name, me.role, action, detail]);

// ทำหลายคำสั่งเป็นชุดเดียว: ถ้าขั้นใดพัง ไม่บันทึกครึ่งๆ กลางๆ
export async function inTx(fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
