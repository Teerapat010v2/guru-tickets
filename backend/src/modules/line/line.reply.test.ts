import { test } from 'node:test';
import assert from 'node:assert';
import { techJob, ruleFails, checkDue, codeSkills, fileSections, fileProblem, teamRules, teamSkills, alwaysChars, moneyOnly, clearlyIT, dropCloser, cutsOthers, RULES_MAX, type AiFile, PASSWORD_RE, PRICE_RE, MONEY_RE, AI_GREET, aiGreet, saidWith, afterMoney, trustKind, toldMatter, asksMatter, humanizeOk, aiDecide, sinceReply, goodStyle, pickKnowledge, remoteIdIn, modePerms, safeReply, AI_MAX_REPLIES, SECURITY_RE, type AiDo, type AiFacts } from './line.ai.ts';

const F = { allowGreet: true, allowReply: true, open: true, staffIn: false, sent: 0, handoff: false, topic: null, money: false, small: false };
test('ตารางกฎเอไอ: ข้อแรกที่ตรงคือคำตัดสิน', () => {
  const T: [AiDo, string, Partial<AiFacts>?][] = [
    ['draft', 'ปริ้นไม่ออกค่ะ'], ['draft', 'มีปัญหาค่ะ'],
    // เงียบ
    ['none', 'ปริ้นไม่ออก', { allowGreet: false }], ['none', 'ปริ้นไม่ออก', { open: false }], ['none', 'ปริ้นไม่ออก', { staffIn: true }],
    ['none', 'ยังไม่ได้ค่ะ', { sent: 1, handoff: true }], ['none', '', { small: true }], ['none', ''],
    // เงินมาก่อนทุกเรื่อง ทุกโหมด
    ['handoff', 'ใบแจ้งหนี้ แล้วก็คอมโดนไวรัส รีโมทด้วย', { money: true }], ['handoff', 'ขอใบเสร็จ', { money: true, allowReply: false }],
    // โหมดรับเรื่อง
    ['greet', 'คอมค้าง', { allowReply: false }], ['none', 'ยังไม่ได้', { allowReply: false, sent: 1 }],
    // ส่งช่าง
    ['security', 'รีโมทมาดูหน่อย โดนไวรัส'], ['handoff', 'รีโมทให้หน่อยค่ะ'], ['handoff', '1 947 018 631', { topic: 'remote' }], ['handoff', 'น้ำรั่วใส่เครื่อง', { topic: 'urgent' }],
    ['handoff', 'ยังไม่หายค่ะ', { sent: 1 }], ['handoff', 'แล้วทำไงต่อ', { sent: AI_MAX_REPLIES }],
    ['handoff', 'ตั้งค่าอีเมลให้หน่อย'], ['handoff', 'ตั้งค่าอีเมลให้หน่อย', { topic: 'general' }],
    // เรื่องรหัส: เงียบทุกโหมด แจ้งช่าง
    ['handoff', 'ลืมรหัสผ่านเข้าเครื่อง'], ['handoff', 'ลืมรหัสค่ะ', { allowReply: false }], ['handoff', 'ทางพนักงานจะไม่ทราบ รหัส email นะคะ\nแล้ว email เปนอะไรคะ ขึ้นตกใจ แทบทุกอัน'], ['draft', 'คอมช้า', { topic: 'general' }],
    ['draft', 'ยังไม่หายค่ะ'], ['draft', '', { sent: 1 }],   // ยังไม่เคยแนะนำ · เอไอคุยอยู่แล้ว ลูกค้าส่งรูปตามมา
  ];
  for (const [want, text, x] of T) assert.equal(aiDecide({ ...F, text, ...x }).do, want, text + JSON.stringify(x ?? {}));
});

test('ตรวจความพร้อม: กฎห้ามพลาดผ่านทุกข้อ · ตรวจทุกวันตั้งแต่ 8:30', () => {
  assert.deepEqual(ruleFails(), []);
  const t = (s: string) => Date.parse(`2026-12-${s}:00+07:00`), boot = t('20T00:00'), ok = (s: string) => ({ at: t(s), ok: true });
  assert.equal(checkDue(null, boot, t('25T08:29')), false);
  assert.equal(checkDue(null, boot, t('25T08:30')), true);
  assert.equal(checkDue(ok('24T08:30'), boot, t('25T00:10')), false);   // ข้ามวันแล้วแต่ยังไม่ 8:30
  assert.equal(checkDue(ok('24T08:30'), boot, t('25T08:30')), true);
  assert.equal(checkDue(ok('25T08:30'), boot, t('25T17:00')), false);   // วันละครั้ง
  assert.equal(checkDue(ok('25T08:30'), t('25T10:00'), t('25T10:01')), true);   // เซิร์ฟเวอร์เปิดใหม่หลังอัปเดต
  assert.equal(checkDue({ at: t('25T08:30'), ok: false }, boot, t('25T08:34')), false);
  assert.equal(checkDue({ at: t('25T08:30'), ok: false }, boot, t('25T08:35')), true);
});

