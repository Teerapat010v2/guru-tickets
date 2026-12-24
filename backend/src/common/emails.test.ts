import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitEmails } from './emails.ts';
import { EMAIL } from '../config.ts';

test('แยกหลายอีเมลในช่องเดียว', () => {
  assert.deepEqual(splitEmails('a@x.com, B@X.com; c@y.co  d@z.org'), ['a@x.com', 'b@x.com', 'c@y.co', 'd@z.org']);
  assert.deepEqual(splitEmails('a@x.com,a@x.com'), ['a@x.com']);   // ไม่ซ้ำ
});
test('ข้ามค่าว่างและค่าที่ไม่ใช่อีเมล', () => {
  assert.deepEqual(splitEmails(''), []); assert.deepEqual(splitEmails(null), []); assert.deepEqual(splitEmails(undefined), []);
  assert.deepEqual(splitEmails('ไม่มี, abc, a@b, x@y.co'), ['x@y.co']);
});

// อีเมลไปอยู่ในหน้าเว็บของหัวหน้า/ผู้ดูแล: ห้ามมีเครื่องหมายที่แฝง HTML ได้
test('EMAIL ไม่รับเครื่องหมายคำพูดและวงเล็บแหลม', () => {
  for (const ok of ['a@x.com', "o'brien@x.co.th", 'a.b+c@x-y.co']) assert.ok(EMAIL.test(ok), ok);
  for (const bad of ['a"><img/src=x/onerror=1>@x.co', '<a@x.co', 'a@x.co">', 'a@x']) assert.ok(!EMAIL.test(bad), bad);
});
