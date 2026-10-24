-- 012: เครื่องตรวจสเปคอัตโนมัติ — คีย์ของแต่ละอุปกรณ์ + ข้อมูลสเปคล่าสุดที่เครื่องส่งมา — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE assets ADD COLUMN IF NOT EXISTS collect_key text;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS specs jsonb;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS specs_at timestamptz;
UPDATE assets SET collect_key = md5(random()::text || clock_timestamp()::text) WHERE collect_key IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS assets_collect_key_idx ON assets(collect_key);
