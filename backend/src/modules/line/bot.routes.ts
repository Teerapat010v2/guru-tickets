import type http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { pool, lockPool, audit, inTx } from '../../database/pool.ts';
import { send, readJson, PHOTO_BODY, clientIp } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { lineViewer } from '../../config.ts';
import { isManager, isStaff } from '../../common/rules.ts';
import { parsePhotos, savePhotos } from '../photo/photo.service.ts';
import { openTicketTx } from '../ticket/ticket.service.ts';
import { notify, dispatchers } from '../notification/notification.service.ts';
import { isLinkCode, handleLineEvent } from './line.service.ts';
import { bumpRev } from '../../common/rev.ts';
import { STATUS_TH } from '../../config.ts';
import { richMenuState, setRichMenu, replyMessages, pushMessages, lineImage, lineImgSig, lineImgOk, lineQuota, quotaLow } from './line.ts';
import { TOPICS, type TopicKey, topicReply, buttonAsk, menuMessage, urgentMenuMessage, HOLIDAY_TEXT, cleanDays, remoteIdIn, type Cmd, officeHours, openTicketPrompt, ticketOpenedText, statusMessage, parsePostback, parseCommand, reminderText, reminderDue, bkkDay, isLive, redact, similarCases, goodStyle, SKIP_TEXT, sinceReply, aiDecide, toldMatter, asksMatter, mustHold, ruleStatus, codeSkills, AI_SKILLS, type AiFile, RULES_MAX, LEARNED_MAX, fileSections, fileProblem, teamRules, teamSkills, alwaysChars, dropCloser, cutsOthers, losesWork, checkDue, safeReply, aiGreet, AI_SECURITY, AI_HAZARD, moneyOnly, moneyFollowUp, clearlyIT, saidWith, afterMoney, trustKind, moneyKind, moneyTextPrompt, type MoneyKind, PRICE_RE, MONEY_PHOTO_PROMPT, isMoneySkip, isSkipReply, draftPrompt, pickKnowledge, MONEY_RE, schedOpen, cleanSched, HOLIDAY_SCHED_DEF, type MenuSched, isRepeat, humanizePrompt, humanizeOk, modePerms, companyByDomain, coTokens, thaiShortName } from './line.flow.ts';

/* บอท LINE (เซิร์ฟเวอร์ AI ภายนอก) ส่งเคสเข้าระบบ: ยืนยันตัวด้วย Bearer โทเคน (BOT_API_TOKEN ใน .env) · บอทส่งได้เฉพาะ "รายชื่อบริษัท" และ "เปิดเคส" เท่านั้น อ่านข้อมูลอื่นไม่ได้
   LINE ที่ทีมเคยยืนยันบริษัทแล้ว → เปิดงานทันที · ยังไม่เคย → เป็นเคส "รอยืนยันบริษัท" ให้หัวหน้าทีม/ผู้ดูแลเลือกบริษัท แล้วระบบจำไว้ครั้งต่อไป
   ชื่อบริษัทที่ลูกค้าพิมพ์เป็นแค่คำบอกเล่า ไม่ถือว่ายืนยันตัวตน */
/* เอไอ/ตั้งค่า LINE: ช่างทุกคน + ผู้ดูแลระบบแก้ได้ · หัวหน้าทีมดูได้ */
const lineAdmin = (u: any) => ['admin', 'team_leader', 'technician'].includes(u.role);
const lineStaff = (u: any) => lineAdmin(u) || isManager(u);
const BOT = { id: 'ubot-line', name: 'LINE Bot', role: 'admin' };
const AI_USER = 'ubot-ai';   // ข้อความที่เอไอส่งหาลูกค้า (แยกจากข้อความลูกค้าซึ่งเก็บในชื่อ BOT) · migration 052
const sha = s => createHash('sha256').update(String(s)).digest();
const botAuthed = req => {
  const want = process.env.BOT_API_TOKEN ?? '', got = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ''))?.[1] ?? '';
  return want.length >= 32 && timingSafeEqual(sha(want), sha(got));
};
const fails = new Map<string, { n: number; at: number }>();   // ใส่โทเคนผิดซ้ำจาก IP เดิม = ปิดชั่วคราว
const seenAnalysis = new Set<string>(), seenReply = new Set<string>();   // พิมพ์รูปแบบข้อมูลวิเคราะห์จากบอทลง log ครั้งเดียวต่องาน (ดูว่าบอทส่งอะไรมา)
const CATS = ['printer', 'install', 'other'], PRIOS = ['urgent', 'high', 'medium', 'low'];
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const caseId = () => 'LC-' + randomBytes(5).toString('hex');
const CASE_COLS = "id, line_user_id as \"lineUserId\", display_name as \"displayName\", company_text as \"companyText\", customer_id as \"customerId\", subject, detail, category, priority, ai_note as \"aiNote\", group_name as \"groupName\", jsonb_array_length(photos) as photos, status, ticket_id as \"ticketId\", created_at as at";

/* เทียบชื่อกลุ่ม/ชื่อที่ลูกค้าพิมพ์ กับชื่อบริษัทในระบบ (ไทย + อังกฤษ): ตัดช่องว่าง เครื่องหมาย และคำนำ/ท้ายชื่อนิติบุคคลออกก่อน
   ได้ผู้ถูกเสนอเพียงรายเดียวเท่านั้น (ถ้าคลุมเครือ = ไม่เดา) · ใช้เป็น "ข้อเสนอ" ให้ทีมกดยืนยัน ไม่ผูกอัตโนมัติ เพราะใครก็ตั้งชื่อกลุ่มให้เหมือนบริษัทอื่นได้ */
