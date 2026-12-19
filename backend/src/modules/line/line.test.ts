// node backend/line.test.js
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validSignature, lowQuota } from './line.ts';

const body = Buffer.from('{"events":[]}'), secret = 's3cret';
const sig = createHmac('sha256', secret).update(body).digest('base64');
assert.equal(validSignature(body, sig, secret), true);
assert.equal(validSignature(Buffer.from('{"events":[1]}'), sig, secret), false);   // เนื้อหาถูกแก้
assert.equal(validSignature(body, sig, 'other'), false);                              // secret ผิด
assert.equal(validSignature(body, '', secret), false);                                // ไม่มี header
assert.equal(validSignature(body, sig, ''), false);                                   // ยังไม่ตั้ง secret

// ลิงก์รูปที่ส่งเข้า LINE: ลายเซ็นผูกกับรหัสรูป · ไม่ตั้ง secret = ไม่ยอมเปิดรูปเลย
const { lineImgSig, lineImgOk } = await import('./line.ts');
process.env.LINE_CHANNEL_SECRET = 'img-secret';
const pid = 'T-1098:c12:0123456789ab', s1 = lineImgSig(pid);
assert.equal(s1.length, 32);
assert.equal(lineImgOk(pid, s1), true);
assert.equal(lineImgOk('T-1098:c13:0123456789ab', s1), false);   // รูปอื่นใช้ลายเซ็นนี้ไม่ได้
assert.equal(lineImgOk(pid, s1.slice(0, 31) + (s1[31] === 'A' ? 'B' : 'A')), false);
assert.equal(lineImgOk(pid, ''), false);
delete process.env.LINE_CHANNEL_SECRET; const tok = process.env.LINE_CHANNEL_TOKEN; delete process.env.LINE_CHANNEL_TOKEN;
assert.equal(lineImgOk(pid, s1), false);
if (tok) process.env.LINE_CHANNEL_TOKEN = tok;
console.log('line img sig ok');

// lowQuota: หยุดข้อความไม่จำเป็นเมื่อเหลือน้อยกว่า 20%
assert.equal(lowQuota({ limit: 1000, used: 799 }), false);
assert.equal(lowQuota({ limit: 1000, used: 801 }), true);
assert.equal(lowQuota({ limit: null, used: 5000 }), false);   // ไม่จำกัด
assert.equal(lowQuota(null), false);   // ถามโควต้าไม่ได้ = ปล่อยส่ง

// isLinkCode: ดักเฉพาะรหัสผูก LINE ที่ออกให้จริงและยังไม่หมดอายุ — ตัวเลข 6 หลักอื่นยังไปที่เอไอตามปกติ
import { isLinkCode, lineCodes } from './line.service.ts';
const msg = t => ({ type: 'message', message: { type: 'text', text: t }, source: { userId: 'U1' } });
lineCodes.set('123456', { uid: 'u1', at: Date.now() });
lineCodes.set('654321', { uid: 'u2', at: Date.now() - 600001 });
assert.equal(isLinkCode(msg('123456')), true);
assert.equal(isLinkCode(msg(' 123456 ')), true);
assert.equal(isLinkCode(msg('111111')), false);       // ไม่ได้ออกรหัสนี้
assert.equal(isLinkCode(msg('654321')), false);       // หมดอายุ (เกิน 10 นาที)
assert.equal(isLinkCode(msg('1234567')), false);
assert.equal(isLinkCode({ type: 'message', message: { type: 'image' } }), false);
assert.equal(isLinkCode({ type: 'follow' }), false);
lineCodes.clear();
