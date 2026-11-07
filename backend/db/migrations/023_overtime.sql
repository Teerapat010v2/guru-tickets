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
