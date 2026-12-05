-- 049: เบี้ยเลี้ยงโปรเจกต์แยกรายช่าง (เจ้าของสั่ง) — {"รหัสช่าง": บาทต่อวัน} · ช่างที่ไม่มีในรายการใช้ day_fee ของโปรเจกต์ (migration 043) · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ADD COLUMN IF NOT EXISTS tech_fees jsonb NOT NULL DEFAULT '{}'::jsonb;
