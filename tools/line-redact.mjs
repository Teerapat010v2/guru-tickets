/* ตัดรหัสผ่าน / OTP / เลขรีโมท (RustDesk, AnyDesk, TeamViewer) ออกจากแชทก่อนเก็บลงระบบ — ตามเอกสารขั้นตอน LINE → ทิกเก็ต ข้อ 9
   prevAsked = ข้อความก่อนหน้าขอรหัส/ไอดี (ข้อความนี้ที่เป็นคำเดียวจึงน่าจะเป็นรหัส) */
export const CUT = '[ตัดรหัสออก]';
const KW = '(?<![A-Za-z])(?:รหัสผ่าน|รหัสเข้าเครื่อง|รหัสเครื่อง|รหัส|พาสเวิร์ด|พาสเวิด|พาส|password|passwd|pass|pwd|otp|pin|ไอดี|id|rustdesk|anydesk|teamviewer|team viewer)(?![A-Za-z])';
const VAL = '(\\d[\\d \\-]{4,16}\\d|[\\x21-\\x7E]*\\d[\\x21-\\x7E]*)';
const KV = new RegExp(`(${KW}\\s*(?:คือ|ครับ|ค่ะ|คะ|is|:|=|：)?\\s*)${VAL}`, 'gi');
const REMOTE = /rustdesk|anydesk|teamviewer|team viewer|รีโมท|remote/i, ASK = new RegExp(`${KW}|เลขรีโมท|ขอเลข`, 'i');
const LONGNUM = /(?<![\d])(?!0\d{8,9}(?!\d))\d(?:[ \-]?\d){7,10}(?![\d])/g;   // เลข 8–11 หลัก (เว้นวรรค/ขีดได้) ที่ไม่ใช่เบอร์โทร 0xxxxxxxxx
const PWKW = /รหัสผ่าน|รหัส|พาส|(?<![A-Za-z])(?:password|passwd|pass|pwd|otp|pin)(?![A-Za-z])/i;
export function redact(text, prevAsked = false) {
  const all = String(text ?? '');
  if (!all || all.startsWith('[ส่ง')) return all;
  // ลิงก์ (เช่น ลิงก์ดาวน์โหลด RustDesk) ไม่แตะ — ตัดเฉพาะข้อความส่วนอื่น
  if (/https?:\/\//i.test(all)) return all.split(/(https?:\/\/\S+)/i).map((p, i) => i % 2 ? p : redactPart(p, false)).join('');
  return redactPart(all, prevAsked);
}
function redactPart(s, prevAsked) {
  if (!s.trim()) return s;
  s = s.replace(KV, (m, k, v) => /^(?:\d{1,2}|20\d\d)$/.test(v.trim()) ? m : k + CUT);   // คำว่า รหัส/password/OTP/ID ตามด้วยค่า
  const alone = s.trim();
  if (/^\d(?:[ \-]?\d){7,10}$/.test(alone) && !/^0\d{8,9}$/.test(alone.replace(/[ \-]/g, ''))) return CUT;   // ส่งมาแต่เลขยาว ๆ = เลขรีโมท
  if (prevAsked && /^[\x21-\x7E]{3,40}$/.test(alone) && /\d/.test(alone)) return CUT;   // ตอบรหัสต่อจากที่ถูกขอ
  if (REMOTE.test(s)) s = s.replace(LONGNUM, CUT);
  if (PWKW.test(s)) s = s.replace(/(?<![\w@#$%&*!.-])(?:\d{4,}|[\x21-\x7E]*[@#$%&*!][\x21-\x7E]*\d[\x21-\x7E]*|[\x21-\x7E]*\d[\x21-\x7E]*[@#$%&*!][\x21-\x7E]*)(?![\w@#$%&*!.-])/g, v => /^(?:19|20)\d\d$/.test(v) ? v : CUT);   // ข้อความพูดถึงรหัสผ่าน: เลขล้วน ≥4 หลัก หรือคำที่มีทั้งตัวเลขและสัญลักษณ์
  return s;
}
export const asksSecret = text => ASK.test(String(text ?? ''));
