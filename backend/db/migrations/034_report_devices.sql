-- 034: อุปกรณ์ที่ช่างติ๊กในใบรายงาน (สแนปช็อตชื่อเครื่อง + สิ่งที่ทำ) · [{id,type,name,user,acts[],note}]
alter table reports add column if not exists devices jsonb;
create index if not exists reports_devices_idx on reports using gin (devices jsonb_path_ops);
