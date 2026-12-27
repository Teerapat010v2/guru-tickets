/* กฎ Ticket ทาง LINE (เจ้าของสั่ง 29 พ.ย. 2026)
   - ลูกค้าขอให้แก้ปัญหา (รีโมท / โทร / บอกวิธีแก้) → ต้องกดปุ่ม "เปิด Ticket" ทุกครั้ง แล้วเห็นเลข Ticket ในห้องแชท
   - เวลาทำการ จ–ศ 9:00–18:00 (เวลาไทย) · นอกเวลา/วันหยุด ยังเปิด Ticket ได้ ทีมดำเนินการวันทำการถัดไป 9:00
   - ปิด Ticket ได้เฉพาะเจ้าหน้าที่ผู้รับเรื่องบนเว็บ (ไม่มีปิดอัตโนมัติ) · ลูกค้ากด "แก้ไขแล้ว" ได้ = แจ้งเจ้าหน้าที่เท่านั้น
   ไฟล์นี้เป็นฟังก์ชันล้วน (ไม่แตะฐานข้อมูล) ทดสอบได้ใน line.flow.test.ts */

import { remoteIdIn, toldMatter } from './line.ai.ts';
export * from './line.ai.ts';   // กฎเอไออยู่ไฟล์นั้น · ส่งออกต่อให้ผู้ใช้เดิมไม่ต้องแก้ที่นำเข้า

const BKK_MS = 7 * 3600_000;   // ไทยไม่มีเวลาออมแสง
const TH_DAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const OPEN_HOUR = 9, CLOSE_HOUR = 18;

/** วันหยุดพิเศษจาก env LINE_HOLIDAYS=2026-12-05,2026-12-10 (YYYY-MM-DD เวลาไทย) */
export const holidays = (env = process.env.LINE_HOLIDAYS) => new Set(String(env ?? '').split(/[,\s]+/).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)));
const bkk = (d: Date) => new Date(d.getTime() + BKK_MS);   // อ่านค่าด้วย getUTC* = เวลาไทย
const ymd = (b: Date) => b.toISOString().slice(0, 10);
export const bkkDay = (d = new Date()) => ymd(bkk(d));
const workday = (b: Date, hol: Set<string>) => b.getUTCDay() >= 1 && b.getUTCDay() <= 5 && !hol.has(ymd(b));

/** อยู่ในเวลาทำการไหม + ถ้าไม่ใช่ วันทำการถัดไปคือวันไหน (ข้อความไทย) */
/** วันหยุด = เสาร์–อาทิตย์ หรือวันหยุดพิเศษ (ไม่นับนอกเวลาของวันทำการ) */
export const isDayOff = (d = new Date(), hol = holidays()) => !workday(bkk(d), hol);
export function officeHours(d = new Date(), hol = holidays()) {
  const b = bkk(d), h = b.getUTCHours() + b.getUTCMinutes() / 60;
  const open = workday(b, hol) && h >= OPEN_HOUR && h < CLOSE_HOUR;
  if (open) return { open: true, next: null as string | null };
  // ก่อน 9:00 ของวันทำการ = วันนี้ 9:00 · นอกนั้น = วันทำการถัดไป
  const n = new Date(b);
  if (!(workday(b, hol) && h < OPEN_HOUR)) do { n.setUTCDate(n.getUTCDate() + 1); } while (!workday(n, hol));
  const today = ymd(n) === ymd(b), tomorrow = ymd(n) === ymd(new Date(b.getTime() + 86400_000));
  const when = today ? 'วันนี้' : tomorrow ? 'พรุ่งนี้' : `วัน${TH_DAY[n.getUTCDay()]}ที่ ${n.getUTCDate()} ${TH_MON[n.getUTCMonth()]}`;
  return { open: false, next: `${when} เวลา 9:00 น.` };
}

