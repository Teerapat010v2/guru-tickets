-- 054: "งานพิเศษ" (job_kind = 'special') — ช่าง/แอดมินบันทึกเอง ใส่ค่างานเอง ปิดงานทันที ไม่ต้องเซ็นรับ · ไม่บังคับบริษัท/สาขา/สถานที่
-- รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE tickets DROP CONSTRAINT IF EXISTS tickets_job_kind_check;
ALTER TABLE tickets ADD CONSTRAINT tickets_job_kind_check CHECK (job_kind IS NULL OR job_kind IN ('tech', 'special'));