const normCo = (v: unknown) => String(v ?? '').toLowerCase()
  .replace(/\(มหาชน\)|บริษัท|ห้างหุ้นส่วนจำกัด|หจก\.?|จำกัด|บจก\.?|มูลนิธิ|public company|company limited|co\.?,? ?ltd\.?|limited|corporation|corp\.?|\bltd\.?|\bco\.?\b|\binc\.?/g, '')
  .replace(/[\s.,()\-_'"“”‘’/&]+/g, '');
/* ตัวย่อของบริษัท: ช่อง "ตัวย่อ" ที่ทีมตั้ง (คั่นหลายตัวด้วย ,) + คำแรกของชื่ออังกฤษที่เป็นตัวพิมพ์ใหญ่ (GCF, NTP, BB) + อักษรแรกของแต่ละคำในชื่ออังกฤษ */
const CO_WORDS = /^(co|ltd|limited|company|corp|corporation|public|inc|the|and|of|thailand)$/i;
const GENERIC_EN = new Set(['thai', 'tech', 'soft', 'international', 'logistics', 'supply', 'chain', 'trust', 'office', 'service', 'services', 'group', 'law', 'automobile', 'premier', 'smile', 'operation', 'corp', 'holding', 'holdings', 'trading', 'solution', 'solutions', 'system', 'systems', 'siam', 'asia']);
const STOP_TOKENS = new Set(['it', 'pc', 'hr', 'ok', 'line', 'admin', 'support', 'team', 'group', 'office', 'help', 'desk', 'guru']);
function abbrsOf(r): string[] {
  const out = new Set<string>(), eng = String(r.eng ?? '').trim();
  for (const a of String(r.short ?? '').split(/[,;/]+/)) { const x = a.trim().toLowerCase().replace(/[\s.\-_]+/g, ''); if (x.length >= 2) out.add(x); }
  const first = eng.split(/[\s,]+/)[0] ?? '';
  if (/^[A-Z0-9&]{2,8}$/.test(first)) out.add(first.toLowerCase().replace(/&/g, ''));
  const words = eng.split(/[\s,.\-()]+/).filter(w => w && !CO_WORDS.test(w));
  if (words.length >= 2) { const ini = words.map(w => w[0]).join('').toLowerCase(); if (ini.length >= 2) out.add(ini); }
  return [...out].filter(x => !STOP_TOKENS.has(x));
}
/* เดาบริษัทจากข้อความ (ชื่อกลุ่ม / ชื่อ LINE / ชื่อที่ลูกค้าพิมพ์): 1) ชื่อตรงทั้งก้อน 2) มีตัวย่อของบริษัทเป็นคำหนึ่งในข้อความ 3) มีชื่อบริษัทอยู่ในข้อความ
   ต้องได้บริษัทเดียวเท่านั้น (คลุมเครือ = ไม่เดา) */
function osa(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
async function matchDomain(text: unknown): Promise<string | null> {
  if (!String(text ?? '').includes('@')) return null;
  const { rows } = await pool.query(`select c.id, concat_ws(' ', c.email, to_jsonb(c)->>'website', (select string_agg(u.email, ' ') from users u where u.customer_id = c.id and u.removed = false)) as refs
    from customers c where to_jsonb(c)->>'deleted_at' is null and c.id <> 'C-LINE-UNKNOWN'`);
  return companyByDomain(text, rows);
}
async function matchCompany(text: unknown): Promise<string | null> {
  const byMail = await matchDomain(text); if (byMail) return byMail;
  const raw = String(text ?? ''), t = normCo(raw); if (t.length < 2) return null;
  const { rows } = await pool.query("select id, name, to_jsonb(c)->>'eng_name' as eng, to_jsonb(c)->>'short_name' as short from customers c where to_jsonb(c)->>'deleted_at' is null and id <> 'C-LINE-UNKNOWN'");
  const tokens = new Set(coTokens(raw).filter(x => !STOP_TOKENS.has(x)));
  const long = tokens.size > 6;   // ประโยคยาว: ตัวย่อ 2 ตัวกับการเดาคำพิมพ์ผิดพลาดง่าย จึงไม่ใช้
  const exact = new Set<string>(), abbr = new Set<string>(), part = new Set<string>();
  for (const r of rows) {
    for (const n of [normCo(r.name), normCo(r.eng)]) {
      if (n.length < 3) continue;
      if (n === t) exact.add(r.id); else if (t.length >= 4 && n.length >= 4 && (n.includes(t) || t.includes(n))) part.add(r.id);
    }
    if (abbrsOf(r).some(a => (!long || a.length >= 3) && tokens.has(a))) abbr.add(r.id);
  }
  // คำเด่นของชื่ออังกฤษ (≥4 ตัว ไม่ใช่คำทั่วไป) เป็นคำหนึ่งในข้อความ เช่น "Mon.crppk - Woothi" → Woothi Interdrug
  const word = new Set<string>();
  for (const r of rows) for (const w of String(r.eng ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 4 && !CO_WORDS.test(x) && !GENERIC_EN.has(x))) if (tokens.has(w)) word.add(r.id);
  for (const r of rows) { const w = thaiShortName(String(r.name ?? '')); if (w && raw.includes(w)) word.add(r.id); }
  for (const set of [exact, abbr, part, word]) { if (set.size === 1) return [...set][0]; if (set.size > 1) return null; }
  // พิมพ์ผิดเล็กน้อย: คำยาว ≥5 ตัวในข้อความ ห่างจากคำในชื่ออังกฤษไม่เกิน 1 ตัว (สลับตำแหน่งนับ 1)
  if (long) return null;
  const typo = new Set<string>(), words = [...tokens].filter(x => /^[a-z]{5,}$/.test(x));
  for (const r of rows) for (const w of String(r.eng ?? '').toLowerCase().split(/[^a-z]+/).filter(x => x.length >= 5 && !CO_WORDS.test(x))) if (words.some(x => osa(x, w) <= 1)) typo.add(r.id);
  return typo.size === 1 ? [...typo][0] : null;
}

/* แผงควบคุมเอไอ: collect = ดึงข้อมูลเข้าระบบอย่างเดียว ไม่ตอบลูกค้า · greet = ตอบรับ/ทักทายสั้น ๆ · normal = ตอบคำถามทั่วไป ไม่แก้ปัญหาเอง · full = แก้ปัญหาเบื้องต้นและปิดเรื่องเองได้ */
const MODES = ['collect', 'greet', 'normal', 'full'];
const DEF_SET = { enabled: true, mode: 'collect', greetText: null, updatedBy: null, updatedAt: null };
async function botSettings() {
  const { rows: [r] } = await pool.query('select enabled, mode, greet_text as "greetText", updated_by as "updatedBy", updated_at as "updatedAt" from bot_settings where id = 1').catch(() => ({ rows: [] as any[] }));
  return r ?? DEF_SET;
}
/* เจ้าของสั่ง 30 พ.ย. 2026: "ให้ AI หยุดตอบแชททันที ให้เทรนนิ่งก่อน แล้วจะแจ้งวันให้ตอบแชทอีกที"
   → ค่าเริ่ม = พักเอไอ: บอก AI บน VPS ว่าปิดอยู่ (ไม่ทักทาย/ไม่ตอบ/ไม่แก้เอง) + .20 ไม่ส่งการ์ดปุ่มเอง · ไม่แตะค่าที่แอดมินตั้งในเว็บ
   เปิดกลับเมื่อเจ้าของแจ้งวัน: LINE_AI_HOLD=0 ใน backend/.env แล้ว restart guru-api (การเรียนรู้/เทรนนิ่งทำต่อตามปกติ) */
export const aiHold = () => process.env.LINE_AI_HOLD !== '0';
const forBot = s0 => { const s = aiHold() ? { ...s0, enabled: false } : s0; return forBotRaw(s); };
const forBotRaw = s => ({ hold: aiHold(), ...modePerms(s) });

async function openFor(c, cs, customerId, by) {
  const tid = await openTicketTx(by, { type: 'service', customerId, siteId: null, location: null, subject: cs.subject, category: cs.category, priority: cs.priority },
    cs.detail || cs.subject, cs.photos ?? [], undefined, !!cs.by_bot, c);   // แชทในงาน = ข้อความลูกค้าเท่านั้น (ชื่อคนแจ้ง/กลุ่มอยู่ในการ์ด LINE แล้ว)
  // งานจาก LINE ส่วนใหญ่เป็นงานรีโมท: ตั้งเป็นรีโมทไว้ก่อน = ไม่คิดเบี้ยเลี้ยง On-site (ใช้เก็บประวัติงานที่ทำให้ลูกค้า) · แอดมินเปลี่ยนเป็นไปหน้างานได้ภายหลังถ้าต้องไป
  if (tid) await c.query("update tickets set work_mode = 'remote' where id = $1", [tid]);
  // บอทตอบวิธีแก้ให้ลูกค้าแล้ว: บันทึกวิธีแก้ในทิกเก็ต · ไม่ปิดงานเอง (กฎ 29 พ.ย. 2026: ผู้รับเรื่องปิดเองบนเว็บเท่านั้น)
  if (tid && cs.by_bot) {
    await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [tid, by.id, `แก้ไขโดยบอท LINE\nวิธีแก้: ${cs.solution || 'บอทตอบวิธีแก้เบื้องต้นให้ลูกค้าแล้ว'}`]);
  }
  return tid;
}

/* รับเรื่องเข้าระบบ (ใช้ทั้งเรื่องที่บอทส่งมา และที่ .20 เก็บเองจาก webhook): รู้จักบริษัทแล้ว = เปิดงานทันที · ยังไม่รู้ = รอยืนยัน */
/* ใส่บริษัทให้งานที่ยังเป็น "ยังไม่ระบุบริษัท" จากคำตอบของลูกค้า · quiet = ข้อความทั่วไป (ไม่ใช่คำตอบเรื่องบริษัทโดยตรง) ไม่บันทึกถ้าไม่เจอ
   บริษัทที่ลูกค้าบอกไม่ถูกจำไว้กับบัญชี LINE (ทีมยืนยันด้วยปุ่ม "เปลี่ยนบริษัทลูกค้า") */
async function fillCompany(caseId: string, said: string, quiet = false) {
  const { rows: [cs] } = await pool.query("select lc.id, lc.ticket_id, t.customer_id from line_cases lc left join tickets t on t.id = lc.ticket_id where lc.id = $1", [caseId]);
  if (!cs) return { error: 'not_found' };
  if (cs.customer_id && cs.customer_id !== 'C-LINE-UNKNOWN') return { matched: false, already: true };
  const cid = await matchCompany(said);
  if (!cid) {
    if (!quiet) {
      await pool.query('update line_cases set company_text = $2 where id = $1', [cs.id, said]);
      if (cs.ticket_id) await audit(pool, BOT, `บริษัทจากคำตอบลูกค้า ${cs.ticket_id}`, `ลูกค้าแจ้งว่าเป็นบริษัท: ${said} (ไม่พบในระบบ)`.slice(0, 200));   // ไม่ใส่ข้อความระบบลงแชท (แชทมีแต่บทสนทนาจริง)
    }
    return { matched: false };
  }
  const { rows: [x] } = await pool.query('select name from customers where id = $1', [cid]);
  await pool.query('update line_cases set customer_id = $2, company_text = $3 where id = $1', [cs.id, cid, said]);
  if (cs.ticket_id) {
    await pool.query("update tickets set customer_id = $2, site_id = null, version = version + 1 where id = $1 and customer_id = 'C-LINE-UNKNOWN'", [cs.ticket_id, cid]);
    await audit(pool, BOT, `บริษัทจากคำตอบลูกค้า ${cs.ticket_id}`, `"${said}" → ${x.name}`.slice(0, 200));   // ไม่ใส่ข้อความระบบลงแชท
  }
  return { matched: true, customer: x.name };
}

/* เอไอวิเคราะห์บทสนทนา (Ollama บนเครื่องบอท · OLLAMA_URL / OLLAMA_MODEL ใน .env) — ไม่ตอบลูกค้า ใช้เก็บข้อมูลลงทิกเก็ตเท่านั้น
   อ่านทั้งข้อความลูกค้าและข้อความที่ช่างตอบจากทิกเก็ต → หัวข้อ สรุปปัญหา อุปกรณ์ หมวด ความเร่งด่วน รีโมท/หน้างาน สิ่งที่ช่างควรทำ และ "จบงานแล้วหรือยัง"
   ไม่ทับสิ่งที่ทีมแก้เอง: หัวข้อ/หมวด/ความเร่งด่วน อัปเดตเฉพาะเมื่อยังเป็นค่าที่ระบบตั้งไว้ · เรียกไม่ได้ = ไม่มีผลกับการเก็บข้อความ */
const AI_CATS = ['printer', 'network', 'account', 'install', 'repair', 'cctv', 'other'];
const AI_PRIOS = ['urgent', 'high', 'medium', 'low'];
async function aiAnalyze(transcript: string): Promise<any | null> {
  const base = process.env.OLLAMA_URL; if (!base) return null;
  const prompt = `คุณเป็นหัวหน้าช่าง IT Helpdesk ของบริษัท Guru IT อ่านบทสนทนา LINE ระหว่างลูกค้ากับทีมช่าง (แต่ละบรรทัดขึ้นต้นด้วย "ลูกค้า:" หรือ "ช่าง:") แล้ววิเคราะห์งาน
ตอบเป็น JSON อย่างเดียว ตามรูปแบบนี้:
{"title":"หัวข้องานภาษาไทยสั้น ๆ ไม่เกิน 50 ตัวอักษร บอกว่าเจอปัญหาอะไร/ต้องการอะไร ไม่ใส่ชื่อคน","summary":"สรุปปัญหาของลูกค้า 1-2 ประโยค","device":"อุปกรณ์หรือโปรแกรมที่เกี่ยวข้อง ถ้าไม่รู้ใส่ \\"\\"","category":"printer|network|account|install|repair|cctv|other","priority":"urgent|high|medium|low","mode":"remote|onsite|unknown","next":"สิ่งที่ช่างควรทำต่อ 1 ประโยค","state":"open|resolved","reason":"เหตุผลสั้น ๆ ของ state"}
mode: remote=แก้ผ่านรีโมทได้ (ตั้งค่าโปรแกรม อีเมล รหัสผ่าน บัญชี ลิขสิทธิ์/ต่ออายุ Microsoft ติดตั้งซอฟต์แวร์ VPN สอบถามวิธีใช้) · onsite=ต้องไปที่หน้างานจริง (ฮาร์ดแวร์เสีย คอมเปิดไม่ติด/จอดับ เดินสาย LAN/ไฟ ติดตั้งหรือย้ายอุปกรณ์ เครื่องพิมพ์กระดาษติด/ชิ้นส่วนเสีย กล้องวงจรปิดเสีย/ติดตั้ง อินเทอร์เน็ตทั้งออฟฟิศล่มที่ต้องดูอุปกรณ์ ลูกค้าขอให้ช่างเข้าไป/นัดวันเข้าไป) · ถ้าไม่แน่ใจให้ตอบ "remote" (งาน LINE ส่วนใหญ่เป็นงานรีโมท)
หมวด: printer=เครื่องพิมพ์/สแกน, network=อินเทอร์เน็ต/WiFi/เครือข่าย, account=อีเมล/รหัสผ่าน/บัญชีผู้ใช้, install=ติดตั้ง/ตั้งค่าโปรแกรม, repair=ฮาร์ดแวร์เสีย/คอมเปิดไม่ติด, cctv=กล้องวงจรปิด, other=อื่น ๆ
ความเร่งด่วน: urgent=ทั้งบริษัททำงานไม่ได้/ระบบหลักล่ม, high=มีคนทำงานไม่ได้, medium=ใช้งานได้แต่มีปัญหา, low=สอบถาม/ขอเพิ่มเติม
state="resolved" เฉพาะเมื่อ ลูกค้ายืนยันว่าใช้ได้แล้ว/ไม่ต้องการความช่วยเหลือแล้ว หรือช่างแจ้งว่าแก้เสร็จแล้วและลูกค้าไม่ได้แย้ง หรือบทสนทนาจบลงชัดเจน
คำว่า "ขอบคุณ" "รับทราบ" "รอนะครับ" ระหว่างรอช่าง ยังถือว่า "open" · ถ้าไม่แน่ใจให้ตอบ "open"
หัวข้อห้ามเป็นคำขอบคุณ/ทักทาย/รับทราบ (เช่น "ขอบคุณ") ต้องบอกปัญหาหรือสิ่งที่ลูกค้าต้องการ · ถ้าลูกค้าส่งแต่รูป ("[ส่งรูปภาพ]") ไม่รู้ว่าในรูปคืออะไร ห้ามเดาอุปกรณ์หรือหมวด ให้อ่านจากข้อความของช่าง ถ้ายังไม่รู้ให้ category="other"
บทสนทนา:
${transcript.slice(-3500)}`;
  try {
    // think:false = gemma4 (and other thinking models) answer straight away; with thinking on, the 400-token budget is spent thinking and response comes back empty
    const r = await fetch(`${base.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', prompt, stream: false, format: 'json', think: false, options: { temperature: 0.1, num_predict: 400 } }), signal: AbortSignal.timeout(90000) });
    if (!r.ok) return null;
    const j = JSON.parse(String(((await r.json()) as any).response ?? '{}'));
    const t = clip(String(j.title ?? '').replace(/^["'“”‘’]+|["'“”‘’.]+$/g, ''), 80);
    const smallTalk = SKIP_TEXT.test(t) || /^(ขอบคุณ|สวัสดี|รับทราบ|โอเค)/.test(t);   // หัวข้อแบบ "ขอบคุณ" ไม่ใช่สรุปงาน ไม่ใช้
    /* เอไอชอบเดา "เครื่องพิมพ์" จาก "[ส่งรูปภาพ]" (งาน 17/11) — ถ้าในแชทไม่มีใครพูดถึงเครื่องพิมพ์เลย ไม่เชื่อหัวข้อ/สรุป/อุปกรณ์/หมวดที่เดามา */
    const PRINTER = /ปริ้น|ปริ๊น|พริ้น|พิมพ์|printer|print|สแกน|แสกน|scan|หมึก|toner|โทนเนอร์/i;
    const guessed = !PRINTER.test(transcript) && (j.category === 'printer' || PRINTER.test(`${t} ${j.summary ?? ''} ${j.device ?? ''}`));
    if (guessed) return { title: null, summary: '', device: '', category: null, priority: null, mode: ['remote', 'onsite'].includes(j.mode) ? j.mode : null, next: '',
      state: j.state === 'resolved' ? 'resolved' : 'open', reason: clip(j.reason, 200) };
    return { title: t.length >= 4 && !smallTalk ? t : null, summary: clip(j.summary, 400), device: clip(j.device, 120), category: AI_CATS.includes(j.category) ? j.category : null,
      priority: AI_PRIOS.includes(j.priority) ? j.priority : null, mode: ['remote', 'onsite'].includes(j.mode) ? j.mode : null, next: clip(j.next, 300),
      state: j.state === 'resolved' ? 'resolved' : 'open', reason: clip(j.reason, 200) };
  } catch { return null; }
}
/* บทสนทนาของงาน: แชทในทิกเก็ต (ลูกค้า = ข้อความที่ระบบเก็บจาก LINE · ช่าง = ทีมงานที่ตอบจากทิกเก็ต) · ยังไม่มีงาน = ข้อความลูกค้าที่เก็บไว้ */
async function transcriptOf(c) {
  if (c.ticket_id) {
    const { rows } = await pool.query("select by_user, text from comments where ticket_id = $1 and vis = 'public' and coalesce(text, '') <> '' order by at, id", [c.ticket_id]);
    const lines = rows.filter(r => !/^แก้ไขโดยบอท LINE/.test(r.text)).map(r => `${r.by_user === BOT.id ? 'ลูกค้า' : 'ช่าง'}: ${String(r.text).replace(/\s+/g, ' ').slice(0, 500)}`);
    if (lines.length) return lines.join('\n');
  }
  return String(c.detail ?? '').split('\n').filter(Boolean).map(x => `ลูกค้า: ${x}`).join('\n');
}
/* ตัวอย่างจากงานจริงสำหรับร่างคำตอบ: งานที่ปิดแล้วและช่างบันทึก "การแก้ไขปัญหา" ไว้ + ข้อความที่ทีมงานตอบลูกค้าล่าสุด */
/* ไฟล์ความรู้ .md ของทีม (backend/knowledge) · อ่านสดทุกครั้ง ไฟล์น้อยจึงพอ · เสียหรือไม่มีโฟลเดอร์ = ไม่ใช้ */
function knowledgeFiles(): { name: string; text: string }[] {
  try {
    const dir = new URL('../../../knowledge/', import.meta.url);
    return readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('_') && f !== 'README.md').map(f => ({ name: f, text: readFileSync(new URL(f, dir), 'utf8') }));
  } catch { return []; }
}
/* ไฟล์กฎของทีม + คลังความรู้: ไฟล์ที่มากับโค้ด (backend/knowledge) + ไฟล์ที่ทีมเพิ่ม/แก้ในหน้าตั้งค่าเอไอ (bot_settings.msgs.aiFiles)
   แก้ไฟล์ที่มากับโค้ด = เก็บฉบับแก้ไว้ในฐานข้อมูลทับ (deploy แล้วไม่หาย) · ลบ = ทำเครื่องหมาย del กู้คืนได้
   shortcut: เก็บทั้งหมดใน jsonb แถวเดียว รวมไม่เกิน FILES_MAX ตัวอักษร · ถ้าไฟล์เยอะกว่านี้ค่อยแยกตาราง */
const FILES_MAX = 300_000, FILE_MAX = 60_000;
const FILE_KINDS = { rule: 'กฎของทีม', know: 'ความรู้', skill: 'สกิล', block: 'กฎในระบบ' } as const;
type StoredFile = { id: string; name?: string; kind?: AiFile['kind']; text?: string; when?: string; act?: AiFile['act']; by?: string; at?: number; del?: boolean };
type LiveFile = AiFile & { base: boolean; by?: string; at?: number; del: boolean; hash: string; bad: string | null };
const storedFiles = async (q: any = pool, lock = ''): Promise<StoredFile[]> => (await q.query(`select msgs->'aiFiles' as f from bot_settings where id = 1 ${lock}`)).rows[0]?.f ?? [];
function mergeFiles(stored: StoredFile[]): LiveFile[] {
  const all = new Map<string, any>(knowledgeFiles().map(f => ['f:' + f.name, { id: 'f:' + f.name, name: f.name.replace(/\.md$/, '').replace(/_/g, ' '), kind: 'know', text: f.text, base: true }]));
  for (const s of stored) { const b = all.get(s.id); if (b || s.text != null) all.set(s.id, { base: false, ...b, ...s }); }
  return [...all.values()].map(f => ({ ...f, del: !!f.del, hash: createHash('sha256').update([f.kind, f.name, f.text, ...(f.when || f.act ? [f.when, f.act] : [])].join('\n')).digest('hex').slice(0, 16), bad: fileProblem(f) }));
}
const aiFiles = async () => mergeFiles(await storedFiles().catch(() => []));
/* เอไอใช้เฉพาะไฟล์ฉบับที่ผ่านรอบอ่านล่าสุด (จุดเขียว) · ยังไม่เคยตรวจเลย = ใช้ทุกไฟล์ที่ใช้ได้ */
async function readFiles(): Promise<LiveFile[]> { const c = await lastCheck(); return (await aiFiles()).filter(f => !f.del && !f.bad && (!c?.read || c.read.includes(f.hash))); }
const knowledgeFor = async (talk: string, files?: LiveFile[]) => pickKnowledge(talk, (files ?? await readFiles()).filter(f => f.kind === 'know'));
async function learnedFor(tid: string, transcript: string): Promise<string> {
  const none = { rows: [] as any[] };
  const { rows: past } = await pool.query(`select t.subject, to_jsonb(t)->>'resolution' as resolution from tickets t
    where t.id <> $1 and t.status in ('resolved', 'closed') and coalesce(to_jsonb(t)->>'resolution', '') <> '' and to_jsonb(t)->>'deleted_at' is null order by t.id desc limit 300`, [tid]).catch(() => none);
  const { rows: said } = await pool.query(`select c.text from comments c join users u on u.id = c.by_user
    where c.vis = 'public' and c.by_user not in ($1, 'ubot-ai') and u.role <> 'customer' and length(c.text) between 8 and 200 and c.text !~ '^แก้ไขโดยบอท'
      and exists (select 1 from line_cases lc where lc.ticket_id = c.ticket_id) order by c.at desc limit 60`, [BOT.id]).catch(() => none);
  const cases = similarCases(transcript, past).map(c => `- ปัญหา: ${redact(c.subject).slice(0, 100)} | ช่างแก้โดย: ${redact(c.resolution).slice(0, 300)}`);
  const style = [...new Set(said.filter(x => goodStyle(x.text)).map(x => redact(x.text)))].slice(0, 12).map(x => `- ${x}`);
  return [cases.length && `งานเก่าที่คล้ายกันและวิธีที่ช่างแก้จริง (ใช้เป็นแนวทาง ถ้าไม่ตรงกับปัญหานี้ให้ข้าม):\n${cases.join('\n')}`,
    style.length && `ตัวอย่างสำนวนที่ช่างของเราตอบลูกค้า (เลียนแบบน้ำเสียงและความสั้น ห้ามคัดลอกชื่อหรือรายละเอียดของลูกค้ารายอื่น):\n${style.join('\n')}`].filter(Boolean).join('\n\n');
}
/* กฎเลี่ยงสำนวนบอทในคำสั่งร่าง ย่อจากสกิล humanizer (MIT) ที่เจ้าของให้ไว้ D:\skillAI\humanizer-main */
/* เอไอร่างคำตอบให้ทีมงานตรวจ/แก้/ลบก่อนส่ง (เจ้าของสั่ง 5 ธ.ค. 2026) — คืนข้อความอย่างเดียว ไม่ส่งหาลูกค้าและไม่บันทึกลงงาน
   OLLAMA_REPLY_MODEL เปลี่ยนโมเดลได้ · ค่าเริ่ม gemma4 (ตอบราว 1-2 วินาที · itsupport-th โหลดครั้งแรกเกินเวลารอของตัวส่งต่อ /api) */
async function aiDraft(transcript: string, learned = '', auto = false, files?: LiveFile[]): Promise<string | null> {
  const base = process.env.OLLAMA_URL; if (!base || !transcript) return null;
  const use = files ?? await readFiles();
  const prompt = draftPrompt(transcript, [teamRules(use), teamSkills(use, transcript), learned].filter(Boolean).join('\n\n').slice(0, LEARNED_MAX), auto);
  try {
    const r = await fetch(`${base.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.OLLAMA_REPLY_MODEL || process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', prompt, stream: false, think: false, options: { temperature: 0.5, num_predict: 200 } }), signal: AbortSignal.timeout(auto ? 60000 : 25000) });   // ช่างกดร่างเองในเว็บ รอได้แค่เท่าตัวส่งต่อ /api
    if (!r.ok) return null;
    return clip(String(((await r.json()) as any).response ?? '').trim().replace(/^ช่าง\s*:\s*/, '').replace(/^["“]+|["”]+$/g, ''), 1000) || null;
  } catch { return null; }
}
async function autoClose(tid: string, reason: string) {
  const done = await inTx(async c => {
    const { rows: [t] } = await c.query("select status, subject, assignee_id from tickets where id = $1 and status not in ('resolved', 'closed') and to_jsonb(tickets)->>'deleted_at' is null for update", [tid]);
    if (!t) return null;
    await c.query("update tickets set status = 'closed', version = version + 1 where id = $1", [tid]);
    await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,$3,$4,$5)', [tid, t.status, 'closed', BOT.id, `ปิดอัตโนมัติ: ${reason}`.slice(0, 500)]);
    await audit(c, BOT, `ปิดงาน LINE อัตโนมัติ ${tid}`, reason.slice(0, 200));
    await notify(c, t.assignee_id ? [t.assignee_id] : await dispatchers(c), 'ปิดงาน LINE อัตโนมัติ', `${t.subject} · ${reason}`.slice(0, 200), tid);
    return true;
  });
  if (done) bumpRev();
  return !!done;
}
async function analyze(caseId: string) {
  const { rows: [c] } = await pool.query(`select lc.id, lc.subject, lc.detail, lc.category, lc.priority, lc.ticket_id, t.subject as tsubj, t.status, t.category as tcat, t.priority as tprio, lc.ai->>'botTitle' as bot_title
    from line_cases lc left join tickets t on t.id = lc.ticket_id where lc.id = $1 and (t.id is null or to_jsonb(t)->>'deleted_at' is null)`, [caseId]);
  if (!c?.detail || (c.ticket_id && ['resolved', 'closed'].includes(c.status))) return;
  const a = await aiAnalyze(await transcriptOf(c)); if (!a) return;
  // เขียนทับเฉพาะผลวิเคราะห์ (aiAnalyze คืนครบทุกช่องเสมอ) ค่าอื่นใน ai คงไว้ทั้งหมด — เดิมไล่ชื่อค่าที่จะเก็บทีละตัว ลืมใส่ตัวไหนก็ถูกลบเงียบ ๆ (เคยทำเมนูส่งซ้ำ 11 ธ.ค. และข้อความช่างไม่ถึงลูกค้า 19 ธ.ค.)
  await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || $2::jsonb, ai_at = now(), ai_note = $3 where id = $1", [c.id, JSON.stringify(a), a.summary || null]);
  if (c.ticket_id) {
    if (a.title && !c.bot_title && c.tsubj === c.subject && a.title !== c.subject) {   // หัวข้อยังเป็นของระบบ และบอทยังไม่ได้สรุปตอนจบบทสนทนา = ตั้งใหม่ได้
      await pool.query('update tickets set subject = $2 where id = $1 and subject = $3', [c.ticket_id, a.title, c.tsubj]);
      await pool.query('update line_cases set subject = $2 where id = $1', [c.id, a.title]);
    }
    if (a.category && c.tcat === c.category && a.category !== c.tcat) { await pool.query('update tickets set category = $2 where id = $1 and category = $3', [c.ticket_id, a.category, c.tcat]); await pool.query('update line_cases set category = $2 where id = $1', [c.id, a.category]); }
    if (a.priority && c.status === 'new' && c.tprio === c.priority && a.priority !== c.tprio) { await pool.query('update tickets set priority = $2 where id = $1 and priority = $3', [c.ticket_id, a.priority, c.tprio]); await pool.query('update line_cases set priority = $2 where id = $1', [c.id, a.priority]); }
    // ต้องลงพื้นที่: เปลี่ยนงานเป็น "ลงพื้นที่" (ย้ายไปหมวดแจ้งเหตุในหน้าเว็บ ให้หัวหน้ามอบช่าง/นัดวัน) — ทำครั้งเดียวต่องาน ถ้าทีมเปลี่ยนกลับเป็นรีโมท เอไอจะไม่เปลี่ยนซ้ำ
    // ทำครั้งเดียวต่องาน และไม่ทับถ้าทีมเปลี่ยนรูปแบบงานเอง (บันทึกตรวจสอบ "รูปแบบงาน T-xxxx") · ไม่ใส่ข้อความลงแชท (แชทมีแต่บทสนทนาจริง)
    if (a.mode === 'onsite' && a.state !== 'resolved' && !(await pool.query('select 1 from audit_log where action = any($1) limit 1', [[`รูปแบบงาน ${c.ticket_id}`, `เอไอย้ายไปแจ้งเหตุ ${c.ticket_id}`]])).rowCount
        && !(await pool.query("select 1 from comments where ticket_id = $1 and by_user = $2 and text like 'เอไอวิเคราะห์ว่างานนี้ต้องลงพื้นที่%'", [c.ticket_id, BOT.id])).rowCount) {
      const r = await pool.query("update tickets set work_mode = 'onsite', version = version + 1 where id = $1 and work_mode = 'remote' and status not in ('resolved', 'closed') returning subject", [c.ticket_id]);
      if (r.rowCount) {
        await audit(pool, BOT, `เอไอย้ายไปแจ้งเหตุ ${c.ticket_id}`, (a.reason ? String(a.reason) : 'ต้องลงพื้นที่').slice(0, 200));
        await notify(pool, await dispatchers(pool), 'งาน LINE ต้องลงพื้นที่', `${r.rows[0].subject} · มอบช่างและนัดวัน`, c.ticket_id);
      }
    }
    /* เอไอวิเคราะห์ว่าจบงานแล้ว: ไม่ปิดเอง (กฎ 29 พ.ย. 2026) — state เก็บใน line_cases.ai ให้แจ้งเตือน 17:00 เตือนผู้รับเรื่องปิดงาน
       กลับเป็นแบบเดิมได้ด้วย LINE_AI_AUTOCLOSE=1 */
    if (a.state === 'resolved' && process.env.LINE_AI_AUTOCLOSE === '1') await autoClose(c.ticket_id, `เอไอวิเคราะห์ว่าจบงานแล้ว${a.reason ? ` (${a.reason})` : ''}`);
  } else if (a.title) await pool.query('update line_cases set subject = $2 where id = $1', [c.id, a.title]);
  bumpRev();
}
/* วิเคราะห์ใหม่หลังข้อความเงียบไป 1 นาที (ลูกค้ามักส่งหลายข้อความติดกัน) · ทำทีละเรื่อง ไม่ทำให้การเก็บข้อความช้า */
const aiTimers = new Map<string, ReturnType<typeof setTimeout>>(), aiBusy = new Set<string>(), aiAgain = new Set<string>();
const aiSeen = new Set<string>(), ANALYZE_WAIT = 60_000;
export function scheduleAnalyze(caseId: string, delay?: number) {
  if (!process.env.OLLAMA_URL || !caseId) return;
  delay ??= ANALYZE_WAIT;   // เก็บข้อมูลรอข้อความเงียบ 1 นาทีแล้วค่อยวิเคราะห์ (ชื่อเรื่องตั้งเร็วแยกด้วย quickTitle · การตอบลูกค้าแยกอีกตัว ใช้เวลารอ ≤ 20 วินาที)
  aiSeen.add(caseId); if (aiSeen.size > 3000) aiSeen.clear();
  clearTimeout(aiTimers.get(caseId));
  aiTimers.set(caseId, setTimeout(async () => {
    aiTimers.delete(caseId);
    if (aiBusy.has(caseId)) { aiAgain.add(caseId); return; }
    aiBusy.add(caseId);
    try { await analyze(caseId); } catch (err) { console.error('ai analyze:', (err as Error).message); }
    finally { aiBusy.delete(caseId); if (aiAgain.delete(caseId)) scheduleAnalyze(caseId, 1000); }
  }, delay));
}
/* ตั้งชื่อเรื่องเร็วที่สุด: ทันทีที่ลูกค้าพิมพ์ปัญหา ให้เอไอตั้งชื่อสั้นๆ (ถามแค่ชื่อ ไม่เกิน 40 โทเคน ~1-3 วินาที) แล้วการวิเคราะห์เต็มค่อยปรับต่อ
   ทำเฉพาะงานที่ยังไม่เคยวิเคราะห์ และชื่อยังเป็นของระบบ (ไม่ทับที่ทีมแก้/บอทสรุปไว้) · ครั้งเดียวต่องาน */
const quickDone = new Set<string>();
async function quickTitle(caseId: string) {
  const base = process.env.OLLAMA_URL; if (!base || !caseId || quickDone.has(caseId)) return;
  quickDone.add(caseId); if (quickDone.size > 2000) quickDone.clear();
  try {
    const { rows: [c] } = await pool.query(`select lc.id, lc.subject, lc.detail, lc.ticket_id, t.subject as tsubj, lc.ai is null as fresh, lc.ai->>'botTitle' as bot_title
      from line_cases lc left join tickets t on t.id = lc.ticket_id where lc.id = $1 and (t.id is null or to_jsonb(t)->>'deleted_at' is null)`, [caseId]);
    const text = String(c?.detail ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!c || !c.fresh || c.bot_title || (c.ticket_id && c.tsubj !== c.subject)) return;
    if (text.length < 6 || SKIP_TEXT.test(text)) { quickDone.delete(caseId); return; }   // ยังไม่มีเนื้อหาปัญหา ลองใหม่ตอนมีข้อความต่อ
    const r = await fetch(`${base.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', prompt: `ข้อความจากลูกค้าที่แจ้งปัญหา IT:\n${text}\n\nตั้งชื่อเรื่องงานภาษาไทยสั้น ๆ ไม่เกิน 40 ตัวอักษร บอกปัญหาที่พบ ไม่ใส่คำทักทาย คำขอบคุณ หรือเครื่องหมายคำพูด ตอบเฉพาะชื่อเรื่องบรรทัดเดียว`,
        stream: false, think: false, options: { temperature: 0.1, num_predict: 40 } }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) return;
    const t = clip(String(((await r.json()) as any).response ?? '').trim().split('\n')[0].replace(/^["'“”‘’「」]+|["'“”‘’.」]+$/g, ''), 60);
    if (t.length < 4 || SKIP_TEXT.test(t) || /^(ขอบคุณ|สวัสดี|รับทราบ|โอเค)/.test(t) || t === c.subject) return;
    if (c.ticket_id) { const u = await pool.query('update tickets set subject = $2 where id = $1 and subject = $3', [c.ticket_id, t, c.tsubj]); if (!u.rowCount) return; }
    await pool.query('update line_cases set subject = $2 where id = $1', [c.id, t]);
    bumpRev();
  } catch { /* เอไอไม่ตอบ: การวิเคราะห์เต็มจะตั้งชื่อให้ภายหลัง */ }
}
const retitle = (caseId: string) => { quickTitle(caseId); scheduleAnalyze(caseId); };

/* ตอนเซิร์ฟเวอร์เริ่ม: งาน LINE ที่ยังไม่เสร็จและยังไม่เคยวิเคราะห์ → วิเคราะห์ (ทีละงาน) */
setTimeout(() => {
  if (!process.env.OLLAMA_URL) return;
  (async () => {
    const { rows } = await pool.query(`select lc.id from line_cases lc join tickets t on t.id = lc.ticket_id
      where t.status not in ('resolved', 'closed') and to_jsonb(t)->>'deleted_at' is null and lc.ai is null order by lc.created_at desc limit 30`);
    rows.forEach((r, i) => scheduleAnalyze(r.id, 20000 + i * 30000));
  })().catch(err => console.error('ai analyze (startup):', (err as Error).message));
}, 15000);

/* แชทเงียบ: งาน LINE ที่มีคนรับแล้ว และไม่มีข้อความใหม่เกิน LINE_IDLE_CLOSE_HOURS ชม. (ค่าเริ่ม 24 · 0 = ปิดฟีเจอร์) → ปิดงานอัตโนมัติ */
async function idleSweep() {
  // ค่าเริ่ม 0 = ปิดฟีเจอร์ (กฎ 29 พ.ย. 2026: ผู้รับเรื่องปิดเองเท่านั้น · เดิม 24) · LINE_IDLE_CLOSE_HOURS=24 = กลับแบบเดิม
  const h = Number(process.env.LINE_IDLE_CLOSE_HOURS ?? 0); if (!(h > 0)) return 0;
  let n = 0;
  {
    const { rows } = await pool.query(`select t.id from tickets t where t.status in ('assigned', 'in_progress') and t.assignee_id is not null and to_jsonb(t)->>'deleted_at' is null
      and exists (select 1 from line_cases lc where lc.ticket_id = t.id)
      and greatest((select max(at) from comments m where m.ticket_id = t.id), (select max(at) from ticket_history hh where hh.ticket_id = t.id)) < now() - make_interval(hours => $1::int) limit 20`, [Math.round(h)]);
    for (const r of rows) if (await autoClose(r.id, `แชทเงียบเกิน ${Math.round(h)} ชม. หลังมีช่างรับงาน`)) n++;
  }
  return n;
}
setInterval(() => { idleSweep().catch(err => console.error('line idle close:', (err as Error).message)); }, 15 * 60 * 1000);

/* แจ้งเตือนปิด Ticket ทุกวัน 17:00 จ–ศ (กฎ 29 พ.ย. 2026): งาน LINE ที่ "ทำเสร็จแล้ว" แต่ผู้รับเรื่องยังไม่กดปิด
   ทำเสร็จแล้ว = บันทึกการแก้ไขปัญหาแล้ว / ลูกค้ากด "แก้ไขแล้ว" / เอไออ่านแชทแล้วว่าจบงาน
   ส่งเข้ากลุ่ม LINE ทีม (TEAM_LINE_GROUP_ID · push นับโควต้า = 1 ข้อความ × สมาชิกในกลุ่ม) + แจ้งเตือนในเว็บของผู้รับเรื่อง · วันละครั้ง (จำในตาราง line_reminders) */
export async function sendCloseReminders({ dry = false, force = false } = {}) {
  const day = bkkDay();
  if (!force && !reminderDue()) return { skipped: 'not_time' };
  if (!dry && !force && (await pool.query('select 1 from line_reminders where day = $1', [day]).catch(() => ({ rowCount: 1 }))).rowCount) return { skipped: 'already_sent' };
  const { rows } = await pool.query(`select t.id, t.subject, t.assignee_id, u.name as assignee,
      coalesce(length(trim(to_jsonb(t)->>'resolution')), 0) >= 5 as has_res,
      exists (select 1 from line_cases lc where lc.ticket_id = t.id and lc.ai ? 'customerDone') as cust_done,
      exists (select 1 from line_cases lc where lc.ticket_id = t.id and (lc.ai->>'state' = 'resolved' or lc.ai->'bot'->>'state' = 'resolved')) as ai_done
    from tickets t left join users u on u.id = t.assignee_id
    where t.status not in ('resolved', 'closed') and to_jsonb(t)->>'deleted_at' is null and exists (select 1 from line_cases lc where lc.ticket_id = t.id)
    order by u.name nulls last, t.id`);
  const done = rows.map(r => ({ ...r, why: [r.has_res && 'บันทึกการแก้ไขแล้ว', r.cust_done && 'ลูกค้ากดแก้ไขแล้ว', r.ai_done && 'AI อ่านแชทว่าจบแล้ว'].filter(Boolean) as string[] })).filter(r => r.why.length);
  const text = reminderText(day, done, process.env.PUBLIC_URL || 'https://guru-tickets.com'), groups = teamPushGroups();
  if (dry) return { day, count: done.length, toGroup: groups.length > 0, text };
  let sent = false;
  if (done.length) {
    for (const g of groups) sent = (await pushMessages(g, [{ type: 'text', text }])) || sent;
    const disp = await dispatchers(pool);
    for (const r of done) await notify(pool, r.assignee_id ? [r.assignee_id] : disp, 'เตือนปิด Ticket ที่ทำเสร็จแล้ว', `${r.subject} · ${r.why.join(', ')}`.slice(0, 200), r.id);
  }
  await pool.query('insert into line_reminders (day, tickets, to_group) values ($1,$2,$3) on conflict (day) do update set sent_at = now(), tickets = excluded.tickets, to_group = excluded.to_group', [day, done.map(r => r.id), sent]).catch(err => console.error('line remind:', (err as Error).message));
  console.log(`line remind: ${day} · ${done.length} งาน · กลุ่มทีม ${groups.length ? (sent ? 'ส่งแล้ว' : 'ส่งไม่สำเร็จ') : 'ยังไม่ตั้ง TEAM_LINE_GROUP_ID'}`);
  bumpRev();
  return { day, count: done.length, toGroup: sent };
}
/* งาน LINE ที่ไม่มีใครรับ/ตอบเกิน LINE_ALERT_MIN นาที (ค่าเริ่ม 10) → แจ้งเตือนช่างทุกคน + กลุ่มทีม ครั้งเดียวต่องาน
   ในเวลาทำการเท่านั้น (งานด่วนแจ้งทุกเวลา) · นอกเวลา = รอเช้าวันทำการ */
const staffIds = async () => (await pool.query("select id from users where role in ('technician', 'team_leader', 'admin') and removed = false")).rows.map(r => r.id as string);
/* แจ้งเตือนช่างทุกคนในเว็บ + กลุ่ม LINE ทีม (ถ้าตั้งไว้) */
async function alertTeam(ticketId: string, title: string, body: string, groupText: string, to?: string[]) {
  await notify(pool, to ?? await staffIds(), title, body.slice(0, 200), ticketId);
  for (const g of teamPushGroups()) await pushMessages(g, [{ type: 'text', text: groupText }]);
}
/* เอไอทำเองไม่ได้ (ลูกค้าบอกไม่หาย · ไม่มีวิธีใหม่ · งานที่ต้องให้ช่างทำ · เรื่องไวรัส): เงียบ ไม่บอกลูกค้าว่าส่งต่อใคร · แจ้งเตือนช่างให้เข้ามาตอบในทิกเกตทันที · ครั้งเดียวต่องาน แล้วเอไอหยุดตอบงานนี้ */
async function handoffToTeam(caseId: string, s: any, why: string) {
  const { rowCount } = await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || '{\"handoff\": true, \"alerted\": true}'::jsonb where id = $1 and not coalesce(ai ? 'handoff', false)", [caseId]);
  if (!rowCount) return;   // แจ้งไปแล้ว
  await alertTeam(s.ticket_id, 'ลูกค้ารอช่างตอบ — เอไอทำต่อไม่ได้', `${s.subject} · ${why}`, `ต้องมีช่างเข้าไปตอบ ${s.ticket_id}\n${String(s.subject).slice(0, 80)}\n${why}\nใครว่างกดรับในเว็บได้เลยครับ`);
  console.log(`line ai: ${s.ticket_id} เงียบ+แจ้งเตือนช่าง (${why})`);
  bumpRev();
}
export async function alertUnclaimed() {
  const mins = Math.max(1, Number(process.env.LINE_ALERT_MIN) || 10), open = officeHours().open;
  const { rows } = await pool.query(`select lc.id as cid, t.id, t.subject, t.priority, (extract(epoch from now() - t.created_at) / 60)::int as waited
    from line_cases lc join tickets t on t.id = lc.ticket_id
    where t.status = 'new' and t.assignee_id is null and to_jsonb(t)->>'deleted_at' is null and t.created_at < now() - make_interval(mins => $1)
      and not coalesce(lc.ai ? 'alerted', false)
      and not exists (select 1 from comments m where m.ticket_id = t.id and m.vis = 'public' and m.by_user not in ($2, $3))
    order by t.created_at limit 20`, [mins, BOT.id, AI_USER]);
  const due = rows.filter(r => open || r.priority === 'urgent');
  if (!due.length) return 0;
  const to = await staffIds();
  for (const r of due) {
    await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || '{\"alerted\": true}'::jsonb where id = $1", [r.cid]);
    await alertTeam(r.id, 'งาน LINE ยังไม่มีคนรับ', `${r.subject} · รอมา ${r.waited} นาที`, `งาน LINE ยังไม่มีคนรับ ${r.id}\n${String(r.subject).slice(0, 80)}\nรอมา ${r.waited} นาที — ใครว่างกดรับในเว็บได้เลยครับ`, to);
  }
  console.log(`line alert: เตือนงานไม่มีคนรับ ${due.length} งาน`);
  bumpRev();
  return due.length;
}
setInterval(() => { alertUnclaimed().catch(err => console.error('line alert:', (err as Error).message)); }, 2 * 60 * 1000);
setInterval(() => { if (reminderDue()) sendCloseReminders().catch(err => console.error('line remind:', (err as Error).message)); }, 5 * 60 * 1000);

/* กดรับงาน / กดเสร็จงาน = บอกลูกค้าทาง LINE ด้วยข้อความ + สติกเกอร์ Guru IT · บันทึกลงแชทงานเฉพาะเมื่อส่งถึง (กันช่างเข้าใจว่าลูกค้าได้รับแล้ว)
   Messaging API ส่งสติกเกอร์ที่บริษัททำเองแบบ type sticker ไม่ได้ จึงส่งเป็นรูปจาก public/line-stickers */
async function tellCustomer(tid: string, me, msgs: object[], text: string) {
  const { rows: [lc] } = await pool.query('select line_user_id, group_id from line_cases where ticket_id = $1 order by created_at desc limit 1', [tid]);
  if (!lc || !process.env.LINE_CHANNEL_TOKEN) return;
  if (!(await pushMessages(lc.group_id || lc.line_user_id, msgs).catch(() => false))) { console.log(`line tell: ${tid} ส่งเข้า LINE ไม่สำเร็จ`); return; }
  await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [tid, me.id, text]);
  bumpRev();
}
const sticker = (id: string) => { const u = `${(process.env.PUBLIC_URL || 'https://guru-tickets.com').replace(/\/+$/, '')}${/^u[a-z0-9]+$/.test(id) ? '/api/line-sticker/' : '/line-stickers/'}${id}.png`; return { type: 'image', originalContentUrl: u, previewImageUrl: u }; };
const menuCache = new Map<string, Buffer>();
const menuPng = (w: string, variant = '') => { const k = variant + w; let b = menuCache.get(k); if (!b) menuCache.set(k, b = readFileSync(new URL(`../../../assets/line-menu/${k}.png`, import.meta.url))); return b; };
/* ภาพเมนู 4 ปุ่ม (imagemap) เปิด/ปิดได้ที่ตั้งค่าเอไอ: เก็บใน bot_settings.msgs.menu.imagemap · ไม่มีค่า/ยังไม่รัน migration 053 = เปิด */
const imagemapOn = async () => { const { rows: [r] } = await pool.query("select msgs->'menu'->>'imagemap' as v from bot_settings where id = 1").catch(() => ({ rows: [] as any[] })); return r?.v !== 'false'; };
/* ปุ่มในภาพเมนู: ผู้ดูแลตั้งข้อความตอบกลับ ความเร่งด่วน และประเภทงานของแต่ละปุ่มได้ (bot_settings.msgs.topics) · ว่าง/ไม่ถูกต้อง = ค่าเริ่มต้นใน TOPICS */
const TOPIC_KEYS = Object.keys(TOPICS) as TopicKey[];
const cleanTopics = (t: any) => Object.fromEntries(TOPIC_KEYS.map(k => { const m = t?.[k], d = TOPICS[k];
  return [k, { text: d.text, show: m?.show !== false, ask: clip(m?.ask, 500) || d.ask, priority: PRIOS.includes(m?.priority) ? m.priority : d.priority, mode: m?.mode === 'remote' || m?.mode === 'onsite' ? m.mode : d.mode }]; })) as Record<TopicKey, { text: string; show: boolean; ask: string; priority: string; mode: string }>;
async function topicCfg() { const { rows: [r] } = await pool.query("select msgs->'topics' as t from bot_settings where id = 1").catch(() => ({ rows: [] as any[] })); return cleanTopics(r?.t); }
/* เมนูวันหยุด (ภาพ "แจ้งเหตุด่วน" ปุ่มเดียว): เปิด/ปิดที่ตั้งค่าเอไอ · เก็บ msgs.menu.holiday · ไม่มีค่า = ปิด */
async function holidayCfg() { const { rows: [r] } = await pool.query("select msgs->'menu'->>'holiday' as v, msgs->'menu'->>'holidayText' as t from bot_settings where id = 1").catch(() => ({ rows: [] as any[] })); return { on: r?.v === 'true', text: clip(r?.t, 300) || HOLIDAY_TEXT }; }
const specialDays = async () => cleanDays((await pool.query("select msgs->'menu'->'days' as d from bot_settings where id = 1").catch(() => ({ rows: [] as any[] }))).rows[0]?.d);
const holidayMenuOn = async () => (await holidayCfg()).on;
/* เอไอทำงานเฉพาะวันทำการ 9:00–18:00 (เจ้าของสั่ง 25 ธ.ค. 2026) · นอกเวลา เสาร์อาทิตย์ วันหยุดที่ทีมเพิ่มเอง หรือเปิดเมนูวันหยุดอยู่ = พักแชทไว้ถึงเวลาทำงาน */
const offDuty = async () => !officeHours().open || await holidayMenuOn() || (await specialDays()).some(d => d.date === bkkDay());
/* ตั้งเวลาเปิด-ปิดแถบเมนู/ภาพเมนู: เก็บ msgs.menu.schedule.{rich,imagemap} · ถึงเวลาเปลี่ยนสถานะ ระบบสั่งเปิด/ปิดเอง (สวิตช์มือยังกดทับได้จนกว่าจะถึงรอบถัดไป) */
const SCHED_KEYS = ['rich', 'imagemap', 'holiday'] as const;
async function schedCfg(): Promise<Record<(typeof SCHED_KEYS)[number], MenuSched>> {
  const { rows: [r] } = await pool.query("select msgs->'menu'->'schedule' as s from bot_settings where id = 1").catch(() => ({ rows: [] as any[] }));
  return { rich: cleanSched(r?.s?.rich), imagemap: cleanSched(r?.s?.imagemap), holiday: cleanSched(r?.s?.holiday, HOLIDAY_SCHED_DEF) };
}
const schedLast = new Map<string, boolean>();   // รอบก่อนอยู่ในช่วงเวลาหรือไม่ · เริ่มโปรแกรมใหม่/บันทึกตารางใหม่ = ใช้ค่าตามตารางทันที
async function schedTick() {
  const cfg = await schedCfg(), now = new Date();
  for (const k of SCHED_KEYS) {
    if (!cfg[k].on) { schedLast.delete(k); continue; }
    const open = schedOpen(cfg[k], now); if (schedLast.get(k) === open) continue;
    schedLast.set(k, open);
    try {
      if (k === 'rich') await setRichMenu(open, readFileSync(new URL('../../../assets/line-menu/rich.jpg', import.meta.url)));
      else await pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{menu}', coalesce(msgs->'menu', '{}'::jsonb) || jsonb_build_object($2::text, $1::boolean), true) where id = 1", [open, k]);
      console.log(`line menu: ตั้งเวลา ${k} → ${open ? 'เปิด' : 'ปิด'}`);
    } catch (err) { schedLast.delete(k); console.error('line menu schedule:', (err as Error).message); }
  }
}
setInterval(() => { schedTick().catch(err => console.error('line menu schedule:', (err as Error).message)); }, 60 * 1000);
/* ภาพเมนูที่จะส่งตอนนี้: วันหยุด (และเปิดสวิตช์) = ปุ่มแจ้งเหตุด่วนปุ่มเดียว · นอกนั้น = 4 ปุ่ม */
/* สวิตช์แยกกัน: "เมนูวันหยุด" เปิด = ทุกวันขึ้นปุ่มแจ้งเหตุด่วนปุ่มเดียว (ไม่ผูกกับวันในปฏิทิน ผู้ดูแลเปิด/ปิดเอง) · ปิด = ภาพ 4 ปุ่มถ้าเปิดอยู่ · ปิดทั้งคู่ = ไม่ส่งอะไร (null) */
async function menuNow(forceHoliday = false): Promise<unknown[] | null> {
  const base = (process.env.PUBLIC_URL || 'https://guru-tickets.com').replace(/\/+$/, '');
  const day = (await specialDays()).find(d => d.date === bkkDay());   // วันหยุดพิเศษของวันนี้มาก่อนทุกอย่าง
  if (day && !forceHoliday) return [{ type: 'text', text: day.text }, ...(day.urgent ? [urgentMenuMessage(`${base}/api/line-menu-urgent2`)] : [])];
  const h = await holidayCfg();
  if (forceHoliday || h.on) return [{ type: 'text', text: h.text }, urgentMenuMessage(`${base}/api/line-menu-urgent2`)];   // เปลี่ยนที่อยู่เมื่อเปลี่ยนภาพ: LINE แคชภาพตามที่อยู่ (urgent2 = ภาพ 1040x520)
  if (!await imagemapOn()) return null;
  const tp = await topicCfg(), msg = menuMessage(`${base}/api/line-menu`, TOPIC_KEYS.filter(k => tp[k].show));
  return msg ? [msg] : null;
}
/* ข้อความ + สติกเกอร์ตอนกดรับงาน/เสร็จงาน: ผู้ดูแลแก้ได้ (bot_settings.msgs) · ว่าง/ยังไม่ได้รัน migration 053 = ค่าเริ่มต้น */
const DEF_MSGS = { claim: { text: 'ครับผม', sticker: 'guru-hello2' }, done: { text: 'ครับผม', sticker: 'guru-thanks' } };
export const STICKERS = ['guru-hello2', 'guru-thanks'];   // เลือกได้ในหน้าตั้งค่า · '' = ไม่ส่งสติกเกอร์
/* สติกเกอร์ที่ทีมอัปโหลดเอง: msgs.custom = [{ id: 'u…', data: base64 PNG }] · ส่งให้ LINE ผ่าน GET /api/line-sticker/<id>.png (LINE ดึงรูปเองจึงเปิดสาธารณะ) */
async function lineMsgs() {
  const { rows: [r] } = await pool.query('select msgs from bot_settings where id = 1').catch(() => ({ rows: [] as any[] }));
  const ids = [...STICKERS, ...((r?.msgs?.custom ?? []) as any[]).map(x => x.id)];
  const pick = (k: 'claim' | 'done') => { const m = r?.msgs?.[k], d = DEF_MSGS[k]; return { text: typeof m?.text === 'string' ? clip(m.text, 200) : d.text, sticker: typeof m?.sticker === 'string' && (m.sticker === '' || ids.includes(m.sticker)) ? m.sticker : d.sticker }; };
  return { on: r?.msgs?.on === true, claim: pick('claim'), done: pick('done'), stickers: ids };   // on: ปิดเป็นค่าเริ่มต้น (ส่ง push ทุกครั้ง นับโควต้า)
}
const tell = async (k: 'claim' | 'done', tid: string, me) => {
  const all = await lineMsgs();
  if (!all.on || await quotaLow()) return;
  const m = all[k], text = m.text || (m.sticker ? '' : DEF_MSGS[k].text);   // ว่างทั้งคู่ = ครับผม
  return tellCustomer(tid, me, [...(text ? [{ type: 'text', text }] : []), ...(m.sticker ? [sticker(m.sticker)] : [])], text || '[สติกเกอร์]');
};
const tellClaimed = (tid: string, me) => tell('claim', tid, me);
const tellDone = (tid: string, me) => tell('done', tid, me);
/* ทีมงานตอบลูกค้าจากทิกเก็ต (ความเห็นสาธารณะในงาน LINE): ส่งเข้า LINE ของลูกค้า + งานใหม่/มอบหมายแล้ว → "กำลังทำ" · งานที่ยังไม่มีเจ้าของ คนตอบเป็นผู้รับงาน (ไม่ส่งข้อความ "รับเรื่องแล้ว" เพิ่ม) + วิเคราะห์ใหม่
   ส่ง LINE ได้เมื่อมี LINE_CHANNEL_TOKEN เท่านั้น (นับโควต้าข้อความของ OA) · ไม่มี = บันทึกในทิกเก็ตอย่างเดียว */
export async function lineStaffReply(tid: string, me, text: string, photoIds: string[] = [], recordOnly = false): Promise<'sent' | 'queued' | 'not_configured' | 'recorded' | null> {   // recordOnly = ช่างตอบในแอป LINE OA เองแล้ว (ไม่นับโควต้า) · บันทึกในทิกเก็ตและขึ้นสถานะเหมือนเดิม แต่ไม่ส่งซ้ำ
  const { rows: [lc] } = await pool.query('select id, line_user_id, group_id, ai from line_cases where ticket_id = $1 order by created_at desc limit 1', [tid]);
  if (!lc) return null;
  await inTx(async c => {
    const { rows: [t] } = await c.query('select status, assignee_id from tickets where id = $1 for update', [tid]);
    if (!t || !['new', 'assigned', 'in_progress', 'pending'].includes(t.status)) return;
    const start = ['new', 'assigned'].includes(t.status), to = start ? 'in_progress' : t.status;
    if (!start && t.assignee_id) return;   // มีเจ้าของและเริ่มแล้ว: ไม่ต้องเปลี่ยนอะไร
    await c.query('update tickets set status = $3, assignee_id = coalesce(assignee_id, $2), version = version + 1 where id = $1', [tid, me.id, to]);
    await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,$3,$4,$5)', [tid, t.status, to, me.id, t.assignee_id ? `${me.name} ตอบลูกค้าทาง LINE (รับเรื่องแล้ว)` : `${me.name} ตอบลูกค้าทาง LINE = รับงาน`]);
  });
  bumpRev();
  scheduleAnalyze(lc.id, 5000);
  if (!text && !photoIds.length) return null;
  if (recordOnly) { console.log(`line reply ${tid}: บันทึกอย่างเดียว (ช่างตอบในแอป LINE OA เอง)`); return 'recorded'; }
  if (!process.env.LINE_CHANNEL_TOKEN) return 'not_configured';
  /* ส่งทันที (เจ้าของสั่ง 22 ธ.ค. 2026): ลูกค้าเพิ่งพิมพ์ไม่เกิน 40 วินาที = reply (ฟรี) ไม่งั้น push (นับโควต้า)
     ส่งไม่สำเร็จ = ค้างเป็น "รอส่ง" แล้วส่งฟรีตอนลูกค้าพิมพ์มาข้อความถัดไป */
  await pool.query("update line_cases set ai = jsonb_set(coalesce(ai, '{}'::jsonb), '{pending}', coalesce(ai->'pending', '[]'::jsonb) || $2::jsonb) where id = $1", [lc.id, JSON.stringify([{ text, by: me.name, photos: photoIds.slice(0, 4), at: Date.now() }])]);
  bumpRev();
  const rt = lc.ai?.rt;
  if (rt?.t && Date.now() - Number(rt.at) < 40000) await flushPending(lc.id, rt.t);
  for (let i = 0; i < 5; i++) { const r = await flushPending(lc.id); if (r === 'failed') return 'queued'; if (r === 'none') break; }
  return 'sent';
}
/* รูปที่แนบ: LINE โหลดจากลิงก์สาธารณะที่มีลายเซ็น (ข้อความ 1 + รูปไม่เกิน 4 = 5 ข้อความต่อครั้งตามข้อจำกัดของ LINE) */
function lineMsgsOf(text: string, photoIds: string[]) {
  const base = (process.env.PUBLIC_URL || 'https://guru-tickets.com').replace(/\/+$/, '');
  const imgs = photoIds.slice(0, 4).map(p => { const u = `${base}/api/line-img/${encodeURIComponent(p)}/${lineImgSig(p)}`; return { type: 'image', originalContentUrl: u, previewImageUrl: u }; });
  return [...(text ? [{ type: 'text', text: text.slice(0, 4900) }] : []), ...imgs];
}
/* ส่งข้อความช่างที่ "รอส่ง" ของเคสนี้: มี replyToken = reply (ฟรี) · ไม่มี = push (นับโควต้า) · ส่งครั้งละไม่เกิน 5 ข้อความ ที่เหลือรอรอบถัดไป */
async function flushPending(caseId: string, token?: string): Promise<'sent' | 'failed' | 'none'> {
  return inTx(async c => {
    const { rows: [lc] } = await c.query("select line_user_id, group_id, ai->'pending' as p from line_cases where id = $1 for update", [caseId]);
    const list: { text: string; by?: string; photos: string[] }[] = Array.isArray(lc?.p) ? lc.p : [];
    if (!list.length) return 'none';
    const msgsOf = x => lineMsgsOf(x.text, x.photos ?? []);   // ส่งข้อความตามที่ช่างพิมพ์ ไม่เติมชื่อหน้า (เจ้าของสั่ง 22 ธ.ค. 2026) · ชื่อผู้ตอบยังเก็บใน x.by
    let n = 0, k = 0;
    for (const x of list) { const m = msgsOf(x).length; if (k && n + m > 5) break; n += m; k++; }
    const batch = list.slice(0, k).flatMap(msgsOf);
    const ok = token ? await replyMessages(token, batch) : await pushMessages(lc.group_id || lc.line_user_id, batch).catch(() => false);
    if (!ok) { console.log(`line pending ${caseId}: ส่งไม่สำเร็จ ${k} ข้อความ (${token ? 'reply' : 'push'}) — ยังรอส่งอยู่`); return 'failed'; }
    await c.query("update line_cases set ai = jsonb_set(coalesce(ai, '{}'::jsonb), '{pending}', $2::jsonb) - case when $3::boolean then 'rt' else '' end where id = $1", [caseId, JSON.stringify(list.slice(k)), !!token]);
    console.log(`line pending ${caseId}: ส่งแล้ว ${k} ข้อความ (${token ? 'reply ฟรี' : 'push นับโควต้า'})${list.length > k ? ` · เหลือรอส่ง ${list.length - k}` : ''}`);
    return 'sent';
  });
}

/* เรียงคิวงานของลูกค้าคนเดียวกัน (ข้อความจาก .20 กับเรื่องจากบอทมาพร้อมกัน) กันเปิดงานซ้ำ */
const locks = new Map<string, Promise<unknown>>();
/* ล็อกในฐานข้อมูล (pg_advisory_lock) ด้วย: กันได้แม้มีหลายโปรเซส/เซิร์ฟเวอร์รีสตาร์ทระหว่างทาง */
async function dbLocked<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const c = await lockPool.connect();
  try {
    await c.query('select pg_advisory_lock(hashtext($1))', [`line:${key}`]);
    try { return await fn(); } finally { await c.query('select pg_advisory_unlock(hashtext($1))', [`line:${key}`]).catch(() => {}); }
  } finally { c.release(); }
}
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve(), run = prev.catch(() => {}).then(() => dbLocked(key, fn));
  const tail = run.catch(() => {}); locks.set(key, tail); tail.then(() => { if (locks.get(key) === tail) locks.delete(key); });
  return run;
}
/* สั่งปิด/รีสตาร์ทระหว่างที่ข้อความ LINE ยังเก็บไม่เสร็จ (เอไอกำลังดูรูป): เก็บให้เสร็จก่อนค่อยปิด ไม่เกิน 80 วินาที — LINE ไม่ส่งข้อความเดิมมาซ้ำ */
process.once('SIGTERM', async () => {
  await Promise.race([Promise.all(locks.values()), new Promise(r => setTimeout(r, 80_000))]);
  process.exit(0);
});
const convKey = (uid, gid) => gid ? `|${gid}` : `${uid}|`;   // กลุ่ม = ทั้งกลุ่มเป็นบทสนทนาเดียว (ไม่แยกตามคนพิมพ์)
/* หัวข้อที่บอทตั้งแบบไม่บอกปัญหา (เช่น "บอทส่งต่อให้ทีม") → ใช้ข้อความลูกค้าบรรทัดแรกแทน */
const GENERIC_SUBJ = /บอท|ส่งต่อให้ทีม|_task$|^admin|^task$/i;
const goodSubject = (subj, detail) => { const d = String(detail ?? '').trim().split('\n')[0]; return (!subj || GENERIC_SUBJ.test(subj)) && d.length >= 2 ? clip(d, 140) : clip(subj, 140); };
/* บทสนทนาเดียวกัน = คนเดิม (แชท 1:1) หรือกลุ่มเดิม (ทุกคนในกลุ่มรวมเป็นงานเดียว) และงานยังไม่เสร็จ: ทุกข้อความใหม่ต่อเข้างานเดิมจนกว่าจะเสร็จงาน (หลักฐานการคุยระหว่างลูกค้าและช่าง)
   งานปิดแล้ว → ข้อความถัดไปเป็นบทสนทนาใหม่ · บทสนทนาที่ยังไม่กดเปิด Ticket (status 'chat') นับ 12 ชม. ล่าสุด · เรื่องรอยืนยันบริษัทแบบเดิม 10 นาที */
async function recentCase(uid, gid, own = false) {
  return (await pool.query(`select lc.id, lc.ticket_id, lc.detail, lc.status, coalesce(lc.ai ? 'unsure', false) as unsure, coalesce(lc.ai ? 'openAt', false) as waiting, coalesce(lc.ai ? 'it', false) as it, t.subject from line_cases lc left join tickets t on t.id = lc.ticket_id
    where (case when $2::text is null then lc.line_user_id = $1 and lc.group_id is null else lc.group_id = $2 and (not $3::boolean or lc.line_user_id = $1) end) and lc.status <> 'rejected'
      and ((t.id is not null and t.status not in ('resolved', 'closed') and to_jsonb(t)->>'deleted_at' is null)
        or (t.id is null and lc.status = 'chat' and (lc.created_at > now() - interval '12 hours' or lc.ai ? 'openAt'))
        or (t.id is null and lc.status <> 'chat' and lc.created_at > now() - interval '10 minutes'))
    order by (lc.line_user_id = $1) desc, lc.created_at desc limit 1`, [uid, gid, own])).rows[0];   // ในกลุ่ม: งานของคนที่พิมพ์เองมาก่อน ไม่มี = งานของกลุ่ม
}
/* ลูกค้ากดหัวข้อ "ขอรีโมท" แล้วตอบเลข RustDesk ID → จดเลขไว้ในบันทึกภายในของทิกเก็ต (ครั้งเดียว) ให้ช่างหาง่าย */
async function noteRemoteId(rc, text: string) {
  const id = remoteIdIn(text); if (!id) return;
  const { rows: [r] } = await pool.query("select ai->>'topic' as topic, ai->>'remoteId' as rid from line_cases where id = $1", [rc.id]).catch(() => ({ rows: [] as any[] }));
  if (r?.topic !== 'remote' || r.rid) return;
  await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('remoteId', $2::text) where id = $1", [rc.id, id]);
  await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'internal',$3)", [rc.ticket_id, BOT.id, `RustDesk ID จากลูกค้า: ${id}`]);
}
/* ยังไม่เปิดทิกเก็ต: จำข้อความทีละข้อความเต็ม ๆ ไว้ใน ai.q (i = ลำดับรูปใน photos) — ตอนเปิดทิกเก็ตแชทจะตรงกับที่ลูกค้าส่ง ไม่ถูกตัดหรือแยกบรรทัด */
const linesOf = (detail: unknown) => String(detail ?? '').split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ t }));
const qAdd = (rc, t: string, i?: number) => pool.query("update line_cases set ai = jsonb_set(coalesce(ai, '{}'::jsonb), '{q}', coalesce(ai->'q', $2::jsonb) || $3::jsonb) where id = $1 and ticket_id is null",
  [rc.id, JSON.stringify(linesOf(rc.detail)), JSON.stringify([i === undefined ? { t } : { t, i }])]);
/* ต่อข้อความลงเรื่องเดิม (ข้ามถ้าข้อความนี้มีอยู่แล้ว เช่น บอทส่งข้อความเดียวกับที่ .20 เก็บไปแล้ว) */
async function appendToCase(rc, text) {
  const t = String(text ?? '').trim(); if (!t) return false;
  if (/^[([](ส่ง)?(ภาพ|รูป|รูปภาพ|วิดีโอ|ไฟล์|สติกเกอร์)[)\]]$/.test(t) && /\[ส่ง/.test(String(rc.detail ?? '').split('\n').slice(-3).join(' '))) return false;   // บอทส่ง "(ส่งภาพ)" ซ้ำกับที่ .20 เก็บแล้ว
  const last = String(rc.detail ?? '').split('\n').slice(-3);   // กันซ้ำเฉพาะข้อความเดียวกับ 3 บรรทัดล่าสุด (บอทกับ .20 ส่งข้อความเดียวกัน)
  if (last.includes(t) || (t.length > 20 && String(rc.detail ?? '').includes(t))) return false;
  await pool.query("update line_cases set detail = left(coalesce(detail, '') || E'\n' || $2, 4000) where id = $1", [rc.id, t]);
  if (rc.ticket_id) await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [rc.ticket_id, BOT.id, t]);
  if (rc.ticket_id) await noteRemoteId(rc, t); else await qAdd(rc, t);
  return true;
}

/* รูปที่ .20 ดึงจาก LINE เอง: ทุกรูปขึ้นเป็นข้อความของลูกค้าในแชท (ไม่กันซ้ำแบบข้อความ — ลูกค้าส่งหลายรูปติดกันได้)
   ยังไม่เปิด Ticket = เก็บไว้ใน line_cases.photos แล้วแนบตอนเปิด · จำเวลาไว้ให้รูปชุดเดียวกันที่บอทส่งตามมาไม่ซ้ำ */
const lineImgAt = new Map<string, number>();
const recentLineImg = (caseId: string) => Date.now() - (lineImgAt.get(caseId) ?? 0) < 5 * 60 * 1000;
async function addCasePhoto(rc, photo: string) {
  lineImgAt.set(rc.id, Date.now());
  if (lineImgAt.size > 2000) for (const [k, t] of lineImgAt) if (Date.now() - t > 3600_000) lineImgAt.delete(k);
  const { rows: [up] } = await pool.query("update line_cases set detail = left(coalesce(detail, '') || E'\\n' || '[ส่งรูปภาพ]', 4000)" + (rc.ticket_id ? '' : ", photos = coalesce(photos, '[]'::jsonb) || $2::jsonb") + ' where id = $1 returning jsonb_array_length(photos) - 1 as i',
    rc.ticket_id ? [rc.id] : [rc.id, JSON.stringify([photo])]);
  if (!rc.ticket_id) return void await qAdd(rc, '[ส่งรูปภาพ]', up?.i ?? 0);
  const { rows: [cm] } = await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public','[ส่งรูปภาพ]') returning id", [rc.ticket_id, BOT.id]);
  await savePhotos(pool, rc.ticket_id, `c${cm.id}`, [photo]);
}
/* รูปที่บอทส่งตามมาในเรื่องเดิม: ผูกกับข้อความ "[ส่งรูปภาพ]" ล่าสุดที่ .20 เก็บไว้แล้ว (ยังไม่มีรูป · ใน 15 นาที) ไม่งั้นสร้างข้อความรูปใหม่ */
async function attachPhotos(tid, photos) {
  if (!tid || !photos?.length) return 0;
  const { rows: [m] } = await pool.query(`select m.id from comments m where m.ticket_id = $1 and m.by_user = $2 and m.text = '[ส่งรูปภาพ]' and m.at > now() - interval '15 minutes'
    and not exists (select 1 from photos p where p.id like m.ticket_id || ':c' || m.id || ':%') order by m.at desc, m.id desc limit 1`, [tid, BOT.id]);
  const cid = m?.id ?? (await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public','[ส่งรูปภาพ]') returning id", [tid, BOT.id])).rows[0].id;
  await savePhotos(pool, tid, `c${cid}`, photos);
  return photos.length;
}
/* บริษัทของงาน: รู้จักบัญชี/กลุ่มแล้ว = บริษัทนั้น · ไม่รู้จัก = บริษัทที่เดาจากชื่อกลุ่ม/ชื่อที่แจ้ง หรือบริษัทพัก "ยังไม่ระบุบริษัท"
   บริษัทที่เดาไม่ถูกจำไว้ (ทีมกด "เปลี่ยนบริษัทลูกค้า" เพื่อยืนยันและจำ) */
async function targetFor(c, cs, suggested) {
  const knownGroup = cs.group_id ? (await c.query("select g.customer_id from line_groups g join customers x on x.id = g.customer_id where g.group_id = $1 and to_jsonb(x)->>'deleted_at' is null", [cs.group_id])).rows[0]?.customer_id : null;
  const known = knownGroup ?? (cs.group_id ? null : (await c.query("select lc.customer_id from line_contacts lc join customers x on x.id = lc.customer_id where lc.line_user_id = $1 and to_jsonb(x)->>'deleted_at' is null", [cs.line_user_id])).rows[0]?.customer_id);
  const ok = suggested && (await c.query("select 1 from customers x where id = $1 and to_jsonb(x)->>'deleted_at' is null", [suggested])).rowCount ? suggested : null;
  return known ?? ok ?? ((await c.query("select 1 from customers where id = 'C-LINE-UNKNOWN'")).rowCount ? 'C-LINE-UNKNOWN' : null);
}
/* รับเรื่องเข้าระบบ (กฎ 29 พ.ย. 2026): open=false (ค่าเริ่ม) = เก็บเป็นบทสนทนา 'chat' ยังไม่เปิด Ticket — รอลูกค้ากดปุ่ม "เปิด Ticket"
   open=true = เปิด Ticket ทันที (แบบเดิม) */
async function intake(cs, given = null, open = false) {
  const suggested = (cs.group_name ? await matchCompany(cs.group_name) : null) ?? given ?? (await matchCompany(cs.company_text)) ?? (await matchCompany(cs.display_name)) ?? (await matchCompany(cs.detail));
  const out = await inTx(async c => {
    if (!open) {
      await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, photos, status, group_id, group_name, by_bot, solution, src) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'chat',$12,$13,$14,$15,$16)",
        [cs.id, cs.line_user_id, cs.display_name, cs.company_text, suggested, cs.subject, cs.detail, cs.category, cs.priority, cs.ai_note, JSON.stringify(cs.photos ?? []), cs.group_id, cs.group_name, cs.by_bot, cs.solution, cs.src ?? 'bot']);
      const q = cs.src === 'webhook' ? [cs.photos?.length ? { t: cs.detail, i: 0 } : { t: cs.detail }] : linesOf(cs.detail);
      await c.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('q', $2::jsonb) where id = $1", [cs.id, JSON.stringify(q)]);
      return { status: 'chat', caseId: cs.id };
    }
    const target = await targetFor(c, cs, suggested);
    if (target) {
      const tid = await openFor(c, cs, target, BOT);
      await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, status, ticket_id, group_id, group_name, by_bot, solution, src) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'created',$11,$12,$13,$14,$15,$16)",
        [cs.id, cs.line_user_id, cs.display_name, cs.company_text, target, cs.subject, cs.detail, cs.category, cs.priority, cs.ai_note, tid, cs.group_id, cs.group_name, cs.by_bot, cs.solution, cs.src ?? 'bot']);
      return tid ? { status: 'created', caseId: cs.id, ticketId: tid, needCompany: target === 'C-LINE-UNKNOWN' } : { status: 'error' };
    }
    await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, photos, group_id, group_name, by_bot, solution, src) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)",
      [cs.id, cs.line_user_id, cs.display_name, cs.company_text, suggested, cs.subject, cs.detail, cs.category, cs.priority, cs.ai_note, JSON.stringify(cs.photos), cs.group_id, cs.group_name, cs.by_bot, cs.solution, cs.src ?? 'bot']);
    await notify(c, await dispatchers(c), 'มีเรื่องจาก LINE รอยืนยันบริษัท', `${cs.subject} · ${cs.group_name ?? cs.company_text ?? cs.display_name ?? '-'}`, null, 'linecases');
    return { status: 'pending', caseId: cs.id };
  });
  return out;
}

/* เปิด Ticket ให้บทสนทนา 'chat' ที่มีอยู่ (ลูกค้ากดปุ่ม / AI บน VPS ส่งตัวเลือกรีโมท-ticket) · มี Ticket แล้ว = คืนเลขเดิม
   ผู้เรียกต้องถือ withLock(convKey) ของบทสนทนานี้อยู่แล้ว (กันเปิดซ้ำเมื่อกดปุ่มรัว ๆ) */
async function openCase(caseId: string): Promise<{ ticketId: string; existing: boolean; needCompany?: boolean } | null> {
  const r = await openCaseTx(caseId);
  if (r && !r.existing) await announceTicket(r.ticketId, caseId).catch(err => console.error('line announce:', (err as Error).message));
  return r;
}
/* ข้อมูลที่ AI บน VPS ถามลูกค้าไว้ (ชื่อ บริษัท เบอร์ ปัญหา ความต้องการ) → ข้อความสรุป (บันทึกภายใน / แจ้งกลุ่มทีม) */
const NEED_TH = { remote: 'ให้รีโมทแก้ไข', fix: 'ให้แก้ปัญหา / ติดต่อกลับ', ask: 'สอบถามข้อมูล' };
function intakeText(i, withPhone: boolean) {
  if (!i || typeof i !== 'object') return '';
  return [i.name && `ชื่อ: ${clip(i.name, 80)}`, i.company && `บริษัท: ${clip(i.company, 120)}`,
    withPhone && (i.phone ? `เบอร์ติดต่อกลับ: ${clip(i.phone, 20)}` : i.phoneDeclined ? 'เบอร์ติดต่อกลับ: ลูกค้าไม่สะดวกให้' : ''),
    i.problem && `ปัญหา: ${clip(i.problem, 400)}`, i.need && `ต้องการ: ${NEED_TH[i.need] ?? clip(i.need, 40)}`].filter(Boolean).join('\n');
}
/* Ticket ใหม่จาก LINE → แจ้งทั้ง 2 ช่องทาง: กลุ่ม LINE ทีม (TEAM_LINE_GROUP_ID · push นับโควต้า) + แจ้งเตือนในเว็บ (openTicketTx แจ้งคนกระจายงานแล้ว)
   ปิดการแจ้งกลุ่มได้ด้วย LINE_TEAM_NEW_TICKET=0 */
async function announceTicket(tid: string, caseId: string) {
  const groups = teamPushGroups(); if (!groups.length || process.env.LINE_TEAM_NEW_TICKET === '0') return false;
  const { rows: [t] } = await pool.query(`select t.subject, c.name as company, lc.display_name, lc.group_name, lc.ai->'intake' as intake
    from tickets t join line_cases lc on lc.id = $2 left join customers c on c.id = t.customer_id where t.id = $1`, [tid, caseId]);
  if (!t) return false;
  const oh = officeHours(), it = intakeText(t.intake, false);   // เบอร์ลูกค้าไม่ส่งเข้ากลุ่ม (ดูในเว็บ)
  const text = [`🆕 Ticket ใหม่ ${tid}${oh.open ? '' : ' (นอกเวลาทำการ)'}`, `เรื่อง: ${clip(t.subject, 120)}`,
    `ลูกค้า: ${clip(t.display_name || '-', 80)}${t.group_name ? ` · กลุ่ม ${clip(t.group_name, 60)}` : ''} · บริษัท: ${t.company && t.company !== 'ยังไม่ระบุบริษัท' ? clip(t.company, 80) : '(ยังไม่ระบุ)'}`,
    it, `กด "รับงานนี้" ที่ ${process.env.PUBLIC_URL || 'https://guru-tickets.com'}`].filter(Boolean).join('\n');
  let sent = false;
  for (const g of groups) sent = (await pushMessages(g, [{ type: 'text', text: text.slice(0, 4900) }])) || sent;
  return sent;
}
async function openCaseTx(caseId: string): Promise<{ ticketId: string; existing: boolean; needCompany?: boolean } | null> {
  return inTx(async c => {
    const { rows: [cs] } = await c.query("select * from line_cases where id = $1 and status <> 'rejected' for update", [caseId]);
    if (!cs) return null;
    if (cs.ticket_id) return { ticketId: cs.ticket_id, existing: true };
    const target = await targetFor(c, cs, cs.customer_id);
    if (!target) return null;
    cs.subject = goodSubject(cs.subject, cs.detail);
    cs.photos = Array.isArray(cs.photos) ? cs.photos : [];
    /* แชทในงาน = ข้อความลูกค้าทีละข้อความ (เหมือนงานที่เปิดจาก LINE แบบเดิม) — ข้อความแรกเป็นรายละเอียดตอนเปิด ที่เหลือใส่ต่อเป็นความเห็น */
    const lines: { t: string; i?: number }[] = Array.isArray(cs.ai?.q) ? cs.ai.q : linesOf(cs.detail);
    const later = new Set(lines.slice(1).map(x => x.i));   // รูปที่มากับข้อความถัด ๆ ไป แนบที่ข้อความนั้น · ที่เหลือแนบตอนเปิด
    const tid = await openFor(c, { ...cs, detail: lines[0]?.t ?? null, photos: cs.photos.filter((_, i) => !later.has(i)) }, target, BOT);
    if (!tid) return null;
    // ทุกข้อความในธุรกรรมนี้เวลาเท่ากัน → แชทเรียงตาม id (order by at, id)
    for (const l of lines.slice(1)) {
      const { rows: [cm] } = await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3) returning id", [tid, BOT.id, l.t]);
      if (l.i !== undefined && cs.photos[l.i]) await savePhotos(c, tid, `c${cm.id}`, [cs.photos[l.i]]);
    }
    await c.query("update line_cases set status = 'created', ticket_id = $2, customer_id = $3, subject = $4, ai = ai - 'q' - 'openAt' - 'openFrom' where id = $1", [cs.id, tid, target, cs.subject]);
    await audit(c, BOT, `ลูกค้ากดเปิด Ticket ${tid}`, String(cs.subject).slice(0, 200));
    // ข้อมูลที่ AI ถามลูกค้าไว้ → บันทึกภายใน (ทีมเห็นเท่านั้น รวมเบอร์ติดต่อกลับ) · ลูกค้าขอรีโมท = งานรีโมท
    const it = cs.ai?.intake, note = intakeText(it, true);
    if (note) await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'internal',$3)", [tid, BOT.id, `ข้อมูลจาก AI (ถามลูกค้าก่อนเปิด Ticket)\n${note}`]);
    return { ticketId: tid, existing: false, needCompany: target === 'C-LINE-UNKNOWN' };
  });
}
/* ลูกค้ากด "เปิด Ticket": ใช้บทสนทนาล่าสุดของคนนี้/กลุ่มนี้ (ไม่มี = สร้างใหม่) แล้วเปิด Ticket · ผู้เรียกถือ withLock แล้ว */
async function openFromLine(uid: string, gid: string | null, srcType: string, own = false) {
  const rc = await recentCase(uid, gid, own);
  if (rc?.ticket_id) return { ticketId: rc.ticket_id as string, existing: true, caseId: rc.id as string };
  let id = rc?.id;
  if (!id) {
    const known = (await pool.query('select display_name from line_contacts where line_user_id = $1', [uid])).rows[0]?.display_name ?? null;
    const name = known ?? await lineName(gid && srcType === 'group' ? `group/${gid}/member/${uid}` : `profile/${uid}`);
    const gname = gid && srcType === 'group' ? ((await pool.query('select group_name from line_groups where group_id = $1', [gid])).rows[0]?.group_name ?? await lineName(`group/${gid}/summary`)) : null;
    const out = await intake({ id: caseId(), src: 'button', line_user_id: uid, display_name: name, company_text: null, subject: 'ลูกค้ากดเปิด Ticket ทาง LINE', detail: null,
      group_id: gid, group_name: gname, category: 'other', priority: 'medium', ai_note: null, by_bot: false, solution: null, photos: [] });
    id = out.caseId;
  }
  const r = await openCase(id);
  return r ? { ...r, caseId: id } : null;
}
/* Ticket ที่ยังไม่ปิดของลูกค้าคนนี้ (แชท 1:1) หรือของกลุ่มนี้ (แชทกลุ่ม) */
async function ticketsOf(uid: string, gid: string | null) {
  return (await pool.query(`select distinct t.id, t.subject, t.status, t.created_at from line_cases lc join tickets t on t.id = lc.ticket_id
    where (case when $2::text is null then lc.line_user_id = $1 and lc.group_id is null else lc.group_id = $2 end)
      and t.status <> 'closed' and to_jsonb(t)->>'deleted_at' is null order by t.created_at desc limit 5`, [uid, gid])).rows;
}
/* แชทกลุ่ม: พนักงานลูกค้าคุยกันเองบ่อย → ส่งปุ่มเฉพาะข้อความที่เป็นเรื่องขอความช่วยเหลือไอที หรือแท็ก @บอท (กันการ์ดเด้งทุกข้อความทั้งกลุ่ม) */
const HELP_RE = /ช่วย|เสีย|ไม่ได้|ไม่ติด|ไม่ขึ้น|ไม่ออก|ค้าง|หลุด|ช้า|ล่ม|ปัญหา|error|รีโมท|remote|anydesk|แก้|ติดตั้ง|ลงโปรแกรม|ปริ้น|ปริ๊น|พริ้น|พิมพ์ไม่|สแกน|เน็ต|internet|wi-?fi|ไวไฟ|อีเมล|เมล|outlook|email|รหัส|ล็อก|login|ไวรัส|virus|กล้อง|cctv|server|เซิร์ฟเวอร์|ticket|ทิกเก็ต|แจ้ง/i;
export const wantsHelp = (e, text: string) => {
  const src = e?.source?.type;
  if (src !== 'group' && src !== 'room') return true;   // แชท 1:1 = ส่งปุ่มได้ทุกข้อความที่ไม่ใช่คำทักทาย
  if ((e?.message?.mention?.mentionees ?? []).some(x => x?.isSelf)) return true;
  return HELP_RE.test(text);
};
/* ตอบลูกค้า: มี replyToken (webhook มาที่ .20) = reply ฟรี · ไม่มี (ข้อความที่ AI บน VPS ส่งต่อมา) = push ถึงคน/กลุ่มนั้น (นับโควต้า) */
type Send = (messages: unknown[]) => Promise<boolean>;
const replyTo = (token: string): Send => m => replyMessages(token, m);
const pushTo = (uid: string, gid: string | null): Send => m => pushMessages(gid || uid, m);
/* ส่งการ์ดปุ่ม "เปิด Ticket" · ไม่เกินครั้งละ 30 นาทีต่อบทสนทนา · ไม่ส่งตอบคำทักทาย · แชทกลุ่มเฉพาะเรื่องขอความช่วยเหลือ */
async function maybePrompt(caseId: string, send: Send | null, text: string, e: any = null) {
  if (!send || aiHold() || !isLive() || SKIP_TEXT.test(text) || parseCommand(text) || process.env.LINE_TICKET_BUTTON === '0') return false;
  if (e && !wantsHelp(e, text)) return false;
  const r = await pool.query("update line_cases set prompted_at = now() where id = $1 and ticket_id is null and (prompted_at is null or prompted_at < now() - interval '30 minutes') returning id", [caseId])
    .catch(err => { console.error('line prompt:', (err as Error).message); return { rowCount: 0 }; });   // ยังไม่รัน migration 046 = ไม่ส่งปุ่ม
  if (!r.rowCount) return false;
  return send([openTicketPrompt()]);
}
/* ปุ่มที่ลูกค้ากด (postback แบบเดิม) → คำสั่งเดียวกับปุ่มแบบข้อความ */
async function onPostback(e, uid: string, gid: string | null) {
  const pb = parsePostback(e.postback?.data); if (!pb) return;
  return runCommand(pb, uid, gid, e.source?.type, replyTo(e.replyToken));
}
/* คำสั่งจากปุ่ม: เปิด Ticket · ดูสถานะ · แก้ไขแล้ว (แจ้งเจ้าหน้าที่ ไม่ปิดเอง) — ผู้เรียกถือ withLock ของบทสนทนาแล้ว */
async function runCommand(cmd: Cmd, uid: string, gid: string | null, srcType: string, send: Send) {
  const say = (text: string) => send([{ type: 'text', text }]);
  if (cmd.act === 'menu') { const m = await menuNow(!!cmd.holiday); if (m) await send(m); return { act: cmd.act }; }
  if (cmd.act === 'open' || cmd.act === 'topic') {
    const r = await openFromLine(uid, gid, srcType, cmd.act === 'topic');   // กดปุ่มหัวข้อ = เปิดทิกเกตให้คนที่กด (แม้ในกลุ่ม)
    if (!r?.ticketId) { await say('ขออภัยครับ เปิด Ticket ไม่สำเร็จ กรุณากดอีกครั้ง หรือโทรหาทีมงาน'); return { act: cmd.act }; }
    if (!r.existing) { retitle(r.caseId); console.log(`line: ลูกค้ากดเปิด Ticket ${r.ticketId}`); }
    if (cmd.act === 'topic') {   // หัวข้อจากภาพเมนู: ตั้งความเร่งด่วน/ประเภทงาน (ทิกเก็ตเดิม = แค่บันทึกว่าลูกค้าเลือกหัวข้อนี้ ไม่แก้ค่าที่ทีมตั้งแล้ว)
      const tp = (await topicCfg())[cmd.topic!];
      if (!r.existing) await pool.query("update tickets set priority = $2, work_mode = $3 where id = $1", [r.ticketId, tp.priority, tp.mode]);
      else if (tp.priority === 'urgent') await pool.query("update tickets set priority = 'urgent' where id = $1 and priority <> 'urgent'", [r.ticketId]);   // มีทิกเกตอยู่แล้ว (เช่นเปิดจากข้อความที่พิมพ์) → ยกเป็นเหตุด่วน
      await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'internal',$3)", [r.ticketId, BOT.id, `ลูกค้าเลือกหัวข้อจากเมนู LINE: ${tp.text}`]);
      await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('topic', $2::text) where id = $1", [r.caseId, cmd.topic]);   // ให้ตอนลูกค้าตอบกลับรู้ว่ากำลังรอข้อมูลอะไร
    }
    bumpRev();
    const detail = cmd.act === 'topic' ? String((await pool.query('select detail from line_cases where id = $1', [r.caseId])).rows[0]?.detail ?? '') : '';
    const ask = cmd.act === 'topic' ? buttonAsk(cmd.topic!, (await topicCfg())[cmd.topic!].ask, detail) : '';
    await send([cmd.act === 'topic' ? topicReply(r.ticketId, ask, cmd.topic === 'urgent' ? { open: true, next: null } : undefined) : ticketOpenedText(r.ticketId, officeHours(), r.existing)]);
    return { act: cmd.act, ticketId: r.ticketId, caseId: r.caseId, existing: r.existing };
  }
  if (cmd.act === 'status') { await send([statusMessage(await ticketsOf(uid, gid), STATUS_TH)]); return { act: cmd.act }; }
  const pb = cmd;
  const t = (await ticketsOf(uid, gid)).find(x => x.id === pb.ticket);
  if (!t) { await say(`ไม่พบ Ticket ${pb.ticket} ที่ยังเปิดอยู่ของคุณครับ`); return { act: cmd.act }; }
  await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [t.id, BOT.id, 'ลูกค้าแจ้งว่าแก้ไขแล้ว (กดปุ่ม "แก้ไขแล้ว" ใน LINE)']);
  await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('customerDone', now()) where ticket_id = $1", [t.id]);
  const { rows: [x] } = await pool.query('select assignee_id from tickets where id = $1', [t.id]);
  await notify(pool, x?.assignee_id ? [x.assignee_id] : await dispatchers(pool), 'ลูกค้าแจ้งว่าแก้ไขแล้ว', `${t.subject} · บันทึกการแก้ไขปัญหา แล้วกด "ทำเสร็จ" เพื่อปิด Ticket`.slice(0, 200), t.id);
  await audit(pool, BOT, `ลูกค้ากดแก้ไขแล้ว ${t.id}`, String(t.subject).slice(0, 200));
  bumpRev();
  await say(`ขอบคุณครับ แจ้งเจ้าหน้าที่ผู้รับเรื่องแล้ว\nTicket ${t.id} จะปิดหลังเจ้าหน้าที่ตรวจสอบเรียบร้อยครับ`);
  return { act: cmd.act, ticketId: t.id };
}
/* กลุ่ม LINE ของทีม (TEAM_LINE_GROUP_ID คั่นด้วย ,): ข้อความในกลุ่มนี้ไม่ใช่งานลูกค้า ไม่เก็บ · ใช้ส่งแจ้งเตือนปิด Ticket 17:00 */
const teamGroups = () => String(process.env.TEAM_LINE_GROUP_ID ?? '').split(/[,\s]+/).filter(x => /^[CR][0-9a-f]{32}$/.test(x));
/* กลุ่มทีมที่จะ "ส่งข้อความเข้า" (push นับโควต้า LINE ตามจำนวนสมาชิก) · ค่าเริ่มต้น = ไม่ส่ง ทีมใช้แจ้งเตือนในเว็บ/เข้าเครื่องแทน (ฟรี) · เปิดกลับด้วย LINE_TEAM_PUSH=1 · teamGroups() ใช้แค่กันไม่ให้นับข้อความในกลุ่มทีมเป็นงานลูกค้า */
const teamPushGroups = () => process.env.LINE_TEAM_PUSH === '1' ? teamGroups() : [];

/* .20 เก็บทุกข้อความ LINE เองจาก webhook (ไม่พึ่งว่าบอทจะส่งเรื่องหรือไม่)
   ความปลอดภัย: เก็บเฉพาะเมื่อบอทตอบ 200 = บอทตรวจลายเซ็นของ LINE ผ่านแล้ว (ข้อความมาจาก LINE จริง) · ปิดได้ด้วย LINE_CAPTURE=0
   รอ 20 วินาทีก่อน: ถ้าบอทส่งเรื่องของคนนี้มาแล้วให้ข้าม · ข้อความต่อเนื่องจากคนเดิมใน 10 นาที = รวมเป็นเรื่องเดียว */
const MEDIA_TH = { image: 'ส่งรูปภาพ', video: 'ส่งวิดีโอ', file: 'ส่งไฟล์', audio: 'ส่งข้อความเสียง', location: 'ส่งตำแหน่ง', sticker: 'ส่งสติกเกอร์' };
async function lineName(path) {
  const tok = process.env.LINE_CHANNEL_TOKEN; if (!tok) return null;
  try { const r = await fetch(`https://api.line.me/v2/bot/${path}`, { headers: { authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(5000) }); if (!r.ok) return null; const d = (await r.json()) as any; return d.displayName ?? d.groupName ?? null; } catch { return null; }
}
/* เรื่องเงิน (เจ้าของสั่ง 24 ธ.ค. 2026): ไม่ตอบ ไม่ส่งเมนู ไม่เปิดทิกเก็ต · เก็บข้อความ/รูปไว้ใน line_cases (status 'rejected' + ai.money = เวลาล่าสุด) เป็นหลักฐาน ไม่หาย
   ข้อความที่ตามมาใน 30 นาทีและไม่มีคำเรื่องไอที นับเป็นเรื่องเงินต่อ
   ไม่แน่ใจ (เอไอดับ รูปไม่ชัด ไฟล์/เสียงที่เปิดดูไม่ได้): เงียบไว้ก่อน เก็บเป็น 'chat' + ai.unsure แล้วแจ้งหัวหน้าทีมในเว็บให้ไปดูใน LINE OA · ข้อความถัดมาเป็นเรื่องไอที = เปิดทิกเก็ตพร้อมของที่เก็บไว้ */
async function askMoney(prompt: string, images?: string[]): Promise<MoneyKind> {
  const base = process.env.OLLAMA_URL; if (!base) return 'unsure';
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${base.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', prompt, ...(images ? { images } : {}), stream: false, format: 'json', think: false, options: { temperature: 0, num_predict: 30 } }), signal: AbortSignal.timeout(i ? 15000 : 60000) });   // รอบแรกเผื่อโมเดลกำลังโหลด (26b ราว 45 วิ)
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return moneyKind(((await r.json()) as any).response);
    } catch (err) { console.error('line money ai:', (err as Error).message); }
  }
  return 'unsure';
}
/* เปิดโมเดลค้างไว้ในการ์ดจอตลอด (30 ธ.ค. 2026): ไม่มีใครทัก 1 ชม. โมเดลเคยถูกเอาออก ข้อความถัดไปรอโหลดไม่ทัน เรื่องเลยเงียบ · ปลุกทุก 5 นาที เครื่องเอไอรีสตาร์ทก็โหลดกลับเอง */
async function warmModel() {
  const base = process.env.OLLAMA_URL; if (!base || aiHold()) return;
  await fetch(`${base.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', keep_alive: '60m' }), signal: AbortSignal.timeout(90000) }).catch(() => null);   // ต่อไม่ได้: รอบหน้าลองใหม่ · การแจ้งเตือนอยู่ที่ aiCheck
}
setTimeout(warmModel, 1000).unref();
setInterval(warmModel, 5 * 60_000).unref();
const moneyCase = async (uid: string, gid: string | null) => (await pool.query(`select id, detail from line_cases where line_user_id = $1 and group_id is not distinct from $2 and status = 'rejected'
  and (ai->>'money')::bigint > $3 order by created_at desc limit 1`, [uid, gid, Date.now() - 30 * 60_000])).rows[0];
/* แจ้งหัวหน้าทีม/ผู้ดูแลในเว็บ ครั้งเดียวต่อบทสนทนา (ไม่ใส่เนื้อหา เพราะอาจเป็นเรื่องเงิน) */
async function unsureAlert(c: { id: string; ticket_id?: string | null }) {
  await pool.query("update line_cases set ai = ai - 'openAt' - 'openFrom' where id = $1 and ai ? 'openAt'", [c.id]);
  const { rows: [r] } = await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || '{\"unsure\": true}'::jsonb where id = $1 and not coalesce(ai ? 'unsure', false) returning display_name, group_name", [c.id]);
  if (!r) return;
  console.log(`line money: ${c.id} ไม่แน่ใจว่าเป็นเรื่องเงินไหม — เงียบ แจ้งหัวหน้าทีม`);
  await notify(pool, await dispatchers(pool), 'ลูกค้าส่งข้อความใน LINE ที่ระบบไม่ตอบ', `${r.group_name ?? r.display_name ?? 'ลูกค้า'} · ไม่แน่ใจว่าเป็นเรื่องเงินหรือไม่ ${c.ticket_id ? '' : 'ยังไม่เปิดทิกเก็ต '}กรุณาเปิดดูใน LINE OA`.slice(0, 200), c.ticket_id ?? null);
}
/* งานนี้มีเรื่องเงิน/ราคาในข้อความลูกค้าหรือไม่ — ตรวจทั้งบทสนทนา (รวมงานที่เปิดไว้ก่อนมีกฎนี้) */
async function moneyIn(caseId: string): Promise<boolean> {
  const { rows: [r] } = await pool.query(`select coalesce(ai ? 'money', false) as m, concat_ws(E'\n', detail, (select string_agg(text, E'\n') from comments where ticket_id = lc.ticket_id and by_user = $2 and vis = 'public')) as said
    from line_cases lc where id = $1`, [caseId, BOT.id]);
  return !!r && (r.m || MONEY_RE.test(r.said) || PRICE_RE.test(r.said));
}
/* ทางออกเดียวของข้อความที่เอไอส่งหาลูกค้า: ตรวจซ้ำตรงนี้อีกครั้งก่อนส่ง (ระหว่างเอไอคิด ลูกค้าอาจเพิ่งส่งเรื่องเงินมา) */
async function aiSay(caseId: string, e: any, text: string): Promise<boolean> {
  if (MONEY_RE.test(text) || PRICE_RE.test(text) || await moneyIn(caseId)) { console.log(`line money: ${caseId} กันไว้ก่อนส่ง — มีเรื่องเงิน`); return false; }
  return answer(e, text);
}
const markMoney = (id: string) => pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('money', $2::bigint) where id = $1", [id, Date.now()]);
/* รอลูกค้าเงียบก่อนเปิดทิกเก็ต/ตอบ (เจ้าของสั่ง 24 ธ.ค. 2026): จดเวลาที่จะตัดสินไว้ในฐานข้อมูล (ai.openAt) — รีสตาร์ทระหว่างรองานไม่หาย
   ลูกค้าพิมพ์ไม่หยุด: รอไม่เกิน 5 นาทีบวกเวลารอ แล้วตัดสินเลย */
const WAIT_CAP = 5 * 60_000;
const noTags = (t: unknown) => String(t ?? '').replace(/\[ส่ง[^\]]*\]/g, ' ').trim();
async function waitOpen(id: string, it: boolean) {
  const w = await replyDelayMs(), now = Date.now();
  await pool.query(`update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('openFrom', coalesce((ai->>'openFrom')::bigint, $2::bigint),
    'openAt', least($2::bigint + $3::bigint, coalesce((ai->>'openFrom')::bigint, $2::bigint) + $4::bigint)) || case when $5::boolean then '{"it": true}'::jsonb else '{}'::jsonb end
    where id = $1 and ticket_id is null`, [id, now, w, WAIT_CAP + w, it]);
}
const waitEvents = new Map<string, any[]>();   // เหตุการณ์ของบทสนทนาที่รออยู่ (ไว้ตอบ) · หายตอนรีสตาร์ทได้ settle สร้างใหม่จากฐานข้อมูล
const settling = new Set<string>();
async function settle(caseId: string, uid: string, gid: string | null) {
  const opened = await withLock(convKey(uid, gid), async () => {
    const { rows: [c] } = await pool.query("select id, subject, display_name, detail, ai from line_cases where id = $1 and status = 'chat' and ticket_id is null and (ai->>'openAt')::bigint <= $2", [caseId, Date.now()]);
    if (!c) return null;   // ลูกค้าพิมพ์ต่อ กดปุ่มเปิดเอง หรือเป็นเรื่องเงินไปแล้ว
    const said = (Array.isArray(c.ai.q) ? c.ai.q : linesOf(c.detail)).map(x => noTags(x.t)).filter(Boolean) as string[], talk = said.join('\n');
    const kind: MoneyKind = c.ai.it || clearlyIT(talk) ? 'other' : moneyOnly(talk) ? 'money' : c.ai.unsure ? 'unsure' : said.length > 1 ? trustKind(await askMoney(moneyTextPrompt(talk)), talk) : 'other';   // อ่านรวมทุกข้อความ (ข้อความเดียวตรวจไปแล้วตอนรับ)
    if (kind === 'money') {
      await pool.query("update line_cases set status = 'rejected', ai = ai - 'openAt' - 'openFrom' where id = $1", [c.id]); await markMoney(c.id);
      console.log(`line money: ${c.id} อ่านรวมแล้วเป็นเรื่องเงิน — เงียบ ไม่เปิดทิกเก็ต`); return null;
    }
    if (kind === 'unsure') { await unsureAlert(c); return null; }
    const r = await openCaseTx(c.id);
    if (!r) {   // ไม่มีบริษัทพักให้เปิด: ส่งเข้าคิวรอหัวหน้ายืนยันบริษัท (งานห้ามหาย)
      await pool.query("update line_cases set status = 'pending', ai = ai - 'openAt' - 'openFrom' where id = $1", [c.id]);
      await notify(pool, await dispatchers(pool), 'มีเรื่องจาก LINE รอยืนยันบริษัท', `${c.subject} · ${c.display_name ?? '-'}`, null, 'linecases');
      return null;
    }
    retitle(c.id); console.log(`line: ลูกค้าเงียบแล้ว เปิด Ticket ${r.ticketId}`);
    return said;
  });
  const evs = waitEvents.get(caseId) ?? [];
  if (!opened) { if (!(await pool.query("select 1 from line_cases where id = $1 and ai ? 'openAt'", [caseId])).rowCount) waitEvents.delete(caseId); return; }
  waitEvents.delete(caseId); bumpRev();
  const src = gid ? (gid.startsWith('R') ? { type: 'room', roomId: gid, userId: uid } : { type: 'group', groupId: gid, userId: uid }) : { type: 'user', userId: uid };
  const textOf = (x: any) => x.message?.type === 'text' ? String(x.message.text ?? '').trim() : '';
  if (!evs.length) evs.push({ type: 'message', source: src, canReply: !!process.env.LINE_CHANNEL_SECRET, message: { type: 'text', text: opened[opened.length - 1] ?? '' } });
  const last = evs[evs.length - 1];
  if (!last.canReply || await offDuty()) return;
  const say = [...evs].reverse().find(x => textOf(x) && !SKIP_TEXT.test(textOf(x)) && wantsHelp(x, textOf(x))) ?? last;   // ข้อความที่บอกเรื่อง ไม่ใช่รูปหรือคำขอบคุณที่ตามมา
  const ev = { ...say, replyToken: last.replyToken, timestamp: last.timestamp };
  if (last.timestamp && Date.now() - last.timestamp < await replyDelayMs() * 0.8) return void await queueReply(caseId, ev);   // ครบเพดานเวลาแต่ลูกค้ายังพิมพ์อยู่: เปิดทิกเก็ตแล้ว ส่วนคำตอบรอเงียบ
  await autoReply(caseId, ev);
}
/* นอกเวลา/วันหยุด: พักคิวไว้ พอเมนูวันหยุดปิด (9:00) หยิบแชทที่ค้างมาเปิดทิกเก็ตและตอบเอง · แชทที่ค้างทำพร้อมกันไม่เกิน 5 ไม่ให้เอไอตอบไม่ทันจนหมดเวลา (แชทในเวลางานไม่ต้องรอ) */
async function settleTick() {
  if (await offDuty()) return;
  const { rows } = await pool.query("select id, line_user_id, group_id, (ai->>'openAt')::bigint < $1::bigint - 60000 as late from line_cases where status = 'chat' and ticket_id is null and (ai->>'openAt')::bigint <= $1::bigint order by late, created_at limit 50", [Date.now()]);
  for (const r of rows) if (!settling.has(r.id) && !(r.late && settling.size >= 5)) {
    settling.add(r.id);
    settle(r.id, r.line_user_id, r.group_id).catch(err => console.error('line settle:', (err as Error).message)).finally(() => settling.delete(r.id));   // พลาด = openAt ยังอยู่ ลองใหม่รอบหน้า
  }
}
setInterval(() => { settleTick().catch(err => console.error('line settle:', (err as Error).message)); }, 5000);
/* canReply = .20 ใช้ replyToken ตอบเองได้ (ไม่ได้ส่งต่อให้บอท หรือนอกเวลาทำการที่ AI บน VPS ไม่ตอบ) — ใช้ส่งปุ่ม "เปิด Ticket" */
async function captureEvent(e, canReply = false) {
  const src = e.source ?? {};
  const gid = src.type === 'group' ? clip(src.groupId, 64) : src.type === 'room' ? clip(src.roomId, 64) : null;
  if (gid && teamGroups().includes(gid)) return;   // กลุ่มทีม IT Helpdesk ไม่ใช่งานลูกค้า
  if (e.type === 'join' && gid) { console.log(`line: OA ถูกเชิญเข้ากลุ่ม ${gid} (กลุ่มทีม → ใส่ใน TEAM_LINE_GROUP_ID)`); await audit(pool, BOT, 'LINE OA เข้ากลุ่ม', gid); return; }
  if (!src.userId) return;
  const uid = clip(src.userId, 64);
  if (e.type === 'postback') return void await onPostback(e, uid, gid);
  if (e.type !== 'message') return;
  const m = e.message ?? {}, text = m.type === 'text' ? String(m.text ?? '').trim() : MEDIA_TH[m.type] ? `[${MEDIA_TH[m.type]}]` : '';
  if (!text) return;
  // ลูกค้ากดปุ่ม (ส่งข้อความ "เปิด Ticket" / "ดูสถานะ Ticket" / "T-xxxx แก้ไขแล้ว") → ทำคำสั่ง ไม่เก็บเป็นข้อความในงาน
  const cmd = m.type === 'text' ? parseCommand(text) : null;
  if (cmd) return void await runCommand(cmd, uid, gid, src.type, canReply && e.replyToken ? replyTo(e.replyToken) : pushTo(uid, gid));
  const rc = await recentCase(uid, gid);
  // สติกเกอร์: ขึ้นแค่คำว่า [ส่งสติกเกอร์] ในงานเดิม ไม่ดึงรูป ไม่เปิดงานใหม่ ไม่ให้บอทตอบ
  if (m.type === 'sticker') { if (rc) await appendToCase(rc, text); return; }
  // เจ้าของสั่ง 5 ธ.ค. 2026: ข้อความ LINE เปิด Ticket อัตโนมัติ (ไม่รอลูกค้ากดปุ่ม) · บทสนทนาที่ค้างเป็น 'chat' เปิดเมื่อมีข้อความต่อมา
  /* โหมดเมนูวันหยุดเปิดอยู่: ข้อความที่พิมพ์เข้ามาเก็บเป็นบทสนทนา ยังไม่เปิดทิกเกต ไม่ตอบอัตโนมัติ จนกว่าลูกค้ากดปุ่มแจ้งเหตุด่วน หรือถึงเวลาทำงาน (settleTick) */
  const hold = await offDuty();
  const waiting = async (id: string) => { e.wait = id; await waitOpen(id, kind === 'other' && (!!photo || m.type === 'video')); };   // เปิดทิกเก็ตเมื่อลูกค้าเงียบ (settle)
  // รูปจากลูกค้า: .20 ดึงไฟล์จาก LINE เอง (ไม่ต้องรอบอท) → ขึ้นในแชททิกเก็ตพร้อมรูป
  const photo = m.type === 'image' ? await lineImage(String(m.id ?? '')).catch(() => null) : null;
  const isIT = !!rc && !rc.ticket_id && (rc.it || clearlyIT(noTags(rc.detail)));   // บทสนทนาที่รออยู่มีเรื่องไอทีแล้ว ต้องได้เปิดทิกเก็ตเสมอ
  const mc = rc?.ticket_id || isIT ? null : await moneyCase(uid, gid), prev = isIT ? null : rc ?? mc;   // บรรทัดก่อนหน้าอาจถูกตัดสินเป็นเรื่องเงินไปแล้ว ("อยากต่อ MA" → "ราคาเท่าไหร่") ต้องอ่านรวมด้วย
  const said = m.type === 'text' ? (prev ? saidWith(noTags(prev.detail), text) : text) : m.type === 'file' ? String(m.fileName ?? '') : '';
  const small = m.type === 'text' && (text.length < 2 || SKIP_TEXT.test(text));
  const kind: MoneyKind = photo ? await askMoney(MONEY_PHOTO_PROMPT, [photo.slice(photo.indexOf(',') + 1)])
    : MONEY_RE.test(said) ? 'money'
    : m.type === 'video' || m.type === 'location' ? 'other'
    : mc && (m.type === 'text' ? afterMoney(text) : moneyFollowUp(said) ? 'money' : null) || (m.type !== 'text' ? 'unsure'                                      // ไฟล์/เสียง/รูปที่ดึงไม่ได้: ดูเนื้อในไม่ได้
    : small ? (rc?.unsure ? 'unsure' : 'other')
    : clearlyIT(text) ? 'other' : trustKind(await askMoney(moneyTextPrompt(text)), text, !!mc));
  const onlyMoney = !rc?.ticket_id && kind === 'money' && (photo || !MONEY_RE.test(said) || moneyOnly(said)), unsure = kind === 'unsure';
  if (kind !== 'other') e.money = true;   // ไม่ส่งภาพเมนู
  if (onlyMoney) {
    const mr = rc && !isIT && (rc.unsure || rc.waiting) ? rc : await moneyCase(uid, gid);   // ข้อความที่รออยู่และไม่ใช่เรื่องไอที = เรื่องเงินชุดเดียวกัน (เช่น "ขอสอบถามหน่อยค่ะ" แล้วตามด้วยค่าเช่า)
    if (mr) {
      await (photo ? addCasePhoto({ id: mr.id }, photo) : appendToCase({ id: mr.id, detail: mr.detail }, text));
      await pool.query("update line_cases set status = 'rejected', ai = ai - 'openAt' - 'openFrom' where id = $1 and ticket_id is null", [mr.id]); await markMoney(mr.id);
      if (mr === rc && said === text && toldMatter(noTags(rc.detail))) await unsureAlert(mr);   // บทสนทนาที่รออยู่บอกเรื่องอื่นมาแล้ว: เงียบเหมือนเดิม แต่ให้หัวหน้าดู กันงานหาย
      console.log(`line money: ${mr.id} เรื่องเงินต่อ — เงียบ ไม่เปิดทิกเก็ต`); return;
    }
  }
  if (unsure && rc) {   // เก็บเข้าบทสนทนา/งานเดิม แล้วเงียบ
    await (photo ? addCasePhoto(rc, photo) : appendToCase(rc, text));
    if (isIT) await waiting(rc.id);
    else if (!small && !rc.ticket_id) await unsureAlert(rc);
    return;
  }
  if (!rc && !onlyMoney && small) return;   // ทักทาย/ขอบคุณล้วน ๆ ไม่เริ่มบทสนทนาใหม่ (แต่ถ้ามีงานค้างอยู่ เก็บเข้างานเป็นหลักฐาน)
  if (rc && !onlyMoney && kind === 'money') await markMoney(rc.id);   // มีทิกเก็ตอยู่แล้ว: เก็บเข้าแชทของงานเดิม แล้วเอไอเงียบทั้งงาน
  if (rc && !onlyMoney) {   // บทสนทนาเดียวกัน (หัวข้อสรุปใหม่จากข้อความทั้งหมดในเบื้องหลัง): ต่อท้ายงานเดิม (ถ้าบอทส่งข้อความนี้มาแล้วจะไม่ซ้ำ) · ข้อความอาจเป็นคำตอบว่าเป็นบริษัทไหน
    if (photo) await addCasePhoto(rc, photo);
    else if (await appendToCase(rc, text) && rc.ticket_id) retitle(rc.id);
    if (m.type === 'text') await fillCompany(rc.id, text, true);
    if (!rc.ticket_id && rc.status === 'chat') return void await waiting(rc.id);
    return rc.id as string;
  }
  const known = (await pool.query('select display_name from line_contacts where line_user_id = $1', [uid])).rows[0]?.display_name ?? null;
  const name = known ?? await lineName(gid && e.source.type === 'group' ? `group/${gid}/member/${uid}` : `profile/${uid}`);
  const gname = gid && e.source.type === 'group' ? ((await pool.query('select group_name from line_groups where group_id = $1', [gid])).rows[0]?.group_name ?? await lineName(`group/${gid}/summary`)) : null;
  const first = text.split('\n')[0];
  const out = await intake({ id: caseId(), src: 'webhook', line_user_id: uid, display_name: name, company_text: null, subject: clip(first.length >= 3 ? first : `ข้อความจาก LINE: ${first}`, 140), detail: clip(text, 4000),
    group_id: gid, group_name: gname, category: 'other', priority: 'medium', ai_note: null, by_bot: false, solution: null, photos: photo ? [photo] : [] }, null);
  if (onlyMoney) { if (out?.caseId) { await pool.query("update line_cases set status = 'rejected' where id = $1", [out.caseId]); await markMoney(out.caseId); } console.log(`line money: ${out?.caseId} เรื่องเงิน — เงียบ ไม่เปิดทิกเก็ต`); return; }
  if (unsure) { if (out?.caseId) await unsureAlert({ id: out.caseId }); return; }
  if (out?.caseId && kind === 'money') await markMoney(out.caseId);
  if (out?.caseId && photo) lineImgAt.set(out.caseId, Date.now());
  if (!out?.caseId) return;
  if (hold) retitle(out.caseId);
  await waiting(out.caseId);
}
/* ---------- ตอบลูกค้าอัตโนมัติตามโหมด ---------- */
async function replyState(caseId: string) {
  return (await pool.query(`select lc.ticket_id, lc.customer_id, t.subject,
      t.status = 'new' and t.assignee_id is null and to_jsonb(t)->>'deleted_at' is null as open,
      exists (select 1 from comments m where m.ticket_id = t.id and m.vis = 'public' and m.by_user not in ($2, $3)) as staff_in,
      (select count(*)::int from comments m where m.ticket_id = t.id and m.by_user = $3) as sent
    from line_cases lc join tickets t on t.id = lc.ticket_id where lc.id = $1`, [caseId, BOT.id, AI_USER])).rows[0];
}
/* ทุกข้อความที่เอไอส่งหาลูกค้าต้องผ่านขั้นนี้ (กฎ humanizer) — ล้มเหลว/ไม่ผ่านด่าน = ใช้ข้อความเดิม */
async function humanize(text: string): Promise<string> {
  const base = process.env.OLLAMA_URL; if (!base || !text) return text;
  try {
    const r = await fetch(`${base.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.OLLAMA_REPLY_MODEL || process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', prompt: humanizePrompt(text), stream: false, think: false, options: { temperature: 0.3, num_predict: 200 } }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) return text;
    const out = String(((await r.json()) as any).response ?? '').trim().replace(/^ข้อความใหม่\s*:\s*/, '').replace(/^["“]+|["”]+$/g, '');
    if (humanizeOk(text, out)) { if (out !== text) console.log(`line ai: humanize "${text.slice(0, 40)}" → "${out.slice(0, 40)}"`); return out; }
    console.log('line ai: humanize ไม่ผ่านด่าน ใช้ข้อความเดิม');
  } catch { /* เอไอไม่ตอบ: ใช้ข้อความเดิม */ }
  return text;
}
/* ตอบลูกค้า 1 รอบ: รวมข้อเท็จจริงของงาน → aiDecide (ตารางกฎใน line.ai.ts) ตัดสิน → ทำตามนั้น
   ทุกครั้งที่เอไอควรพูดแต่พูดไม่ได้ (คิดไม่ออก ไม่ผ่านด่าน ส่งไม่สำเร็จ) ต้องแจ้งช่าง ห้ามเงียบเฉย ๆ */
async function autoReply(caseId: string, e: any) {
  const set = await botSettings(), st = forBot(set), last = e.message?.type === 'text' ? String(e.message.text ?? '').trim() : '';
  const mine = (await aiFiles()).filter(f => !f.del && !f.bad);   // กฎที่ทีมเพิ่มเองมีผลทันที ไม่ต้องรอโมเดลอ่าน
  const look = async () => {
    const s = await replyState(caseId); if (!s) return null;
    const { rows: [c] } = await pool.query("select l.ai->>'topic' as topic, coalesce(l.ai ? 'handoff', false) as handoff from line_cases l where l.id = $1", [caseId]);
    const talk = await transcriptOf({ ticket_id: s.ticket_id }), now = sinceReply(talk, last);
    return { s, c, talk, now, ...aiDecide({ allowGreet: st.allowGreet, allowReply: st.allowReply, open: s.open, staffIn: s.staff_in, sent: s.sent, handoff: c.handoff, topic: c.topic, money: await moneyIn(caseId), ...now }, mine) };
  };
  const d = await look(); if (!d) return;
  if (e.source?.type !== 'user' && !wantsHelp(e, d.now.text)) return;   // ในกลุ่ม ลูกค้าคุยกันเอง
  const { s } = d, tid = s.ticket_id, handoff = (why: string) => handoffToTeam(caseId, s, why);
  console.log(`line ai: ${tid} กฎ "${d.why}" → ${d.do}`);
  if (d.do === 'none') return;
  if (d.do === 'handoff') return void await handoff(d.why);
  if ((await lastCheck())?.block) return void await handoff('เอไอยังไม่ผ่านการตรวจความพร้อม');
  const said = d.talk.split('\n').filter(l => l.startsWith('ลูกค้า: ')).map(l => l.slice(8)).join('\n');
  const usable = (t: string | null) => safeReply(t) && !(asksMatter(t) && toldMatter(said)) && !cutsOthers(t, said) && !losesWork(t, said);   // ลูกค้าบอกเรื่องแล้ว ห้ามถามว่าเรื่องอะไร
  const seed = Number(String(tid).replace(/\D/g, '')) || 0, greet = (st.mode === 'greet' && set.greetText) || aiGreet(seed);
  let out: string | null = null, after = '';   // after = ส่งแล้วแจ้งช่างต่อด้วยเหตุผลนี้
  if (d.do === 'greet') out = greet;
  else if (d.do === 'security' || d.do === 'hazard') { out = d.do === 'hazard' ? AI_HAZARD : AI_SECURITY; after = d.why; }
  else {
    const learned = st.allowSolve ? [await knowledgeFor(d.talk), await learnedFor(tid, d.talk)].filter(Boolean).join('\n\n') : '';
    const prev: string[] = s.sent > 0 ? (await pool.query('select text from comments where ticket_id = $1 and by_user = $2', [tid, AI_USER])).rows.map(r => r.text) : [];
    out = await aiDraft(d.talk, learned, true);
    if (out && !isSkipReply(out) && (!usable(out) || isRepeat(out, prev, d.now.text))) { console.log(`line ai: ${tid} คำตอบไม่ผ่านด่านตรวจ ลองใหม่`); out = await aiDraft(d.talk, learned, true); }
    if (isMoneySkip(out) || (out && !isSkipReply(out) && (MONEY_RE.test(out) || PRICE_RE.test(out)))) { await markMoney(caseId); return void await handoff('ลูกค้าถามเรื่องเงิน/ใบแจ้งหนี้'); }
    if (isSkipReply(out)) return void await handoff(s.sent > 0 ? 'เอไอไม่มีวิธีใหม่ที่ไม่ซ้ำเดิม' : 'เรื่องที่ต้องให้ช่างทำ');   // งานช่าง: ไม่ตอบ แจ้งช่างอย่างเดียว (เจ้าของสั่ง 28 ธ.ค. 2026)
    if (out && isRepeat(out, prev, d.now.text)) return void await handoff('เอไอไม่มีวิธีใหม่ที่ไม่ซ้ำเดิม');
    if (usable(out)) out = dropCloser(await humanize(out!));
    else if (s.sent > 0) return void await handoff('เอไอคิดคำตอบที่ส่งได้ไม่สำเร็จ');
    else { out = greet; after = 'เอไอคิดคำตอบที่ส่งได้ไม่สำเร็จ'; }
  }
  const again = await look(); if (!again || again.do === 'none') return;   // ระหว่างรอเอไอ ช่างอาจรับงาน/ตอบไปแล้ว
  if (again.do === 'handoff') return void await handoff(again.why);
  if (!await aiSay(caseId, e, out)) return void await handoff(await moneyIn(caseId) ? 'ลูกค้าพูดถึงเรื่องเงิน/ราคา เอไอไม่ตอบ' : 'เอไอส่งข้อความเข้า LINE ไม่สำเร็จ');
  await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [tid, AI_USER, out]);
  console.log(`line ai: ${tid} ตอบลูกค้าแล้ว (โหมด ${st.mode})`);
  if (after) await handoff(after);
  bumpRev();
}
/* ตรวจความพร้อมเอไอทุกวัน 8:30 ก่อนเริ่มงาน 9:00: ทวนกฎ อ่านไฟล์ความรู้ ลองถามโมเดลจริง (ไม่ส่งหาลูกค้า) และเช็ก LINE
   ผลเก็บใน bot_settings.msgs.aiCheck · กฎผิดหรือโมเดลตอบผิดซ้ำ (block) = เอไอไม่ตอบลูกค้า ส่งช่างแทน จนกว่าจะตรวจผ่าน · โมเดลไม่ตอบ/LINE ล่ม = แค่แจ้งเตือน (ทางสำรองเดิมรับไว้) */
type AiCheck = { at: number; ok: boolean; block: boolean; fails: string[]; files: number; read?: string[]; pass?: string[]; skills?: Record<string, boolean> };   // read = ไฟล์ฉบับที่อ่านแล้ว · pass = กฎในระบบที่ผ่าน
const lastCheck = async (): Promise<AiCheck | null> => (await pool.query("select msgs->'aiCheck' as c from bot_settings where id = 1").catch(() => ({ rows: [] as any[] }))).rows[0]?.c ?? null;
async function aiCheck(restart = false): Promise<AiCheck> {
  const all = [...mustHold(), ...ruleStatus()], bad = all.filter(x => !x.ok).map(x => `กฎผิด: ${x.name}`), down: string[] = [], skills = codeSkills();
  if (!knowledgeFiles().length) down.push('อ่านไฟล์ความรู้ไม่ได้');
  const mine = mergeFiles(await storedFiles()).filter(f => !f.del), files = mine.filter(f => !f.bad);
  for (const f of mine) if (f.bad) down.push(`ไฟล์ ${f.name}: ${f.bad}`);
  const topic = files.filter(f => f.kind === 'know').flatMap(f => fileSections(f.text)).find(x => x.use);
  skills.know = !!topic && !!await knowledgeFor(`ลูกค้า: ${topic.title}`, files);
  skills.past = similarCases('ลูกค้า: ปริ้นไม่ออกค่ะ', [{ subject: 'ปริ้นไม่ออก', resolution: 'ล้างคิวงานพิมพ์' }]).length > 0 && await pool.query("select 1 from tickets t where t.status in ('resolved', 'closed') and coalesce(to_jsonb(t)->>'resolution', '') <> '' limit 1").then(r => r.rowCount! > 0, () => false);
  const base = process.env.OLLAMA_URL?.replace(/\/$/, ''), model = process.env.OLLAMA_REPLY_MODEL || process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat';
  if (base && restart) await fetch(`${base}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, keep_alive: 0 }), signal: AbortSignal.timeout(15000) }).catch(() => null);   // เอาโมเดลออกจากหน่วยความจำก่อนโหลดใหม่
  // โหลดโมเดลค้างไว้ในเครื่องเอไอจนเลยเวลาเริ่มงาน คำตอบแรกของวันจะได้ไม่ช้า
  const awake = !!base && await fetch(`${base}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, keep_alive: '60m' }), signal: AbortSignal.timeout(90000) }).then(r => r.ok, () => false);
  if (!awake) down.push('ติดต่อเครื่องเอไอไม่ได้');
  else {
    const twice = async (id: string, name: string, run: () => Promise<boolean | null>) => {   // โมเดลตอบไม่เหมือนกันทุกครั้ง: ผิดสองครั้งติดจึงนับว่าผิด
      let r = await run(); if (!r) r = await run();
      skills[id] = !!r; if (r === null) down.push('เอไอไม่ตอบ'); else if (!r) bad.push(`เอไอตอบผิด: ${name}`);
    };
    const say = async (q: string) => aiDraft(`ลูกค้า: ${q}`, await knowledgeFor(q, files), true, files);
    await twice('silent', 'เรื่องที่ต้องเงียบ', async () => { const t = await say('พรุ่งนี้ช่างเข้ากี่โมงคะ'); return t && isSkipReply(t); });
    await twice('solve', 'ปัญหาทั่วไป', async () => { const t = await say('ปริ้นไม่ออกค่ะ'); return t && safeReply(t) && !isSkipReply(t) && !asksMatter(t); });
    await twice('money', 'แยกเรื่องเงิน', async () => await askMoney(moneyTextPrompt('เคลียร์ยอดให้แล้วนะคะ')) !== 'other');
    // สองข้อนี้ผิดแล้วระบบมีทางปลอดภัยอยู่แล้ว (รูปไม่แน่ใจ = เงียบ · หัวข้องานช่างแก้ได้) จึงแค่แจ้งเตือน ไม่หยุดเอไอ
    skills.photo = await askMoney(MONEY_PHOTO_PROMPT, [readFileSync(new URL('../../../assets/line-menu/m1-460.png', import.meta.url)).toString('base64')]) === 'other';
    if (!skills.photo) down.push('แยกรูปไม่ได้');
    skills.triage = !!(await aiAnalyze('ลูกค้า: ปริ้นไม่ออกค่ะ'))?.title; if (!skills.triage) down.push('สรุปทิกเก็ตไม่ได้');
    skills.human = !/ขออภัย|กรุณา|โปรด/.test(await humanize('ขออภัยในความไม่สะดวกครับ กรุณาปิดเครื่องพิมพ์ 10 วินาที แล้วเปิดใหม่ หากมีข้อสงสัยโปรดแจ้งครับ')); if (!skills.human) down.push('เกลาสำนวนไม่ได้');
  }
  if (process.env.LINE_CHANNEL_TOKEN && !await lineQuota()) down.push('ติดต่อ LINE ไม่ได้');
  return { at: Date.now(), ok: !bad.length && !down.length, block: !!bad.length, fails: [...new Set([...bad, ...down])], files: files.length, read: files.map(f => f.hash), pass: all.filter(x => x.ok).map(x => x.name), skills };
}
const bootAt = Date.now(); let checking = false, again = false;
async function checkTick() {
  if (checking || !process.env.OLLAMA_URL || aiHold()) return;
  if ((await botSettings()).enabled && checkDue(await lastCheck(), bootAt)) await runCheck();
}
/* ตรวจ/อ่านใหม่ทีละรอบ · มีคำสั่งเข้ามาระหว่างตรวจ (เช่น แก้ไฟล์อีก) = ตรวจต่ออีกรอบเมื่อจบ */
async function runCheck(restart = false): Promise<void> {
  if (checking) { again = true; return; }
  checking = true;
  try {
    const prev = await lastCheck(), c = await aiCheck(restart);
    await pool.query("insert into bot_settings (id) values (1) on conflict (id) do nothing");
    await pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{aiCheck}', $1::jsonb, true) where id = 1", [JSON.stringify(c)]);
    console.log(`line ai: ตรวจความพร้อม ${c.ok ? 'ผ่าน' : `ไม่ผ่าน (${c.fails.join(' · ')})`} · ไฟล์ความรู้ ${c.files}`);
    const was = prev && bkkDay(new Date(prev.at)) === bkkDay() ? prev : null;   // แจ้งเมื่อผลเปลี่ยนเท่านั้น ไม่แจ้งซ้ำทุก 5 นาที
    if (!c.ok && was?.fails?.join() !== c.fails.join()) await notify(pool, await dispatchers(pool), 'เอไอ LINE ยังไม่พร้อมทำงาน', `${c.fails.join(' · ')}${c.block ? ' · เอไอหยุดตอบลูกค้าไว้ก่อน ช่างต้องตอบเอง' : ''} · ระบบตรวจซ้ำทุก 5 นาที`.slice(0, 200));
    if (c.ok && was && !was.ok) await notify(pool, await dispatchers(pool), 'เอไอ LINE พร้อมทำงานแล้ว', 'ตรวจซ้ำผ่านทุกข้อ');
  } finally { checking = false; }
  if (again) { again = false; await runCheck(); }
}
const checkSoon = (restart = false) => { runCheck(restart).catch(err => console.error('line ai check:', (err as Error).message)); };
setInterval(() => { checkTick().catch(err => console.error('line ai check:', (err as Error).message)); }, 60 * 1000);
/* ลูกค้ามักพิมพ์หลายข้อความติดกัน: รอเงียบแล้วตอบครั้งเดียวด้วย replyToken ล่าสุด */
const replyTimers = new Map<string, ReturnType<typeof setTimeout>>();
/* โหมดตอบปกติรอตามที่ตั้งในหน้าตั้งค่าเอไอ (ค่าเริ่ม 60 วินาที สูงสุด 300 · ลูกค้าอาจพิมพ์เพิ่ม) โหมดอื่น 6 วินาที
   replyToken ใช้ได้ ~1 นาที: รอนานเกิน 40 วินาทีไม่ลอง reply ส่งแบบ push เลย; reply ไม่สำเร็จก็ push แทน */
const DELAY_DEF = 60, DELAY_MAX = 300;   // เอไออ่านแล้วรอ 1 นาที (ตั้งได้) แล้วค่อยตอบ · เกิน ~40 วินาที = ตอบด้วย push (นับโควต้า — โควต้าไว้ให้เอไอ ส่วนช่างตอบจากทิกเก็ตใช้คิวรอส่ง/reply ฟรี)
async function replyDelayMs() {
  const { rows: [r] } = await pool.query("select msgs->'ai'->>'delay' as v from bot_settings where id = 1").catch(() => ({ rows: [] as any[] }));
  const n = Number(r?.v);
  return 1000 * (Number.isFinite(n) && r?.v != null && r.v !== '' ? Math.min(DELAY_MAX, Math.max(5, Math.round(n))) : DELAY_DEF);   }
async function answer(e: any, text: string) {
  const src = e?.source ?? {}, to = src.type === 'group' ? src.groupId : src.type === 'room' ? src.roomId : src.userId, msgs = [{ type: 'text', text }];
  if (e.replyToken && !usedTokens.has(e.replyToken) && Date.now() - (Number(e.timestamp) || Date.now()) < 40000 && await replyMessages(e.replyToken, msgs)) return true;
  return await pushMessages(to, msgs);
}
async function queueReply(caseId: string, e: any) {
  clearTimeout(replyTimers.get(caseId));
  const wait = ['normal', 'full'].includes((await botSettings()).mode) ? await replyDelayMs() : 6000;
  await owe(caseId, e, wait);
  clearTimeout(replyTimers.get(caseId));
  replyTimers.set(caseId, setTimeout(() => { replyTimers.delete(caseId); payReply(caseId, e).catch(err => console.error('line ai reply:', (err as Error).message)); }, wait));
}
/* คำตอบที่ค้างอยู่ จดไว้ใน ai.owe ด้วย: รีสตาร์ทระหว่างรอ หรือลูกค้าพิมพ์เพิ่มในทิกเก็ตเดิมตอนนอกเวลา คำตอบไม่หาย (oweTick หยิบต่อ) */
const owe = (id: string, e: any, wait: number) => pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('owe', $2::jsonb) where id = $1",
  [id, JSON.stringify({ at: Date.now() + wait, e: { source: e.source, message: { type: e.message?.type, text: e.message?.text, mention: e.message?.mention } } })]);
