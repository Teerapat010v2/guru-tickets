// ส่งอีเมลผ่าน SMTP ใน .env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM
// ยังไม่ตั้งค่า SMTP_HOST = ไม่ส่งและไม่ทำให้งานหลักล้ม
import nodemailer from 'nodemailer';
import { fileURLToPath } from 'node:url';

const transport = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), requireTLS: true,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  // กันค้าง: Render แพ็กเกจฟรีบล็อกพอร์ต SMTP 25/465/587 (ใช้ 2525 กับ Brevo/Mailgun/SendGrid แทน) ถ้าไม่ตั้งเวลา คำขอจะแขวนนานเป็นนาที
  connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
}) : null;
export const SUPPORT_CC = 'Support@guru-itsolution.com';   // ทุกเมลใบรายงานส่งสำเนาให้ฝ่ายสนับสนุน · เป็นกล่องผู้ส่งเมลนัดหมายด้วย
const from = () => process.env.MAIL_FROM || process.env.SMTP_USER || SUPPORT_CC;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- ใบรายงานเมื่อลูกค้าเซ็นรับ ----------
// เช็กลิสต์ MA เป็นตารางในอีเมล (ถ้ามี)
const tick = ok => (ok ? '&#10003;' : '&ndash;');
const th = 'style="border:1px solid #cfd8e3;padding:4px 8px;background:#eef3fa;text-align:left"', td = 'style="border:1px solid #cfd8e3;padding:4px 8px"';
const checklistHtml = c => !c ? '' : `<table style="border-collapse:collapse;font-size:13px"><tr><th ${th}>Hardware</th><th ${th}>Check</th><th ${th}>Note</th></tr>
  ${(c.hw ?? []).map(x => `<tr><td ${td}>${esc(x.item)}</td><td ${td} align="center">${tick(x.ok)}</td><td ${td}>${esc(x.note)}</td></tr>`).join('')}</table>
  ${(c.pc ?? []).length ? `<table style="border-collapse:collapse;font-size:13px;margin-top:10px"><tr><th ${th}>User</th><th ${th}>Disk Clean</th><th ${th}>Windows update</th><th ${th}>Virus Scan</th></tr>
  ${c.pc.map(x => `<tr><td ${td}>${esc(x.name)}</td><td ${td} align="center">${tick(x.disk)}</td><td ${td} align="center">${tick(x.win)}</td><td ${td} align="center">${tick(x.virus)}</td></tr>`).join('')}</table>` : ''}
  ${c.notes ? `<p><b>Note:</b> ${esc(c.notes)}</p>` : ''}`;

// ผู้ส่ง = ช่างผู้รับผิดชอบงาน: ชื่อบนหัวจดหมายเป็นชื่อช่าง ตอบกลับเข้าอีเมลช่างโดยตรง และมีลายเซ็นท้ายจดหมาย
// shortcut: ส่งผ่านกล่องจดหมายกลางของบริษัท (From ต้องเป็นกล่องที่ SMTP อนุญาต) — จะส่งจากกล่องของช่างเองได้เมื่อตั้ง Send-As ใน Microsoft 365
const signature = u => !u ? '' : `<p style="margin:18px 0 0;color:#18212d">Best regards,<br>${esc(u.name)}<br>Guru IT Solution Co., Ltd.${u.phone ? `<br>Tel ${esc(u.phone)}` : ''}${u.email ? `<br>${esc(u.email)}` : ''}</p>`;
const sentFrom = u => (u?.name ? `"${u.name.replace(/["\\]/g, '')}" <${from()}>` : from());

