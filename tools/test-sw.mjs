// ทดสอบตรรกะของ service worker (frontend/public/sw.js) โดยจำลองสภาพแวดล้อม: node tools/test-sw.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const handlers = {}; const shown = []; const opened = []; const focused = []; const messages = []; let windows = [];
const self = {
  location: { origin: 'https://guru.example' },
  addEventListener: (t, f) => { handlers[t] = f; },
  skipWaiting: () => {}, clients: { claim: async () => {}, matchAll: async () => windows, openWindow: async u => { opened.push(u); } },
  registration: { showNotification: async (title, opts) => { shown.push({ title, opts }); } },
};
vm.runInContext(readFileSync(new URL('../frontend/public/sw.js', import.meta.url), 'utf8'), vm.createContext({ self, URL, JSON, console }));
const run = async (type, ev) => { let p; handlers[type]({ ...ev, waitUntil: x => { p = x; } }); await p; };
const asJson = x => JSON.parse(JSON.stringify(x));   // ผลจาก vm เป็นอ็อบเจกต์ต่างโลก เทียบผ่าน JSON

// 1) แจ้งเตือนเข้า: แสดงหัวข้อ/เนื้อหา/ไอคอน และ tag ของงาน
await run('push', { data: { json: () => ({ title: 'งานใหม่ T-2040', body: 'เครื่องพิมพ์เสีย', url: '/?open=T-2040', tag: 'T-2040' }) } });
assert.equal(shown[0].title, 'งานใหม่ T-2040'); assert.equal(shown[0].opts.body, 'เครื่องพิมพ์เสีย'); assert.equal(shown[0].opts.tag, 'T-2040'); assert.equal(shown[0].opts.renotify, true);
assert.deepEqual(asJson(shown[0].opts.data), { url: '/?open=T-2040' }); assert.match(shown[0].opts.icon, /icon-192/);
// 2) ข้อมูลเสีย/ว่าง: ยังแสดงแจ้งเตือนทั่วไป ไม่ล้ม
await run('push', { data: { json: () => { throw new Error('bad'); }, text: () => 'ข้อความดิบ' } });
assert.equal(shown[1].title, 'Guru IT Service Desk'); assert.equal(shown[1].opts.body, 'ข้อความดิบ');
await run('push', { data: null }); assert.equal(shown[2].opts.body, '');
// 3) แตะแจ้งเตือนตอนไม่มีหน้าเว็บเปิด: เปิดหน้าใหม่ที่ลิงก์ตรงงาน
let closed = 0; const note = url => ({ close: () => { closed++; }, data: { url } });
await run('notificationclick', { notification: note('/?open=T-2040') });
assert.deepEqual(asJson(opened), ['https://guru.example/?open=T-2040']); assert.equal(closed, 1);
// 4) แตะตอนมีหน้าเว็บเปิดอยู่: ดึงหน้านั้นมาข้างหน้าและส่งข้อความให้เปิดงาน (ไม่เปิดหน้าใหม่) · ข้ามหน้าของเว็บอื่น
const mk = (url, tag) => ({ url, focus: async () => { focused.push(tag); }, postMessage: m => messages.push({ tag, m }) });
windows = [mk('https://other.example/', 'other'), mk('https://guru.example/?x=1', 'mine')]; opened.length = 0;
await run('notificationclick', { notification: note('/?open=T-9') });
assert.deepEqual(asJson(focused), ['mine']); assert.deepEqual(asJson(messages), [{ tag: 'mine', m: { type: 'open', url: 'https://guru.example/?open=T-9' } }]); assert.equal(opened.length, 0);
// 5) แจ้งเตือนที่ไม่มีลิงก์: เปิดหน้าแรก
windows = []; await run('notificationclick', { notification: { close() {}, data: null } }); assert.equal(opened.at(-1), 'https://guru.example/');
console.log('sw: ผ่านทั้งหมด');
