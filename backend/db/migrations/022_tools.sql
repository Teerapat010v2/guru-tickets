-- เครื่องมือ (หน้า "ฉัน" ของทีมงาน): ลิงก์และไฟล์เล็กไว้ใช้งาน · scope team = ส่วนกลางของทีม (หัวหน้าทีม/ผู้ดูแลจัดการ) · scope user = ส่วนตัว (เห็นเฉพาะเจ้าของ)
CREATE TABLE IF NOT EXISTS tools (
  id          text PRIMARY KEY,
  scope       text NOT NULL CHECK (scope IN ('team','user')),
  owner_id    text NOT NULL REFERENCES users(id),
  title       text NOT NULL,
  url         text,
  file_name   text,
  file_type   text,
  file_size   integer,
  file_data   text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tools_scope_idx ON tools(scope, owner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON tools TO guru_app;
-- Supabase เปิด RLS ให้ตารางใหม่อัตโนมัติ — แอปเชื่อมผ่านผู้ใช้ guru_app จึงปิดไว้เหมือนตารางอื่น
ALTER TABLE tools DISABLE ROW LEVEL SECURITY;
