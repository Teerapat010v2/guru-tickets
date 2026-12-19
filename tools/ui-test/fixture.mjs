// ข้อมูลปลอมสำหรับทดสอบหน้าเว็บ (ไม่มีข้อมูลลูกค้าจริง) · รูปแบบเดียวกับ GET /api/state ใน backend/src/modules/state/state.routes.ts
// เวลาอ้างอิงคงที่ = NOW (หน้าเว็บถูกล็อกเวลาเท่านี้ด้วย) ผลทดสอบจึงเหมือนเดิมทุกครั้ง
export const NOW = Date.parse('2026-12-18T03:00:00.000Z');   // ศุกร์ 10:00 น. เวลาไทย
const at = (days, hours = 0) => new Date(NOW + days * 864e5 + hours * 36e5).toISOString();
const day = d => at(d).slice(0, 10);

const USERS = {
  A1: { id: 'A1', name: 'แอดมิน ทดสอบ', role: 'admin', team: 'T1', phone: '0800000001', email: 'a1@example.test', customer: null, siteId: null, approver: false, nick: 'แอด', engName: 'Admin Test', skills: [], removed: false },
  L1: { id: 'L1', name: 'หัวหน้า ทดสอบ', role: 'team_leader', team: 'T1', phone: '0800000002', email: 'l1@example.test', customer: null, siteId: null, approver: false, nick: 'หัวหน้า', engName: 'Lead Test', skills: ['network'], removed: false },
  T1: { id: 'T1', name: 'ช่างหนึ่ง ทดสอบ', role: 'technician', team: 'T1', phone: '0800000003', email: 't1@example.test', customer: null, siteId: null, approver: false, nick: 'หนึ่ง', engName: 'Tech One', skills: ['printer', 'network'], removed: false },
  T2: { id: 'T2', name: 'ช่างสอง ทดสอบ', role: 'technician', team: 'T1', phone: '0800000004', email: 't2@example.test', customer: null, siteId: null, approver: false, nick: 'สอง', engName: 'Tech Two', skills: ['cctv'], removed: false },
  C1: { id: 'C1', name: 'ลูกค้า ผู้อนุมัติ', role: 'customer', team: null, phone: '0800000005', email: 'c1@example.test', customer: 'CU1', siteId: 'S1', approver: true, nick: '', engName: '', skills: [], removed: false },
  C2: { id: 'C2', name: 'ลูกค้า พนักงาน', role: 'customer', team: null, phone: '0800000006', email: 'c2@example.test', customer: 'CU1', siteId: 'S2', approver: false, nick: '', engName: '', skills: [], removed: false },
};
const CUSTOMERS = {
  CU1: { id: 'CU1', name: 'บริษัท ทดสอบหนึ่ง จำกัด', contract: 'ma', contact: 'คุณทดสอบ', phone: '021111111', email: 'it@cu1.example.test', engName: 'Test One Co., Ltd.', shortName: 'ทดสอบ1', website: '', branch: 'B1', onsiteFee: 500,
    sites: [{ id: 'S1', name: 'สำนักงานใหญ่', address: '1 ถนนทดสอบ กรุงเทพฯ', contact: 'คุณหนึ่ง', phone: '021111112', lat: 13.7, lng: 100.5, mapUrl: '', onsiteFee: null },
      { id: 'S2', name: 'สาขาบางนา', address: '2 ถนนบางนา กรุงเทพฯ', contact: '', phone: '', lat: null, lng: null, mapUrl: '', onsiteFee: 300 }] },
  CU2: { id: 'CU2', name: 'ร้าน ทดสอบสอง', contract: 'oncall', contact: 'คุณสอง', phone: '022222222', email: '', engName: '', shortName: '', website: '', branch: null, onsiteFee: null,
    sites: [{ id: 'S3', name: 'ร้านหลัก', address: '3 ถนนสอง นนทบุรี', contact: '', phone: '', lat: null, lng: null, mapUrl: '', onsiteFee: null }] },
};
const h = (from, to, by, d, reason = null) => ({ from, to, by, at: at(d), reason });
const report = (no, by, d, extra = {}) => ({ no, summary: 'เปลี่ยนสายแลนและตั้งค่าเราเตอร์ใหม่ ทดสอบใช้งานได้ปกติ', parts: 'สายแลน 1 เส้น', hours: 2, by, at: at(d), photos: [], checklist: null, devices: null, mailedAt: null, km: 12, signoff: null, ...extra });
const tk = (o) => ({ type: 'service', siteId: 'S1', location: '', mode: 'onsite', fee: null, jobKind: null, branch: null, category: 'network', priority: 'medium', techs: o.assignee ? [o.assignee] : [], excl: [], version: 1, line: null, resolution: '', plan: null, missionId: null, photos: [], history: [], comments: [], worklogs: [], report: null, rating: null, ...o });
const TICKETS = [
  tk({ id: 'T-1001', customer: 'CU1', subject: 'อินเทอร์เน็ตทั้งชั้นใช้ไม่ได้', priority: 'urgent', status: 'new', assignee: null, history: [h(null, 'new', 'C1', -0.1)], comments: [{ id: 1, by: 'C1', vis: 'public', text: 'ใช้ไม่ได้ตั้งแต่เช้า', at: at(-0.1), photos: [] }] }),
  tk({ id: 'T-1002', customer: 'CU1', subject: 'เครื่องพิมพ์ชั้น 2 กระดาษติด', category: 'printer', status: 'assigned', assignee: 'T1', plan: { date: day(0), from: '13:00', to: '15:00' }, history: [h(null, 'new', 'C2', -1), h('new', 'assigned', 'L1', -0.9)] }),
  tk({ id: 'T-1003', customer: 'CU1', siteId: 'S2', subject: 'ลงโปรแกรมบัญชีเครื่องใหม่', category: 'install', priority: 'high', status: 'in_progress', assignee: 'T1', history: [h(null, 'new', 'L1', -2), h('new', 'assigned', 'L1', -2), h('assigned', 'in_progress', 'T1', -1)],
    comments: [{ id: 2, by: 'T1', vis: 'public', text: 'กำลังติดตั้งครับ', at: at(-1), photos: [] }, { id: 3, by: 'T1', vis: 'internal', text: 'ต้องใช้ไลเซนส์เพิ่ม', at: at(-0.9), photos: [] }],
    worklogs: [{ by: 'T1', text: 'ติดตั้ง Windows update', at: at(-1), photos: [] }] }),
  tk({ id: 'T-1004', customer: 'CU2', siteId: 'S3', subject: 'กล้องวงจรปิดภาพไม่ขึ้น', category: 'cctv', status: 'pending', assignee: 'T2', history: [h(null, 'new', 'L1', -5), h('new', 'assigned', 'L1', -5), h('assigned', 'in_progress', 'T2', -4), h('in_progress', 'pending', 'T2', -3, 'รออะไหล่')] }),
  tk({ id: 'T-1005', customer: 'CU1', subject: 'คอมเปิดไม่ติด', category: 'repair', status: 'resolved', assignee: 'T1', fee: 400, history: [h(null, 'new', 'C2', -3), h('new', 'assigned', 'L1', -3), h('assigned', 'in_progress', 'T1', -2), h('in_progress', 'resolved', 'T1', -1)], report: report('R-2026-0005', 'T1', -1) }),
  tk({ id: 'T-1006', customer: 'CU1', subject: 'ตั้งค่าอีเมลพนักงานใหม่', category: 'account', status: 'closed', assignee: 'T1', fee: 300, history: [h(null, 'new', 'C1', -10), h('new', 'assigned', 'L1', -10), h('assigned', 'in_progress', 'T1', -9), h('in_progress', 'resolved', 'T1', -9), h('resolved', 'closed', 'C1', -8)],
    report: report('R-2026-0006', 'T1', -9, { signoff: { name: 'ลูกค้า ผู้อนุมัติ', position: 'ผู้จัดการ', via: 'onsite', by: 'C1', at: at(-8), sig: '/api/tickets/T-1006/signature?v=1' } }), rating: { score: 5, comment: 'บริการดีมาก', by: 'C1', via: 'app', at: at(-8) } }),
  tk({ id: 'T-1007', type: 'line', customer: 'CU1', subject: 'Outlook ส่งเมลไม่ออก', category: 'account', mode: 'remote', status: 'new', assignee: null, history: [h(null, 'new', 'L1', -0.05)],
    line: { name: 'คุณไลน์', uid: 'Uline0001', gid: null, chat: '', group: null, claimed: null, byBot: true, solution: null, msg: 'ส่งเมลไม่ออกครับ', ai: 'น่าจะรหัสผ่านหมดอายุ', analysis: { summary: 'ส่งอีเมลไม่ได้', category: 'account' }, at: at(-0.05), pending: 0 } }),
  tk({ id: 'T-1008', type: 'line', customer: 'CU2', siteId: 'S3', subject: 'ขอรีโมทแก้ไฟล์ Excel', category: 'other', mode: 'remote', status: 'in_progress', assignee: 'T2', history: [h(null, 'new', 'L1', -0.5), h('new', 'in_progress', 'T2', -0.4)],
    line: { name: 'ร้านสอง', uid: 'Uline0002', gid: null, chat: '', group: null, claimed: 'ร้าน ทดสอบสอง', byBot: true, solution: null, msg: 'ขอรีโมท', ai: null, analysis: null, at: at(-0.5), pending: 1 },
    comments: [{ id: 4, by: 'T2', vis: 'public', text: 'ส่งเลข RustDesk มาได้เลยครับ', at: at(-0.4), photos: [] }] }),
  tk({ id: 'T-1009', type: 'ma', customer: 'CU1', subject: 'ตรวจเช็ก MA ประจำเดือน', category: 'other', status: 'closed', assignee: 'T2', techs: ['T2', 'T1'], fee: 800, history: [h(null, 'new', 'L1', -20), h('new', 'assigned', 'L1', -20), h('assigned', 'in_progress', 'T2', -19), h('in_progress', 'resolved', 'T2', -19), h('resolved', 'closed', 'L1', -18, 'ลูกค้าไม่อยู่ เซ็นภายหลัง')],
    report: report('R-2026-0009', 'T2', -19, { checklist: { hw: [{ item: 'Server', ok: true, note: 'ปกติ' }], pc: [{ name: 'PC-01', disk: true, win: true, virus: true }] }, closedNoSign: 'ลูกค้าไม่อยู่ เซ็นภายหลัง' }) }),
  tk({ id: 'T-1010', type: 'complaint', customer: 'CU2', siteId: 'S3', subject: 'ช่างมาสาย', category: 'other', priority: 'high', status: 'new', assignee: null, history: [h(null, 'new', 'L1', -0.2)] }),
  tk({ id: 'T-1011', type: 'incident', customer: 'CU2', siteId: 'S3', subject: 'ไฟดับ UPS ร้อง', category: 'repair', priority: 'urgent', status: 'assigned', assignee: 'T1', plan: { date: day(1), from: '09:00', to: '10:00' }, history: [h(null, 'new', 'L1', -0.3), h('new', 'assigned', 'L1', -0.2)] }),
  tk({ id: 'T-1012', customer: 'CU1', subject: 'งานช่างติดตั้งจอ', category: 'install', status: 'resolved', assignee: 'T2', jobKind: 'tech', branch: 'B1', history: [h(null, 'new', 'T2', -2), h('new', 'in_progress', 'T2', -2), h('in_progress', 'resolved', 'T2', -1.5)], report: report('R-2026-0012', 'T2', -1.5) }),
];
const PROJECTS = [
  { id: 'P1', name: 'ติดตั้งกล้องวงจรปิด 16 ตัว', category: 'cctv', customer: 'CU1', siteId: 'S1', owner: 'L1', techs: ['T1', 'T2'], due: day(10), createdAt: at(-15), location: '', dayFee: 600, techFees: { T1: 600 }, branch: 'B1',
    tasks: [{ id: 1, text: 'สำรวจหน้างาน', done: true, proof: null, doneAt: at(-14), doneBy: 'T1' }, { id: 2, text: 'เดินสาย', done: true, proof: null, doneAt: at(-5), doneBy: 'T2' }, { id: 3, text: 'ติดตั้งกล้อง', done: false, proof: null, doneAt: null, doneBy: null }],
    reports: [{ id: 1, day: day(-1), pct: 60, done: 'เดินสายชั้น 1 เสร็จ', issue: '', next: 'ติดกล้องชั้น 1', photos: [], by: 'T1', at: at(-1), mailedAt: null, mailedTo: [] }],
    visits: [{ user: 'T1', day: day(-1), note: '', by: 'T1', at: at(-1) }] },
  { id: 'P2', name: 'ทำระบบสำรองข้อมูล', category: 'server', customer: 'CU2', siteId: 'S3', owner: 'L1', techs: ['T2'], due: day(0), createdAt: at(-3), location: '', dayFee: null, techFees: {}, branch: null,
    tasks: [{ id: 4, text: 'ติดตั้ง NAS', done: false, proof: null, doneAt: null, doneBy: null }], reports: [], visits: [] },
];

