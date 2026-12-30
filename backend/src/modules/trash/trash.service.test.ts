import { test } from 'node:test';
import assert from 'node:assert/strict';
import { purgeTicket, purgeCustomer, trashedTicket } from './trash.service.ts';

// ลบงานถาวรที่มีแชท LINE ผูกอยู่: ต้องปลดแชทก่อนลบงาน (ไม่งั้นฐานข้อมูลปฏิเสธ line_cases_ticket_id_fkey) และต้องไม่ลบแชททิ้ง
test('purgeTicket ปลดแชท LINE ก่อนลบงาน และเก็บแชทไว้', async () => {
  const sql: string[] = [];
  await purgeTicket({ query: async (s: string) => { sql.push(s); return { rows: [] }; } }, 'T-1');
  const unlink = sql.findIndex(s => /update line_cases set ticket_id = null/.test(s));
  const del = sql.findIndex(s => /delete from tickets/.test(s));
  assert.ok(unlink >= 0 && unlink < del);
  assert.ok(!sql.some(s => /delete from line_cases/.test(s)));
});

// ลบบริษัทถาวรที่มีคน/กลุ่ม/แชท LINE ผูกอยู่: ปลดแชท ลบการจับคู่ LINE ก่อนลบบริษัท (ไม่งั้น line_contacts_customer_id_fkey)
test('purgeCustomer จัดการ LINE ก่อนลบบริษัท และเก็บแชทไว้', async () => {
  const sql: string[] = [];
  await purgeCustomer({ query: async (s: string) => { sql.push(s); return { rows: [] }; } }, 'C-1');
  const del = sql.findIndex(s => /delete from customers/.test(s));
  for (const re of [/update line_cases set customer_id = null/, /delete from line_contacts/, /delete from line_groups/]) {
    const i = sql.findIndex(s => re.test(s));
    assert.ok(i >= 0 && i < del, String(re));
  }
  assert.ok(!sql.some(s => /delete from line_cases/.test(s)));
});

// รายละเอียดและรูปของงานในถังขยะ: ช่างและลูกค้าเปิดไม่ได้ (ตอบก่อนถามฐานข้อมูล)
test('trashedTicket เปิดได้เฉพาะหัวหน้าทีม/ผู้ดูแล', async () => {
  for (const role of ['technician', 'customer']) assert.equal(await trashedTicket({ id: 'u1', role }, 'T-1'), null);
});
