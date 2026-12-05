-- 024: ชื่อภาษาอังกฤษของผู้ใช้ (ใช้ในอีเมลและใบรายงานภาษาอังกฤษ ว่าง = ใช้ชื่อไทย) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE users ADD COLUMN IF NOT EXISTS eng_name text;
