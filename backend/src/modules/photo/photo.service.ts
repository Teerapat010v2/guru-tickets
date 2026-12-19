import { randomBytes } from 'node:crypto';

// ลายเซ็นต้องเป็นไฟล์ PNG จริง: มี signature ของ PNG และ chunk IHDR ตามหลัง (ไม่ใช่แค่ข้อความที่หน้าตาคล้าย)
export const PNG_MAGIC = Buffer.from('89504e470d0a1a0a', 'hex');
export function validPng(sig) {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]{32,200000})$/.exec(sig);
  if (!m) return false;
  const b = Buffer.from(m[1], 'base64');
  return b.length >= 33 && b.subarray(0, 8).equals(PNG_MAGIC) && b.subarray(12, 16).toString('latin1') === 'IHDR';
}

/* รูปแนบ: หน้าเว็บย่อเป็น JPEG (ด้านยาว 1024px) แล้วส่งมาเป็น dataURL
   รหัสรูป = "เจ้าของ:ชนิด:สุ่ม" เพื่อผูกกับข้อมูลโดยไม่ต้องเพิ่มคอลัมน์ —
   t = รูปตอนเปิดงาน · c<id> = ความเห็น · w<id> = work log · r = ใบรายงาน (เจ้าของคือเลขงาน) · u = รูปโปรไฟล์ (รหัสผู้ใช้) · j = คำขอสมัคร (รหัสคำขอ) · p<id> = หลักฐานของขั้นตอนโปรเจกต์ · d<id> = รูปรายงานประจำวันโปรเจกต์ (เจ้าของคือรหัสโปรเจกต์) */
export const MAX_PHOTOS = 5;
export const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]{100,700000})$/;
export const PHOTO_ID = /^([\w-]{1,40}):([tcwrujpdxmaf])(\d{0,18}):[0-9a-f]{12}$/;   // f = ไฟล์ในแชทส่วนตัว · m = รูปในแชทส่วนตัว · a = เสียงในแชทส่วนตัว (เจ้าของ = "dm" ตรวจสิทธิ์จากข้อความ)
// คืนรายการ dataURL ที่ถูกต้อง · ไม่ส่งมา = [] · ผิดรูปแบบหรือเกินจำนวน = null
export function parsePhotos(v, max = MAX_PHOTOS) {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > max) return null;
  for (const p of v) {
    const m = typeof p === 'string' && JPEG.exec(p);
    if (!m || Buffer.from(m[1].slice(0, 8), 'base64').subarray(0, 3).toString('hex') !== 'ffd8ff') return null;
  }
  return v;
}
export async function savePhotos(q, owner, kind, list) {
  const ids = list.map(() => `${owner}:${kind}:${randomBytes(6).toString('hex')}`);
  for (let i = 0; i < ids.length; i++) await q.query('insert into photos (id, data) values ($1, $2)', [ids[i], list[i]]);
  return ids;
}

/* ข้อความเสียงในแชทส่วนตัว: หน้าเว็บอัดเป็น webm/ogg/mp4 แล้วส่งมาเป็น dataURL (ความยาวไม่เกิน 2 นาที ≈ ไม่เกิน 1.4MB) */
export const AUDIO = /^data:audio\/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(?:;codecs=[\w.,-]{1,40})?;base64,([A-Za-z0-9+/=]{100,1400000})$/;
export function validAudio(v: unknown): v is string { return typeof v === 'string' && AUDIO.test(v); }
export const DM_MEDIA = /^\[\[(img|aud):(dm:[ma]:[0-9a-f]{12})\]\]$/;   // ข้อความแชทที่เป็นรูป/เสียง = อ้างรหัสไฟล์ ไม่ใช่ข้อความ

/* ไฟล์แนบในแชทส่วนตัว (เอกสาร): จำกัดชนิดที่ปลอดภัย ไม่รับ html/js/exe · ส่งกลับเป็นไฟล์ดาวน์โหลดเท่านั้น (ไม่เปิดในหน้าเว็บ) */
export const FILE_TYPES = /^(application\/pdf|text\/plain|text\/csv|application\/zip|application\/msword|application\/vnd\.ms-(?:excel|powerpoint)|application\/vnd\.openxmlformats-officedocument\.[a-z.]{1,60})$/;
export const FILE = /^data:([\w/+.-]{3,100});base64,([A-Za-z0-9+/=]{4,3900000})$/;
export const validFile = (v: unknown): v is string => { const m = typeof v === 'string' && FILE.exec(v); return !!m && FILE_TYPES.test(m[1]); };
export const fileName = (v: unknown) => String(v ?? '').replace(/[\x00-\x1f[\]|:\/<>"?*]/g, '_').trim().slice(0, 80) || 'file';
export const DM_FILE = /^\[\[file:(dm:f:[0-9a-f]{12}):([^[\]\n]{1,80})\]\]$/;
