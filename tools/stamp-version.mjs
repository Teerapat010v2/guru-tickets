// ใส่เลข ?v= ท้าย css/js ใน frontend/public/index.html ให้เป็นเวลาแก้ไขล่าสุดของไฟล์เหล่านั้น
// เรียกจาก start.cmd ทุกครั้งที่เปิดระบบ — ไม่ต้องแก้เลขเองหลังแก้ css/js อีก (ไม่เปลี่ยนไฟล์ถ้าเลขเดิมถูกอยู่แล้ว)
import { readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
const dir = new URL('../frontend/public/', import.meta.url);
const html = readFileSync(new URL('index.html', dir), 'utf8');
// ข้ามไฟล์ที่ยังไม่ได้ build (เช่น js ไฟล์ใหม่ตอน update.sh รันก่อน tsc) — ไม่งั้นหยุด deploy กลางทาง
const files = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)\?v=\d+"/g)].map(m => m[1]).filter(f => existsSync(new URL(f, dir)));
// STAMP_AFTER = เลขที่ใช้ระหว่าง build (ชี้ไฟล์เก่า) → เลขหลัง build ต้องมากกว่าเสมอ
// (เคยได้เลขเดียวกันเพราะ build เสร็จในนาทีเดียวกับเวลา commit → Cloudflare/เบราว์เซอร์จำไฟล์เก่าไว้ใต้เลขใหม่ 1 ปี = แก้แล้วไม่เห็นผล)
const after = Number(process.env.STAMP_AFTER) || 0;
const v = String(Math.max(after + 1, ...files.map(f => Math.floor(statSync(new URL(f, dir)).mtimeMs / 60000)))).padStart(8, '0');
const out = html.replace(/(\b(?:js|css)\/[^"?]+)\?v=\d+/g, `$1?v=${v}`);
if (out !== html) { writeFileSync(new URL('index.html', dir), out); console.log('index.html ?v=', v); }
else console.log('index.html already up to date (?v=' + v + ')');
