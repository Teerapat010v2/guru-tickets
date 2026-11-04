-- 018: ถังขยะ — บริษัทลูกค้าและงานที่ลบจะถูกซ่อนไว้ (deleted_at) กู้คืนได้ และระบบลบถาวรเองเมื่อครบ 30 วัน · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE tickets   ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS customers_deleted_idx ON customers(deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS tickets_deleted_idx   ON tickets(deleted_at)   WHERE deleted_at IS NOT NULL;
