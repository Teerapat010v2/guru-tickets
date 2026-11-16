-- 035: ผลวิเคราะห์บทสนทนาจากเอไอ (สรุปปัญหา อุปกรณ์ ความเร่งด่วน รีโมท/หน้างาน สิ่งที่ช่างควรทำ สถานะบทสนทนา)
alter table line_cases add column if not exists ai jsonb;
alter table line_cases add column if not exists ai_at timestamptz;