/* ---------- ปุ่มใน LINE (postback: ลูกค้ากดแล้วเข้า webhook เป็น event "postback" · displayText = ข้อความที่ขึ้นในห้องแชทแทนลูกค้า) ---------- */
export const PB = { open: 'gt=open', status: 'gt=status', solved: 'gt=solved&t=' };
export type TopicKey = 'remote' | 'urgent' | 'general' | 'contact';
export type Cmd = { act: 'open' | 'status' | 'solved' | 'menu' | 'topic'; ticket?: string; topic?: TopicKey; holiday?: boolean };
/* ภาพเมนู 4 ปุ่ม (imagemap): กดแล้วลูกค้าส่งข้อความตามช่อง text → .20 เปิด Ticket ตั้งความเร่งด่วน/ประเภทงานตามหัวข้อ · ข้อความต้องตรงกับที่แสดงบนภาพ */
export const TOPICS: Record<TopicKey, { text: string; priority: string; mode: string; ask: string }> = {
  remote: { text: 'ขอรีโมท', priority: 'medium', mode: 'remote', ask: 'ส่งเลข RustDesk ID กับเรื่องที่ให้แก้ด้วยครับ' },
  urgent: { text: 'เหตุด่วน/ออนไซต์', priority: 'urgent', mode: 'onsite', ask: 'บอกสถานที่ เบอร์ติดต่อ และอาการด้วยครับ' },
  general: { text: 'ปัญหาทั่วไป', priority: 'medium', mode: 'remote', ask: 'พิมพ์ปัญหาหรือส่งรูปได้เลยครับ' },
  contact: { text: 'ติดต่อเจ้าหน้าที่', priority: 'medium', mode: 'remote', ask: 'ขอเบอร์ที่สะดวก และเวลาที่ให้โทรกลับครับ' },
};
export function parsePostback(data: unknown): { act: 'open' | 'status' | 'solved'; ticket?: string } | null {
  const s = String(data ?? '');
  if (s === PB.open) return { act: 'open' };
  if (s === PB.status) return { act: 'status' };
  const m = /^gt=solved&t=(T-\d{1,10})$/.exec(s);
  return m ? { act: 'solved', ticket: m[1] } : null;
}
/* ปุ่มส่ง "ข้อความ" (message action) แทน postback (30 พ.ย. 2026): webhook ของ LINE OA ชี้ไปที่ AI บน VPS ตั้งแต่ 26 พ.ย.
   postback จึงไม่ถึง guru-tickets · ข้อความปกติ VPS ส่งต่อมาทาง /api/bot/cases ทุกข้อความ → guru-tickets อ่านคำสั่งจากข้อความ (parseCommand) */
export const CMD = { open: 'เปิด Ticket', status: 'ดูสถานะ Ticket', solved: (id: string) => `${id} แก้ไขแล้ว` };
export function parseCommand(text: unknown): Cmd | null {
  const s = String(text ?? '').trim().replace(/\s+/g, ' ');
  if (s === 'เมนู') return { act: 'menu' };
  if (s === 'เมนูวันหยุด') return { act: 'menu', holiday: true };   // เรียกดูเมนูวันหยุดได้ทุกวัน (ใช้ทดสอบ)
  if (s === 'แจ้งเหตุด่วน') return { act: 'topic', topic: 'urgent' };   // ปุ่มเดียวของเมนูวันหยุด
  const tp = (Object.keys(TOPICS) as TopicKey[]).find(k => TOPICS[k].text === s);
  if (tp) return { act: 'topic', topic: tp };
  if (/^เปิด ?ticket$/i.test(s) || /^เปิด ?ทิ[กค]เก็ต$/.test(s)) return { act: 'open' };
  if (/^(ดู)?สถานะ ?ticket$/i.test(s) || s === 'สถานะ') return { act: 'status' };
  const m = /^(T-\d{1,10}) ?แก้ไขแล้ว$/i.exec(s);
  return m ? { act: 'solved', ticket: m[1].toUpperCase() } : null;
}
const pbAction = (label: string, _data: string, text = label) => ({ type: 'message', label: label.slice(0, 20), text });

