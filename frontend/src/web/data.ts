/* ข้อมูลระบบ — งาน ลูกค้า สถานที่ และผู้ใช้มาจากฐานข้อมูลจริงผ่าน js/api.js (ไม่เก็บในเครื่อง)
   ส่วนที่ยังไม่ได้เชื่อมฐานข้อมูล (โปรเจกต์ ภารกิจ แจ้งเตือน คำขอสมัคร บันทึกตรวจสอบ) ยังเก็บในเบราว์เซอร์เครื่องนี้ (คีย์ gitsd-local) */
// shortcut: ส่วนที่เก็บในเครื่องยังไม่แชร์ข้ามเครื่อง — ย้ายเข้า backend ทีละส่วน (ตาราง projects / notifications / join_requests / audit_log มีอยู่แล้ว)
const DAY = 86400;
const YEAR = new Date().getFullYear();
const DB_KEY = 'gitsd-local';
const ISO_DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
const reviveDates = (k, v) => typeof v === 'string' && ISO_DATE.test(v) ? new Date(v) : v;
console.assert(JSON.parse(JSON.stringify({ at: new Date(0) }), reviveDates).at instanceof Date && JSON.parse('{"x":"2026"}', reviveDates).x === '2026', 'reviveDates');
const db0 = (() => { try { return JSON.parse(localStorage.getItem(DB_KEY), reviveDates) || {}; } catch { return {}; } })();

/* approver = Contact Personลูกค้า ผู้อนุมัติพนักงานที่สมัครเข้ามา · skills = หมวดงานที่ช่างถนัด · phone = ใช้เข้าสู่ระบบ */
const users: Record<string, any> = {};

/* บริษัทลูกค้า (ลูกค้าองค์กร) → สถานที่ที่เราดูแล */
const CONTRACT_LABEL = { ma: 'สัญญาดูแลรายปี (MA)', oncall: 'บริการรายครั้ง', project: 'ลูกค้าโปรเจกต์' };
const customers: Record<string, any> = {};
const teams = { T1: 'ทีมบริการภาคสนาม' };

const STATUS_FLOW = {
  new: ['assigned'], assigned: ['in_progress'], in_progress: ['pending', 'resolved'],
  pending: ['in_progress'], resolved: ['closed', 'in_progress'], closed: ['in_progress'],
};
const STATUS_LABEL = {
  new: 'ใหม่', assigned: 'มอบหมายแล้ว', in_progress: 'กำลังดำเนินการ',
  pending: 'พักงาน', resolved: 'รอลูกค้าเซ็นรับ', closed: 'ปิดงาน',
};
const PRIORITY_LABEL = { urgent: 'ด่วนมาก', high: 'สูง', medium: 'ปานกลาง', low: 'ต่ำ' };
const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };
/* ประเภทงาน (ไม่มี type = งานบริการ) — โปรเจกต์แยกเป็นข้อมูลของตัวเองใน projects */
/* บนคอม (จอกว้าง) เรียกเต็มว่า "งานบำรุงรักษา (MA)" · บนมือถือใช้ "งาน MA" ให้พอดีจอ */
const MA_NAME = () => (matchMedia('(min-width:900px)').matches ? 'งานบำรุงรักษา (MA)' : 'งาน MA');
const TYPE_LABEL = { service: 'งานช่าง/บริการ', incident: 'แจ้งเหตุ', line: 'ทิกเก็ต', get ma() { return MA_NAME(); }, complaint: 'ร้องเรียน' };   // ทิกเก็ต = งานที่มาจาก LINE (แยกจากแจ้งเหตุ)

const CUST_STATUS = {
  new: 'ได้รับเรื่องแล้ว', assigned: 'มอบหมายช่างแล้ว', in_progress: 'ช่างกำลังแก้ไข',
  pending: 'รอดำเนินการ', resolved: 'รอคุณยืนยันงาน', closed: 'เสร็จสิ้น',
};

const CATEGORIES = {
  printer: { label: 'เครื่องพิมพ์', icon: 'print' },
  network: { label: 'อินเทอร์เน็ต/เครือข่าย', icon: 'wifi' },
  account: { label: 'บัญชี/รหัสผ่าน', icon: 'key' },
  install: { label: 'ติดตั้งเครื่อง', icon: 'pc' },
  repair:  { label: 'ซ่อมอุปกรณ์', icon: 'tool' },
  cctv:    { label: 'กล้องวงจรปิด', icon: 'cctv' },
  other:   { label: 'อื่น ๆ', icon: 'devices' },
};

