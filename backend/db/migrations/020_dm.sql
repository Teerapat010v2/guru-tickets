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
-- ดูหมายเหตุใน 019: ปิด RLS ให้ตรงกับตารางอื่นของแอป
ALTER TABLE dm_messages DISABLE ROW LEVEL SECURITY;
