/* นำเข้านัดจากไฟล์ปฏิทิน Outlook (.ics / .csv) — ฟังก์ชันล้วน ไม่แตะหน้าจอ (ทดสอบด้วย tools/test-calimport.mjs)
   ผลลัพธ์ = นัดแบบเดียวกับ "นัดของฉัน" (วันที่ + เวลาเริ่ม/จบ ในเวลาของเครื่องนี้) · นัดที่ทำซ้ำ (RRULE) กางเป็นรายวันในช่วงที่กำหนด */

interface RawEv { uid: string; title: string; note: string; sd: string; st: string | null; ed: string; et: string | null; allDay: boolean; rrule?: string; exdates: string[]; recId?: string; }
interface ImpEv { id: string; uid: string; date: string; from: string; to: string; title: string; note: string; remind: number; src: 'outlook'; }

// ออฟเซ็ตของโซนเวลาที่ Outlook ใช้บ่อย (นาทีจาก UTC · เฉพาะโซนที่ไม่มีเวลาออมแสง) — โซนอื่นถือว่าเป็นเวลาของเครื่องนี้
const TZ_MIN = { 'SE Asia Standard Time': 420, 'Asia/Bangkok': 420, 'UTC': 0, 'Etc/UTC': 0, 'GMT Standard Time': 0, 'Greenwich Standard Time': 0, 'China Standard Time': 480, 'Asia/Shanghai': 480,
  'Singapore Standard Time': 480, 'Asia/Singapore': 480, 'Taipei Standard Time': 480, 'India Standard Time': 330, 'Asia/Kolkata': 330, 'Tokyo Standard Time': 540, 'Asia/Tokyo': 540, 'Korea Standard Time': 540, 'Asia/Seoul': 540 };

const pad2 = (n: number) => String(n).padStart(2, '0');
const ymdOf = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const hmOf = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/* บรรทัดที่ถูกพับ (ขึ้นต้นด้วยช่องว่าง/แท็บ) ต่อกับบรรทัดก่อนหน้า */
function icsLines(text: string): string[] {
  const out: string[] = [];
  for (const l of text.replace(/\r\n?/g, '\n').split('\n')) { if (/^[ \t]/.test(l) && out.length) out[out.length - 1] += l.slice(1); else out.push(l); }
  return out;
}
const icsUnescape = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

/* ค่าวันที่-เวลา เช่น 20261103T090000Z / TZID=SE Asia Standard Time:20261103T090000 / VALUE=DATE:20261103 → {date,time} ตามเวลาของเครื่องนี้ */
function icsDate(params: string, value: string): { d: string; t: string | null } | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return { d: `${m[1]}-${m[2]}-${m[3]}`, t: null };
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z?)$/);
  if (!m) return null;
  const [y, mo, da, h, mi] = [+m[1], +m[2], +m[3], +m[4], +m[5]];
  const tz = (params.match(/TZID=([^;:]+)/i) || [])[1]?.replace(/^"|"$/g, '');
  let local: Date;
  if (m[7] === 'Z') local = new Date(Date.UTC(y, mo - 1, da, h, mi));
  else if (tz && TZ_MIN[tz] !== undefined) local = new Date(Date.UTC(y, mo - 1, da, h, mi) - TZ_MIN[tz] * 60000);
  else local = new Date(y, mo - 1, da, h, mi);   // ไม่มีโซน/ไม่รู้จัก = เวลาท้องถิ่น
  return { d: ymdOf(local), t: hmOf(local) };
}

function parseIcs(text: string): RawEv[] {
  const evs: RawEv[] = [];
  let cur: any = null, depth = 0;
  for (const line of icsLines(text)) {
    if (line === 'BEGIN:VEVENT') { cur = { uid: '', title: '', note: '', exdates: [] }; depth = 0; continue; }
    if (!cur) continue;
    if (/^BEGIN:/.test(line)) { depth++; continue; }          // VALARM ฯลฯ ภายในนัด ข้าม
    if (/^END:/.test(line)) {
      if (depth > 0) { depth--; continue; }
      if (line === 'END:VEVENT') {
        if (cur.sd && cur.cancelled !== true) {
          const allDay = cur.st === null;
          if (!cur.ed) { cur.ed = cur.sd; cur.et = cur.st; }
          evs.push({ uid: cur.uid || `${cur.sd}-${cur.title}`, title: cur.title || '(ไม่มีหัวข้อ)', note: [cur.note, cur.loc ? `สถานที่: ${cur.loc}` : ''].filter(Boolean).join('\n'), sd: cur.sd, st: cur.st, ed: cur.ed, et: cur.et, allDay, rrule: cur.rrule, exdates: cur.exdates, recId: cur.recId });
        }
        cur = null;
      }
      continue;
    }
    if (depth > 0) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const head = line.slice(0, i), val = line.slice(i + 1), name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
    if (name === 'UID') cur.uid = val.trim();
    else if (name === 'SUMMARY') cur.title = icsUnescape(val).trim();
    else if (name === 'DESCRIPTION') cur.note = icsUnescape(val).trim();
    else if (name === 'LOCATION') { const loc = icsUnescape(val).trim(); if (loc) cur.loc = loc; }
    else if (name === 'STATUS' && /CANCELLED/i.test(val)) cur.cancelled = true;
    else if (name === 'RRULE') cur.rrule = val.trim();
    else if (name === 'DTSTART') { const r = icsDate(params, val); if (r) { cur.sd = r.d; cur.st = r.t; } }
    else if (name === 'DTEND') { const r = icsDate(params, val); if (r) { cur.ed = r.d; cur.et = r.t; } }
    else if (name === 'EXDATE') for (const p of val.split(',')) { const r = icsDate(params, p); if (r) cur.exdates.push(`${r.d}|${r.t ?? ''}`); }
    else if (name === 'RECURRENCE-ID') { const r = icsDate(params, val); if (r) cur.recId = `${r.d}|${r.t ?? ''}`; }
  }
  return evs;
}

