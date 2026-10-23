-- 008: บันทึกว่าช่างกด "ส่งอีเมลยืนยัน" หลังจบงานแล้ว (ระบบบังคับให้กดทุกครั้ง) — รันด้วยบัญชี postgres
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'reports' AND column_name = 'mailed_at') THEN
    ALTER TABLE reports ADD COLUMN mailed_at timestamptz;
    ALTER TABLE reports ADD COLUMN mailed_by text;
    UPDATE reports SET mailed_at = at, mailed_by = by_user;   -- ใบรายงานเก่าถือว่าจัดการแล้ว (ทำเฉพาะตอนสร้างคอลัมน์ครั้งแรก — รันซ้ำปลอดภัย ไม่ล้างรายการค้างส่ง)
  END IF;
END $$;
