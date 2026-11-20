-- 038: โปรเจกต์มีช่างได้หลายคน · ประเภทงานไม่บังคับ · บันทึกเวลา/คนที่ติ๊กเสร็จแต่ละขั้นตอน — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ALTER COLUMN category DROP NOT NULL;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS tech_ids text[] NOT NULL DEFAULT '{}';
UPDATE projects SET tech_ids = ARRAY[owner_id] WHERE owner_id IS NOT NULL AND cardinality(tech_ids) = 0;
CREATE INDEX IF NOT EXISTS projects_tech_ids_idx ON projects USING gin (tech_ids);
ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS done_at timestamptz;
ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS done_by text REFERENCES users(id);
