import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schedOpen, cleanSched as cs2, cleanDays, DAY_TEXT, safeReply, AI_SKIP, liveFrom, isLive, officeHours, parsePostback, parseCommand, menuMessage, urgentMenuMessage, isDayOff, TOPICS, topicReply, buttonAsk, remoteIdIn, PB, openTicketPrompt, ticketOpenedText, statusMessage, reminderText, reminderDue, bkkDay, holidays, companyByDomain, coTokens, thaiShortName } from './line.flow.ts';

// เวลาไทย = UTC+7 → สร้าง Date จากเวลาไทย
const bkk = (s: string) => new Date(`${s}+07:00`);
const none = new Set<string>();

test('เวลาทำการ จ–ศ 9:00–18:00 (เวลาไทย)', () => {
  assert.equal(officeHours(bkk('2026-11-30T09:00:00'), none).open, true);    // จันทร์ 9:00
  assert.equal(officeHours(bkk('2026-11-30T17:59:00'), none).open, true);
  assert.equal(officeHours(bkk('2026-11-30T18:00:00'), none).open, false);   // 18:00 = นอกเวลา
  assert.equal(officeHours(bkk('2026-11-30T08:59:00'), none).open, false);
  assert.equal(officeHours(bkk('2026-12-05T10:00:00'), none).open, false);   // เสาร์
  assert.equal(officeHours(bkk('2026-11-30T10:00:00'), new Set(['2026-11-30'])).open, false);   // วันหยุด
});

test('นอกเวลา: บอกวันทำการถัดไป 9:00', () => {
  assert.equal(officeHours(bkk('2026-11-30T07:30:00'), none).next, 'วันนี้ เวลา 9:00 น.');
  assert.equal(officeHours(bkk('2026-11-30T19:00:00'), none).next, 'พรุ่งนี้ เวลา 9:00 น.');
  assert.equal(officeHours(bkk('2026-12-04T18:30:00'), none).next, 'วันจันทร์ที่ 7 ธ.ค. เวลา 9:00 น.');   // ศุกร์เย็น → จันทร์
  assert.equal(officeHours(bkk('2026-12-05T10:00:00'), none).next, 'วันจันทร์ที่ 7 ธ.ค. เวลา 9:00 น.');   // เสาร์
  assert.equal(officeHours(bkk('2026-12-04T19:00:00'), new Set(['2026-12-07'])).next, 'วันอังคารที่ 8 ธ.ค. เวลา 9:00 น.');
  assert.equal(officeHours(bkk('2026-11-30T23:30:00'), none).next, 'พรุ่งนี้ เวลา 9:00 น.');   // 23:30 ไทย = 16:30 UTC วันเดียวกัน
});

test('วันหยุดจาก env', () => {
  assert.deepEqual([...holidays('2026-12-05, 2026-12-10,bad')], ['2026-12-05', '2026-12-10']);
  assert.equal(holidays('').size, 0);
});

test('ปุ่ม postback: อ่านได้เฉพาะรูปแบบที่ระบบสร้าง', () => {
  assert.deepEqual(parsePostback(PB.open), { act: 'open' });
  assert.deepEqual(parsePostback(PB.status), { act: 'status' });
  assert.deepEqual(parsePostback('gt=solved&t=T-1234'), { act: 'solved', ticket: 'T-1234' });
  assert.equal(parsePostback('gt=solved&t=T-1;drop'), null);
  assert.equal(parsePostback('gt=close&t=T-1'), null);   // ไม่มีปุ่มปิดงานฝั่งลูกค้า
  assert.equal(parsePostback(undefined), null);
});

test('คำสั่งจากปุ่ม (ข้อความที่ลูกค้ากด แล้ว VPS ส่งต่อมา)', () => {
  assert.deepEqual(parseCommand('เปิด Ticket'), { act: 'open' });
  assert.deepEqual(parseCommand(' เปิดticket '), { act: 'open' });
  assert.deepEqual(parseCommand('เปิดทิกเก็ต'), { act: 'open' });
  assert.deepEqual(parseCommand('ดูสถานะ Ticket'), { act: 'status' });
  assert.deepEqual(parseCommand('t-1234 แก้ไขแล้ว'), { act: 'solved', ticket: 'T-1234' });
  assert.equal(parseCommand('เปิด ticket ให้หน่อยครับ เครื่องพัง'), null);   // ข้อความเล่าปัญหา ไม่ใช่การกดปุ่ม
  assert.equal(parseCommand('แก้ไขแล้ว'), null);
  assert.equal(parseCommand(undefined), null);
});