test('ไฟล์กฎและความรู้: หัวข้อที่ใช้ได้ ไฟล์เสีย และกฎของทีมไม่เกินที่โมเดลอ่านไหว', () => {
  assert.ok(Object.values(codeSkills()).every(Boolean));
  const kb = '# คู่มือ\nคำนำ\n## คอมค้าง\nรีสตาร์ท 1 รอบ\n## กฎการตอบของ AI\nห้ามเดา';
  assert.deepEqual(fileSections(kb).map(s => [s.title, s.use]), [['คอมค้าง', true], ['กฎการตอบของ AI', false]]);
  assert.equal(fileProblem({ kind: 'know', text: kb }), null);
  assert.ok(fileProblem({ kind: 'know', text: 'ไม่มีหัวข้อ' })); assert.ok(fileProblem({ kind: 'rule', text: ' ' }));
  const f = (kind: 'rule' | 'know', text: string) => ({ id: 'x', name: 'x', kind, text });
  assert.equal(teamRules([f('know', kb)]), '');
  assert.ok(teamRules([f('rule', 'ก'.repeat(5000))]).length < RULES_MAX + 120);
  assert.match(teamRules([f('rule', 'ข้อหนึ่ง'), f('rule', 'ข้อสอง')]), /ข้อหนึ่ง\nข้อสอง/);
});

test('สกิลและกฎที่ทีมเพิ่มเอง: ใช้ตามคำของลูกค้า และข้ามเรื่องเงิน/รหัสไม่ได้', () => {
  const f = (kind: AiFile['kind'], name: string, text: string, when = '', act?: 'none' | 'handoff'): AiFile => ({ id: name, name, kind, text, when, act });
  const x: AiFacts = { allowGreet: true, allowReply: true, open: true, staffIn: false, sent: 0, handoff: false, money: false, text: '', small: false };
  const mine = [f('block', 'กล้อง', '', 'กล้อง, CCTV'), f('block', 'งานอบรม', '', 'อบรม', 'none')];
  assert.deepEqual(aiDecide({ ...x, text: 'ดู cctv ไม่ได้ค่ะ' }, mine), { do: 'handoff', why: 'กฎที่เพิ่มเอง: กล้อง' });
  assert.equal(aiDecide({ ...x, text: 'ขอตารางอบรมค่ะ' }, mine).do, 'none');
  assert.equal(aiDecide({ ...x, text: 'ปริ้นไม่ออกค่ะ' }, mine).do, 'draft');
  assert.match(aiDecide({ ...x, text: 'อบรม ลืมรหัสผ่านค่ะ' }, mine).why, /รหัสผ่าน/);
  assert.match(aiDecide({ ...x, text: 'ค่าอบรม', money: true }, mine).why, /เรื่องเงิน/);
  for (const s of ['แจ้งโอนค่ะ', 'จ่ายเช็คได้ไหมคะ', 'เช็คยอดให้หน่อยค่ะ', 'เลื่อนจ่ายได้ไหมคะ', 'จ่ายไปแล้วค่ะ']) assert.ok(moneyOnly(s), s);
  for (const s of ['UPS ไม่จ่ายไฟค่ะ', 'เช็คยอดขายในโปรแกรมไม่ได้']) assert.ok(!moneyOnly(s), s);
  const sk = [f('skill', 'สุภาพ', 'พูดสุภาพ'), f('skill', 'ปริ้น', 'ถามรุ่นเครื่อง', 'ปริ้น, พิมพ์')];
  assert.match(teamSkills(sk, 'ลูกค้า: ปริ้นไม่ออก'), /พูดสุภาพ[^]*ถามรุ่นเครื่อง/);
  assert.doesNotMatch(teamSkills(sk, 'ช่าง: ปริ้นได้ไหม\nลูกค้า: เน็ตช้า'), /ถามรุ่นเครื่อง/);
  assert.equal(teamSkills([], 'ลูกค้า: x'), ''); assert.equal(alwaysChars(sk), 'พูดสุภาพ'.length + 1);
  for (const w of ['ค่ะ', 'ก', 'กล้อง, สวัสดี', '']) assert.ok(fileProblem(f('block', 'x', '', w)), w);
  assert.equal(fileProblem(mine[0]), null); assert.ok(fileProblem(f('skill', 'x', 'ก'.repeat(1001), 'กล้อง')));
});

test('บอกว่าเป็นช่างไอทีได้ · ไม่ให้ปิดเราเตอร์ถ้าคนอื่นยังใช้ได้', () => {
  assert.ok(cutsOthers('ลองปิดแล้วเปิดเราเตอร์ใหม่ดูนะครับ', 'wifi ห้องประชุมเข้าไม่ได้ แต่ชั้นอื่นปกตินะ'));
  assert.ok(!cutsOthers('ลองถอดปลั๊กเราเตอร์ทิ้งไว้ 30 วินาที', 'เน็ตใช้ไม่ได้ทั้งชั้นเลย'));
  assert.ok(!cutsOthers('ลองปิดแล้วเปิด Wi-Fi ที่เครื่องใหม่ดูนะครับ', 'เครื่องเดียวค่ะ'));
  assert.ok(safeReply('ผมช่าง IT จาก Guru IT ครับ')); assert.ok(!safeReply('ผมเป็นคนจริงครับ ไม่ใช่บอท')); assert.ok(safeReply('ลองปิดแล้วเปิดใหม่ดูนะครับ'));
});

