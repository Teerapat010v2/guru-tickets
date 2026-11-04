// สำรองข้อมูลทุกตารางเป็นไฟล์ JSON: node --env-file=.env scripts/backup.ts [โฟลเดอร์ปลายทาง]
// ใช้กับฐานข้อมูลไหนก็ได้ที่ DATABASE_URL ชี้ (เครื่องนี้ หรือ Supabase จริง — ใส่ DATABASE_URL ของ guru_app ในหน้าต่างคำสั่งชั่วคราว) · ผลลัพธ์อยู่ใน backups/ (ไม่ขึ้น git)
// ข้ามตารางที่เป็นข้อมูลชั่วคราว (sessions, password_resets) · ไฟล์มีรหัสผ่านแบบแฮชและข้อมูลลูกค้า เก็บให้ปลอดภัย
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { sslFor } from '../src/database/ssl.ts';

const SKIP = new Set(['sessions', 'password_resets']);
const url = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
if (!url) { console.error('ไม่มี DATABASE_URL'); process.exit(1); }
url.searchParams.delete('sslmode');
const pool = new pg.Pool({ connectionString: url.toString(), ssl: sslFor(url.hostname) });
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
const dir = join(process.argv[2] ?? join(import.meta.dirname, '..', '..', 'backups'), `guru-backup-${stamp}`);
mkdirSync(dir, { recursive: true });
const { rows: tables } = await pool.query("select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name");
const counts: Record<string, number> = {};
for (const { table_name: t } of tables) {
  if (SKIP.has(t)) continue;
  const { rows } = await pool.query(`select * from "${t}"`);
  writeFileSync(join(dir, `${t}.json`), JSON.stringify(rows));
  counts[t] = rows.length;
}
writeFileSync(join(dir, '_manifest.json'), JSON.stringify({ at: new Date().toISOString(), tables: counts }, null, 1));
console.log(`สำรองแล้ว → ${dir}`);
console.log(Object.entries(counts).map(([t, n]) => `${t}: ${n}`).join('\n'));
await pool.end();
