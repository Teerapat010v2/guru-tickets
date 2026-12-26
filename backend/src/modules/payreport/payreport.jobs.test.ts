import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../../database/pool.ts';
import { remindPayReports } from './payreport.jobs.ts';

test('เตือนส่งรายงาน: เฉพาะวันที่ 26 ตั้งแต่ 9 โมงเวลาไทย ช่วง 27 เดือนก่อน – 26 เดือนนี้', async () => {
  let find: any[] = [], made: any[][] = [];
  mock.method(pool, 'query', async (sql: string, p: any[] = []) => {
    if (/from pay_reports/.test(sql)) { find = p; return { rows: [{ id: 'uT' }] }; }
    if (/insert into notifications/.test(sql)) made.push(p);
    if (/line_user_id/.test(sql)) return { rows: p[0].map((id: string) => ({ id, role: 'technician', line: null })) };
    return { rows: [], rowCount: 0 };
  });
  const run = async (at: string) => { find = []; made = []; return remindPayReports(new Date(at)); };
  assert.equal(await run('2026-12-26T08:59:00+07:00'), 0);
  assert.equal(await run('2026-12-25T23:59:00+07:00'), 0);
  assert.equal(await run('2026-12-27T00:01:00+07:00'), 0);   // ยังเป็นวันที่ 26 ตามเวลา UTC
  assert.equal(await run('2026-12-26T09:00:00+07:00'), 1);
  assert.deepEqual(find.slice(0, 2), ['2026-11-27', '2026-12-26']);
  assert.equal(made.length, 1);
  assert.equal(made[0][1], 'uT'); assert.equal(made[0][5], 'me');
  assert.match(made[0][3], /27 พ\.ย\. 2569 – 26 ธ\.ค\. 2569/);
  await run('2027-01-26T12:00:00+07:00');
  assert.deepEqual(find.slice(0, 2), ['2026-12-27', '2027-01-26']);   // ข้ามปี
});