test('การ์ดเปิด Ticket: ปุ่มส่งข้อความ "เปิด Ticket" + quick reply · นอกเวลาบอกเวลาทำการถัดไป', () => {
  const m: any = openTicketPrompt({ open: false, next: 'พรุ่งนี้ เวลา 9:00 น.' });
  assert.equal(m.type, 'flex');
  assert.equal(m.contents.footer.contents[0].action.type, 'message');
  assert.deepEqual(parseCommand(m.contents.footer.contents[0].action.text), { act: 'open' });
  assert.deepEqual(parseCommand(m.quickReply.items[0].action.text), { act: 'open' });
  assert.deepEqual(parseCommand(m.contents.footer.contents[1].action.text), { act: 'status' });
  assert.match(JSON.stringify(m), /นอกเวลาทำการ/);
  assert.ok(m.contents.footer.contents.every(b => b.action.label.length <= 20));
});

test('ข้อความหลังเปิด Ticket: เห็นเลข Ticket · นอกเวลาบอกวันทำการถัดไป · ไม่มีคำขอรหัสผ่าน', () => {
  const a: any = ticketOpenedText('T-2001', { open: true, next: null });
  assert.match(a.text, /T-2001/);
  assert.doesNotMatch(a.text, /รหัสผ่าน/);
  const b: any = ticketOpenedText('T-2001', { open: false, next: 'วันจันทร์ที่ 7 ธ.ค. เวลา 9:00 น.' });
  assert.match(b.text, /นอกเวลาทำการ.*วันจันทร์ที่ 7 ธ.ค. เวลา 9:00 น./s);
  assert.deepEqual(parseCommand(b.quickReply.items[1].action.text), { act: 'solved', ticket: 'T-2001' });
  assert.match((ticketOpenedText('T-9', { open: true, next: null }, true) as any).text, /เปิดอยู่แล้ว/);
});

test('สถานะ Ticket ของลูกค้า', () => {
  const none0: any = statusMessage([], {});
  assert.match(none0.text, /ไม่มี Ticket/);
  const s: any = statusMessage([{ id: 'T-1', subject: 'ปริ้นไม่ได้', status: 'in_progress' }], { in_progress: 'กำลังดำเนินการ' });
  assert.match(s.text, /T-1 ปริ้นไม่ได้ — กำลังดำเนินการ/);
  assert.deepEqual(parseCommand(s.quickReply.items[0].action.text), { act: 'solved', ticket: 'T-1' });
});

test('แจ้งเตือนปิด Ticket: จัดกลุ่มตามผู้รับเรื่อง', () => {
  const t = reminderText('2026-11-30', [
    { id: 'T-1', subject: 'เน็ตหลุด', assignee: 'Teerapat', why: ['ลูกค้ากดแก้ไขแล้ว'] },
    { id: 'T-2', subject: 'Outlook', assignee: 'Teerapat', why: ['บันทึกการแก้ไขแล้ว'] },
    { id: 'T-3', subject: 'กล้อง', assignee: null, why: ['AI อ่านแชทว่าจบแล้ว'] },
  ]);
  assert.match(t, /2 งาน|3 งาน/);
  assert.match(t, /👤 Teerapat \(2\)/);
  assert.match(t, /ยังไม่มีผู้รับเรื่อง \(1\)/);
  assert.ok(t.length <= 4900);
});