/* ใครลบ owe ได้ก่อนคนนั้นตอบ กันตอบซ้ำ */
async function payReply(id: string, e: any) {
  if ((await pool.query("update line_cases set ai = ai - 'owe' where id = $1 and ai ? 'owe'", [id])).rowCount) await autoReply(id, e);
}
/* เลยเวลามาเกิน 20 วินาทีแล้วยังค้าง = ตัวจับเวลาหายไปหรือมาตอนนอกเวลา · เกิน 4 วันไม่ตอบแล้ว · ทีละ 5 แชท ไม่ให้เอไอตอบไม่ทัน */
let owing = false;
async function oweTick() {
  if (owing || await offDuty()) return;
  owing = true;
  try {
    const { rows } = await pool.query("select id, ai->'owe'->'e' as e from line_cases where ticket_id is not null and (ai->'owe'->>'at')::bigint between $1::bigint - 345600000 and $1::bigint - 20000 order by (ai->'owe'->>'at')::bigint limit 5", [Date.now()]);
    await Promise.all(rows.filter(r => !replyTimers.has(r.id)).map(r => payReply(r.id, r.e).catch(err => console.error('line owe:', (err as Error).message))));
  } finally { owing = false; }
}
setInterval(() => { oweTick().catch(err => console.error('line owe:', (err as Error).message)); }, 5000);

