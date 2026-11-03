-- 015: ลิงก์แผนที่ของสถานที่ (เก็บแยกจากที่อยู่) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE sites ADD COLUMN IF NOT EXISTS map_url text;
