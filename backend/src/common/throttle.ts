import { LOCK_MS } from '../config.ts';

// ตัวนับครั้งที่ล้มเหลวในหน่วยความจำ: key → { n, at } · หมดอายุเมื่อครบ LOCK_MS นับจากครั้งล่าสุด
// shortcut: อยู่ใน process เดียว รีสตาร์ตแล้วหาย — หลาย instance ต้องย้ายไปฐานข้อมูลหรือ Redis
export type Fails = Map<string, { n: number; at: number }>;

export const lockedOut = (m: Fails, key: string, max: number, now = Date.now()) => {
  const x = m.get(key);
  return !!x && x.n >= max && now - x.at < LOCK_MS;
};

export function bump(m: Fails, key: string, now = Date.now()) {
  const x = m.get(key);
  m.set(key, { n: (x && now - x.at < LOCK_MS ? x.n : 0) + 1, at: now });
  if (m.size > 10000) for (const [k, v] of m) if (now - v.at >= LOCK_MS) m.delete(k);   // กันตารางโตไม่จำกัดเมื่อถูกยิงด้วยอีเมล/IP ปลอมจำนวนมาก
}
