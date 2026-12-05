-- 051: กันสแกนซ้ำจาก Guru Monitor (POST /api/assets/scan) — scan_id ที่ทำแล้วส่งซ้ำได้ assetId เดิม · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS asset_scans (scan_id text PRIMARY KEY, asset_id text NOT NULL, created boolean NOT NULL, at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON asset_scans TO guru_app;
