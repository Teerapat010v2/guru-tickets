-- รวม migration 002–007 ไว้รันครั้งเดียวใน pgAdmin (Query Tool ของฐาน guru_desk ด้วยบัญชี postgres)
-- ทุกคำสั่งรันซ้ำได้ปลอดภัย (IF NOT EXISTS / DROP IF EXISTS) ถ้าเคยรันบางไฟล์แล้วก็ไม่เสียหาย

-- ===== 002_schedule.sql =====
-- วางแผนงานในปฏิทิน: วันที่และช่วงเวลาที่ทีมวางไว้ให้งาน (ตารางเดิมมีอยู่แล้ว เพิ่มคอลัมน์เท่านั้น)
-- รันด้วยผู้ใช้ postgres (เจ้าของฐานข้อมูล) ใน pgAdmin หรือ psql — แอปรันเองไม่ได้เพราะไม่มีสิทธิ์ ALTER
-- รันซ้ำได้ (ใช้ IF NOT EXISTS)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS planned_on date;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS planned_from time;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS planned_to time;
ALTER TABLE tickets DROP CONSTRAINT IF EXISTS tickets_planned_range;
ALTER TABLE tickets ADD CONSTRAINT tickets_planned_range CHECK (planned_from IS NULL OR planned_to IS NULL OR planned_from < planned_to);
-- สิทธิ์ให้แอป (guru_app) ยังใช้ได้เหมือนเดิม เพราะเป็นการเพิ่มคอลัมน์ในตารางที่มีสิทธิ์อยู่แล้ว

-- ===== 003_work_mode.sql =====
-- 003: รูปแบบการทำงาน — ไปหน้างาน (onsite, ค่าเริ่มต้น) หรือรีโมท (remote)
-- รันในฐานข้อมูล guru_desk ด้วยสิทธิ์ postgres (แอป guru_app ไม่มีสิทธิ์ DDL)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS work_mode text NOT NULL DEFAULT 'onsite';
ALTER TABLE tickets DROP CONSTRAINT IF EXISTS tickets_work_mode_check;
ALTER TABLE tickets ADD CONSTRAINT tickets_work_mode_check CHECK (work_mode IN ('onsite','remote'));

-- ===== 004_ma_checklist.sql =====
-- 004: เช็กลิสต์งาน MA ในใบรายงาน (ฮาร์ดแวร์ + เครื่องผู้ใช้) เก็บเป็น JSON
-- รันในฐานข้อมูล guru_desk ด้วยสิทธิ์ postgres (แอป guru_app ไม่มีสิทธิ์ DDL)
ALTER TABLE reports ADD COLUMN IF NOT EXISTS checklist jsonb;

-- ===== 005_recovery_and_ma_schedule.sql =====
-- 005: ลืมรหัสผ่าน (โทเคนรีเซ็ตใช้ครั้งเดียว หมดอายุ) + ตารางงาน MA ประจำเดือน
-- รันในฐานข้อมูล guru_desk ด้วยสิทธิ์ postgres (แอป guru_app ไม่มีสิทธิ์ DDL) — ถ้า role แอปชื่ออื่น ให้แก้ชื่อในบรรทัด GRANT

-- โทเคนรีเซ็ตรหัสผ่าน: เก็บเฉพาะแฮช ใช้ได้ครั้งเดียว (used_at) และมีวันหมดอายุ
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets(user_id);

