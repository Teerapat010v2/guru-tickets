-- 013: เวลาเลิกงานของตาราง MA ประจำ (คู่กับ start_time) — งาน MA ที่สร้างใหม่จะใช้เวลานี้เป็นเวลาสิ้นสุด
-- รันในฐานข้อมูล guru_desk ด้วยสิทธิ์ postgres (แอป guru_app ไม่มีสิทธิ์ DDL) · รันซ้ำได้ (IF NOT EXISTS)
-- ตารางเดิมที่ยังไม่มี end_time จะเป็น NULL และงานยังใช้เวลาเดิม (เริ่ม + 3 ชั่วโมง)
ALTER TABLE ma_schedules ADD COLUMN IF NOT EXISTS end_time time;
