-- 010: อินเวนเทอรี่ของบริษัทลูกค้า (อุปกรณ์อะไรบ้าง กี่เครื่อง ใครใช้) — รันด้วยบัญชี postgres
CREATE TABLE IF NOT EXISTS assets (
  id          text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers(id),
  site_id     text REFERENCES sites(id),
  type        text NOT NULL CHECK (type IN ('computer','laptop','printer','network','server','cctv','other')),
  name        text NOT NULL,                      -- ยี่ห้อ/รุ่น เช่น Dell OptiPlex 3080
  serial      text NOT NULL DEFAULT '',           -- Serial / Asset tag
  used_by     text NOT NULL DEFAULT '',           -- ใครใช้
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','repair','retired')),
  note        text NOT NULL DEFAULT '',
  removed     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assets_customer_idx ON assets(customer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON assets TO guru_app;
