-- 025: ใส่ชื่อภาษาอังกฤษของบริษัทลูกค้า (รายชื่อจากผู้ใช้ 2026-11-14) — รันด้วยบัญชี postgres รันซ้ำได้
-- จับคู่ชื่อแบบไม่สนช่องว่าง และไม่สนคำว่า บริษัท / จำกัด / (มหาชน) · ใส่เฉพาะบริษัทที่ช่องชื่ออังกฤษยังว่าง (ไม่ทับที่แก้เองในหน้าเว็บ)
WITH v(th, en) AS (VALUES
  ('บริษัท อโกรเทคไทย จำกัด', 'Agrotech Thai Co., Ltd.'),
  ('บริษัท คิวบ์ ซอฟท์เทค จำกัด', 'Cube Soft Tech Co., Ltd.'),
  ('บริษัท จี ซี เอฟ อินเตอร์เนชั่นแนล จำกัด', 'GCF International Co., Ltd.'),
  ('มูลนิธิ สร้างรอยยิ้ม', 'Operation Smile Thailand'),
  ('ซีกัลล์ ซัพพลาย เชน (ไทยแลนด์)', 'Seagull Supply chain Thailand'),
  ('บริษัท เตชะจรัส ฮอนด้า ออโตโมบิล จำกัด', 'Taechajarud Honda Co., Ltd.'),
  ('บริษัท เอ็นทีพี ทรินิตี้ จำกัด', 'NTP Trinity Co., Ltd.'),
  ('บริษัท เวอริทัส ลอว์ จำกัด', 'Veritas Law Co., Ltd.'),
  ('บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด', 'Woothi Interdrug Co., Ltd.'),
  ('บริษัท บีบี เคาน์เซล จำกัด', 'BB Counsel Co., Ltd.'),
  ('บริษัท โคอา-โซล โลจิสติกส์ จำกัด', 'Koa-Sol Logistics Co., Ltd.'),
  ('บริษัท ดาโอส จำกัด', 'Daos Co., Ltd.'),
  ('บริษัท คาร์ทรัส จำกัด', 'Car Trust Co., Ltd.'),
  ('บริษัท อควา คอร์เปอเรชั่น จำกัด (มหาชน)', 'Aqau Corp public Company'),
  ('บริษัท สำนักกฎหมายสากล สยามพรีเมียร์ จำกัด', 'Siam Premier International Law Office Ltd.')
)
UPDATE customers c SET eng_name = v.en
FROM v
WHERE coalesce(c.eng_name, '') = ''
  AND regexp_replace(regexp_replace(c.name, '\s', '', 'g'), '^บริษัท|จำกัด|\(มหาชน\)', '', 'g')
    = regexp_replace(regexp_replace(v.th, '\s', '', 'g'), '^บริษัท|จำกัด|\(มหาชน\)', '', 'g');
