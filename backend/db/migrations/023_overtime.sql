-- 023: บันทึก OT ของช่าง (อัตราต่อครั้งกำหนดที่ backend/src/config.ts · เก็บยอดไว้ในแถวเพื่อให้ยอดเก่าไม่เปลี่ยนเมื่อปรับอัตรา) — รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS overtime_logs (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id),
  ticket_id   text REFERENCES tickets(id) ON DELETE SET NULL,
  worked_on   date NOT NULL,
  amount      numeric(10,2) NOT NULL CHECK (amount > 0),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS overtime_logs_user_idx ON overtime_logs(user_id, worked_on);
CREATE INDEX IF NOT EXISTS overtime_logs_day_idx ON overtime_logs(worked_on);
-- กันบันทึกซ้ำ: ช่างคนเดียว วันเดียว งานเดียว (ไม่ผูกงาน = นับเป็นงานว่าง) ได้ OT ครั้งเดียว
CREATE UNIQUE INDEX IF NOT EXISTS overtime_logs_once_idx ON overtime_logs(user_id, worked_on, coalesce(ticket_id, ''));
GRANT SELECT, INSERT, UPDATE, DELETE ON overtime_logs TO guru_app;
ALTER TABLE overtime_logs DISABLE ROW LEVEL SECURITY;
