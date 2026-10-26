-- 014: รูปหลักฐานของขั้นตอนโปรเจกต์ (เก็บรหัสรูปในตาราง photos) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS proof text;
