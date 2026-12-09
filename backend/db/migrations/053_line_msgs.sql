-- 053: ข้อความ + สติกเกอร์ที่ส่งหาลูกค้าตอนช่างกดรับงาน/เสร็จงาน (แก้ได้ในหน้า LINE · เก็บเป็น JSON เพิ่มรายการใหม่ภายหลังไม่ต้อง migrate อีก) · ว่าง = ค่าเริ่มต้นในโค้ด · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE bot_settings ADD COLUMN IF NOT EXISTS msgs jsonb NOT NULL DEFAULT '{}'::jsonb;
