-- 055: งานพิเศษที่มีอยู่แล้ว — ให้วันที่ในประวัติ/รายการตรงกับวันที่ลงในใบรายงาน
UPDATE ticket_history h SET at = r.at FROM reports r JOIN tickets t ON t.id = r.ticket_id
 WHERE h.ticket_id = t.id AND t.job_kind = 'special' AND h.at <> r.at;
UPDATE tickets t SET created_at = r.at FROM reports r WHERE r.ticket_id = t.id AND t.job_kind = 'special' AND t.created_at <> r.at;