/* ประเภทงานโปรเจกต์ (แยกจากประเภทปัญหาของงานบริการ) · อื่นๆ = พิมพ์เอง เก็บเป็นข้อความ */
const PROJECT_CATS = {
  cctv:     { label: 'กล้องวงจรปิด', icon: 'cctv' },
  server:   { label: 'เซิร์ฟเวอร์', icon: 'server' },
  computer: { label: 'คอมพิวเตอร์', icon: 'pc' },
  appdev:   { label: 'พัฒนาแอป', icon: 'board' },
};
/* ตัวเลือกตอนพิมพ์ชื่อโปรเจกต์ (พิมพ์บางคำแล้วเลือกได้ หรือพิมพ์เองก็ได้) */
const PROJECT_NAME_IDEAS = [
  // แอป / ระบบ
  'ทำแอป', 'ทำแอปมือถือ (iOS / Android)', 'ทำเว็บไซต์บริษัท', 'ทำเว็บแอป', 'ทำระบบ', 'ทำระบบหลังบ้าน', 'ทำระบบจองคิว', 'ทำระบบสต็อกสินค้า', 'ทำระบบ POS ขายหน้าร้าน',
  'ทำระบบลงเวลาเข้างาน', 'ทำระบบแจ้งซ่อม', 'ทำระบบเอกสาร / อนุมัติออนไลน์', 'ทำระบบรายงาน / Dashboard', 'เชื่อมระบบกับ LINE OA', 'ปรับปรุงระบบเดิม', 'ย้ายระบบขึ้น Cloud',
  // ห้องคอม / คอมพิวเตอร์
  'ทำห้องคอม', 'ทำห้องคอมโรงเรียน', 'ติดตั้งคอมพิวเตอร์ใหม่', 'เปลี่ยนคอมพิวเตอร์ทั้งออฟฟิศ', 'อัปเกรดคอมพิวเตอร์', 'ติดตั้งโน้ตบุ๊กพนักงานใหม่', 'ลง Windows / โปรแกรมทั้งออฟฟิศ',
  'ติดตั้งเครื่องพิมพ์ / ปริ้นเตอร์', 'ติดตั้งเครื่องสแกนนิ้ว / ลงเวลา', 'ติดตั้งจอประชุม / ห้องประชุม', 'ติดตั้ง UPS',
  // เซิร์ฟเวอร์
  'ติดตั้งเซิร์ฟเวอร์', 'ติดตั้ง NAS / ที่เก็บไฟล์กลาง', 'ย้ายเซิร์ฟเวอร์', 'อัปเกรดเซิร์ฟเวอร์', 'ทำระบบสำรองข้อมูล (Backup)', 'ติดตั้ง Active Directory / โดเมน', 'ทำห้องเซิร์ฟเวอร์ / ตู้แร็ค',
  'ติดตั้ง Virtualization (VMware / Hyper-V)', 'ย้ายอีเมลไป Microsoft 365', 'ตั้งค่า Microsoft 365 / Google Workspace',
  // เครือข่าย
  'เดินสายแลน', 'เดินสายไฟเบอร์', 'ติดตั้ง Wi-Fi ทั้งอาคาร', 'ติดตั้ง Firewall', 'ติดตั้ง Switch / Router', 'ทำ VPN เชื่อมสาขา', 'จัดระเบียบสายในตู้แร็ค', 'ติดตั้งอินเทอร์เน็ตสำรอง',
  // กล้อง / ความปลอดภัย
  'ติดตั้งกล้องวงจรปิด', 'ติดตั้งกล้องวงจรปิดเพิ่ม', 'เปลี่ยนกล้องวงจรปิดเป็น IP', 'ติดตั้งระบบประตู Access Control', 'ติดตั้งระบบกันขโมย / สัญญาณเตือน',
  // อื่น ๆ
  'ติดตั้งโทรศัพท์ IP / ตู้สาขา', 'ติดตั้งระบบเสียงประกาศ', 'ติดตั้งจอ Digital Signage', 'ย้ายออฟฟิศ (ระบบไอทีทั้งหมด)', 'เปิดสาขาใหม่ (ระบบไอที)', 'สำรวจหน้างานและเสนอราคา',
];
const PROJECT_CAT_IDEAS = ['ระบบเครือข่าย', 'ระบบเสียง', 'เครื่องพิมพ์', 'ระบบไฟฟ้า / UPS', 'ห้องประชุม', 'ระบบโทรศัพท์', 'Access Control', 'Cloud / Microsoft 365', 'สำรองข้อมูล', 'เว็บไซต์', 'ย้ายออฟฟิศ'];
const pjCatLabel = c => !c ? '' : PROJECT_CATS[c]?.label || CATEGORIES[c]?.label || c;
const pjCatIcon = c => PROJECT_CATS[c]?.icon || CATEGORIES[c]?.icon || 'folder';