const noAbbr = (v) => String(v).replace(/ตรวจเช็[กค]\s*MA\b/g, 'IT Maintenance Service').replace(/\bMA\b/g, 'IT Maintenance Service').replace(/ตรวจเช็[กค]/g, 'Inspection');  // ในอีเมลไม่ใช้คำย่อ MA
/* โครงอีเมลแบบมีแบรนด์ (โลโก้ · แถบหัวเรื่องสีเทา · เนื้อหาในกรอบกลาง 600px · ท้ายเมลบริษัท) ใช้กับเมลใบรายงาน */
/* โลโก้บริษัทฝังในเมลเป็นไฟล์แนบอินไลน์ (cid) — แสดงทันที ไม่ถูกบล็อกรูปภายนอกของ Outlook */
const LOGO = new URL('../../../../frontend/public/img/logo-old.png', import.meta.url);   // เอกสาร/อีเมลใช้โลโก้เก่า · โลโก้ใหม่ใช้ในแอปเท่านั้น
const logoAttachment = () => ({ filename: 'guru-it-logo.png', path: fileURLToPath(LOGO), cid: 'guru-logo', contentDisposition: 'inline' as const });
export const brandedMail = (title: string, ref: string, inner: string) => {
  const F = "font-family:Calibri,'Segoe UI',Arial,sans-serif";
  return `<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f5f8" style="width:100%;background:#f3f5f8"><tr><td align="center" style="padding:14px 8px">
  <table width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:600px;background:#ffffff">
    <tr><td align="center" style="padding:16px 20px 4px"><img src="cid:guru-logo" alt="Guru IT Solution" width="116" height="34" style="width:116px;height:34px;border:0"></td></tr>
    <tr><td style="padding:6px 24px 0"><table width="100%" cellpadding="0" cellspacing="0" bgcolor="#0668d3" style="width:100%;background:#0668d3"><tr><td align="center" style="padding:12px 10px;${F};font-size:13pt;font-weight:bold;color:#ffffff">${esc(title)}${ref ? `<br><table cellpadding="0" cellspacing="0" align="center" style="margin-top:6px"><tr><td bgcolor="#ffffff" style="padding:3px 14px;background:#ffffff;color:#0668d3;font-size:9pt;font-weight:bold;${F}">${esc(ref)}</td></tr></table>` : ''}</td></tr></table></td></tr>
    <tr><td style="padding:14px 24px 6px;${F};font-size:10pt;line-height:1.45;color:#1f2937">${inner}</td></tr>
    <tr><td style="padding:0 24px 14px"><table width="100%" cellpadding="0" cellspacing="0" style="width:100%"><tr><td style="border-top:1px solid #eceff3;padding-top:8px;font-size:8pt;line-height:1.5;color:#8a929e;text-align:center;${F}"><b style="color:#0f2a5c">Guru IT Solution Co., Ltd.</b> · 206/120 Metro Park Sathorn-Kanlapaphruek Village, Bang Wa, Phasi Charoen, Bangkok 10160<br>Tel 02 114 7328 · <a href="mailto:${SUPPORT_CC}" style="color:#0668d3;text-decoration:none">${SUPPORT_CC}</a> · www.guru-itsolution.com</td></tr></table></td></tr>
  </table></td></tr></table>`;
};
export function reportMail({ no, subject: rawSubject, summary, parts, hours, signName, checklist }, sender) {
  const subject = noAbbr(rawSubject);
  const hrs = Number(hours), time = `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
  const rows: [string, string][] = [['Service', esc(subject)], ['Work done', esc(summary).replace(/\n/g, '<br>')], ...(parts ? [['Parts used', esc(parts)] as [string, string]] : []), ['Time spent', esc(time)], ['Signed off by', esc(signName)]];
  const h = (s: string) => `<div style="font-size:8.5pt;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#0f2a5c;margin:14px 0 4px">${s}</div>`;
  const inner = `<p style="margin:0 0 6px"><b>Dear Valued Customer,</b></p>
    <p style="margin:0 0 4px">Thank you for choosing Guru IT Solution. The service below has been completed and signed off. A signed copy of the service report is attached as a PDF for your records.</p>
    ${h('Service details')}
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:9.5pt">${rows.map(([k, v]) => `<tr><td width="120" valign="top" style="width:120px;padding:5px 10px 5px 0;color:#6b7480;border-bottom:1px solid #eceff3">${k}</td><td valign="top" style="padding:5px 0;color:#111827;font-weight:bold;border-bottom:1px solid #eceff3">${v}</td></tr>`).join('')}</table>
    ${checklist ? h('Maintenance checklist') + checklistHtml(checklist) : ''}
    ${h('Good to know')}
    <ul style="margin:0 0 6px;padding-left:20px;font-size:14px;color:#374151"><li>The signed service report is attached to this email as a PDF.</li><li>If anything in this report looks incorrect, simply reply to this email and we will follow up.</li></ul>
    ${signature(sender)}`;
  return {
    subject: `Service Report ${no} — ${subject}`,
    html: brandedMail(`${subject.split(' · ')[0]} Report`, no, inner),
  };
}

export async function sendReportMail(to, report, sender?) {
  if (!transport || !to) return false;
  await transport.sendMail({ from: sentFrom(sender), ...(sender?.email ? { replyTo: sender.email } : {}), to, cc: SUPPORT_CC, ...reportMail(report, sender), attachments: [logoAttachment()] });
  return true;
}

// ---------- รายงานความคืบหน้าโปรเจกต์ (แนบ PDF ที่หน้าเว็บสร้าง) ----------
export function projectReportMail({ project, customer, day, pct, done, issue, next }, sender?) {
  const [y, m, d] = String(day).split('-').map(Number), when = `${d} ${MONTHS[m - 1]} ${y}`;
  const items = (v: string) => String(v ?? '').split('\n').map(x => x.replace(/^[•\-✓\s]+/, '').trim()).filter(Boolean);
  const list = (v: string) => `<ul style="margin:0 0 4px;padding-left:20px;font-size:10pt;line-height:1.5">${items(v).map(x => `<li style="margin:0 0 3px">${esc(x)}</li>`).join('')}</ul>`;
  const h = (s: string, c = '#0f2a5c') => `<p style="margin:14px 0 4px;font-size:8.5pt;font-weight:bold;letter-spacing:.5px;color:${c}">${s}</p>`;
  const P = Math.max(0, Math.min(100, Number(pct) || 0));
  const row = (k: string, v: string) => `<tr><td width="120" valign="top" style="width:120px;padding:5px 10px 5px 0;color:#6b7480;border-bottom:1px solid #eceff3">${k}</td><td valign="top" style="padding:5px 0;color:#111827;font-weight:bold;border-bottom:1px solid #eceff3">${v}</td></tr>`;
  const inner = `<p style="margin:0 0 6px"><b>${customer ? `Dear ${esc(customer)} Team,` : 'Dear Valued Customer,'}</b></p>
    <p style="margin:0 0 4px">Please find below the progress update for your project. The full report is attached as a PDF for your records.</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:9.5pt;margin-top:10px">${row('Project', esc(project))}${row('Date', esc(when))}${row('Progress', `${P}%`)}</table>
    <table width="100%" cellpadding="0" cellspacing="0" style="width:100%;margin:8px 0 2px"><tr><td bgcolor="#dfe6ef" style="background:#dfe6ef;height:8px;line-height:8px;font-size:1px">${P > 0 ? `<table width="${P}%" cellpadding="0" cellspacing="0" style="width:${P}%"><tr><td bgcolor="#0668d3" style="background:#0668d3;height:8px;line-height:8px;font-size:1px">&nbsp;</td></tr></table>` : '&nbsp;'}</td></tr></table>
    ${h('COMPLETED TODAY')}${list(done)}${issue ? h('ISSUES / BLOCKERS', '#b42318') + list(issue) : ''}${next ? h('NEXT STEPS') + list(next) : ''}
    <p style="margin:14px 0 0">Should you have any questions, please reply to this email and we will follow up.</p>${signature(sender)}`;
  return { subject: `Project Progress Report — ${project} (${when})`, html: brandedMail('Project Progress Report', project, inner) };
}
export async function sendProjectReportMail(to: string[], info, pdf: Buffer, filename: string, sender?) {
  if (!transport || !to.length) return false;
  await transport.sendMail({ from: sentFrom(sender), ...(sender?.email ? { replyTo: sender.email } : {}), to: to.join(','), cc: SUPPORT_CC, ...projectReportMail(info, sender),
    attachments: [{ filename, content: pdf, contentType: 'application/pdf' }, logoAttachment()] });
  return true;
}

// ---------- นัดหมายงาน: คำเชิญปฏิทิน (.ics) เข้า Outlook พร้อมเตือน เหมือนที่หัวหน้าส่งให้ช่างเดิม ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const ical = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// เวลาไทย (UTC+7 ไม่มีเวลาออมแสง) → UTC เพื่อไม่ต้องใส่ VTIMEZONE
const utc = (date, hm) => {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = hm.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h - 7, mi)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
};

// info: { ticketId, subject, customer, contract, address, date 'YYYY-MM-DD', from 'HH:MM', to 'HH:MM' }
export function scheduleMail(info, attendee) {
  const [y, m, d] = info.date.split('-').map(Number);
  const dayName = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const kind = info.contract === 'ma' ? 'IT Maintenance Onsite' : 'IT Service Onsite';
  const title = `${kind} ${info.customer} on ${d} ${MONTHS[m - 1]} ${y}`;
  const intro = info.contract === 'ma'
    ? 'Kindly note our engineer will attend your office as per regular IT MA on the following date.'
    : `Kindly note our engineer will attend your office on the following date for: ${info.subject}`;
  const when = `${dayName} ${ordinal(d)} ${MONTHS[m - 1]} ${y}, ${info.from}–${info.to}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:REQUEST', 'BEGIN:VEVENT',
    `UID:${info.ticketId}@guru-service-desk`,
    `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(Date.now() / 1000)}`,   // เลขเพิ่มขึ้นทุกครั้ง Outlook จึงแทนนัดเดิมเมื่อแก้วันเวลา
    `DTSTART:${utc(info.date, info.from)}`, `DTEND:${utc(info.date, info.to)}`,
    `SUMMARY:${ical(title)}`,
    `DESCRIPTION:${ical(`${intro}\n${when}\n${info.subject}`)}`,
    info.address ? `LOCATION:${ical(info.address)}` : null,
    from() ? `ORGANIZER:mailto:${from()}` : null,
    attendee ? `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${attendee}` : null,
    'STATUS:CONFIRMED', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  return {
    subject: title,
    html: `<div style="font-family:sans-serif;color:#18212d"><p>Dear All,</p><p>${esc(intro)}</p>
      <p><b>${esc(when)}</b></p><p>${esc(info.subject)}</p>
      <p style="color:#5f6875;font-size:12px">Sent automatically by Guru IT Service Desk</p></div>`,
    ics,
  };
}