/** การ์ดชวนกดเปิด Ticket (Flex ค้างอยู่ในแชท กดย้อนหลังได้) + Quick Reply ใต้ช่องพิมพ์ */
export function openTicketPrompt(oh = officeHours()) {
  const note = oh.open ? 'เวลาทำการ จ–ศ 9:00–18:00 น.' : `ตอนนี้นอกเวลาทำการ · เปิด Ticket ได้ ทีมจะดำเนินการ${oh.next}`;
  return {
    type: 'flex', altText: 'กดปุ่ม "เปิด Ticket" เพื่อให้ทีม IT Helpdesk ช่วยแก้ปัญหา',
    contents: {
      type: 'bubble', size: 'kilo',
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: 'ต้องการให้ทีมช่วยแก้ปัญหา?', weight: 'bold', size: 'md', wrap: true },
        { type: 'text', text: 'กดปุ่ม "เปิด Ticket" เพื่อรับเลข Ticket ทีม IT Helpdesk จะติดต่อกลับทาง LINE รีโมท หรือโทรศัพท์', size: 'sm', color: '#555555', wrap: true },
        { type: 'text', text: note, size: 'xs', color: '#888888', wrap: true },
      ] },
      footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'button', style: 'primary', color: '#0B6BCB', height: 'sm', action: pbAction('เปิด Ticket', PB.open) },
        { type: 'button', style: 'link', height: 'sm', action: pbAction('ดูสถานะ Ticket', PB.status) },
      ] },
    },
    quickReply: { items: [{ type: 'action', action: pbAction('เปิด Ticket', PB.open) }, { type: 'action', action: pbAction('ดูสถานะ Ticket', PB.status) }] },
  };
}

/** ภาพเมนู 4 ปุ่ม: baseUrl ต่อท้าย /<ความกว้าง> เองโดย LINE (240/300/460/700/1040) · ปิดบางปุ่มได้: ปุ่มที่เหลือเรียงใหม่ ใช้ภาพ /api/line-menu-m<mask>
   ตำแหน่งต้องตรงกับ tools/make-line-menu.ps1 · ไม่เหลือปุ่มเลย = null (ไม่ส่งเมนู) */
export function menuMessage(baseUrl: string, keys: TopicKey[] = Object.keys(TOPICS) as TopicKey[]) {
  const all = Object.keys(TOPICS) as TopicKey[], on = all.filter(k => keys.includes(k)), n = on.length;
  if (!n) return null;
  const mask = on.reduce((m, k) => m | (1 << all.indexOf(k)), 0), height = n > 2 ? 693 : 346;
  return { type: 'imagemap', baseUrl: mask === 15 ? baseUrl : `${baseUrl}-m${mask}`, altText: `เมนูแจ้งปัญหา: ${on.map(k => TOPICS[k].text).join(' · ')}`, baseSize: { width: 1040, height },
    actions: on.map((k, i) => { const y = Math.floor(i / 2) * 346; return { type: 'message', text: TOPICS[k].text, area: { x: i === n - 1 && n % 2 ? 260 : (i % 2) * 520, y, width: 520, height: y ? 347 : 346 } }; }) };
}

/** เมนูนอกเวลา/วันหยุด: ภาพเดียว ปุ่มเดียว "แจ้งเหตุด่วน" */
export const urgentMenuMessage = (baseUrl: string) => ({ type: 'imagemap', baseUrl, altText: 'นอกเวลาทำการรับเฉพาะเหตุด่วน: กดแจ้งเหตุด่วน', baseSize: { width: 1040, height: 520 },   // ภาพจัตุรัสครึ่งความสูงตรงกลาง ไม่ให้ปุ่มใหญ่เต็มแชท
  actions: [{ type: 'message', text: 'แจ้งเหตุด่วน', area: { x: 260, y: 0, width: 520, height: 520 } }] });

