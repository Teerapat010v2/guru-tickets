-- ชื่อคนตอบตามที่เห็นใน LINE OA (ข้อความทีมที่นำเข้าจากแชท LINE) — แสดงในแชททิกเก็ตแทนคำว่า "ทีมงาน"
alter table comments add column if not exists author text;
