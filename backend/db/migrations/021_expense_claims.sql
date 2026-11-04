-- 021: ใบเบิกค่าเดินทาง (ค่าน้ำมัน/ทางด่วน/ที่จอดรถ) พร้อมรูปสลิปเป็นหลักฐาน — ช่างแนบ หัวหน้าทีม/ผู้ดูแลอนุมัติ · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS expense_claims (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES users(id),
  ticket_id     text REFERENCES tickets(id) ON DELETE SET NULL,
  kind          text NOT NULL DEFAULT 'fuel' CHECK (kind IN ('fuel','toll','parking','other')),
  spent_on      date NOT NULL,
  amount        numeric(10,2) NOT NULL CHECK (amount > 0),
  note          text,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  decided_by    text REFERENCES users(id),
  decided_at    timestamptz,
  decision_note text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS expense_claims_user_idx ON expense_claims(user_id, spent_on);
CREATE INDEX IF NOT EXISTS expense_claims_status_idx ON expense_claims(status, spent_on);
GRANT SELECT, INSERT, UPDATE, DELETE ON expense_claims TO guru_app;
-- Supabase เปิด RLS ให้ตารางใหม่อัตโนมัติ — แอปเชื่อมผ่านผู้ใช้ guru_app จึงปิดไว้เหมือนตารางอื่น
ALTER TABLE expense_claims DISABLE ROW LEVEL SECURITY;