/** ข้อความหลังเปิด Ticket สำเร็จ */
export function ticketOpenedText(id: string, oh = officeHours(), existing = false) {
  const head = existing ? `คุณมี Ticket ${id} เปิดอยู่แล้ว ทีมกำลังดูแลเรื่องนี้ครับ` : `เปิด Ticket ${id} แล้วครับ`;
  const tail = oh.open ? 'ทีม IT Helpdesk จะติดต่อกลับโดยเร็ว พิมพ์รายละเอียดหรือส่งรูปเพิ่มในห้องนี้ได้เลย ข้อความจะบันทึกเข้า Ticket'
    : `ตอนนี้นอกเวลาทำการ (จ–ศ 9:00–18:00 น.) ทีมจะดำเนินการ${oh.next} พิมพ์รายละเอียดหรือส่งรูปไว้ก่อนได้เลย`;
  return { type: 'text', text: `${head}\n${tail}\nเลข Ticket: ${id}`,
    quickReply: { items: [{ type: 'action', action: pbAction('ดูสถานะ Ticket', PB.status) }, { type: 'action', action: pbAction('แก้ไขแล้ว', '', CMD.solved(id)) }] } };
}

/** คำตอบสั้นหลังกดปุ่มในภาพเมนู: รับเรื่อง + เลขทิกเกต + คำถามต่อ ในข้อความเดียว (นอกเวลาทำการต่อท้ายว่าทีมดูแลเมื่อไร) */
export const HOLIDAY_TEXT = 'ตอนนี้นอกเวลาทำการ (จ–ศ 9:00–18:00 น.) ทีมรับเฉพาะเหตุด่วนครับ หากเร่งด่วนกดปุ่มด้านล่างเพื่อแจ้งเหตุได้เลย';
/* วันหยุดพิเศษที่ทีมเพิ่มเองในตั้งค่าเอไอ: วันที่ (เวลาไทย) + ข้อความตอบ + เปิดปุ่มแจ้งเหตุด่วนหรือไม่ · วันซ้ำ = ใช้รายการหลังสุด */
export type SpecialDay = { date: string; text: string; urgent: boolean };
export const DAY_TEXT = 'วันนี้เป็นวันหยุดครับ ทีมจะติดต่อกลับในวันทำการถัดไป';
export const cleanDays = (x: unknown): SpecialDay[] => [...new Map((Array.isArray(x) ? x : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d?.date))
  .map(d => [d.date, { date: d.date, text: String(d.text ?? '').trim().slice(0, 300) || DAY_TEXT, urgent: d.urgent === true }])).values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-100);

/* กดปุ่มหัวข้อ = ตอบด้วยข้อความที่ตั้งไว้ของปุ่มนั้น · เว้นขอรีโมทที่ส่งเลข RustDesk มาแล้ว และปุ่มปัญหาทั่วไป/ติดต่อเจ้าหน้าที่ที่ลูกค้าพิมพ์เรื่องมาก่อนแล้ว = แค่รับเรื่อง ไม่ถามซ้ำ */
export const buttonAsk = (topic: TopicKey, ask: string, detail: string) => (topic === 'remote' && remoteIdIn(detail)) || ((topic === 'general' || topic === 'contact') && toldMatter(detail)) ? '' : ask;

export function topicReply(id: string, ask: string, oh = officeHours()) {
  return { type: 'text', text: [`รับเรื่องแล้วครับ (${id})`, ask, oh.open ? '' : `ทีมดูแล${oh.next}ครับ`].filter(Boolean).join('\n') };
}