export async function sendScheduleMail(to, info) {
  if (!transport || !to) return false;
  const { ics, ...m } = scheduleMail(info, to);
  await transport.sendMail({ from: from(), to, ...m, icalEvent: { method: 'REQUEST', content: ics } });
  return true;
}

// ลิงก์รีเซ็ตรหัสผ่าน (ใช้ครั้งเดียว หมดอายุใน 30 นาที) — ไม่ตั้ง SMTP = ไม่ส่ง (คืน false)
export async function sendResetMail(to, link) {
  if (!transport || !to) return false;
  await transport.sendMail({ from: from(), to, subject: 'รีเซ็ตรหัสผ่าน Guru IT Service Desk',
    html: `<div style="font-family:sans-serif;color:#18212d"><p>มีคำขอรีเซ็ตรหัสผ่านสำหรับบัญชีนี้</p><p><a href="${esc(link)}">ตั้งรหัสผ่านใหม่</a> (ลิงก์ใช้ได้ครั้งเดียว ภายใน 30 นาที)</p>
      <p style="color:#5f6875;font-size:12px">ถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร รหัสผ่านเดิมยังใช้ได้</p></div>` });
  return true;
}

// ---------- สถานะอีเมลของระบบ + คำเชิญนัดหมายที่ระบบส่งเอง (ไม่ต้องใช้ Outlook ในเครื่องช่าง/หัวหน้า) ----------
// สถานะตรวจจริงด้วย verify() (ต่อ SMTP + ล็อกอิน แต่ไม่ส่งเมล) จำผลไว้: ok 5 นาที · ล้มเหลว 1 นาที (แก้ .env แล้วรีสตาร์ตรู้ผลเร็ว) · reason = รหัสข้อผิดพลาดสั้นๆ (เช่น EAUTH) ไม่เปิดข้อความเต็ม
let status = { state: transport ? 'unknown' : 'off', at: 0, reason: '' };
export async function mailStatus() {
  if (!transport) return { state: 'off', reason: '' };
  if (Date.now() - status.at > (status.state === 'ok' ? 300000 : 60000)) {
    try { await transport.verify(); status = { state: 'ok', at: Date.now(), reason: '' }; }
    catch (err) { status = { state: 'failed', at: Date.now(), reason: String(err.code ?? 'ERROR') }; }
  }
  return { state: status.state, reason: status.reason };
}

