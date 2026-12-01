-- 048: ลูกค้าอยู่ในสาขา (เจ้าของสั่ง 1 ธ.ค. 2026) — ลูกค้า 1 บริษัทอยู่ได้ 1 สาขา · หัวหน้าทีม/ผู้ดูแลเพิ่มลูกค้าใหม่หรือลูกค้าที่มีอยู่เข้าสาขาได้ที่หน้าสาขา
-- ลบสาขา = ลูกค้าของสาขานั้นกลายเป็นไม่ระบุสาขา — รันด้วยบัญชี postgres รันซ้ำได้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS branch_id text REFERENCES branches(id) ON DELETE SET NULL;