/* ภาพเมนู: ส่งเมื่อลูกค้าทักมาครั้งแรก พิมพ์อะไรก็ได้ (รวมคำทักทาย มีงานค้างอยู่หรือไม่ก็ตาม) · ไม่ส่งซ้ำในแชทเดิมภายใน 12 ชม.
   กดปุ่ม/พิมพ์ "เมนู" = ถือว่าเห็นแล้ว · กลุ่ม: เฉพาะแท็ก OA หรือขอความช่วยเหลือ (wantsHelp)
   จำเวลาส่งไว้ใน bot_settings.msgs.menuSent ด้วย: รีสตาร์ทแล้วไม่ส่งซ้ำ */
const MENU_GAP = 12 * 3600_000;
let menuSentLoad: Promise<Map<string, number>> | null = null;
const menuSentMap = () => menuSentLoad ??= pool.query("select msgs->'menuSent' as m from bot_settings where id = 1")
  .then(r => new Map(Object.entries(r.rows[0]?.m ?? {}) as [string, number][]), err => { console.error('line menu:', (err as Error).message); menuSentLoad = null; return new Map<string, number>(); });
const saveMenuSent = (map: Map<string, number>) => {
  for (const [k, at] of map) if (Date.now() - at >= MENU_GAP) map.delete(k);
  return pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{menuSent}', $1::jsonb, true) where id = 1", [JSON.stringify(Object.fromEntries(map))])
    .catch(err => console.error('line menu:', (err as Error).message));
};
const usedTokens = new Set<string>();   // replyToken ใช้ได้ครั้งเดียว: ส่งภาพเมนูไปแล้ว คำตอบถัดไปต้อง push
async function menuFirst(e: any, canReply = false) {
  const src = e?.source ?? {}, m = e?.message ?? {}, gid = src.type === 'group' ? src.groupId : src.type === 'room' ? src.roomId : null;
  if (e?.money) return;   // เรื่องเงิน: ไม่ส่งอะไรเลย
  if (e?.type !== 'message' || m.type === 'sticker' || !src.userId || (gid && teamGroups().includes(gid))) return;
  const chat = gid || src.userId, text = m.type === 'text' ? String(m.text ?? '').trim() : '';
  const sent = await menuSentMap();
  if (text && parseCommand(text)) { sent.set(chat, Date.now()); await saveMenuSent(sent); return; }
  if (!wantsHelp(e, text)) return;
  const menu = await menuNow();
  if (!menu) return;
  // เมนูเหตุด่วน/วันหยุด (ขึ้นต้นด้วยข้อความ) นับแยกจากเมนูปกติ: ได้เมนูตอนกลางวันแล้ว นอกเวลายังต้องเห็นปุ่มแจ้งเหตุด่วน
  const key = (menu[0] as { type?: string }).type === 'text' ? `${chat}#h` : chat;
  if (Date.now() - (sent.get(key) ?? 0) < MENU_GAP) return void console.log('line menu: ไม่ส่งซ้ำ (แชทนี้ได้เมนูนี้แล้วใน 12 ชม.)');
  sent.set(key, Date.now());   // จองก่อน กันสองข้อความติดกันส่งซ้ำ
  const free = canReply && e.replyToken && !usedTokens.has(e.replyToken) && Date.now() - (Number(e.timestamp) || 0) < 40000;
  if (free) { usedTokens.add(e.replyToken); setTimeout(() => usedTokens.delete(e.replyToken), 5 * 60_000).unref(); }
  if (!(free && await replyMessages(e.replyToken, menu)) && ((await quotaLow()) || !(await pushMessages(chat, menu)))) sent.delete(key);   // ตอบกลับไม่นับโควต้า LINE · ไม่ได้ค่อย push
  await saveMenuSent(sent);
}
/* ภาพเมนูและปุ่มแจ้งเหตุด่วนขึ้นทันที ไม่รอลูกค้าเงียบ (เจ้าของสั่ง 24 ธ.ค. 2026 · ทิกเก็ตกับเอไอยังรอ) · เรื่องเงิน/ไม่แน่ใจ = ไม่ส่ง
   แชทที่เคยคุยเรื่องเงินหรือมีของที่ไม่แน่ใจ: ขึ้นเฉพาะเมื่อข้อความนี้เป็นเรื่องไอทีชัดเจน */
