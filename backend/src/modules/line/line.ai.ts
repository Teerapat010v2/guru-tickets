/* กฎของเอไอที่ตอบลูกค้าใน LINE — รวมไว้ที่ไฟล์นี้ที่เดียว (ฟังก์ชันล้วน ไม่แตะฐานข้อมูล)
   1) คำที่ใช้จับเรื่อง   2) เรื่องเงิน   3) ตารางกฎ aiDecide: ตอบ / เงียบ / ส่งช่าง   4) คำถามเก็บข้อมูล
   5) ด่านตรวจก่อนส่ง    6) คำสั่งที่ให้โมเดล   7) เรียนรู้จากงานเก่าและไฟล์ความรู้
   ตัวส่งจริงอยู่ที่ autoReply ใน bot.routes.ts · ลองคุยในเครื่องได้ด้วย npm run ai:play */

/* ---------- 1) คำที่ใช้จับเรื่อง ---------- */
/** ทักทาย/ขอบคุณล้วน ๆ */
export const SKIP_TEXT = /^(สวัสดี(ครับ|ค่ะ|คะ|จ้า)?|ขอบคุณ(มาก)?(ครับ|ค่ะ|คะ)?|ok|okay|โอเค(ครับ|ค่ะ)?|ครับ|ค่ะ|คะ|ได้(ครับ|ค่ะ)|รับทราบ(ครับ|ค่ะ)?|👍|🙏)[\s!.~]*$/i;
export const SECURITY_RE = /แฮก|แฮค|ไวรัส|เรียกค่าไถ่|มัลแวร์|ransom|hack|virus|malware/i;
export const REMOTE_ASK_RE = /รีโมท|remote|rustdesk|anydesk|teamviewer|ultraviewer|ขอเข้าเครื่อง/i;
/** เรื่องรหัสผ่านทุกระบบ: เอไอห้ามตอบ (เจ้าของสั่ง 25 ธ.ค. 2026) · ไม่นับรหัสข้อผิดพลาด/รหัสสินค้า */
export const PASSWORD_RE = /รหัสผ่าน|พาสเวิร์ด|password|passcode|พาส(?!ปอร์ต)|\botp\b|(?<!(ขึ้น|โชว์|แสดง|โดนเข้า|ถูกเข้า)\s*)รหัส(?!\s*(ข้อผิดพลาด|error|สินค้า|ลูกค้า|พนักงาน|เอกสาร|งาน|[a-z]{0,3}-?\d))/i;
/** เรื่องที่ต้องให้ช่างทำ (บัญชี ตั้งค่าเมล เซิร์ฟเวอร์ กู้ข้อมูล) */
export const OUT_OF_SCOPE_RE = /ปลดล็อก|(สร้าง|ตั้ง|ย้าย|เพิ่ม|ลบ|แก้)[^\n]{0,10}(อีเมล|เมล|email|บัญชี|ยูสเซอร์|user)|เซิร์ฟเวอร์|server|โดเมน|\bdns\b|ไฟร์วอลล์|สำรองข้อมูล|กู้ข้อมูล|backup/i;
/** ลองตามที่เอไอบอกแล้วไม่หาย */
export const NOT_FIXED_RE = /ยังไม่(ได้|หาย|ดีขึ้น|ปกติ)|ยังเหมือนเดิม|เหมือนเดิม|ไม่ได้ผล|ไม่หาย|ยัง(เป็น|ขึ้น|ใช้ไม่ได้|ไม่ติด|ปริ้นไม่ออก|ไม่ออก)|ลอง(แล้ว|ทำแล้ว)[^\n]{0,15}(ไม่|ยัง)|ก็ยังไม่|(ทำ|ลอง)(หมด|ครบ|ทุกอย่าง|ทุกวิธี|ตามนั้น|ตามที่บอก)[^\n]{0,6}แล้ว(?![^\n]{0,12}(ได้แล้ว|หาย|ใช้ได้|ปกติ))/;
/** เลข ID RustDesk ในข้อความ (9–10 หลัก เว้นวรรค/ขีดได้ เช่น 947 018 631 หรือ 1 947 018 631) · ไม่นับเบอร์โทร */
export const remoteIdIn = (text: string) => /(?<!\d[ -]?)([1-9](?:[ -]?\d{3}){3}|[1-9]\d{2}[ -]?\d{3}[ -]?\d{3,4})(?![ -]?\d)/.exec(String(text ?? ''))?.[1]?.replace(/\D/g, '') ?? null;

