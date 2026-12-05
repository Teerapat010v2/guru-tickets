import { test } from 'node:test';
import assert from 'node:assert';
import { redact, similarCases } from './line.flow.ts';

test('ตัวอย่างงานเก่า: ตัดข้อมูลลับ และเลือกงานที่คล้ายกัน', () => {
  const r = redact('เมล a.b@x.co.th โทร 081-234-5678 รหัสผ่าน: Abc12345 ไอพี 192.168.1.5');
  for (const s of ['a.b@', '081', 'Abc12345', '192.168']) assert.ok(!r.includes(s), r);
  assert.equal(redact('เข้ารหัสผ่านไม่ได้'), 'เข้ารหัสผ่านไม่ได้');
  const past = [{ subject: 'กล้องวงจรปิดไม่ขึ้นภาพ', resolution: 'เปลี่ยนอะแดปเตอร์' }, { subject: 'เครื่องพิมพ์พิมพ์ไม่ออก', resolution: 'ล้างคิวงานพิมพ์ รีสตาร์ต spooler' }];
  assert.equal(similarCases('ลูกค้า: เครื่องพิมพ์ชั้น 2 พิมพ์ไม่ออกครับ', past)[0], past[1]);
  assert.equal(similarCases('ลูกค้า: สวัสดี', past).length, 0);
});
