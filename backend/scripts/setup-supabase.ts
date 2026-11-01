// ตั้งฐานข้อมูลบน Supabase (หรือ Postgres คลาวด์อื่น) ครั้งเดียว รันซ้ำได้: โหลดโครงสร้าง + migration + สร้างผู้ใช้ guru_app สิทธิ์จำกัด
// ใช้: ADMIN_DATABASE_URL='postgresql://postgres.<ref>:<รหัส>@<host>:5432/postgres' npm run setup-supabase
// ต้องเป็นลิงก์ Session pooler (พอร์ต 5432) หรือ Direct · ไม่ใช้ Transaction pooler (6543)
// ลิงก์ที่พิมพ์ออกมาท้ายสคริปต์คือ DATABASE_URL ของแอป — คัดลอกใส่ Render ทันที (ไม่ถูกบันทึกที่ไหน)
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { sslFor } from '../src/database/ssl.ts';

const raw = process.env.ADMIN_DATABASE_URL ?? '';
if (!raw) { console.error('ตั้ง ADMIN_DATABASE_URL (ลิงก์เชื่อมต่อของผู้ใช้ postgres จากหน้า Connect ใน Supabase)'); process.exit(1); }
const admin = new URL(raw);
if (admin.port === '6543') { console.error('ลิงก์นี้เป็น Transaction pooler (6543) — ใช้ Session pooler (5432) หรือ Direct แทน'); process.exit(1); }
admin.searchParams.delete('sslmode');
const file = name => readFileSync(new URL(`../db/${name}`, import.meta.url), 'utf8');

const c = new pg.Client({ connectionString: admin.toString(), ssl: sslFor(admin.hostname) });
try { await c.connect(); } catch (e) { console.error(`ต่อฐานข้อมูลไม่ได้: ${e.message}`); process.exit(1); }

try {
  // ผู้ใช้ของแอป: อ่าน/เขียนข้อมูลได้ สร้างหรือลบตารางไม่ได้ · รหัสสุ่มใหม่ทุกครั้งที่รัน · สร้างก่อนโหลดตาราง เพราะ schema/migration มี GRANT ... TO guru_app
  const pw = randomBytes(24).toString('base64url');
  const { rows: [r] } = await c.query("select count(*)::int n from pg_roles where rolname = 'guru_app'");
  await c.query(`${r.n ? 'alter' : 'create'} role guru_app with login password '${pw}'`);
  const { rows: [t] } = await c.query("select count(*)::int n from information_schema.tables where table_schema = 'public' and table_name = 'users'");
  if (t.n === 0) { await c.query(file('schema.sql')); console.log('โหลดโครงสร้างตารางแล้ว'); } else console.log('มีตารางอยู่แล้ว ไม่โหลดซ้ำ (ข้อมูลเดิมไม่ถูกแตะ)');
  await c.query(file('migrations/run-all-pending.sql')); console.log('รัน migration แล้ว');

  await c.query(`
    grant guru_app to current_user;
    grant usage on schema public to guru_app;
    grant select, insert, update, delete on all tables in schema public to guru_app;
    grant usage, select on all sequences in schema public to guru_app;
    alter default privileges in schema public grant select, insert, update, delete on tables to guru_app;
    alter default privileges in schema public grant usage, select on sequences to guru_app;`);

  // Supabase pooler ใช้ชื่อผู้ใช้รูปแบบ role.<project-ref>
  const ref = decodeURIComponent(admin.username).split('.')[1];
  const app = new URL(admin.toString());
  app.username = ref ? `guru_app.${ref}` : 'guru_app';
  app.password = pw;
  const { rows: [n] } = await c.query("select count(*)::int n from information_schema.tables where table_schema = 'public'");
  console.log(`\nเสร็จแล้ว: ฐานข้อมูลมี ${n.n} ตาราง · ลิงก์ DATABASE_URL ของแอป (คัดลอกใส่ Render ตอนนี้ แล้วล้างหน้าจอ):\n\n${app.toString()}\n`);
} catch (e) {
  console.error(`ไม่สำเร็จ: ${e.message}`); process.exitCode = 1;
} finally {
  await c.end();
}
