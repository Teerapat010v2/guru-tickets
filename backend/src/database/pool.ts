import pg from 'pg';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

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
