// ส่งอีเมลผ่าน SMTP ใน .env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM
// ยังไม่ตั้งค่า SMTP_HOST = ไม่ส่งและไม่ทำให้งานหลักล้ม
import nodemailer from 'nodemailer';

const transport = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), requireTLS: true,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  // กันค้าง: Render แพ็กเกจฟรีบล็อกพอร์ต SMTP 25/465/587 (ใช้ 2525 กับ Brevo/Mailgun/SendGrid แทน) ถ้าไม่ตั้งเวลา คำขอจะแขวนนานเป็นนาที
  connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
}) : null;
const from = () => process.env.MAIL_FROM || process.env.SMTP_USER;
export const SUPPORT_CC = 'Support@guru-itsolution.com';   // ทุกเมลใบรายงานส่งสำเนาให้ฝ่ายสนับสนุน

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- ใบรายงานเมื่อลูกค้าเซ็นรับ ----------
// เช็กลิสต์ MA เป็นตารางในอีเมล (ถ้ามี)
const tick = ok => (ok ? '&#10003;' : '&ndash;');
const th = 'style="border:1px solid #cfd8e3;padding:4px 8px;background:#eef3fa;text-align:left"', td = 'style="border:1px solid #cfd8e3;padding:4px 8px"';
const checklistHtml = c => !c ? '' : `<h3 style="margin:16px 0 6px">MA Checklist</h3>
  <table style="border-collapse:collapse;font-size:13px"><tr><th ${th}>Hardware</th><th ${th}>Check</th><th ${th}>Note</th></tr>
  ${(c.hw ?? []).map(x => `<tr><td ${td}>${esc(x.item)}</td><td ${td} align="center">${tick(x.ok)}</td><td ${td}>${esc(x.note)}</td></tr>`).join('')}</table>
  ${(c.pc ?? []).length ? `<table style="border-collapse:collapse;font-size:13px;margin-top:10px"><tr><th ${th}>User</th><th ${th}>Disk Clean</th><th ${th}>Windows update</th><th ${th}>Virus Scan</th></tr>
  ${c.pc.map(x => `<tr><td ${td}>${esc(x.name)}</td><td ${td} align="center">${tick(x.disk)}</td><td ${td} align="center">${tick(x.win)}</td><td ${td} align="center">${tick(x.virus)}</td></tr>`).join('')}</table>` : ''}
  ${c.notes ? `<p><b>Note:</b> ${esc(c.notes)}</p>` : ''}`;

// ผู้ส่ง = ช่างผู้รับผิดชอบงาน: ชื่อบนหัวจดหมายเป็นชื่อช่าง ตอบกลับเข้าอีเมลช่างโดยตรง และมีลายเซ็นท้ายจดหมาย
// shortcut: ส่งผ่านกล่องจดหมายกลางของบริษัท (From ต้องเป็นกล่องที่ SMTP อนุญาต) — จะส่งจากกล่องของช่างเองได้เมื่อตั้ง Send-As ใน Microsoft 365
const signature = u => !u ? '' : `<p style="margin:18px 0 0;color:#18212d">Best regards,<br>${esc(u.name)}<br>Guru IT Solution Co., Ltd.${u.phone ? `<br>Tel ${esc(u.phone)}` : ''}${u.email ? `<br>${esc(u.email)}` : ''}</p>`;
const sentFrom = u => (u?.name ? `"${u.name.replace(/["\\]/g, '')}" <${from()}>` : from());

