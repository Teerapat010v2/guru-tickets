import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import webpush from 'web-push';
import { pool } from '../../database/pool.ts';

// กุญแจจาก environment (ไม่ต้องใช้ตาราง push_config) — ตั้งก่อนเรียกส่งครั้งแรก
const k = webpush.generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = k.publicKey; process.env.VAPID_PRIVATE_KEY = k.privateKey; process.env.VAPID_SUBJECT = 'mailto:test@example.com';
const { pushToUsers } = await import('./push.service.ts');

const sub = (n: number) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/dev${n}`, p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' });

test('ส่งถึงทุกเครื่องของผู้ใช้ · เครื่องที่ถอนสิทธิ์ (410) ถูกลบ · เครื่องที่ล้มชั่วคราวไม่ถูกลบ', async () => {
  const queries: { sql: string; params: any[] }[] = [];
  mock.method(pool, 'query', async (sql: string, params: any[] = []) => {
    queries.push({ sql, params });
    if (/from push_subscriptions where user_id/.test(sql)) return { rows: [sub(1), sub(2), sub(3)] };
    return { rows: [], rowCount: 1 };
  });
  const sent: any[] = [];
  mock.method(webpush, 'sendNotification', async (s: any, payload: string) => {
    if (s.endpoint.endsWith('dev2')) throw Object.assign(new Error('gone'), { statusCode: 410 });
    if (s.endpoint.endsWith('dev3')) throw Object.assign(new Error('boom'), { statusCode: 500 });
    sent.push({ endpoint: s.endpoint, payload: JSON.parse(payload) });
    return { statusCode: 201 };
  });
  const r = await pushToUsers(['u1', 'u1', ''], { title: 'งานใหม่ T-2040', body: 'เครื่องพิมพ์เสีย', url: '/?open=T-2040', tag: 'T-2040' });
  assert.deepEqual(r, { sent: 1, removed: 1, failed: 1 });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].payload, { title: 'งานใหม่ T-2040', body: 'เครื่องพิมพ์เสีย', url: '/?open=T-2040', tag: 'T-2040' });
  const deletes = queries.filter(q => /delete from push_subscriptions/.test(q.sql));
  assert.equal(deletes.length, 1); assert.match(deletes[0].params[0], /dev2$/);   // ลบเฉพาะเครื่องที่ 410
  mock.restoreAll();
});

test('ไม่มีผู้รับ = ไม่ถามฐานข้อมูล ไม่ส่ง · ฐานข้อมูลล้ม = ไม่ throw (งานหลักต้องไม่ล้มเพราะแจ้งเตือน)', async () => {
  const q = mock.method(pool, 'query', async () => { throw new Error('db down'); });
  const s = mock.method(webpush, 'sendNotification', async () => ({ statusCode: 201 }));
  assert.deepEqual(await pushToUsers([], { title: 'x', body: 'y' }), { sent: 0, removed: 0, failed: 0 });
  assert.equal(q.mock.callCount(), 0);
  assert.deepEqual(await pushToUsers(['u1'], { title: 'x', body: 'y' }), { sent: 0, removed: 0, failed: 0 });
  assert.equal(s.mock.callCount(), 0);
  mock.restoreAll();
});

test('ข้อความยาวเกินถูกตัด (หัวข้อ 120, เนื้อหา 240 ตัวอักษร)', async () => {
  mock.method(pool, 'query', async (sql: string) => (/from push_subscriptions where user_id/.test(sql) ? { rows: [sub(9)] } : { rows: [], rowCount: 1 }));
  let payload: any = null;
  mock.method(webpush, 'sendNotification', async (_s: any, p: string) => { payload = JSON.parse(p); return { statusCode: 201 }; });
  await pushToUsers(['u1'], { title: 'ก'.repeat(500), body: 'ข'.repeat(900) });
  assert.equal(payload.title.length, 120); assert.equal(payload.body.length, 240);
  mock.restoreAll();
});
