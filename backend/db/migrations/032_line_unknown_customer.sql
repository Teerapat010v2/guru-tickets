-- 032: บริษัทพักสำหรับงาน LINE ที่ยังไม่รู้ว่าเป็นบริษัทไหน (เปิดงานทันที แล้วค่อยเปลี่ยนบริษัท) · รันด้วยบัญชี postgres รันซ้ำได้
INSERT INTO customers (id, name, contract, eng_name) VALUES ('C-LINE-UNKNOWN', 'ยังไม่ระบุบริษัท (ลูกค้า LINE)', 'oncall', 'Unassigned LINE customer') ON CONFLICT (id) DO NOTHING;
