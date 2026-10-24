-- 011: ระยะทางที่ช่างไปหน้างาน (กม.) ต่อใบรายงาน — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE reports ADD COLUMN IF NOT EXISTS km numeric(7,1);

