-- 037: โปรเจกต์ไม่ต้องระบุบริษัทลูกค้า และใส่ที่อยู่/ลิงก์แผนที่เองได้ — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ALTER COLUMN customer_id DROP NOT NULL;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS location text;