const ROLE_LABEL = { customer: 'ลูกค้า', technician: 'ช่างเทคนิค', team_leader: 'หัวหน้าทีม', admin: 'ผู้ดูแลระบบ' };
const ROLE_ORDER = ['customer', 'technician', 'team_leader', 'admin'];
const ROLE_META = {
  customer: {
    icon: 'user', goal: 'แจ้งปัญหา ติดตามงาน และเซ็นรับงาน',
    can: ['แจ้งปัญหา (พิมพ์ / พูด / แนบรูป)', 'ติดตามว่าช่างถึงไหนแล้ว', 'เซ็นรับงานและให้คะแนน'],
    cannot: ['เห็นบันทึกภายใน / Work log', 'เปลี่ยนสถานะงาน', 'เห็นตำแหน่งช่าง'],
  },
  technician: {
    icon: 'tool', goal: 'ทำงานที่ได้รับมอบหมายให้เสร็จ',
    can: ['เปลี่ยนสถานะงานของตัวเอง', 'ออกใบรายงานเมื่อทำเสร็จ', 'ให้ลูกค้าเซ็นรับงานหน้างาน', 'บันทึก Work log'],
    cannot: ['เห็นงานของช่างคนอื่น', 'มอบหมายงาน', 'จัดการบริษัทลูกค้า'],
  },
  team_leader: {
    icon: 'team', goal: 'กระจายงานและดูแลทีมให้ทันเวลา',
    can: ['เห็นงานทั้งหมด', 'มอบหมาย / ย้ายงาน', 'จัดการบริษัทลูกค้าและสถานที่', 'ดู / พิมพ์รายงานสรุป'],
    cannot: ['จัดการผู้ใช้และสิทธิ์'],
  },
  admin: {
    icon: 'gear', goal: 'ดูแลระบบ ผู้ใช้ และสิทธิ์',
    can: ['เห็นงานทั้งหมด', 'จัดการบริษัทลูกค้าและสถานที่', 'ดู / พิมพ์รายงานสรุป', 'ดูผู้ใช้และตารางสิทธิ์'],
    cannot: ['ดูตำแหน่ง GPS ของช่าง (ความเป็นส่วนตัว)'],
  },
};

let tickets = [];

/* รูปภาพแนบ/รูปโปรไฟล์: dataURL (ย่อขนาดแล้ว) อ้างอิงด้วย id เพื่อไม่ให้ HTML หนัก */
const PHOTOS = db0.PHOTOS || {};
let nextPhotoNo = db0.nextPhotoNo || 1;
const RATE_LABEL = ['', 'ต้องปรับปรุง', 'พอใช้', 'ปานกลาง', 'ดี', 'ดีมาก'];

/* โปรเจกต์ (งานติดตั้งหลายขั้นตอน) — ความคืบหน้า = งานย่อยที่เสร็จ / ทั้งหมด */
let projects = db0.projects || [];
let branches: any[] = [];   // สาขา (ทั่วไป ไม่ผูกบริษัท) · มาจาก /api/state
let nextProjectNo = db0.nextProjectNo || 1;

/* การแจ้งเตือน: ส่งถึงผู้ใช้แต่ละคน (to) — แสดงในกระดิ่ง + แจ้งเตือนของเครื่องเมื่อคนนั้นเปิดแอป */
let notifs = db0.notifs || [];
let lineOk = false;   // บัญชีนี้เห็นงานจาก LINE ได้ไหม (server กำหนด: LINE_VIEWERS)
let dmUnread = 0;   // ข้อความส่วนตัวที่ยังไม่อ่าน (ทีมงาน)
let nextNotifNo = db0.nextNotifNo || 1;

/* คำขอสมัครใช้งานจากลิงก์ชวน (?join=รหัสบริษัท) — รอContact Personอนุมัติ */
let joinRequests = db0.joinRequests || [];
let nextJoinNo = db0.nextJoinNo || 1, nextUserNo = 1;   // nextUserNo: ใช้ตอนอนุมัติคำขอสมัคร (ยังไม่เชื่อมฐานข้อมูล)

let missions: Record<string, any> = db0.missions || {};

let auditLog = [];   // มาจาก server (audit_log) ตอนโหลดข้อมูล — เห็นเฉพาะหัวหน้าทีม/ผู้ดูแล
function logAudit(u, action, detail) { auditLog.unshift({ at: new Date(), actor: u.name, role: u.role, action, detail }); }

/* บันทึกส่วนที่ยังอยู่ในเครื่องเท่านั้น (งาน/ลูกค้า/ผู้ใช้ อยู่ในฐานข้อมูลแล้ว ไม่เก็บซ้ำในเครื่อง) — คืน false ถ้าพื้นที่เต็ม */
let lastSaved = null;
function saveDb() {
  const s = JSON.stringify({ missions, PHOTOS: Object.fromEntries(Object.entries(PHOTOS).filter(([k]) => !k.includes(':'))),
    nextPhotoNo, nextProjectNo, nextNotifNo, nextJoinNo });
  if (s === lastSaved) return true;   // ไม่มีอะไรเปลี่ยน ไม่ต้องเขียนซ้ำ
  try { localStorage.setItem(DB_KEY, s); lastSaved = s; return true; } catch { return false; }
}

/* ตัวช่วยอ่านข้อมูล */
const custName = id => customers[id]?.name || '-';
const siteOf = tk => customers[tk.customer]?.sites.find(s => s.id === tk.siteId);
const siteLabel = tk => { const s = siteOf(tk); return (s ? s.name : '-') + (tk.location ? ` · ${tk.location}` : ''); };
const siteById = id => allSites().find(s => s.id === id);
const allSites = () => Object.values(customers).flatMap(c => c.sites.map(s => ({ ...s, customer: c.id })));
