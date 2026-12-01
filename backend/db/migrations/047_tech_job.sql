-- 047: "งานช่าง" ที่ช่างบันทึกเอง (เจ้าของสั่ง 1 ธ.ค. 2026) — เบี้ยเลี้ยง 200 · ปิดงานไม่ต้องให้ลูกค้าเซ็น แต่ต้องมีรูปอย่างน้อย 2 รูป และเขียนงานที่ทำ
-- ไม่บังคับบริษัทลูกค้า แต่บังคับเลือกสาขา (ตาราง branches จาก migration 045) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS job_kind text CHECK (job_kind IS NULL OR job_kind IN ('tech'));
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS branch_id text REFERENCES branches(id) ON DELETE SET NULL;
-- งานช่างไม่มีบริษัทได้ (งานอื่นยังบังคับที่ API)
ALTER TABLE tickets ALTER COLUMN customer_id DROP NOT NULL;
