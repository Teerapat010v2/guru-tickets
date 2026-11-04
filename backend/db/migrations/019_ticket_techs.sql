-- 019: งานหนึ่งงานมีช่างได้หลายคน (งาน MA ไปด้วยกัน) — ช่างทุกคนในงานรวมช่างหลัก (tickets.assignee_id) · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS ticket_techs (
  ticket_id text NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES users(id),
  PRIMARY KEY (ticket_id, user_id)
);
CREATE INDEX IF NOT EXISTS ticket_techs_user_idx ON ticket_techs(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_techs TO guru_app;
-- Supabase เปิด Row Level Security ให้ตารางใหม่อัตโนมัติ — แอปเชื่อมต่อผ่านผู้ใช้ guru_app (ไม่ใช่ Data API) จึงปิดไว้เหมือนตารางอื่น ไม่งั้นบันทึกไม่ได้ (new row violates row-level security policy)
ALTER TABLE ticket_techs DISABLE ROW LEVEL SECURITY;
