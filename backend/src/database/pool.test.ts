import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from './pool.ts';

// Postgres ตัดการเชื่อมต่อที่ว่างอยู่ → pool ส่ง 'error' · ต้องไม่ทำให้ backend ล่ม
test('pool ดัก error ของการเชื่อมต่อที่ว่าง ไม่ทำให้โปรเซสล่ม', () => {
  assert.doesNotThrow(() => pool.emit('error', new Error('terminating connection due to administrator command')));
});
