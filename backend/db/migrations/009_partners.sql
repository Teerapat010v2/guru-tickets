-- 009: พาร์ทเนอร์ = ผู้ที่นำงานมาให้เรา (ชื่อ + ช่องทางติดต่อ) แยกจากบริษัทลูกค้า — รันด้วยบัญชี postgres
CREATE TABLE IF NOT EXISTS partners (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  contact    text NOT NULL DEFAULT '',
  phone      text,
  email      text,
  note       text NOT NULL DEFAULT '',
  removed    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON partners TO guru_app;
