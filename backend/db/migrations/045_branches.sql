-- 045: สาขา (ทั่วไป ไม่ผูกบริษัทลูกค้า) — หัวหน้าทีม/ผู้ดูแลเพิ่ม/แก้ได้ที่เมนู "จัดการสาขา" · โปรเจกต์เลือกได้ว่าอยู่สาขาไหน — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS branches (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  address     text NOT NULL DEFAULT '',
  note        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON branches TO guru_app;
ALTER TABLE branches DISABLE ROW LEVEL SECURITY;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS branch_id text REFERENCES branches(id) ON DELETE SET NULL;
