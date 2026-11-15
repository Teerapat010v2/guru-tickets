-- 030: เรื่องจาก LINE ที่ .20 เก็บเองจาก webhook (ไม่พึ่งบอท) · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE line_cases ADD COLUMN IF NOT EXISTS src text NOT NULL DEFAULT 'bot';
CREATE INDEX IF NOT EXISTS line_cases_user_recent_idx ON line_cases (line_user_id, created_at DESC);