/* CSV ที่ Outlook ส่งออก (หัวตารางภาษาอังกฤษ): Subject, Start Date, Start Time, End Date, End Time, All day event, Description, Location */
function csvRows(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], f = '', q = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
    else f += c;
  }
  row.push(f); if (row.some(x => x !== '')) rows.push(row);
  return rows;
}
function parseOutlookCsv(text: string): RawEv[] {
  const rows = csvRows(text); if (rows.length < 2) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex(h => names.includes(h));
  const iS = col('subject'), iSD = col('start date'), iST = col('start time'), iED = col('end date'), iET = col('end time'), iAD = col('all day event'), iDe = col('description'), iLo = col('location');
  if (iS < 0 || iSD < 0) throw new Error('ไม่ใช่ไฟล์ปฏิทินที่ส่งออกจาก Outlook (ไม่พบหัวคอลัมน์ Subject / Start Date)');
  // ลำดับวัน/เดือน: ดูจากข้อมูลจริง (ตัวเลขตัวแรกเกิน 12 = วัน/เดือน, ตัวที่สองเกิน 12 = เดือน/วัน) ไม่ชัดเจนถือเป็น วัน/เดือน (ไทย)
  const dates = rows.slice(1).flatMap(r => [r[iSD], iED >= 0 ? r[iED] : ''].filter(Boolean));
  let mdy = false;
  for (const d of dates) { const p = d.split(/[\/.-]/).map(Number); if (p.length === 3) { if (p[0] > 12) { mdy = false; break; } if (p[1] > 12) { mdy = true; break; } } }
  const toYmd = (s: string) => {
    const p = s.trim().split(/[\/.-]/).map(Number); if (p.length !== 3 || p.some(isNaN)) return '';
    let [a, b, y] = p; if (a > 1000) [a, b, y] = [p[2], p[1], p[0]];   // YYYY-MM-DD
    const [mo, da] = a > 1000 ? [b, y] : mdy ? [a, b] : [b, a];
    const yr = (a > 1000 ? a : y) > 2400 ? (a > 1000 ? a : y) - 543 : (a > 1000 ? a : y);   // ปี พ.ศ. → ค.ศ.
    return `${yr}-${pad2(mo)}-${pad2(da)}`;
  };
  const toHm = (s: string) => {
    const m = (s || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i); if (!m) return null;
    let h = +m[1]; if (m[3]) { h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0); }
    return `${pad2(h)}:${m[2]}`;
  };
  const out: RawEv[] = [];
  rows.slice(1).forEach((r, n) => {
    const sd = toYmd(r[iSD] || ''); if (!sd) return;
    const allDay = iAD >= 0 && /^(true|yes|ใช่|จริง)$/i.test((r[iAD] || '').trim());
    const ed = (iED >= 0 && toYmd(r[iED] || '')) || sd;
    const st = allDay ? null : toHm(r[iST] || '') || '09:00', et = allDay ? null : toHm(iET >= 0 ? r[iET] : '') || st;
    const note = [iDe >= 0 ? (r[iDe] || '').trim() : '', iLo >= 0 && r[iLo] ? `สถานที่: ${r[iLo].trim()}` : ''].filter(Boolean).join('\n');
    // allDay ของ CSV: วันสิ้นสุดเป็นวันสุดท้ายแบบรวมวัน (ต่างจาก ICS ที่ไม่รวม) จึงบวก 1 วันให้ตรงกัน
    const edx = allDay ? ymdOf(new Date(new Date(ed + 'T00:00').getTime() + 86400000)) : ed;
    out.push({ uid: `csv-${sd}-${st ?? 'ad'}-${(r[iS] || '').trim()}-${n}`, title: (r[iS] || '').trim() || '(ไม่มีหัวข้อ)', note, sd, st, ed: edx, et, allDay, exdates: [] });
  });
  return out;
}

const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const addDays = (d: string, n: number) => ymdOf(new Date(new Date(d + 'T00:00').getTime() + n * 86400000));
const dayDiff = (a: string, b: string) => Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / 86400000);

