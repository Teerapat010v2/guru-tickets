import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_ID, AUDIO, validAudio, DM_MEDIA } from '../photo/photo.service.ts';

const b64 = 'A'.repeat(200);
test('รหัสไฟล์ในแชทส่วนตัวผ่านรูปแบบ', () => {
  assert.ok(PHOTO_ID.test('dm:m:0123456789ab'));
  assert.ok(PHOTO_ID.test('dm:a:0123456789ab'));
  assert.ok(!PHOTO_ID.test('dm:z:0123456789ab'));
  assert.ok(DM_MEDIA.test('[[img:dm:m:0123456789ab]]'));
  assert.ok(DM_MEDIA.test('[[aud:dm:a:0123456789ab]]'));
  assert.ok(!DM_MEDIA.test('[[img:A1:t:0123456789ab]]'));
});
test('ตรวจไฟล์เสียง', () => {
  assert.ok(validAudio(`data:audio/webm;codecs=opus;base64,${b64}`));
  assert.ok(validAudio(`data:audio/mp4;base64,${b64}`));
  assert.ok(!validAudio(`data:text/html;base64,${b64}`));
  assert.ok(!validAudio(`data:audio/webm;base64,<script>`));
  assert.ok(!validAudio('x'));
  assert.ok(!AUDIO.test(`data:audio/webm;base64,${'A'.repeat(1400001)}`));
});