export function state(role) {
  const me = { admin: 'A1', team_leader: 'L1', technician: 'T1', customer: 'C1' }[role] || 'A1';
  const u = USERS[me], isCust = u.role === 'customer', manager = ['admin', 'team_leader'].includes(u.role);
  const clone = x => JSON.parse(JSON.stringify(x));
  let tickets = clone(TICKETS), users = clone(USERS), customers = clone(CUSTOMERS), projects = clone(PROJECTS);
  if (isCust) {
    tickets = tickets.filter(t => t.customer === u.customer && t.type !== 'line').map(t => ({ ...t, comments: t.comments.filter(c => c.vis === 'public'), worklogs: [], resolution: '' }));
    customers = { [u.customer]: customers[u.customer] };
    projects = projects.filter(p => p.customer === u.customer).map(p => ({ ...p, techFees: {} }));
    for (const k of Object.keys(users)) if (users[k].role === 'customer' && users[k].customer !== u.customer) delete users[k];
  }
  if (u.role === 'technician') projects = projects.filter(p => p.techs.includes(me));
  for (const k of Object.keys(users)) users[k].photo = null;
  return {
    branches: isCust ? [] : [{ id: 'B1', name: 'สาขาหลัก', address: 'กรุงเทพฯ', note: '' }],
    dmUnread: isCust ? 0 : 1, me, users, customers, tickets,
    audit: manager ? [{ at: at(-0.5), actor: 'หัวหน้า ทดสอบ', role: 'team_leader', action: 'มอบหมายงาน T-1002', detail: 'ช่างหนึ่ง ทดสอบ' }, { at: at(-1), actor: 'แอดมิน ทดสอบ', role: 'admin', action: 'แก้ไขบริษัท CU1', detail: '' }] : [],
    projects,
    notifs: [{ id: 1, to: me, title: 'งานใหม่', body: 'T-1001 อินเทอร์เน็ตทั้งชั้นใช้ไม่ได้', ticketId: 'T-1001', go: null, read: false, at: at(-0.1) }, { id: 2, to: me, title: 'อัปเดตงาน', body: 'T-1003', ticketId: 'T-1003', go: null, read: true, at: at(-1) }],
    joinRequests: manager || (isCust && u.approver) ? [{ id: 'J1', customer: 'CU1', siteId: 'S1', name: 'พนักงาน ใหม่', email: 'new@cu1.example.test', phone: '0800000099', photo: null, at: at(-0.2), status: 'pending' }] : [],
    // ปิดหน้าต่าง "ต้องส่งอีเมล" ที่เด้งเองหลังปิดหน้าต่างอื่น 0.4 วินาที (ตั้งเวลา → เด้งคนละขั้นแต่ละรอบ เทียบไม่ได้) · ปุ่มส่งอีเมลยังถูกกดทดสอบตามปกติ
    photoIds: [], mailGate: false,
    partners: manager ? [{ id: 'PA1', name: 'พาร์ทเนอร์ ทดสอบ', contact: 'คุณพา', phone: '0811111111', email: '', note: '' }] : [],
    assets: isCust && !u.approver ? [] : [{ id: 1, customer: 'CU1', site: 'S1', type: 'pc', name: 'PC-01', serial: 'SN001', usedBy: 'คุณหนึ่ง', status: 'active', note: '' }, { id: 2, customer: 'CU1', site: 'S2', type: 'printer', name: 'PRN-01', serial: 'SN002', usedBy: '', status: 'active', note: '' }],
    maDue: u.role === 'technician' ? [{ customerId: 'CU1', next: day(5) }] : [], maCust: u.role === 'technician' ? ['CU1'] : [],
    lineChat: isCust ? null : 'https://chat.line.biz/', lineOk: !isCust,
  };
}
