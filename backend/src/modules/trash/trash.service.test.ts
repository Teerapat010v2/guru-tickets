import { test } from 'node:test';
import assert from 'node:assert/strict';
import { purgeTicket } from './trash.service.ts';

// ลบงานถาวรที่มีแชท LINE ผูกอยู่: ต้องปลดแชทก่อนลบงาน (ไม่งั้นฐานข้อมูลปฏิเสธ line_cases_ticket_id_fkey) และต้องไม่ลบแชททิ้ง
test('purgeTicket ปลดแชท LINE ก่อนลบงาน และเก็บแชทไว้', async () => {
  const sql: string[] = [];
  await purgeTicket({ query: async (s: string) => { sql.push(s); return { rows: [] }; } }, 'T-1');
  const unlink = sql.findIndex(s => /update line_cases set ticket_id = null/.test(s));
  const del = sql.findIndex(s => /delete from tickets/.test(s));
  assert.ok(unlink >= 0 && unlink < del);
  assert.ok(!sql.some(s => /delete from line_cases/.test(s)));
});