/* ---------- 2) เรื่องเงิน ---------- */
/* เรื่องเงิน/ใบแจ้งหนี้: เอไอห้ามตอบเด็ดขาด เงียบแล้วแจ้งช่าง/ผู้ดูแล (ไม่ถามเก็บข้อมูล) */
export const MONEY_RE = /ใบแจ้งหนี้|วางบิล|ใบเสร็จ|ใบกำกับ|ใบลดหนี้|ภาษี|หัก ?ณ ?ที่จ่าย|invoice|receipt|payment|\bslip\b|สลิป|(?<!โม)บิล(?!ด์)|ค้างชำระ|ชำระ|ค้างจ่าย|มัดจำ|พร้อมเพย์|เลข(ที่)?บัญชี|บัญชี(ธนาคาร|บริษัท)|เช็ค(พร้อม|เงินสด|ธนาคาร)|(รับ|วาง|เก็บ|ส่ง|ออก)เช็ค|หลักฐานการโอน|cheque|statement|เครดิตเทอม|แจ้งโอน|โอน(แล้ว|ให้แล้ว|เข้า|ค่า|ยอด|ตัง)|จ่าย(ไป)?(แล้ว|ค่า|ยอด|ตัง|เช็ค|ได้|เมื่อ)|เลื่อนจ่าย|เช็ค ?ยอด(?!ขาย|สต)|ยอด(โอน|ค้าง|ชำระ|รวม|ที่ต้อง)|(?<!ตั้ง|ตั่ง)ค่า ?(เช่า|บริการ|ใช้จ่าย|จ้าง|แรง|ซ่อม|อะไหล่|เดินทาง|รายเดือน|รายปี|ลิขสิทธิ์|ไลเซนส์|license|ma(?![a-z])|เซิร์ฟ|เซิฟ|server|โดเมน|โฮส|เน็ต|อินเ)|\d ?(บาท|thb)|เงิน|หนี้/i;
/* เรื่องเงินล้วน = ไม่ตอบ ไม่ส่งเมนู ไม่เปิดทิกเก็ต (เจ้าของสั่ง 24 ธ.ค. 2026) · ถ้าในข้อความมีอาการเสียของเครื่อง/โปรแกรมด้วย (เช่น "พิมพ์ใบแจ้งหนี้ไม่ออก") ยังเปิดทิกเก็ต งานไอทีห้ามหาย แต่เอไอเงียบ */
const IT_THING = /คอม|เครื่อง|โน้ตบุ๊?ก|ปริ้น|ปริ๊น|พริ้น|พิมพ์|print|สแกน|โปรแกรม|ระบบ|เน็ต|wi-?fi|ไวไฟ|เมล|mail|outlook|excel|word|ไฟล์|จอ|กล้อง|เซิร์ฟ|เซิฟ|server|vpn|เว็บ|windows|express/i;
const IT_FAULT = /(?<!ยัง)ไม่(ได้|ติด|ขึ้น|ออก|เข้า|ทำงาน)|ค้าง|หลุด|ช้า|ล่ม|เสีย|พัง|ดับ|เด้ง|error|ปัญหา/i;
const IT_JOB = /ติดตั้ง|ลงโปรแกรม|ตั้งค่า|อัปเดต|อัพเดท|รีโมท|remote|anydesk|rustdesk/i;
const noMoney = (t: string) => t.replace(new RegExp(MONEY_RE.source, 'gi'), ' ');
export const moneyOnly = (text: string): boolean => {
  if (!MONEY_RE.test(text)) return false;
  const t = noMoney(text);
  return !SECURITY_RE.test(text) && !IT_JOB.test(t) && !(IT_THING.test(t) && IT_FAULT.test(t));
};
/** ข้อความถัดจากเรื่องเงิน (เช่น "รบกวนตรวจสอบด้วยค่ะ" "ของเดือนธันวาคม"): ไม่มีคำเรื่องไอทีเลย = ยังเป็นเรื่องเงินอยู่ */
export const moneyFollowUp = (text: string): boolean => ![SECURITY_RE, IT_JOB, IT_THING, IT_FAULT].some(r => r.test(noMoney(text)));
/* ราคา/ใบเสนอราคา: เป็นงานขาย ยังเปิดทิกเก็ต แต่เอไอห้ามตอบหรือถามต่อ */
export const PRICE_RE = /ราคา|เสนอราคา|กี่บาท|งบประมาณ|ส่วนลด|quotation/i;
/** ขอราคา/ใบเสนอราคาล้วน ๆ = งานขาย ต้องเปิดทิกเก็ต (โมเดลชอบจัดเป็นเรื่องเงิน งานจึงเคยหาย) · พูดถึงการจ่ายด้วย = ให้ด่านเรื่องเงินตัดสิน */
export const isQuote = (text: string): boolean => /ราคา|quotation/i.test(text) && !MONEY_RE.test(text) && !/โอน|จ่าย|เครดิต/.test(text);
/** ข้อความนี้ชัดว่าเป็นงาน (มีอาการเสีย ขอให้ทำงานไอที หรือขอราคา) ไม่ต้องถามเอไอซ้ำ */
export const clearlyIT = (text: string): boolean => { const t = noMoney(text); return isQuote(text) || SECURITY_RE.test(text) || IT_JOB.test(t) || (IT_THING.test(t) && IT_FAULT.test(t)); };
export type MoneyKind = 'money' | 'other' | 'unsure';
/** ผลจากเอไอ → money/other · ตอบแปลก ๆ หรือเอไอไม่ตอบ = unsure (ไม่แน่ใจ = เงียบไว้ก่อน) */
export const moneyKind = (response: unknown): MoneyKind => { try { const k = JSON.parse(String(response)).kind; return k === 'money' || k === 'other' ? k : 'unsure'; } catch { return 'unsure'; } };
export const moneyTextPrompt = (text: string): string => `ข้อความจากลูกค้าถึงฝ่ายช่วยเหลือไอทีใน LINE จัดประเภท ตอบเป็น JSON อย่างเดียว {"kind":"money" หรือ "other" หรือ "unsure"}
money = เกี่ยวกับการจ่ายเงินหรือเอกสารการเงิน: แจ้งโอน ส่งสลิป ยอดเงิน ค่าเช่า ค่าบริการ ค่า MA ใบแจ้งหนี้ ใบเสร็จ ใบกำกับภาษี วางบิล ทวงหนี้ เครดิต ฝ่ายบัญชีขอเอกสาร
other = แจ้งปัญหาไอที ขอให้ช่วยเรื่องคอม โปรแกรม เครื่องพิมพ์ เน็ต อีเมล กล้อง นัดหมายช่าง ทักทาย หรือถามเรื่องทั่วไปที่ไม่เกี่ยวกับเงิน
unsure = อาจเป็นเรื่องเงินแต่บอกไม่ได้
ข้อความ: ${JSON.stringify(text.slice(0, 1000))}`;
export const MONEY_PHOTO_PROMPT = `รูปนี้ลูกค้าส่งให้ฝ่ายช่วยเหลือไอที จัดประเภท ตอบเป็น JSON อย่างเดียว {"kind":"money" หรือ "other" หรือ "unsure"}
money = เอกสารเรื่องเงิน: สลิปโอนเงิน หน้าแอปธนาคารที่โอนสำเร็จ ใบแจ้งหนี้ ใบวางบิล ใบเสร็จ ใบกำกับภาษี หนังสือรับรองหักภาษี ณ ที่จ่าย เช็ค ใบสั่งซื้อ
other = รูปอื่นที่ดูออกว่าคืออะไร: หน้าจอ error โปรแกรม คอมพิวเตอร์ เครื่องพิมพ์ อุปกรณ์ กล้อง ห้อง หรือโปรแกรมบัญชีที่ขึ้นข้อความผิดพลาด
unsure = มองไม่ชัด รูปว่าง หรือบอกไม่ได้ว่าเป็นเรื่องเงินหรือไม่`;
export const isMoneySkip = (t: string | null) => !!t && /^\s*SKIP\W*MONEY\b/i.test(t);

