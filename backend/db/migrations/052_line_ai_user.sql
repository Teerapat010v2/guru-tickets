-- 052: ผู้ใช้ระบบของเอไอที่ตอบลูกค้าทาง LINE (ล็อกอินไม่ได้ ไม่ขึ้นในรายชื่อ) — รันด้วยบัญชี postgres รันซ้ำได้
INSERT INTO users (id, name, role, removed) VALUES ('ubot-ai', 'เอไอ LINE', 'admin', true) ON CONFLICT (id) DO NOTHING;