-- ตารางงาน MA ที่ซ้ำทุกเดือน: วันที่ของเดือน (เดือนที่ไม่มีวันนั้นใช้วันสุดท้ายของเดือน) ผู้รับผิดชอบ และเปิด/พัก
CREATE TABLE IF NOT EXISTS ma_schedules (
  id          bigserial PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers(id),
  site_id     text REFERENCES sites(id),
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  day_of_month integer NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  start_time  time,
  priority    text NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent','high','medium','low')),
  assignee_id text REFERENCES users(id),
  active      boolean NOT NULL DEFAULT true,
  created_by  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- งานที่สร้างจากตารางแล้ว: (ตาราง, เดือน) ซ้ำไม่ได้ — กันสร้างงานซ้ำแม้เซิร์ฟเวอร์รีสตาร์ตหรือมีหลายตัวรัน
CREATE TABLE IF NOT EXISTS ma_runs (
  schedule_id bigint NOT NULL REFERENCES ma_schedules(id) ON DELETE CASCADE,
  ym          text   NOT NULL,                 -- เช่น 2026-10
  ticket_id   text   REFERENCES tickets(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (schedule_id, ym)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON password_resets, ma_schedules, ma_runs TO guru_app;
GRANT USAGE, SELECT ON SEQUENCE ma_schedules_id_seq TO guru_app;

-- ===== 006_nickname.sql =====
-- ชื่อเล่น (แสดงแทนชื่อเต็มในที่แคบ) — รันด้วยบัญชี postgres ใน pgAdmin
alter table users add column if not exists nickname text;

-- ===== 007_line.sql =====
-- ผูกบัญชีผู้ใช้กับ LINE (ส่งแจ้งเตือนเข้า LINE) — รันด้วยบัญชี postgres ใน pgAdmin
alter table users add column if not exists line_user_id text unique;

-- ===== 008_mailed.sql =====
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'reports' AND column_name = 'mailed_at') THEN
    ALTER TABLE reports ADD COLUMN mailed_at timestamptz;
    ALTER TABLE reports ADD COLUMN mailed_by text;
    UPDATE reports SET mailed_at = at, mailed_by = by_user;   -- ใบรายงานเก่าถือว่าจัดการแล้ว (ทำเฉพาะตอนสร้างคอลัมน์ครั้งแรก — รันซ้ำปลอดภัย ไม่ล้างรายการค้างส่ง)
  END IF;
END $$;

-- ===== 009_partners.sql =====
CREATE TABLE IF NOT EXISTS partners (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  contact    text NOT NULL DEFAULT '',
  phone      text,
  email      text,
  note       text NOT NULL DEFAULT '',
  removed    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON partners TO guru_app;

-- ===== 010_assets.sql =====
CREATE TABLE IF NOT EXISTS assets (
  id          text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers(id),
  site_id     text REFERENCES sites(id),
  type        text NOT NULL CHECK (type IN ('computer','laptop','printer','network','server','cctv','other')),
  name        text NOT NULL,                      -- ยี่ห้อ/รุ่น เช่น Dell OptiPlex 3080
  serial      text NOT NULL DEFAULT '',           -- Serial / Asset tag
  used_by     text NOT NULL DEFAULT '',           -- ใครใช้
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','repair','retired')),
  note        text NOT NULL DEFAULT '',
  removed     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assets_customer_idx ON assets(customer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON assets TO guru_app;

-- ===== 011_km.sql =====
-- 011: ระยะทางที่ช่างไปหน้างาน (กม.) ต่อใบรายงาน — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE reports ADD COLUMN IF NOT EXISTS km numeric(7,1);

-- ===== 012_specs.sql =====
-- 012: เครื่องตรวจสเปคอัตโนมัติ — คีย์ของแต่ละอุปกรณ์ + ข้อมูลสเปคล่าสุดที่เครื่องส่งมา — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE assets ADD COLUMN IF NOT EXISTS collect_key text;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS specs jsonb;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS specs_at timestamptz;
UPDATE assets SET collect_key = md5(random()::text || clock_timestamp()::text) WHERE collect_key IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS assets_collect_key_idx ON assets(collect_key);

-- ===== 013_ma_end_time.sql =====
-- 013: เวลาเลิกงานของตาราง MA ประจำ (คู่กับ start_time) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE ma_schedules ADD COLUMN IF NOT EXISTS end_time time;

-- ===== 014_task_proof.sql =====
-- 014: รูปหลักฐานของขั้นตอนโปรเจกต์ (เก็บรหัสรูปในตาราง photos) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS proof text;

-- ===== 015_site_map_url.sql =====
-- 015: ลิงก์แผนที่ของสถานที่ (เก็บแยกจากที่อยู่) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE sites ADD COLUMN IF NOT EXISTS map_url text;

-- ===== 016_push.sql =====
-- 016: แจ้งเตือนเข้าเครื่องโดยไม่ต้องเปิดเว็บ (Web Push) — รันด้วยบัญชี postgres รันซ้ำได้
-- push_subscriptions: เครื่อง/เบราว์เซอร์ที่ผู้ใช้อนุญาตให้ส่งแจ้งเตือน (1 ผู้ใช้มีได้หลายเครื่อง)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint   text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id),
  p256dh     text NOT NULL,
  auth       text NOT NULL,
  ua         text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_ok_at timestamptz
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions(user_id);
-- push_config: กุญแจ VAPID ของระบบ (สร้างเองครั้งแรกถ้าไม่ได้ตั้ง VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY ใน environment) มีแถวเดียว
CREATE TABLE IF NOT EXISTS push_config (
  id          int PRIMARY KEY CHECK (id = 1),
  public_key  text NOT NULL,
  private_key text NOT NULL
);
GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions, push_config TO guru_app;

-- ===== 017_customer_extra.sql =====
-- 017: ข้อมูลเพิ่มของบริษัทลูกค้า: ชื่อภาษาอังกฤษ เว็บไซต์ ค่าเบี้ยเลี้ยง On-site (บาทต่อครั้ง) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS eng_name text;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS onsite_fee integer;

-- ===== 018_trash.sql =====
-- 018: ถังขยะ — บริษัทลูกค้าและงานที่ลบจะถูกซ่อนไว้ (deleted_at) กู้คืนได้ และระบบลบถาวรเองเมื่อครบ 30 วัน · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE tickets   ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS customers_deleted_idx ON customers(deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS tickets_deleted_idx   ON tickets(deleted_at)   WHERE deleted_at IS NOT NULL;

-- ===== 019_ticket_techs.sql =====
-- 019: งานหนึ่งงานมีช่างได้หลายคน (งาน MA ไปด้วยกัน) — ช่างทุกคนในงานรวมช่างหลัก (tickets.assignee_id) · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS ticket_techs (
  ticket_id text NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES users(id),
  PRIMARY KEY (ticket_id, user_id)
);
CREATE INDEX IF NOT EXISTS ticket_techs_user_idx ON ticket_techs(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON ticket_techs TO guru_app;

-- ===== 020_dm.sql =====
-- 020: แชทส่วนตัวระหว่างทีมงาน (หัวหน้าทีม/ผู้ดูแล/ช่าง) — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS dm_messages (
  id        bigserial PRIMARY KEY,
  from_user text NOT NULL REFERENCES users(id),
  to_user   text NOT NULL REFERENCES users(id),
  text      text NOT NULL,
  at        timestamptz NOT NULL DEFAULT now(),
  read_at   timestamptz
);
CREATE INDEX IF NOT EXISTS dm_messages_to_idx ON dm_messages(to_user, read_at);
CREATE INDEX IF NOT EXISTS dm_messages_pair_idx ON dm_messages(from_user, to_user, at);
GRANT SELECT, INSERT, UPDATE, DELETE ON dm_messages TO guru_app;
GRANT USAGE, SELECT ON SEQUENCE dm_messages_id_seq TO guru_app;

-- ===== แก้: ปิด RLS ของตารางใหม่ (Supabase เปิดให้อัตโนมัติ) =====
ALTER TABLE ticket_techs DISABLE ROW LEVEL SECURITY;
ALTER TABLE dm_messages DISABLE ROW LEVEL SECURITY;

-- ===== 021_expense_claims.sql =====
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

-- ===== 022_tools.sql =====
-- เครื่องมือ (หน้า "ฉัน" ของทีมงาน): ลิงก์และไฟล์เล็กไว้ใช้งาน · scope team = ส่วนกลางของทีม (หัวหน้าทีม/ผู้ดูแลจัดการ) · scope user = ส่วนตัว (เห็นเฉพาะเจ้าของ)
CREATE TABLE IF NOT EXISTS tools (
  id          text PRIMARY KEY,
  scope       text NOT NULL CHECK (scope IN ('team','user')),
  owner_id    text NOT NULL REFERENCES users(id),
  title       text NOT NULL,
  url         text,
  file_name   text,
  file_type   text,
  file_size   integer,
  file_data   text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tools_scope_idx ON tools(scope, owner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON tools TO guru_app;
-- Supabase เปิด RLS ให้ตารางใหม่อัตโนมัติ — แอปเชื่อมผ่านผู้ใช้ guru_app จึงปิดไว้เหมือนตารางอื่น
ALTER TABLE tools DISABLE ROW LEVEL SECURITY;

-- ===== 023_overtime.sql =====
-- 023: OT ของช่าง (อัตราต่อครั้งกำหนดที่ backend/src/config.ts · เก็บยอดไว้ในแถวเพื่อให้ยอดเก่าไม่เปลี่ยนเมื่อปรับอัตรา) — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS overtime_logs (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES users(id),
  ticket_id     text REFERENCES tickets(id) ON DELETE SET NULL,
  worked_on     date NOT NULL,
  amount        numeric(10,2) NOT NULL CHECK (amount > 0),
  note          text,
  -- ช่างยื่นขอ (source=request) รออนุมัติ · หัวหน้า/ผู้ดูแลมอบหมายให้ช่าง เช่น เข้าออฟฟิศวันหยุด (source=assigned) อนุมัติทันที · นับเป็นเงินเฉพาะที่อนุมัติ
  status        text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','rejected')),
  source        text NOT NULL DEFAULT 'request' CHECK (source IN ('request','assigned')),
  created_by    text REFERENCES users(id),
  decided_by    text REFERENCES users(id),
  decided_at    timestamptz,
  decision_note text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS overtime_logs_user_idx ON overtime_logs(user_id, worked_on);
CREATE INDEX IF NOT EXISTS overtime_logs_day_idx ON overtime_logs(worked_on);
-- กันบันทึกซ้ำ: ช่างคนเดียว วันเดียว งานเดียว (ไม่ผูกงาน = นับเป็นงานว่าง) มี OT ได้ครั้งเดียว (ใบที่ถูกปฏิเสธไม่นับ)
CREATE UNIQUE INDEX IF NOT EXISTS overtime_logs_once_idx ON overtime_logs(user_id, worked_on, coalesce(ticket_id, '')) WHERE status <> 'rejected';
GRANT SELECT, INSERT, UPDATE, DELETE ON overtime_logs TO guru_app;
ALTER TABLE overtime_logs DISABLE ROW LEVEL SECURITY;

-- ===== 037_project_optional_customer.sql =====
-- 037: โปรเจกต์ไม่ต้องระบุบริษัทลูกค้า และใส่ที่อยู่/ลิงก์แผนที่เองได้ — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ALTER COLUMN customer_id DROP NOT NULL;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS location text;

-- ===== 038_project_team_and_times.sql =====
-- 038: โปรเจกต์มีช่างได้หลายคน · ประเภทงานไม่บังคับ · บันทึกเวลา/คนที่ติ๊กเสร็จแต่ละขั้นตอน — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ALTER COLUMN category DROP NOT NULL;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS tech_ids text[] NOT NULL DEFAULT '{}';
UPDATE projects SET tech_ids = ARRAY[owner_id] WHERE owner_id IS NOT NULL AND cardinality(tech_ids) = 0;
CREATE INDEX IF NOT EXISTS projects_tech_ids_idx ON projects USING gin (tech_ids);
ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS done_at timestamptz;
ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS done_by text REFERENCES users(id);

-- ===== 040_project_daily_reports.sql =====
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

-- ===== 041_project_report_mail.sql =====
-- 041: บันทึกการส่งอีเมลรายงานความคืบหน้าโปรเจกต์ (PDF) ถึงผู้ติดต่อลูกค้า — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE project_reports ADD COLUMN IF NOT EXISTS mailed_at timestamptz;
ALTER TABLE project_reports ADD COLUMN IF NOT EXISTS mailed_to text[] NOT NULL DEFAULT '{}';

-- ===== 042_ticket_fee.sql =====
-- 042: เบี้ยเลี้ยงต่องาน (บาท ต่อช่างหนึ่งคน) ที่แอดมินระบุเองตอนมอบหมายงานที่ไม่ใช่ MA · ว่าง = ไม่มีเบี้ยเลี้ยง — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS fee integer CHECK (fee IS NULL OR (fee >= 0 AND fee <= 1000000));

-- ===== 043_project_day_fee.sql =====
-- 043: ค่าเดินทาง/เบี้ยเลี้ยงโปรเจกต์ วันละกี่บาท (ต่อช่าง 1 คน ต่อวันที่ไปทำงานโปรเจกต์) แอดมินระบุเอง · ว่าง = ไม่มี — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ADD COLUMN IF NOT EXISTS day_fee integer CHECK (day_fee IS NULL OR (day_fee >= 0 AND day_fee <= 1000000));

-- ===== 044_project_visits_pay_reports.sql =====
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

-- ===== 045_branches.sql =====
-- 045: สาขา (ทั่วไป ไม่ผูกบริษัทลูกค้า) — หัวหน้าทีม/ผู้ดูแลเพิ่ม/แก้ได้ที่เมนู "จัดการสาขา" · โปรเจกต์เลือกได้ว่าอยู่สาขาไหน — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS branches (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  address     text NOT NULL DEFAULT '',
  note        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON branches TO guru_app;
ALTER TABLE branches DISABLE ROW LEVEL SECURITY;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS branch_id text REFERENCES branches(id) ON DELETE SET NULL;

-- ===== 046_line_ticket_button.sql =====
-- 046: งาน LINE เปิดด้วยปุ่ม "เปิด Ticket" เท่านั้น + กล่อง "การแก้ไขปัญหา" + ผู้รับเรื่องปิดเอง + เตือนปิดงาน 17:00 จ–ศ (เจ้าของสั่ง 29 พ.ย. 2026) — รันด้วยบัญชี postgres รันซ้ำได้
-- line_cases.status 'chat' = บทสนทนาที่ลูกค้ายังไม่ได้กดเปิด Ticket (เก็บข้อความ/รูปไว้ แนบเข้า Ticket ตอนกดปุ่ม)
ALTER TABLE line_cases DROP CONSTRAINT IF EXISTS line_cases_status_check;
ALTER TABLE line_cases ADD CONSTRAINT line_cases_status_check CHECK (status IN ('pending','created','rejected','chat'));
-- เวลาที่ส่งปุ่ม "เปิด Ticket" ให้ลูกค้าล่าสุด (ไม่ส่งถี่เกินครั้งละ 30 นาที)
ALTER TABLE line_cases ADD COLUMN IF NOT EXISTS prompted_at timestamptz;
-- กล่องการแก้ไขปัญหา: IT Helpdesk อัปเดตระหว่างทำงานจนจบ · ต้องมีก่อนกด "ทำเสร็จ" (ปิดงาน LINE)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS resolution text CHECK (resolution IS NULL OR length(resolution) <= 8000);
-- แจ้งเตือนปิด Ticket ประจำวัน: จำว่าวันไหนส่งแล้ว (กันส่งซ้ำเมื่อรีสตาร์ต)
CREATE TABLE IF NOT EXISTS line_reminders (
  day      date PRIMARY KEY,
  sent_at  timestamptz NOT NULL DEFAULT now(),
  tickets  text[] NOT NULL DEFAULT '{}',
  to_group boolean NOT NULL DEFAULT false
);
GRANT SELECT, INSERT, UPDATE, DELETE ON line_reminders TO guru_app;
ALTER TABLE line_reminders DISABLE ROW LEVEL SECURITY;

-- 047: "งานช่าง" ที่ช่างบันทึกเอง (เจ้าของสั่ง 1 ธ.ค. 2026) — เบี้ยเลี้ยง 200 · ปิดงานไม่ต้องให้ลูกค้าเซ็น แต่ต้องมีรูปอย่างน้อย 2 รูป และเขียนงานที่ทำ
-- ไม่บังคับบริษัทลูกค้า แต่บังคับเลือกสาขา (ตาราง branches จาก migration 045) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS job_kind text CHECK (job_kind IS NULL OR job_kind IN ('tech'));
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS branch_id text REFERENCES branches(id) ON DELETE SET NULL;
-- งานช่างไม่มีบริษัทได้ (งานอื่นยังบังคับที่ API)
ALTER TABLE tickets ALTER COLUMN customer_id DROP NOT NULL;

-- 048: ลูกค้าอยู่ในสาขา (เจ้าของสั่ง 1 ธ.ค. 2026) — ลูกค้า 1 บริษัทอยู่ได้ 1 สาขา · หัวหน้าทีม/ผู้ดูแลเพิ่มลูกค้าใหม่หรือลูกค้าที่มีอยู่เข้าสาขาได้ที่หน้าสาขา
-- ลบสาขา = ลูกค้าของสาขานั้นกลายเป็นไม่ระบุสาขา — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS branch_id text REFERENCES branches(id) ON DELETE SET NULL;

-- 049: เบี้ยเลี้ยงโปรเจกต์แยกรายช่าง (ช่างที่ไม่มีในรายการใช้ day_fee) — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE projects ADD COLUMN IF NOT EXISTS tech_fees jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 050: เบี้ยเลี้ยง On-site MA ของสถานที่/สาขาลูกค้า (เจ้าของสั่ง) — สาขาที่ไกลตั้งค่าเองได้ · ว่าง = ใช้ค่าของบริษัท (customers.onsite_fee) · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE sites ADD COLUMN IF NOT EXISTS onsite_fee integer CHECK (onsite_fee IS NULL OR (onsite_fee >= 0 AND onsite_fee <= 1000000));

-- 051: กันสแกนซ้ำจาก Guru Monitor (POST /api/assets/scan) — scan_id ที่ทำแล้วส่งซ้ำได้ assetId เดิม · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS asset_scans (scan_id text PRIMARY KEY, asset_id text NOT NULL, created boolean NOT NULL, at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON asset_scans TO guru_app;

-- 052: ผู้ใช้ระบบของเอไอที่ตอบลูกค้าทาง LINE (ล็อกอินไม่ได้ ไม่ขึ้นในรายชื่อ) — รันด้วยบัญชี postgres รันซ้ำได้
INSERT INTO users (id, name, role, removed) VALUES ('ubot-ai', 'เอไอ LINE', 'admin', true) ON CONFLICT (id) DO NOTHING;

-- 053: ข้อความ + สติกเกอร์ที่ส่งหาลูกค้าตอนช่างกดรับงาน/เสร็จงาน (แก้ได้ในหน้า LINE · เก็บเป็น JSON เพิ่มรายการใหม่ภายหลังไม่ต้อง migrate อีก) · ว่าง = ค่าเริ่มต้นในโค้ด · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE bot_settings ADD COLUMN IF NOT EXISTS msgs jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 054
ALTER TABLE tickets DROP CONSTRAINT IF EXISTS tickets_job_kind_check;
ALTER TABLE tickets ADD CONSTRAINT tickets_job_kind_check CHECK (job_kind IS NULL OR job_kind IN ('tech', 'special'));

-- 055: งานพิเศษที่มีอยู่แล้ว — ให้วันที่ในประวัติ/รายการตรงกับวันที่ลงในใบรายงาน
UPDATE ticket_history h SET at = r.at FROM reports r JOIN tickets t ON t.id = r.ticket_id
 WHERE h.ticket_id = t.id AND t.job_kind = 'special' AND h.at <> r.at;
UPDATE tickets t SET created_at = r.at FROM reports r WHERE r.ticket_id = t.id AND t.job_kind = 'special' AND t.created_at <> r.at;