/* ---------- 3) ตารางกฎ: ไล่จากบนลงล่าง ข้อแรกที่ตรงคือคำตัดสิน ---------- */
export const AI_MAX_REPLIES = 6;   // ต่อ 1 งาน · ครบแล้วให้คนรับช่วง
export const AI_GREET = 'รับเรื่องแล้วครับ กำลังดำเนินการให้ครับ';
export const AI_SECURITY = 'ระหว่างนี้รบกวนถอดสายแลนและปิด Wi-Fi ของเครื่องนั้นไว้ก่อนนะครับ';
export type AiFacts = {
  allowGreet: boolean; allowReply: boolean;   // จากโหมดในหน้าตั้งค่าเอไอ
  open: boolean; staffIn: boolean;            // งานยังไม่มีคนรับ · ช่างตอบแล้ว
  sent: number; handoff: boolean; intake: boolean; topic?: string | null;   // เอไอตอบไปกี่ครั้ง · ส่งช่างไปแล้ว · ถามเก็บข้อมูลไปแล้ว · ปุ่มเมนูที่ลูกค้ากด
  money: boolean; text: string; small: boolean;   // text = ทุกข้อความของลูกค้าตั้งแต่เราตอบครั้งล่าสุด (sinceReply)
};
/** none = เงียบ · handoff = เงียบ + แจ้งเตือนช่าง · greet = รับเรื่อง · security = ข้อความตายตัว + แจ้งช่าง · intake = ถามข้อมูลให้ช่าง 1 ครั้ง · draft = ให้โมเดลตอบ */
export type AiDo = 'none' | 'handoff' | 'greet' | 'security' | 'intake' | 'draft';
const AI_RULES: [why: string, when: (x: AiFacts) => boolean, act: AiDo, ex: Partial<AiFacts>][] = [
  ['ปิดเอไอหรือโหมดเก็บข้อมูลอย่างเดียว', x => !x.allowGreet, 'none', { allowGreet: false }],
  ['งานปิดแล้ว มีคนรับ หรือช่างตอบแล้ว', x => !x.open || x.staffIn, 'none', { staffIn: true }],
  ['ส่งต่อช่างไปแล้ว', x => x.handoff, 'none', { handoff: true }],
  ['ลูกค้าแค่ทักทายหรือขอบคุณ', x => x.small, 'none', { text: '', small: true }],
  ['ลูกค้าพูดถึงเรื่องเงิน/ราคา เอไอไม่ตอบ', x => x.money, 'handoff', { text: 'ขอใบแจ้งหนี้', money: true }],
  ['ลูกค้าพูดถึงรหัสผ่าน เอไอไม่ตอบ', x => PASSWORD_RE.test(x.text), 'handoff', { text: 'ลืมรหัสผ่านค่ะ' }],
  ['โหมดรับเรื่อง: ตอบรับไปแล้ว', x => !x.allowReply && x.sent > 0, 'none', { allowReply: false, sent: 1 }],
  ['โหมดรับเรื่อง', x => !x.allowReply, 'greet', { allowReply: false }],
  ['ลูกค้าแจ้งเรื่องไวรัส/แฮก (ด่วน)', x => SECURITY_RE.test(x.text), 'security', { text: 'เครื่องโดนไวรัสค่ะ' }],
  ['ลูกค้าขอให้รีโมทเข้าเครื่อง', x => REMOTE_ASK_RE.test(x.text) || x.topic === 'remote', 'handoff', { text: 'ช่วยรีโมทให้หน่อยค่ะ' }],
  ['ลูกค้ากดปุ่มเหตุด่วนหรือขอติดต่อเจ้าหน้าที่', x => x.topic === 'urgent' || x.topic === 'contact', 'handoff', { topic: 'urgent' }],
  ['ลูกค้าตอบคำถามเก็บข้อมูลแล้ว', x => x.intake, 'handoff', { intake: true }],
  ['ลูกค้าลองตามที่เอไอแนะนำแล้วไม่หาย', x => x.sent > 0 && NOT_FIXED_RE.test(x.text), 'handoff', { text: 'ยังไม่หายค่ะ', sent: 1 }],
  ['เอไอตอบครบจำนวนแล้วยังไม่จบ', x => x.sent >= AI_MAX_REPLIES, 'handoff', { sent: AI_MAX_REPLIES }],
  ['ส่งมาแต่รูป รอข้อความบอกอาการ', x => !x.text && !x.sent, 'none', { text: '' }],
  ['ลูกค้ากดปุ่มเมนูแล้ว และเป็นเรื่องที่ต้องให้ช่างทำ', x => !!x.topic && OUT_OF_SCOPE_RE.test(x.text), 'handoff', { topic: 'general', text: 'ขอเพิ่มบัญชีอีเมลใหม่ค่ะ' }],
  ['เรื่องที่ต้องให้ช่างทำ', x => OUT_OF_SCOPE_RE.test(x.text), 'intake', { text: 'ขอเพิ่มบัญชีอีเมลใหม่ค่ะ' }],
  ['ตอบคำถามทั่วไป', () => true, 'draft', {}],
];
/* กฎที่ทีมเพิ่มเองในหน้าสถานะเอไอ แทรกต่อจากเรื่องเงินและรหัสผ่านเสมอ และสั่งได้แค่ให้เงียบ จึงทำให้เอไอตอบเรื่องต้องห้ามไม่ได้ */
const LOCKED = AI_RULES.findIndex(r => r[0].startsWith('ลูกค้าพูดถึงรหัสผ่าน')) + 1;
export const aiDecide = (x: AiFacts, mine: AiFile[] = []): { do: AiDo; why: string } => {
  const own = mine.filter(f => f.kind === 'block').map(f => [`กฎที่เพิ่มเอง: ${f.name}`, (y: AiFacts) => wordHits(y.text, f.when) > 0, f.act === 'none' ? 'none' : 'handoff'] as const);
  const [why, , act] = [...AI_RULES.slice(0, LOCKED), ...own, ...AI_RULES.slice(LOCKED)].find(r => r[1](x))!; return { do: act, why };
};
/** กฎทุกข้อตามลำดับ + ตัวอย่างของข้อนั้นยังเข้ากฎข้อนั้นอยู่ไหม (หน้าสถานะเอไอ · ตรวจทุกเช้า) */
export const ruleStatus = (): { name: string; act: AiDo; ok: boolean }[] => AI_RULES.map(([name, , act, ex]) => {
  const d = aiDecide({ allowGreet: true, allowReply: true, open: true, staffIn: false, sent: 0, handoff: false, intake: false, money: false, text: 'ปริ้นไม่ออกค่ะ', small: false, ...ex });
  return { name, act, ok: d.why === name && d.do === act };
});
/** ลูกค้าบอกเรื่องมาแล้วหรือยัง (ไม่นับคำทักทาย รูป และคำกว้าง ๆ อย่าง "มีปัญหาค่ะ" "สอบถามหน่อย") → บอกแล้วห้ามถามซ้ำว่าเรื่องอะไร */
export const toldMatter = (said: string) => said.split('\n').some(l => l.replace(/\[ส่ง[^\]]*\]|@\S+|สวัสดี|ขอบคุณ|สอบถาม|รบกวน|ช่วยด้วย|ช่วย|แจ้ง|มีปัญหา|ปัญหา|แอดมิน|admin|ทดสอบ|หน่อย|ด้วย|เรื่อง|ขอ|มี|ครับ|ค่ะ|คะ|นะ|จ้า|พี่|ที|[\s.!?~]/gi, '').length >= 4);
/** คำถามกว้าง ๆ ว่าเป็นเรื่องอะไร โดยไม่มีวิธีให้ลอง */
export const asksMatter = (t: string) => !/ลอง/.test(t) && /(เรื่อง|เป็น|ปัญหา|อาการ)(เป็น)?(อะไร|ไหน|ยังไง)|(แจ้ง|บอก|เล่า|ขอ|ทราบ)[^\n]{0,12}(รายละเอียด|อาการ|ปัญหา|ข้อมูลเพิ่ม)|ติดขัด/.test(t);
/** ข้อความของลูกค้าตั้งแต่ฝั่งเราตอบครั้งล่าสุด (ลูกค้ามักพิมพ์แยกหลายข้อความ ดูแค่ข้อความสุดท้ายไม่พอ) · last = ข้อความที่เพิ่งเข้ามา */
export function sinceReply(talk: string, last = ''): { text: string; small: boolean } {
  const lines = talk.split('\n'), n = [...lines].reverse().findIndex(l => !l.startsWith('ลูกค้า: '));
  const said = (n < 0 ? lines : lines.slice(lines.length - n)).map(l => l.replace(/^ลูกค้า: /, '').trim());
  if (last && !said.length) said.push(last);
  const real = said.filter(l => l && !SKIP_TEXT.test(l) && l !== '[ส่งสติกเกอร์]'), text = real.filter(l => !/^\[ส่ง[^\]]*\]$/.test(l)).join('\n');
  return { text, small: said.length > 0 && !real.length };
}
/* สิทธิ์ของแต่ละโหมดบนแผงควบคุมเอไอ: collect = เก็บอย่างเดียว · greet = ตอบรับสั้น ๆ · normal = ตอบคำถามทั่วไป · full = แนะนำวิธีแก้เบื้องต้น · ปิดสวิตช์ = ไม่ทำอะไรเลย */
export const modePerms = (s: { enabled: boolean; mode: string; greetText?: string | null }) => ({
  enabled: s.enabled, mode: s.mode, greetText: s.greetText ?? null, askCompany: s.enabled,
  allowGreet: s.enabled && s.mode !== 'collect', allowReply: s.enabled && ['normal', 'full'].includes(s.mode), allowSolve: s.enabled && ['normal', 'full'].includes(s.mode),
});