test('เริ่มใช้งานจริง 1 ธ.ค. 2026 (ก่อนนั้นไม่ส่งการ์ด/ไม่เตือน)', () => {
  assert.equal(liveFrom(''), '2026-12-01');
  assert.equal(liveFrom('2026-12-03'), '2026-12-03');
  assert.equal(isLive(bkk('2026-11-30T23:59:00'), '2026-12-01'), false);
  assert.equal(isLive(bkk('2026-12-01T00:00:00'), '2026-12-01'), true);
  assert.equal(reminderDue(bkk('2026-11-30T17:00:00'), none, 17), false);    // จันทร์ 30 พ.ย. = ยังไม่เริ่ม
});

test('เวลาส่งแจ้งเตือน 17:00 จ–ศ เท่านั้น', () => {
  assert.equal(reminderDue(bkk('2026-12-07T17:00:00'), none, 17), true);
  assert.equal(reminderDue(bkk('2026-12-07T17:55:00'), none, 17), true);
  assert.equal(reminderDue(bkk('2026-12-07T16:59:00'), none, 17), false);
  assert.equal(reminderDue(bkk('2026-12-05T17:00:00'), none, 17), false);   // เสาร์
  assert.equal(reminderDue(bkk('2026-12-07T17:00:00'), new Set(['2026-12-07']), 17), false);
  assert.equal(bkkDay(bkk('2026-11-30T23:30:00')), '2026-11-30');
});

test('เดาบริษัทจากโดเมนอีเมล', () => {
  const rows = [{ id: 'gcf', refs: 'it@gcfood.com' }, { id: 'web', refs: 'https://www.daos.co.th/th' }, { id: 'free', refs: 'boss@gmail.com' }, { id: 'a', refs: 'x@dup.com' }, { id: 'b', refs: 'y@dup.com' }];
  assert.equal(companyByDomain('Email: kanyanat.ler@gcfood.com', rows), 'gcf');
  assert.equal(companyByDomain('somchai@daos.co.th ครับ', rows), 'web');
  assert.equal(companyByDomain('me@gmail.com', rows), null);       // อีเมลสาธารณะ
  assert.equal(companyByDomain('z@dup.com', rows), null);          // คลุมเครือ
  assert.equal(companyByDomain('z@food.com', rows), null);         // โดเมนต้องตรงทั้งก้อน
  assert.equal(companyByDomain('เข้าเว็บ gcfood.com ไม่ได้', rows), null);   // ไม่ใช่อีเมล
});

test('คำไว้เดาบริษัท: ไทยติดอังกฤษ + ชื่อไทยสั้น', () => {
  assert.deepEqual(coTokens('ผมจากGCFครับ'), ['ผมจาก', 'gcf', 'ครับ']);
  assert.deepEqual(coTokens('Jellie - GCF'), ['jellie', 'gcf']);
  assert.equal(thaiShortName('บริษัท เตชะจรัส ฮอนด้า ออโตโมบิล จำกัด'), 'เตชะจรัส');
  assert.equal(thaiShortName('มูลนิธิ สร้างรอยยิ้ม'), 'สร้างรอยยิ้ม');
  assert.equal(thaiShortName('บริษัท ดี จำกัด'), '');
});

test('ภาพเมนู 4 ปุ่ม: ข้อความที่กดต้องแปลงเป็นหัวข้อ และพื้นที่กดครอบทั้งภาพไม่ซ้อนกัน', () => {
  assert.deepEqual(parseCommand('เมนู'), { act: 'menu' });
  for (const k of Object.keys(TOPICS)) assert.deepEqual(parseCommand(TOPICS[k].text), { act: 'topic', topic: k });
  const m = menuMessage('https://x.test/api/line-menu');
  assert.equal(m.actions.length, 4);
  assert.deepEqual(m.actions.map(a => parseCommand(a.text)?.topic), ['remote', 'urgent', 'general', 'contact']);
  assert.equal(m.actions.reduce((n, a) => n + a.area.width * a.area.height, 0), 1040 * 693);   // ไม่เหลือช่องว่าง ไม่ซ้อนกัน
  assert.equal(TOPICS.urgent.priority, 'urgent');
  const some = menuMessage('https://x.test/api/line-menu', ['contact', 'remote', 'urgent']);   // ปิด "ปัญหาทั่วไป"
  assert.equal(some.baseUrl, 'https://x.test/api/line-menu-m11');
  assert.deepEqual(some.actions.map(a => parseCommand(a.text)?.topic), ['remote', 'urgent', 'contact']);
  assert.equal(some.actions[2].area.x, 260);   // ปุ่มเดี่ยวแถวล่างอยู่กลาง
  assert.equal(menuMessage('https://x.test/api/line-menu', ['general']).baseSize.height, 346);
  assert.equal(menuMessage('https://x.test/api/line-menu', []), null);
});

