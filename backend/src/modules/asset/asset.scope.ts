// บริษัทที่ช่างคนนี้รับผิดชอบงาน MA: ตารางงาน MA ที่ตั้งให้เป็นช่างประจำ (ที่เปิดอยู่) + งาน MA ที่ได้รับมอบหมายและยังไม่ปิด (หรือปิดไปไม่เกิน 120 วัน — ปิดงานแล้วบริษัทไม่หายจากรายการ)
// ช่างเห็นและแก้อุปกรณ์ได้เฉพาะบริษัทเหล่านี้ · หัวหน้าทีม/ผู้ดูแลเห็นทุกบริษัท (ไม่ต้องเรียกฟังก์ชันนี้)
// งาน MA = หัวข้อขึ้นต้น "ตรวจเช็ก MA" (ตามที่ระบบใช้ระบุงาน MA ทั้งระบบ)
export async function techMaCustomers(q, userId: string): Promise<string[]> {
  const [sch, tks] = await Promise.all([
    q.query('select customer_id from ma_schedules where assignee_id = $1 and active', [userId])
      .catch(err => { if (err.code === '42P01') return { rows: [] }; throw err; }),   // ยังไม่รัน migration 005 = ไม่มีตาราง
    q.query("select distinct customer_id from tickets where to_jsonb(tickets)->>'deleted_at' is null and assignee_id = $1 and (status <> 'closed' or created_at > now() - interval '120 days') and (subject like 'ตรวจเช็ก MA%' or subject like 'IT Maintenance Service%')", [userId]),
  ]);
  // งาน MA ที่ไปหลายช่าง (ticket_techs, migration 019): ช่างร่วมทีมก็รับผิดชอบบริษัทนั้นด้วย (เดิมนับเฉพาะช่างหลักของงาน)
  const co = await q.query("select distinct t.customer_id from ticket_techs x join tickets t on t.id = x.ticket_id where x.user_id = $1 and to_jsonb(t)->>'deleted_at' is null and (t.status <> 'closed' or t.created_at > now() - interval '120 days') and (t.subject like 'ตรวจเช็ก MA%' or t.subject like 'IT Maintenance Service%')", [userId])
    .catch(err => { if (err.code === '42P01' || err.code === '42703') return { rows: [] }; throw err; });
  return [...new Set([...sch.rows, ...tks.rows, ...co.rows].map(r => r.customer_id))];
}