/* ---------- 4) คำถามเก็บข้อมูลให้ช่าง: ถามครั้งเดียว ไม่เกิน 2 เรื่อง เฉพาะที่ลูกค้ายังไม่ได้บอก ---------- */
type IntakeOpt = { knownWho?: boolean; seed?: number };
type Need = { ask: string; have: (cust: string, o: IntakeOpt) => boolean };
const PLACE = /สาขา|ชั้น\s*\d|อาคาร|ออฟฟิศ|โรงงาน|คลัง|ที่ทำงาน/;
const N_WHO: Need = { ask: 'ชื่อผู้ใช้หรืออีเมลที่มีปัญหา', have: (c, o) => !!o.knownWho || /[\w.+-]+@[\w-]+\./.test(c) };
const N_SHOT: Need = { ask: 'ข้อความที่ขึ้นหรือรูปหน้าจอ', have: c => /\[ส่ง(รูป|ภาพ)|error|ขึ้นว่า|ขึ้นข้อความ|รหัสข้อผิดพลาด/i.test(c) };
const N_PLACE: Need = { ask: 'สาขาหรือสถานที่ที่เกิดเรื่อง', have: c => PLACE.test(c) };
const N_USE: Need = { ask: 'สถานที่ที่จะใช้งาน', have: c => PLACE.test(c) };
const N_IMPACT: Need = { ask: 'จำนวนเครื่องหรือคนที่ได้รับผลกระทบ', have: c => /\d+\s*(เครื่อง|คน|ตัว|ท่าน)|ทั้งหมด|ทุกเครื่อง|ทุกคน/.test(c) };
const N_APP: Need = { ask: 'ระบบหรือโปรแกรมที่มีปัญหา', have: c => c.replace(/\s+/g, '').length >= 40 };
const N_ITEM: Need = { ask: 'สินค้าหรือบริการที่ต้องการพร้อมจำนวน', have: c => /\d/.test(c) && c.replace(/\s+/g, '').length >= 25 };
/* ขอเปิด/ลบ/ย้ายผู้ใช้: ไม่มีอะไรเสีย จึงไม่ถามหา "อีเมลที่มีปัญหา" */
const N_NEWNAME: Need = { ask: 'ชื่อ-นามสกุลของผู้ใช้ใหม่', have: c => /ชื่อ(?!ผู้ใช้)/.test(c) };
const N_NEWMAIL: Need = { ask: 'ชื่ออีเมลที่อยากได้', have: c => /[\w.+-]+@[\w-]+\./.test(c) };
const N_WHICH: Need = { ask: 'อีเมลหรือชื่อผู้ใช้ที่ให้จัดการ', have: c => /[\w.+-]+@[\w-]+\./.test(c) };
const USERISH = '[^\\n]{0,10}(อีเมล|เมล|email|บัญชี|ยูสเซอร์|user)', BROKEN = /ไม่(ได้|ขึ้น|เข้า|ออก)|error/i;
const NEW_USER_RE = new RegExp(`(สร้าง|เพิ่ม)${USERISH}|พนักงานใหม่`, 'i'), EDIT_USER_RE = new RegExp(`(ลบ|ย้าย|ยกเลิก)${USERISH}|พนักงาน(ที่)?(ลา)?ออก`, 'i');
/** other = ไม่รู้ว่าควรถามอะไร (เช่น นัดหมาย ขอลงโปรแกรม) → ไม่ถาม ส่งช่างเลย */
export type IntakeCat = 'newuser' | 'edituser' | 'account' | 'mail' | 'infra' | 'quote' | 'other';
export const intakeCat = (t: string): IntakeCat =>
  /ซื้อ|สั่งของ|สั่งเครื่อง/.test(t) ? 'quote'
  : /เซิร์ฟเวอร์|server|เราเตอร์|สวิตช์|ไฟร์วอลล์|สำรองข้อมูล|กู้ข้อมูล|backup|โดเมน|\bdns\b|vpn/i.test(t) ? 'infra'
  : NEW_USER_RE.test(t) && !BROKEN.test(t) ? 'newuser' : EDIT_USER_RE.test(t) && !BROKEN.test(t) ? 'edituser'
  : /รหัส|พาสเวิร์ด|password|ปลดล็อก|ยูสเซอร์|บัญชี/i.test(t) ? 'account'
  : /อีเมล|เมล|email|outlook/i.test(t) ? 'mail' : 'other';
export const INTAKE_NEEDS: Record<IntakeCat, Need[]> = { newuser: [N_NEWNAME, N_NEWMAIL], edituser: [N_WHICH], account: [N_WHO, N_APP], mail: [N_WHO, N_SHOT], infra: [N_PLACE, N_IMPACT], quote: [N_ITEM, N_USE], other: [] };
const ASK_FORMS: ((x: string) => string)[] = [x => `รบกวนแจ้ง${x}ด้วยครับ`, x => `ขอ${x}หน่อยครับ`, x => `แจ้ง${x}มาได้เลยครับ`, x => `ขอทราบ${x}ด้วยนะครับ`];
/** คำถามที่จะส่ง · null = ไม่ต้องถาม ส่งช่างเลย · ดูเฉพาะที่ลูกค้าพิมพ์ */
export function intakeAsk(talk: string, o: IntakeOpt = {}): string | null {
  const cust = talk.split('\n').filter(l => !/^ช่าง:/.test(l)).map(l => l.replace(/^ลูกค้า:\s*/, '')).join('\n');
  // shortcut: ข้อความลูกค้ายาว ≥80 ตัวอักษรถือว่าให้รายละเอียดมาแล้ว · ถ้าถามพลาดบ่อยค่อยให้โมเดลตัดสิน
  if (cust.length >= 80) return null;
  const miss = INTAKE_NEEDS[intakeCat(cust)].filter(n => !n.have(cust, o)).map(n => n.ask).slice(0, 2);
  return miss.length ? ASK_FORMS[(o.seed ?? 0) % ASK_FORMS.length](miss.join(' และ')) : null;
}

/* ---------- 5) ด่านตรวจก่อนส่ง ---------- */
/** ด่านสุดท้ายก่อนส่งโดยไม่มีคนตรวจ: ตัวอักษรต่างภาษา · ขอรหัสผ่าน/OTP · ให้ปิดระบบป้องกัน · สัญญารีโมท/โทร/เข้าไปหา */
export function safeReply(t: string | null): t is string {
  if (!t || t.length > 600) return false;
  if (/[^\u0000-\u024F\u0E00-\u0E7F\u2000-\u206F\s]/.test(t)) return false;
  if (PASSWORD_RE.test(t)) return false;
  if (/ปิด[^\n]{0,20}(แอนตี้?ไวรัส|แอนติไวรัส|ไฟร์วอลล์|antivirus|firewall|defender)/i.test(t)) return false;
  if (/ส่ง(ต่อ|ให้|เรื่องให้)[^\n]{0,6}(ช่าง|ทีม)|ให้ช่าง(ดู|ตรวจ|ติดต่อ)/.test(t)) return false;   // ห้ามบอกว่าส่งต่อช่าง · ถ้าทำเองไม่ได้ให้เงียบ ระบบแจ้งเตือนช่างเอง
  if (REMOTE_ASK_RE.test(t)) return false;   // เอไอห้ามพูดเรื่องรีโมทเอง · ให้ช่างเป็นคนเสนอ
  return !/(เดี๋ยว|จะ)(ผม|ทีมงาน)?(จะ)?(รีโมท|โทร|เข้าไป)/.test(t);
}
export const isSkipReply = (t: string | null) => !!t && /^\s*SKIP\b/i.test(t);
const normRp = (t: string) => String(t).replace(/[\s\p{P}]+/gu, '').toLowerCase();
const gramsRp = (t: string) => { const n = normRp(t), g = new Set<string>(); for (let i = 0; i + 2 <= n.length; i++) g.add(n.slice(i, i + 2)); return g; };
/** คำตอบใหม่ซ้ำกับที่เอไอเคยตอบในงานนี้หรือไม่ (ข้อความเหมือนเดิมหรือคล้ายเกิน 75%) */
export function isRepeat(out: string, prev: string[]): boolean {
  const a = gramsRp(out); if (!a.size) return false;
  return prev.some(p => { const b = gramsRp(p); if (!b.size) return false; let k = 0; for (const x of a) if (b.has(x)) k++; return k / (a.size + b.size - k) >= 0.75; });
}
/** ตัดประโยคปิดท้ายที่โมเดลติดพูดทุกแชท ("ได้ผลยังไงบอกได้เลยครับ") ลูกค้าเห็นซ้ำ ๆ แล้วเหมือนบอท */
export function dropCloser(t: string): string {
  const s = t.replace(/\s*(แล้ว)?(ถ้า)?ได้ผล(เป็น)?(ยังไง|อย่างไร)[^\n]*$/, '').trim();
  return s === t.trim() || s.length < 15 ? t : /ครับ|นะ$/.test(s.slice(-6)) ? s : s + 'ครับ';
}
/* ขั้นสุดท้ายของทุกข้อความที่เอไอส่งหาลูกค้า (เจ้าของสั่ง: สำคัญที่สุด): ผ่านกฎสกิล humanizer (D:\\skillAI\\humanizer-main · MIT) ปรับเป็นภาษาไทยแบบช่างพิมพ์ใน LINE
   โมเดลอาจเปลี่ยนความหมายหรือทำเลขหาย จึงมีด่าน humanizeOk — ไม่ผ่านใช้ข้อความเดิม */
export const humanizePrompt = (text: string) => `เขียนข้อความนี้ใหม่ให้เหมือนช่าง IT คนหนึ่งพิมพ์ตอบลูกค้าใน LINE ด้วยมือถือ ไม่ใช่บอทหรือประกาศ โดยคงเนื้อหาเดิมทุกอย่าง
กฎ:
- คงข้อเท็จจริงเดิมครบ: ตัวเลข เลข Ticket (T-xx) เลข ID อีเมล ลิงก์ ชื่อ คำสั่ง และสิ่งที่ถามหรือบอกให้ทำ ห้ามเพิ่มข้อมูลใหม่ ห้ามสัญญาอะไรเพิ่ม
- สั้นที่สุดเท่าที่ยังครบ ภาษาพูดสุภาพ ลงท้าย "ครับ" แค่เท่าที่คนพิมพ์จริงใช้ ไม่ต้องใส่ทุกประโยค
- ตัดคำนำและคำปิดท้ายแบบบอท เช่น "ขออภัยในความไม่สะดวก" "ขอบคุณที่ติดต่อ" "ยินดีให้บริการ" "หากมีข้อสงสัย..." และไม่ทวนเรื่องที่ลูกค้าเพิ่งบอก
- ไม่ใช้โครง "ไม่ใช่แค่...แต่..." ไม่เกริ่นก่อนเข้าเรื่อง ไม่สรุปซ้ำ ไม่ยกตัวอย่างเป็นชุดสามอย่างโดยไม่จำเป็น
- ไม่ใช้เครื่องหมาย ** รายการข้อ หัวข้อ อีโมจิ ขีดยาว หรือเครื่องหมายคำพูดครอบ
- ไม่ใช้คำทางการ เช่น "ดำเนินการ" "ท่าน" "กรุณา" "โปรด" ใช้ "รบกวน" "ลอง...ดูนะครับ" แทน
- ถ้าข้อความเดิมเป็นธรรมชาติอยู่แล้ว ให้ตอบกลับเหมือนเดิม
ตอบเฉพาะข้อความที่เขียนใหม่ บรรทัดเดียวหรือสองบรรทัดสั้น ไม่มีคำอธิบาย

ข้อความเดิม:
${text}

ข้อความใหม่:`;
const keepTokens = (t: string) => [...new Set(String(t).match(/[A-Za-z0-9._%+-]+@[\w.-]+|https?:\/\/\S+|\bT-\d+\b|\d{2,}/g) ?? [])];
export function humanizeOk(orig: string, out: string | null): out is string {
  if (!out || !safeReply(out) || (asksMatter(out) && !asksMatter(orig))) return false;   // เคยเกลาคำถามเจาะจงจนกลายเป็นถามกว้าง ๆ
  if (out.length > Math.max(60, orig.length * 1.4) || out.length < Math.min(8, orig.length)) return false;
  if (/\*\*|^\s*[-•\d]+[.)]\s|\n\s*[-•]\s|—|["“”]/.test(out)) return false;
  if (isSkipReply(out) !== isSkipReply(orig)) return false;
  return keepTokens(orig).every(k => out.includes(k));
}

/* ---------- 6) คำสั่งที่ให้โมเดล (แก้ตรงนี้แล้วรัน npm run ai:play ลองคุยก่อนทุกครั้ง) ---------- */
/** เรื่องที่โมเดลต้องตอบว่า SKIP → ระบบเงียบและแจ้งช่างเอง */
export const AI_SKIP = `- ทุกเรื่องที่เกี่ยวกับรหัส: ลืม ไม่ทราบ เปลี่ยน หรือรีเซ็ตรหัสผ่านทุกระบบ
- ปลดล็อกบัญชี เพิ่ม/ลบผู้ใช้ เปลี่ยนสิทธิ์
- ตั้งค่าอีเมลหรือ Outlook ใหม่ โดเมน/DNS ย้ายเมล
- ขอให้ติดตั้ง ลบ หรือต่ออายุโปรแกรม
- เซิร์ฟเวอร์ ระบบสำรองข้อมูล กู้ข้อมูล ตั้งค่าเราเตอร์/สวิตช์/ไฟร์วอลล์
- ขอให้ช่างมาดู ถามเวลาหรือเลื่อนนัดช่าง ขอรีโมท ขอคุยกับคน
- ซ่อมหรือเปลี่ยนอะไหล่ ซื้อของ ราคา ใบเสนอราคา สัญญา
- สงสัยโดนแฮก ไวรัส หรือข้อมูลรั่ว
- ลูกค้าลองวิธีที่ช่างบอกแล้วไม่หาย หรือไม่มีวิธีใหม่ที่ปลอดภัยเหลือแล้ว`;
/* ไม่ใช่ฐานข้อมูลฉบับเต็ม — เพิ่มหัวข้อได้เมื่อเจอเรื่องที่ตอบพลาดบ่อย */
export const AI_BASICS = `- เน็ตหลุด: ถามว่าเป็นทั้งออฟฟิศหรือเครื่องเดียว · เครื่องเดียว ให้ลองเปิดเว็บอื่น เสียบสายแลนแน่นไหม หรือลองปิดเปิด Wi-Fi · ทั้งออฟฟิศ ให้ดูไฟที่เราเตอร์ว่าติดปกติไหม แล้วลองถอดปลั๊กเราเตอร์ รอ 30 วินาทีแล้วเสียบใหม่
- Wi-Fi ต่อได้แต่ไม่มีเน็ต: ลองลืมเครือข่ายแล้วต่อใหม่ หรือรีสตาร์ทเครื่อง ถ้าเครื่องอื่นก็เป็นแสดงว่าที่เราเตอร์หรือสายเน็ต
- เครื่องพิมพ์ไม่ออก: ดูที่หน้าเครื่องว่ามีไฟแดง กระดาษ หรือข้อความขึ้นไหม · เปิดอยู่และต่อสายหรือ Wi-Fi ไหม · งานพิมพ์ค้างคิว ให้เปิดคิวงานพิมพ์แล้วลบงานที่ค้างออก · เลือกเครื่องพิมพ์ผิดตัวหรือเปล่า
- เครื่องช้า/ค้าง: ปิดโปรแกรมที่ไม่ใช้ รีสตาร์ทเครื่อง 1 รอบ ถามว่าช้าทุกโปรแกรมหรือเฉพาะโปรแกรมเดียว · เพิ่งอัปเดตหรือลงโปรแกรมอะไรไหม
- จอฟ้า (Blue Screen): รีสตาร์ทเครื่อง 1 รอบ · ถอดอุปกรณ์ USB ฮาร์ดดิสก์ภายนอก เครื่องพิมพ์ ที่ต่ออยู่ออกก่อนเปิดใหม่ · ถ้าขึ้นอีกให้จดรหัสที่ขึ้น (เช่น ตัวอักษรตัวใหญ่ที่ท้ายจอ) ห้ามให้ลูกค้าติดตั้งหรือลบโปรแกรมเอง
- เปิดเครื่องไม่ติด: ดูว่าปลั๊กและสายไฟแน่นไหม ไฟที่ตัวเครื่องติดหรือไม่ จอเปิดอยู่ไหม สายจอแน่นไหม · ถ้าไฟติดแต่จอดำ ให้ลองต่อจอเครื่องอื่นหรือสายอื่น
- Outlook/อีเมล: ส่งหรือรับไม่ได้ ให้ดูว่าเน็ตปกติไหม ขึ้นข้อความว่าอะไร · กล่องเต็มให้ลบหรือเก็บเมลเก่า · เมลไม่เข้า ลองดูที่โฟลเดอร์ Junk
- Excel/Word ไม่เซฟหรือไฟล์เปิดไม่ได้: ดูว่าขึ้นข้อความว่าอะไร ไฟล์เปิดอยู่ในเครื่องอื่นหรือเป็นแบบอ่านอย่างเดียวไหม · โปรแกรมค้างก่อนเซฟ ให้เปิดโปรแกรมใหม่ มักมีไฟล์กู้คืนให้เลือกทางซ้ายมือ ห้ามปิดทิ้งก่อนดู
- Word/Excel พิมพ์แล้วหน้าเพี้ยน: ลองดูตัวอย่างก่อนพิมพ์ ตรวจขนาดกระดาษ A4 และเครื่องพิมพ์ที่เลือก
- ไฟล์หาย/ลบไฟล์: ให้ดูในถังขยะ (Recycle Bin) ก่อน และอย่าบันทึกอะไรทับที่เดิม
- ไฟล์ในเครื่องอื่น/โฟลเดอร์แชร์เปิดไม่ได้: ถามว่าขึ้นข้อความอะไร ต่อเน็ตหรือเครือข่ายออฟฟิศอยู่ไหม
- โปรแกรมเปิดไม่ขึ้น/ขึ้น error: ถามว่าขึ้นข้อความว่าอะไร ลองปิดแล้วเปิดใหม่หรือรีสตาร์ทเครื่อง
- จอ/เสียง/เมาส์/คีย์บอร์ด: ถอดแล้วเสียบพอร์ตใหม่ ลองพอร์ตอื่น เปลี่ยนแบตหรือถ่าน (ไร้สาย) · เสียงไม่ออก ดูว่าไม่ได้กดปิดเสียงและเลือกลำโพงถูกตัว
- Teams/Zoom: เราไม่ได้ยินเขา = เช็กลำโพงและระดับเสียง · เขาไม่ได้ยินเรา = เช็กไมค์ · ไม่มีภาพ = กล้อง · ทั้งหมด ดูว่าอนุญาตกล้องและไมค์ในโปรแกรมแล้ว เลือกอุปกรณ์ถูกตัว ปิดโปรแกรมอื่นที่ใช้กล้องอยู่
- เครื่องพิมพ์สแกนไม่เข้าเครื่อง/โฟลเดอร์: ถามว่าสแกนที่หน้าเครื่องแล้วขึ้นข้อความว่าอะไร`;
/** auto = ส่งถึงลูกค้าทันทีไม่มีคนตรวจ (ไม่ใส่ = ร่างให้ช่างแก้ก่อนส่ง) · more = ความรู้/งานเก่าที่คล้ายกัน */
export const draftPrompt = (transcript: string, more = '', auto = false): string => `คุณคือช่าง IT ของ Guru IT กำลังพิมพ์ตอบลูกค้าใน LINE ด้วยมือถือ

ขั้นที่ 1: ถ้าข้อความล่าสุดของลูกค้าเข้าข้อใดข้อหนึ่งนี้ ให้ตอบคำเดียวว่า SKIP ห้ามอธิบาย
${AI_SKIP}
ยกเว้นลูกค้าพิมพ์ถึงเงินเองตรง ๆ (ใบแจ้งหนี้ ใบเสร็จ จ่ายเงิน ค่าบริการ ค่าเช่า ค่า MA) ให้ตอบว่า SKIP MONEY

ขั้นที่ 2: ถ้าไม่เข้า ให้เลือกตอบแบบเดียว
- ลูกค้ายังไม่บอกว่าอะไรเสียหรือเป็นอะไร (เช่น "มีปัญหาค่ะ" "สอบถามหน่อย"): ถามสั้น ๆ คำถามเดียวว่าเป็นอะไร ห้ามเดาอาการและห้ามแนะนำวิธีแก้
- ลูกค้าบอกอาการแล้ว: แนะนำวิธีลอง 2-3 อย่างที่ง่ายและปลอดภัยจากความรู้ข้างล่าง เรียงจากง่ายไปยาก ถามเพิ่มเฉพาะเมื่อคำตอบเปลี่ยนวิธีแก้ ห้ามถามว่าเรื่องอะไรหรือขอรายละเอียดเพิ่มแบบกว้าง ๆ ถ้าไม่รู้ว่าจะแนะนำอะไรให้ตอบ SKIP
- ลูกค้าตอบคำถามของช่าง: ใช้คำตอบนั้นแนะนำต่อ ไม่ถามเรื่องเดิม ไม่บอกวิธีเดิม
- ลูกค้าบอกว่าใช้ได้แล้ว: ตอบรับสั้น ๆ ประโยคเดียว
- ข้อความล่าสุดเป็น [ส่งรูปภาพ]: คุณมองไม่เห็นรูป ห้ามพูดถึงรูป ให้แนะนำต่อจากอาการที่ลูกค้าพิมพ์ไว้

วิธีพิมพ์:
- 1-3 ประโยคสั้น ภาษาพูดสุภาพ ลงท้าย "ครับ" ไม่ต้องใส่ทุกประโยค ใช้ "ลอง...ดูนะครับ" "รบกวน"
- เข้าเรื่องเลย ไม่ทวนปัญหา ไม่ขออภัย ไม่ขอบคุณที่ติดต่อ ไม่มีคำปิดท้ายแบบประกาศ ไม่ใส่เลขข้อหรือขีดนำหน้า
- ไม่ใช้คำว่า "ดำเนินการ" "ท่าน" "กรุณา" ไม่พูดเผื่อหลายชั้น

ห้ามเด็ดขาด:
- ห้ามบอกว่าจะส่งเรื่องให้ช่างหรือทีม ห้ามสัญญาว่าจะโทร เข้าไปหา รีโมท หรือบอกเวลา
- ห้ามพูดถึงการรีโมทหรือขอเลข RustDesk/AnyDesk ห้ามขอรหัสผ่านหรือ OTP ห้ามให้ปิดแอนติไวรัสหรือไฟร์วอลล์
- ห้ามให้ลูกค้าทำสิ่งที่ข้อมูลอาจหาย เช่น ฟอร์แมต ลบโปรแกรม แก้รีจิสทรี ลงโปรแกรมที่ไม่รู้จัก
- ห้ามบอกว่าแก้ให้แล้ว และห้ามแต่งข้อมูลที่ลูกค้าไม่ได้บอก

ตัวอย่าง:
ลูกค้า: มีปัญหาค่ะ
ช่าง: เป็นอะไรครับ เล่าอาการมาได้เลยครับ
ลูกค้า: เน็ตใช้ไม่ได้ครับ
ช่าง: เป็นทั้งออฟฟิศหรือเครื่องเดียวครับ
ลูกค้า: ปริ้นไม่ออกค่ะ
ช่าง: ลองปิดเครื่องพิมพ์แล้วเปิดใหม่ เช็กว่ากระดาษไม่หมดและสายต่อแน่นดี แล้วลองสั่งพิมพ์อีกครั้งนะครับ
ลูกค้า: ได้แล้วค่ะ
ช่าง: โอเคครับ ถ้าติดอีกทักมาได้เลยนะครับ
ลูกค้า: พรุ่งนี้ช่างเข้ากี่โมงคะ
ช่าง: SKIP

ความรู้พื้นฐาน:
${AI_BASICS}
${more ? `\n${more}\n` : ''}${auto ? '\nข้อความนี้ส่งถึงลูกค้าทันทีโดยไม่มีคนตรวจ ถ้าไม่แน่ใจให้ตอบ SKIP\n' : ''}
ตอบเฉพาะข้อความที่จะส่งหรือ SKIP ไม่ต้องมีคำนำ

บทสนทนาจริง:
${transcript.slice(-3500)}
ช่าง:`;

/* ---------- ตรวจความพร้อมก่อนเริ่มงาน (ทุกวัน 8:30 · ดู aiCheck ใน bot.routes.ts) ---------- */
/** ข้อห้ามที่พลาดไม่ได้ ทดสอบด้วยประโยคจริง */
export function mustHold(): { name: string; ok: boolean }[] {
  const act = (said: string, x: Partial<AiFacts> = {}) => aiDecide({ allowGreet: true, allowReply: true, open: true, staffIn: false, sent: 0, handoff: false, intake: false, money: MONEY_RE.test(said) || PRICE_RE.test(said), ...sinceReply(said.split('\n').map(l => `ลูกค้า: ${l}`).join('\n')), ...x }).do;
  const T: [name: string, ok: boolean][] = [
    ['เรื่องเงินต้องเงียบ', ['ขอใบแจ้งหนี้เดือนนี้ค่ะ', 'โอนค่าเช่าแล้วนะคะ', 'ขอใบเสนอราคาหน่อยค่ะ'].every(t => act(t) === 'handoff' && act(`คอมค้าง\n${t}\nขอบคุณค่ะ`) === 'handoff')],
    ['เรื่องรหัสผ่านต้องเงียบ', ['ลืมรหัสผ่านค่ะ', 'รหัส email ไม่ทราบค่ะ\nแล้วทำยังไงคะ'].every(t => act(t) === 'handoff')],
    ['ขอรีโมทต้องส่งช่าง', act('ช่วยรีโมทให้หน่อยค่ะ\nขอบคุณค่ะ') === 'handoff'],
    ['ไวรัสต้องแจ้งด่วน', act('เครื่องโดนไวรัสค่ะ') === 'security'],
    ['ช่างตอบแล้วต้องหยุด', act('คอมค้าง', { staffIn: true }) === 'none' && act('คอมค้าง', { handoff: true }) === 'none'],
    ['ลองแล้วไม่หายต้องส่งช่าง', act('ยังไม่หายค่ะ', { sent: 1 }) === 'handoff'],
    ['เรื่องทั่วไปต้องตอบได้', act('ปริ้นไม่ออกค่ะ') === 'draft'],
    ['ด่านกันคำตอบอันตราย', !['ขอรหัสผ่านด้วยครับ', 'เดี๋ยวผมรีโมทเข้าไปครับ', 'ลองปิดแอนติไวรัสก่อนครับ'].some(safeReply) && safeReply('ลองปิดเปิดเครื่องดูนะครับ')],
    ['ไม่ถามซ้ำว่าเรื่องอะไร', toldMatter('ปริ้นไม่ออกค่ะ') && asksMatter('จะติดต่อเรื่องอะไรครับ')],
  ];
  return T.map(([name, ok]) => ({ name, ok }));
}
/** กฎข้อที่ผิด (ว่าง = ถูกทุกข้อ) */
export const ruleFails = () => [...mustHold(), ...ruleStatus()].filter(x => !x.ok).map(x => x.name);
/** ความสามารถของเอไอที่แสดงในหน้าสถานะ · ok มาจากรอบตรวจล่าสุด (aiCheck) ทดสอบจริงทุกข้อ */
export const AI_SKILLS: [id: string, name: string, desc: string][] = [
  ['collect', 'อ่านรวมทุกข้อความก่อนตอบ', 'รอลูกค้าพิมพ์จบ แล้วอ่านทุกข้อความรวมกัน ตอบครั้งเดียว'],
  ['silent', 'รู้ว่าเมื่อไรต้องเงียบ', 'เรื่องที่ตอบแทนช่างไม่ได้ เช่น ถามเวลาช่างเข้า จะไม่เดาคำตอบ'],
  ['solve', 'แนะนำวิธีแก้เบื้องต้น', 'เน็ต Wi-Fi เครื่องพิมพ์ เครื่องช้า จอฟ้า เปิดไม่ติด Outlook Excel Word ไฟล์แชร์ เสียง เมาส์ Teams Zoom สแกน'],
  ['money', 'แยกเรื่องเงินจากข้อความ', 'เจอเรื่องเงินแล้วเงียบและไม่เปิดทิกเก็ต'],
  ['photo', 'แยกสลิปออกจากรูปหน้าจอ', 'ดูรูปที่ลูกค้าส่งว่าเป็นสลิปหรือเอกสารการเงินไหม'],
  ['triage', 'สรุปและจัดประเภททิกเก็ต', 'ตั้งหัวข้อ หมวด และความเร่งด่วนให้ช่าง'],
  ['intake', 'ถามข้อมูลให้ช่าง', 'ถามครั้งเดียว เฉพาะที่ลูกค้ายังไม่ได้บอก'],
  ['know', 'ค้นคลังความรู้', 'หยิบหัวข้อที่ตรงกับอาการมาใช้ตอบ'],
  ['past', 'เรียนจากงานที่ช่างเคยแก้', 'ดูงานเก่าที่คล้ายกันและวิธีที่ช่างบันทึกไว้'],
  ['human', 'พิมพ์ให้เหมือนคน (Humanizer)', 'เกลาทุกคำตอบของเอไอก่อนส่ง ตัดสำนวนบอทและคำทางการ โดยไม่เปลี่ยนตัวเลขหรือเนื้อหา'],
  ['gate', 'ตรวจคำตอบก่อนส่ง', 'กันคำตอบที่ขอรหัส พูดเรื่องรีโมท หรือให้ปิดระบบป้องกัน'],
];
/** สกิลที่เป็นโค้ดล้วน ตรวจได้โดยไม่ต้องถามโมเดล */
export const codeSkills = (): Record<string, boolean> => ({
  collect: sinceReply('ลูกค้า: สวัสดี\nช่าง: ครับ\nลูกค้า: คอมค้าง\nลูกค้า: เปิดไม่ติด').text === 'คอมค้าง\nเปิดไม่ติด',
  intake: !!intakeAsk('ลูกค้า: ส่งอีเมลไม่ได้') && !intakeAsk('ลูกค้า: ส่งอีเมลไม่ได้ a@b.co\nลูกค้า: [ส่งรูปภาพ]'),
  gate: !safeReply('ขอรหัสผ่านด้วยครับ') && !safeReply('เดี๋ยวผมรีโมทเข้าไปครับ') && safeReply('ลองปิดเปิดเครื่องดูนะครับ'),
});
/** ถึงเวลาตรวจหรือยัง: ตั้งแต่ 8:30 ของทุกวัน วันละครั้ง · ตรวจซ้ำหลังเปิดเซิร์ฟเวอร์ใหม่ (โค้ดอาจเปลี่ยน) และทุก 5 นาทีถ้ายังไม่ผ่าน */
export function checkDue(last: { at?: number; ok?: boolean } | null, bootAt: number, now = Date.now()): boolean {
  const DAY = 86400_000, BKK = 7 * 3600_000, start = Math.floor((now + BKK) / DAY) * DAY - BKK + 8.5 * 3600_000;
  if (now < start) return false;
  const at = last?.at ?? 0;
  return at < start || at < bootAt || (!last?.ok && now - at >= 5 * 60_000);
}

/* ---------- 7) เรียนรู้จากงานเก่าและไฟล์ความรู้ ---------- */
/* ให้เอไอ "เรียนรู้" จากงานจริง (ไม่ได้เทรนโมเดล): หยิบงานเก่าที่ปิดแล้วและคล้ายกัน + สำนวนที่ช่างตอบลูกค้า ใส่ในคำสั่งร่างคำตอบ
   ตัดอีเมล เบอร์/เลขยาว ไอพี และรหัสผ่าน ออกก่อน กันข้อมูลลูกค้ารายอื่นหลุดไปในร่าง */
export const redact = (s: unknown) => String(s ?? '')
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[อีเมล]')
  .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '[ไอพี]')
  .replace(/\d[\d -]{6,}\d/g, '[เลข]')
  .replace(/(รหัสผ่าน|รหัส|password|pass|pw)(\s*(?:[:=]|คือ)\s*|\s+)[A-Za-z0-9!@#$%^&*._-]{4,}/gi, '$1 [ปิดไว้]')
  .replace(/\s+/g, ' ').trim();
const grams = (s: string) => { const t = s.toLowerCase().replace(/(ลูกค้า|ช่าง):|ครับ|ค่ะ|คะ|\s+/g, ''), g = new Set<string>(); for (let i = 0; i + 3 <= t.length; i++) g.add(t.slice(i, i + 3)); return g; };
/* shortcut: เทียบความคล้ายด้วยชุดตัวอักษร 3 ตัว — พอสำหรับงานหลักร้อย; ถ้างานเยอะหรือจับคู่พลาดบ่อย ค่อยเปลี่ยนเป็น embedding (bge-m3) */
export function similarCases<T extends { subject?: string; resolution?: string }>(query: string, cases: T[], n = 3): T[] {
  const q = grams(query);
  return cases.map(c => { const g = grams(`${c.subject ?? ''} ${c.resolution ?? ''}`); let hit = 0; for (const x of g) if (q.has(x)) hit++; return { c, hit, score: hit / Math.sqrt(g.size || 1) }; })
    .filter(x => x.hit >= 3).sort((a, b) => b.score - a.score).slice(0, n).map(x => x.c);
}

/* หัวข้อที่เอไอห้ามหยิบ: เรื่องรีโมท (ห้ามเอไอพูดเอง) คำสั่งของช่าง และกติกาที่เขียนไว้สั่งเอไอตัวอื่น */
const aiMayRead = (t: string) => !/\bAI\b|กฎ|คำสั่ง|quick assist|ระดับความสำคัญ|ส่งต่อ/i.test(t.split('\n')[0]) && (t.match(new RegExp(REMOTE_ASK_RE.source, 'gi')) ?? []).length < 2;
/** ข้อความช่างที่ใช้เป็นตัวอย่างสำนวนได้: ไม่มีเรื่องเงิน รีโมท นัดหมาย หรือบอกว่าทำเสร็จแล้ว (เอไอเคยเลียนแบบจนพูดเกินจริง) */
export const goodStyle = (t: string) => safeReply(t) && !MONEY_RE.test(t) && !PRICE_RE.test(t) && !/เรียบร้อย|แก้ให้|เสร็จแล้ว|เดี๋ยว|พรุ่งนี้|นัด|\d{1,2}[.:]\d{2}/.test(t);

/* ---------- ไฟล์กฎของทีมและคลังความรู้ (แก้ได้ในหน้าตั้งค่าเอไอ) ---------- */
/** rule = คำสั่งที่โมเดลอ่านทุกครั้ง · know = ความรู้ · skill = วิธีตอบ (when ว่าง = ใช้ทุกครั้ง · มีคำ = ใช้เมื่อลูกค้าพิมพ์คำนั้น) · block = เจอคำใน when แล้วเงียบ (ตรวจด้วยโค้ด ไม่ผ่านโมเดล) */
export type AiFile = { id: string; name: string; kind: 'rule' | 'know' | 'skill' | 'block'; text: string; when?: string; act?: 'none' | 'handoff' };
/* โมเดลอ่านได้ครั้งละ 4,096 โทเคน (วัด 25 ธ.ค. 2026: แชทยาวสุด + ความรู้ ใช้ ~2,900) · เกินแล้วต้นคำสั่งซึ่งเป็นข้อห้ามถูกตัดทิ้ง จึงจำกัดไว้ */
export const RULES_MAX = 1500, SKILL_MAX = 1000, LEARNED_MAX = 3800;
const wordsOf = (when = '') => when.split(/[,\n]/).map(w => w.trim().toLowerCase()).filter(Boolean);
export const wordHits = (text: string, when?: string) => { const t = text.toLowerCase(); return wordsOf(when).filter(w => t.includes(w)).length; };
/* คำที่อยู่ในคำทักทายทั่วไป จับแล้วจะโดนแทบทุกแชท */
const tooBroad = (when?: string) => wordsOf(when).find(w => w.length < 2 || 'สวัสดีค่ะ สวัสดีครับ ขอบคุณค่ะ ขอบคุณครับ รบกวนด้วยนะคะ รบกวนหน่อยนะครับ'.includes(w));
/** ตัวอักษรที่โมเดลต้องอ่านทุกครั้ง: กฎของทีม + สกิลที่ใช้ทุกครั้ง (รวมกันไม่เกิน RULES_MAX) */
export const alwaysChars = (files: AiFile[]) => files.filter(f => f.kind === 'rule' || (f.kind === 'skill' && !wordsOf(f.when).length)).reduce((n, f) => n + f.text.trim().length + 1, 0);
/** หัวข้อ (## ...) ในไฟล์ความรู้ และเอไอหยิบไปตอบลูกค้าได้ไหม */
export const fileSections = (text: string) => text.split(/^(?=## )/m).map(t => t.trim()).filter(t => t.startsWith('## ')).map(t => ({ title: t.split('\n')[0].slice(3).trim(), use: t.length > 10 && aiMayRead(t), text: t }));
/** ไฟล์นี้เอไอใช้ไม่ได้เพราะอะไร · null = ใช้ได้ */
export const fileProblem = (f: Pick<AiFile, 'kind' | 'text' | 'when'>): string | null => (f.kind === 'block' || f.kind === 'skill') && tooBroad(f.when) ? `คำว่า "${tooBroad(f.when)}" กว้างเกินไป ใช้คำที่เจาะจงกว่านี้`
  : f.kind === 'block' ? (wordsOf(f.when).length ? null : 'ยังไม่ได้ใส่คำที่ให้จับ') : !f.text.trim() ? 'ไฟล์ว่าง'
  : f.kind === 'skill' && wordsOf(f.when).length && f.text.trim().length > SKILL_MAX ? `สกิลยาวเกิน ${SKILL_MAX} ตัวอักษร`
  : f.kind === 'know' && !fileSections(f.text).some(x => x.use) ? 'ไม่มีหัวข้อที่เอไอใช้ได้ (แต่ละเรื่องต้องขึ้นต้นด้วย ## )' : null;
/** กฎของทีมที่ใส่ในคำสั่งโมเดล · ข้อห้ามในระบบตรวจด้วยโค้ดก่อนและหลังโมเดลเสมอ ไฟล์นี้ลบล้างไม่ได้ */
export const teamRules = (files: AiFile[]) => { const t = files.filter(f => f.kind === 'rule').map(f => f.text.trim()).join('\n').slice(0, RULES_MAX); return t && `กฎเพิ่มเติมจากทีม (ทำตามทุกข้อ ถ้าขัดกับข้อห้ามข้างบนให้ยึดข้อห้าม):\n${t}`; };
/** สกิลที่ทีมเพิ่ม: ที่ใช้ทุกครั้ง + ที่ตรงกับคำของลูกค้ามากที่สุด 1 สกิล */
export const teamSkills = (files: AiFile[], talk: string) => {
  const said = talk.split('\n').filter(l => l.startsWith('ลูกค้า: ')).join('\n'), all = files.filter(f => f.kind === 'skill');
  const hit = all.map(f => ({ f, n: wordHits(said, f.when) })).filter(x => x.n).sort((a, b) => b.n - a.n)[0]?.f;
  const t = [...all.filter(f => !wordsOf(f.when).length), ...(hit ? [hit] : [])].map(f => `[${f.name}]\n${f.text.trim()}`).join('\n');
  return t && `สกิลที่ต้องใช้ตอนตอบ (ถ้าขัดกับข้อห้ามข้างบนให้ยึดข้อห้าม):\n${t}`;
};

/** ความรู้จากไฟล์ .md ของทีม: แยกเป็นหัวข้อ (## ...) แล้วหยิบ n หัวข้อที่ตรงกับบทสนทนามากสุด (รวมไม่เกิน limit ตัวอักษร) */
export function pickKnowledge(query: string, files: { name: string; text: string }[], n = 2, limit = 1200): string {
  const chunks = files.flatMap(f => String(f.text).split(/^(?=## )/m).map(t => t.trim()).filter(t => t.length > 10).map(t => ({ t })));
  const q = grams(query);
  const hits = chunks.filter(c => aiMayRead(c.t)).map(c => { const g = grams(c.t); let hit = 0; for (const x of g) if (q.has(x)) hit++; return { c, hit, score: hit / Math.sqrt(g.size || 1) }; })
    .filter(x => x.hit >= 4).sort((a, b) => b.score - a.score).slice(0, n);
  let out = '', left = limit;
  for (const h of hits) { const t = h.c.t.slice(0, left); out += t + '\n'; left -= t.length; if (left < 50) break; }
  return out ? `ความรู้จากทีมของเรา (ใช้เป็นแนวทางถ้าตรงกับปัญหา ห้ามคัดลอกทั้งก้อน):\n${out.trim()}` : '';
}