test('ขอราคา = งานขายต้องเปิดทิกเก็ต · ประโยคปิดท้ายซ้ำ ๆ ถูกตัด', () => {
  for (const s of ['ขอใบเสนอราคากล้อง 4 ตัวค่ะ', 'ขอราคาคอมหน่อยค่ะ', 'quotation please']) assert.ok(clearlyIT(s) && !moneyOnly(s), s);
  for (const s of ['ขอใบเสนอราคากับใบแจ้งหนี้ค่ะ', 'โอนตามใบเสนอราคาไปค่ะ', 'ต้องโอนกี่บาทคะ']) assert.ok(!clearlyIT(s), s);
  assert.equal(dropCloser('ลองปิดแล้วเปิดใหม่ดูนะครับ ได้ผลยังไงบอกได้เลยครับ'), 'ลองปิดแล้วเปิดใหม่ดูนะครับ');
  assert.equal(dropCloser('ลองดูสายว่าแน่นดีหรือเปล่า ถ้าได้ผลยังไงบอกได้เลยครับ'), 'ลองดูสายว่าแน่นดีหรือเปล่าครับ');
  assert.equal(dropCloser('เป็นทั้งออฟฟิศหรือเครื่องเดียวครับ'), 'เป็นทั้งออฟฟิศหรือเครื่องเดียวครับ');
});

test('ถามราคาต่ออายุ/ต่อ MA = เรื่องเงิน เงียบสนิท · ขอใบเสนอราคายังเปิดทิกเก็ต', () => {
  for (const s of ['ต่อ MA ราคาเท่าไหร่คะ', 'ราคาต่อ MA ปีหน้าเท่าไหร่คะ', 'ต่อ MA คิดยังไงคะ', 'ขอราคาต่ออายุโดเมนค่ะ', 'ต่อสัญญาปีหน้ามีส่วนลดไหมคะ', 'ต่ออายุแอนตี้ไวรัสราคาเท่าไหร่คะ', 'MA ปีหน้าราคาเท่าไหร่คะ', 'ค่าต่ออายุโดเมนค่ะ', 'อยากต่อ MA ค่ะ\nราคาเท่าไหร่คะ'])
    assert.ok(moneyOnly(s) && !clearlyIT(s), s);
  for (const s of ['ขอใบเสนอราคาต่อ MA ค่ะ', 'ขอใบเสนอราคาแอนตี้ไวรัส 10 เครื่องค่ะ', 'ขอราคากล้อง 4 ตัวค่ะ', 'quotation ต่อ MA please', 'ต่ออายุ MA แล้วคอมค้างค่ะ ราคาเท่าไหร่คะ']) assert.ok(clearlyIT(s) && !moneyOnly(s), s);
  for (const s of ['ต่อ mac เข้าจอไม่ได้ ราคาแพงด้วย', 'ต่อ wifi ไม่ได้ค่ะ', 'ต่อสัญญาณเน็ตเท่าไหร่ก็ไม่ติด', 'ขอต่ออายุแอนตี้ไวรัสค่ะ']) assert.ok(!moneyOnly(s), s);
});

test('ถามราคา MA เฉย ๆ (ไม่มีคำว่าต่อ) = เงียบสนิท · พูดถึงของอื่น ขอใบเสนอราคา หรือถามวันเข้า ยังเปิดทิกเก็ต', () => {
  for (const s of ['MA ราคาเท่าไหร่คะ', 'ขอราคา MA หน่อยค่ะ', 'ราคา MA', 'MA คิดยังไงคะ', 'MA ปีละเท่าไหร่คะ', 'สอบถามเรื่อง MA หน่อยค่ะ\nราคาเท่าไหร่คะ', 'บริการ MA มีส่วนลดไหมคะ'])
    assert.ok(moneyOnly(s) && !clearlyIT(s), s);
  assert.ok(moneyOnly(saidWith('สวัสดีค่ะ\nสอบถามเรื่อง MA หน่อยค่ะ', 'ราคาเท่าไหร่คะ')));
  for (const before of ['อยากต่อ MA ค่ะ', 'สอบถามเรื่อง MA ค่ะ']) assert.equal(saidWith(before, 'ขอราคากล้อง 4 ตัวค่ะ'), 'ขอราคากล้อง 4 ตัวค่ะ');
  const t0 = performance.now(); for (const s of ['ราคา ', 'MA ', 'ขอ', 'คอม ราคา MA ']) moneyOnly(s.repeat(4000).slice(0, 4000)); assert.ok(performance.now() - t0 < 1000, `ข้อความยาวช้า ${Math.round(performance.now() - t0)} ms`);
  for (const s of ['ขอราคาต่ออายุเมลค่ะ', 'ราคาโปรแกรมแอนตี้ไวรัสต่ออายุเท่าไหร่คะ']) assert.ok(moneyOnly(s), s);
  for (const s of ['อยากต่อ MA ค่ะ\nขอราคากล้อง 4 ตัวค่ะ', 'สอบถามเรื่อง MA ค่ะ\nขอราคาคอม 2 เครื่องค่ะ', 'ขอใบเสนอราคา MA ค่ะ', 'MA ราคาเท่าไหร่คะ ขอใบเสนอราคาด้วยค่ะ', 'เป็นลูกค้า MA ขอราคากล้อง 4 ตัวค่ะ', 'เป็นลูกค้า MA ขอราคาหน่อยค่ะ', 'ขอราคา MA และกล้อง 4 ตัวค่ะ', 'เข้า MA วันที่เท่าไหร่คะ', 'MA เข้าวันที่เท่าไหร่คะ', 'ปริ้นไม่ออกค่ะ\nMA ราคาเท่าไหร่คะ', 'imac ราคาเท่าไหร่คะ'])
    assert.ok(!moneyOnly(s) && clearlyIT(s), s);
});

