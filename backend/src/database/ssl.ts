// ฐานข้อมูลบนคลาวด์ (Supabase ฯลฯ) บังคับ SSL · เครื่องตัวเอง (localhost/ใน docker) ไม่ใช้
// ใบรับรองของ pooler ไม่อยู่ในรายชื่อที่ Node รู้จัก จึงเข้ารหัสแต่ไม่ตรวจชื่อผู้ออกใบรับรอง
export const sslFor = (host: string) => /^(localhost|127\.0\.0\.1|::1|postgres|db)$/.test(host) ? undefined : { rejectUnauthorized: false };
