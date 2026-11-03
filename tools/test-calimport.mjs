// ทดสอบตัวอ่านไฟล์ปฏิทิน Outlook: node tools/test-calimport.mjs (ต้องคอมไพล์หน้าเว็บก่อน: npm --prefix frontend run build:web)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const ctx = vm.createContext({ Date, Math, Number, String, Object, Array, Set, Infinity, Error, isNaN, console });
vm.runInContext(readFileSync(new URL('../frontend/public/js/calimport.js', import.meta.url), 'utf8') + '\nthis.importCalendarText = importCalendarText;', ctx);
const imp = (n, t, a = '2026-11-01', b = '2026-12-31') => ctx.importCalendarText(n, t, a, b);
const same = x => JSON.parse(JSON.stringify(x));   // ผลจาก vm เป็นอ็อบเจกต์ต่างโลก เทียบโครงสร้างผ่าน JSON
const BS = String.fromCharCode(92);   // "\" ใน ICS: \n คือขึ้นบรรทัด

// 1) เวลา SE Asia (+7), UTC (Z), ทั้งวันหลายวัน, ซ้ำรายสัปดาห์ + EXDATE, ยกเลิก, คร่อมคืน (มี VALARM ซ้อน)
const ics1 = ['BEGIN:VCALENDAR', 'VERSION:2.0',
  'BEGIN:VEVENT', 'UID:a1', 'SUMMARY:ประชุมทีม', 'DTSTART;TZID=SE Asia Standard Time:20261103T090000', 'DTEND;TZID=SE Asia Standard Time:20261103T103000', 'LOCATION:ห้องประชุม 2', `DESCRIPTION:วาระ${BS}nเรื่องงาน MA`, 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a2', 'SUMMARY:UTC meeting', 'DTSTART:20261104T020000Z', 'DTEND:20261104T030000Z', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a3', 'SUMMARY:ลาพักร้อน', 'DTSTART;VALUE=DATE:20261110', 'DTEND;VALUE=DATE:20261113', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a4', 'SUMMARY:ประจำสัปดาห์', 'DTSTART;TZID=SE Asia Standard Time:20261102T140000', 'DTEND;TZID=SE Asia Standard Time:20261102T150000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4', 'EXDATE;TZID=SE Asia Standard Time:20261104T140000', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a5', 'SUMMARY:ยกเลิกแล้ว', 'STATUS:CANCELLED', 'DTSTART:20261105T020000Z', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a6', 'SUMMARY:คร่อมคืน', 'DTSTART;TZID=SE Asia Standard Time:20261120T220000', 'DTEND;TZID=SE Asia Standard Time:20261121T020000', 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT',
  'END:VCALENDAR'].join('\r\n');
const r = imp('x.ics', ics1);
const find = uid => r.filter(e => e.uid === uid);
const tzOffsetMin = -new Date(2026, 10, 3).getTimezoneOffset();   // โซนเวลาของเครื่องที่รันเทสต์
const a1 = find('a1')[0];
assert.equal(a1.date, '2026-11-03'); assert.equal(a1.title, 'ประชุมทีม');
assert.equal(a1.note, 'วาระ\nเรื่องงาน MA\nสถานที่: ห้องประชุม 2');
if (tzOffsetMin === 420) { assert.equal(a1.from, '09:00'); assert.equal(a1.to, '10:30'); const a2 = find('a2')[0]; assert.equal(a2.from, '09:00'); assert.equal(a2.date, '2026-11-04'); }
const a3 = find('a3'); assert.deepEqual(same(a3.map(e => e.date)), ['2026-11-10', '2026-11-11', '2026-11-12']); assert.ok(a3.every(e => e.from === '00:00' && e.to === '23:59'));
const a4 = find('a4').map(e => e.date); assert.deepEqual(same(a4), ['2026-11-02', '2026-11-09', '2026-11-11'], 'WEEKLY MO,WE COUNT=4 ลบ EXDATE 4 พ.ย. -> ' + a4);
assert.equal(find('a5').length, 0, 'ยกเลิกแล้วไม่นำเข้า');
const a6 = find('a6'); if (tzOffsetMin === 420) { assert.equal(a6.length, 2); assert.equal(a6[0].to, '23:59'); assert.equal(a6[1].from, '00:00'); } else assert.ok(a6.length >= 1);   // 22:00-02:00 เวลาไทย คร่อมคืนเฉพาะโซนไทย
assert.ok(new Set(r.map(e => e.id)).size === r.length, 'id ไม่ซ้ำ');

// 2) นำเข้าซ้ำได้ id เดิม (กันนัดซ้ำ)
assert.deepEqual(same(imp('x.ics', ics1).map(e => e.id)), same(r.map(e => e.id)));
// 3) นอกช่วงวันที่ถูกตัด
assert.equal(imp('x.ics', ics1, '2026-12-01', '2026-12-31').filter(e => e.uid === 'a1').length, 0);

// 4) CSV แบบ Outlook (วัน/เดือน/ปี พ.ศ., AM/PM, ข้อความมีลูกน้ำและเครื่องหมายคำพูด)
const csv = 'Subject,Start Date,Start Time,End Date,End Time,All day event,Description,Location\r\n"ติดตั้งเครื่อง, ชั้น 2",5/11/2569,9:00:00 AM,5/11/2569,11:30:00 AM,False,"รายละเอียด ""พิเศษ""",บริษัท A\r\nวันหยุด,6/11/2569,,6/11/2569,,True,,\r\n';
const c = imp('cal.csv', csv);
assert.equal(c.length, 2); assert.equal(c[0].title, 'ติดตั้งเครื่อง, ชั้น 2'); assert.equal(c[0].date, '2026-11-05'); assert.equal(c[0].from, '09:00'); assert.equal(c[0].to, '11:30');
assert.match(c[0].note, /"พิเศษ"/); assert.match(c[0].note, /สถานที่: บริษัท A/); assert.equal(c[1].date, '2026-11-06'); assert.equal(c[1].from, '00:00');
// 5) เดือน/วัน (ตัวเลขตัวที่สอง > 12)
assert.equal(imp('c.csv', 'Subject,Start Date,Start Time,End Date,End Time\r\nA,11/25/2026,14:00,11/25/2026,15:00\r\n')[0].date, '2026-11-25');
// 6) ข้อผิดพลาดที่อ่านออก
assert.throws(() => imp('bad.csv', 'a,b\r\n1,2\r\n'), /Outlook/);
assert.throws(() => imp('empty.ics', 'BEGIN:VCALENDAR\r\nEND:VCALENDAR'), /ไม่พบนัด/);
console.log('calimport: ผ่านทั้งหมด (โซนเวลาของเครื่องทดสอบ UTC' + (tzOffsetMin >= 0 ? '+' : '') + tzOffsetMin / 60 + ')');