const noAbbr = (v) => String(v).replace(/ตรวจเช็[กค]\s*MA\b/g, 'IT Maintenance Service').replace(/\bMA\b/g, 'IT Maintenance Service').replace(/ตรวจเช็[กค]/g, 'Inspection');  // ในอีเมลไม่ใช้คำย่อ MA
export function reportMail({ no, subject: rawSubject, summary, parts, hours, signName, checklist }, sender) {
  const subject = noAbbr(rawSubject);
  const row = (l, v) => `<tr><td style="padding:5px 16px 5px 0;color:#6b7480;vertical-align:top;white-space:nowrap">${l}</td><td style="padding:5px 0;color:#18212d">${v}</td></tr>`;
  const hrs = Number(hours), time = `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
  return {
    subject: `Service Report ${no} — ${subject}`,
    html: `<div style="font-family:Calibri,Segoe UI,Arial,sans-serif;color:#1f2937;max-width:620px;font-size:15px;line-height:1.55">
      <p style="margin:0 0 14px">Dear Valued Customer,</p>
      <p style="margin:0 0 16px">Thank you for choosing Guru IT Solution. The service below has been completed and signed off. A summary is provided for your records.</p>
      <div style="border-left:3px solid #0f2a5c;padding:2px 0 2px 14px;margin:0 0 18px">
        <div style="font-size:12px;color:#6b7480;letter-spacing:.4px">SERVICE REPORT ${esc(no)}</div>
        <div style="font-family:Cambria,Georgia,serif;font-size:18px;font-weight:700;color:#0f2a5c;margin-top:2px">${esc(subject)}</div></div>
      <table style="border-collapse:collapse;font-size:14px">
        ${row('Work done', esc(summary).replace(/\n/g, '<br>'))}
        ${parts ? row('Parts used', esc(parts)) : ''}
        ${row('Time spent', time)}
        ${row('Signed off by', esc(signName))}</table>
      ${checklistHtml(checklist)}
      <p style="margin:20px 0 0">Should you have any questions, please reply to this email and we will follow up.</p>
      ${signature(sender)}
      <p style="color:#8a929e;font-size:12px;margin:22px 0 0">Sent by Guru IT Service Desk</p></div>`,
  };
}

export async function sendReportMail(to, report, sender?) {
  if (!transport || !to) return false;
  await transport.sendMail({ from: sentFrom(sender), ...(sender?.email ? { replyTo: sender.email } : {}), to, cc: SUPPORT_CC, ...reportMail(report, sender) });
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

// ผู้จัด = กล่องของระบบ (MAIL_FROM) · ผู้เข้าร่วมหลัก = ลูกค้า + ช่างผู้รับผิดชอบ · ผู้เข้าร่วมเสริม = Support · ฉบับเดียวถึงทุกคน
// UID คงที่ต่อใบงาน + SEQUENCE เพิ่มทุกครั้ง: เลื่อนวัน/ส่งซ้ำแล้ว Outlook แทนนัดเดิม ไม่ซ้ำเป็นหลายนัด
export interface InviteInfo { ticketId: string; subject: string; customer: string; engineer: string; place: string; mapUrl: string; date: string; from: string; to: string; required: string[]; optional: string[] }
export function inviteContent(i: InviteInfo, organizer = (from() ?? '').replace(/^.*<([^>]+)>.*$/, '$1')) {
  const [y, m, d] = i.date.split('-').map(Number), dayName = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const ma = /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(i.subject);
  const intro = ma ? 'Kindly note our engineer will attend your office as per regular IT MA on the following date.' : `Kindly note our engineer will attend your office on the following date for: ${i.subject}.`;
  const when = `${dayName} ${ordinal(d)} ${MONTHS[m - 1]} ${y}   ${i.from}–${i.to}   |   Engineer Name: ${i.engineer}`;
  const lines = ['Dear All,', '', intro, '', when, ...(i.place ? [`Location: ${i.place}`] : []), ...(ma ? [] : [`Job: ${i.subject} (${i.ticketId})`]), '',
    'Should the suggested time be convenient please suggest an alternative.', ...(i.mapUrl ? ['', `Map: ${i.mapUrl}`] : [])];
  const text = lines.join('\n');
  const subject = `${ma ? 'IT Maintenance Onsite Operation' : 'IT Service Onsite Operation'} ${i.customer} on ${d} ${MONTHS[m - 1]} ${y} (${i.ticketId})`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:REQUEST', 'BEGIN:VEVENT',
    `UID:${i.ticketId}@guru-service-desk`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(Date.now() / 1000)}`,
    `DTSTART:${utc(i.date, i.from)}`, `DTEND:${utc(i.date, i.to)}`, `SUMMARY:${ical(subject)}`, `DESCRIPTION:${ical(text)}`,
    ...(i.place ? [`LOCATION:${ical(i.place)}`] : []), ...(i.mapUrl ? [`URL:${ical(i.mapUrl)}`] : []),
    ...(organizer ? [`ORGANIZER;CN=Guru IT Support:mailto:${organizer}`] : []),
    ...i.required.map(a => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`), ...i.optional.map(a => `ATTENDEE;ROLE=OPT-PARTICIPANT;RSVP=FALSE:mailto:${a}`),
    'STATUS:CONFIRMED', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const html = `<div style="font-family:sans-serif;color:#18212d"><p>Dear All,</p><p>${esc(intro)}</p><p><b>${esc(when)}</b>${i.place ? `<br>Location: ${esc(i.place)}` : ''}${ma ? '' : `<br>Job: ${esc(i.subject)} (${esc(i.ticketId)})`}</p>
    <p>Should the suggested time be convenient please suggest an alternative.</p>${i.mapUrl ? `<p>Map: <a href="${esc(i.mapUrl)}">${esc(i.mapUrl)}</a></p>` : ''}
    <p style="color:#5f6875;font-size:12px">Sent automatically by Guru IT Service Desk</p></div>`;
  return { subject, text, html, ics };
}
export async function sendInvite(i: InviteInfo) {
  if (!transport) return false;
  const c = inviteContent(i);
  await transport.sendMail({ from: from(), to: i.required.join(','), ...(i.optional.length ? { cc: i.optional.join(',') } : {}), subject: c.subject, text: c.text, html: c.html, icalEvent: { method: 'REQUEST', content: c.ics } });
  return true;
}