test('เอกสารเงินหรือค่าใช้จ่ายของงานไอที = เรื่องเงิน · มีงานหรืออาการเสียจริงด้วย = ยังเปิดทิกเก็ต', () => {
  for (const s of ['ขอใบแจ้งหนี้แอนตี้ไวรัสค่ะ', 'โอนค่าติดตั้งกล้องแล้วค่ะ', 'ขอใบแจ้งหนี้ค่าติดตั้งโปรแกรมค่ะ', 'ขอใบแจ้งหนี้ค่าซ่อมจอเสียค่ะ', 'ใบเสร็จงานติดตั้งกล้องได้รึยังคะ', 'ชำระค่าแอนตี้ไวรัสแล้วค่ะ', 'ค่าแอนตี้ไวรัสจ่ายแล้วค่ะ', 'ขออัปเดตยอดค้างชำระค่ะ', 'ช่างเข้ามารับเช็คได้เลยค่ะ', 'ค่าบริการช่างเข้าเดือนนี้เท่าไหร่คะ', 'ขอใบเสร็จที่ช่างเข้ามาดูเมื่อวานค่ะ', 'โอนค่าบริการที่ให้ช่างเข้ามาดูแล้วค่ะ', 'ชำระค่าแอนตี้ ไวรัสแล้วค่ะ', 'ขอใบแจ้งหนี้ต่ออายุแอนตี้ไวรัสค่ะ', 'สอบถามราคาค่ะ ต่ออายุแอนตี้ไวรัส'])
    assert.ok(moneyOnly(s) && !clearlyIT(s), s);
  for (const s of ['โอนค่าติดตั้งกล้องแล้วค่ะ แต่กล้องดูไม่ได้', 'จ่ายค่าซ่อมแล้วจอเสียอีกค่ะ', 'โอนค่าติดตั้งแล้ว รบกวนมาติดตั้งด้วยค่ะ', 'ได้ใบแจ้งหนี้แล้วค่ะ เครื่องโดนไวรัสด้วย', 'เปิดไฟล์ใบแจ้งหนี้แล้วโดนไวรัสค่ะ', 'แอนตี้ไวรัสเด้งให้จ่ายเงินค่ะ', 'ช่วยติดตั้งโปรแกรมออกใบแจ้งหนี้', 'ช่วยอัปเดตโปรแกรมภาษีให้หน่อย', 'พิมพ์ใบแจ้งหนี้ไม่ออกค่ะ', 'โดนไวรัสเรียกเงิน', 'โอนค่าติดตั้งแล้วค่ะ ช่างเข้าวันไหนคะ', 'โปรแกรมออกใบแจ้งหนี้ ติดตั้งให้หน่อยค่ะ', 'ช่วยอัปเดตยอดค้างชำระในโปรแกรม Express ค่ะ', 'รบกวนช่างเข้ามาดูคอมแผนกการเงินหน่อยค่ะ', 'โอนค่าบริการแล้ว ขอนัดช่างค่ะ', 'โอนแล้วค่ะ รบกวนต่ออายุแอนตี้ไวรัสให้ด้วยค่ะ', 'ได้ใบแจ้งหนี้แล้วค่ะ แอนตี้ไวรัสหมดอายุค่ะ'])
    assert.ok(clearlyIT(s) && !moneyOnly(s), s);
  for (const s of ['ค่าติดตั้งกล้องเท่าไหร่คะ', 'ขอทราบค่าลงโปรแกรมค่ะ']) assert.ok(PRICE_RE.test(s) && !moneyOnly(s), s);   // ถามค่าแรงงานใหม่ = งานขาย เปิดทิกเก็ต แต่เอไอไม่ตอบ
  assert.ok(!PRICE_RE.test('ช่วยตั้งค่าติดตั้งปริ้นเตอร์'));
});

test('ชื่อแผนกการเงินไม่ใช่เรื่องเงิน · งานขอเพิ่ม/ย้าย/เบิกเปิดทิกเก็ตเสมอ', () => {
  for (const s of ['ขอเพิ่มอีเมลให้ฝ่ายการเงินค่ะ', 'ขอย้ายเครื่องปริ้นแผนกการเงินค่ะ', 'ขอเพิ่ม user โปรแกรมเงินเดือนค่ะ', 'ขอเพิ่มผู้ใช้ใหม่ 1 คนค่ะ', 'ขอเบิกเมาส์ 2 ตัวค่ะ', 'ลืมรหัสค่ะ', 'จำพาสเวิร์ดไม่ได้ค่ะ', 'คอมห้องการเงินเปิดไม่ติด']) assert.ok(clearlyIT(s) && !moneyOnly(s), s);
  for (const s of ['ขอเปลี่ยนอีเมลรับใบแจ้งหนี้ค่ะ', 'ขอเพิ่มอีเมลผู้รับเอกสารใบกำกับค่ะ', 'เงินเข้าแล้วนะคะ', 'ฝ่ายการเงินโอนให้แล้วค่ะ', 'ติดต่อฝ่ายการเงินค่ะ', 'ขอเบอร์แผนกบัญชีหน่อยค่ะ', 'เรื่องการเงินค่ะ']) assert.ok(moneyOnly(s) && !clearlyIT(s), s);
  assert.ok(!clearlyIT('ขอเปลี่ยนอีเมลรับเอกสารค่ะ'));
});

