// ใส่เลข ?v= ท้าย css/js ใน frontend/public/index.html ให้เป็นเวลาแก้ไขล่าสุดของไฟล์เหล่านั้น
// เรียกจาก start.cmd ทุกครั้งที่เปิดระบบ — ไม่ต้องแก้เลขเองหลังแก้ css/js อีก (ไม่เปลี่ยนไฟล์ถ้าเลขเดิมถูกอยู่แล้ว)
import { readFileSync, writeFileSync, statSync } from 'node:fs';
const dir = new URL('../frontend/public/', import.meta.url);
const html = readFileSync(new URL('index.html', dir), 'utf8');
const files = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)\?v=\d+"/g)].map(m => m[1]);
const v = String(Math.max(...files.map(f => Math.floor(statSync(new URL(f, dir)).mtimeMs / 60000)))).padStart(8, '0');
const out = html.replace(/(\b(?:js|css)\/[^"?]+)\?v=\d+/g, `$1?v=${v}`);
if (out !== html) { writeFileSync(new URL('index.html', dir), out); console.log('index.html ?v=', v); }
else console.log('index.html already up to date (?v=' + v + ')');
