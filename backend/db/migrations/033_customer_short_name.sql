-- 033: ตัวย่อบริษัทลูกค้า (ใช้เดาบริษัทจากชื่อ LINE / ชื่อกลุ่ม เช่น "Jellie - GCF") · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS short_name text;
