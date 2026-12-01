-- 047: "งานช่าง" ที่ช่างบันทึกเอง (เจ้าของสั่ง 1 ธ.ค. 2026) — เบี้ยเลี้ยง 200 · ปิดงานไม่ต้องให้ลูกค้าเซ็น แต่ต้องมีรูปอย่างน้อย 2 รูป และเขียนงานที่ทำ
-- รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS job_kind text CHECK (job_kind IS NULL OR job_kind IN ('tech'));