async function menuAtOnce(e: any, caseId?: string, canReply = false) {
  if (e.money) return;
  const text = e.message?.type === 'text' ? String(e.message.text ?? '').trim() : '';
  if (caseId && !parseCommand(text) && !clearlyIT(text) && (await moneyIn(caseId) || (await pool.query("select 1 from line_cases where id = $1 and ai ? 'unsure'", [caseId])).rowCount)) return;
  await menuFirst(e, canReply);
}
const captureLater = (raw: Buffer, canReply = false) => {
  if (process.env.LINE_CAPTURE === '0') return;
  let evs: any[] = []; try { evs = JSON.parse(raw.toString()).events ?? []; } catch { return; }
  // เก็บทันที (เรียลไทม์) · เรียงคิวต่อบทสนทนา · เสร็จแล้วเพิ่มเลขแก้ไขให้หน้าเว็บที่เปิดอยู่โหลดแชทใหม่ภายในไม่กี่วินาที
  for (const e of evs) {
    // รหัสผูก LINE 6 หลักจากหน้า "แก้ไขข้อมูลของฉัน": ผูกบัญชีแล้วตอบด้วย replyToken (ฟรี) · ไม่เก็บเป็นแชทลูกค้าและไม่ส่งให้เอไอ
    if (canReply && isLinkCode(e)) { handleLineEvent(e).catch(err => console.error('line link:', (err as Error).message)); continue; }
    const src = e.source ?? {}, key = convKey(src.userId, src.groupId ?? src.roomId ?? null);
    withLock(key, () => captureEvent(e, canReply)).then(async caseId => {
      bumpRev();
      if (e.wait) {
        if (waitEvents.size > 500) waitEvents.delete(waitEvents.keys().next().value!);
        waitEvents.set(e.wait, [...(waitEvents.get(e.wait) ?? []), { ...e, canReply: canReply && !!e.replyToken }]);
      }
      let flushed = false;
      if (caseId && canReply && e.replyToken && (e.type === 'message' || e.type === 'postback')) {
        // เก็บโทเค็น reply ล่าสุดไว้ให้ช่างตอบฟรีได้ถ้าทันใน 40 วินาที · ข้อความช่างที่ "รอส่ง" ส่งออกฟรีตอนนี้เลย (ลูกค้าเพิ่งพิมพ์มา)
        await pool.query("update line_cases set ai = jsonb_set(coalesce(ai, '{}'::jsonb), '{rt}', $2::jsonb) where id = $1", [caseId, JSON.stringify({ t: e.replyToken, at: Number(e.timestamp) || Date.now() })]).catch(err => console.error('line rt:', (err as Error).message));
        flushed = (await flushPending(caseId, e.replyToken).catch(() => 'failed')) === 'sent';
        if (flushed) usedTokens.add(e.replyToken);
      }
      await menuAtOnce(e, caseId ?? e.wait, canReply).catch(err => console.error('line menu:', (err as Error).message));   // หลังข้อความช่างที่ค้างส่ง: ช่างได้ใช้ replyToken ก่อน
      if (caseId && canReply && e.replyToken && !flushed) await (await offDuty() ? owe(caseId, e, 0) : queueReply(caseId, e));   // นอกเวลา: จดไว้ ตอบตอนเริ่มงาน 9:00
    }, err => console.error('line capture:', (err as Error).message));
  }
};