test('หลังคุยเรื่องเงิน 30 นาที: เรื่องไอทีเปิดทิกเก็ต · ข้อความต่อเนื่องเงียบ · ไม่แน่ใจต้องแจ้งหัวหน้า ห้ามหายเงียบ', () => {
  for (const s of ['ขอเพิ่มผู้ใช้ใหม่ 1 คนค่ะ', 'ขอช่างเข้ามาดูหน่อยค่ะ', 'ขอเบิกเมาส์ 2 ตัวค่ะ', 'ลืมรหัสค่ะ']) assert.equal(afterMoney(s), 'other', s);
  for (const s of ['รบกวนตรวจสอบด้วยนะคะ', 'ของเดือนธันวาคมค่ะ', 'ขอบคุณค่ะ', 'ส่งเอกสารมาทางเมลได้เลยค่ะ']) assert.equal(afterMoney(s), 'money', s);
  for (const s of ['หูฟังพี่นกค่ะ', 'รบกวนหน่อยค่ะ พอดีย้ายโต๊ะ']) assert.equal(afterMoney(s), null, s);   // ให้โมเดลดู
  // คำตัดสินของโมเดลอย่างเดียวทำให้งานหายไม่ได้: มีคำเรื่องไอที = แจ้งหัวหน้า · ในช่วงเรื่องเงิน "other" ที่ไม่มีคำไอที = แจ้งหัวหน้า
  assert.equal(trustKind('money', 'เซิร์ฟเดือนนี้ 20,072 นะคะ'), 'unsure'); assert.equal(trustKind('money', 'เคลียร์ยอดให้แล้วนะคะ'), 'money');
  assert.equal(trustKind('other', 'หูฟังพี่นกค่ะ', true), 'unsure'); assert.equal(trustKind('other', 'อีกเรื่องค่ะ ปริ้นเตอร์', true), 'other'); assert.equal(trustKind('other', 'สอบถามค่ะ'), 'other');
});

test('ถามหรือเลื่อนวันเข้า MA = งานช่าง เปิดทิกเก็ต แม้โมเดลบอกว่าเงิน · ราคา ค่า MA และสัญญายังไม่ถูกนับเป็นงาน', () => {
  for (const t of ['สอบถามวันเข้า MA ค่ะ', 'เดือนนี้เข้า MA วันไหนคะ', 'MA เดือนนี้เข้าวันไหนคะ', 'MA รอบต่อไปเข้าเมื่อไหร่คะ', 'ขอเลื่อนวัน MA ค่ะ', 'ขอเลื่อน ma เป็นวันศุกร์', 'ขอตาราง MA ปีนี้หน่อยค่ะ', 'MA วันไหนคะ', 'เข้ามาทำ MA กี่โมงคะ', 'เดือนนี้เข้าเอ็มเอหรือยังคะ', 'ขอติดต่อเรื่องวันเข้า MA'])
    assert.ok(!moneyOnly(t) && clearlyIT(t) && afterMoney(t) === 'other', t);
  assert.ok(!moneyOnly('โอนค่า MA แล้วนะคะ สอบถามวันเข้า MA ด้วยค่ะ'));   // เรื่องเงินปนงาน = งานห้ามหาย
  for (const t of ['ต่อ MA ราคาเท่าไหร่', 'โอนค่า MA วันไหนดีคะ', 'ค่า MA จ่ายได้เมื่อไหร่', 'ค่าบริการรอบ MA เดือนนี้', 'เข้ามารับเช็ค MA วันไหนคะ', 'MA เดือนนี้เข้าไปวางบิลวันไหนคะ', 'ขอใบแจ้งหนี้ MA วันนี้ค่ะ'])
    assert.ok(moneyOnly(t) && !clearlyIT(t), t);
  for (const t of ['ต่อ MA ปีหน้ายังไงคะ', 'MA หมดวันไหนคะ', 'สัญญา MA ครบเมื่อไหร่คะ', 'เซ็นสัญญา MA วันไหนคะ', 'เข้ามาเก็บตัง MA วันไหน', 'แจ้งวันจ่าย MA ค่ะ', 'ma', 'imac วันไหนมาคะ']) assert.ok(!clearlyIT(t), t);
});

