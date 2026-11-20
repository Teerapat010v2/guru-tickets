-- 040: รายงานความคืบหน้าประจำวันของโปรเจกต์ (วันละหนึ่งฉบับต่อโปรเจกต์ · ส่งแล้วแจ้งลูกค้าของบริษัทและหัวหน้าทีม) — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS project_reports (
  id          bigserial PRIMARY KEY,
  project_id  text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  day         date NOT NULL,
  pct         int NOT NULL DEFAULT 0,
  done_text   text NOT NULL DEFAULT '',
  issue       text NOT NULL DEFAULT '',
  next_text   text NOT NULL DEFAULT '',
  photos      text[] NOT NULL DEFAULT '{}',
  by_user     text REFERENCES users(id),
  at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, day)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON project_reports TO guru_app;
GRANT USAGE, SELECT ON SEQUENCE project_reports_id_seq TO guru_app;
ALTER TABLE project_reports DISABLE ROW LEVEL SECURITY;