test('จับเลข RustDesk ID จากคำตอบลูกค้า เบอร์โทรไม่ใช่', () => {
  assert.equal(remoteIdIn('rustdesk 123 456 789 ช่วยดูเครื่องหน่อย'), '123456789');
  assert.equal(remoteIdIn('เลข 1234567890'), '1234567890');
  assert.equal(remoteIdIn('เบอร์ 0812345678'), null);
  assert.equal(remoteIdIn('เครื่องเปิดไม่ติด'), null);
  assert.ok(Object.values(TOPICS).every(t => t.ask.length > 5));
});

test('คำตอบหลังกดปุ่มเมนูสั้น: ข้อความเดียว มีเลขทิกเกตและคำถามต่อ', () => {
  const open = topicReply('T-12', TOPICS.remote.ask, { open: true, next: null });
  assert.ok(open.text.includes('T-12') && open.text.includes(TOPICS.remote.ask) && open.text.split('\n').length === 2);
  assert.ok(open.text.length < 80);
  assert.ok(topicReply('T-12', 'x', { open: false, next: 'พรุ่งนี้ เวลา 9:00 น.' }).text.includes('พรุ่งนี้'));
});

test('เมนูวันหยุด: เสาร์-อาทิตย์/วันหยุดพิเศษ = ปุ่มเดียว แจ้งเหตุด่วน เปิดทิกเกตด่วนออนไซต์', () => {
  assert.equal(isDayOff(new Date('2026-12-12T05:00:00Z')), true);    // เสาร์
  assert.equal(isDayOff(new Date('2026-12-11T05:00:00Z')), false);   // ศุกร์
  assert.equal(isDayOff(new Date('2026-12-11T05:00:00Z'), new Set(['2026-12-11'])), true);
  const m = urgentMenuMessage('https://x/api/line-menu-urgent');
  assert.equal(m.actions.length, 1);
  assert.deepEqual(parseCommand(m.actions[0].text), { act: 'topic', topic: 'urgent' });
});

test('เมนูวันหยุดเรียกดูได้ด้วยคำว่า เมนูวันหยุด', () => {
  assert.deepEqual(parseCommand('เมนูวันหยุด'), { act: 'menu', holiday: true });
  assert.deepEqual(parseCommand('เมนู'), { act: 'menu' });
});

test('คำตอบเอไอ: ไม่อ้างว่าเปลี่ยนรหัสผ่านให้ · ยังตอบวิธีแก้เบื้องต้นได้', () => {
  assert.equal(safeReply('ผมเปลี่ยนรหัสผ่านให้แล้วครับ'), false);
  assert.equal(safeReply('เดี๋ยวผมรีโมทเข้าไปแก้เมลให้ครับ'), false);
  assert.equal(safeReply('ลองปิดเปิดเราเตอร์ดูก่อนนะครับ'), true);
  assert.ok(AI_SKIP.includes('รีเซ็ตรหัสผ่านทุกระบบ'));
});

test('นอกขอบเขตเอไอ: ไม่ตอบ (ตั้งค่าเมล/บัญชี/เซิร์ฟเวอร์) แต่เรื่องพื้นฐานยังตอบ', async () => {
  const { OUT_OF_SCOPE_RE, isSkipReply } = await import('./line.flow.ts');
  for (const t of ['ปลดล็อกบัญชีให้หน่อย', 'ช่วยตั้งค่าอีเมลให้หน่อย', 'เซิร์ฟเวอร์ล่ม']) assert.ok(OUT_OF_SCOPE_RE.test(t), t);
  for (const t of ['ปริ้นเตอร์ปริ้นไม่ออก', 'เน็ตหลุดครับ', 'เครื่องช้ามาก']) assert.ok(!OUT_OF_SCOPE_RE.test(t), t);
  assert.ok(isSkipReply('SKIP') && isSkipReply(' skip\n') && !isSkipReply('ลองรีสตาร์ทดูครับ'));
});

