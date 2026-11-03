// หลายอีเมลในช่องเดียว (คั่นด้วย , ; หรือช่องว่าง/ขึ้นบรรทัด) → รายการอีเมลที่รูปแบบถูกต้อง ไม่ซ้ำ (ตัวพิมพ์เล็ก)
const OK = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
export const splitEmails = (v: unknown): string[] => [...new Set(String(v ?? '').split(/[,;\s]+/).map(s => s.trim().toLowerCase()).filter(s => OK.test(s)))];