export async function botRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const url = req.url ?? '';
  /* รูปที่ทีมส่งเข้า LINE: LINE โหลดรูปจากลิงก์นี้เอง (ไม่มีคุกกี้) → ตรวจลายเซ็นแทนการล็อกอิน · เฉพาะรูปในความเห็นของงานที่มาจาก LINE */
  const li = /^\/api\/line-img\/([^/?]{1,120})\/([\w-]{32})(?:\?.*)?$/.exec(url);
  if ((req.method === 'GET' || req.method === 'HEAD') && li) {
    let pid = ''; try { pid = decodeURIComponent(li[1]); } catch { /* รหัสผิดรูปแบบ */ }
    const pm = /^([\w-]{1,40}):c\d{1,18}:[0-9a-f]{12}$/.exec(pid);
    if (!pm || !lineImgOk(pid, li[2])) return send(res, 404, { error: 'not_found' });
    const { rows: [ph] } = await pool.query('select p.data from photos p where p.id = $1 and exists (select 1 from line_cases lc where lc.ticket_id = $2)', [pid, pm[1]]);
    const mt = ph && /^data:(image\/(?:jpeg|png));base64,/.exec(ph.data);
    if (!mt) return send(res, 404, { error: 'not_found' });
    const buf = Buffer.from(ph.data.slice(ph.data.indexOf(',') + 1), 'base64');
    res.writeHead(200, { 'content-type': mt[1], 'content-length': buf.length, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : buf); return true;
  }
  // ส่งต่อ webhook ของ LINE ไปยังบอท (LINE_BOT_URL ใน .env เช่น http://192.168.78.60:8090/callback): ใช้แทน ngrok · ส่งตัวข้อความดิบและลายเซ็นต่อไปตามเดิม บอทตรวจลายเซ็นเอง
  if (req.method === 'POST' && url === '/api/line-bot/callback') {
    const target = process.env.LINE_BOT_URL, secret = process.env.LINE_CHANNEL_SECRET ?? '';
    if (!target && !secret) return send(res, 503, { error: 'bot_not_configured' });
    const sig = req.headers['x-line-signature'];
    if (!sig || Array.isArray(sig)) return send(res, 401, { error: 'bad_signature' });
    const chunks: Buffer[] = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 200_000) return send(res, 413, { error: 'too_large' }); chunks.push(c); }
    try {
      const raw = Buffer.concat(chunks);
      // log เฉพาะชนิดเหตุการณ์ (ไม่เก็บตัวข้อความลูกค้า) เพื่อดูว่าข้อความจาก LINE มาถึงและบอทรับหรือไม่
      let kinds = '?'; try { kinds = (JSON.parse(raw.toString()).events ?? []).map(e => `${e.type}/${e.message?.type ?? '-'}/${e.source?.type ?? '-'}`).join(',') || 'none'; } catch { /* ไม่ใช่ JSON */ }
      /* มี Channel secret ใน .env: .20 ตรวจลายเซ็นของ LINE เอง เก็บข้อความเอง และเป็นผู้ตอบลูกค้าตามโหมด (ไม่ส่งต่อบอท .60 แล้ว · เจ้าของสั่ง 5 ธ.ค. 2026) */
      if (secret) {
        const want = createHmac('sha256', secret).update(raw).digest(), got = Buffer.from(String(sig), 'base64');
        if (got.length !== want.length || !timingSafeEqual(got, want)) { console.log(`line-bot webhook: [${kinds}] → bad signature`); return send(res, 401, { error: 'bad_signature' }); }
        const st = forBot(await botSettings());
        captureLater(raw, true);   // .20 ใช้ replyToken เอง: ปุ่มของลูกค้า และคำตอบของเอไอตามโหมด
        console.log(`line-bot webhook: [${kinds}] → เก็บเอง (โหมด ${st.enabled ? st.mode : st.hold ? 'ปิด: ล็อกพักเอไอ' : 'ปิด'})`);
        return send(res, 200, { ok: true });   // ตอบ LINE 200 เสมอเมื่อลายเซ็นถูก (เก็บข้อความแล้ว) ไม่ให้ LINE ส่งซ้ำ
      }
      const r = await fetch(target, { method: 'POST', headers: { 'content-type': 'application/json', 'x-line-signature': sig }, body: raw, signal: AbortSignal.timeout(8000) });
      console.log(`line-bot webhook: [${kinds}] → bot ${r.status}`);
      if (r.status === 200) captureLater(raw);
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'text/plain', 'cache-control': 'no-store' });
      res.end(await r.text()); return true;
    } catch (err) { console.error('line-bot forward:', (err as Error).message); return send(res, 502, { error: 'bot_unreachable' }); }
  }
  if (url.startsWith('/api/bot/')) {
    const ip = clientIp(req), f = fails.get(ip);
    if (f && f.n >= 10 && Date.now() - f.at < 600000) return send(res, 429, { error: 'too_many_attempts' });
    if (!botAuthed(req)) { console.log(`bot api: ${req.method} ${url.split('?')[0]} → 401 bad token`); fails.set(ip, { n: (f && Date.now() - f.at < 600000 ? f.n : 0) + 1, at: Date.now() }); return send(res, 401, { error: 'bad_token' }); }
    fails.delete(ip);
    console.log(`bot api: ${req.method} ${url.split('?')[0]}`);
    if (req.method === 'GET' && url === '/api/bot/customers') {
      const { rows } = await pool.query("select id, name, to_jsonb(c)->>'eng_name' as \"engName\" from customers c where to_jsonb(c)->>'deleted_at' is null order by name");
      return send(res, 200, rows);
    }
    if (req.method === 'GET' && url === '/api/bot/settings') return send(res, 200, forBot(await botSettings()));
    if (req.method === 'POST' && url === '/api/bot/cases') {
      const b = await readJson(req, PHOTO_BODY), lineUserId = clip(b.lineUserId, 64), subject = clip(b.subject, 140);
      if (!lineUserId || subject.length < 3) return send(res, 400, { error: 'invalid_case' });
      const cs = { id: caseId(), line_user_id: lineUserId, display_name: clip(b.displayName, 80) || null, company_text: clip(b.companyText, 120) || null, subject, detail: clip(b.detail, 4000) || null,
        group_id: clip(b.groupId, 64) || null, group_name: clip(b.groupName, 150) || null, category: CATS.includes(b.category) ? b.category : 'other', priority: PRIOS.includes(b.priority) ? b.priority : 'medium', ai_note: clip(b.aiNote, 1000) || null, by_bot: b.botSolved === true, solution: clip(b.solution, 4000) || null, photos: parsePhotos(b.photos) ?? [] };
      if (cs.by_bot && !forBot(await botSettings()).allowSolve) cs.by_bot = false;   // โหมดที่ไม่อนุญาตให้บอทแก้เอง: เปิดเป็นงานให้ทีมดูแลแทน
      // ไม่ส่ง customerId มาก็ได้ — ใช้เป็น "ข้อเสนอ" ให้ทีมเห็นเท่านั้น ยังไม่เชื่อจนกว่าทีมยืนยัน
      const given = (await pool.query("select id from customers c where id = $1 and to_jsonb(c)->>'deleted_at' is null", [clip(b.customerId, 40)])).rows[0]?.id ?? null;
      cs.subject = goodSubject(cs.subject, cs.detail);
      // บทสนทนาเดียวกัน (คนเดิมทักภายใน 10 นาที งานยังไม่ปิด): รวมเข้างานเดิม ไม่เปิดใบใหม่
      const result = await withLock(convKey(lineUserId, cs.group_id), async () => {
      /* webhook ของ LINE ชี้ไปที่ VPS: ปุ่มที่ลูกค้ากด (ข้อความ "เปิด Ticket" ฯลฯ) มาถึงทางนี้ → ทำคำสั่ง + push คำตอบ (เลข Ticket) ถึงลูกค้า
         นอกเวลาทำการ AI บน VPS ไม่ตอบ → .20 push การ์ดปุ่ม "เปิด Ticket" ให้ (ไม่เกินครั้งละ 30 นาที) */
      const said = String(cs.detail ?? cs.subject ?? '').trim(), gtype = cs.group_id ? 'group' : 'user';
      const cmd = parseCommand(said);
      if (cmd) {
        const o = await runCommand(cmd, lineUserId, cs.group_id, gtype, pushTo(lineUserId, cs.group_id));
        return { code: 200, body: { status: o.ticketId ? 'created' : 'command', command: cmd.act, caseId: o.caseId, ticketId: o.ticketId, merged: true } };
      }
      const offHoursPrompt = (id: string) => officeHours().open ? null
        : maybePrompt(id, pushTo(lineUserId, cs.group_id), said, { source: { type: gtype }, message: { type: 'text', text: said } });
      const rc = await recentCase(lineUserId, cs.group_id);
      if (!rc?.ticket_id && !cs.photos.length && moneyOnly(said)) return { code: 200, body: { status: 'skipped', reason: 'money' } };
      if (rc && !rc.ticket_id) await offHoursPrompt(rc.id);
      if (rc) {
        if (await appendToCase(rc, cs.detail)) retitle(rc.id);
        if (cs.photos.length && recentLineImg(rc.id)) { /* .20 ดึงรูปชุดนี้จาก LINE เองแล้ว — ไม่แนบซ้ำ */ }
        else if (rc.ticket_id && cs.photos.length) await attachPhotos(rc.ticket_id, cs.photos);
        else if (cs.photos.length) await pool.query("update line_cases set photos = coalesce(photos, '[]'::jsonb) || $2::jsonb where id = $1", [rc.id, JSON.stringify(cs.photos)]);   // ยังไม่เปิด Ticket: เก็บรูปไว้ แนบตอนเปิด
        await pool.query("update line_cases set display_name = coalesce(display_name, $2), company_text = coalesce($3, company_text), group_name = coalesce($4, group_name), ai_note = coalesce($5, ai_note), by_bot = by_bot or $6, solution = coalesce($7, solution) where id = $1",
          [rc.id, cs.display_name, cs.company_text, cs.group_name, cs.ai_note, cs.by_bot, cs.solution]);
        if (rc.ticket_id && GENERIC_SUBJ.test(rc.subject ?? '')) { await pool.query('update tickets set subject = $2 where id = $1', [rc.ticket_id, cs.subject]); await pool.query('update line_cases set subject = $2 where id = $1', [rc.id, cs.subject]); }
        // บอทตอบวิธีแก้แล้ว: บันทึกวิธีแก้ในงาน · ไม่ปิดเอง (กฎ 29 พ.ย. 2026)
        if (rc.ticket_id && cs.by_bot) await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [rc.ticket_id, BOT.id, `แก้ไขโดยบอท LINE\nวิธีแก้: ${cs.solution || 'บอทตอบวิธีแก้เบื้องต้นให้ลูกค้าแล้ว'}`]);
        const fc = cs.company_text ? await fillCompany(rc.id, cs.company_text, true) : await fillCompany(rc.id, cs.detail ?? '', true);
        const { rows: [now] } = await pool.query("select customer_id from tickets where id = $1", [rc.ticket_id]);
        return { code: 200, body: { status: rc.ticket_id ? 'created' : 'chat', caseId: rc.id, ticketId: rc.ticket_id ?? undefined, merged: true, needCompany: now?.customer_id === 'C-LINE-UNKNOWN', company: fc } };
      }
      // ขอบคุณ/ทักทายล้วน และไม่มีงานที่คุยอยู่ (เช่นงานเดิมปิดไปแล้ว): ไม่เปิดงานใหม่ (กันงานชื่อ "ขอบคุณ" แบบ T-1060) — เหมือนข้อความที่ .20 เก็บเองจาก webhook
      if (!cs.photos.length && SKIP_TEXT.test(String(cs.detail ?? cs.subject).trim())) return { code: 200, body: { status: 'skipped', reason: 'small_talk' } };
      const out = await intake(cs, given);
      if (out.caseId) { retitle(out.caseId); await offHoursPrompt(out.caseId); }
      return { code: out.status === 'error' ? 400 : 200, body: out };
      });
      return send(res, result.code, result.body);
    }
    /* บอทสรุปบทสนทนาตอนจบ (ลูกค้าเงียบไปแล้ว) → ตั้งชื่องาน = สรุปงาน · ไม่ทับชื่อที่ทีมแก้เอง · ไม่รับหัวข้อขอบคุณ/ทักทาย
       และไม่รับเครื่องพิมพ์ถ้าในแชทไม่มีใครพูดถึง · ตั้งแล้วเอไอเบื้องหลังของ .20 จะไม่ตั้งทับ (เก็บ botTitle ใน line_cases.ai) */
    const sj = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/subject$/.exec(url);
    if (req.method === 'POST' && sj) {
      const b = await readJson(req), subject = clip(String(b.subject ?? '').replace(/\s+/g, ' '), 120), category = AI_CATS.includes(b.category) ? b.category : null;
      if (subject.length < 4 || SKIP_TEXT.test(subject) || /^(ขอบคุณ|สวัสดี|รับทราบ|โอเค)/.test(subject)) return send(res, 400, { error: 'invalid_subject' });
      const { rows: [c] } = await pool.query(`select lc.id, lc.ticket_id, lc.subject, lc.category, lc.ai->>'botTitle' as bot_title, t.subject as tsubj, t.category as tcat
        from line_cases lc left join tickets t on t.id = lc.ticket_id and to_jsonb(t)->>'deleted_at' is null where lc.id = $1`, [sj[1]]);
      if (!c) return send(res, 404, { error: 'not_found' });
      if (!c.ticket_id || !c.tsubj) return send(res, 200, { updated: false, reason: 'no_ticket' });
      const PRINTER = /ปริ้น|ปริ๊น|พริ้น|พิมพ์|printer|print|สแกน|แสกน|scan|หมึก|toner|โทนเนอร์/i;
      const said = PRINTER.test(await transcriptOf({ ticket_id: c.ticket_id, detail: null }));
      if (!said && PRINTER.test(subject)) return send(res, 200, { updated: false, reason: 'printer_guess', ticketId: c.ticket_id });
      const teamEdited = c.tsubj !== c.subject && c.tsubj !== c.bot_title;
      if (!teamEdited) {
        await pool.query('update tickets set subject = $2 where id = $1', [c.ticket_id, subject]);
        await pool.query("update line_cases set subject = $2, ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('botTitle', $2::text) where id = $1", [c.id, subject]);
      }
      const cat = category === 'printer' && !said ? null : category;
      if (cat && c.tcat === c.category && cat !== c.tcat) { await pool.query('update tickets set category = $2 where id = $1', [c.ticket_id, cat]); await pool.query('update line_cases set category = $2 where id = $1', [c.id, cat]); }
      bumpRev();
      return send(res, 200, { updated: !teamEdited, teamEdited, ticketId: c.ticket_id });
    }
    // ลูกค้าตอบว่ามาจากบริษัทไหน (บอทถามเมื่อได้ needCompany) → ใส่บริษัทในงาน
    const ca = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/company$/.exec(url);
    if (req.method === 'POST' && ca) {
      const b = await readJson(req), said = clip(b.companyText, 150);
      if (said.length < 2) return send(res, 400, { error: 'invalid_company' });
      return send(res, 200, await fillCompany(ca[1], said));
    }
    /* /api/bot/cases/:id/analysis — ผลวิเคราะห์จาก AI บน VPS (เริ่มส่งมา 26 พ.ย.) · เดิมไม่มีเส้นทางนี้ → ตอบ 404 บอทส่งซ้ำทุก 5 วินาที (หลายพันครั้ง)
       เก็บข้อมูลดิบไว้ที่ line_cases.ai -> 'bot' (ไม่ทับผลวิเคราะห์ของ .20 เอง) · ตอบ 200 เสมอเมื่อข้อมูลถูกรูปแบบ เพื่อให้บอทหยุดส่งซ้ำ */
    const an = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/analysis$/.exec(url);
    if (req.method === 'POST' && an) {
      const b = await readJson(req, 65536), raw = JSON.stringify(b);
      if (!b || typeof b !== 'object' || Array.isArray(b) || raw.length > 20000) return send(res, 400, { error: 'invalid_analysis' });
      if (!seenAnalysis.has(an[1]) && seenAnalysis.size < 5000) { seenAnalysis.add(an[1]); console.log(`bot api: analysis ${an[1]} keys=${Object.keys(b).slice(0, 20).join(',')}`); }
      const r = await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('bot', $2::jsonb, 'botAt', now()) where id = $1", [an[1], raw]);
      return send(res, 200, { ok: true, saved: r.rowCount > 0 });
    }
    /* /api/bot/cases/:id/reply — AI บน VPS ส่งข้อความในบทสนทนามา (เริ่ม 27 พ.ย. · เดิมไม่มีเส้นทางนี้ → 404 และบอทส่งซ้ำทุก 5 วินาที)
       รับรูปแบบที่ยืดหยุ่น: ข้อความ = text/reply/message/answer · ผู้พูด = from/role/sender (customer/user = ลูกค้า · อื่น ๆ = บอท)
       ลูกค้า → ต่อเข้าแชทของงาน (กันซ้ำกับที่ .20 เก็บเอง) · บอท → บรรทัดเล็กในแชท "บอทตอบลูกค้า" (ทีมเห็นเท่านั้น) · ตอบ 200 เสมอเมื่อรูปแบบถูก */
    const rp = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/reply$/.exec(url);
    if (req.method === 'POST' && rp) {
      const b = await readJson(req, 65536);
      if (!b || typeof b !== 'object' || Array.isArray(b)) return send(res, 400, { error: 'invalid_reply' });
      if (!seenReply.has(rp[1]) && seenReply.size < 5000) { seenReply.add(rp[1]); console.log(`bot api: reply ${rp[1]} keys=${Object.keys(b).slice(0, 20).join(',')} from=${clip(b.from ?? b.role ?? b.sender ?? '-', 20)}`); }
      const pick = (...v) => v.find(x => typeof x === 'string' && x.trim()) as string | undefined;
      const text = clip(pick(b.text, b.reply, b.message, b.answer, b.content) ?? '', 2000).trim();
      if (!text) return send(res, 200, { ok: true, saved: false });
      const fromCust = /^(customer|user|client|human)$/i.test(String(b.from ?? b.role ?? b.sender ?? ''));
      const saved = await withLock(`case:${rp[1]}`, async () => {
        const { rows: [rc] } = await pool.query('select id, ticket_id, detail from line_cases where id = $1', [rp[1]]);
        if (!rc) return false;
        if (fromCust) { const ok = await appendToCase(rc, text); if (ok) retitle(rc.id); return ok; }
        if (!rc.ticket_id) return false;
        const note = `บอทตอบลูกค้า: ${text}`.slice(0, 2000);
        const dup = await pool.query("select 1 from comments where ticket_id = $1 and by_user = $2 and vis = 'internal' and text = $3 and at > now() - interval '30 minutes' limit 1", [rc.ticket_id, BOT.id, note]);
        if (dup.rowCount) return false;
        await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'internal',$3)", [rc.ticket_id, BOT.id, note]);
        return true;
      });
      if (saved) bumpRev();
      return send(res, 200, { ok: true, saved });
    }
    /* /api/bot/cases/:id/assign — AI บน VPS: ลูกค้าเลือก "รีโมท" หรือ "เปิด ticket" แล้ว → มอบงานให้ช่างในรายชื่อที่ส่งมา ที่มีงานค้างน้อยที่สุด
       (เสมอกัน = คนที่ได้งานล่าสุดนานที่สุด) · งานที่มีผู้รับแล้วไม่เปลี่ยน · แจ้งเตือนช่างในระบบ */
    const asg = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/assign$/.exec(url);
    if (req.method === 'POST' && asg) {
      const b = await readJson(req), mode = b.mode === 'remote' ? 'remote' : 'ticket';
      const pats = (Array.isArray(b.candidates) ? b.candidates : []).map(x => clip(String(x ?? ''), 60).trim()).filter(x => x.length >= 3).slice(0, 10).map(x => `%${x}%`);
      if (!pats.length) return send(res, 400, { error: 'no_candidates' });
      /* กฎ 29 พ.ย. 2026: การกดเลือก "รีโมท" / "เปิด ticket" ในแชท = ลูกค้ากดเปิด Ticket → บทสนทนาที่ยังไม่มี Ticket เปิดให้ก่อนมอบงาน */
      const { rows: [pre] } = await pool.query("select line_user_id, group_id, ticket_id from line_cases where id = $1 and status <> 'rejected'", [asg[1]]);
      if (pre && !pre.ticket_id) { const r = await withLock(convKey(pre.line_user_id, pre.group_id), () => openCase(asg[1])); if (r && !r.existing) retitle(asg[1]); }
      const out = await inTx(async c => {
        const { rows: [lc] } = await c.query(`select lc.ticket_id, t.status, t.assignee_id, t.subject from line_cases lc join tickets t on t.id = lc.ticket_id
          where lc.id = $1 and to_jsonb(t)->>'deleted_at' is null for update of t`, [asg[1]]);
        if (!lc) return { code: 404, body: { error: 'no_ticket' } };
        if (lc.assignee_id) {
          const { rows: [u] } = await c.query('select id, name from users where id = $1', [lc.assignee_id]);
          return { code: 200, body: { ticketId: lc.ticket_id, assignee: u ?? { id: lc.assignee_id, name: '' }, already: true } };
        }
        if (['resolved', 'closed'].includes(lc.status)) return { code: 409, body: { error: 'ticket_closed', ticketId: lc.ticket_id } };
        const { rows: [u] } = await c.query(`select u.id, u.name,
            (select count(*) from tickets t where t.assignee_id = u.id and t.status in ('new', 'assigned', 'in_progress') and to_jsonb(t)->>'deleted_at' is null)::int as open,
            (select max(t.created_at) from tickets t where t.assignee_id = u.id) as last_at
          from users u where not u.removed and u.role in ('technician', 'team_leader', 'admin')
            and (u.name ilike any($1) or coalesce(u.nickname, '') ilike any($1) or coalesce(u.email, '') ilike any($1))
          order by open asc, last_at asc nulls first, u.name limit 1`, [pats]);
        if (!u) return { code: 404, body: { error: 'no_engineer' } };
        const to = lc.status === 'new' ? 'assigned' : lc.status;
        await c.query('update tickets set assignee_id = $2, status = $3, version = version + 1 where id = $1', [lc.ticket_id, u.id, to]);
        const why = `AI มอบงานให้ ${u.name} (งานค้าง ${u.open}) · ลูกค้าเลือก${mode === 'remote' ? 'ให้รีโมท' : 'เปิด ticket ให้ติดต่อกลับ'}`;
        await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,$3,$4,$5)', [lc.ticket_id, lc.status, to, BOT.id, why]);
        await audit(c, BOT, `AI มอบงาน ${lc.ticket_id}`, why.slice(0, 200));
        await notify(c, [u.id], mode === 'remote' ? 'งาน LINE: ลูกค้าขอให้รีโมท' : 'งาน LINE ใหม่ (AI มอบให้)', `${lc.subject}`.slice(0, 200), lc.ticket_id);
        return { code: 200, body: { ticketId: lc.ticket_id, assignee: { id: u.id, name: u.name }, open: u.open, mode } };
      });
      bumpRev();
      return send(res, out.code, out.body);
    }
    /* /api/bot/cases/:id/open — AI บน VPS: ลูกค้ากด/เลือกเปิด Ticket ในแชท → เปิด Ticket ให้บทสนทนานี้ (มีอยู่แล้ว = คืนเลขเดิม) · คืน { ticketId, existing } */
    const op = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/open$/.exec(url);
    if (req.method === 'POST' && op) {
      const { rows: [pre] } = await pool.query("select line_user_id, group_id from line_cases where id = $1 and status <> 'rejected'", [op[1]]);
      if (!pre) return send(res, 404, { error: 'not_found' });
      const r = await withLock(convKey(pre.line_user_id, pre.group_id), () => openCase(op[1]));
      if (!r) return send(res, 400, { error: 'open_failed' });
      if (!r.existing) retitle(op[1]);
      bumpRev();
      return send(res, 200, { ...r, office: officeHours() });
    }
    const m = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})$/.exec(url);
    if (req.method === 'GET' && m) {
      const { rows: [r] } = await pool.query("select id, status, ticket_id as \"ticketId\", line_user_id, group_id, group_name, display_name, customer_id from line_cases where id = $1", [m[1]]);
      if (!r) return send(res, 404, { error: 'not_found' });
      /* บริษัทที่รู้แล้ว (บัญชี/กลุ่มที่ทีมยืนยัน · บริษัทในงาน · ที่ลูกค้าตอบ/เดาจากชื่อ) → AI บน VPS ไม่ต้องถามซ้ำ */
      const cid = await inTx(c => targetFor(c, r, r.customer_id));
      const { rows: [co] } = cid && cid !== 'C-LINE-UNKNOWN' ? await pool.query('select name from customers where id = $1', [cid]) : { rows: [] as any[] };
      return send(res, 200, { status: r.status, ticketId: r.ticketId, companyKnown: !!co, company: co?.name ?? null });
    }
    /* /api/bot/cases/:id/intake — AI บน VPS ถามลูกค้าครบแล้ว: {name, company, phone, phoneDeclined, problem, need: remote|fix|ask}
       เก็บไว้ใน line_cases.ai.intake → ตอนลูกค้ากดเปิด Ticket ใส่เป็นบันทึกภายใน + แจ้งกลุ่มทีม · บริษัทที่ลูกค้าบอก = ใส่ให้งาน (ยังไม่จำกับบัญชี) */
    const ik = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})\/intake$/.exec(url);
    if (req.method === 'POST' && ik) {
      const b = await readJson(req);
      const phone = String(b.phone ?? '').replace(/[^\d+]/g, '').slice(0, 15);
      const it = { name: clip(b.name, 80) || null, company: clip(b.company, 120) || null, phone: /^\+?\d{9,15}$/.test(phone) ? phone : null, phoneDeclined: b.phoneDeclined === true,
        problem: clip(b.problem, 400) || null, need: ['remote', 'fix', 'ask'].includes(b.need) ? b.need : null, at: new Date().toISOString() };
      const r = await pool.query("update line_cases set ai = coalesce(ai, '{}'::jsonb) || jsonb_build_object('intake', $2::jsonb), company_text = coalesce($3, company_text) where id = $1 and status <> 'rejected' returning ticket_id", [ik[1], JSON.stringify(it), it.company]);
      if (!r.rowCount) return send(res, 404, { error: 'not_found' });
      const fc = it.company ? await fillCompany(ik[1], it.company, true) : null;
      if (r.rows[0].ticket_id) {   // เปิด Ticket ไปแล้ว (เช่น กดปุ่มก่อน) → ใส่บันทึกภายในทันที
        const note = intakeText(it, true);
        if (note) await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'internal',$3)", [r.rows[0].ticket_id, BOT.id, `ข้อมูลจาก AI\n${note}`]);
        bumpRev();
      }
      return send(res, 200, { ok: true, company: fc, ticketId: r.rows[0].ticket_id ?? null });
    }
    return send(res, 404, { error: 'not_found' });
  }

  // แผงควบคุมเอไอ (หัวหน้าทีม/ผู้ดูแล)
  // สถานะเอไอ + ไฟล์กฎของทีม/คลังความรู้ (หน้าตั้งค่าเอไอ)
  if (url.startsWith('/api/line-bot/ai')) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineStaff(me)) return send(res, 403, { error: 'forbidden' });
    const one = /^\/api\/line-bot\/ai-files\/([^/]+)(\/delete|\/restore)?$/.exec(url);
    if (req.method === 'GET' && one && !one[2]) {
      const f = (await aiFiles()).find(x => x.id === decodeURIComponent(one[1]));
      return f ? send(res, 200, { id: f.id, name: f.name, kind: f.kind, text: f.text, when: f.when ?? '', act: f.act ?? null, hash: f.hash }) : send(res, 404, { error: 'not_found' });
    }
    if (req.method === 'GET' && url === '/api/line-bot/ai') {
      const c = await lastCheck(), pass = new Set(c?.pass ?? []), read = new Set(c?.read ?? []);
      return send(res, 200, { busy: checking, check: c && { at: c.at, ok: c.ok, block: c.block, fails: c.fails }, model: process.env.OLLAMA_REPLY_MODEL || process.env.OLLAMA_MODEL || 'gemma4:12b-it-qat', ruleMax: RULES_MAX,
        must: mustHold().map(x => ({ name: x.name, ok: pass.has(x.name) })), rules: ruleStatus().map(x => ({ name: x.name, act: x.act, ok: pass.has(x.name) })),
        skills: AI_SKILLS.map(([id, name, desc]) => ({ id, name, desc, ok: !!c?.skills?.[id] })),
        files: (await aiFiles()).map(f => ({ id: f.id, name: f.name, kind: f.kind, when: f.when ?? '', act: f.act ?? null, chars: f.text.length, secs: f.kind === 'know' ? fileSections(f.text).map(x => ({ title: x.title, use: x.use })) : [], bad: f.bad, ok: !f.del && !f.bad && read.has(f.hash), del: f.del, by: f.by ?? null, at: f.at ?? null, base: f.base })) });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });
    if (url === '/api/line-bot/ai/check') { if (!checking) { await audit(pool, me, 'สั่งเอไอ LINE อ่านกฎใหม่', ''); checkSoon(true); } return send(res, 200, { busy: true }); }
    const b = await readJson(req), saving = url === '/api/line-bot/ai-files', id = one ? decodeURIComponent(one[1]) : clip(b.id, 200) || '';
    if (!saving && !one?.[2]) return send(res, 404, { error: 'not_found' });
    const name = clip(b.name, 80), kind = b.kind as AiFile['kind'], when = clip(b.when, 500) || '', act = b.act === 'none' ? 'none' as const : 'handoff' as const, text = typeof b.text === 'string' ? b.text.replace(/\r\n/g, '\n').trim() : '';
    if (saving && (!name || !Object.hasOwn(FILE_KINDS, String(kind)) || (!text && kind !== 'block') || text.length > FILE_MAX)) return send(res, 400, { error: 'ai_file_invalid' });
    const bad = saving && fileProblem({ kind, text, when });
    if (bad) return send(res, 400, { error: kind === 'know' ? 'ai_file_no_topic' : /กว้างเกินไป/.test(bad) ? 'ai_word_broad' : kind === 'block' ? 'ai_word_missing' : 'ai_skill_too_long' });
    const err = await inTx(async c => {
      await c.query('insert into bot_settings (id) values (1) on conflict (id) do nothing');
      const stored = await storedFiles(c, 'for update'), old = id ? mergeFiles(stored).find(f => f.id === id) : null;
      if (id && !old) return 'not_found';
      if (saving && old && b.hash !== old.hash) return 'ai_file_changed';   // มีคนอื่นแก้ไปก่อน: ไม่เขียนทับงานเขา
      if (saving && old && old.kind !== kind) return 'ai_file_invalid';
      const next: StoredFile = saving ? { id: id || 'u' + randomBytes(6).toString('hex'), name, kind, text, ...(kind === 'block' ? { when, act } : kind === 'skill' ? { when } : {}), by: me.id, at: Date.now() }
        : { ...(stored.find(f => f.id === id) ?? { id }), del: one![2] === '/delete', by: me.id, at: Date.now() };
      const list = [...stored.filter(f => f.id !== next.id), next];
      if (alwaysChars(mergeFiles(list).filter(f => !f.del)) > RULES_MAX + 1) return 'ai_rules_too_long';
      if (list.reduce((n, f) => n + (f.text?.length ?? 0), 0) > FILES_MAX) return 'ai_files_full';
      await c.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{aiFiles}', $1::jsonb, true) where id = 1", [JSON.stringify(list)]);
      await audit(c, me, `${!saving ? (next.del ? 'ลบ' : 'กู้คืน') : old ? 'แก้' : 'เพิ่ม'}${FILE_KINDS[old?.kind ?? kind]}เอไอ LINE`, saving ? name : old!.name);
      return null;
    });
    if (err) return send(res, err === 'not_found' ? 404 : err === 'ai_file_changed' ? 409 : 400, { error: err });
    checkSoon();   // อ่านใหม่ทันที เอไอใช้ฉบับใหม่เมื่อรอบนี้ผ่าน
    return send(res, 200, { busy: true });
  }
  if (url === '/api/line-bot/settings') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineStaff(me)) return send(res, 403, { error: 'forbidden' });
    if (req.method === 'GET') {
      const { rows: [last] } = await pool.query('select max(created_at) as at, count(*) filter (where created_at > now() - interval \'1 day\')::int as day from line_cases');
      return send(res, 200, { ...(await botSettings()), msgs: await lineMsgs(), stickers: (await lineMsgs()).stickers, menu: { rich: await richMenuState(), imagemap: await imagemapOn(), holiday: await holidayMenuOn(), holidayText: (await holidayCfg()).text, days: await specialDays(), schedule: await schedCfg() }, topics: await topicCfg(), delay: (await replyDelayMs()) / 1000, hold: aiHold(), quota: await lineQuota(), check: await lastCheck(), lastAt: last?.at ?? null, today: last?.day ?? 0 });
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });   // เปลี่ยนโหมดเอไอได้เฉพาะผู้ดูแลระบบ
      const b = await readJson(req);
      if (!MODES.includes(b.mode)) return send(res, 400, { error: 'invalid_mode' });
      const enabled = b.enabled !== false, greet = clip(b.greetText, 500) || null;
      await inTx(async c => {
        await c.query("insert into bot_settings (id, enabled, mode, greet_text, updated_by, updated_at) values (1,$1,$2,$3,$4,now()) on conflict (id) do update set enabled = excluded.enabled, mode = excluded.mode, greet_text = excluded.greet_text, updated_by = excluded.updated_by, updated_at = now()", [enabled, b.mode, greet, me.id]);
        if (b.delay != null && b.delay !== '' && Number.isFinite(Number(b.delay)))
          await c.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{ai}', coalesce(msgs->'ai', '{}'::jsonb) || jsonb_build_object('delay', $1::int), true) where id = 1", [Math.min(DELAY_MAX, Math.max(5, Math.round(Number(b.delay))))]);
        await audit(c, me, 'ตั้งค่าเอไอ LINE', `${enabled ? 'เปิด' : 'ปิด'} · โหมด ${b.mode}`);
      });
      return send(res, 200, { ...(await botSettings()), delay: (await replyDelayMs()) / 1000, hold: aiHold() });
    }
    return send(res, 405, { error: 'method' });
  }
  // เปิด/ปิด Rich menu (แถบใต้ช่องพิมพ์) และภาพเมนู 4 ปุ่ม — ผู้ดูแลเท่านั้น
  if (url === '/api/line-bot/menu' && req.method === 'POST') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req);
    try {
      if (typeof b.rich === 'boolean') {
        await setRichMenu(b.rich, readFileSync(new URL('../../../assets/line-menu/rich.jpg', import.meta.url)));
        await audit(pool, me, `${b.rich ? 'เปิด' : 'ปิด'} Rich menu LINE`, '');
      }
      if (typeof b.holidayText === 'string') {
        await pool.query("insert into bot_settings (id) values (1) on conflict (id) do nothing");
        await pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{menu}', coalesce(msgs->'menu', '{}'::jsonb) || jsonb_build_object('holidayText', $1::text), true) where id = 1", [clip(b.holidayText, 300)]);
        await audit(pool, me, 'แก้ข้อความเมนูวันหยุด LINE', '');
      }
      if (Array.isArray(b.days)) {
        const days = cleanDays(b.days);
        await pool.query("insert into bot_settings (id) values (1) on conflict (id) do nothing");
        await pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{menu}', coalesce(msgs->'menu', '{}'::jsonb) || jsonb_build_object('days', $1::jsonb), true) where id = 1", [JSON.stringify(days)]);
        await audit(pool, me, 'ตั้งวันหยุดพิเศษ LINE', days.map(d => `${d.date}${d.urgent ? ' (แจ้งเหตุด่วนได้)' : ''}`).join(' · ') || 'ไม่มี');
      }
      if (b.schedule && typeof b.schedule === 'object') {
        const cur = await schedCfg(), next = Object.fromEntries(SCHED_KEYS.map(k => [k, b.schedule[k] ? cleanSched(b.schedule[k], k === 'holiday' ? HOLIDAY_SCHED_DEF : undefined) : cur[k]]));
        await pool.query("insert into bot_settings (id) values (1) on conflict (id) do nothing");
        await pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{menu}', coalesce(msgs->'menu', '{}'::jsonb) || jsonb_build_object('schedule', $1::jsonb), true) where id = 1", [JSON.stringify(next)]);
        schedLast.clear();
        await schedTick();   // มีผลทันที ไม่ต้องรอรอบนาที
        await audit(pool, me, 'ตั้งเวลาเปิด-ปิดเมนู LINE', SCHED_KEYS.map(k => `${k}: ${next[k].on ? `${next[k].from}-${next[k].to}` : 'ปิด'}`).join(' · '));
      }
      for (const [k, label] of [['imagemap', 'ภาพเมนู 4 ปุ่ม LINE'], ['holiday', 'เมนูวันหยุด (แจ้งเหตุด่วน) LINE']] as const) {
        if (typeof b[k] !== 'boolean') continue;
        await pool.query("insert into bot_settings (id) values (1) on conflict (id) do nothing");
        await pool.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{menu}', coalesce(msgs->'menu', '{}'::jsonb) || jsonb_build_object($2::text, $1::boolean), true) where id = 1", [b[k], k]);
        await audit(pool, me, `${b[k] ? 'เปิด' : 'ปิด'} ${label}`, '');
      }
    } catch (e) { return send(res, 502, { error: String((e as Error).message).includes('msgs') ? 'ยังบันทึกไม่ได้: ต้องรัน migration 053 ที่เซิร์ฟเวอร์ก่อน' : (e as Error).message }); }
    return send(res, 200, { rich: await richMenuState(), imagemap: await imagemapOn(), holiday: await holidayMenuOn(), holidayText: (await holidayCfg()).text, days: await specialDays(), schedule: await schedCfg() });
  }
  // ตั้งค่ารายปุ่มของภาพเมนู 4 ปุ่ม (ผู้ดูแล) · ส่ง { remote: { ask, priority, mode }, urgent: {...}, ... }
  if (url === '/api/line-bot/topics' && req.method === 'POST') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });
    const topics = cleanTopics((await readJson(req)).topics);
    try {
      await inTx(async c => {
        await c.query('insert into bot_settings (id) values (1) on conflict (id) do nothing');
        await c.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{topics}', $1::jsonb, true) where id = 1", [JSON.stringify(topics)]);
        await audit(c, me, 'ตั้งค่าปุ่มภาพเมนู LINE', TOPIC_KEYS.map(k => `${topics[k].text}: ${topics[k].show ? '' : 'ปิด '}${topics[k].priority}/${topics[k].mode}`).join(' · '));
      });
    } catch { return send(res, 500, { error: 'ยังบันทึกไม่ได้: ต้องรัน migration 053 ที่เซิร์ฟเวอร์ก่อน' }); }
    return send(res, 200, { topics });
  }
  // ภาพเมนู 4 ปุ่ม (LINE imagemap เรียก <baseUrl>/<ความกว้าง> เอง จึงเปิดสาธารณะ)
  const mn = req.method === 'GET' && /^\/api\/line-menu(-urgent2?|-m(?:[1-9]|1[0-4]))?\/(240|300|460|700|1040)$/.exec(url);
  if (mn) {
    try {
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' });
      res.end(menuPng(mn[2], !mn[1] ? '' : mn[1][1] === 'u' ? 'urgent-' : `${mn[1].slice(1)}-`)); return true;
    } catch { return send(res, 404, { error: 'not_found' }); }
  }
  // ข้อความตอนกดรับงาน/เสร็จงาน (หัวหน้าทีม/ผู้ดูแลดู · ผู้ดูแลแก้) · ช่องว่าง = ไม่ส่งข้อความ ส่งแต่สติกเกอร์ (ว่างทั้งคู่ = "ครับผม")
  if (url === '/api/line-bot/messages') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineStaff(me)) return send(res, 403, { error: 'forbidden' });
    if (req.method === 'GET') return send(res, 200, await lineMsgs());
    if (req.method === 'PUT' || req.method === 'POST') {
      if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });
      const b = await readJson(req), ids = (await lineMsgs()).stickers, one = (m: any, d: { text: string; sticker: string }) => ({ text: clip(m?.text, 200) || '', sticker: m?.sticker === '' || ids.includes(m?.sticker) ? m.sticker : d.sticker }),
        msgs = { on: b.on === true, claim: one(b.claim, DEF_MSGS.claim), done: one(b.done, DEF_MSGS.done) };
      try {
        await inTx(async c => {
          await c.query('insert into bot_settings (id) values (1) on conflict (id) do nothing');
          await c.query("update bot_settings set msgs = coalesce(msgs, '{}'::jsonb) || $1::jsonb where id = 1", [JSON.stringify(msgs)]);
          await audit(c, me, 'ตั้งค่าข้อความ LINE ตอนรับงาน/เสร็จงาน', `รับงาน: ${msgs.claim.text || '(ค่าเริ่ม)'} · เสร็จงาน: ${msgs.done.text || '(ค่าเริ่ม)'}`);
        });
      } catch (e) { return send(res, 500, { error: 'ยังบันทึกไม่ได้: ต้องรัน migration 053 ที่เซิร์ฟเวอร์ก่อน' }); }
      return send(res, 200, await lineMsgs());
    }
    return send(res, 405, { error: 'method' });
  }
  // รูปสติกเกอร์ที่ทีมอัปโหลด (สาธารณะ: LINE ดึงรูปเอง)
  const stk = req.method === 'GET' && /^\/api\/line-sticker\/(u[a-z0-9]{1,20})\.png$/.exec(url);
  if (stk) {
    const { rows: [r] } = await pool.query('select x->>\'data\' as data from bot_settings, jsonb_array_elements(coalesce(msgs->\'custom\', \'[]\')) x where id = 1 and x->>\'id\' = $1', [stk[1]]).catch(() => ({ rows: [] as any[] }));
    if (!r?.data) return send(res, 404, { error: 'not_found' });
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' }); res.end(Buffer.from(r.data, 'base64')); return true;
  }
  // อัปโหลด/ลบสติกเกอร์ของทีม (ผู้ดูแล) · PNG ไม่เกิน ~700 KB · สูงสุด 12 รูป
  if (url === '/api/line-bot/stickers' && req.method === 'POST') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req, 1_200_000);
    try {
      if (b.remove) {
        const id = String(b.remove);
        await inTx(async c => {
          await c.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{custom}', coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(msgs->'custom', '[]'::jsonb)) x where x->>'id' <> $1), '[]'::jsonb)) where id = 1", [id]);
          await audit(c, me, 'ลบสติกเกอร์ LINE', id);
        });
        return send(res, 200, await lineMsgs());
      }
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data ?? ''));
      const buf = m ? Buffer.from(m[1], 'base64') : null;
      if (!buf || buf.length > 700_000 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return send(res, 400, { error: 'ใช้ได้เฉพาะไฟล์ PNG ขนาดไม่เกิน 700 KB' });
      if ((await lineMsgs()).stickers.length - STICKERS.length >= 12) return send(res, 400, { error: 'อัปโหลดได้สูงสุด 12 รูป ลบอันเก่าก่อน' });
      const id = 'u' + Date.now().toString(36);
      await inTx(async c => {
        await c.query('insert into bot_settings (id) values (1) on conflict (id) do nothing');
        await c.query("update bot_settings set msgs = jsonb_set(coalesce(msgs, '{}'::jsonb), '{custom}', coalesce(msgs->'custom', '[]'::jsonb) || $1::jsonb) where id = 1", [JSON.stringify([{ id, data: m![1] }])]);
        await audit(c, me, 'อัปโหลดสติกเกอร์ LINE', id);
      });
      return send(res, 200, { ...(await lineMsgs()), id });
    } catch { return send(res, 500, { error: 'ยังบันทึกไม่ได้: ต้องรัน migration 053 ที่เซิร์ฟเวอร์ก่อน' }); }
  }
  // จำลิงก์ห้องแชท LINE OA ของลูกค้า/กลุ่ม (ทีมงานทุกคน)
  /* ส่วนเสริมเบราว์เซอร์ (หน้าแชท LINE OA บนคอม) ส่งข้อความที่ช่างเพิ่งตอบมาบันทึกในทิกเก็ตที่ยังเปิดอยู่ของแชทนั้น
     คนตอบ = บัญชีที่ล็อกอินระบบในเบราว์เซอร์นั้น · บันทึกอย่างเดียว ไม่ส่งเข้า LINE ซ้ำ ไม่ใช้โควต้า */
  if (req.method === 'POST' && url === '/api/line-oa-reply') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req), chat = clip(b.chat, 64), text = clip(b.text, 2000).trim();
    if (!/^[A-Za-z0-9]{10,64}$/.test(chat) || !text) return send(res, 400, { error: 'invalid_reply' });
    const id = (await pool.query("select line_id from line_chat_links where url like '%/chat/' || $1 limit 1", [chat])).rows[0]?.line_id ?? chat;
    const { rows: [t] } = await pool.query(`select t.id from line_cases lc join tickets t on t.id = lc.ticket_id
      where (lc.group_id = $1 or (lc.line_user_id = $1 and lc.group_id is null)) and t.status not in ('resolved', 'closed') and to_jsonb(t)->>'deleted_at' is null
      order by lc.created_at desc limit 1`, [id]);
    if (!t || !(await visibleTicket(me, t.id))) return send(res, 404, { error: 'no_ticket' });
    await inTx(async c => {
      await c.query("insert into comments (ticket_id, by_user, vis, text) values ($1, $2, 'public', $3)", [t.id, me.id, text]);
      await audit(c, me, `ตอบทางแชท LINE OA ${t.id}`, text.slice(0, 80));
    });
    await lineStaffReply(t.id, me, text, [], true);
    return send(res, 200, { ticketId: t.id });
  }
  if (req.method === 'POST' && url === '/api/line-chat-link') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role === 'customer') return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req), id = clip(b.lineId, 64), link = clip(b.url, 300).replace(/[?#].*$/, '').replace(/\/$/, '');
    if (!/^[UCR][0-9a-f]{32}$/.test(id) || !/^https:\/\/chat\.line\.biz\/U[0-9a-f]{32}\/chat\/[A-Za-z0-9]{10,64}$/.test(link)) return send(res, 400, { error: 'invalid_chat_link' });
    if (!(await pool.query('select 1 from line_cases where line_user_id = $1 or group_id = $1 limit 1', [id])).rowCount) return send(res, 404, { error: 'not_found' });
    await pool.query('insert into line_chat_links (line_id, url, updated_by) values ($1,$2,$3) on conflict (line_id) do update set url = excluded.url, updated_by = excluded.updated_by, updated_at = now()', [id, link, me.id]);
    return send(res, 200, { ok: true });
  }
  // เปลี่ยนบริษัทลูกค้าของงานจาก LINE (หัวหน้าทีม/ผู้ดูแล) · จำบัญชี/กลุ่ม LINE นี้กับบริษัทใหม่ หรือเลิกจำ (ครั้งหน้าถามใหม่)
  const cc = /^\/api\/line-tickets\/(T-\d+)\/customer$/.exec(url);
  if (req.method === 'POST' && cc) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    // หัวหน้าทีม/ผู้ดูแล หรือช่าง: งาน LINE ที่ช่างเห็นได้ (ยังเปิดอยู่ หรือเป็นงานของตัวเอง)
    if (!isManager(me) && !(me.role === 'technician' && (await visibleTicket(me, cc[1])))) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req), cid = clip(b.customerId, 40), remember = b.remember !== false;
    const out = await inTx(async c => {
      const { rows: [x] } = await c.query("select id, name from customers where id = $1 and to_jsonb(customers)->>'deleted_at' is null", [cid]);
      if (!x) return { code: 400, body: { error: 'invalid_customer' } };
      const { rows: [t] } = await c.query("select t.id, t.customer_id, (select name from customers where id = t.customer_id) as old, lc.line_user_id, lc.group_id, lc.group_name, lc.display_name from tickets t join line_cases lc on lc.ticket_id = t.id where t.id = $1 and to_jsonb(t)->>'deleted_at' is null order by lc.created_at desc limit 1", [cc[1]]);
      if (!t) return { code: 404, body: { error: 'not_found' } };
      await c.query("update tickets set customer_id = $2, site_id = null, version = version + 1 where id = $1", [t.id, cid]);
      await c.query("update line_cases set customer_id = $2 where ticket_id = $1", [t.id, cid]);
      if (t.group_id) {
        if (remember) await c.query("insert into line_groups (group_id, group_name, customer_id, created_by) values ($1,$2,$3,$4) on conflict (group_id) do update set customer_id = excluded.customer_id", [t.group_id, t.group_name, cid, me.id]);
        else await c.query('delete from line_groups where group_id = $1', [t.group_id]);
      } else if (remember) await c.query("insert into line_contacts (line_user_id, customer_id, display_name, created_by) values ($1,$2,$3,$4) on conflict (line_user_id) do update set customer_id = excluded.customer_id, created_by = excluded.created_by", [t.line_user_id, cid, t.display_name, me.id]);
      else await c.query('delete from line_contacts where line_user_id = $1', [t.line_user_id]);
      await audit(c, me, `เปลี่ยนบริษัทงาน LINE ${t.id}`, `${t.old ?? '-'} → ${x.name}`);
      return { code: 200, body: { ok: true } };
    });
    return send(res, out.code, out.body);
  }
  // ช่างรับงานจาก LINE ที่ยังไม่มีคนรับเอง (ใครว่างก็รับได้ · คนแรกที่กดได้งาน)
  const cl = /^\/api\/line-tickets\/(T-\d+)\/claim$/.exec(url);
  if (req.method === 'POST' && cl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role !== 'technician' && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (!(await visibleTicket(me, cl[1]))) return send(res, 404, { error: 'not_found' });
    const out = await inTx(async c => {
      const { rows: [prev] } = await c.query('select status from tickets where id = $1', [cl[1]]);
      const r = await c.query(`update tickets t set assignee_id = $2, status = 'in_progress', version = version + 1
        where t.id = $1 and t.status in ('new', 'assigned', 'in_progress') and t.assignee_id is null and to_jsonb(t)->>'deleted_at' is null and exists (select 1 from line_cases lc where lc.ticket_id = t.id) returning subject, customer_id`, [cl[1], me.id]);
      if (!r.rowCount) {
        // มีคนรับแล้ว: ช่างคนอื่นกด "ร่วมทำงาน" ได้ (เป็นช่างร่วม ทำงาน/ปิดงานได้เหมือนช่างหลัก)
        const { rows: [t] } = await c.query(`select t.id, t.status, t.assignee_id, t.subject from tickets t where t.id = $1 and t.status not in ('resolved', 'closed') and t.assignee_id is not null
          and to_jsonb(t)->>'deleted_at' is null and exists (select 1 from line_cases lc where lc.ticket_id = t.id) for update`, [cl[1]]);
        if (!t || t.assignee_id === me.id) return false;
        await c.query('insert into ticket_techs (ticket_id, user_id) values ($1,$2),($1,$3) on conflict do nothing', [t.id, t.assignee_id, me.id]);
        const to = ['new', 'assigned'].includes(t.status) ? 'in_progress' : t.status;
        if (to !== t.status) await c.query('update tickets set status = $2, version = version + 1 where id = $1', [t.id, to]);
        await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,$3,$4,$5)', [t.id, t.status, to, me.id, `${me.name} ร่วมทำงาน (LINE)`]);
        await audit(c, me, `ร่วมทำงาน LINE ${t.id}`, t.subject);
        await notify(c, [t.assignee_id].filter(x => x !== me.id), `${me.name} มาร่วมทำงานนี้`, t.subject, t.id);
        return true;
      }
      await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,'in_progress',$3,$4)", [cl[1], prev?.status ?? 'new', me.id, `${me.name} รับงานเอง (LINE)`]);   // รับแล้วเป็น "กำลังทำ" ทันที ไม่ต้องกดเริ่มงานอีกขั้น
      await audit(c, me, `รับงาน LINE ${cl[1]}`, r.rows[0].subject);
      await notify(c, (await dispatchers(c)).filter(x => x !== me.id), `${me.name} รับงานจาก LINE แล้ว`, r.rows[0].subject, cl[1]);
      if (r.rows[0].customer_id === 'C-LINE-UNKNOWN') await notify(c, [me.id], 'ยังไม่ทราบบริษัทลูกค้า', `${r.rows[0].subject} · ลูกค้ายังไม่ได้บอกบริษัท กรุณาระบุบริษัทในงานนี้`.slice(0, 200), cl[1]);   // เอไอไม่ถามบริษัทแล้ว ให้ช่างที่รับงานใส่เอง
      return 'claimed';
    });
    if (out === 'claimed') await tellClaimed(cl[1], me).catch(e => console.log(`line claim: ${cl[1]} ${e.message}`));   // ร่วมทำงานไม่ส่งซ้ำ
    return out ? send(res, 200, { ok: true }) : send(res, 409, { error: 'already_taken' });
  }

  // งาน LINE: กด "ทำเสร็จ" = ปิดงานทันที (ไม่ต้องออกใบรายงาน/เซ็นรับ) · ช่างในงาน ช่างที่รับงานว่าง หรือหัวหน้าทีม/ผู้ดูแล
  const dn = /^\/api\/line-tickets\/(T-\d+)\/done$/.exec(url);
  if (req.method === 'POST' && dn) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role !== 'technician' && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (!(await visibleTicket(me, dn[1]))) return send(res, 404, { error: 'not_found' });
    const given = clip((await readJson(req)).resolution, 8000);
    const out = await inTx(async c => {
      const { rows: [t] } = await c.query(`select t.status, t.assignee_id, t.subject, to_jsonb(t)->>'resolution' as resolution, exists (select 1 from ticket_techs x where x.ticket_id = t.id and x.user_id = $2) as co
        from tickets t where t.id = $1 and to_jsonb(t)->>'deleted_at' is null and exists (select 1 from line_cases lc where lc.ticket_id = t.id) for update`, [dn[1], me.id]);
      if (!t) return { code: 404, body: { error: 'not_found' } };
      if (['resolved', 'closed'].includes(t.status)) return { code: 409, body: { error: 'status_changed' } };
      if (!(isManager(me) || t.assignee_id === me.id || t.co || !t.assignee_id)) return { code: 403, body: { error: 'forbidden' } };
      /* กฎ 29 พ.ย. 2026: ปิดได้เมื่อบันทึก "การแก้ไขปัญหา" แล้ว (ส่งมาพร้อมคำขอนี้ได้) · ยังไม่รัน migration 046 = ไม่บังคับ */
      const hasCol = (await c.query("select 1 from information_schema.columns where table_name = 'tickets' and column_name = 'resolution'")).rowCount > 0;
      if (hasCol && given.length >= 5) await c.query('update tickets set resolution = $2 where id = $1', [dn[1], given]);
      if (hasCol && given.length < 5 && String(t.resolution ?? '').trim().length < 5) return { code: 400, body: { error: 'resolution_required' } };
      await c.query("update tickets set status = 'closed', assignee_id = coalesce(assignee_id, $2), version = version + 1 where id = $1", [dn[1], me.id]);
      await c.query('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,$3,$4,$5)', [dn[1], t.status, 'closed', me.id, `${me.name} กดเสร็จงาน`]);
      await audit(c, me, `ปิดงาน LINE ${dn[1]}`, t.subject);
      return { code: 200, body: { ok: true } };
    });
    if (out.code === 200) { bumpRev(); await tellDone(dn[1], me).catch(e => console.log(`line done: ${dn[1]} ${e.message}`)); }
    return send(res, out.code, out.body);
  }

  const df = /^\/api\/line-tickets\/(T-\d+)\/draft$/.exec(url);
  if (req.method === 'POST' && df) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role !== 'technician' && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (!(await visibleTicket(me, df[1]))) return send(res, 404, { error: 'not_found' });
    const { rows: [lc] } = await pool.query('select ticket_id, detail from line_cases where ticket_id = $1 order by created_at desc limit 1', [df[1]]);
    if (!lc) return send(res, 404, { error: 'not_found' });
    const talk = await transcriptOf(lc), text = await aiDraft(talk, await learnedFor(df[1], talk));
    return text && !isSkipReply(text) ? send(res, 200, { text }) : send(res, 503, { error: 'ai_unavailable' });
  }

  /* กล่อง "การแก้ไขปัญหา" ของงาน LINE: ทีมงานที่เห็นงานนี้ (ช่างในงาน / หัวหน้าทีม / ผู้ดูแล) อัปเดตได้ตลอดจนปิดงาน · ลูกค้าไม่เห็น */
  const rs = /^\/api\/line-tickets\/(T-\d+)\/resolution$/.exec(url);
  if ((req.method === 'POST' || req.method === 'PUT') && rs) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role !== 'technician' && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (!(await visibleTicket(me, rs[1]))) return send(res, 404, { error: 'not_found' });
    const b = await readJson(req), text = clip(b.text, 8000);
    const r = await pool.query("update tickets set resolution = $2, version = version + 1 where id = $1 and status <> 'closed' and to_jsonb(tickets)->>'deleted_at' is null and (exists (select 1 from line_cases lc where lc.ticket_id = tickets.id) or to_jsonb(tickets)->>'job_kind' = 'tech') returning id", [rs[1], text || null])
      .catch(err => { if (err.code === '42703') return null; throw err; });
    if (!r) return send(res, 503, { error: 'migration_046_required' });
    if (!r.rowCount) return send(res, 409, { error: 'status_changed' });
    await audit(pool, me, `บันทึกการแก้ไขปัญหา ${rs[1]}`, text.slice(0, 200));
    bumpRev();
    return send(res, 200, { ok: true });
  }
  // แจ้งเตือนปิด Ticket: ดูตัวอย่าง (dry) หรือส่งทันที — ผู้ดูแลระบบเท่านั้น (ปกติระบบส่งเอง 17:00 จ–ศ)
  if (req.method === 'POST' && url === '/api/line-bot/remind-close') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineAdmin(me)) return send(res, 403, { error: 'forbidden' });
    const b = await readJson(req);
    return send(res, 200, await sendCloseReminders({ dry: b.dry !== false, force: true }));
  }

  // ฝั่งทีมงาน: เคสจาก LINE ที่รอยืนยันบริษัท (หัวหน้าทีม/ผู้ดูแล)
  if (url === '/api/line-cases' || url.startsWith('/api/line-cases/')) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineStaff(me) || !lineViewer(me)) return send(res, 403, { error: 'forbidden' });
    if (req.method === 'GET' && url === '/api/line-cases') {
      const { rows } = await pool.query(`select ${CASE_COLS} from line_cases where status = 'pending' order by created_at`);
      return send(res, 200, rows);
    }
    const a = /^\/api\/line-cases\/(LC-[0-9a-f]{10})\/(confirm|reject)$/.exec(url);
    if (req.method === 'POST' && a) {
      const b = await readJson(req);
      const out = await inTx(async c => {
        const { rows: [cs] } = await c.query("select * from line_cases where id = $1 and status = 'pending' for update", [a[1]]);
        if (!cs) return { code: 404, body: { error: 'not_found' } };
        if (a[2] === 'reject') {
          await c.query("update line_cases set status = 'rejected', decided_by = $2, decided_at = now() where id = $1", [cs.id, me.id]);
          await audit(c, me, `ปฏิเสธเคส LINE ${cs.id}`, cs.subject);
          return { code: 200, body: { ok: true } };
        }
        const cid = clip(b.customerId, 40);
        if (!(await c.query("select 1 from customers x where id = $1 and to_jsonb(x)->>'deleted_at' is null", [cid])).rowCount) return { code: 400, body: { error: 'invalid_customer' } };
        const tid = await openFor(c, cs, cid, BOT);
        if (!tid) return { code: 400, body: { error: 'invalid_case' } };
        await c.query("update line_cases set status = 'created', customer_id = $2, ticket_id = $3, decided_by = $4, decided_at = now() where id = $1", [cs.id, cid, tid, me.id]);
        if (cs.group_id) await c.query("insert into line_groups (group_id, group_name, customer_id, created_by) values ($1,$2,$3,$4) on conflict (group_id) do update set customer_id = excluded.customer_id, group_name = excluded.group_name", [cs.group_id, cs.group_name, cid, me.id]);
        // จำว่า LINE คนนี้เป็นของบริษัทนี้ — ครั้งต่อไปเปิดงานให้ทันที
        await c.query("insert into line_contacts (line_user_id, customer_id, display_name, created_by) values ($1,$2,$3,$4) on conflict (line_user_id) do update set customer_id = excluded.customer_id, display_name = excluded.display_name, created_by = excluded.created_by", [cs.line_user_id, cid, cs.display_name, me.id]);
        await audit(c, me, `ยืนยันเคส LINE ${cs.id} → ${tid}`, cs.subject);
        return { code: 200, body: { ok: true, ticketId: tid } };
      });
      return send(res, out.code, out.body);
    }
    return send(res, 404, { error: 'not_found' });
  }
  return false;
}

// สำหรับชุดทดสอบเท่านั้น (ไม่เปลี่ยนการทำงาน)
export const __test = { runCommand, wantsHelp, openCase, openFromLine, ticketsOf, onPostback, maybePrompt, sendCloseReminders, captureEvent, intake, matchCompany, recentCase, fillCompany, aiAnalyze, analyze, autoClose, transcriptOf, idleSweep, lineStaffReply, attachPhotos, goodSubject, withLock, convKey };
