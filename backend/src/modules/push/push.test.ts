import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import webpush from 'web-push';
import { validEndpoint, validKeys } from './push.service.ts';

test('endpoint: รับเฉพาะบริการ push ของเบราว์เซอร์จริงผ่าน https', () => {
  for (const u of ['https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://wns2-par02p.notify.windows.com/w/?token=abc', 'https://web.push.apple.com/QAbc', 'https://android.googleapis.com/gcm/send/abc'])
    assert.equal(validEndpoint(u), u, u);
});

test('endpoint: ปฏิเสธที่อยู่ภายใน/ที่อยู่ที่ไม่ใช่บริการ push (กัน SSRF)', () => {
  for (const u of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://127.0.0.1/x', 'https://169.254.169.254/latest/meta-data', 'https://evil.example.com/x', 'https://fcm.googleapis.com.evil.com/x',
    'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'file:///etc/passwd', 'javascript:alert(1)', '', 'https://' + 'a'.repeat(1100) + '.push.apple.com/x'])
    assert.equal(validEndpoint(u), null, u.slice(0, 40));
  assert.equal(validEndpoint(123), null);
  assert.equal(validEndpoint(undefined), null);
});

test('คีย์ของเครื่อง: base64url เท่านั้น ความยาวสมเหตุสมผล', () => {
  assert.equal(validKeys({ p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' }), true);
  for (const k of [null, {}, { p256dh: 'x', auth: 'y' }, { p256dh: 'a b c d e f g h', auth: 'tBHItJI5svbpez7KI4CCXg' }, { p256dh: 'A'.repeat(300), auth: 'tBHItJI5svbpez7KI4CCXg' }])
    assert.equal(validKeys(k as any), false);
});

test('เข้ารหัสข้อความตามมาตรฐาน Web Push ได้ (VAPID + aes128gcm) โดยไม่ต้องต่อเครือข่าย', () => {
  const ecdh = createECDH('prime256v1'); ecdh.generateKeys();   // คู่กุญแจของ "เบราว์เซอร์"
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: ecdh.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') } };
  const vapid = webpush.generateVAPIDKeys();
  const d = webpush.generateRequestDetails(sub, JSON.stringify({ title: 'งานใหม่', body: 'เครื่องพิมพ์เสีย' }), { vapidDetails: { subject: 'mailto:a@b.co', publicKey: vapid.publicKey, privateKey: vapid.privateKey }, TTL: 60, urgency: 'high' });
  assert.equal(d.method, 'POST');
  assert.equal(d.endpoint, sub.endpoint);
  assert.match(String(d.headers['Content-Encoding']), /aes128gcm/);
  assert.match(String(d.headers.Authorization), /^vapid t=.+, k=.+$/);
  assert.equal(d.headers.Urgency, 'high');
  assert.ok(Buffer.isBuffer(d.body) && d.body.length > 100);   // ข้อความถูกเข้ารหัส ไม่ใช่ข้อความตรงๆ
  assert.ok(!d.body.toString('utf8').includes('เครื่องพิมพ์เสีย'));
});
