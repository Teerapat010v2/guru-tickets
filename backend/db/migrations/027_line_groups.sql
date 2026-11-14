-- 027: กลุ่ม LINE ↔ บริษัท · เคสจาก LINE เก็บ groupId/ชื่อกลุ่ม — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS line_groups (
  group_id     text PRIMARY KEY,
  group_name   text,
  customer_id  text NOT NULL REFERENCES customers(id),
  created_by   text REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE line_cases ADD COLUMN IF NOT EXISTS group_id text;
ALTER TABLE line_cases ADD COLUMN IF NOT EXISTS group_name text;
GRANT SELECT, INSERT, UPDATE, DELETE ON line_groups TO guru_app;
ALTER TABLE line_groups DISABLE ROW LEVEL SECURITY;