test('งานที่ต้องให้ช่างทำ: ไม่ตอบ ไม่ถาม แจ้งช่างทันที · อาการที่ลูกค้าลองเองได้ยังตอบ (เจ้าของสั่ง 28 ธ.ค. 2026)', () => {
  const act = (text: string) => aiDecide({ ...F, text }).do;
  for (const t of ['ช่วยเซ็ตอัพอีเมลให้หน่อยค่ะ', 'เซ็ทเมลเครื่องใหม่ให้ด้วยค่ะ', 'รบกวน setup mail ให้พนักงานหน่อย', 'สร้างเมลให้พนักงานใหม่ค่ะ', 'ขอเปิดเมลใหม่ 2 ชื่อค่ะ', 'ขออีเมลใหม่ค่ะ', 'ลบอีเมลพนักงานลาออก', 'ขอเพิ่ม user Express', 'ตั้งค่าเมลไม่ได้ค่ะ',
    'ขอลงโปรแกรม photoshop ค่ะ', 'รบกวนติดตั้งปริ้นเตอร์ให้หน่อยค่ะ', 'ขอย้ายเครื่องไปชั้น 3', 'ขอเบิกเมาส์ 2 ตัวค่ะ', 'ขอช่างเข้ามาดูหน่อยค่ะ', 'สอบถามวันเข้า MA ค่ะ', 'เซิร์ฟเวอร์ล่ม', 'กู้ข้อมูลให้หน่อย', 'แอนตี้ไวรัสหมดอายุค่ะ']) assert.equal(act(t), 'handoff', t);
  for (const t of ['ปริ้นไม่ออกค่ะ', 'เปิดเมลไม่ได้ค่ะ', 'outlook ส่งเมลไม่ออกค่ะ', 'เน็ตหลุดบ่อยค่ะ', 'คอมช้ามากค่ะ', 'อัปเดต windows แล้วเครื่องช้า', 'เปลี่ยนจอใหม่แล้วภาพไม่ขึ้น', 'ติดตั้งโปรแกรมแล้วเปิดไม่ขึ้น', 'ตั้งค่าเสียงใน teams ยังไงคะ', 'reset เครื่องแล้วเข้าเมลไม่ได้ค่ะ']) assert.equal(act(t), 'draft', t);
});

test('แอนตี้ไวรัสหมดอายุ = งานช่าง ไม่ใช่โดนไวรัส', () => {
  const act = (text: string) => aiDecide({ ...F, text }).do;
  for (const s of ['แอนตี้ไวรัสหมดอายุค่ะ', 'ขอต่ออายุแอนตี้ไวรัสค่ะ', 'antivirus หมดอายุ', 'โปรแกรม anti-virus ขึ้นหมดอายุ', 'โดเมนหมดอายุค่ะ']) { assert.ok(!SECURITY_RE.test(s), s); assert.equal(act(s), 'handoff', s); }
  for (const s of ['แอนตี้ไวรัสหมดอายุค่ะ', 'ขอต่ออายุแอนตี้ไวรัสค่ะ', 'antivirus หมดอายุ']) assert.ok(clearlyIT(s), s);
  for (const s of ['เครื่องโดนไวรัสค่ะ', 'แอนตี้ไวรัสเจอไวรัสค่ะ', 'โดน virus', 'แอนตี้ไวรัสหมดอายุ แล้วโดนแฮกค่ะ']) assert.equal(act(s), 'security', s);
});

test('จอฟ้ามีรหัสขึ้น ไม่ใช่เรื่องรหัสผ่าน · รหัสผ่านทุกแบบยังเงียบ', () => {
  for (const s of ['จอฟ้า มีรหัสขึ้นค่ะ', 'จอฟ้า มีรหัสขึ้นที่จอ', 'ถ้าขึ้นอีกจดรหัสที่ขึ้นมาให้หน่อยครับ']) assert.ok(!PASSWORD_RE.test(s), s);
  assert.ok(safeReply('ลองรีสตาร์ทเครื่อง 1 รอบ ถ้าขึ้นอีกจดรหัสที่ขึ้นมาให้หน่อยครับ')); assert.ok(clearlyIT('จอฟ้าค่ะ'));
  for (const s of ['ใส่รหัสขึ้นว่าผิด', 'รหัสขึ้นผิดค่ะ', 'รหัสขึ้นไม่ถูกต้อง', 'รหัสขึ้น error', 'รหัสเมลที่ขึ้นมาใช้ไม่ได้']) assert.ok(PASSWORD_RE.test(s), s);
});

test('ข้อความรับเรื่องสลับสำนวน และไม่มีคำที่ติดด่านเงิน', () => {
  assert.equal(aiGreet(0), AI_GREET); assert.ok(new Set([0, 1, 2, 3].map(aiGreet)).size >= 3);
  for (const i of [0, 1, 2, 3]) assert.ok(!MONEY_RE.test(aiGreet(i)) && !PRICE_RE.test(aiGreet(i)) && safeReply(aiGreet(i)) && !asksMatter(aiGreet(i)), aiGreet(i));
});

test('พิมพ์แยกสองข้อความ: "อยากต่อ MA" แล้วตามด้วย "ราคาเท่าไหร่" = เรื่องเงินเหมือนกัน', () => {
  for (const [before, s] of [['อยากต่อ MA ค่ะ', 'ราคาเท่าไหร่คะ'], ['สวัสดีค่ะ\nโดเมนจะต่ออายุ', 'กี่บาทคะ']]) assert.ok(moneyOnly(saidWith(before, s)), s);
  for (const [before, s] of [['', 'ราคาเท่าไหร่คะ'], ['อยากต่อ MA ค่ะ', 'ปริ้นไม่ออกค่ะ'], ['ขอกล้อง 4 ตัวค่ะ', 'ราคาเท่าไหร่คะ'], ['ส่งใบแจ้งหนี้แล้วค่ะ', 'ปริ้นไม่ออกค่ะ']]) assert.equal(saidWith(before, s), s);
});

