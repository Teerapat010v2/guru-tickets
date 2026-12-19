import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_ID, AUDIO, validAudio, DM_MEDIA, validFile, fileName, DM_FILE } from '../photo/photo.service.ts';

const b64 = 'A'.repeat(200);
test('รหัสไฟล์ในแชทส่วนตัวผ่านรูปแบบ', () => {
  assert.ok(PHOTO_ID.test('dm:m:0123456789ab'));
  assert.ok(PHOTO_ID.test('dm:a:0123456789ab'));
  assert.ok(!PHOTO_ID.test('dm:z:0123456789ab'));
  // รูปรายงานประจำวันโปรเจกต์ = โปรเจกต์:d<รหัสรายงาน>:สุ่ม (project.routes.ts)
  assert.deepEqual(PHOTO_ID.exec('PJbf8c4128:d14:562196c3e8e4')?.slice(1, 4), ['PJbf8c4128', 'd', '14']);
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
test('ตรวจไฟล์แนบในแชท', () => {
  assert.ok(PHOTO_ID.test('dm:f:0123456789ab'));
  assert.ok(validFile(`data:application/pdf;base64,${b64}`));
  assert.ok(validFile('data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,QUJD'));
  assert.ok(!validFile(`data:text/html;base64,${b64}`));
  assert.ok(!validFile(`data:application/x-msdownload;base64,${b64}`));
  assert.equal(fileName('a]b|c:d.pdf'), 'a_b_c_d.pdf');
  assert.ok(DM_FILE.test('[[file:dm:f:0123456789ab:รายงาน.pdf]]'));
});
