import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanMapUrl } from './map-url.ts';

test('ลิงก์แผนที่: ว่างได้ ตัดช่องว่างหัวท้าย', () => {
  assert.equal(cleanMapUrl(''), '');
  assert.equal(cleanMapUrl(undefined), '');
  assert.equal(cleanMapUrl('   '), '');
  assert.equal(cleanMapUrl('  https://maps.app.goo.gl/abc123  '), 'https://maps.app.goo.gl/abc123');
});

test('ลิงก์แผนที่: รับ http/https ของบริการแผนที่ทั่วไป', () => {
  for (const u of ['https://www.google.com/maps/place/Guru+IT/@13.69,100.47,17z', 'https://maps.apple.com/?q=Guru', 'https://waze.com/ul?ll=13.69,100.47', 'http://example.com/map'])
    assert.equal(cleanMapUrl(u), u);
});

test('ลิงก์แผนที่: ปฏิเสธโปรโตคอลอันตราย ข้อความธรรมดา และลิงก์ที่มีช่องว่าง', () => {
  for (const u of ['javascript:alert(1)', 'data:text/html,<script>1</script>', 'ftp://x.com/a', 'file:///c:/x', 'ที่อยู่บริษัท', 'maps.google.com/x', 'https://a b.com', 'https://x.com/' + 'a'.repeat(500)])
    assert.equal(cleanMapUrl(u), null, u.slice(0, 30));
});
