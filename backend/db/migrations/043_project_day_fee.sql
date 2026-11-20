-- 043: ค่าเดินทาง/เบี้ยเลี้ยงโปรเจกต์ วันละกี่บาท (ต่อช่าง 1 คน ต่อวันที่ไปทำงานโปรเจกต์) แอดมินระบุเอง · ว่าง = ไม่มี — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ADD COLUMN IF NOT EXISTS day_fee integer CHECK (day_fee IS NULL OR (day_fee >= 0 AND day_fee <= 1000000));
