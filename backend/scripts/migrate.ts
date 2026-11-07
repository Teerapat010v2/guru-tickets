// รัน migration ที่ค้างทั้งหมด (db/migrations/run-all-pending.sql) ด้วยบัญชี postgres — ผู้ใช้ของแอป (guru_app) แก้โครงสร้างตารางไม่ได้
// ใช้: npm run migrate (ถามรหัสผ่าน postgres) · หรือ PGPASSWORD=... npm run migrate · รันซ้ำได้ปลอดภัย (ทุกคำสั่งเป็น IF NOT EXISTS) · ล้มกลางทาง = ไม่บันทึกอะไร
// อ่านเครื่อง/พอร์ต/ชื่อฐานจาก DATABASE_URL ใน .env · เปลี่ยนบัญชีด้วย MIGRATE_USER
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { sslFor } from '../src/database/ssl.ts';

const app = new URL(process.env.DATABASE_URL ?? '');
const user = process.env.MIGRATE_USER || 'postgres', database = app.pathname.slice(1);

function ask(prompt: string): Promise<string> {
  return new Promise(resolve => {
    if (!process.stdin.isTTY) return resolve('');
    process.stdout.write(prompt);
    let s = '';
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    process.stdin.on('data', function on(c: string) {
      for (const ch of c) {
        if (ch === '\r' || ch === '\n') { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', on); process.stdout.write('\n'); return resolve(s); }
        if (ch === '\u0003') process.exit(1);
        if (ch === '\b' || ch === '\u007f') s = s.slice(0, -1); else s += ch;   // ไม่แสดงตัวอักษรที่พิมพ์
      }
    });
  });
}

const password = process.env.PGPASSWORD || await ask(`รหัสผ่านของ ${user} (${app.hostname}:${app.port}/${database}): `);
if (!password) { console.error('ไม่มีรหัสผ่าน — ตั้ง PGPASSWORD หรือรันในหน้าต่างที่พิมพ์ได้'); process.exit(1); }

const client = new pg.Client({ host: app.hostname, port: Number(app.port || 5432), database, user, password, ssl: sslFor(app.hostname) });
try { await client.connect(); } catch (e) { console.error(`ต่อฐานข้อมูลไม่ได้: ${e.message}`); process.exit(1); }
try {
  await client.query(readFileSync(new URL('../db/migrations/run-all-pending.sql', import.meta.url), 'utf8'));
} catch (e) {
  console.error(`migration ล้มเหลว (ไม่มีอะไรถูกบันทึก): ${e.message}`);
  await client.end(); process.exit(1);
}

// ตรวจผลจริงจากฐานข้อมูล ไม่เชื่อแค่ว่าคำสั่งไม่ error
const need = [['tickets', 'work_mode', '003'], ['reports', 'checklist', '004'], ['ma_schedules', 'day_of_month', '005'], ['users', 'nickname', '006'], ['users', 'line_user_id', '007'],
  ['reports', 'mailed_at', '008'], ['partners', 'name', '009'], ['assets', 'name', '010'], ['reports', 'km', '011'], ['assets', 'specs', '012'], ['ma_schedules', 'end_time', '013'], ['project_tasks', 'proof', '014'], ['sites', 'map_url', '015'], ['push_subscriptions', 'endpoint', '016'], ['customers', 'onsite_fee', '017'], ['tickets', 'deleted_at', '018'], ['ticket_techs', 'user_id', '019'], ['dm_messages', 'text', '020'], ['expense_claims', 'id', '021'], ['tools', 'id', '022'], ['overtime_logs', 'id', '023']];
const { rows } = await client.query('select table_name t, column_name c from information_schema.columns where table_schema = current_schema()');
const have = new Set(rows.map(r => `${r.t}.${r.c}`));
const missing = need.filter(([t, c]) => !have.has(`${t}.${c}`));
await client.end();
if (missing.length) { console.error('ยังขาด:', missing.map(([t, c, n]) => `${n} ${t}.${c}`).join(', ')); process.exit(1); }
console.log(`migration 002–023 ครบ (${need.length} จุดตรวจผ่าน)`);