/* วันที่เริ่มของทุกครั้งที่นัดเกิดขึ้น (กางจาก RRULE แบบพื้นฐาน: DAILY/WEEKLY/MONTHLY/YEARLY + INTERVAL/COUNT/UNTIL/BYDAY(สัปดาห์)) */
function occurrences(e: RawEv, from: string, to: string): string[] {
  if (!e.rrule) return [e.sd];
  const r: any = Object.fromEntries(e.rrule.split(';').map(p => p.split('=')));
  const freq = r.FREQ, step = Math.max(1, +r.INTERVAL || 1), count = r.COUNT ? +r.COUNT : Infinity;
  let until = to; if (r.UNTIL) { const u = icsDate('', r.UNTIL.length === 8 ? r.UNTIL : r.UNTIL); if (u && u.d < until) until = u.d; }
  const out: string[] = []; let made = 0;
  const push = (d: string) => { if (d < e.sd) return false; made++; if (made > count) return true; if (d > until) return true; if (d >= from) out.push(d); return false; };
  const start = new Date(e.sd + 'T00:00');
  if (freq === 'DAILY') { for (let i = 0; i < 4000; i++) { if (push(addDays(e.sd, i * step))) break; } }
  else if (freq === 'WEEKLY') {
    const days = r.BYDAY ? String(r.BYDAY).split(',').map(x => DOW[x.slice(-2)]).filter(x => x !== undefined) : [start.getDay()];
    const wk0 = addDays(e.sd, -start.getDay());   // วันอาทิตย์ของสัปดาห์แรก
    outer: for (let w = 0; w < 1000; w++) for (const d of [...days].sort((a, b) => a - b)) { if (push(addDays(wk0, w * 7 * step + d))) break outer; }
  } else if (freq === 'MONTHLY') {
    for (let i = 0; i < 400; i++) { const d = new Date(start.getFullYear(), start.getMonth() + i * step, start.getDate()); if (d.getDate() !== start.getDate()) continue; if (push(ymdOf(d))) break; }
  } else if (freq === 'YEARLY') {
    for (let i = 0; i < 100; i++) { const d = new Date(start.getFullYear() + i * step, start.getMonth(), start.getDate()); if (d.getDate() !== start.getDate()) continue; if (push(ymdOf(d))) break; }
  } else return [e.sd];   // รูปแบบอื่น: นำเข้าแค่ครั้งแรก
  return out;
}

const hash32 = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/* กางนัดดิบเป็นนัดรายวัน เฉพาะช่วง [from,to] (YYYY-MM-DD) · นัดคร่อมวันถูกแยกเป็นรายวัน (สูงสุด 31 วัน) */
function expandEvents(raw: RawEv[], from: string, to: string): ImpEv[] {
  const out: ImpEv[] = [];
  const replaced = new Set(raw.filter(e => e.recId).map(e => `${e.uid}|${e.recId}`));   // นัดที่ถูกแก้เฉพาะครั้ง แทนครั้งเดิมของนัดหลัก
  for (const e of raw) {
    const dur = e.allDay ? Math.max(1, dayDiff(e.sd, e.ed)) - 1 : dayDiff(e.sd, e.ed);   // จำนวนวันที่ต่อจากวันแรก
    for (const sd of occurrences(e, addDays(from, -Math.min(40, dur)), to)) {
      if (e.rrule && (e.exdates.includes(`${sd}|${e.st ?? ''}`) || replaced.has(`${e.uid}|${sd}|${e.st ?? ''}`))) continue;
      for (let k = 0; k <= Math.min(dur, 30); k++) {
        const date = addDays(sd, k); if (date < from || date > to) continue;
        const first = k === 0, last = k === dur;
        const f = e.allDay ? '00:00' : first ? (e.st as string) : '00:00', t = e.allDay ? '23:59' : last ? ((e.et as string) || '') : '23:59';
        out.push({ id: `O${hash32(`${e.uid}|${date}|${f}`)}`, uid: e.uid, date, from: f, to: t && t > f ? t : '', title: e.title, note: e.note, remind: -1, src: 'outlook' });
      }
    }
  }
  return out.sort((a, b) => (a.date + a.from < b.date + b.from ? -1 : 1));
}

/* อ่านไฟล์ที่เลือก (.ics หรือ .csv) → นัดรายวันในช่วงที่กำหนด */
function importCalendarText(name: string, text: string, from: string, to: string): ImpEv[] {
  const raw = /\.csv$/i.test(name) || (!/BEGIN:VCALENDAR/i.test(text) && /subject/i.test(text.split('\n')[0] || '')) ? parseOutlookCsv(text) : parseIcs(text);
  if (!raw.length) throw new Error('ไม่พบนัดในไฟล์นี้ — ใช้ไฟล์ .ics หรือ .csv ที่ส่งออกจาก Outlook');
  return expandEvents(raw, from, to);
}
