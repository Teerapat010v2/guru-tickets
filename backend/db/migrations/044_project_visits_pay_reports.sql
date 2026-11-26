-- 044: (1) รายงานประจำวันโปรเจกต์ได้หลายคนต่อวัน (คนละฉบับ) · (2) บันทึกว่าใครมาทำงานโปรเจกต์วันไหน
--      (3) รายงานยอดเงินช่างที่เซ็นแล้ว (ช่างเซ็น → หัวหน้าทีมเซ็นอนุมัติในแอป → ลายเซ็นไปอยู่ใน PDF)
--      (4) แอดมินเอางานที่เสร็จแล้วออกจากประวัติ/ยอดเงินของช่างรายคน — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE project_reports DROP CONSTRAINT IF EXISTS project_reports_project_id_day_key;
CREATE UNIQUE INDEX IF NOT EXISTS project_reports_pid_day_by ON project_reports (project_id, day, by_user);

CREATE TABLE IF NOT EXISTS project_visits (
  id          bigserial PRIMARY KEY,
  project_id  text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id),
  day         date NOT NULL,
  note        text NOT NULL DEFAULT '',
  by_user     text REFERENCES users(id),
  at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id, day)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON project_visits TO guru_app;
GRANT USAGE, SELECT ON SEQUENCE project_visits_id_seq TO guru_app;
ALTER TABLE project_visits DISABLE ROW LEVEL SECURITY;
-- ประวัติเดิม: คนที่ติ๊กขั้นตอนหรือเขียนรายงานประจำวัน = มาทำงานวันนั้น
INSERT INTO project_visits (project_id, user_id, day, by_user, at)
  SELECT project_id, done_by, (done_at AT TIME ZONE 'Asia/Bangkok')::date, done_by, done_at FROM project_tasks WHERE done AND done_by IS NOT NULL AND done_at IS NOT NULL
  ON CONFLICT DO NOTHING;
INSERT INTO project_visits (project_id, user_id, day, by_user, at)
  SELECT project_id, by_user, day, by_user, at FROM project_reports WHERE by_user IS NOT NULL
  ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS pay_reports (
  id          bigserial PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id),
  day_from    date NOT NULL,
  day_to      date NOT NULL,
  total       integer NOT NULL DEFAULT 0,
  tech_sig    text NOT NULL,
  tech_at     timestamptz NOT NULL DEFAULT now(),
  lead_id     text REFERENCES users(id),
  lead_sig    text,
  lead_at     timestamptz,
  mailed_at   timestamptz,
  UNIQUE (user_id, day_from, day_to)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON pay_reports TO guru_app;
GRANT USAGE, SELECT ON SEQUENCE pay_reports_id_seq TO guru_app;
ALTER TABLE pay_reports DISABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS ticket_tech_excl (
  ticket_id   text NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id),
  by_user     text REFERENCES users(id),
  at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ticket_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_tech_excl TO guru_app;
ALTER TABLE ticket_tech_excl DISABLE ROW LEVEL SECURITY;
