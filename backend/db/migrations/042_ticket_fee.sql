-- 042: เบี้ยเลี้ยงต่องาน (บาท ต่อช่างหนึ่งคน) ที่แอดมินระบุเองตอนมอบหมายงานที่ไม่ใช่ MA · ว่าง = ไม่มีเบี้ยเลี้ยง — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS fee integer CHECK (fee IS NULL OR (fee >= 0 AND fee <= 1000000));
