import assert from 'node:assert/strict';
import { clientIp, send } from './http.ts';

const req = (remote: string, headers: Record<string, string> = {}) => ({ socket: { remoteAddress: remote }, headers }) as any;

// proxy ในเครื่อง (loopback) + X-Real-IP ที่ Caddy ตั้ง = ใช้ค่านั้น
assert.equal(clientIp(req('127.0.0.1', { 'x-real-ip': '203.0.113.7' })), '203.0.113.7');
assert.equal(clientIp(req('::ffff:127.0.0.1', { 'x-real-ip': '2001:db8::1' })), '2001:db8::1');
// ไม่มี/ผิดรูปแบบ = ใช้ที่อยู่ของ socket
assert.equal(clientIp(req('127.0.0.1')), '127.0.0.1');
assert.equal(clientIp(req('127.0.0.1', { 'x-real-ip': '<script>' })), '127.0.0.1');
// ต่อตรงจากเครื่องอื่น: ปลอม header ทุกแบบก็ไม่เชื่อ
for (const h of ['x-real-ip', 'cf-connecting-ip', 'x-forwarded-for']) assert.equal(clientIp(req('192.168.78.99', { [h]: '1.2.3.4' })), '192.168.78.99', h);
console.log('clientIp ok');

// ข้อมูลที่แปลงเป็น JSON ไม่ได้: ต้อง error ก่อนส่งหัว เพื่อให้ server ยังตอบ 500 ได้ (ไม่ล่มทั้งโปรเซส)
const loop: any = {}; loop.self = loop; let wrote = 0;
assert.throws(() => send({ writeHead: () => wrote++, end: () => wrote++ }, 200, loop));
assert.equal(wrote, 0);
