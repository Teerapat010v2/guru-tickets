import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitEmails } from './emails.ts';

test('แยกหลายอีเมลในช่องเดียว', () => {
  assert.deepEqual(splitEmails('a@x.com, B@X.com; c@y.co  d@z.org'), ['a@x.com', 'b@x.com', 'c@y.co', 'd@z.org']);
  assert.deepEqual(splitEmails('a@x.com,a@x.com'), ['a@x.com']);   // ไม่ซ้ำ
});
test('ข้ามค่าว่างและค่าที่ไม่ใช่อีเมล', () => {
  assert.deepEqual(splitEmails(''), []); assert.deepEqual(splitEmails(null), []); assert.deepEqual(splitEmails(undefined), []);
  assert.deepEqual(splitEmails('ไม่มี, abc, a@b, x@y.co'), ['x@y.co']);
});
