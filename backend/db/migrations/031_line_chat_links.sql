-- 031: ลิงก์ห้องแชท LINE OA ของลูกค้าแต่ละคน/กลุ่ม (LINE ไม่ให้สร้างจากรหัสผู้ใช้ จึงให้ทีมวางครั้งแรกแล้วระบบจำ) · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS line_chat_links (
  line_id     text PRIMARY KEY,
  url         text NOT NULL,
  updated_by  text REFERENCES users(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON line_chat_links TO guru_app;
ALTER TABLE line_chat_links DISABLE ROW LEVEL SECURITY;