/** สถานะ Ticket ของลูกค้า (ไม่เกิน 5 งาน) + ปุ่ม "แก้ไขแล้ว" ต่องาน */
export function statusMessage(rows: { id: string; subject: string; status: string }[], label: Record<string, string>) {
  if (!rows.length) return { type: 'text', text: 'ตอนนี้ไม่มี Ticket ที่เปิดอยู่ครับ ถ้ามีปัญหาให้กดปุ่ม "เปิด Ticket"', quickReply: { items: [{ type: 'action', action: pbAction('เปิด Ticket', PB.open) }] } };
  const text = 'Ticket ที่เปิดอยู่:\n' + rows.slice(0, 5).map(r => `• ${r.id} ${r.subject} — ${label[r.status] ?? r.status}`).join('\n') + '\n\nถ้าเรื่องไหนใช้งานได้แล้ว กด "แก้ไขแล้ว" ได้ครับ เจ้าหน้าที่จะตรวจสอบและปิด Ticket ให้';
  return { type: 'text', text: text.slice(0, 4900), quickReply: { items: rows.slice(0, 5).map(r => ({ type: 'action', action: pbAction(CMD.solved(r.id), '', CMD.solved(r.id)) })) } };
}

/** ข้อความแจ้งเตือนเข้ากลุ่มทีม: งานที่น่าจะเสร็จแล้วแต่ยังไม่ปิด (จัดกลุ่มตามผู้รับเรื่อง) */
export function reminderText(day: string, rows: { id: string; subject: string; assignee: string | null; why: string[] }[], webUrl = 'https://guru-tickets.com') {
  const by = new Map<string, typeof rows>();
  for (const r of rows) { const k = r.assignee || 'ยังไม่มีผู้รับเรื่อง'; by.set(k, [...(by.get(k) ?? []), r]); }
  const parts = [...by].map(([who, rs]) => `👤 ${who} (${rs.length})\n` + rs.map(r => `• ${r.id} ${r.subject.slice(0, 50)} — ${r.why.join(', ')}`).join('\n'));
  return `🔔 เตือนปิด Ticket ${day} (17:00)\nงานที่ทำเสร็จแล้วแต่ยังไม่ปิด ${rows.length} งาน — ผู้รับเรื่องกรุณาตรวจสอบและกด "ทำเสร็จ" บนเว็บ\n\n${parts.join('\n\n')}\n\n${webUrl}`.slice(0, 4900);
}

/** วันเริ่มใช้งานจริงกับลูกค้า (เจ้าของสั่ง: 1 ธ.ค. 2026) · ก่อนวันนี้ .20 ไม่ส่งการ์ดปุ่มเอง และไม่ส่งเตือนปิดงาน 17:00
    (ปุ่มที่ลูกค้ากดเอง/ทีมใช้งานในเว็บ ยังทำงานตามปกติ) · ตั้งทับได้ด้วย LINE_TICKET_START=YYYY-MM-DD */
export const liveFrom = (env = process.env.LINE_TICKET_START) => /^\d{4}-\d{2}-\d{2}$/.test(String(env ?? '')) ? String(env) : '2026-12-01';
export const isLive = (d = new Date(), start = liveFrom()) => bkkDay(d) >= start;

/** ถึงเวลาส่งเตือนไหม: จ–ศ (ไม่ใช่วันหยุด) ตั้งแต่ 17:00 ถึง 17:59 · เริ่มตั้งแต่วันใช้งานจริง */
export function reminderDue(d = new Date(), hol = holidays(), hour = Number(process.env.LINE_REMIND_HOUR ?? 17)) {
  const b = bkk(d);
  return isLive(d) && workday(b, hol) && b.getUTCHours() === hour;
}

/* ตั้งเวลาเปิด-ปิดเมนู LINE (แถบเมนู/ภาพเมนู): วันในสัปดาห์ (0=อาทิตย์) ช่วงเวลา และช่วงวันที่ (ไม่ใส่ = ไม่จำกัด) · เวลาไทย
   shortcut: ช่วงข้ามเที่ยงคืน (เช่น 22:00-06:00) ตรวจวันตามวันปัจจุบัน ไม่ใช่วันที่เริ่ม · ถ้าต้องแม่นกว่านี้ค่อยแยกเป็นสองช่วง */
