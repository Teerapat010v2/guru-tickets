import { pool } from '../../database/pool.ts';
import { bumpRev } from '../../common/rev.ts';
import { notify } from '../notification/notification.service.ts';

const TITLE = 'ถึงกำหนดส่งรายงานการทำงาน';
const thDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' });

/* ทุกวันที่ 26 ตั้งแต่ 9:00 น. (เวลาไทย): เตือนช่างที่ยังไม่ได้เซ็นรายงานช่วง 27 เดือนที่แล้ว – 26 เดือนนี้
   เรียกทุกชั่วโมงได้: แจ้งคนละครั้งต่อรอบ (ดูจากการแจ้งเตือนที่มีช่วงวันที่เดียวกัน) เซิร์ฟเวอร์ดับตอน 9:00 ก็ยังแจ้งตามหลังได้ในวันนั้น */
export async function remindPayReports(now = new Date()): Promise<number> {
  const th = new Date(now.getTime() + 7 * 3600000);
  if (th.getUTCDate() !== 26 || th.getUTCHours() < 9) return 0;
  const to = th.toISOString().slice(0, 10), from = new Date(Date.UTC(th.getUTCFullYear(), th.getUTCMonth() - 1, 27)).toISOString().slice(0, 10);
  const body = `ช่วง ${thDay(from)} – ${thDay(to)} · เปิดหน้า "ฉัน" แล้วเซ็นส่งหัวหน้าทีม`;
  const { rows } = await pool.query(`select u.id from users u where u.role = 'technician' and not u.removed
      and not exists (select 1 from pay_reports p where p.user_id = u.id and p.day_from <= $1::date and p.day_to >= $2::date)
      and not exists (select 1 from notifications n where n.to_user = u.id and n.title = $3 and n.body = $4)`, [from, to, TITLE, body]);
  if (!rows.length) return 0;
  await notify(pool, rows.map(r => r.id), TITLE, body, null, 'me', '/?open=me');
  bumpRev();
  return rows.length;
}