test('ถามเก็บข้อมูล: ครั้งละเรื่องเดียว เฉพาะที่ยังขาด · ไม่มีอะไรต้องถาม = null', async () => {
  const { intakeCat, intakeAsk } = await import('./line.flow.ts');
  assert.equal(intakeCat('ลืมรหัสผ่านเมล'), 'account');
  assert.equal(intakeCat('ช่วยตั้งค่าอีเมลใหม่'), 'mail');
  assert.equal(intakeCat('ขอเพิ่มบัญชีอีเมลพนักงานใหม่ค่ะ'), 'newuser');
  assert.equal(intakeCat('เพิ่มบัญชีเมลใน outlook ไม่ได้'), 'account');
  assert.match(intakeAsk('ลูกค้า: ขอเพิ่มอีเมลพนักงานใหม่ค่ะ', { knownWho: true })!, /ชื่อ-นามสกุลของผู้ใช้ใหม่(?!.* และ)/);
  assert.match(intakeAsk('ลูกค้า: ขอเพิ่มอีเมลพนักงานใหม่ ชื่อ สมชาย ใจดี')!, /อีเมลที่อยากได้/);
  assert.equal(intakeAsk('ลูกค้า: ขอเพิ่ม user Express ชื่อ สมชาย'), null);   // ไม่ใช่เรื่องเมล ไม่ถามชื่ออีเมล
  assert.match(intakeAsk('ลูกค้า: ลบอีเมลพนักงานลาออกให้หน่อย')!, /ที่ให้จัดการ/);
  assert.equal(intakeAsk('ลูกค้า: ลบอีเมล a@b.co ให้หน่อย'), null);
  assert.equal(intakeCat('อยากสั่งซื้อคอม'), 'quote');
  assert.equal(intakeCat('เซิร์ฟเวอร์ล่ม'), 'infra');
  const a = intakeAsk('ลูกค้า: ตั้งค่าเมล')!;   // ขาดทั้งชื่อ/อีเมล และรูปหน้าจอ → ถามเรื่องที่จำเป็นกว่าเรื่องเดียว
  assert.ok(a.includes('อีเมล') && !a.includes('รูปหน้าจอ'));
  const b = intakeAsk('ลูกค้า: ตั้งค่าเมล a@b.co')!;   // บอกอีเมลมาแล้ว → ถามแค่รูป/ข้อความ
  assert.ok(!b.includes('อีเมล') && b.includes('รูปหน้าจอ'));
  assert.ok(!intakeAsk('ลูกค้า: ตั้งค่าเมล', { knownWho: true })!.includes('อีเมล'));   // ระบบรู้จักลูกค้าแล้ว ไม่ถามชื่อ
  assert.ok(intakeAsk('ลูกค้า: ตั้งค่าเมล\nช่าง: ขอรูปหน้าจอ a@b.co')!.includes('อีเมล'));   // ที่ช่าง/เอไอพิมพ์เองไม่นับว่าลูกค้าตอบแล้ว
  assert.notEqual(intakeAsk('ลูกค้า: ตั้งค่าเมล', { seed: 0 }), intakeAsk('ลูกค้า: ตั้งค่าเมล', { seed: 1 }));   // สำนวนสลับตามเลขทิกเก็ต
  assert.equal(intakeAsk('ลูกค้า: พรุ่งนี้ช่างเข้ากี่โมงคะ'), null);   // ไม่รู้ว่าควรถามอะไร ส่งช่างเลย
  assert.equal(intakeAsk('ลูกค้า: ซื้อ user MS Team ใหม่ จำนวน 3 ตัว hr6@a.com hr7@a.com hr9@a.com และยกเลิกต่ออายุอีก 2 ตัว'), null);   // เล่ามายาวแล้ว ไม่ถามซ้ำ
});

