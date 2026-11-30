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