// ผู้ส่ง/ผู้จัด = Support (MAIL_FROM) · ถึง (ผู้เข้าร่วมหลัก) = ลูกค้า · สำเนา (ผู้เข้าร่วมเสริม) = ช่างทุกคนในงาน · ฉบับเดียวถึงทุกคน
// UID คงที่ต่อใบงาน + SEQUENCE เพิ่มทุกครั้ง: เลื่อนวัน/ส่งซ้ำแล้ว Outlook แทนนัดเดิม ไม่ซ้ำเป็นหลายนัด
// รูปแบบตามเมลนัด MA ที่ทีมส่งลูกค้าเดิม: "Friday 27th    Full-day visit  (Head Office)    |    Engineer Name is Gun" + Google map
export interface InviteInfo { ticketId: string; subject: string; customer: string; engineers: string[]; place: string; address?: string; mapUrl: string; date: string; from: string; to: string; required: string[]; optional: string[]; service?: string; sender?: { name: string; phone?: string; email?: string } }
const hmMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const nameCase = (n: string) => /^[A-Z][A-Z .'-]*$/.test(n) ? n.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, p, ch) => p + ch.toUpperCase()) : n;   // GUN → Gun
const andList = (a: string[]) => a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
/* ชื่อบริการภาษาอังกฤษตามหมวดงาน (ไม่ดึงหัวข้องานภาษาไทยลงเมลลูกค้า) */
export const SERVICE_EN: Record<string, string> = { printer: 'printer and scanner support', network: 'network and Wi-Fi support', account: 'user account and email support', install: 'software and equipment installation', repair: 'hardware repair', cctv: 'CCTV camera installation and service', other: 'IT support' };
const ordinalDay = (d: number) => `${d}${ordinal(d).slice(String(d).length)}`;
export function inviteContent(i: InviteInfo, organizer = (from() ?? '').replace(/^.*<([^>]+)>.*$/, '$1')) {
  const [y, m, d] = i.date.split('-').map(Number), dayName = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const ma = /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(i.subject);
  const service = i.service || 'IT support';
  const names = i.engineers.map(nameCase), eng = andList(names) || '-';
  const full = hmMin(i.to) - hmMin(i.from) >= 7 * 60, time = `${i.from} – ${i.to}${full ? ' (full day)' : ''}`;
  const dateText = `${dayName}, ${ordinalDay(d)} ${MONTHS[m - 1]} ${y}`;
  const intro = ma ? 'We would like to inform you that our engineer will visit your office for the regular IT Maintenance service as scheduled below.'
    : `We would like to inform you that our engineer will visit your office to provide ${service} as scheduled below.`;
  const place = [i.place, i.address].filter(Boolean).join(', ');
  const rows: [string, string][] = [['Date', dateText], ['Time', time], ['Service', ma ? 'IT Maintenance (MA)' : service.charAt(0).toUpperCase() + service.slice(1)], [names.length > 1 ? 'Engineers' : 'Engineer', eng], ...(place ? [['Location', place] as [string, string]] : [])];
  const close = 'If the proposed schedule is not convenient, please let us know an alternative date and time and we will be glad to rearrange.';
  const greet = i.customer ? `Dear ${i.customer} Team,` : 'Dear Valued Customer,';
  const sig = i.sender ? ['', 'Best regards,', i.sender.name, 'Guru IT Solution Co., Ltd.', ...(i.sender.phone ? [`Tel ${i.sender.phone}`] : []), ...(i.sender.email ? [i.sender.email] : [])] : [];
  const lines = [greet, '', intro, '', ...rows.map(([k, v]) => `${k}: ${v}`), ...(i.mapUrl ? ['', `Google Maps: ${i.mapUrl}`] : []), '', close, ...sig];
  const text = lines.join('\n');
  const subject = `${ma ? 'IT Maintenance Visit' : 'IT Service Visit'} – ${i.customer || 'Guru IT'} – ${d} ${MONTHS[m - 1]} ${y}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:REQUEST', 'BEGIN:VEVENT',
    `UID:${i.ticketId}@guru-service-desk`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(Date.now() / 1000)}`,
    `DTSTART:${utc(i.date, i.from)}`, `DTEND:${utc(i.date, i.to)}`, `SUMMARY:${ical(subject)}`, `DESCRIPTION:${ical(text)}`,
    ...(place ? [`LOCATION:${ical(place)}`] : []), ...(i.mapUrl ? [`URL:${ical(i.mapUrl)}`] : []),
    ...(organizer ? [`ORGANIZER;CN=Guru IT Support:mailto:${organizer}`] : []),
    ...i.required.map(a => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`), ...i.optional.map(a => `ATTENDEE;ROLE=OPT-PARTICIPANT;RSVP=FALSE:mailto:${a}`),
    'STATUS:CONFIRMED', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const html = `<div style="font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:15px;line-height:1.55;color:#1f2937;max-width:620px">
    <p style="margin:0 0 14px">${esc(greet)}</p>
    <p style="margin:0 0 16px">${esc(intro)}</p>
    <table style="border-collapse:collapse;margin:0 0 18px;border-left:3px solid #0f2a5c">${rows.map(([k, v]) => `<tr><td style="padding:5px 18px 5px 14px;color:#6b7480;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:5px 0;color:#111827;font-weight:600">${esc(v)}</td></tr>`).join('')}</table>
    ${i.mapUrl ? `<p style="margin:0 0 16px">Google Maps: <a href="${esc(i.mapUrl)}" style="color:#0668d3">${esc(i.mapUrl)}</a></p>` : ''}
    <p style="margin:0">${esc(close)}</p>${signature(i.sender)}</div>`;
  return { subject, text, html, ics };
}
export async function sendInvite(i: InviteInfo, meeting = false) {
  if (!transport) return false;
  const c = inviteContent(i);
  await transport.sendMail({ from: `"Guru IT Support" <${from().replace(/^.*<([^>]+)>.*$/, '$1')}>`, to: i.required.join(','), ...(i.optional.length ? { cc: i.optional.join(',') } : {}), subject: c.subject, text: c.text, html: c.html, ...(meeting ? { icalEvent: { method: 'REQUEST', content: c.ics } } : {}) });
  return true;
}