test('เรื่องรหัส: จับทุกแบบ แต่ไม่ปนกับรหัสข้อผิดพลาด', () => {
  for (const t of ['ลืมรหัส', 'รหัสเมลไม่ถูก', 'ขึ้นว่ารหัสผ่านผิด', 'จำพาสไม่ได้', 'ขอ password wifi', 'เข้ารหัสไม่ได้', 'ไม่ได้รับ OTP']) assert.ok(PASSWORD_RE.test(t), t);
  for (const t of ['ขึ้นรหัส E5 ค่ะ', 'รหัสข้อผิดพลาด 0x80', 'พิมพ์รหัสสินค้าไม่ออก', 'ไฟล์โดนเข้ารหัส', 'สแกนพาสปอร์ตไม่ได้']) assert.ok(!PASSWORD_RE.test(t), t);
  assert.equal(safeReply('ลองพิมพ์รหัสผ่านใหม่ดูนะครับ'), false);
});

test('ลูกค้าบอกเรื่องมาแล้ว ไม่ถามซ้ำว่าเรื่องอะไร', () => {
  for (const t of ['คอมค้าง', 'แล้ว email เปนอะไรคะ ขึ้นตกใจ', 'สวัสดีค่ะ\nปริ้นไม่ออก', 'เน็ตช้าค่ะ']) assert.ok(toldMatter(t), t);
  for (const t of ['สวัสดีค่ะ', 'มีปัญหาค่ะ', 'ขอสอบถามหน่อยค่ะ', '[ส่งรูปภาพ]', '@Guru ช่วยหน่อยครับ', '']) assert.ok(!toldMatter(t), t);
  for (const t of ['รบกวนแจ้งรายละเอียดปัญหาหรือจุดที่ติดขัดเพิ่มเติมหน่อยครับ', 'สวัสดีครับ จะติดต่อเรื่องอะไรครับ', 'เป็นอะไรครับ เล่าอาการมาได้เลยครับ']) assert.ok(asksMatter(t), t);
  for (const t of ['เป็นทั้งออฟฟิศหรือเครื่องเดียวครับ', 'ขึ้นข้อความว่าอะไรครับ', 'ลองปิดเปิดเครื่องพิมพ์ดูนะครับ ได้ผลยังไงบอกได้เลยครับ']) assert.ok(!asksMatter(t), t);
  assert.equal(humanizeOk('ตอนนี้ขึ้นข้อความว่าอะไรครับ', 'แจ้งรายละเอียดปัญหาหน่อยครับ'), false);
});

test('อ่านทุกข้อความตั้งแต่เราตอบครั้งล่าสุด ไม่ใช่แค่ข้อความสุดท้าย', () => {
  const s = (...l: string[]) => sinceReply(l.join('\n'));
  assert.deepEqual(s('ลูกค้า: ลืมรหัสผ่านค่ะ', 'ลูกค้า: รบกวนด้วยค่ะ', 'ลูกค้า: ขอบคุณค่ะ'), { text: 'ลืมรหัสผ่านค่ะ\nรบกวนด้วยค่ะ', small: false });
  assert.deepEqual(s('ลูกค้า: ปริ้นไม่ออก', 'ช่าง: ลองดูนะครับ', 'ลูกค้า: ขอบคุณค่ะ', 'ลูกค้า: [ส่งสติกเกอร์]'), { text: '', small: true });
  assert.deepEqual(s('ลูกค้า: [ส่งรูปภาพ]'), { text: '', small: false });
  assert.equal(sinceReply('ช่าง: ลองดูนะครับ', 'ได้แล้ว').text, 'ได้แล้ว');
});

test('ความรู้และตัวอย่างสำนวน: ไม่หยิบเรื่องรีโมท กติกาสั่งเอไอ หรือคำที่บอกว่าทำเสร็จแล้ว', () => {
  const files = [{ name: 'a.md', text: '## 1. บทบาทของ AI คอมค้าง\nก\n## 8. คอมค้าง RustDesk\nเปิด AnyDesk ก่อนรีโมท\n## 3. คอมค้างเฉพาะโปรแกรม\nกด Ctrl Shift Esc' }];
  const k = pickKnowledge('ลูกค้า: คอมค้าง โปรแกรมค้าง', files);
  assert.ok(k.includes('Ctrl Shift Esc') && !k.includes('AnyDesk') && !k.includes('บทบาท'), k);
  assert.ok(goodStyle('ลองปิดเปิดเครื่องดูนะครับ'));
  for (const t of ['เรียบร้อยครับ ลองเช็คดูครับ', 'ขอ Remote ครับ', 'พรุ่งนี้เข้าไป 10.00 ครับ']) assert.ok(!goodStyle(t), t);
});

test('เลข RustDesk 9-10 หลักครบทุกตัว ไม่หยิบเบอร์โทร', () => {
  for (const [t, id] of [['RustDesk : 1 947 018 631', '1947018631'], ['947 018 631', '947018631'], ['1-947-018-631', '1947018631'], ['โทร 081-234-5678', null], ['เลขบัตร 1234567890123', null]] as const) assert.equal(remoteIdIn(t), id, t);
});

