/* กฎ Ticket ทาง LINE (เจ้าของสั่ง 29 พ.ย. 2026)
   - ลูกค้าขอให้แก้ปัญหา (รีโมท / โทร / บอกวิธีแก้) → ต้องกดปุ่ม "เปิด Ticket" ทุกครั้ง แล้วเห็นเลข Ticket ในห้องแชท
   - เวลาทำการ จ–ศ 9:00–18:00 (เวลาไทย) · นอกเวลา/วันหยุด ยังเปิด Ticket ได้ ทีมดำเนินการวันทำการถัดไป 9:00
   - ปิด Ticket ได้เฉพาะเจ้าหน้าที่ผู้รับเรื่องบนเว็บ (ไม่มีปิดอัตโนมัติ) · ลูกค้ากด "แก้ไขแล้ว" ได้ = แจ้งเจ้าหน้าที่เท่านั้น
   ไฟล์นี้เป็นฟังก์ชันล้วน (ไม่แตะฐานข้อมูล) ทดสอบได้ใน line.flow.test.ts */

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

/** เมนูวันหยุด: ภาพเดียว ปุ่มเดียว "แจ้งเหตุด่วน" (วันหยุดรับเฉพาะเหตุด่วน) */
export const urgentMenuMessage = (baseUrl: string) => ({ type: 'imagemap', baseUrl, altText: 'วันหยุดรับเฉพาะเหตุด่วน: กดแจ้งเหตุด่วน', baseSize: { width: 1040, height: 520 },   // ภาพจัตุรัสครึ่งความสูงตรงกลาง ไม่ให้ปุ่มใหญ่เต็มแชท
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
export const HOLIDAY_TEXT = 'วันนี้เป็นวันหยุด ทีมรับเฉพาะเหตุด่วนครับ หากเร่งด่วนกดปุ่มด้านล่างเพื่อแจ้งเหตุได้เลย';
/* วันหยุดพิเศษที่ทีมเพิ่มเองในตั้งค่าเอไอ: วันที่ (เวลาไทย) + ข้อความตอบ + เปิดปุ่มแจ้งเหตุด่วนหรือไม่ · วันซ้ำ = ใช้รายการหลังสุด */
export type SpecialDay = { date: string; text: string; urgent: boolean };
export const DAY_TEXT = 'วันนี้เป็นวันหยุดครับ ทีมจะติดต่อกลับในวันทำการถัดไป';
export const cleanDays = (x: unknown): SpecialDay[] => [...new Map((Array.isArray(x) ? x : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d?.date))
  .map(d => [d.date, { date: d.date, text: String(d.text ?? '').trim().slice(0, 300) || DAY_TEXT, urgent: d.urgent === true }])).values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-100);

/* กดปุ่มหัวข้อ = ตอบด้วยข้อความที่ตั้งไว้ของปุ่มนั้นเสมอ · เว้นแค่ขอรีโมทที่ส่งเลข RustDesk มาแล้ว ไม่ถามเลขซ้ำ */
export const buttonAsk = (topic: TopicKey, ask: string, detail: string) => topic === 'remote' && remoteIdIn(detail) ? '' : ask;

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

/** ความรู้จากไฟล์ .md ของทีม: แยกเป็นหัวข้อ (## ...) แล้วหยิบ n หัวข้อที่ตรงกับบทสนทนามากสุด (รวมไม่เกิน limit ตัวอักษร) */
export function pickKnowledge(query: string, files: { name: string; text: string }[], n = 2, limit = 1200): string {
  const chunks = files.flatMap(f => String(f.text).split(/^(?=## )/m).map(t => t.trim()).filter(t => t.length > 10).map(t => ({ t })));
  const q = grams(query);
  const hits = chunks.map(c => { const g = grams(c.t); let hit = 0; for (const x of g) if (q.has(x)) hit++; return { c, hit, score: hit / Math.sqrt(g.size || 1) }; })
    .filter(x => x.hit >= 4).sort((a, b) => b.score - a.score).slice(0, n);
  let out = '', left = limit;
  for (const h of hits) { const t = h.c.t.slice(0, left); out += t + '\n'; left -= t.length; if (left < 50) break; }
  return out ? `ความรู้จากทีมของเรา (ใช้เป็นแนวทางถ้าตรงกับปัญหา ห้ามคัดลอกทั้งก้อน):\n${out.trim()}` : '';
}

/* ---------- เอไอตอบลูกค้าเองจากเว็บเซิร์ฟเวอร์ ตามโหมดในแผงตั้งค่าเอไอ (เจ้าของสั่ง 5 ธ.ค. 2026 · แทนบอทเครื่อง .60) ---------- */
export const AI_MAX_REPLIES = 6;   // ต่อ 1 งาน · เกินนี้ให้คนรับช่วง
export const AI_GREET = 'รับเรื่องแล้วครับ กำลังดำเนินการให้ครับ';
export const AI_MODE_RULE: Record<string, string> = {
  normal: 'โหมดตอบปกติ: ตอบคำถามทั่วไปและแนะนำให้ลองแก้เบื้องต้นที่ปลอดภัยได้ทีละขั้น ถ้าลองแล้วไม่หายหรือไม่แน่ใจให้บอกว่าส่งเรื่องให้ทีมช่างแล้ว',
  full: 'โหมดช่วยแก้: แนะนำให้ลองแก้เบื้องต้นที่ปลอดภัยได้ทีละขั้น ถ้าลองแล้วไม่หายหรือไม่แน่ใจให้บอกว่าส่งเรื่องให้ทีมช่างแล้ว',
};
/* เรื่องความปลอดภัย ไม่ให้เอไอแต่งคำตอบเอง ใช้ข้อความตายตัวแล้วให้คนรับช่วง (ทดลองแล้วโมเดลแนะนำให้ถอดปลั๊กเครื่อง) */
export const SECURITY_RE = /แฮก|แฮค|ไวรัส|เรียกค่าไถ่|มัลแวร์|ransom|hack|virus|malware/i;
/* เรื่องที่เอไอทำเองไม่ได้ (รหัสผ่าน/บัญชี/ตั้งค่าเมล/รีโมท/เซิร์ฟเวอร์/ราคา): ไม่ตอบลูกค้าเลย รอช่างรับ — ถ้าไม่มีใครรับจะมีแจ้งเตือนหาช่าง (รอบตรวจใน bot.routes) */
export const OUT_OF_SCOPE_RE = /รหัสผ่าน|พาสเวิร์ด|password|ลืมรหัส|(เปลี่ยน|รีเซ็ต|รีเซต|ปลดล็อก)[^\n]{0,8}รหัส|(สร้าง|ตั้ง|ย้าย|เพิ่ม|ลบ|แก้)[^\n]{0,10}(อีเมล|เมล|email|บัญชี|ยูสเซอร์|user)|ใบเสนอราคา|ราคา|เซิร์ฟเวอร์|server|โดเมน|\bdns\b|ไฟร์วอลล์|สำรองข้อมูล|กู้ข้อมูล|backup|รีโมท|remote/i;
/* ถามเก็บข้อมูลรอบเดียว: รวมเป็นข้อความเดียว ไม่เกิน 2 เรื่อง เฉพาะที่ลูกค้ายังไม่ได้บอก (1 push ต่อเรื่อง) แล้วส่งต่อช่างเงียบ ๆ
   ตรวจจากข้อความของลูกค้าเท่านั้น (ไม่นับคำถามที่เราถามเอง) · สำนวนสลับตามเลขทิกเก็ต กันซ้ำทุกเรื่อง */
type Need = { ask: string; have: (cust: string, o: IntakeOpt) => boolean };
type IntakeOpt = { knownWho?: boolean; seed?: number };
const N_WHO: Need = { ask: 'ชื่อผู้ใช้หรืออีเมลที่มีปัญหา', have: (c, o) => !!o.knownWho || /[\w.+-]+@[\w-]+\./.test(c) };
const N_PHONE: Need = { ask: 'เบอร์โทรกลับ', have: c => /(?<!\d)0\d[\d\s-]{7,11}\d/.test(c) };
const N_PC: Need = { ask: 'ชื่อเครื่องที่ใช้อยู่', have: c => !!remoteIdIn(c) || /ชื่อเครื่อง|pc-?\d|desktop-|laptop-/i.test(c) };
const N_SHOT: Need = { ask: 'ข้อความที่ขึ้นหรือรูปหน้าจอ', have: c => /\[ส่ง(รูป|ภาพ)|error|ขึ้นว่า|ขึ้นข้อความ|รหัสข้อผิดพลาด/i.test(c) };
const N_PLACE: Need = { ask: 'สาขาหรือสถานที่ที่เกิดเรื่อง', have: c => /สาขา|ชั้น\s*\d|อาคาร|ออฟฟิศ|โรงงาน|คลัง/.test(c) };
const N_USE: Need = { ask: 'สถานที่ที่จะใช้งาน', have: c => /สาขา|ชั้น\s*\d|อาคาร|ออฟฟิศ|โรงงาน|คลัง|ที่ทำงาน/.test(c) };
const N_IMPACT: Need = { ask: 'จำนวนเครื่องหรือคนที่ได้รับผลกระทบ', have: c => /\d+\s*(เครื่อง|คน|ตัว|ท่าน)|ทั้งหมด|ทุกเครื่อง|ทุกคน/.test(c) };
const N_APP: Need = { ask: 'ระบบหรือโปรแกรมที่มีปัญหา', have: c => c.replace(/\s+/g, '').length >= 40 };
const N_ITEM: Need = { ask: 'สินค้าหรือบริการที่ต้องการพร้อมจำนวน', have: c => /\d/.test(c) && c.replace(/\s+/g, '').length >= 25 };
export type IntakeCat = 'account' | 'mail' | 'remote' | 'infra' | 'quote' | 'other';
export const intakeCat = (t: string): IntakeCat =>
  /ใบเสนอราคา|ราคา|ซื้อ|สั่ง/.test(t) ? 'quote'
  : /เซิร์ฟเวอร์|server|เราเตอร์|สวิตช์|ไฟร์วอลล์|สำรองข้อมูล|กู้ข้อมูล|backup|โดเมน|\bdns\b|vpn/i.test(t) ? 'infra'
  : /รหัสผ่าน|พาสเวิร์ด|password|ลืมรหัส|ปลดล็อก|ยูสเซอร์|บัญชี/i.test(t) ? 'account'
  : /อีเมล|เมล|email|outlook/i.test(t) ? 'mail'
  : /รีโมท|remote/i.test(t) ? 'remote' : 'other';
export const INTAKE_NEEDS: Record<IntakeCat, Need[]> = {
  account: [N_WHO, N_APP], mail: [N_WHO, N_SHOT], remote: [N_PC, N_PHONE], infra: [N_PLACE, N_IMPACT], quote: [N_ITEM, N_USE], other: [N_WHO, N_SHOT],
};
const ASK_FORMS: ((x: string) => string)[] = [x => `รบกวนแจ้ง${x}ด้วยครับ`, x => `ขอ${x}หน่อยครับ`, x => `แจ้ง${x}มาได้เลยครับ`, x => `ขอทราบ${x}ด้วยนะครับ`];
export const INTAKE_DONE = '(จบการเก็บข้อมูล)';   // ตัวบอกว่าไม่ต้องถามแล้ว ไม่ส่งถึงลูกค้า · ระบบเงียบแล้วแจ้งเตือนช่าง
/** idx 0 = ยังไม่ได้ถาม → คำถามรวม (หรือ DONE ถ้าไม่ขาดอะไร/ลูกค้าเล่ามายาวแล้ว) · idx 1 = ถามไปแล้ว ลูกค้าตอบแล้ว → DONE · idx ≥ 2 = null (จบแล้ว) */
export function intakeStep(cat: IntakeCat, idx: number, talk = '', o: IntakeOpt = {}): { q: string; next: number } | null {
  if (idx >= 2) return null;
  if (idx === 1) return { q: INTAKE_DONE, next: 2 };
  const cust = talk.split('\n').filter(l => !/^ช่าง:/.test(l)).join('\n');
  // shortcut: ข้อความลูกค้ายาว ≥80 ตัวอักษรถือว่าให้รายละเอียดมาแล้ว · ถ้าถามพลาดบ่อยค่อยให้โมเดลตัดสิน
  if (cust.replace(/^(ลูกค้า|ช่าง):\s*/gm, '').length >= 80) return { q: INTAKE_DONE, next: 2 };
  const miss = INTAKE_NEEDS[cat].filter(n => !n.have(cust, o)).map(n => n.ask).slice(0, 2);
  if (!miss.length) return { q: INTAKE_DONE, next: 2 };
  return { q: ASK_FORMS[(o.seed ?? 0) % ASK_FORMS.length](miss.join(' และ')), next: 1 };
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
  if (!out || !safeReply(out)) return false;
  if (out.length > Math.max(60, orig.length * 1.4) || out.length < Math.min(8, orig.length)) return false;
  if (/\*\*|^\s*[-•\d]+[.)]\s|\n\s*[-•]\s|—|["“”]/.test(out)) return false;
  if (isSkipReply(out) !== isSkipReply(orig)) return false;
  return keepTokens(orig).every(k => out.includes(k));
}
/* ลูกค้าลองตามที่เอไอบอกแล้วไม่หาย → ไม่ฝืนแก้ต่อ ไม่ส่งคำตอบเดิมซ้ำ ส่งต่อช่างทันที + แจ้งเตือนช่างให้เข้าไปทำ/รีโมท */
/* เรื่องเงิน/ใบแจ้งหนี้: เอไอห้ามตอบเด็ดขาด เงียบแล้วแจ้งช่าง/ผู้ดูแล (ไม่ถามเก็บข้อมูล) */
export const MONEY_RE = /ใบแจ้งหนี้|วางบิล|ใบเสร็จ|ใบกำกับ|ใบลดหนี้|ภาษี|หัก ?ณ ?ที่จ่าย|invoice|receipt|payment|\bslip\b|สลิป|(?<!โม)บิล(?!ด์)|ค้างชำระ|ชำระ|ค้างจ่าย|มัดจำ|พร้อมเพย์|เลข(ที่)?บัญชี|บัญชี(ธนาคาร|บริษัท)|เช็ค(พร้อม|เงินสด|ธนาคาร)|(รับ|วาง|เก็บ|ส่ง|ออก)เช็ค|หลักฐานการโอน|cheque|statement|เครดิตเทอม|โอน(แล้ว|ให้แล้ว|เข้า|ค่า|ยอด|ตัง)|จ่าย(แล้ว|ค่า|ยอด|ตัง)|ยอด(โอน|ค้าง|ชำระ|รวม|ที่ต้อง)|(?<!ตั้ง|ตั่ง)ค่า ?(เช่า|บริการ|ใช้จ่าย|จ้าง|แรง|ซ่อม|อะไหล่|เดินทาง|รายเดือน|รายปี|ลิขสิทธิ์|ไลเซนส์|license|ma(?![a-z])|เซิร์ฟ|เซิฟ|server|โดเมน|โฮส|เน็ต|อินเ)|\d ?(บาท|thb)|เงิน|หนี้/i;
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
/** ข้อความนี้ชัดว่าเป็นงานไอที (มีอาการเสีย หรือขอให้ทำงานไอที) ไม่ต้องถามเอไอซ้ำ */
export const clearlyIT = (text: string): boolean => { const t = noMoney(text); return SECURITY_RE.test(text) || IT_JOB.test(t) || (IT_THING.test(t) && IT_FAULT.test(t)); };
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
export const REMOTE_ASK_RE = /รีโมท|remote|rustdesk|anydesk|teamviewer|ultraviewer|ขอเข้าเครื่อง/i;
export const NOT_FIXED_RE = /ยังไม่(ได้|หาย|ดีขึ้น|ปกติ)|ยังเหมือนเดิม|เหมือนเดิม|ไม่ได้ผล|ไม่หาย|ยัง(เป็น|ขึ้น|ใช้ไม่ได้|ไม่ติด|ปริ้นไม่ออก|ไม่ออก)|ลอง(แล้ว|ทำแล้ว)[^\n]{0,15}(ไม่|ยัง)|ก็ยังไม่/;
const normRp = (t: string) => String(t).replace(/[\s\p{P}]+/gu, '').toLowerCase();
const gramsRp = (t: string) => { const n = normRp(t), g = new Set<string>(); for (let i = 0; i + 2 <= n.length; i++) g.add(n.slice(i, i + 2)); return g; };
/** คำตอบใหม่ซ้ำกับที่เอไอเคยตอบในงานนี้หรือไม่ (ข้อความเหมือนเดิมหรือคล้ายเกิน 75%) */
export function isRepeat(out: string, prev: string[]): boolean {
  const a = gramsRp(out); if (!a.size) return false;
  return prev.some(p => { const b = gramsRp(p); if (!b.size) return false; let k = 0; for (const x of a) if (b.has(x)) k++; return k / (a.size + b.size - k) >= 0.75; });
}
export const isMoneySkip = (t: string | null) => !!t && /^\s*SKIP\W*MONEY\b/i.test(t);
export const isSkipReply = (t: string | null) => !!t && /^\s*SKIP\b/i.test(t);
export const AI_SECURITY = 'ระหว่างนี้รบกวนถอดสายแลนและปิด Wi-Fi ของเครื่องนั้นไว้ก่อนนะครับ';
/** รอบนี้เอไอควรทำอะไร: ช่างรับงานหรือตอบแล้ว = เงียบ · ทักทาย = ครั้งเดียวต่องาน */
export function replyPlan(x: { allowGreet: boolean; allowReply: boolean; open: boolean; staffIn: boolean; sent: number; isText: boolean }): 'none' | 'greet' | 'ai' {
  if (!x.allowGreet || !x.open || x.staffIn || x.sent >= AI_MAX_REPLIES) return 'none';
  if (!x.allowReply) return x.sent ? 'none' : 'greet';
  return x.isText || x.sent ? 'ai' : 'none';   // รูป/วิดีโอแรกของงาน: รอข้อความตัวอักษรก่อน · แต่ถ้าเอไอคุยอยู่แล้ว (เช่นขอให้ส่งรูป) ลูกค้าส่งรูปมาต้องตอบต่อ
}
/** ด่านสุดท้ายก่อนส่งโดยไม่มีคนตรวจ: ตัวอักษรต่างภาษา · ขอรหัสผ่าน/OTP · ให้ปิดระบบป้องกัน · สัญญารีโมท/โทร/เข้าไปหา */
export function safeReply(t: string | null): t is string {
  if (!t || t.length > 600) return false;
  if (/[^\u0000-\u024F\u0E00-\u0E7F\u2000-\u206F\s]/.test(t)) return false;
  if (/(ขอ|บอก|ส่ง|แจ้ง|พิมพ์)[^\n]{0,20}(รหัสผ่าน|พาสเวิร์ด|password|otp)/i.test(t)) return false;
  if (/ปิด[^\n]{0,20}(แอนตี้?ไวรัส|แอนติไวรัส|ไฟร์วอลล์|antivirus|firewall|defender)/i.test(t)) return false;
  if (/(เปลี่ยน|รีเซ็ต|รีเซต|ตั้ง|แก้)[^\n]{0,12}(รหัสผ่าน|พาสเวิร์ด|password)[^\n]{0,8}(ให้|แล้ว)/i.test(t)) return false;   // อย่าอ้างว่าทำเรื่องบัญชีให้ได้
  if (/ส่ง(ต่อ|ให้|เรื่องให้)[^\n]{0,6}(ช่าง|ทีม)|ให้ช่าง(ดู|ตรวจ|ติดต่อ)/.test(t)) return false;   // ห้ามบอกว่าส่งต่อช่าง · ถ้าทำเองไม่ได้ให้เงียบ ระบบแจ้งเตือนช่างเอง
  if (/รีโมท|remote|rustdesk|anydesk|teamviewer|ultraviewer|ขอเข้าเครื่อง/i.test(t)) return false;   // เอไอห้ามพูดเรื่องรีโมทเอง · ให้ช่างเป็นคนเสนอ
  return !/(เดี๋ยว|จะ)(ผม|ทีมงาน)?(จะ)?(รีโมท|โทร|เข้าไป)/.test(t);
}

/* ความรู้พื้นฐานไอที/โปรแกรมสำนักงานให้เอไอใช้ตอบลูกค้า: ถามหรือให้ลองทีละอย่างตามลำดับนี้ ไม่แต่งขั้นตอนเกินที่เขียนไว้
   ไม่ใช่ฐานข้อมูลฉบับเต็ม — เพิ่มหัวข้อได้เมื่อเจอเรื่องที่ตอบพลาดบ่อย */
export const AI_BASICS = `ความรู้พื้นฐานที่ช่างใช้ (ถามหรือให้ลองทีละอย่างตามลำดับ ไม่ข้ามไปเรื่องยาก):
- เน็ตหลุด: ถามว่าเป็นทั้งออฟฟิศหรือเครื่องเดียว · เครื่องเดียว ให้ลองเปิดเว็บอื่น เสียบสายแลนแน่นไหม หรือลองปิดเปิด Wi-Fi · ทั้งออฟฟิศ ให้ดูไฟที่เราเตอร์ว่าติดปกติไหม แล้วลองถอดปลั๊กเราเตอร์ รอ 30 วินาทีแล้วเสียบใหม่
- Wi-Fi ต่อได้แต่ไม่มีเน็ต: ลองลืมเครือข่ายแล้วต่อใหม่ หรือรีสตาร์ทเครื่อง ถ้าเครื่องอื่นก็เป็นแสดงว่าที่เราเตอร์หรือสายเน็ต
- เครื่องพิมพ์ไม่ออก: ดูที่หน้าเครื่องว่ามีไฟแดง กระดาษ หรือข้อความขึ้นไหม · เปิดอยู่และต่อสายหรือ Wi-Fi ไหม · งานพิมพ์ค้างคิว ให้เปิดคิวงานพิมพ์แล้วลบงานที่ค้างออก · เลือกเครื่องพิมพ์ผิดตัวหรือเปล่า
- เครื่องช้า/ค้าง: ปิดโปรแกรมที่ไม่ใช้ รีสตาร์ทเครื่อง 1 รอบ ถามว่าช้าทุกโปรแกรมหรือเฉพาะโปรแกรมเดียว · เพิ่งอัปเดตหรือลงโปรแกรมอะไรไหม
- จอฟ้า (Blue Screen): รีสตาร์ทเครื่อง 1 รอบ · ถอดอุปกรณ์ USB ฮาร์ดดิสก์ภายนอก เครื่องพิมพ์ ที่ต่ออยู่ออกก่อนเปิดใหม่ · ถ้าขึ้นอีกให้จดรหัสที่ขึ้น (เช่น ตัวอักษรตัวใหญ่ที่ท้ายจอ) ห้ามให้ลูกค้าติดตั้งหรือลบโปรแกรมเอง
- เปิดเครื่องไม่ติด: ดูว่าปลั๊กและสายไฟแน่นไหม ไฟที่ตัวเครื่องติดหรือไม่ จอเปิดอยู่ไหม สายจอแน่นไหม · ถ้าไฟติดแต่จอดำ ให้ลองต่อจอเครื่องอื่นหรือสายอื่น
- ลืมรหัสผ่าน/ล็อกอินไม่ได้: ตรวจว่า Caps Lock ติดอยู่ไหม พิมพ์ภาษาถูกไหม ห้ามขอรหัสผ่านจากลูกค้า ให้ทีมงานรีเซ็ตให้
- Outlook/อีเมล: ส่งหรือรับไม่ได้ ให้ดูว่าเน็ตปกติไหม ขึ้นข้อความอะไร (ขอให้ถ่ายรูปหน้าจอ) · กล่องเต็มให้ลบหรือเก็บเมลเก่า · เมลไม่เข้า ลองดูที่โฟลเดอร์ Junk
- Excel/Word ไม่เซฟหรือไฟล์เปิดไม่ได้: ดูว่าขึ้นข้อความว่าอะไร ไฟล์เปิดอยู่ในเครื่องอื่นหรือเป็นแบบอ่านอย่างเดียวไหม · โปรแกรมค้างก่อนเซฟ ให้เปิดโปรแกรมใหม่ มักมีไฟล์กู้คืนให้เลือกทางซ้ายมือ ห้ามปิดทิ้งก่อนดู
- Word/Excel พิมพ์แล้วหน้าเพี้ยน: ลองดูตัวอย่างก่อนพิมพ์ ตรวจขนาดกระดาษ A4 และเครื่องพิมพ์ที่เลือก
- ไฟล์หาย/ลบไฟล์: ให้ดูในถังขยะ (Recycle Bin) ก่อน และอย่าบันทึกอะไรทับที่เดิม
- ไฟล์ในเครื่องอื่น/โฟลเดอร์แชร์เปิดไม่ได้: ถามว่าขึ้นข้อความอะไร ต่อเน็ตหรือเครือข่ายออฟฟิศอยู่ไหม
- โปรแกรมเปิดไม่ขึ้น/ขึ้น error: ขอให้ถ่ายรูปหน้าจอ error และถามว่าเพิ่งเปลี่ยนอะไรไหม ลองปิดแล้วเปิดใหม่หรือรีสตาร์ทเครื่อง
- จอ/เสียง/เมาส์/คีย์บอร์ด: ถอดแล้วเสียบพอร์ตใหม่ ลองพอร์ตอื่น เปลี่ยนแบตหรือถ่าน (ไร้สาย) · เสียงไม่ออก ดูว่าไม่ได้กดปิดเสียงและเลือกลำโพงถูกตัว
- Teams/Zoom: เราไม่ได้ยินเขา = เช็กลำโพงและระดับเสียง · เขาไม่ได้ยินเรา = เช็กไมค์ · ไม่มีภาพ = กล้อง · ทั้งหมด ดูว่าอนุญาตกล้องและไมค์ในโปรแกรมแล้ว เลือกอุปกรณ์ถูกตัว ปิดโปรแกรมอื่นที่ใช้กล้องอยู่
- เครื่องพิมพ์สแกนไม่เข้าเครื่อง/โฟลเดอร์: ถามว่าสแกนที่หน้าเครื่องแล้วขึ้นอะไร ต้องให้ช่างตรวจการตั้งค่า
- ถ้าลองตามนี้แล้วยังไม่หาย หรือเป็นเรื่องนอกเหนือจากนี้ ให้บอกว่าจะให้ช่างดูต่อ ห้ามเดาขั้นตอนเอง
งานที่เอไอทำเองไม่ได้ ห้ามตอบและห้ามสอนขั้นตอน ให้ตอบคำเดียวว่า SKIP (ระบบจะแจ้งช่างเอง):
- เรื่องเงิน ใบแจ้งหนี้ ใบเสร็จ การชำระเงิน ค่าบริการ ค่าเช่า ค่า MA ห้ามตอบเด็ดขาด: ข้อนี้ให้ตอบว่า SKIP MONEY
- เปลี่ยน/รีเซ็ตรหัสผ่านทุกระบบ ปลดล็อกบัญชี เพิ่ม/ลบผู้ใช้ เปลี่ยนสิทธิ์
- ตั้งค่าหรือแก้อีเมล (สร้างบัญชี ตั้ง Outlook ใหม่ แก้โดเมน/DNS ย้ายเมล) การรีโมทเข้าเครื่อง
- เซิร์ฟเวอร์ เครือข่ายหลัก เราเตอร์/สวิตช์/ไฟร์วอลล์ ระบบสำรองข้อมูล กู้ข้อมูล
- ซ่อมหรือเปลี่ยนอะไหล่ ซื้อของ ราคา ใบเสนอราคา สัญญา
- สงสัยโดนแฮก ไวรัส หรือข้อมูลรั่ว
ห้ามให้ลูกค้าแก้อะไรที่เสี่ยงข้อมูลหาย เช่น ฟอร์แมตเครื่อง ลบโปรแกรม แก้รีจิสทรี แก้ไฟล์ระบบ ติดตั้งโปรแกรมที่ไม่รู้จัก`;

/** คำสั่งที่ส่งให้เอไอร่างคำตอบลูกค้า (แยกออกมาให้หน้าเว็บทดลองใช้ชุดเดียวกับระบบจริง) */
export const draftPrompt = (transcript: string, learned = '', auto = ''): string => `คุณคือช่าง IT คนหนึ่งของ Guru IT กำลังพิมพ์ตอบลูกค้าใน LINE ด้วยมือถือ เขียนให้เหมือนคนพิมพ์จริง ไม่ใช่ประกาศหรือบอท
วิธีพิมพ์:
- สั้น 2-3 ประโยค ภาษาพูดสุภาพ ลงท้าย "ครับ" ไม่ต้องใส่ทุกวรรค
- เข้าเรื่องเลย ห้ามขึ้นต้นด้วย "ขออภัยในความไม่สะดวก" "เรียนลูกค้า" "ขอบคุณที่ติดต่อ" "ทางเรายินดี" และไม่ต้องทวนปัญหาของลูกค้า
- แนะนำวิธีลอง 2-3 อย่างที่ง่ายและปลอดภัย เรียงจากง่ายไปยาก เขียนต่อเนื่องเป็นประโยค ไม่ใส่เลขข้อหรือขีดนำหน้า แล้วปิดด้วยให้ลองแล้วบอกผล · ถ้าพอเดาวิธีลองจากเรื่องที่ลูกค้าบอกได้ ให้แนะนำเลยไม่ต้องถามก่อน ถามเฉพาะเมื่อข้อมูลไม่พอ
- ถ้าข้อความล่าสุดเป็น [ส่งรูปภาพ] ช่างดูรูปไม่ได้ ห้ามบอกว่าเห็นรูปหรือจะส่งต่อใคร ให้แนะนำวิธีลองต่อจากอาการที่ลูกค้าบอกไว้
- ใช้คำที่ช่างใช้กับลูกค้า เช่น "รบกวน" "ลอง...ดูก่อนนะครับ" ไม่ใช้คำทางการอย่าง "ดำเนินการ" "ท่าน" "กรุณาแจ้ง"
- ไม่มีคำรับหน้า คำชม หรือคำปิดท้ายแบบบอท เช่น "คำถามดีครับ" "หวังว่าจะช่วยได้" "หากมีข้อสงสัยสอบถามได้ตลอด" "ยินดีให้บริการ"
- ไม่เกริ่น ("มาเช็กกันครับ" "สิ่งสำคัญคือ") ไม่ปิดด้วยประโยคสรุปซ้ำ ไม่ใช้โครง "ไม่ใช่แค่...แต่..." ไม่ยกตัวอย่างเป็นชุดสามอย่าง ไม่ใช้ขีดยาว
- ห้ามพูดซ้ำวิธีที่ช่างบอกไปแล้วในบทสนทนา ถ้าไม่มีวิธีใหม่ที่ปลอดภัยเหลือแล้ว ให้ตอบคำเดียวว่า SKIP (ระบบจะส่งให้ช่างเข้าไปดูเอง)
- ไม่พูดเผื่อหลายชั้น ("อาจจะน่าจะ") ไม่เดาสาเหตุเกินข้อมูลที่มี ไม่อธิบายสิ่งที่ลูกค้ารู้หรือบอกมาแล้ว
กฎ: ห้ามบอกลูกค้าว่าส่งให้ช่างหรือทีมดู ถ้าทำเองไม่ได้ให้ตอบ SKIP · ห้ามพูดถึงการรีโมท ห้ามขอเลข RustDesk/AnyDesk (ให้ช่างตัวจริงเป็นคนเสนอเอง) · ห้ามขอรหัสผ่านหรือ OTP · ห้ามแนะนำให้ปิดแอนติไวรัสหรือไฟร์วอลล์ · ห้ามแต่งราคา นโยบาย หรือเวลานัด · สงสัยโดนแฮก/ไวรัส ให้บอกว่าจะให้ทีมติดต่อกลับทันที
ตัวอย่างน้ำเสียง:
ลูกค้า: เน็ตใช้ไม่ได้ครับ
ช่าง: เป็นทั้งออฟฟิศหรือเครื่องเดียวครับ
ลูกค้า: ปริ้นไม่ออกค่ะ
ช่าง: ลองปิดเครื่องพิมพ์แล้วเปิดใหม่ เช็กว่ากระดาษไม่หมดและสายต่อแน่นดี แล้วลองสั่งพิมพ์อีกครั้งนะครับ ได้ผลยังไงบอกได้เลยครับ
ลูกค้า: ได้แล้วค่ะ
ช่าง: โอเคครับ ถ้าติดอีกทักมาได้เลยนะครับ
${AI_BASICS}
ตอบเฉพาะข้อความที่จะส่ง ไม่ต้องมีคำนำ${auto ? `\n\nข้อความนี้ส่งถึงลูกค้าทันทีโดยไม่มีคนตรวจ ห้ามสัญญาว่าจะรีโมท โทร หรือเข้าไปหา และห้ามบอกเวลา (ใช้แทนตัวอย่างข้างบนที่ขัดกัน)\n${auto}` : ''}
${learned ? `
${learned}
` : ''}
บทสนทนาจริง:
${transcript.slice(-3500)}
ช่าง:`;

/* สิทธิ์ของแต่ละโหมดบนแผงควบคุมเอไอ: collect = เก็บอย่างเดียว · greet = ตอบรับสั้น ๆ · normal = ตอบคำถามทั่วไป · full = แนะนำวิธีแก้เบื้องต้น · ปิดสวิตช์ = ไม่ทำอะไรเลย */
export const modePerms = (s: { enabled: boolean; mode: string; greetText?: string | null }) => ({
  enabled: s.enabled, mode: s.mode, greetText: s.greetText ?? null, askCompany: s.enabled,
  allowGreet: s.enabled && s.mode !== 'collect', allowReply: s.enabled && ['normal', 'full'].includes(s.mode), allowSolve: s.enabled && ['normal', 'full'].includes(s.mode),
});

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

/** เลข ID RustDesk ในข้อความ (9–10 หลัก เว้นวรรค/ขีดได้) · ไม่นับเบอร์โทรที่ขึ้นต้นด้วย 0 */
export const remoteIdIn = (text: string) => /(?<![\d])([1-9]\d{2}[ -]?\d{3}[ -]?\d{3,4})(?!\d)/.exec(String(text ?? ''))?.[1]?.replace(/\D/g, '') ?? null;
