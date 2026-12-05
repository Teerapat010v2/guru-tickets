-- 050: เบี้ยเลี้ยง On-site MA ของสถานที่/สาขาลูกค้า (เจ้าของสั่ง) — สาขาที่ไกลตั้งค่าเองได้ · ว่าง = ใช้ค่าของบริษัท (customers.onsite_fee) · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE sites ADD COLUMN IF NOT EXISTS onsite_fee integer CHECK (onsite_fee IS NULL OR (onsite_fee >= 0 AND onsite_fee <= 1000000));
