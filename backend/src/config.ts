export const port = Number(process.env.PORT || 4000);
export const EMAIL = /^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/;
export const ROLES = ['admin', 'team_leader', 'technician', 'customer'];
export const CATEGORIES = ['printer', 'network', 'account', 'install', 'repair', 'cctv', 'other'];
export const PRIORITIES = ['urgent', 'high', 'medium', 'low'];
export const OT_RATE = 400;   // ค่า OT ต่อครั้ง (บาท)
export const COOKIE = 'gd_session';
// งานจาก LINE (ทิกเก็ต) เห็นได้เฉพาะบัญชีเหล่านี้ (คนอื่นไม่เห็นเลย แม้ถูกมอบงาน) · ตั้งทับได้ด้วย env LINE_VIEWERS=id1,id2
export const LINE_VIEWERS = (process.env.LINE_VIEWERS || 'ua599133f').split(',').map(s => s.trim()).filter(Boolean);
export const lineViewer = u => !!u && (u.role === 'admin' || u.role === 'technician' || LINE_VIEWERS.includes(u.id));   // ผู้ดูแลระบบ + ช่างทุกคนเห็นทิกเก็ต (ช่างกดรับงานเองได้)
export const SESSION_HOURS = 24 * 30;   // อยู่ในระบบ 30 วัน และต่ออายุอัตโนมัติทุกครั้งที่ใช้งาน (ไม่ต้องล็อกอินใหม่บ่อย จะได้รับแจ้งเตือนต่อเนื่อง)
export const LOCK_MS = 15 * 60000;
// คำขอของลูกค้าส่งตรงถึงบทบาทเดียว: เลื่อนนัด → หัวหน้าทีม · ขอสร้างบัญชี → ผู้ดูแล (ไม่ส่ง route = แจ้งทั้งสองบทบาท)
export const ROUTES = ['team_leader', 'admin'];
export const STATUS_TH = { new: 'ใหม่', assigned: 'มอบหมายแล้ว', in_progress: 'กำลังดำเนินการ', pending: 'พักงาน', resolved: 'รอลูกค้าเซ็นรับ', closed: 'ปิดงาน' };
