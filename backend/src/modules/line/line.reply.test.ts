import { test } from 'node:test';
import assert from 'node:assert';
import { replyPlan, modePerms, safeReply, AI_MAX_REPLIES, SECURITY_RE } from './line.flow.ts';

test('เอไอตอบเอง: ทำตามโหมด และเงียบเมื่อคนรับช่วงแล้ว', () => {
  const x = { allowGreet: true, allowReply: true, open: true, staffIn: false, sent: 0, isText: true };
  assert.equal(replyPlan(x), 'ai');
  assert.equal(replyPlan({ ...x, allowGreet: false, allowReply: false }), 'none');   // เก็บข้อมูลอย่างเดียว / ปิด / ล็อกพัก
  assert.equal(replyPlan({ ...x, allowReply: false }), 'greet');
  assert.equal(replyPlan({ ...x, allowReply: false, sent: 1 }), 'none');
  assert.equal(replyPlan({ ...x, isText: false }), 'none');   // รูปแรกของงาน รอข้อความตัวอักษร
  assert.equal(replyPlan({ ...x, isText: false, sent: 1 }), 'ai');   // เอไอคุยอยู่แล้ว ลูกค้าส่งรูปตามมา = ตอบต่อ
  for (const stop of [{ open: false }, { staffIn: true }, { sent: AI_MAX_REPLIES }]) assert.equal(replyPlan({ ...x, ...stop }), 'none');
});

test('เอไอตอบเอง: ด่านตรวจคำตอบก่อนส่ง', () => {
  assert.ok(SECURITY_RE.test('โดนข้อความเรียกค่าไถ่ขึ้นหน้าจอครับ') && !SECURITY_RE.test('เครื่องพิมพ์พิมพ์ไม่ออก'));
  assert.ok(safeReply('ที่หน้าเครื่องปริ้นขึ้นข้อความอะไรไหมครับ'));
  assert.ok(safeReply('ลอง restart เราเตอร์ดูก่อนนะครับ'));
  for (const bad of [null, '', 'ปิดแล้วเปิด \u0440\u043euter ใหม่ครับ', 'รบกวนแจ้งรหัสผ่านด้วยครับ', 'ลองปิดแอนติไวรัสก่อนครับ', 'เดี๋ยวผมรีโมทเข้าไปดูให้ครับ', 'ก'.repeat(601)]) assert.ok(!safeReply(bad), String(bad));
});

test('modePerms: แต่ละโหมดทำได้เท่าที่กำหนด', () => {
  const p = (mode: string, enabled = true) => modePerms({ enabled, mode });
  assert.deepEqual([p('collect').allowGreet, p('collect').allowReply, p('collect').allowSolve], [false, false, false]);
  assert.deepEqual([p('greet').allowGreet, p('greet').allowReply, p('greet').allowSolve], [true, false, false]);
  assert.deepEqual([p('normal').allowGreet, p('normal').allowReply, p('normal').allowSolve], [true, true, true]);
  assert.deepEqual([p('full').allowGreet, p('full').allowReply, p('full').allowSolve], [true, true, true]);
  for (const m of ['collect', 'greet', 'normal', 'full']) assert.deepEqual([p(m, false).allowGreet, p(m, false).allowReply, p(m, false).allowSolve, p(m, false).askCompany], [false, false, false, false]);
});
