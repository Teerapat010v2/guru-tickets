-- 028: เรื่องที่บอท LINE แก้เอง — เก็บวิธีแก้ไว้ในเคส/ทริกเก็ต · รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE line_cases ADD COLUMN IF NOT EXISTS by_bot boolean NOT NULL DEFAULT false;
ALTER TABLE line_cases ADD COLUMN IF NOT EXISTS solution text;
