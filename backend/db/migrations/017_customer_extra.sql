-- 017: ข้อมูลเพิ่มของบริษัทลูกค้า: ชื่อภาษาอังกฤษ เว็บไซต์ ค่าเบี้ยเลี้ยง On-site (บาทต่อครั้ง) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS eng_name text;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS onsite_fee integer;
