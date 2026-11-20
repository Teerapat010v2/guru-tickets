-- 041: บันทึกการส่งอีเมลรายงานความคืบหน้าโปรเจกต์ (PDF) ถึงผู้ติดต่อลูกค้า — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE project_reports ADD COLUMN IF NOT EXISTS mailed_at timestamptz;
ALTER TABLE project_reports ADD COLUMN IF NOT EXISTS mailed_to text[] NOT NULL DEFAULT '{}';
