import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../../database/pool.ts';
import { openTicketTx } from './ticket.service.ts';

// ผู้เรียกที่อยู่ในธุรกรรมแล้ว (งานจาก LINE) ต้องไม่ขอการเชื่อมต่อเพิ่ม — เคยทำให้ทั้งระบบค้างตอนหลายแชทเข้าพร้อมกัน
test('openTicketTx ใช้ client ที่ส่งมา ไม่ขอการเชื่อมต่อใหม่', async t => {
  t.mock.method(pool, 'connect', () => { throw new Error('ขอการเชื่อมต่อเส้นที่สอง'); });
  const sql: string[] = [];
  const c = { query: async (q: string) => { sql.push(q); return /max\(substr/.test(q) ? { rows: [{ n: '1050' }], rowCount: 1 } : { rows: [], rowCount: 0 }; } };
  const id = await openTicketTx({ id: 'ubot-line', name: 'LINE', role: 'admin' }, { type: 'service', customerId: 'C1', siteId: null, location: null, subject: 'x', category: 'other', priority: 'medium' }, 'รายละเอียด', [], undefined, false, c);
  assert.equal(id, 'T-1050');
  assert.ok(sql.some(q => /^insert into tickets/.test(q)));
  assert.ok(!sql.some(q => /^(begin|commit)$/i.test(q)));   // ผู้เรียกเป็นคนปิดธุรกรรม
});
