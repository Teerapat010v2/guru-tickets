// บริษัทที่ช่างคนนี้รับผิดชอบงาน MA: ตารางงาน MA ที่ตั้งให้เป็นช่างประจำ (ที่เปิดอยู่) + งาน MA ที่ได้รับมอบหมายและยังไม่ปิด
// ช่างเห็นและแก้อุปกรณ์ได้เฉพาะบริษัทเหล่านี้ · หัวหน้าทีม/ผู้ดูแลเห็นทุกบริษัท (ไม่ต้องเรียกฟังก์ชันนี้)
// งาน MA = หัวข้อขึ้นต้น "ตรวจเช็ก MA" (ตามที่ระบบใช้ระบุงาน MA ทั้งระบบ)
export async function techMaCustomers(q, userId: string): Promise<string[]> {
  const [sch, tks] = await Promise.all([
    q.query('select customer_id from ma_schedules where assignee_id = $1 and active', [userId])
      .catch(err => { if (err.code === '42P01') return { rows: [] }; throw err; }),   // ยังไม่รัน migration 005 = ไม่มีตาราง
    q.query("select distinct customer_id from tickets where to_jsonb(tickets)->>'deleted_at' is null and assignee_id = $1 and status <> 'closed' and subject like 'ตรวจเช็ก MA%'", [userId]),
  ]);
  return [...new Set([...sch.rows, ...tks.rows].map(r => r.customer_id))];
}