export type MenuSched = { off?: boolean; on: boolean; days: number[]; from: string; to: string; start: string; end: string };
const HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-\d{2}-\d{2}$/;
/* ค่าเริ่มต้นเมนูวันหยุด: เสาร์–อาทิตย์ทั้งวัน (เวลาเปิด = เวลาปิด = เปิดทั้งวัน) */
export const HOLIDAY_SCHED_DEF = { days: [6, 0], from: '00:00', to: '00:00' };
export const cleanSched = (x: any, def: { days: number[]; from: string; to: string } = { days: [1, 2, 3, 4, 5], from: '08:30', to: '17:30' }): MenuSched => {
  const days = [...new Set((Array.isArray(x?.days) ? x.days : []).map(Number).filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() as number[];
  return { on: x?.on === true, days: days.length ? days : def.days, from: HM.test(x?.from) ? x.from : def.from, to: HM.test(x?.to) ? x.to : def.to,
    start: YMD.test(x?.start) ? x.start : '', end: YMD.test(x?.end) ? x.end : '', ...(x?.off === true ? { off: true } : {}) };
};
export function schedOpen(s: MenuSched, now = new Date()): boolean {
  if (s.off) return !officeHours(now).open;   // "นอกเวลาทำการ" = เปิดทุกครั้งที่ไม่ใช่ จ–ศ 9:00–18:00 (รวมวันหยุด)
  const t = new Date(now.getTime() + 7 * 3600_000), iso = t.toISOString(), date = iso.slice(0, 10), hm = iso.slice(11, 16);
  if (!s.days.includes(t.getUTCDay()) || (s.start && date < s.start) || (s.end && date > s.end)) return false;
  return s.from === s.to ? true : s.from < s.to ? hm >= s.from && hm < s.to : hm >= s.from || hm < s.to;
}
/* เดาบริษัทจากโดเมนอีเมลที่ลูกค้าพิมพ์ เทียบกับอีเมล/เว็บไซต์ของบริษัท · อีเมลสาธารณะไม่นับ · ต้องตรงบริษัทเดียว */
const FREE_MAIL = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|proton|protonmail)\./;
export function companyByDomain(text: unknown, rows: { id: string; refs: string | null }[]): string | null {
  const said = [...String(text ?? '').toLowerCase().matchAll(/[a-z0-9._%+-]@((?:[a-z0-9-]+\.)+[a-z]{2,})/g)].map(m => m[1]).filter(d => !FREE_MAIL.test(d));
  if (!said.length) return null;
  const hit = rows.filter(r => (String(r.refs ?? '').toLowerCase().match(/(?:[a-z0-9-]+\.)+[a-z]{2,}(?![a-z0-9._%+-]*@)/g) ?? []).some(d => said.includes(d.replace(/^www\./, ''))));
  return hit.length === 1 ? hit[0].id : null;
}

/* คำในข้อความไว้เทียบตัวย่อ · แยกไทยกับอังกฤษที่พิมพ์ติดกันด้วย ("จากGCFครับ" → จาก, gcf, ครับ) */
export const coTokens = (text: string) => (text.toLowerCase().match(/[a-z0-9&]+|[\u0E00-\u0E7F]+/g) ?? []).map(x => x.replace(/&/g, '')).filter(x => x.length >= 2);
/* คำแรกของชื่อไทย (ไม่นับคำว่าบริษัท/จำกัด) — ลูกค้ามักเรียกสั้น ๆ เช่น "เตชะจรัส" · สั้นกว่า 5 ตัวไม่ใช้ */
export function thaiShortName(name: string) {
  const w = name.replace(/\(.*?\)|บริษัท|ห้างหุ้นส่วนจำกัด|หจก\.?|บจก\.?|มูลนิธิ|จำกัด/g, ' ').trim().split(/\s+/)[0] ?? '';
  return w.length >= 5 && /[\u0E00-\u0E7F]/.test(w) ? w : '';
}
