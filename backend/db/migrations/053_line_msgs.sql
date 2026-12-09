-- 053: ข้อความที่ส่งหาลูกค้าตอนช่างกดรับงาน/กดเสร็จงาน (แก้ได้ในหน้า LINE) · ว่าง = ใช้ "ครับผม" · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE bot_settings ADD COLUMN IF NOT EXISTS claim_text text;
ALTER TABLE bot_settings ADD COLUMN IF NOT EXISTS done_text text;
