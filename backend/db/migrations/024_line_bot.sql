-- 024: เคสที่บอท LINE ส่งเข้าระบบ · ผู้ใช้ระบบของบอท (ล็อกอินไม่ได้ ไม่ขึ้นในรายชื่อ) · จำว่า LINE คนไหนเป็นของบริษัทไหน — รันด้วยบัญชี postgres รันซ้ำได้
INSERT INTO users (id, name, role, removed) VALUES ('ubot-line', 'LINE Bot', 'admin', true) ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS line_contacts (
  line_user_id text PRIMARY KEY,
  customer_id  text NOT NULL REFERENCES customers(id),
  display_name text,
  created_by   text REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS line_cases (
  id           text PRIMARY KEY,
  line_user_id text NOT NULL,
  display_name text,
  company_text text,
  customer_id  text REFERENCES customers(id),
  subject      text NOT NULL,
  detail       text,
  category     text NOT NULL DEFAULT 'other',
  priority     text NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent','high','medium','low')),
  ai_note      text,
  photos       jsonb NOT NULL DEFAULT '[]',
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','created','rejected')),
  ticket_id    text REFERENCES tickets(id),
  decided_by   text REFERENCES users(id),
  decided_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS line_cases_status_idx ON line_cases(status, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON line_contacts, line_cases TO guru_app;
ALTER TABLE line_contacts DISABLE ROW LEVEL SECURITY;
ALTER TABLE line_cases DISABLE ROW LEVEL SECURITY;