test('humanize: คงตัวเลข/ID/อีเมล ไม่ยอมข้อความที่ยาวเกิน มี ** หรือขีดยาว', async () => {
  const { humanizeOk, humanizePrompt } = await import('./line.flow.ts');
  const o = 'ขอเลขเครื่อง หน่อยครับ เลขงาน T-12';
  assert.ok(humanizePrompt(o).includes(o));
  assert.equal(humanizeOk(o, 'ขอเลขเครื่อง ด้วยนะครับ T-12'), true);
  assert.equal(humanizeOk(o, 'ขอเลขเครื่อง ด้วยนะครับ'), false);   // เลข T-12 หาย
  assert.equal(humanizeOk(o, '**ขอเลข** RustDesk ID ด้วยครับ T-12'), false);
  assert.equal(humanizeOk(o, 'ขอเลขเครื่อง ด้วยครับ — T-12'), false);
  assert.equal(humanizeOk(o, null), false);
  assert.equal(humanizeOk(o, o + ' ' + o + ' ' + o), false);
});

test('ลองแล้วไม่หาย → ส่งต่อช่าง · ไม่ส่งคำตอบซ้ำ', async () => {
  const { NOT_FIXED_RE, isRepeat } = await import('./line.flow.ts');
  for (const t of ['ลองแล้วยังไม่ได้ครับ', 'ยังเหมือนเดิมค่ะ', 'ไม่หายเลย', 'ก็ยังปริ้นไม่ออก', 'ลองหมดแล้วค่ะ', 'ทำตามที่บอกแล้วนะคะ แต่ปริ้นไม่ได้']) assert.ok(NOT_FIXED_RE.test(t), t);
  for (const t of ['ได้แล้วครับขอบคุณ', 'ทำตามที่บอกแล้ว ได้แล้วค่ะ', 'เครื่องช้ามาก', 'ปริ้นเตอร์ปริ้นไม่ออก']) assert.ok(!NOT_FIXED_RE.test(t), t);
  const prev = ['ลองปิดเปิดเครื่องพิมพ์ แล้วลบงานค้างในคิวดูก่อนนะครับ'];
  assert.ok(isRepeat('ลองปิดเปิดเครื่องพิมพ์แล้วลบงานค้างในคิวดูนะครับ', prev));
  assert.ok(!isRepeat('ลองเช็กสายแลนที่หลังเครื่องว่าแน่นไหมครับ', prev));
});

test('ความรู้จากไฟล์ md: หยิบหัวข้อที่ตรงกับปัญหา', async () => {
  const { pickKnowledge } = await import('./line.flow.ts');
  const files = [{ name: 'a.md', text: '## จอฟ้า Blue Screen คอมรีสตาร์ทเอง\nถอดอุปกรณ์ USB แล้วเปิดใหม่\n\n## ปริ้นเตอร์ปริ้นไม่ออก งานค้างคิว\nลบงานค้างในคิวพิมพ์' }];
  const r = pickKnowledge('ลูกค้า: คอมจอฟ้าครับ', files);
  assert.ok(r.includes('ถอดอุปกรณ์ USB') && !r.includes('ลบงานค้าง'));
  assert.equal(pickKnowledge('ลูกค้า: ขอใบเสนอราคา', files), '');
});

test('REMOTE_ASK_RE จับคำขอรีโมท', async () => {
  const { REMOTE_ASK_RE } = await import('./line.flow.ts');
  for (const t of ['ไม่ได้เลยค่ะ รีโมทมาดูให้หน่อยค่ะ', 'ขอ remote หน่อย', 'ขอเข้าเครื่องได้ไหม']) assert.ok(REMOTE_ASK_RE.test(t), t);
  for (const t of ['เวิร์ดมีปัญหาค่ะ', 'ปริ้นไม่ออก']) assert.ok(!REMOTE_ASK_RE.test(t), t);
});

