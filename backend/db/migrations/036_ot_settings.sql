-- 036: อัตรา OT ต่อครั้งที่ผู้ดูแลตั้งได้ (ไม่มีแถว = ใช้ค่าเริ่มต้นในโค้ด OT_RATE)
create table if not exists ot_settings (
  id int primary key default 1 check (id = 1),
  rate numeric(10,2) not null check (rate >= 0 and rate <= 100000),
  updated_by text,
  updated_at timestamptz not null default now()
);