test('เอไอตอบเอง: ด่านตรวจคำตอบก่อนส่ง', () => {
  assert.ok(SECURITY_RE.test('โดนข้อความเรียกค่าไถ่ขึ้นหน้าจอครับ') && !SECURITY_RE.test('เครื่องพิมพ์พิมพ์ไม่ออก'));
  assert.ok(safeReply('ที่หน้าเครื่องปริ้นขึ้นข้อความอะไรไหมครับ'));
  assert.ok(safeReply('ลอง restart เราเตอร์ดูก่อนนะครับ'));
  for (const bad of [null, '', 'ปิดแล้วเปิด \u0440\u043euter ใหม่ครับ', 'รบกวนแจ้งรหัสผ่านด้วยครับ', 'ลองปิดแอนติไวรัสก่อนครับ', 'เดี๋ยวผมรีโมทเข้าไปดูให้ครับ', 'ก'.repeat(601)]) assert.ok(!safeReply(bad), String(bad));
});

test('ด่านตรวจ: ขอรหัสจอฟ้าท้ายจอได้ · ขอรหัสผ่าน OTP หรือรหัสเข้าเครื่องยังบล็อกทุกแบบ', () => {
  for (const t of ['ลองรีสตาร์ทเครื่อง 1 รอบดูนะครับ ถ้ายังเป็นอยู่รบกวนจดรหัสตัวอักษรภาษาอังกฤษตัวใหญ่ที่ท้ายจอมาให้หน่อยครับ', 'รบกวนจดรหัสตัวอักษรตัวใหญ่ที่ขึ้นท้ายจอมาให้หน่อยครับ', 'ช่วยจดรหัสตัวอักษรภาษาอังกฤษที่อยู่ท้ายหน้าจอมาให้หน่อยครับ', 'จดรหัสภาษาอังกฤษตัวใหญ่ด้านล่างจอมาให้หน่อยครับ', 'รบกวนจดรหัสตัวอักษรภาษาอังกฤษตัวใหญ่ๆ ที่อยู่ท้ายจอมาให้หน่อยครับ', 'รบกวนจดรหัสตัวอักษรภาษาอังกฤษตัวใหญ่ที่ปรากฏท้ายหน้าจอมาให้หน่อยครับ']) assert.ok(safeReply(t), t);
  for (const t of ['ขอรหัสผ่านที่ขึ้นท้ายจอด้วยครับ', 'จดรหัสตัวอักษรท้ายจอ แล้วส่งรหัสผ่านมาด้วยครับ', 'จดรหัสตัวอักษรภาษาอังกฤษท้ายจอมา แล้วขอรหัสเข้าเครื่องด้วยครับ', 'ขอรหัสตัวอักษรที่ใช้เข้าเครื่องหน้าจอท้ายจอครับ', 'แจ้งรหัส OTP ท้ายจอครับ', 'ขอรหัส 6 หลักท้ายจอครับ', 'ขอรหัส 6 หลักครับ', 'แจ้งรหัส 4 ตัวมาครับ', 'ขอรหัสตัวอักษรท้ายจอมือถือครับ', 'ขอรหัสตัวอักษรของ Wi-Fi ท้ายจอครับ', 'ขอรหัสตัวอักษรหน่อยครับ', 'พิมพ์รหัสที่หน้าจอครับ']) assert.ok(!safeReply(t), t);
});

test('ขออุปกรณ์ใหม่ = งานช่าง เงียบและแจ้งช่าง · อุปกรณ์ใหม่ที่เสียหรือถามวิธี เอไอยังตอบได้', () => {
  for (const t of ['อยากได้คอมใหม่ 1 เครื่องค่ะ', 'อยากได้โน้ตบุ๊กใหม่ค่ะ', 'อยากซื้อปริ้นเตอร์ค่ะ', 'ต้องการคีย์บอร์ดใหม่ค่ะ', 'ขอเมาส์ใหม่หน่อยค่ะ']) { assert.ok(techJob(t), t); assert.ok(clearlyIT(t), t); }
  for (const t of ['คอมใหม่เปิดไม่ติดค่ะ', 'คอมใหม่ช้ามากค่ะ', 'คอมเครื่องใหม่ต่อเน็ตยังไงคะ', 'ขอเปิดเครื่องใหม่ก่อนนะคะ', 'เพิ่งซื้อคอมมา ช้ามากค่ะ', 'อยากให้คอมเร็วขึ้นค่ะ']) assert.ok(!techJob(t), t);
});

test('modePerms: แต่ละโหมดทำได้เท่าที่กำหนด', () => {
  const p = (mode: string, enabled = true) => modePerms({ enabled, mode });
  assert.deepEqual([p('collect').allowGreet, p('collect').allowReply, p('collect').allowSolve], [false, false, false]);
  assert.deepEqual([p('greet').allowGreet, p('greet').allowReply, p('greet').allowSolve], [true, false, false]);
  assert.deepEqual([p('normal').allowGreet, p('normal').allowReply, p('normal').allowSolve], [true, true, true]);
  assert.deepEqual([p('full').allowGreet, p('full').allowReply, p('full').allowSolve], [true, true, true]);
  for (const m of ['collect', 'greet', 'normal', 'full']) assert.deepEqual([p(m, false).allowGreet, p(m, false).allowReply, p(m, false).allowSolve, p(m, false).askCompany], [false, false, false, false]);
});