test('schedOpen: วัน/เวลา/ช่วงวันที่ ตามเวลาไทย', async () => {
  const { cleanSched, schedOpen } = await import('./line.flow.ts');
  const s = cleanSched({ on: true, days: [1, 2, 3, 4, 5], from: '08:30', to: '17:30', start: '2026-12-01', end: '2026-12-31' });
  const at = (iso: string) => schedOpen(s, new Date(iso));   // ISO มี +07:00 = เวลาไทย
  assert.equal(at('2026-12-14T09:00:00+07:00'), true);    // จันทร์ 09:00
  assert.equal(at('2026-12-14T17:30:00+07:00'), false);   // หมดเวลาพอดี
  assert.equal(at('2026-12-13T09:00:00+07:00'), false);   // อาทิตย์
  assert.equal(at('2027-01-04T09:00:00+07:00'), false);   // พ้นช่วงวันที่
  assert.deepEqual(cleanSched({ days: [9, 'x'], from: '25:00' }), { on: false, days: [1, 2, 3, 4, 5], from: '08:30', to: '17:30', start: '', end: '' });
  assert.equal(schedOpen(cleanSched({ days: [0, 1, 2, 3, 4, 5, 6], from: '22:00', to: '06:00' }), new Date('2026-12-14T23:00:00+07:00')), true);   // ข้ามเที่ยงคืน
  const { HOLIDAY_SCHED_DEF } = await import('./line.flow.ts');
  const h = cleanSched({ on: true }, HOLIDAY_SCHED_DEF);   // เมนูวันหยุดเริ่มต้น = เสาร์–อาทิตย์ทั้งวัน
  assert.equal(schedOpen(h, new Date('2026-12-12T00:10:00+07:00')), true);    // เสาร์ ตี 0:10
  assert.equal(schedOpen(h, new Date('2026-12-13T23:59:00+07:00')), true);    // อาทิตย์ 23:59
  assert.equal(schedOpen(h, new Date('2026-12-15T12:00:00+07:00')), false);   // อังคาร
});

test('MONEY_RE จับเรื่องเงิน/ใบแจ้งหนี้ และไม่จับปัญหาไอทีทั่วไป', async () => {
  const { MONEY_RE } = await import('./line.flow.ts');
  for (const t of ['ขอใบแจ้งหนี้เดือนนี้ค่ะ', 'โอนเงินแล้วนะครับ', 'ขอ invoice หน่อย']) assert.ok(MONEY_RE.test(t), t);
  for (const t of ['คอมค้างครับ', 'ปริ้นเตอร์ไม่ออก', 'เน็ตหลุดบ่อย']) assert.ok(!MONEY_RE.test(t), t);
});

test('วันหยุดพิเศษ: ทิ้งวันที่ผิด เรียงตามวัน วันซ้ำใช้รายการหลังสุด ข้อความว่างใช้ค่าเริ่มต้น', () => {
  assert.deepEqual(cleanDays([{ date: '2026-12-31', text: ' ปิด ', urgent: true }, { date: 'x' }, { date: '2026-12-25', text: '' }, { date: '2026-12-31', text: 'ใหม่' }]),
    [{ date: '2026-12-25', text: DAY_TEXT, urgent: false }, { date: '2026-12-31', text: 'ใหม่', urgent: false }]);
  assert.deepEqual(cleanDays(null), []);
});

test('ตาราง "นอกเวลาทำการ": ปิดในเวลา จ–ศ 9–18 เปิดตอนค่ำและเสาร์อาทิตย์', () => {
  const s = cs2({ on: true, off: true });
  assert.equal(schedOpen(s, bkk('2026-12-22T10:00:00')), false);
  assert.equal(schedOpen(s, bkk('2026-12-22T18:00:00')), true);
  assert.equal(schedOpen(s, bkk('2026-12-22T08:59:00')), true);
  assert.equal(schedOpen(s, bkk('2026-12-26T12:00:00')), true);
});

test('ปุ่มหัวข้อตอบตามข้อความที่ตั้งไว้ · ลูกค้าพิมพ์เรื่องมาก่อนแล้ว ไม่ถามซ้ำว่าเรื่องอะไร', () => {
  assert.equal(buttonAsk('contact', 'จะติดต่อเรื่องอะไรครับ', 'คอมค้างตั้งแต่เช้า'), '');
  for (const d of ['', 'สวัสดีค่ะ', 'มีปัญหาค่ะ', '[ส่งรูปภาพ]']) assert.equal(buttonAsk('contact', 'จะติดต่อเรื่องอะไรครับ', d), 'จะติดต่อเรื่องอะไรครับ', d);
  assert.equal(buttonAsk('remote', 'ขอเลขครับ', 'คอมค้าง'), 'ขอเลขครับ');
  assert.equal(buttonAsk('remote', 'ขอเลขครับ', 'RustDesk 123 456 789'), '');
});

test('เรื่องเงินล้วน = ไม่ตอบ ไม่เปิดทิกเก็ต · มีอาการเสียของเครื่องด้วย = ยังเปิดทิกเก็ต', async () => {
  const { moneyOnly, moneyFollowUp, isMoneySkip, isSkipReply } = await import('./line.flow.ts');
  for (const t of ['ค่าเช่าเซิร์ฟและMAนะคะ', 'โอนแล้วนะคะ', 'ส่งสลิปค่ะ', 'ค่า MA เดือนนี้เท่าไหร่คะ', 'ยังไม่ได้รับใบเสร็จทางเมลค่ะ', 'ค้างชำระค่าเช่าเครื่องกี่เดือนคะ', 'ขอเลขที่บัญชีหน่อยค่ะ', 'ยอด 20,072 บาท', 'ค่าเน็ตเดือนนี้จ่ายแล้วค่ะ', 'INV-01 invoice.pdf'])
    assert.ok(moneyOnly(t), t);
  for (const t of ['พิมพ์ใบแจ้งหนี้ไม่ออกค่ะ', 'โปรแกรมเงินเดือนเข้าไม่ได้', 'ช่วยติดตั้งโปรแกรมเงินเดือนหน่อย', 'ตั้งค่าเน็ตให้หน่อย', 'ช่วยตั้งค่าเซิร์ฟเวอร์', 'โอนไฟล์ไม่ได้', 'โดนไวรัสเรียกเงิน', 'คอมค้างครับ', 'โมบิลใช้ไม่ได้'])
    assert.ok(!moneyOnly(t), t);
  for (const t of ['รบกวนตรวจสอบด้วยนะคะ', 'ของเดือนธันวาคมค่ะ', 'ขอบคุณค่ะ']) assert.ok(moneyFollowUp(t), t);
  for (const t of ['คอมเปิดไม่ติดค่ะ', 'อีกเรื่องค่ะ ปริ้นเตอร์', 'เข้าไม่ได้ค่ะ']) assert.ok(!moneyFollowUp(t), t);
  const f = await import('./line.flow.ts');
  for (const t of ['คอมเปิดไม่ติดค่ะ', 'ช่วยตั้งค่าเน็ต', 'โดนไวรัส']) assert.ok(f.clearlyIT(t), t);
  for (const t of ['ขอสอบถามหน่อยค่ะ', 'เซิร์ฟเดือนนี้ 20,072 นะคะ', 'ส่งบิ้ลมาให้ด้วยค่ะ']) assert.ok(!f.clearlyIT(t), t);
  assert.deepEqual(['{"kind":"money"}', '{"kind":"other"}', '{"kind":"unsure"}', '{}', '', undefined, 'พัง'].map(f.moneyKind), ['money', 'other', 'unsure', 'unsure', 'unsure', 'unsure', 'unsure']);
  // ข้อความตายตัวของเอไอต้องไม่ติดด่านเรื่องเงินเอง
  for (const t of [f.AI_GREET, f.AI_SECURITY]) assert.ok(!f.MONEY_RE.test(t) && !f.PRICE_RE.test(t), t);
  for (const c of ['ลืมรหัส', 'เพิ่มอีเมลใหม่', 'ลบอีเมล', 'ตั้งค่าเมล', 'เซิร์ฟเวอร์ล่ม', 'สั่งซื้อ']) for (let s = 0; s < 4; s++) { const q = f.intakeAsk(`ลูกค้า: ${c}`, { seed: s })!; assert.ok(!f.MONEY_RE.test(q) && !f.PRICE_RE.test(q), q); }
  assert.ok(isMoneySkip('SKIP MONEY') && isSkipReply('SKIP MONEY') && !isMoneySkip('SKIP'));
});
