/* Guru IT Service Desk — UI แยกตามบทบาท เน้นลูกค้าใช้ง่าย · ใช้ได้ทั้งมือถือและคอมพิวเตอร์
   รูปแบบหน้า: หัวข้อใหญ่ · ไอคอนด้านขวา · ทางลัด · แท็บข้อความ · รายการ · ปุ่ม + ลอย · ทุกส่วนย่อ/ขยายได้ */
const $ = (id: string): any => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let locOverride = null;   // ใช้ตอนสร้าง PDF คนละภาษากับหน้าจอ (ทำแบบซิงโครนัส ไม่ให้หน้าจอกระพริบ)
const loc = () => locOverride || (lang === 'en' ? 'en-GB' : 'th-TH');
function fmt(d) { return d.toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' }); }
function fmtS(d) { return d.toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'medium' }); }
function fmtD(d) { return d.toLocaleDateString(loc(), { dateStyle: 'medium' }); }
/* วันที่+เวลาแบบสั้นบนการ์ดงาน: 18 พ.ย. 14:32 (ปีอื่นใส่ปีด้วย) */
function fmtW(d) { return d.toLocaleDateString(loc(), { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: '2-digit' } : {}) }) + ' ' + d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); }
function ago(d) {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'เมื่อสักครู่';
  if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`;
  if (s < 86400) return `${Math.floor(s / 3600)} ชม.ที่แล้ว`;
  return fmtD(d);
}
const enUser = id => users[id]?.engName || users[id]?.name || id;
const enCust = id => customers[id]?.engName || custName(id);
const nameOf = id => users[id]?.name || (id === 'system' ? 'ระบบ' : id);
/* ชื่อเล่นสำหรับการ์ดงาน (ไม่มีชื่อเล่นใช้ชื่อแรก) · ในหน้ารายละเอียดงานยังแสดงชื่อจริง */
const nickOf = id => users[id]?.nick || String(nameOf(id)).split(' ')[0];
const nicksOf = tk => techsOf(tk).map(nickOf).join(', ');
const shortOf = id => nameOf(id);   // แสดงชื่อจริงทุกที่ (ไม่ใช้ชื่อเล่น)
const mapUrl = addr => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
const isLink = v => /^https?:\/\/\S+$/i.test(String(v || '').trim());
const realAddr = s => (s?.address && !isLink(s.address) && s.address.trim() !== '-' ? s.address.trim() : '');   // ที่อยู่จริง (บางสถานที่วางลิงก์แผนที่ไว้ในช่องที่อยู่)
const siteMap = s => (s?.mapUrl || (isLink(s?.address) ? s.address.trim() : '') || (s?.lat && s?.lng ? `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}` : realAddr(s) ? mapUrl(realAddr(s)) : ''));   // ลิงก์ที่ใส่ไว้ > พิกัด > ค้นจากที่อยู่
const mapUrlErr = v => (v && !/^https?:\/\/\S+$/i.test(v) ? 'ลิงก์แผนที่ต้องขึ้นต้นด้วย https:// (คัดลอกจากปุ่มแชร์ใน Google Maps) หรือเว้นว่างไว้' : '');
const MAP_FIELD = (id, v = '') => `<label class="fl">ลิงก์แผนที่ (Google Maps) <small class="muted">ไม่บังคับ</small><input id="${id}" type="url" inputmode="url" maxlength="500" autocomplete="off" placeholder="https://maps.app.goo.gl/…" value="${esc(v)}"></label><p class="hint" style="margin:-4px 0 6px">เปิด Google Maps → ค้นหาสถานที่ → แชร์ → คัดลอกลิงก์ แล้ววางที่นี่ (แยกจากที่อยู่ข้างบน)</p>`;
const num = n => (+n || 0).toLocaleString(loc(), { maximumFractionDigits: 1 });
const hrs = n => `${num(n)} ชม.`;

const IC = {
  expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  bot: '<path d="M12 8V4H8"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M2 14h2M20 14h2M9 13v2M15 13v2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  filter: '<path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/>',
  home: '<path d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1h-4.5v-6h-5v6H5a1 1 0 01-1-1z"/>',
  list: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  chat: '<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  send: '<path d="M4 12l16-8-6 16-3-7z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M10.6 5.1A10 10 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-2.6 3.6M6.6 6.6A17 17 0 002 12s3.6 7 10 7a9.7 9.7 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2M3 3l18 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  ma: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V3h6v1M9 13l2.2 2.2L15.5 11"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  ticket: '<path d="M3 8.5A1.5 1.5 0 014.5 7h15A1.5 1.5 0 0121 8.5V10a2 2 0 000 4v1.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 15.5V14a2 2 0 000-4z"/><path d="M14.5 7v2M14.5 11v2M14.5 15v2"/>',
  flagline: '<path d="M5 21V4"/><path d="M5 4.5h13.2c.7 0 1.1.8.7 1.4L16.5 9.5l2.4 3.6c.4.6 0 1.4-.7 1.4H5"/>',
  board: '<rect x="3" y="3" width="18" height="18" rx="3.5"/><path d="M8 7.5v8M12 7.5v5M16 7.5v10.5"/>',
  me: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 007 0"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 016 4.8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
  doc: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  building: '<path d="M4 21V5.5A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V21"/><path d="M15 10h3.5A1.5 1.5 0 0 1 20 11.5V21"/><path d="M2.5 21h19"/><path d="M7.5 8h4M7.5 12h4M7.5 16h4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  chart: '<rect x="4" y="12" width="3.5" height="8" rx="1"/><rect x="10.25" y="7" width="3.5" height="13" rx="1"/><rect x="16.5" y="4" width="3.5" height="16" rx="1"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3M8 21h8"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  car: '<path d="M5 16h14M3 16v-4l2-5h14l2 5v4"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 01-1 1H4a1 1 0 01-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  palette: '<path d="M12 3a9 9 0 100 18c1.1 0 1.6-.9 1.2-1.8-.5-1 .2-2.2 1.3-2.2H17a4 4 0 004-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
  /* ไอคอนหมวดงาน (วาดใหม่ให้เรียบ เส้นเท่ากัน) */
  print: '<path d="M7 8V4h10v4"/><rect x="3.5" y="8" width="17" height="8.5" rx="2.5"/><path d="M7 14h10v6H7z"/><path d="M16.5 11h.01"/>',
  wifi: '<path d="M2.5 9.5a14 14 0 0119 0"/><path d="M5.5 13a9.5 9.5 0 0113 0"/><path d="M8.7 16.3a5 5 0 016.6 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
  key: '<circle cx="8" cy="15.5" r="4"/><path d="M11 12.5L19.5 4"/><path d="M16 7.5l2.5 2.5M18.5 5l2 2"/>',
  pc: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M9 20h6M12 16v4"/>',
  /* ไอคอนอุปกรณ์ลูกค้า: ภาพรวม (จอ + มือถือ) และแต่ละประเภท */
  devices: '<rect x="2.5" y="4" width="13" height="9.5" rx="2"/><path d="M6 18.5h6.5M9.25 13.5v5"/><rect x="17" y="8.5" width="5" height="11" rx="1.6"/><path d="M19.5 17h.01"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="2"/><path d="M2.5 19h19l-1.6-3.5H4.1z"/>',
  server: '<rect x="3.5" y="4" width="17" height="6.5" rx="2"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="2"/><path d="M7.5 7.25h.01M7.5 16.75h.01M12 7.25h5M12 16.75h5"/>',
  router: '<rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 17h.01M11 17h.01"/><path d="M8 11a5.5 5.5 0 018 0"/><path d="M5.5 8.2a9 9 0 0113 0"/>',
  box: '<path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2z"/><path d="M4 7.2l8 4.3 8-4.3M12 11.5V21"/>',
  tool: '<path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/>',
  cctv: '<path d="M16.75 12h3.63a1 1 0 01.9 1.45l-2.04 4.07a1 1 0 01-1.7.13l-2.13-2.97"/><path d="M17.1 9.05a1 1 0 01.45 1.34l-3.1 6.21a1 1 0 01-1.35.45L3.6 12.3a2.92 2.92 0 01-1.3-3.91L3.7 5.6a2.92 2.92 0 013.92-1.3z"/><path d="M2 19h3.76a2 2 0 001.8-1.1L9 15"/><path d="M2 21v-4"/><path d="M7 9h.01"/>',
  siren: '<path d="M7 18v-6a5 5 0 0110 0v6"/><path d="M5 21a1 1 0 001-1v-1a2 2 0 012-2h8a2 2 0 012 2v1a1 1 0 001 1z"/><path d="M12 12v6"/><path d="M12 2v1M4.9 4.9l.7.7M19.1 4.9l-.7.7M2 12h1M21 12h1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  folder: '<path d="M3.5 7a2 2 0 012-2H10l2 2.5h6.5a2 2 0 012 2V17a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>',
  bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>',
  note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 16h5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  nav: '<path d="M3 11l18-8-8 18-2-8z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  rows: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  cards: '<rect x="3.5" y="4" width="17" height="7" rx="2"/><rect x="3.5" y="13" width="17" height="7" rx="2"/>',
  fold: '<path d="M7 9l5-5 5 5M7 15l5 5 5-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18"/>',
};
/* ไอคอนชุดใหม่ (ทึบ/เต็มตัว แบบ Material) — ใช้ชื่อ 'f:ชื่อ' */
const FX = {
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  list: 'M19 3h-4.18C14.4 1.84 13.3 1 12 1c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z',
  chat: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
  team: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  user: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
  gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  build: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z',
  clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  report: 'M15.73 3H8.27L3 8.27v7.46L8.27 21h7.46L21 15.73V8.27L15.73 3zM12 17.3c-.72 0-1.3-.58-1.3-1.3 0-.72.58-1.3 1.3-1.3.72 0 1.3.58 1.3 1.3 0 .72-.58 1.3-1.3 1.3zm1-4.3h-2V7h2v6z',
  building: 'M17 11V3H7v4H3v14h8v-4h2v4h8V11h-4zM7 19H5v-2h2v2zm0-4H5v-2h2v2zm0-4H5V9h2v2zm4 4H9v-2h2v2zm0-4H9V9h2v2zm0-4H9V5h2v2zm4 8h-2v-2h2v2zm0-4h-2V9h2v2zm0-4h-2V5h2v2zm4 12h-2v-2h2v2zm0-4h-2v-2h2v2z',
  devices: 'M4 6h18V4H4c-1.1 0-2 .9-2 2v11H0v3h14v-3H4V6zm19 2h-6c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h6c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1zm-1 9h-4v-7h4v7z',
  chart: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
  ma: 'M19 3h-4.18C14.4 1.84 13.3 1 12 1c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm-2 14l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
  flag: 'M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z',
  warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  feedback: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 12h-2v-2h2v2zm0-4h-2V6h2v4z',
  work: 'M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z',
} as Record<string, string>;
/* ผู้ใช้ไม่ชอบไอคอนทึบ: ชื่อ 'f:…' ใช้ไอคอนเส้น (ชุด IC) แทนทุกที่ · ไม่มีคู่ในชุดเส้นจึงใช้ทึบ */
const FX_LINE = { warn: 'alert', feedback: 'note', build: 'tool', report: 'doc', flag: 'flagline', work: 'list' };
const icLine = n => { if (!n.startsWith('f:')) return n; const k = n.slice(2), o = IC[k] ? k : FX_LINE[k]; return o && IC[o] ? o : n; };
const ic = (n, s = 22, w = 1.8) => (n = icLine(n)).startsWith('f:') ? `<svg class="fx" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${FX[n.slice(2)]}"/></svg>` : `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

/* ค่าที่จำไว้ในเครื่องผู้ใช้ (ไม่มีก็ใช้ค่าเริ่มต้น) */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* โหมดส่วนตัว */ } },
};

let currentUser = null;   // null = ยังไม่เข้าสู่ระบบ → หน้าล็อกอิน (ตั้งจาก session ที่ server ตอนเปิดหน้า — ดูท้ายไฟล์)
let sheetStack = [];          // [{t:'ticket'|'partner', id}]
let tab = 'home';
// หน้าที่เปิดอยู่เก็บในแท็บเบราว์เซอร์นี้ เพื่อให้รีเฟรชแล้วยังอยู่หน้าเดิม (ปิดแท็บแล้วเริ่มที่หน้าหลัก)
const TAB_KEY = 'gitsd-tab';
const readTab = () => { try { return sessionStorage.getItem(TAB_KEY); } catch { return null; } };
let filter = 'all';
let doneTab: boolean | null = false;   // false = ยังไม่เสร็จ · true = เสร็จแล้ว (resolved/closed) · null = ทุกสถานะ (เลือก "ทั้งหมด" ที่เมนูสถานะ)
function setDoneTab(v) { doneTab = v === 'done'; filter = 'all'; renderAll(); }
let homeTab = null;
let histTab = 'ma';   // แท็บย่อยในประวัติงานของบริษัท: งาน MA · แจ้งเหตุ
function setHistTab(k) { histTab = k; renderSheet(); }
let techTab = 'jobs';   // แท็บหน้าหลักช่าง: งานที่ได้รับมอบหมาย · ปฏิทินงาน (แทนการเลื่อนลง)
let maView = 'co';   // หน้างานหมวด MA: co = รายชื่อบริษัท MA เดือนนี้ · list = รายการงาน (เมื่อเลือกสถานะที่เมนูซ้าย)
let query = '', showSearch = false;
let cmtVis = 'public';
let tkTab = 'chat';   // แท็บที่เปิดอยู่ในหน้างาน: chat · info · wl · hist
let cmtDraft = '';
let gpsTimer = null;
let jobType = 'ma';   // ประเภทงานที่ทีมงานเลือกดู (หน้างาน / หน้าแรก)
let rpt = { partner: 'all', period: '28', view: 'summary', dim: 'partner', tech: 'all', metric: 'done' };
let pfilter = 'all', pquery = '';
let draft = { desc: '', urgent: false, site: '' };   // ร่างแจ้งปัญหาของลูกค้า — ไม่หายเมื่อปิดฟอร์มโดยไม่ตั้งใจ
const pending = { create: [], cmt: [], report: [], wl: [], claim: [], pay: [], pjr: [] };  // รูปที่เลือกไว้แต่ยังไม่ส่ง
let folds = store.get('gitsd-folds', {});            // ส่วนที่ผู้ใช้ย่อ/ขยายไว้
/* ค่าเริ่มต้นใหม่ของหน้าหลัก: ปฏิทินเปิด · MA เดือนนี้ย่อ — ล้างค่าที่เคยจำไว้ของสองส่วนนี้ครั้งเดียว */
if (!store.get('gitsd-folds-v2', false)) { for (const k of ['a-plan', 'l-plan', 'a-ma', 'l-ma']) delete folds[k]; store.set('gitsd-folds', folds); store.set('gitsd-folds-v2', true); }
// รายการงานแบบย่อ (แถวเดียว) ทุกหน้าจอ ไม่มีปุ่มสลับ — เจ้าของสั่ง 1 ธ.ค. 2026: การ์ดแบบเต็มข้อมูลเยอะเกินไป ดูรก (เดิมแต่ละเบราว์เซอร์จำค่าเอง หน้าจอเลยไม่เหมือนกัน)
const dense = true;

const isOpen = tk => !['resolved', 'closed'].includes(tk.status);
// เรียงงาน: ค้างอยู่ก่อนเสมอ · ความสำคัญ (ด่วนมาก→ต่ำ) ถ้าเท่ากันให้งานที่แจ้งเก่าสุดก่อน · หรือเรียงตามวันที่แจ้ง (เก่าสุดก่อน)
const submitted = tk => +tk.history[0].at;
const byPriority = (a, b) => (+isOpen(b) - +isOpen(a)) || (PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]) || (submitted(a) - submitted(b));
const byDate = (a, b) => (+isOpen(b) - +isOpen(a)) || (submitted(a) - submitted(b));
let sortBy = store.get('gitsd-sort', 'priority');
function setSort(k) { sortBy = k; store.set('gitsd-sort', k); renderAll(); }

/* ---------- Toast ---------- */
let toastT;
function toast(msg: string, ms = 2400, tap: (() => void) | null = null) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); el.classList.toggle('tap', !!tap); el.classList.remove('chat'); el.onclick = tap && (() => { el.classList.remove('show'); tap(); }); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }

/* ---------- โหมดสี: กลางวัน / กลางคืน ---------- */
const THEMES = [['light', 'กลางวัน', 'sun'], ['dark', 'กลางคืน', 'moon']];
const THEME_COLOR = { light: '#F3F6FA', dark: '#0D141C' };
let theme = document.documentElement.dataset.theme || 'light';
function applyTheme() {
  if (!THEME_COLOR[theme]) theme = 'light';   // เครื่องที่เคยเลือกโหมด "ปกติ" ที่เลิกใช้แล้ว
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEME_COLOR[theme]);
}
function setTheme(t) {
  theme = t; applyTheme();
  try { localStorage.setItem('gitsd-theme', t); } catch { /* ใช้ได้เฉพาะรอบนี้ */ }
  if (tab === 'me') renderAll();
}

/* ---------- ย่อ/ขยาย ---------- */
function fold(key, title, body, opts: any = {}) {
  // คอมพิวเตอร์: เปิดทุกส่วนไว้ก่อน (จอกว้างพอ ไม่ต้องกดหา) · ถ้าผู้ใช้พับ/ขยายเองก็ใช้ค่าที่เลือก
  const open = key in folds ? folds[key] : opts.start === 'closed' ? false : opts.open !== false || matchMedia('(min-width:960px)').matches;
  return `<section class="fold ${open ? 'open' : ''}" data-fold="${key}">
    <div class="fold-h"><button class="fold-btn" onclick="toggleFold('${key}')" aria-expanded="${open}">
      <span class="fold-t">${title}</span>${opts.count != null ? `<span class="cnt ${opts.hot ? 'hot' : ''}">${opts.count}</span>` : ''}<span class="sp"></span><span class="fold-ic" title="${open ? 'ย่อ' : 'ขยาย'}">${ic('chev', 18, 2)}</span></button>
      ${opts.extra || ''}</div>
    <div class="fold-b">${body}</div></section>`;
}
function toggleFold(key, force) {
  document.querySelectorAll(`[data-fold="${key}"]`).forEach(s => {
    const open = force ?? !s.classList.contains('open');
    s.classList.toggle('open', open);
    s.classList.toggle('just-open', open);   // เล่นอนิเมชันเฉพาะตอนผู้ใช้กดเปิด (วาดหน้าใหม่จะไม่มีคลาสนี้)
    s.querySelector('.fold-btn')?.setAttribute('aria-expanded', open);
    folds[key] = open;
  });
  store.set('gitsd-folds', folds);
}
function toggleAllFolds(scopeId) {
  const secs = [...$(scopeId).querySelectorAll('.fold')];
  const anyOpen = secs.some(s => s.classList.contains('open'));
  secs.forEach(s => toggleFold(s.dataset.fold, !anyOpen));
  toast(anyOpen ? 'ย่อทั้งหมดแล้ว' : 'ขยายทั้งหมดแล้ว');
}

/* ---------- ปุ่มย้อนกลับของมือถือ/เบราว์เซอร์: ปิดหน้าซ้อนแทนการออกจากเว็บ ---------- */
let ovEntry = false, ignorePop = false, tabEntry = false;
const anyOverlay =() => ['modal', 'doc', 'lightbox'].some(id => $(id).classList.contains('open')) || sheetStack.length > 0;
function syncHistory() {
  setTimeout(() => {
    if (anyOverlay() && !ovEntry) { history.pushState({ ov: 1 }, ''); ovEntry = true; }
    else if (!anyOverlay() && ovEntry) { ovEntry = false; ignorePop = true; history.back(); syncTab(); }
  }, 0);
}
/* ปุ่มย้อนกลับของเครื่อง = ไปหน้าก่อนหน้าในแอป (tabStack) ไม่ใช่ออกจากเว็บ: เก็บรายการประวัติไว้ 1 อันตลอดที่ยังมีหน้าให้ย้อน · หมดแล้วเก็บคืน */
function syncTab() {
  setTimeout(() => {
    if (ovEntry) return;   // หน้าซ้อนเปิดอยู่: รอปิดก่อน (syncHistory เรียกซ้ำตอนปิด)
    const canBack = tabStack.length > 0 || (!!currentUser && tab !== 'home');   // อยู่หน้าอื่นที่ไม่มีประวัติ (เช่นเปิดจากลิงก์): ย้อนกลับไปหน้าหลักก่อน
    if (canBack && !tabEntry) { history.pushState({ tb: 1 }, ''); tabEntry = true; }
    else if (!canBack && tabEntry) { tabEntry = false; ignorePop = true; history.back(); }
  }, 150);
}
window.addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  if (!ovEntry) { if (tabEntry) { tabEntry = false; goBack(); syncTab(); } return; }
  ovEntry = false; closeTop(); syncHistory();
});
function closeTop() {
  if (navOpen) return toggleNav(false);
  if ($('lightbox').classList.contains('open')) return closeLightbox();
  if ($('doc').classList.contains('open')) return closeDoc();
  if ($('modal').classList.contains('open')) return closeModal();
  if (sheetStack.length) return backSheet();
}

/* ---------- พิมพ์ด้วยเสียง (Web Speech API, ภาษาไทย) ----------
   รู้จำทีละประโยค (continuous=false) แล้วเริ่มใหม่เองจนกว่าผู้ใช้จะแตะไมค์หยุด — Chrome บน Android ทำข้อความซ้ำเมื่อใช้ continuous=true และมักหยุดเองหลังเงียบ
   ปุ่มแสดงเสมอ: เบราว์เซอร์ที่ไม่รองรับ (เช่น แอปที่ติดตั้งบน iPhone, เบราว์เซอร์ในแอป LINE) แตะแล้วบอกทางเลือก แทนที่จะไม่มีปุ่มให้เห็น */
const speechCtor = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recWant = false;
function voiceBtn(target, label?) {
  return `<button type="button" class="tool-btn mic" id="mic-${target}" onclick="toggleVoice('${target}')" aria-pressed="false" aria-label="พิมพ์ด้วยเสียง">${ic('mic', 20, 2)}${label ? `<span>${label}</span>` : ''}</button>`;
}
const voiceErr = code => code === 'not-allowed' || code === 'service-not-allowed' ? 'ไมโครโฟนถูกบล็อก — อนุญาตไมโครโฟนให้เว็บนี้ในการตั้งค่าเบราว์เซอร์ แล้วลองใหม่'
  : code === 'audio-capture' ? 'ไม่พบไมโครโฟนในเครื่องนี้'
  : code === 'network' ? 'เชื่อมต่อบริการรู้จำเสียงไม่ได้ — ต้องต่ออินเทอร์เน็ต (เบราว์เซอร์ส่งเสียงไปประมวลผลที่เซิร์ฟเวอร์)'
  : code === 'language-not-supported' ? 'เบราว์เซอร์นี้ยังไม่รองรับภาษาไทยในการพิมพ์ด้วยเสียง'
  : `ใช้เสียงไม่ได้ในตอนนี้ (${code || 'error'}) — พิมพ์แทน หรือกดไมค์บนคีย์บอร์ดมือถือ`;
function toggleVoice(target) {
  const SR = speechCtor();
  if (!SR) return toast('เบราว์เซอร์นี้ไม่รองรับพิมพ์ด้วยเสียง — ใช้ปุ่มไมค์บนคีย์บอร์ดมือถือ หรือเปิดเว็บใน Chrome / Safari');
  if (rec || recWant) { recWant = false; rec?.stop(); return; }
  if (!$(target)) return;
  const baseOf = () => { const v = ($(target) as HTMLTextAreaElement | null)?.value || ''; return v.trim() ? v.replace(/\s*$/, ' ') : ''; };
  let base = baseOf(), idle = 0, failed = false;
  recWant = true;
  const run = () => {
    let finalText = '';
    const r = new SR(); rec = r; r.lang = lang === 'en' ? 'en-US' : 'th-TH'; r.interimResults = true; r.continuous = false;
    r.onresult = e => {
      let interim = ''; idle = 0;
      for (let i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) finalText += e.results[i][0].transcript; else interim += e.results[i][0].transcript; }
      const ta = $(target) as HTMLTextAreaElement | null; if (!ta) return;
      ta.value = base + finalText + interim; ta.dispatchEvent(new Event('input'));
    };
    r.onerror = e => {
      if (e.error === 'aborted') return;
      if (e.error === 'no-speech') { idle++; return; }   // เงียบ: เริ่มฟังใหม่เอง (เงียบ 2 รอบติดกันถึงหยุด)
      failed = true; recWant = false; toast(voiceErr(e.error));
    };
    r.onend = () => {
      rec = null; base = baseOf();
      if (recWant && !failed && idle < 2) { try { run(); return; } catch (err) { failed = true; toast(voiceErr(err?.name)); } }
      else if (recWant && idle >= 2) toast('ไม่ได้ยินเสียง — แตะไมค์เพื่อลองใหม่');
      recWant = false; setMic(target, false);
    };
    r.start();
  };
  try { run(); setMic(target, true); } catch (err) { rec = null; recWant = false; toast(voiceErr(err?.name)); }
}
function setMic(target, on) {
  const b = $(`mic-${target}`);
  if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $(`vb-${target}`)?.classList.toggle('listening', on);
}
function stopVoice() { recWant = false; if (rec) { rec.abort(); rec = null; } }
const voiceBox = (id, attrs, value = '') => `<div class="voicebox" id="vb-${id}"><textarea id="${id}" ${attrs}>${esc(value)}</textarea><div class="listening-tag" aria-live="polite"><i></i>กำลังฟัง… พูดได้เลย แตะไมค์อีกครั้งเมื่อพูดจบ</div></div>`;

/* ---------- รูปภาพ: ย่อขนาดในเครื่องก่อนแนบ ---------- */
const MAX_PHOTOS = 5, MAX_CLAIM_PHOTOS = 7;
const maxOf = (key: string) => (key === 'claim' ? MAX_CLAIM_PHOTOS : key === 'pay' ? 3 : key === 'pjr' ? Math.max(0, 4 - drKeep.length) : MAX_PHOTOS);
async function compressPhoto(file, maxSide = 1024, quality = 0.7) {
  if (!file.type.startsWith('image/')) throw new Error('not image');
  const bmp = await createImageBitmap(file);
  /* ย่อเหลือด้านยาว 1024px (~100KB) เพราะรูปเก็บใน localStorage ที่จุราว 5MB */
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const id = `P${nextPhotoNo++}`; PHOTOS[id] = c.toDataURL('image/jpeg', quality);
  return id;
}
/* วางรูป (แคปจอ/คัดลอกรูป แล้ว Ctrl+V) ลงช่องพิมพ์แชทงาน = แนบรูปเหมือนกดปุ่มรูป */
document.addEventListener('paste', e => {
  if ((e.target as HTMLElement)?.id !== 'newCmt') return;
  const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
  if (!files.length) return;   // ข้อความล้วน = วางตามปกติ
  e.preventDefault(); addPhotos('cmt', { files });
});
async function addPhotos(key, input) {
  const files = [...input.files]; input.value = '';
  const room = maxOf(key) - pending[key].length;
  if (room <= 0) return toast(`แนบได้สูงสุด ${maxOf(key)} รูป`);
  if (files.length > room) toast(`แนบได้อีก ${room} รูป`);
  for (const f of files.slice(0, room)) {
    try { pending[key].push(key === 'claim' || key === 'pay' ? await compressPhoto(f, 1280, 0.72) : await compressPhoto(f)); }   // สลิปต้องอ่านตัวเลขได้ชัด จึงละเอียดกว่ารูปทั่วไป
     catch { toast('เปิดไฟล์รูปนี้ไม่ได้'); }
  }
  renderThumbs(key);
}
function dropPhoto(id) { delete PHOTOS[id]; }
function removePhoto(key, i) { dropPhoto(pending[key].splice(i, 1)[0]); renderThumbs(key); }
function clearPending(key) { pending[key].forEach(dropPhoto); pending[key] = []; }
const thumbsHtml = key => pending[key].map((id, i) => `<div class="th"><img src="${PHOTOS[id]}" alt="รูปที่ ${i + 1}"><button type="button" onclick="removePhoto('${key}',${i})" aria-label="ลบรูปที่ ${i + 1}">${ic('x', 13, 2.8)}</button></div>`).join('');
const thumbsBox = key => `<div class="thumbs" id="thumbs-${key}" ${pending[key].length ? '' : 'hidden'}>${thumbsHtml(key)}</div>`;
function renderThumbs(key) {
  const el = $(`thumbs-${key}`); if (el) { el.innerHTML = thumbsHtml(key); el.hidden = !pending[key].length; }
  const n = $(`pcount-${key}`); if (n) n.textContent = pending[key].length ? ` ${pending[key].length}/${maxOf(key)}` : '';
}
const photoBtn = (key, label?) => `<button type="button" class="tool-btn" onclick="$('file-${key}').click()" aria-label="แนบรูป">${ic('camera', 20, 2)}${label ? `<span>${label}<b id="pcount-${key}">${pending[key].length ? ` ${pending[key].length}/${maxOf(key)}` : ''}</b></span>` : ''}</button>
  <input type="file" id="file-${key}" accept="image/*" multiple hidden onchange="addPhotos('${key}',this)">`;
const gallery = (ids, big?) => ids?.length ? `<div class="gallery${big ? " big" : ""}">${ids.filter(id => PHOTOS[id]).map(id => `<button type="button" class="gimg" onclick="openLightbox('${id}')" aria-label="ดูรูปขนาดใหญ่"><img src="${PHOTOS[id]}" alt="" loading="lazy"></button>`).join('')}</div>` : '';
function openLightbox(id) {
  $('lbImg').src = PHOTOS[id]; $('lightbox').classList.add('open'); syncHistory(); lbOcrBtn();
}
/* ปุ่ม "อ่านข้อความในรูป" บนรูปที่เปิดดู (รูปในงาน และรูปในแชทส่วนตัว) */
function lbOcrBtn() {
  if (isStaff(currentUser) && !$('lbOcr')) $('lightbox').insertAdjacentHTML('beforeend', `<button type="button" class="lb-ocr" id="lbOcr" onclick="event.stopPropagation();ocrLightbox()">${ic('doc', 16, 2)}อ่านข้อความในรูป</button>`);
}
/* ---------- อ่านข้อความจากรูป (OCR ไทย + อังกฤษ) — ประมวลผลในเครื่องด้วย Tesseract.js โหลดครั้งแรกที่ใช้ (ไม่ส่งรูปไปเซิร์ฟเวอร์ใด) ---------- */
let ocrLib: Promise<any> | null = null, ocrBusy = false;
const ocrLoad = () => ocrLib ||= new Promise((res, rej) => {
  if ((window as any).Tesseract) return res((window as any).Tesseract);
  const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; sc.async = true;
  sc.onload = () => res((window as any).Tesseract); sc.onerror = () => { ocrLib = null; rej(new Error('load')); };
  document.head.appendChild(sc);
});
async function ocrText(img: Blob | string): Promise<string> {
  const T = await ocrLoad(); img = await img;   // รูปจากแชทส่วนตัว: โหลดเป็นไฟล์ก่อน (ใช้คุกกี้เข้าสู่ระบบ)
  const r = await T.recognize(img, 'tha+eng', { logger: m => { if (m.status === 'recognizing text') toast(`กำลังอ่านข้อความ… ${Math.round((m.progress || 0) * 100)}%`, 3000); } });
  return String(r?.data?.text || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
async function ocrRun(img: Blob | string, done: (t: string) => void) {
  if (ocrBusy) return toast('กำลังอ่านรูปก่อนหน้าอยู่ รอสักครู่');
  ocrBusy = true; toast('กำลังเตรียมตัวอ่านข้อความ (ครั้งแรกใช้เวลาสักครู่)…', 6000);
  try { const t = await ocrText(img); if (t) done(t); else toast('ไม่พบข้อความในรูปนี้'); }
  catch (e) { toast(e?.message === 'load' ? 'โหลดตัวอ่านข้อความไม่ได้ — ตรวจการเชื่อมต่ออินเทอร์เน็ต' : 'อ่านข้อความจากรูปไม่สำเร็จ ลองรูปที่ชัดขึ้น'); }
  finally { ocrBusy = false; }
}
/* ปุ่มในช่องพิมพ์: เลือก/ถ่ายรูป → อ่านข้อความ → ใส่ต่อท้ายในช่องพิมพ์ (แก้ไขก่อนส่งได้) */
const ocrBtn = (target: string, cls = 'tool-btn') => `<button type="button" class="${cls}" onclick="$('ocr-${target}').click()" aria-label="อ่านข้อความจากรูป" title="อ่านข้อความจากรูป">${ic('doc', cls === 'dm-tool' ? 24 : 20, 1.9)}${cls === 'tool-btn' ? '<span>อ่านจากรูป</span>' : ''}</button><input type="file" id="ocr-${target}" accept="image/*" hidden onchange="ocrPick(this,'${target}')">`;
function ocrPut(target: string, t: string) {
  const el = $(target) as HTMLTextAreaElement | null; if (!el) { navigator.clipboard?.writeText(t); return toast('คัดลอกข้อความแล้ว'); }
  el.value = el.value.trim() ? el.value.replace(/\s+$/, '') + '\n' + t : t; el.dispatchEvent(new Event('input')); el.focus();
  toast('ใส่ข้อความจากรูปแล้ว — ตรวจ/แก้ก่อนส่ง');
}
function ocrPick(input: HTMLInputElement, target: string) { const f = input.files?.[0]; input.value = ''; if (f) ocrRun(f, t => ocrPut(target, t)); }
/* อ่านข้อความในรูปแบบ LINE: ไฮไลต์ข้อความบนรูป แตะคำเพื่อเลือก แล้วคัดลอก (ไม่เลือก = คัดลอกทั้งหมด) */
let ocrWords: { t: string; b: any; ln: number }[] = [], ocrSel = new Set<number>(), ocrNat = { w: 0, h: 0 };
function ocrLightbox() {
  const im = $('lbImg') as HTMLImageElement, src = im.src; if (!src) return;
  const img = src.startsWith('data:') ? src : fetch(src, { credentials: 'same-origin' }).then(r => r.blob());
  if (ocrBusy) return toast('กำลังอ่านรูปก่อนหน้าอยู่ รอสักครู่');
  ocrBusy = true; const b = $('lbOcr'); if (b) b.innerHTML = `${ic('clock', 16, 2)}กำลังอ่านข้อความ…`;
  (async () => {
    try {
      const T = await ocrLoad(), r = await T.recognize(await img, 'tha+eng', { logger: m => { if (m.status === 'recognizing text' && $('lbOcr')) $('lbOcr').innerHTML = `${ic('clock', 16, 2)}กำลังอ่านข้อความ… ${Math.round((m.progress || 0) * 100)}%`; } });
      const lines = (r?.data?.lines || []).filter(l => String(l.text || '').trim());
      /* ภาษาไทยตัวอ่านมักแยกกรอบเป็นทีละตัวอักษร แต่ข้อความของบรรทัดเว้นวรรคถูกต้อง → เดินตามข้อความบรรทัด:
         ชิ้นที่ต่อกันโดยไม่มีช่องว่างในข้อความบรรทัด = คำเดียวกัน (รวมกรอบ) · มีช่องว่างคั่น = คนละคำ */
      const merge = (p, w) => { p.t += w.t; p.b = { x0: Math.min(p.b.x0, w.b.x0), y0: Math.min(p.b.y0, w.b.y0), x1: Math.max(p.b.x1, w.b.x1), y1: Math.max(p.b.y1, w.b.y1) }; };
      ocrWords = lines.flatMap((l, ln) => {
        const txt = String(l.text || ''), out: { t: string; b: any; ln: number }[] = []; let at = 0;
        for (const w of (l.words?.length ? l.words : [l])) {
          const t = String(w.text || '').trim(); if (!t) continue;
          const k = txt.indexOf(t, at), gap = k >= 0 ? /\s/.test(txt.slice(at, k)) : true; if (k >= 0) at = k + t.length;
          const p = out[out.length - 1];
          if (p && !gap) merge(p, { t, b: w.bbox }); else out.push({ t, b: { ...w.bbox }, ln });
        }
        return out;
      });
      ocrSel = new Set(); ocrNat = { w: im.naturalWidth, h: im.naturalHeight };
      if (!ocrWords.length) { toast('ไม่พบข้อความในรูปนี้'); lbOcrReset(); return; }
      ocrOverlay();
    } catch (e) { toast(e?.message === 'load' ? 'โหลดตัวอ่านข้อความไม่ได้ — ตรวจการเชื่อมต่ออินเทอร์เน็ต' : 'อ่านข้อความจากรูปไม่สำเร็จ ลองรูปที่ชัดขึ้น'); lbOcrReset(); }
    finally { ocrBusy = false; }
  })();
}
function ocrOverlay() {
  const lb = $('lightbox'), im = $('lbImg') as HTMLImageElement; if (!lb.classList.contains('open') || !ocrWords.length) return;
  // คอมย่อทั้งหน้าด้วย zoom (html) — getBoundingClientRect เป็นพิกัดจอ แต่ left/top/width ใน CSS ถูกย่ออีกรอบ → หารด้วย zoom
  const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1, b0 = im.getBoundingClientRect();
  const r = { left: b0.left / z, top: b0.top / z, width: b0.width / z, height: b0.height / z }, k = r.width / (ocrNat.w || im.naturalWidth || r.width);
  let ov = $('lbOv'); if (!ov) { ov = document.createElement('div'); ov.id = 'lbOv'; ov.className = 'lb-ov'; ov.addEventListener('click', e => e.stopPropagation()); lb.appendChild(ov); }
  ov.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  ov.innerHTML = ocrWords.map((w, i) => `<span class="lb-w${ocrSel.has(i) ? ' on' : ''}" style="left:${w.b.x0 * k - 2}px;top:${w.b.y0 * k - 2}px;width:${(w.b.x1 - w.b.x0) * k + 4}px;height:${(w.b.y1 - w.b.y0) * k + 4}px" onclick="ocrTog(${i})" title="${esc(w.t)}"></span>`).join('');
  const n = ocrSel.size, bar = `<div class="lb-bar" id="lbOcr" onclick="event.stopPropagation()">
    <button type="button" onclick="ocrSelAll()">${n === ocrWords.length ? 'ยกเลิกเลือก' : 'เลือกทั้งหมด'}</button>
    <button type="button" class="pri" onclick="ocrCopy()">${ic('doc', 16, 2)}${n ? `คัดลอก (${n})` : 'คัดลอกทั้งหมด'}</button></div>`;
  $('lbOcr')?.remove(); lb.insertAdjacentHTML('beforeend', bar);
}
function ocrTog(i: number) { ocrSel.has(i) ? ocrSel.delete(i) : ocrSel.add(i); ocrOverlay(); }
function ocrSelAll() { ocrSel = ocrSel.size === ocrWords.length ? new Set() : new Set(ocrWords.map((_, i) => i)); ocrOverlay(); }
/* คำที่เลือกเรียงตามบรรทัด: บรรทัดเดียวกันคั่นช่องว่าง (ภาษาไทยต่อกันเลย) · ต่างบรรทัดขึ้นบรรทัดใหม่ */
function ocrCopy() {
  const ids = ocrSel.size ? [...ocrSel].sort((a, b) => a - b) : ocrWords.map((_, i) => i);
  let out = '', last = -1, prev = '';
  for (const i of ids) { const w = ocrWords[i]; if (last >= 0) out += w.ln !== last ? '\n' : /[฀-๿]$/.test(prev) && /^[฀-๿]/.test(w.t) ? '' : ' '; out += w.t; last = w.ln; prev = w.t; }
  const done = () => toast(`คัดลอกแล้ว: ${out.length > 40 ? out.slice(0, 40) + '…' : out}`);
  (navigator.clipboard?.writeText(out) || Promise.reject()).then(done, () => { const ta = document.createElement('textarea'); ta.value = out; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); });
}
function lbOcrReset() { $('lbOv')?.remove(); $('lbOcr')?.remove(); ocrWords = []; ocrSel = new Set(); lbOcrBtn(); }
window.addEventListener('resize', () => { if ($('lbOv')) ocrOverlay(); });
function closeLightbox() { $('lightbox').classList.remove('open'); $('lbOv')?.remove(); $('lbOcr')?.remove(); ocrWords = []; ocrSel = new Set(); syncHistory(); }

/* ---------- เข้าใช้งานในฐานะผู้ใช้คนนี้ (หลังเข้าสู่ระบบ) ---------- */
function switchUser(id) {
  if (!users[id]) return;
  currentUser = users[id]; filter = 'all'; homeTab = null; query = ''; showSearch = false; tab = 'home'; tabStack = []; rpt.partner = 'all';
  draft = { desc: '', urgent: false, site: '' }; cmtDraft = '';
  Object.keys(pending).forEach(clearPending);
  closeModal(); closeDoc(); closeLightbox(); closeSheet(); renderAll(); $('screen').scrollTo(0, 0);
  toast(`เข้าใช้งานในฐานะ ${ROLE_LABEL[currentUser.role]}: ${currentUser.name}`);
  deliverNotifs();
}
// ลบ session ที่ server ด้วย แล้วล้างข้อมูลบนจอ (เครื่องที่ใช้ร่วมกันจะไม่เหลือข้อมูลของคนก่อน)
async function logout() {
  await api('/logout', {}).catch(() => {});
  clearData(); currentUser = null; closeModal(); closeSheet(); renderAll();
}

/* ---------- เมนู (มือถือ = แถบล่าง, คอมพิวเตอร์ = แถบซ้าย) — สูงสุด 5 ช่อง ---------- */
function tabsFor(u) {
  if (u.role !== 'customer' && !lineOk) return tabsForAll(u).filter(t => t.id !== 'line');   // งานจาก LINE: เฉพาะบัญชีที่กำหนด
  return tabsForAll(u);
}
function tabsForAll(u) {
  if (u.role === 'customer') return [{ id: 'home', label: 'หน้าหลัก', icon: 'home' }, { id: 'tickets', label: 'งานของฉัน', icon: 'list' }];
  const projectsTab = { id: 'projects', label: u.role === 'customer' ? 'โปรเจกต์' : 'งานอื่นๆ', icon: 'flagline' };
  if (u.role === 'technician') return [{ id: 'home', label: 'หน้าหลัก', icon: 'home' }, { id: 'tickets', label: 'งานออนไซต์', icon: 'list' }, { id: 'line', label: 'ทิกเก็ต', icon: 'ticket' }, { id: 'mission', label: 'ภารกิจ', icon: 'pin' }, projectsTab];
  return [{ id: 'home', label: 'หน้าหลัก', icon: 'home' }, { id: 'tickets', label: 'งานออนไซต์', icon: 'list' }, { id: 'line', label: 'ทิกเก็ต', icon: 'ticket' }, projectsTab, { id: 'team', label: 'ทีมช่าง', icon: 'team' }];
}
/* หน้าที่เข้าถึงได้แต่ไม่อยู่ในเมนูหลัก (เปิดจากทางลัดหน้าหลัก / หน้า "ฉัน") */
function screensFor(u) {
  const s = new Set(tabsFor(u).map(t => t.id)); s.add('me'); s.add('settings');   // หน้า "ฉัน" เปิดจากรูปโปรไฟล์มุมซ้ายบน
  if (canSeeMissions(u)) s.add('mission');
  if (canManageUsers(u)) s.add('users');
  if (canSeePartners(u)) s.add('partners');
  if (canSeeSummaryReport(u)) s.add('reports');
  if (u.role === 'customer') s.add('projects');
  if (u.role === 'technician') { s.add('history'); if (lineOk) s.add('line'); }
  return s;
}
function tabBadge(u, id) {
  const vis = visibleTickets(u);
  if (id === 'home' && u.role === 'customer') return vis.filter(x => canSignOff(u, x)).length + pendingJoins(u).length;
  if (id === 'line') return isManager(u) ? lineBadge() : u.role === 'technician' ? tickets.filter(lineUnclaimed).length : 0;   // ช่าง: งาน LINE ที่ยังไม่มีคนรับ
  if (id === 'projects') return isStaff(u) ? projects.filter(pjDueToday).length : 0;
  if (id !== 'tickets') return 0;
  if (isManager(u)) return vis.filter(x => x.status === 'new').length;
  if (u.role === 'technician') return vis.filter(x => x.status === 'assigned').length;
  return 0;
}
function renderTabbar() {
  const list = tabsFor(currentUser);
  if (!screensFor(currentUser).has(tab)) tab = 'home';
  const item = x => { const b = tabBadge(currentUser, x.id);
    return `<button class="tab ${x.id === tab ? 'on' : ''}" onclick="goTab('${x.id}')" aria-label="${x.label}" title="${x.label}" ${x.id === tab ? 'aria-current="page"' : ''}>
      <i>${ic(x.icon, 24, 1.7)}${b ? `<span class="bdg" aria-label="${b} รายการ">${b}</span>` : ''}</i><span>${x.label}</span></button>`; };
  $('tabbar').innerHTML = `<button class="rail-hb" onclick="toggleNav()" aria-label="เมนู" title="เมนู">${hbIcon}</button>`
    + list.map(item).join('')
    + `<button class="tab rail-only ${tab === 'me' || tab === 'settings' ? 'on' : ''}" onclick="goTab('me')"><i>${ic('user', 24, 1.8)}</i><span>คุณ</span></button>`;
  renderNav();
}
/* เมนูสามขีด (แบบ YouTube): หน้าหลักทั้งหมด · ทางลัดผู้ดูแล · คุณ · ตั้งค่า */
const hbIcon = '<span class="hbi" aria-hidden="true"><i></i><i></i><i></i></span>';
let navOpen = false;
function toggleNav(v?: boolean) { navOpen = v === undefined ? !navOpen : v; renderNav(); }
function renderNav() {
  let el = document.getElementById('navDrawer');
  if (!el) { el = document.createElement('div'); el.id = 'navDrawer'; document.body.appendChild(el); }
  const u = currentUser; if (!u || joinCid) { el.innerHTML = ''; return; }
  const list = tabsFor(u), sc = isManager(u) ? shortcutItems(u) : [];
  const oldIc = (n: string) => ({ 'f:work': 'list', 'f:flag': 'folder' } as Record<string, string>)[n] || n.replace(/^f:/, '');   // เมนูสามขีดใช้ไอคอนเส้นแบบเดิม
  const row = (icon, label, fn, on = false, sub = '', badge: any = '') => `<button class="nv-i${on ? ' on' : ''}" onclick="toggleNav(false);${fn}">${ic(oldIc(icon), 22, 1.8)}<span class="nv-l">${label}</span>${sub ? `<span class="nv-s">${sub}</span>` : ''}${badge ? `<b class="nv-b">${badge}</b>` : ''}</button>`;
  const html = `<div class="nv-bg" onclick="toggleNav(false)"></div><aside class="nv-p" role="dialog" aria-label="เมนู">
    <div class="nv-h"><button class="rail-hb" onclick="toggleNav(false)" aria-label="ปิดเมนู">${hbIcon}</button><button class="logo-btn" onclick="toggleNav(false);goHome()" aria-label="กลับหน้าหลัก">${wordmark()}</button></div>
    <div class="nv-sc">
    ${list.map(x => row(x.icon, x.label, `goTab('${x.id}')`, x.id === tab, '', tabBadge(u, x.id))).join('')}
    ${sc.length ? `<div class="nv-sep"></div><div class="nv-t">ทางลัด</div>${sc.map(t => row(t.icon, t.label, t.fn.replace(/"/g, "'"), false, t.sub || '', t.badge)).join('')}` : ''}
    ${isStaff(u) ? `<div class="nv-sep"></div>${row('building', 'จัดการสาขา', 'openBranches()', false, branches.length ? `${branches.length} สาขา` : '')}` : ''}
    <div class="nv-sep"></div>
    ${row('f:user', 'คุณ', "goTab('me')", tab === 'me')}
    ${row('f:gear', 'ตั้งค่า', "goTab('settings')", tab === 'settings')}
    </div><div class="nv-f">${footLogo}</div></aside>`;
  /* วาดใหม่เฉพาะตอนเนื้อหาเปลี่ยนจริง — ระบบรีเฟรชหน้าเป็นระยะ ถ้าสร้างเมนูใหม่ทุกครั้งจะกดไม่ติดและเลื่อนเข้าซ้ำ */
  if (el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; }
  el.className = navOpen ? 'nv open' : 'nv';
  el.setAttribute('aria-hidden', String(!navOpen)); el.toggleAttribute('inert', !navOpen);   // ปิดอยู่ = กด Tab ไม่เข้าไปในเมนู
}
/* สถานะงานในแถบซ้าย (คอมพิวเตอร์) — มือถือใช้แท็บด้านบนของหน้างานแทน */
function sideFilters() {
  const vis = ofType(currentUser, jobVis(currentUser));
  return `<nav class="side-filters" aria-label="สถานะงาน">${filtersFor(currentUser).map(([k, l, f]) => `<button data-k="${k}" class="${filter === k && (k !== 'all' || doneTab === null || currentUser.role === 'customer') ? 'on' : ''}" onclick="setFilter('${k}')">${l}<b>${vis.filter(f).length}</b></button>`).join('')}</nav>`;
}
function renderFab() {
  const u = currentUser, show = canCreateTicket(u) && ['home', 'tickets'].includes(tab);
  const label = u.role === 'customer' ? 'แจ้งปัญหา' : 'สร้างงาน';
  $('fab').hidden = !show;
  $('fab').setAttribute('aria-label', label);
  $('fab').innerHTML = `${ic('plus', 26, 2.2)}<span>${label}</span>`;
}
/* ประวัติหน้าในแอป — ปุ่มย้อนกลับพากลับหน้าก่อนหน้าจริง ๆ ไม่ใช่หน้าหลักเสมอ */
let tabStack = [];
function goTab(id, back?) {
  if (id === tab) return;
  if (back) tabStack.pop(); else { tabStack.push(tab); if (tabStack.length > 20) tabStack.shift(); }
  tab = id; filter = 'all'; lineFilter = 'new'; maStat = 'all'; maView = 'co'; homeTab = null; query = ''; showSearch = false; closeSheet(); renderAll(); $('screen').scrollTo(0, 0); syncTab();
}
function goBack() { goTab(tabStack.at(-1) ?? 'home', true); }
/* โลโก้: หน้าหลักของผู้ใช้ที่เข้าแล้ว หรือกลับหน้าเข้าสู่ระบบถ้ายังไม่เข้า */
function goHome() { if (currentUser) goTab('home'); else leaveJoin(); }

/* ---------- การกระทำที่ทำได้กับงาน ---------- */
function actionLabel(tk, to) {
  if (to === 'in_progress') return { assigned: 'เริ่มงาน', pending: 'กลับมาทำต่อ', resolved: 'ส่งกลับไปแก้ไข', closed: 'เปิดงานอีกครั้ง' }[tk.status];
  return { pending: 'พักงาน', resolved: 'ทำเสร็จ — ออกใบรายงาน', closed: 'ปิดงาน (ไม่มีลายเซ็น)' }[to] || STATUS_LABEL[to];
}
function actionsFor(u, tk) {
  const acts = [];
  if (isManager(u) && tk.status !== 'closed') acts.push({ label: 'แก้ไขงาน (ทุกช่อง)', short: 'แก้ไข', fn: `openTicketEdit('${tk.id}')`, primary: false, icon: 'pen', manage: true });
  if (u.role === 'customer' && isOpen(tk)) acts.push({ label: 'ขอเลื่อนนัด', short: 'เลื่อนนัด', fn: `openReschedule('${tk.id}')`, primary: false, icon: 'clock' });
  if (isManager(u) && tk.status !== 'closed') acts.push({ label: tk.plan ? 'แก้ไขวันและเวลา' : 'วางแผนวันและเวลา', short: 'วางแผน', fn: `openPlan('${tk.id}')`, primary: false, icon: 'clock', manage: true });
  if (canAssign(u, tk)) acts.push({ label: tk.assignee ? 'ย้ายผู้รับผิดชอบ' : 'มอบหมายช่าง', short: 'มอบหมาย', fn: `openAssign('${tk.id}')`, primary: !tk.assignee, icon: 'user', manage: true });
  if (isStaff(u) && tk.status !== 'closed' && !isTj(tk) && (isManager(u) || tk.assignee === u.id)) {   // งานช่าง: ไม่มีรีโมท
    const to = tk.mode === 'remote' ? 'ลงพื้นที่' : 'รีโมท';
    acts.push({ label: `เปลี่ยนเป็น${to}`, short: `เปลี่ยนเป็น${to}`, fn: `setMode('${tk.id}', '${tk.mode === 'remote' ? 'onsite' : 'remote'}')`, primary: false, icon: tk.mode === 'remote' ? 'car' : 'globe', manage: isManager(u) });
  }
  if (canSignOff(u, tk) && u.role === 'technician') acts.push({ label: 'ให้ลูกค้าเซ็นรับงานบนเครื่องนี้', short: 'ให้ลูกค้าเซ็น', fn: `openSignOff('${tk.id}')`, primary: true, icon: 'pen' });
  if (isManager(u) && tk.assignee) acts.push({ label: 'ส่งเมลแจ้งเตือนอีกครั้ง', short: 'ส่งเมล', fn: `askInviteKind('${tk.id}')`, primary: false, icon: 'send' });
  ([...(STATUS_FLOW[tk.status] || []), ...(lineQuickClose(tk) ? ['resolved'] : [])]).filter(to => canTransition(u, tk, to)).forEach(to => {
    const forward = to === 'resolved' || (to === 'in_progress' && ['assigned', 'pending'].includes(tk.status));
    const icon = to === 'pending' ? 'pause' : to === 'resolved' ? 'doc' : forward ? 'check' : 'undo';
    const lineDone = to === 'resolved' && !!tk.line;   // งาน LINE: ทำเสร็จ = ปิดงานเลย ไม่ออกใบรายงาน
    acts.push({ label: lineDone ? 'ทำเสร็จ' : actionLabel(tk, to), short: to === 'resolved' ? 'ทำเสร็จ' : actionLabel(tk, to), fn: `requestTransition('${tk.id}','${to}')`, primary: forward, icon: lineDone ? 'check' : icon });
  });
  // แผนที่ไปหน้างาน: งานที่ยังไม่เสร็จ ลงพื้นที่ และสถานที่มีที่อยู่/ลิงก์แผนที่ (ไม่ต้องไปเปิดดูในหน้าบริษัท)
  if (isStaff(u) && isOpen(tk) && tk.mode !== 'remote' && tkMapUrl(tk)) acts.push({ label: 'เปิดแผนที่ไปหน้างาน', short: 'แผนที่', fn: `openTkMap('${tk.id}')`, primary: false, icon: 'pin' });
  if (u.role === 'technician' && techsOf(tk).includes(u.id)) acts.push({ label: 'แนบสลิปค่าเดินทาง/ค่าน้ำมัน', short: 'แนบสลิป', fn: `openClaimForm('${tk.id}')`, primary: false, icon: 'camera' });
  if (isStaff(u) && tk.status !== 'closed' && !isTj(tk) && (isManager(u) || techsOf(tk).includes(u.id) || tk.assignee === u.id)) acts.push({ label: 'เพิ่มอุปกรณ์ของลูกค้า', short: 'เพิ่มอุปกรณ์', fn: `openAssetFromTicket('${tk.id}')`, primary: false, icon: 'devices' });
  if (isManager(u)) acts.push({ label: 'ลบงาน', short: 'ลบ', fn: `openTicketDelete('${tk.id}')`, primary: false, icon: 'trash', danger: true });   // ปุ่มลบแสดงตรงๆ ไม่ซ่อนในเมนู (ย้ายเข้าถังขยะ กู้คืนได้ 30 วัน)
  return acts;
}
const tkMapUrl = tk => { const st = siteOf(tk) || customers[tk.customer]?.sites?.[0]; return st ? siteMap(st) : ''; };
function openTkMap(id: string) { const tk = tickets.find(x => x.id === id), u = tk && tkMapUrl(tk); if (u) window.open(u, '_blank', 'noopener'); }
function quickFor(u, tk) {
  if (u.role === 'customer') return canSignOff(u, tk) ? { label: 'ตรวจสอบและเซ็นรับงาน', fn: `openSignOff('${tk.id}')`, icon: 'pen' } : null;
  const p = actionsFor(u, tk).find(a => a.primary);
  if (p) return { ...p, label: p.short };
  if (isManager(u) && tk.status === 'resolved' && canSeeReport(u, tk)) return { label: 'ใบรายงาน', fn: `openReport('${tk.id}')`, icon: 'doc' };
  return null;
}
function whyNoAction(u, tk) {
  if (u.role === 'technician' && tk.assignee !== u.id) return 'เปลี่ยนสถานะได้เฉพาะช่างที่รับผิดชอบงานนี้';
  if (tk.status === 'resolved') return 'รอลูกค้าเซ็นรับงาน — เมื่อเซ็นแล้วงานจะปิดอัตโนมัติ';
  if (tk.status === 'closed') return 'งานนี้ปิดแล้ว — หัวหน้าทีมเปิดงานอีกครั้งได้';
  if (tk.status === 'new') return 'รอหัวหน้าทีมมอบหมายช่าง';
  return 'ไม่มีขั้นตอนถัดไปสำหรับบทบาทนี้';
}
function signState(tk) {
  if (!tk.report) return null;
  if (tk.report.signoff) return 'signed';
  return tk.status === 'closed' ? 'nosign' : 'waiting';
}
const DOC_SIGN = { signed: 'ผู้รับบริการลงนามรับงานแล้ว', waiting: 'อยู่ระหว่างรอผู้รับบริการลงนามรับงาน', nosign: 'ปิดงานโดยไม่มีลายมือชื่อผู้รับบริการ' };   // ถ้อยคำทางการสำหรับเอกสารใบรายงาน (หน้าจอใช้ SIGN_LABEL แบบสั้น)
const SIGN_LABEL = { signed: 'ลูกค้าเซ็นรับแล้ว', waiting: 'รอลูกค้าเซ็นรับ', nosign: 'ปิดโดยไม่มีลายเซ็น' };
const signBadge = tk => { const s = signState(tk); return s ? `<span class="sbadge s-${s}">${SIGN_LABEL[s]}</span>` : ''; };
const starsHtml = (n, size = 14) => `<span class="stars-sm" aria-label="${n} จาก 5 ดาว">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${ic('star', size, 1.8)}</i>`).join('')}</span>`;
const avgRating = rows => { const r = rows.filter(x => x.rating); return r.length ? r.reduce((s, x) => s + x.rating.score, 0) / r.length : null; };

/* ---------- สถานะแบบภาษาคน สำหรับลูกค้า ---------- */
const missionOf = tk => tk.missionId ? missions[tk.missionId] : null;
function custStatus(tk) {
  const tech = ''; // ชื่อช่างแสดงที่มุมขวาบนของการ์ดสถานะแทน
  const m = missionOf(tk), ms = m && canSeeMissionStatus(currentUser, tk) ? m.status : null;
  if (tk.status === 'new') return { icon: 'inbox', t: 'ได้รับเรื่องแล้ว', d: 'ทีมงานกำลังจัดช่างที่เหมาะสมให้คุณ' };
  if (tk.status === 'resolved') return { icon: 'pen', t: 'งานเสร็จแล้ว — รอคุณเซ็นรับ', d: 'ตรวจสอบผลงานแล้วเซ็นรับได้เลย' };
  if (tk.status === 'closed') return { icon: 'check', t: 'เสร็จเรียบร้อย', d: 'ขอบคุณที่ใช้บริการ' };
  if (tk.status === 'pending') return { icon: 'pause', t: 'พักงานชั่วคราว', d: tk.history.filter(h => h.to === 'pending').at(-1)?.reason || 'ทีมงานจะแจ้งความคืบหน้า' };
  if (ms === 'en_route') return { icon: 'car', t: `${tech}กำลังเดินทางไปหาคุณ`, d: etaText(eta(m)) || 'ช่างจะถึงในไม่ช้า' };
  if (ms === 'arrived' || ms === 'working') return { icon: 'tool', t: `${tech}อยู่ที่หน้างานแล้ว`, d: 'กำลังตรวจสอบและแก้ไข' };
  if (tk.status === 'assigned') return { icon: 'user', t: `${tech}รับงานแล้ว`, d: 'จะเริ่มดำเนินการเร็ว ๆ นี้' };
  return { icon: 'tool', t: `${tech}กำลังแก้ไข`, d: 'เราจะแจ้งทันทีเมื่อเสร็จ' };
}

/* ---------- ส่วนประกอบหน้า ---------- */
const xbtn = () => `<button class="xbtn" onclick="closeModal()" aria-label="ปิด">${ic('x', 18, 2.2)}</button>`;
const ibtn = (icon, label, fn, pressed?) => `<button class="ibtn ${pressed ? 'on' : ''}" onclick="${fn}" title="${label}" aria-label="${label}" ${pressed != null ? `aria-pressed="${!!pressed}"` : ''}>${ic(icon, 22, 1.7)}</button>`;
const wordmark = () => '<span class="wm">Guru<b>IT</b></span>';
const footLogo = '<img class="foot-logo" src="img/logo.png" alt="Guru IT Solution Co., Ltd." width="80" height="24">';
/* แบนเนอร์ชวนเปิดแจ้งเตือน: ปิดได้ จำไว้ 30 วันในเครื่องนี้ (ตั้งค่าได้ที่หน้า ฉัน > ตั้งค่า เสมอ) */
const PB_KEY = 'pushban-hide';
const pushBanHidden = () => Date.now() - (+store.get(PB_KEY, 0) || 0) < 30 * 864e5;
const pushBanner = (fn: string, text: string) => `<div class="banwrap"><button class="mailban pushban" onclick="${fn}">${ic('bell', 16, 2)}${text}</button><button class="ban-x" onclick="dismissPushBan()" aria-label="ซ่อนข้อความนี้ 30 วัน" title="ซ่อน 30 วัน">${ic('x', 16, 2.2)}</button></div>`;
function dismissPushBan() { store.set(PB_KEY, Date.now()); toast('ซ่อนแล้ว — เปิดแจ้งเตือนได้ที่ ฉัน > ตั้งค่า'); renderAll(); }
/* ปุ่ม "ฉัน": รูปโปรไฟล์ + ชื่อ มุมซ้ายบนของแถบซ้าย (คอมพิวเตอร์) */
const meChip = () => { const u = currentUser; return `<button class="side-me${tab === 'me' ? ' on' : ''}" onclick="goTab('me')" ${tab === 'me' ? 'aria-current="page"' : ''}>${avatarHtml(u, 40)}<span><b>${esc(u.name)}</b><small>${ROLE_LABEL[u.role] || ''}</small></span>${ic('right', 16, 2)}</button>`; };
/* ทางลัดของผู้ดูแล/หัวหน้าทีม (แสดงในเมนูสามขีด) */
const htiles = items => items.filter(Boolean);
function shortcutItems(u) {
  if (u.role === 'admin') { ensureOts(); return htiles([
      { icon: 'f:team', label: 'ผู้ใช้และสิทธิ์', sub: `${Object.values<any>(users).filter(x => !x.removed).length} คน`, fn: "goTab('users')" },
      { icon: 'f:building', label: 'ลูกค้า', sub: `${allSites().length} สถานที่`, fn: "goTab('partners')" },
      { icon: 'f:devices', label: 'อุปกรณ์ลูกค้า', sub: `${assets.length} เครื่อง`, fn: 'openDevices()' },
      { icon: 'f:clock', label: 'อนุมัติ OT', sub: otPendingTotal() ? `รออนุมัติ ${otPendingTotal()}` : 'ไม่มีรอ', badge: otPendingTotal() || '', fn: "rpt.view='ot';goTab('reports')" },
      { icon: 'f:chart', label: 'แดชบอร์ด', fn: "rpt.view='summary';rpt.tech='all';goTab('reports')" }]); }
  if (u.role === 'team_leader') { const done7 = reportRows({ partner: 'all', period: '7' }); return htiles([
      { icon: 'f:pin', label: 'ติดตามช่าง', fn: "goTab('mission')" },
      { icon: 'f:building', label: 'ลูกค้า', sub: `${allSites().length} สถานที่`, fn: "goTab('partners')" },
      { icon: 'f:devices', label: 'อุปกรณ์ลูกค้า', sub: `${assets.length} เครื่อง`, fn: 'openDevices()' },
      { icon: 'f:chart', label: 'แดชบอร์ด', sub: `${done7.length} งาน · 7 วัน`, fn: "rpt.view='summary';goTab('reports')" }]); }
  return '';
}
function pageHead(title, sub = '', actions = '', opt: any = {}) {
  /* ย้อนกลับได้ทุกหน้าที่เปิดต่อจากหน้าอื่น (opt.back = false เพื่อซ่อน) */
  const back = opt.back !== false && tabStack.length > 0 && !tabsFor(currentUser).some(t => t.id === tab) && !['me', 'settings'].includes(tab);   // หน้าในเมนูล่างไม่ต้องมีปุ่มย้อนกลับ
  const unread = myNotifs().filter(n => !n.read).length;
  const hdt = '', inl = false;   // หน้าเมนูหลัก: ทางลัดอยู่ในแถบหัว · หน้าที่มีชื่อ/ปุ่มย้อน: แถวใต้หัว
  const pm = pendingMail(currentUser).length, banner = (pm ? `<button class="mailban" onclick="mailGate(true)">${ic('alert', 16, 2)}ค้างส่งอีเมลยืนยัน ${pm} งาน — กดเพื่อส่ง</button>` : '')
    + (pushDenied && !pushBanHidden() ? pushBanner('openPushSettings()', 'เบราว์เซอร์บล็อกแจ้งเตือนของเว็บนี้ไว้ — กดดูวิธีเปิด') : '')
    + (pushOff && !pushBanHidden() ? pushBanner('pushBanTap()', isIOS() && !isStandalone() ? 'iPhone: เพิ่มเว็บลงหน้าจอโฮมเพื่อรับแจ้งเตือน — กดดูวิธี' : 'ยังไม่ได้เปิดแจ้งเตือนเข้าเครื่องนี้ — กดเพื่อเปิด จะได้ไม่พลาดงาน/ข้อความ') : '');
  return `<header class="phead${back || opt.logo ? '' : ' notitle'}${inl ? ' has-tiles' : ''}">
    ${back ? `<button class="ibtn back" onclick="goBack()" aria-label="กลับไปหน้าก่อนหน้า" title="กลับไปหน้าก่อนหน้า">${ic('back', 22, 2)}</button>` : ''}
    ${back ? '' : `<button class="ibtn hb-m" onclick="toggleNav()" aria-label="เมนู" title="เมนู">${hbIcon}</button>`}
    ${back ? '' : `<button class="me-av${tab === 'me' ? ' on' : ''}" onclick="goTab('me')" aria-label="ฉัน · ${esc(currentUser.name)}" title="ฉัน">${avatarHtml(currentUser, 38)}</button>`}
    <div class="ph-t">${opt.logo ? '<button class="logo-btn" onclick="goHome()" aria-label="กลับหน้าหลัก">' + wordmark() + '</button>' : ''}<h1>${title}</h1>${sub ? `<small>${esc(sub)}</small>` : ''}${inl ? hdt : ''}</div>${opt.mid ? `<div class="ph-mid">${opt.mid}</div>` : ''}
    <div class="ph-a">${actions}${tab === 'home' && canSeeSummaryReport(currentUser) ? `<button class="btn sm hd-print" onclick="openCoMonthly()">${ic('print', 16, 2)}พิมพ์รายงาน</button>` : ''}${isManager(currentUser) && ['home', 'tickets', 'projects', 'reports', 'line', 'mission'].includes(tab) ? `<button class="btn primary sm hd-create" onclick="openCreate()">${ic('plus', 16, 2.2)}สร้างงาน</button>` : ''}${isStaff(currentUser) ? `<button class="ibtn cal-btn${tickets.some(dueToday) ? ' has-dot' : ''}" onclick="openCalendar()" title="ปฏิทินงาน (เลื่อนดูรายวัน)" aria-label="ปฏิทินงาน${tickets.some(dueToday) ? ' · มีงานถึงวันทำที่ยังไม่เริ่ม' : ''}">${ic('calendar', 22, 1.9)}</button>` : ''}${isStaff(currentUser) ? `<button class="ibtn bell" onclick="openDm()" title="แชทส่วนตัว" aria-label="แชทส่วนตัว${dmUnread ? ` ยังไม่อ่าน ${dmUnread}` : ''}">${ic('chat', 24, 1.9)}${dmUnread ? `<b class="tbdg">${dmUnread}</b>` : ''}</button>` : ''}<button class="ibtn bell" onclick="openNotifs()" title="การแจ้งเตือน" aria-label="การแจ้งเตือน${unread ? ` ยังไม่อ่าน ${unread}` : ''}">${ic('bell', 24, 1.9)}${unread ? `<b class="tbdg">${unread}</b>` : ''}</button></div></header>${hdt && !inl ? `<div class="hd-tiles">${hdt}</div>` : ''}${banner ? `<div class="banrow">${banner}</div>` : ''}`;
}
const tiles = (items, cls = '') => `<div class="tiles ${cls}" style="--n:${items.filter(Boolean).length}">${items.filter(Boolean).map(t => `<button class="tile" onclick="${t.fn}"><i>${ic(t.icon, 26, 1.7)}${t.badge ? `<b class="tbdg">${t.badge}</b>` : ''}</i><span>${t.label}</span>${t.sub ? `<small>${t.sub}</small>` : ''}</button>`).join('')}</div>`;
/* เปลี่ยนแท็บ/หมวดภายในหน้า: เนื้อหาเฟดเข้านุ่ม ๆ ครั้งถัดไปที่วาดหน้า (ไม่ใช่ทุกครั้งที่ระบบรีเฟรชข้อมูลเอง) */
let swapAnim = false;
const animSwap = () => { swapAnim = true; };
function textTabs(items, cur, setter) {
  /* ปุ่มเม็ดยา: ตัวเลขอยู่ในวงกลม · เลข 0 = ปุ่มจาง ไม่แสดงเลข (ยังกดได้ ตำแหน่งปุ่มไม่ขยับ) */
  return `<div class="ttabs" role="tablist">${items.map(([k, l, n]) => `<button role="tab" data-k="${k}" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}${n === 0 ? ' z' : ''}" onclick="animSwap();${setter}('${k}')">${l}${n ? `<span class="tn">${n}</span>` : ''}</button>`).join('')}</div>`;
}
const densityBtn = () => '';   // เลิกปุ่มสลับมุมมองรายการแล้ว (ดู dense)
const empty = (msg, icon = 'check') => `<div class="empty">${ic(icon, 30, 1.5)}<div>${msg}</div></div>`;
/* ไอคอนงาน: รูปที่ลูกค้าถ่ายมา (ถ้ามี) ไม่งั้นใช้ไอคอนตามหมวดงาน */
const catOf = tk => CATEGORIES[tk.category] ? tk.category : 'other';
/* ไอคอนเส้นสีเทานำหน้าแถวงาน (รายการแบบย่อ / หน้าหลัก / ทิกเก็ต): ร้องเรียน · MA · หมวดงาน */
const rowIc = tk => `<span class="tr-ic" title="${tk.type === 'complaint' ? 'ร้องเรียน' : isMAJob(tk) ? 'MA' : CATEGORIES[catOf(tk)].label}">${ic(tk.type === 'complaint' ? 'alert' : isMAJob(tk) ? 'ma' : CATEGORIES[catOf(tk)].icon, 18, 1.8)}</span>`;
const complaintTag = tk => (tk.type === 'complaint' ? `<span class="tag warn">${ic('alert', 13, 2)}ร้องเรียน</span>` : '');
function ticketIcon(tk) {
  const p = tk.photos?.find(id => PHOTOS[id]);
  return p ? `<i class="tc-ic photo"><img src="${PHOTOS[p]}" alt="รูปปัญหาที่ลูกค้าถ่าย" loading="lazy"></i>`
    : `<i class="tc-ic cat-${catOf(tk)}" title="${CATEGORIES[catOf(tk)].label}">${ic(tk.type === 'complaint' ? 'alert' : isMAJob(tk) ? 'ma' : CATEGORIES[catOf(tk)].icon, 22, 1.7)}</i>`;
}

/* รายการงาน: แบบเต็ม (การ์ด) หรือแบบย่อ (แถวเดียว) */
/* ช่องทางที่งานเข้ามา: ป้ายบนการ์ดแทน "รีโมท" · เพิ่มช่องทางใหม่ได้ที่นี่ (เช่น อีเมล โทรศัพท์) แล้วให้ sourceOf คืนคีย์นั้น */
const TK_SOURCES: Record<string, { label: string, icon: string }> = { line: { label: 'LINE', icon: 'chat' } };
const sourceOf = tk => (tk.line ? 'line' : tk.source && TK_SOURCES[tk.source] ? tk.source : null);
/* เวลาที่ลูกค้าแจ้ง: งานจาก LINE ใช้เวลาที่ลูกค้าส่งข้อความ (บอทอาจเปิดงานทีหลังตอนยืนยันบริษัท) · งานอื่นใช้เวลาเปิดงาน */
const openedAt = tk => new Date(tk.line?.at || tk.history[0].at);
const sourceTag = tk => { const k = sourceOf(tk); return k ? `<span class="tag src src-${k}">${ic(TK_SOURCES[k].icon, 13, 2)}${TK_SOURCES[k].label}</span>` : ''; };
/* หน้า งานช่าง/บริการ: ทีมงานเห็นทันทีว่าแต่ละงานเป็น "งานช่าง" (ช่างบันทึกเอง · ไม่ต้องเซ็น) หรือ "งานบริการ" (เจ้าของสั่ง 1 ธ.ค. 2026) */
const isTj = tk => tk?.jobKind === 'tech' || tk?.jobKind === 'special';   // งานช่าง/งานพิเศษ: ไม่ต้องเซ็นรับ ไม่มีรีโมท
const jobKindTag = (tk, u) => !isStaff(u) || typeGroup(tk) !== 'service' ? '' : tk.jobKind === 'special' ? '<span class="jk jk-tech">งานพิเศษ</span>' : tk.jobKind === 'tech' ? '<span class="jk jk-tech">งานช่าง</span>' : '<span class="jk jk-svc">งานบริการ</span>';
/* การ์ดงานแบบเดียวใช้ทุกรายการ: หัว (ชื่อ + สถานะ) · กลาง (บริษัท + วันเวลา) · ท้าย (ประเภท + ช่าง + เลขงาน) · เรียงแถวละ 2 (CSS .jc) */
function jobCard(tk, sign = false) {
  const u = currentUser, cust = u.role === 'customer', st = cust ? custStatus(tk).t : STATUS_LABEL[tk.status];
  const co = tk.customer === 'C-LINE-UNKNOWN' ? 'ยังไม่ระบุบริษัท' : tk.customer ? custName(tk.customer) : branches.find(b => b.id === tk.branch)?.name || '-';
  const open = isOpen(tk), when = open && tk.plan?.date ? 'นัด ' + planLabel(tk) : open || isNaN(tkDoneT(tk)) ? 'แจ้ง ' + fmtW(openedAt(tk)) : 'เสร็จ ' + fmtW(new Date(tkDoneT(tk)));
  const who = techsOf(tk).length ? nicksOf(tk) : 'ยังไม่มอบหมาย', from = tk.line?.name;
  return `<div class="jc s-${tk.status}${isUnread(tk) ? ' tkun' : ''}${maCls(tk)}" onclick="openTicket('${tk.id}')" role="button" tabindex="0">
    <div class="jc-h">${rowIc(tk)}<b data-notr>${esc(tk.subject)}</b><span class="pill p-${tk.status}">${esc(st)}</span></div>
    <div class="jc-b"><span>${ic('building', 14, 2)}<span data-notr>${esc(co)}${from ? ' · ผู้แจ้ง ' + esc(from) : ''}</span></span><span class="${open && planLate(tk) ? 'late' : ''}">${ic('clock', 14, 2)}${when}</span></div>
    <div class="jc-f">${jobKindTag(tk, u)}<span>${jobKindTag(tk, u) ? '' : TYPE_LABEL[typeOf(tk)]}${tk.mode === 'remote' ? ' · รีโมท' : ''}${!cust && tk.priority === 'urgent' ? ' · <em>ด่วนมาก</em>' : ''}</span><span class="sp"></span>${sign ? `<span class="tr-flag">${ic('pen', 14, 2)}เซ็นรับ</span>` : cust ? '' : `<span>${ic('user', 13, 2)}${esc(who)}</span>`}<span class="mono">${tk.id}</span></div></div>`;
}
function ticketCard(tk, opts: any = {}) {
  const u = currentUser, cust = u.role === 'customer';
  if (opts.lineClaim && isStaff(u)) return ltRow(tk);   // หน้าทิกเก็ตของช่าง: การ์ดกระชับแบบเดียวกับแอดมิน มีปุ่มรับงาน ✓
  /* หน้าทิกเก็ต LINE: งานที่ยังไม่มีคนรับ = ปุ่ม "รับงาน" (ทีมงานทุกคนกดได้) · ช่างที่ยังไม่อยู่ในงาน = "ร่วมทำงาน" */
  const lc = opts.lineClaim && isOpen(tk) && lineCanJoin(u, tk)
    ? { label: lineUnclaimed(tk) ? 'รับงาน' : 'ร่วมทำงาน', fn: `claimLine('${tk.id}')`, icon: 'check' } : null;
  const quick = lc ?? (opts.quick ? quickFor(u, tk) : null);
  if (dense) return jobCard(tk, !!quick && cust);
  const qbtn = quick ? `<button class="btn ${cust ? 'primary block-sm' : 'soft'} sm" onclick="event.stopPropagation();${quick.fn}">${ic(quick.icon, 16, 2)}${quick.label}</button>` : '';
  if (cust) {
    const cs = custStatus(tk);
    return `<div class="tcard s-${tk.status} ${tk.status === 'resolved' ? 'attn' : ''} ${isUnread(tk) ? 'tkun' : ''}${maCls(tk)}" onclick="openTicket('${tk.id}')" role="group" tabindex="0">
      <div class="tc-h">${ticketIcon(tk)}<div class="tc-t"><b>${esc(tk.subject)}</b><small>${tk.id} · แจ้ง ${ago(tk.history[0].at)}</small></div></div>
      <div class="tc-f">${complaintTag(tk)}<span class="pill p-${tk.status}">${esc(cs.t)}</span>${tk.photos?.length ? `<span class="tag">${ic('camera', 13, 2)}${tk.photos.length}</span>` : ''}</div>
      ${qbtn}
    </div>`;
  }
  return `<div class="tcard s-${tk.status} ${isUnread(tk) ? 'tkun' : ''}${maCls(tk)}" onclick="openTicket('${tk.id}')" role="group" tabindex="0">
    <div class="tc-h">${ticketIcon(tk)}<div class="tc-t"><b>${esc(tk.subject)}</b><small>${tk.id} · <span class="tc-when" title="แจ้งเมื่อ">${ic('clock', 12, 2)}${fmtW(openedAt(tk))}</span> · ${canLineCust(u, tk) ? `<button type="button" class="lk-cust sm" onclick="event.stopPropagation();openLineCustomer('${tk.id}')" title="แก้บริษัทลูกค้า">${tk.customer === 'C-LINE-UNKNOWN' ? '<em class="lk-warn">ยังไม่ระบุบริษัท</em>' : esc(custName(tk.customer))}${ic('pen', 12, 2)}</button>` : esc(custName(tk.customer))}</small></div>
      ${['urgent', 'high'].includes(tk.priority) ? `<span class="prio prio-${tk.priority}">${PRIORITY_LABEL[tk.priority]}</span>` : ''}</div>
    <div class="tc-f">${complaintTag(tk)}<span class="pill p-${tk.status}">${STATUS_LABEL[tk.status]}</span>
      ${tk.line && !tk.assignee && !isOpen(tk) ? '' : isManager(u) || tk.line ? `<span class="tag ${tk.assignee ? '' : 'warn'}">${ic('user', 13, 2)}${tk.assignee ? esc(shortOf(tk.assignee)) : tk.line ? 'ยังไม่มีคนรับ' : 'รอมอบหมาย'}</span>` : `<span class="tag">${esc(siteOf(tk)?.name || '-')}</span>`}
      ${jobFee(tk) ? `<span class="tag fee">฿ ${num(jobFee(tk))}</span>` : ''}${tk.plan ? `<span class="tag">${ic('clock', 13, 2)}${tk.plan.date.slice(5)} ${tk.plan.from}–${tk.plan.to}</span>` : ''}${sourceTag(tk) || (tk.mode === 'remote' ? `<span class="tag">${ic('globe', 13, 2)}รีโมท</span>` : '')}${tk.line && tk.mode === 'onsite' ? `<span class="tag warn">${ic('pin', 13, 2)}ลงพื้นที่</span>` : ''}
      ${tk.rating ? starsHtml(tk.rating.score, 12) : ''}<span class="sp"></span>${qbtn}</div>
  </div>`;
}
const list = (arr, opts?: any) => `<div class="list ${dense ? 'dense' : ''}">${arr.map(tk => ticketCard(tk, opts)).join('')}</div>`;

/* ---------- หน้าแรก: ลูกค้า ---------- */
function homeCustomer(u) {
  const vis = visibleTickets(u).slice().sort(byPriority);
  const toSign = vis.filter(x => canSignOff(u, x));
  const open = vis.filter(isOpen);
  const toRate = vis.filter(x => canRate(u, x)).slice(0, 1);
  const myProjects = projects.filter(p => canSeeProject(u, p) && pct(p) < 100);
  return pageHead(`สวัสดี ${/^คุณ/.test(u.name.trim()) ? '' : 'คุณ'}${esc(u.name)}`, custName(u.customer), '', { tools: false })
  + tiles([
      { icon: 'alert', label: 'แจ้งเหตุ', fn: 'openCreate()' },
      { icon: 'chat', label: 'ติดต่อ', fn: 'openContact()' },
      { icon: 'doc', label: 'รายงาน', fn: "goTab('tickets')" },
      { icon: 'pen', label: 'ร้องเรียน', fn: "openCreate('complaint')" }], 'compact')
  + (pendingJoins(u).length ? fold('c-join', 'คำขอเข้าใช้งาน', `<div class="list dense">${pendingJoins(u).map(joinRow).join('')}</div>`, { count: pendingJoins(u).length, hot: true }) : '')
  + (toSign.length ? fold('c-sign', 'รอคุณเซ็นรับ', list(toSign, { quick: true }), { count: toSign.length, hot: true }) : '')
  + `<div class="sec-h"><h2>งานของฉัน${open.length ? ` <span class="cnt">${open.length}</span>` : ''}</h2><button onclick="goTab('tickets')">ดูทั้งหมด ›</button></div>`
  + (open.length ? list(open.slice(0, 4)) : empty('ไม่มีงานค้าง — ทุกอย่างเรียบร้อย'))
  + (myProjects.length ? fold('c-projects', 'โปรเจกต์ของบริษัท', `<div class="list">${myProjects.map(projCard).join('')}</div>`, { count: myProjects.length }) : '')
  + (toRate.length ? `<button class="mcard nudge" onclick="openRating('${toRate[0].id}')"><i>${ic('star', 22, 1.8)}</i><div><b>บริการครั้งล่าสุดเป็นอย่างไร?</b><small>${esc(toRate[0].subject)} — แตะเพื่อให้คะแนน</small></div>${ic('right', 18, 2)}</button>` : '');
}

/* ---------- ประเภทงานสำหรับทีมงาน: งานบริการ · ร้องเรียน · โปรเจกต์ (ลูกค้าเห็นรายการเดียว ไม่ต้องเลือก) ---------- */
const isMAJob = tk => /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(tk.subject) || !!tk.report?.checklist;
/* งานที่มาจาก LINE = "ทิกเก็ต" แยกจาก "แจ้งเหตุ" (งานที่ลูกค้า/ทีมเปิดเองในระบบ) ทั้งชิปหน้างาน ตัวกรอง กราฟ และรายงาน */
/* งานบริการ = งานที่ทีมสั่งให้ช่างไปทำ (รวมงานที่ไปทำให้ลูกค้าแล้ว) · แจ้งเหตุ = เรื่องจาก LINE ที่เอไอคิดว่าต้องไปหน้างาน และยังไม่มีช่างรับ · ทิกเก็ต = เรื่องจาก LINE ที่แก้รีโมท */
const typeOf = tk => isTj(tk) ? 'service' : tk.type === 'complaint' ? 'complaint' : isMAJob(tk) ? 'ma' : tk.line ? 'line' : (b => b && isStaff(b) ? 'service' : 'incident')(users[tk.history?.[0]?.by]);   // ลูกค้าแจ้งเอง = แจ้งเหตุ · ทีมงานสร้าง = งานบริการ (กติกาเดียวกับหน้า ทิกเก็ต: tkCatOf)   // ทุกงานจาก LINE = ทิกเก็ต (รีโมทหรือลงพื้นที่ก็อยู่หมวดเดียวกัน ตัวเลขตรงกับหน้า ทิกเก็ต) · ลงพื้นที่มีป้าย "ลงพื้นที่" บอก
/* ป้ายประเภทงานให้ทีมงานแยกออกทันที: MA (น้ำเงินเข้ม) · แจ้งเหตุ (เทา) · ทิกเก็ต (จาก LINE) · ร้องเรียนมีป้ายของตัวเอง */
/* ป้ายประเภทงานใช้ typeOf เดียวกับทุกหน้า: ทิกเก็ต (ทุกงานจาก LINE) · แจ้งเหตุ · MA · ร้องเรียนมีป้ายของตัวเอง */
const typeTag = tk => { const k = typeOf(tk); return tk.jobKind === 'special' ? '<span class="tag jk-tech" title="งานพิเศษ: ช่าง/แอดมินบันทึกเอง ไม่ต้องเซ็นรับ">งานพิเศษ</span>' : tk.jobKind === 'tech' ? '<span class="tag jk-tech" title="งานช่าง: ไม่ต้องให้ลูกค้าเซ็น · ปิดงานต้องมีรูป ≥ 2">งานช่าง</span>' : k === 'complaint' ? '' : k === 'ma' ? '<span class="tag ma" title="MA = Maintenance Agreement (สัญญาบำรุงรักษา)">MA</span>' : k === 'line' ? '<span class="tag" title="งานจาก LINE">ทิกเก็ต</span>' : '<span class="tag" title="งานที่ต้องลงพื้นที่">แจ้งเหตุ</span>'; };
/* แจ้งเหตุ + ร้องเรียน อยู่ปุ่ม/หน้าเดียวกัน (กลุ่ม 'incident') */
const typeGroup = tk => { const k = typeOf(tk); return k === 'complaint' ? 'incident' : k; };
/* หน้า งาน: ช่างเห็นเฉพาะงานของตัวเอง (หลักหรือร่วม) + งาน MA ของบริษัทที่รับผิดชอบ · ทิกเก็ต LINE ของคนอื่น/ที่ยังไม่มีคนรับอยู่ที่หน้า ทิกเก็ต */
const jobVis = u => visibleTickets(u);   // ช่างถูกกรองเหลือของตัวเองใน visibleTickets แล้ว (ปฏิทิน หน้าแรก รายงาน ใช้ชุดเดียวกัน)
const ofType = (u, arr) => isStaff(u) ? arr.filter(tk => typeGroup(tk) === jobType) : arr;
function jobGo(k) { if (k === 'other') goTab('projects'); else if (k === 'line') { lineView = 'all'; goTab('line'); } else { goTab('tickets'); setJobType(k); } }
function setJobType(k) { jobType = k; maStat = 'all'; maView = 'co'; homeTab = null; filter = 'all'; renderAll(); }
function typeChips(u) {
  const open = k => jobVis(u).filter(tk => typeGroup(tk) === k && isOpen(tk)).length;
  if (jobType === 'line') jobType = 'service';   // ทิกเก็ต LINE อยู่ที่เมนู ทิกเก็ต ไม่ใช่หน้า งาน
  if (jobType === 'complaint') jobType = 'incident';
  const items = [['ma', TYPE_LABEL.ma, 'ma', open('ma')], ['service', TYPE_LABEL.service, 'tool', open('service')], ['incident', 'แจ้งเหตุ / ร้องเรียน', 'siren', open('incident')]];
  return `<div class="tchips tc-type" role="tablist" aria-label="ประเภทงาน">${items.map(([k, l, icon, n]) =>
    `<button role="tab" aria-selected="${jobType === k}" class="${jobType === k ? 'on' : ''}" onclick="animSwap();setJobType('${k}')">${ic(icon, 18, 1.9)}<span class="tc-l">${k === 'ma' ? `<span class="tl-f">${l}</span><span class="tl-s">งาน MA</span>` : k === 'incident' ? `<span class="tl-f">${l}</span><span class="tl-s">แจ้งเหตุ/ร้องเรียน</span>` : l}${n ? ` <b>${n}</b>` : ''}</span></button>`).join('')}</div>`;
}
/* ค่าตัวกรองงานของแดชบอร์ด (ประเภทงาน · ความสำคัญ) — ตั้งในหน้าต่างตัวกรอง (openRptFilter) · ไม่เลือก = ทุกงาน · จำค่าไว้ในเครื่องของแต่ละคน */
type JobF = { type: string[]; cat: string[]; prio: string[] };
let jf: JobF | null = null, jfUid = '';
const jfKey = () => `gitsd-rf-${currentUser?.id}`;
const jfEmpty = (): JobF => ({ type: [], cat: [], prio: [] });
function jobF(): JobF {
  if (!jf || jfUid !== currentUser?.id) {
    const v = store.get(jfKey(), null), arr = x => Array.isArray(x) ? x.map(String) : [];
    jf = { type: arr(v?.type), cat: [], prio: arr(v?.prio) };   // หมวดงานเอาออกจากตัวกรองแล้ว (ค่าที่เคยเลือกไว้ไม่ใช้) jfUid = currentUser?.id;
  }
  return jf;
}
const jfCount = () => { const f = jobF(); return f.type.length + f.cat.length + f.prio.length; };
const jfMatch = tk => { const f = jobF(); return (!f.type.length || f.type.includes(typeOf(tk))) && (!f.cat.length || f.cat.includes(catOf(tk))) && (!f.prio.length || f.prio.includes(tk.priority)); };
/* งานที่แดชบอร์ดนับ = งานที่ผู้ใช้เห็น ผ่านตัวกรองงาน */
const rptTickets = u => { const v = visibleTickets(u); return jfCount() ? v.filter(jfMatch) : v; };

/* ---------- หน้าแรก: ทีมงาน (แท็บ = สิ่งที่ต้องทำ) ---------- */
function workTabs(u) {
  const vis = (wantsDash(u) ? jobVis(u) : ofType(u, jobVis(u))).slice().sort(byPriority);   // แดชบอร์ด: ไม่มีปุ่มประเภทงาน แสดงทุกประเภท
  const f = (k, l, pred) => { const arr = vis.filter(pred); return { k, l, arr }; };
  const dn = () => { const a = f('done', 'เสร็จแล้ว', x => x.status === 'closed'); a.arr = a.arr.slice().sort((x, y) => +new Date(y.report?.at || y.history?.at(-1)?.at || 0) - +new Date(x.report?.at || x.history?.at(-1)?.at || 0)); return a; };
  if (u.role === 'technician') return [
    f('todo', 'ต้องทำ', x => ['assigned', 'in_progress', 'pending'].includes(x.status)),   // รวมงานที่พักไว้
    f('sign', 'รอเซ็นรับ', x => x.status === 'resolved'),
    dn()];
  return [
    f('new', 'รอมอบหมาย', x => x.status === 'new'),
    f('active', 'กำลังทำ', x => ['assigned', 'in_progress', 'pending'].includes(x.status)),
    f('sign', 'รอเซ็นรับ', x => x.status === 'resolved'), dn()];
}
function setHomeTab(k) { homeTab = k; renderAll(); }
function workSection(u) {
  const tabsData = workTabs(u);
  const cur = tabsData.find(t => t.k === homeTab) || tabsData.find(t => t.arr.length) || tabsData[0];
  return `${isStaff(u) && !wantsDash(u) ? typeChips(u) : ''}<div class="tbar">${textTabs(tabsData.map(t => [t.k, t.l, t.arr.length]), cur.k, 'setHomeTab')}</div>
    ${cur.arr.length ? list(cur.k === 'done' ? cur.arr.slice(0, 40) : cur.arr, { quick: true }) : empty('ไม่มีงานในหมวดนี้ตอนนี้')}${cur.k === 'done' && cur.arr.length > 40 ? `<p class="hint" style="text-align:center">แสดง 40 งานล่าสุด จากทั้งหมด ${cur.arr.length} งาน — ดูทั้งหมดที่แท็บ งาน</p>` : ''}`;
}
/* งานที่ช่างคนนี้ออกใบรายงานแล้ว (ใหม่สุดก่อน) — รวมงานที่เป็นช่างร่วม ให้ตรงกับยอดเงิน (techRange ใช้ workOf เหมือนกัน) */
const historyRows = u => visibleTickets(u).filter(x => x.report && workOf(x, u.id)).sort((x, y) => y.report.at - x.report.at);
const monthKey = d => d.getFullYear() * 12 + d.getMonth();
/* งานที่ได้รับมอบหมาย: นัดใกล้สุดขึ้นก่อน (เลยกำหนดอยู่บนสุด) · งานที่ยังไม่นัดวันไว้ท้าย เรียงตามความสำคัญ */
const planKey = x => x.plan?.date ? `${x.plan.date}T${x.plan.from || '00:00'}` : '';
const byPlanSoon = (a, b) => { const ka = planKey(a), kb = planKey(b); return ka && kb ? (ka < kb ? -1 : ka > kb ? 1 : byPriority(a, b)) : ka ? -1 : kb ? 1 : byPriority(a, b); };
const planLate = x => !!x.plan?.date && x.plan.date < new Date().toLocaleDateString('sv');
function planLabel(x) {
  if (!x.plan?.date) return 'ยังไม่นัดวัน';
  const today = new Date().toLocaleDateString('sv'), tmr = new Date(Date.now() + 86400000).toLocaleDateString('sv');
  const tag = x.plan.date === today ? 'วันนี้ · ' : x.plan.date === tmr ? 'พรุ่งนี้ · ' : x.plan.date < today ? 'เลยกำหนด · ' : '';
  return `${tag}${isoToDmy(x.plan.date)} ${x.plan.from}–${x.plan.to}`;
}
function homeTech(u) {
  const mine = visibleTickets(u), today = new Date().toLocaleDateString('sv');
  const m = Object.values(missions).find(x => x.technician === u.id && x.status !== 'completed');
  const todo = mine.filter(x => ['assigned', 'in_progress'].includes(x.status)).length;
  // วันนี้ = นัดวันนี้ + ทิกเก็ต LINE ที่ถืออยู่ (ไม่มีวันนัด ต้องตอบให้จบวันนี้)
  const todayN = mine.filter(x => isOpen(x) && (x.plan?.date === today || (x.line && !x.plan))).length;
  // เสร็จเดือนนี้: ทุกงานที่ช่างอยู่ในทีมและปิดในเดือนนี้ (รวมทิกเก็ต LINE ที่ปิดโดยไม่มีใบรายงาน) — ยอดเงินยังคิดจากใบรายงานเหมือนเดิม
  const doneAll = tickets.filter(t => !isOpen(t) && workOf(t, u.id)).sort((p, q) => (tkDoneT(q) || 0) - (tkDoneT(p) || 0));
  const doneMonth = doneAll.filter(t => ymOf(tkDoneT(t) || 0) === curYm()).length;
  return pageHead(`สวัสดี ${esc(u.name)}`, teams[u.team], '', { tools: false })
  + `<div class="kpis tech-kpis"><div class="kpi"><b>${todo}</b><span>ต้องทำ</span></div><div class="kpi"><b>${todayN}</b><span>งานวันนี้</span></div><div class="kpi"><b>${doneMonth}</b><span>เสร็จเดือนนี้</span></div></div>`
  + `<button class="mcard" onclick="openDevices()"><i>${ic('devices', 22, 1.8)}</i><div><b>อุปกรณ์ลูกค้า</b><small>${devCompanies(u).length} บริษัท MA ที่คุณรับผิดชอบ</small></div>${ic('right', 18, 2)}</button>`
  + (m ? `<button class="mcard" onclick="goTab('mission')"><i>${ic('pin', 22, 1.8)}</i><div><b>ภารกิจที่กำลังทำ</b><small>${MISSION_LABEL[m.status]}</small></div>${ic('right', 18, 2)}</button>` : '')
  + (() => { const a = mine.filter(isOpen).sort(hotFirst(byPlanSoon)), pl = plannedTickets(u);
    const panes = [{ k: 'jobs', l: 'งานที่ได้รับมอบหมาย', n: a.length, body: a.length ?`<div class="jc-grid">${a.slice(0, 3).map(x => jobCard(x)).join('')}</div><button class="btn sm" onclick="goTab('tickets')">ดูทั้งหมด ›</button>` : empty('ไม่มีงานที่ได้รับมอบหมาย') },
      { k: 'plan', l: 'ปฏิทินงาน', n: pl.length, body: calHtml(pl) },
      // งานที่เสร็จแล้ว (ทุกประเภท รวม LINE) ล่าสุดก่อน — ประวัติเต็มอยู่เมนู ประวัติการทำงาน
      { k: 'done', l: 'เสร็จแล้ว', n: doneAll.length, body: doneAll.length ? `<div class="jc-grid">${doneAll.slice(0, 10).map(x => jobCard(x)).join('')}</div><button class="btn sm" onclick="goTab('history')">ประวัติทั้งหมด ›</button>` : empty('ยังไม่มีงานที่เสร็จ', 'doc') }];
    const cur = panes.find(p => p.k === techTab) || panes[0];
    return `<div class="tbar">${textTabs(panes.map(p => [p.k, p.l, p.n]), cur.k, 'setTechTab')}</div>${cur.body}`; })()
}
function setTechTab(k) { techTab = k; renderAll(); }
/* ประวัติการทำงานของช่าง: แยกเป็นเดือน เดือนล่าสุดเปิดไว้ */
let histView = 'all';
const setHistView = k => { histView = k; renderAll(); };
/* ประวัติทิกเก็ต LINE ของช่าง (แยกจากใบรายงาน): ทุกงาน LINE ที่รับไว้ จัดกลุ่มรายเดือน */
function lineHistHtml(uid) {
  const rows = lineTickets().filter(t => techsOf(t).includes(uid)).sort((a, b) => +new Date(b.history[0].at) - +new Date(a.history[0].at)), months = [];
  rows.forEach(t => { const k = ymOf(t.history[0].at); (months.find(g => g.k === k) || (months.push({ k, rows: [] }), months.at(-1))).rows.push(t); });
  return months.length ? months.map((g, i) => fold('lh-' + g.k, lineMonth(g.k), `<div class="lt-list">${g.rows.map(ltCard).join('')}</div>`, { count: g.rows.length, open: i === 0 })).join('')
    : empty('ยังไม่มีทิกเก็ต LINE ที่รับไว้', 'chat');
}
function renderHistory() {
  const u = currentUser, rows = historyRows(u), months = [];
  const ln = lineTickets().filter(t => techsOf(t).includes(u.id)).length;
  const tabs = lineOk ? `<div class="tbar">${textTabs([['all', 'ใบรายงาน', rows.length], ['line', 'ทิกเก็ต LINE', ln]], histView, 'setHistView')}</div>` : '';
  if (histView === 'line' && lineOk) return pageHead('ประวัติการทำงาน', `ทิกเก็ต LINE ${ln} งาน`) + tabs + lineHistHtml(u.id);
  rows.forEach(x => { const k = monthKey(x.report.at); (months.find(g => g.k === k) || (months.push({ k, d: x.report.at, rows: [] }), months.at(-1))).rows.push(x); });
  return pageHead('ประวัติการทำงาน', rows.length ? `ทั้งหมด ${rows.length} งาน · ${hrs(rows.reduce((t, x) => t + (+x.report.hours || 0), 0))}` : '')
  + tabs + (months.length ? months.map((g, i) => fold('h-' + g.k, g.d.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }),
      `<div class="card">${g.rows.map(x => `<div class="rrow">
        <div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span>${fmtD(x.report.at)}</span><span>${hrs(x.report.hours)}</span></div>
          <b>${esc(x.subject)}</b><p class="rr-sum" data-notr>${esc(x.report.summary)}</p><small>${esc(custName(x.customer))} · ${esc(siteLabel(x))}${x.report.km != null ? ` · ${num(x.report.km)} กม.` : ''}</small>${signBadge(x)}</div>
        <button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}" title="ดูใบรายงาน">${ic('doc', 20, 1.8)}</button></div>`).join('')}</div>`,
      { count: g.rows.length, open: i === 0 })).join('')
    : empty('ยังไม่มีงานที่ทำเสร็จ — งานที่ออกใบรายงานแล้วจะมาอยู่ที่นี่', 'clock'));
}
/* ลูกค้าสัญญา MA: เดือนนี้มีงาน MA แล้วหรือยัง ทำถึงไหน — คนที่ยังไม่มีงานขึ้นก่อน */
/* ปุ่มแผนที่ในการ์ด MA (เฉพาะงานที่ต้องไปวันนี้): สถานที่ของงาน (หรือสถานที่แรกของบริษัท) → Google Maps แท็บใหม่ · อยู่ในการ์ดจึงเป็น span ไม่ใช่ปุ่มซ้อนปุ่ม */
const maMapBtn = (c, t) => { const st = (t && siteOf(t)) || c.sites?.[0], u = st ? siteMap(st) : '';
  return u ? `<span class="ma-map" role="link" tabindex="0" title="เปิดแผนที่ ${esc(st.name || c.name)}" aria-label="เปิดแผนที่ ${esc(c.name)}" data-href="${esc(u)}" onclick="event.stopPropagation();window.open(this.dataset.href,'_blank','noopener')" onkeydown="if(event.key==='Enter'){event.stopPropagation();event.preventDefault();this.click()}">${ic('pin', 14, 2.2)}แผนที่</span>` : ''; };
const maCoRow = ({ c, t, flags, visit, due, rank }, always, tk = false) => `<button class="trow ma-r${t ? ' s-' + t.status : ''}${t && isUnread(t) ? ' tkun' : ''}${t ? maCls(t) : ''}${rank < 2 && !(t && techsOf(t).length) ? ' ma-wait' : ''}" onclick="${t && (!always || tk) ? `openTicket('${t.id}')` : `openPartner('${c.id}')`}"><span class="tr-ic">${ic('ma', 20, 1.8)}</span><div class="tr-m"><b>${always && tickets.some(x => x.customer === c.id && isMAJob(x) && (isOpen(x) || x.status === 'resolved')) ? `<span class="mdot${t && t.status === 'in_progress' ? ' ip' : ''}" aria-label="มีงานค้างหรือยังไม่เซ็น"></span>` : ''}${esc(c.name)}</b><small>${t ? `<span class="st">${t.status === 'closed' ? 'ปิดงานแล้ว' : STATUS_LABEL[t.status]}</span>` + (siteLabel(t) !== '-' ? ' · ' + esc(siteLabel(t)) : '') : esc(c.sites[0]?.name || '')}${always && (visit || due) ? ` · ${visit || due.slice(0, 7) === new Date().toLocaleDateString('sv').slice(0, 7) ? 'ต้องไปวันที่' : 'ครั้งถัดไป'} ${fmtD(new Date((visit || due) + 'T00:00'))}` : ''}${flags.length ? `<span class="ma-flag">${t || c.sites[0]?.name ? ' · ' : ''}${flags.join(' · ')}</span>` : ''}</small></div>${visit === isoDay() && t && isOpen(t) ? maMapBtn(c, t) : ''}${ic('right', 16, 2)}</button>`;
function maMonthFold(key, always = false) {
  if (!maLoaded && canManagePartners(currentUser)) { maLoaded = true; loadMaSchedules().then(renderAll); }   // ตารางงาน MA โหลดครั้งเดียว เพื่อรู้ว่าตารางไหนยังไม่มีช่างประจำ
  const ym = monthKey(new Date());
  const rows = Object.values(customers).filter(c => c.contract === 'ma' && canSeeCompany(currentUser, c.id)).flatMap(c => {
    // ช่างเห็นเฉพาะงาน MA ที่มอบหมายให้ตัวเอง (หัวหน้าทีม/แอดมินเห็นทุกงาน) — เดิมหยิบงานล่าสุดของบริษัทโดยไม่ดูผู้รับผิดชอบ
    const ts = visibleTickets(currentUser).filter(x => x.customer === c.id && isMAJob(x) && monthKey(x.plan?.date ? new Date(x.plan.date + 'T00:00') : x.history[0].at) === ym)   // เดือนของงาน = เดือนที่นัดไป (ไม่ใช่เดือนที่เปิดงาน) งานที่ไปแล้วเดือนนี้จึงไม่ขึ้น "ยังไม่มีงาน".sort((a, b) => b.history[0].at - a.history[0].at);
    const op = ts.filter(isOpen).sort(byPlanSoon);   // บริษัทเดียวมีหลายนัดในเดือน: แสดงทุกนัดที่ยังไม่เสร็จ เรียงวันที่ต้องไปก่อน (เดิมหยิบแค่งานใหม่สุด นัดแรกเลยหาย)
    return (op.length ? op : ts.slice(0, 1).concat(ts.length ? [] : [undefined])).map(t => {
    const sch = maSchedules.filter(x => x.customerId === c.id && x.active), noSched = maLoaded && !maErr && !sch.length, noTech = sch.some(x => !x.assignee);
    const flags = [!t && 'ยังไม่มอบหมาย', t && !t.assignee && !['resolved', 'closed'].includes(t.status) && 'ยังไม่มอบหมายช่าง', noTech && !(t && !t.assignee) && 'ตารางยังไม่มีช่างประจำ', noSched && 'ยังไม่ตั้งตารางงาน MA'].filter(Boolean);
    return { c, t, flags, visit: t && isOpen(t) ? t.plan?.date || new Date(t.history[0].at).toLocaleDateString('sv') : null, due: maDue.find(x => x.customerId === c.id)?.next, rank: flags.length ? 0 : ['resolved', 'closed'].includes(t.status) ? 2 : 1 };
  }); }).sort((a, b) => {   // เรียงตามวันที่ต้องไป/ครั้งถัดไป ใกล้สุดก่อน · งานเสร็จแล้วไว้ท้าย · ไม่มีวันที่ต่อท้ายงานที่มีวัน
    const da = a.visit || a.due || '', db = b.visit || b.due || '', fa = a.rank === 2, fb = b.rank === 2;
    return Number(!!b.t && maHot(b.t)) - Number(!!a.t && maHot(a.t)) || Number(fa) - Number(fb) || (da && db ? (da < db ? -1 : da > db ? 1 : 0) : da ? -1 : db ? 1 : 0) || custName(a.c.id).localeCompare(custName(b.c.id), 'th');
  });
  if (!rows.length) return always ? empty('ยังไม่มีบริษัท MA ที่คุณรับผิดชอบ', 'building') : '';
  const open = rows.filter(r => r.rank < 2).length;
  return fold(key, 'MA เดือนนี้ <small class="muted">(สัญญาบำรุงรักษา)</small>', `<div class="card cols2">${rows.map(r => maCoRow(r, always)).join('')}</div>`, { count: open, open: always || open > 0, start: ['r-ma', 'a-ma', 'l-ma'].includes(key) ? 'closed' : undefined });
}
/* ---------- หน้าหลักแบบแดชบอร์ด (ภาพรวมงาน) — เฉพาะบัญชีที่เจ้าของระบุ (สั่ง 1 ธ.ค. 2026) · บัญชีอื่นใช้หน้าหลักเดิม ----------
   การ์ดตัวเลข 4 ช่อง · กราฟงานเข้า/งานเสร็จ 7 วัน · งานเปิดตามประเภท (โดนัท) · งานล่าสุด · ช่างที่ปิดงานมากสุดเดือนนี้
   หน้าหลักเดิมของบัญชีนี้ยังอยู่ต่อด้านล่าง (ไม่ลบหน้าจอเดิม) */
const DASH_EMAILS = ['teerapatchiaram5@gmail.com', 'teerapatchiamram5@gmail.com'];   // สะกดได้ทั้งสองแบบ (ชื่อบัญชี Chiamram)
const wantsDash = u => u.role === 'admin' || isManager(u) && DASH_EMAILS.includes(String(u.email || users[u.id]?.email || '').trim().toLowerCase());
/* ช่วงเวลาของแดชบอร์ด: วันนี้ / สัปดาห์นี้ (จันทร์–วันนี้) / เดือนนี้ / เลือกวันที่เอง */
let dashP = 'month', dashFrom = '', dashTo = '', dashYm = '';   // dashYm = เดือนย้อนหลังที่เลือก (ว่าง = เดือนนี้)
function dashRange() {
  const today = new Date().toLocaleDateString('sv'), len = (a: string, b: string) => Math.round((+new Date(b + 'T12:00') - +new Date(a + 'T12:00')) / 86400000) + 1;
  const custom = dashP === 'custom' && !!dashFrom && !!dashTo && dashFrom <= dashTo;
  let from = today.slice(0, 8) + '01', to = today, label = 'เดือนนี้', prevLabel = 'เดือนก่อน';
  if (dashP === 'today') { from = today; label = 'วันนี้'; prevLabel = 'เมื่อวาน'; }
  else if (dashP === 'week') { from = addDays(today, -((new Date().getDay() + 6) % 7)); label = 'สัปดาห์นี้'; prevLabel = 'สัปดาห์ก่อน'; }
  else if (custom) { from = dashFrom; to = dashTo; label = `${isoToDmy(from)}–${isoToDmy(to)}`; prevLabel = 'ช่วงก่อนหน้า'; }
  if (dashP === 'month' && dashYm && dashYm < today.slice(0, 7)) { from = dashYm + '-01'; to = new Date(+dashYm.slice(0, 4), +dashYm.slice(5), 0).toLocaleDateString('sv'); label = new Date(from + 'T12:00').toLocaleDateString(loc(), { month: 'short', year: 'numeric' }); prevLabel = 'เดือนก่อนหน้า'; }
  const pt = addDays(from, -1), monthMode = !(dashP === 'today' || dashP === 'week' || custom);
  const pf = monthMode ? pt.slice(0, 8) + '01' : addDays(pt, -(len(from, to) - 1));   // เดือนนี้เทียบทั้งเดือนก่อน · ช่วงอื่นเทียบช่วงก่อนหน้าที่ยาวเท่ากัน
  return { from, to, label, prevLabel, pf, pt, n: len(from, to) };
}
function setDashPeriod(k: string) { dashP = k; if (k === 'custom' && !dashFrom) { dashTo = new Date().toLocaleDateString('sv'); dashFrom = addDays(dashTo, -6); } renderAll(); }
let dashList: { title: string; k: string; items: any[] }[] = [];
const DASH_KL = { line: 'ทิกเก็ต', incident: 'แจ้งเหตุ', service: 'งานช่าง', project: 'โปรเจกต์', maA: 'MA มอบหมายแล้ว', maD: 'MA เสร็จแล้ว', maU: 'MA ยังไม่มอบหมาย' };
/* กดตัวเลขในตารางบริษัท: 1 งาน = เปิดเลย (MA ที่ยังไม่มอบหมาย = การ์ดมอบหมาย) · หลายงาน = รายการให้เลือก */
function dashCell(i: number) {
  const d = dashList[i]; if (!d) return;
  const one = (x: any) => x.pj ? openProject(x.pj.id) : x.c ? newMaFor(x.c.id) : d.k === 'maU' && canAssign(currentUser, x) ? openAssign(x.id) : openTicket(x.id);
  if (d.items.length === 1) return one(d.items[0]);
  openModal(`<div class="mh"><h3>${esc(d.title)}</h3>${xbtn()}</div><div class="dc-l">${d.items.map((x, j) => x.pj
    ? `<div class="dc-r"><button onclick="dashCellGo(${i},${j})"><b>${esc(x.pj.name)}</b><small>ความคืบหน้า ${pct(x.pj)}%${pjDay(x.pj) ? ' · กำหนด ' + fmtD(new Date(pjDay(x.pj) + 'T00:00')) : ''}</small></button></div>`
    : x.c
    ? `<div class="dc-r"><button onclick="dashCellGo(${i},${j})"><b>${esc(x.c.name)}</b><small>ยังไม่มีงาน MA เดือนนี้</small></button></div>`
    : `<div class="dc-r"><button onclick="dashCellGo(${i},${j},1)"><b>${esc(x.subject)}</b><small>${x.id} · ${STATUS_LABEL[x.status]}${x.plan?.date ? ' · นัด ' + fmtD(new Date(x.plan.date + 'T00:00')) : ''}${techsOf(x).length ? ' · ' + esc(nicksOf(x)) : ''}</small></button>${d.k === 'maU' && canAssign(currentUser, x) ? `<button class="btn sm primary" onclick="dashCellGo(${i},${j})">มอบหมาย</button>` : ''}</div>`).join('')}</div>`);
}
function newMaFor(cid: string) { openCreate(); pickCustId(cid); }   // บริษัท MA ที่ยังไม่มีงานเดือนนี้ → ฟอร์มสร้างงาน MA ใส่บริษัทให้แล้ว
function dashCellGo(i: number, j: number, view = 0) {
  const x = dashList[i].items[j]; closeModal();
  if (x.pj) openProject(x.pj.id); else if (x.c) newMaFor(x.c.id); else if (!view && dashList[i].k === 'maU') openAssign(x.id); else openTicket(x.id);
}
function dashYmGo(n: number) { const cur = new Date().toLocaleDateString('sv').slice(0, 7), b = dashYm || cur, d = new Date(+b.slice(0, 4), +b.slice(5) - 1 + n, 1), k = d.toLocaleDateString('sv').slice(0, 7); dashYm = k >= cur ? '' : k; renderAll(); }
function setDashRange() { dashFrom = ($('dFrom') as HTMLInputElement).value; dashTo = ($('dTo') as HTMLInputElement).value; renderAll(); }
function homeDash(u, base) {
  const day = (t: number) => new Date(t).toLocaleDateString('sv'), today = day(Date.now()), ym = today.slice(0, 7);
  const prevYm = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toLocaleDateString('sv').slice(0, 7); })();
  const all = visibleTickets(u), open = all.filter(isOpen), urgent = open.filter(t => t.priority === 'urgent').length;
  const waiting = open.filter(t => t.status === 'new' && !t.assignee).length, signWait = all.filter(t => t.status === 'resolved').length;
  const rg = dashRange();
  const doneIn = (a: string, b: string) => all.filter(t => !isOpen(t) && !isNaN(tkDoneT(t)) && day(tkDoneT(t)) >= a && day(tkDoneT(t)) <= b).length;
  const doneM = doneIn(rg.from, rg.to), doneP = doneIn(rg.pf, rg.pt), delta = doneP ? Math.round((doneM - doneP) / doneP * 100) : null;
  const kpi = (icon: string, label: string, val: string, sub: string, fn: string, hot = false) =>
    `<button class="dsh-kpi" onclick="${fn}"><i class="dsh-ki">${ic(icon, 22, 1.8)}</i><span><small>${label}</small><b>${val}</b><em class="${hot ? 'hot' : ''}">${sub}</em></span></button>`;
  // แถวบน = การ์ดประเภทงาน: ค้างอยู่ตอนนี้ + เข้า/เสร็จในช่วงที่เลือก (กดแล้วไปหน้างานของประเภทนั้น)
  const kinds: [string, string, string, string][] = [['service', TYPE_LABEL.service, 'dsh-c1', 'tool'], ['other', 'งานอื่นๆ', 'dsh-c2', 'flagline'], ['line', TYPE_LABEL.line, 'dsh-c3', 'ticket'], ['ma', 'IT Maintenance Service', 'dsh-c4', 'ma']];   // งานอื่นๆ = โปรเจกต์ + งานพิเศษ (เจ้าของสั่งแทนการ์ดแจ้งเหตุ/ร้องเรียน 11 ธ.ค. 2026)
  // งานช่าง/MA นับวันที่ไปทำจริง: วันที่กดเริ่มงาน → วันที่เสร็จ → (ยังไม่ไป) วันนัด → วันเปิดงาน · ไม่นับวันที่จ่ายงาน
  const at = (t): number => {
    if (!['service', 'ma'].includes(typeGroup(t))) return t.history[0].at.getTime();
    const go = t.history.find(h => h.to === 'in_progress');
    if (go) return new Date(go.at).getTime();
    const dn = tkDoneT(t); if (!isNaN(dn)) return dn;
    if (typeGroup(t) === 'ma') return NaN;   // MA ที่ยังไม่ได้ไป ยังไม่ขึ้นกราฟ
    return t.plan?.date ? new Date(`${t.plan.date}T${t.plan.from || '00:00'}`).getTime() : t.history[0].at.getTime();
  };
  const inRg = (ms: number) => day(ms) >= rg.from && day(ms) <= rg.to;
  // งานอื่นๆ = งานพิเศษ (วันที่ในใบรายงาน) + โปรเจกต์ (วันกำหนดเสร็จ) · งานพิเศษไม่นับซ้ำในการ์ดงานช่าง/บริการ
  const spJobs = all.filter(t => t.jobKind === 'special' && t.report), pjAll = projects.filter(p => canSeeProject(u, p));
  const spMs = (t): number => new Date(t.report.at).getTime(), pjMs = (p): number => new Date(p.due.toLocaleDateString('sv') + 'T12:00').getTime();
  const grp = (t) => t.jobKind === 'special' ? 'other' : typeGroup(t);
  const pjP = (p): number => p.tasks.length ? Math.round(p.tasks.filter(x => x.done).length / p.tasks.length * 100) : 0;   // ความคืบหน้าโปรเจกต์ (ชื่อ pct ในฟังก์ชันนี้ถูกใช้กับลูกศรเปอร์เซ็นต์)
  const inR = (ms: number, a: string, b: string) => day(ms) >= a && day(ms) <= b;
  const kc = kinds.map(([k, l, c, icon]) => {
    if (k === 'other') {
      const end = dashP === 'month' && rg.to >= today ? lastDayOf(rg.to.slice(0, 7)) : dashP === 'week' ? addDays(rg.from, 6) : rg.to;   // งานพิเศษที่ลงวันล่วงหน้าในเดือน/สัปดาห์นี้ต้องนับด้วย
      const sp = spJobs.filter(t => inR(spMs(t), rg.from, end)), pj = pjAll.filter(p => inR(pjMs(p), rg.from, end));
      return { k, l, c, icon, n: pjAll.filter(p => pjP(p) < 100).length, hot: 0, i: sp.length + pj.length, np: pj.length, ns: sp.length,
        p: spJobs.filter(t => inR(spMs(t), rg.pf, rg.pt)).length + pjAll.filter(p => inR(pjMs(p), rg.pf, rg.pt)).length, d: sp.length + pj.filter(p => pjP(p) === 100).length };
    }
    const of = all.filter(t => grp(t) === k); return { k, l, c, icon, n: of.filter(isOpen).length, hot: of.filter(t => t.priority === 'urgent' && inRg(at(t))).length, np: 0, ns: 0,
    i: of.filter(t => inRg(at(t))).length, p: of.filter(t => { const x = day(at(t)); return x >= rg.pf && x <= rg.pt; }).length, d: of.filter(t => !isOpen(t) && !isNaN(tkDoneT(t)) && inRg(tkDoneT(t))).length }; });
  const pct = (x) => x.p ? `<u class="dsh-pill ${x.i < x.p ? 'down' : ''}">${x.i >= x.p ? '↗' : '↘'} ${Math.round(Math.abs(x.i - x.p) / x.p * 100)}%</u>` : '';
  const kpis = `<div class="dsh-kpis">${kc.map(x => `<button class="dsh-kpi dsh-kc" onclick="jobGo('${x.k}')"><span class="dsh-kt"><i class="dsh-ki" style="--k:var(--${x.c.slice(4)})">${ic(x.icon, 22, 1.8)}</i><small>${esc(x.l)}</small></span><span class="dsh-kv"><b>${num(x.i)}</b>${pct(x)}<em>${rg.prevLabel} ${x.p}</em></span><em class="${x.hot ? 'hot' : ''}">${x.k === 'other' ? `โปรเจกต์ ${x.np} · งานพิเศษ ${x.ns} · ค้างอยู่ ${x.n}` : `${x.hot ? `ด่วนมาก ${x.hot} · ` : ''}เสร็จ ${x.d} · ค้างอยู่ ${x.n}`}</em></button>`).join('')}</div>`;
  // กราฟแท่งคู่: งานเข้า (เปิดใหม่) กับ งานเสร็จ ต่อวัน 7 วันล่าสุด
  // วันในกราฟ: ตามช่วงที่เลือก (ยาวเกิน 31 วันแสดง 31 วันสุดท้าย) · วันเดียวแสดง 7 วันจนถึงวันนั้นเพื่อให้เห็นแนวโน้ม
  const hourly = rg.n === 1, nd = hourly ? 24 : Math.min(rg.n, 31);   // วันเดียว = รายชั่วโมง
  const days = hourly ? Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) : Array.from({ length: nd }, (_, i) => addDays(rg.to, -(nd - 1) + i));
  const keyOf = (ms: number) => hourly ? (day(ms) === rg.from ? String(new Date(ms).getHours()).padStart(2, '0') : '') : day(ms);
  const perK = kc.map(x => days.map(d => x.k === 'other' ? spJobs.filter(t => keyOf(spMs(t)) === d).length + pjAll.filter(p => keyOf(pjMs(p)) === d).length : all.filter(t => grp(t) === x.k && keyOf(at(t)) === d).length));   // งานที่เปิดในแต่ละช่วง แยกตามประเภท
  const tots = days.map((_, i) => perK.reduce((a, r) => a + r[i], 0));
  const max = Math.max(4, ...tots), wide = window.innerWidth >= 960, W = wide ? 960 : 560, H = wide ? 220 : 240, L = 28, B = 26, T = 22, cw = (W - L) / nd, bw = Math.min(wide ? 46 : 30, cw / 1.6);   // คอม: กราฟแบนกว้าง (ไม่สูงเกินจอ)
  const y = (v: number) => T + (H - T - B) * (1 - v / max), step = Math.max(1, Math.ceil(max / 4));
  const grid = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="dsh-grid"/><text x="${L - 6}" y="${y(v) + 4}" class="dsh-ax" text-anchor="end">${v}</text>`).join('');
  const dl = (d: string) => hourly ? `${d}:00` : new Date(d + 'T12:00').toLocaleDateString(loc(), { weekday: 'short', day: 'numeric' });
  const axl = (d: string, i: number) => hourly ? (i % 3 === 0 ? d : '') : nd <= 10 ? dl(d) : i % Math.ceil(nd / 8) === 0 || i === nd - 1 ? String(new Date(d + 'T12:00').getDate()) : '';
  const sum = tots.reduce((a, b) => a + b, 0);
  // 1 วัน 1 แท่ง ซ้อนกันตามสีประเภทงาน: เลขในช่องสี = จำนวนงานประเภทนั้น, เลขบนแท่ง = รวมของวัน (ช่องเตี้ยเกินไม่ใส่เลข ดูได้จาก tooltip)
  const bars = days.map((d, i) => { const cx = L + cw * i + cw / 2;
    const tip = `${dl(d)} · ${tots[i]} งาน` + kc.map((x, k) => perK[k][i] ? ` · ${x.l} ${perK[k][i]}` : '').join('');
    let base = 0;
    const col = kc.map((x, k) => { const n = perK[k][i]; if (!n) return ''; const top = y(base + n), h = y(base) - top; base += n;
      return `<rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${Math.max(1, h - 1.5)}" rx="3" class="dsh-seg ${x.c}"/>${h >= 12 ? `<text x="${cx}" y="${top + h / 2 + 4}" class="dsh-sn" text-anchor="middle">${n}</text>` : ''}`; }).join('')
      + (tots[i] ? `<text x="${cx}" y="${y(tots[i]) - 5}" class="dsh-peak" text-anchor="middle">${nd <= 10 && !hourly ? `${tots[i]} งาน` : tots[i]}</text>` : '');
    return `<g class="dsh-hit"><title>${tip}</title><rect x="${cx - cw / 2}" y="${T}" width="${cw}" height="${H - B - T}" fill="transparent"/>${col}</g><text x="${cx}" y="${H - 8}" class="dsh-ax" text-anchor="middle">${axl(d, i)}</text>`; }).join('');
  const legend = `<div class="dsh-leg dsh-kl">${kc.map((x, k) => `<span><i class="${x.c}"></i>${esc(x.l)} <b>${perK[k].reduce((a, n) => a + n, 0)}</b></span>`).join('')}</div>`;
  const chart = `<section class="card dsh-card dsh-chart"><div class="dsh-h"><h3>งานเข้าใหม่</h3><small>${hourly ? 'รายชั่วโมง · ' : ''}${esc(rg.label)} · รวม ${sum} งาน</small></div>${legend}
    <svg viewBox="0 0 ${W} ${H}" class="dsh-svg" role="img" aria-label="กราฟงานเข้าใหม่ ${esc(rg.label)} รวม ${sum} งาน">${grid}${bars}</svg></section>`;
  // โดนัท: งานที่ยังไม่เสร็จ แยกตามประเภท (สีตามประเภท ไม่ตามอันดับ)
  const tot = kc.reduce((a, x) => a + x.i, 0);
  const R = 52, C = 2 * Math.PI * R; let acc = 0;
  const arcs = tot ? kc.filter(x => x.i).map(x => { const len = x.i / tot * C, gap = kc.filter(z => z.i).length > 1 ? 3 : 0, s = `<circle r="${R}" cx="70" cy="70" class="${x.c}" fill="none" stroke-width="18" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"><title>${x.l} ${x.i} งาน</title></circle>`; acc += len; return s; }).join('') : `<circle r="${R}" cx="70" cy="70" fill="none" stroke-width="18" class="dsh-empty"/>`;
  const donut = `<section class="card dsh-card"><div class="dsh-h"><h3>ประเภทงานที่มีมากสุด</h3><small>${esc(rg.label)}</small></div>
    <div class="dsh-dn"><svg viewBox="0 0 140 140" class="dsh-donut" role="img" aria-label="งาน ${tot} งาน ${esc(rg.label)}">${arcs}<text x="70" y="66" text-anchor="middle" class="dsh-dn-l">ทั้งหมด</text><text x="70" y="88" text-anchor="middle" class="dsh-dn-n">${tot}</text></svg>
    <ul class="dsh-dl">${kc.slice().sort((a, b) => b.i - a.i).map(x => `<li><button onclick="jobGo('${x.k}')"><i class="${x.c}"></i><span>${esc(x.l)}</span><b>${x.i}</b><small>${tot ? Math.round(x.i / tot * 100) : 0}%</small></button></li>`).join('')}</ul></div></section>`;
  // งานล่าสุด (อัปเดตล่าสุดก่อน) · ช่างที่ปิดงานมากสุดเดือนนี้
  const lastT = (t) => Math.max(...t.history.map(h => new Date(h.at).getTime()));
  const recent = all.slice().sort((a, b) => lastT(b) - lastT(a)).slice(0, 5);
  const where = t => t.customer ? enCust(t.customer) : branches.find(b => b.id === t.branch)?.name || '-';
  /* ตารางบริษัทที่มีงาน: ทิกเก็ต · แจ้งเหตุ · งานช่าง · MA (มอบหมายแล้ว / ยังไม่มอบหมาย / เสร็จแล้ว) · รวม
     MA นับตามวันนัดไป (ไม่มีวันนัด = วันเปิดงาน) · ช่วงที่คลุมเดือนนี้: บริษัท MA ที่ยังไม่มีงานเลย นับเป็น "ยังไม่มอบหมาย" */
  type CoRow = { syn: number; project: number; line: number; incident: number; service: number; maA: number; maU: number; maD: number };
  const coItems = new Map<string, any[]>(), pushIt = (n: string, k: string, x: any) => { const key = n + '|' + k; (coItems.get(key) ?? coItems.set(key, []).get(key)!).push(x); };
  dashList = [];
  const byCo = new Map<string, CoRow>(), rowOf = k => byCo.get(k) ?? (byCo.set(k, { syn: 0, project: 0, line: 0, incident: 0, service: 0, maA: 0, maU: 0, maD: 0 }), byCo.get(k)!);
  const rgAt = t => (typeGroup(t) === 'ma' && t.plan?.date ? new Date(t.plan.date + 'T00:00').getTime() : t.history[0].at.getTime());
  const maTo = rg.label === 'เดือนนี้' ? new Date(+rg.to.slice(0, 4), +rg.to.slice(5, 7), 0).toLocaleDateString('sv') : rg.to;   // งาน MA ที่นัดไว้ช่วงหลังวันนี้ของเดือนนี้ ก็นับเข้าเดือนนี้
  for (const t of all) if (typeGroup(t) === 'ma' ? day(rgAt(t)) >= rg.from && day(rgAt(t)) <= maTo : inRg(rgAt(t))) {
    const r = rowOf(where(t)), g = typeGroup(t);
    if (g === 'ma') { const k = !isOpen(t) ? 'maD' : techsOf(t).length ? 'maA' : 'maU'; r[k]++; pushIt(where(t), k, t); } else { r[g] = (r[g] || 0) + 1; pushIt(where(t), g, t); }
  }
  const today0 = new Date().toLocaleDateString('sv');
  for (const p of projects) if (canSeeProject(u, p)) { const d = pjDay(p) || (rg.to >= today0 ? today0 : ''); if (d >= rg.from && d <= maTo) { const n = p.customer ? enCust(p.customer) : 'ไม่ระบุบริษัท'; rowOf(n).project++; pushIt(n, 'project', { pj: p }); } }   // โปรเจกต์นับตามกำหนดส่ง · ไม่มีกำหนด = นับเข้าช่วงที่คลุมวันนี้
  if (rg.from <= today0.slice(0, 7) + '-01' && rg.to >= today0) Object.values<any>(customers).filter(c => c.contract === 'ma' && canSeeCompany(u, c.id)).forEach(c => { const nm = c.engName || c.name, r = rowOf(nm); if (!(r.maA + r.maU + r.maD)) { r.syn++; pushIt(nm, 'maU', { c }); } });
  const coTot = (r: CoRow) => r.project + r.line + r.incident + r.service + r.maA + r.maU + r.maD;
  const coRank = [...byCo].filter(([, r]) => coTot(r) + r.syn).sort((a, b) => coTot(b[1]) - coTot(a[1]) || a[0].localeCompare(b[0], 'th'));
  const coSum = (k: keyof CoRow) => coRank.reduce((a, [, r]) => a + r[k], 0), coCell = (n, c = '', nm = '', k = '') => `<td class="n${n ? '' : ' z'}${c}">${n ? (nm ? `<button class="dc" onclick="dashCell(${dashReg(nm, k)})">${n}</button>` : n) : '–'}</td>`;
  const dashReg = (nm: string, k: string) => dashList.push({ title: `${nm} · ${DASH_KL[k]}`, k, items: coItems.get(nm + '|' + k) || [] }) - 1;
  const lnk = (cls: string, txt: string, nm: string, k: string) => nm ? `<button class="${cls}" onclick="dashCell(${dashReg(nm, k)})">${txt}</button>` : `<span class="${cls}">${txt}</span>`;
  const maTxt = (a: number, d: number, u: number, nm = '') => [a ? lnk('mt-a', `มอบหมายแล้ว ${a}`, nm, 'maA') : '', d ? lnk('mt-d', `เสร็จแล้ว ${d}`, nm, 'maD') : '', u ? lnk('mt-u', `ยังไม่มอบหมาย ${u}`, nm, 'maU') : ''].filter(Boolean).join('') || '<span class="z">–</span>';
  const recentCard = `<section class="card dsh-card dsh-recent"><div class="dsh-h"><h3>บริษัทที่มีงาน <small class="muted">${coRank.length} บริษัท</small></h3><small>${esc(rg.label)}</small></div>
    <div class="dsh-tw"><table class="dsh-tb"><thead><tr><th class="co">บริษัท</th><th>ทิกเก็ต</th><th>แจ้งเหตุ</th><th>งานช่าง</th><th>โปรเจกต์</th><th class="ma">IT Maintenance Service</th><th>รวม</th></tr></thead>
    <tbody>${coRank.map(([name, r]) => `<tr><td class="co" title="${esc(name)}">${esc(name)}</td>${coCell(r.line, '', name, 'line')}${coCell(r.incident, '', name, 'incident')}${coCell(r.service, '', name, 'service')}${coCell(r.project, '', name, 'project')}<td class="ma">${maTxt(r.maA, r.maD, r.maU + r.syn, name)}</td><td class="n t">${coTot(r) || '–'}</td></tr>`).join('') || '<tr><td colspan="7" class="hint">ยังไม่มีงานในช่วงนี้</td></tr>'}</tbody>
    <tfoot><tr><td class="co">รวม</td>${(['line', 'incident', 'service', 'project'] as (keyof CoRow)[]).map(k => `<td class="n">${coSum(k) || '–'}</td>`).join('')}<td class="ma">${maTxt(coSum('maA'), coSum('maD'), coSum('maU') + coSum('syn'))}</td><td class="n t">${coRank.reduce((a, [, r]) => a + coTot(r), 0)}</td></tr></tfoot></table></div></section>`;
  const rated = reportRows({ partner: 'all', period: '28' }), avg = avgRating(rated);
  const minis = `<div class="dsh-kpis dsh-mini">
    ${kpi('user', 'รอมอบหมายช่าง', num(waiting), signWait ? `รอลูกค้าเซ็น ${signWait} งาน` : 'ไม่มีงานรอเซ็น', "goTab('tickets');setFilter('new')", waiting > 0)}
    ${kpi('check', `เสร็จ${rg.label}`, num(doneM), delta == null ? `${rg.prevLabel} ${doneP} งาน` : `${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta)}% จาก${rg.prevLabel}`, "goTab('reports')")}
    ${kpi('team', 'ช่างในทีม', num(assignableTechs(u).length), `งานค้างเฉลี่ย ${assignableTechs(u).length ? (open.length / assignableTechs(u).length).toFixed(1) : 0} งาน/คน`, "goTab('users')")}
    ${kpi('star', 'ความพึงพอใจ', avg ? String(avg) : '–', `28 วันล่าสุด · ${rated.filter(x => x.rating).length} รีวิว`, "goTab('reports')")}
  </div>`;
  const seg = [['today', 'วันนี้'], ['week', 'สัปดาห์นี้'], ['month', 'เดือนนี้'], ['custom', 'เลือกวันที่']];
  const per = `<div class="dsh-per"><label class="perpick ${dashP !== 'month' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setDashPeriod(this.value)">${seg.map(([k, l]) => `<option value="${k}" ${dashP === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${dashP === 'month' ? `<span class="dsh-ymp"><button onclick="dashYmGo(-1)" aria-label="เดือนก่อน">${ic('back', 16, 2)}</button><b>${new Date((dashYm || ym) + '-01T12:00').toLocaleDateString(loc(), { month: 'short', year: 'numeric' })}</b><button onclick="dashYmGo(1)" aria-label="เดือนถัดไป" ${dashYm && dashYm < ym ? '' : 'disabled'}>${ic('right', 16, 2)}</button></span>` : ''}${dashP === 'custom' ? `<span class="dsh-rg"><input type="date" id="dFrom" value="${dashFrom}" max="${today}" onchange="setDashRange()" aria-label="ตั้งแต่วันที่"><span>–</span><input type="date" id="dTo" value="${dashTo}" max="${today}" onchange="setDashRange()" aria-label="ถึงวันที่"></span>` : ''}</div>`;
  const ph = pageHead('หน้าหลัก'), rest = base.startsWith(ph) ? base.slice(ph.length) : base;
  return pageHead(`สวัสดี, ${esc(u.nick || String(u.name).split(' ')[0])}`, `ภาพรวมงาน · อัปเดต ${new Date().toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' })}`) + `<div class="dsh">${per}${kpis}<div class="dsh-row">${chart}${donut}</div><div class="dsh-row dsh-row2">${recentCard}<section class="card dsh-card dsh-cal">${dashCalHtml(u)}</section></div>${minis}</div>`
    + `<h4 class="sec-h dsh-more">รายละเอียดงานวันนี้</h4>` + rest;
}
function homeLead(u) {
  const techs = assignableTechs(u);
  const done7 = reportRows({ partner: 'all', period: '7' }), avg = avgRating(done7);
  return pageHead('หน้าหลัก') + '<div class="hm-main">'
  + (() => { const q = tickets.filter(t => t.status === 'new' && !t.assignee).sort(byPriority);   // งานรอมอบหมาย: แค่บอกว่าทำอะไรที่ไหน
    return `<div class="sec-h"><h2>ยังไม่มอบหมาย${q.length ? ` <span class="cnt hot">${q.length}</span>` : ''}</h2>${q.length ? `<button onclick="goTab('tickets');setFilter('new')">ดูทั้งหมด ›</button>` : ''}</div>`
      + (q.length ? `<div class="jc-grid">${q.slice(0, 5).map(x => jobCard(x)).join('')}</div>` : '<p class="hint" style="margin:0">ไม่มีงานรอมอบหมาย</p>'); })()
  + '</div><div class="hm-side">'
  + (() => { const pl = plannedTickets(u), np = visibleTickets(u).filter(t => !t.plan && isOpen(t)).sort(byPriority);   // งานเปิดที่ยังไม่มีวันนัด: ไม่อยู่ในปฏิทิน
    return (wantsDash(u) ? '' : fold('l-plan', 'ปฏิทินงาน', calHtml(pl), { count: pl.length, open: true }))   // แดชบอร์ดแสดงปฏิทินข้างตารางแล้ว
      + fold('l-noplan', 'ยังไม่มีวันนัด', np.length ? `<div class="jc-grid">${np.slice(0, 10).map(x => jobCard(x)).join('')}</div>` : '<p class="hint" style="margin:0">ทุกงานที่เปิดอยู่มีวันนัดแล้ว</p>', { count: np.length, open: np.length > 0 }); })()
  + lcCard() + maMonthFold('l-ma')
  + fold('l-load', 'ภาระงานของช่าง', `<div class="card">${techs.map(x => {
      const mine = tickets.filter(t => techsOf(t).includes(x.id) && isOpen(t)), n = mine.length;
      return `<div class="load"><div class="lname"><b>${esc(x.name)}</b><small>${n} งานเปิด${mine.some(t => t.priority === 'urgent') ? ' · <em class="prio-urgent">มีงานด่วน</em>' : ''}</small></div>
        <div class="lbar"><i style="width:${Math.min(100, n * 25)}%" class="${n >= 3 ? 'hi' : ''}"></i></div></div>`; }).join('')}</div>`, { open: false, count: techs.length }) + '</div>';
}
function homeAdmin(u) {
  ensureOts();   // โหลด OT เดือนนี้ไว้แสดงจำนวนที่รออนุมัติบนทางลัด
  return pageHead('หน้าหลัก') + '<div class="hm-main">' + workSection(u) + '</div><div class="hm-side">'
  + (wantsDash(u) ? '' : fold('a-plan', 'ปฏิทินงาน', calHtml(plannedTickets(u)), { count: plannedTickets(u).length, open: true }))
  + lcCard()
  + maMonthFold('a-ma')
  + '</div>';
}

/* ---------- รายการงาน ---------- */
/* หน้างาน › MA: งาน MA ที่ยังไม่เสร็จ (มอบหมายแล้ว/กำลังทำ · รอมอบหมาย · พักงาน · รอเซ็นรับ) อยู่เหนือรายชื่อบริษัท MA เดือนนี้
   (เจ้าของสั่ง 1 ธ.ค. 2026 — เดิมเห็นแต่รายชื่อบริษัท ไม่เห็นงานที่กำลังทำหรือจ่ายงานไปแล้ว) · ตัวเลือกจำค่าไว้ เลือกแท็บแรกที่มีงานให้เองถ้าแท็บเดิมว่าง */
let maStat = 'all', maStatPicked = false;   // กดแท็บเอง = อยู่แท็บนั้นแม้ว่าง (เดิมเด้งกลับแท็บที่มีงาน ดูเหมือนกดไม่ได้)
const setMaStat = k => { maStat = k; maStatPicked = true; renderAll(); };
/* ช่วงเวลาของรายการงาน (ทุกหมวด ทีมงานเท่านั้น): หน้าตาเดียวกับแดชบอร์ด · กรองตามวันนัด (ไม่มีวันนัด = วันที่แจ้ง) · งานที่ปิดแล้วใช้วันที่เสร็จ */
let jobPer = 'month', jobFrom = '', jobTo = '';
const PER_SEG = [['all', 'ทั้งหมด'], ['day', 'วันนี้'], ['week', 'สัปดาห์นี้'], ['month', 'เดือนนี้'], ['custom', 'เลือกวันที่']];
function setJobPer(k: string) { jobPer = k; if (k === 'custom' && !jobFrom) { jobTo = new Date().toLocaleDateString('sv'); jobFrom = addDays(jobTo, -6); } renderAll(); }
function setJobRange() { jobFrom = ($('jFrom') as HTMLInputElement).value; jobTo = ($('jTo') as HTMLInputElement).value; renderAll(); }
function jobPerOk(t) {
  if (jobPer === 'all') return true;
  const today = new Date().toLocaleDateString('sv'), dt = tkDoneT(t), done = isNaN(dt) ? '' : new Date(dt).toLocaleDateString('sv');
  const d = t.status === 'closed' ? done || t.plan?.date || '' : t.plan?.date || new Date(t.history[0].at).toLocaleDateString('sv');
  return inPer(d, jobPer);
}
function inPer(d: string, per: string) {
  const today = new Date().toLocaleDateString('sv');
  if (!d) return false;
  if (per === 'day') return d === today;
  if (per === 'week') { const from = addDays(today, -((new Date().getDay() + 6) % 7)); return d >= from && d <= addDays(from, 6); }
  if (per === 'custom') return (!jobFrom || d >= jobFrom) && (!jobTo || d <= jobTo);
  return d.slice(0, 7) === today.slice(0, 7);
}
// ปุ่มเดียว (ดรอปดาวน์) ชิดขวาสุดของแถวแท็บสถานะ · เลือก "เลือกวันที่" แล้วมีช่องวันที่ขึ้นใต้แถว
const jobPerText = (per = jobPer) => {   // วันที่/เดือน/ปีของช่วงที่เลือก (ข้างปุ่มดรอปดาวน์)
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d + 'T12:00').toLocaleDateString(loc(), o), today = new Date().toLocaleDateString('sv');
  if (per === 'day') return f(today, { day: 'numeric', month: 'short', year: 'numeric' });
  if (per === 'week') { const a = addDays(today, -((new Date().getDay() + 6) % 7)), b = addDays(a, 6); return `${f(a, { day: 'numeric', month: 'short' })} – ${f(b, { day: 'numeric', month: 'short', year: 'numeric' })}`; }
  if (per === 'month') return f(today, { month: 'long', year: 'numeric' });
  return '';
};
const jobPerBar = () => `<span class="per-w">${jobPerText() ? `<span class="per-d">${esc(jobPerText())}</span>` : ''}<label class="perpick ${jobPer !== 'all' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setJobPer(this.value)">${PER_SEG.map(([k, l]) => `<option value="${k}" ${jobPer === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></span>`;
const jobPerRange = () => jobPer !== 'custom' ? '' : `<div class="dsh-rg" style="margin:-4px 0 10px"><input type="date" id="jFrom" value="${jobFrom}" max="${new Date().toLocaleDateString('sv')}" onchange="setJobRange()" aria-label="ตั้งแต่วันที่"><span>–</span><input type="date" id="jTo" value="${jobTo}" onchange="setJobRange()" aria-label="ถึงวันที่"></div>`;
/* บริษัท MA ที่เดือนนี้ยังไม่มีงานมอบหมาย (หัวหน้าทีม/แอดมินเห็น) — แสดงเป็นการ์ดส้ม ยังไม่มอบหมาย ในแท็บ ทั้งหมด */
const maNone = u => (isManager(u) && ['all', 'month'].includes(jobPer)
  ? Object.values<any>(customers).filter(c => c.contract === 'ma' && canSeeCompany(u, c.id) && !visibleTickets(u).some(x => x.customer === c.id && isMAJob(x) && monthKey(x.plan?.date ? new Date(x.plan.date + 'T00:00') : x.history[0].at) === monthKey(new Date()))).map(c => ({ maNone: c }))
  : []) as any[];
function maOpenJobs(u, vis) {
  if (!vis.length) return '';
  const fs = filtersFor(u).filter(([k]) => k !== 'new').map(x => (x[0] === 'all' ? [x[0], 'ทั้งหมด', x[2]] : x)), pv = vis.filter(jobPerOk), counts = fs.map(([k, l, fn]) => [k, k === 'closed' ? 'เสร็จแล้ว' : l, pv.filter(fn).length + (k === 'all' ? maNone(u).length : 0)]);
  const fn = fs.find(x => x[0] === maStat)?.[2] ?? (() => false), rows = pv.filter(fn).sort(maStat === 'closed' ? (a, b) => (tkDoneT(b) || 0) - (tkDoneT(a) || 0) : hotFirst(byNextVisit(byPriority)));
  return `<div class="tbar">${textTabs(counts, maStat, 'setMaStat')}${jobPerBar()}</div>${jobPerRange()}${rows.length || (maStat === 'all' && maNone(u).length) ? (maStat === 'all' ? `<div class="card cols2 ma-num">${[...rows.filter(isOpen), ...maNone(u), ...rows.filter(t => !isOpen(t))].map(t => (t.maNone ? maCoRow({ c: t.maNone, t: undefined, flags: ['ยังไม่มอบหมาย'], visit: null, due: maDue.find(x => x.customerId === t.maNone.id)?.next, rank: 0 }, true, true) : maCoRow({ c: customers[t.customer] || { id: '', name: t.subject, sites: [] }, t, flags: [], visit: isOpen(t) ? t.plan?.date || null : null, due: null, rank: ['resolved', 'closed'].includes(t.status) ? 2 : 1 }, true, true))).join('')}</div>` : `<div class="ma-num">${list(rows, { quick: true })}</div>`) : `<p class="hint" style="margin:6px 0 0">ไม่มีงาน MA ในสถานะนี้${jobPer !== 'all' ? 'ของช่วงนี้' : ''}</p>`}<div style="height:14px"></div>`;
}
function filtersFor(u) {
  const waiting = ['resolved', 'รอเซ็นรับ', x => x.status === 'resolved'];
  if (u.role === 'customer') return [['all', 'ทั้งหมด', () => true], ['open', 'ยังไม่เสร็จ', x => x.status !== 'closed'], ['closed', 'เสร็จแล้ว', x => x.status === 'closed']];
  if (u.role === 'technician') return [['all', 'ทั้งหมด', () => true], ['new', 'รอคนรับ', x => x.status === 'new'], ['todo', 'ต้องทำ', x => ['assigned', 'in_progress', 'pending'].includes(x.status)],
    waiting, ['closed', 'ปิดแล้ว', x => x.status === 'closed']];
  return [['all', 'ทั้งหมด', () => true], ['new', 'รอมอบหมาย', x => x.status === 'new'],
    ['active', 'กำลังทำ', x => ['assigned', 'in_progress', 'pending'].includes(x.status)],
    waiting, ['closed', 'ปิดแล้ว', x => x.status === 'closed']];
}
/* ค้นงานได้จากทุกอย่างที่เกี่ยวกับงาน: เลขงาน หัวข้อ บริษัท สถานที่ ช่างทุกคน สถานะ ความสำคัญ ประเภท ผู้แจ้ง LINE เลขใบรายงาน และวันที่ (วันแจ้ง/วันนัด/วันเสร็จ ทั้ง 2026-12-05, 5/12/2026, 5 ธ.ค.) */
const searchDates = (d: any) => { const t = d instanceof Date ? d : new Date(d); if (isNaN(+t)) return ''; const sv = t.toLocaleDateString('sv'), [y, m, dd] = sv.split('-'); return `${sv} ${+dd}/${+m}/${y} ${dd}/${m}/${y} ${+dd}/${+m}/${+y + 543} ${t.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })} ${t.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}`; };
const searchText = (x): string => {
  const done = tkDoneT(x);
  return [x.id, x.subject, x.desc, siteLabel(x), siteOf(x)?.address, custName(x.customer), techsOf(x).map(nameOf).join(' '), x.report?.no, STATUS_LABEL[x.status], PRIORITY_LABEL[x.priority], TYPE_LABEL[typeOf(x)], CATEGORIES[catOf(x)]?.label, x.line?.name, x.line?.group, x.mode === 'remote' ? 'รีโมท' : '',
    searchDates(x.history[0].at), x.plan?.date ? searchDates(x.plan.date + 'T00:00') : '', isNaN(done) ? '' : searchDates(done)].map(v => String(v ?? '')).join(' ').toLowerCase();
};
function filteredTickets() {
  const f = filtersFor(currentUser).find(x => x[0] === filter) || filtersFor(currentUser)[0];
  const q = query.trim().toLowerCase();
  if (q) return jobVis(currentUser).filter(x => searchText(x).includes(q)).sort(hotFirst(byNextVisit(sortBy === 'date' ? byDate : byPriority)));   // มีคำค้น = ค้นทุกงาน ทุกประเภท ทุกสถานะ
  return ofType(currentUser, jobVis(currentUser)).filter(x => doneTab === null || filter !== 'all' && currentUser.role !== 'customer' ? true : doneTab ? !isOpen(x) : isOpen(x)).filter(f[2]).filter(x => !isStaff(currentUser) || jobPerOk(x)).filter(x => !q ||
    searchText(x).includes(q)).sort(hotFirst(byNextVisit(sortBy === 'date' ? byDate : byPriority)));
}
function toggleSearch() { showSearch = !showSearch; if (!showSearch) query = ''; renderAll(); if (showSearch) setTimeout(() => $('q')?.focus(), 30); }
const jobSearchBox = () => `<label class="hd-search">${ic('search', 16, 2)}<input id="q" type="search" placeholder="ค้นหางานทั้งหมด: บริษัท ช่าง วันที่ เลขงาน" value="${esc(query)}" oninput="jobSearch(this.value)" aria-label="ค้นหางาน"></label>`;
function jobSearch(v: string) {
  query = v;
  if ($('tlist')) { $('tlist').innerHTML = ticketListHtml(); return; }
  renderAll(); const el = $('q') as HTMLInputElement | null; if (el) { el.focus(); el.setSelectionRange(v.length, v.length); }   // หน้ารายชื่อบริษัท MA ไม่มีรายการงาน: สลับเป็นรายการผลค้นหา
}
/* หน้า งาน (ทีมงาน): รายการงานซ้าย + ปฏิทินขวา (คอม) · มือถือเรียงปฏิทินไว้ล่างสุด */
function renderTickets() {
  const [head, rest] = renderJobsList();   // หัวหน้าต้องเป็นลูกตรงของ .page เหมือนหน้าอื่น (สี/สไตล์ผูกกับ .page>.phead)
  const body = head + rest;
  return isStaff(currentUser) ? `${head}<div class="jobs-split"><div class="js-main">${rest}</div><aside class="js-cal card" aria-label="ปฏิทินงาน"><h3 class="js-h">${ic('calendar', 18, 2)}ปฏิทินงาน</h3>${calHtml(null)}</aside></div>` : body;
}
function renderJobsList(): [string, string] {
  const u = currentUser;
  const title = { customer: 'งานของฉัน', technician: 'งานของฉัน', team_leader: 'งานทั้งหมด', admin: 'งานทั้งหมด' }[u.role];
  const sub = { customer: custName(u.customer), technician: jobType === 'line' ? 'ทิกเก็ต LINE ทุกงาน · กดรับงานที่ยังไม่มีคนรับได้' : 'เฉพาะงานที่มอบหมายให้คุณ', team_leader: 'ทุกงานในระบบ', admin: 'ทุกงานในระบบ' }[u.role];
  if (u.role === 'customer' && filter !== 'all') filter = 'all';   // แท็บ ยังไม่เสร็จ/เสร็จแล้ว ทำหน้าที่เดียวกับตัวเลือกสถานะ จึงไม่แสดงตัวเลือกซ้ำ
  const vis = ofType(u, jobVis(u));
  // ช่างในหมวด MA: เห็นเฉพาะบริษัทที่รับผิดชอบ เรียงแบบหน้าหัวหน้าทีม ไม่มีแท็บยังไม่เสร็จ/เสร็จแล้ว
  if ((u.role === 'technician' || isManager(u)) && jobType === 'ma' && maView === 'co' && !query.trim()) return [pageHead(title, isManager(u) ? 'บริษัท MA ทั้งหมด' : 'บริษัท MA ที่คุณรับผิดชอบ', jobSearchBox(), { mid: typeChips(u) }), maOpenJobs(u, vis) + maMonthFold('t-ma', true)];
  return [pageHead(title, sub, jobSearchBox(), { mid: isStaff(u) ? typeChips(u) : '' }), ''
  + (isStaff(u) && jobType === 'ma' ? `<div class="row" style="margin:2px 0 8px;justify-content:flex-start"><button class="btn sm" onclick="maView='co';filter='all';doneTab=false;renderAll()">${ic('back', 15, 2)}รายชื่อบริษัท MA</button></div>` : '')
  // แถบเครื่องมือแถวเดียว: เลือกสถานะ (ดรอปดาวน์พร้อมจำนวน) ซ้าย · เรียงงาน (ปุ่มเดียวสลับ) ขวา — บนคอมสถานะอยู่ที่เมนูซ้ายแทน
  + (() => { const vis = ofType(u, jobVis(u)), n = vis.filter(isOpen).length; return `<div class="tbar">${textTabs([['open', 'ยังไม่เสร็จ', n], ['done', 'เสร็จแล้ว', vis.length - n]], doneTab === null ? '' : doneTab ? 'done' : 'open', 'setDoneTab')}${isStaff(u) ? jobPerBar() : ''}</div>${isStaff(u) ? jobPerRange() : ''}`; })()
  + `<div class="tlbar${doneTab || u.role === 'customer' ? ' no-state' : ''}"><label class="statesel ${filter !== 'all' ? 'on' : ''}"><select aria-label="สถานะงาน" onchange="setFilter(this.value)">${filtersFor(u).map(([k, l, fn]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${l} (${vis.filter(fn).length})</option>`).join('')}</select></label>
    <button type="button" class="sortbtn" onclick="setSort('${sortBy === 'date' ? 'priority' : 'date'}')" aria-label="เรียงงานตาม ${sortBy === 'date' ? 'วันที่แจ้ง' : 'ความสำคัญ'} แตะเพื่อสลับ">${ic('swap', 16, 2)}${sortBy === 'date' ? 'วันที่แจ้ง · เก่าสุดก่อน' : 'ความสำคัญ'}</button>${densityBtn()}</div>`
  + `<div id="tlist">${ticketListHtml()}</div>`];
}
function ticketListHtml() {
  const arr = filteredTickets();
  if (query.trim()) return `<p class="hint hd-hit">ค้นหาในทุกงาน · พบ ${arr.length} งาน</p>` + (arr.length ? list(arr, { quick: true }) : empty('ไม่พบงานที่ตรงเงื่อนไข', 'search'));
  if (arr.length) return isStaff(currentUser) && jobType === 'ma' ? `<div class="ma-num">${list(arr, { quick: true })}</div>` : list(arr, { quick: true });
  return currentUser.role === 'customer' && !visibleTickets(currentUser).length
    ? empty('ยังไม่มีงาน — มีอะไรให้ช่วย กดปุ่ม + ได้เลย', 'inbox')
    : !doneTab && doneCount() ? `${empty('ยังไม่มีงานที่ยังไม่เสร็จในหมวดนี้', 'check')}<div class="row center"><button class="btn sm" onclick="setDoneTab('done')">ดูงานที่เสร็จแล้ว (${doneCount()}) ›</button></div>`
    : empty('ไม่พบงานที่ตรงเงื่อนไข', 'search');
}
// จำนวนงานที่เสร็จแล้วในหมวดที่เปิดอยู่ (ไม่นับตัวกรองสถานะ) — ใช้ชี้ไปแท็บเสร็จแล้วเมื่อแท็บยังไม่เสร็จว่าง
const doneCount = () => ofType(currentUser, jobVis(currentUser)).filter(x => !isOpen(x)).length;
/* เลือกสถานะ (เมนูซ้ายบนคอม / ดรอปดาวน์บนมือถือ): ตัวกรองสถานะตัดสินเองว่าจะแสดงงานไหน จึงสลับแท็บ ยังไม่เสร็จ/เสร็จแล้ว ให้ตรงกัน
   (เดิมซ้อนกับแท็บ → "ปิดแล้ว/รอเซ็นรับ" ว่างเปล่า และ "ทั้งหมด" ไม่รวมงานที่เสร็จ ทั้งที่ตัวเลขนับรวม) · ลูกค้าไม่มีตัวกรองสถานะ ใช้แท็บอย่างเดียว */
function setFilter(k) {
  filter = k;
  if (jobType === 'ma' && isStaff(currentUser)) maView = 'list';   // หมวด MA ปกติแสดงรายชื่อบริษัท ไม่ใช่รายการงาน → เลือกสถานะแล้วต้องสลับเป็นรายการงาน
  if (currentUser.role !== 'customer') doneTab = k === 'all' ? null : k === 'closed' || k === 'resolved' ? true : false;
  renderAll();
}

/* ---------- สมัครใช้งานจากลิงก์ชวนของContact Person (?join=รหัสบริษัท) ---------- */
let joinCid = null, joinInfo = null;
let joinDraft = { name: '', email: '', phone: '', photo: null, password: '' }, joinDone = false;
const validPhone = p => /^0\d{8,9}$/.test(p.replace(/[\s-]/g, ''));
console.assert(validPhone('081-234-5678') && validPhone('02 000 0001') && !validPhone('12345') && !validPhone('08123456789012'), 'validPhone');
/* อีเมล = ชื่อเข้าสู่ระบบ (เก็บเป็นตัวพิมพ์เล็ก) · เบอร์โทรยังเก็บไว้ใช้ติดต่อ */
const normEmail = s => String(s || '').trim().toLowerCase();
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
console.assert(validEmail('a.b@guru-itsolution.com') && !validEmail('a@b') && !validEmail('a b@c.com') && normEmail(' A@B.Co ') === 'a@b.co', 'validEmail');
const emailField = (id, v = '', extra = '') => `<label class="fl">อีเมล (ใช้เข้าสู่ระบบ) <em>*</em><input id="${id}" type="email" inputmode="email" autocomplete="email" maxlength="100" placeholder="name@company.com" value="${esc(v)}" ${extra}></label>`;
/* หลายอีเมลในช่องเดียว (อีเมลบริษัท): คั่นด้วย , ; หรือช่องว่าง */
const splitEmails = s => [...new Set(String(s || '').split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(validEmail))];
const emailLinks = s => splitEmails(s).map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join(', ') || (s ? esc(s) : '-');
const webLink = w => { const u = /^https?:\/\//i.test(w) ? w : `https://${w}`; return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(w)}</a>` : esc(w); };
const emailErr = (e, exceptId?) => !validEmail(e) ? 'อีเมลไม่ถูกต้อง (เช่น name@company.com)'
  : Object.values(users).some(x => x.email === e && x.id !== exceptId && !x.removed) ? 'อีเมลนี้มีในระบบแล้ว' : '';
const approverOf = cid => Object.values(users).find(u => u.customer === cid && u.approver);
function renderJoin() {
  const c = joinInfo;
  if (!c) return `<div class="join">${empty('ลิงก์สมัครไม่ถูกต้อง — ขอลิงก์ใหม่จากContact Personของคุณ', 'alert')}</div>`;
  if (joinDone) return `<div class="join"><div class="done"><div class="done-ic">${ic('check', 34, 3)}</div><h3>ส่งคำขอแล้ว</h3>
    <p class="hint">ตัวแทนของ ${esc(c.name)} จะยืนยันว่าคุณเป็นพนักงานจริง<br>เมื่อยืนยันแล้วให้เข้าสู่ระบบด้วยอีเมลและรหัสที่ตั้งไว้</p></div>
    <div class="row center"><button class="btn link" onclick="leaveJoin()">กลับหน้าเข้าสู่ระบบ</button></div></div>`;
  return `<div class="join"><div class="row end" style="margin:0 0 6px">${toolBtns()}</div>${wordmark()}
    <h1>สมัครใช้งาน</h1><p class="hint" style="margin:2px 0 0">${esc(c.name)}</p>
    <button type="button" class="join-photo" onclick="$('joinFile').click()"><i>${joinDraft.photo && PHOTOS[joinDraft.photo] ? `<img src="${PHOTOS[joinDraft.photo]}" alt="รูปของคุณ">` : ic('camera', 28, 1.7)}</i>${joinDraft.photo ? 'เปลี่ยนรูป' : 'รูปของคุณ (ไม่บังคับ)'}</button>
    <input type="file" id="joinFile" accept="image/*" hidden onchange="joinPhoto(this)">
    <label class="fl">ชื่อ-นามสกุล <em>*</em><input id="jName" maxlength="80" autocomplete="name" value="${esc(joinDraft.name)}" oninput="joinDraft.name=this.value"></label>
    ${emailField('jEmail', joinDraft.email, 'oninput="joinDraft.email=this.value"')}
    <label class="fl">เบอร์โทร (ไม่บังคับ)<input id="jPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="15" placeholder="เช่น 081-234-5678" value="${esc(joinDraft.phone)}" oninput="joinDraft.phone=this.value"></label>
    <label class="fl">รหัสผ่านที่ใช้เข้าระบบ (อย่างน้อย 8 ตัว) <em>*</em><input id="jPw" type="password" autocomplete="new-password" maxlength="200" oninput="joinDraft.password=this.value"></label>
    <label class="fl">พิมพ์รหัสผ่านอีกครั้ง <em>*</em><input id="jPw2" type="password" autocomplete="new-password" maxlength="200"></label>
    ${c.sites.length > 1 ? `<label class="fl">ทำงานที่ <em>*</em><select id="jSite">${c.sites.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>` : ''}
    <div class="err" id="jErr" role="alert"></div>
    <button class="btn primary block" style="margin-top:18px" onclick="submitJoin()">ส่งคำขอ</button>
    <p class="hint" style="text-align:center;margin-top:12px">Contact Personจะยืนยันว่าคุณเป็นพนักงานจริง ก่อนเข้าใช้งาน</p>
    <div class="row center"><button class="btn link" onclick="leaveJoin()">${ic('user', 16, 2)}กลับไปหน้าเข้าสู่ระบบ</button></div></div>`;
}
async function joinPhoto(input) {
  const f = input.files[0]; input.value = '';
  if (!f) return;
  try { const id = await compressPhoto(f); if (joinDraft.photo) dropPhoto(joinDraft.photo); joinDraft.photo = id; renderAll(); }
  catch { toast('เปิดไฟล์รูปนี้ไม่ได้'); }
}
// ส่งคำขอสมัคร: เซิร์ฟเวอร์เก็บบัญชีไว้แบบปิดจนกว่าContact Personจะยอมรับ
async function submitJoin() {
  const c = joinInfo, name = $('jName').value.trim(), phone = $('jPhone').value.replace(/[\s-]/g, ''), email = normEmail($('jEmail').value), password = $('jPw').value;
  const siteId = c.sites.some(s => s.id === $('jSite')?.value) ? $('jSite').value : c.sites[0]?.id;
  const err = !name ? 'กรุณากรอกชื่อ' : !validEmail(email) ? 'อีเมลไม่ถูกต้อง (เช่น name@company.com)' : phone && !validPhone(phone) ? 'เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)' : pwErr(password, true) || ($('jPw2').value !== password ? 'รหัสผ่านสองช่องไม่ตรงกัน' : '');
  if (err) { $('jErr').textContent = err; return; }
  try {
    await api(`/join/${encodeURIComponent(joinCid)}`, { name, email, phone, password, siteId, photo: joinDraft.photo ? PHOTOS[joinDraft.photo] : undefined });
    if (joinDraft.photo) dropPhoto(joinDraft.photo);
    joinDone = true; renderAll();
  } catch (e) { $('jErr').textContent = e.message; }
}
// เปิดหน้าสมัครของบริษัทนั้น (จากลิงก์ ?join=)
async function pickJoin(cid) {
  joinCid = cid; joinDone = false; joinDraft = { name: '', email: '', phone: '', photo: null, password: '' };
  joinInfo = await api(`/join/${encodeURIComponent(cid)}`).catch(() => null);
  if (!joinInfo) toast('ไม่พบบริษัทนี้ — ตรวจรหัสอีกครั้ง');
  renderAll();
}
function leaveJoin() {
  joinCid = null; joinInfo = null; joinDone = false; joinDraft = { name: '', email: '', phone: '', photo: null, password: '' };
  history.replaceState(null, '', location.pathname);
  renderAll();
}

const pendingJoins = u => canApproveMembers(u, u.customer) ? joinRequests.filter(r => r.customer === u.customer && r.status === 'pending') : [];
const joinRow = r => `<div class="trow jrow"><span class="javatar">${r.photo && PHOTOS[r.photo] ? `<img src="${PHOTOS[r.photo]}" alt="">` : ic('user', 20, 1.8)}</span>
  <div class="tr-m"><b>${esc(r.name)}</b><small>${r.email ? esc(r.email) + ' · ' : ''}${r.phone ? `<a href="tel:${esc(r.phone)}">${esc(r.phone)}</a> · ` : ''}${esc(customers[r.customer].sites.find(s => s.id === r.siteId)?.name || '-')} · ${ago(r.at)}</small></div>
  <button class="btn soft sm" onclick="decideJoin('${r.id}',true)">ยอมรับ</button>${ibtn('x', `ปฏิเสธ ${esc(r.name)}`, `decideJoin('${r.id}',false)`)}</div>`;
// Contact Personกดยอมรับ/ปฏิเสธ: เซิร์ฟเวอร์เปิดหรือลบบัญชีที่รอไว้ แล้วโหลดข้อมูลใหม่
async function decideJoin(id, ok) {
  if (!await call(`/join-requests/${id}`, { ok })) return;
  toast(ok ? 'ยอมรับพนักงานแล้ว — เข้าใช้งานได้ทันที' : 'ปฏิเสธคำขอแล้ว'); renderAll();
}

/* ปุ่มเดียวสำหรับContact Person: ชวน · เพิ่ม · รายชื่อพนักงาน (แตะชื่อเพื่อแก้ไข/ปิดบัญชี) */
const companyStaff = u => Object.values(users).filter(x => x.role === 'customer' && x.customer === u.customer && !x.approver && x.id !== u.id);
function openStaffHub() {
  const u = currentUser; if (!canApproveMembers(u, u.customer)) return;
  const row = (icon, label, fn, sub = '') => `<button class="srow" onclick="${fn}"><i>${ic(icon, 20, 1.8)}</i><span>${label}${sub ? `<small>${sub}</small>` : ''}</span>${ic('right', 16, 2)}</button>`;
  const staff = companyStaff(u);
  openModal(`<div class="mh"><h3>จัดการพนักงาน</h3>${xbtn()}</div>
    <div class="sgroup" style="margin-top:0">${row('team', 'ชวนพนักงานเข้าใช้งาน', 'openInvite()', 'ส่งลิงก์สมัคร — คุณเป็นผู้อนุมัติ')}${row('user', 'เพิ่มพนักงานเอง', 'openStaffForm()', 'สร้างบัญชีทันที ไม่ต้องรอสมัคร')}</div>
    <div class="sgroup"><h4>พนักงานของบริษัท (${staff.length})</h4>${staff.map(x => row('user', esc(x.name) + (x.removed ? ' (ปิดแล้ว)' : ''), `openStaffForm('${x.id}')`, esc(x.email || ''))).join('') || '<p class="hint" style="padding:8px 16px 14px">ยังไม่มีพนักงาน</p>'}</div>`);
}
// Contact Personสร้างบัญชีพนักงานของบริษัทตัวเองทันที — server ล็อกให้เป็นลูกค้าของบริษัทนี้เท่านั้น
function openStaffForm(id) {
  if (!canApproveMembers(currentUser, currentUser.customer)) return;
  const x = id ? users[id] : null;
  openModal(`<div class="mh"><h3>${x ? 'แก้ไขพนักงาน' : 'เพิ่มพนักงาน'}</h3>${xbtn()}</div>
    <label class="fl">ชื่อ-นามสกุล <em>*</em><input id="stName" maxlength="80" value="${esc(x?.name || '')}"></label>
    ${emailField('stEmail', x?.email)}
    <label class="fl">เบอร์โทร <em>*</em><input id="stPhone" type="tel" inputmode="tel" maxlength="15" placeholder="เช่น 081-234-5678" value="${esc(x?.phone || '')}"></label>
    ${pwField('stPw', !x)}
    ${x ? `<label style="display:flex;flex-direction:row;align-items:center;gap:10px;margin-top:12px"><input type="checkbox" id="stOff" style="width:20px;height:20px;padding:0" ${x.removed ? 'checked' : ''}><span>ปิดการใช้งานบัญชีนี้<small style="display:block;color:var(--text-2);margin-top:2px">พนักงานจะเข้าระบบไม่ได้ ประวัติงานยังอยู่</small></span></label>` : ''}
    <div class="err" id="stErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveStaff(${x ? `'${id}'` : ''})">บันทึก</button></div>`);
  focusLater('stName');
}
async function saveStaff(id) {
  const name = $('stName').value.trim(), email = normEmail($('stEmail').value), phone = $('stPhone').value.replace(/[\s-]/g, ''), pw = $('stPw').value;
  const err = !name ? 'กรุณากรอกชื่อ' : !validEmail(email) ? 'อีเมลไม่ถูกต้อง (เช่น name@company.com)' : !validPhone(phone) ? 'เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)' : emailErr(email, id) || pwErr(pw, !id);
  if (err) { $('stErr').textContent = err; return; }
  const me = currentUser, x = id ? users[id] : null;
  const body = { name, email, phone, role: 'customer', customerId: me.customer, siteId: x ? x.siteId || '' : me.siteId || '', approver: false, removed: id ? $('stOff').checked : false, password: pw };
  const commit = async errId => {
    if (!await call(id ? `/users/${id}` : '/users', body, errId)) return;
    closeModal(); toast(id ? 'บันทึกแล้ว' : `เพิ่ม ${name} แล้ว — เข้าสู่ระบบด้วย ${email}`); renderAll();
  };
  if (id && pw) return confirmModal(`ยืนยันตั้งรหัสผ่านใหม่ให้ ${esc(name)}`, [`บัญชี: <b>${esc(email)}</b>`, ...['รหัสผ่านใหม่ใช้ได้ทันที', 'เครื่องที่เจ้าของบัญชีเข้าสู่ระบบไว้จะถูกออกจากระบบ', 'ระบบจะแจ้งเตือนเจ้าของบัญชีและบันทึกประวัติว่าใครเป็นคนตั้ง']], 'ยืนยันและบันทึก', commit);
  return commit('stErr');
}
function openInvite() {
  const url = `${location.origin}${location.pathname}?join=${currentUser.customer}`;
  openModal(`<div class="mh"><h3>ชวนพนักงานเข้าใช้งาน</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 12px">ส่งลิงก์นี้ให้พนักงาน (เช่นทาง LINE) — เมื่อมีคนสมัคร คำขอจะขึ้นที่หน้าหลักของคุณให้กดยอมรับ</p>
    <input id="invUrl" readonly value="${esc(url)}" onfocus="this.select()" aria-label="ลิงก์สมัคร">
    <p class="hint" style="margin:14px 0 6px">รหัสบริษัท — พนักงานที่ไม่ได้ใช้ลิงก์ ใส่รหัสนี้ตอนกด "ลงชื่อเข้าใช้"</p>
    <div class="row"><input readonly value="${esc(currentUser.customer)}" onfocus="this.select()" aria-label="รหัสบริษัท"><button class="btn sm" onclick="copyCode('${esc(currentUser.customer)}')">คัดลอก</button></div>
    <button class="btn primary block" onclick="shareInvite()">${ic(navigator.share ? 'send' : 'doc', 18, 2)}${navigator.share ? 'แชร์ลิงก์' : 'คัดลอกลิงก์'}</button>`);
}
async function copyCode(code) {
  try { await navigator.clipboard.writeText(code); toast('คัดลอกรหัสบริษัทแล้ว'); } catch { toast('กดค้างที่รหัสเพื่อคัดลอก'); }
}
async function shareInvite() {
  const url = $('invUrl').value;
  try {
    if (navigator.share) await navigator.share({ title: 'สมัครใช้งาน Guru IT Service Desk', url });
    else { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว — ส่งให้พนักงานได้เลย'); }
  } catch (e) { if (e.name !== 'AbortError') { $('invUrl').focus(); toast('กดค้างที่ลิงก์ด้านบนเพื่อคัดลอก'); } }
}

/* ---------- รูปโปรไฟล์: รูปจริง หรืออักษรตัวแรกของชื่อ (ข้ามสระหน้า เ แ โ ใ ไ) ---------- */
const initialOf = name => [...String(name).trim()].find(c => !'เแโใไ'.includes(c)) || '?';
const avatarHtml = (u, s = 40) => u?.photo && PHOTOS[u.photo]
  ? `<img class="av" src="${PHOTOS[u.photo]}" alt="" width="${s}" height="${s}" style="width:${s}px;height:${s}px">`
  : `<span class="av" aria-hidden="true" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .42)}px">${esc(initialOf(u?.name || '?'))}</span>`;

/* ---------- การแจ้งเตือน: กระดิ่งในแอป + เด้งเตือนของเครื่อง + เสียง ---------- */
// shortcut: แจ้งเตือนเก็บในเบราว์เซอร์นี้ และเด้งเมื่อผู้รับเปิดแอป — ส่งถึงมือถือ/คอมที่ปิดแอปอยู่ต้องมี server + Web Push
const myNotifs = () => currentUser ? notifs.filter(n => n.to === currentUser.id).sort((a, b) => b.at - a.at) : [];
const dispatchers = () => Object.values(users).filter(u => isManager(u) && !u.removed).map(u => u.id);
// การแจ้งเตือนสร้างที่ server แล้ว (ดู backend/server.js) หน้าเว็บแค่โหลดและแสดง
function notify(..._args: any[]) {}
let audioCtx = null;
function chime(notes = [880, 1320]) {   // ค่าเริ่มต้นคือเสียงงาน
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + i * .18;
      o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.25, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .35);
      o.start(t0); o.stop(t0 + .4);
    });
  } catch { /* เบราว์เซอร์ไม่รองรับเสียง */ }
}
/* แสดงแจ้งเตือนที่ยังไม่เคยเด้งของผู้ใช้ปัจจุบัน: เสียง + แจ้งเตือนของเครื่อง (ถ้าอนุญาต) ไม่งั้นแถบข้อความ */
// เก็บ id ไว้ที่นี่ ไม่ใช่ที่ตัวข้อมูล: loadState สร้างรายการใหม่ทุกครั้ง ถ้าเก็บที่ตัวข้อมูลจะเด้งซ้ำทุกรอบ
const shownIds = new Set();
/* ป้ายแจ้งเตือนเด้งบนหัวจอ (คอมและมือถือ ทุกบทบาท): แตะเพื่อเปิด · ปิดเองใน 8 วินาที (แชท 12) · ซ้อนได้สูงสุด 3 ป้าย */
function showBanner(n) {
  let box = $('banners');
  if (!box) { box = document.createElement('div'); box.id = 'banners'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const chat = isChat(n), el = document.createElement('div');
  el.className = 'banner' + (chat ? ' chat' : '');
  el.innerHTML = `<i class="bn-ic">${ic(chat ? 'chat' : 'bell', 20, 2)}</i><div class="bn-m"><b>${esc(n.title)}</b><span>${esc(n.body)}</span></div><button class="bn-x" aria-label="ปิด">${ic('x', 16, 2.4)}</button>`;
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.addEventListener('click', e => { if ((e.target as HTMLElement).closest('.bn-x')) return kill(); kill(); openNotif(n.id); });
  box.prepend(el);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(kill, chat ? 12000 : 8000);
}
function deliverNotifs() {
  const all = myNotifs().filter(n => !n.read && !shownIds.has(n.id));
  all.forEach(n => shownIds.add(n.id));
  // เด้งเฉพาะแจ้งเตือนใหม่ (10 นาทีล่าสุด) — ของเก่าที่ยังไม่อ่านอยู่ในกระดิ่งแล้ว ไม่ต้องเด้งทับหน้าจอทุกครั้งที่เปิดเว็บ
  const fresh = all.filter(n => !n.at || Date.now() - +new Date(n.at) < 600000);
  if (!fresh.length) return;
  const chat = isChat(fresh[0]);
  chime(chat ? [1760] : [880, 1320]);   // แชท = เสียงติ้งโน้ตเดียว
  if (chat) navigator.vibrate?.([120, 80, 120]);   // มือถือ: สั่นสองครั้งให้รู้ว่าเป็นแชท
  // เปิดหน้าอยู่และอยู่หน้าต่างนี้: แสดงแบบบับเบิลในจอ · ไม่ได้อยู่หน้าต่างนี้: แจ้งเตือนของเครื่อง (ถ้าอนุญาต) — แชทค้างจนกว่าจะกด
  let shown = false;
  if (!pushActive && (document.hidden || !document.hasFocus()) && 'Notification' in window && Notification.permission === 'granted') {
    try { fresh.slice(0, 3).forEach(n => { const x = new Notification(n.title, { body: n.body, icon: 'img/icon-192.png', tag: n.id, requireInteraction: true }); x.onclick = () => { window.focus(); openNotif(n.id); }; }); shown = true; }
    catch { /* มือถือบางรุ่นเด้งได้เฉพาะผ่าน service worker */ }
  }
  if (!shown) fresh.slice(0, 3).forEach(showBanner);   // ป้ายเด้งบนหัวจอ แตะแล้วเปิดงาน/แชทนั้นทันที   // แชท: แถบแดงด้านบนจอ   // แตะบับเบิลแล้วเปิดงานแชททันที
}
/* ---------- แจ้งเตือนเข้าเครื่อง (Web Push): มือถือ/คอมได้รับแจ้งเตือนแม้ไม่ได้เปิดเว็บ ----------
   ผู้ใช้อนุญาตเป็นรายเครื่อง: ขอสิทธิ์ → สมัครรับผ่าน service worker (sw.js) → ส่งข้อมูลสมัครให้ server เก็บ (ตาราง push_subscriptions)
   server ส่งแจ้งเตือนทุกครั้งที่สร้างแจ้งเตือนในระบบ (งานใหม่ มอบหมาย แชท ฯลฯ) · iPhone/iPad: ใช้ได้เฉพาะเมื่อเพิ่มเว็บลงหน้าจอโฮมแล้วเปิดจากไอคอนนั้น (iOS 16.4 ขึ้นไป) */
const pushCapable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
let pushActive = false, pushOff = false, pushDenied = false;   // pushOff: เครื่องนี้รองรับแต่ยังไม่ได้เปิด — แสดงแถบชวนเปิดที่หัวหน้าจอจนกว่าจะเปิด   // เครื่องนี้สมัครรับแจ้งเตือนอยู่ (ถ้าใช่ ไม่ต้องเด้งซ้ำจากหน้าเว็บ — ดู deliverNotifs)
const b64ToU8 = (s: string) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const pushReg = () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
const subJson = (s: PushSubscription) => { const j: any = s.toJSON(); return { endpoint: j.endpoint, keys: j.keys }; };
/* 'unsupported' (เบราว์เซอร์/iOS ที่ยังไม่ได้เพิ่มลงหน้าจอโฮม) · 'denied' · 'off' (ยังไม่เปิด) · 'on' */
async function pushStatus(): Promise<'unsupported' | 'denied' | 'off' | 'on'> {
  if (!pushCapable()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const s = await (await pushReg()).pushManager.getSubscription(); return s && Notification.permission === 'granted' ? 'on' : 'off'; } catch { return 'off'; }
}
async function enablePush() {
  if (!pushCapable()) return toast('เบราว์เซอร์นี้ยังไม่รองรับแจ้งเตือนเข้าเครื่อง');
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('ยังไม่ได้อนุญาตการแจ้งเตือน — เปิดได้ในการตั้งค่าของเบราว์เซอร์'); return renderPushBox(); }
    const reg = await pushReg(), { publicKey } = await api('/push/key');
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(publicKey) });
    await api('/push/subscribe', subJson(sub));
    pushActive = true; pushOff = false; toast('เปิดแจ้งเตือนเข้าเครื่องนี้แล้ว');
  } catch (e) { toast(e.message?.includes('migration') ? e.message : `เปิดแจ้งเตือนไม่ได้: ${e.message || e.name}`); }
  renderPushBox(); if (!$('modal').classList.contains('open')) renderAll();
}
async function disablePush() {
  try { const s = await (await pushReg()).pushManager.getSubscription(); if (s) { await api('/push/unsubscribe', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } pushActive = false; pushOff = true; toast('ปิดแจ้งเตือนเข้าเครื่องนี้แล้ว'); } catch (e) { toast(e.message); }
  renderPushBox();
}
/* แจ้งเตือนส่งถึงเครื่องแล้ว แต่ไม่ขึ้นบนหน้าจอล็อก/ไม่มีเสียง = ตั้งค่าของเครื่อง (เว็บบังคับไม่ได้) — บอกวิธีตั้งทีละระบบ */
function pushHelp() {
  const ios = isIOS(), android = /Android/.test(navigator.userAgent);
  const steps = ios ? ['ต้องเพิ่มเว็บลงหน้าจอโฮมก่อน (ปุ่มแชร์ → เพิ่มลงหน้าจอโฮม) แล้วเปิดจากไอคอนนั้น กดเปิดแจ้งเตือนอีกครั้ง', 'ตั้งค่า → การแจ้งเตือน → Guru IT Service Desk → เปิด "อนุญาตการแจ้งเตือน", "หน้าจอล็อก", "แบนเนอร์" และ "เสียง"', 'ปิดโหมดห้ามรบกวน/โฟกัสที่ซ่อนแจ้งเตือน']
    : android ? ['ตั้งค่า → แอป → Chrome (หรือ Guru IT ถ้าติดตั้งเป็นแอป) → การแจ้งเตือน → เปิดทั้งหมด และเลือกหมวด "เว็บไซต์/Sites" ให้เป็น "เสียงและแสดงเป็นป๊อปอัป" (ความสำคัญสูง)', 'การแจ้งเตือนบนหน้าจอล็อก → เลือก "แสดงเนื้อหาทั้งหมด"', 'แบตเตอรี่ → Chrome → เลือก "ไม่จำกัด" (ไม่งั้นมือถือหลับแล้วแจ้งเตือนช้าหรือไม่มา)', 'ปิดโหมดห้ามรบกวน และเปิดเสียงแจ้งเตือนของมือถือ']
    : ['Windows ไม่แสดงแจ้งเตือนของเบราว์เซอร์บนหน้าจอล็อก — จะขึ้นที่มุมจอและศูนย์แจ้งเตือนเมื่อปลดล็อกแล้ว', 'ตั้งค่า Windows → ระบบ → การแจ้งเตือน → เปิดการแจ้งเตือน และปิด "ช่วยโฟกัส/ห้ามรบกวน" · เปิดเสียงแจ้งเตือนของ Edge/Chrome', 'เบราว์เซอร์ต้องเปิดอยู่ (ปิดแค่แท็บได้) ถ้าปิดทั้งโปรแกรมจะไม่เด้ง'];
  openModal(`<div class="mh"><h3>${ic('bell', 20, 2)} แจ้งเตือนไม่ขึ้นหน้าจอล็อก/ไม่มีเสียง</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ระบบส่งแจ้งเตือนถึงเครื่องแล้ว แต่การแสดงบนหน้าจอล็อกและเสียงขึ้นกับการตั้งค่าของเครื่อง ลองตามนี้ แล้วกด "ทดสอบ" อีกครั้ง</p>
    <ol class="helplist">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div class="row end"><button class="btn primary" onclick="closeModal();testPush()">ส่งทดสอบเลย</button></div>`);
}
async function testPush() {
  try { const r = await api('/push/test', {}); toast(r.sent ? 'ส่งแล้ว — รอสักครู่ จะมีแจ้งเตือนเด้งที่เครื่องนี้' : 'ส่งไม่ได้ — ยังไม่มีเครื่องที่สมัครไว้ หรือบริการแจ้งเตือนไม่ตอบ ลองปิดแล้วเปิดใหม่'); } catch (e) { toast(e.message); }
}
async function renderPushBox() {
  const box = $('pushBox'); if (!box) return;
  const st = await pushStatus();
  box.innerHTML = st === 'on'
    ? `<div class="pushline"><span>${ic('bell', 15, 2)} แจ้งเตือนเข้าเครื่องนี้: เปิดอยู่</span><span class="sp"></span><button class="btn link sm" onclick="testPush()">ทดสอบ</button><button class="btn link sm" onclick="pushHelp()">ไม่ขึ้น/ไม่มีเสียง?</button><button class="btn link sm" onclick="disablePush()">ปิด</button></div>`
    : st === 'off' ? `<div class="pushline"><span>${ic('bell', 15, 2)} แจ้งเตือนเข้าเครื่องนี้: ปิดอยู่</span><span class="sp"></span><button class="btn link sm" onclick="enablePush()">เปิดแจ้งเตือน</button></div>`
    : st === 'denied' ? `<p class="hint">เครื่องนี้บล็อกการแจ้งเตือนของเว็บนี้ไว้ — เปิดได้ที่การตั้งค่าเบราว์เซอร์ (ไอคอนกุญแจ/ตั้งค่าไซต์ข้างช่องที่อยู่) แล้วเลือก "อนุญาต" จากนั้นกลับมากดเปิดใหม่</p>`
    : isIOS() && !isStandalone() ? `<p class="hint">iPhone/iPad: ต้องเพิ่มเว็บนี้ลงหน้าจอโฮมก่อน (ปุ่มแชร์ → เพิ่มลงหน้าจอโฮม) แล้วเปิดจากไอคอนนั้น จึงจะเปิดแจ้งเตือนเข้าเครื่องได้ (iOS 16.4 ขึ้นไป)</p>`
    : `<p class="hint">เบราว์เซอร์นี้ยังไม่รองรับแจ้งเตือนเข้าเครื่อง — ใช้ Chrome / Edge / Firefox / Safari เวอร์ชันล่าสุด</p>`;
}
/* ซิงก์สถานะตอนเข้าใช้งาน: เครื่องที่เคยอนุญาตแล้ว ผูกกับผู้ใช้ที่ล็อกอินอยู่ตอนนี้ (เครื่องเดียวใช้หลายบัญชีได้ เจ้าของล่าสุดได้รับแจ้งเตือน) */
async function syncPush() {
  const needInstall = isIOS() && !isStandalone();
  pushDenied = !!currentUser && pushCapable() && Notification.permission === 'denied';   // ถูกบล็อกไว้ (เผลอกดไม่อนุญาต): ชวนไปดูวิธีเปิด
  if (!currentUser || !pushCapable() || Notification.permission !== 'granted') { pushActive = false; pushOff = !!currentUser && (needInstall || (pushCapable() && Notification.permission !== 'denied')); if (pushOff || pushDenied) renderAll(); return; }
  try { const s = await (await pushReg()).pushManager.getSubscription(); if (s) { await api('/push/subscribe', subJson(s)); pushActive = true; } else pushActive = false; } catch { pushActive = false; }
  pushOff = !pushActive;
}
/* แชทส่วนตัวระหว่างทีมงาน (หัวหน้าทีม/ผู้ดูแล/ช่าง): ปุ่มแชทที่หัวหน้าจอ → รายชื่อ → ห้องคุย · ข้อความใหม่เด้งแจ้งเตือนเข้าเครื่องเหมือนแจ้งเตือนอื่น */
let dmPeer = '';
const dmOpen = () => !!dmPeer && $('modal').classList.contains('open') && !!$('dmThread');
const dmTime = (d: Date) => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', hour12: false });
const dmDay = (d: Date) => { const t = new Date(), y = new Date(t.getTime() - 86400000), k = x => x.toLocaleDateString('sv');
  return k(d) === k(t) ? 'วันนี้' : k(d) === k(y) ? 'เมื่อวาน' : d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
async function openDm(peer = '') {
  if (!isStaff(currentUser)) return;
  dmPeer = peer;
  if (peer) return renderDmThread();
  let d;
  try { d = await api('/dm'); } catch (e) { toast(e.message); return; }
  const last = Object.fromEntries(d.peers.map(p => [p.id, p]));
  const people = Object.values(users).filter(x => x.role !== 'customer' && !x.removed && x.id !== currentUser.id)
    .sort((a, b) => (last[b.id] ? new Date(last[b.id].at).getTime() : 0) - (last[a.id] ? new Date(last[a.id].at).getTime() : 0) || a.name.localeCompare(b.name));
  // รายชื่อแบบไลน์: รูปกลม · ชื่อ · ข้อความล่าสุด · เวลา · ตัวเลขสีเขียวถ้ายังไม่อ่าน
  const item = x => { const p = last[x.id];
    return `<button class="dm-li" onclick="openDm('${x.id}')">${avatarHtml(x, 46)}<div class="dm-li-m"><b>${esc(x.name)}</b><small>${p ? `${p.mine ? 'คุณ: ' : ''}${esc(dmPrev(p.text).replace(/\s+/g, ' ').slice(0, 44))}` : (ROLE_LABEL[x.role] || '')}</small></div>
      <div class="dm-li-r">${p ? `<time>${new Date(p.at).toLocaleDateString('sv') === new Date().toLocaleDateString('sv') ? dmTime(new Date(p.at)) : dmDay(new Date(p.at))}</time>` : ''}${p?.unread ? `<i class="dm-badge">${p.unread}</i>` : ''}</div></button>`; };
  openModal(`<div class="dm-full"><div class="dm-head"><h3>${ic('chat', 22, 2)} แชท</h3><span class="sp"></span><button class="dm-x" onclick="closeModal()" aria-label="ปิด">${ic('x', 22, 2.2)}</button></div>
    <div class="dm-list">${people.map(item).join('') || empty('ยังไม่มีทีมงานคนอื่น', 'team')}</div></div>`);
}
let dmDraft = '';
async function renderDmThread(keepDraft = false) {
  let d;
  try { d = await api(`/dm/${encodeURIComponent(dmPeer)}`); } catch (e) { toast(e.message); return; }
  const x = users[dmPeer];
  const box = $('dmMsgs'), atEnd = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  // บับเบิลแบบไลน์: ของเรา = เขียว ชิดขวา · ของอีกฝ่าย = ขาว ชิดซ้าย + รูปกลม · เวลาอยู่ข้างบับเบิล · คั่นวันด้วยป้ายกลาง · "อ่านแล้ว" ใต้ข้อความของเราที่อีกฝ่ายเปิดอ่านแล้ว
  let day = '', prev = null;
  const msgs = d.messages.map((m, i) => {
    const at = new Date(m.at), dk = at.toLocaleDateString('sv'), sep = dk !== day ? `<div class="dm-day"><span>${dmDay(at)}</span></div>` : ''; day = dk;
    const first = !prev || prev.mine !== m.mine || dk !== new Date(prev.at).toLocaleDateString('sv'); prev = m;
    const lastMine = m.mine && m.read && !d.messages.slice(i + 1).some(n => n.mine && n.read);
    return sep + `<div class="dm-row ${m.mine ? 'me' : ''}">${!m.mine ? (first ? avatarHtml(x, 34) : '<span class="dm-sp"></span>') : ''}<div class="dm-b${DM_MEDIA.test(m.text) ? ' media' : ''}">${dmBody(m.text)}</div><div class="dm-t">${lastMine ? 'อ่านแล้ว<br>' : ''}${dmTime(at)}${m.mine ? `<br><button type="button" class="dm-un" onclick="dmUnsend('${m.id}')">ยกเลิกส่ง</button>` : ''}</div></div>`; }).join('')
    || `<div class="dm-empty">${avatarHtml(x, 64)}<b>${esc(x?.name || '')}</b><small>ยังไม่มีข้อความ — พิมพ์ข้อความแรกได้เลย</small></div>`;
  if (keepDraft && $('dmThread')) { $('dmMsgs').innerHTML = msgs; if (atEnd) $('dmMsgs').scrollTop = $('dmMsgs').scrollHeight; return; }
  openModal(`<div class="dm-wrap dm-full" id="dmThread"><div class="dm-head"><button class="dm-x" onclick="openDm()" aria-label="กลับไปรายชื่อแชท">${ic('back', 22, 2.2)}</button>${avatarHtml(x, 38)}<div class="dm-hm"><b>${esc(x?.name || '')}</b><small>${ROLE_LABEL[x?.role] || ''}${x?.team && teams[x.team] ? ' · ' + teams[x.team] : ''}</small></div><button class="dm-x" onclick="closeModal()" aria-label="ปิดแชท">${ic('x', 22, 2.2)}</button></div>
    <div class="dm-msgs" id="dmMsgs">${msgs}</div>
    <div class="dm-err" id="dmErr" role="alert"></div>
    <div class="dm-bar" id="dmBar"><input type="file" id="dmFile" accept="image/*" hidden onchange="dmPickImage(this)">
    <button class="dm-tool" onclick="$('dmFile').click()" aria-label="ส่งรูปภาพ" title="ส่งรูปภาพ">${ic('camera', 24, 1.9)}</button><input type="file" id="dmDoc" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" hidden onchange="dmPickFile(this)"><button class="dm-tool" onclick="$('dmDoc').click()" aria-label="ส่งไฟล์" title="ส่งไฟล์ (PDF, Word, Excel, ZIP ไม่เกิน 2.5 MB)">${ic('link', 24, 1.9)}</button>${ocrBtn('dmText', 'dm-tool')}
    <textarea id="dmText" rows="1" placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,110)+'px'" enterkeyhint="send" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();sendDm()}">${esc(dmDraft)}</textarea>
    <button class="dm-tool" onclick="dmRecStart()" aria-label="ส่งข้อความเสียง" title="ส่งข้อความเสียง">${ic('mic', 24, 1.9)}</button>
    <button class="dm-send" onclick="sendDm()" aria-label="ส่ง">${ic('send', 20, 2)}</button></div>
    <div class="dm-recbar" id="dmRecBar" hidden><span class="dm-recdot"></span><b id="dmRecT">0:00</b><small>กำลังอัดเสียง…</small><span class="sp"></span><button class="btn" onclick="dmRecStop(true)">ยกเลิก</button><button class="dm-send" onclick="dmRecStop(false)" aria-label="ส่งเสียง">${ic('send', 20, 2)}</button></div></div>`);
  $('dmMsgs').scrollTop = $('dmMsgs').scrollHeight;
  loadState().then(() => { if (!dmOpen()) renderAll(); }, () => {});
}
async function dmUnsend(id: string) {
  if (!confirm('ยกเลิกการส่งข้อความนี้? อีกฝ่ายจะไม่เห็นข้อความนี้อีก')) return;
  try { await api('/dm/unsend', { id }); await renderDmThread(true); } catch (e) { toast(e.message); }
}
/* ข้อความรูป/เสียงในแชทส่วนตัว: ข้อความเก็บเป็นตัวอ้างอิง [[img:รหัส]] / [[aud:รหัส]] */
const DM_MEDIA = /^\[\[(img|aud):(dm:[ma]:[0-9a-f]{12})\]\]$/;
const DM_FILE = /^\[\[file:(dm:f:[0-9a-f]{12}):([^\[\]\n]{1,80})\]\]$/;
const dmPrev = (t: string) => { const f = DM_FILE.exec(t); if (f) return '📎 ' + f[2]; const m = DM_MEDIA.exec(t); return m ? (m[1] === 'img' ? '📷 รูปภาพ' : '🎤 ข้อความเสียง') : t; };
function dmBody(text: string) {
  const f = DM_FILE.exec(text);
  if (f) return `<a class="dm-file" href="/api/photos/${encodeURIComponent(f[1])}?name=${encodeURIComponent(f[2])}" download>${ic('doc', 22, 1.8)}<span>${esc(f[2])}</span></a>`;
  const m = DM_MEDIA.exec(text);
  if (!m) return esc(text).replace(/\n/g, '<br>');
  const url = `/api/photos/${encodeURIComponent(m[2])}`;
  return m[1] === 'img' ? `<img class="dm-img" src="${url}" alt="รูปภาพ" loading="lazy" onclick="dmZoom(this.src)">` : `<audio class="dm-aud" controls preload="metadata" src="${url}"></audio>`;
}
function dmZoom(src: string) { $('lbImg').src = src; $('lightbox').classList.add('open'); syncHistory(); lbOcrBtn(); }
async function dmSendMedia(body: Record<string, any>) {
  try { await api('/dm', { to: dmPeer, ...body }); $('dmErr').textContent = ''; }
  catch (e) { $('dmErr').textContent = e.message === 'invalid_audio' ? 'ไฟล์เสียงนี้ส่งไม่ได้' : e.message === 'invalid_image' ? 'ไฟล์รูปนี้ส่งไม่ได้' : e.message === 'invalid_file' ? 'ไฟล์นี้ส่งไม่ได้ (ชนิดไม่รองรับหรือใหญ่เกินไป)' : e.message; return; }
  await renderDmThread(true);
}
async function dmPickImage(input: HTMLInputElement) {
  const f = input.files?.[0]; input.value = '';
  if (!f) return;
  let id = '';
  try { id = await compressPhoto(f, 1280, 0.72); } catch { $('dmErr').textContent = 'เปิดไฟล์รูปนี้ไม่ได้'; return; }
  const data = PHOTOS[id]; delete PHOTOS[id];
  $('dmErr').textContent = 'กำลังส่งรูป…';
  await dmSendMedia({ image: data });
}
async function dmPickFile(input: HTMLInputElement) {
  const f = input.files?.[0]; input.value = '';
  if (!f) return;
  if (f.size > 2_500_000) { $('dmErr').textContent = 'ไฟล์ใหญ่เกิน 2.5 MB'; return; }
  const data: string = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ok(''); r.readAsDataURL(f); });
  const type = f.type || ({ pdf: 'application/pdf', csv: 'text/csv', txt: 'text/plain', zip: 'application/zip', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })[f.name.split('.').pop()?.toLowerCase() || ''] || '';
  if (!data || !type) { $('dmErr').textContent = 'ส่งไฟล์ชนิดนี้ไม่ได้ (รับ PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP)'; return; }
  $('dmErr').textContent = 'กำลังส่งไฟล์…';
  await dmSendMedia({ file: data.replace(/^data:[^;,]*/, 'data:' + type), name: f.name });
}
let dmRec: any = null;
const dmClock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
async function dmRecStart() {
  if (dmRec) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { $('dmErr').textContent = 'เบราว์เซอร์นี้อัดเสียงไม่ได้'; return; }
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { $('dmErr').textContent = voiceErr((e as any)?.name); return; }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined), chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const st = { rec, t0: Date.now(), cancel: false, timer: 0 as any };
  st.timer = setInterval(() => {
    const el = $('dmRecT');
    if (!el) { dmRecStop(true); return; }   // ปิดหน้าแชทระหว่างอัด = ยกเลิก
    const ms = Date.now() - st.t0; el.textContent = dmClock(ms);
    if (ms >= 120000) dmRecStop(false);       // ยาวสุด 2 นาที
  }, 250);
  rec.onstop = async () => {
    clearInterval(st.timer); stream.getTracks().forEach(t => t.stop());
    const ms = Date.now() - st.t0; dmRec = null;
    if ($('dmBar')) { $('dmBar').hidden = false; $('dmRecBar').hidden = true; }
    if (st.cancel || ms < 700 || !chunks.length) return;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
    const data: string = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(blob); });
    $('dmErr') && ($('dmErr').textContent = 'กำลังส่งเสียง…');
    await dmSendMedia({ audio: data });   // dataURL ที่ได้จาก FileReader อยู่ในรูปแบบ data:audio/…;base64,… ที่เซิร์ฟเวอร์รับได้อยู่แล้ว
  };
  dmRec = st; rec.start();
  $('dmBar').hidden = true; $('dmRecBar').hidden = false; $('dmRecT').textContent = '0:00';
}
function dmRecStop(cancel: boolean) { if (!dmRec) return; dmRec.cancel = cancel; try { dmRec.rec.state !== 'inactive' && dmRec.rec.stop(); } catch { /* หยุดไปแล้ว */ } }
async function sendDm() {
  const el = $('dmText'), text = el.value.trim();
  if (!text) return;
  el.disabled = true;
  try { await api('/dm', { to: dmPeer, text }); } catch (e) { el.disabled = false; $('dmErr').textContent = e.message; return; }
  el.disabled = false; el.value = ''; el.style.height = 'auto'; dmDraft = ''; $('dmErr').textContent = '';
  await renderDmThread(true); el.focus();
}
function dmRefresh() {
  if (dmOpen()) { dmDraft = $('dmText')?.value || ''; renderDmThread(true); }
}
/* เข้าใช้ครั้งแรกบนเครื่องนี้: ชวนเปิดแจ้งเตือนเข้าเครื่อง (เด้งแม้ปิดหน้าจอ/ปิดเว็บ) — ถามครั้งเดียวต่อเครื่อง กด "ไว้ทีหลัง" แล้วไม่ถามซ้ำ (เปิดเองได้ที่ตั้งค่า) */
const pushBanTap = () => (isIOS() && !isStandalone() ? offerPush(true) : enablePush());
async function offerPush(force = false) {
  try {
    const asked = +(localStorage.getItem('pushAsked') || 0);   // เวลาที่กด "ไว้ทีหลัง" — ถามใหม่ได้หลังผ่านไป 1 วัน (ช่างมักเผลอกดข้าม)
    if (!currentUser || (!force && asked && Date.now() - asked < 86400000) || $('modal').classList.contains('open')) return;
    const needInstall = isIOS() && !isStandalone();   // iPhone/iPad เปิดแจ้งเตือนได้เฉพาะเว็บที่เพิ่มลงหน้าจอโฮม
    if (!needInstall && (!pushCapable() || (await pushStatus()) !== 'off')) return;
    openModal(`<div class="mh"><h3>${ic('bell', 20, 2)} เปิดแจ้งเตือนเข้าเครื่อง</h3>${xbtn()}</div>
      <p class="hint" style="margin:0 0 12px">งานใหม่ มอบหมาย และแชท จะเด้งที่เครื่องนี้ทันที <b>แม้ปิดหน้าจอหรือปิดเว็บอยู่</b> (ทั้งมือถือและคอมพิวเตอร์)${needInstall ? '<br><br>iPhone/iPad: กดปุ่มแชร์ → <b>เพิ่มลงหน้าจอโฮม</b> แล้วเปิดจากไอคอนนั้น จึงจะเปิดแจ้งเตือนได้' : ''}</p>
      <div class="row end"><button class="btn" onclick="localStorage.setItem('pushAsked',Date.now());closeModal()">ไว้ทีหลัง</button>${needInstall ? '' : `<button class="btn primary" onclick="closeModal();enablePush()">${ic('bell', 16, 2)}เปิดแจ้งเตือน</button>`}</div>`);
  } catch {}
}
/* แตะแจ้งเตือน → เปิดงานนั้น: เปิดหน้าใหม่ด้วย ?open=รหัสงาน หรือหน้าที่เปิดอยู่ได้รับข้อความจาก service worker */
function openFromUrl(url: string) {
  const dmWith = new URL(url, location.href).searchParams.get('dm');
  if (dmWith && currentUser && isStaff(currentUser)) { closeModal(); openDm(dmWith); return; }
  const id = new URL(url, location.href).searchParams.get('open');
  if (id && currentUser && tickets.some(t => t.id === id)) { closeModal(); openTicket(id); }
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'open') loadState().then(() => { renderAll(); openFromUrl(e.data.url); }, () => openFromUrl(e.data.url)); });
async function enableSystemNotifs() {
  if (!('Notification' in window)) return toast('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน');
  const p = await Notification.requestPermission();
  toast(p === 'granted' ? 'เปิดการแจ้งเตือนบนเครื่องนี้แล้ว' : 'ยังไม่ได้อนุญาตการแจ้งเตือน — เปิดได้ในการตั้งค่าเบราว์เซอร์');
  if ($('modal').classList.contains('open')) openNotifs(); else renderAll();
}
// แจ้งเตือนแชทขึ้นต้นด้วย "ข้อความใหม่" (ตั้งที่ backend/server.js ตอนส่งความเห็น)
const isChat = n => n.title.startsWith('ข้อความใหม่');
function openNotifs() {
  const list = myNotifs(), perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const row = n => `<button class="trow notif-r ${n.read ? '' : 'unread'}" onclick="openNotif('${n.id}')"><span class="sdot ${n.read ? '' : 'd-new'}" aria-hidden="true"></span>
      <div class="tr-m"><b>${esc(n.title)}</b><small>${esc(n.body)} · ${ago(n.at)}</small></div>${ic('right', 16, 2)}</button>`;
  const chat = list.filter(isChat), jobs = list.filter(n => !isChat(n)), cur = (notifTab === 'job' ? jobs : chat).sort((a, b) => a.read - b.read);   // ยังไม่อ่านขึ้นก่อน (เรียงตามเวลาในแต่ละกลุ่ม)
  const unread = arr => arr.filter(n => !n.read).length || null;
  openModal(`<div class="mh notif-pop"><h3>การแจ้งเตือน</h3>${xbtn()}</div>
    <div class="tbar">${textTabs([['chat', 'แชท', unread(chat)], ['job', 'งาน', unread(jobs)]], notifTab === 'job' ? 'job' : 'chat', 'setNotifTab')}</div>
    ${cur.length ? `<div class="list dense">${cur.map(row).join('')}</div>` : empty(notifTab === 'job' ? 'ยังไม่มีแจ้งเตือนงาน' : 'ยังไม่มีแจ้งเตือนแชท', 'bell')}
    ${cur.some(n => !n.read) ? `<div class="row end"><button class="btn link" onclick="markTabRead()">อ่านแล้วในแท็บนี้</button></div>` : ''}`);
}
/* ตั้งค่าแจ้งเตือนเข้าเครื่อง (เปิด/ปิด/ทดสอบ/วิธีแก้ไม่ขึ้น) — อยู่ในหน้า "ฉัน" ไม่ปนกับรายการแจ้งเตือน */
function openPushSettings() {
  openModal(`<div class="mh"><h3>${ic('bell', 20, 2)} ตั้งค่าการแจ้งเตือน</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">เด้งเตือนงานและข้อความบนเครื่องนี้ แม้ปิดหน้าเว็บอยู่ (ต้องเปิดแยกในแต่ละเครื่อง)</p>
    <div id="pushBox"></div>`);
  renderPushBox();
}
let notifTab = 'chat';   // แท็บในหน้าการแจ้งเตือน: แชท · งาน
function setNotifTab(k) { notifTab = k; openNotifs(); }
function openNotif(id) {
  const n = notifs.find(x => x.id === id && x.to === currentUser?.id); if (!n) return;
  n.read = true; api('/notifications/read', { id }).catch(() => {}); closeModal();
  if (n.go === 'linecases') { closeModal(); lineView = 'new'; goTab('line'); return; } if (n.go?.startsWith('pay:')) { closeModal(); openPayReport(n.go.slice(4)); return; } if (n.go?.startsWith('pj:')) { closeModal(); openProject(n.go.slice(3)); return; } if (n.go?.startsWith('dev:')) { closeModal(); openDevicesOf(n.go.slice(4)); return; } if (n.go?.startsWith('dm:')) { closeModal(); openDm(n.go.slice(3)); } else if (n.go) goTab(n.go); else renderAll();
  if (n.ticketId) openTicket(n.ticketId);
}
// อ่านเฉพาะแท็บที่เปิดอยู่ (แชทหรืองาน) — ทีละรายการ เพราะ server อ่านได้ทีละ id หรือทั้งหมด
function markTabRead() {
  const want = notifTab !== 'job', unread = myNotifs().filter(n => !n.read && isChat(n) === want);
  Promise.all(unread.map(n => api('/notifications/read', { id: n.id }))).then(loadState).then(() => { renderAll(); openNotifs(); }, () => {});
}

/* ---------- เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน (ตรวจที่ server) ---------- */
/* หน้าลูกค้า / หน้าเจ้าหน้าที่ ต่างกันแค่ข้อความ — ทุกบัญชีเข้าได้จากทั้งสองหน้า */
let login = { id: '', staff: false };
function setLoginMode(staff) { login = { id: $('lgId')?.value || '', staff }; renderAll(); focusLater('lgId'); }
function renderLogin() {
  return `<div class="join lg"><div class="lg-card">
    <div class="lg-top">${wordmark()}<span class="sp"></span>${toolBtns()}</div>
    <h1>เข้าสู่ระบบ</h1><p class="lg-sub">Guru IT Service Desk</p>
    <label class="fl">อีเมล<input id="lgId" type="email" inputmode="email" autocomplete="username" maxlength="100" placeholder="name@company.com" value="${esc(login.id)}" onkeydown="if(event.key==='Enter')$('lgPw').focus()"></label>
    <div class="fl lg-pw"><div class="lg-pwrow"><label for="lgPw">รหัสผ่าน</label><button type="button" class="lg-forgot" onclick="openForgot()">ลืมรหัสผ่าน?</button></div>
      <div class="lg-pwbox"><input id="lgPw" type="password" autocomplete="current-password" maxlength="200" onkeydown="if(event.key==='Enter')doLogin()"><button type="button" class="lg-eye" id="lgEye" onclick="togglePw()" aria-label="แสดงรหัสผ่าน" aria-pressed="false">${ic('eye', 18, 2)}</button></div></div>
    <div class="err" id="lgErr" role="alert"></div>
    <button class="btn primary block lg-go" id="lgBtn" onclick="doLogin()">เข้าสู่ระบบ</button>
  </div>
  <div class="foot-brand lg-foot">${footLogo}</div></div>`;
}
function togglePw() {
  const i = $('lgPw') as HTMLInputElement, b = $('lgEye'), show = i.type === 'password';
  i.type = show ? 'text' : 'password'; b.innerHTML = ic(show ? 'eyeoff' : 'eye', 18, 2);
  b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'); i.focus();
}
/* ลืมรหัสผ่าน: (1) ส่งลิงก์รีเซ็ตทางอีเมล — ตอบเหมือนกันเสมอ ไม่บอกว่ามีอีเมลนี้หรือไม่ (2) ติดต่อผู้ดูแลระบบ */
const SUPPORT = { email: 'support@guru-itsolution.com', phone: '02-114-7328' };
function openForgot() {
  openModal(`<div class="mh"><h3>ลืมรหัสผ่าน</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 6px">วิธีที่ 1 — รับลิงก์ตั้งรหัสใหม่ทางอีเมลที่ลงทะเบียนไว้</p>
    ${emailField('fgEmail', $('lgId')?.value || '')}
    <div class="err" id="fgErr" role="alert"></div><div class="hint" id="fgOk" role="status"></div>
    <div class="row end"><button class="btn primary" id="fgBtn" onclick="sendForgot()">ส่งลิงก์ทางอีเมล</button></div>
    <p class="hint" style="margin:14px 0 4px">วิธีที่ 2 — ติดต่อผู้ดูแลระบบให้ตั้งรหัสใหม่ให้</p>
    <div class="sgroup" style="margin-top:0"><a class="srow" href="mailto:${SUPPORT.email}"><i>${ic('send', 20, 1.8)}</i><span>${SUPPORT.email}</span></a><a class="srow" href="tel:${SUPPORT.phone.replace(/-/g, '')}"><i>${ic('phone', 20, 1.8)}</i><span>${SUPPORT.phone}</span></a></div>`);
}
async function sendForgot() {
  const email = normEmail($('fgEmail').value);
  if (!validEmail(email)) { $('fgErr').textContent = 'อีเมลไม่ถูกต้อง (เช่น name@company.com)'; return; }
  $('fgErr').textContent = ''; $('fgBtn').disabled = true;
  try { await api('/forgot', { email }); $('fgOk').textContent = 'ถ้ามีบัญชีที่ใช้อีเมลนี้ ระบบจะส่งลิงก์ตั้งรหัสใหม่ไปให้ (ลิงก์ใช้ได้ 30 นาที) — ไม่ได้รับ? ติดต่อผู้ดูแลระบบด้านล่าง'; }
  catch (e) { $('fgErr').textContent = e.message; }
  $('fgBtn').disabled = false;
}
/* หน้าตั้งรหัสใหม่จากลิงก์ในอีเมล (?reset=โทเคน) */
let resetToken = new URLSearchParams(location.search).get('reset');
function renderReset() {
  return `<div class="join"><div class="row end" style="margin:0 0 6px">${toolBtns()}</div>${wordmark()}<h1>ตั้งรหัสผ่านใหม่</h1>
    <label class="fl">รหัสผ่านใหม่ (อย่างน้อย 8 ตัว) <em>*</em><input id="rsPw" type="password" autocomplete="new-password" maxlength="200"></label>
    <label class="fl">พิมพ์อีกครั้ง <em>*</em><input id="rsPw2" type="password" autocomplete="new-password" maxlength="200" onkeydown="if(event.key==='Enter')doReset()"></label>
    <div class="err" id="rsErr" role="alert"></div>
    <button class="btn primary block" style="margin-top:16px" onclick="doReset()">บันทึกรหัสผ่านใหม่</button>
    <button class="btn link block" style="margin-top:14px" onclick="leaveReset()">กลับหน้าเข้าสู่ระบบ</button></div>`;
}
function leaveReset() { resetToken = null; history.replaceState(null, '', location.pathname); renderAll(); }
async function doReset() {
  const pw = $('rsPw').value, err = pwErr(pw, true) || (pw !== $('rsPw2').value ? 'รหัสผ่านทั้งสองช่องไม่ตรงกัน' : '');
  if (err) { $('rsErr').textContent = err; return; }
  confirmModal('ยืนยันตั้งรหัสผ่านใหม่', ['รหัสผ่านใหม่ใช้ได้ทันที', 'ทุกเครื่องที่เข้าสู่ระบบไว้จะถูกออกจากระบบ', 'ลิงก์นี้ใช้ได้ครั้งเดียว — หลังยืนยันแล้วใช้ซ้ำไม่ได้'], 'ยืนยันตั้งรหัสผ่านใหม่', async errId => {
    try { await api('/reset', { token: resetToken, password: pw }); closeModal(); toast('ตั้งรหัสผ่านใหม่แล้ว — เข้าสู่ระบบด้วยรหัสใหม่ได้เลย'); leaveReset(); }
    catch (e) { $(errId).textContent = e.message; }
  });
}
/* ลงชื่อเข้าใช้ครั้งแรก: กรอกชื่อ รหัสบริษัท อีเมล รหัสผ่าน (รูปไม่บังคับ) ในฟอร์มเดียว
   server ตรวจรหัสบริษัทกับตารางบริษัท รหัสผิดส่งไม่ได้ · บัญชีเปิดใช้เมื่อContact Personกดยอมรับ */
function openJoinCode() {
  joinDraft = { name: '', email: '', phone: '', photo: null, password: '' };
  openModal(`<div class="mh"><h3>ลงชื่อเข้าใช้</h3>${xbtn()}</div>
    <button type="button" class="join-photo" onclick="$('jcFile').click()"><i id="jcPh">${ic('camera', 28, 1.7)}</i>รูปของคุณ (ไม่บังคับ)</button>
    <input type="file" id="jcFile" accept="image/*" hidden onchange="jcPhotoPick(this)">
    <label class="fl">ชื่อ-นามสกุล <em>*</em><input id="jcName" maxlength="80" autocomplete="name"></label>
    <label class="fl">รหัสบริษัท <em>*</em><input id="jcCode" maxlength="40" autocomplete="off" placeholder="ขอรหัสจากContact Personของคุณ"></label>
    ${emailField('jcEmail')}
    <label class="fl">รหัสผ่านที่ใช้เข้าระบบ (อย่างน้อย 8 ตัว) <em>*</em><input id="jcPw" type="password" autocomplete="new-password" maxlength="200"></label>
    <label class="fl">พิมพ์รหัสผ่านอีกครั้ง <em>*</em><input id="jcPw2" type="password" autocomplete="new-password" maxlength="200" onkeydown="if(event.key==='Enter')submitJoinCode()"></label>
    <div class="err" id="jcErr" role="alert"></div><div class="hint" id="jcOk" role="status"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="jcBtn" onclick="submitJoinCode()">ส่งคำขอ</button></div>
    <p class="hint" style="margin:10px 0 0">Contact Personจะยืนยันว่าคุณเป็นพนักงานจริงก่อนเข้าใช้งาน</p>`);
}
async function jcPhotoPick(input) {
  const f = input.files[0]; input.value = '';
  if (!f) return;
  try { if (joinDraft.photo) dropPhoto(joinDraft.photo); joinDraft.photo = await compressPhoto(f); $('jcPh').innerHTML = `<img src="${PHOTOS[joinDraft.photo]}" alt="">`; } catch { toast('เปิดไฟล์รูปนี้ไม่ได้'); }
}
async function submitJoinCode() {
  const name = $('jcName').value.trim(), code = $('jcCode').value.trim(), email = normEmail($('jcEmail').value), password = $('jcPw').value;
  const err = !name ? 'กรุณากรอกชื่อ' : !code ? 'กรุณากรอกรหัสบริษัท' : !validEmail(email) ? 'อีเมลไม่ถูกต้อง (เช่น name@company.com)' : pwErr(password, true) || ($('jcPw2').value !== password ? 'รหัสผ่านสองช่องไม่ตรงกัน' : '');
  if (err) { $('jcErr').textContent = err; return; }
  $('jcErr').textContent = ''; $('jcBtn').disabled = true;
  try {
    await api(`/join/${encodeURIComponent(code)}`, { name, email, password, photo: joinDraft.photo ? PHOTOS[joinDraft.photo] : undefined });
    if (joinDraft.photo) dropPhoto(joinDraft.photo);
    joinDraft.photo = null;
    $('jcOk').textContent = 'ส่งคำขอแล้ว — Contact Personของคุณจะยืนยัน เมื่อยืนยันแล้วเข้าสู่ระบบด้วยอีเมลและรหัสผ่านที่ตั้งไว้';
    $('jcBtn').hidden = true;
  } catch (e) { $('jcErr').textContent = e.message === API_ERR.not_found ? 'ไม่พบรหัสบริษัทนี้ — ตรวจรหัสอีกครั้ง' : e.message; $('jcBtn').disabled = false; }
}
async function doLogin() {
  const email = normEmail($('lgId').value), password = $('lgPw').value;
  login.id = $('lgId').value.trim();
  if (!validEmail(email)) { $('lgErr').textContent = 'อีเมลไม่ถูกต้อง (เช่น name@company.com)'; return; }
  if (!password) { $('lgErr').textContent = 'กรุณากรอกรหัสผ่าน'; $('lgPw').focus(); return; }
  $('lgBtn').disabled = true; $('lgErr').textContent = '';
  try { await api('/login', { email, password }); await loadState(); }
  catch (e) { $('lgErr').textContent = e.message; $('lgBtn').disabled = false; return; }
  login = { id: '', staff: login.staff }; switchUser(currentUser.id); syncPush();
}

/* ---------- ทีมช่าง: โปรไฟล์ · ความถนัด · เพิ่ม/ลบ (หัวหน้า/แอดมิน) ---------- */
const techs = () => Object.values(users).filter(u => u.role === 'technician' && !u.removed);
/* งานหนึ่งงานมีช่างได้หลายคน (งาน MA ไปด้วยกัน) — งานเข้าประวัติ ยอดเงิน และระยะทางของช่างทุกคนในงาน */
/* เบี้ยเลี้ยง On-site ของงาน (บาท ต่อช่างหนึ่งคน): ค่าของบริษัทลูกค้า เฉพาะงานที่ไปหน้างาน · null = ไม่มีค่า (รีโมท/ยังไม่ตั้งค่า) · เห็นเฉพาะทีมงาน (server ไม่ส่งค่านี้ให้ลูกค้า) */
/* งาน MA = ค่า On-site ของบริษัท · งานอื่น (แจ้งเหตุ/ทิกเก็ต) = ที่แอดมินระบุเองรายงาน (ไม่ระบุ = ไม่มีเบี้ยเลี้ยง) */
const jobFee = tk => isMAJob(tk) ? (tk.mode === 'remote' ? null : siteOf(tk)?.onsiteFee > 0 ? siteOf(tk).onsiteFee : customers[tk.customer]?.onsiteFee > 0 ? customers[tk.customer].onsiteFee : null) : (tk.fee > 0 ? tk.fee : null);   // งานบริการ: ยอดที่แอดมินระบุ นับเสมอ (ไม่ผูกกับรูปแบบงาน)
const techsOf = tk => tk.techs?.length ? tk.techs : tk.assignee ? [tk.assignee] : [];
const techLoad = id => tickets.filter(t => techsOf(t).includes(id) && isOpen(t)).length;
/* งานเสร็จ = ทุกงานที่ปิดแล้ว (รวม LINE) ตรงกับแท็บ เสร็จแล้ว */
const techStats = id => { const done = tickets.filter(t => !isOpen(t) && workOf(t, id)); return { open: techLoad(id), done: done.length, avg: avgRating(done) }; };
/* ยอดเดือนของช่าง: งานที่ออกใบรายงานในเดือนนั้น · เบี้ยเลี้ยง = ค่า On-site ของบริษัท ต่อครั้งที่ไปหน้างาน (ช่างทุกคนในงานได้เต็มจำนวน) · ระยะทาง = กม. ในใบรายงาน (ทุกคนนับเท่ากัน) */
const ymOf = d => new Date(d).toLocaleDateString('sv').slice(0, 7);
/* งานที่นับให้ช่างคนนี้: อยู่ในทีมของงาน (หรือเป็นคนออกใบรายงาน) และแอดมินไม่ได้เอางานนี้ออกจากประวัติ/ยอดเงินของช่างคนนั้น */
const isExcl = (t, id) => (t.excl || []).includes(id);
const workOf = (t, id) => !isExcl(t, id) && (techsOf(t).includes(id) || (!techsOf(t).length && t.report?.by === id));
function techMonth(id, ym) {
  const jobs = tickets.filter(t => t.report && ymOf(t.report.at) === ym && workOf(t, id));
  const onsite = jobs.filter(t => t.mode !== 'remote');
  return { jobs, visits: onsite.length, fee: onsite.reduce((a, t) => a + (jobFee(t) || 0), 0), km: jobs.reduce((a, t) => a + (t.report.km || 0), 0) };
}
let payYm = '';   // เดือนที่เลือกดูยอด (YYYY-MM) ว่าง = เดือนนี้
const curYm = () => new Date().toLocaleDateString('sv').slice(0, 7);
function setPayMonth(delta) {
  const [y, m] = (payYm || curYm()).split('-').map(Number), d = new Date(y, m - 1 + delta, 1), n = d.toLocaleDateString('sv').slice(0, 7);
  payYm = n > curYm() ? curYm() : n;   // ดูอนาคตไม่ได้
  renderAll(); if (sheetStack.length) renderSheet();
}
function techMonthCard(id, showOt = true) {
  ensureOts();
  const ym = payYm || curYm(), m = techMonth(id, ym), ot = otsYm === ym ? otOf(id) : { n: 0, amt: 0 }, [y, mo] = ym.split('-'), label = new Date(+y, +mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' });
  const pay = techPay(id, ym + '-01', monthEnd(ym), ALL_TYPES, showOt ? ot : { n: 0, amt: 0 });   // ยอดรวมของเดือน = ตัวเลขเดียวกับใบรายงาน (MA + โปรเจกต์ + งานบริการ/ช่าง/พิเศษ + OT)
  const jobs = m.jobs.slice().sort((a, b) => +new Date(b.report.at) - +new Date(a.report.at)).map(t => {
    const fee = jobFee(t) || 0;
    return `<button class="paylist" onclick="openTicket('${t.id}')"><span><b>${esc(t.subject)}</b><small>${jobKindTag(t, currentUser)}${new Date(t.report.at).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })} · ${esc(t.customer ? custName(t.customer) : (branches.find(b => b.id === t.branch)?.name || '-'))}</small></span><span class="paynum">${fee ? num(fee) + ' ฿' : '–'}${t.report.km ? `<small>${num(t.report.km)} กม.</small>` : ''}</span></button>`; }).join('');
  return `<div class="card paycard"><div class="paynav"><button class="ibtn" onclick="setPayMonth(-1)" aria-label="เดือนก่อน">${ic('back', 20, 2)}</button><b>${label}</b><button class="ibtn" onclick="setPayMonth(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>
    <div class="paysum"><div><b>${m.jobs.length}</b><span>งาน</span></div><div><b>${num(pay.total)}</b><span>รวมทั้งเดือน (บาท)</span></div><div><b>${num(m.km)}</b><span>กม.</span></div>${showOt ? `<div><b>${num(ot.amt)}</b><span>OT บาท (${ot.n})</span></div>` : ''}</div>
    ${jobs ? `<div class="paylist-box">${jobs}</div>` : '<p class="hint" style="margin:8px 0 0;text-align:center">ไม่มีงานที่ออกใบรายงานในเดือนนี้</p>'}
    <p class="hint" style="margin:8px 0 0">เบี้ยเลี้ยงนับเฉพาะงานที่ไปหน้างานและออกใบรายงานแล้ว ตามค่า On-site ของแต่ละบริษัท</p>
    ${m.jobs.length ? `<button class="btn soft sm block-sm" style="margin-top:10px" onclick="openMonthReport('${id}')">${ic('doc', 16, 2)}รายงานการปฏิบัติงานประจำเดือน</button>` : ''}</div>`;
}
/* รายงานการปฏิบัติงานประจำเดือนของช่าง (ทางการ): สรุปจำนวนงาน/ชั่วโมง/ระยะทาง/เบี้ยเลี้ยง/OT · แยกตามบริษัท · รายการงานทุกงาน · ช่องลงนาม
   ใช้เดือนเดียวกับการ์ดยอดเดือน (payYm) · "บันทึกเป็น PDF" ใช้ปุ่มพิมพ์ของหน้าเอกสาร */
/* ---------- ยอดเงิน / ประวัติงาน ตามช่วงวันที่ที่เลือก (หน้า "ฉัน") + รายงานตามช่วงวันที่ (รวมงานโปรเจกต์) ---------- */
const dayOf = (d: any) => new Date(d).toLocaleDateString('sv');
let payFrom = '', payTo = '';
const todayS = () => new Date().toLocaleDateString('sv');
const payBounds = (): [string, string] => { const tdy = todayS(); return [payFrom || tdy.slice(0, 7) + '-01', payTo || lastDayOf(tdy.slice(0, 7))]; };   // ค่าเริ่มต้น = ทั้งเดือนนี้ (รวมงานที่ลงวันล่วงหน้า)
const lastDayOf = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`; };
/* เลือกช่วงวันที่จากปฏิทินย่อ: แตะวันเริ่มต้น แล้วแตะวันสิ้นสุด (แตะวันเดียว = วันเดียว) · ประเภทงานที่นับ ติ๊กเลือกได้ */
let payTypes = { ma: true, pj: true, sv: true }, payCal = '', payPick: 'start' | 'end' = 'start', payCalOpen = (() => { try { return localStorage.getItem('payCalOpen') === '1'; } catch { return false; } })();
function payShowAll(id: string) {   // ขยายช่วงให้ครอบคลุมทุกงานพิเศษของช่างคนนี้
  const d = tickets.filter(t => t.report && t.jobKind === 'special' && workOf(t, id)).map(t => dayOf(t.report.at)).sort(), [f, e] = payBounds();
  if (d.length) { payFrom = [f, d[0]].sort()[0]; payTo = [e, d.at(-1)].sort().at(-1); payPick = 'start'; }
  renderAll();
}
function togglePayCal() { payCalOpen = !payCalOpen; try { localStorage.setItem('payCalOpen', payCalOpen ? '1' : '0'); } catch { /* ไม่จำก็ได้ */ } renderAll(); }
function payDay(d: string) {
  if (d > todayS()) return;
  const [f] = payBounds();
  if (payPick === 'end' && d >= f) { payTo = d; payPick = 'start'; }
  else { payFrom = d; payTo = d; payPick = 'end'; }
  ensureOtRange(true); renderAll();
}
function payMonthGo(n: number) { const [y, m] = (payCal || payBounds()[0].slice(0, 7)).split('-').map(Number), d = new Date(y, m - 1 + n, 1), ym = d.toLocaleDateString('sv').slice(0, 7); if (ym > todayS().slice(0, 7)) return; payCal = ym; renderAll(); }
function payWholeMonth() { const ym = payCal || payBounds()[0].slice(0, 7), e = lastDayOf(ym); payFrom = ym + '-01'; payTo = e; payPick = 'start'; ensureOtRange(true); renderAll(); }
function payType(k: 'ma' | 'pj' | 'sv') { payTypes[k] = !payTypes[k]; if (!payTypes.ma && !payTypes.pj && !payTypes.sv) payTypes[k] = true; renderAll(); }
const typeOK = (t: any) => (isMAJob(t) ? payTypes.ma : payTypes.sv);
/* OT ตามช่วงวันที่: API ให้ทีละเดือน → ดึงทุกเดือนในช่วง (สูงสุด 24 เดือน) แล้วกรองตามวันที่ */
let otR: { key: string; items: any[]; busy: boolean } = { key: '', items: [], busy: false };
async function ensureOtRange(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  const [f, e] = payBounds(), key = `${f}|${e}`;   // OT ของทุกคนที่เห็นได้ในช่วงนี้ (หัวหน้า/แอดมินเปิดดูช่างคนไหนก็ใช้ชุดเดียวกัน)
  if ((!force && otR.key === key) || otR.busy) return;
  otR.busy = true; const items: any[] = [];
  try {
    for (let [y, m] = f.slice(0, 7).split('-').map(Number), n = 0; `${y}-${String(m).padStart(2, '0')}` <= e.slice(0, 7) && n < 24; n++, m++) {
      if (m > 12) { m = 1; y++; }
      const ym = `${y}-${String(m).padStart(2, '0')}`; if (ym > e.slice(0, 7)) break;
      try { const d = await api(`/overtime?ym=${ym}`); otRate = d.rate; items.push(...d.items); } catch { /* ยังไม่ได้รัน migration OT */ }
    }
  } finally { otR = { key, items, busy: false }; }
  renderAll(); if (sheetStack.length) renderSheet();
}
const otIn = (uid: string, f: string, e: string) => { const l = otR.items.filter(o => o.user === uid && o.status === 'approved' && o.date >= f && o.date <= e); return { n: l.length, amt: l.reduce((a, o) => a + o.amount, 0), list: l }; };
const otReady = (f: string, e: string) => otR.key === `${f}|${e}`;
const ALL_TYPES = { ma: true, pj: true, sv: true };
function techRange(id: string, f: string, e: string, types = payTypes) {
  const jobs = tickets.filter(t => t.report && (isMAJob(t) ? types.ma : types.sv) && dayOf(t.report.at) >= f && dayOf(t.report.at) <= e && workOf(t, id));
  const onsite = jobs.filter(t => t.mode !== 'remote');
  return { jobs, visits: onsite.length, fee: jobs.reduce((a, t) => a + (jobFee(t) || 0), 0), km: jobs.reduce((a, t) => a + (t.report.km || 0), 0) };
}
/* งานโปรเจกต์ที่ช่างทำในช่วงวันที่: ขั้นตอนที่ติ๊กเสร็จโดยช่างคนนี้ + รายงานประจำวันที่ช่างเขียน + วันที่ลงชื่อมาทำงาน (แยกตามโปรเจกต์) · days = วันที่ไปทำงาน (นับวันละครั้ง) */
function projWork(id: string, f: string, e: string) {
  return projects.filter(p => canSeeProject(currentUser, p)).map(p => {
    const steps = p.tasks.filter(x => x.done && x.doneAt && x.doneBy === id && dayOf(x.doneAt) >= f && dayOf(x.doneAt) <= e).map(x => ({ text: x.text, at: new Date(x.doneAt) })).sort((a, b) => +a.at - +b.at);
    const reps = (p.reports ?? []).filter(r => r.by === id && r.day >= f && r.day <= e).sort((a, b) => (a.day < b.day ? -1 : 1));
    const vis = (p.visits ?? []).filter(v => v.user === id && v.day >= f && v.day <= e);
    const days = [...new Set<string>([...steps.map(s => dayOf(s.at)), ...reps.map(r => r.day), ...vis.map(v => v.day)])].sort();
    return { p, steps, reps, vis, days };
  }).filter(x => x.days.length).sort((a, b) => b.days.length - a.days.length || b.steps.length - a.steps.length);
}
/* ค่าเดินทางโปรเจกต์: วันละ dayFee × จำนวนวันที่ช่างไปทำงานโปรเจกต์นั้นในช่วง */
const pjFee = (p, uid: string): number => p.techFees?.[uid] ?? p.dayFee ?? 0;   // เบี้ยเลี้ยง/วันของช่างคนนี้ในโปรเจกต์: ค่าเฉพาะคน ถ้าไม่ตั้งใช้ค่ากลาง
function projFee(id: string, f: string, e: string) {
  const rows = projWork(id, f, e).filter(x => pjFee(x.p, id) > 0).map(x => ({ p: x.p, days: x.days.length, fee: x.days.length * pjFee(x.p, id) }));
  return { rows, total: rows.reduce((a, r) => a + r.fee, 0) };
}
/* ยอดเงินของช่างในช่วงวันที่ แยก MA / โปรเจกต์ / งานบริการ / OT — หน้า "ฉัน" หน้าข้อมูลช่างของแอดมิน สรุปเบี้ยเลี้ยง และรายงาน PDF ใช้ตัวเดียวกัน ยอดจึงตรงกันทุกที่
   ot: null = ยังโหลด OT ของช่วงนี้ไม่เสร็จ · otOverride = ใช้ OT ที่โหลดไว้แล้ว (เช่น ของทั้งเดือนในหน้าสรุปเบี้ยเลี้ยง) */
function techPay(id: string, f: string, e: string, types = payTypes, otOverride: { n: number; amt: number; list?: any[] } | null = null) {
  const m = techRange(id, f, e, types), ma = m.jobs.filter(isMAJob), sv = m.jobs.filter(t => !isMAJob(t));
  const sum = (l: any[]) => l.reduce((a, t) => a + (jobFee(t) || 0), 0);
  const pw = types.pj ? projWork(id, f, e) : [], pj = types.pj ? projFee(id, f, e) : { rows: [], total: 0 };
  const ot = otOverride ? { list: [], ...otOverride } : otReady(f, e) ? otIn(id, f, e) : null;
  const kind = (k: string) => sv.filter(t => (t.jobKind || (t.line ? 'line' : 'svc')) === k), svk = [['svc', 'งานบริการ (แจ้งเหตุ)'], ['line', 'ทิกเก็ต (LINE)'], ['tech', 'งานช่าง'], ['special', 'งานพิเศษ']].map(([k, label]) => ({ k, label, jobs: kind(k), fee: sum(kind(k)) }));   // แยกชนิดงานในรายงาน (ยอดรวม sv เท่าเดิม)
  return { ...m, ma: { jobs: ma, fee: sum(ma) }, sv: { jobs: sv, fee: sum(sv) }, svk, pw, pj, pjDays: pw.reduce((a, x) => a + x.days.length, 0), ot, total: sum(ma) + sum(sv) + pj.total + (ot ? ot.amt : 0) };
}
const rngLabel = (f: string, e: string) => f === e ? fmtD(new Date(f + 'T00:00')) : `${fmtD(new Date(f + 'T00:00'))} – ${fmtD(new Date(e + 'T00:00'))}`;
/* แอดมิน: เอางานที่เสร็จแล้วออกจากประวัติ/ยอดเงินของช่างคนนี้ (งานยังอยู่ ช่างคนอื่นในงานไม่กระทบ) · on=false คืนกลับ */
function exclJob(tid: string, uid: string, on = true) {
  const t = tickets.find(x => x.id === tid); if (!t || currentUser.role !== 'admin') return;
  const go = async () => { if (!await call('/work-excl', { ticketId: tid, user: uid, on }, on ? 'cfErr' : '')) return; closeModal(); t.excl = on ? [...new Set([...(t.excl || []), uid])] : (t.excl || []).filter(x => x !== uid); toast(on ? `เอางานออกจากยอดของ ${nameOf(uid)} แล้ว` : 'คืนงานกลับแล้ว'); renderAll(); if (sheetStack.length) renderSheet(); };
  if (!on) return go();
  confirmDo(`เอางานนี้ออกจากประวัติ/ยอดเงินของ ${nameOf(uid)}?`, `${t.id} · ${t.subject} — งานยังอยู่ในระบบ ช่างคนอื่นในงานไม่กระทบ (คืนกลับได้ที่แท็บ "เสร็จแล้ว" ของช่าง)`, go, undefined, 'เอาออก');
}
const payJobRow = (t, id) => { const fee = jobFee(t) || 0, adm = currentUser.role === 'admin';
  const b = `<button class="paylist" onclick="openTicket('${t.id}')"><span><b>${esc(t.subject)}</b><small>${jobKindTag(t, currentUser)}${new Date(t.report.at).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })} · ${esc(t.customer ? custName(t.customer) : (branches.find(b => b.id === t.branch)?.name || '-'))}</small></span><span class="paynum">${fee ? num(fee) + ' ฿' : '–'}</span></button>`;
  return adm ? `<div class="pl-x">${b}<button type="button" class="pj-ib" onclick="exclJob('${t.id}','${id}')" title="เอาออกจากยอดของช่างคนนี้" aria-label="เอางาน ${t.id} ออกจากยอดของช่างคนนี้">${ic('x', 15, 2)}</button></div>` : b; };
/* รายการงานในการ์ดยอดเงิน: แยกหัวข้อ MA / โปรเจกต์ / งานบริการ / OT พร้อมยอดของแต่ละหัวข้อ */
function payGroups(id: string, m: ReturnType<typeof techPay>) {
  const g = (title: string, sub: string, amt: number, body: string) => body ? `<section class="pl-g"><header><b>${title}</b><span>${sub} · ฿${num(amt)}</span></header>${body}</section>` : '';
  const desc = (l: any[]) => l.slice().sort((a, b) => +new Date(b.report.at) - +new Date(a.report.at)).slice(0, 60);
  return [payTypes.ma ? g('งาน MA', `${m.ma.jobs.length} งาน`, m.ma.fee, desc(m.ma.jobs).map(t => payJobRow(t, id)).join('')) : '',
    payTypes.pj ? g('โปรเจกต์', `${m.pjDays} วัน`, m.pj.total, m.pw.map(x => `<button class="paylist" onclick="openProject('${x.p.id}')"><span><b>${esc(x.p.name)}</b><small>${x.days.length} วัน${pjFee(x.p, id) > 0 ? ` × ${num(pjFee(x.p, id))} บาท` : ' · ไม่มีค่าเดินทาง'}</small></span><span class="paynum">${pjFee(x.p, id) > 0 ? num(x.days.length * pjFee(x.p, id)) + ' ฿' : '–'}</span></button>`).join('')) : '',
    ...(payTypes.sv ? m.svk.map(x => g(x.label.replace(/ \(.*$/, ''), `${x.jobs.length} งาน`, x.fee, desc(x.jobs).map(t => payJobRow(t, id)).join(''))) : []),
    m.ot?.n ? g('OT', `${m.ot.n} ครั้ง`, m.ot.amt, (m.ot.list || []).map(o => `<div class="paylist"><span><b>${otDay(o.date)}${o.subject ? ' · ' + esc(o.subject) : ''}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}</span><span class="paynum">${num(o.amount)} ฿</span></div>`).join('')) : ''].join('');
}
function payRangeCard(id: string) {
  ensureOtRange(); ensurePayReps(); const [f, e] = payBounds(), m = techPay(id, f, e), tdy = todayS();
  const ym = payCal || f.slice(0, 7), [y, mo] = ym.split('-').map(Number), first = new Date(y, mo - 1, 1).getDay(), days = new Date(y, mo, 0).getDate();
  // วันที่มีงาน (จุดใต้เลข): งานที่ออกใบรายงาน + งานโปรเจกต์ที่ช่างทำ/มาทำงาน
  const busy = new Set<string>(); tickets.filter(t => t.report && workOf(t, id)).forEach(t => busy.add(dayOf(t.report.at)));
  projects.filter(p => canSeeProject(currentUser, p)).forEach(p => { p.tasks.filter(x => x.done && x.doneBy === id && x.doneAt).forEach(x => busy.add(dayOf(x.doneAt))); (p.reports ?? []).filter(r => r.by === id).forEach(r => busy.add(r.day)); (p.visits ?? []).filter(v => v.user === id).forEach(v => busy.add(v.day)); });
  const cells = [...Array(first).fill('<i></i>'), ...Array.from({ length: days }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`, inR = d >= f && d <= e, edge = d === f || d === e;
    return `<button type="button" class="rc-d${inR ? ' in' : ''}${edge ? ' edge' : ''}${d === tdy ? ' today' : ''}${busy.has(d) ? ' hasw' : ''}" ${d > tdy ? 'disabled' : ''} onclick="payDay('${d}')" aria-label="${i + 1}">${i + 1}</button>`; })];
  const tb = (k: 'ma' | 'pj' | 'sv', l: string) => `<button type="button" class="pt-chk${payTypes[k] ? ' on' : ''}" role="checkbox" aria-checked="${payTypes[k]}" onclick="payType('${k}')"><i>${payTypes[k] ? ic('check', 13, 3) : ''}</i>${l}</button>`;
  const cell = (on: boolean, v: number, l: string) => `<div${on ? '' : ' class="off"'}><b>${num(v)}</b><span>${l}</span></div>`;
  const list = payGroups(id, m);
  // งานที่ออกใบรายงานแล้วแต่วันที่อยู่นอกช่วงที่เลือก (เช่น งานพิเศษที่ใส่วันย้อนหลัง/ล่วงหน้า) — บอกให้เห็น จะได้ไม่ตกหล่น
  const outR = tickets.filter(t => t.report && workOf(t, id) && (dayOf(t.report.at) < f || dayOf(t.report.at) > e)), outSp = outR.filter(t => t.jobKind === 'special');
  const outHint = outSp.length ? `<button type="button" class="btn link sm" style="display:block;margin:8px auto 0" onclick="payShowAll('${id}')">มีงานพิเศษนอกช่วงนี้อีก ${outSp.length} งาน (฿${num(outSp.reduce((a, t) => a + (jobFee(t) || 0), 0))}) — กดเพื่อดูทั้งหมด</button>` : '';
  return `<div class="card paycard prc">
    <div class="rc-top"><div class="rc-sum"><small>${payPick === 'end' ? 'แตะวันสิ้นสุดในปฏิทิน' : 'ช่วงที่เลือก'}</small><b>${esc(rngLabel(f, e))}</b></div>
      <button type="button" class="btn sm rc-tg" aria-expanded="${payCalOpen}" onclick="togglePayCal()">${ic('calendar', 15, 2)}${payCalOpen ? 'ย่อปฏิทิน' : 'เลือกวัน'}${ic('chev', 14, 2)}</button></div>
    <div class="rc"${payCalOpen ? '' : ' hidden'}><div class="rc-h"><button class="ibtn" onclick="payMonthGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><b>${new Date(y, mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><button class="ibtn" onclick="payMonthGo(1)" aria-label="เดือนถัดไป" ${ym >= tdy.slice(0, 7) ? 'disabled' : ''}>${ic('right', 18, 2)}</button></div>
      <div class="rc-g">${(lang === 'en' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']).map(w => `<span>${w}</span>`).join('')}${cells.join('')}</div>
      <div class="rc-f"><small>แตะวันเริ่มต้น แล้วแตะวันสิ้นสุด · จุด = วันที่มีงาน</small><button class="btn link sm" onclick="payWholeMonth()">ทั้งเดือน</button></div></div>
    <div class="pt-row"><small>นับงานประเภท</small>${tb('ma', 'MA')}${tb('pj', 'โปรเจกต์')}${tb('sv', 'บริการ/ช่าง/พิเศษ')}</div>
    <div class="paysum pay4">${cell(payTypes.ma, m.ma.fee, `MA · ${m.ma.jobs.length} งาน`)}${cell(payTypes.pj, m.pj.total, `โปรเจกต์ · ${m.pjDays} วัน`)}${cell(payTypes.sv, m.sv.fee, `ช่าง/บริการ · ${m.sv.jobs.length} งาน`)}${cell(true, m.ot ? m.ot.amt : 0, `OT${m.ot?.n ? ` · ${m.ot.n}` : ''}`)}</div>
    <div class="pay-tot"><span>รวมทั้งหมด</span><b>${m.ot ? '' : '… '}฿${num(m.total)}</b></div>
    ${list ? `<div class="paylist-box">${list}</div>` : '<p class="hint" style="margin:8px 0 0;text-align:center">ไม่มีงานในช่วงนี้</p>'}${outHint}
    <div class="row sq" style="margin-top:12px"><button class="btn" style="flex:1" onclick="openRangeReport('${id}')">${ic('doc', 16, 2)}ดูรายงาน</button><button class="btn" style="flex:1" onclick="downloadRangePdf('${id}')">${ic('download', 16, 2)}PDF</button></div>
    ${paySignBlock(id, f, e, m.total)}</div>`;
}
/* ประวัติการทำงานโปรเจกต์ (แยกจากงานแจ้งเหตุ/MA) ตามช่วงวันที่เดียวกัน */
/* งานช่างของช่างคนนี้ในช่วงวันที่ที่เลือก (หน้า ฉัน › โปรเจกต์ · เจ้าของสั่ง 1 ธ.ค. 2026): วันที่ = วันปิดงาน (ยังไม่เสร็จ = วันที่บันทึก) */
const techJobsOf = (id: string, f: string, e: string) => tickets.filter(t => isTj(t) && (t.assignee === id || t.techs?.includes(id)))
  .map(t => ({ t, d: t.report?.at ? new Date(t.report.at) : openedAt(t) })).filter(x => { const s = x.d.toLocaleDateString('sv'); return s >= f && s <= e; })
  .sort((a, b) => +b.d - +a.d);
function techJobsHtml(id: string, f: string, e: string) {
  const l = techJobsOf(id, f, e); if (!l.length) return '';
  const brName = (t) => branches.find(b => b.id === t.branch)?.name || '';
  return `<section class="ph-p tj-sec"><div class="ph-h tj-h"><b>${ic('gear', 15, 2)}งานช่าง</b><small>${l.length} งาน · ปิดแล้ว ${l.filter(x => !isOpen(x.t)).length} · ฿${num(l.reduce((a, x) => a + (jobFee(x.t) || 0), 0))}</small></div>
    <ul class="ph-l">${l.map(({ t, d }) => `<li class="tj-li" onclick="openTicket('${t.id}')" role="button" tabindex="0"><span class="ph-d">${d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}</span><span>${esc(t.subject)}<small class="hint"> · ${esc([brName(t), t.customer ? custName(t.customer) : ''].filter(Boolean).join(' · ') || '-')} · ${esc(STATUS_LABEL[t.status])}</small></span></li>`).join('')}</ul></section>`;
}
function projHistoryCard(id: string) {
  const [f, e] = payBounds(), w = payTypes.pj ? projWork(id, f, e) : [], nS = w.reduce((a, x) => a + x.steps.length, 0), nD = w.reduce((a, x) => a + x.days.length, 0);
  const hm = (d: Date) => d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) + ' ' + hm2(d);
  return `<h4 class="sec-h">ประวัติการทำงานโปรเจกต์ และงานช่าง</h4><div class="card paycard prc">
    <div class="paysum" style="grid-template-columns:repeat(3,1fr)"><div><b>${w.length}</b><span>โปรเจกต์</span></div><div><b>${nD}</b><span>วันที่ไปทำงาน</span></div><div><b>${nS}</b><span>ขั้นตอนที่ทำเสร็จ</span></div></div>
    ${techJobsHtml(id, f, e)}
    ${w.length ? w.map(x => `<section class="ph-p"><button class="ph-h" onclick="openProject('${x.p.id}')"><b>${esc(x.p.name)}</b><small>${x.p.customer ? esc(custName(x.p.customer)) + ' · ' : ''}ความคืบหน้า ${pct(x.p)}% · ${x.days.length} วัน${pjFee(x.p, id) > 0 ? ` × ${num(pjFee(x.p, id))} = ${num(x.days.length * pjFee(x.p, id))} ฿` : ''}</small>${ic('right', 15, 2)}</button>
      <ul class="ph-l">${x.steps.map(s => `<li><span class="ph-d">${hm(s.at)}</span><span>${ic('check', 13, 2)}${esc(s.text)}</span></li>`).join('')}${x.reps.map(r => `<li><span class="ph-d">${pjDayShort(r.day)}</span><span>${ic('doc', 13, 2)}รายงานประจำวัน · ${esc(drLines(r.done).slice(0, 2).join('; '))}</span></li>`).join('')}${x.vis.filter(v => !x.steps.some(s => dayOf(s.at) === v.day) && !x.reps.some(r => r.day === v.day)).map(v => `<li><span class="ph-d">${pjDayShort(v.day)}</span><span>${ic('pin', 13, 2)}มาทำงาน${v.note ? ' · ' + esc(v.note) : ''}</span></li>`).join('')}</ul></section>`).join('')
      : `<p class="hint" style="margin:8px 0 0;text-align:center">${payTypes.pj ? `ไม่มีงานโปรเจกต์ในช่วง ${esc(rngLabel(f, e))}` : 'ปิดการนับโปรเจกต์อยู่ (ติ๊ก "โปรเจกต์" ด้านบนเพื่อรวม)'}</p>`}
    <p class="hint" style="margin:8px 0 0">นับจากขั้นตอนที่ติ๊กเสร็จ รายงานประจำวัน และการลงชื่อมาทำงานในโปรเจกต์ · รวมอยู่ในรายงานที่พิมพ์ของช่วงเดียวกัน</p></div>`;
}
const monthLabel = ym => { const [y, mo] = ym.split('-'); return new Date(+y, +mo - 1, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }); };
const thRange = (f: string, e: string) => { const d = (s: string) => new Date(s + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }); return f === e ? d(f) : `${d(f)} ถึง ${d(e)}`; };
function workReportHtml(id: string, f: string, e: string, title: string, en: string, _periodHtml = '') {
  const m = techPay(id, f, e), ot = m.ot, pw = m.pw, sumH = m.jobs.reduce((a, t) => a + (+t.report.hours || 0), 0), nRemote = m.jobs.length - m.visits;
  const d2 = d => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const feeOf = t => jobFee(t) || 0;
  const jobTable = (l: any[], empty: string) => `<table class="p-table mr-jobs"><colgroup><col style="width:13%"><col style="width:26%"><col><col style="width:8%"><col style="width:13%"></colgroup><thead><tr><th>วันที่</th><th>บริษัท</th><th>สิ่งที่ปฏิบัติ</th><th class="c">ชม.</th><th class="c">บาท</th></tr></thead><tbody>
      ${l.slice().sort((a, b) => +new Date(a.report.at) - +new Date(b.report.at)).map(t => `<tr><td class="nw">${esc(d2(t.report.at))}</td><td>${esc(custName(t.customer))}</td><td>${esc(t.subject)}${t.report.summary ? ` — ${esc(t.report.summary)}` : ''}</td><td class="c">${num(+t.report.hours || 0)}</td><td class="c">${feeOf(t) ? num(feeOf(t)) : '-'}</td></tr>`).join('') || `<tr><td colspan="5" class="c">${empty}</td></tr>`}
      ${l.length ? `<tr class="sub"><td colspan="4" class="r">รวม</td><td class="c"><b>${num(l.reduce((a, t) => a + feeOf(t), 0))}</b></td></tr>` : ''}</tbody></table>`;
  const r = payRepFor(id, f, e), sg = r ? paySigs[r.id] : null;
  const sigBox = (src: string | undefined) => `<div class="p-sigbox">${src ? `<img src="${src}" alt="ลายเซ็น">` : ''}</div>`;
  let n = 0; const h = (s: string) => `<h2>${++n}. ${s}</h2>`;
  return `${paperHead(title, en, `<div class="p-no p-period"><b>ช่วงวันที่</b> <mark>${esc(thRange(f, e))}</mark></div>`)}
    <table class="p-grid"><tr><th>ชื่อพนักงาน</th><td>${esc(nameOf(id))}</td></tr><tr><th>ประเภทงานที่นับ</th><td>${[payTypes.ma && 'งาน MA', payTypes.pj && 'งานโปรเจกต์', payTypes.sv && 'งานบริการ · งานช่าง · งานพิเศษ'].filter(Boolean).join(' · ')}</td></tr></table>
    ${h('สรุปยอดเงินแยกประเภทงาน')}
    <table class="p-table wr-sum"><colgroup><col><col style="width:26%"><col style="width:24%"></colgroup><thead><tr><th>ประเภท</th><th class="c">จำนวน</th><th class="c">ยอดเงิน (บาท)</th></tr></thead><tbody>
      ${payTypes.ma ? `<tr><td>งาน MA</td><td class="c">${m.ma.jobs.length} งาน</td><td class="c">${num(m.ma.fee)}</td></tr>` : ''}
      ${payTypes.pj ? `<tr><td>งานโปรเจกต์</td><td class="c">${m.pjDays} วัน</td><td class="c">${num(m.pj.total)}</td></tr>` : ''}
      ${payTypes.sv ? m.svk.map(x => `<tr><td>${x.label}</td><td class="c">${x.jobs.length} งาน</td><td class="c">${num(x.fee)}</td></tr>`).join('') : ''}
      <tr><td>OT ที่อนุมัติ</td><td class="c">${ot ? `${ot.n} ครั้ง` : '-'}</td><td class="c">${ot ? num(ot.amt) : '-'}</td></tr>
      <tr class="tot"><td>รวมเป็นเงินทั้งสิ้น</td><td class="c"></td><td class="c"><mark>${num(m.total)}</mark></td></tr></tbody></table>
    <p class="p-note" style="margin-top:4px">งานทั้งหมด ${m.jobs.length} งาน (หน้างาน ${m.visits} · รีโมท ${nRemote}) · ชั่วโมงรวม ${num(sumH)} ชม.${pw.length ? ` · โปรเจกต์ที่ร่วมทำ ${pw.length} โปรเจกต์` : ''}</p>
    ${payTypes.ma ? h('งาน MA') + jobTable(m.ma.jobs, 'ไม่มีงาน MA ในช่วงนี้') : ''}
    ${payTypes.pj ? `${h('งานโปรเจกต์')}<table class="p-table mr-jobs"><colgroup><col style="width:30%"><col><col style="width:13%"></colgroup><thead><tr><th>โปรเจกต์</th><th>วันที่ไปทำงาน / สิ่งที่ปฏิบัติ</th><th class="c">บาท</th></tr></thead><tbody>
      ${pw.map(x => `<tr><td>${esc(x.p.name)}${x.p.customer ? `<br><small>${esc(custName(x.p.customer))}</small>` : ''}</td><td>${x.days.map(d => esc(d2(d + 'T12:00'))).join(', ')}${x.steps.length ? `<br><small>ขั้นตอนที่เสร็จ: ${x.steps.map(s => esc(s.text)).join(' · ')}</small>` : ''}</td><td class="c">${pjFee(x.p, id) > 0 ? `${x.days.length} × ${num(pjFee(x.p, id))}<br><b>${num(x.days.length * pjFee(x.p, id))}</b>` : '-'}</td></tr>`).join('') || '<tr><td colspan="3" class="c">ไม่มีงานโปรเจกต์ในช่วงนี้</td></tr>'}
      ${pw.length ? `<tr class="sub"><td colspan="2" class="r">รวม</td><td class="c"><b>${num(m.pj.total)}</b></td></tr>` : ''}</tbody></table>` : ''}
    ${payTypes.sv ? m.svk.map(x => h(x.label) + jobTable(x.jobs, `ไม่มี${x.label.replace(/ \(.*$/, '')}ในช่วงนี้`)).join('') : ''}
    ${ot?.n ? `${h('OT ที่อนุมัติ')}<table class="p-table mr-jobs"><colgroup><col style="width:16%"><col><col style="width:13%"></colgroup><thead><tr><th>วันที่</th><th>งาน / เหตุผล</th><th class="c">บาท</th></tr></thead><tbody>
      ${(ot.list || []).map(o => `<tr><td class="nw">${esc(d2(o.date + 'T12:00'))}</td><td>${esc([o.subject, o.note].filter(Boolean).join(' · ') || '-')}</td><td class="c">${num(o.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
    <p class="p-note">หมายเหตุ: นับเฉพาะงานที่ออกใบรายงานแล้ว (งาน MA ตามอัตรา On-site ของบริษัท เฉพาะที่ไปหน้างาน · งานช่าง/บริการตามยอดที่หัวหน้าทีมระบุ) · โปรเจกต์คิดวันละครั้งตามวันที่ไปทำงาน (ลงชื่อมาทำงาน ติ๊กขั้นตอน หรือเขียนรายงานประจำวัน)</p>
    <div class="p-signs"><div class="p-sign">${sigBox(sg?.techSig)}<b>${esc(nameOf(id))}</b><small>ผู้จัดทำรายงาน (เจ้าหน้าที่เทคนิค)${r ? ` · ${esc(fmtD(new Date(r.techAt)))}` : ''}</small></div>
      <div class="p-sign">${sigBox(sg?.leadSig)}<b>${r?.leadId ? esc(nameOf(r.leadId)) : '&nbsp;'}</b><small>ผู้อนุมัติ (หัวหน้าทีม / ผู้ดูแลระบบ)${r?.leadAt ? ` · ${esc(fmtD(new Date(r.leadAt)))}` : ''}</small></div></div>
    <footer class="p-foot">ออกเอกสารโดย ${esc(issuedBy())} · เอกสารนี้สร้างโดยระบบ Guru IT Service Desk · ${esc(fmtS(new Date()))}</footer>`;
}
/* ---------- รายงานยอดเงินที่เซ็นแล้ว: ช่างเซ็น → หัวหน้าทีมเซ็นอนุมัติในแอป → ลายเซ็นอยู่ใน PDF · ส่งอีเมลถึง Support พร้อม PDF ---------- */
let payReps: any[] = [], payRepsAt = 0, payRepsOk = true, payRepsBusy = false;
const paySigs: Record<string, { techSig: string; leadSig: string | null }> = {};
async function ensurePayReps(force = false) {
  const u = currentUser; if (!u || !isStaff(u) || payRepsBusy || (!force && Date.now() - payRepsAt < 60000)) return;
  payRepsBusy = true;
  try { payReps = (await api('/pay-reports')).items; payRepsOk = true; } catch { payRepsOk = false; }
  finally { payRepsBusy = false; payRepsAt = Date.now(); }
  renderAll(); if (sheetStack.length) renderSheet();
}
const payRepFor = (id: string, f: string, e: string) => payReps.find(r => r.user === id && r.from === f && r.to === e) || null;
async function loadPaySigs(r) { if (!r) return; try { const d = await api(`/pay-reports/${r.id}`); paySigs[r.id] = { techSig: d.techSig, leadSig: d.leadSig }; } catch { /* ไม่มีลายเซ็นก็ออกรายงานได้ */ } }
const canLeadSign = (id: string) => { const me = currentUser; return isManager(me) && me.id !== id && (me.role === 'admin' || (!!me.team && users[id]?.team === me.team)); };
function paySignBlock(id: string, f: string, e: string, total: number) {
  if (!payRepsOk) return '';
  const r = payRepFor(id, f, e), me = currentUser, mine = me.id === id && me.role === 'technician', changed = r && r.total !== total;
  const st = !r ? `<p class="ps-st">${ic('pen', 13, 2)}${mine ? 'ยังไม่ได้เซ็น — เซ็นแล้วส่งให้หัวหน้าทีมเซ็นอนุมัติ ลายเซ็นทั้งสองจะอยู่ใน PDF' : 'ช่างยังไม่ได้เซ็นรายงานช่วงนี้'}</p>`
    : `<p class="ps-st${r.leadId && !changed ? ' ok' : ''}">${ic(r.leadId ? 'check' : 'clock', 13, 2.2)}ช่างเซ็นแล้ว ${esc(fmtD(new Date(r.techAt)))} · ${r.leadId ? `${esc(shortOf(r.leadId))} เซ็นอนุมัติแล้ว` : 'รอหัวหน้าทีมเซ็น'}${r.mailedAt ? ' · ส่งอีเมลแล้ว' : ''}${changed ? `<br><b class="warn">ยอดเปลี่ยนหลังเซ็น (${num(r.total)} → ${num(total)} บาท) — เซ็นใหม่</b>` : ''}</p>`;
  const b = [mine && (!r || changed) ? `<button class="btn primary" style="flex:1" onclick="openPaySign('tech','${id}')">${ic('pen', 16, 2)}${r ? 'เซ็นใหม่' : 'เซ็นและส่งหัวหน้า'}</button>` : '',
    r && !r.leadId && !changed && canLeadSign(id) ? `<button class="btn primary" style="flex:1" onclick="openPaySign('lead','${id}')">${ic('pen', 16, 2)}เซ็นอนุมัติ</button>` : '',
    mine || isManager(me) ? `<button class="btn" style="flex:1" onclick="sendPayMail('${id}')">${ic('mail', 16, 2)}ส่งอีเมล Support</button>` : ''].filter(Boolean).join('');
  return `<div class="pay-sign">${st}${b ? `<div class="row sq">${b}</div>` : ''}</div>`;
}
/* หน้าต่างเซ็น: kind=tech ช่างเซ็นรายงานของตัวเอง · kind=lead หัวหน้าทีม/ผู้ดูแลเซ็นอนุมัติรายงานของช่าง id (ช่วงวันที่ = ที่เลือกอยู่) */
function openPaySign(kind: 'tech' | 'lead', id: string, after = '') {
  const [f, e] = payBounds(), m = techPay(id, f, e);
  openModal(`<div class="mh"><h3>${kind === 'tech' ? 'เซ็นรายงานยอดเงิน' : 'เซ็นอนุมัติรายงานยอดเงิน'}</h3>${xbtn()}</div>
    <div class="ps-box"><div><small>ชื่อ</small><b>${esc(nameOf(id))}</b></div><div><small>ช่วงวันที่</small><b class="hl">${esc(rngLabel(f, e))}</b></div>
      <div><small>MA · โปรเจกต์ · ช่าง/บริการ · OT</small><b>${num(m.ma.fee)} · ${num(m.pj.total)} · ${num(m.sv.fee)} · ${num(m.ot ? m.ot.amt : 0)}</b></div><div><small>ยอดรวม</small><b class="hl">฿${num(m.total)}</b></div></div>
    <button type="button" class="btn link sm" onclick="closeModal();openRangeReport('${id}')">${ic('doc', 14, 2)}ดูรายงานฉบับเต็มก่อนเซ็น</button>
    <div class="fl">เซ็นชื่อ <em>*</em>
      <div class="sigwrap" id="sigwrap"><canvas id="sigpad" aria-label="ช่องเซ็นชื่อ"></canvas><span class="sig-ph">ใช้นิ้วหรือเมาส์เซ็นในกรอบนี้</span>
        <button type="button" class="sig-clear" onclick="clearSig()">${ic('undo', 14, 2)}ล้าง</button></div></div>
    <p class="agree-txt">${kind === 'tech' ? 'ยืนยันว่ารายการงานและยอดเงินในรายงานนี้ถูกต้อง · ระบบแจ้งหัวหน้าทีมให้เซ็นอนุมัติในแอป' : 'อนุมัติรายงานยอดเงินนี้ · ลายเซ็นจะอยู่ใน PDF และแจ้งช่าง'}</p>
    <div class="err" id="psErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="psGo" onclick="submitPaySign('${kind}','${id}','${after}')">${ic('check', 16, 2.4)}${kind === 'tech' ? 'เซ็นและส่ง' : 'เซ็นอนุมัติ'}</button></div>`);
  initSigPad();
}
/* ลายเซ็นเป็น PNG ย่อเหลือกว้างไม่เกิน 520 px (ไฟล์เล็ก ใส่ PDF ได้คมพอ) */
function sigDataUrl() {
  const c = sig.c as HTMLCanvasElement, w = Math.min(520, c.width), o = document.createElement('canvas');
  o.width = w; o.height = Math.round(c.height * w / c.width); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
async function submitPaySign(kind: 'tech' | 'lead', id: string, after = '') {
  if (!sig?.ink) { $('psErr').textContent = 'กรุณาเซ็นชื่อในกรอบ'; return; }
  const [f, e] = payBounds(), m = techPay(id, f, e), s = sigDataUrl(), btn = $('psGo'); btn.disabled = true;
  if (kind === 'lead') { const r = payRepFor(id, f, e); if (!r) { btn.disabled = false; return; } if (!await call(`/pay-reports/${r.id}/sign`, { sig: s }, 'psErr')) { btn.disabled = false; return; } paySigs[r.id] = { ...(paySigs[r.id] || { techSig: '' }), leadSig: s }; }
  else { const d = await call('/pay-reports', { from: f, to: e, total: m.total, sig: s }, 'psErr'); if (!d) { btn.disabled = false; return; } paySigs[d.id] = { techSig: s, leadSig: null }; }
  closeModal(); toast(kind === 'tech' ? 'เซ็นแล้ว — แจ้งหัวหน้าทีมให้เซ็นอนุมัติแล้ว' : 'เซ็นอนุมัติแล้ว — แจ้งช่างแล้ว');
  await ensurePayReps(true);
  if (after === 'mail') sendPayMail(id);
}
/* เปิดรายงานยอดเงินที่เซ็นแล้ว (จากการแจ้งเตือน / รายการรอเซ็นของหัวหน้า) → เลือกช่วงวันที่ของรายงาน แล้วเปิดเอกสารพร้อมปุ่มเซ็นอนุมัติ */
async function openPayReport(rid: string) {
  await ensurePayReps(true); const r = payReps.find(x => x.id === String(rid)); if (!r) return toast('ไม่พบรายงานนี้ (อาจถูกลบแล้ว)');
  payFrom = r.from; payTo = r.to; payPick = 'start'; payTypes = { ...ALL_TYPES }; await ensureOtRange(true);
  await openRangeReport(r.user);
}
/* ส่งอีเมลรายงานถึง Support พร้อม PDF (Outlook ใส่ลายเซ็นอีเมลให้) · ช่วงวันที่และยอดรวมไฮไลต์ไว้ในเนื้อเมล */
async function sendPayMail(id: string) {
  const [f, e] = payBounds(); await ensureOtRange(true); await ensurePayReps(true);
  const r = payRepFor(id, f, e), m = techPay(id, f, e);
  if (currentUser.id === id && currentUser.role === 'technician' && (!r || r.total !== m.total)) return openPaySign('tech', id, 'mail');   // ช่างต้องเซ็นก่อน ลายเซ็นจะอยู่ใน PDF
  await loadPaySigs(r); toast('กำลังสร้าง PDF…', 4000);
  let buf: ArrayBuffer;
  try { buf = await htmlToPdf(`<div class="paper-doc">${workReportHtml(id, f, e, 'รายงานการปฏิบัติงาน', 'Work Report')}</div>`); } catch { return toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  const u = users[id], en = (s: string) => new Date(s + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), period = f === e ? en(f) : `${en(f)} – ${en(e)}`;
  const who = u?.engName || u?.name || nameOf(id), thb = (n: number) => `${num(n)} THB`;
  const body = ['Dear Support Team,', '', `Please find attached the work report of ${who} for the period below.`, '',
    `Name: ${who}`, `Period: ==${period}==`, `MA: ${m.ma.jobs.length} jobs · ${thb(m.ma.fee)}`, `Project: ${m.pjDays} days · ${thb(m.pj.total)}`, `Service: ${m.sv.jobs.length} jobs · ${thb(m.sv.fee)}`, `OT: ${m.ot ? `${m.ot.n} times · ${thb(m.ot.amt)}` : '-'}`, `Total: ==${thb(m.total)}==`,
    ...(r ? ['', `Signed by ${who}${r.leadId ? ` · approved by ${users[r.leadId]?.engName || nameOf(r.leadId)}` : ' · awaiting team leader approval'}`] : []), '', 'Best regards,', who].join('\n');
  const draft = { to: 'support@guru-itsolution.com', cc: '', subject: `Work Report — ${who} (${period})`, body }, name = `Work-Report_${f}_${e}.pdf`;
  const mailed = () => { if (r) api(`/pay-reports/${r.id}/mailed`, {}).then(() => ensurePayReps(true)).catch(() => {}); };
  if (isPhone()) { pjMailPending = { draft, buf, name, pid: '', day: '' }; mailed(); return pjPhoneReady(); }
  const emlName = `work-report-${Date.now().toString(36)}.eml`, blob = new Blob([await composeEml(draft, [{ name, buf }])], { type: 'message/rfc822' });
  if (deliverEml(blob, emlName, mailed, () => toast('เปิด Outlook อัตโนมัติไม่ได้ — ดับเบิลคลิกไฟล์ .eml ในรายการดาวน์โหลด', 9000))) return;
  mailed(); toast('ดาวน์โหลดร่างอีเมล (.eml) แล้ว — ดับเบิลคลิกเพื่อเปิดใน Outlook พร้อม PDF แนบ', 9000);
}
function monthReportHtml(id, ym) { const f = ym + '-01', e = lastDayOf(ym) > todayS() ? todayS() : lastDayOf(ym); return workReportHtml(id, f, e, 'รายงานการปฏิบัติงานประจำเดือน', 'Monthly Work Report', `<div class="p-no"><b>ประจำเดือน:</b> ${esc(monthLabel(ym))}</div>`); }
async function downloadRangePdf(id: string) {
  const [f, e] = payBounds(); toast('กำลังสร้าง PDF…', 4000); await ensureOtRange(true); await loadPaySigs(payRepFor(id, f, e));
  try { saveBlob(pdfBlob(await htmlToPdf(`<div class="paper-doc">${workReportHtml(id, f, e, 'รายงานการปฏิบัติงาน', 'Work Report', `<div class="p-no"><b>ช่วงวันที่:</b> ${esc(rngLabel(f, e))}</div>`)}</div>`)), `Work-Report_${f}_${e}.pdf`); toast('ดาวน์โหลด PDF แล้ว'); } catch { toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
async function openRangeReport(id: string) {
  const [f, e] = payBounds(); await ensureOtRange(true); await ensurePayReps(true);
  const r = payRepFor(id, f, e), total = techPay(id, f, e).total, mine = currentUser.id === id && currentUser.role === 'technician'; await loadPaySigs(r);
  const extra = mine && (!r || r.total !== total) ? `<button class="btn sm" onclick="closeDoc();openPaySign('tech','${id}')">${ic('pen', 15, 2)}เซ็น</button>` : r && !r.leadId && r.total === total && canLeadSign(id) ? `<button class="btn sm" onclick="closeDoc();openPaySign('lead','${id}')">${ic('pen', 15, 2)}เซ็นอนุมัติ</button>` : '';
  openDoc(`รายงานการปฏิบัติงาน ${rngLabel(f, e)} · ${nameOf(id)}`, workReportHtml(id, f, e, 'รายงานการปฏิบัติงาน', 'Work Report'), extra);
}
async function openMonthReport(id) {
  await ensureOts();
  const ym = payYm || curYm(); payFrom = ym + '-01'; payTo = lastDayOf(ym); await ensureOtRange(true);
  openDoc(`รายงานประจำเดือน ${monthLabel(ym)} · ${nameOf(id)}`, monthReportHtml(id, ym));
}
const skillTags = u => (u.skills || []).map(k => `<span class="tag">${ic(CATEGORIES[k]?.icon || 'help', 13, 2)}${CATEGORIES[k]?.label || k}</span>`).join('');
function renderTeam() {
  const all = techs();
  return pageHead('ทีมช่าง', `${all.length} คน · ${teams[currentUser.team] || teams.T1}`, canManageTeam(currentUser) ? ibtn('send', 'ส่งหาทุกคน', 'openMsgForm()') + ibtn('plus', 'เพิ่มช่าง', 'openTechForm()') : '')
  + (all.length ? `<div class="list">${all.map(x => { const s = techStats(x.id);
    return `<div class="tcard" onclick="openTech('${x.id}')" role="group" tabindex="0">
      <div class="tc-h">${avatarHtml(x, 44)}<div class="tc-t"><b>${esc(x.name)}</b><small>${s.open ? `${s.open} งานเปิด` : 'ว่าง'} · เสร็จ ${s.done} งาน${s.avg ? ` · ★ ${num(s.avg)}` : ''}</small></div></div>
      <div class="tc-f tc-f-wide">${skillTags(x) || '<span class="hint">ยังไม่ระบุความถนัด</span>'}</div>
      ${canManageTeam(currentUser) ? `<div class="row" onclick="event.stopPropagation()"><button class="btn sm" onclick="openMsgForm(['${x.id}'])">${ic('chat', 15, 2)}ส่งข้อความ</button>${x.email ? `<a class="btn sm" href="${teamsCall(x.email)}" target="_blank" rel="noopener">${ic('phone', 15, 2)}โทรผ่าน Teams</a>` : ''}</div>` : ''}</div>`; }).join('')}</div>` : empty('ยังไม่มีช่าง — กด + เพิ่มช่าง', 'team'));
}
// ลิงก์เปิดการโทรใน Microsoft Teams ไปหาช่างตามอีเมลที่ลงระบบ (msteams: เปิดแอปเดสก์ท็อปตรง ๆ)
const teamsCall = email => `msteams:/l/call/0/0?users=${encodeURIComponent(email)}`;
/* ส่งข้อความถึงช่าง: ids = รายคน · ไม่ส่ง = ทุกคน · ช่างเห็นเป็นแชท (แจ้งเตือนสีแดง) ตอบกลับไม่ได้ในนี้ */
let msgTo = 'all';
function openMsgForm(ids) {
  if (!canManageTeam(currentUser)) return;
  msgTo = ids || 'all';
  const label = ids ? esc(users[ids[0]]?.name || '') : `ช่างทุกคน (${techs().length} คน)`;
  openModal(`<div class="mh"><h3>ส่งข้อความ</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ถึง: ${label}</p>
    <label class="fl">ข้อความ <em>*</em><textarea id="msgText" rows="4" maxlength="500" placeholder="เช่น วันนี้ให้ไปชั้น 3 ก่อน 10 โมง"></textarea></label>
    <div class="err" id="msgErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="sendTeamMsg()">ส่งข้อความ</button></div>`);
}
async function sendTeamMsg() {
  const text = $('msgText').value.trim();
  if (!text) { $('msgErr').textContent = 'กรุณาพิมพ์ข้อความ'; return; }
  if (!await call('/team/message', { to: msgTo, text }, 'msgErr')) return;
  closeModal(); toast('ส่งข้อความแล้ว');
}
function openTech(id) { pushSheet({ t: 'tech', id }); }
/* หน้าข้อมูลช่าง/บริษัทลูกค้า: ส่วนต่าง ๆ เป็นแท็บ (จำแท็บตามรหัส) */
const subTab = {};
const paneTabs = (key, panes) => { const list = panes.filter(Boolean), cur = list.find(p => p.k === subTab[key]) || list[0];
  return `<div class="tbar tk-tabs">${textTabs(list.map(p => [p.k, p.l, p.n]), cur.k, 'setSubTab')}</div>${cur.body}`; };
function setSubTab(k) { const id = sheetStack.at(-1)?.id; if (id) subTab[id] = k; renderSheet(); }
function techDoneRow(x, uid = '') {
  const adm = !!uid && currentUser.role === 'admin' && !!x.report, out = !!uid && isExcl(x, uid);
  return `<div class="rrow${out ? ' excl' : ''}">
      <div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.report ? x.report.no : x.id}</span><span>${x.report ? fmtD(x.report.at) : ''}</span></div>
        <b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(siteLabel(x))}${x.report ? ' · ' + hrs(x.report.hours) : ''}</small>${x.report ? signBadge(x) : ''} ${x.rating ? starsHtml(x.rating.score, 12) : ''}</div>
      ${x.report ? `<button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}" title="ดูใบรายงาน">${ic('doc', 20, 1.8)}</button>` : ''}
      ${adm ? (out ? `<button class="btn sm" onclick="exclJob('${x.id}','${uid}',false)" title="คืนงานนี้กลับเข้าประวัติ/ยอดเงินของช่าง">${ic('undo', 14, 2)}คืน</button>` : `<button class="ibtn" onclick="exclJob('${x.id}','${uid}')" aria-label="เอางาน ${x.id} ออกจากประวัติ/ยอดเงินของช่างคนนี้" title="เอาออกจากประวัติ/ยอดเงินของช่างคนนี้">${ic('trash', 18, 1.8)}</button>`) : ''}</div>`;
}
function techSheet(id) {
  const x = users[id];
  if (!x || x.role !== 'technician' || x.removed || !canManageTeam(currentUser)) return [id, empty('ไม่พบข้อมูล', 'search')];
  const s = techStats(id), open = tickets.filter(t => techsOf(t).includes(id) && isOpen(t)).sort(byPriority), done = tickets.filter(t => techsOf(t).includes(id) && !isOpen(t)).sort((p, q) => String(q.report?.at || q.updated || '').localeCompare(String(p.report?.at || p.updated || ''))), pj = projects.filter(p => p.owner === id);
  return [x.name, `<div class="card profile-card">${avatarHtml(x, 88)}<h3 class="tk-title">${esc(x.name)}</h3><p class="hint">${ROLE_LABEL[x.role]} · ${teams[x.team] || ''}</p>
      ${x.phone ? `<a class="btn sm" href="tel:${esc(x.phone)}">${ic('phone', 15, 2)}${esc(x.phone)}</a>` : ''}</div>
    <h4 class="sec-h">ยอดเงิน <small class="muted">(ตัวเลขเดียวกับหน้า "ฉัน" ของช่าง)</small></h4>${payRangeCard(id)}
    <div class="kpis in-sheet"><div class="kpi"><b>${s.open}</b><span>งานเปิด</span></div><div class="kpi"><b>${s.done}</b><span>งานเสร็จ</span></div>
      <div class="kpi"><b>${s.avg ? '★ ' + num(s.avg) : '–'}</b><span>คะแนน</span></div><div class="kpi"><b>${pj.length}</b><span>โปรเจกต์</span></div></div>
    ${paneTabs(id, [{ k: 'jobs', l: 'งานที่ทำ', n: open.length, body: open.length ? list(open) : empty('ไม่มีงานค้าง') }, { k: 'done', l: 'เสร็จแล้ว', n: done.length, body: done.length ? `<div class="card">${done.map(x => techDoneRow(x, id)).join('')}</div>` : empty('ยังไม่มีงานที่เสร็จ', 'doc') }, { k: 'line', l: 'ทิกเก็ต LINE', n: lineTickets().filter(t => techsOf(t).includes(id)).length, body: lineHistHtml(id) }, pj.length && { k: 'pj', l: 'โปรเจกต์', n: pj.length, body: `<div class="list">${pj.map(projCard).join('')}</div>` }, { k: 'skill', l: 'ความถนัด', n: null, body: `<div class="card"><div class="badges">${skillTags(x) || '<span class="hint">ยังไม่ระบุ</span>'}</div></div>` }])}
    <div class="row"><button class="btn" onclick="openTechForm('${id}')">${ic('pen', 16, 2)}แก้ไข</button><button class="btn ghost-red" onclick="removeTech('${id}')">${ic('trash', 16, 2)}ลบช่าง</button></div>`];
}
/* รหัสผ่าน: บัญชีใหม่ต้องตั้งรหัสเริ่มต้น (แจ้งเจ้าของบัญชีเอง) · แก้ไขแล้วเว้นว่าง = ใช้รหัสเดิม */
const pwField = (id, isNew) => `<label class="fl">${isNew ? 'รหัสผ่านเริ่มต้น <em>*</em>' : 'ตั้งรหัสผ่านใหม่'}<input id="${id}" type="password" autocomplete="new-password" maxlength="200" placeholder="${isNew ? 'อย่างน้อย 8 ตัว — แจ้งเจ้าของบัญชีเอง' : 'เว้นว่าง = ใช้รหัสเดิม'}"></label>`;
const pwErr = (v, isNew) => (isNew || v) && v.length < 8 ? 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว' : '';
// ข้อมูลบัญชีที่ส่งให้ server — ส่งครบทุกช่องเพราะ server บันทึกทั้งแถว
const userBody = x => ({ name: x.name, email: x.email, role: x.role, phone: x.phone || '', team: x.team || '', skills: x.skills || [], nick: x.nick || '',
  customerId: x.customer || '', siteId: x.siteId || '', approver: !!x.approver, removed: !!x.removed });
let techPhoto = null;
async function techPhotoPick(input) {
  const f = input.files[0]; input.value = '';
  if (!f) return;
  try { techPhoto = await compressPhoto(f); $('techPh').innerHTML = `<img src="${PHOTOS[techPhoto]}" alt="">`; } catch { toast('เปิดไฟล์รูปนี้ไม่ได้'); }
}
function openTechForm(id) {
  if (!canManageTeam(currentUser)) return;
  const x = id ? users[id] : null; techPhoto = null;
  openModal(`<div class="mh"><h3>${x ? 'แก้ไขข้อมูลช่าง' : 'เพิ่มช่าง'}</h3>${xbtn()}</div>
    <button type="button" class="join-photo" onclick="$('techFile').click()"><i id="techPh">${x?.photo && PHOTOS[x.photo] ? `<img src="${PHOTOS[x.photo]}" alt="">` : ic('camera', 28, 1.7)}</i>รูปโปรไฟล์</button>
    <input type="file" id="techFile" accept="image/*" hidden onchange="techPhotoPick(this)">
    <label class="fl">ชื่อ <em>*</em><input id="tName" maxlength="60" value="${esc(x?.name || '')}"></label>
    <label class="fl">ชื่อเล่น (เก็บไว้เฉย ๆ ระบบแสดงชื่อจริง)<input id="tNick" maxlength="20" value="${esc(x?.nick || '')}"></label>
    ${emailField('tEmail', x?.email)}
    <label class="fl">เบอร์โทร <em>*</em><input id="tPhone" type="tel" inputmode="tel" maxlength="15" value="${esc(x?.phone || '')}"></label>
    ${pwField('tPw', !x)}
    <div class="fl">ถนัดงาน<div class="catpick">${Object.entries(CATEGORIES).filter(([k]) => k !== 'other').map(([k, c]) =>
      `<label><input type="checkbox" name="skill" value="${k}" ${x?.skills?.includes(k) ? 'checked' : ''}><span>${ic(c.icon, 18)}${c.label}</span></label>`).join('')}</div></div>
    <div class="err" id="tErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveTech(${x ? `'${id}'` : ''})">บันทึก</button></div>`);
}
async function saveTech(id, reopen = false) {
  const u = currentUser; if (!canManageTeam(u)) return;
  const name = $('tName').value.trim(), email = normEmail($('tEmail').value), phone = $('tPhone').value.replace(/[\s-]/g, ''), pw = $('tPw').value;
  const skills = [...document.querySelectorAll<HTMLInputElement>('input[name=skill]:checked')].map(i => i.value);
  const dup = validEmail(email) && Object.values<any>(users).find(x => x.email === email && x.id !== id);   // รวมบัญชีที่ปิดไว้ (ยังถือครองอีเมลอยู่)
  if (dup) { $('tErr').innerHTML = emailTakenHtml(dup, `saveTech('${dup.id}',true)`); return; }
  const err = !name ? 'กรุณากรอกชื่อ' : emailErr(email, id) || (!validPhone(phone) ? 'เบอร์โทรไม่ถูกต้อง' : phoneTaken(phone, id) ? 'เบอร์นี้มีในระบบแล้ว' : pwErr(pw, !id));
  if (err) { $('tErr').textContent = err; return; }
  const x = id ? users[id] : { role: 'technician', team: u.team || 'T1' };
  const body = { ...userBody({ ...x, name, nick: $('tNick').value.trim(), email, phone, skills }), ...(reopen ? { removed: false } : {}), password: pw, photo: techPhoto ? PHOTOS[techPhoto] : undefined };
  const commit = async errId => {
    if (!await call(id ? `/users/${id}` : '/users', body, errId)) return;
    closeModal(); toast(id ? 'บันทึกแล้ว' : `เพิ่ม ${name} แล้ว — เข้าสู่ระบบด้วย ${email}`); renderAll();
  };
  if (id && pw) return confirmModal(`ยืนยันตั้งรหัสผ่านใหม่ให้ ${esc(name)}`, [`บัญชี: <b>${esc(email)}</b>`, ...['รหัสผ่านใหม่ใช้ได้ทันที', 'เครื่องที่เจ้าของบัญชีเข้าสู่ระบบไว้จะถูกออกจากระบบ', 'ระบบจะแจ้งเตือนเจ้าของบัญชีและบันทึกประวัติว่าใครเป็นคนตั้ง']], 'ยืนยันและบันทึก', commit);
  return commit('tErr');
}
/* ลบ = ปิดบัญชี (เก็บประวัติงานเดิมไว้) และต้องย้ายงาน/โปรเจกต์ที่ค้างก่อน ไม่ให้งานลูกค้าหลุด */
function removeTech(id) {
  const x = users[id]; if (!x || !canManageTeam(currentUser)) return;
  const busy = techLoad(id) + projects.filter(p => p.owner === id && pct(p) < 100).length;
  if (busy) return toast(`${x.name} มีงาน/โปรเจกต์ค้าง ${busy} รายการ — ย้ายให้คนอื่นก่อนจึงลบได้`);
  openModal(`<div class="mh"><h3>ลบ ${esc(x.name)}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ช่างคนนี้จะเข้าระบบไม่ได้อีก ประวัติงานเดิมยังอยู่ครบ</p>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmRemoveTech('${id}')">ลบช่าง</button></div>`);
}
async function confirmRemoveTech(id) {
  const x = users[id]; if (!x || !canManageTeam(currentUser) || techLoad(id)) return;
  if (!await call(`/users/${id}`, userBody({ ...x, removed: true }))) return;
  closeModal(); closeSheet(); toast(`ลบ ${x.name} แล้ว`); renderAll();
}

/* ---------- แนะนำหมวดงานจากข้อความลูกค้า (ใช้จับคู่ช่างที่ถนัด) ---------- */
const CAT_WORDS = { printer: ['พิมพ์', 'ปริ้น', 'printer', 'หมึก'], network: ['เน็ต', 'wifi', 'ไวไฟ', 'เครือข่าย', 'lan'], account: ['รหัส', 'password', 'vpn', 'ล็อกอิน', 'login', 'อีเมล'],
  cctv: ['กล้อง', 'cctv', 'nvr'], install: ['ติดตั้ง', 'ลงโปรแกรม'], repair: ['เสีย', 'ซ่อม', 'จอ', 'เปิดไม่ติด', 'ค้าง', 'พัง'] };
const guessCategory = text => { const s = String(text).toLowerCase(); return Object.keys(CAT_WORDS).find(k => CAT_WORDS[k].some(w => s.includes(w))) || 'other'; };
console.assert(guessCategory('เครื่องพิมพ์ชั้น 2 พิมพ์ไม่ออก') === 'printer' && guessCategory('ติดตั้งกล้องหน้าร้าน') === 'cctv' && guessCategory('สวัสดี') === 'other', 'guessCategory');

/* ---------- GPS: ระยะทางและเวลาถึงโดยประมาณ ---------- */
const toRad = d => d * Math.PI / 180;
function kmBetween([a, b], [c, d]) { const h = Math.sin(toRad(c - a) / 2) ** 2 + Math.cos(toRad(a)) * Math.cos(toRad(c)) * Math.sin(toRad(d - b) / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); }
console.assert(kmBetween([13.75, 100.5], [13.75, 100.5]) === 0 && Math.abs(kmBetween([0, 0], [0, 1]) - 111.19) < .1, 'kmBetween');
// shortcut: ระยะเส้นตรง ×1.3 และความเร็วเมืองคงที่ 25 กม./ชม. — ใช้ Directions API (Google/Longdo) เมื่อต้องการตามถนนและการจราจรจริง
function eta(m) {
  const s = siteById(m.siteId); if (!s?.lat || !m.posLL) return null;
  const km = kmBetween(m.posLL, [s.lat, s.lng]) * 1.3;
  return { km, min: Math.max(1, Math.round(km / 25 * 60)) };
}
const etaText = e => !e ? '' : e.km < .1 ? 'ถึงที่หมายแล้ว' : `อีก ${num(e.km)} กม. · ประมาณ ${e.min} นาที`;
/* แปลงพิกัดเป็นตำแหน่งบนแผนที่จำลอง: จุดเริ่ม (15,80) → ที่หมาย (85,20) */
function mapXY(m, ll) {
  const s = siteById(m.siteId), a = m.startLL;
  return [15 + 70 * (ll[1] - a[1]) / ((s.lng - a[1]) || 1), 80 - 60 * (ll[0] - a[0]) / ((s.lat - a[0]) || 1)];
}

/* ---------- โน้ตส่วนตัวของแต่ละบัญชี ---------- */
// shortcut: โน้ตเก็บในเบราว์เซอร์เครื่องนี้ — ย้ายไปเก็บที่ server เมื่อต้องเปิดจากหลายเครื่อง
const notesKey = () => `gitsd-notes-${currentUser.id}`;
/* วิธีใช้งานสั้น ๆ ตามบทบาท (ไม่มีเอกสารอื่น — เปิดจากหน้า ฉัน) */
const HELP_STEPS: Record<string, string[]> = {
  customer: ['กดปุ่ม "แจ้งปัญหา" เล่าอาการสั้น ๆ แนบรูปได้ แล้วส่ง', 'ติดตามสถานะที่หน้า "งานของฉัน" ทีมงานจะติดต่อกลับและนัดวันเข้าไป', 'เมื่อช่างทำเสร็จ จะมีรายการ "รอคุณเซ็นรับ" — ตรวจงานแล้วเซ็นรับและให้คะแนน', 'ติดต่อทีมงานหรือร้องเรียนได้จากปุ่มบนหน้าแรก', 'เปิดแจ้งเตือนในหน้า ฉัน > ตั้งค่า จะได้ไม่พลาดความคืบหน้า'],
  technician: ['งานที่ได้รับมอบหมายอยู่ที่หน้าแรก กดเปิดดูรายละเอียดและกดเริ่มงาน', 'บันทึกความคืบหน้าและแนบรูประหว่างทำงานได้ที่หน้างานนั้น', 'ทำเสร็จกด "ทำเสร็จ" กรอกใบรายงาน แล้วให้ลูกค้าเซ็นบนเครื่อง หรือส่งให้เซ็นในแอป', 'หลังออกใบรายงาน ต้องกดส่งอีเมลยืนยันถึงลูกค้า ระบบแนบ PDF ให้', 'ค่าน้ำมัน/ทางด่วน: กด "แนบสลิป" ในหน้า ฉัน ดูสรุปรายสัปดาห์และสถานะอนุมัติได้ที่เดียวกัน'],
  manager: ['งานใหม่ที่ยังไม่มีผู้รับอยู่ที่หน้าแรก กด "มอบหมาย" เลือกช่างและวันนัดในขั้นตอนเดียว', 'สร้างงานเองด้วยปุ่ม "สร้างงาน" เลือกประเภท งานช่าง/บริการ MA หรือโปรเจกต์ ได้ในฟอร์มเดียว', 'อนุมัติใบเบิกค่าเดินทางที่ สรุปผล > เบี้ยเลี้ยงช่าง (ดูรายสัปดาห์หรือรายเดือน ส่งออก CSV ได้)', 'อุปกรณ์ลูกค้า: ดูสเปคและสร้างรายงาน PDF เลือกเฉพาะเครื่องที่ต้องดูแลได้', 'ลบงานหรือบริษัทแล้วกู้คืนได้ในถังขยะภายใน 30 วัน (หน้า ฉัน)']
};
function openHelp() {
  const steps = HELP_STEPS[isManager(currentUser) ? 'manager' : currentUser.role] || HELP_STEPS.customer;
  openModal(`<div class="mh"><h3>วิธีใช้งาน · ${ROLE_LABEL[currentUser.role]}</h3>${xbtn()}</div><ol class="helplist">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="row end"><button class="btn primary" onclick="closeModal()">เข้าใจแล้ว</button></div>`);
}
/* เครื่องมือ (หน้า "ฉัน" ของทีมงาน): ลิงก์/ไฟล์ ≤ 50 MB ไว้ใช้งาน — ส่วนกลางของทีม (หัวหน้า/ผู้ดูแลจัดการ) และส่วนตัว */
let toolList: any[] | null = null, toolTab = 'team', toolErr = '', toolFiles: { name: string; size: number; file: File }[] = [], toolMode = 'link';
const TOOL_BATCH = 30;   // เลือกไฟล์ได้ครั้งละหลายไฟล์ (แต่ละไฟล์ไม่เกิน 50 MB · อัปโหลดทีละไฟล์)
const TOOL_MAX = 50 * 1024 * 1024;   // ไฟล์ละไม่เกิน 50 MB (ตรงกับ server)
const toolSize = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
async function openTools() {
  if (!isStaff(currentUser)) return;
  toolFiles = []; toolMode = 'link'; toolErr = '';
  if (!toolList) { try { toolList = (await api('/tools')).tools; } catch (e) { toolList = []; toolErr = e.message === 'migration_needed' ? 'ยังไม่ได้เปิดใช้ตารางเครื่องมือ — ให้ผู้ดูแลรันไฟล์ migration 022' : e.message; } }
  renderTools();
}
function renderTools() {
  const u = currentUser, mgr = isManager(u), list = (toolList || []).filter(t => t.scope === toolTab), canAdd = toolTab === 'user' || mgr;
  const item = t => `<div class="trow jrow tool-r"><i class="tool-ic">${ic(t.url ? 'link' : 'note', 20, 1.8)}</i><div class="tr-m"><b>${esc(t.title)}</b><small>${t.url ? esc(t.url.replace(/^https?:\/\//, '').slice(0, 60)) : esc(t.fileName || '')} · ${t.url ? 'ลิงก์' : toolSize(t.fileSize || 0)}</small></div>
    ${t.url ? `<a class="btn sm" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">เปิด</a>` : `<a class="btn sm" href="/api/tools/${t.id}/file" download>${ic('download', 15, 2)}ดาวน์โหลด</a>`}
    ${t.scope === 'user' || mgr ? ibtn('trash', 'ลบ', `delTool('${t.id}')`) : ''}</div>`;
  openModal(`<div class="mh"><h3>เครื่องมือ</h3>${xbtn()}</div>
    <div class="seg" role="tablist"><button role="tab" aria-selected="${toolTab === 'team'}" class="${toolTab === 'team' ? 'on' : ''}" onclick="setToolTab('team')">ส่วนกลางของทีม</button><button role="tab" aria-selected="${toolTab === 'user'}" class="${toolTab === 'user' ? 'on' : ''}" onclick="setToolTab('user')">ส่วนตัว</button></div>
    <p class="hint" style="margin:8px 0 10px">${toolTab === 'team' ? (mgr ? 'ทีมงานทุกคนเห็น — คุณเพิ่มและลบได้' : 'หัวหน้าทีมและผู้ดูแลเป็นคนเพิ่ม — ทุกคนเปิดใช้ได้') : 'เห็นเฉพาะคุณ'}</p>
    ${toolErr ? `<div class="err" role="alert" style="display:block">${esc(toolErr)}</div>` : ''}
    ${list.length ? `<div class="card">${list.map(item).join('')}</div>` : empty(toolTab === 'team' ? 'ยังไม่มีเครื่องมือส่วนกลาง' : 'ยังไม่มีเครื่องมือส่วนตัว', 'tool')}
    ${canAdd && !toolErr.startsWith('ยังไม่ได้เปิด') ? `<h4 class="sec-h" style="margin:16px 0 6px">เพิ่มเครื่องมือ</h4>
      <label class="fl">ชื่อ <em>*</em><input id="tlTitle" maxlength="100" placeholder="เช่น ไดรเวอร์เครื่องพิมพ์ HP"></label>
      <div class="seg" role="tablist" style="margin-bottom:8px"><button role="tab" aria-selected="${toolMode === 'link'}" class="${toolMode === 'link' ? 'on' : ''}" onclick="setToolMode('link')">ลิงก์</button><button role="tab" aria-selected="${toolMode === 'file'}" class="${toolMode === 'file' ? 'on' : ''}" onclick="setToolMode('file')">ไฟล์ (ไม่เกิน 50 MB)</button></div>
      ${toolMode === 'link' ? `<label class="fl">ลิงก์ <em>*</em><input id="tlUrl" type="url" inputmode="url" maxlength="1000" placeholder="https://…"></label>`
        : `${toolFiles.length ? `<div class="tool-files">${toolFiles.map((x, i) => `<span class="tool-f">${ic('note', 14, 2)}<b>${esc(x.name)}</b><small>${toolSize(x.size)}</small><button type="button" onclick="toolFiles.splice(${i},1);keepToolTitle(renderTools)" aria-label="เอาไฟล์ ${esc(x.name)} ออก">${ic('x', 12, 2.4)}</button></span>`).join('')}</div>` : ''}
          <label class="btn block">${ic('plus', 16, 2)}${toolFiles.length ? `เลือกเพิ่ม (${toolFiles.length} ไฟล์)` : 'เลือกไฟล์ (เลือกได้หลายไฟล์)'}<input type="file" multiple hidden onchange="pickToolFile(this)"></label>
          <p class="hint" style="margin:6px 0 0">ไฟล์ละไม่เกิน 50 MB · ครั้งละไม่เกิน ${TOOL_BATCH} ไฟล์ · หลายไฟล์ = ใช้ชื่อไฟล์เป็นชื่อเครื่องมือ</p>`}
      <div class="err" id="tlErr" role="alert"></div>
      <div class="row end"><button class="btn primary" id="tlGo" onclick="addTool()">${ic('plus', 16, 2)}เพิ่ม</button></div>` : ''}`);
}
function setToolTab(k: string) { toolTab = k; toolFiles = []; toolMode = 'link'; renderTools(); }
const readDataUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('อ่านไฟล์ไม่ได้')); r.readAsDataURL(f); });
function keepToolTitle(fn: () => void) { const t = ($('tlTitle') as HTMLInputElement)?.value || ''; fn(); const el = $('tlTitle') as HTMLInputElement; if (el) el.value = t; }
function setToolMode(k: string) { const t = ($('tlTitle') as HTMLInputElement)?.value || ''; toolMode = k; renderTools(); ($('tlTitle') as HTMLInputElement).value = t; }
async function pickToolFile(input: HTMLInputElement) {
  const fs0 = [...(input.files || [])]; input.value = ''; if (!fs0.length) return;
  const big = fs0.filter(f => f.size > TOOL_MAX), ok = fs0.filter(f => f.size <= TOOL_MAX).slice(0, Math.max(0, TOOL_BATCH - toolFiles.length));
  for (const f of ok) toolFiles.push({ name: f.name, size: f.size, file: f });   // อ่านไฟล์ตอนอัปโหลดทีละไฟล์ (ไม่โหลดไฟล์ใหญ่ทั้งหมดเข้าหน่วยความจำพร้อมกัน)
  toolMode = 'file';
  keepToolTitle(() => { renderTools(); const el = $('tlTitle') as HTMLInputElement; if (el && !el.value && toolFiles.length === 1) el.value = toolFiles[0].name.replace(/\.[^.]+$/, ''); });
  const skip = fs0.length - ok.length - big.length;
  if (big.length || skip > 0) $('tlErr').textContent = [big.length && `ข้าม ${big.length} ไฟล์ที่ใหญ่เกิน 50 MB (${big.map(f => f.name).slice(0, 3).join(', ')}) — ใช้ลิงก์ Google Drive/OneDrive แทน`, skip > 0 && `ครั้งละไม่เกิน ${TOOL_BATCH} ไฟล์`].filter(Boolean).join(' · ');
}
async function addTool() {
  const title = ($('tlTitle') as HTMLInputElement).value.trim(), url = ($('tlUrl') as HTMLInputElement)?.value.trim(), file = toolMode === 'file';
  const err = file ? (toolFiles.length ? (toolFiles.length === 1 && !title ? 'กรอกชื่อเครื่องมือ' : '') : 'เลือกไฟล์ก่อน') : !title ? 'กรอกชื่อเครื่องมือ' : !/^https?:\/\/\S+$/i.test(url || '') ? 'ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://' : '';
  if (err) { $('tlErr').textContent = err; return; }
  const btn = $('tlGo'); btn.setAttribute('disabled', '');
  if (!file) { if (!await call('/tools', { scope: toolTab, title, url }, 'tlErr')) { btn.removeAttribute('disabled'); return; } toolList = null; toast('เพิ่มเครื่องมือแล้ว'); return openTools(); }
  // หลายไฟล์: อัปโหลดทีละไฟล์ ชื่อ = ชื่อไฟล์ (ไฟล์เดียว = ชื่อที่กรอก) · ไฟล์ที่ไม่ผ่านยังค้างไว้ให้ลองใหม่
  const left: typeof toolFiles = [], errs: string[] = []; let done = 0;
  for (const [i, x] of toolFiles.entries()) {
    btn.innerHTML = `${ic('clock', 16, 2)}กำลังอัปโหลด ${i + 1}/${toolFiles.length}…`;
    try { await api('/tools', { scope: toolTab, title: (toolFiles.length === 1 && title ? title : x.name.replace(/\.[^.]+$/, '') || x.name).slice(0, 100), file: { name: x.name, data: await readDataUrl(x.file) } }); done++; }
    catch (e) { left.push(x); errs.push(`${x.name}: ${e.message}`); if (e.code === 'too_many') { left.push(...toolFiles.slice(i + 1)); break; } }
  }
  toolFiles = left; toolList = null;
  if (done) toast(`เพิ่มไฟล์แล้ว ${done} ไฟล์`);
  await openTools(); toolFiles = left;
  if (errs.length) { toolMode = 'file'; renderTools(); $('tlErr').textContent = `ไม่สำเร็จ ${errs.length} ไฟล์ — ${errs.slice(0, 2).join(' · ')}`; }
}
function delTool(id: string) {
  const t = (toolList || []).find(x => x.id === id); if (!t) return;
  confirmDo(`ลบเครื่องมือ "${t.title}"?`, t.scope === 'team' ? 'ทีมงานทุกคนจะไม่เห็นรายการนี้อีก' : 'รายการนี้จะหายจากรายการของคุณ', async () => {
    if (!await call(`/tools/${id}/delete`, {}, 'cfErr')) return;
    toolList = null; toast('ลบแล้ว'); openTools();
  }, () => renderTools());
}
function openNotes() {
  const notes = store.get(notesKey(), []);
  openModal(`<div class="mh"><h3>โน้ตส่วนตัว</h3>${xbtn()}</div><p class="hint" style="margin:0 0 10px">เห็นเฉพาะคุณ</p>
    ${voiceBox('noteText', 'rows="3" maxlength="2000" placeholder="จดอะไรก็ได้…" aria-label="โน้ตใหม่"')}
    <div class="crow">${voiceBtn('noteText')}<span class="sp"></span><button class="btn primary sm" onclick="addNote()">${ic('plus', 16, 2)}บันทึก</button></div>
    ${notes.length ? `<div class="list dense" style="margin-top:14px">${notes.map((n, i) => `<div class="trow jrow"><div class="tr-m"><b class="note-txt">${esc(n.text)}</b><small>${fmt(new Date(n.at))}</small></div>${ibtn('trash', 'ลบโน้ต', `delNote(${i})`)}</div>`).join('')}</div>` : empty('ยังไม่มีโน้ต', 'note')}`);
}
function addNote() {
  const t = $('noteText').value.trim(); if (!t) return;
  stopVoice(); const notes = store.get(notesKey(), []); notes.unshift({ text: t, at: Date.now() }); store.set(notesKey(), notes); openNotes();
}
/* หน้าต่างยืนยันก่อนลบ (window.confirm ถูกบล็อกในหน้าต่างแอป): ยกเลิก = กลับหน้าเดิม · ยืนยัน = ทำต่อ (ถ้าล้มจะแจ้งในหน้าต่างนี้) */
let cfAct: { yes: () => any; back?: () => any } | null = null;
function confirmDo(title: string, text: string, yes: () => any, back?: () => any, label = 'ลบ') {
  cfAct = { yes, back };
  openModal(`<div class="mh"><h3>${esc(title)}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(text)}</p><div class="err" id="cfErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="confirmNo()">ยกเลิก</button><button class="btn primary danger-btn" onclick="confirmYes()">${esc(label)}</button></div>`);
}
function confirmNo() { const b = cfAct?.back; cfAct = null; if (b) b(); else closeModal(); }
async function confirmYes() { const a = cfAct; cfAct = null; if (a) await a.yes(); }
function delNote(i) {
  confirmDo('ลบโน้ตนี้?', 'ลบแล้วกู้คืนไม่ได้', () => { const notes = store.get(notesKey(), []); notes.splice(i, 1); store.set(notesKey(), notes); openNotes(); }, () => openNotes());
}

/* ---------- โปรเจกต์: ทีมช่าง (หลายคน) + ความคืบหน้าตามขั้นตอน (บันทึกเวลาที่ติ๊กเสร็จ) ---------- */
const pct = p => p.tasks.length ? Math.round(p.tasks.filter(x => x.done).length / p.tasks.length * 100) : 0;
const pjTechs = p => (p.techs?.length ? p.techs : p.owner ? [p.owner] : []);
const isUrl = v => /^https?:\/\/\S+$/i.test(v || '');
const pjPlace = p => siteById(p.siteId)?.name || (p.location ? (isUrl(p.location) ? 'ลิงก์แผนที่' : p.location) : '');
/* โปรเจกต์ถึงกำหนดวันนี้ (หรือเลยกำหนด) และยังไม่เสร็จ: จุดแดงที่การ์ดและเลขที่เมนูโปรเจกต์ (ทีมงานเท่านั้น) */
const pjDueToday = p => isStaff(currentUser) && pct(p) < 100 && p.due.toLocaleDateString('sv') <= new Date().toLocaleDateString('sv');
const projCard = p => `<div class="tcard${pjDueToday(p) ? ' tkun' : ''}" onclick="openProject('${p.id}')" role="group" tabindex="0">
  <div class="tc-h"><i class="tc-ic cat-${CATEGORIES[p.category] ? p.category : 'other'}">${ic(pjCatIcon(p.category), 22, 1.7)}</i><div class="tc-t"><b>${esc(p.name)}</b><small>${esc([brOf(p) ? brLabel(brOf(p)) : '', pjCatLabel(p.category), p.customer ? custName(p.customer) : '', pjPlace(p)].filter(Boolean).join(' · ') || 'ไม่ระบุสถานที่')}</small></div><b class="pct">${pct(p)}%</b></div>
  <div class="pbar" role="progressbar" aria-label="ความคืบหน้า ${pct(p)}%" aria-valuenow="${pct(p)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(p)}%"></i></div>
  <div class="tc-f"><span class="tag pj-who">${ic('user', 13, 2)}${esc(pjTechs(p).map(shortOf).join(', ') || '-')}</span><span class="tag ${p.due < new Date() && pct(p) < 100 ? 'warn' : ''}">${ic('clock', 13, 2)}กำหนด ${fmtD(p.due)}</span></div></div>`;
/* ---------- สาขา (ทั่วไป ไม่ผูกบริษัท): เมนูสามขีด → จัดการสาขา · โปรเจกต์เลือกสาขาได้ แตะชื่อสาขาเพื่อดูโปรเจกต์ของสาขานั้น ---------- */
const brOf = p => (p?.branch ? branches.find(b => b.id === p.branch) : null);
const brLabel = (b: any) => (/^สาขา/.test(b.name.trim()) ? b.name.trim() : `สาขา ${b.name.trim()}`);   // ชื่อที่ขึ้นต้นด้วย "สาขา" อยู่แล้ว ไม่ต้องเติมซ้ำ
const brProjects = (id: string) => projects.filter(p => p.branch === id && canSeeProject(currentUser, p));
/* ลูกค้าในสาขา (migration 048 · เจ้าของสั่ง 1 ธ.ค. 2026): ลูกค้า 1 บริษัทอยู่ได้ 1 สาขา · หัวหน้าทีม/ผู้ดูแลเพิ่มลูกค้าที่มีอยู่ หรือสร้างลูกค้าใหม่เข้าสาขาได้ */
/* ช่างเห็นเฉพาะลูกค้าในสาขาที่ตัวเองเคยทำงานให้ (เป็นช่างในงาน/โปรเจกต์) หรือรับผิดชอบงาน MA — ลูกค้าอื่นในสาขาไม่แสดง (เจ้าของสั่ง 1 ธ.ค. 2026) */
const techServes = (u, cid: string) => maCust.includes(cid) || tickets.some(t => t.customer === cid && (t.assignee === u.id || t.techs?.includes(u.id))) || projects.some(p => p.customer === cid && pjTechs(p).includes(u.id));
const brCustomers = (id: string) => Object.values(customers).filter((c: any) => c.branch === id && !c.lite && (currentUser.role !== 'technician' || techServes(currentUser, c.id))).sort((a: any, b: any) => a.name.localeCompare(b.name, 'th')) as any[];
let partnerBranchAfter = '';   // สร้างลูกค้าใหม่จากหน้าสาขา: บันทึกเสร็จแล้วใส่เข้าสาขานี้ให้เลย
function newCustInBranch(id: string) { openPartnerForm(''); partnerBranchAfter = id; }
let brPickSel = new Set<string>();
function openBranchCustPick(id: string) {
  const b = branches.find(x => x.id === id); if (!b || !isManager(currentUser)) return;
  brPickSel = new Set();
  openModal(`<div class="mh"><h3>เพิ่มลูกค้าเข้า ${esc(b.name)}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 6px">เลือกลูกค้าที่มีอยู่ (เลือกได้หลายบริษัท) · ลูกค้าที่อยู่สาขาอื่นจะย้ายมาสาขานี้</p>
    <div class="searchbox">${ic('search', 18)}<input id="brcQ" type="search" placeholder="ค้นหาชื่อบริษัท" oninput="brPickList('${id}')" aria-label="ค้นหาลูกค้า"></div>
    <div class="tech-opts brc-opts" id="brcList"></div>
    <div class="err" id="brcErr" role="alert"></div>
    <div class="row end" style="flex-wrap:wrap"><button class="btn" onclick="closeModal();newCustInBranch('${id}')">${ic('plus', 15, 2.2)}ลูกค้าใหม่</button><button class="btn primary" id="brcGo" onclick="saveBranchCust('${id}')" disabled>เพิ่มเข้าสาขา</button></div>`);
  brPickList(id); focusLater('brcQ');
}
function brPickList(id: string) {
  const q = (($('brcQ') as HTMLInputElement)?.value || '').trim().toLowerCase();
  const l = Object.values(customers).filter((c: any) => !c.lite && c.branch !== id && (!q || `${c.name} ${c.engName || ''} ${c.shortName || ''}`.toLowerCase().includes(q))).sort((a: any, b: any) => a.name.localeCompare(b.name, 'th')).slice(0, 200) as any[];
  $('brcList').innerHTML = l.map(c => { const ob = c.branch ? branches.find(x => x.id === c.branch) : null;
    return `<label class="tchk"><input type="checkbox" value="${c.id}" ${brPickSel.has(c.id) ? 'checked' : ''} onchange="brPickToggle(this)"><b>${esc(c.name)}</b><small>${ob ? `อยู่ ${esc(ob.name)}` : 'ยังไม่มีสาขา'}</small></label>`; }).join('')
    || `<p class="hint" style="margin:8px 0">${q ? 'ไม่พบบริษัทนี้ — กด "ลูกค้าใหม่" เพื่อเพิ่ม' : 'ลูกค้าทุกบริษัทอยู่ในสาขานี้แล้ว'}</p>`;
}
function brPickToggle(el: HTMLInputElement) { el.checked ? brPickSel.add(el.value) : brPickSel.delete(el.value); const go = $('brcGo') as HTMLButtonElement; go.disabled = !brPickSel.size; go.textContent = brPickSel.size ? `เพิ่มเข้าสาขา (${brPickSel.size})` : 'เพิ่มเข้าสาขา'; }
async function saveBranchCust(id: string) {
  if (!brPickSel.size) return;
  const r = await call(`/branches/${id}/customers`, { add: [...brPickSel] }, 'brcErr'); if (!r) return;
  closeModal(); toast(`เพิ่มลูกค้าเข้าสาขาแล้ว ${r.added} บริษัท`); renderAll(); if (sheetStack.length) renderSheet();
}
function removeBranchCust(id: string, cid: string) {
  const b = branches.find(x => x.id === id); if (!b || !isManager(currentUser)) return;
  openModal(`<div class="mh"><h3>เอาออกจากสาขา</h3>${xbtn()}</div><p>เอา <b>${esc(custName(cid))}</b> ออกจาก ${esc(b.name)}? (ข้อมูลลูกค้าไม่ถูกลบ)</p><div class="err" id="cfErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn danger" onclick="doRemoveBranchCust('${id}', '${cid}')">เอาออก</button></div>`);
}
async function doRemoveBranchCust(id: string, cid: string) {
  if (!await call(`/branches/${id}/customers`, { remove: [cid] }, 'cfErr')) return;
  closeModal(); toast('เอาลูกค้าออกจากสาขาแล้ว'); renderAll(); if (sheetStack.length) renderSheet();
}
function openBranches() {
  const u = currentUser, mgr = isManager(u), none = projects.filter(p => !p.branch && canSeeProject(u, p)).length;
  openModal(`<div class="mh"><h3>สาขา</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${branches.length} สาขา · แตะเพื่อดูโปรเจกต์ของสาขา${mgr ? ' · เลือกสาขาให้โปรเจกต์ได้ที่ฟอร์มโปรเจกต์' : ''}</p>
    ${branches.length ? `<div class="br-list">${branches.map(b => { const ps = brProjects(b.id), act = ps.filter(p => pct(p) < 100).length;
      return `<button class="trow" onclick="closeModal();openBranch('${b.id}')"><i class="br-ic">${ic('f:flag', 18, 2)}</i><div class="tr-m"><b>${esc(b.name)}</b><small>${brCustomers(b.id).length ? `ลูกค้า ${brCustomers(b.id).length} · ` : ''}${ps.length ? `โปรเจกต์ ${ps.length}${act ? ` · กำลังทำ ${act}` : ''}` : 'ยังไม่มีโปรเจกต์'}${b.address ? ' · ' + esc(b.address) : ''}</small></div>${ic('right', 16, 2)}</button>`; }).join('')}</div>`
      : empty('ยังไม่มีสาขา' + (mgr ? ' — กด "เพิ่มสาขา"' : ''), 'f:flag')}
    ${none ? `<p class="hint" style="margin:8px 0 0">โปรเจกต์ที่ยังไม่ระบุสาขา ${none} โปรเจกต์</p>` : ''}
    <div class="row end" style="margin-top:12px"><button class="btn" onclick="closeModal()">ปิด</button>${mgr ? `<button class="btn primary" onclick="openBranchForm()">${ic('plus', 16, 2.2)}เพิ่มสาขา</button>` : ''}</div>`);
}
function openBranch(id: string) { if (branches.some(b => b.id === id)) pushSheet({ t: 'branch', id }); }
function branchSheet(id: string) {
  const b = branches.find(x => x.id === id); if (!b) return [id, empty('ไม่พบสาขา', 'search')];
  const ps = brProjects(id), act = ps.filter(p => pct(p) < 100), done = ps.filter(p => pct(p) === 100), mgr = isManager(currentUser), cs = brCustomers(id);
  return [brLabel(b), `<section class="card pjh"><div class="pjh3-top"><span class="pjh-ic">${ic('f:flag', 20, 1.8)}</span><div class="pjh-t"><h3>${esc(b.name)}</h3></div>
      ${mgr ? `<div class="pjh-acts"><button class="pj-ib" onclick="openBranchForm('${id}')" title="แก้ไขสาขา" aria-label="แก้ไขสาขา">${ic('pen', 16, 2)}</button><button class="pj-ib danger" onclick="delBranch('${id}')" title="ลบสาขา" aria-label="ลบสาขา">${ic('trash', 16, 2)}</button></div>` : ''}</div>
      ${b.address || b.note ? `<div class="pj-rows">${b.address ? `<div class="pj-row">${ic('pin', 15, 2)}<span>${esc(b.address)}</span></div>` : ''}${b.note ? `<div class="pj-row">${ic('note', 15, 2)}<span>${esc(b.note)}</span></div>` : ''}</div>` : ''}
      <div class="pj-stats"><div class="pj-st"><small>ลูกค้า</small><b>${cs.length}</b></div><div class="pj-st"><small>โปรเจกต์</small><b>${ps.length}</b></div><div class="pj-st"><small>กำลังทำ</small><b>${act.length}</b></div><div class="pj-st ok"><small>เสร็จแล้ว</small><b>${done.length}</b></div></div></section>
    ${mgr ? `<div class="row" style="margin:12px 0"><button class="btn primary sm" onclick="openProjectForm('', '', '${id}')">${ic('plus', 15, 2.2)}สร้างโปรเจกต์ในสาขานี้</button></div>` : ''}
    <h4 class="sec-h br-ch">${currentUser.role === 'technician' ? 'ลูกค้าในสาขาที่คุณดูแล' : 'ลูกค้าในสาขา'}${cs.length ? ` <small>${cs.length}</small>` : ''}${mgr ? `<span class="sp"></span><button class="btn soft sm" onclick="openBranchCustPick('${id}')">${ic('plus', 14, 2.2)}เพิ่มลูกค้า</button>` : ''}</h4>
    ${cs.length ? `<div class="list dense br-custs">${cs.map(c => `<div class="trow" onclick="openPartner('${c.id}')" role="button" tabindex="0"><i class="br-ic">${ic('building', 16, 2)}</i><div class="tr-m"><b>${esc(c.name)}</b><small>${esc([c.contract === 'ma' ? 'สัญญา MA' : '', (c.sites || []).length ? `${c.sites.length} สถานที่` : ''].filter(Boolean).join(' · ') || 'ลูกค้า')}</small></div>${mgr ? `<button class="pj-ib" onclick="event.stopPropagation();removeBranchCust('${id}', '${c.id}')" title="เอาออกจากสาขา" aria-label="เอา ${esc(c.name)} ออกจากสาขา">${ic('x', 15, 2)}</button>` : ic('right', 16, 2)}</div>`).join('')}</div>`
      : `<p class="hint" style="margin:4px 0 10px">${currentUser.role === 'technician' ? 'ยังไม่มีลูกค้าในสาขานี้ที่คุณเคยทำงานให้หรือรับผิดชอบ' : 'ยังไม่มีลูกค้าในสาขานี้'}${mgr ? ' — กด "เพิ่มลูกค้า" เพื่อเลือกลูกค้าที่มีอยู่ หรือสร้างลูกค้าใหม่' : ''}</p>`}
    ${act.length ? `<h4 class="sec-h">กำลังทำ</h4><div class="list">${act.map(projCard).join('')}</div>` : ''}
    ${done.length ? `<h4 class="sec-h">เสร็จแล้ว</h4><div class="list">${done.map(projCard).join('')}</div>` : ''}
    ${ps.length ? '' : empty('ยังไม่มีโปรเจกต์ในสาขานี้', 'folder')}`];
}
function openBranchForm(id = '') {
  if (!isManager(currentUser)) return; const b = id ? branches.find(x => x.id === id) : null;
  openModal(`<div class="mh"><h3>${b ? 'แก้ไขสาขา' : 'เพิ่มสาขา'}</h3>${xbtn()}</div>
    <label class="fl">ชื่อสาขา <em>*</em><input id="brName" maxlength="100" placeholder="เช่น สาขาบางนา" value="${esc(b?.name || '')}"></label>
    <label class="fl">ที่อยู่<input id="brAddr" maxlength="300" placeholder="ไม่บังคับ" value="${esc(b?.address || '')}"></label>
    <label class="fl">หมายเหตุ<input id="brNote" maxlength="300" placeholder="ไม่บังคับ" value="${esc(b?.note || '')}"></label>
    <div class="err" id="brErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="${b ? 'closeModal()' : 'openBranches()'}">ยกเลิก</button><button class="btn primary" onclick="saveBranch('${id}')">${b ? 'บันทึก' : 'เพิ่มสาขา'}</button></div>`);
  focusLater('brName');
}
async function saveBranch(id = '') {
  const name = ($('brName') as HTMLInputElement).value.trim(); if (!name) { $('brErr').textContent = 'กรุณากรอกชื่อสาขา'; return; }
  const r = await call(id ? `/branches/${id}` : '/branches', { name, address: ($('brAddr') as HTMLInputElement).value.trim(), note: ($('brNote') as HTMLInputElement).value.trim() }, 'brErr');
  if (!r) return; toast(id ? 'บันทึกสาขาแล้ว' : `เพิ่มสาขา ${name} แล้ว`); renderAll(); renderNav();
  if (id) { closeModal(); if (sheetStack.length) renderSheet(); } else openBranches();
}
function delBranch(id: string) {
  const b = branches.find(x => x.id === id); if (!b || !isManager(currentUser)) return; const n = brProjects(id).length;
  confirmDo(`ลบสาขา "${b.name}"?`, n ? `โปรเจกต์ ${n} โปรเจกต์ของสาขานี้จะกลายเป็น "ไม่ระบุสาขา" (โปรเจกต์ไม่ถูกลบ)` : 'ยังไม่มีโปรเจกต์ในสาขานี้', async () => {
    if (!await call(`/branches/${id}`, { delete: true }, 'cfErr')) return;
    closeModal(); toast('ลบสาขาแล้ว'); if (sheetStack.at(-1)?.id === id) backSheet(); renderAll(); renderNav();
  });
}
let pjFilter = 'active', opPer = 'all', opFrom = '', opTo = '';   // กรองวันที่ของหน้า งานอื่นๆ (เริ่ม = ทั้งหมด จะไม่ซ่อนงานโดยไม่รู้ตัว)
function setOpPer(k: string) { opPer = k; if (k === 'custom' && !opFrom) { opTo = todayS(); opFrom = addDays(opTo, -29); } renderAll(); }
function setOpRange() { opFrom = ($('opFrom') as HTMLInputElement).value; opTo = ($('opTo') as HTMLInputElement).value; renderAll(); }
const opOk = (d: string) => opPer === 'all' || (!!d && (opPer === 'custom' ? (!opFrom || d >= opFrom) && (!opTo || d <= opTo) : inPer(d, opPer)));   // d = YYYY-MM-DD (งานพิเศษ = วันที่ในใบรายงาน · โปรเจกต์ = วันกำหนดเสร็จ)
function setPjFilter(k) { pjFilter = k; renderAll(); }
function setPjKind(k) { pjFilter = k === 'special' ? 'special' : (pjFilter === 'done' ? 'done' : 'active'); renderAll(); }
function renderProjects() {
  const u = currentUser, vis = projects.filter(p => canSeeProject(u, p) && opOk(p.due.toLocaleDateString('sv'))), staff = isStaff(u);
  const specials = staff ? visibleTickets(u).filter(t => t.jobKind === 'special' && t.report && opOk(dayOf(t.report.at))).sort((a, b) => +new Date(b.report.at) - +new Date(a.report.at)) : [];
  if (pjFilter === 'special' && !staff) pjFilter = 'active';
  const arr = vis.filter(p => (pjFilter === 'done') === (pct(p) === 100)).sort((a, b) => a.due - b.due);
  const chip = (k, l, icon, n) => `<button role="tab" aria-selected="${(pjFilter === 'special') === (k === 'special')}" class="${(pjFilter === 'special') === (k === 'special') ? 'on' : ''}" onclick="animSwap();setPjKind('${k}')">${ic(icon, 18, 1.9)}<span class="tc-l">${l} <b>${n}</b></span></button>`;
  const mid = staff ? `<div class="tchips tc-type" role="tablist" aria-label="ประเภทงาน">${chip('active', 'โปรเจกต์', 'folder', vis.length)}${chip('special', 'งานพิเศษ', 'star', specials.length)}</div>` : '';
  const spHtml = specials.length
    ? `<p class="hint" style="margin:0 0 8px">${specials.length} งาน · รวมค่างาน ฿${num(specials.reduce((a, t) => a + (t.fee || 0), 0))}${isManager(u) ? ' · เห็นทุกคน' : ''}</p><div class="list">${specials.map(t => jobCard(t)).join('')}</div>`
    : empty('ยังไม่มีงานพิเศษ', 'folder');
  return pageHead(staff ? 'งานอื่นๆ' : 'โปรเจกต์', u.role === 'customer' ? custName(u.customer) : 'งานพิเศษและโปรเจกต์', '', { mid })
  + `<div class="tbar">${pjFilter === 'special' ? '' : textTabs([['active', 'กำลังทำ', vis.filter(p => pct(p) < 100).length], ['done', 'เสร็จแล้ว', vis.filter(p => pct(p) === 100).length]], pjFilter, 'setPjFilter')}<span class="per-w">${opPer !== 'all' && opPer !== 'custom' ? `<span class="per-d">${esc(jobPerText(opPer))}</span>` : ''}<label class="perpick ${opPer !== 'all' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setOpPer(this.value)">${PER_SEG.map(([k, l]) => `<option value="${k}" ${opPer === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></span></div>`
  + (opPer === 'custom' ? `<div class="dsh-rg" style="margin:-4px 0 10px"><input type="date" id="opFrom" value="${opFrom}" onchange="setOpRange()" aria-label="ตั้งแต่วันที่"><span>–</span><input type="date" id="opTo" value="${opTo}" onchange="setOpRange()" aria-label="ถึงวันที่"></div>` : '')
  + (pjFilter === 'special' ? spHtml : arr.length ? `<div class="list">${arr.map(projCard).join('')}</div>` : empty('ไม่มีโปรเจกต์', 'folder'));
}
function openProject(id) { pushSheet({ t: 'project', id }); }
function projectSheet(id) {
  const p = projects.find(x => x.id === id), u = currentUser;
  if (!p || !canSeeProject(u, p)) return [id, empty('ไม่พบโปรเจกต์', 'search')];
  const edit = canEditProject(u, p), done = p.tasks.filter(x => x.done).length, total = p.tasks.length;
  const steps = p.tasks.map((x, i) => {
    const at = x.done && x.doneAt ? `${ic('clock', 12, 2)}เสร็จ ${fmt(new Date(x.doneAt))}${x.doneBy ? ` · ${esc(shortOf(x.doneBy))}` : ''}` : '';
    const img = x.proof && PHOTOS[x.proof] ? `<button type="button" class="proof-img" onclick="openLightbox('${x.proof}')" aria-label="ดูรูปหลักฐานขั้นตอนที่ ${i + 1}"><img src="${PHOTOS[x.proof]}" alt=""></button>` : '';
    const own = stepMine(x), lock = x.done && !own;   // คนที่ติ๊กเสร็จเท่านั้นยกเลิก/แก้เวลาได้ · คนอื่นติ๊กทับไม่ได้
    return `<div class="pj-step ${x.done ? 'done' : ''}${lock ? ' locked' : ''}" data-i="${i}">
        <label class="pj-step-main"${lock ? ` title="ติ๊กโดย ${esc(nameOf(x.doneBy))} — เฉพาะคนที่ติ๊กเท่านั้นยกเลิกได้"` : ''}><input type="checkbox" ${x.done ? 'checked' : ''} ${edit && !lock ? `onchange="toggleTask('${id}',${i})"` : 'disabled'}>
          <span class="pj-step-no">${x.done ? ic('check', 13, 3) : i + 1}</span><span class="pj-step-t">${esc(x.text)}</span></label>
        ${at ? (edit && own ? `<button type="button" class="pj-step-at" onclick="editDoneAt('${id}',${i})" aria-label="แก้เวลาเสร็จของขั้นตอนที่ ${i + 1}">${at}${ic('pen', 11, 2)}</button>` : `<small class="pj-step-at">${at}${lock ? ic('lock', 11, 2) : ''}</small>`) : ''}
        <div class="pj-step-act">${img}${edit ? `<label class="pj-ib" title="${x.proof ? 'เปลี่ยนรูปหลักฐาน' : 'แนบรูปหลักฐาน'}">${ic('camera', 16, 2)}<span class="sr">${x.proof ? 'เปลี่ยนรูปหลักฐาน' : 'แนบรูปหลักฐาน'}</span><input type="file" accept="image/*" hidden onchange="attachProof('${id}',${i},this)"></label>${x.proof ? `<button type="button" class="pj-ib danger" onclick="removeProof('${id}',${i})" title="ลบรูปหลักฐาน" aria-label="ลบรูปหลักฐาน">${ic('trash', 15, 2)}</button>` : ''}${total > 1 ? `<button type="button" class="pj-ib pj-grip" onpointerdown="pjDragStart(event,'${id}',${i})" onkeydown="pjGripKey(event,'${id}',${i})" title="ลากเพื่อย้ายลำดับ (หรือกดลูกศรขึ้น/ลง)" aria-label="ลากเพื่อย้ายขั้นตอนที่ ${i + 1}">${ic('grip', 18, 2)}</button>` : ''}<button type="button" class="pj-ib" onclick="delTask('${id}',${i})" title="ลบขั้นตอน" aria-label="ลบขั้นตอนที่ ${i + 1}">${ic('x', 16, 2)}</button>` : ''}</div></div>`;
  }).join('');
  const place = [siteById(p.siteId)?.name && esc(siteById(p.siteId).name), p.location && (isUrl(p.location) ? `<a class="lnk" href="${esc(p.location)}" target="_blank" rel="noopener noreferrer">เปิดลิงก์แผนที่</a>` : esc(p.location))].filter(Boolean).join(' · ') || '-';
  const pc = pct(p), fin = total > 0 && done === total, reps = p.reports ?? [], last = reps[0];
  const days = Math.round((new Date(p.due).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5), late = !fin && days <= 0;
  const dueSub = fin ? 'เสร็จครบแล้ว' : days < 0 ? `เลยกำหนด ${-days} วัน` : days === 0 ? 'ครบกำหนดวันนี้' : `เหลือ ${days} วัน`;
  const cust = p.customer ? (canManagePartners(u) ? `<a class="lnk" onclick="openPartner('${p.customer}')">${esc(custName(p.customer))}</a>` : esc(custName(p.customer))) : 'ไม่ระบุบริษัท';
  const due = `${p.due.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' })} · ${dueSub}`;
  const hero = `<section class="card pjh pjh3">
      <div class="pjh3-top"><span class="pjh-ic">${ic(pjCatIcon(p.category), 20, 1.8)}</span>
        <div class="pjh-t"><h3>${esc(p.name)}</h3>${p.category ? `<span class="pjh3-cat">${esc(pjCatLabel(p.category))}</span>` : ''}</div>
        ${isStaff(u) ? `<div class="pjh-acts"><button class="pj-ib" onclick="exportProjectLog('${id}')" title="ออก PDF บันทึกการทำงาน" aria-label="ออก PDF บันทึกการทำงานของโปรเจกต์">${ic('download', 16, 2)}</button>${isManager(u) ? `<button class="pj-ib" onclick="openProjectForm('${id}')" title="แก้ไขโปรเจกต์" aria-label="แก้ไขโปรเจกต์">${ic('pen', 16, 2)}</button>` : ''}${u.role === 'admin' ? `<button class="pj-ib danger" onclick="delProject('${id}')" title="ลบโปรเจกต์" aria-label="ลบโปรเจกต์">${ic('trash', 16, 2)}</button>` : ''}</div>` : ''}</div>
      <div class="pjh-prog"><div class="pbar pj-bar"><i style="width:${pc}%"></i></div><b>${pc}%</b></div>
      <div class="pj-stats">
        <div class="pj-st ${late ? 'late' : fin ? 'ok' : ''}"><small>${ic('calendar', 13, 2)}กำหนดเสร็จ</small><b>${p.due.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' })}</b><span>${dueSub}</span></div>
        <div class="pj-st ${fin ? 'ok' : ''}"><small>${ic('check', 13, 2.2)}ขั้นตอน</small><b>${done}/${total}</b><span>${total ? (fin ? 'ครบแล้ว' : `เหลือ ${total - done}`) : 'ยังไม่มี'}</span></div>
        <div class="pj-st"><small>${ic('doc', 13, 2)}รายงาน</small><b>${reps.length}</b><span>${last ? `ล่าสุด ${pjDayShort(last.day)}` : 'ยังไม่มี'}</span></div>
      </div>
      ${p.customer || place !== '-' || brOf(p) ? `<div class="pj-rows">${brOf(p) ? `<div class="pj-row">${ic('f:flag', 15, 2)}<span><a class="lnk" onclick="openBranch('${p.branch}')">${esc(brLabel(brOf(p)))}</a></span></div>` : ''}${p.customer ? `<div class="pj-row">${ic('building', 15, 2)}<span>${cust}</span></div>` : ''}${place !== '-' ? `<div class="pj-row">${ic('pin', 15, 2)}<span>${place}</span></div>` : ''}</div>` : ''}
      <div class="pj-team"><small>${ic('team', 13, 2)}ทีมช่าง${pjTechs(p).length ? ` · ${pjTechs(p).length} คน` : ''}</small><div class="pj-chips">${pjTechs(p).length ? pjTechs(p).map(t => { const n = nameOf(t), av = esc([...String(n).replace(/^[^p{L}p{N}]+/u, '')][0] || '•'); return isManager(u) ? `<button type="button" class="pj-chip" onclick="openTech('${t}')"><i>${av}</i>${esc(n)}</button>` : `<span class="pj-chip"><i>${av}</i>${esc(n)}</span>`; }).join('') : '<span class="pj-chip none">ยังไม่มอบหมาย</span>'}</div></div>
    </section>`;
  return [p.name, `<div class="pj-grid"><div class="pj-col">${hero}
    <section class="card pjc"><header class="pjc-h">${ic('list', 18, 2)}<h4>ขั้นตอนงาน</h4><span class="pjc-n">${done}/${total}</span>${edit && total ? '<span class="pjc-hint">ติ๊กเมื่อเสร็จ · แตะเวลาเพื่อแก้</span>' : ''}</header>
      <div class="pj-steps">${steps || `<p class="pjc-empty">${ic('list', 20, 1.8)}<span>ยังไม่มีขั้นตอน${edit ? ' — พิมพ์ขั้นตอนแรกด้านล่าง' : ''}</span></p>`}</div>
      ${edit ? `<div class="pj-add">${ic('plus', 16, 2.2)}<input id="newTask" placeholder="เพิ่มขั้นตอน แล้วกด Enter" maxlength="120" aria-label="ขั้นตอนใหม่" onkeydown="if(event.key==='Enter')addTask('${id}')"><button class="btn primary sm" onclick="addTask('${id}')">เพิ่ม</button></div>` : ''}</section></div>
    <div class="pj-col">${pjDailyFold(p, edit)}${pjVisitsFold(p, edit)}</div></div>`];
}
const pjDayShort = day => new Date(day + 'T12:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
/* รายงานประจำวันของวันนั้น: เขียนได้คนละฉบับ (by = ผู้เขียน · ไม่ระบุ = ฉบับแรกของวัน) */
const pjRep = (p, day: string, by = '') => (p?.reports ?? []).find(x => x.day === day && (!by || x.by === by)) || null;
/* ---------- ประวัติการมาทำงานโปรเจกต์: วันไหนใครมาทำ (ลงชื่อเอง · ติ๊กขั้นตอน/เขียนรายงาน ระบบบันทึกให้อัตโนมัติ) ---------- */
let pjVisAll = '';
function pjVisitsFold(p, edit) {
  const u = currentUser, today = isoDay(), vis = p.visits ?? [], byDay: Record<string, any[]> = {};
  vis.forEach(v => (byDay[v.day] ??= []).push(v));
  const days = Object.keys(byDay).sort().reverse(), shown = pjVisAll === p.id ? days : days.slice(0, 7);
  const people = [...new Set<string>(vis.map(v => v.user))].sort((a, b) => vis.filter(v => v.user === b).length - vis.filter(v => v.user === a).length);
  const meIn = vis.some(v => v.user === u.id && v.day === today);
  const btn = edit && u.role === 'technician' ? (meIn ? `<span class="pv-in">${ic('check', 13, 2.6)}ลงชื่อวันนี้แล้ว</span>` : `<button class="btn sm primary" onclick="pjCheckIn('${p.id}')">${ic('pin', 15, 2)}ลงชื่อมาทำงาน</button>`)
    : edit && isManager(u) ? `<button class="btn sm" onclick="openVisitForm('${p.id}')">${ic('plus', 15, 2.2)}บันทึก</button>` : '';
  const chip = v => { const del = edit && (v.user === u.id || isManager(u)); return `<span class="pv-chip"${v.note ? ` title="${esc(v.note)}"` : ''}>${esc(shortOf(v.user) || nameOf(v.user))}${v.note ? `<small>${esc(v.note)}</small>` : ''}${del ? `<button type="button" onclick="delVisit('${p.id}','${v.user}','${v.day}')" aria-label="ลบการมาทำงานของ ${esc(nameOf(v.user))} วันที่ ${pjDayShort(v.day)}">${ic('x', 11, 2.4)}</button>` : ''}</span>`; };
  const body = days.length ? `<div class="pv-sum">${people.map(x => `<span><b>${esc(shortOf(x) || nameOf(x))}</b> ${vis.filter(v => v.user === x).length} วัน</span>`).join('')}</div>
      <ul class="pv-list">${shown.map(d => `<li><span class="pv-d">${pjDayShort(d)}</span><div class="pv-ch">${byDay[d].map(chip).join('')}</div></li>`).join('')}</ul>
      ${days.length > shown.length ? `<button class="btn link block" onclick="pjVisAll='${p.id}';renderAll()">ดูทั้งหมด (${days.length} วัน)</button>` : ''}`
    : `<p class="pjc-empty">${ic('pin', 20, 1.8)}<span>ยังไม่มีบันทึก — ช่างกด "ลงชื่อมาทำงาน" หรือติ๊กขั้นตอน/เขียนรายงาน ระบบบันทึกให้อัตโนมัติ</span></p>`;
  return `<section class="card pjc"><header class="pjc-h">${ic('team', 18, 2)}<h4>ใครมาทำงานบ้าง</h4>${days.length ? `<span class="pjc-n">${days.length} วัน</span>` : ''}<span class="sp"></span>${btn}</header>${body}</section>`;
}
async function pjCheckIn(pid: string) { if (await call(`/projects/${pid}/visits`, {})) toast('ลงชื่อมาทำงานวันนี้แล้ว'); renderAll(); }
function openVisitForm(pid: string) {
  const p = projects.find(x => x.id === pid); if (!p || !isManager(currentUser)) return;
  const team = [...new Set([...pjTechs(p), ...techs().map(t => t.id)])].filter(x => users[x]);
  openModal(`<div class="mh"><h3>บันทึกการมาทำงาน</h3>${xbtn()}</div><p class="hint" style="margin:0">${esc(p.name)}</p>
    <label class="fl">ช่าง <em>*</em><select id="pvUser">${team.map(x => `<option value="${x}">${esc(nameOf(x))}${pjTechs(p).includes(x) ? '' : ' (นอกทีมโปรเจกต์)'}</option>`).join('')}</select></label>
    <label class="fl">วันที่ <em>*</em><input id="pvDay" type="date" value="${isoDay()}" max="${isoDay()}"></label>
    <label class="fl">หมายเหตุ<input id="pvNote" maxlength="200" placeholder="เช่น ช่วยเดินสายชั้น 2"></label>
    <div class="err" id="pvErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveVisit('${pid}')">บันทึก</button></div>`);
}
async function saveVisit(pid: string) {
  const day = ($('pvDay') as HTMLInputElement).value; if (!day) { $('pvErr').textContent = 'เลือกวันที่'; return; }
  if (await call(`/projects/${pid}/visits`, { user: ($('pvUser') as HTMLSelectElement).value, day, note: ($('pvNote') as HTMLInputElement).value.trim() }, 'pvErr')) { closeModal(); toast('บันทึกแล้ว'); renderAll(); }
}
function delVisit(pid: string, user: string, day: string) {
  confirmDo(`ลบการมาทำงานของ ${nameOf(user)} วันที่ ${pjDayLabel(day)}?`, 'ค่าเดินทางโปรเจกต์ของวันนั้นจะไม่ถูกนับ (ถ้าวันนั้นไม่ได้ติ๊กขั้นตอนหรือเขียนรายงาน)', async () => {
    if (await call(`/projects/${pid}/visits`, { user, day, delete: true }, 'cfErr')) { closeModal(); toast('ลบแล้ว'); }
    renderAll();
  });
}
/* ---------- รายงานความคืบหน้าประจำวัน (โปรเจกต์) ---------- */
const isoDay = (d = new Date()) => d.toLocaleDateString('sv');
const pjDayLabel = day => new Date(day + 'T12:00').toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
let pjRepAll = '';   // โปรเจกต์ที่กด "ดูรายงานทั้งหมด"
const drUl = (s: string) => `<ul class="dr-ul" data-notr>${drLines(s).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
function pjDailyFold(p, edit) {
  const reps = p.reports ?? [], today = reps.find(r => r.day === isoDay() && r.by === currentUser.id), shown = pjRepAll === p.id ? reps : reps.slice(0, 5);
  const card = r => `<article class="dr-item">
      <header class="dr-h"><div class="dr-hl"><b>${pjDayLabel(r.day)}</b><span class="dr-pct">${r.pct}%</span><span class="dr-by">${esc(shortOf(r.by) || '')}</span></div>
        <div class="dr-acts"><button type="button" class="pj-ib" onclick="shareDailyReport('${p.id}','${r.day}','${r.by || ''}')" title="ส่งต่อ / คัดลอก" aria-label="ส่งต่อรายงานวันที่ ${pjDayLabel(r.day)}">${ic('send', 16, 2)}</button>
        ${edit && (r.by === currentUser.id || isManager(currentUser)) ? `<button type="button" class="pj-ib" onclick="openMailReport('${p.id}','${r.day}',false,'${r.by || ''}')" title="ส่งอีเมลพร้อม PDF ถึงลูกค้า" aria-label="ส่งอีเมลรายงานวันที่ ${pjDayLabel(r.day)}">${ic('mail', 16, 2)}</button><button type="button" class="pj-ib" onclick="openDailyReport('${p.id}','${r.day}','${r.by || ''}')" title="แก้ไข" aria-label="แก้รายงานวันที่ ${pjDayLabel(r.day)}">${ic('pen', 15, 2)}</button>` : ''}</div></header>
      ${r.mailedAt ? `<p class="dr-mailed">${ic('check', 12, 2.6)}ส่งอีเมลแล้ว ${fmt(new Date(r.mailedAt))} → ${esc((r.mailedTo ?? []).join(', '))}</p>` : ''}
      <div class="dr-b"><h4>Completed today</h4>${drUl(r.done)}
        ${r.issue ? `<h4 class="dr-warn">Issues / blockers</h4>${drUl(r.issue)}` : ''}
        ${r.next ? `<h4>Next steps</h4>${drUl(r.next)}` : ''}${gallery(r.photos)}</div></article>`;
  const btn = edit ? `<button class="btn sm ${today ? '' : 'primary'}" onclick="openDailyReport('${p.id}')">${ic(today ? 'pen' : 'plus', 15, 2.2)}${today ? 'แก้รายงานวันนี้' : 'เขียนรายงาน'}</button>` : '';
  const body = reps.length ? `<div class="dr-list">${shown.map(card).join('')}</div>${reps.length > shown.length ? `<button class="btn link block" onclick="pjRepAll='${p.id}';renderAll()">ดูรายงานทั้งหมด (${reps.length})</button>` : ''}`
    : `<div class="pjc-empty big">${ic('doc', 26, 1.6)}<b>ยังไม่มีรายงาน</b><span>${edit ? 'สรุปสั้นๆ ทุกวันว่าทำอะไรไป ติดอะไร และจะทำอะไรต่อ ระบบแจ้งลูกค้าและหัวหน้าให้ และส่งอีเมลพร้อม PDF ได้' : 'ทีมงานจะสรุปความคืบหน้าที่นี่ทุกวัน'}</span></div>`;
  return `<section class="card pjc"><header class="pjc-h">${ic('doc', 18, 2)}<h4>รายงานประจำวัน</h4>${reps.length ? `<span class="pjc-n">${reps.length}</span>` : ''}<span class="sp"></span>${btn}</header>${body}</section>`;
}
let drKeep: string[] = [];   // รูปเดิมของรายงานที่กำลังแก้ (ยังเก็บไว้)
/* แปลชื่อขั้นตอนงานภาษาไทยเป็นอังกฤษแบบคำศัพท์งานไอที/กล้องวงจรปิด (ประมาณการ — ผู้ใช้แก้ไขต่อได้ในหน้าต่าง) */
const TH_EN: [RegExp, string][] = [[/กล้องวงจรปิด/g, 'CCTV cameras'], [/กล้อง/g, 'cameras'], [/เครื่องบันทึกภาพ|เครื่องบันทึก/g, 'NVR'], [/เดินสายสัญญาณ/g, 'signal cabling'], [/เดินสายแลน/g, 'LAN cabling'], [/เดินสายไฟ/g, 'power cabling'], [/เดินสาย/g, 'cabling'], [/สายแลน/g, 'LAN cable'], [/สายสัญญาณ/g, 'signal cable'],
  [/ติดตั้ง/g, 'installation of'], [/ตั้งค่า/g, 'configuration of'], [/ทดสอบระบบ/g, 'system testing'], [/ทดสอบ/g, 'testing'], [/ส่งมอบงาน/g, 'project handover'], [/ส่งมอบ/g, 'handover'], [/สำรวจหน้างาน/g, 'site survey'], [/สำรวจ/g, 'survey'], [/ตรวจรับ/g, 'acceptance check'], [/ตรวจสอบ/g, 'inspection'], [/เตรียมพื้นที่/g, 'site preparation'], [/เตรียม/g, 'preparation of'], [/อบรม/g, 'user training'],
  [/ชั้น\s*(\d+)/g, 'on floor $1'], [/และ/g, 'and'], [/ที่/g, 'at'], [/(\d+)\s*จุด/g, '$1 points'], [/จุด/g, 'points'], [/ทางเข้า/g, 'entrance'], [/ห้องเซิร์ฟเวอร์/g, 'server room'], [/เซิร์ฟเวอร์/g, 'server'], [/สวิตช์/g, 'switch'], [/เราเตอร์/g, 'router'], [/ตู้แร็ค|ตู้ rack/gi, 'rack cabinet'], [/อุปกรณ์/g, 'equipment'], [/ระบบ/g, 'system'], [/เครือข่าย/g, 'network'], [/ไวไฟ/g, 'Wi-Fi'], [/เครื่องพิมพ์|พริ้นเตอร์/g, 'printer'],
  [/เสร็จสมบูรณ์|เสร็จ/g, 'completed'], [/เปลี่ยน/g, 'replacement of'], [/ซ่อม/g, 'repair of'], [/อัปเกรด/g, 'upgrade of'], [/ย้าย/g, 'relocation of'], [/ลงโปรแกรม/g, 'software installation']];
const thToEn = (s: string) => { let o = String(s ?? '').trim(); for (const [r, e] of TH_EN) o = o.replace(r, ` ${e} `); o = o.replace(/\s+/g, ' ').trim(); return o ? o.charAt(0).toUpperCase() + o.slice(1) : ''; };
const DR_DONE = ['Cabling completed', 'Equipment installed', 'Configuration completed', 'Testing completed', 'Site clean-up completed'];
const DR_NEXT = ['Continue installation', 'Configuration and testing', 'Final inspection and customer handover'];
const DR_ISSUE = ['Waiting for materials / equipment', 'Site access restricted', 'Awaiting customer approval', 'Delay due to weather', 'Faulty equipment under replacement'];
const drLines = (s: string) => String(s ?? '').split('\n').map(x => x.replace(/^[•\-✓\s]+/, '').trim()).filter(Boolean);
const drLine = (kind: string, v = '') => `<div class="dr-ln"><input data-k="${kind}" value="${esc(v)}" maxlength="200" placeholder="${kind === 'done' ? 'e.g. Cabling on floor 2 completed' : 'e.g. Continue installation'}" aria-label="${kind === 'done' ? 'งานที่ทำ' : 'แผนต่อไป'}"><button type="button" class="pj-ib" onclick="this.parentElement.remove()" aria-label="ลบบรรทัด">${ic('x', 15, 2)}</button></div>`;
function drAdd(kind: string, v = '') { const box = $(kind === 'done' ? 'drDoneL' : 'drNextL') as HTMLElement | null; if (!box) return; if (v && [...box.querySelectorAll<HTMLInputElement>('input')].some(x => x.value.trim().toLowerCase() === v.toLowerCase())) return; box.insertAdjacentHTML('beforeend', drLine(kind, v)); if (!v) box.querySelector<HTMLInputElement>('.dr-ln:last-child input')?.focus(); }
let drBy = '';   // เจ้าของรายงานที่กำลังเขียน/แก้ (หัวหน้าทีม/ผู้ดูแลแก้ของคนอื่นได้)
function openDailyReport(pid, day = '', by = '') {
  const p = projects.find(x => x.id === pid); if (!p || !canEditProject(currentUser, p)) return;
  day ||= isoDay(); by ||= currentUser.id;
  if (by !== currentUser.id && !isManager(currentUser)) return;
  drBy = by;
  const r = pjRep(p, day, by);
  const ticked = p.tasks.filter(t => t.done && t.doneAt && isoDay(new Date(t.doneAt)) === day).map(t => thToEn(t.text));
  const upnext = p.tasks.filter(t => !t.done).slice(0, 2).map(t => thToEn(t.text));
  const doneL = r ? drLines(r.done) : ticked, nextL = r ? drLines(r.next) : upnext, issueSel = r ? drLines(r.issue) : [];
  clearPending('pjr'); drKeep = [...(r?.photos ?? [])];
  const chip = (txt, fn) => `<button type="button" class="dr-chip" onclick="${fn}">${esc(txt)}</button>`;
  openModal(`<div class="mh"><h3>${r ? 'แก้รายงานประจำวัน' : 'รายงานประจำวัน'}</h3>${xbtn()}</div>
    <div class="dr-head"><div><b>${esc(p.name)}</b><small>รายงานเป็นภาษาอังกฤษ · ความคืบหน้า ${pct(p)}% (คำนวณจากขั้นตอนที่ติ๊กแล้ว)</small></div><input id="drDay" type="date" value="${day}" max="${isoDay()}" aria-label="วันที่" onchange="openDailyReport('${pid}',this.value,'${by}')"></div>
    <div class="dr-sec"><h4>${ic('check', 15, 2.2)}Completed today <em>*</em><small>ใส่ให้อัตโนมัติจากขั้นตอนที่ติ๊ก · แตะปุ่มเพื่อเพิ่มบรรทัด</small></h4>
      <div id="drDoneL">${doneL.map(x => drLine('done', x)).join('')}</div>
      <div class="dr-chips">${DR_DONE.map(x => chip(x, `drAdd('done','${x}')`)).join('')}<button type="button" class="dr-chip add" onclick="drAdd('done')">${ic('plus', 13, 2.4)}พิมพ์เอง</button></div></div>
    <div class="dr-sec"><h4>${ic('alert', 15, 2)}Issues / blockers <small>ไม่มี = ไม่ต้องเลือก</small></h4>
      <div class="dr-chips" id="drIssueC">${DR_ISSUE.map(x => `<button type="button" class="dr-chip${issueSel.includes(x) ? ' on' : ''}" onclick="this.classList.toggle('on')">${esc(x)}</button>`).join('')}</div>
      <input id="drIssueO" class="dr-other" maxlength="200" placeholder="Other (optional)" value="${esc(issueSel.filter(x => !DR_ISSUE.includes(x)).join('; '))}" aria-label="ปัญหาอื่นๆ"></div>
    <div class="dr-sec"><h4>${ic('right', 15, 2.2)}Next steps <small>ใส่ให้จากขั้นตอนที่ยังไม่เสร็จ</small></h4>
      <div id="drNextL">${nextL.map(x => drLine('next', x)).join('')}</div>
      <div class="dr-chips">${DR_NEXT.map(x => chip(x, `drAdd('next','${x}')`)).join('')}<button type="button" class="dr-chip add" onclick="drAdd('next')">${ic('plus', 13, 2.4)}พิมพ์เอง</button></div></div>
    <div class="dr-photos"><div class="thumbs" id="drKeep" ${drKeep.length ? '' : 'hidden'}>${drKeepHtml()}</div>${thumbsBox('pjr')}<div class="tools">${photoBtn('pjr', 'แนบรูป (สูงสุด 4)')}</div></div>
    <div class="err" id="drErr" role="alert"></div>
    <div class="row end">${r ? `<button class="btn danger-btn" onclick="delDailyReport('${pid}','${day}','${by}')">${ic('trash', 15, 2)}ลบ</button><span class="sp"></span>` : ''}<button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="drBtn" onclick="saveDailyReport('${pid}')">${r ? 'บันทึก' : 'บันทึกและส่งอีเมล'}</button></div>`);
}
const drKeepHtml = () => drKeep.filter(id => PHOTOS[id]).map((id, i) => `<div class="th"><img src="${PHOTOS[id]}" alt="รูปเดิมที่ ${i + 1}"><button type="button" onclick="drKeep.splice(${i},1);$('drKeep').innerHTML=drKeepHtml();$('drKeep').hidden=!drKeep.length;renderThumbs('pjr')" aria-label="เอารูปเดิมที่ ${i + 1} ออก">${ic('x', 13, 2.8)}</button></div>`).join('');
async function saveDailyReport(pid) {
  const day = $('drDay').value, val = (k: string) => [...document.querySelectorAll<HTMLInputElement>(`#${k === 'done' ? 'drDoneL' : 'drNextL'} input`)].map(x => x.value.trim()).filter(Boolean);
  const done = val('done'), next = val('next'), issue = [...document.querySelectorAll('#drIssueC .dr-chip.on')].map(x => x.textContent.trim()).concat($('drIssueO').value.trim() ? [$('drIssueO').value.trim()] : []);
  if (!day) return ($('drErr').textContent = 'เลือกวันที่');
  if (!done.length) { $('drErr').textContent = 'ใส่งานที่ทำวันนี้อย่างน้อย 1 บรรทัด (แตะปุ่มด้านล่างเพื่อเพิ่มได้เลย)'; return; }
  const btn = $('drBtn'); btn.disabled = true;
  const ok = await call(`/projects/${pid}/reports`, { day, done: done.join('\n'), issue: issue.join('\n'), next: next.join('\n'), photos: pending.pjr.map(id => PHOTOS[id]), keep: drKeep, by: drBy }, 'drErr');
  btn.disabled = false; if (!ok) return;
  clearPending('pjr'); closeModal(); toast('บันทึกรายงานแล้ว — แจ้งในระบบให้ลูกค้าและหัวหน้าทีมแล้ว'); renderAll();
  openMailReport(pid, day, true, drBy);   // ต่อด้วยส่งอีเมล + PDF ถึงผู้ติดต่อลูกค้า (ข้ามได้)
}
function delDailyReport(pid, day, by = '') {
  confirmDo(`ลบรายงานวันที่ ${pjDayLabel(day)}${by && by !== currentUser.id ? ` ของ ${nameOf(by)}` : ''}?`, 'ข้อความและรูปในรายงานนี้จะถูกลบ', async () => {
    if (await call(`/projects/${pid}/reports`, { day, by: by || undefined, delete: true })) { closeModal(); toast('ลบรายงานแล้ว'); }
    renderAll();
  });
}
/* ---------- อีเมลรายงานความคืบหน้า + PDF ถึงผู้ติดต่อลูกค้า ----------
   ผู้รับที่เสนอ: อีเมลผู้ติดต่อของบริษัท + บัญชีลูกค้าของบริษัทนั้น + ที่เคยส่งครั้งก่อน · พิมพ์เพิ่มเองได้
   อีเมลระบบพร้อม (SMTP) → ระบบส่งเองพร้อมแนบ PDF (สำเนาถึง Support) · ยังไม่พร้อม → ดาวน์โหลด PDF แล้วเปิดร่างใน Outlook ให้แนบเอง */
function pjMailCands(p) {
  const out = new Map(), add = (e, label, on = false) => { const k = String(e || '').trim().toLowerCase(); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) && !out.has(k)) out.set(k, { email: k, label, on }); };
  const c = customers[p.customer];
  if (c?.email) String(c.email).split(/[,;\s]+/).forEach(e => add(e, `${c.contact || 'ผู้ติดต่อบริษัท'} · ${c.name}`, true));
  Object.values<any>(users).filter(x => x.role === 'customer' && x.customer === p.customer && x.email && !x.removed).forEach(x => add(x.email, `${x.name}${x.approver ? ' · Contact Person' : ''}`, !!x.approver));
  (p.reports ?? []).flatMap(r => r.mailedTo ?? []).forEach(e => add(e, 'เคยส่งครั้งก่อน', true));
  return [...out.values()];
}
let pjMailTo: string[] = [];
function openMailReport(pid, day, afterSave = false, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r || !canEditProject(currentUser, p)) return;
  const cands = pjMailCands(p); pjMailTo = cands.filter(x => x.on).map(x => x.email);
  openModal(`<div class="mh"><h3>ส่งรายงานทางอีเมล</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">${esc(p.name)} · ${pjDayLabel(day)} · แนบไฟล์ PDF รายงานความคืบหน้า (สำเนาถึง Support อัตโนมัติ)</p>
    <div class="pm-list" role="group" aria-label="ผู้รับ">${cands.length ? cands.map((x, i) => `<label class="pm-row"><input type="checkbox" ${x.on ? 'checked' : ''} onchange="pmToggle('${x.email}',this.checked)"><span class="pm-av">${ic('user', 16, 2)}</span><span class="pm-t"><b>${esc(x.email)}</b><small>${esc(x.label)}</small></span></label>`).join('')
      : `<p class="hint" style="margin:0">ยังไม่มีอีเมลผู้ติดต่อของบริษัทนี้ — พิมพ์อีเมลด้านล่าง${p.customer && isManager(currentUser) ? ' หรือเพิ่มอีเมลในหน้าบริษัทลูกค้า' : ''}</p>`}</div>
    <label class="fl">อีเมลอื่น <small>(คั่นด้วยเครื่องหมายจุลภาค)</small><input id="pmExtra" type="text" inputmode="email" placeholder="name@company.com, ..." maxlength="600"></label>
    <div class="err" id="pmErr" role="alert"></div>
    <div class="row end pm-foot"><button class="btn" onclick="previewReportPdf('${pid}','${day}','${r.by || ''}')">${ic('doc', 16, 2)}ดู PDF</button><span class="sp"></span><button class="btn" onclick="closeModal()">${afterSave ? 'ข้าม' : 'ยกเลิก'}</button><button class="btn primary" id="pmBtn" onclick="sendMailReport('${pid}','${day}','${r.by || ''}')">${ic('send', 16, 2)}ส่งอีเมล</button></div>`);
}
function pmToggle(e, on) { pjMailTo = on ? [...new Set([...pjMailTo, e])] : pjMailTo.filter(x => x !== e); }
const pjPdfName = (p, day) => `Progress Report - ${String(p.name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60)} - ${day}.pdf`;
async function previewReportPdf(pid, day, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r) return;
  toast('กำลังสร้าง PDF…', 4000);
  try { saveBlob(pdfBlob(await htmlToPdf(projectReportHtml(p, r))), pjPdfName(p, day)); } catch { toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
async function sendMailReport(pid, day, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r) return;
  const extra = $('pmExtra').value.split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean), bad = extra.find(x => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  if (bad) { $('pmErr').textContent = `อีเมลไม่ถูกต้อง: ${bad}`; return $('pmExtra').focus(); }
  const to = [...new Set([...pjMailTo, ...extra])];
  if (!to.length) { $('pmErr').textContent = 'เลือกหรือพิมพ์อีเมลผู้รับอย่างน้อย 1 คน'; return; }
  if (to.length > 10) { $('pmErr').textContent = 'ส่งได้ครั้งละไม่เกิน 10 อีเมล'; return; }
  const btn = $('pmBtn'); btn.disabled = true; btn.innerHTML = `${ic('clock', 16, 2)}กำลังสร้าง PDF…`;
  let buf: ArrayBuffer;
  try { buf = await htmlToPdf(projectReportHtml(p, r)); } catch { btn.disabled = false; btn.innerHTML = `${ic('send', 16, 2)}ส่งอีเมล`; $('pmErr').textContent = 'สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'; return; }
  let st = null; try { st = (await api('/mail/status')).state; } catch { /* ออฟไลน์ */ }
  if (st === 'ok') {
    const bytes = new Uint8Array(buf); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    btn.innerHTML = `${ic('send', 16, 2)}กำลังส่ง…`;
    const ok = await call(`/projects/${pid}/reports/mail`, { day, by: r.by, to, pdf: 'data:application/pdf;base64,' + btoa(bin) }, 'pmErr');
    btn.disabled = false; btn.innerHTML = `${ic('send', 16, 2)}ส่งอีเมล`;
    if (ok) { closeModal(); toast(`ส่งอีเมลรายงานแล้ว → ${to.join(', ')}`, 6000); renderAll(); }
    return;
  }
  // อีเมลระบบยังไม่พร้อม: ประกอบเมลแบบมีแบรนด์ + แนบ PDF → คอม Windows เปิด Outlook Classic ให้ (ไฟล์ .eml) · มือถือ คัดลอกเนื้อเมลแล้วเปิดหน้าต่างแชร์พร้อม PDF
  const [y, m, d] = day.split('-').map(Number), co = p.customer ? enCust(p.customer) : '';
  const lines = (s: string) => drLines(s).map(x => `• ${x}`);
  const engN = pjTechs(p).map(x => { const u = users[x]; return u?.engName || (/^[\x20-\x7E]+$/.test(u?.name || '') ? u.name : '') || u?.name || u?.nick; }).filter(Boolean).join(', ');
  const body = [co ? `Dear ${co} Team,` : 'Dear Valued Customer,', '', 'Please find below the progress update for your project. The full report is attached as a PDF for your records.', '',
    `Project: ${p.name}`, `Date: ${d} ${EN_MONTHS[m - 1]} ${y}`, `Progress: ${r.pct}%`, ...(engN ? [`Engineer: ${engN}`] : []), '',
    'Completed today', ...lines(r.done), ...(r.issue ? ['', 'Issues / blockers', ...lines(r.issue)] : []), ...(r.next ? ['', 'Next steps', ...lines(r.next)] : []), '',
    'Should you have any questions, please reply to this email and we will follow up.'].join('\n');
  const draft = { to: to.join(','), cc: 'Support@guru-itsolution.com', subject: `Project Progress Report — ${p.name} (${d} ${EN_MONTHS[m - 1]} ${y})`, body }, name = pjPdfName(p, day);
  btn.disabled = false; btn.innerHTML = `${ic('send', 16, 2)}ส่งอีเมล`;
  if (isPhone()) { pjMailPending = { draft, buf, name, pid, day }; return pjPhoneReady(); }
  const emlName = `project-${pid}-${Date.now().toString(36)}.eml`, blob = new Blob([await composeEml(draft, [{ name, buf }])], { type: 'message/rfc822' });
  closeModal();
  if (deliverEml(blob, emlName, null, () => toast('เปิด Outlook อัตโนมัติไม่ได้ — ดับเบิลคลิกไฟล์ .eml ในรายการดาวน์โหลด', 9000))) return;
  toast('ดาวน์โหลดร่างอีเมล (.eml) แล้ว — ดับเบิลคลิกเพื่อเปิดใน Outlook พร้อมไฟล์ PDF แนบ (ติดตั้ง/อัปเดตตัวช่วยที่เมนู "ฉัน" เพื่อให้เปิดเอง)', 9000);
}
/* มือถือ: ส่งรายงานโปรเจกต์ — คัดลอกเนื้อเมลแบบมีแบรนด์ + เปิดหน้าต่างแชร์พร้อม PDF (เรียกตรงจากการแตะปุ่ม) */
let pjMailPending: { draft: any; buf: ArrayBuffer; name: string; pid: string; day: string } | null = null;
function pjPhoneReady() {
  const x = pjMailPending; if (!x) return; logoB64().catch(() => {});
  openModal(`<div class="mh"><h3>ส่งรายงานทางอีเมล</h3>${xbtn()}</div><p class="hint">เตรียมเมลและไฟล์ PDF พร้อมแล้ว กดปุ่มด้านล่าง เลือก <b>Outlook</b> ในหน้าต่างแชร์ แล้วแตะค้างที่ช่องเนื้อความเลือก "วาง" (แอปคัดลอกเนื้อเมลแบบมีแบรนด์ให้แล้ว)</p>
    <div class="card"><small>ผู้รับ</small><br><b style="word-break:break-all">${esc(x.draft.to)}</b><br><small>สำเนา: ${esc(x.draft.cc)}</small></div>
    <div class="row end"><button class="btn" onclick="navigator.clipboard?.writeText(pjMailPending.draft.to).then(() => toast('คัดลอกผู้รับแล้ว'))">คัดลอกผู้รับ</button><button class="btn primary" onclick="shareProjectNow()">${ic('send', 16, 2)}ส่งทาง Outlook</button></div>`);
}
function shareProjectNow() {
  const x = pjMailPending; if (!x) return;
  const html = bodyHtml(x.draft.body, x.draft.subject, logoCache ? `data:image/png;base64,${logoCache}` : `${location.origin}/img/logo.png`);
  try { navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([x.draft.body.replace(/==(.+?)==/g, '$1')], { type: 'text/plain' }) })]).then(() => toast('คัดลอกเนื้อเมลแล้ว — แตะค้างที่ช่องข้อความแล้วเลือก "วาง"', 9000), () => {}); } catch { /* ไม่รองรับ: ใช้เนื้อความธรรมดาในหน้าต่างแชร์ */ }
  const list = [new File([x.buf], x.name, { type: 'application/pdf' })];
  if (!navigator.share || !navigator.canShare?.({ files: list })) { saveBlob(pdfBlob(x.buf), x.name); toast('ดาวน์โหลด PDF แล้ว — เปิดอีเมล วางเนื้อเมล และแนบ PDF', 9000); return; }
  navigator.share({ files: list, title: x.draft.subject }).then(() => { closeModal(); renderAll(); }).catch(e => { if (e?.name !== 'AbortError') toast('เปิดหน้าต่างแชร์ไม่ได้'); });
}
/* PDF บันทึกการทำงานของโปรเจกต์: ทำอะไรไปบ้าง · วันที่และเวลา · ใครทำ · และ "ผู้ออกเอกสาร" (คนที่กดออก PDF) พร้อมวันเวลาที่ออก */
const issuedBy = () => `${currentUser.name} (${ROLE_LABEL[currentUser.role] || currentUser.role})`;
const dtTH = (d: any) => new Date(d).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
function projectLogHtml(p) {
  const s = siteById(p.siteId), done = p.tasks.filter(x => x.done).length, F = 'font-family:Prompt,sans-serif';
  const th = 'style="text-align:left;background:#eef3fa;padding:6px 8px;border-bottom:1.5px solid #0f2a5c;font-size:12px"', td = 'style="padding:6px 8px;border-bottom:1px solid #eaecf0;vertical-align:top;font-size:12.5px"';
  const events = [
    ...p.tasks.filter(x => x.done && x.doneAt).map(x => ({ at: +new Date(x.doneAt), who: x.doneBy ? nameOf(x.doneBy) : '-', what: 'ทำขั้นตอนเสร็จ: ' + x.text })),
    ...(p.reports ?? []).map(r => ({ at: +new Date(r.at), who: r.by ? nameOf(r.by) : '-', what: `รายงานประจำวัน ${r.day} (${r.pct}%): ` + drLines(r.done).join('; ') + (r.issue ? ' · ปัญหา: ' + drLines(r.issue).join('; ') : '') })),
  ].sort((a, b) => a.at - b.at);
  const h = (x: string) => `<div class="keep" style="margin-top:18px;font-size:13px;font-weight:700;color:#0f2a5c;border-bottom:1.5px solid #0f2a5c;padding-bottom:4px;margin-bottom:6px">${x}</div>`;
  return `<div style="${F};color:#101828">
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0f2a5c;padding-bottom:12px">
      <img src="img/logo-old.png" alt="Guru IT" style="height:40px"><div style="text-align:right"><div style="font-size:19px;font-weight:700;color:#0f2a5c">PROJECT WORK LOG</div><div style="font-size:13px;color:#475467">บันทึกการทำงานโครงการ</div></div></div>
    <table class="keep" style="width:100%;border-collapse:collapse;margin-top:14px;font-size:13px">
      <tr><td style="width:150px;color:#475467;padding:4px 0">โครงการ</td><td style="font-weight:700">${esc(p.name)}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">ลูกค้า</td><td>${esc(p.customer ? custName(p.customer) : '-')}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">สถานที่</td><td>${esc([s?.name !== 'ที่ตั้งหลัก' ? s?.name : '', p.location && !isUrl(p.location) ? p.location : ''].filter(Boolean).join(', ') || '-')}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">ช่างผู้รับผิดชอบ</td><td>${esc(pjTechs(p).map(nameOf).join(', ') || '-')}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">กำหนดเสร็จ</td><td>${esc(fmtD(p.due))}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">ความคืบหน้า</td><td><b>${pct(p)}%</b> (${done}/${p.tasks.length} ขั้นตอน)</td></tr></table>
    ${h('1. ขั้นตอนงาน / Project steps')}
    <table style="width:100%;border-collapse:collapse"><thead><tr><th ${th}>#</th><th ${th}>ขั้นตอน</th><th ${th}>สถานะ</th><th ${th}>วันที่-เวลาที่เสร็จ</th><th ${th}>ผู้ทำ</th></tr></thead><tbody>
      ${p.tasks.map((x, i) => `<tr class="keep"><td ${td}>${i + 1}</td><td ${td}>${esc(x.text)}</td><td ${td}><b style="color:${x.done ? '#067647' : '#b54708'}">${x.done ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ'}</b></td><td ${td}>${x.done && x.doneAt ? esc(dtTH(x.doneAt)) : '-'}</td><td ${td}>${x.done && x.doneBy ? esc(nameOf(x.doneBy)) : '-'}</td></tr>`).join('') || `<tr><td ${td} colspan="5">ยังไม่มีขั้นตอน</td></tr>`}</tbody></table>
    ${h('2. บันทึกการทำงานเรียงตามเวลา / Work history')}
    <table style="width:100%;border-collapse:collapse"><thead><tr><th ${th} style="width:22%">วันที่-เวลา</th><th ${th} style="width:20%">ผู้บันทึก</th><th ${th}>สิ่งที่ทำ</th></tr></thead><tbody>
      ${events.map(ev => `<tr class="keep"><td ${td}>${esc(dtTH(ev.at))}</td><td ${td}>${esc(ev.who)}</td><td ${td}>${esc(ev.what)}</td></tr>`).join('') || `<tr><td ${td} colspan="3">ยังไม่มีบันทึกการทำงาน</td></tr>`}</tbody></table>
    <div class="keep" style="margin-top:26px;padding-top:10px;border-top:1px solid #eaecf0;font-size:12px;color:#475467;display:flex;justify-content:space-between;gap:12px">
      <span><b>ออกเอกสารโดย / Issued by:</b> ${esc(issuedBy())}</span><span>${esc(dtTH(new Date()))}</span></div></div>`;
}
async function exportProjectLog(id: string) {
  const p = projects.find(x => x.id === id); if (!p) return;
  toast('กำลังสร้าง PDF…', 4000);
  try { saveBlob(pdfBlob(await htmlToPdf(projectLogHtml(p))), `Project-Work-Log_${String(p.name).replace(/[^A-Za-z0-9ก-๙]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)}_${todayS()}.pdf`); toast('ดาวน์โหลด PDF แล้ว'); } catch { toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
/* PDF รายงานความคืบหน้า (A4): หัวกระดาษบริษัท · ข้อมูลโปรเจกต์ · ความคืบหน้า · งานที่ทำ/ปัญหา/แผน · ขั้นตอนทั้งหมด · รูป */
function projectReportHtml(p, r) {
  const [y, m, d] = r.day.split('-').map(Number), when = `${d} ${EN_MONTHS[m - 1]} ${y}`, s = siteById(p.siteId);
  const row = (l, v) => `<tr><th style="text-align:left;font-weight:600;color:#475467;padding:5px 12px 5px 0;width:190px;vertical-align:top;white-space:nowrap">${l}</th><td style="padding:5px 0;color:#101828">${v}</td></tr>`;
  const block = (t, v, color = '#0f2a5c') => v ? `<div class="keep" style="margin-top:16px"><div style="font-size:13px;font-weight:700;color:${color};letter-spacing:.3px;border-bottom:1.5px solid ${color};padding-bottom:4px;margin-bottom:6px">${t}</div><div style="white-space:pre-line;font-size:14px;line-height:1.6;color:#101828">${esc(drLines(v).map(l => '• ' + l).join('\n'))}</div></div>` : '';
  const steps = p.tasks.map((x, i) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eaecf0;color:#667085;width:28px">${i + 1}</td><td style="padding:6px 8px;border-bottom:1px solid #eaecf0">${esc(x.text)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #eaecf0;white-space:nowrap;color:${x.done ? '#067647' : '#b54708'};font-weight:600">${x.done ? '&#10003; Done / เสร็จ' : 'Pending / รอดำเนินการ'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #eaecf0;white-space:nowrap;color:#475467">${x.done && x.doneAt ? new Date(x.doneAt).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}</td></tr>`).join('');
  const pics = (r.photos ?? []).filter(id => PHOTOS[id]);
  return `<div style="font-family:Prompt,sans-serif;color:#101828">
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0f2a5c;padding-bottom:12px">
      <img src="img/logo-old.png" alt="Guru IT" style="height:40px"><div style="text-align:right"><div style="font-size:20px;font-weight:700;color:#0f2a5c">PROJECT PROGRESS REPORT</div><div style="font-size:13px;color:#475467">รายงานความคืบหน้าโครงการ · ${esc(when)}</div></div></div>
    <table class="keep" style="width:100%;border-collapse:collapse;font-size:14px;margin-top:14px">
      ${row('Project / โครงการ', `<b>${esc(p.name)}</b>`)}${row('Customer / ลูกค้า', esc(p.customer ? (enCust(p.customer) || custName(p.customer)) : '-'))}
      ${row('Site / สถานที่', esc([s?.name !== 'ที่ตั้งหลัก' ? s?.name : '', s ? realAddr(s) : '', p.location && !isUrl(p.location) ? p.location : ''].filter(Boolean).join(', ') || '-'))}
      ${row('Engineers / ช่าง', esc(pjTechs(p).map(t => users[t]?.engName || nameOf(t)).join(', ') || '-'))}${row('Due date / กำหนดเสร็จ', p.due.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}</table>
    <div class="keep" style="margin-top:16px;background:#f2f6fb;border-radius:10px;padding:12px 16px">
      <div style="display:flex;justify-content:space-between;font-size:13px;color:#475467"><span>Overall progress / ความคืบหน้ารวม</span><span>${p.tasks.filter(x => x.done).length} / ${p.tasks.length} steps</span></div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:6px"><div style="flex:1;height:10px;background:#dfe6ef;border-radius:99px;overflow:hidden"><div style="width:${r.pct}%;height:100%;background:#0668d3"></div></div><b style="font-size:20px;color:#0f2a5c">${r.pct}%</b></div></div>
    ${block('WORK DONE / งานที่ทำ', r.done)}${block('ISSUES / ปัญหาและอุปสรรค', r.issue, '#b42318')}${block('NEXT STEPS / แผนต่อไป', r.next)}
    ${steps ? `<div class="keep" style="margin-top:18px;font-size:13px;font-weight:700;color:#0f2a5c;letter-spacing:.3px;border-bottom:1.5px solid #0f2a5c;padding-bottom:4px">PROJECT STEPS / ขั้นตอนงาน</div><table style="width:100%;border-collapse:collapse;font-size:13px">${steps}</table>` : ''}
    ${pics.length ? `<div class="keep" style="margin-top:18px;font-size:13px;font-weight:700;color:#0f2a5c;letter-spacing:.3px;border-bottom:1.5px solid #0f2a5c;padding-bottom:4px">PHOTOS / รูปภาพ</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">${pics.map(id => `<img class="keep" src="${PHOTOS[id]}" style="width:100%;height:220px;object-fit:cover;border-radius:8px">`).join('')}</div>` : ''}
    <div class="keep" style="margin-top:26px;padding-top:10px;border-top:1px solid #eaecf0;font-size:12px;color:#667085;display:flex;justify-content:space-between"><span>Prepared by ${esc(users[r.by]?.engName || nameOf(r.by))} · Guru IT Solution Co., Ltd.</span><span>${esc(when)}</span></div></div>`;
}
/* ส่งต่อรายงานเป็นข้อความ (เช่น วางในกลุ่ม LINE ลูกค้า): มือถือเปิดเมนูแชร์ · คอมพิวเตอร์คัดลอก */
async function shareDailyReport(pid, day, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r) return;
  const text = [`รายงานความคืบหน้า: ${p.name}`, `${pjDayLabel(day)} · ความคืบหน้า ${r.pct}%`, '', 'งานที่ทำ', r.done,
    ...(r.issue ? ['', 'ปัญหา / อุปสรรค', r.issue] : []), ...(r.next ? ['', 'แผนต่อไป', r.next] : []), '', `— ${nameOf(r.by)}`].join('\n');
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: `รายงาน ${p.name}`, text });
    else { await navigator.clipboard.writeText(text); toast('คัดลอกรายงานแล้ว — วางในแชทได้เลย'); }
  } catch (e) { if (e.name !== 'AbortError') toast('คัดลอกไม่ได้ในเบราว์เซอร์นี้'); }
}
/* ขั้นตอนที่ติ๊กแล้ว: คนที่ติ๊กเท่านั้นยกเลิกหรือแก้เวลาได้ (ผู้ดูแลระบบแก้ให้ได้) · ขั้นที่ยังไม่ติ๊ก ใครในโปรเจกต์ก็ติ๊กได้ */
const stepMine = x => !x.done || !x.doneBy || x.doneBy === currentUser.id || currentUser.role === 'admin';
async function toggleTask(id, i) {
  const p = projects.find(x => x.id === id); if (!p || !canEditProject(currentUser, p)) return;
  if (!stepMine(p.tasks[i])) { renderAll(); return toast(`ขั้นตอนนี้ ${nameOf(p.tasks[i].doneBy)} ติ๊กไว้ — เฉพาะคนที่ติ๊กเท่านั้นยกเลิกได้`); }
  const was = p.tasks[i].done;
  if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { done: !was })) toast(was ? 'ยกเลิกการติ๊กแล้ว' : `บันทึกเสร็จเวลา ${hm2(new Date())}`);
  renderAll();
}
/* แก้เวลาเสร็จของขั้นตอน (ติ๊กช้ากว่าที่ทำจริง) — ห้ามเป็นเวลาในอนาคต */
function editDoneAt(id, i) {
  const p = projects.find(x => x.id === id), x = p?.tasks[i]; if (!x?.done || !canEditProject(currentUser, p) || !stepMine(x)) return;
  const d = new Date(x.doneAt || Date.now()), pad = n => String(n).padStart(2, '0'), v = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const now = new Date(), mx = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  openModal(`<div class="mh"><h3>แก้เวลาเสร็จ</h3>${xbtn()}</div><p class="hint" style="margin:0 0 10px">${esc(x.text)}</p>
    <label class="fl">ทำเสร็จเมื่อ<input id="pjDoneAt" type="datetime-local" value="${v}" max="${mx}"></label>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveDoneAt('${id}',${i})">บันทึก</button></div>`);
}
async function saveDoneAt(id, i) {
  const p = projects.find(x => x.id === id), v = $('pjDoneAt').value, d = new Date(v);
  if (!p || !v || isNaN(+d)) return toast('เลือกวันและเวลาให้ครบ');
  if (+d > Date.now() + 60000) return toast('เวลาเสร็จต้องไม่เกินตอนนี้');
  if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { doneAt: d.toISOString() })) { closeModal(); toast('แก้เวลาเสร็จแล้ว'); }
  renderAll();
}
/* รูปหลักฐานของขั้นตอน: ย่อรูปเหมือนรูปแนบงาน แล้วเก็บในเซิร์ฟเวอร์ (แทนรูปเดิมของขั้นตอนนั้น) */
async function attachProof(id, i, input) {
  const file = input.files?.[0]; input.value = '';
  const p = projects.find(x => x.id === id); if (!file || !p || !canEditProject(currentUser, p)) return;
  let photo;
  try { const pid = await compressPhoto(file); photo = PHOTOS[pid]; dropPhoto(pid); } catch { return toast('เปิดไฟล์รูปนี้ไม่ได้'); }
  if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { photo })) toast('แนบรูปหลักฐานแล้ว');
  renderAll();
}
async function removeProof(id, i) {
  const p = projects.find(x => x.id === id); if (!p || !canEditProject(currentUser, p)) return;
  confirmDo('ลบรูปหลักฐาน?', 'รูปนี้จะถูกลบออกจากขั้นตอนของโปรเจกต์', async () => {
    if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { photo: null })) { closeModal(); toast('ลบรูปหลักฐานแล้ว'); }
    renderAll();
  });
}
function delTask(id, i) {
  const p = projects.find(x => x.id === id); if (!p || !canEditProject(currentUser, p)) return;
  confirmDo(`ลบขั้นตอน "${p.tasks[i].text}"?`, 'ขั้นตอนนี้และรูปหลักฐานจะถูกลบ', async () => {
    if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { delete: true })) { closeModal(); toast('ลบขั้นตอนแล้ว'); }
    renderAll();
  });
}
/* ย้ายลำดับขั้นตอน: ลากที่จับ (เมาส์/นิ้ว) ไปวางตำแหน่งใหม่ · คีย์บอร์ด: ที่จับ + ลูกศรขึ้น/ลง (บันทึกที่ server) */
async function moveTaskTo(id, i, to) {
  const p = projects.find(x => x.id === id), t = p?.tasks[i];
  if (!t || !canEditProject(currentUser, p) || to === i || to < 0 || to >= p.tasks.length) return;
  const [m] = p.tasks.splice(i, 1); p.tasks.splice(to, 0, m); renderAll();   // แสดงผลทันที ไม่รอ server
  await call(`/projects/${id}/tasks/${t.id}`, { moveTo: to });
  renderAll();
}
function pjGripKey(e, id, i) {
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  e.preventDefault(); const to = i + (e.key === 'ArrowUp' ? -1 : 1);
  moveTaskTo(id, i, to).then(() => setTimeout(() => (document.querySelector(`.pj-step[data-i="${to}"] .pj-grip`) as HTMLElement)?.focus(), 0));
}
function pjDragStart(e: PointerEvent, id, i) {
  const grip = e.currentTarget as HTMLElement, row = grip.closest('.pj-step') as HTMLElement, list = row?.parentElement;
  if (!row || !list || e.button > 0) return;
  e.preventDefault();
  const rows = [...list.querySelectorAll<HTMLElement>(':scope > .pj-step')], h = row.getBoundingClientRect().height + (parseFloat(getComputedStyle(row).marginBottom) || 0);
  const mids = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
  const y0 = e.clientY; let to = i;
  row.classList.add('pj-dragging'); list.classList.add('pj-sorting'); grip.setPointerCapture(e.pointerId);
  const move = (ev: PointerEvent) => {
    const dy = ev.clientY - y0, y = mids[i] + dy;
    row.style.transform = `translateY(${dy}px)`;
    to = i; for (let k = 0; k < rows.length; k++) { if (k < i && y < mids[k]) { to = k; break; } if (k > i && y > mids[k]) to = k; }
    rows.forEach((r, k) => { if (k === i) return; r.style.transform = k >= Math.min(i, to) && k <= Math.max(i, to) && to !== i ? `translateY(${to > i ? -h : h}px)` : ''; });
  };
  const end = () => {
    grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
    rows.forEach(r => { r.style.transform = ''; }); row.classList.remove('pj-dragging'); list.classList.remove('pj-sorting');
    if (to !== i) moveTaskTo(id, i, to);
  };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
}
async function addTask(id) {
  const p = projects.find(x => x.id === id), t = $('newTask').value.trim();
  if (!t || !p || !canEditProject(currentUser, p)) return;
  await call(`/projects/${id}/tasks`, { text: t });
  renderAll();
  setTimeout(() => $('newTask')?.focus(), 0);   // พิมพ์ขั้นต่อไปได้เลย
}
/* ฟอร์มโปรเจกต์ (สร้าง/แก้ไขใช้ฟอร์มเดียว): ช่างเลือกได้หลายคน · ประเภท บริษัท สถานที่ ไม่บังคับ · ใส่สถานที่อื่นที่ไม่ใช่ลูกค้าได้ (ชื่อที่/ที่อยู่/ลิงก์แผนที่) */
function pjTechSum() {
  const n = [...document.querySelectorAll<HTMLInputElement>('input[name=pjtech]:checked')].map(x => x.dataset.name);
  $('pjTechSum').textContent = n.length ? n.join(', ') : 'ยังไม่เลือก';
}
let pjNewCust = '';   // ลูกค้าใหม่ที่สร้างจากฟอร์มนี้แล้ว (บันทึกโปรเจกต์ไม่ผ่าน → กดซ้ำไม่สร้างลูกค้าซ้ำ)
function pjCustChange() {
  const c = $('pjCust').value, isNew = c === '__new';
  $('pjNewBox').hidden = !isNew; $('pjSiteBox').hidden = isNew;
  $('pjSite').innerHTML = `<option value="">${c && !isNew ? 'ไม่ระบุ' : 'เลือกบริษัทก่อน'}</option>${c && !isNew ? siteOptions(c) + '<option value="__newbr">+ เพิ่มสถานที่ใหม่</option>' : ''}`;
  $('pjSite').disabled = !c || isNew;
  pjSiteChange();
  if (isNew) $('pjNcName').focus();
}
function pjSiteChange() {
  const on = ($('pjSite') as HTMLSelectElement)?.value === '__newbr';
  if ($('pjBrBox')) $('pjBrBox').hidden = !on;
  if (on) $('pjBrName').focus();
}
function pjCatChange() {
  const o = $('pjCat').value === '__other';
  $('pjCatOtherBox').hidden = !o;
  if (o) $('pjCatOther').focus();
}
function delProject(id) {
  const p = projects.find(x => x.id === id); if (!p || currentUser.role !== 'admin') return;
  confirmDo(`ลบโปรเจกต์ "${p.name}"?`, 'ขั้นตอนงานและรูปหลักฐานทั้งหมดจะถูกลบ กู้คืนไม่ได้', async () => {
    if (!await call(`/projects/${id}`, { delete: true }, 'cfErr')) return;
    closeModal(); toast('ลบโปรเจกต์แล้ว');
    if (sheetStack.at(-1)?.id === id) backSheet();
    renderAll();
  });
}
/* แท็บชนิดงานในฟอร์มโปรเจกต์: สลับไปฟอร์มงานช่าง/บริการ หรือ MA (หน้าต่างขนาดเดียวกัน) */
function goCreateKind(k: string) { if (k === 'special') return openSpecialForm(); openCreate(); (document.querySelector(`input[name=kind][value=${k}]`) as HTMLInputElement).checked = true; setCreateKind(k); }
function openProjectForm(id = '', name = '', branchId = '') {
  if (!isManager(currentUser)) return;
  const p = id ? projects.find(x => x.id === id) : null;
  if (id && !p) return;
  const sel = new Set(p ? pjTechs(p) : []);
  const catKey = p?.category && PROJECT_CATS[p.category] ? p.category : '', catOther = p?.category && !catKey ? pjCatLabel(p.category) : '';
  pjNewCust = '';
  const custOpts = (label, f) => { const l = Object.values(customers).filter(f).sort((a, b) => a.name.localeCompare(b.name, 'th')); return l.length ? `<optgroup label="${label}">${l.map(c => `<option value="${c.id}" ${p?.customer === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>` : ''; };
  const due = p ? p.due.toLocaleDateString('sv') : new Date(Date.now() + 7 * DAY * 1000).toLocaleDateString('sv');
  openModal(`<div class="mh"><h3>${p ? 'แก้ไขโปรเจกต์' : 'สร้างโปรเจกต์'}</h3>${xbtn()}</div>
    <div class="fl">ชนิดงาน <em>*</em><div class="catpick kindpick"><label><input type="radio" name="kind" value="service" onchange="goCreateKind('service')"><span>${ic('tool', 18)}งานช่าง/บริการ</span></label>
      ${currentUser.role === 'admin' ? `<label><input type="radio" name="kind" value="special" onchange="goCreateKind('special')"><span>${ic('star', 18)}งานพิเศษ</span></label>` : ''}
      <label><input type="radio" name="kind" value="ma" onchange="goCreateKind('ma')"><span>${ic('clock', 18)}${MA_NAME()}</span></label>
      <label><input type="radio" name="kind" value="project" checked><span>${ic('folder', 18)}โปรเจกต์</span></label></div></div>
    <div class="create-grid"><div class="cg-col">
    <label class="fl">ชื่อโปรเจกต์ <em>*</em><input id="pjName" maxlength="120" list="pjNameIdeas" autocomplete="off" placeholder="พิมพ์ เช่น ทำแอป · ทำห้องคอม · ติดตั้งเซิร์ฟเวอร์" value="${esc(p ? p.name : name)}"></label>
    <datalist id="pjNameIdeas">${[...new Set([...PROJECT_NAME_IDEAS, ...projects.map(x => x.name)])].map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>
    <div class="two"><label class="fl">ประเภทงาน (ไม่บังคับ)<select id="pjCat" onchange="pjCatChange()"><option value="">ไม่ระบุ</option>${Object.entries(PROJECT_CATS).map(([k, c]) => `<option value="${k}" ${catKey === k ? 'selected' : ''}>${c.label}</option>`).join('')}<option value="__other" ${catOther ? 'selected' : ''}>อื่นๆ (พิมพ์เอง)</option></select></label>
    <label class="fl">กำหนดเสร็จ <em>*</em><input id="pjDue" type="date" value="${due}"></label></div>
    <label class="fl" id="pjCatOtherBox" ${catOther ? '' : 'hidden'}>ประเภทงานอื่นๆ<input id="pjCatOther" maxlength="60" list="pjCatIdeas" autocomplete="off" placeholder="เช่น ระบบเสียง · เครื่องพิมพ์ · ระบบไฟฟ้า" value="${esc(catOther)}"></label>
    <datalist id="pjCatIdeas">${[...new Set([...PROJECT_CAT_IDEAS, ...projects.map(x => x.category).filter(c => c && !PROJECT_CATS[c] && !CATEGORIES[c])])].map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>
    <label class="fl">สาขา (ไม่บังคับ)<select id="pjBranch" onchange="$('pjBrNewBox').hidden = this.value !== '__new'; if (this.value === '__new') $('pjBrNew').focus()"><option value="">ไม่ระบุสาขา</option>${branches.map(b => `<option value="${b.id}" ${p?.branch === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}<option value="__new">+ เพิ่มสาขาใหม่</option></select></label>
    <label class="fl" id="pjBrNewBox" hidden>ชื่อสาขาใหม่ <em>*</em><input id="pjBrNew" maxlength="100" placeholder="เช่น สาขาบางนา"></label>
    <label class="fl">ลูกค้า (ไม่บังคับ)<select id="pjCust" onchange="pjCustChange()"><option value="">ไม่ระบุบริษัท</option><option value="__new">+ เพิ่มลูกค้าใหม่ (ลูกค้าโปรเจกต์)</option>${custOpts('ลูกค้าโปรเจกต์', c => c.contract === 'project')}${custOpts('ลูกค้า MA / งานช่าง/บริการ', c => c.contract !== 'project')}</select></label>
    <div class="card pj-newcust" id="pjNewBox" hidden><p class="hint" style="margin:0 0 8px">ลูกค้าใหม่จะอยู่ในหมวด "ลูกค้าโปรเจกต์" ในหน้าลูกค้า — เข้าไปเพิ่ม/แก้ข้อมูลทีหลังได้</p>
      <label class="fl">ชื่อลูกค้า / บริษัท <em>*</em><input id="pjNcName" maxlength="100" placeholder="เช่น บริษัท เอบีซี จำกัด หรือ คุณสมชาย"></label>
      <label class="fl">ที่อยู่<input id="pjNcAddr" maxlength="300" placeholder="ที่อยู่หน้างาน (ใส่ทีหลังได้)"></label>
      <div class="two"><label class="fl">ผู้ติดต่อ<input id="pjNcContact" maxlength="100"></label><label class="fl">เบอร์โทร<input id="pjNcPhone" maxlength="20" inputmode="tel"></label></div>
      <label class="fl">อีเมล<input id="pjNcEmail" maxlength="300" type="email" inputmode="email"></label></div>
    <div id="pjSiteBox"><label class="fl">สถานที่ของบริษัท (ไม่บังคับ)<select id="pjSite" onchange="pjSiteChange()"></select></label>
      <div class="pj-newbr" id="pjBrBox" hidden><div class="two"><label class="fl">ชื่อสถานที่ใหม่ <em>*</em><input id="pjBrName" maxlength="100" placeholder="เช่น โกดังบางนา"></label>
        <label class="fl">ที่อยู่<input id="pjBrAddr" maxlength="300" placeholder="ใส่ทีหลังได้"></label></div></div></div>
    <label class="fl">สถานที่อื่น / ที่อยู่ / ลิงก์แผนที่ (ไม่บังคับ)<input id="pjAddr" maxlength="300" placeholder="เช่น โกดังบางนา · 99 ถ.สุขุมวิท · หรือวางลิงก์ Google Maps" autocomplete="off" value="${esc(p?.location || '')}"></label>
    </div><div class="cg-col">
    <label class="fl">ค่าเดินทาง/เบี้ยเลี้ยง วันละ (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — ค่ากลางของทุกคน คิดตามจำนวนวันที่ช่างไปทำงานโปรเจกต์ (ติ๊กขั้นตอน/เขียนรายงานประจำวัน) · กำหนดแยกรายคนได้ที่ช่องข้างชื่อช่างด้านล่าง</small><input id="pjDayFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${p?.dayFee ?? ''}" placeholder="เช่น 500"></label>
    <div class="fl">ช่าง <em>*</em> <small class="hint">(เลือกได้หลายคน · คนแรกที่เลือกเป็นผู้รับผิดชอบหลัก)</small>
      <details class="techsel" id="pjTechSel" open><summary><span id="pjTechSum">ยังไม่เลือก</span></summary>
      <div class="tech-opts">${techs().map(x => `<label class="tchk"><input type="checkbox" name="pjtech" value="${x.id}" data-name="${esc(x.name)}" ${sel.has(x.id) ? 'checked' : ''} onchange="pjTechSum()">${avatarHtml(x, 26)}<b>${esc(x.name)}</b><small>${techLoad(x.id) ? `${techLoad(x.id)} งานเปิด` : 'ว่าง'}</small><input class="pj-tfee" type="number" inputmode="numeric" min="0" max="1000000" step="1" data-tech="${x.id}" value="${p?.techFees?.[x.id] ?? ''}" placeholder="บาท/วัน" title="เบี้ยเลี้ยงต่อวันของ ${esc(x.name)} (เว้นว่าง = ใช้ค่ากลาง)" aria-label="เบี้ยเลี้ยงต่อวันของ ${esc(x.name)}"></label>`).join('') || '<small class="hint">ยังไม่มีช่างในทีม</small>'}</div></details></div>
    ${p ? '' : `<label class="fl">ขั้นตอนงาน (บรรทัดละ 1 ขั้น · เพิ่มทีหลังได้)<textarea id="pjTasks" rows="4" placeholder="สำรวจหน้างาน&#10;เดินสาย&#10;ติดตั้ง&#10;ส่งมอบ"></textarea></label>`}
    </div></div>
    <div class="err" id="pjErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="pjGo" onclick="saveProject('${p ? p.id : ''}')">${p ? 'บันทึก' : 'สร้างโปรเจกต์'}</button></div>`);
  pjCustChange();
  if (branchId) $('pjBranch').value = branchId;
  if (p?.siteId) $('pjSite').value = p.siteId;
  pjTechSum();
  if (!p) $('pjName').focus();
}
async function saveProject(id = '') {
  if (!isManager(currentUser)) return;
  const name = $('pjName').value.trim(), due = $('pjDue').value, isNew = $('pjCust').value === '__new';
  const techIds = [...document.querySelectorAll<HTMLInputElement>('input[name=pjtech]:checked')].map(x => x.value);
  const cat = $('pjCat').value === '__other' ? $('pjCatOther').value.trim() : $('pjCat').value;
  const err = !name ? 'กรุณากรอกชื่อโปรเจกต์' : !due ? 'กรุณาเลือกวันกำหนดเสร็จ' : !techIds.length ? 'กรุณาเลือกช่างอย่างน้อย 1 คน'
    : $('pjCat').value === '__other' && !cat ? 'กรุณาพิมพ์ประเภทงาน' : isNew && !pjNewCust && !$('pjNcName').value.trim() ? 'กรุณากรอกชื่อลูกค้าใหม่'
    : !isNew && $('pjSite').value === '__newbr' && !$('pjBrName').value.trim() ? 'กรุณากรอกชื่อสถานที่ใหม่'
    : $('pjBranch').value === '__new' && !$('pjBrNew').value.trim() ? 'กรุณากรอกชื่อสาขาใหม่' : '';
  if (err) { $('pjErr').textContent = err; return; }
  $('pjGo').setAttribute('disabled', '');
  let customer = $('pjCust').value, siteId = customer && !isNew ? $('pjSite').value : '';
  if (siteId === '__newbr') {   // เพิ่มสาขาใหม่ของบริษัทนี้ แล้วใช้กับโปรเจกต์เลย
    const name = $('pjBrName').value.trim(), have = sitesFor(currentUser, customer).find(x => x.name.trim() === name);
    if (have) siteId = have.id;
    else {
      const r = await call(`/customers/${customer}/sites`, { name, address: $('pjBrAddr').value.trim() || '-' }, 'pjErr');
      if (!r) { $('pjGo')?.removeAttribute('disabled'); return; }
      siteId = r.id || sitesFor(currentUser, customer).find(x => x.name.trim() === name)?.id || '';
    }
  }
  if (isNew) {   // ลูกค้าใหม่ → บริษัทลูกค้าแบบ "ลูกค้าโปรเจกต์" พร้อมสถานที่แรก
    if (!pjNewCust) {
      const addr = $('pjNcAddr').value.trim(), contact = $('pjNcContact').value.trim(), phone = $('pjNcPhone').value.trim();
      const c = await call('/customers', { name: $('pjNcName').value.trim(), contract: 'project', contact, phone, email: $('pjNcEmail').value.trim(),
        site: { name: 'ที่ตั้งหลัก', address: addr || '-', contact, phone } }, 'pjErr');
      if (!c) { $('pjGo')?.removeAttribute('disabled'); return; }
      pjNewCust = c.id;
    }
    customer = pjNewCust; siteId = sitesFor(currentUser, customer)[0]?.id || '';
  }
  let branchId = $('pjBranch').value;
  if (branchId === '__new') {   // เพิ่มสาขาใหม่แล้วใช้กับโปรเจกต์เลย (ชื่อซ้ำ = ใช้สาขาเดิม)
    const nm = $('pjBrNew').value.trim(), have = branches.find(b => b.name.trim().toLowerCase() === nm.toLowerCase());
    if (have) branchId = have.id;
    else { const r = await call('/branches', { name: nm }, 'pjErr'); if (!r) { $('pjGo')?.removeAttribute('disabled'); return; } branchId = r.id; }
  }
  const body: any = { branchId, name, category: cat, customerId: customer, siteId, techIds, due, location: $('pjAddr').value.trim(), dayFee: $('pjDayFee').value.trim() === '' ? null : Number($('pjDayFee').value),
    techFees: Object.fromEntries([...document.querySelectorAll<HTMLInputElement>('.pj-tfee')].filter(i => i.value.trim() !== '' && techIds.includes(i.dataset.tech)).map(i => [i.dataset.tech, Number(i.value)])) };
  if (!id) body.tasks = $('pjTasks').value.split('\n').map(s => s.trim()).filter(Boolean);
  const d = await call(id ? `/projects/${id}` : '/projects', body, 'pjErr');
  if (!d) { $('pjGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast(id ? 'บันทึกโปรเจกต์แล้ว' : 'สร้างโปรเจกต์แล้ว'); renderAll();
  if (!id) openProject(d.id);
}

/* ปฏิทินงาน (ช่าง = นัดของตัวเอง · หัวหน้าทีม = ทั้งหมด): งานที่วางวันไว้และยังไม่เสร็จ แยกเป็นวัน */
const plannedTickets = u => visibleTickets(u).filter(t => t.plan && isOpen(t)).sort((a, b) => (a.plan.date + a.plan.from) < (b.plan.date + b.plan.from) ? -1 : 1);
/* ปฏิทินแสดงงานทั้งหมดของผู้ใช้ (รวมที่เสร็จแล้ว/เคยทำ) แยกสี: ฟ้า = ได้รับมอบหมายและยังไม่เสร็จ · ส้ม = เลยกำหนดแล้วยังไม่เสร็จ · เขียว = เสร็จแล้ว
   งานที่ไม่มีวันนัดแต่ออกใบรายงานแล้ว วางตามวันที่ออกใบรายงาน */
const hm2 = (d: Date) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
const calTickets = u => visibleTickets(u).map(t => t.plan ? t : t.report ? { ...t, plan: { date: new Date(t.report.at).toLocaleDateString('sv'), from: hm2(new Date(t.report.at)), to: hm2(new Date(t.report.at)) } } : null)
  .filter(Boolean).sort((a, b) => (a.plan.date + a.plan.from) < (b.plan.date + b.plan.from) ? -1 : 1);
/* สีปฏิทินตามสถานะจริง: ปิดงาน = เสร็จ · รอเซ็นรับ · พักงาน · กำลังทำ · เลยวันนัด (ยังไม่เริ่ม) = แดง · ที่เหลือ = รอทำ */
/* งานนัดวันนี้ที่ยังไม่กดรับ (ยังไม่เป็น "กำลังทำ") = today → วงส้มโปร่ง · กดรับแล้ว = prog → จุดส้มทึบ */
const calKind = t => { const d = new Date().toLocaleDateString('sv'); return !isOpen(t) ? (t.status === 'resolved' ? 'sign' : 'done') : t.status === 'in_progress' ? 'prog' : t.status === 'pending' ? 'hold' : t.plan.date < d ? 'late' : t.plan.date === d ? 'today' : 'open'; };
const CAL_KIND_LABEL = { today: 'รอรับงาน', open: 'รอทำ', prog: 'กำลังทำ', hold: 'พักงาน', sign: 'รอเซ็นรับ', late: 'เลยกำหนด', done: 'เสร็จแล้ว' };
const thDate = d => new Date(d + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });   // เช่น 26 ตุลาคม 2569
/* ปฏิทินรายเดือน: ตารางเดือน (จุดบอกวันที่มีนัด) + รายการนัดของวันที่เลือกอยู่ใต้ตาราง */
let calMonth = null, calSel = null;   // calMonth = วันที่ 1 ของเดือนที่แสดง · calSel = 'YYYY-MM-DD'
const ymd = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/* หัวข้อในปฏิทิน: งาน MA ตัดคำนำ "IT Maintenance Service ·" ที่เหมือนกันทุกงานออก ให้เห็นชื่อบริษัททันที (บรรทัดล่างไม่ซ้ำชื่อบริษัท) */
const calTitle = t => (isMAJob(t) ? t.subject.replace(/^(?:ตรวจเช็ก MA|IT Maintenance Service)\s*·?\s*/, '') || t.subject : t.subject);
const calRow = t => { const co = t.customer ? custName(t.customer) : '', ttl = calTitle(t), tm = t.plan.from === t.plan.to ? t.plan.from : t.plan.from + '–' + t.plan.to;   // ชื่อบริษัทขึ้นก่อน · เวลาเป็นตัวเล็ก
  return `<button class="trow k-${calKind(t)}${dueNotStarted(t) ? ' tkun' : ''}" onclick="closeModal();openTicket('${t.id}')"><div class="tr-m"><b>${esc(co && co !== '-' ? co : ttl)}</b><small><span class="cal-tm">${tm}</span> · ${TYPE_LABEL[typeOf(t)] || 'งานช่าง/บริการ'}${co && !isMAJob(t) ? ' · ' + esc(ttl) : ''}${siteLabel(t) !== '-' && !co.includes(siteLabel(t)) ? ' · ' + esc(siteLabel(t)) : ''}${isManager(currentUser) ? ' · ' + esc(t.assignee ? shortOf(t.assignee) : 'ยังไม่มอบหมาย') : ''}</small></div><span class="ck ck-${calKind(t)}">${CAL_KIND_LABEL[calKind(t)]}</span>${ic('right', 16, 2)}</button>`; };
/* นัดส่วนตัวของทีมงาน (ช่าง/หัวหน้า/ผู้ดูแล): เลือกวันในปฏิทินก่อน แล้วค่อยใส่รายละเอียด + เตือนความจำ
   shortcut: เก็บในเบราว์เซอร์เครื่องนี้ (เหมือนโน้ตส่วนตัว) และเตือนได้เฉพาะตอนเปิดหน้าเว็บค้างไว้ — เพิ่มลงปฏิทินในเครื่อง (.ics) เพื่อให้มือถือเตือนแม้ปิดเว็บ; ย้ายไปเก็บที่ server + Web Push เมื่อมีโดเมน HTTPS */
const evKey = () => `gitsd-events-${currentUser.id}`, firedKey = () => `gitsd-events-fired-${currentUser.id}`;
const myEvents = () => (currentUser && isStaff(currentUser) ? store.get(evKey(), []) : []);
const REMIND = [[-1, 'ไม่เตือน'], [0, 'ตรงเวลา'], [15, 'ก่อน 15 นาที'], [60, 'ก่อน 1 ชั่วโมง'], [1440, 'ก่อน 1 วัน']];
const calKey = x => (x.ev ? x.ev.from : x.pj ? '' : x.plan.from);
/* โปรเจกต์ขึ้นในปฏิทินวันที่กำหนดเสร็จ (ช่างในโปรเจกต์ หัวหน้าทีม ผู้ดูแล ลูกค้าบริษัทนั้น) · สีตามความคืบหน้า: ครบ 100% = เสร็จ · เลยกำหนด = แดง */
const pjDay = p => (p.due instanceof Date && !isNaN(+p.due) ? p.due.toLocaleDateString('sv') : '');
const calProjects = () => (currentUser ? projects.filter(p => pjDay(p) && canSeeProject(currentUser, p)) : []);
const pjKind = p => (pct(p) >= 100 ? 'done' : pjDay(p) < new Date().toLocaleDateString('sv') ? 'late' : 'open');
const KIND_ORDER = ['late', 'today', 'prog', 'open', 'sign', 'hold', 'done', 'ev'];   // จุดในปฏิทินรายเดือน: 1 งาน = 1 จุด (สูงสุด 4 จุด) เรียงงานที่ต้องสนใจก่อน
const calKindX = x => (x.pj ? pjKind(x.pj) : calKind(x));
const pjRow = p => `<button class="trow k-${pjKind(p)}" onclick="closeModal();openProject('${p.id}')"><div class="tr-m"><b>${ic('folder', 14, 2)} กำหนดเสร็จ · ${esc(p.name)}</b><small>โปรเจกต์ · ${pct(p)}%${p.customer ? ' · ' + esc(custName(p.customer)) : ''}${pjTechs(p).length ? ' · ' + esc(pjTechs(p).map(shortOf).join(', ')) : ''}</small></div><span class="ck ck-${pjKind(p)}">${CAL_KIND_LABEL[pjKind(p)]}</span>${ic('right', 16, 2)}</button>`;
const calRowX = x => (x.ev ? evRow(x.ev) : x.pj ? pjRow(x.pj) : calRow(x));
const evRow = e => `<button class="trow" onclick="openEvForm('${e.date}', '${e.id}')"><div class="tr-m"><b>${e.from}${e.to ? '–' + e.to : ''} · ${esc(e.title)}</b><small>${e.src === 'outlook' ? 'นำเข้าจาก Outlook' : 'นัดของฉัน'}${e.remind >= 0 ? ' · เตือน' + String(REMIND.find(r => r[0] === e.remind)[1]).replace('ก่อน', 'ก่อน ') : ''}${e.note ? ' · ' + esc(e.note) : ''}</small></div>${ic('pen', 16, 2)}</button>`;
/* มุมมองรายการเลื่อนลง (เหมือน MS Teams): ทุกวันที่มีนัดเรียงต่อกัน หัววันติดบนขณะเลื่อน ชื่อเดือนด้านบนเปลี่ยนตามที่เลื่อนอยู่ · เปิดมาเลื่อนไปที่วันนี้ให้ */
let calViewPick = '';   // สลับเองได้ชั่วคราว ไม่จำ: เปิดปฏิทินใหม่เริ่มตามบทบาทเสมอ — ผู้ดูแล/หัวหน้าทีม = เดือน · ช่างและคนอื่น = รายการ (เจ้าของสั่ง 5 ธ.ค. 2026)
const calViewNow = () => calViewPick || (currentUser && isManager(currentUser) ? 'month' : 'agenda');
const calViewBtn = () => `<button class="btn sm ag-sw" onclick="calSetView('${calViewNow() === 'agenda' ? 'month' : 'agenda'}')" aria-label="สลับมุมมองปฏิทิน">${calViewNow() === 'agenda' ? 'เดือน' : 'รายการ'}</button>`;
function calSetView(v) { calViewPick = v; calRefresh(); }
function calToday() { const el = document.querySelector('.ag-scroll'); if (!el) { calMonth = null; calSel = null; calRefresh(); return; } agScrollTo(el, true); }
function agScrollTo(el, smooth) {
  const t = el.querySelector('.ag-d.today') || [...el.querySelectorAll('.ag-d')].find(d => d.dataset.d >= ymd(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  if (t) el.scrollTo({ top: t.offsetTop - el.offsetTop - 2, behavior: smooth ? 'smooth' : 'auto' }); agLabel(el);
}
function agLabel(el) {
  const top = el.scrollTop + 4, ds = [...el.querySelectorAll('.ag-d')]; let cur = ds[0];
  for (const d of ds) { if (d.offsetTop - el.offsetTop <= top + 40) cur = d; else break; }
  const l = el.parentElement.querySelector('.ag-month'); if (l && cur) l.textContent = cur.dataset.l;
}
document.addEventListener('scroll', e => { const t = e.target as HTMLElement; if (t && t.classList && t.classList.contains('ag-scroll')) agLabel(t); }, true);
new MutationObserver(() => document.querySelectorAll('.ag-scroll:not([data-i])').forEach(el => { el.setAttribute('data-i', '1'); agScrollTo(el, false); })).observe(document.body, { childList: true, subtree: true });
function agendaInner(pl) {
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), canAdd = isStaff(currentUser), addFn = isManager(currentUser) ? 'openJobForm' : 'openEvForm';   // ปฏิทินแบบย่อ: หัวหน้าทีม/แอดมินเพิ่มงานด้วยฟอร์มสร้างงานเหมือนปฏิทินเต็ม
  const by = {}; pl.forEach(t => (by[t.plan.date] ||= []).push(t)); myEvents().forEach(e => (by[e.date] ||= []).push({ ev: e })); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p })); by[today] ||= [];
  /* ทุกวันต่อเนื่อง ตั้งแต่ต้นเดือนก่อน ถึงสิ้นเดือนถัดไปอีก 2 เดือน (วันว่างเป็นแถวบาง) + วันที่มีนัดนอกช่วงนี้ */
  const all = new Set(Object.keys(by));
  for (let d = new Date(now.getFullYear(), now.getMonth() - 1, 1), end = new Date(now.getFullYear(), now.getMonth() + 3, 0); d <= end; d.setDate(d.getDate() + 1)) all.add(d.toLocaleDateString('sv'));
  const days = [...all].sort();
  const body = days.map(d => {
    const dt = new Date(d + 'T00:00'), rows = (by[d] || []).sort((p, q) => (calKey(p) < calKey(q) ? -1 : 1)).map(calRowX).join(''), wk = dt.getDay() === 0 || dt.getDay() === 6;
    const none = canAdd ? `<button class="ag-none" onclick="${addFn}('${d}')">ว่าง · เพิ่มนัด</button>` : '<span class="ag-none">ว่าง</span>';
    return `<section class="ag-d${d === today ? ' today' : ''}${d < today ? ' past' : ''}${rows ? '' : ' free'}${wk ? ' wkend' : ''}" data-d="${d}" data-l="${dt.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}"><div class="ag-h"><span class="ag-n">${dt.getDate()}</span><span class="ag-w">${dt.toLocaleDateString(loc(), { weekday: 'long' })}${d === today ? ' · วันนี้' : ''}</span>${rows ? '' : none}</div>${rows ? `<div class="ag-r">${rows}</div>` : ''}</section>`;
  }).join('');
  return `<div class="cal-h"><b class="ag-month">${now.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><span class="cal-r"><button class="btn sm ag-today" onclick="calToday()">วันนี้</button>${calViewBtn()}${canAdd ? `<button class="ibtn" onclick="${addFn}('${today}')" aria-label="${isManager(currentUser) ? 'สร้างงาน' : 'เพิ่มนัดของฉัน'}">${ic('plus', 18, 2)}</button><button class="ibtn cal-imp" onclick="openCalImport()" title="นำเข้านัดจาก Outlook" aria-label="นำเข้านัดจาก Outlook">${ic('download', 18, 2)}</button>` : ''}</span></div>
    <div class="cal-leg">${Object.entries(CAL_KIND_LABEL).map(([k, l]) => `<span class="ck ck-${k}">${l}</span>`).join('')}</div>
    <div class="ag-scroll">${body}</div>`;
}
function calInner(pl) {
  if (calViewNow() === 'agenda') return agendaInner(pl);
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), evs = myEvents(), canAdd = isStaff(currentUser);
  const base = calMonth || new Date(today.slice(0, 7) + '-01T00:00');
  const y = base.getFullYear(), m = base.getMonth(), first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), ym = ymd(y, m, 1).slice(0, 7);
  const by = {}; pl.forEach(t => (by[t.plan.date] ||= []).push(t)); evs.forEach(e => (by[e.date] ||= []).push({ ev: e })); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p }));
  const inMonth = Object.keys(by).filter(d => d.startsWith(ym)).sort();
  const sel = calSel && calSel.startsWith(ym) ? calSel : (by[today] || (canAdd && today.startsWith(ym)) ? today : inMonth[0] || null);
  const cells = [...Array(first).fill('<i></i>'), ...Array.from({ length: days }, (_, i) => { const d = ymd(y, m, i + 1), n = by[d]?.length || 0, ks = (by[d] || []).filter(x => !x.ev).map(calKindX), kc = ['late', 'today', 'prog', 'open', 'sign', 'hold', 'done'].find(k => ks.includes(k)) || 'ev';
    return `<button class="cal-c${n ? ' has' : ''}${d === today ? ' today' : ''}${d === sel ? ' sel' : ''}" onclick="calPick('${d}')"${isManager(currentUser) ? ` ondblclick="openJobForm('${d}')"` : ''} aria-label="${i + 1} ${base.toLocaleDateString(loc(), { month: 'long' })}${n ? ' มีนัด ' + n + ' งาน' : ''}">${i + 1}${n ? `<span class="cal-dots">${(by[d] || []).map(x => (x.ev ? 'ev' : calKindX(x))).sort((p, q) => KIND_ORDER.indexOf(p) - KIND_ORDER.indexOf(q)).slice(0, 4).map(k => `<u class="k-${k}"></u>`).join('')}${n > 4 ? '<em>+</em>' : ''}</span>` : ''}</button>`; })];
  const rows = sel ? (by[sel] || []).sort((p, q) => (calKey(p) < calKey(q) ? -1 : 1)).map(calRowX).join('') : '';
  return `<div class="cal-h"><button class="ibtn" onclick="calGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><b>${base.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><span class="cal-r">${calViewBtn()}<button class="ibtn cal-exp" onclick="closeModal();openBigCal()" aria-label="ขยายปฏิทิน" title="ขยายปฏิทิน">${ic('expand', 18, 2)}</button><button class="ibtn" onclick="calGo(1)" aria-label="เดือนถัดไป">${ic('right', 18, 2)}</button>${canAdd ? `<button class="ibtn cal-imp" onclick="openCalImport()" title="นำเข้านัดจาก Outlook" aria-label="นำเข้านัดจาก Outlook">${ic('download', 18, 2)}</button>` : ''}</span></div>
    <div class="cal-g">${(lang === 'en' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']).map(w => `<span>${w}</span>`).join('')}${cells.join('')}</div>
    <div class="cal-leg">${Object.entries(CAL_KIND_LABEL).map(([k, l]) => `<span class="ck ck-${k}">${l}</span>`).join('')}</div>
    ${sel ? `<div class="cal-day"><b>${new Date(sel + 'T00:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</b>${rows || '<p class="hint cal-none">ไม่มีนัดในวันนี้</p>'}${canAdd ? `<button class="btn sm" onclick="openEvForm('${sel}')">${ic('plus', 15, 2)}เพิ่มนัดของฉัน</button>` : ''}${isManager(currentUser) ? `<button class="btn sm" onclick="openJobForm('${sel}')">${ic('plus', 15, 2)}สร้างงาน</button>` : ''}</div>` : `<div class="hint cal-none">เดือนนี้ไม่มีนัดหมาย${canAdd ? ' — แตะวันที่เพื่อเพิ่มนัด' : ''}</div>`}`;
}
const calHtml = _pl => { const all = currentUser ? calTickets(currentUser) : []; return (all.length || calProjects().length || (currentUser && isStaff(currentUser)) ? `<div class="calwrap">${calInner(all)}</div>` : empty('ยังไม่มีนัดหมาย — หัวหน้าทีมวางวันและเวลาได้ในหน้ารายละเอียดงาน', 'clock')); };
const calRefresh = () => document.querySelectorAll('.calwrap').forEach(e => { e.innerHTML = calInner(calTickets(currentUser)); });
function calGo(n) { const now = new Date(), b = calMonth || new Date(now.getFullYear(), now.getMonth(), 1); calMonth = new Date(b.getFullYear(), b.getMonth() + n, 1); calSel = null; calRefresh(); }
function calPick(d) { calSel = d; calRefresh(); }
/* ปฏิทินเต็มจอ (หน้างาน กดปุ่มขยาย): ตารางเดือนแบบ Outlook · ในแต่ละวันเห็นเวลา ชื่องาน บริษัท ช่าง · กดงานเพื่อเปิด */
let bigMonth: Date | null = null, bigOpenDay = '';
const BIG_MAX = 4;
function openBigCal() { bigMonth = null; bigOpenDay = ''; $('doc').classList.add('open', 'bigcal'); $('doc').setAttribute('aria-hidden', 'false'); bigRender(); syncHistory(); }
function closeBigCal() { $('doc').classList.remove('bigcal'); closeDoc(); }
const bigGo = n => { const b = bigMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1); bigMonth = n === 0 ? null : new Date(b.getFullYear(), b.getMonth() + n, 1); bigOpenDay = ''; bigRender(); };
/* เพิ่มงานจากปฏิทินเต็มจอ: หัวหน้าทีม/แอดมิน = สร้างงาน · ช่าง = นัดของฉัน (เหมือนปฏิทินปกติ) */
const bigAdd = d => { closeBigCal(); isManager(currentUser) ? openJobForm(d) : openEvForm(d, ''); };
const bigMore = d => { bigOpenDay = bigOpenDay === d ? '' : d; bigRender(); };
/* ปฏิทินเดือนบนแดชบอร์ด: ในช่องวันเห็นงานเป็นแถบสั้น "ตัวย่อประเภท + ชื่อเต็มบริษัท (อังกฤษ ถ้ามี)" · ช่องแคบตัดด้วย … · กดแถบ = เปิดงาน · กดเลขวัน = เพิ่มงาน/นัด */
let dcMonth: Date | null = null;
const DC_AB = { ma: 'MA', service: 'ช่าง', incident: 'เหตุ', line: 'TK' };
const dcGo = (n: number) => { const b = dcMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1); dcMonth = n === 0 ? null : new Date(b.getFullYear(), b.getMonth() + n, 1); renderAll(); };
const dcAdd = (d: string) => { isManager(currentUser) ? openJobForm(d) : openEvForm(d, ''); };
function dcMore(d: string) { openBigCal(); bigMonth = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, 1); bigOpenDay = d; bigRender(); }
const DC_MAX = 3;
function dashCalHtml(u) {
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), b = dcMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const y = b.getFullYear(), m = b.getMonth(), first = new Date(y, m, 1).getDay(), nd = new Date(y, m + 1, 0).getDate(), weeks = Math.ceil((first + nd) / 7), staff = isStaff(u);
  const by: Record<string, any[]> = {}; calTickets(u).forEach(t => (by[t.plan.date] ||= []).push(t)); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p })); myEvents().forEach(e => (by[e.date] ||= []).push({ ev: e }));
  const chip = x => x.ev ? `<button class="dcal-e k-ev" onclick="openEvForm('${x.ev.date}','${x.ev.id}')" title="${esc(x.ev.title)}"><b>นัด</b> ${esc(x.ev.title)}</button>`
    : x.pj ? `<button class="dcal-e k-${pjKind(x.pj)}" onclick="openProject('${x.pj.id}')" title="${esc(x.pj.name)}"><b>PJ</b> ${esc(x.pj.customer ? enCust(x.pj.customer) : x.pj.name)}</button>`
    : `<button class="dcal-e k-${calKind(x)}" onclick="openTicket('${x.id}')" title="${esc(custName(x.customer) + ' · ' + x.subject)}"><b>${DC_AB[typeGroup(x)] || 'งาน'}</b> ${esc(x.customer && custName(x.customer) !== '-' ? enCust(x.customer) : calTitle(x))}</button>`;
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const dn = i - first + 1, out = dn < 1 || dn > nd, dt = new Date(y, m, dn), d = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate()), rows = (by[d] || []).sort((p, q) => ((p.ev || p.pj ? '' : p.plan.from) < (q.ev || q.pj ? '' : q.plan.from) ? -1 : 1)), more = rows.length - DC_MAX;
    return `<div class="dcal-c${out ? ' out' : ''}${d === today ? ' today' : ''}${dt.getDay() % 6 === 0 ? ' wk' : ''}"${staff ? ` ondblclick="dcAdd('${d}')"` : ''}><span class="dcal-n">${dt.getDate()}</span>${rows.slice(0, DC_MAX).map(chip).join('')}${more > 0 ? `<button class="dcal-more" onclick="dcMore('${d}')">+${more} งาน</button>` : ''}</div>`;
  }).join('');
  return `<div class="dcal-h"><b>${esc(b.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }))}</b><span><button class="btn sm" onclick="dcGo(0)">วันนี้</button><button class="ibtn" onclick="dcGo(-1)" aria-label="เดือนก่อน">${ic('back', 16, 2)}</button><button class="ibtn" onclick="dcGo(1)" aria-label="เดือนถัดไป">${ic('right', 16, 2)}</button><button class="ibtn cal-exp" onclick="openBigCal()" aria-label="ขยายปฏิทิน" title="ขยายปฏิทิน">${ic('expand', 16, 2)}</button></span></div>
    <div class="dcal-w">${(lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']).map(w => `<span>${w}</span>`).join('')}</div>
    <div class="dcal-g" style="--wk:${weeks}">${cells}</div>`;
}
function bigRender() {
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), b = bigMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const y = b.getFullYear(), m = b.getMonth(), first = new Date(y, m, 1).getDay(), nd = new Date(y, m + 1, 0).getDate(), weeks = Math.ceil((first + nd) / 7);
  const by: Record<string, any[]> = {}; calTickets(currentUser).forEach(t => (by[t.plan.date] ||= []).push(t)); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p }));
  const item = t => { const co = t.customer && custName(t.customer) !== '-' ? custName(t.customer) : '', k = calKind(t), tm = t.plan.from === t.plan.to ? t.plan.from : `${t.plan.from}–${t.plan.to}`, tc = techsOf(t).map(nickOf).join(', ');
    const sub = [isMAJob(t) ? '' : calTitle(t), siteLabel(t) !== '-' ? siteLabel(t) : ''].filter(Boolean).join(' · ');
    return `<button class="bc-e k-${k}" onclick="closeBigCal();openTicket('${t.id}')" title="${esc(co + ' · ' + t.subject)}"><span class="bc-t"><b>${tm}</b><em>${CAL_KIND_LABEL[k]}</em></span><b class="bc-co">${esc(co || calTitle(t))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}<small class="bc-tc">${ic('user', 11, 2)}${esc(tc || 'ยังไม่มีช่าง')}</small></button>`; };
  /* บริษัทเดียวกันในวันเดียวกัน = การ์ดเดียว (รายการงานเรียงเป็นบรรทัดข้างใน กดแต่ละบรรทัดเพื่อเปิดงาน) */
  const grpItem = ts => { if (ts.length === 1) return item(ts[0]);
    const k = KIND_ORDER.find(x => ts.some(t => calKind(t) === x)) || 'open', co = custName(ts[0].customer), tc = [...new Set(ts.flatMap(t => techsOf(t).map(nickOf)))].join(', ');
    return `<div class="bc-e bc-grp k-${k}"><span class="bc-t"><b>${ts.length} งาน</b></span><b class="bc-co">${esc(co)}</b>${ts.slice().sort((a, b) => (a.plan.from < b.plan.from ? -1 : 1)).map(t => `<button class="bc-sub k-${calKind(t)}" onclick="closeBigCal();openTicket('${t.id}')"><span>${t.plan.from === t.plan.to ? t.plan.from : t.plan.from + '–' + t.plan.to}</span><em>${CAL_KIND_LABEL[calKind(t)]}</em><span class="bc-st">${esc(isMAJob(t) ? 'งาน MA' : calTitle(t))}</span></button>`).join('')}<small class="bc-tc">${ic('user', 11, 2)}${esc(tc || 'ยังไม่มีช่าง')}</small></div>`; };
  const dayCards = rows => { const g: Record<string, any> = {}, out: any[] = []; rows.forEach(x => { if (x.pj || !x.customer || custName(x.customer) === '-') { out.push(x); return; } if (!g[x.customer]) { g[x.customer] = { grp: [] }; out.push(g[x.customer]); } g[x.customer].grp.push(x); }); return out; };
  const pjItem = p => `<button class="bc-e k-pj" onclick="closeBigCal();openProject('${p.id}')"><span class="bc-t"><b>โปรเจกต์</b><em>กำหนดเสร็จ ${pct(p)}%</em></span><b class="bc-co">${esc(p.name)}</b>${p.customer ? `<small>${esc(custName(p.customer))}</small>` : ''}</button>`;
  const cellsA = Array.from({ length: weeks * 7 }, (_, i) => {
    const dn = i - first + 1, out = dn < 1 || dn > nd, dt = new Date(y, m, dn), d = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate()), raw = (by[d] || []).sort((p, q) => ((p.pj ? '' : p.plan.from) < (q.pj ? '' : q.plan.from) ? -1 : 1)), rows = dayCards(raw), all = bigOpenDay === d, show = all ? rows : rows.slice(0, BIG_MAX);
    return `<div class="bc-c${out ? ' out' : ''}${d === today ? ' today' : ''}${dt.getDay() % 6 === 0 ? ' wk' : ''}"${isStaff(currentUser) ? ` ondblclick="bigAdd('${d}')"` : ''}>${isStaff(currentUser) ? `<button class="bc-add" onclick="bigAdd('${d}')" aria-label="${isManager(currentUser) ? 'เพิ่มงาน' : 'เพิ่มนัด'} ${d}" title="${isManager(currentUser) ? 'เพิ่มงาน' : 'เพิ่มนัดของฉัน'}">+</button>` : ''}<span class="bc-n"><b class="bc-dn">${dn === 1 || (i === 0) ? dt.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) : dt.getDate()}</b>${raw.length ? `<i>${raw.length} งาน</i>` : ''}</span>${show.map(x => (x.pj ? pjItem(x.pj) : x.grp ? grpItem(x.grp) : item(x))).join('')}${rows.length > BIG_MAX ? `<button class="bc-more" onclick="bigMore('${d}')">${all ? 'ย่อ' : `+${rows.length - BIG_MAX} งาน`}</button>` : ''}</div>`;
  });
  const cells = Array.from({ length: weeks }, (_, w) => `<div class="bc-wk">${cellsA.slice(w * 7, w * 7 + 7).join('')}</div>`).join('');   // 1 สัปดาห์ = 1 แถว ความสูงตามช่องที่สูงสุด (ไม่ทับกัน)
  $('doc').innerHTML = `<div class="bc-bar"><button class="ibtn" onclick="closeBigCal()" aria-label="ปิดปฏิทิน">${ic('back', 22, 2)}</button><b>${esc(b.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }))}</b><span class="cal-leg">${Object.entries(CAL_KIND_LABEL).map(([k, l]) => `<span class="ck ck-${k}">${l}</span>`).join('')}</span><span class="bc-nav"><button class="btn sm" onclick="bigGo(0)">วันนี้</button><button class="ibtn" onclick="bigGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><button class="ibtn" onclick="bigGo(1)" aria-label="เดือนถัดไป">${ic('right', 18, 2)}</button></span></div>
    <div class="bc-w">${(lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']).map(w => `<span>${w}</span>`).join('')}</div>
    <div class="bc-g">${cells}</div>`;
}
function openEvForm(date, id) {
  const e = id ? myEvents().find(x => x.id === id) : null;
  if (id && !e) return;
  openModal(`<div class="mh"><h3>${e ? 'แก้ไขนัดของฉัน' : 'เพิ่มนัดของฉัน'}</h3>${xbtn()}</div>
    <label class="fl">วันที่<input id="evDate" type="date" value="${e?.date || date}"></label>
    <label class="fl">เรื่อง <em>*</em><input id="evTitle" maxlength="100" value="${esc(e?.title || '')}" placeholder="เช่น ไปตรวจเช็กเครื่องที่ บริษัท…"></label>
    <div class="two"><label class="fl">เริ่ม <em>*</em><input id="evFrom" type="time" value="${e?.from || '09:00'}"></label><label class="fl">สิ้นสุด<input id="evTo" type="time" value="${e?.to || ''}"></label></div>
    <label class="fl">รายละเอียด<textarea id="evNote" rows="2" maxlength="500" placeholder="สถานที่ ผู้ติดต่อ สิ่งที่ต้องเตรียม…">${esc(e?.note || '')}</textarea></label>
    <label class="fl">เตือนความจำ<select id="evRemind">${REMIND.map(([v, l]) => `<option value="${v}" ${(e ? e.remind : 15) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="hint">เตือนเมื่อเปิดหน้าเว็บค้างไว้ · อยากให้มือถือเตือนแม้ปิดเว็บ กด "เพิ่มลงปฏิทินในเครื่อง" หลังบันทึก</p>
    <div class="err" id="evErr" role="alert"></div>
    <div class="row end">${e ? `<button class="btn ghost-red" onclick="delEv('${e.id}')">ลบ</button><button class="btn" onclick="evIcs('${e.id}')">เพิ่มลงปฏิทินในเครื่อง</button>` : '<button class="btn" onclick="closeModal()">ยกเลิก</button>'}<button class="btn primary" onclick="saveEv('${e?.id || ''}')">บันทึก</button></div>`);
}
function saveEv(id) {
  const v = k => $(k).value.trim(), date = v('evDate'), title = v('evTitle'), from = v('evFrom'), to = v('evTo'), remind = +$('evRemind').value;
  const err = !/^\d{4}-\d{2}-\d{2}$/.test(date) ? 'เลือกวันที่' : !title ? 'กรุณากรอกเรื่อง' : !from ? 'เลือกเวลาเริ่ม' : to && to <= from ? 'เวลาสิ้นสุดต้องหลังเวลาเริ่ม' : '';
  if (err) { $('evErr').textContent = err; return; }
  const evs = myEvents(), ev = { id: id || `E${Date.now().toString(36)}`, date, title, from, to, note: v('evNote'), remind };
  store.set(evKey(), id ? evs.map(x => (x.id === id ? ev : x)) : [...evs, ev]);
  const fired = store.get(firedKey(), {}); delete fired[ev.id]; store.set(firedKey(), fired);
  if (remind >= 0 && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  calSel = date; calMonth = new Date(date.slice(0, 7) + '-01T00:00'); closeModal(); calRefresh(); toast('บันทึกนัดแล้ว');
}
function delEv(id) {
  const e = myEvents().find(x => x.id === id); if (!e) return;
  confirmDo('ลบนัดนี้?', e.title, () => { store.set(evKey(), myEvents().filter(x => x.id !== id)); closeModal(); calRefresh(); toast('ลบนัดแล้ว'); }, () => openEvForm('', id));
}
function evIcs(id) {
  const e = myEvents().find(x => x.id === id); if (!e) return;
  const t = (d, hm) => `${d.replace(/-/g, '')}T${hm.replace(':', '')}00`, esc2 = x => String(x).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT//Service Desk//TH', 'BEGIN:VEVENT', `UID:${e.id}@guru-itsolution`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${t(e.date, e.from)}`, `DTEND:${t(e.date, e.to || e.from)}`, `SUMMARY:${esc2(e.title)}`, e.note ? `DESCRIPTION:${esc2(e.note)}` : '', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc2(e.title)}`, `TRIGGER:-PT${Math.max(0, e.remind)}M`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n') + '\r\n';
  saveBlob(new Blob([ics], { type: 'text/calendar' }), `event-${e.date}.ics`);
  toast('ดาวน์โหลดไฟล์นัดแล้ว — เปิดไฟล์เพื่อเพิ่มลงปฏิทินในเครื่อง');
}
/* นำเข้านัดจากไฟล์ปฏิทิน Outlook (.ics/.csv): แต่ละคนนำเข้าของตัวเอง เก็บเป็น "นัดของฉัน" ในเบราว์เซอร์เครื่องนี้ (ไม่ส่งขึ้นเซิร์ฟเวอร์) · ตัวอ่านไฟล์อยู่ calimport.ts */
let calImp: { all: any[]; fresh: any[]; skipped: number; name: string } | null = null;
const calImpRange = () => { const t = new Date(), a = new Date(t.getTime() - 30 * 86400000), b = new Date(t.getFullYear(), t.getMonth() + 12, t.getDate()); return [ymd(a.getFullYear(), a.getMonth(), a.getDate()), ymd(b.getFullYear(), b.getMonth(), b.getDate())]; };
/* Outlook ส่งออก CSV ตามรหัสอักขระของ Windows (ไทย = windows-874) ไฟล์ที่เป็น UTF-8/UTF-16 ก็อ่านได้ */
function decodeCalFile(buf: ArrayBuffer): string {
  const u = new Uint8Array(buf);
  if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
  if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-874').decode(buf); }
}
let calImpReopen = false;   // เปิดมาจากหน้าต่างปฏิทิน: นำเข้าเสร็จแล้วกลับไปเปิดปฏิทินให้เห็นผล
function openCalImport() {
  if (!currentUser || !isStaff(currentUser)) return;
  calImp = null; calImpReopen = !!$('modalCard').querySelector('.calwrap');
  const have = myEvents().filter(e => e.src === 'outlook').length;
  openModal(`<div class="mh"><h3>นำเข้านัดจาก Outlook</h3>${xbtn()}</div>
    <p class="hint">เลือกไฟล์ปฏิทินที่ส่งออกจาก Outlook ของคุณเอง (.ics หรือ .csv) ระบบเพิ่มเป็น "นัดของฉัน" นำเข้าไฟล์เดิมซ้ำได้ ไม่เกิดนัดซ้ำ</p>
    <p class="hint">ส่งออกจาก Outlook: ปฏิทิน → ไฟล์ → บันทึกปฏิทิน (.ics) · หรือ ไฟล์ → เปิดและส่งออก → นำเข้า/ส่งออก → ส่งออกเป็นไฟล์ → CSV (ชื่อเมนูอาจต่างกันตามเวอร์ชัน)</p>
    <label class="fl">ไฟล์ปฏิทิน<input id="calImpFile" type="file" accept=".ics,.csv,text/calendar,text/csv" onchange="calImpPick(this)"></label>
    <div id="calImpInfo" class="hint" role="status"></div>
    <p class="hint">นัดที่นำเข้าเก็บในเบราว์เซอร์เครื่องนี้ของคุณเท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์ และหัวหน้าทีมมองไม่เห็น · ช่วงที่นำเข้า: 30 วันก่อนถึง 12 เดือนข้างหน้า · ไม่ตั้งเตือนความจำ</p>
    <div class="err" id="calImpErr" role="alert"></div>
    <div class="row end">${have ? `<button class="btn ghost-red" onclick="calImpClear()">ลบนัดที่นำเข้า (${have})</button>` : ''}<button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="calImpGo" onclick="calImpApply()" disabled>นำเข้า</button></div>`);
}
async function calImpPick(input: HTMLInputElement) {
  const f = input.files?.[0]; calImp = null; $('calImpErr').textContent = ''; $('calImpInfo').textContent = ''; ($('calImpGo') as HTMLButtonElement).disabled = true;
  if (!f) return;
  if (f.size > 5_000_000) { $('calImpErr').textContent = 'ไฟล์ใหญ่เกิน 5 MB — ส่งออกเฉพาะช่วงวันที่ที่ต้องการ'; return; }
  try {
    const [from, to] = calImpRange(), all = importCalendarText(f.name, decodeCalFile(await f.arrayBuffer()), from, to);
    const have = new Set(myEvents().map(e => e.id)), fresh = all.filter(e => !have.has(e.id));
    calImp = { all, fresh, skipped: all.length - fresh.length, name: f.name };
    if (!all.length) { $('calImpErr').textContent = 'ไม่มีนัดในช่วง 30 วันก่อนถึง 12 เดือนข้างหน้า'; return; }
    const dates = all.map(e => e.date).sort(), sample = all.slice(0, 3).map(e => `${thDate(e.date)} ${e.from}${e.to ? '–' + e.to : ''} ${esc(e.title)}`).join('<br>');
    $('calImpInfo').innerHTML = `พบ <b>${all.length}</b> นัด (${thDate(dates[0])} – ${thDate(dates[dates.length - 1])}) · เพิ่มใหม่ <b>${fresh.length}</b>${calImp.skipped ? ` · ข้าม ${calImp.skipped} (มีอยู่แล้ว)` : ''}<br><small>ตัวอย่าง:<br>${sample}</small><br><small>ตรวจวันที่/เวลาของตัวอย่างว่าตรงกับ Outlook ก่อนกดนำเข้า</small>`;
    ($('calImpGo') as HTMLButtonElement).disabled = !fresh.length;
  } catch (e) { $('calImpErr').textContent = e.message || 'อ่านไฟล์ไม่ได้'; }
}
function calImpApply() {
  if (!calImp?.fresh.length) return;
  const evs = myEvents(), n = calImp.fresh.length, first = calImp.fresh[0];
  store.set(evKey(), [...evs, ...calImp.fresh.map(({ uid, ...e }) => e)]);
  calSel = first.date; calMonth = new Date(first.date.slice(0, 7) + '-01T00:00'); calImp = null; closeModal(); if (calImpReopen) openCalendar(); else calRefresh(); toast(`นำเข้า ${n} นัดแล้ว`);
}
function calImpClear() {
  const n = myEvents().filter(e => e.src === 'outlook').length;
  if (!n) return;   // ลบเฉพาะนัดที่นำเข้า (นัดที่เพิ่มเองไม่ถูกลบ) นำเข้าไฟล์เดิมใหม่ได้
  store.set(evKey(), myEvents().filter(e => e.src !== 'outlook')); closeModal(); if (calImpReopen) openCalendar(); else calRefresh(); toast('ลบนัดที่นำเข้าแล้ว');
}
/* เตือนความจำ: ตรวจทุก 30 วินาที — เตือนครั้งเดียวต่อนัด เมื่อถึงเวลาเตือนและนัดยังไม่จบ (เปิดเว็บทีหลังเวลาเตือนแต่นัดยังไม่จบ ก็เตือน) */
function checkReminders() {
  if (!currentUser || !isStaff(currentUser)) return;
  const fired = store.get(firedKey(), {}), now = Date.now(); let changed = false;
  for (const e of myEvents()) {
    if (e.remind < 0 || fired[e.id]) continue;
    const start = new Date(`${e.date}T${e.from}`).getTime(), end = e.to ? new Date(`${e.date}T${e.to}`).getTime() : start + 3600000;
    if (now < start - e.remind * 60000 || now >= end) continue;
    fired[e.id] = true; changed = true;
    const msg = `${e.from} ${e.title}`;
    toast(msg, 15000);
    if ('Notification' in window && Notification.permission === 'granted') try { new Notification('เตือนความจำ', { body: `${e.from} · ${e.title}`, icon: 'img/icon-192.png', tag: e.id }); } catch { /* ไม่รองรับ */ }
    if (navigator.vibrate) navigator.vibrate(200);
  }
  if (changed) store.set(firedKey(), fired);
}
setInterval(checkReminders, 30000);

/* เรื่องจากบอท LINE ที่รอยืนยันบริษัท (หัวหน้าทีม/ผู้ดูแล): เลือกบริษัทให้ แล้วระบบเปิดงานและจำ LINE คนนี้ไว้ให้ครั้งต่อไป · ชื่อบริษัทที่ลูกค้าพิมพ์เป็นแค่คำบอกเล่า ต้องให้ทีมยืนยันเอง */
let lineCases: any[] = [], lcAt = 0;
function lcLoad() {
  if (!currentUser || !(isManager(currentUser) || currentUser.role === 'technician') || !lineOk || Date.now() - lcAt < 20000) return;
  lcAt = Date.now();
  api('/line-cases').then(r => { const ch = r.length !== lineCases.length; lineCases = r; if (ch && !modalOpen()) renderAll(); }).catch(() => {});
}
const modalOpen = () => !!$('modal')?.classList.contains('open');
const lcCard = () => { lcLoad(); return lineCases.length ? `<button class="mcard" onclick="lineView='new';goTab('line')"><i>${ic('chat', 22, 1.8)}</i><div><b>เรื่องจาก LINE รอยืนยัน</b><small>${lineCases.length} เรื่อง · เลือกบริษัทเพื่อเปิดงาน</small></div>${ic('right', 18, 2)}</button>` : ''; };
const lcNorm = v => String(v || '').toLowerCase().replace(/\(มหาชน\)|บริษัท|ห้างหุ้นส่วนจำกัด|หจก\.?|จำกัด|บจก\.?|มูลนิธิ|public company|company limited|co\.?,? ?ltd\.?|limited|corporation|corp\.?|\bltd\.?|\bco\.?\b|\binc\.?/g, '').replace(/[\s.,()\-_'"/&]+/g, '');
const lcGuess = c => { if (c.customerId) return c.customerId; const all = Object.values<any>(customers); for (const q of [c.groupName, c.companyText]) { const t = lcNorm(q); if (t.length < 3) continue; const hit = all.filter(x => [x.name, x.engName].some(n => { const m = lcNorm(n); return m.length >= 3 && (m === t || (t.length >= 4 && m.length >= 4 && (m.includes(t) || t.includes(m)))); })); if (hit.length === 1) return hit[0].id; } return ''; };
const lcCardsHtml = () => { const opts = Object.values<any>(customers).sort((a, b) => String(a.name).localeCompare(String(b.name), 'th')); return `<div class="lc-grid">` + lineCases.map(c => { const g = lcGuess(c), when = c.createdAt || c.at || c.created_at; return `<div class="lc-c">
    <div class="lc-top"><span class="lc-av">${esc(String(c.displayName || '?').trim().slice(0, 1).toUpperCase())}</span><div class="lc-who"><b>${esc(c.displayName || 'ไม่ทราบชื่อ')}</b><small>${c.groupName ? 'กลุ่ม “' + esc(c.groupName) + '”' : c.companyText ? 'แจ้งว่าเป็น “' + esc(c.companyText) + '”' : 'ไม่ได้บอกบริษัท'}${when ? ' · ' + esc(fmtD(when)) : ''}</small></div>${c.photos ? `<span class="lc-ph">รูป ${c.photos}</span>` : ''}</div>
    <h4 class="lc-s">${esc(c.subject)}</h4>
    ${c.detail && c.detail !== c.subject ? `<p class="lc-d">${esc(c.detail)}</p>` : ''}
    ${c.aiNote ? `<p class="lc-ai"><b>เอไอสรุป</b> ${esc(c.aiNote)}</p>` : ''}
    <label class="lc-pick"><span>เลือกบริษัทลูกค้า${g ? ' <em>· เทียบจากชื่อกลุ่ม/ชื่อที่แจ้ง (ชื่อไทย-อังกฤษ)</em>' : ''}</span><select id="lc-${c.id}"><option value="">— เลือกบริษัท —</option>${opts.map(o => `<option value="${o.id}" ${o.id === g ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
    <div class="lc-act"><button class="btn ghost-red" onclick="lcAct('${c.id}','reject')">ไม่ใช่งาน</button><button class="btn primary" onclick="lcAct('${c.id}','confirm')">${ic('check', 16, 2.2)}เปิดงาน</button></div></div>`; }).join('') + `</div>`; };
async function openLineCases() { lineView = 'new'; goTab('line'); }

/* ---------- แท็บ LINE (หัวหน้าทีม/ผู้ดูแล): งานที่บอท LINE ส่งเข้ามา — รอยืนยัน · งานค้าง · ประวัติและรายงานรายบริษัท (พิมพ์/ส่งอีเมลลูกค้า) · ไม่มีเรื่องเงิน (ส่วนใหญ่เป็นงานรีโมท) ---------- */
let lineView = 'all', lineFilter = 'new', lineCo = '', lineYm = '';
const lineTickets = () => tickets.filter(t => t.line);
/* หน้าทิกเก็ต แยกหมวดตามที่มาของงาน (เก็บประวัติทุกงานรวมที่เสร็จแล้ว · ไม่รวมงาน MA):
   งานจากไลน์ = มาจาก LINE · แจ้งเหตุ = ลูกค้าแจ้งเองในระบบ · งานบริการ = แอดมิน/หัวหน้าทีมสร้างสั่งงาน */
let tkCat = store.get('gitsd-tkcat', 'line');
// กติกาเดียวกับหน้าหลัก/หน้างาน (typeGroup) — เดิมเรียงต่างกัน: งาน LINE ที่เป็น MA / ร้องเรียนที่ทีมงานสร้าง ไปคนละหมวด ตัวเลขไม่ตรงกัน
const tkCatOf = t => { const g = typeGroup(t); return g === 'ma' ? '' : g; };
const TK_CATS = (): [string, string][] => [['incident', 'เหตุด่วน'], ...(lineOk ? [['line', 'งานจากไลน์'] as [string, string]] : [])];   // งานช่าง/บริการอยู่หน้า งาน ไม่แสดงในหน้า ทิกเก็ต
const curTkCat = () => (TK_CATS().some(([k]) => k === tkCat) ? tkCat : TK_CATS()[0][0]);
const tkTickets = () => { const k = curTkCat(); return tickets.filter(t => tkCatOf(t) === k); };
function setTkCat(k) { tkCat = k; store.set('gitsd-tkcat', k); lineSumCo = ''; lineFilter = 'new'; if (['sum', 'ai'].includes(lineView) || (k !== 'line' && ['new', 'ai', 'active'].includes(lineView))) lineView = 'all'; renderAll(); }
function setTkSumCat(k) { tkCat = k; store.set('gitsd-tkcat', k); lineSumCo = ''; renderAll(); }
/* หน้าสรุป: แท็บเลือกว่าจะสรุปหมวดไหน */
const tkSumCatTabs = () => `<div class="tbar tk-sumcat">${textTabs(TK_CATS().map(([k, l]) => [k, l, null]), curTkCat(), 'setTkSumCat')}</div>`;
/* งานจากไลน์: แท็บย่อย งาน / รอยืนยัน / เอไอ (เฉพาะหมวดไลน์ · ไม่อยู่ในหน้าสรุป) */
const tkLineTabs = () => !lineCases.length && lineView !== 'new' ? '' : `<div class="tbar lt-vbar">${textTabs([['all', 'งาน', null], ['new', 'รอยืนยัน', lineCases.length]], lineView === 'new' ? 'new' : 'all', 'setLineView')}</div>`;
const TK_CAT_IC = { incident: 'siren', line: 'ticket', service: 'tool' };
/* ชิปหมวดหน้าตาเดียวกับชิปประเภทงานหน้าหลัก/หน้างาน (typeChips) — ระบบย้ายชิปชุดแรกของหน้าขึ้นไปแถวหัวให้เอง */
const tkCatTabs = () => { const cur = curTkCat(); const on = k => (['sum', 'ai'].includes(k) ? lineView === k : !['sum', 'ai'].includes(lineView) && cur === k);
  const btn = (k, l, icon, n, fn) => `<button role="tab" aria-selected="${on(k)}" class="${on(k) ? 'on' : ''}" onclick="animSwap();${fn}">${ic(icon, 18, 1.9)}<span class="tc-l">${l}${n ? ` <b>${n}</b>` : ''}</span></button>`;
  return `<div class="tchips tk-cat" role="tablist" aria-label="ประเภทงาน">${TK_CATS().map(([k, l]) => btn(k, l, TK_CAT_IC[k], tickets.filter(t => tkCatOf(t) === k && isOpen(t)).length, `setTkCat('${k}')`)).join('')}${btn('sum', 'ประวัติการทำงาน', 'chart', 0, "setLineView('sum')")}${canLineAdmin(currentUser) ? `<button role="tab" aria-selected="${on('ai')}" class="tc-ic${on('ai') ? ' on' : ''}" onclick="animSwap();setLineView('ai')" title="ตั้งค่าเอไอ LINE" aria-label="ตั้งค่าเอไอ LINE">${ic('bot', 19, 1.9)}</button>` : ''}</div>`; };   // เอไอ = ปุ่มไอคอนหุ่นยนต์ข้าง สรุป (แอดมิน)
const lineBadge = () => lineCases.length + lineTickets().filter(t => t.status === 'new').length;
const setLineView = k => { lineView = k; lineSumCo = ''; renderAll(); };
const setLineFilter = k => { lineFilter = k; renderAll(); };
/* แท็บ เสร็จแล้ว ของทิกเก็ต: เลือกช่วงตามวันที่ทำเสร็จ (ค่าเริ่มต้น เดือนนี้) แทนตัวเลือกวัน */
let tkPer = 'month';
const setTkPer = k => { tkPer = k; renderAll(); };
const tkPerOk = t => tkPer === 'all' || inPer(new Date(tkDoneT(t) || t.history[t.history.length - 1].at).toLocaleDateString('sv'), tkPer);
const tkDoneSort = (a, b) => (tkDoneT(b) || 0) - (tkDoneT(a) || 0);
const tkPerBar = () => `<span class="per-w">${jobPerText(tkPer) ? `<span class="per-d">${esc(jobPerText(tkPer))}</span>` : ''}<label class="perpick ${tkPer !== 'all' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setTkPer(this.value)">${[['all', 'ทั้งหมด'], ['month', 'เดือนนี้'], ['week', 'สัปดาห์นี้'], ['day', 'วันนี้']].map(([k, l]) => `<option value="${k}" ${tkPer === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></span>`;
/* เลือกวันที่จะดู (หน้าทิกเก็ต · งานทั้งหมด): งานที่ลูกค้าแจ้ง / นัด / เสร็จ ในวันนั้น · ว่าง = ทุกวัน */
let lineDay = '';
/* งานของวันที่เลือก = แจ้ง/นัด/เสร็จวันนั้น · เลือก "วันนี้" รวมทุกงานที่ยังค้างอยู่ด้วย (แจ้งมาก่อนแต่ยังไม่เสร็จ = ยังเป็นงานของวันนี้ ห้ามหาย) */
const lineOnDay = t => [openedAt(t).toLocaleDateString('sv'), t.plan?.date, isNaN(tkDoneT(t)) ? '' : new Date(tkDoneT(t)).toLocaleDateString('sv')].includes(lineDay)
  || (isOpen(t) && lineDay >= new Date().toLocaleDateString('sv') && openedAt(t).toLocaleDateString('sv') <= lineDay);
function setLineDay(v) { lineDay = v || ''; renderAll(); }
function lineDayStep(n) { const b = lineDay ? new Date(lineDay + 'T00:00') : new Date(); b.setDate(b.getDate() + n); setLineDay(b.toLocaleDateString('sv')); }
const lineDayCtl = () => { const today = new Date().toLocaleDateString('sv');
  const lbl = !lineDay ? 'ทุกวัน' : lineDay === today ? 'วันนี้' : new Date(lineDay + 'T00:00').toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' });
  return `<span class="ldp${lineDay ? ' on' : ''}"><button type="button" class="ldp-s" onclick="lineDayStep(-1)" aria-label="วันก่อนหน้า" title="วันก่อนหน้า">${ic('back', 15, 2)}</button>
    <label class="ldp-d" title="เลือกวัน">${ic('calendar', 15, 2)}<span>${esc(lbl)}</span><input type="date" value="${lineDay}" aria-label="เลือกวัน" onchange="setLineDay(this.value)" onclick="try{this.showPicker()}catch{}"></label>
    <button type="button" class="ldp-s" onclick="lineDayStep(1)" aria-label="วันถัดไป" title="วันถัดไป">${ic('right', 15, 2)}</button>
    ${lineDay ? `<button type="button" class="ldp-x" onclick="setLineDay('')">ทุกวัน</button>` : `<button type="button" class="ldp-x" onclick="setLineDay('${today}')">วันนี้</button>`}</span>`; };
const lineJobs = (cid, ym) => tkTickets().filter(t => (!cid || t.customer === cid) && ymOf(t.history[0].at) === ym).sort((a, b) => +new Date(a.history[0].at) - +new Date(b.history[0].at));   // ทุกเรื่องที่แจ้งในเดือนนั้น (รวมที่ยังไม่เสร็จ) · cid ว่าง = ทุกบริษัท
/* แถบมุมมอง: ชิปแบบเดียวกับประเภทงานหน้าหลัก (แจ้งเหตุ / MA / ร้องเรียน) */
/* แผงข้าง "เดือนนี้": จำนวนเรื่อง เสร็จ/ค้าง และบริษัทที่แจ้งบ่อย — กดบริษัทดูงานของเดือน */
function lineSide(lt) {
  const ym = curYm(), mo = lt.filter(t => ymOf(t.history[0].at) === ym), done = mo.filter(t => !isOpen(t)).length;
  const by: Record<string, number> = {}; mo.forEach(t => { by[t.customer] = (by[t.customer] || 0) + 1; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<aside class="hm-side">${fold('l-month-r', `เดือนนี้ · ${esc(lineMonth(ym))}`, `<div class="card lsd">
    <div class="lsd-k"><div><b>${mo.length}</b><small>เรื่องที่แจ้ง</small></div><div><b>${done}</b><small>เสร็จแล้ว</small></div><div><b>${mo.length - done}</b><small>ยังค้าง</small></div></div>
    ${top.length ? `<div class="lsd-h">แจ้งบ่อยที่สุด</div>${top.map(([c, n]) => `<button class="trow" onclick="openLineSumCo('${c}','${ym}')"><div class="tr-m"><b>${esc(custName(c))}</b></div><span class="lsd-n">${n}</span>${ic('right', 16, 2)}</button>`).join('')}` : '<p class="hint" style="margin:6px 0 0">ยังไม่มีเรื่องเดือนนี้</p>'}
    <button class="btn sm block" onclick="setLineView('sum')">${ic('chart', 16, 2)}ดูสรุปรายเดือน</button></div>`, { start: 'closed' })}</aside>`;
}
function renderLine() {
  if (currentUser.role === 'technician') return renderLineTech();
  lcLoad();
  const lt = tkTickets(), act = lt.filter(isOpen), unas = act.filter(t => t.status === 'new').length;
  const cos: Record<string, any> = {}; lt.forEach(t => { const g = cos[t.customer] ||= { id: t.customer, n: 0, done: 0, last: 0 }; g.n++; if (t.report) { g.done++; g.last = Math.max(g.last, +new Date(t.report.at)); } });
  /* ดูง่าย: ตัวกรองเป็นปุ่มตัวเลขแถวเดียว · รายการเป็นแถว เรียงงานใหม่ที่ยังไม่มีคนรับขึ้นก่อน */
  const fNew = t => t.status === 'new', fDoing = t => isOpen(t) && t.status !== 'new', fDone = t => !isOpen(t);
  const F = { all: () => true, new: fNew, doing: fDoing, done: fDone }, fk = F[lineFilter] ? lineFilter : 'new';
  const ld = lineDay ? lt.filter(lineOnDay) : lt;
  const dn = lt.filter(t => fDone(t) && tkPerOk(t));
  const all = fk === 'done' ? dn.sort(tkDoneSort) : ld.filter(F[fk]).sort((a, b) => Number(fNew(b)) - Number(fNew(a)) || +new Date(b.history[0].at) - +new Date(a.history[0].at));
  /* หน้าตาเดียวกับหน้าหลัก: แท็บสถานะแบบตัวอักษร+ตัวเลข · รายการคอลัมน์เดียว · แผงสรุปเดือนนี้ด้านขวา */
  const seg = `<div class="tbar lt-bar">${textTabs([['new', 'ใหม่', ld.filter(fNew).length], ['doing', 'กำลังทำ', ld.filter(fDoing).length], ['done', 'เสร็จแล้ว', dn.length], ['all', 'ทั้งหมด', ld.length]], fk, 'setLineFilter')}${fk === 'done' ? tkPerBar() : lineDayCtl()}</div>`;
  const body = lineView === 'all' ? `<div class="hm-main">${seg}${all.length ? ltList(all.slice(0, 80)) + `${all.length > 80 ? '<p class="hint">แสดง 80 งานล่าสุด · ดูย้อนหลังที่ "สรุปรายเดือน"</p>' : ''}` : empty(fk === 'new' ? 'ไม่มีงานใหม่ที่รอคนรับ' : 'ไม่มีงานในหมวดนี้', 'check')}</div>${lineSide(lt)}`
    : lineView === 'new' ? (lineCases.length ? lcCardsHtml() : empty('ไม่มีเรื่องรอยืนยัน — เมื่อบอทส่งเรื่องจากลูกค้าใหม่ จะขึ้นที่นี่', 'check'))
    : lineView === 'active' ? (act.length ? list(act.slice().sort((a, b) => Number(b.status === 'new') - Number(a.status === 'new') || byPriority(a, b)), { quick: true }) : empty('ไม่มีงานค้างจาก LINE', 'check'))
    : lineView === 'sum' ? lineSumHtml()
    : lineView === 'ai' && canLineAdmin(currentUser) ? aiPanelHtml()
    : (Object.keys(cos).length ? `<div class="card">${Object.values(cos).sort((a: any, b: any) => b.last - a.last).map((g: any) => `<button class="trow" onclick="openLineCo('${g.id}')"><div class="tr-m"><b>${esc(custName(g.id))}</b><small>${g.n} งาน · เสร็จแล้ว ${g.done}${g.last ? ' · ล่าสุด ' + esc(fmtD(new Date(g.last))) : ''}</small></div>${ic('doc', 18, 2)}</button>`).join('')}</div>` : empty('ยังไม่มีงานจาก LINE', 'inbox'));
  const isLine = curTkCat() === 'line';
  return pageHead('ทิกเก็ต', 'ทุกเรื่องที่เข้ามา แยกตามที่มา · ใครแจ้ง จากบริษัทไหน แก้อย่างไร') + tkCatTabs()
    + (lineView === 'sum' ? tkSumCatTabs() : lineView === 'ai' ? '' : isLine ? tkLineTabs() : '')
    + (lineView === 'active' && unas ? `<p class="hint lc-hint">${unas} งานยังไม่มอบหมาย — เปิดงานแล้วกดมอบหมายช่าง</p>` : '') + body;
}
/* รายการทิกเก็ตแบ่งตามวันที่แจ้ง: ชื่อเรื่อง · ผู้แจ้ง (ชื่อ LINE) · บริษัท · สถานะ · เวลา */
const ltDayLabel = (key: string) => { const t = new Date(); t.setHours(0, 0, 0, 0); const d = new Date(key + 'T00:00'), diff = Math.round((+t - +d) / 864e5);
  return diff === 0 ? 'วันนี้' : diff === 1 ? 'เมื่อวาน' : d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== t.getFullYear() ? { year: '2-digit' } : {}) }); };
function ltList(rows) {
  const g = new Map<string, any[]>();
  rows = rows.slice().sort((a, b) => +openedAt(b) - +openedAt(a));   // แบ่งตามวัน: ใหม่สุดก่อน
  for (const t of rows) { const k = openedAt(t).toLocaleDateString('sv'); if (!g.has(k)) g.set(k, []); g.get(k).push(t); }
  return `<div class="ltg">${[...g].map(([k, ts]) => `<section class="ltl-g"><div class="ltl-d"><b>${ltDayLabel(k)}</b><span>${ts.length} เรื่อง</span></div><div class="ltl">${ts.map(ltRow).join('')}</div></section>`).join('')}</div>`;
}
/* การ์ดงานจากไลน์แบบกระชับ: หัว (ชื่อ + สถานะ + ปุ่มรับงาน ✓) + บรรทัดเดียว (บริษัท · ผู้แจ้ง · เวลา · ช่าง · เลขงาน) */
const ltRow = t => {
  const u = currentUser, co = t.customer === 'C-LINE-UNKNOWN' ? 'ยังไม่ระบุบริษัท' : t.customer ? custName(t.customer) : '-', from = t.line?.name;
  const claim = isOpen(t) && lineCanJoin(u, t) ? `<button type="button" class="jc-claim" onclick="event.stopPropagation();claimLine('${t.id}')" title="${lineUnclaimed(t) ? 'รับงาน' : 'ร่วมทำงาน'}" aria-label="${lineUnclaimed(t) ? 'รับงาน' : 'ร่วมทำงาน'} ${t.id}">${ic('check', 18, 2.6)}</button>` : '';
  return `<div class="jc jc-line s-${t.status}${isOpen(t) && !lineUnclaimed(t) ? ' lt-taken' : ''}${isUnread(t) ? ' tkun' : ''}${maCls(t)}" onclick="openTicket('${t.id}')" role="button" tabindex="0">
    <div class="jc-h">${rowIc(t)}<b data-notr>${esc(t.subject)}</b><span class="pill p-${t.status}">${esc(STATUS_LABEL[t.status])}</span>${claim}</div>
    <div class="jc-b jc-1"><span data-notr>${esc(co)}${from ? ' · ' + esc(from) : ''}</span><span>${fmtW(openedAt(t))}</span><span>${techsOf(t).length ? esc(nicksOf(t)) : '<em class="lr-un">ยังไม่มีคนรับ</em>'}</span><span class="mono">${t.id}</span></div></div>`;
};
const lineStatsHtml = () => {
  const ym = curYm(), lt = lineTickets(), mo = lt.filter(t => ymOf(t.history[0].at) === ym), bot = mo.filter(t => t.line.byBot).length;
  const tile = (n, l, c, i) => `<div class="lt-s2 ${c}"><span>${ic(i, 15, 2.2)}${l}</span><b>${n}</b></div>`;
  return `<div class="lt-strip">${tile(mo.length, 'เดือนนี้ทั้งหมด', 'b', 'chat')}${tile(bot, 'บอทแก้ให้', 'g', 'check')}${tile(mo.length - bot, 'ทีมดูแล', 'o', 'user')}${tile(lineCases.length, 'รอยืนยันบริษัท', lineCases.length ? 'r' : 'n', 'clock')}</div>`;
};
const lineRow = t => { const l = t.line, who = l.name || 'ลูกค้า LINE', un = t.status === 'new' && !t.assignee;
  return `<button class="lr${t.status === 'new' ? ' lr-new' : t.status === 'assigned' || t.status === 'in_progress' ? ' lr-doing' : ''}" onclick="openTicket('${t.id}')"><span class="lr-bar s-${t.status}"></span>
    <span class="lr-m"><b data-notr>${esc(t.subject)}</b><small>${t.customer === 'C-LINE-UNKNOWN' ? '<em class="lr-un">ยังไม่ระบุบริษัท</em>' : esc(custName(t.customer))}${l.name ? ` · <span data-notr>${esc(l.name)}</span>` : ''}${l.byBot ? ' · <em class="lr-bot">บอทแก้ให้</em>' : ''}</small></span>
    <span class="lr-r"><span class="lt-st-b s-${t.status}">${STATUS_LABEL[t.status]}</span><small>${[un ? '<em class="lr-un">ยังไม่มีคนรับ</em>' : t.assignee ? esc(nameOf(t.assignee)) : '', esc(ago(new Date(t.history[0].at)))].filter(Boolean).join(' · ')}</small></span></button>`; };
const ltCard = t => { const l = t.line, who = l.name || 'ลูกค้า LINE', snip = l.solution ? String(l.solution).split('\n').filter(Boolean).slice(0, 2).join(' · ') : '';
  const claim = lineCanJoin(currentUser, t) ? `<button class="btn primary sm lt-claim" onclick="event.stopPropagation();claimLine('${t.id}')">${ic('check', 15, 2)}${lineUnclaimed(t) ? 'รับงานนี้' : 'ร่วมทำงาน'}</button>` : '';
  return `<div class="lt-c" role="button" tabindex="0" onclick="openTicket('${t.id}')"><div class="lt-av">${esc([...who.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•')}</div><div class="lt-m">
    <div class="lt-top"><b data-notr>${esc(t.subject)}</b><span class="lt-st-b s-${t.status}">${STATUS_LABEL[t.status]}</span></div>
    <div class="lt-s">${ic('user', 13, 2)}${esc(who)}<span>·</span>${canLineCust(currentUser, t) ? `<button type="button" class="lk-cust sm" onclick="event.stopPropagation();openLineCustomer('${t.id}')" title="แก้บริษัทลูกค้า">${ic('building', 13, 2)}${t.customer === 'C-LINE-UNKNOWN' ? '<em class="lk-warn">ยังไม่ระบุบริษัท</em>' : esc(custName(t.customer))}${ic('pen', 12, 2)}</button>` : `${ic('building', 13, 2)}${esc(custName(t.customer))}`}${l.group ? `<span>·</span>กลุ่ม ${esc(l.group)}` : ''}</div>
    ${snip ? `<div class="lt-sol">${ic('check', 13, 2.2)}<span data-notr>${esc(snip)}</span></div>` : l.msg ? `<div class="lt-msg" data-notr>${esc(String(l.msg).split('\n')[0].slice(0, 120))}</div>` : ''}
    <div class="lt-f"><span class="lt-tag ${l.byBot ? 'bot' : 'team'}">${ic(l.byBot ? 'check' : 'team', 14, 2)}${l.byBot ? 'บอทแก้ให้' : 'ทีมดูแล'}</span><span>${ic('clock', 13, 2)}${esc(fmt(new Date(t.history[0].at)))}</span><span class="mono">${t.id}</span>${t.assignee ? `<span>${ic('user', 12, 2)}${esc(nameOf(t.assignee))}</span>` : ''}${claim}</div></div></div>`; };
const lineTechCard = () => { if (!lineOk) return ''; const n = tickets.filter(lineUnclaimed).length;
  return `<button class="mcard${n ? ' lt-attn' : ''}" onclick="lineView='all';goTab('line')"><i>${ic('chat', 22, 1.8)}</i><div><b>งานจาก LINE ${n ? 'รอคนรับ' : ''}</b><small>${n ? `${n} งาน · ใครว่างกดรับได้เลย` : 'ยังไม่มีงานรอคนรับ · ดูงาน LINE ของฉัน'}</small></div>${ic('right', 18, 2)}</button>`; };
async function claimLine(id) {
  const join = !lineUnclaimed(tickets.find(x => x.id === id));
  try { await api(`/line-tickets/${id}/claim`, {}); toast(join ? `ร่วมทำงาน ${id} แล้ว` : `รับงาน ${id} แล้ว · กำลังทำ`); } catch (e) { toast(e.message); }
  await loadState().catch(() => {}); renderAll(); if (sheetStack.at(-1)?.id === id) renderSheet();
}
/* แผงควบคุมเอไอ */
let aiSet: any = null, aiErr = '', aiBusy = false;
const AI_MODES = [
  ['collect', 'เก็บข้อมูลอย่างเดียว', 'ดึงชื่อผู้แจ้ง บริษัท และข้อความเข้าเป็นทิกเก็ต ไม่ตอบลูกค้าเลย', 'inbox'],
  ['greet', 'ตอบแค่ทักทาย / รับเรื่อง', 'ตอบสั้น ๆ ว่า "รับเรื่องแล้ว กำลังดำเนินการให้" ไม่ให้คำแนะนำ', 'chat'],
  ['normal', 'ตอบปกติ', 'ตอบคำถามและแนะนำวิธีแก้เบื้องต้น · ลองแล้วไม่หายหรือเรื่องที่ทำเองไม่ได้ ส่งต่อช่าง (เรื่องที่ทำเองไม่ได้ถามเก็บข้อมูล 3 ข้อ)', 'user']];
async function aiLoad(force = false) {
  if (aiBusy || (aiSet && !force)) return; aiBusy = true;
  try { aiSet = await api('/line-bot/settings'); aiErr = ''; } catch (e) { aiErr = e.message; } finally { aiBusy = false; renderAll(); }
}
const aiKeepGreet = () => { const g = $('aiGreet') as any, d = $('aiDelay') as any; if (aiSet && g) aiSet.greetText = g.value; if (aiSet && d) aiSet.delay = d.value; };   // ไม่ให้ข้อความที่พิมพ์ค้างหายตอนสลับโหมด
const aiPick = k => { if (aiSet) { aiKeepAll(); aiSet._mode = k; renderAll(); } };
const aiToggle = () => { if (aiSet) { aiKeepAll(); aiSet._en = !(aiSet._en ?? aiSet.enabled); renderAll(); } };
async function aiSave() {
  const mode = aiSet._mode ?? aiSet.mode, enabled = aiSet._en ?? aiSet.enabled, greetText = ($('aiGreet') as any)?.value?.trim() ?? aiSet.greetText;
  try { aiSet = await api('/line-bot/settings', { mode, enabled, greetText, delay: ($('aiDelay') as any)?.value ?? aiSet.delay }); toast('บันทึกการตั้งค่าเอไอแล้ว'); aiLoad(true); } catch (e) { toast(e.message); }
}
/* ข้อความ + สติกเกอร์ตอนกดรับงาน/เสร็จงาน: แก้ในช่องแล้วกดบันทึก · สติกเกอร์เลือกด้วยรูปเล็ก (กดซ้ำ = ไม่ส่ง) */
/* ปุ่มในภาพเมนู: อ่านค่าจากช่องบนจอ (ยังไม่กดบันทึกก็ไม่หาย เมื่อหน้าวาดใหม่) */
const aiTopicsRead = () => Object.fromEntries(Object.entries(aiSet.topics || {}).map(([k, t]: [string, any]) => [k, { ...t, ask: ($('aiTa-' + k) as any)?.value.trim() ?? t.ask, priority: ($('aiTp-' + k) as any)?.value ?? t.priority, mode: ($('aiTm-' + k) as any)?.value ?? t.mode }]));
const aiMsgsRead = () => { if (aiSet?.topics) aiSet.topics = aiTopicsRead(); return aiMsgsRead0(); };
const aiMsgsRead0 = () => ({ on: ($('aiMsgOn') as any)?.checked ?? aiSet.msgs.on, claim: { text: ($('aiClaim') as any)?.value.trim() ?? aiSet.msgs.claim.text, sticker: aiSet._st?.claim ?? aiSet.msgs.claim.sticker }, done: { text: ($('aiDone') as any)?.value.trim() ?? aiSet.msgs.done.text, sticker: aiSet._st?.done ?? aiSet.msgs.done.sticker } });
function aiSticker(k: 'claim' | 'done', id: string) { const m = aiMsgsRead(); aiSet.msgs = m; aiSet._st = { claim: m.claim.sticker, done: m.done.sticker }; aiSet._st[k] = aiSet._st[k] === id ? '' : id; aiSet.msgs[k].sticker = aiSet._st[k]; renderAll(); }
/* เปิด/ปิด Rich menu (แถบใต้ช่องพิมพ์ใน LINE) และภาพเมนู 4 ปุ่ม: สลับแล้วสั่งเซิร์ฟเวอร์ทันที (Rich menu ต้องเรียก LINE ใช้เวลาสองสามวินาที) */
let aiMenuBusy = false;
async function aiMenu(k: 'rich' | 'imagemap' | 'holiday') {
  if (aiMenuBusy || !aiSet?.menu) return; aiMenuBusy = true; const keep = aiMsgsRead(), ht = ($('aiHol') as any)?.value ?? aiSet.menu.holidayText, sc = aiSchedRead(); renderAll();
  try { aiSet.menu = { ...(await api('/line-bot/menu', { [k]: !aiSet.menu[k] })), holidayText: ht, schedule: sc }; aiSet.msgs = keep; toast(aiSet.menu[k] ? 'เปิดแล้ว' : 'ปิดแล้ว'); } catch (e) { toast(e.message, 8000); }
  aiMenuBusy = false; renderAll();
}
/* ปุ่มบันทึกปุ่มเดียวท้ายหน้า: เก็บค่าจากทุกช่องก่อน แล้วค่อยส่งทีละส่วน (aiSave โหลดหน้าใหม่ จึงต้องอ่านทุกอย่างให้ครบก่อน) */
/* เก็บค่าที่พิมพ์ค้างไว้ใน aiSet ก่อนวาดหน้าใหม่ (สวิตช์/โหมดวาดหน้าใหม่ทั้งหน้า) */
const aiKeepAll = () => { if (!aiSet) return; aiKeepGreet(); if (aiSet.menu) { aiSet.menu.holidayText = ($('aiHol') as any)?.value ?? aiSet.menu.holidayText; aiSet.menu.schedule = aiSchedRead(); } if (aiSet.topics) aiSet.topics = aiTopicsRead(); aiSet.msgs = aiMsgsRead0(); aiSet._st = { claim: aiSet.msgs.claim.sticker, done: aiSet.msgs.done.sticker }; };
/* หน้าตั้งค่าเอไอแบบ LINE OA Manager: เมนูหัวข้อซ้าย เนื้อหาขวา · ทุกแผงอยู่ในหน้าตลอด ซ่อนด้วย hidden จึงไม่ต้องวาดใหม่ และค่าที่พิมพ์ค้างไม่หาย */
let aiOpen = '';
function aiOpenPanel(k: string) {
  aiOpen = k;
  document.querySelectorAll('.ai-p .ai-pn').forEach((el: any) => { el.hidden = el.dataset.pn !== k; });
  document.querySelectorAll('.ai-p .ai-nv').forEach((el: any) => { const on = el.dataset.panel === k; el.classList.toggle('on', on); if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });
}
/* ตั้งเวลาเปิด-ปิดแถบเมนู/ภาพเมนู: ค่าเก็บใน aiSet.menu.schedule.{rich,imagemap} · อ่านจากช่องบนจอตอนบันทึก (aiSchedRead) · server สั่งเปิด/ปิดใน LINE เองตามเวลาไทย */
const SCH_DAYS: [number, string][] = [[1, 'จ'], [2, 'อ'], [3, 'พ'], [4, 'พฤ'], [5, 'ศ'], [6, 'ส'], [0, 'อา']];
const SCH_MENUS: [string, string, string][] = [['rich', 'list', 'แถบเมนู'], ['imagemap', 'grip', 'ภาพเมนู 4 ปุ่ม'], ['holiday', 'siren', 'เมนูวันหยุด']];
const schDef = (k = '') => k === 'holiday' ? { on: false, days: [6, 0], from: '00:00', to: '00:00', start: '', end: '' } : { on: false, days: [1, 2, 3, 4, 5], from: '08:30', to: '17:30', start: '', end: '' };   // เมนูวันหยุด: เสาร์–อาทิตย์ทั้งวัน
const aiSched = (): any => aiSet.menu.schedule ??= { rich: schDef(), imagemap: schDef(), holiday: schDef('holiday') };
const aiSchedRead = () => Object.fromEntries(SCH_MENUS.map(([k]) => {
  const d = aiSet?.menu?.schedule?.[k] ?? schDef(k), v = (id: string, f: string) => ($(`aiS${id}-${k}`) as any)?.value ?? f;
  return [k, { on: d.on, days: $(`aiSd-${k}`) ? SCH_DAYS.filter(([n]) => ($(`aiSd-${k}-${n}`) as any)?.checked).map(([n]) => n) : d.days, from: v('f', d.from), to: v('t', d.to), start: v('a', d.start), end: v('e', d.end) }];
}));
const schPct = (hm: string) => { const [h, m] = hm.split(':').map(Number); return +((h * 60 + m) / 14.4).toFixed(1); };
const schGrad = (f: string, t: string) => { const a = schPct(f), b = schPct(t); return f === t ? 'var(--primary)' : a < b ? `linear-gradient(90deg,var(--line) ${a}%,var(--primary) ${a}% ${b}%,var(--line) ${b}%)` : `linear-gradient(90deg,var(--primary) ${b}%,var(--line) ${b}% ${a}%,var(--primary) ${a}%)`; };
const schDate = (iso: string) => iso ? `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}/${+iso.slice(0, 4) + 543}` : '';
const schSum = (s: any, dates = true) => { const ds = [...s.days].sort((a: number, b: number) => (a || 7) - (b || 7)).join(), days = ds === '1,2,3,4,5' ? 'จ–ศ' : ds.split(',').length === 7 ? 'ทุกวัน' : SCH_DAYS.filter(([n]) => s.days.includes(n)).map(x => x[1]).join(' '), r = dates && (s.start || s.end) ? ` · ${schDate(s.start) || '…'} ถึง ${schDate(s.end) || '…'}` : ''; return `${days} ${s.from}–${s.to}${r}`; };
function aiSchBar(k: string) { const f = ($(`aiSf-${k}`) as any)?.value, t = ($(`aiSt-${k}`) as any)?.value, bar = $(`aiSb-${k}`); if (bar && f && t) bar.style.background = schGrad(f, t); }
function aiSchTog(k: string) { if (!aiSet?.menu) return; aiKeepAll(); aiSched()[k].on = !aiSched()[k].on; renderAll(); }
const aiSchCard = (k: string, canEdit: boolean, icon = 'clock', title = 'ตั้งเวลาเปิด-ปิดอัตโนมัติ') => { const s = aiSched()[k], dis = canEdit && s.on ? '' : 'disabled';
  return `<div class="ai-sc${s.on ? ' on' : ''}"><div class="ai-sch"><i class="ai-ti">${ic(icon, 20, 1.9)}</i><div class="ai-tt"><b>${title}</b><small>${s.on ? esc(schSum(s)) : 'เปิด-ปิดตามสวิตช์ที่กดเอง'}</small></div>
    <button type="button" class="ai-sw ${s.on ? 'on' : ''}" onclick="aiSchTog('${k}')" ${canEdit ? '' : 'disabled'} role="switch" aria-checked="${s.on}" aria-label="${title}"><i></i></button></div>
    <div class="ai-ds" id="aiSd-${k}" role="group" aria-label="วันที่ใช้งาน">${SCH_DAYS.map(([n, l]) => `<label class="ai-dy"><input type="checkbox" id="aiSd-${k}-${n}" ${s.days.includes(n) ? 'checked' : ''} ${dis}><span>${l}</span></label>`).join('')}</div>
    <div class="ai-sr"><label>เปิดเมื่อ<input type="time" id="aiSf-${k}" value="${esc(s.from)}" ${dis} oninput="aiSchBar('${k}')"></label><label>ปิดเมื่อ<input type="time" id="aiSt-${k}" value="${esc(s.to)}" ${dis} oninput="aiSchBar('${k}')"></label></div>
    <div class="ai-h24" id="aiSb-${k}" style="background:${schGrad(s.from, s.to)}" aria-hidden="true"></div><div class="ai-tk" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
    <div class="ai-sr"><label>ตั้งแต่วันที่<input type="date" id="aiSa-${k}" value="${esc(s.start)}" ${dis}></label><label>ถึงวันที่<input type="date" id="aiSe-${k}" value="${esc(s.end)}" ${dis}></label></div></div>`; };
const aiNavItem = (k: string, icon: string, title: string, desc: string, on: boolean | null) => `<button type="button" class="ai-nv${aiOpen === k ? ' on' : ''}" data-panel="${k}" onclick="aiOpenPanel('${k}')" ${aiOpen === k ? 'aria-current="page"' : ''}><i>${ic(icon, 20, 1.9)}</i><span class="ai-nt"><b>${title}</b><small>${esc(desc)}</small></span>${on === null ? '' : `<em class="ai-st${on ? ' on' : ''}">${on ? 'เปิด' : 'ปิด'}</em>`}</button>`;
const aiPaneHead = (icon: string, title: string, desc: string, sw: string | null, canEdit: boolean) => { const on = !!(sw && aiSet.menu?.[sw]);
  return `<div class="ai-ph"><i class="ai-ti">${ic(icon, 22, 1.9)}</i><div class="ai-tt"><b>${title}</b><small>${esc(desc)}</small></div>${sw ? `<button class="ai-sw ${on ? 'on' : ''}" onclick="aiMenu('${sw}')" ${canEdit && aiSet.menu && !aiMenuBusy ? '' : 'disabled'} role="switch" aria-checked="${on}" aria-label="${title}"><i></i></button>` : ''}</div>`; };
async function aiSaveAll() {
  const body = { mode: aiSet._mode ?? aiSet.mode, enabled: aiSet._en ?? aiSet.enabled, greetText: ($('aiGreet') as any)?.value?.trim() ?? aiSet.greetText, delay: ($('aiDelay') as any)?.value ?? aiSet.delay };
  const topics = aiSet.topics ? aiTopicsRead() : null, msgs = aiMsgsRead();
  try {
    await api('/line-bot/settings', body);
    if (topics) await api('/line-bot/topics', { topics });
    if (aiSet.menu) await api('/line-bot/menu', { holidayText: ($('aiHol') as any)?.value ?? aiSet.menu.holidayText, schedule: aiSchedRead() });
    await api('/line-bot/messages', msgs);
    toast('บันทึกแล้ว'); aiSet = null; aiLoad(true);
  } catch (e) { toast(e.message, 8000); }
}
async function aiSaveTopics() {
  try { const d = await api('/line-bot/topics', { topics: aiTopicsRead() }); aiSet.topics = d.topics; toast('บันทึกปุ่มเมนูแล้ว'); renderAll(); } catch (e) { toast(e.message, 8000); }
}
const TOPIC_ICON = { remote: 'globe', urgent: 'alert', general: 'chat', contact: 'user' };
const aiTopicCard = (k: string, t: any, canEdit: boolean) => `<div class="ai-tp ai-tr"><span class="ai-tn"><i>${ic(TOPIC_ICON[k] || 'chat', 18, 2)}</i><b>${esc(t.text)}</b></span>
  <textarea id="aiTa-${k}" rows="2" maxlength="500" aria-label="ข้อความตอบกลับ (ถามข้อมูลต่อ)" ${canEdit ? '' : 'disabled'}>${esc(t.ask)}</textarea>
  <select id="aiTp-${k}" aria-label="ความเร่งด่วน" ${canEdit ? '' : 'disabled'}>${[['urgent', 'ด่วนมาก'], ['high', 'สูง'], ['medium', 'ปานกลาง'], ['low', 'ต่ำ']].map(([v, l]) => `<option value="${v}" ${t.priority === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <select id="aiTm-${k}" aria-label="ประเภทงาน" ${canEdit ? '' : 'disabled'}><option value="remote" ${t.mode === 'remote' ? 'selected' : ''}>รีโมท</option><option value="onsite" ${t.mode === 'onsite' ? 'selected' : ''}>ลงพื้นที่ (ออนไซต์)</option></select></div>`;
async function aiSaveMsgs() {
  try { const d = await api('/line-bot/messages', aiMsgsRead()); aiSet.msgs = d; aiSet._st = null; toast('บันทึกข้อความแล้ว'); renderAll(); } catch (e) { toast(e.message); }
}
const aiStkUrl = (id: string) => /^u[a-z0-9]+$/.test(id) ? `/api/line-sticker/${id}.png` : `/line-stickers/${id}.png`;
/* อัปโหลดสติกเกอร์ของทีม: ย่อเป็น PNG ด้านยาวไม่เกิน 512px (คงพื้นหลังโปร่งใส) แล้วส่งขึ้นเซิร์ฟเวอร์ */
async function aiUploadSticker(input) {
  const f = input.files?.[0]; input.value = ''; if (!f) return;
  try {
    const bmp = await createImageBitmap(f); let out = '';
    for (const side of [512, 400, 300]) {
      const s = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); out = c.toDataURL('image/png'); if (out.length < 900_000) break;
    }
    const keep = aiMsgsRead(); const d = await api('/line-bot/stickers', { data: out }); aiSet.msgs = keep; aiSet.stickers = d.stickers; toast('อัปโหลดสติกเกอร์แล้ว'); renderAll();
  } catch (e) { toast(e.message || 'เปิดไฟล์รูปนี้ไม่ได้'); }
}
async function aiRemoveSticker(id: string) {
  if (!confirm('ลบสติกเกอร์นี้?')) return;
  try { const keep = aiMsgsRead(); const d = await api('/line-bot/stickers', { remove: id }); aiSet.msgs = keep; aiSet.stickers = d.stickers; renderAll(); } catch (e) { toast(e.message); }
}
const aiMsgRow = (k: 'claim' | 'done', label: string, canEdit: boolean) => `<div class="ai-msg"><b>${label}</b>
  <input id="${k === 'claim' ? 'aiClaim' : 'aiDone'}" maxlength="200" placeholder="ข้อความ" value="${esc(aiSet.msgs[k].text)}" ${canEdit ? '' : 'disabled'}>
  <span class="ai-stk" role="radiogroup" aria-label="สติกเกอร์">${(aiSet.stickers || []).map(id => `<button type="button" role="radio" aria-checked="${aiSet.msgs[k].sticker === id}" class="${aiSet.msgs[k].sticker === id ? 'on' : ''}" onclick="aiSticker('${k}','${id}')" ${canEdit ? '' : 'disabled'}><img src="${aiStkUrl(id)}" alt="สติกเกอร์"></button>`).join('')}</span></div>`;
/* มิเตอร์โควต้าข้อความ LINE เดือนนี้ (เซิร์ฟเวอร์ถาม LINE) · เหลือไม่ถึง 20% = ระบบหยุดส่งข้อความที่ไม่จำเป็นเอง เหลือไว้ให้เอไอ */
function aiQuotaHtml() {
  const q = aiSet?.quota; if (!q) return '';
  if (!q.limit) return `<small>โควต้า LINE: ใช้ไปแล้ว ${num(q.used)} ข้อความเดือนนี้ (ไม่จำกัด)</small>`;
  const left = Math.max(0, q.limit - q.used), low = left / q.limit < 0.2;
  return `<small ${low ? 'style="color:var(--danger,#c0392b);font-weight:600"' : ''}>โควต้า LINE เดือนนี้: ใช้แล้ว ${num(q.used)} / ${num(q.limit)} · เหลือ ${num(left)}${low ? ' — ใกล้หมด ระบบหยุดส่งข้อความที่ไม่จำเป็น เหลือไว้ให้เอไอ' : ''}</small>`;
}
function aiPanelHtml() {
  if (!aiSet) { aiLoad(); return aiErr ? `<p class="hint">${esc(aiErr)}</p>` : '<p class="hint">กำลังโหลด…</p>'; }
  const mode = (aiSet._mode ?? aiSet.mode) === 'full' ? 'normal' : (aiSet._mode ?? aiSet.mode), en = aiSet._en ?? aiSet.enabled, canEdit = canLineAdmin(currentUser);
  const mainH = `
    <div class="ai-modes">${AI_MODES.map(([k, l, d, i]) => `<button class="ai-m ${mode === k ? 'on' : ''}" onclick="aiPick('${k}')" ${en && canEdit ? '' : 'disabled'}><i>${ic(i, 20, 2)}</i><div><b>${l}</b><small>${d}</small></div><span class="ai-r"></span></button>`).join('')}</div>
    ${mode === 'normal' && aiSet.delay != null ? `<div class="card ai-dl"><div><b>เวลารอก่อนเอไอตอบ</b><small>รอให้ลูกค้าเงียบครบเวลานี้ก่อน แล้วเอไออ่านทุกข้อความรวมกันและตอบครั้งเดียว · ถ้าลูกค้าพิมพ์เพิ่มระหว่างรอ จะเริ่มนับใหม่ · เอไอตอบหลังรอเกิน 40 วินาทีจะส่งแบบ push (นับโควต้าข้อความ LINE) · ถ้าช่างตอบลูกค้าแล้ว เอไอจะหยุดตอบ</small></div><label class="ai-dn"><input id="aiDelay" type="number" inputmode="numeric" min="5" max="300" step="5" value="${esc(String(aiSet.delay))}" ${canEdit ? '' : 'disabled'} aria-label="เวลารอก่อนเอไอตอบ (วินาที)"><span>วินาที</span></label></div>` : ''}
    ${mode === 'greet' ? `<label class="fl">ข้อความตอบรับ<textarea id="aiGreet" rows="2" maxlength="500" placeholder="รับเรื่องแล้วครับ กำลังดำเนินการให้ครับ">${esc(aiSet.greetText || '')}</textarea></label>` : ''}
  `, holH = aiSet.menu?.holidayText != null ? `<div class="card"><label class="fl">ข้อความที่ขึ้นพร้อมปุ่มแจ้งเหตุด่วน (วันหยุด ลูกค้าพิมพ์มาหรือกดเมนู)<textarea id="aiHol" rows="2" maxlength="300" ${canEdit ? '' : 'disabled'}>${esc(aiSet.menu.holidayText)}</textarea></label></div>` : '', tpH = aiSet.topics ? `<div class="card ai-tps"><div class="ai-trh"><span>ปุ่ม</span><span>ข้อความตอบกลับ (ถามข้อมูลต่อ)</span><span>ความเร่งด่วน</span><span>ประเภทงาน</span></div><div class="ai-tpg">${Object.entries(aiSet.topics).map(([k, t]) => aiTopicCard(k, t, canEdit)).join('')}</div>
      <p class="hint">ทิกเกตที่เปิดอยู่แล้วจะไม่ถูกเปลี่ยนความเร่งด่วน/ประเภทงาน</p></div>` : '', msgsH = `
    <div class="card ai-msgs"><label class="cf-chk" style="margin-top:0"><input type="checkbox" id="aiMsgOn" ${aiSet.msgs.on ? 'checked' : ''} ${canEdit ? '' : 'disabled'}><span>ส่งข้อความหาลูกค้าตอนช่างกดรับงาน / เสร็จงาน (ปิดไว้ = ไม่เสียโควต้า LINE · ส่งทุกครั้งนับโควต้า ~2 ข้อความ)</span></label>${aiMsgRow('claim', 'กดรับงาน', canEdit)}${aiMsgRow('done', 'กดเสร็จงาน', canEdit)}
      ${canEdit ? `<div class="ai-up"><label class="btn sm">${ic('plus', 15, 2)}อัปโหลดสติกเกอร์<input type="file" accept="image/png" hidden onchange="aiUploadSticker(this)"></label>${(aiSet.stickers || []).filter(id => /^u/.test(id)).map(id => `<span class="ai-ux"><img src="${aiStkUrl(id)}" alt="สติกเกอร์ของทีม"><button type="button" onclick="aiRemoveSticker('${id}')" aria-label="ลบสติกเกอร์">${ic('x', 12, 2.8)}</button></span>`).join('')}</div>` : ''}
      <p class="hint">ข้อความว่าง = ไม่ส่งข้อความ ส่งแต่สติกเกอร์ · กดสติกเกอร์ที่เลือกซ้ำ = ไม่ส่งสติกเกอร์ · อัปโหลดเป็น PNG</p></div>
  `;
  const sw = (k: string) => !!aiSet.menu?.[k], sch = (k: string) => aiSet.menu ? aiSched()[k] : null, navSub = (k: string, d: string) => sch(k)?.on ? 'ตามเวลา ' + schSum(sch(k), false) : d;
  aiOpen = aiOpen || 'mode';
  const panes: [string, string][] = [
    ['mode', aiPaneHead('bot', 'โหมดการตอบลูกค้า', 'เอไอตอบลูกค้าใน LINE อย่างไร', null, canEdit) + mainH + '<p class="hint">ทุกโหมด: เอไอยังดึงชื่อผู้แจ้ง บริษัท และข้อความเข้าเป็นทิกเก็ตเสมอ ให้แอดมินและช่างเห็น ใครว่างกดรับงานได้ · เอไอหยุดตอบเมื่อช่างรับงานหรือตอบลูกค้าแล้ว และไม่ปิดงานเอง</p>'],
    ['rich', aiPaneHead('list', 'แถบเมนู', 'แถบใต้ช่องพิมพ์ใน LINE ลูกค้าแตะแล้วขึ้นภาพ 4 ปุ่ม', 'rich', canEdit) + (aiSet.menu ? aiSchCard('rich', canEdit) : '')],
    ['imagemap', aiPaneHead('grip', 'ภาพเมนู 4 ปุ่ม', 'ลูกค้ากดเลือกเรื่องที่แจ้ง', 'imagemap', canEdit) + (aiSet.menu ? aiSchCard('imagemap', canEdit) : '') + tpH],
    ['holiday', aiPaneHead('siren', 'เมนูวันหยุด', 'ขึ้นเฉพาะปุ่มเหตุด่วน', 'holiday', canEdit) + (aiSet.menu ? aiSchCard('holiday', canEdit) : '') + holH],
    ['msgs', aiPaneHead('chat', 'ข้อความอัตโนมัติ', 'ตอนช่างกดรับงาน / เสร็จงาน', null, canEdit) + msgsH]];
  return `<div class="ai-p">${canEdit ? '' : '<div class="ai-note" role="alert">ดูได้อย่างเดียว เปลี่ยนโหมดเอไอได้เฉพาะผู้ดูแลระบบ</div>'}
    <div class="ai-head card"><div class="ai-dot ${en && !aiSet.hold ? 'on' : ''}"></div><div class="ai-ht"><b>เอไอ LINE ${aiSet.hold ? 'ถูกพักไว้' : en ? 'กำลังทำงาน' : 'ปิดอยู่'}</b><small>${aiSet.lastAt ? `เรื่องล่าสุด ${esc(fmt(new Date(aiSet.lastAt)))} · 24 ชม. ล่าสุด ${aiSet.today} เรื่อง` : 'ยังไม่มีเรื่องเข้ามา'}</small>${aiQuotaHtml()}</div>
      <button class="ai-sw ${en ? 'on' : ''}" onclick="aiToggle()" ${canEdit ? '' : 'disabled'} role="switch" aria-checked="${en}" aria-label="เปิด/ปิดเอไอ"><i></i></button></div>
    ${aiSet.hold ? `<div class="ai-note ai-hold" role="alert">${ic('info', 16, 2)}<div><b>ล็อกพักเอไอเปิดอยู่ เอไอจะไม่ตอบลูกค้า</b><br>เลือกโหมดและบันทึกได้ แต่จะมีผลเมื่อเจ้าของสั่งปลดล็อกบนเซิร์ฟเวอร์</div></div>` : ''}
    <div class="ai-wrap"><nav class="ai-nav" aria-label="หัวข้อตั้งค่า">${[
      aiNavItem('mode', 'bot', 'โหมดการตอบลูกค้า', AI_MODES.find(m => m[0] === mode)?.[1] ?? '', null),
      aiNavItem('rich', 'list', 'แถบเมนู', navSub('rich', 'แถบใต้ช่องพิมพ์ใน LINE'), sw('rich')),
      aiNavItem('imagemap', 'grip', 'ภาพเมนู 4 ปุ่ม', navSub('imagemap', 'ลูกค้ากดเลือกเรื่องที่แจ้ง'), sw('imagemap')),
      aiNavItem('holiday', 'siren', 'เมนูวันหยุด', navSub('holiday', 'ขึ้นเฉพาะปุ่มเหตุด่วน'), sw('holiday')),
      aiNavItem('msgs', 'chat', 'ข้อความอัตโนมัติ', 'ตอนช่างกดรับงาน / เสร็จงาน', null)].join('')}</nav>
      <div class="ai-ct">${panes.map(([k, body]) => `<section class="ai-pn card" data-pn="${k}" ${aiOpen === k ? '' : 'hidden'}>${body}</section>`).join('')}</div></div>
    <div class="ai-bar"><span class="hint">${aiSet.updatedAt ? `แก้ล่าสุด ${esc(fmt(new Date(aiSet.updatedAt)))}${aiSet.updatedBy ? ' โดย ' + esc(nameOf(aiSet.updatedBy)) : ''}` : ''}</span><button class="btn primary" onclick="aiSaveAll()" ${canEdit ? '' : 'disabled'}>${ic('check', 16, 2)}บันทึกทั้งหมด</button></div>
  </div>`;
}
let lineSumYm = '';
const lineSumGo = d => { const [y, m] = (lineSumYm || curYm()).split('-').map(Number), n = new Date(y, m - 1 + d, 1).toLocaleDateString('sv').slice(0, 7); lineSumYm = n > curYm() ? curYm() : n; renderAll(); };
/* ตารางสรุป: บริษัท × 6 เดือน (ถึงเดือนที่เลือก) จำนวนครั้งที่ใช้ทิกเก็ต · แถวรวมท้ายตาราง · ส่งออก CSV */
let lineSumMode = 'list', lineSumCo = '', lineSumCoYm = '';
const setLineSumMode = k => { lineSumMode = k; lineSumCo = ''; renderAll(); };
/* กดบริษัท = ดูงานของบริษัทนั้นในหน้าเดิม (มีปุ่มกลับ) แทนหน้าต่างที่เด้งจากล่างจอ */
function openLineSumCo(cid, ym = '') { lineSumCo = cid; lineSumCoYm = ym || lineSumYm || curYm(); lineView = 'sum'; if (tab !== 'line') goTab('line'); else renderAll(); scrollTo(0, 0); }
const closeLineSumCo = () => { lineSumCo = ''; renderAll(); };
/* ตัวเลขสรุปของชุดงาน: ทั้งหมด · เสร็จ · ค้าง · เวลาปิดเฉลี่ย · บอทแก้ให้ · ชั่วโมงงาน */
const durTxt = ms => ms < 36e5 ? `${Math.max(1, Math.round(ms / 6e4))} นาที` : ms < 864e5 ? `${(ms / 36e5).toFixed(1)} ชม.` : `${(ms / 864e5).toFixed(1)} วัน`;
const closeMs = t => tkDoneT(t) - new Date(t.history[0].at).getTime();
function kpiOf(js) {
  const done = js.filter(t => !isOpen(t)), ts = done.map(closeMs).filter(x => x >= 0);
  return { n: js.length, done: done.length, open: js.length - done.length, avg: ts.length ? ts.reduce((a, x) => a + x, 0) / ts.length : NaN,
    hours: js.reduce((a, t) => a + (+t.report?.hours || 0), 0), bot: js.filter(t => t.line?.byBot).length, pct: js.length ? Math.round(done.length / js.length * 100) : 0 };
}
function sumKpi(js) {
  const K = kpiOf(js), isL = lineOk && curTkCat() === 'line', k = (l, v, c = '') => `<div class="sk ${c}"><b>${v}</b><span>${l}</span></div>`;
  return `<div class="sum-kpi">${k('เรื่องทั้งหมด', K.n)}${k('เสร็จแล้ว', `${K.done}${K.n ? ` <small>${K.pct}%</small>` : ''}`)}${k('ยังค้าง', K.open, K.open ? 'warn' : '')}${k('ปิดงานเฉลี่ย', isNaN(K.avg) ? '–' : durTxt(K.avg))}${k(isL ? 'บอทแก้ให้' : 'ชั่วโมงงาน', isL ? K.bot : num(K.hours))}</div>`;
}
/* แถบสัดส่วนสถานะ (แถบเดียว + คำอธิบาย) */
const ST_ORDER = ['new', 'assigned', 'in_progress', 'pending', 'resolved', 'closed'];
function stBar(js) {
  if (!js.length) return '';
  const c = ST_ORDER.map(k => [k, js.filter(t => t.status === k).length]).filter(x => x[1]);
  return `<div class="sum-card"><h4>สถานะงาน</h4><div class="st-bar" role="img" aria-label="สัดส่วนสถานะ">${c.map(([k, n]) => `<i class="p-${k}" style="flex:${n}" title="${STATUS_LABEL[k]} ${n}"></i>`).join('')}</div>
    <div class="st-leg">${c.map(([k, n]) => `<span class="pill p-${k}">${STATUS_LABEL[k]} <b>${n}</b></span>`).join('')}</div></div>`;
}
function lineSumCoHtml() {
  const ym = lineSumCoYm || curYm(), js = lineJobs(lineSumCo, ym).reverse();
  const act = js.length ? `<span class="ls-act"><button class="btn sm" onclick="openLineCo('${lineSumCo}','${ym}')">${ic('print', 15, 2)}รายงาน</button></span>` : '';
  return `<div class="ls-coh"><button class="ibtn" onclick="closeLineSumCo()" aria-label="กลับไปสรุปรายเดือน" title="กลับ">${ic('back', 20, 2)}</button><div><b>${esc(custName(lineSumCo))}</b><small>${esc(lineMonth(ym))} · ${js.length} ครั้ง</small></div>${act}</div>`
    + sumKpi(js) + (js.length ? `<div class="card sum-two">${stBar(js)}</div>` : '') + (js.length ? list(js) : empty('เดือนนี้บริษัทนี้ไม่มีเรื่องเข้ามา', 'inbox'));
}
const lineYms = (end, n = 6) => { const [y, m] = end.split('-').map(Number); return Array.from({ length: n }, (_, i) => new Date(y, m - n + i, 1).toLocaleDateString('sv').slice(0, 7)); };
const lineMoShort = ym => { const [y, m] = ym.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(loc(), { month: 'short', year: '2-digit' }); };
/* ตาราง: เลือกช่วงเดือนเอง (ตั้งแต่–ถึง) หรือกดช่วงสำเร็จรูป · สูงสุด 24 เดือน */
const LG_MAX = 24;
let lgFrom = '', lgTo = '';
const lgRange = () => { const to = lgTo || curYm(), from = lgFrom || lineYms(to)[0]; return from <= to ? [from, to] : [to, from]; };
const ymDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const lgMonths = () => { const [from, to] = lgRange(); return lineYms(to, Math.min(LG_MAX, ymDiff(from, to) + 1)); };
function setLgPreset(k) {
  const now = curYm();
  if (k === 'year') { lgFrom = now.slice(0, 4) + '-01'; lgTo = now; }
  else if (k === 'lastyear') { const y = +now.slice(0, 4) - 1; lgFrom = `${y}-01`; lgTo = `${y}-12`; }
  else { const n = +k; lgTo = now; lgFrom = lineYms(now, n)[0]; }
  renderAll();
}
function setLgRange() {
  const ok = v => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
  const f = ($('lgFrom') as HTMLInputElement)?.value, t = ($('lgTo') as HTMLInputElement)?.value;
  if (ok(f)) lgFrom = f > curYm() ? curYm() : f;
  if (ok(t)) lgTo = t > curYm() ? curYm() : t;
  renderAll();
}
const lgPresetOn = k => { const [from, to] = lgRange(), now = curYm();
  return k === 'year' ? from === now.slice(0, 4) + '-01' && to === now : k === 'lastyear' ? from.endsWith('-01') && to.endsWith('-12') && from.slice(0, 4) === to.slice(0, 4) && +to.slice(0, 4) === +now.slice(0, 4) - 1 : to === now && ymDiff(from, to) + 1 === +k; };
function lineGrid() {
  const yms = lgMonths(), set = new Set(yms), M: Record<string, Record<string, number>> = {};
  tkTickets().forEach(t => { const k = ymOf(t.history[0].at); if (set.has(k)) { const r = M[t.customer] ||= {}; r[k] = (r[k] || 0) + 1; } });
  const sum = r => yms.reduce((a, k) => a + (r[k] || 0), 0);
  const rows = Object.entries(M).map(([c, r]) => ({ c, r, n: sum(r) })).sort((a, b) => b.n - a.n || custName(a.c).localeCompare(custName(b.c), 'th'));
  const col = Object.fromEntries(yms.map(k => [k, rows.reduce((a, x) => a + (x.r[k] || 0), 0)]));
  return { yms, rows, col, total: rows.reduce((a, x) => a + x.n, 0) };
}
function lineTableHtml() {
  const g = lineGrid(), [from, to] = lgRange(), now = curYm(), cut = ymDiff(from, to) + 1 > LG_MAX;
  const ctl = `<div class="lg-ctl">
    <div class="lg-pre" role="group" aria-label="ช่วงสำเร็จรูป">${[['3', '3 เดือน'], ['6', '6 เดือน'], ['12', '12 เดือน'], ['year', 'ปีนี้'], ['lastyear', 'ปีที่แล้ว']].map(([k, l]) => `<button class="${lgPresetOn(k) ? 'on' : ''}" onclick="setLgPreset('${k}')">${l}</button>`).join('')}</div>
    <div class="lg-rng"><label>ตั้งแต่<input type="month" id="lgFrom" value="${from}" max="${now}" onchange="setLgRange()" aria-label="ตั้งแต่เดือน"></label><span>–</span><label>ถึง<input type="month" id="lgTo" value="${to}" max="${now}" onchange="setLgRange()" aria-label="ถึงเดือน"></label></div></div>`
    + (cut ? `<p class="hint" style="margin:0 0 8px">แสดง ${LG_MAX} เดือนล่าสุดของช่วงที่เลือก</p>` : '');
  if (!g.rows.length) return ctl + empty('ช่วงนี้ยังไม่มีเรื่องเข้ามา', 'inbox');
  const cell = (n, c, k) => n ? `<td class="n"><button class="lnk" onclick="openLineSumCo('${c}','${k}')">${n}</button></td>` : '<td class="n z">–</td>';
  return ctl + `<div class="card lg-wrap"><table class="lg"><thead><tr><th class="co">บริษัท</th>${g.yms.map(k => `<th class="n${k === now ? ' cur' : ''}">${esc(lineMoShort(k))}</th>`).join('')}<th class="n t">รวม</th></tr></thead>
    <tbody>${g.rows.map(x => `<tr><td class="co">${esc(custName(x.c))}</td>${g.yms.map(k => cell(x.r[k] || 0, x.c, k)).join('')}<td class="n t">${x.n}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td class="co">รวมทุกบริษัท</td>${g.yms.map(k => `<td class="n">${g.col[k] || '–'}</td>`).join('')}<td class="n t">${g.total}</td></tr></tfoot></table></div>
    <div class="row lg-foot"><span class="hint" style="margin:0 auto 0 0">นับจากวันที่ลูกค้าแจ้งเข้ามา · กดตัวเลขเพื่อดูงานของบริษัทในเดือนนั้น</span><button class="btn sm" onclick="lineTableCsv()">${ic('download', 15, 2)}ส่งออก CSV</button></div>`;
}
function lineTableCsv() {
  const g = lineGrid();
  const csv = '﻿' + [['บริษัท', ...g.yms.map(lineMoShort), 'รวม'], ...g.rows.map(x => [custName(x.c), ...g.yms.map(k => x.r[k] || 0), x.n]), ['รวมทุกบริษัท', ...g.yms.map(k => g.col[k] || 0), g.total]].map(rw => rw.map(csvCell).join(',')).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${curTkCat()}-tickets-${g.yms[0]}_${g.yms.at(-1)}.csv`);
}
function lineSumHtml() {
  if (lineSumCo) return lineSumCoHtml();
  const ym = lineSumYm || curYm(), rows: Record<string, any> = {};
  /* แท็บมุมมอง + ตัวเลือกเดือนเล็ก ๆ อยู่แถวเดียวกัน (ตัวเลือกเดือนเฉพาะมุมมองรายบริษัท) */
  const nav = lineSumMode === 'table' ? '' : `<div class="ls-mnav"><button class="ibtn" onclick="lineSumGo(-1)" aria-label="เดือนก่อน">${ic('back', 16, 2)}</button><b>${esc(lineMonth(ym))}</b><button class="ibtn" onclick="lineSumGo(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 16, 2)}</button></div>`;
  const head = `<div class="tbar ls-head">${textTabs([['list', 'รายบริษัท', null], ['table', 'ตาราง', null]], lineSumMode, 'setLineSumMode')}${nav}<div class="ls-acts"><button class="btn sm primary" onclick="openTkPrint('${lineSumMode === 'table' ? '' : ym}')">${ic('print', 15, 2)}พิมพ์รายงาน</button><button class="btn sm" onclick="lineTableCsv()">${ic('download', 15, 2)}CSV</button></div></div>`;
  if (lineSumMode === 'table') return head + lineTableHtml();
  const mo = lineJobs('', ym);
  mo.forEach(t => { (rows[t.customer] ||= { id: t.customer, js: [] }).js.push(t); });
  const list: any[] = Object.values(rows).map((g: any) => ({ ...g, K: kpiOf(g.js) })).sort((a: any, b: any) => b.K.n - a.K.n);
  return `<div class="rp">${head}${lineRpKpi(mo, ym)}`
    + (lineCases.length ? `<div class="ls-warn">${ic('alert', 16, 2)}ยังมี ${lineCases.length} เรื่องรอยืนยันบริษัท — ยังไม่นับในสรุปนี้</div>` : '')
    + lineRpCharts(mo, ym) + lineRpOpen() + lineRpCos(list) + '</div>';
}
/* ตัวเลขหลักของเดือน พร้อมค่าเดือนก่อนไว้เทียบ · ความพึงพอใจแสดงเฉพาะเมื่อมีลูกค้าให้คะแนน */
function lineRpKpi(mo, ym) {
  const K = kpiOf(mo), prev = lineJobs('', lineYms(ym, 2)[0]), P = kpiOf(prev), avg = v => isNaN(v) ? '–' : durTxt(v), score = avgRating(mo);
  const k = (l, v, sub, c = '') => `<div class="rp-k ${c}"><span>${l}</span><b>${v}</b><small>${sub}</small></div>`;
  return `<div class="rp-kpi">${k('เรื่องที่แจ้ง', K.n, `เดือนก่อน ${P.n}`)}${k('ปิดงานแล้ว', `${K.pct}%`, `${K.done} จาก ${K.n} เรื่อง`, 'ok')}${k('ยังค้าง', K.open, `เดือนก่อน ${P.open}`, K.open ? 'warn' : '')}${k('เวลาปิดงานเฉลี่ย', avg(K.avg), `เดือนก่อน ${avg(P.avg)}`)}${mo.some(t => t.rating) ? k('ความพึงพอใจ', `${score.toFixed(1)}/5`, `${mo.filter(t => t.rating).length} รีวิว`) : ''}</div>`;
}
const rpBox = (title: string, body: string, sub = '') => `<section class="rp-box"><h4>${title}${sub ? `<small>${sub}</small>` : ''}</h4>${body}</section>`;
/* แท่งแนวนอน: นับเรื่องตามคีย์ เรียงมากไปน้อย */
function rpBars(js, keys: (t) => string[]) {
  const m: Record<string, number> = {};
  js.forEach(t => keys(t).forEach(k => { m[k] = (m[k] || 0) + 1; }));
  const e = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = e[0]?.[1] || 1;
  return `<div class="rp-bars">${e.map(([k, n]) => `<div><span>${esc(k)}</span><i><u style="width:${n / mx * 100}%"></u></i><b>${n}</b></div>`).join('')}</div>`;
}
function lineRpCharts(mo, ym) {
  const six = lineYms(ym).map(k => ({ k, K: kpiOf(lineJobs('', k)) })), mx = Math.max(1, ...six.map(x => x.K.n));
  const trend = rpBox('แนวโน้ม 6 เดือน', `<div class="rp-trend">${six.map(x => `<div class="${x.k === ym ? 'on' : ''}" title="${esc(lineMonth(x.k))}: แจ้ง ${x.K.n} · เสร็จ ${x.K.done}"><b>${x.K.n || ''}</b><p><i style="height:${x.K.n / mx * 100}%"><u style="height:${x.K.pct}%"></u></i></p><span>${esc(lineMoShort(x.k))}</span></div>`).join('')}</div>`, '<em></em>เสร็จ <em class="o"></em>ค้าง');
  if (!mo.length) return trend;
  return `<div class="rp-grid">${trend}${stBar(mo).replace('sum-card', 'rp-box')}${rpBox('ประเภทปัญหา', rpBars(mo, t => [CATEGORIES[catOf(t)].label]))}${rpBox('ผู้ดำเนินการ', rpBars(mo, t => techsOf(t).length ? techsOf(t).map(nickOf) : ['ยังไม่มีผู้รับ']))}</div>`;
}
/* งานค้างตอนนี้ทุกเดือน เก่าสุดขึ้นก่อน = สิ่งที่ต้องตามต่อ */
function lineRpOpen() {
  const op = tkTickets().filter(isOpen).sort((a, b) => +new Date(a.history[0].at) - +new Date(b.history[0].at));
  if (!op.length) return '';
  return rpBox(`งานที่ยังค้างตอนนี้ (${op.length})`, op.slice(0, 5).map(t => `<button class="ox-r" onclick="openTicket('${t.id}')"><i class="ox-d p-${t.status}" title="${esc(STATUS_LABEL[t.status])}"></i><span class="ox-s">${esc(t.subject)}</span><span class="ox-m">${esc(custName(t.customer))}</span><span class="ox-m">${esc(techsOf(t).map(nickOf).join(', ') || 'ยังไม่มีผู้รับ')}</span><time>${esc(ago(new Date(t.history[0].at)))}</time></button>`).join(''), op.length > 5 ? 'แสดง 5 เรื่องที่เก่าที่สุด' : 'เรียงจากเก่าสุด');
}
function lineRpCos(list: any[]) {
  if (!list.length) return empty('เดือนนี้ยังไม่มีเรื่องเข้ามา', 'inbox');
  const all = sumOpen.size < list.length;
  const row = (g: any) => { const on = sumOpen.has(g.id), K = g.K;
    return `<button class="rp-co${on ? ' on' : ''}" onclick="sumTog('${g.id}')" aria-expanded="${on}"><span>${ic('right', 14, 2.4)}${esc(custName(g.id))}</span><b>${K.n}</b><b>${K.done}</b><b class="${K.open ? 'warn' : ''}">${K.open}</b><b>${isNaN(K.avg) ? '–' : durTxt(K.avg)}</b></button>`
      + (on ? `<div class="rp-sub">${g.js.slice().reverse().map(t => `<button class="ox-r" onclick="openTicket('${t.id}')"><i class="ox-d p-${t.status}" title="${esc(STATUS_LABEL[t.status])}"></i><span class="ox-s">${esc(t.subject)}</span><span class="ox-m">${esc(techsOf(t).map(nickOf).join(', ') || '–')}</span><span class="ox-m">${isOpen(t) || isNaN(closeMs(t)) ? esc(STATUS_LABEL[t.status]) : durTxt(closeMs(t))}</span><time>${esc(fmtD(t.history[0].at))}</time></button>`).join('')}</div>` : ''); };
  return rpBox('แยกตามบริษัท', `<div class="rp-co h"><span>บริษัท</span><b>เรื่อง</b><b>เสร็จ</b><b>ค้าง</b><b>เฉลี่ย</b></div>${list.map(row).join('')}`, `<button class="lnk" onclick="sumAll(${all})">${all ? 'ขยายทั้งหมด' : 'ยุบทั้งหมด'}</button>`);
}
const sumOpen = new Set<string>();
const sumTog = id => { sumOpen.has(id) ? sumOpen.delete(id) : sumOpen.add(id); renderAll(); };
const sumAll = on => { if (!on) sumOpen.clear(); else lineJobs('', lineSumYm || curYm()).forEach(t => sumOpen.add(t.customer)); renderAll(); };
/* หน้าต่างพิมพ์รายงานทิกเก็ต: เลือกบริษัท · ช่วงวันที่แจ้ง · หมวด · สถานะ (ติ๊กได้หลายอัน ไม่ติ๊ก = ทั้งหมด) แล้วเห็นจำนวนเรื่องก่อนพิมพ์ */
function openTkPrint(ym = '') {
  const cos = [...new Set<string>(tickets.filter(t => TK_CATS().some(([k]) => k === tkCatOf(t))).map(t => t.customer))].sort((a, b) => custName(a).localeCompare(custName(b), 'th'));
  const [y, m] = (ym || curYm()).split('-').map(Number), iso = (d: Date) => d.toLocaleDateString('sv');
  const chips = (name: string, items: string[][], on = '', type = 'checkbox') => `<div class="catpick">${items.map(([k, l]) => `<label><input type="${type}" name="${name}" value="${k}" ${k === on ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const sts = ST_ORDER.filter(k => tickets.some(t => t.status === k)).map(k => [k, STATUS_LABEL[k]]), any = '<small>ไม่เลือก = ทั้งหมด</small>';
  openModal(`<div class="mh"><h3>พิมพ์รายงานทิกเก็ต</h3>${xbtn()}</div>
    <div class="tkp" onchange="tkPrintSync()">
      <div class="fl">บริษัท ${any}<div class="tkp-co">${chips('tpCo', cos.map(c => [c, esc(custName(c))]))}</div></div>
      <div class="fl">ช่วงวันที่แจ้ง${chips('tpPer', [['all', 'ทั้งหมด'], ['month', 'เดือนนี้'], ['prev', 'เดือนก่อน'], ['custom', 'เลือกวันที่']], !ym || ym === curYm() ? 'month' : 'custom', 'radio')}
        <div class="two" id="tpRange"><label class="fl">ตั้งแต่<input type="date" id="tpFrom" value="${iso(new Date(y, m - 1, 1))}"></label><label class="fl">ถึง<input type="date" id="tpTo" value="${iso(new Date(y, m, 0))}"></label></div></div>
      <div class="fl">หมวด ${any}${chips('tpCat', TK_CATS())}</div>
      <div class="fl">สถานะ ${any}${chips('tpSt', sts)}</div>
    </div>
    <p class="tkp-n" id="tpN" role="status"></p>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="tpGo" onclick="tkPrintGo()">${ic('print', 16, 2)}พิมพ์ / PDF</button></div>`);
  tkPrintSync();
}
function tkPrintPick() {
  const vals = (n: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name=${n}]:checked`)].map(x => x.value);
  const cos = vals('tpCo'), per = vals('tpPer')[0], cats = vals('tpCat'), sts = vals('tpSt'), now = new Date(), has = (a: string[], v: string) => !a.length || a.includes(v);
  const iso = (d: Date) => d.toLocaleDateString('sv'), mon = (n: number) => [iso(new Date(now.getFullYear(), now.getMonth() + n, 1)), iso(new Date(now.getFullYear(), now.getMonth() + n + 1, 0))];
  const [from, to] = per === 'month' ? mon(0) : per === 'prev' ? mon(-1) : per === 'custom' ? [$('tpFrom').value, $('tpTo').value] : ['', ''];
  const js = tickets.filter(t => {
    const k = tkCatOf(t), d = new Date(t.history[0].at).toLocaleDateString('sv');
    return TK_CATS().some(([x]) => x === k) && has(cats, k) && has(cos, t.customer) && has(sts, t.status) && (!from || d >= from) && (!to || d <= to);
  }).sort((a, b) => +new Date(a.history[0].at) - +new Date(b.history[0].at));
  const day = (d: string) => new Date(d + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const label = [from || to ? `${from ? day(from) : '…'} – ${to ? day(to) : '…'}` : 'ทั้งหมด', TK_CATS().filter(([x]) => cats.includes(x)).map(x => x[1]).join(', '), sts.map(k => STATUS_LABEL[k]).join(', ')].filter(Boolean).join(' · ');
  return { cid: cos.length === 1 ? cos[0] : '', coName: cos.map(custName).join(', '), per, js, label };
}
function tkPrintSync() {
  const x = tkPrintPick();
  $('tpRange').hidden = x.per !== 'custom';
  $('tpN').textContent = x.js.length ? `พบ ${x.js.length} เรื่อง` : 'ไม่พบเรื่องตามที่เลือก';
  ($('tpGo') as HTMLButtonElement).disabled = !x.js.length;
}
function tkPrintGo() {
  const x = tkPrintPick(); if (!x.js.length) return;
  const html = lineCoHtml(x.cid, '', x.js, x.label, x.coName);
  closeModal(); openDoc(`รายงานทิกเก็ต ${x.label}${x.cid ? ' · ' + x.coName : ''}`, html);
}

function renderLineTech() {
  const u = currentUser, lt0 = tkTickets(), lt = lineDay ? lt0.filter(lineOnDay) : lt0, mineF = t => techsOf(t).includes(u.id);
  // ใหม่ = รอคนรับ (ตรงกับเลขบนเมนู) · กำลังทำ = มีคนรับแล้วยังไม่เสร็จ
  const fNew = t => lineUnclaimed(t), fDoing = t => isOpen(t) && !lineUnclaimed(t), fDone = t => !isOpen(t);
  const F = { new: fNew, doing: fDoing, mine: t => mineF(t) && isOpen(t), done: fDone, all: () => true }, fk = F[lineFilter] ? lineFilter : 'new';
  const dn = lt0.filter(t => fDone(t) && tkPerOk(t));
  const all = fk === 'done' ? dn.sort(tkDoneSort) : lt.filter(F[fk]).sort((a, b) => Number(fNew(b)) - Number(fNew(a)) || +new Date(b.history[0].at) - +new Date(a.history[0].at));
  const seg = `<div class="tbar lt-bar">${textTabs([['new', 'รอคนรับ', lt.filter(fNew).length], ['doing', 'กำลังทำ', lt.filter(fDoing).length], ['mine', 'งานของฉัน', lt.filter(F.mine).length], ['done', 'เสร็จแล้ว', dn.length], ['all', 'ทั้งหมด', lt.length]], fk, 'setLineFilter')}${fk === 'done' ? tkPerBar() : lineDayCtl()}</div>`;   // แบบเดียวกับหน้าแอดมิน (ไม่มีตัวดันกลาง ไม่งั้นแท็บถูกบีบจนตัด)
  if (lineView === 'sum') return pageHead('ทิกเก็ต', 'ทุกคนเห็นทุกงาน · ใครว่างกดรับ หรือกดร่วมทำงานได้') + tkCatTabs() + tkSumCatTabs() + lineSumHtml();
  return pageHead('ทิกเก็ต', 'ทุกคนเห็นทุกงาน · ใครว่างกดรับ หรือกดร่วมทำงานได้') + tkCatTabs()
    + `<div class="hm-main">${seg}${all.length ? ltList(all.slice(0, 80)) : empty(fk === 'new' ? 'ไม่มีงานใหม่ที่รอคนรับ' : 'ไม่มีงานในหมวดนี้', 'check')}</div>${lineSide(lt0)}`;   // แผงเดือนนี้นับจากทุกงาน ไม่ขึ้นกับวันที่เลือก
}
const lineMonth = ym => { const [y, m] = ym.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' }); };
function openLineCo(cid, ym = '') {
  lineCo = cid; lineYm = ym || lineYm || curYm();
  const js = lineJobs(cid, lineYm), K = kpiOf(js);
  openModal(`<div class="mh"><h3>${esc(custName(cid))}</h3>${xbtn()}</div>
    <div class="cal-h"><button class="ibtn" onclick="lineCoGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><b>${esc(lineMonth(lineYm))}</b><span class="cal-r"><button class="ibtn" onclick="lineCoGo(1)" aria-label="เดือนถัดไป">${ic('right', 18, 2)}</button></span></div>
    <p class="hint">${K.n} เรื่อง · เสร็จ ${K.done} · ค้าง ${K.open}${K.hours ? ` · ${num(K.hours)} ชม.` : ''}</p>
    ${js.length ? `<div class="card">${js.map(t => `<button class="trow" onclick="closeModal();openTicket('${t.id}')"><div class="tr-m"><b>${esc(fmtD(t.history[0].at))} · ${esc(t.subject)}</b><small>${esc(STATUS_LABEL[t.status])} · ${esc(t.report?.summary || '-')}</small></div>${ic('right', 16, 2)}</button>`).join('')}</div>` : '<p class="hint">เดือนนี้ไม่มีเรื่อง</p>'}
    <div class="row end"><button class="btn" onclick="printLineCo()" ${js.length ? '' : 'disabled'}>${ic('print', 16, 2)}พิมพ์ / PDF</button><button class="btn primary" onclick="mailLineCo()" ${js.length ? '' : 'disabled'}>${ic('send', 16, 2)}ส่งอีเมลลูกค้า</button></div>`);
}
function lineCoGo(d) { const [y, m] = lineYm.split('-').map(Number), n = new Date(y, m - 1 + d, 1).toLocaleDateString('sv').slice(0, 7); openLineCo(lineCo, n > curYm() ? curYm() : n); }
function lineCoHtml(cid, ym, js = lineJobs(cid, ym), period = '', coName = '') {
  const K = kpiOf(js), d2 = d => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const by = ST_ORDER.map(k => [k, js.filter(t => t.status === k).length]).filter(x => x[1]);
  const who = t => esc(techsOf(t).map(nickOf).join(', ') || '-');
  const dt = d => `${d2(d)} ${new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`;
  const tally = (head: string, keys: (t) => string[]) => { const m: Record<string, any> = {};
    js.forEach(t => keys(t).forEach(k => { const r = m[k] ||= { n: 0, d: 0 }; r.n++; if (!isOpen(t)) r.d++; }));
    return `<table class="p-table"><thead><tr><th>${head}</th><th>เรื่อง</th><th>เสร็จ</th><th>ค้าง</th></tr></thead><tbody>${Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, r]) => `<tr><td>${esc(k)}</td><td>${r.n}</td><td>${r.d}</td><td>${r.n - r.d}</td></tr>`).join('')}</tbody></table>`; };
  let sec = 1;
  const co = !cid ? Object.values(js.reduce((a, t) => { (a[t.customer] ||= { id: t.customer, n: 0, d: 0 }).n++; if (!isOpen(t)) a[t.customer].d++; return a; }, {})).sort((a: any, b: any) => b.n - a.n) : [];
  return `${paperHead('รายงานสรุปการให้บริการ', 'Service Summary Report', `<div class="p-no"><b>${period ? 'ช่วง' : 'ประจำเดือน'}:</b> ${esc(period || lineMonth(ym))}</div>`)}
    <table class="p-grid"><tr><th>บริษัท</th><td>${esc(coName || (cid ? custName(cid) : 'ทุกบริษัท'))}</td></tr></table>
    <h2>${sec++}. สรุป</h2>
    <div class="mr-kpi"><div><span>เรื่องทั้งหมด</span><b>${K.n}</b></div><div><span>เสร็จแล้ว</span><b>${K.done} (${K.pct}%)</b></div><div><span>ยังค้าง</span><b>${K.open}</b></div>
      <div><span>เวลาปิดงานเฉลี่ย</span><b>${isNaN(K.avg) ? '–' : durTxt(K.avg)}</b></div><div><span>เวลาที่ให้บริการรวม</span><b>${num(K.hours)} ชม.</b></div><div><span>แก้ผ่านบอท</span><b>${K.bot}</b></div></div>
    <p class="hint" style="margin:6px 0 0">สถานะ: ${by.map(([k, n]) => `${esc(STATUS_LABEL[k])} ${n}`).join(' · ') || '-'}</p>
    ${co.length ? `<h2>${sec++}. แยกตามบริษัท</h2><table class="p-table"><thead><tr><th>บริษัท</th><th>เรื่อง</th><th>เสร็จ</th><th>ค้าง</th></tr></thead><tbody>${co.map((c: any) => `<tr><td>${esc(custName(c.id))}</td><td>${c.n}</td><td>${c.d}</td><td>${c.n - c.d}</td></tr>`).join('')}</tbody></table>` : ''}
    <h2>${sec++}. แยกตามผู้ดำเนินการ</h2>${tally('ผู้ดำเนินการ', t => techsOf(t).length ? techsOf(t).map(nickOf) : ['ยังไม่มีผู้รับ'])}
    <h2>${sec++}. แยกตามประเภทปัญหา</h2>${tally('ประเภท', t => [CATEGORIES[catOf(t)].label])}
    <h2>${sec++}. รายละเอียดงาน</h2>
    <table class="p-table mr-det">${js.map(t => `<tbody><tr class="h"><td colspan="2"><b>${t.id} · ${esc(t.subject)}</b></td><td class="r">${esc(STATUS_LABEL[t.status])}</td></tr>
      <tr><td>แจ้ง ${esc(dt(t.history[0].at))}<br>ปิด ${isOpen(t) || isNaN(closeMs(t)) ? '–' : `${esc(dt(tkDoneT(t)))} (${durTxt(closeMs(t))})`}</td>
      <td>${cid ? '' : `บริษัท: ${esc(custName(t.customer))}<br>`}ผู้แจ้ง: ${esc(t.line?.name || nameOf(t.history[0].by))}<br>ความสำคัญ: ${esc(PRIORITY_LABEL[t.priority] || '-')}</td><td class="r">ผู้ดำเนินการ<br>${who(t)}</td></tr>
      <tr><td colspan="3"><b>อาการ:</b> ${esc(t.desc || '-')}<br><b>การดำเนินการ:</b> ${esc(t.report?.summary || '-')}</td></tr></tbody>`).join('')}</table>
    <footer class="p-foot">เอกสารนี้สร้างโดยระบบ Guru IT Service Desk · ${esc(fmtS(new Date()))}</footer>`;
}
function printLineCo() { closeModal(); openDoc(`สรุปการให้บริการ ${lineMonth(lineYm)} · ${custName(lineCo)}`, lineCoHtml(lineCo, lineYm)); }
function lineCoMail(cid, ym) {
  const js = lineJobs(cid, ym), K = kpiOf(js), h = K.hours, L = String.fromCharCode(10), [y, m] = ym.split('-').map(Number);
  const to = Object.values<any>(users).filter(u => u.customer === cid && u.approver && u.email && !u.removed).map(u => u.email), rec = to.length ? to : splitEmails(customers[cid]?.email);
  if (!rec.length) { toast('ไม่พบอีเมลผู้รับของบริษัทนี้'); return null; }
  const mon = `${EN_MONTHS[m - 1]} ${y}`, dd = d => { const x = new Date(d); return `${x.getDate()} ${EN_MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
  const body = [`Dear ${custName(cid)} Team,`, '', `Thank you for choosing Guru IT Solution. Please find below the summary of the support services provided to your company in ${mon}.`, '',
    'Summary', `Total requests: ${K.n}`, `Completed: ${K.done} (${K.pct}%)`, `Open: ${K.open}`, ...(isNaN(K.avg) ? [] : [`Average time to close: ${durTxt(K.avg)}`]), ...(h ? [`Total support time: ${num(h)} hours`] : []), '', 'Work log', ...js.map(t => `${dd(t.history[0].at)} - ${t.subject} [${t.status === 'closed' ? 'Closed' : t.status === 'resolved' ? 'Resolved' : 'Open'}]${t.report?.summary ? `: ${t.report.summary}` : ''}`), '',
    'Should you have any questions, please reply to this email and we will follow up.'].join(L);
  return { to: rec.join(','), cc: SUPPORT_CC, subject: `Service Summary - ${mon}`, body };
}
function mailLineCo() {
  const d = lineCoMail(lineCo, lineYm); if (!d) return;
  if (/Windows/.test(navigator.userAgent) && !isPhone()) { closeModal(); launchHelper(`guru-outlook://compose?${mailQuery(d)}`, () => toast('เปิดร่างอีเมลใน Outlook แล้ว'), () => { location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`; }); return; }
  closeModal(); location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`;
}
async function lcAct(id, act) {
  const cid = act === 'confirm' ? ($('lc-' + id) as HTMLSelectElement)?.value : '';
  if (act === 'confirm' && !cid) { toast('เลือกบริษัทก่อน'); return; }
  try { const r = await api(`/line-cases/${id}/${act}`, act === 'confirm' ? { customerId: cid } : {}); lcLast = act === 'confirm' ? r.ticketId : ''; await loadState(); toast(act === 'confirm' ? `เปิดงาน ${r.ticketId} แล้ว` : 'ปฏิเสธแล้ว'); }
  catch (e) { toast(e.message); return; }
  renderAll(); closeModal(); lcAt = 0;
  if (act === 'confirm' && lcLast) openTicket(lcLast);   // เปิดหน้างานให้แอดมินกดมอบหมายช่างต่อทันที
}
let lcLast = '';
function openCalendar() { calViewPick = ''; openModal(`<div class="mh"><h3>ปฏิทินงาน</h3>${xbtn()}</div>${calHtml(plannedTickets(currentUser))}`); }
/* หัวหน้าทีม/ผู้ดูแลสร้างงานจากปฏิทิน: ประเภท MA หรืออื่นๆ · ผู้รับผิดชอบเป็นตัวเองหรือช่าง · วันเวลาเป็นนัดทันที
   shortcut: ทำเป็นลำดับ (สร้างงาน → มอบหมาย → วางวัน) ถ้าขั้นหลังล้ม งานที่สร้างแล้วยังอยู่ ให้แก้ในหน้างาน */
/* ปฏิทิน: ดับเบิลคลิกวัน = ฟอร์มสร้างงานเดียวกับปุ่มสร้างงาน (ใส่วันที่ให้แล้ว) */
function openJobForm(date) { openCreate('', '', date); }
/* ---------- หน้า "ฉัน": โปรไฟล์ · โหมดสี · ตั้งค่า ---------- */
let meTab = 'work';   // หน้า ฉัน ของช่าง: งานของฉัน (ยอดเงิน OT ใบเบิก) | ตั้งค่า
function setMeTab(k) { meTab = k; renderAll(); }
/* ยอดรวมเดือนนี้ของช่าง (เบี้ยเลี้ยง + OT ที่อนุมัติแล้ว) แสดงเล็ก ๆ มุมขวาบนของหน้า ฉัน */
let myOt = { uid: '', ym: '', amt: 0, busy: false };
async function ensureMyOt() {
  const u = currentUser, ym = curYm(); if (!u || u.role !== 'technician') return;
  if (myOt.busy || (myOt.uid === u.id && myOt.ym === ym)) return;
  myOt.busy = true;
  let amt = 0;
  try { const d = await api(`/overtime?ym=${ym}`); amt = d.items.filter(o => o.user === u.id && o.status === 'approved').reduce((a, o) => a + o.amount, 0); } catch { /* ยังไม่ได้รัน migration OT → นับเป็น 0 */ }
  myOt = { uid: u.id, ym, amt, busy: false }; renderAll();
}
/* หน้า ฉัน (ช่าง): ส่วนเงินพับไว้เป็นแถวหัวข้อ + ยอดสั้น ๆ ไม่ให้รก · แตะเพื่อขยาย (จำการพับ/ขยายไว้ในเครื่อง) */
const meFold = (key: string, html: string, sub = '') => {
  const m = html.match(/^\s*<h4 class="sec-h">([\s\S]*?)<\/h4>/);
  return fold(key, `${m ? m[1] : ''}${sub ? ` <small class="me-fsub">${sub}</small>` : ''}`, m ? html.slice(m[0].length) : html, { start: 'closed' });
};
function meMoneyFolds(u) {
  ensureMyOt(); ensureOts(); ensureClaims();
  const o = otOf(u.id), pend = claimSum(u.id, ['pending']);
  return fold('me-pay', `ยอดเงินของฉัน <small class="me-fsub">เดือนนี้ ฿${num(monthAll(u).total)}</small>`, payRangeCard(u.id), { start: 'closed' })
    + meFold('me-pj', projHistoryCard(u.id))
    + meFold('me-ot', otCard(), `${o.n} ครั้ง · ฿${num(o.amt)}${o.pend ? ` · รออนุมัติ ${o.pend}` : ''}`)
    + meFold('me-claim', claimCard(), pend ? `รออนุมัติ ฿${num(pend)}` : '');
}
/* ยอดรวมเดือนนี้ = ทุกงาน: MA + โปรเจกต์ + งานบริการ + OT ที่อนุมัติ (ตัวคำนวณเดียวกับการ์ดยอดเงินและหน้าแอดมิน) */
const monthAll = u => techPay(u.id, curYm() + '-01', lastDayOf(curYm()), ALL_TYPES, { n: 0, amt: myOt.uid === u.id && myOt.ym === curYm() ? myOt.amt : 0 });
function monthTotalChip(u) {
  ensureMyOt();
  const m = monthAll(u), ot = m.ot ? m.ot.amt : 0;
  return `<span class="mtot" title="MA ${num(m.ma.fee)} + โปรเจกต์ ${num(m.pj.total)} + งานช่าง/บริการ ${num(m.sv.fee)} + OT ${num(ot)} บาท" aria-label="ยอดเงินรวมเดือนนี้ ${num(m.total)} บาท"><small>เดือนนี้</small><b>฿${num(m.total)}</b></span>`;
}
function renderSettings() {
  const u = currentUser;
  const row = (icon, label, fn, sub = '') => `<button class="srow" onclick="${fn}"><i>${ic(icon, 20, 1.8)}</i><span>${label}${sub ? `<small>${sub}</small>` : ''}</span>${ic('right', 16, 2)}</button>`;
  return pageHead('ตั้งค่า') + `<h2 class="set-h">ตั้งค่า</h2><div class="me-grid"><div class="me-col">${`<div class="sgroup">
    ${row('bell', 'ตั้งค่าการแจ้งเตือน', 'openPushSettings()', !('Notification' in window) ? 'เบราว์เซอร์นี้แจ้งเตือนได้เฉพาะในแอป' : Notification.permission === 'granted' ? 'เด้งเตือนบนเครื่องนี้: เปิดอยู่' : 'แตะเพื่อเปิดเด้งเตือนบนเครื่องนี้')}
    ${isManager(u) ? row('send', 'อีเมลของระบบ', 'mailStatusCheck()', 'แตะเพื่อตรวจ — ถ้าพร้อม ระบบส่งคำเชิญนัดหมายเองอัตโนมัติ') : ''}
    ${isStaff(u) && /Windows/.test(navigator.userAgent) ? row('send', 'ตัวช่วย Outlook', 'helperSetup()', helperCached() ? 'ติดตั้งแล้ว — แตะเพื่อตรวจ/อัปเดต (รุ่น ' + HELPER_VERSION + ')' : 'แตะเพื่อตรวจ และติดตั้งให้อัตโนมัติถ้ายังไม่มี') : ''}
    <div class="srow static"><i>${ic('palette', 20, 1.8)}</i><span>โหมดสี</span></div>
    <div class="theme-pick" role="radiogroup" aria-label="โหมดสี">${THEMES.map(([k, l, i]) => `<button role="radio" aria-checked="${theme === k}" class="${theme === k ? 'on' : ''}" onclick="setTheme('${k}')"><span class="sw sw-${k}">${ic(i, 20, 1.8)}</span>${l}</button>`).join('')}</div>
    <div class="srow static"><i>${ic('globe', 20, 1.8)}</i><span>ภาษา</span></div>
    <div class="theme-pick" role="radiogroup" aria-label="ภาษา">${LANGS.map(([k, l]) => `<button role="radio" aria-checked="${lang === k}" class="${lang === k ? 'on' : ''}" onclick="setLang('${k}')"><span class="sw sw-lang">${k.toUpperCase()}</span>${l}</button>`).join('')}</div>
  </div>`}</div></div>`;
}
/* หน้า ฉัน: ทุกรายการเป็นปุ่มไอคอนตาราง 4 ช่อง (มือถือ) เห็นครบในจอเดียวไม่ต้องเลื่อนหา · ส่วนเงินของช่างพับไว้ด้านล่าง */
const meAct = (icon: string, label: string, fn: string, badge: string | number = '') => `<button class="me-act" onclick="${fn}"><i>${ic(icon, 22, 1.8)}${badge ? `<b>${badge}</b>` : ''}</i><span>${label}</span></button>`;
const meActs = (title: string, items: string[]) => { const xs = items.filter(Boolean); return xs.length ? `<section class="me-sec">${title ? `<h4 class="me-h">${title}</h4>` : ''}<div class="me-acts">${xs.join('')}</div></section>` : ''; };
function renderMe() {
  const u = currentUser, tech = u.role === 'technician', notes = store.get(notesKey(), []).length, plan = ['technician', 'team_leader'].includes(u.role) ? plannedTickets(u).length : 0;
  const head = `<div class="me-card me-c">${avatarHtml(u, 48)}<b>${esc(u.name)}</b><small>${ROLE_LABEL[u.role]} · ${u.customer ? esc(custName(u.customer)) : (u.team && teams[u.team]) || 'Guru IT Solution'}</small><small>${esc(u.email || '')}</small>
    <button class="btn soft sm" onclick="openProfile()" aria-label="แก้ไขข้อมูลของฉัน" title="แก้ไขข้อมูลของฉัน">${ic('pen', 16, 2)}<span class="lbl">แก้ไขข้อมูลของฉัน</span></button></div>`;
  const work = tech ? meActs('', [meAct('clock', 'ขอ OT', 'openOtForm()'), meAct('camera', 'ยื่นใบเบิก', 'openClaimForm()'), meAct('calendar', 'ปฏิทินงาน', 'openCalendar()', plan), meAct('doc', 'ประวัติการทำงาน', "goTab('history')")]) : '';
  const gen = meActs('ทั่วไป', [
    !tech && u.role === 'team_leader' ? meAct('calendar', 'ปฏิทินงาน', 'openCalendar()', plan) : '',
    isStaff(u) ? meAct('tool', 'เครื่องมือ', 'openTools()') : '',
    meAct('note', 'โน้ตส่วนตัว', 'openNotes()', notes),
    meAct('gear', 'ตั้งค่า', "goTab('settings')"),
    meAct('help', 'วิธีใช้งาน', 'openHelp()')]);
  const cust = canApproveMembers(u, u.customer) ? meActs('บริษัทของฉัน', [meAct('team', 'จัดการพนักงาน', 'openStaffHub()', companyStaff(u).length), meAct('devices', 'อุปกรณ์ของบริษัท', 'openInventory()', assets.length)]) : '';
  const mgmt = isManager(u) ? meActs('จัดการ', [
    canManageUsers(u) ? meAct('team', 'ผู้ใช้และสิทธิ์', "goTab('users')") : '',
    canSeeMissions(u) ? meAct('pin', 'ติดตามช่าง', "goTab('mission')") : '',
    meAct('building', 'บริษัทลูกค้า', "goTab('partners')"),
    meAct('chart', 'แดชบอร์ด', "rpt.view='summary';goTab('reports')"),
    meAct('clock', 'อนุมัติ OT', "rpt.view='ot';goTab('reports')"),
    meAct('shield', 'บันทึกตรวจสอบ', "rpt.view='audit';goTab('reports')"),
    meAct('trash', 'ถังขยะ', 'openTrash()')]) : '';
  const acct = meActs('บัญชี', [meAct('lock', 'เปลี่ยนรหัสผ่าน', 'openPassword()'), meAct('logout', 'ออกจากระบบ', 'logout()')]);
  return pageHead('ฉัน', '', tech ? monthTotalChip(u) : '') + head
    + `<div class="me-grid me-flat${isManager(u) ? ' me-mgr' : ''}"><div class="me-col">${work}${cust}${gen}${acct}</div><div class="me-col">${tech ? `<section class="me-sec me-money"><h4 class="me-h">เงินของฉัน</h4>${meMoneyFolds(u)}</section>` : ''}${mgmt}</div></div>
  <p class="about">${footLogo}</p>`;
}

/* แก้ข้อมูลของตัวเอง (ทุกบทบาท) — เปลี่ยนอีเมลต้องยืนยันรหัสปัจจุบัน */
let dropMyPhoto = false;
function removeMyPhoto() { dropMyPhoto = true; techPhoto = null; $('techPh').innerHTML = ic('camera', 28, 1.7); $('rmPhoto').hidden = true; }
function openProfile() {
  const u = currentUser; techPhoto = null; dropMyPhoto = false;
  openModal(`<div class="mh"><h3>แก้ไขข้อมูลของฉัน</h3>${xbtn()}</div>
    <button type="button" class="join-photo" onclick="$('techFile').click()"><i id="techPh">${u.photo && PHOTOS[u.photo] ? `<img src="${PHOTOS[u.photo]}" alt="">` : ic('camera', 28, 1.7)}</i>เปลี่ยนรูปโปรไฟล์</button>${u.photo && PHOTOS[u.photo] ? '<button type="button" class="btn link sm" id="rmPhoto" onclick="removeMyPhoto()">ลบรูปโปรไฟล์</button>' : ''}
    <input type="file" id="techFile" accept="image/*" hidden onchange="techPhotoPick(this)">
    <label class="fl">ชื่อ-นามสกุล <em>*</em><input id="mName" maxlength="80" value="${esc(u.name)}"></label>
    <label class="fl">ชื่อเล่น (เก็บไว้เฉย ๆ ระบบแสดงชื่อจริง)<input id="mNick" maxlength="20" value="${esc(u.nick || '')}"></label>
    <label class="fl">เบอร์โทร<input id="mPhone" type="tel" inputmode="tel" maxlength="15" placeholder="เช่น 081-234-5678" value="${esc(u.phone || '')}"></label>
    ${emailField('mEmail', u.email, `oninput="$('mCur').style.display = normEmail(this.value) === currentUser.email ? 'none' : ''"`)}
    <label class="fl" id="mCur" style="display:none">รหัสผ่านปัจจุบัน (ยืนยันการเปลี่ยนอีเมล) <em>*</em><input id="mCurPw" type="password" autocomplete="current-password" maxlength="200"></label>
    <div class="fl">LINE (รับแจ้งเตือนงานใน LINE)<div id="lineBox">${lineBox()}</div></div>
    <div class="err" id="mErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveProfile()">บันทึก</button></div>`);
}
/* ผูก LINE: ขอรหัส 6 หลักจากเซิร์ฟเวอร์ แล้วพิมพ์รหัสนั้นในแชท LINE Official Account — เซิร์ฟเวอร์ (webhook) จับคู่ LINE กับบัญชีนี้ */
const lineBox = () => currentUser.line
  ? `<div class="row"><span class="hint">เชื่อมต่อ LINE แล้ว</span><span class="sp"></span><button type="button" class="btn sm" onclick="lineUnlink()">เลิกเชื่อมต่อ</button></div>`
  : `<button type="button" class="btn sm" onclick="lineLink()">เชื่อมต่อ LINE</button>`;
async function lineLink() {
  try {
    const d = await api('/line/link', {});
    $('lineBox').innerHTML = `<div class="hint">พิมพ์รหัสนี้ในแชท LINE${d.oa ? ' ' + esc(d.oa) : ' Official Account ของ Guru IT'} ภายใน 10 นาที</div><div class="line-code">${d.code}</div><button type="button" class="btn sm" onclick="lineCheck()">ตรวจสอบสถานะ</button>`;
  } catch (e) { $('mErr').textContent = e.message; }
}
async function lineCheck() { try { await loadState(); } catch (e) { $('mErr').textContent = e.message; return; } $('lineBox').innerHTML = lineBox(); if (!currentUser.line) toast('ยังไม่ได้รับรหัสจาก LINE — ลองใหม่อีกครั้ง'); }
async function lineUnlink() { try { await api('/line/unlink', {}); await loadState(); $('lineBox').innerHTML = lineBox(); } catch (e) { $('mErr').textContent = e.message; } }
async function saveProfile() {
  const u = currentUser, name = $('mName').value.trim(), phone = $('mPhone').value.replace(/[\s-]/g, ''), email = normEmail($('mEmail').value), cur = $('mCurPw').value;
  const err = !name ? 'กรุณากรอกชื่อ' : phone && !validPhone(phone) ? 'เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)' : emailErr(email, u.id) || (email !== u.email && !cur ? 'ใส่รหัสผ่านปัจจุบันเพื่อเปลี่ยนอีเมล' : '');
  if (err) { $('mErr').textContent = err; return; }
  if (!await call('/me', { name, nick: $('mNick').value.trim(), removePhoto: dropMyPhoto && !techPhoto, phone, email, currentPassword: cur, photo: techPhoto ? PHOTOS[techPhoto] : undefined }, 'mErr')) return;
  closeModal(); toast('บันทึกแล้ว'); renderAll();
}
/* หน้ายืนยันก่อนทำจริง (ใช้กับการเปลี่ยน/ตั้งรหัสผ่าน): สรุปสิ่งที่จะเกิด + ติ๊กยืนยัน + ปุ่มยืนยัน
   fn รับ id ของช่องแสดง error (cfErr) · back = ฟังก์ชันที่เปิดฟอร์มเดิมกลับมา (ไม่ใส่ = ปิดหน้าต่าง) */
let confirmFn: any = null, confirmBack: any = null;
function confirmModal(title, lines, okLabel, fn, back = null) {
  confirmFn = fn; confirmBack = back;
  openModal(`<div class="mh"><h3>${title}</h3>${xbtn()}</div>
    <ul class="cf-list">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
    <label class="cf-chk"><input type="checkbox" id="cfChk" onchange="$('cfGo').disabled=!this.checked"><span>ฉันตรวจสอบแล้วและยืนยันว่าต้องการดำเนินการนี้</span></label>
    <div class="err" id="cfErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="confirmBack ? confirmBack() : closeModal()">${back ? 'ย้อนกลับไปแก้' : 'ยกเลิก'}</button><button class="btn primary" id="cfGo" disabled onclick="confirmFn('cfErr')">${okLabel}</button></div>`);
}
let pwDraft = { cur: '', next: '' };
function openPassword(keep = false) {
  openModal(`<div class="mh"><h3>เปลี่ยนรหัสผ่าน</h3>${xbtn()}</div>
    <label class="fl">รหัสผ่านปัจจุบัน <em>*</em><input id="pwCur" type="password" autocomplete="current-password" maxlength="200"></label>
    <label class="fl">รหัสผ่านใหม่ <em>*</em><input id="pwNew" type="password" autocomplete="new-password" maxlength="200" placeholder="อย่างน้อย 8 ตัว"></label>
    <label class="fl">พิมพ์รหัสผ่านใหม่อีกครั้ง <em>*</em><input id="pwNew2" type="password" autocomplete="new-password" maxlength="200"></label>
    <div class="err" id="pwErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="pwDraft={cur:'',next:''};closeModal()">ยกเลิก</button><button class="btn primary" onclick="savePassword()">ถัดไป</button></div>`);
  if (keep) { $('pwCur').value = pwDraft.cur; $('pwNew').value = pwDraft.next; $('pwNew2').value = pwDraft.next; }
}
async function savePassword() {
  const u = currentUser, cur = $('pwCur').value, next = $('pwNew').value;
  const err = !cur ? 'กรุณาใส่รหัสผ่านปัจจุบัน' : pwErr(next, true) || (next !== $('pwNew2').value ? 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' : '');
  if (err) { $('pwErr').textContent = err; return; }
  if (next === cur) { $('pwErr').textContent = 'รหัสผ่านใหม่ต้องไม่ซ้ำรหัสผ่านเดิม'; return; }
  pwDraft = { cur, next };
  confirmModal('ยืนยันการเปลี่ยนรหัสผ่าน', [`บัญชี: <b>${esc(u.email)}</b>`, 'รหัสผ่านใหม่ใช้ได้ทันที — ครั้งต่อไปต้องเข้าสู่ระบบด้วยรหัสใหม่', 'เครื่องอื่นที่เข้าสู่ระบบไว้จะถูกออกจากระบบ', 'ระบบจะส่งการแจ้งเตือนว่ามีการเปลี่ยนรหัสผ่าน และบันทึกประวัติไว้'],
    'ยืนยันเปลี่ยนรหัสผ่าน', async errId => {
      if (!await call('/me', { name: u.name, phone: u.phone || '', email: u.email, currentPassword: pwDraft.cur, newPassword: pwDraft.next }, errId)) return;
      pwDraft = { cur: '', next: '' }; closeModal(); toast('เปลี่ยนรหัสผ่านแล้ว — เครื่องอื่นที่เข้าไว้จะถูกออกจากระบบ');
    }, () => openPassword(true));
}

/* ---------- Sheet (หน้าซ้อน: งาน / บริษัทลูกค้า) ---------- */
function pushSheet(v) {
  sheetStack.push(v); renderSheet();
  $('sheet').classList.add('open'); $('sheet').setAttribute('aria-hidden', 'false'); $('sheetBg').classList.add('on');
  $('sheet').querySelector('.sheet-body').scrollTo(0, 0);
  $('sheet').querySelector('.sheet-bar .ibtn')?.focus({ preventScroll: true });
  syncHistory();
}
/* งานที่ยังไม่อ่าน/ใหม่ = มีแจ้งเตือนของงานนี้ที่ยังไม่อ่าน (ข้อความใหม่ มอบหมาย นัดหมาย ฯลฯ) หรือหัวหน้า/ผู้ดูแลเห็นงานใหม่ที่ยังไม่มอบหมาย → ขึ้นจุดแดงให้เห็นเด่น เปิดงานแล้วถือว่าอ่านแล้ว */
/* จุดแดงมุมขวาบน: งานใหม่ที่ยังไม่เปิดดู · งานที่ถึงวันนัดแล้ว (วันนี้หรือเลยมา) แต่ยังไม่กดเริ่มงาน (รวมงาน MA) — ทีมงานเท่านั้น */
const dueNotStarted = tk => { if (!currentUser || !isStaff(currentUser) || !['new', 'assigned'].includes(tk.status)) return false; const d = tk.plan?.date || (isMAJob(tk) ? openedAt(tk).toLocaleDateString('sv') : ''); return !!d && d <= new Date().toLocaleDateString('sv'); };   // งาน MA ที่ยังไม่มีวันนัด นับวันที่เปิดงานเป็นวันทำ (เหมือนข้อความ "ต้องไปวันที่")
/* งานของฉันที่ถึงวันทำ (วันนี้หรือเลยมา) แต่ยังไม่กดเริ่ม — ใช้แสดงจุดแดงที่ปุ่มปฏิทินด้านบน (ทีมงานเห็นเฉพาะงานที่ตัวเองมองเห็น) */
/* งาน MA ที่ต้องทำวันนี้ (หรือเลยกำหนด) / กำลังทำ: ขึ้นบนสุด · ขอบส้ม (ma-hot) · กดเริ่มแล้วส้มอ่อนทั้งการ์ด (ma-go) */
const maGo = tk => isMAJob(tk) && tk.status === 'in_progress';
const maHot = tk => isMAJob(tk) && (tk.status === 'in_progress' || dueNotStarted(tk));
/* งานวันนี้ที่ยังไม่กดรับ/เริ่ม: การ์ดสีขาวขอบส้ม + จุดแดงขวาบน (.due-now) */
const maCls = tk => (dueNotStarted(tk) ? ' due-now' : '') + (maGo(tk) ? ' ma-hot ma-go' : maHot(tk) ? ' ma-hot' : '');
/* งานที่ยังไม่เสร็จและมีวันนัด: วันที่ไปทำใกล้สุด (รวมเลยกำหนด) ขึ้นก่อน · ไม่มีวันนัดไว้ท้าย เรียงตามเดิม */
const byNextVisit = cmp => (a, b) => { const ka = isOpen(a) ? planKey(a) : '', kb = isOpen(b) ? planKey(b) : ''; return ka && kb ? (ka < kb ? -1 : ka > kb ? 1 : 0) || cmp(a, b) : ka ? -1 : kb ? 1 : cmp(a, b); };
const hotFirst = cmp => (a, b) => Number(maHot(b)) - Number(maHot(a)) || cmp(a, b);
const dueToday = tk => dueNotStarted(tk) && (isManager(currentUser) || techsOf(tk).includes(currentUser.id));
const isUnread = tk => !!currentUser && (myNotifs().some(n => !n.read && n.ticketId === tk.id) || (isManager(currentUser) && tk.status === 'new' && !tk.assignee) || dueNotStarted(tk));
function markTicketRead(id) {
  const un = myNotifs().filter(n => !n.read && n.ticketId === id);
  un.forEach(n => { n.read = true; api('/notifications/read', { id: n.id }).catch(() => {}); });
}
function openTicket(id) {
  markTicketRead(id);
  if (sheetStack.at(-1)?.id !== id) { tkTab = 'chat'; cmtVis = 'public'; cmtDraft = ''; clearPending('cmt'); clearPending('wl'); }
  pushSheet({ t: 'ticket', id });
}
function openPartner(id) { pushSheet({ t: 'partner', id }); if (canManagePartners(currentUser) && customers[id]?.contract === 'ma') loadMaSchedules().then(() => sheetStack.at(-1)?.id === id && renderSheet()); }
function backSheet() { stopVoice(); sheetStack.pop(); if (sheetStack.length) renderSheet(); else hideSheet(); syncHistory(); }
function closeSheet() { stopVoice(); sheetStack = []; hideSheet(); syncHistory(); }
function hideSheet() { $('sheet').classList.remove('open'); $('sheet').setAttribute('aria-hidden', 'true'); $('sheetBg').classList.remove('on'); }

function renderSheet() {
  const v = sheetStack.at(-1); if (!v) return;
  const body = $('sheet').querySelector('.sheet-body');
  const keep = body && body.dataset.key === v.t + v.id ? body.scrollTop : 0;
  /* วาดแผ่นใหม่ (ข้อความใหม่/ส่งข้อความ/ซิงก์) ต้องไม่ทำให้ช่องพิมพ์แชทหลุดโฟกัสหรือเคอร์เซอร์เด้งไปต้นข้อความ */
  const ta = document.activeElement as HTMLTextAreaElement | null, typingBack = ta?.id === 'newCmt' ? [ta.selectionStart, ta.selectionEnd] : null;
  const [title, inner] = ({ partner: partnerSheet, tech: techSheet, project: projectSheet, branch: branchSheet }[v.t] || ticketSheet)(v.id);
  $('sheet').dataset.t = v.t;   // โปรเจกต์ใช้แผงกว้าง (CSS)
  const lt = v.t === 'ticket' && isStaff(currentUser) && tickets.find(x => x.id === v.id)?.line;
  $('sheet').dataset.line = lt ? '1' : '';   // งาน LINE บนคอม: แผงกว้าง 90% · รายละเอียดซ้าย แชทขวา
  $('sheet').innerHTML = `<div class="sheet-bar"><button class="ibtn" onclick="backSheet()" aria-label="กลับ">${ic('back', 22, 2)}</button><h2>${esc(title)}</h2>
    ${ibtn('fold', 'ย่อ / ขยายทั้งหมด', "toggleAllFolds('sheetInner')")}</div>
    <div class="sheet-body" data-key="${v.t + v.id}"><div class="sheet-inner" id="sheetInner">${inner}</div></div>`;
  $('sheet').querySelector('.sheet-body').scrollTop = keep;
  const thread = $('sheet').querySelector('.thread'); if (thread) thread.scrollTop = thread.scrollHeight;   // ข้อความล่าสุดอยู่ล่างกล่องแชท
  const nb = typingBack && ($('newCmt') as HTMLTextAreaElement | null);
  if (nb) { nb.focus({ preventScroll: true }); nb.setSelectionRange(typingBack[0], typingBack[1]); }
}

/* ---------- รายละเอียดงาน (แต่ละส่วนย่อ/ขยายได้) ---------- */
function siteBox(tk, withActions) {
  const s = siteOf(tk); if (!s) return '';
  return `<div class="sitebox"><i>${ic('building', 20)}</i><div><b>${esc(s.name)}${tk.location ? ` · ${esc(tk.location)}` : ''}</b><small>${esc(s.address)}</small>
    ${s.contact ? `<small>ผู้ติดต่อ: ${esc(s.contact)}${s.phone ? ` · <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>` : ''}</small>` : ''}</div>
    ${withActions ? `<a class="btn sm" href="${esc(siteMap(s))}" target="_blank" rel="noopener">${ic('pin', 15, 2)}แผนที่</a>` : ''}</div>`;
}
function reportCard(tk) {
  const u = currentUser, r = tk.report; if (!r || !canSeeReport(u, tk)) return '';
  const s = signState(tk), cust = u.role === 'customer';
  // ปุ่มส่งอีเมลยืนยัน: ใหญ่ สีแดง เต็มความกว้าง ไว้บนสุดของการ์ด จนกว่าจะส่ง (กันลืม)
  const mailBtn = !isStaff(u) ? '' : !mailRequired(tk) && !r.mailedAt ? (!isMAJob(tk) ? '' : `<button class="btn block" onclick="sendConfirmMail('${tk.id}')">${ic('send', 16, 2)}ส่งอีเมลถึงลูกค้า (ไม่บังคับ)</button>`) : mailGateOn && r.mailedAt
    ? `<button class="btn block" onclick="sendConfirmMail('${tk.id}')">${ic('check', 16, 2)}ส่งอีเมลยืนยันแล้ว · ส่งอีกครั้ง</button>`
    : `<button class="btn big alert block" onclick="sendConfirmMail('${tk.id}')">${ic('send', 20, 2)}ส่งอีเมลยืนยันถึงลูกค้า${mailGateOn ? ' — ยังไม่ได้ส่ง' : ''}</button>`;
  const buttons = [];
  if (canSignOff(u, tk)) buttons.push(`<button class="btn primary" onclick="openSignOff('${tk.id}')">${ic('pen', 16, 2)}${cust ? 'ตรวจสอบและเซ็นรับงาน' : 'ให้ลูกค้าเซ็นบนเครื่องนี้'}</button>`);
  buttons.push(`<button class="btn" onclick="openReport('${tk.id}')">${ic('doc', 16, 2)}ดูใบรายงาน</button>`);
  if (canRejectWork(u, tk)) buttons.push(`<button class="btn ghost-red" onclick="openReject('${tk.id}')">${ic('undo', 16, 2)}ยังไม่เรียบร้อย</button>`);
  return fold('d-report', `ใบรายงาน <span class="mono muted">${r.no}</span>`, `<div class="card ${s === 'waiting' && cust ? 'attn' : ''}">
    ${mailBtn}
    <div class="badges">${signBadge(tk)}</div>
    ${gallery(r.photos)}
    <p class="rsum" data-notr>${esc(r.summary)}</p>
    ${r.devices?.length ? `<div class="rd-done">${r.devices.map(d => `<div class="rd-di"><i aria-hidden="true">${ic(ASSET_ICON[d.type] || 'box', 16, 1.8)}</i><div><b data-notr>${esc(devName(d))}</b><small>${(d.acts || []).map(actLabel).join(' · ') || '-'}</small></div></div>`).join('')}</div>` : ''}
    <div class="rmeta"><span>${ic('user', 13, 2)}${esc(nameOf(r.by))}</span><span>${ic('clock', 13, 2)}${hrs(r.hours)}</span>${r.parts ? `<span>${ic('tool', 13, 2)}${esc(r.parts)}</span>` : ''}</div>
    ${r.signoff ? `<div class="signed"><img src="${r.signoff.sig}" alt="ลายเซ็น"><div><b>${esc(r.signoff.name)}</b><small>${esc(r.signoff.position || '')}${r.signoff.position ? ' · ' : ''}${fmt(r.signoff.at)} · ${r.signoff.via === 'onsite' ? 'เซ็นหน้างาน' : 'เซ็นผ่านแอป'}</small></div></div>` : ''}
    ${s === 'nosign' ? `<div class="locked">${ic('alert', 18)}<div>ปิดงานโดยไม่มีลายเซ็น: ${esc(r.closedNoSign || '-')}</div></div>` : ''}
    <div class="row">${buttons.join('')}</div></div>`, { open: true });
}
function ratingCard(tk) {
  const u = currentUser;
  if (tk.rating) return `<div class="card rating-card">${starsHtml(tk.rating.score, 20)}<div><b>${RATE_LABEL[tk.rating.score]}</b>${tk.rating.comment ? `<small>“${esc(tk.rating.comment)}”</small>` : ''}</div></div>`;
  if (canRate(u, tk)) return `<button class="mcard nudge" onclick="openRating('${tk.id}')"><i>${ic('star', 22, 1.8)}</i><div><b>บริการครั้งนี้เป็นอย่างไร?</b><small>แตะเพื่อให้คะแนน — ใช้เวลา 5 วินาที</small></div>${ic('right', 18, 2)}</button>`;
  return '';
}
function composerHtml(tk) {
  const u = currentUser, cust = u.role === 'customer';
  return `<div class="composer ${cust ? 'public' : cmtVis}">
    ${isStaff(u) ? `<div class="seg" role="tablist"><button role="tab" aria-selected="${cmtVis === 'public'}" class="${cmtVis === 'public' ? 'on' : ''}" onclick="setCmtVis('public')">${ic('chat', 14, 2)}ตอบลูกค้า</button><button role="tab" aria-selected="${cmtVis === 'internal'}" class="${cmtVis === 'internal' ? 'on' : ''}" onclick="setCmtVis('internal')">${ic('lock', 14, 2)}บันทึกภายใน</button></div>
    <div class="vis-hint">${cmtVis === 'public' ? (tk.line ? 'ส่งเข้า LINE ของลูกค้า · งานเป็น "กำลังทำ" อัตโนมัติ' : 'ลูกค้าจะเห็นข้อความนี้') : 'เห็นเฉพาะทีมงาน — ลูกค้าไม่เห็น'}</div>
    ${tk.line?.pending ? `<div class="vis-hint" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>${tk.line.pending} ข้อความรอส่งถึงลูกค้า — จะส่งฟรีเมื่อลูกค้าพิมพ์มาอีกครั้ง</span><button class="btn sm" onclick="lineSendNow('${tk.id}')">ส่งทันที (ใช้โควต้า)</button></div>` : ''}
    ${cmtVis === 'public' && tk.line ? `<label class="vis-hint" style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" ${lineSkip ? 'checked' : ''} onchange="lineSkip=this.checked"> ตอบในแอป LINE OA แล้ว — บันทึกในทิกเก็ตอย่างเดียว ไม่ส่งซ้ำ (ไม่ใช้โควต้า)</label>` : ''}` : ''}
    ${voiceBox('newCmt', `rows="2" oninput="cmtDraft=this.value" placeholder="${cust ? 'พิมพ์ข้อความถึงทีมงาน…' : cmtVis === 'public' ? 'พิมพ์ข้อความถึงลูกค้า…' : 'บันทึกสำหรับทีมงาน…'}" aria-label="ข้อความ" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();addComment('${tk.id}')}"`, cmtDraft)}
    ${thumbsBox('cmt')}
    <div class="crow">${voiceBtn('newCmt')}${photoBtn('cmt')}${isStaff(currentUser) ? ocrBtn('newCmt', 'tool-btn ocr') : ''}<span class="sp"></span><button class="btn primary sm" onclick="addComment('${tk.id}')">${ic('send', 16, 2)}ส่ง</button></div></div>`;
}
/* งานที่มาจาก LINE: ใครแจ้ง จากบริษัท/กลุ่มไหน พิมพ์ว่าอะไร ใครตอบ (บอท/ทีม) และแก้อย่างไร */
/* งานจาก LINE: แถบสั้น ๆ ใครแจ้ง + ปุ่มเปิดแชท LINE คุยต่อ · รายละเอียดเพิ่มเติมแสดงเฉพาะที่ไม่ซ้ำกับหัวข้อ */
let lineChatBase = '';
/* LINE ไม่มีลิงก์เข้าห้องแชทด้วยรหัสผู้ใช้ (ห้องแชทใช้รหัสภายในของ LINE) → เปิดหน้าแชทของบัญชี OA แล้วคัดลอกชื่อลูกค้าไว้ให้วางค้นหา */
/* ตัวช่วย "Guru LINE Chat Helper" (ส่วนขยายเบราว์เซอร์) อ่าน #guru_q=ชื่อ แล้วพิมพ์ค้นหาในหน้าแชท LINE ให้เอง */
const lineChatUrl = (q = '') => (lineChatBase || 'https://chat.line.biz/') + (q ? `#guru_q=${encodeURIComponent(q)}` : '');
function openLineHelper() { closeModal(); toolsSetup(); }
/* คัดลอกชื่อก่อน แล้วค่อยเปิดแท็บแชท LINE: ถ้าเปิดแท็บก่อน หน้านี้จะเสียโฟกัสและเบราว์เซอร์ไม่ยอมให้คัดลอก */
function copyNow(text) {
  const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* เบราว์เซอร์ไม่รองรับ */ }
  t.remove(); return ok;
}
/* กดเปิดแชท: คัดลอกชื่อก่อน (ต้องทำก่อนเปิดแท็บใหม่ ไม่งั้นหน้านี้เสียโฟกัสและคัดลอกไม่ได้) → เปิดหน้าแชท LINE ทันที
   → เด้งแจ้งเตือนของระบบ (มุมจอ เห็นได้แม้อยู่แท็บ LINE) ถ้าเครื่องอนุญาตแจ้งเตือน · ไม่อนุญาต = แถบแจ้งในหน้านี้ */
function openLineChat(ev, name, url, tid = '') {
  ev?.preventDefault();
  const ok = name ? copyNow(name) : false;
  if (name && !ok) navigator.clipboard?.writeText(name).catch(() => {});
  window.open(url, '_blank', 'noopener');
  // ช่างกดเปิดแชทจากงานที่ยังไม่มีคนรับ = รับงานนี้ทันที (เป็น "กำลังทำ")
  const tk = tid ? tickets.find(x => x.id === tid) : null;
  if (tk && currentUser.role === 'technician' && lineUnclaimed(tk)) api(`/line-tickets/${tid}/claim`, {}).then(() => { toast(`รับงาน ${tid} แล้ว · กำลังทำ`); return loadState().then(() => { renderAll(); if (sheetStack.at(-1)?.id === tid) renderSheet(); }); }).catch(() => {});
  if (!name) return false;
  const title = ok ? `คัดลอกชื่อ "${name}" แล้ว` : `ชื่อลูกค้า: ${name}`, body = ok ? 'คลิกช่องค้นหาในหน้าแชท LINE แล้วกด Ctrl+V' : 'พิมพ์ชื่อนี้ในช่องค้นหาของหน้าแชท LINE';
  let shown = false;
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const plain = () => { new Notification(title, { body, tag: 'guru-line-copy', silent: true }); };
      navigator.serviceWorker?.getRegistration().then(r => { if (r) r.showNotification(title, { body, tag: 'guru-line-copy', silent: true }); else plain(); }).catch(plain);
      shown = true;
    }
  } catch { /* เบราว์เซอร์ไม่รองรับ */ }
  toast(`${title} — ${body}`, shown ? 5000 : 10000);
  return false;
}
function lineCard(tk) {
  const l = tk.line; if (!l || !isStaff(currentUser)) return '';
  const who = l.name || 'ลูกค้า LINE', same = v => !v || String(v).trim() === String(tk.subject).trim();
  const claim = lineCanJoin(currentUser, tk) ? `<button class="btn primary block" onclick="claimLine('${tk.id}')">${ic('check', 18, 2)}${lineUnclaimed(tk) ? 'รับงานนี้' : 'ร่วมทำงานนี้'}</button>` : '';
  const extra = l.solution ? [[l.byBot ? 'บอทแก้ให้แล้ว' : 'วิธีแก้', l.solution]] : [];   // ข้อความลูกค้าอยู่ในแชทแล้ว ไม่แสดงซ้ำ
  return claim + `<div class="card lc2">
    <div class="lc2-top"><span class="lc2-av">${esc([...who.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•')}</span>
      <div class="lc2-who"><b data-notr>${esc(who)}</b><small>แจ้งทาง LINE${l.group ? ` · กลุ่ม <span data-notr>${esc(l.group)}</span>` : ''}${l.byBot ? ' · <em>บอทแก้ให้</em>' : ''}</small></div>
      <a class="btn primary sm lc2-chat" href="${esc(l.chat || lineChatUrl())}" target="_blank" rel="noopener" onclick="return openLineChat(event, ${esc(JSON.stringify(l.name || l.group || ''))}, this.href, '${tk.id}')">${ic('chat', 16, 2)}เปิดแชท LINE</a>
      ${l.chat ? '' : `<button class="ibtn" onclick="openLineChatLink('${tk.id}')" title="ผูกห้องแชท LINE (ครั้งต่อไปกดแล้วเข้าห้องเลย)" aria-label="ผูกห้องแชท LINE">${ic('link', 18, 2)}</button>`}
      ${isManager(currentUser) ? `<button class="ibtn" onclick="openLineCustomer('${tk.id}')" title="เปลี่ยนบริษัทลูกค้า" aria-label="เปลี่ยนบริษัทลูกค้า">${ic('building', 18, 2)}</button>` : ''}</div>
    ${aiBox(l.analysis)}
    ${extra.map(([h, v]) => `<div class="lc2-x"><small>${h}</small><p data-notr>${esc(v)}</p></div>`).join('')}
  </div>`;
}
/* หัวงาน LINE (ทีมงาน): การ์ดเดียวจบ — สถานะ · หัวข้อ · บริษัท/คนรับ · สรุปปัญหา + ควรทำอะไร · คนแจ้ง + ปุ่มแชท · ปุ่มรับงาน/ปุ่มทำงาน
   ตัดกล่อง "เปลี่ยนสถานะได้เฉพาะ…" และหมวด "อื่น ๆ" ออก (ไม่ช่วยตัดสินใจ) */
/* งาน LINE มี 3 ขั้นพอ: ลูกค้าส่งงานมา → รับงาน → เสร็จ (สถานะย่อยในระบบยุบรวมตามนี้) */
const LINE_STEP = { new: 0, assigned: 1, in_progress: 1, resolved: 2, closed: 2 };
const lineStep = (i: number) => (lang === 'en' ? ['Received', 'Accepted', 'Done'] : ['ลูกค้าส่งงานมา', 'รับงาน', 'เสร็จ'])[i];
/* เวลาทำงาน = ตั้งแต่กดรับงานจนกดเสร็จ (นับตามนาฬิกา ไม่ใช่ชั่วโมงใน Work log) */
const spanText = (ms: number, en = false) => {
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
  if (m < 1) return en ? 'under 1 min' : 'ไม่ถึง 1 นาที';
  return [d && `${d} ${en ? 'd' : 'วัน'}`, h && `${h} ${en ? 'h' : 'ชม.'}`, !d && mm && `${mm} ${en ? 'min' : 'นาที'}`].filter(Boolean).join(' ');
};
console.assert(spanText(30e3, true) === 'under 1 min' && spanText(80 * 60e3, true) === '1 h 20 min' && spanText(26 * 60 * 60e3, true) === '1 d 2 h', 'spanText');
/* แท็บประวัติของงาน LINE: ลำดับการทำงาน บนลงล่าง ลูกค้าส่งงานมา → รับงาน → เสร็จ (พักงาน/เปิดใหม่แทรกตามจริง) + เวลาทำงานรวม */
function lineHistory(tk) {
  const over = /^(resolved|closed)$/.test(tk.status), opened = openedAt(tk), en = lang === 'en';
  const got = tk.history.find(h => /^(assigned|in_progress|resolved|closed)$/.test(h.to));
  const end = over ? tk.history.slice().reverse().find(h => /^(resolved|closed)$/.test(h.to)) : null;
  const claimed = over || techsOf(tk).length > 0;
  const rows: { cls: string; label: string; at?: any; by?: string; note?: string }[] = [{ cls: 's0', label: lineStep(0), at: opened }];
  let last = 's0';
  for (const h of tk.history) {
    if (h.to === 'new') continue;
    const reopen = /^(resolved|closed)$/.test(h.from || '') && !/^(resolved|closed)$/.test(h.to), step = h.to in LINE_STEP ? LINE_STEP[h.to] : -1;
    const cls = step < 0 ? 'sx' : `s${step}`;
    if (cls === last && !reopen) continue;   // มอบหมาย → กำลังทำ = "รับงาน" ครั้งเดียว
    rows.push({ cls, label: step < 0 ? STATUS_LABEL[h.to] : lineStep(step), at: h.at, by: nameOf(h.by), note: step < 0 || reopen ? h.reason : '' });
    last = cls;
  }
  if (!claimed) rows.push({ cls: 's1 todo', label: lineStep(1) });
  if (!over) rows.push({ cls: 's2 todo', label: lineStep(2) });
  const from = claimed && got && got !== end ? new Date(got.at) : opened, ms = (end ? +new Date(end.at) : Date.now()) - +from;   // ปิดโดยไม่เคยกดรับ: นับจากตอนลูกค้าส่ง
  const total = claimed && (!over || end) ? `${en ? (over ? 'Time spent' : 'Working for') : (over ? 'ใช้เวลาทำงาน' : 'ทำมาแล้ว')} <b>${spanText(ms, en)}</b>`
    : `${en ? 'Waiting for' : 'รอมาแล้ว'} <b>${spanText(Date.now() - +opened, en)}</b>`;
  return `<div class="lk-time${over ? ' over' : ''}" data-notr>${ic('clock', 14, 2)}<span>${total}</span></div>
    <ol class="lk-seq">${rows.map(r => `<li class="${r.cls}"><i></i><b>${r.label}</b><small>${r.at ? `<span data-notr>${fmt(r.at)}</span>${r.by ? ` · ${esc(r.by)}` : ''}` : ''}</small>${r.note ? `<p data-notr>${esc(r.note)}</p>` : ''}</li>`).join('')}</ol>`;
}
function lineSummary(tk, u, acts0) {
  const acts = acts0.filter(x => x.icon !== 'devices');   // งาน LINE: ไม่ต้องมีปุ่มเพิ่มอุปกรณ์ (ทำจากหน้าบริษัทได้)
  const l = tk.line, a = l.analysis || {}, who = l.name || 'ลูกค้า LINE', sameAsTitle = v => !v || String(v).trim() === String(tk.subject).trim();
  const unk = tk.customer === 'C-LINE-UNKNOWN', cname = unk ? '<em class="lk-warn">ยังไม่ระบุบริษัท</em>' : esc(custName(tk.customer));
  const cust = canLineCust(u, tk) ? `<button type="button" class="lk-cust" onclick="openLineCustomer('${tk.id}')" title="แก้บริษัทลูกค้า">${cname}${ic('pen', 13, 2)}</button>`
    : !unk && canSeeCompany(u, tk.customer) ? `<a class="lnk" onclick="openPartner('${tk.customer}')">${cname}</a>` : cname;
  const owner = techsOf(tk).length ? techsOf(tk).map(x => esc(shortOf(x))).join(', ') : '<em class="lk-warn">ยังไม่มีคนรับ</em>';
  const chips = [a.mode && `${ic(a.mode === 'remote' ? 'globe' : 'pin', 13, 2)}${a.mode === 'remote' ? 'รีโมทได้' : 'ต้องไปหน้างาน'}`,
    a.device && `${ic('devices', 13, 2)}<span data-notr>${esc(a.device)}</span>`, tk.plan && `${ic('clock', 13, 2)}${thDate(tk.plan.date)} ${tk.plan.from}`, jobFee(tk) && `${num(jobFee(tk))} บาท`].filter(Boolean);
  const claimL = lineUnclaimed(tk) ? 'รับงานนี้' : 'ร่วมทำงานนี้';
  const claim = lineCanJoin(u, tk) ? `<button class="lk-claim-ic" onclick="claimLine('${tk.id}')" title="${claimL}" aria-label="${claimL}">${ic('check', 20, 2.6)}</button>` : '';   // ปุ่มรับงาน: เครื่องหมายถูกเล็ก ๆ มุมขวาบน
  const btns = acts.length ? `<div class="row sq">${acts.map(x => `<button class="btn sqb ${x.primary ? 'primary' : ''} ${x.danger ? 'ghost-red' : ''}" onclick="${x.fn}" title="${esc(x.label)}" aria-label="${esc(x.label)}">${ic(x.icon, 22, 1.8)}<span>${esc(x.short || x.label)}</span></button>`).join('')}</div>` : '';
  /* เอไอสรุป: แสดงในหัวงาน (มือถือ/จอแคบ) · บนคอมลอยอยู่มุมขวาบนของกล่องแชท (CSS เลือกว่าจะโชว์ที่ไหน) */
  const ai = `${a.summary && !sameAsTitle(a.summary) || a.next ? `<div class="lk-bot"><span class="lk-bot-ic" title="เอไอสรุป · แตะเพื่อย่อ/ขยาย" aria-label="เอไอสรุป" onclick="this.closest('.lk-ai-float')?.classList.toggle('min')">${ic('bot', 15, 2)}</span><div class="lk-bot-b">${a.summary && !sameAsTitle(a.summary) ? `<div class="lk-say" data-notr onclick="this.classList.toggle('open')" title="แตะเพื่ออ่านทั้งหมด">${esc(a.summary)}</div>` : ''}${a.next ? `<div class="lk-todo">${ic('right', 13, 2.4)}<b>ควรทำ</b><span data-notr>${esc(a.next)}</span></div>` : ''}</div></div>` : ''}`;
  const head = `<div class="card lk">
    <div class="lk-top"><span class="pill p-${tk.status}">${tk.status in LINE_STEP ? lineStep(LINE_STEP[tk.status]) : STATUS_LABEL[tk.status]}</span>${['urgent', 'high'].includes(tk.priority) || ['urgent', 'high'].includes(a.priority) ? `<span class="prio prio-${['urgent', 'high'].includes(tk.priority) ? tk.priority : a.priority}">${PRIORITY_LABEL[['urgent', 'high'].includes(tk.priority) ? tk.priority : a.priority]}</span>` : ''}<span class="sp"></span><small class="lk-ago">${esc(ago(new Date(openedAt(tk))))}</small>${claim}</div>
    <h3 class="tk-title" data-notr>${esc(tk.subject)}</h3>
    <div class="lk-meta"><span class="lk-mr lk-mr1">${ic('building', 14, 2)}${cust}</span><span class="lk-mr">${ic('user', 14, 2)}${isManager(u) && canAssign(u, tk) ? `<button type="button" class="lk-cust" onclick="openOwnerPick('${tk.id}')" title="รับเอง หรือ ส่งให้คนอื่น">${owner}${ic('pen', 13, 2)}</button>` : owner}</span>${chips.map(c => `<span class="lk-chip">${c}</span>`).join('')}</div>
    ${ai}
  </div>`;
  const manage = claim && !isManager(u) || !btns ? '' : `<div class="lk-sec">จัดการงาน</div>${btns}`;   // หัวหน้าทีม/แอดมิน: ปุ่มรับงาน + ปุ่มจัดการ (มอบหมายให้คนอื่น) คู่กัน
  const foot = `<div class="card lk lk-foot">
    ${l.solution ? `<div class="lc2-x"><small>${l.byBot ? 'บอทแก้ให้แล้ว' : 'วิธีแก้'}</small><p data-notr>${esc(l.solution)}</p></div>` : ''}
    ${resolutionBox(tk, u)}${manage}</div>`;
  /* หัวกล่องแชท: ลูกค้าคนไหน (กลุ่ม/ส่วนตัว) + เปิดในหน้าแชท LINE OA ได้ถ้าต้องการ */
  const whoRow = `<div class="lk-who"><span class="lc2-av">${esc([...who.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•')}</span>
      <div class="lc2-who"><b data-notr>${esc(who)}</b><small>${l.group ? `กลุ่ม <span data-notr>${esc(l.group)}</span>` : 'แชทส่วนตัว'}</small></div>
      ${l.chat ? '' : `<button class="ibtn sm" onclick="openLineChatLink('${tk.id}')" title="ผูกห้องแชท LINE" aria-label="ผูกห้องแชท LINE">${ic('link', 16, 2)}</button>`}
      <a class="btn sm lc2-chat" href="${esc(l.chat || lineChatUrl())}" target="_blank" rel="noopener" onclick="return openLineChat(event, ${esc(JSON.stringify(l.name || l.group || ''))}, this.href, '${tk.id}')" title="เปิดในหน้าแชท LINE OA">${ic('chat', 16, 2)}เปิดใน LINE</a></div>`;
  return { head, whoRow, foot, ai };
}
/* แอดมิน/หัวหน้าทีม กดที่ "ผู้รับงาน" ในหัวงาน LINE: เลือกรับเอง หรือส่งให้คนอื่น */
function openOwnerPick(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser; if (!tk) return;
  if (!lineCanJoin(u, tk)) return openAssign(id);
  openModal(`<div class="mh"><h3>ใครรับงานนี้ · ${tk.id}</h3>${xbtn()}</div>
    <div class="own-pick"><button class="btn primary big" onclick="closeModal();claimLine('${id}')">${ic('check', 20, 2.4)}${lineUnclaimed(tk) ? 'รับเอง' : 'ร่วมทำงานนี้ด้วย'}</button>
    <button class="btn big" onclick="closeModal();openAssign('${id}')">${ic('user', 20, 2)}ส่งให้คนอื่น</button></div>`);
}
/* ปุ่มตอบด่วน (งาน LINE): กดแล้วส่งข้อความเข้า LINE ของลูกค้าทันที */
const LINE_QUICK = [
  ['ขอรีโมท', 'รบกวนขอรีโมท RustDesk ครับ'],
  ['รับเรื่องแล้ว', 'รับเรื่องแล้วครับ กำลังตรวจสอบให้ครับ'],
  ['ขอรูปหน้าจอ', 'รบกวนถ่ายรูปหน้าจอที่มีปัญหาส่งมาให้หน่อยครับ'],
  ['แก้ไขแล้ว', 'แก้ไขเรียบร้อยแล้วครับ รบกวนลองใช้งานอีกครั้งนะครับ'],
];
const lineQuickBar = (tk, u) => canComment(u, 'public') && tk.status !== 'closed'
  ? `<div class="lk-quick" role="group" aria-label="ตอบด่วน">${isStaff(u) ? `<button type="button" class="lkq lkq-ai" onclick="lineDraft('${tk.id}', this)">${ic('info', 14, 2)}เอไอร่างคำตอบ</button><button type="button" class="lkq" onclick="lineDraftClear()">ล้างข้อความ</button>` : ''}${LINE_QUICK.map(([l, t], i) => `<button type="button" class="lkq" onclick="lineQuick('${tk.id}', ${i})" title="${esc(t)}">${esc(l)}</button>`).join('')}${isManager(u) ? `<button type="button" class="lkq lkq-go" onclick="lineOnsite('${tk.id}')" title="นัดงานบริการ แล้วแจ้งวันเข้าให้ลูกค้า">${ic('car', 17, 2.2)}ลงพื้นที่</button>` : ''}</div>` : '';
/* ลงพื้นที่: เปิดฟอร์มสร้างงานบริการ ใส่ข้อมูลจากทิกเก็ตให้ · สร้างแล้วส่งวันนัดเข้า LINE ของทิกเก็ตเดิม (ติ๊กออกได้) */
function lineOnsite(id: string) {
  const tk = tickets.find(x => x.id === id); if (!tk) return;
  openCreate('service');
  if (tk.customer !== 'C-LINE-UNKNOWN') pickCustId(tk.customer);
  const cat = document.querySelector<HTMLInputElement>(`input[name=cat][value="${tk.category}"]`); if (cat) cat.checked = true;
  $('fSubj').value = tk.subject; $('fSubj').dataset.own = '1'; $('fDesc').value = `จากทิกเก็ต ${tk.id}`;
  $('fErr').insertAdjacentHTML('beforebegin', `<label class="tell-line"><input type="checkbox" id="fTellLine" data-from="${id}" checked> แจ้งลูกค้าทาง LINE ว่าทีมงานจะเข้าไปตามวันนัด</label>`);
}
const onsiteMsg = (date: string, from: string, to: string) => `ทีมงานจะเข้าไป${new Date(date + 'T12:00').toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} เวลา ${from}–${to} น. ครับ`;
let quickBusy = false;
/* เอไอร่างคำตอบลงช่องพิมพ์ — ยังไม่ส่ง: ทีมงานแก้/ลบ แล้วกด "ส่ง" เอง */
async function lineDraft(id, btn: HTMLButtonElement) {
  if (btn.disabled) return;
  btn.disabled = true; toast('เอไอกำลังร่างคำตอบ…');
  try {
    const d = await api(`/line-tickets/${id}/draft`, {});
    if (sheetStack.at(-1)?.id !== id) return;   // เปลี่ยนไปงานอื่นระหว่างรอ: ไม่ใส่ข้อความผิดงาน
    if (cmtVis !== 'public') setCmtVis('public');
    const box = $('newCmt') as HTMLTextAreaElement; if (!box) return;
    box.value = cmtDraft = box.value.trim() ? `${box.value.trim()}\n${d.text}` : d.text;
    box.focus(); toast('ร่างแล้ว — ตรวจ/แก้ก่อนกดส่ง');
  } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}
function lineDraftClear() { const box = $('newCmt') as HTMLTextAreaElement; cmtDraft = ''; if (box) { box.value = ''; box.focus(); } }
async function lineQuick(id, i) {
  const q = LINE_QUICK[i]; if (!q || quickBusy) return;
  quickBusy = true;
  try { await sendChat(id, q[1], 'public', []); } finally { quickBusy = false; }
}
let lineSkip = false;   // ช่างตอบในแอป LINE OA เองแล้ว (ไม่นับโควต้า) — บันทึกในทิกเก็ตอย่างเดียว ไม่ส่งซ้ำ
async function lineSendNow(id: string) {
  try { const d = await api(`/line-tickets/${id}/send-pending`, {}); toast(d.line === 'failed' ? 'ส่งเข้า LINE ไม่สำเร็จ (โควต้าข้อความของ LINE OA อาจเต็ม) — ข้อความยังรอส่งอยู่' : 'ส่งเข้า LINE ของลูกค้าแล้ว', d.line === 'failed' ? 8000 : undefined); await loadState(); renderAll(); }
  catch (e) { toast(e.message); }
}
const lineSentMsg = d => ({ queued: 'บันทึกแล้ว · รอส่งถึงลูกค้า — ส่งฟรีเมื่อลูกค้าพิมพ์มาอีกครั้ง หรือกด "ส่งทันที" (ใช้โควต้า)', recorded: 'บันทึกในทิกเก็ตแล้ว (ตอบทางแอป LINE OA — ไม่ส่งซ้ำ)', sent: 'ส่งเข้า LINE ของลูกค้าแล้ว', failed: 'บันทึกแล้ว แต่ส่งเข้า LINE ไม่สำเร็จ — ตอบในแชท LINE แทน', not_configured: 'บันทึกในทิกเก็ตแล้ว · ยังส่งเข้า LINE ไม่ได้ (ยังไม่ได้ตั้งค่า LINE_CHANNEL_TOKEN) — ตอบในแชท LINE แทน' }[d.line]);
/* ผลวิเคราะห์ของเอไอ (ทีมงานเห็นเท่านั้น): สรุปปัญหา · อุปกรณ์ ความเร่งด่วน รีโมท/หน้างาน · สิ่งที่ช่างควรทำ */
function aiBox(a) {
  if (!a || !a.summary) return '';
  const chips = [a.device && `${ic('devices', 13, 2)}<span data-notr>${esc(a.device)}</span>`, a.priority && `${ic('alert', 13, 2)}${PRIORITY_LABEL[a.priority] || a.priority}`,
    a.mode && `${ic(a.mode === 'remote' ? 'globe' : 'pin', 13, 2)}${a.mode === 'remote' ? 'รีโมทได้' : 'ต้องไปหน้างาน'}`].filter(Boolean);
  return `<div class="lc2-ai"><div class="lc2-aih">${ic('info', 14, 2)}เอไอวิเคราะห์${a.state === 'resolved' ? ' · <em>จบงานแล้ว</em>' : ''}</div>
    <p data-notr>${esc(a.summary)}</p>${chips.length ? `<div class="lc2-chips">${chips.map(c => `<span>${c}</span>`).join('')}</div>` : ''}
    ${a.next ? `<div class="lc2-next"><b>ช่างควรทำ</b> <span data-notr>${esc(a.next)}</span></div>` : ''}</div>`;
}
function openLineChatLink(id) {
  const tk = tickets.find(x => x.id === id); if (!tk?.line) return;
  openModal(`<div class="mh"><h3>ผูกห้องแชท LINE</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">เปิดห้องแชทของ <b data-notr>${esc(tk.line.group || tk.line.name || 'ลูกค้า')}</b> ในหน้าแชท LINE แล้วคัดลอกที่อยู่เว็บด้านบนมาวาง</p>
    <label class="fl">ลิงก์ห้องแชท<input id="lclUrl" placeholder="https://chat.line.biz/U…/chat/U…" autocomplete="off"></label>
    <div class="err" id="lclErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveLineChatLink('${id}')">${ic('check', 16, 2)}บันทึก</button></div>`);
  focusLater('lclUrl');
}
async function saveLineChatLink(id) {
  const tk = tickets.find(x => x.id === id), url = $('lclUrl').value.trim();
  if (!/^https:\/\/chat\.line\.biz\/U[0-9a-f]{32}\/chat\/[A-Za-z0-9]+/.test(url)) { $('lclErr').textContent = 'ลิงก์ต้องเป็นห้องแชท เช่น https://chat.line.biz/U…/chat/U…'; return; }
  const d = await call('/line-chat-link', { lineId: tk.line.gid || tk.line.uid, url }, 'lclErr');
  if (!d) return; closeModal(); toast('ผูกห้องแชทแล้ว — ครั้งต่อไปกดแล้วเข้าห้องเลย'); if (sheetStack.at(-1)?.id === id) renderSheet(); renderAll();
}
/* แก้บริษัทของงาน LINE: หัวหน้าทีม/ผู้ดูแล หรือช่าง (งานที่ยังเปิด หรือเป็นงานของตัวเอง) — server ตรวจซ้ำ */
const canLineCust = (u, tk) => !!tk?.line && (isManager(u) || (u.role === 'technician' && (isOpen(tk) || techsOf(tk).includes(u.id))));
/* ช่องบริษัทของงาน LINE: พิมพ์ค้นหาได้ (ชื่อไทย/อังกฤษ ไม่ต้องพิมพ์ บริษัท/จำกัด) แล้วเลือกจากรายการ — lcuSel เก็บรหัสบริษัท */
const lcuLabel = c => `${c.name}${c.engName ? ` (${c.engName})` : ''}`;
let lcuHi = 0;
const lcuMatches = q => { const n = custNorm(q), all = Object.values<any>(customers).sort((a, b) => String(a.name).localeCompare(String(b.name), 'th'));
  if (!n) return all; const key = c => custNorm(c.name) + '|' + custNorm(c.engName || '');
  return all.filter(c => key(c).includes(n)).sort((a, b) => Number(custNorm(b.name).startsWith(n) || custNorm(b.engName || '').startsWith(n)) - Number(custNorm(a.name).startsWith(n) || custNorm(a.engName || '').startsWith(n))); };
function lcuSuggest(el, all = false) {
  if (!all) $('lcuSel').value = '';
  const m = lcuMatches(all ? '' : el.value).slice(0, 60), list = $('lcuList'), sel = $('lcuSel').value;
  lcuHi = Math.max(0, m.findIndex(c => c.id === sel));
  list.innerHTML = m.length ? m.map((c, i) => `<li role="option" data-id="${c.id}" class="${i === lcuHi ? 'on' : ''}" onmousedown="event.preventDefault();lcuPick('${c.id}')">${esc(lcuLabel(c))}</li>`).join('') : '<li class="none">ไม่พบบริษัทที่ตรงกัน</li>';
  list.hidden = false; el.setAttribute('aria-expanded', 'true');
  list.querySelector('li.on')?.scrollIntoView({ block: 'nearest' });
}
function lcuPick(id) { const c = customers[id]; if (!c) return; $('lcuSel').value = id; $('lcuQ').value = lcuLabel(c); $('lcuList').hidden = true; $('lcuQ').setAttribute('aria-expanded', 'false'); $('lcuErr').textContent = ''; }
function lcuKey(e) {
  const list = $('lcuList'), items = [...document.querySelectorAll<HTMLElement>('#lcuList li[data-id]')];
  if (e.key === 'Escape') { if (!list.hidden) { e.stopPropagation(); list.hidden = true; } return; }
  if (list.hidden && e.key === 'ArrowDown') { lcuSuggest(e.target); return; }
  if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); lcuHi = (lcuHi + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((x, i) => x.classList.toggle('on', i === lcuHi)); items[lcuHi].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && !list.hidden) { e.preventDefault(); lcuPick(items[lcuHi].dataset.id); }
}
function lcuBlur() {   // พิมพ์จนเหลือบริษัทเดียวแล้วออกจากช่อง = เลือกให้เลย
  setTimeout(() => { const list = document.getElementById('lcuList'), q = document.getElementById('lcuQ') as HTMLInputElement | null; if (!list || !q) return;
    list.hidden = true; if (!(document.getElementById('lcuSel') as HTMLInputElement).value && q.value.trim()) { const m = lcuMatches(q.value); if (m.length === 1) lcuPick(m[0].id); } }, 120);
}
function openLineCustomer(id) {
  const tk = tickets.find(x => x.id === id); if (!tk?.line || !canLineCust(currentUser, tk)) return;
  const cur = customers[tk.customer];
  openModal(`<div class="mh"><h3>เปลี่ยนบริษัทลูกค้า · ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">ผู้แจ้ง <span data-notr>${esc(tk.line.name || 'ลูกค้า LINE')}</span>${tk.line.group ? ` · กลุ่ม <span data-notr>${esc(tk.line.group)}</span>` : ''} · ตอนนี้: <b>${esc(custName(tk.customer))}</b></p>
    <div class="fl">บริษัทที่ถูกต้อง<div class="combo"><input id="lcuQ" autocomplete="off" role="combobox" aria-controls="lcuList" aria-expanded="false" placeholder="พิมพ์ชื่อบริษัท ไทยหรืออังกฤษ (ไม่ต้องพิมพ์คำว่า บริษัท)" value="${esc(cur ? lcuLabel(cur) : '')}" oninput="lcuSuggest(this)" onfocus="this.select();lcuSuggest(this, true)" onkeydown="lcuKey(event)" onblur="lcuBlur()"><input type="hidden" id="lcuSel" value="${cur ? cur.id : ''}"><ul class="combo-list" id="lcuList" role="listbox" hidden></ul></div></div>
    <label class="chk"><input type="checkbox" id="lcuRem" checked> จำ${tk.line.group ? 'กลุ่ม LINE' : 'บัญชี LINE'}นี้กับบริษัทที่เลือก (ครั้งหน้าเปิดงานให้อัตโนมัติ)</label>
    <p class="hint">ถ้าไม่ติ๊ก ระบบจะลืม${tk.line.group ? 'กลุ่ม' : 'บัญชี'}นี้ ข้อความครั้งหน้าจะขึ้นที่ "รอยืนยัน" ให้เลือกบริษัทใหม่</p>
    <div class="err" id="lcuErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveLineCustomer('${tk.id}')">${ic('check', 16, 2)}บันทึก</button></div>`);
}
async function saveLineCustomer(id) {
  if (!$('lcuSel').value) { $('lcuErr').textContent = 'เลือกบริษัทจากรายการ — พิมพ์ชื่อแล้วแตะบริษัทที่ต้องการ'; $('lcuQ').focus(); return; }
  const d = await call(`/line-tickets/${id}/customer`, { customerId: $('lcuSel').value, remember: ($('lcuRem') as any).checked }, 'lcuErr');
  if (!d) return; closeModal(); toast('เปลี่ยนบริษัทแล้ว'); if (sheetStack.at(-1)?.id === id) renderSheet(); renderAll();
}
function ticketSheet(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!tk || !canSeeTicket(u, tk)) return [id, `<div class="card">${empty('ไม่พบงานนี้', 'search')}<p class="hint" style="text-align:center">งานนี้อาจถูกลบ หรือคุณไม่มีสิทธิ์เปิดดู</p></div>`];
  const cat = CATEGORIES[tk.category] || CATEGORIES.other, cust = u.role === 'customer';
  const m = missionOf(tk);
  const all = actionsFor(u, tk), vis = all.filter(a => !a.manage || a.primary);
  const menuAct = all.some(a => a.manage) && isManager(u) ? { label: 'แก้ไข / จัดการงาน', short: 'แก้ไข', fn: `openTicketMenu('${tk.id}')`, primary: false, icon: 'pen' } : null;
  const acts = menuAct ? [...vis.filter(a => a.manage), menuAct, ...vis.filter(a => !a.manage)] : all;
  const seen = [...tk.comments.filter(c => canSeeComment(u, c)), ...heldOf(tk.id)];
  /* งานจาก LINE (ทีมงานดู): ลูกค้าอยู่ซ้าย · ทีมงานอยู่ขวา · ข้อความระบบเป็นบรรทัดเล็กกลางแชท */
  const lineT = !!tk.line && !cust, hm = d => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  /* ขึ้นวันใหม่ = แถบวัน วันที่ คั่นกลางแชท (ในฟองยังเป็นเวลา) ทุกข้อความจึงรู้ทั้งวันและเวลา */
  const dayOf = d => d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  let lastDay = '';
  const msgs = seen.map(c => {
    const day = dayOf(c.at), sep = day !== lastDay ? `<div class="sysnote">${ic('calendar', 12, 2)}<span data-notr>${esc(day)}</span></div>` : '';
    lastDay = day;
    return sep + bubbleOf(c);
  }).join('') || '<div class="hint">ยังไม่มีข้อความ</div>';
  function bubbleOf(c) {
    if (lineT && c.by === 'ubot-line' && c.vis === 'internal') return `<div class="sysnote">${ic('info', 12, 2)}<span data-notr>${esc(c.text)}</span><small>${hm(c.at)}</small></div>`;
    const fromCust = lineT && c.by === 'ubot-line', team = c.by === 'uline-team', ai = c.by === 'ubot-ai';
    const right = lineT ? !fromCust : c.by === u.id;
    const who = ai ? 'เอไอ · LINE' : fromCust ? `${tk.line.name || 'ลูกค้า'} · LINE` : team ? (c.author ? `${c.author} · LINE` : 'ทีมงาน · ตอบใน LINE') : nameOf(c.by);   // ทีมตอบใน LINE OA: ชื่อตามที่เห็นใน LINE
    return `<div class="bubble ${right ? 'me' : ''}${c.sending ? ' sending' : ''} ${fromCust ? 'cust' : ''} ${c.vis === 'internal' ? 'internal' : ''}">
      <div class="meta">${c.vis === 'internal' ? ic('lock', 12, 2.2) : ''}<span data-notr>${esc(who)}</span> · ${hm(c.at)}</div>${gallery(c.photos)}${c.text && !(c.photos?.length && /^\[ส่งรูปภาพ\]$/.test(c.text)) ? `<div class="btxt" data-notr>${esc(c.text)}</div>` : ''}${c.held ? `<button type="button" class="unsend" onclick="cancelSend('${c.id}')">ยกเลิก · กำลังจะส่ง</button>` : ''}${c.vis === 'internal' && c.by === u.id && /^\d+$/.test(String(c.id)) ? `<button type="button" class="unsend" onclick="delOwnNote('${tk.id}','${c.id}')">ลบข้อความนี้</button>` : ''}</div>`;   // รูปจาก LINE ขึ้นแล้ว ไม่ต้องมีคำว่า [ส่งรูปภาพ]
  }
  const convo =`<div class="card"><div class="thread">${msgs}</div>${composerHtml(tk)}</div>`;
  const timeline = `<div class="timeline">${tk.history.slice().reverse().map(h => `<div><b>${h.from ? STATUS_LABEL[h.from] + ' → ' : ''}${STATUS_LABEL[h.to]}</b> <span>โดย ${esc(nameOf(h.by))}</span><br><span class="mono">${fmt(h.at)}</span>${h.reason ? `<div class="reason">${esc(h.reason)}</div>` : ''}</div>`).join('')}</div>`;
  const history = `<div class="card">${tk.line && isStaff(u) ? lineHistory(tk) : timeline}</div>`;
  // ส่วนต่าง ๆ ของงานเป็นแท็บ ไม่เลื่อนหาลงไปยาว ๆ
  const tabsHtml = panes => { const list = panes.filter(Boolean), cur = list.find(p => p.k === tkTab) || list[0];
    return `<div class="tbar tk-tabs">${textTabs(list.map(p => [p.k, p.l, p.n]), cur.k, 'setTkTab')}</div>${cur.body}`; };

  if (cust) {
    const cs = custStatus(tk);
    const status = `<div class="card status-card st-${tk.status}">
      <div class="st-row"><div class="st-ic">${ic(cs.icon, 22, 1.9)}</div><div class="st-t"><b>${esc(cs.t)}</b><small>${esc(cs.d)}</small></div>
      </div>
      <div class="st-meta"><span class="spill">${ic('clock', 14, 2)}${STATUS_LABEL[tk.status]}</span>${tk.assignee ? `<small class="st-who" title="ช่างผู้ดูแลงาน">${esc(nameOf(tk.assignee))}</small>` : ''}</div>
    </div>`;
    const details = (`<div class="card"><h3 class="tk-title">${esc(tk.subject)}</h3>
      <dl class="facts"><dt>สถานที่</dt><dd>${esc(siteLabel(tk))}</dd><dt>แจ้งเมื่อ</dt><dd>${fmt(openedAt(tk))}</dd></dl>
      ${gallery(tk.photos, true)}</div>`);
    return [tk.id, status + reportCard(tk) + ratingCard(tk) + tabsHtml([{ k: 'chat', l: 'แชท', n: seen.length, body: convo }, { k: 'info', l: 'รายละเอียด', n: tk.photos?.length || null, body: details }])];
  }

  const summary = `<div class="card">
    <div class="badges">${typeTag(tk)}<span class="pill p-${tk.status}">${STATUS_LABEL[tk.status]}</span>${['urgent', 'high'].includes(tk.priority) ? `<span class="prio prio-${tk.priority}">${PRIORITY_LABEL[tk.priority]}</span>` : ''}<span class="sp"></span><span class="hint">${cat.label}</span></div>
    <h3 class="tk-title">${esc(tk.subject)}</h3>
    <dl class="facts">
      ${isTj(tk) && tk.branch ? `<dt>สาขา</dt><dd>${esc(branches.find(b => b.id === tk.branch)?.name || '-')}</dd>` : ''}${isTj(tk) && !tk.customer ? '' : `<dt>ลูกค้า</dt><dd>${canSeeCompany(u, tk.customer) ? `<a class="lnk" onclick="openPartner('${tk.customer}')">${esc(custName(tk.customer))}</a>` : esc(custName(tk.customer))}</dd>`}
      <dt>ผู้รับผิดชอบ</dt><dd>${techsOf(tk).length > 1 ? techsOf(tk).map(x => esc(nameOf(x))).join(', ') : tk.assignee ? (isManager(u) && users[tk.assignee]?.role === 'technician' ? `<a class="lnk" onclick="openTech('${tk.assignee}')">${esc(nameOf(tk.assignee))}</a>` : esc(nameOf(tk.assignee))) : '<span class="prio-urgent">ยังไม่มอบหมาย</span>'}</dd>
      ${isStaff(u) && !(tk.line && tk.mode === 'remote') ? `<dt>เบี้ยเลี้ยง</dt><dd>${tk.mode === 'remote' ? 'รีโมท — ไม่มีเบี้ยเลี้ยง On-site' : jobFee(tk) ? `<b>${num(jobFee(tk))} บาท</b>${techsOf(tk).length > 1 ? ' ต่อช่าง 1 คน' : ''}` : isMAJob(tk) ? '<span class="hint">ยังไม่ได้ตั้งค่า On-site ของบริษัทนี้</span>' : '<span class="hint">ไม่มี</span>'}${isManager(u) && !isMAJob(tk) && tk.status !== 'closed' ? ` <a class="lnk" onclick="openFeeEdit('${tk.id}')">${jobFee(tk) ? 'แก้' : 'ระบุ'}</a>` : ''}</dd>` : ''}
      ${tk.jobKind === 'special' ? `<dt>วันที่ทำงาน</dt><dd>${thDate(specialDay(tk))}</dd>` : ''}${tk.jobKind === 'special' || (tk.line && !tk.plan) ? '' : `<dt>วันและเวลา</dt><dd>${tk.plan ? `${thDate(tk.plan.date)} · ${tk.plan.from}–${tk.plan.to}${lang === 'en' ? '' : ' น.'}` : '<span class="prio-urgent">ยังไม่กำหนด</span>'}</dd>`}
    </dl>
    ${isTj(tk) ? resolutionBox(tk, u) : ''}
    ${acts.length ? `<div class="row sq">${acts.map(a => `<button class="btn sqb ${a.primary ? 'primary' : ''} ${a.danger ? 'ghost-red' : ''}" onclick="${a.fn}" title="${esc(a.label)}" aria-label="${esc(a.label)}">${ic(a.icon, 22, 1.8)}<span>${esc(a.short || a.label)}</span></button>`).join('')}</div>`
      : `<div class="locked" style="margin-top:12px">${ic('info', 18)}<div>${whyNoAction(u, tk)}</div></div>`}
  </div>`;
  const where = (`<div class="card">${siteBox(tk, true)}
    <dl class="facts" style="margin-top:12px"><dt>แจ้งเมื่อ</dt><dd>${fmt(openedAt(tk))} โดย ${esc(nameOf(tk.history[0].by))}</dd><dt>ประเภท</dt><dd>${cat.label}</dd><dt>ความสำคัญ</dt><dd>${PRIORITY_LABEL[tk.priority]}</dd></dl>
    ${gallery(tk.photos, true)}</div>`);
  const worklog = canSeeWorklog(u) ? (`<div class="card">
    ${tk.worklogs.map(w => `<div class="cmt"><div class="meta">${esc(nameOf(w.by))} · ${fmt(w.at)}</div>${gallery(w.photos)}${esc(w.text)}</div>`).join('') || '<div class="hint">ยังไม่มีบันทึกการทำงาน</div>'}
    ${canAddWorklog(u, tk) ? `<div class="cbox" style="margin-top:10px"><textarea id="newWl" rows="2" placeholder="ทำอะไรไป ใช้เวลาเท่าไร… (แนบรูปหลักฐานได้)" aria-label="บันทึกการทำงาน"></textarea><button class="btn primary send" onclick="addWorklog('${tk.id}')" aria-label="บันทึก">${ic('plus', 18, 2.4)}</button></div>
    <div class="tools">${photoBtn('wl', 'แนบรูปหลักฐาน')}</div>${thumbsBox('wl')}` : ''}</div>`) : '';
  const mission = m && canSeeMissions(u) ? `<button class="mcard" onclick="closeSheet();goTab('mission')"><i>${ic('pin', 22)}</i><div><b>ภารกิจภาคสนาม ${m.id}</b><small>${MISSION_LABEL[m.status]} — แตะเพื่อดูแผนที่</small></div>${ic('right', 18, 2)}</button>` : '';
  /* ช่างบนมือถือ: ปุ่มขั้นตอนถัดไป (ลงพื้นที่ / ทำเสร็จ / ให้ลูกค้าเซ็น) ค้างติดล่างจอ แตะง่ายด้วยนิ้วโป้ง ไม่ต้องเลื่อนกลับขึ้นไปหา */
  const qb = u.role === 'technician' ? quickFor(u, tk) : null, stick = qb ? `<div class="stick-act"><button class="btn primary block" onclick="${qb.fn}">${ic(qb.icon, 20, 2)}${esc(qb.label)}</button></div>` : '';
  /* งาน LINE (ทีมงาน): หัวงาน → แชทกับลูกค้า (เด่น อยู่บนสุดรองจากหัวงาน + ปุ่มตอบด่วน) → การแก้ไขปัญหา/ปุ่มจัดการ → แท็บรายละเอียด */
  if (tk.line && isStaff(u)) {
    const ls = lineSummary(tk, u, acts);
    const chat = `<div class="card lk-chat">${ls.whoRow}${ls.ai ? `<div class="lk-ai-float">${ls.ai}</div>` : ''}<div class="thread">${msgs}</div>${lineQuickBar(tk, u)}${composerHtml(tk)}</div>`;
    return [tk.id, `<div class="lk-grid"><div class="lk-a">${ls.head}</div><div class="lk-c">${chat}</div><div class="lk-r">` + ls.foot + reportCard(tk) + ratingCard(tk) + mission + tabsHtml([{ k: 'info', l: 'รายละเอียด', n: null, body: where }, canSeeWorklog(u) && { k: 'wl', l: 'Work log', n: tk.worklogs.length, body: worklog }, { k: 'hist', l: 'ประวัติ', n: tk.history.length, body: history }]) + '</div></div>' + stick];
  }
  return [tk.id, summary + lineCard(tk) + reportCard(tk) + ratingCard(tk) + mission + tabsHtml([{ k: 'chat', l: 'แชท', n: seen.length, body: convo }, { k: 'info', l: 'รายละเอียด', n: null, body: where }, canSeeWorklog(u) && { k: 'wl', l: 'Work log', n: tk.worklogs.length, body: worklog }, { k: 'hist', l: 'ประวัติ', n: tk.history.length, body: history }]) + stick];
}
function setTkTab(k) { tkTab = k; renderSheet(); }
function setCmtVis(v) { cmtVis = v; renderSheet(); $('newCmt')?.focus(); }

/* ---------- การเปลี่ยนสถานะ ---------- */
const REASON_FOR = {
  pending: ['พักงาน', 'เหตุผลที่พักงาน (ลูกค้าเห็น)', 'เช่น รออะไหล่ 2-3 วัน / รอลูกค้าสะดวก'],
  reopen: ['เปิดงานอีกครั้ง', 'เหตุผลที่เปิดงานอีกครั้ง', 'เช่น ลูกค้าแจ้งว่าปัญหากลับมาอีก'],
  sendback: ['ส่งกลับไปแก้ไข', 'สิ่งที่ต้องแก้ไขเพิ่ม', 'เช่น ทดสอบไม่ผ่านที่เครื่องลูกค้าอีก 1 เครื่อง'],
  nosign: ['ปิดงานโดยไม่มีลายเซ็นลูกค้า', 'เหตุผล (จะแสดงในใบรายงาน)', 'เช่น ลูกค้ายืนยันทางโทรศัพท์ / ติดต่อลูกค้าไม่ได้เกิน 7 วัน'],
};
/* กล่อง "การแก้ไขปัญหา" ของงาน LINE (กฎ 29 พ.ย. 2026): IT Helpdesk อัปเดตระหว่างทำงานจนจบ · ต้องมีก่อนปิดงาน · ลูกค้าไม่เห็น */
/* วันที่ทำงานของงานพิเศษ = วันของใบรายงาน · ถ้าค่าอ่านไม่ได้ ใช้เวลาปิดงาน แล้วเวลาเปิดงาน แทนที่จะขึ้น Invalid Date */
const specialDay = tk => { for (const x of [tk.report?.at, tk.history.findLast(h => h.to === 'closed')?.at, tk.history[0]?.at]) { const d = new Date(x); if (x && !isNaN(+d)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
const canEditResolution = (u, tk) => tk.status !== 'closed' && (u.role === 'technician' || isManager(u));
function resolutionBox(tk, u) {
  const tj = isTj(tk);   // งานช่าง: กล่อง "รายละเอียดการทำงาน" เขียนระหว่างทำงาน (ใช้เป็นข้อความตั้งต้นตอนปิดงาน)
  if ((!tk.line && !tj) || !isStaff(u)) return '';
  const edit = canEditResolution(u, tk) ? `<button class="btn sm" onclick="openResolution('${tk.id}')">${ic('pen', 14, 2)}${tk.resolution ? 'แก้ไข' : 'บันทึก'}</button>` : '';
  const res = tk.resolution || (tk.jobKind === 'special' ? tk.report?.summary : '');   // งานพิเศษเก็บคำอธิบายไว้ในใบรายงาน (ไม่ได้ลงช่อง resolution)
  return `<div class="lc2-x"><small>${tj ? 'รายละเอียดการทำงาน' : 'การแก้ไขปัญหา'}</small>${res ? `<p data-notr style="white-space:pre-wrap">${esc(res)}</p>` : (tj ? '<p><em>ยังไม่ได้เขียน — เขียนว่าทำอะไรบ้างระหว่างทำงาน (ใช้เป็นสรุปตอนกดทำเสร็จ)</em></p>' : '<p><em>ยังไม่ได้บันทึก — บันทึกวิธีแก้ระหว่างทำงานจนจบ (ต้องมีก่อนกดทำเสร็จ)</em></p>')}${edit}</div>`;
}
function openResolution(id, thenClose = false) {
  const tk = tickets.find(x => x.id === id); if (!tk) return;
  openModal(`<div class="mh"><h3>${thenClose ? 'ทำเสร็จ — ' : ''}${isTj(tk) ? 'รายละเอียดการทำงาน' : 'การแก้ไขปัญหา'} · ${tk.id}</h3>${xbtn()}</div>
    <label class="fl">สาเหตุ / สิ่งที่ทำ / ผลลัพธ์ <em>*</em><textarea id="resText" rows="6" maxlength="8000" placeholder="เช่น ลูกค้าพิมพ์ไม่ได้ → ล้างคิวงานพิมพ์ รีสตาร์ต Print Spooler ทดสอบพิมพ์ผ่าน ลูกค้ายืนยันใช้งานได้">${esc(tk.resolution || '')}</textarea></label>
    <div class="err" id="resErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveResolution('${id}', ${thenClose})">${thenClose ? 'บันทึกและปิดงาน' : 'บันทึก'}</button></div>`);
  focusLater('resText');
}
async function saveResolution(id, thenClose) {
  const text = $('resText').value.trim();
  if (text.length < 5) { $('resErr').textContent = 'กรุณาบันทึกการแก้ไขปัญหาอย่างน้อย 5 ตัวอักษร'; $('resText').focus(); return; }
  try {
    if (thenClose) { await api(`/line-tickets/${id}/done`, { resolution: text }); toast(`ปิดงาน ${id} แล้ว`); }
    else { await api(`/line-tickets/${id}/resolution`, { text }); toast(`บันทึกการแก้ไขปัญหา ${id} แล้ว`); }
    closeModal();
  } catch (e) { $('resErr').textContent = e.message; return; }
  await loadState().catch(() => {}); renderAll(); if (sheetStack.at(-1)?.id === id) renderSheet();
}
/* งาน LINE: กดทำเสร็จ = ปิดงาน (ผู้รับเรื่องปิดเองเท่านั้น) · ยังไม่ได้บันทึกการแก้ไขปัญหา = เปิดกล่องให้บันทึกก่อน */
async function lineDone(id) {
  const tk = tickets.find(x => x.id === id);
  if (tk && !(tk.resolution || '').trim()) return openResolution(id, true);
  try { await api(`/line-tickets/${id}/done`, {}); toast(`ปิดงาน ${id} แล้ว`); } catch (e) { if (/การแก้ไขปัญหา/.test(e.message)) return openResolution(id, true); toast(e.message); }
  await loadState().catch(() => {}); renderAll(); if (sheetStack.at(-1)?.id === id) renderSheet();
}
function requestTransition(id, to) {
  const tk = tickets.find(x => x.id === id);
  if (!canTransition(currentUser, tk, to)) return;
  if (to === 'resolved') return tk.line ? lineDone(id) : openResolve(id);
  const key = to === 'pending' ? 'pending' : to === 'closed' ? 'nosign'
    : to === 'in_progress' && tk.status === 'closed' ? 'reopen' : to === 'in_progress' && tk.status === 'resolved' ? 'sendback' : null;
  if (!key) return doTransition(id, to, null);
  const [title, label, ph] = REASON_FOR[key];
  openModal(`<div class="mh"><h3>${title} · ${tk.id}</h3>${xbtn()}</div>
    <label class="fl">${label} <em>*</em><textarea id="reason" rows="3" placeholder="${ph}"></textarea></label>
    <div class="err" id="reasonErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmReason('${id}','${to}')">ยืนยัน</button></div>`);
  focusLater('reason');
}
function confirmReason(id, to) {
  const r = $('reason').value.trim();
  if (!r) { $('reasonErr').textContent = 'กรุณากรอกข้อมูลนี้'; $('reason').focus(); return; }
  closeModal(); doTransition(id, to, r);
}
/* เปลี่ยนสถานะที่ server (ตรวจสิทธิ์และกันสองคนเปลี่ยนพร้อมกัน) — ทำเสร็จอีกครั้งจะออกใบรายงานใหม่แทนใบเดิม */
async function doTransition(id, to, reason) {
  const tk = tickets.find(x => x.id === id);
  if (!canTransition(currentUser, tk, to)) return;
  if (!await call(`/tickets/${id}/status`, { to, reason })) return;
  toast(`${id}: ${STATUS_LABEL[to]}`); renderAll();
}

/* ---------- ทำเสร็จ → ออกใบรายงาน (แนบรูปหลังซ่อมเป็นหลักฐานได้) ---------- */
function suggestHours(tk) {
  if (isMAJob(tk)) return 8;   // งาน MA: 1 วันทำงาน = 8 ชม. (ช่างปรับเองได้)
  return 1;   // งานอื่นเริ่มที่ 1 ชม. ช่างปรับเอง — เวลาที่งานเปิดค้างอยู่ไม่ใช่เวลาทำงานจริง
}
/* เช็กลิสต์งาน MA ตามใบ Customer Service Report: อุปกรณ์ระบบ + เครื่องผู้ใช้ — เฉพาะลูกค้าสัญญา MA */
const PC_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8];   // แถวเครื่องผู้ใช้ตามใบ CSR
const MA_HW = ['Firewall', 'Server', 'Switch', 'NAS', 'UPS', 'CCTV', 'Printers', 'Router ISP', 'Wireless AP', 'Backup'];
const isMA = isMAJob;
const maForm = tk => !isMA(tk) ? '' : `<div class="rs-b1"><div class="rd-h"><span class="fl" style="margin:0">เช็กลิสต์ MA — อุปกรณ์ระบบ</span><button type="button" class="btn sm" onclick="maHwAll()">${ic('check', 14, 2.4)}ติ๊กทั้งหมด</button></div>
  <div class="card ma-box">${MA_HW.map((h, i) => `<div class="ma-row"><label><input type="checkbox" id="mhw${i}"> ${h}</label><input id="mhn${i}" placeholder="หมายเหตุ" maxlength="200" aria-label="หมายเหตุ ${h}"></div>`).join('')}</div>
  </div><div class="rs-b2">${rdAssets(tk.customer).length ? `${devPick(tk, 'เครื่องผู้ใช้')}<details class="rd-more"><summary>เครื่องที่ไม่มีในรายการ (พิมพ์เอง)</summary>` : '<div class="fl">เครื่องผู้ใช้ (ไม่ต้องกรอกทุกช่อง)</div>'}
  <div class="card ma-box">${PC_ROWS.map(i => `<div class="ma-row"><input id="mpn${i}" placeholder="ชื่อผู้ใช้" maxlength="60" aria-label="ชื่อผู้ใช้ ${i + 1}"><span class="ma-chk"><label><input type="checkbox" id="mpd${i}">ดิสก์</label><label><input type="checkbox" id="mpw${i}">อัปเดต</label><label><input type="checkbox" id="mpv${i}">ไวรัส</label></span></div>`).join('')}</div>${rdAssets(tk.customer).length ? '</details>' : ''}
  <input id="mNotes" placeholder="หมายเหตุอื่นๆ (เช่น ตั้งค่า WiFi, Shared Calendar)" maxlength="500" aria-label="หมายเหตุอื่นๆ"></div>`;
const maBox = tk => !isMA(tk) ? null : {
  hw: MA_HW.map((h, i) => ({ item: h, ok: $('mhw' + i).checked, note: $('mhn' + i).value.trim() })),
  pc: [...Object.entries(rdSel).map(([id, v]) => { const a = assets.find(x => x.id === id); const h = a ? devHost(a) || a.name : id; return { name: a?.usedBy || h, disk: v.acts.includes('disk'), win: v.acts.includes('win'), virus: v.acts.includes('virus'), note: v.note.trim() }; }),
    ...PC_ROWS.map(i => ({ name: $('mpn' + i).value.trim(), disk: $('mpd' + i).checked, win: $('mpw' + i).checked, virus: $('mpv' + i).checked, note: '' })).filter(x => x.name)].slice(0, 20),
  notes: $('mNotes').value.trim(),
};
/* ---------- อุปกรณ์ที่ทำในงานนี้: ตารางติ๊ก 3 ช่องแบบใบ Customer Service Report (Disk Clean / Windows Update / Virus Scan) จากอินเวนเทอรี่ของบริษัท ---------- */
const DEV_ACTS = [['disk', 'Disk Clean'], ['win', 'Windows Update'], ['virus', 'Virus Scan']];
const actLabel = k => DEV_ACTS.find(a => a[0] === k)?.[1] || k;
const W10_NOTE = 'Windows 10 cannot be updated';   // ภาษาอังกฤษเสมอ: ใบรายงาน PDF ทั้งไทยและอังกฤษใช้ข้อความเดียวกัน   // Microsoft หยุดอัปเดต Windows 10 แล้ว: เติมหมายเหตุให้เองเมื่อติ๊กเครื่องที่สเปคเป็น Windows 10
const devHost = x => String(x?.specs?.hostname || '').trim();   // ชื่อเครื่อง (Computer name) จากตัวเก็บสเปค
const isWin10 = x => /windows\s*10\b/i.test(x?.specs?.os || '');
const DEV_TYPE_ORDER = ['computer', 'laptop', 'server', 'printer', 'network', 'cctv', 'other'];
let rdSel: Record<string, { acts: string[], note: string }> = {}, rdCid = '';
const rdAssets = cid => assets.filter(a => a.customer === cid && a.status !== 'retired')
  .sort((a, b) => DEV_TYPE_ORDER.indexOf(a.type) - DEV_TYPE_ORDER.indexOf(b.type) || (devHost(a) || a.name).localeCompare(devHost(b) || b.name));
function rdRow(x) {
  const on = rdSel[x.id], typ = ASSET_TYPES.find(t => t[0] === x.type)?.[1] || '', host = devHost(x), who = host || x.name;
  return `<div class="rd-row${on ? ' on' : ''}" id="rd-${x.id}" data-q="${esc([host, x.name, x.usedBy, x.serial, typ].join(' ').toLowerCase())}">
    <div class="rd-n"><i class="rd-ic" aria-hidden="true">${ic(ASSET_ICON[x.type] || 'box', 18, 1.8)}</i><span><b data-notr>${esc(who)}</b>
      <span class="rd-u">${ic('user', 13, 2)}${x.usedBy ? `<span data-notr>${esc(x.usedBy)}</span>` : '<span class="muted">ไม่ระบุผู้ใช้</span>'}</span>
      <small><span data-notr>${esc(host ? x.name : (x.serial || ''))}</span>${host || x.serial ? ' · ' : ''}${typ}${isWin10(x) ? ' · <span class="rd-w10">Win 10</span>' : ''}</small></span></div>
    ${DEV_ACTS.map(([k, l]) => `<label class="rd-tk"><input type="checkbox" ${on?.acts.includes(k) ? 'checked' : ''} onchange="rdAct('${x.id}','${k}',this.checked)" aria-label="${l} · ${esc(who)}"></label>`).join('')}
    ${on ? `<input class="rd-note" maxlength="200" placeholder="หมายเหตุเครื่องนี้ (ถ้ามี)" value="${esc(on.note)}" oninput="rdNote('${x.id}',this.value)" aria-label="หมายเหตุเครื่องนี้">` : ''}</div>`;
}
function devPick(tk, title = 'คอมที่ทำในงานนี้') {
  rdCid = tk.customer;
  rdSel = Object.fromEntries((tk.report?.devices || []).map(d => [d.id, { acts: (d.acts || []).filter(k => DEV_ACTS.some(a => a[0] === k)), note: d.note || '' }]).filter(([, v]: any) => v.acts.length));
  const list = rdAssets(tk.customer);
  if (!list.length) return `<div class="rd"><div class="fl">คอมที่ทำในงานนี้</div><p class="hint rd-none">${ic('devices', 16, 2)}บริษัทนี้ยังไม่มีอุปกรณ์ในระบบ${isStaff(currentUser) ? ` · <a class="lnk" onclick="closeModal();openAssetFromTicket('${tk.id}')">เพิ่มอุปกรณ์</a>` : ''}</p></div>`;
  return `<div class="rd"><div class="rd-h"><span class="fl" style="margin:0">${title}</span><span class="rd-sum" id="rdSum"></span><button type="button" class="btn sm" onclick="rdAll()">${ic('check', 14, 2.4)}ติ๊กทั้งหมด</button></div>
    <p class="hint" style="margin:2px 0 6px">ติ๊กช่องที่ทำของแต่ละเครื่อง เหมือนในใบรายงาน · กดหัวคอลัมน์ = ติ๊กทุกเครื่องที่แสดง</p>
    ${list.length > 6 ? `<input class="rd-q" type="search" placeholder="ค้นหาชื่อเครื่อง / ผู้ใช้" oninput="rdFilter(this.value)" aria-label="ค้นหาชื่อเครื่อง / ผู้ใช้">` : ''}
    <div class="rd-list" id="rdList"><div class="rd-row rd-head"><span>เครื่อง</span>${DEV_ACTS.map(([k, l]) => `<button type="button" class="rd-col" onclick="rdCol('${k}')" title="ติ๊ก/เอาออกทุกเครื่องที่แสดง">${l}</button>`).join('')}</div>${list.map(rdRow).join('')}</div></div>`;
}
function rdRedraw(id) { const x = assets.find(a => a.id === id), el = $('rd-' + id); if (x && el) { el.outerHTML = rdRow(x); } rdCount(); }
function rdCount() { const el = $('rdSum'), n = Object.keys(rdSel).length; if (el) el.textContent = n ? `เลือก ${n} เครื่อง` : ''; }
function rdSet(id, k, on) {
  const was = !!rdSel[id], x = rdSel[id] ??= { acts: [], note: isWin10(assets.find(a => a.id === id)) ? W10_NOTE : '' };
  x.acts = on ? DEV_ACTS.map(a => a[0]).filter(a => a === k || x.acts.includes(a)) : x.acts.filter(a => a !== k);
  if (!x.acts.length) delete rdSel[id];
  return was !== !!rdSel[id];
}
function rdAct(id, k, on) { if (rdSet(id, k, on)) rdRedraw(id); else rdCount(); }
function rdCol(k) {
  const rows = [...document.querySelectorAll<HTMLElement>('#rdList .rd-row:not(.rd-head):not([hidden])')].map(r => r.id.slice(3));
  const all = rows.length && rows.every(id => rdSel[id]?.acts.includes(k));
  rows.forEach(id => { rdSet(id, k, !all); rdRedraw(id); });
}
/* ติ๊กทั้งหมด: กดอีกครั้ง = เอาออกทั้งหมด */
function maHwAll() { const xs = [...document.querySelectorAll<HTMLInputElement>('input[id^="mhw"]')], on = !xs.every(x => x.checked); xs.forEach(x => { x.checked = on; }); }
function rdAll() {
  const rows = [...document.querySelectorAll<HTMLElement>('#rdList .rd-row:not(.rd-head):not([hidden])')].map(r => r.id.slice(3));
  const all = rows.length && rows.every(id => DEV_ACTS.every(([k]) => rdSel[id]?.acts.includes(k)));
  rows.forEach(id => { DEV_ACTS.forEach(([k]) => rdSet(id, k, !all)); rdRedraw(id); });
}
function rdNote(id, v) { if (rdSel[id]) rdSel[id].note = v; }
function rdFilter(q) { q = q.trim().toLowerCase(); document.querySelectorAll<HTMLElement>('#rdList .rd-row:not(.rd-head)').forEach(r => { r.hidden = !!q && !r.dataset.q.includes(q) && !rdSel[r.id.slice(3)]; }); }
const rdOut = () => Object.entries(rdSel).map(([id, v]) => ({ id, acts: v.acts, note: v.note.trim() }));
function openResolve(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!canResolveWithReport(u, tk)) return;
  const onsite = u.role === 'technician', tj = isTj(tk);   // งานช่าง: ไม่ต้องเซ็นรับ · ต้องเขียนงานที่ทำ + รูป ≥ 2
  clearPending('report');
  openModal(`<div class="mh"><h3>${tj ? 'ทำเสร็จ — งานช่าง' : 'ทำเสร็จ — ออกใบรายงาน'}</h3>${xbtn()}</div>
    <div class="rs-grid"><div class="rs-a">
    <p class="hint" style="margin:0 0 4px">${tk.id} · ${esc(tk.subject)}<br>${tj ? 'งานช่างไม่ต้องให้ลูกค้าเซ็นรับ — กดปิดงานได้เลย แต่ต้อง <b>เขียนว่าทำอะไรบ้าง</b> และ <b>เพิ่มรูปอย่างน้อย 2 รูป</b>' : 'ลูกค้าจะเห็นใบรายงานนี้และใช้เซ็นรับงาน — เขียนให้ลูกค้าเข้าใจ'}</p>
    <label class="fl" for="rSum">${tj ? 'งานที่ทำ <em>*</em> <small class="hint">(ทำอะไรบ้าง)</small>' : 'สรุปงานที่ทำ <small class="hint">(ว่างไว้ = IT Maintenance Service)</small>'}</label>
    ${voiceBox('rSum', `rows="${tj ? 4 : 2}" placeholder="${tj ? 'เช่น เดินสาย LAN ใหม่ 3 จุด ชั้น 2 · เปลี่ยนหัวสาย · ทดสอบเน็ตใช้ได้ทุกเครื่อง' : esc(defReportSum(tk))}"`)}
    <div class="tools">${voiceBtn('rSum', 'พูดแทนพิมพ์')}${photoBtn('report', tj ? 'รูปงาน (อย่างน้อย 2 รูป)' : 'รูปหลังซ่อม')}</div>
    ${thumbsBox('report')}
    <div class="two"><label class="fl">อุปกรณ์ / อะไหล่ที่ใช้<input id="rParts" placeholder="ไม่มีให้เว้นว่าง"></label>
    <label class="fl">เวลาที่ใช้ (ชั่วโมง)<input id="rHours" type="number" min="0" step="0.5" value="${suggestHours(tk)}" inputmode="decimal"></label></div>
    <label class="fl">ระยะทางที่ไปหน้างาน (กม.)<input id="rKm" type="number" min="0" step="0.1" inputmode="decimal" placeholder="ไม่มีให้เว้นว่าง" value="${esc(tk.report?.km ?? '')}"></label>
    ${isMA(tk) || tj ? '' : devPick(tk)}
    <div class="fl" ${tj ? 'hidden' : ''}>ขั้นตอนถัดไป<div class="opts" style="margin-top:6px">
      ${onsite ? `<label class="opt"><input type="radio" name="nextSign" value="now" checked><div><b>ให้ลูกค้าเซ็นบนเครื่องนี้ทันที</b><small>เหมาะเมื่ออยู่หน้างานกับลูกค้า</small></div></label>` : ''}
      <label class="opt"><input type="radio" name="nextSign" value="app" ${onsite ? '' : 'checked'}><div><b>ส่งให้ลูกค้าเซ็นในแอป</b><small>ลูกค้าจะเห็น "รอคุณเซ็นรับ"</small></div></label>
    </div></div>
    </div>${isMA(tk) ? `<div class="rs-b">${maForm(tk)}</div>` : ''}</div>
    <div class="mailreq" ${tj ? 'hidden' : ''}>${ic('alert', 16, 2)}หลังออกใบรายงาน ต้องส่งอีเมลยืนยันถึงลูกค้าทุกครั้ง (ระบบแนบ PDF ภาษาอังกฤษให้)</div>
    <div class="err" id="rErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="submitResolve('${id}')">${ic(tj ? 'check' : 'doc', 16, 2)}${tj ? 'ปิดงาน' : 'ออกใบรายงาน'}</button></div>`);
  if (tj && tk.resolution && !$('rSum').value) $('rSum').value = tk.resolution;   // งานช่าง: ใช้รายละเอียดการทำงานที่เขียนไว้เป็นข้อความตั้งต้น
  rdCount(); focusLater('rSum');
}
const defReportSum = tk => `IT Maintenance Service - ${enCust(tk.customer)}`;
async function submitResolve(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, tj = isTj(tk), summary = $('rSum').value.trim() || (tj ? '' : defReportSum(tk));
  if (!canResolveWithReport(u, tk)) return;
  // งานช่าง: ต้องเขียนงานที่ทำ (ไม่ใช้ข้อความอัตโนมัติ) และมีรูป ≥ 2 · server ตรวจซ้ำ
  if (tj && summary.length < 10) { $('rErr').textContent = 'เขียนว่าทำอะไรบ้าง (อย่างน้อย 10 ตัวอักษร)'; $('rSum').focus(); return; }
  if (tj && pending.report.length < 2) { $('rErr').textContent = `เพิ่มรูปถ่ายอย่างน้อย 2 รูป (ตอนนี้ ${pending.report.length} รูป)`; return; }
  stopVoice();
  const next = tj ? 'none' : document.querySelector<HTMLInputElement>('input[name=nextSign]:checked')?.value;
  if (!await call(`/tickets/${id}/resolve`, { summary, parts: $('rParts').value.trim(), hours: Math.max(0, +$('rHours').value || 0), km: $('rKm').value.trim(), photos: pending.report.map(p => PHOTOS[p]), checklist: maBox(tk), devices: rdOut() }, 'rErr')) return;
  clearPending('report');
  const no = tickets.find(x => x.id === id)?.report?.no;
  if (tj) { renderAll(); closeModal(); toast(`ปิดงาน ${id} แล้ว — งานช่างไม่ต้องให้ลูกค้าเซ็นรับ`); return; }
  if (next !== 'now') notify(Object.values(users).filter(x => x.customer === tk.customer).map(x => x.id), 'งานเสร็จแล้ว — กรุณาเซ็นรับ', tk.subject, id);
  renderAll();
  if (next === 'now') openSignOff(id); else { closeModal(); toast(`ออกใบรายงาน ${no} แล้ว — รอลูกค้าเซ็นรับ`); }
}

/* ---------- เซ็นรับงาน (ลายเซ็นบนจอ) → ให้คะแนน ---------- */
function openSignOff(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, r = tk?.report;
  if (!tk || !canSignOff(u, tk)) return;
  const onsite = u.role === 'technician', s = siteOf(tk);
  openModal(`<div class="mh"><h3>เซ็นรับงาน</h3>${xbtn()}</div>
    ${onsite ? `<div class="note-sm">${ic('pen', 16, 2)}ยื่นเครื่องให้ลูกค้าตรวจสอบและเซ็นรับงาน</div>` : ''}
    <div class="mini-report">
      <div class="mr-head"><span class="mono">${r.no}</span><span>${tk.id}</span></div>
      <b>${esc(tk.subject)}</b>
      <small>${esc(s?.name || '')}${tk.location ? ' · ' + esc(tk.location) : ''}</small>
      ${gallery(r.photos)}
      <div class="mr-sum">${esc(r.summary)}</div>
      <div class="rmeta"><span>${ic('user', 13, 2)}ช่าง${esc(nameOf(r.by))}</span><span>${ic('clock', 13, 2)}${hrs(r.hours)}</span>${r.parts ? `<span>${ic('tool', 13, 2)}${esc(r.parts)}</span>` : ''}</div>
      <a class="lnk" onclick="openReport('${id}')" style="font-size:13px">ดูใบรายงานฉบับเต็ม</a>
    </div>
    <label class="fl">ชื่อผู้รับงาน <em>*</em><input id="sgName" value="${onsite ? esc(s?.contact || '') : esc(customers[tk.customer]?.contact || u.name)}" autocomplete="name"></label>
    ${onsite ? `<label class="fl">ตำแหน่ง<input id="sgPos" placeholder="เช่น ผู้จัดการสาขา"></label>` : ''}
    <div class="fl">เซ็นชื่อ <em>*</em>
      <div class="sigwrap" id="sigwrap"><canvas id="sigpad" aria-label="ช่องเซ็นชื่อ"></canvas><span class="sig-ph">ใช้นิ้วหรือเมาส์เซ็นในกรอบนี้</span>
        <button type="button" class="sig-clear" onclick="clearSig()">${ic('undo', 14, 2)}ล้าง</button></div></div>
    <p class="agree-txt">การเซ็นนี้ยืนยันว่าได้รับบริการตามใบรายงานนี้เรียบร้อยแล้ว</p>
    <div class="err" id="sgErr" role="alert"></div>
    <button class="btn primary block" onclick="submitSignOff('${id}')">${ic('check', 18, 2.4)}ยืนยัน งานเรียบร้อย</button>`);
  initSigPad();
}
let sig = null;
function initSigPad() {
  const c = $('sigpad'); if (!c) return;
  /* ใช้ขนาด layout (ไม่ถูกแอนิเมชันย่อ/ขยายของหน้าต่างรบกวน) */
  const w = c.offsetWidth, h = c.offsetHeight, dpr = window.devicePixelRatio || 1;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1F2937';
  sig = { c, ctx, ink: false, drawing: false };
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; };
  c.onpointerdown = e => {
    e.preventDefault(); c.setPointerCapture?.(e.pointerId); sig.drawing = true;
    const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke();
    sig.ink = true; $('sigwrap').classList.add('inked');
  };
  c.onpointermove = e => { if (!sig.drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); };
  c.onpointerup = c.onpointercancel = () => { sig.drawing = false; };
}
function clearSig() { if (!sig) return; sig.ctx.clearRect(0, 0, sig.c.width, sig.c.height); sig.ink = false; $('sigwrap').classList.remove('inked'); }
async function submitSignOff(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, name = $('sgName').value.trim();
  const err = !name ? 'กรุณากรอกชื่อผู้รับงาน' : !sig?.ink ? 'กรุณาเซ็นชื่อในกรอบ' : '';
  if (err) { $('sgErr').textContent = err; return; }
  if (!canSignOff(u, tk)) return;
  // server ตรวจว่าเป็นไฟล์ PNG จริง และบันทึกว่าเซ็นผ่านแอป (ลูกค้า) หรือหน้างาน (ช่าง)
  if (!await call(`/tickets/${id}/signoff`, { name, position: $('sgPos')?.value.trim() || '', signature: sig.c.toDataURL('image/png') }, 'sgErr')) return;
  renderAll();
  openRating(id, true);
}
let ratePick = 0;
function openRating(id, justSigned) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !canRate(currentUser, tk)) { if (justSigned) { closeModal(); toast('เซ็นรับงานแล้ว — ปิดงานเรียบร้อย'); } return; }
  ratePick = 0;
  openModal(`${justSigned ? `<div class="done"><div class="done-ic">${ic('check', 34, 3)}</div><h3>เซ็นรับงานเรียบร้อย</h3><p class="hint">งาน ${tk.id} ปิดแล้ว ขอบคุณที่ใช้บริการ</p></div>` : `<div class="mh"><h3>ให้คะแนนบริการ</h3>${xbtn()}</div>`}
    <div class="rate-box"><b>${currentUser.role === 'technician' ? 'ให้ลูกค้าให้คะแนนบริการ' : 'บริการครั้งนี้เป็นอย่างไร?'}</b>
      <div class="stars" role="radiogroup" aria-label="คะแนน">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" aria-label="${n} ดาว ${RATE_LABEL[n]}" onclick="pickRate(${n})">${ic('star', 40, 1.5)}</button>`).join('')}</div>
      <div class="rate-label" id="rateLabel">แตะดาวเพื่อให้คะแนน</div>
      <textarea id="rateCmt" rows="2" placeholder="อยากบอกอะไรเพิ่มเติม (ไม่บังคับ)" hidden aria-label="ความคิดเห็น"></textarea></div>
    <button class="btn primary block" id="rateSend" disabled onclick="submitRating('${id}')">ส่งคะแนน</button>
    <div class="row center"><button class="btn link" onclick="closeModal()">ไว้ทีหลัง</button><button class="btn link" onclick="openReport('${id}')">ดูใบรายงาน</button></div>`);
}
function pickRate(n) {
  ratePick = n;
  document.querySelectorAll('.stars button').forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', String(i === n - 1)); });
  $('rateLabel').textContent = RATE_LABEL[n]; $('rateCmt').hidden = false; $('rateSend').disabled = false;
}
async function submitRating(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!ratePick || !canRate(u, tk)) return;
  if (!await call(`/tickets/${id}/rating`, { score: ratePick, comment: $('rateCmt').value.trim() })) return;
  closeModal(); toast('ขอบคุณสำหรับคะแนน'); renderAll();
}
function openReject(id) {
  const tk = tickets.find(x => x.id === id);
  if (!canRejectWork(currentUser, tk)) return;
  openModal(`<div class="mh"><h3>งานยังไม่เรียบร้อย</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${tk.id} · ${esc(tk.subject)}<br>งานจะถูกส่งกลับให้ช่างดำเนินการต่อ</p>
    <label class="fl" for="reason">ปัญหาที่ยังพบ <em>*</em></label>
    ${voiceBox('reason', 'rows="3" placeholder="เช่น ยังพิมพ์ไม่ออกที่เครื่องชั้น 2"')}
    <div class="tools">${voiceBtn('reason', 'พูดแทนพิมพ์')}</div>
    <div class="err" id="reasonErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="submitReject('${id}')">ส่งกลับให้ช่าง</button></div>`);
  focusLater('reason');
}
async function submitReject(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, r = $('reason').value.trim();
  if (!r) { $('reasonErr').textContent = 'กรุณาระบุปัญหาที่ยังพบ'; return; }
  if (!canRejectWork(u, tk)) return;
  stopVoice();
  // server บันทึกประวัติและความเห็น "ยังไม่เรียบร้อย" ให้ช่างเห็น
  if (!await call(`/tickets/${id}/status`, { to: 'in_progress', reason: r }, 'reasonErr')) return;
  closeModal(); toast('ส่งกลับให้ช่างแล้ว'); renderAll();
}

/* ---------- มอบหมายงาน ---------- */
// ติดต่อร้องขอ: ติ๊กได้หลายเรื่อง ช่องกรอกเปลี่ยนตามที่ติ๊ก
// เลื่อนนัด → ความเห็นในงาน + แจ้งหัวหน้าทีม · ขอสร้างบัญชี → งานใหม่ + แจ้งผู้ดูแล · เรื่องอื่น → งานใหม่ แจ้งทีมงาน
const CONTACT_LABEL = { reschedule: 'เลื่อนนัดงาน', account: 'ขอสร้างบัญชีพนักงาน', other: 'เรื่องอื่น ๆ' };
const CONTACT_SUB = { reschedule: 'ส่งถึงหัวหน้าทีม', account: 'ส่งถึงผู้ดูแลระบบ', other: 'ทีมงานจะติดต่อกลับ' };
function openContact() {
  const open = tickets.filter(isOpen), today = new Date().toLocaleDateString('sv-SE');
  const kinds = Object.keys(CONTACT_LABEL).filter(k => k !== 'reschedule' || open.length);
  openModal(`<div class="mh"><h3>ติดต่อร้องขอ</h3>${xbtn()}</div>
    <div class="opts">${kinds.map(k => `<label class="opt"><input type="checkbox" name="ctype" value="${k}" onchange="$('ct-${k}').style.display = this.checked ? '' : 'none'"><div><b>${CONTACT_LABEL[k]}</b><small>${CONTACT_SUB[k]}</small></div></label>`).join('')}</div>
    <div id="ct-reschedule" style="display:none"><label class="fl">งานที่ต้องการเลื่อน <em>*</em><select id="ctTicket">${open.map(t => `<option value="${t.id}">${esc(t.subject)}</option>`).join('')}</select></label>
      <label class="fl">วันที่สะดวก <em>*</em><input id="ctDate" type="date" min="${today}"></label>
      <div class="two"><label class="fl">เริ่ม <em>*</em><input id="ctFrom" type="time" value="09:00"></label><label class="fl">ถึง <em>*</em><input id="ctTo" type="time" value="12:00"></label></div>
      <label class="fl" for="ctRsText">เหตุผล (ไม่บังคับ)</label>${voiceBox('ctRsText', 'rows="2" maxlength="300" placeholder="เช่น ไม่มีคนรับเรื่องในช่วงนั้น"')}<div class="tools">${voiceBtn('ctRsText', 'พูดแทนพิมพ์')}</div></div>
    <div id="ct-account" style="display:none"><label class="fl">ชื่อพนักงานใหม่ <em>*</em><input id="ctAccName" maxlength="80"></label>
      ${emailField('ctAccEmail')}
      <label class="fl">เบอร์โทร<input id="ctAccPhone" type="tel" inputmode="tel" maxlength="15" placeholder="เช่น 081-234-5678"></label></div>
    <div id="ct-other" style="display:none"><label class="fl" for="ctOtherText">รายละเอียด <em>*</em></label>${voiceBox('ctOtherText', 'rows="3" maxlength="1000" placeholder="บอกเราสั้น ๆ ว่าต้องการอะไร"')}<div class="tools">${voiceBtn('ctOtherText', 'พูดแทนพิมพ์')}</div></div>
    <div class="err" id="ctErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveContact()">ส่งคำขอ</button></div>`);
}
async function saveContact() {
  const kinds = [...document.querySelectorAll<HTMLInputElement>('input[name=ctype]:checked')].map(i => i.value), v = id => $(id).value.trim(), err = m => { $('ctErr').textContent = m; };
  if (!kinds.length) return err('กรุณาติ๊กเรื่องที่ต้องการอย่างน้อย 1 ข้อ');
  const date = kinds.includes('reschedule') && $('ctDate').value, from = kinds.includes('reschedule') && $('ctFrom').value, to = kinds.includes('reschedule') && $('ctTo').value;
  if (kinds.includes('reschedule')) {
    if (!date) return err('เลื่อนนัด: กรุณาเลือกวันที่');
    if (!from || !to || from >= to) return err('เลื่อนนัด: เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม');
  }
  const email = kinds.includes('account') ? normEmail($('ctAccEmail').value) : '', phone = kinds.includes('account') ? $('ctAccPhone').value.replace(/[\s-]/g, '') : '';
  if (kinds.includes('account')) {
    if (!v('ctAccName')) return err('ขอสร้างบัญชี: กรุณากรอกชื่อพนักงาน');
    if (!validEmail(email)) return err('ขอสร้างบัญชี: อีเมลไม่ถูกต้อง (เช่น name@company.com)');
    if (phone && !validPhone(phone)) return err('ขอสร้างบัญชี: เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)');
  }
  if (kinds.includes('other') && !v('ctOtherText')) return err('เรื่องอื่น ๆ: กรุณากรอกรายละเอียด');
  err(''); stopVoice();
  const sent = k => { document.querySelector<HTMLInputElement>(`input[name=ctype][value=${k}]`).checked = false; $('ct-' + k).style.display = 'none'; };   // ส่งสำเร็จแล้วไม่ส่งซ้ำถ้าอีกเรื่องล้มเหลว
  if (kinds.includes('reschedule')) {
    const why = v('ctRsText');
    if (!await call(`/tickets/${v('ctTicket')}/comments`, { text: `ขอเลื่อนนัดเป็น ${date} ${from}–${to}${why ? ' — ' + why : ''}`, vis: 'public', route: 'team_leader' }, 'ctErr')) return;
    sent('reschedule');
  }
  if (kinds.includes('account')) {
    const desc = `ขอสร้างบัญชีพนักงาน: ${v('ctAccName')} · ${email}${phone ? ' · ' + phone : ''}`;
    if (!await call('/tickets', { type: 'service', desc, urgent: false, siteId: currentUser.siteId || '', category: 'account', route: 'admin' }, 'ctErr')) return;
    sent('account');
  }
  if (kinds.includes('other')) {
    if (!await call('/tickets', { type: 'service', desc: `เรื่องอื่น ๆ: ${v('ctOtherText')}`, urgent: false, siteId: currentUser.siteId || '', category: 'other' }, 'ctErr')) return;
  }
  closeModal(); toast('ส่งคำขอแล้ว ทีมงานจะติดต่อกลับ'); renderAll();
}
// ลูกค้าขอเลื่อนนัด: ส่งเป็นความเห็นในงาน ทีมงานเห็นแล้ววางแผนใหม่ในปฏิทิน
function openReschedulePick() {
  const open = tickets.filter(isOpen);
  if (!open.length) return toast('ไม่มีงานที่เลื่อนนัดได้ในตอนนี้');
  openModal(`<div class="mh"><h3>เลื่อนนัดงานไหน?</h3>${xbtn()}</div>
    <div class="opts">${open.map(t => `<button class="btn block" onclick="openReschedule('${t.id}')">${esc(t.subject)}</button>`).join('')}</div>`);
}
function openReschedule(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !isOpen(tk)) return;
  openModal(`<div class="mh"><h3>ขอเลื่อนนัด ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${esc(tk.subject)}</p>
    <label class="fl">วันที่สะดวก <em>*</em><input id="rsDate" type="date" min="${new Date().toLocaleDateString('sv-SE')}"></label>
    <div class="two"><label class="fl">เริ่ม <em>*</em><input id="rsFrom" type="time" value="09:00"></label>
    <label class="fl">ถึง <em>*</em><input id="rsTo" type="time" value="12:00"></label></div>
    <label class="fl">เหตุผล (ไม่บังคับ)<input id="rsWhy" maxlength="200" placeholder="เช่น ไม่มีคนรับเรื่องในช่วงนั้น"></label>
    <div class="err" id="rsErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveReschedule('${tk.id}')">ส่งคำขอ</button></div>`);
}
async function saveReschedule(id) {
  const date = $('rsDate').value, from = $('rsFrom').value, to = $('rsTo').value, why = $('rsWhy').value.trim();
  const err = !date ? 'กรุณาเลือกวันที่' : !from || !to || from >= to ? 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม' : '';
  if (err) { $('rsErr').textContent = err; return; }
  const text = `ขอเลื่อนนัดเป็น ${date} ${from}–${to}${why ? ' — ' + why : ''}`;
  if (!await call(`/tickets/${id}/comments`, { text, vis: 'public' }, 'rsErr')) return;
  closeModal(); toast('ส่งคำขอเลื่อนนัดแล้ว ทีมงานจะยืนยันให้'); renderAll();
}
// วางแผนงานในปฏิทิน: วันที่ + ช่วงเวลา · ปล่อยวันที่ว่างเพื่อล้างแผน
function openPlan(id) {
  const tk = tickets.find(x => x.id === id);
  if (!isManager(currentUser) || !tk) return;
  openModal(`<div class="mh"><h3>วางแผน ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${esc(tk.subject)}</p>
    <label class="fl">วันที่ <em>*</em><input id="plDate" type="date" value="${tk.plan?.date || ''}"></label>
    <div class="two"><label class="fl">เริ่ม <em>*</em><input id="plFrom" type="time" value="${tk.plan?.from || '09:00'}"></label>
    <label class="fl">ถึง <em>*</em><input id="plTo" type="time" value="${tk.plan?.to || '12:00'}"></label></div>
    <div class="err" id="plErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button>${tk.plan ? `<button class="btn ghost-red" onclick="savePlan('${tk.id}', true)">ล้างแผน</button>` : ''}<button class="btn primary" onclick="savePlan('${tk.id}')">บันทึก</button></div>`);
}
async function setMode(id, mode) {
  if (!await call(`/tickets/${id}/mode`, { mode })) return;
  toast(mode === 'remote' ? 'เปลี่ยนเป็นรีโมทแล้ว' : 'เปลี่ยนเป็นไปหน้างานแล้ว'); renderAll();
}
async function savePlan(id, clear = false) {
  const body = clear ? { date: '' } : { date: $('plDate').value, from: $('plFrom').value, to: $('plTo').value };
  if (!clear && !body.date) { $('plErr').textContent = 'กรุณาเลือกวันที่'; return; }
  if (!await call(`/tickets/${id}/schedule`, body, 'plErr')) return;
  closeModal(); toast(clear ? 'ล้างแผนแล้ว' : 'บันทึกแผนแล้ว'); renderAll();
  if (!clear && tickets.find(x => x.id === id)?.assignee) offerInvite(id);
}
/* เมนูแก้ไขของหน้างาน (หัวหน้าทีม/ผู้ดูแล): รวมวางแผน · มอบหมาย · รีโมท/ลงพื้นที่ · แก้ไขรายละเอียด · ลบ ไว้ที่เดียว */
function openTicketMenu(id) {
  const tk = tickets.find(x => x.id === id); if (!tk || !isManager(currentUser)) return;
  const rows = actionsFor(currentUser, tk).filter(a => a.manage);
  if (!rows.length) return;
  openModal(`<div class="mh"><h3>แก้ไข ${tk.id}</h3>${xbtn()}</div><p class="hint" style="margin:0 0 8px">${esc(tk.subject)}</p>
    <div class="card">${rows.map(a => `<button class="trow" onclick="closeModal();${a.fn}"><i>${ic(a.icon, 20, 1.8)}</i><div class="tr-m"><b class="${a.icon === 'trash' ? 'prio-urgent' : ''}">${esc(a.label)}</b></div>${ic('right', 16, 2)}</button>`).join('')}</div>`);
}
/* แก้ไขงาน (หัวหน้าทีม/ผู้ดูแล): ฟอร์มเดียวแก้ได้ทุกอย่าง ทุกสถานะที่ยังไม่ปิดงาน — ชนิดงาน ประเภท หัวข้อ บริษัท สถานที่ ความสำคัญ รูปแบบ ช่าง วันนัด
   บันทึกทีละส่วนผ่าน API เดิม (edit → assign → schedule) จึงได้แจ้งเตือนช่าง/ลูกค้าเหมือนเดิม · ลบงานใช้ openTicketDelete */
const MA_RX = /^(?:ตรวจเช็ก MA|IT Maintenance Service)\s*·?\s*/;
function teSites(cid, sel = '') {
  const ss = customers[cid]?.sites || [];
  $('teSite').innerHTML = ss.length ? ss.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('') : '<option value="">ไม่มีสถานที่</option>';
}
function teKind() {
  const ma = document.querySelector<HTMLInputElement>('input[name=teKind]:checked')?.value === 'ma';
  $('teCatBox').hidden = ma;
  document.querySelectorAll<HTMLInputElement>('input[name=teTech]').forEach(x => { x.type = ma ? 'checkbox' : 'radio'; });
  if (!ma) document.querySelectorAll<HTMLInputElement>('input[name=teTech]:checked').forEach((x, i) => { if (i) x.checked = false; });
  $('teTechL').textContent = ma ? 'ช่าง (เลือกได้หลายคน)' : 'ช่าง (1 คน)';
}
function openTicketEdit(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!tk || !isManager(u) || tk.status === 'closed') return;
  const ma = isMAJob(tk), on = techsOf(tk), assign = canAssign(u, tk);
  const custs = Object.values(customers).sort((a: any, b: any) => a.name.localeCompare(b.name, 'th')) as any[];
  const techs = [{ ...u, name: `ตัวเอง (${u.name})` }, ...assignableTechs(u)].filter((x, i, arr) => arr.findIndex(y => y.id === x.id) === i);
  for (const t of on) if (!techs.some(x => x.id === t) && users[t]) techs.push(users[t]);   // ช่างทีมอื่นที่อยู่ในงานแล้วยังเห็น
  openModal(`<div class="mh"><h3>แก้ไข ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0"><span>${STATUS_LABEL[tk.status]}</span> · <span>แก้ได้ทุกช่อง</span></p>
    <div class="fl">ชนิดงาน<div class="catpick kindpick"><label><input type="radio" name="teKind" value="service" ${ma ? '' : 'checked'} onchange="teKind()"><span>${ic('tool', 18)}งานช่าง/บริการ</span></label>
      <label><input type="radio" name="teKind" value="ma" ${ma ? 'checked' : ''} onchange="teKind()"><span>${ic('clock', 18)}${MA_NAME()}</span></label></div></div>
    <div class="fl" id="teCatBox">ประเภท<div class="catpick">${Object.entries(CATEGORIES).map(([k, x]) => `<label><input type="radio" name="teCat" value="${k}" ${(tk.category || 'other') === k ? 'checked' : ''}><span>${ic(x.icon, 18)}${x.label}</span></label>`).join('')}</div></div>
    <label class="fl">หัวข้อ <em>*</em><input id="teSubj" maxlength="120" value="${esc(ma ? tk.subject.replace(MA_RX, '') : tk.subject)}" placeholder="${ma ? 'ไม่ใส่ก็ได้' : ''}"></label>
    <div class="two"><label class="fl">บริษัทลูกค้า<select id="teCust" onchange="teSites(this.value)">${custs.map(c => `<option value="${c.id}" ${c.id === tk.customer ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="fl">สถานที่<select id="teSite"></select></label></div>
    <div class="two"><label class="fl">ชั้น / ห้อง / จุด<input id="teLoc" maxlength="100" value="${esc(tk.location || '')}"></label>
    <label class="fl">ความสำคัญ<select id="tePrio">${Object.entries(PRIORITY_LABEL).map(([k, l]) => `<option value="${k}" ${tk.priority === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${ma ? '' : `<label class="fl">เบี้ยเลี้ยงงานช่าง/บริการ (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — เว้นว่าง = ไม่มี</small><input id="teFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${tk.fee ?? ''}" placeholder="เช่น 500"></label>`}
    <label class="fl">รูปแบบงาน<select id="teMode"><option value="onsite" ${tk.mode !== 'remote' ? 'selected' : ''}>ลงพื้นที่</option><option value="remote" ${tk.mode === 'remote' ? 'selected' : ''}>รีโมท</option></select></label>
    ${assign ? `<div class="fl"><span id="teTechL"></span><div class="tech-opts">${techs.map(x => `<label class="tchk"><input type="${ma ? 'checkbox' : 'radio'}" name="teTech" value="${x.id}" ${on.includes(x.id) ? 'checked' : ''}>${avatarHtml(x, 26)}<b>${esc(x.name)}</b><small>${techLoad(x.id) ? `${techLoad(x.id)} งานเปิด` : 'ว่าง'}</small></label>`).join('')}</div></div>` : ''}
    <div class="fl">วันนัด (เว้นว่าง = ไม่มีนัด)<div class="two" style="margin-top:6px"><input id="teDate" type="date" value="${tk.plan?.date || ''}" aria-label="วันนัด"><div class="two"><input id="teFrom" type="time" value="${tk.plan?.from || '09:00'}" aria-label="เริ่ม"><input id="teTo" type="time" value="${tk.plan?.to || '17:00'}" aria-label="ถึง"></div></div></div>
    <div class="err" id="teErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveTicketEdit('${id}')">บันทึก</button></div>`);
  teSites(tk.customer, tk.siteId); if (assign) teKind(); else $('teCatBox').hidden = ma;
}
async function saveTicketEdit(id) {
  const tk = tickets.find(x => x.id === id); if (!tk) return;
  const ma = document.querySelector<HTMLInputElement>('input[name=teKind]:checked')?.value === 'ma', raw = $('teSubj').value.trim().replace(MA_RX, '');
  const subject = ma ? `IT Maintenance Service${raw ? ' · ' + raw : ''}`.slice(0, 120) : raw;
  const category = ma ? (tk.category || 'other') : document.querySelector<HTMLInputElement>('input[name=teCat]:checked')?.value;
  const picked = [...document.querySelectorAll<HTMLInputElement>('input[name=teTech]:checked')].map(x => x.value);
  const date = $('teDate').value, from = $('teFrom').value, to = $('teTo').value, before = techsOf(tk);
  const err = !subject ? 'กรุณากรอกหัวข้อ' : !category ? 'กรุณาเลือกประเภท' : !ma && picked.length > 1 ? 'งานช่าง/บริการเลือกช่างได้ 1 คน' : date && (!from || !to || to <= from) ? 'เวลาถึงต้องหลังเวลาเริ่ม' : '';
  if (err) { $('teErr').textContent = err; return; }
  if (!await call(`/tickets/${id}/edit`, { subject, category, priority: $('tePrio').value, customerId: $('teCust').value, siteId: $('teSite').value, location: $('teLoc').value.trim(), mode: $('teMode').value, ...($('teFee') && !ma ? { fee: $('teFee').value.trim() === '' ? null : Number($('teFee').value) } : {}) }, 'teErr')) return;
  const techChanged = picked.length > 0 && (picked.length !== before.length || picked.some(x => !before.includes(x)));
  if (techChanged && !await call(`/tickets/${id}/assign`, picked.length > 1 ? { techIds: picked } : { assigneeId: picked[0] }, 'teErr')) { $('teErr').textContent = 'บันทึกรายละเอียดแล้ว แต่เปลี่ยนช่างไม่สำเร็จ — ' + $('teErr').textContent; return; }
  const p = tk.plan, planChanged = date ? !p || p.date !== date || p.from !== from || p.to !== to : !!p;
  if (planChanged && !await call(`/tickets/${id}/schedule`, date ? { date, from, to } : { date: '' }, 'teErr')) { $('teErr').textContent = 'บันทึกรายละเอียดแล้ว แต่ตั้งวันนัดไม่สำเร็จ — ' + $('teErr').textContent; return; }
  closeModal(); toast('บันทึกแล้ว'); renderAll();
  if ((planChanged && date) || (techChanged && tk.plan)) offerInvite(id);   // วันนัดหรือช่างเปลี่ยน: เสนอส่งคำเชิญใหม่
}
function openTicketDelete(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !isManager(currentUser)) return;
  openModal(`<div class="mh"><h3>ลบ ${tk.id}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(tk.subject)}<br>ย้ายเข้าถังขยะ: งานจะหายจากรายการ แต่กู้คืนได้ภายใน 30 วัน (ครบแล้วระบบลบถาวรเอง ทั้งแชท ประวัติ รูป ใบรายงาน)${tk.report ? '<br><b>งานนี้มีใบรายงานแล้ว</b>' : ''}${isMAJob(tk) ? '<br><b>งาน MA: เดือนนี้ระบบจะไม่สร้างงานนี้ใหม่เอง</b>' : ''}${tk.assignee ? `<br>ช่าง ${esc(nameOf(tk.assignee))} จะได้รับแจ้งว่างานถูกลบ` : ''}</p>
    <div class="err" id="tdErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn ghost-red" onclick="confirmTicketDelete('${id}')">${ic('trash', 16, 2)}ย้ายเข้าถังขยะ</button></div>`);
}
async function confirmTicketDelete(id) {
  if (!await call(`/tickets/${id}/delete`, {}, 'tdErr')) return;
  closeModal(); closeSheet(); toast(`ย้ายงาน ${id} เข้าถังขยะแล้ว`); renderAll();
}
function openCompanyDelete(id) {
  const c = customers[id];
  if (!c || !canManagePartners(currentUser)) return;
  const n = tickets.filter(t => t.customer === id).length, staffN = Object.values(users).filter(x => x.customer === id && !x.removed).length;
  openModal(`<div class="mh"><h3>ลบบริษัท ${esc(c.name)}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ย้ายเข้าถังขยะ: บริษัทนี้ สถานที่ ${c.sites.length} แห่ง งาน ${n} งาน และโปรเจกต์/อุปกรณ์/ตาราง MA จะหายจากระบบ${staffN ? `<br>บัญชีพนักงานลูกค้า ${staffN} คนจะเข้าระบบไม่ได้จนกว่าจะกู้คืน` : ''}<br><b>กู้คืนได้ภายใน 30 วัน</b> หลังจากนั้นระบบลบถาวรเอง</p>
    <div class="err" id="cdErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn ghost-red" onclick="confirmCompanyDelete('${id}')">${ic('trash', 16, 2)}ย้ายเข้าถังขยะ</button></div>`);
}
async function confirmCompanyDelete(id) {
  const name = customers[id]?.name;
  if (!await call(`/trash/customers/${id}/trash`, {}, 'cdErr')) return;
  closeModal(); closeSheet(); toast(`ย้าย ${name} เข้าถังขยะแล้ว`); renderAll();
}
/* ถังขยะ: บริษัทและงานที่ลบ — กู้คืนได้ · ผู้ดูแลลบถาวรทันทีได้ (พิมพ์ชื่อยืนยัน) · ครบ 30 วันระบบลบเอง */
async function openTrash() {
  if (!isManager(currentUser)) return;
  let d;
  try { d = await api('/trash'); } catch (e) { toast(e.message); return; }
  const item = (kind, x, title, sub) => `<div class="srow static trash-row"><span><b>${esc(title)}</b><small>${esc(sub)} · เหลือ ${x.days_left} วัน</small></span>
      <button class="btn sm" onclick="restoreTrash('${kind}','${esc(x.id)}')">กู้คืน</button>${currentUser.role === 'admin' ? `<button class="btn sm ghost-red" onclick="openTrashPurge('${kind}','${esc(x.id)}')">${ic('trash', 15, 2)}ลบถาวร</button>` : ''}</div>`;
  const rows = d.customers.map(x => item('customers', x, x.name, `บริษัท · ${x.tickets} งาน`)).concat(d.tickets.map(x => item('tickets', x, `${x.id} ${x.subject}`, `งาน · ${x.customer}`)));
  openModal(`<div class="mh"><h3>ถังขยะ</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ของที่ลบจะอยู่ที่นี่ ${d.days} วัน แล้วระบบลบถาวรเอง</p>
    <div class="err" id="trErr" role="alert"></div>${rows.join('') || empty('ถังขยะว่าง', 'trash')}`);
}
async function restoreTrash(kind, id) {
  if (!await call(`/trash/${kind}/${id}/restore`, {}, 'trErr')) return;
  closeModal(); toast('กู้คืนแล้ว'); renderAll();
}
function openTrashPurge(kind, id) {
  openModal(`<div class="mh"><h3>ลบถาวร?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ลบทันที ย้อนกลับไม่ได้ · พิมพ์${kind === 'customers' ? 'ชื่อบริษัท' : 'หัวข้องาน'}ให้ตรงเพื่อยืนยัน</p>
    <input id="tpConf" autocomplete="off"><div class="err" id="tpErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="openTrash()">ยกเลิก</button><button class="btn ghost-red" onclick="confirmTrashPurge('${kind}','${esc(id)}')">${ic('trash', 16, 2)}ลบถาวร</button></div>`);
}
async function confirmTrashPurge(kind, id) {
  if (!await call(`/trash/${kind}/${id}/purge`, { confirm: $('tpConf').value.trim() }, 'tpErr')) return;
  toast('ลบถาวรแล้ว'); openTrash();
}
function openAssign(id) {
  const tk = tickets.find(x => x.id === id);
  if (!canAssign(currentUser, tk)) return;
  /* แนะนำช่าง: ถนัดหมวดงานนี้ก่อน แล้วค่อยดูว่าใครว่างที่สุด */
  const cat = catOf(tk);
  const ranked = assignableTechs(currentUser).map(x => ({ ...x, load: techLoad(x.id), fit: (x.skills || []).includes(cat) }))
    .sort((a, b) => (b.fit - a.fit) || (a.load - b.load));
  openModal(`<div class="mh"><h3>มอบหมาย ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 12px">${esc(tk.subject)} · <span class="prio-${tk.priority}">${PRIORITY_LABEL[tk.priority]}</span> · ${CATEGORIES[cat].label}<br>${esc(custName(tk.customer))} · ${esc(siteLabel(tk))}</p>
    <p class="hint" style="margin:0 0 8px">เลือกช่างได้มากกว่า 1 คน — งานจะเข้าประวัติของทุกคน${isMAJob(tk) ? '' : ' · เบี้ยเลี้ยงคิดต่อช่าง 1 คน'}</p>
    <div class="opts">${ranked.map((x, i) => `<label class="opt"><input type="checkbox" name="tech" value="${x.id}" ${(tk.assignee ? techsOf(tk).includes(x.id) : i === 0) ? 'checked' : ''}>
      ${avatarHtml(x, 36)}<div><b>${esc(x.name)}</b>${i === 0 ? ' <span class="tagok">แนะนำ</span>' : ''}<small>${x.fit ? `ถนัด${CATEGORIES[cat].label} · ` : ''}${x.load ? `${x.load} งานเปิดอยู่` : 'ว่าง'}</small></div></label>`).join('') || empty('ยังไม่มีช่างในทีม', 'team')}</div>
    <div class="fl" style="margin-top:12px">นัดหมาย (ไม่ใส่ก็ได้ — วางแผนทีหลังได้) <div class="two" style="margin-top:6px"><input id="asDate" type="date" value="${tk.plan?.date || ''}" aria-label="วันนัด"><div class="two"><input id="asFrom" type="time" value="${tk.plan?.from || '09:00'}" aria-label="เริ่ม"><input id="asTo" type="time" value="${tk.plan?.to || '12:00'}" aria-label="ถึง"></div></div></div>
    ${isMAJob(tk) ? '<p class="hint" style="margin:10px 0 0">เบี้ยเลี้ยง: ตามค่า On-site ของบริษัทลูกค้า (งาน MA)</p>' : `<label class="fl">เบี้ยเลี้ยง (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — เว้นว่าง = ไม่มีเบี้ยเลี้ยง</small><input id="asFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${tk.fee ?? ''}" placeholder="เช่น 500"></label>`}
    <div class="fl" style="margin-top:12px">ส่งเมลนัดหมายแบบ ${inviteKindPick()}</div>
    <div class="err" id="asErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmAssign('${id}')">มอบหมาย</button></div>`);
}
async function confirmAssign(id) {
  const tk = tickets.find(x => x.id === id), picked = [...document.querySelectorAll<HTMLInputElement>('input[name=tech]:checked')].map(x => x.value), techId = picked[0];
  if (!techId || !canAssign(currentUser, tk)) return;
  const date = $('asDate').value, from = $('asFrom').value, to = $('asTo').value;
  if (date && (!from || !to || to <= from)) { $('asErr').textContent = 'เวลาถึงต้องหลังเวลาเริ่ม'; return; }
  const feeRaw = $('asFee')?.value.trim() ?? '', feeBody = $('asFee') ? { fee: feeRaw === '' ? null : Number(feeRaw) } : {};
  if ($('asFee') && feeRaw !== '' && (!(Number(feeRaw) >= 0) || Number(feeRaw) > 1000000)) { $('asErr').textContent = 'เบี้ยเลี้ยงต้องเป็นจำนวนเงิน 0–1,000,000 บาท'; return; }
  readInviteKind();
  if (!await call(`/tickets/${id}/assign`, { ...(picked.length > 1 ? { techIds: picked } : { assigneeId: techId }), ...feeBody }, 'asErr')) return;
  if (date && !await call(`/tickets/${id}/schedule`, { date, from, to }, 'asErr')) return;   // มอบหมาย + นัดในขั้นตอนเดียว
  notify(picked, `ได้รับมอบหมายงาน${tk.priority === 'urgent' ? ' · ด่วนมาก' : ''}`, `${tk.subject} — ${siteLabel(tk)}`, id);
  if (date) calSel = date;
  closeModal(); toast(`มอบหมาย ${id} ให้ ${picked.map(nameOf).join(', ')} แล้ว${date ? ' · นัด ' + date : ''}`); renderAll();
  if (date) offerInvite(id);   // มีวันนัด: ส่งคำเชิญ · ไม่มีวันนัดไม่ต้องขึ้นหน้าต่างเพิ่ม (ส่งเมลแจ้งซ้ำได้จากเมนูงาน)
}

/* ---------- แจ้งปัญหา (ลูกค้า): พิมพ์ / พูด / ถ่ายรูป — ช่องเดียวจบ ---------- */
let createType = 'service', createCat = '';
function openCreateCustomer(mode, cat = '') {
  const u = currentUser, sites = sitesFor(u, u.customer), cpl = mode === 'complaint';
  createType = cpl ? 'complaint' : 'service';
  createCat = cat;
  openModal(`<div class="mh"><h3>${cpl ? 'ร้องเรียน / ติชมบริการ' : 'แจ้งปัญหา'}</h3>${xbtn()}</div>
    ${cpl ? '' : `<div class="catpick">${Object.entries(CATEGORIES).map(([k, c]) => `<label><input type="radio" name="ccat" value="${k}" ${createCat === k ? 'checked' : ''} onchange="createCat=this.value"><span>${ic(c.icon, 18)}${c.label}</span></label>`).join('')}</div>`}
    <p class="lead-hint">${cpl ? 'เล่าสิ่งที่ไม่พอใจ — หัวหน้าทีมจะดูแลเรื่องนี้โดยตรง' : 'บอกเราสั้น ๆ ว่าเกิดอะไรขึ้น'}</p>
    ${voiceBox('fDesc', `rows="4" placeholder="${cpl ? 'เช่น ช่างมาช้ากว่านัด ไม่มีใครโทรแจ้ง' : 'เช่น เครื่องพิมพ์ชั้น 2 พิมพ์ไม่ออก'}" oninput="draft.desc=this.value" aria-label="${cpl ? 'เรื่องที่ร้องเรียน' : 'ปัญหาที่พบ'}"`, draft.desc)}
    <div class="tools big">${voiceBtn('fDesc', 'พูดแทนพิมพ์')}${photoBtn('create', 'ถ่าย / แนบรูป')}</div>
    ${thumbsBox('create')}
    ${sites.length > 1 ? `<label class="fl">ที่ไหน?<select id="fSite" onchange="draft.site=this.value">${sites.map(s => `<option value="${s.id}" ${(draft.site || u.siteId) === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
    ${cpl ? '' : `<label class="urgent-toggle"><input type="checkbox" id="fUrgent" ${draft.urgent ? 'checked' : ''} onchange="draft.urgent=this.checked"><span><b>ด่วน</b><small>ใช้งานไม่ได้เลย / กระทบหลายคน</small></span></label>`}
    <div class="err" id="fErr" role="alert"></div>
    <button class="btn primary block" onclick="submitCreateCustomer()">${ic('send', 18, 2.2)}ส่งเรื่อง</button>`);
  /* ทางลัดจากหน้าแรก: เริ่มฟังเสียง หรือเปิดกล้องทันที (ยังอยู่ในจังหวะที่ผู้ใช้แตะ) */
  if (mode === 'voice') toggleVoice('fDesc');
  if (mode === 'photo') $('file-create')?.click();
}
async function submitCreateCustomer() {
  const u = currentUser, desc = $('fDesc').value.trim(), sites = sitesFor(u, u.customer);
  if (!desc && !pending.create.length) { $('fErr').textContent = 'กรุณาพิมพ์ พูด หรือแนบรูปปัญหาที่พบ'; $('fDesc').focus(); return; }
  stopVoice();
  const siteId = sites.some(s => s.id === $('fSite')?.value) ? $('fSite').value : sites[0]?.id;
  const urgent = !!$('fUrgent')?.checked, cpl = createType === 'complaint';
  // server ตั้งหัวข้อจากบรรทัดแรก ความสำคัญ และเลขงานให้
  const d = await call('/tickets', { type: createType, desc, urgent, siteId, category: createCat || guessCategory(desc), photos: pending.create.map(p => PHOTOS[p]) }, 'fErr');
  if (!d) return;
  clearPending('create');
  const id = d.id, subject = tickets.find(x => x.id === id)?.subject || desc || 'แจ้งปัญหาพร้อมรูปภาพ';
  draft = { desc: '', urgent: false, site: '' };
  notify(dispatchers(), cpl ? 'เรื่องร้องเรียนใหม่' : `งานใหม่${urgent ? ' · ด่วนมาก' : ''}`, `${subject} — ${custName(u.customer)}`, id);
  renderAll();
  openModal(`<div class="done"><div class="done-ic">${ic('check', 34, 3)}</div><h3>ส่งเรื่องเรียบร้อย</h3><p>เลขที่งาน <b class="mono">${id}</b></p></div>
    <ol class="next-steps"><li class="on"><i>${ic('check', 14, 3)}</i>เราได้รับเรื่องแล้ว</li><li><i>2</i>ทีมงานจะจัดช่างและติดต่อกลับ</li><li><i>3</i>ติดตามได้ที่ "งานของฉัน" — เราจะแจ้งเมื่อช่างออกเดินทาง</li></ol>
    <button class="btn primary block" onclick="closeModal();openTicket('${id}')">ดูสถานะงาน</button>
    <div class="row center"><button class="btn link" onclick="closeModal()">กลับหน้าหลัก</button></div>`);
}

/* ---------- สร้างงาน (ทีมงาน) ---------- */
const TECH_SELF_FEE = 150;   // งานบริการที่ช่างบันทึกเอง: เบี้ยเลี้ยงคงที่ (ตรงกับ backend ticket.routes)
const TECH_JOB_FEE = 200;    // "งานช่าง" ที่ช่างบันทึกเอง (เจ้าของสั่ง 1 ธ.ค. 2026) — ตรงกับ backend ticket.routes
const selfFeeOf = (k: string) => k === 'tech' ? TECH_JOB_FEE : TECH_SELF_FEE;
const URGENCY_HELP = { low: 'ไม่เร่งด่วน', medium: 'ใช้งานได้บางส่วน', high: 'กระทบงานหลายคน', urgent: 'ใช้งานไม่ได้ทั้งหมด' };
const siteOptions = cid => sitesFor(currentUser, cid).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
/* วันที่ วว/ดด/ปปปป และเวลา 24 ชม. (พิมพ์เอง — ไม่ขึ้นกับภาษาของเบราว์เซอร์) · ปี ค.ศ. */
const isoToDmy = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
/* พิมพ์ปี พ.ศ. ได้ (เช่น 25/11/2569) — ปี ≥ 2400 ถือเป็น พ.ศ. แล้วลบ 543 (เดิมบันทึกเป็นปี ค.ศ. 2569 งานหายจากปฏิทิน) · ปีนอกช่วง 2000–2100 = ไม่ถูกต้อง */
const dmyToIso = s => {
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec((s || '').trim()); if (!m) return '';
  const y = +m[3] >= 2400 ? +m[3] - 543 : +m[3], mo = +m[2], d = +m[1], dt = new Date(y, mo - 1, d);
  if (y < 2000 || y > 2100) return '';
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? `${y}-${m[2]}-${m[1]}` : '';
};
function maskDate(el) { const v = el.value.replace(/\D/g, '').slice(0, 8); el.value = v.length > 4 ? `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}` : v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v; }
function maskTime(el) { const v = el.value.replace(/\D/g, '').slice(0, 4); el.value = v.length > 2 ? `${v.slice(0, 2)}:${v.slice(2)}` : v; }
const hmOk = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function pickDateNative() { const n = $('fDateN') as HTMLInputElement; try { n.showPicker(); } catch { n.focus(); } }
function dateFromNative(el) { if (el.value) $('fDate').value = isoToDmy(el.value); }
/* ช่องค้นหาบริษัท: พิมพ์แค่ชื่อ (ไม่ต้องพิมพ์ บริษัท/จำกัด/มหาชน) แล้วเลือกจากรายการ — fCust เก็บรหัสบริษัท */
const custNorm = s => (s || '').toLowerCase().replace(/บริษัท|บจก\.?|บมจ\.?|หจก\.?|จำกัด|\(มหาชน\)|co\.?,?\s*ltd\.?|[\s.,()\-]/g, '');
let custHi = 0;
const custMatches = q => lcuMatches(q);   // พิมพ์ชื่อไทยหรืออังกฤษก็เจอ
function custSuggest(el) {
  $('fCust').value = ''; $('fSite').innerHTML = `<option value="">${createKind() === 'project' ? 'ไม่ระบุ' : 'เลือกบริษัทก่อน'}</option>`; autoSubj();
  const m = custMatches(el.value).slice(0, 50), list = $('fCustList');
  custHi = 0;
  list.innerHTML = m.length ? m.map((c, i) => `<li role="option" data-id="${c.id}" class="${i === 0 ? 'on' : ''}" onmousedown="event.preventDefault();pickCustId('${c.id}')">${esc(c.name)}${c.engName ? ` <small class="hint">${esc(c.engName)}</small>` : ''}</li>`).join('') : '<li class="none">ไม่พบบริษัทที่ตรงกัน</li>';
  list.hidden = false; el.setAttribute('aria-expanded', 'true');
}
function pickCustId(id) {
  const c = customers[id]; if (!c) return;
  $('fCust').value = id; $('fCustQ').value = c.name; $('fSite').innerHTML = (createKind() === 'project' ? '<option value="">ไม่ระบุ</option>' : '') + siteOptions(id); $('fCustList').hidden = true; $('fCustQ').setAttribute('aria-expanded', 'false');
  autoSubj();
}
/* งาน MA: หัวข้อกรอกให้เอง "IT Maintenance Service · ชื่อบริษัทภาษาอังกฤษ" (ถ้าผู้ใช้พิมพ์หัวข้อเองแล้ว ไม่ทับ) */
function autoSubj() {
  const s = document.getElementById('fSubj') as HTMLInputElement | null; if (!s || s.dataset.own) return;
  const cid = (document.getElementById('fCust') as HTMLInputElement)?.value;
  s.value = createKind() === 'ma' ? `IT Maintenance Service${cid ? ' · ' + enCust(cid) : ''}`.slice(0, 120) : '';
}
function custKey(e) {
  const list = $('fCustList'), items = [...document.querySelectorAll<HTMLElement>('#fCustList li[data-id]')];
  if (e.key === 'Escape') { list.hidden = true; return; }
  if (list.hidden && (e.key === 'ArrowDown')) { custSuggest(e.target); return; }
  if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); custHi = (custHi + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((x, i) => x.classList.toggle('on', i === custHi)); items[custHi].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && !list.hidden) { e.preventDefault(); pickCustId(items[custHi].dataset.id); }
}
function custBlur() {   // พิมพ์จนเหลือบริษัทเดียวแล้วออกจากช่อง = เลือกให้เลย
  setTimeout(() => {
    const list = document.getElementById('fCustList'), q = document.getElementById('fCustQ') as HTMLInputElement | null;
    if (!list || !q) return;
    list.hidden = true;
    if (!(document.getElementById('fCust') as HTMLInputElement).value && q.value.trim()) { const m = custMatches(q.value); if (m.length === 1) pickCustId(m[0].id); }
  }, 120);
}
function openCreate(mode = '', cat = '', date = '') {
  const u = currentUser;
  if (!canCreateTicket(u)) return;
  if (u.role === 'customer') return openCreateCustomer(mode, cat);
  const selfTech = u.role === 'technician';   // ช่างบันทึกงานบริการของตัวเอง: งานบริการเท่านั้น · มอบให้ตัวเอง · เบี้ยเลี้ยงคงที่
  const defMA = !mode && !cat && !selfTech;   // เปิดจากปุ่ม "สร้างงาน" ทั่วไป = งาน MA · แจ้งเหตุ/ร้องเรียนยังเป็นงานบริการ
  openModal(`<div class="mh"><h3>${selfTech ? 'บันทึกงาน' : 'สร้างงานใหม่'}</h3>${xbtn()}</div>
    <div class="fl">ชนิดงาน <em>*</em><div class="catpick kindpick"><label><input type="radio" name="kind" value="service" ${defMA ? '' : 'checked'} onchange="setCreateKind('service')"><span>${ic('tool', 18)}${selfTech ? 'งานบริการ' : 'งานช่าง/บริการ'}</span></label>
      ${selfTech ? `<label><input type="radio" name="kind" value="tech" onchange="setCreateKind('tech')"><span>${ic('gear', 18)}งานช่าง</span></label>` : ''}
      ${u.role === 'technician' || u.role === 'admin' ? `<label><input type="radio" name="kind" value="special" onchange="setCreateKind('special')"><span>${ic('star', 18)}งานพิเศษ</span></label>` : ''}
      <label ${selfTech ? 'hidden' : ''}><input type="radio" name="kind" value="ma" ${defMA ? 'checked' : ''} onchange="setCreateKind('ma')"><span>${ic('clock', 18)}${MA_NAME()}</span></label>
      <label ${selfTech ? 'hidden' : ''}><input type="radio" name="kind" value="project" onchange="setCreateKind('project')"><span>${ic('folder', 18)}โปรเจกต์</span></label></div></div>
    <div class="create-grid${selfTech ? ' cg-tight' : ''}"><div class="cg-col">
    <div class="fl" id="fCatBox">ประเภท <em>*</em><div class="catpick">${Object.entries(CATEGORIES).map(([k, c]) =>
      `<label><input type="radio" name="cat" value="${k}"><span>${ic(c.icon, 18)}${c.label}</span></label>`).join('')}</div></div>
    <label class="fl"><span id="fSubjL">หัวข้อ <em>*</em></span><input id="fSubj" placeholder="เช่น คอมพิวเตอร์เปิดไม่ติด" oninput="this.dataset.own = this.value.trim() ? '1' : ''"></label>
    ${!selfTech ? `<div class="fl" id="fSubKindBox">งานช่าง หรือ งานบริการ <em>*</em><div class="catpick subkind"><label><input type="radio" name="subkind" value="service" checked onchange="setCreateKind('service')"><span>${ic('tool', 16)}งานบริการ</span></label><label><input type="radio" name="subkind" value="tech" onchange="setCreateKind('service')"><span>${ic('gear', 16)}งานช่าง <small class="muted">ไม่ต้องเซ็น · รูป ≥ 2</small></span></label></div></div>` : ''}
    ${true ? `<label class="fl" id="fBranchBox" hidden>สาขา <em>*</em><select id="fBranch"><option value="">เลือกสาขา</option>${branches.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label>` : ''}
    <div class="fl"><span id="fCustL">บริษัทลูกค้า</span> <em id="fCustReq">*</em><div class="combo"><input id="fCustQ" autocomplete="off" role="combobox" aria-controls="fCustList" aria-expanded="false" placeholder="พิมพ์ชื่อบริษัท (ไม่ต้องพิมพ์คำว่า บริษัท)" oninput="custSuggest(this)" onfocus="custSuggest(this)" onkeydown="custKey(event)" onblur="custBlur()"><input type="hidden" id="fCust" value=""><ul class="combo-list" id="fCustList" role="listbox" hidden></ul></div></div>
    <div class="fl" ${selfTech ? 'hidden' : ''}><span id="fTechL">ช่างผู้รับผิดชอบ (เลือกได้หลายคน · ไม่เลือก = มอบหมายทีหลัง)</span>
      <details class="techsel" id="fTechSel"><summary><span id="fTechSum">ยังไม่เลือก</span></summary>
      <div class="tech-opts" id="fTechs">${[{ ...u, name: `ตัวเอง (${u.name})`, self: true }, ...assignableTechs(u)].map(x => `<label class="tchk" ${x.self ? 'data-self="1"' : ''}><input type="checkbox" name="ftech" value="${x.id}" data-name="${esc(x.name)}" ${date && x.id === u.id ? 'checked' : ''} onchange="pickCreateTech(this)">${avatarHtml(x, 26)}<b>${esc(x.name)}</b><small>${techLoad(x.id) ? `${techLoad(x.id)} งานเปิด` : 'ว่าง'}</small></label>`).join('') || '<small class="hint">ยังไม่มีช่างในทีม</small>'}</div></details></div>
    <div class="two fl-sm"><label class="fl"><span id="fSiteL">สถานที่ <em>*</em></span><select id="fSite"><option value="">เลือกบริษัทก่อน</option></select></label>
    <label class="fl" id="fLocBox">ชั้น / ห้อง / จุด<input id="fLoc" placeholder="เช่น ชั้น 2 ห้องบัญชี"></label></div>
    ${selfTech ? `<p class="hint fee-line" id="fFeeBox"><span id="fSelfFeeL">เบี้ยเลี้ยงงานบริการ</span> <b id="fSelfFee">${TECH_SELF_FEE} บาท</b> · ผู้รับผิดชอบ <b>${esc(u.name)}</b> <small>(คงที่ เปลี่ยนไม่ได้)</small></p>`
      : '<label class="fl" id="fFeeBox">เบี้ยเลี้ยงงานช่าง/บริการ (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — เว้นว่าง = ไม่มี</small><input id="fFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" placeholder="เช่น 500"></label>'}
    <label class="fl" id="fAddrBox" hidden>ที่อยู่ / ลิงก์แผนที่ (ไม่บังคับ)<input id="fAddr" maxlength="300" placeholder="พิมพ์ที่อยู่ หรือวางลิงก์ Google Maps" autocomplete="off"></label>
    <div class="fl fl-sm" id="fPrioBox">ความสำคัญ<div class="prio-sm">${['low', 'medium', 'high', 'urgent'].map(p =>
      `<label title="${URGENCY_HELP[p]}"><input type="radio" name="prio" value="${p}" ${p === 'medium' ? 'checked' : ''}>${PRIORITY_LABEL[p]}</label>`).join('')}</div></div>
    </div><div class="cg-col">
    <label class="fl"><span id="fDateL">วันนัด${date ? ' <em>*</em>' : ' (ไม่ใส่ก็ได้ — วางแผนทีหลังได้)'}</span><span class="dpick"><input id="fDate" type="text" inputmode="numeric" placeholder="วว/ดด/ปปปป" maxlength="10" autocomplete="off" oninput="maskDate(this)" value="${isoToDmy(date)}"><button type="button" class="btn sm" onclick="pickDateNative()">เลือกวัน</button><input id="fDateN" type="date" tabindex="-1" aria-hidden="true" onchange="dateFromNative(this)"></span></label>
    <div class="two" id="fTimeRow"><label class="fl">เริ่ม (24 ชม.)<input id="fFrom" type="text" inputmode="numeric" placeholder="ชช:นน" maxlength="5" autocomplete="off" oninput="maskTime(this)" value="09:00"></label><label class="fl">ถึง (24 ชม.)<input id="fTo" type="text" inputmode="numeric" placeholder="ชช:นน" maxlength="5" autocomplete="off" oninput="maskTime(this)" value="17:00"></label></div>
    <label class="fl" id="fTasksBox" hidden>ขั้นตอนงาน (บรรทัดละ 1 ขั้น)<textarea id="fTasks" rows="4" placeholder="สำรวจหน้างาน&#10;เดินสาย&#10;ติดตั้ง&#10;ส่งมอบ"></textarea></label>
    <div id="fDescBox"><label class="fl" for="fDesc">รายละเอียด</label>
    ${voiceBox('fDesc', `rows="${selfTech ? 2 : 3}" placeholder="อาการที่พบ เกิดตั้งแต่เมื่อไร"`)}
    <div class="tools">${voiceBtn('fDesc', 'พูด')}${photoBtn('create', 'แนบรูป')}</div>
    ${thumbsBox('create')}</div>
    </div></div>
    <div class="err" id="fErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="fGo" onclick="submitCreate()">สร้างงาน</button></div>`);
  if (defMA) setCreateKind('ma');
}
/* ฟอร์มสร้างงานเดียว: เลือกชนิดงานก่อน — งาน MA ไม่ต้องเลือกประเภทปัญหา และเลือกช่างได้หลายคน · งานบริการเลือกช่างได้คนเดียว */
const createKind = () => { const v = document.querySelector<HTMLInputElement>('input[name=kind]:checked')?.value; return v === 'ma' || v === 'project' ? v : 'service'; };
function updTechSum() {
  const n = [...document.querySelectorAll<HTMLInputElement>('input[name=ftech]:checked')].map(x => x.dataset.name);
  $('fTechSum').textContent = n.length ? n.join(', ') : 'ยังไม่เลือก';
}
/* งานช่าง: ช่างเลือกปุ่ม งานช่าง · หัวหน้าทีม/แอดมินเลือก งานช่าง/บริการ แล้วเลือก งานช่าง */
const isTechPick = () => { const k = document.querySelector<HTMLInputElement>('input[name=kind]:checked')?.value; return k === 'tech' || (k === 'service' && document.querySelector<HTMLInputElement>('input[name=subkind]:checked')?.value === 'tech'); };
function setCreateKind(k) {
  if (k === 'special') return openSpecialForm($('fSubj')?.value.trim() || '');   // งานพิเศษใช้ฟอร์มสั้นของตัวเอง
  if (k === 'project') return openProjectForm('', $('fSubj')?.value.trim() || '');   // โปรเจกต์ใช้ฟอร์มโปรเจกต์ (ช่างหลายคน · สถานที่อื่นได้ · ประเภทไม่บังคับ)
  const ma = k === 'ma', pj = false, tk = isTechPick();   // tk = งานช่าง (ช่างเลือกเอง หรือหัวหน้าทีม/แอดมินเลือก งานช่าง ใต้งานช่าง/บริการ)
  if ($('fSubKindBox')) $('fSubKindBox').hidden = k !== 'service';
  if ($('fFee')) ($('fFee') as HTMLInputElement).placeholder = tk ? `${TECH_JOB_FEE} (งานช่าง · เว้นว่าง = ${TECH_JOB_FEE})` : 'เช่น 500';
  if ($('fSelfFee')) { $('fSelfFee').textContent = `${selfFeeOf(k)} บาท`; $('fSelfFeeL').textContent = k === 'tech' ? 'เบี้ยเลี้ยงงานช่าง' : 'เบี้ยเลี้ยงงานบริการ'; }   // ช่างบันทึกเอง: งานบริการ 150 · งานช่าง 200
  if ($('fBranchBox')) {   // งานช่าง: บังคับสาขา · บริษัท/สถานที่ไม่บังคับ
    const tj = tk; $('fBranchBox').hidden = !tj;
    $('fCustL').textContent = tj ? 'บริษัทลูกค้า (ไม่บังคับ)' : 'บริษัทลูกค้า';
    if (tj && !$('fBranch').value && branches.length === 1) ($('fBranch') as HTMLSelectElement).value = branches[0].id;   // มีสาขาเดียว = เลือกให้เลย
  }
  $('fCatBox').hidden = ma;
  $('fSubjL').innerHTML = pj ? 'ชื่อโปรเจกต์ <em>*</em>' : ma ? 'หัวข้องาน (กรอกให้อัตโนมัติ · แก้ได้)' : 'หัวข้อ <em>*</em>';
  $('fSubj').placeholder = pj ? 'เช่น ติดตั้งกล้องวงจรปิด 8 จุด' : ma ? 'เช่น ตรวจเช็กประจำเดือน' : 'เช่น คอมพิวเตอร์เปิดไม่ติด';
  $('fTechL').textContent = ma ? 'ช่างที่ไปทำ MA (เลือกได้หลายคน · ไม่เลือก = มอบหมายทีหลัง)' : pj ? 'ผู้รับผิดชอบโปรเจกต์ (ช่าง 1 คน) *' : 'ช่างผู้รับผิดชอบ (เลือกได้หลายคน · ไม่เลือก = มอบหมายทีหลัง)';
  $('fDateL').innerHTML = pj ? 'กำหนดเสร็จ <em>*</em>' : 'วันนัด (ไม่ใส่ก็ได้ — วางแผนทีหลังได้)';
  for (const id of ['fPrioBox', 'fLocBox', 'fTimeRow', 'fDescBox']) $(id).hidden = pj;
  $('fFeeBox').hidden = ma || pj;   // เบี้ยเลี้ยงเฉพาะงานบริการ (MA ใช้ค่า On-site ของบริษัท)
  $('fAddrBox').hidden = !pj; $('fCustReq').hidden = pj || tk;   // โปรเจกต์: บริษัทและสถานที่ไม่บังคับ + ใส่ที่อยู่/ลิงก์เองได้
  $('fSiteL').innerHTML = pj ? 'สถานที่ของบริษัท (ไม่บังคับ)' : tk ? 'สถานที่ (ไม่บังคับ)' : 'สถานที่ <em>*</em>';
  if (!$('fCust').value) $('fSite').innerHTML = `<option value="">${pj ? 'ไม่ระบุ' : 'เลือกบริษัทก่อน'}</option>`;
  $('fTasksBox').hidden = !pj;
  $('fGo').textContent = pj ? 'สร้างโปรเจกต์' : 'สร้างงาน';
  if (pj && !$('fDate').value) $('fDate').value = isoToDmy(new Date(Date.now() + 7 * 86400000).toLocaleDateString('sv'));
  document.querySelectorAll<HTMLElement>('.tchk[data-self]').forEach(x => { x.hidden = pj; if (pj) x.querySelector<HTMLInputElement>('input').checked = false; });   // โปรเจกต์ต้องเป็นช่าง
  updTechSum(); autoSubj();
}
function pickCreateTech(el) {
  updTechSum();   // งาน MA และงานบริการ เลือกช่างได้หลายคน
}
/* งานพิเศษ (ช่าง/แอดมินบันทึกเอง): ชื่องาน + อธิบายการทำงาน + รูปหลักฐาน + ค่างาน (ใส่เอง) · วันที่และสถานที่ไม่บังคับ · บันทึกแล้วปิดงานทันที ไม่ต้องเซ็นรับ */
function openSpecialForm(subj = '') {
  clearPending('create');
  const kp = (v, i, l, on = false) => `<label><input type="radio" name="kind" value="${v}"${on ? ' checked' : ''} onchange="goCreateKind('${v}')"><span>${ic(i, 18)}${l}</span></label>`;
  openModal(`<div class="mh"><h3>บันทึกงานพิเศษ</h3>${xbtn()}</div>
    <div class="fl">ชนิดงาน <em>*</em><div class="catpick kindpick">${kp('service', 'tool', 'งานช่าง/บริการ')}${kp('special', 'star', 'งานพิเศษ', true)}${kp('ma', 'clock', MA_NAME())}${kp('project', 'folder', 'โปรเจกต์')}</div></div>
    <div class="create-grid"><div class="cg-col">
    <label class="fl">ชื่องาน <em>*</em><input id="spSubj" maxlength="120" placeholder="เช่น ย้ายห้องเซิร์ฟเวอร์ให้ลูกค้า" value="${esc(subj)}"></label>
    <div id="fDescBox"><label class="fl" for="fDesc">อธิบายการทำงาน <em>*</em></label>
    ${voiceBox('fDesc', 'rows="4" maxlength="2000" placeholder="ทำอะไรบ้าง อย่างไร ผลเป็นอย่างไร"')}
    <div class="tools">${voiceBtn('fDesc', 'พูด')}${photoBtn('create', 'แนบรูปหลักฐาน')}</div>
    ${thumbsBox('create')}<p class="hint">แนบรูปหลักฐานอย่างน้อย 1 รูป <em>*</em></p></div>
    </div><div class="cg-col">
    <div class="two"><label class="fl">ค่างาน (บาท) <em>*</em><input id="spFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" placeholder="เช่น 500"></label>
    <label class="fl">วันที่ทำงาน <small>ไม่บังคับ — ว่าง = วันนี้</small><span class="dpick"><input id="fDate" type="text" inputmode="numeric" placeholder="วว/ดด/ปปปป" maxlength="10" autocomplete="off" oninput="maskDate(this)"><button type="button" class="btn sm" onclick="pickDateNative()">เลือกวัน</button><input id="fDateN" type="date" tabindex="-1" aria-hidden="true" onchange="dateFromNative(this)"></span></label></div>
    <label class="fl">สถานที่ <small>ไม่บังคับ</small><input id="spLoc" maxlength="100" placeholder="เช่น ออฟฟิศลูกค้า / ไซต์งาน"></label>
    <div class="err" id="fErr" role="alert"></div>
    </div></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="fGo" onclick="submitSpecial()">บันทึกงานพิเศษ</button></div>`);
}
async function submitSpecial() {
  const subject = $('spSubj').value.trim(), desc = $('fDesc').value.trim(), feeV = $('spFee').value.trim(), raw = $('fDate').value.trim(), date = dmyToIso(raw);
  const err = !subject ? 'กรุณากรอกชื่องาน' : !desc ? 'กรุณาอธิบายการทำงาน' : !pending.create.length ? 'กรุณาแนบรูปหลักฐานอย่างน้อย 1 รูป' : feeV === '' || !(Number(feeV) >= 0 && Number(feeV) <= 1000000) ? 'กรุณาใส่ค่างาน (0–1,000,000 บาท)' : raw && !date ? 'วันที่ไม่ถูกต้อง (พิมพ์เป็น วว/ดด/ปปปป)' : '';
  if (err) { $('fErr').textContent = err; return; }
  stopVoice();
  const d = await call('/tickets', { special: true, subject, desc, fee: Math.round(Number(feeV)), date, location: $('spLoc').value.trim(), photos: pending.create.map(p => PHOTOS[p]) }, 'fErr');
  if (!d) return;
  clearPending('create'); closeModal(); toast(`บันทึกงานพิเศษ ${d.id} แล้ว`); renderAll(); openTicket(d.id);
}
async function submitCreate() {
  const u = currentUser, kind = createKind(), cat = document.querySelector<HTMLInputElement>('input[name=cat]:checked')?.value;
  const subj = $('fSubj').value.trim() || (kind === 'ma' ? `IT Maintenance Service · ${maAuto($('fCust').value, $('fSite').value)}`.slice(0, 120) : '');
  const techIds = [...document.querySelectorAll<HTMLInputElement>('input[name=ftech]:checked')].map(x => x.value);
  const customer = $('fCust').value, siteId = $('fSite').value, rawDate = $('fDate').value.trim(), pDate = dmyToIso(rawDate), pFrom = $('fFrom').value.trim(), pTo = $('fTo').value.trim();
  // งานช่าง (ช่างบันทึกเอง): ไม่บังคับบริษัท/สถานที่ แต่บังคับสาขา · เบี้ยเลี้ยง 200 (server ตั้งให้)
  const techJob = isTechPick(), branchId = (document.getElementById('fBranch') as HTMLSelectElement | null)?.value || '';
  const err = rawDate && !pDate ? 'วันที่ไม่ถูกต้อง (พิมพ์เป็น วว/ดด/ปปปป)' : pDate && (!hmOk(pFrom) || !hmOk(pTo)) ? 'เวลาไม่ถูกต้อง (พิมพ์เป็น ชช:นน เช่น 17:00)' : techJob && !branchId ? 'กรุณาเลือกสาขา' : !customer && !techJob ? 'กรุณาเลือกบริษัท (พิมพ์ค้นหาแล้วเลือกจากรายการ)' : pDate && pTo <= pFrom ? 'เวลาถึงต้องหลังเวลาเริ่ม' : kind === 'service' && !cat ? 'กรุณาเลือกประเภทปัญหา' : !subj ? 'กรุณากรอกหัวข้อ' : !(techJob && (!customer || !siteId)) && !sitesFor(u, customer).some(s => s.id === siteId) ? 'กรุณาเลือกสถานที่' : '';
  if (err) { $('fErr').textContent = err; return; }
  const tell = document.getElementById('fTellLine') as HTMLInputElement | null, tellId = tell?.checked ? tell.dataset.from : '';
  if (tellId && !pDate) { $('fErr').textContent = 'ใส่วันนัดก่อน เพื่อแจ้งลูกค้า (หรือติ๊กแจ้งลูกค้าออก)'; return; }
  stopVoice();
  const feeV = (document.getElementById('fFee') as HTMLInputElement | null)?.value.trim() ?? '';
  if (kind === 'service' && feeV !== '' && !(Number(feeV) >= 0 && Number(feeV) <= 1000000)) { $('fErr').textContent = 'เบี้ยเลี้ยงต้องเป็นจำนวนเงิน 0–1,000,000 บาท'; return; }
  const d = await call('/tickets', { kind, techIds, ...(techJob ? { techJob: true, branchId } : {}), ...(kind === 'service' && feeV !== '' ? { fee: Number(feeV) } : {}), customerId: customer, siteId, location: $('fLoc').value.trim(), subject: subj, category: cat || 'other',
    priority: document.querySelector<HTMLInputElement>('input[name=prio]:checked').value, desc: $('fDesc').value.trim(), photos: pending.create.map(p => PHOTOS[p]) }, 'fErr');
  if (!d) return;
  clearPending('create');
  notify(dispatchers().filter(x => x !== u.id), 'งานใหม่', `${subj} — ${custName(customer)}`, d.id);
  if (pDate) {   // วางนัดหมายในปฏิทินต่อทันที (งานสร้างแล้ว ถ้าตั้งนัดไม่สำเร็จให้แก้ในหน้างาน)
    if (!await call(`/tickets/${d.id}/schedule`, { date: pDate, from: pFrom, to: pTo }, 'fErr')) { const why = $('fErr').textContent; $('fErr').textContent = `สร้างงาน ${d.id} แล้ว แต่ตั้งนัดไม่สำเร็จ${why ? ` (${why})` : ''} — แก้วันและเวลาได้ในหน้างาน`; return; }
    calSel = pDate; calMonth = new Date(pDate.slice(0, 7) + '-01T00:00');
  }
  closeModal(); toast(`สร้างงาน ${d.id} แล้ว`);
  if (tellId) api(`/tickets/${tellId}/comments`, { text: onsiteMsg(pDate, pFrom, pTo), vis: 'public', photos: [] })
    .then(async r => { toast(lineSentMsg(r) || 'แจ้งลูกค้าแล้ว', 6000); await loadState(); renderAll(); })
    .catch(e => toast(`สร้างงานแล้ว แต่แจ้งลูกค้าไม่สำเร็จ: ${e.message}`, 8000));
  renderAll(); if (pDate && techIds.length) offerInvite(d.id); else openTicket(d.id);
}

/* ส่งข้อความในแชทงาน: ขึ้นในแชทและล้างช่องพิมพ์ทันที (ไม่รอ LINE/เซิร์ฟเวอร์) แล้วส่งเบื้องหลัง · ส่งไม่สำเร็จ = เอาข้อความชั่วคราวออกและคืนข้อความให้ในช่องพิมพ์ */
/* LINE เรียกคืนข้อความที่ส่งแล้วไม่ได้ → พักไว้ก่อนส่งจริง กดยกเลิกได้ในช่วงนี้
   shortcut: คิวอยู่ในหน้าเว็บ ปิดแอปก่อนครบเวลา = ไม่ได้ส่ง (มีคำเตือน) · ถ้าต้องการให้ส่งแน่นอนค่อยย้ายคิวไปเซิร์ฟเวอร์ */
const SEND_HOLD_MS = 8000;
const held = new Map<string, { tid: string; c: any; done: (ok: boolean) => void; timer: any }>();
const heldOf = (tid: string) => [...held.values()].filter(h => h.tid === tid).map(h => h.c);
const holdSend = (tid: string, c: any) => new Promise<boolean>(done => held.set(c.id, { tid, c, done, timer: setTimeout(() => { held.delete(c.id); done(true); }, SEND_HOLD_MS) }));
async function delOwnNote(tid: string, cid: string) {   // ลบบันทึกภายในของตัวเอง
  if (!confirm('ลบข้อความภายในนี้? ลบแล้วกู้คืนไม่ได้')) return;
  try { await api(`/tickets/${tid}/uncomment`, { commentId: cid }); toast('ลบข้อความแล้ว'); await loadState(); renderAll(); } catch (e) { toast(e.message); }
}
function cancelSend(key: string) { const h = held.get(key); if (!h) return; clearTimeout(h.timer); held.delete(key); h.done(false); }
addEventListener('beforeunload', e => { if (held.size) e.preventDefault(); });
async function sendChat(id: string, text: string, vis: string, photoIds: string[]) {
  const tk = tickets.find(x => x.id === id);
  const tmp: any = { id: 'tmp-' + Date.now(), by: currentUser.id, vis, text, at: new Date(), photos: photoIds.slice(), sending: true };
  const hold = !!tk?.line && vis === 'public' && isStaff(currentUser) && !lineSkip;   // บันทึกอย่างเดียว = ไม่มีอะไรให้ยกเลิก
  pending.cmt = []; cmtDraft = '';   // ห้ามใช้ clearPending: ลบข้อมูลรูปทิ้งก่อนส่ง
  const scroll = () => { const box = $('thread') || document.querySelector('.thread'); if (box) box.scrollTop = box.scrollHeight; };
  if (hold) {
    tmp.held = true;
    const wait = holdSend(id, tmp); renderAll(); scroll();
    if (!await wait) { cmtDraft = text + (cmtDraft ? '\n' + cmtDraft : ''); pending.cmt = photoIds.slice(); toast('ยกเลิกแล้ว — ลูกค้าไม่ได้รับข้อความ'); renderAll(); return null; }
    tmp.held = false;
  }
  tk?.comments.push(tmp); renderAll(); scroll();
  try {
    const skip = lineSkip && !!tk?.line && vis === 'public'; lineSkip = false;
    const d = await api(`/tickets/${id}/comments`, { text, vis, photos: photoIds.map(p => PHOTOS[p]), ...(skip ? { lineSkip: true } : {}) });
    const lineMsg = lineSentMsg(d);
    toast(lineMsg || (vis === 'internal' ? 'บันทึกภายในแล้ว' : 'ส่งข้อความแล้ว'), d.line && d.line !== 'sent' ? 8000 : undefined);
    await loadState(); renderAll();
    return d;
  } catch (e) {
    if (tk) tk.comments = tk.comments.filter(c => c !== tmp);
    cmtDraft = text + (cmtDraft ? '\n' + cmtDraft : ''); toast(e.message); renderAll(); return null;
  }
}
async function addComment(id) {
  const text = $('newCmt').value.trim();
  const vis = currentUser.role === 'customer' ? 'public' : cmtVis;
  if ((!text && !pending.cmt.length) || !canComment(currentUser, vis)) return;
  stopVoice();
  await sendChat(id, text, vis, pending.cmt.slice());
}
async function addWorklog(id) {
  const tk = tickets.find(x => x.id === id), text = $('newWl').value.trim();
  if ((!text && !pending.wl.length) || !canAddWorklog(currentUser, tk)) return;
  if (!await call(`/tickets/${id}/worklog`, { text, photos: pending.wl.map(p => PHOTOS[p]) })) return;
  clearPending('wl');
  toast('บันทึกการทำงานแล้ว'); renderAll();
}

/* ---------- Modal ---------- */
let modalReturn = null;
/* หน้าต่างป๊อปอัปเปิดอยู่: หน้าด้านหลังกดหรือกด Tab เข้าไม่ได้ (โปรแกรมอ่านจอก็ข้ามไป) */
const setBackInert = (on: boolean) => ['screen', 'tabbar', 'fab'].forEach(id => { const el = document.getElementById(id); if (el) on ? el.setAttribute('inert', '') : el.removeAttribute('inert'); });
function openModal(html) {
  stopVoice();
  if (!$('modal').classList.contains('open')) modalReturn = document.activeElement;
  $('modalCard').classList.remove('rfm'); $('modalCard').innerHTML = html; setBackInert(true); $('modal').classList.add('open'); $('modal').setAttribute('aria-hidden', 'false'); $('modalCard').scrollTop = 0;
  $('modalCard').setAttribute('aria-label', $('modalCard').querySelector('h3')?.textContent || 'หน้าต่าง');
  /* ย้ายโฟกัสเข้าหน้าต่างให้ผู้ใช้คีย์บอร์ด/โปรแกรมอ่านจอ — ใช้ปุ่มปิด เพื่อไม่ให้คีย์บอร์ดมือถือเด้ง */
  ($('modalCard').querySelector('.xbtn') || $('modalCard').querySelector('button'))?.focus({ preventScroll: true });
  syncHistory();
}
function closeModal() {
  if (modalLock) return; devCid = null;   // หน้าต่าง "ต้องส่งอีเมลยืนยัน" ปิดไม่ได้จนกว่าจะกดส่ง
  stopVoice(); $('modal').classList.remove('open'); $('modal').setAttribute('aria-hidden', 'true'); setBackInert(false); syncHistory();
  if (modalReturn?.isConnected) modalReturn.focus({ preventScroll: true }); modalReturn = null;
  setTimeout(mailGateSoon, 400);
}
/* โฟกัสช่องแรกเฉพาะบนคอมพิวเตอร์ — บนมือถือไม่เด้งคีย์บอร์ดบังฟอร์ม */
function focusLater(id) { if (matchMedia('(pointer:fine)').matches) setTimeout(() => $(id)?.focus(), 60); }

/* ---------- เอกสาร (ใบรายงาน / รายงานสรุป) — พิมพ์หรือบันทึกเป็น PDF ได้ ---------- */
function openDoc(title, html, extra = '') {
  $('doc').innerHTML = `<div class="doc-bar"><button class="ibtn" onclick="closeDoc()" aria-label="กลับ">${ic('back', 22, 2)}</button><b>${esc(title)}</b><span class="sp"></span>${extra}
    <button class="btn primary sm" onclick="window.print()">${ic('print', 16, 2)}บันทึกเป็น PDF</button></div>
    <div class="doc-scroll" tabindex="0" aria-label="เนื้อหาเอกสาร"><article class="paper">${html}</article></div>`;
  $('doc').classList.add('open'); $('doc').setAttribute('aria-hidden', 'false'); $('doc').querySelector('.doc-scroll').scrollTop = 0;
  document.title = title; syncHistory();
}
function closeDoc() { $('doc').classList.remove('open', 'bigcal'); $('doc').setAttribute('aria-hidden', 'true'); document.title = 'Guru IT Service Desk'; syncHistory(); }
const paperHead = (title, en, right) => `<header class="p-head"><img src="img/logo-old.png" class="p-logo" alt="Guru IT Solution Co., Ltd." width="150" height="44">
  <div class="p-title"><h1>${title}</h1><small>${en}</small>${right || ''}</div></header>`;

/* หัวหน้าทีม/ผู้ดูแล: ส่งใบรายงาน (รวมเช็กลิสต์) ถึงหัวหน้าพนักงานของบริษัททางอีเมล */
/* ส่งจากอีเมลของตัวเอง: เปิดโปรแกรมอีเมลของช่าง (Outlook ฯลฯ) พร้อมผู้รับ หัวข้อ และเนื้อหา — ลายเซ็นและกล่องจดหมายเป็นของช่างเอง
   ผู้รับกติกาเดียวกับเซิร์ฟเวอร์: งานแจ้งเหตุ → ผู้แจ้ง · งาน MA → หัวหน้าพนักงาน (ไม่มี → อีเมลบริษัท)
   shortcut: mailto แนบไฟล์ไม่ได้ — กด "บันทึกเป็น PDF" แล้วแนบเองก่อนส่ง */
/* PDF + ร่างอีเมลแนบไฟล์: วาดใบรายงานเป็นภาพ A4 (html2canvas) → PDF (jsPDF) → ห่อเป็น .eml ที่มีหัว X-Unsent: 1
   ดับเบิลคลิกไฟล์ .eml แล้ว Outlook บนเครื่องเปิดเป็นร่างพร้อมผู้รับ หัวข้อ เนื้อหา และ PDF — ช่างกดส่งเอง
   shortcut: PDF เป็นภาพ (เลือกคัดลอกข้อความไม่ได้) และโหลดไลบรารีจาก cdnjs ตอนกดครั้งแรก (ต้องมีอินเทอร์เน็ต) — ย้ายไปสร้างฝั่งเซิร์ฟเวอร์เมื่อต้องการข้อความในไฟล์ */
const loadScript = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => no(new Error('โหลดตัวสร้าง PDF ไม่ได้ (ต้องต่ออินเทอร์เน็ต)')); document.head.appendChild(e); });
/* ถ้อยคำอังกฤษทางการสำหรับ PDF (พจนานุกรมหน้าจอใช้คำสั้นสำหรับ UI) — แทนที่เฉพาะข้อความทั้งก้อนที่ตรงกัน */
const FORMAL_EN = [[/^What was done$/, 'Details of Work Performed'], [/^Start work$/, 'Work Commenced'], [/^Photos$/, 'Photographic Documentation'], [/^Technician · /, 'Service Engineer · '], [/^Reported issue$/, 'Reported Issue']];
function formalEN(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) nodes.push(n);
  for (const n of nodes) { const v = n.nodeValue.trim(); for (const [re, to] of FORMAL_EN as [RegExp, string][]) if (re.test(v)) { n.nodeValue = n.nodeValue.replace(v, v.replace(re, to)); break; } }
}
/* ฟอนต์ Prompt โหลดแบบ lazy: fonts.ready ไม่รอฟอนต์ที่ยังไม่เคยถูกเรียก → ต้องสั่งโหลดทุกน้ำหนักก่อนวาด ไม่งั้นวัดความกว้างด้วยฟอนต์สำรองแล้วตัวอักษรเบียดกัน */
/* html2canvas จัดวางตัวอักษรในสำเนาเอกสาร (iframe) ที่ฟอนต์ยังไม่โหลด → ใช้ฟอนต์สำรองที่แคบกว่าวัดตำแหน่ง แต่วาดด้วย Prompt ที่กว้างกว่า = ไทย/อังกฤษเบียดทับกัน → ต้องรอให้สำเนาโหลดฟอนต์ครบก่อนจัดวาง */
let pdfFontCss: Promise<string> | null = null;
const getPdfFontCss = () => pdfFontCss ||= (async () => {
  const css = await (await fetch('css/prompt.css')).text(), urls = [...new Set([...css.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]))];
  let out = css;
  for (const u of urls) {
    const buf = new Uint8Array(await (await fetch('css/' + u)).arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    out = out.split(`url(${u})`).join(`url(data:font/woff2;base64,${btoa(bin)})`);
  }
  return out;
})().catch(e => { pdfFontCss = null; throw e; });
const cloneFonts = async (doc: Document) => { try { const st = doc.createElement('style'); st.textContent = await getPdfFontCss(); doc.head.appendChild(st);
  await Promise.all([400, 500, 600, 700].flatMap(w => ['Thai ก', 'Latin Aa'].map(t => doc.fonts.load(`${w} 16px Prompt`, t)))); await doc.fonts.ready; await new Promise(r => setTimeout(r, 100)); } catch {} };
const loadFonts = async () => { try { await Promise.all([400, 500, 600, 700].flatMap(w => ['Thai ก', 'Latin Aa'].map(t => document.fonts.load(`${w} 16px Prompt`, t)))); await document.fonts.ready; } catch {} };
async function htmlToPdf(html: string): Promise<ArrayBuffer> {
  if (!window.html2canvas) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased;font-kerning:normal;letter-spacing:.01px';   // letter-spacing≠0 → html2canvas วาดทีละตัวด้วยความกว้างจริงของฟอนต์ ไม่ยึดตำแหน่งคำจากการจัดวางของเบราว์เซอร์ (ที่ปัดเศษแล้วเบียด) — ทดสอบจำลองจอซูม 150% แล้วช่องไฟถูกต้อง
  //    // Windows/จอซูม 125–150%: เปิดตำแหน่งตัวอักษรแบบเศษพิกเซล ไม่งั้น html2canvas วัดช่องไฟแคบกว่าที่วาด = ตัวเบียดทับ
  stage.innerHTML = `<article class="paper" style="box-shadow:none;margin:0;max-width:none;padding:28px 32px">${html}</article>`;
  document.body.appendChild(stage);
  try {
    await loadFonts();
    // รูป (เช่น ลายเซ็นที่โหลดจาก /api) ต้องโหลดเสร็จก่อนวาดลง PDF
    await Promise.all([...stage.querySelectorAll('img')].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
    // ไม่ให้การ์ด/หัวข้อ (.keep) คร่อมรอยตัดหน้า: ถ้าจะคร่อมให้ดันลงหน้าถัดไป
    const pageCss = 277 * 794 / 190;
    stage.querySelectorAll<HTMLElement>('.keep').forEach(el => {
      const top = el.offsetTop, bot = top + el.offsetHeight;
      if (Math.floor(top / pageCss) !== Math.floor((bot - 1) / pageCss) && el.offsetHeight < pageCss) el.style.marginTop = `${pageCss - (top % pageCss)}px`;
    });
    const cv = await html2canvas(stage, { scale: 2, backgroundColor: '#fff', useCORS: true, onclone: cloneFonts });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 190, H = 277, pxMm = cv.width / W, slice = Math.floor(H * pxMm);
    for (let y = 0, p = 0; y < cv.height; y += slice, p++) {
      const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.min(slice, cv.height - y);
      part.getContext('2d').drawImage(cv, 0, y, cv.width, part.height, 0, 0, cv.width, part.height);
      if (p) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 10, 10, W, part.height / pxMm);
    }
    return pdf.output('arraybuffer');
  } finally { stage.remove(); }
}
/* ตัดหน้า PDF ระหว่างแถว ไม่ผ่ากลางแถวตาราง/หัวข้อ/ช่องเซ็น: ดันสิ่งที่คร่อมเส้นหน้าไปขึ้นหน้าใหม่ (แถวตารางแทรกแถวเว้นว่าง) · หัวข้อติดไปกับเนื้อหาถัดไป */
function keepRows(stage: HTMLElement, pageCss: number) {
  const w = stage.getBoundingClientRect().width; if (w > 100) pageCss = 277 * w / 190;   // PDF ยืดความกว้างจริงของภาพเต็ม 190 มม. → ความสูงหน้าคิดจากความกว้างจริงในสำเนา
  const els = [...stage.querySelectorAll<HTMLElement>('tr, h2, .p-text, .p-signs, .p-note, .p-foot, .csr-note, .csr-sign, .csr-foot, .csr-h')];
  for (const el of els) {
    const st = stage.getBoundingClientRect().top, r = el.getBoundingClientRect(), top = r.top - st;
    const tail = el.tagName === 'H2' ? 90 : 0, bottom = r.bottom - st + tail, end = (Math.floor(top / pageCss) + 1) * pageCss;
    if (bottom <= end - 4 || r.height + tail > pageCss * 0.6 || top % pageCss < 8) continue;
    const push = end - top + 12;
    if (el.tagName === 'TR') { const sp = document.createElement('tr'); sp.innerHTML = `<td colspan="20" style="height:${push}px;padding:0;border:0;background:#fff"></td>`; el.before(sp); }
    else el.style.marginTop = `${(parseFloat(getComputedStyle(el).marginTop) || 0) + push}px`;
  }
}
function blankCanvas(c: HTMLCanvasElement) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 4 * 7) if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) return false;
  return true;
}
async function reportPdf(tk, l = 'th') {
  if (!window.html2canvas) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  // สร้างเนื้อหาเป็นภาษา l แบบซิงโครนัส (ไม่แตะภาษาของหน้าจอ): ตัวเลข/วันที่ใช้โลแคล l · ใบรายงานทั่วไปแปลด้วยพจนานุกรม · ข้อความที่ช่างพิมพ์เองคงเดิม
  locOverride = l === 'en' ? 'en-GB' : 'th-TH';
  let html; try { html = reportHtml(tk, l); } finally { locOverride = null; }
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased;font-kerning:normal;letter-spacing:.01px';   // letter-spacing≠0 → html2canvas วาดทีละตัวด้วยความกว้างจริงของฟอนต์ ไม่ยึดตำแหน่งคำจากการจัดวางของเบราว์เซอร์ (ที่ปัดเศษแล้วเบียด) — ทดสอบจำลองจอซูม 150% แล้วช่องไฟถูกต้อง
  //    // Windows/จอซูม 125–150%: เปิดตำแหน่งตัวอักษรแบบเศษพิกเซล ไม่งั้น html2canvas วัดช่องไฟแคบกว่าที่วาด = ตัวเบียดทับ
  stage.innerHTML = `<article class="paper" style="box-shadow:none;margin:0;max-width:none;padding:28px 32px">${html}</article>`;
  document.body.appendChild(stage);
  try {
    if (l === 'en') { translateTree(stage, true); formalEN(stage); }
    await loadFonts();
    // รูปประกอบ (หน้าถัดไปในใบรายงาน MA) ต้องขึ้นต้นที่หน้าใหม่ ไม่ใช่ต่อท้ายหน้าแรกแล้วถูกตัดกลางรูป
    const pageCss = 277 * 794 / 190, nb = stage.querySelector<HTMLElement>('.p-newpage');
    if (nb) nb.style.marginTop = `${(pageCss - (nb.offsetTop % pageCss)) % pageCss}px`;
    // ตัดหน้าระหว่างแถว: วัดในสำเนาที่ html2canvas วาดจริง (ใช้ฟอนต์ PDF แถวสูงไม่เท่าหน้าจอ)
    const cv = await html2canvas(stage, { scale: 2, backgroundColor: '#fff', useCORS: true, onclone: async (doc: Document, el: HTMLElement) => { await cloneFonts(doc); keepRows(el, pageCss); } });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 190, H = 277, pxMm = cv.width / W, slice = Math.floor(H * pxMm);
    for (let y = 0, p = 0; y < cv.height; y += slice, p++) {
      const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.min(slice, cv.height - y);
      part.getContext('2d').drawImage(cv, 0, y, cv.width, part.height, 0, 0, cv.width, part.height);
      if (p && blankCanvas(part)) break;   // ส่วนท้ายที่เหลือเป็นแค่ขอบขาว: ไม่ต้องขึ้นหน้าว่าง
      if (p) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 10, 10, W, part.height / pxMm);
    }
    return pdf.output('arraybuffer');
  } finally { stage.remove(); }
}
const b64 = u8 => { let b = ''; for (let i = 0; i < u8.length; i += 0x8000) b += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(b); };
const wrap76 = t => t.replace(/.{76}/g, '$&\r\n');
/* หลังจบงาน ช่าง "ต้อง" กด "ส่งอีเมลยืนยัน" ทุกครั้ง: แนบ PDF ภาษาอังกฤษ 1 ไฟล์ — ระบบเลือกทางเอง:
   มือถือ → เมนูแชร์ของเครื่อง · คอม Windows → ตัวช่วยเปิดร่างใน Outlook คลาสสิก (ลายเซ็น + แนบไฟล์) · อื่นๆ → ไฟล์ร่าง .eml · "Outlook เว็บ" เป็นทางสำรอง
   shortcut: ระบบรู้แค่ว่ากดปุ่ม ไม่รู้ว่าช่างกดส่งจริงในแอปอีเมลหรือไม่ (ส่งจากกล่องของช่างเอง) */
const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
const pdfBlob = buf => new Blob([buf], { type: 'application/pdf' });
/* ข้อความอีเมลเป็น HTML แบบทางการ (กติกาเดียวกับตัวช่วย Outlook): ย่อหน้า "หัวข้อ: ค่า" = กล่องรายละเอียด · บรรทัดสั้น ๆ ไม่มีเครื่องหมาย = หัวข้อย่อย */
/* เนื้อเมล HTML แบบตาราง (Outlook Classic ใช้เครื่องมือ Word แสดงผล: ไม่รู้จัก max-width/กล่อง div จึงใช้ตารางกว้างคงที่ 600px + ขนาดตัวอักษรเป็น pt) */
/* ภาษาไทยในเนื้อเมล: ไม่กำหนดฟอนต์ = Outlook ใช้ฟอนต์ไทยเริ่มต้นตัวใหญ่กว่าอังกฤษ → ใช้ Leelawadee UI (คู่กับ Segoe UI) ขนาด 9pt · ข้อความไทยอยู่ในเนื้อหาเท่านั้น ไม่อยู่ในแท็ก */
const thaiFont = (html: string, pt = 9) => html.replace(/[฀-๿]+(?:[ ]+[฀-๿]+)*/g, m => `<span lang="TH" style="font-family:'Leelawadee UI',Tahoma,sans-serif;font-size:${pt}pt;mso-bidi-font-family:'Leelawadee UI';mso-bidi-font-size:${pt}pt">${m}</span>`);
// ลิงก์ยาวในเมล → ข้อความสั้นกดได้ (ลิงก์ค้นหา Google Maps จากที่อยู่ภาษาไทยยาวหลายร้อยตัวอักษร)
const mailLink = (u: string) => `<a href="${u}">${/google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(u) ? 'View location on Google Maps' : u.length > 60 ? u.slice(0, 57) + '…' : u}</a>`;
function bodyHtml(text: string, title = '', logoSrc = 'cid:guru-logo') {
  const F = "font-family:Calibri,'Segoe UI',Arial,sans-serif";
  const isKV = (l: string) => /^[A-Za-z][A-Za-z .\/]{1,28}:\s/.test(l);
  const hl = (t: string) => esc(t).replace(/https?:\/\/[^\s<]+/g, mailLink).replace(/==(.+?)==/g, '<span style="background:#FFF3A3;color:#111827;font-weight:bold;padding:1px 4px">$1</span>');   // ==ข้อความ== = ไฮไลต์ (ช่วงวันที่ · ยอดรวม)
  const kv = (ls: string[]) => `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%">${ls.map(l => { const i = l.indexOf(':'); return `<tr><td width="120" valign="top" style="width:120px;padding:5px 10px 5px 0;color:#6b7480;font-size:9.5pt;border-bottom:1px solid #eceff3;${F}">${esc(l.slice(0, i))}</td><td valign="top" style="padding:5px 0;color:#111827;font-size:9.5pt;font-weight:bold;border-bottom:1px solid #eceff3;${F}">${hl(l.slice(i + 1).trim())}</td></tr>`; }).join('')}</table>`;
  const head = (s: string) => `<p style="margin:14px 0 4px;font-size:8.5pt;font-weight:bold;letter-spacing:.5px;color:#0f2a5c;${F}">${esc(s.toUpperCase())}</p>`;
  const parts = text.split(/\n[ \t]*\n/).map(para => {
    const ls = para.split('\n');
    if (ls.every(isKV)) return kv(ls);
    if (ls[0].length <= 28 && !/[,.:]/.test(ls[0])) return head(ls[0]) + (ls.slice(1).length ? (ls.slice(1).every(isKV) ? kv(ls.slice(1)) : `<p style="margin:0 0 10px;font-size:10pt;${F}">${ls.slice(1).map(esc).join('<br>')}</p>`) : '');
    return `<p style="margin:0 0 10px;font-size:10pt;line-height:1.45;${F}">${ls.map((l, k) => (k === 0 && /^Dear /.test(l) ? `<b>${esc(l)}</b>` : (k === 1 && /^Best regards,$/.test(ls[0]) ? `<b>${esc(l)}</b>` : hl(l)))).join('<br>')}</p>`;
  });
  const m = /^Service Report (\S+) — ([^·]*)/.exec(title), pj = /^Project Progress Report — (.*)$/.exec(title), bannerTitle = m ? `${m[2].trim()} Report` : pj ? 'Project Progress Report' : /^Work Report — /.test(title) ? 'Work Report' : title, ref = m ? m[1] : pj ? pj[1] : '';
  const banner = bannerTitle ? `<tr><td style="padding:6px 24px 0"><table width="100%" cellpadding="0" cellspacing="0" bgcolor="#0668d3" style="width:100%;background:#0668d3"><tr><td align="center" style="padding:12px 10px 12px;${F};font-size:13pt;font-weight:bold;color:#ffffff">${esc(bannerTitle)}${ref ? `<br><table cellpadding="0" cellspacing="0" align="center" style="margin-top:6px"><tr><td bgcolor="#ffffff" style="padding:3px 14px;background:#ffffff;color:#0668d3;font-size:9pt;font-weight:bold;${F}">${esc(ref)}</td></tr></table>` : ''}</td></tr></table></td></tr>` : '';
  return `<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f5f8" style="width:100%;background:#f3f5f8"><tr><td align="center" style="padding:14px 8px">
  <table width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:600px;background:#ffffff">
    <tr><td align="center" style="padding:16px 20px 4px"><img src="${logoSrc}" alt="Guru IT Solution" width="116" height="34" style="width:116px;height:34px;border:0"></td></tr>
    ${banner}
    <tr><td style="padding:14px 24px 6px;${F};color:#1f2937">${thaiFont(parts.join(''))}</td></tr>
    <tr><td style="padding:0 24px 14px"><table width="100%" cellpadding="0" cellspacing="0" style="width:100%"><tr><td style="border-top:1px solid #eceff3;padding-top:8px;font-size:8pt;color:#8a929e;text-align:center;${F}"><b style="color:#0f2a5c">Guru IT Solution Co., Ltd.</b> · 206/120 Metro Park Sathorn-Kanlapaphruek Village, Bang Wa, Phasi Charoen, Bangkok 10160<br>Tel 02 114 7328 · Support@guru-itsolution.com · www.guru-itsolution.com</td></tr></table></td></tr>
  </table></td></tr></table>`;
}
/* ดาวน์โหลดร่าง .eml แล้วสั่งเปิดใน Outlook คลาสสิกอัตโนมัติผ่านตัวช่วย (รุ่น 7+) · ไม่มีตัวช่วยรุ่นใหม่ → คืน false (ให้ผู้ใช้ดับเบิลคลิกไฟล์เอง) */
function deliverEml(blob: Blob, name: string, onOpen: (() => void) | null, onFail: (why?: string) => void): boolean {
  saveBlob(blob, name);
  if (/Windows/.test(navigator.userAgent) && !isPhone() && helperV() >= 7 && !EMBEDDED) {   // openeml มีตั้งแต่ตัวช่วยรุ่น 7 — รุ่นเก่ากว่ารุ่นล่าสุดก็เปิดได้ (ไม่ต้องรออัปเดต)
    toast('กำลังเปิด Outlook…', 6000);
    launchHelper(`guru-outlook://openeml?file=${encodeURIComponent(name)}`, onOpen, onFail);
    return true;
  }
  return false;
}
/* ร่างอีเมล .eml (Outlook Classic เปิดด้วยดับเบิลคลิก): เนื้อหา HTML แบบมีแบรนด์ (โลโก้ฝังในตัวเมล · แถบหัวเรื่อง · ตารางรายละเอียด) + แนบ PDF ได้ + ส่วนปฏิทิน (คำเชิญนัดประชุม) ได้ */
let logoCache = '';
async function logoB64() { if (!logoCache) logoCache = b64(new Uint8Array(await (await fetch('img/logo.png')).arrayBuffer())); return logoCache; }
/* ลายเซ็นท้ายเมล (ไฟล์ .eml ไม่มีลายเซ็นอัตโนมัติของ Outlook): ชื่อจริงผู้ส่ง · บริษัท · เบอร์โทร · อีเมล */
function sigText() {
  const u = currentUser, me = users[u.id] ?? u, latinS = v => !!v && /^[\x20-\x7E]+$/.test(v);
  const name = me.engName || (latinS(me.name) ? me.name : '') || me.name;
  return ['Best regards,', name, 'Guru IT Solution Co., Ltd.', ...(me.phone ? [`Tel ${me.phone}`] : []), ...(me.email ? [me.email] : [])].join('\n');
}
async function composeEml(d0, files: { name: string; buf: ArrayBuffer }[] = [], ics = '') {
  const d = d0;   // ไม่ใส่ลายเซ็นเอง: Outlook ใส่ลายเซ็นของแต่ละคนให้อยู่แล้ว (ตั้งที่ ไฟล์ > ตัวเลือก > อีเมล > ลายเซ็น)
  const logo = await logoB64().catch(() => ''), id = Date.now().toString(36), mix = `=_m_${id}`, rel = `=_r_${id}`, alt = `=_a_${id}`, u = (s: string) => b64(new TextEncoder().encode(s));
  const txt = (type: string, s: string) => [`Content-Type: ${type}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', wrap76(u(s))];
  return ['X-Unsent: 1', `To: ${d.to}`, ...(d.cc ? [`Cc: ${d.cc}`] : []), `Subject: =?UTF-8?B?${u(d.subject)}?=`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${mix}"`, '',
    `--${mix}`, `Content-Type: multipart/related; boundary="${rel}"`, '',
    `--${rel}`, `Content-Type: multipart/alternative; boundary="${alt}"`, '',
    `--${alt}`, ...txt('text/plain', d.body.replace(/==(.+?)==/g, '$1')),
    `--${alt}`, ...txt('text/html', d.html || bodyHtml(d.body, d.subject)),
    ...(ics ? [`--${alt}`, ...txt('text/calendar; method=REQUEST', ics)] : []), `--${alt}--`,
    ...(logo ? [`--${rel}`, 'Content-Type: image/png; name="guru-it-logo.png"', 'Content-Transfer-Encoding: base64', 'Content-ID: <guru-logo>', 'Content-Disposition: inline; filename="guru-it-logo.png"', '', wrap76(logo)] : []), `--${rel}--`,
    ...files.flatMap(f => [`--${mix}`, `Content-Type: application/pdf; name="${f.name}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${f.name}"`, '', wrap76(b64(new Uint8Array(f.buf)))]), `--${mix}--`, ''].join('\r\n');
}
/* บันทึกว่าช่างกดส่งอีเมลยืนยันแล้ว (ปลดล็อกหน้าต่างบังคับ) — ใช้ได้เมื่อรัน migration 008 */
async function markMailed(id) {
  if (!mailGateOn) return;
  try { await api(`/tickets/${id}/mailed`, {}); await loadState(); } catch (e) { toast(e.message); return; }
  if (modalLock) { modalLock = false; closeModal(); }
  renderAll();
}
/* มือถือ: ส่งใบรายงานผ่านหน้าต่างแชร์ของเครื่อง (เลือก Outlook) แนบ PDF ได้
   navigator.share ต้องถูกเรียกทันทีที่ผู้ใช้แตะปุ่ม — ถ้ารอสร้าง PDF (โหลดไลบรารี + เรนเดอร์ หลายวินาที) ก่อน เบราว์เซอร์จะปฏิเสธ (NotAllowedError) และ Outlook ไม่เด้ง
   จึงสร้าง PDF ไว้ล่วงหน้า (mailPdfCache) แล้วให้ผู้ใช้แตะปุ่ม "ส่งทาง Outlook" อีกครั้งที่เรียกแชร์ทันที */
const mailPdfCache: Record<string, ArrayBuffer> = {}, mailPdfBusy: Record<string, Promise<ArrayBuffer>> = {};
const mailKey = tk => `${tk.id}|${tk.report.no}|${JSON.stringify(tk.report).length}`;
function prefetchMailPdf(id: string): Promise<ArrayBuffer> {
  const tk = tickets.find(x => x.id === id); if (!tk?.report) return Promise.reject(new Error('ยังไม่มีใบรายงาน'));
  const k = mailKey(tk);
  if (mailPdfCache[k]) return Promise.resolve(mailPdfCache[k]);
  return mailPdfBusy[k] ||= reportPdf(tk, 'en').then(buf => (mailPdfCache[k] = buf)).finally(() => { delete mailPdfBusy[k]; });
}
/* มือถือ: การแชร์/mailto ไม่ผ่านลายเซ็นของ Outlook (ลายเซ็นใส่ให้เฉพาะ Outlook บนคอมตอนเปิดร่าง) → ต่อท้ายลายเซ็นข้อความล้วนให้เอง */
const phoneSig = () => ['', 'Best Regards,', 'Guru IT Solution Co., Ltd.', '206/120 Metro Park Sathorn-Kanlapaphruek Village, Bang Wa, Phasi Charoen, Bangkok 10160', 'Tel: 02 114 7328 Ext. 101', 'Email: Helpdesk1@guru-itsolution.com', 'Web: www.guru-itsolution.com'].filter((x, i) => i < 2 || x).join('\n');
const pdfName = (tk, stamp = false) => `Service-Report_${tk.report.no}_${(enCust(tk.customer).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'Customer')}${stamp ? '_' + new Date().toTimeString().slice(0, 5).replace(':', '') + String(Date.now() % 100).padStart(2, '0') : ''}.pdf`;
function shareMailNow(id: string) {   // เรียกตรงจากการแตะปุ่มเท่านั้น: ห้ามมี await ก่อน navigator.share
  const tk = tickets.find(x => x.id === id), d = mailDraft(id), buf = tk?.report && mailPdfCache[mailKey(tk)];
  if (!d || !buf) return mailPhoneReady(id);
  const name = pdfName(tk), list = [new File([buf], name, { type: 'application/pdf' })];
  if (!navigator.share || !navigator.canShare?.({ files: list })) { saveBlob(pdfBlob(buf), name); mailtoReport(id); toast('แนบไฟล์ PDF ที่ดาวน์โหลดในอีเมล'); return markMailed(id); }
  return navigator.share({ files: list, title: d.subject, text: `${d.body}\n${phoneSig()}\n\nถึง: ${d.to}${d.cc ? `\nสำเนา: ${d.cc}` : ''}` })
    .then(() => markMailed(id))
    .catch(e => { if (e?.name === 'AbortError') return; mailPhoneReady(id, `เปิดหน้าต่างแชร์ไม่ได้ (${e?.name || 'error'}) — ดาวน์โหลด PDF แล้วแนบในอีเมลเอง หรือส่งโดยไม่แนบไฟล์`); });
}
async function mailPhoneReady(id: string, note = '') {
  logoB64().catch(() => {});   // เตรียมโลโก้ไว้ใส่ในเนื้อเมลที่คัดลอก
  const tk = tickets.find(x => x.id === id), d = mailDraft(id); if (!tk || !d) return;
  const head = `<div class="mh"><h3>ส่งอีเมลยืนยัน</h3>${modalLock ? '' : xbtn()}</div>`;
  if (!mailPdfCache[mailKey(tk)]) {
    openModal(`${head}<p class="hint" role="status">กำลังเตรียมใบรายงาน (PDF)… รอสักครู่ แล้วกดปุ่มส่ง</p>`);
    try { await prefetchMailPdf(id); } catch (e) { openModal(`${head}<p class="err">สร้าง PDF ไม่ได้: ${esc(e.message)}</p><div class="row end"><button class="btn primary" onclick="sendPlain('${id}')">ส่งโดยไม่แนบไฟล์</button></div>`); return; }
  }
  openModal(`${head}<p class="hint">เตรียมใบรายงาน (PDF) พร้อมแล้ว กดปุ่มด้านล่าง เลือก <b>Outlook</b> ในหน้าต่างแชร์ แล้วใส่ผู้รับตามด้านล่าง (สำเนา Support ใส่อัตโนมัติไม่ได้ ใส่เองในช่องสำเนา)</p>
    ${note ? `<p class="err">${esc(note)}</p>` : ''}
    <div class="card"><small>ผู้รับ</small><br><b style="word-break:break-all">${esc(d.to)}</b>${d.cc ? `<br><small>สำเนา: ${esc(d.cc)}</small>` : ''}</div>
    <div class="row end"><button class="btn" onclick="copyMailTo('${id}')">คัดลอกผู้รับ</button><button class="btn" onclick="shareMailNow('${id}')">ส่งแบบข้อความ</button><button class="btn primary" onclick="shareBrandedNow('${id}')">${ic('send', 16, 2)}ส่งแบบมีแบรนด์</button></div>
    <p class="hint">"ส่งแบบมีแบรนด์" = เนื้อเมลเหมือนบนคอม (โลโก้ ตาราง ลายเซ็น): แอปจะคัดลอกเนื้อเมลให้ แล้วเปิดหน้าต่างแชร์ เลือก Outlook แนบ PDF ให้เอง แตะค้างที่ช่องข้อความ เลือก "วาง"</p>
    <p class="hint" style="text-align:center"><a class="lnk" onclick="mailDownloadPdf('${id}')">ดาวน์โหลด PDF</a> · <a class="lnk" onclick="sendPlain('${id}')">ส่งโดยไม่แนบไฟล์</a></p>`);
}
/* มือถือ: ส่งเมลแบบมีแบรนด์เหมือนบนคอม — คัดลอกเนื้อเมล (HTML: โลโก้ แถบหัวเรื่อง ตาราง ลายเซ็น) ไว้ในคลิปบอร์ด แล้วเปิดหน้าต่างแชร์พร้อม PDF · ผู้ใช้เลือก Outlook แล้วแตะค้างช่องข้อความ → วาง
   (ต้องเรียกตรงจากการแตะปุ่ม: คัดลอกและแชร์ในจังหวะเดียวกัน ห้ามมี await) */
function shareBrandedNow(id: string) {
  const tk = tickets.find(x => x.id === id), d = mailDraft(id), buf = tk?.report && mailPdfCache[mailKey(tk)];
  if (!d || !buf) return mailPhoneReady(id);
  const html = bodyHtml(d.body, d.subject, logoCache ? `data:image/png;base64,${logoCache}` : `${location.origin}/img/logo.png`);
  try {
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([d.body], { type: 'text/plain' }) })])
      .then(() => toast('คัดลอกเนื้อเมลแล้ว — ในอีเมลแตะค้างที่ช่องข้อความแล้วเลือก "วาง"', 9000), () => toast('คัดลอกเนื้อเมลไม่ได้ — ใช้ปุ่ม "ส่งแบบข้อความ" แทน', 7000));
  } catch { toast('เบราว์เซอร์นี้คัดลอกเนื้อเมลแบบจัดรูปแบบไม่ได้ — ใช้ปุ่ม "ส่งแบบข้อความ" แทน', 7000); return; }
  const name = pdfName(tk), list = [new File([buf], name, { type: 'application/pdf' })];
  if (!navigator.share || !navigator.canShare?.({ files: list })) { saveBlob(pdfBlob(buf), name); toast('คัดลอกเนื้อเมลแล้ว และดาวน์โหลด PDF — เปิดอีเมล วางเนื้อเมล แล้วแนบ PDF', 9000); return markMailed(id); }
  return navigator.share({ files: list, title: d.subject }).then(() => markMailed(id))
    .catch(e => { if (e?.name === 'AbortError') return; mailPhoneReady(id, `เปิดหน้าต่างแชร์ไม่ได้ (${e?.name || 'error'})`); });
}
function copyMailTo(id: string) { const d = mailDraft(id); if (d) navigator.clipboard?.writeText(d.to).then(() => toast('คัดลอกอีเมลผู้รับแล้ว'), () => toast('คัดลอกไม่ได้ — จดผู้รับจากหน้าจอ')); }
function mailDownloadPdf(id: string) { const tk = tickets.find(x => x.id === id), buf = tk?.report && mailPdfCache[mailKey(tk)]; if (buf) { saveBlob(pdfBlob(buf), pdfName(tk)); toast('ดาวน์โหลด PDF แล้ว'); } }
async function sendConfirmMail(id, web: boolean | 'helper' = false) {
  const tk = tickets.find(x => x.id === id), d = mailDraft(id);
  if (!d) return;
  if (isPhone() && !web) return mailPdfCache[mailKey(tk)] ? shareBrandedNow(id) : mailPhoneReady(id);   // มือถือ: แชร์ต้องเรียกทันทีที่แตะ
  toast('กำลังเตรียมอีเมลและ PDF…');
  try {
    const no = tk.report.no, stamp = Date.now().toString(36);
    // แนบไฟล์เดียวเป็นภาษาอังกฤษ
    const files = [{ name: pdfName(tk), buf: await reportPdf(tk, 'en') }];
    if (web === true) { files.forEach(f => saveBlob(pdfBlob(f.buf), f.name)); outlookWebReport(id); toast('ลากไฟล์ PDF ที่ดาวน์โหลดแนบในอีเมล'); return markMailed(id); }
    if (/Windows/.test(navigator.userAgent) && web === 'helper') {   // ตัวช่วยเดิม (ข้อความธรรมดา) — ใช้เมื่อเลือกเอง · ค่าเริ่มต้นคือไฟล์ .eml แบบมีแบรนด์
      const names = [pdfName(tk, true)];
      saveBlob(pdfBlob(files[0].buf), names[0]);
      // เปิดได้ (ตัวช่วยตอบ / หน้าเสียโฟกัส) → ถือว่าทำขั้นตอนแล้ว · ไม่ตอบใน 12 วินาที → เสนอทางแก้ และยังไม่ปลดล็อก
      launchHelper(`guru-outlook://compose?to=${encodeURIComponent(d.to)}&cc=${encodeURIComponent(d.cc)}&subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}&file=${names[0]}`, () => markMailed(id), (why) => helperModal(id, why));
      return;
    }
    const emlName = `${no}-${stamp}.eml`;
    if (deliverEml(new Blob([await composeEml(d, files)], { type: 'message/rfc822' }), emlName, () => markMailed(id), () => emlModal(id, emlName))) return;   // ตัวช่วยรุ่นใหม่: เปิด Outlook ให้เอง
    emlModal(id, emlName, true);
  } catch (e) { toast(e.message); }
}
/* หน้าต่างหลังดาวน์โหลดร่างอีเมล: ดับเบิลคลิกไฟล์ .eml เพื่อเปิดใน Outlook คลาสสิก (ติดตั้งตัวช่วยรุ่นใหม่ = เปิดให้เองทุกครั้ง) */
function emlModal(id, emlName, fresh = false) {
  const tk = tickets.find(x => x.id === id), no = tk?.report?.no ?? '';
  openModal(`<div class="mh"><h3>ส่งอีเมลยืนยัน</h3>${modalLock ? '' : xbtn()}</div>
    <p class="hint">${fresh ? 'ดาวน์โหลดร่างอีเมลแล้ว' : 'เปิด Outlook อัตโนมัติไม่ได้'}: ${esc(emlName || no + '.eml')} (แนบ PDF ภาษาอังกฤษ)<br>เปิดไฟล์นี้จากรายการดาวน์โหลดของเบราว์เซอร์ (ดับเบิลคลิก) Outlook Classic จะเปิดร่างพร้อมผู้รับและไฟล์แนบ — ตรวจแล้วกดส่งได้เลย${/Windows/.test(navigator.userAgent) && !helperCached() ? '<br><b>อยากให้เปิด Outlook ให้เองทุกครั้ง (เลือกวิธีใดวิธีหนึ่ง):</b><br>① กด "ติดตั้ง/อัปเดตตัวช่วย" หนึ่งครั้ง<br>② ที่แถบดาวน์โหลดของ Edge/Chrome กด ⋯ ข้างไฟล์ .eml แล้วเลือก "เปิดไฟล์ประเภทนี้เสมอ" (ครั้งเดียว)' : ''}</p>
    <div class="row end"><button class="btn link" onclick="useOutlookWeb('${id}')">Outlook เว็บ</button>${/Windows/.test(navigator.userAgent) ? `<button class="btn" onclick="installHelper(() => useOutlookEml('${id}'))">ติดตั้ง/อัปเดตตัวช่วย</button>` : ''}<button class="btn primary" onclick="markMailed('${id}');${mailGateOn ? '' : 'closeModal()'}">เปิดร่างแล้ว</button></div>`);
}
/* ส่งแบบไม่แนบไฟล์ (ทางสำรองเมื่อสร้าง PDF ไม่ได้ เช่น ไม่มีอินเทอร์เน็ต) */
function sendPlain(id) { mailtoReport(id); markMailed(id); }

/* ---- บังคับส่งอีเมลหลังจบงาน ---- */
let modalLock = false, gateChecked = false;
/* งานบริการ (แอดมิน/หัวหน้าทีมสั่ง) ไม่บังคับส่งอีเมลยืนยัน — ส่งเองได้ถ้าต้องการ */
const mailRequired = t => tkCatOf(t) !== 'service';
const pendingMail = u => (mailGateOn && u && isStaff(u) ? tickets.filter(t => t.report && !t.report.mailedAt && mailRequired(t) && (isManager(u) || t.report.by === u.id || t.assignee === u.id)) : []);
const myPendingMail = u => pendingMail(u).filter(t => t.report.by === u.id || t.assignee === u.id);
/* หน้าต่างบังคับส่งอีเมล: กดส่งไม่ได้ (เช่น ไม่มีอินเทอร์เน็ต) → "ส่งทีหลัง" ได้ 3 ครั้งต่องาน ครั้งละ 30 นาที · แบนเนอร์ค้างส่งยังอยู่ตลอด */
const MD_KEY = 'mail-defer';
const mailDefers = (): Record<string, { n: number; until: number }> => store.get(MD_KEY, {});
const mailDeferred = (id: string) => (mailDefers()[id]?.until || 0) > Date.now();
const mailDeferLeft = (id: string) => 3 - (mailDefers()[id]?.n || 0);
function mailLater(id: string) {
  if (mailDeferLeft(id) <= 0) return;
  const d = mailDefers(); d[id] = { n: (d[id]?.n || 0) + 1, until: Date.now() + 30 * 60000 };
  store.set(MD_KEY, d); modalLock = false; closeModal(); toast('ส่งทีหลังได้ — จะเตือนอีกครั้งใน 30 นาที'); setTimeout(mailGateSoon, 30 * 60000 + 1000); renderAll();
}
function mailGate(listAll = false) {
  const u = currentUser, mine = myPendingMail(u);
  if (!u || !mailGateOn) return;
  if (listAll || !mine.length) {
    const all = pendingMail(u); if (!all.length) return;
    openModal(`<div class="mh"><h3>ค้างส่งอีเมลยืนยัน (${all.length})</h3>${xbtn()}</div><div class="list">${all.map(t => `<div class="trow"><div class="tr-m"><b>${esc(t.subject)}</b><small>${t.id} · ${esc(custName(t.customer))} · ${esc(nameOf(t.report.by))}</small></div><button class="btn sm primary" onclick="closeModal();sendConfirmMail('${t.id}')">ส่ง</button></div>`).join('')}</div>`);
    return;
  }
  const ready = mine.filter(x => !mailDeferred(x.id)); if (!ready.length) return;
  const t = ready[0], hasTo = !!(isMAJob(t) || users[t.history[0]?.by]?.email || Object.values(users).some(x => x.role === 'customer' && x.customer === t.customer && x.approver && x.email) || customers[t.customer]?.email);
  modalLock = true;
  if (isPhone()) prefetchMailPdf(t.id).catch(() => {});   // เตรียม PDF ไว้ก่อน ให้ปุ่มส่งเรียกหน้าต่างแชร์ได้ทันที (ดู mailPdfCache)
  openModal(`<div class="mh"><h3 class="redt">ต้องส่งอีเมลยืนยันก่อน</h3></div>
    <p class="hint">งาน ${t.id} · ${esc(t.subject)} เสร็จแล้ว — ต้องส่งใบรายงานถึงลูกค้าทุกครั้ง ระบบแนบ PDF ภาษาอังกฤษให้อัตโนมัติ${ready.length > 1 ? `<br><b>ยังค้างอีก ${ready.length - 1} งาน</b>` : ''}</p>
    ${hasTo ? `<button class="btn big alert block" onclick="sendConfirmMail('${t.id}')">${ic('send', 16, 2)}ส่งอีเมลยืนยัน</button>
    <p class="hint" style="margin:12px 0 0;text-align:center"><a class="lnk" onclick="sendPlain('${t.id}')">สร้าง PDF ไม่ได้? ส่งโดยไม่แนบไฟล์</a></p>${mailDeferLeft(t.id) > 0 ? `<p class="hint" style="margin:8px 0 0;text-align:center"><a class="lnk" onclick="mailLater('${t.id}')">ส่งทีหลัง (เตือนอีกใน 30 นาที · เหลือ ${mailDeferLeft(t.id)} ครั้ง)</a></p>` : ''}` : `<p class="err">ไม่พบอีเมลผู้รับของงานนี้ ให้หัวหน้าทีมใส่อีเมลของลูกค้าก่อน</p>
    <button class="btn block" onclick="markMailed('${t.id}')">ยืนยันว่าแจ้งลูกค้าทางช่องทางอื่นแล้ว</button>`}`);
}
function mailGateSoon() {
  const u = currentUser;
  if (!u || modalLock || !mailGateOn || $('modal').classList.contains('open') || $('doc').classList.contains('open') || !myPendingMail(u).some(t => !mailDeferred(t.id))) return;
  mailGate();
}
/* ตัวช่วยเปิด Outlook: ติดตั้งครั้งเดียวต่อเครื่อง (ไม่ต้องเป็นผู้ดูแลระบบ) — ไฟล์ติดตั้งประกอบจาก /outlook-helper/outlook.ps1 + install.template.cmd */
function helperModal(id, why = '') {
  openModal(`<div class="mh"><h3>เปิด Outlook ไม่ได้</h3>${modalLock ? '' : xbtn()}</div>
    <p class="hint">${why === 'embedded' ? EMBEDDED_MSG : 'Outlook ไม่ตอบสนองภายใน 12 วินาที: เครื่องนี้อาจยังไม่ได้ติดตั้งตัวช่วย Outlook (ใช้กับ Outlook แบบ Desktop) หรือเบราว์เซอร์ยังไม่ได้รับอนุญาตให้เปิดโปรแกรม (ถามแล้วให้กด "เปิด" และติ๊ก "จำไว้") — ใช้ Outlook เว็บไปก่อนได้ หรือติดตั้งตัวช่วย (ครั้งเดียว) แล้วกด "ส่งอีเมลยืนยัน" อีกครั้ง'}</p>
    <p class="hint" style="margin-top:8px">ใช้ได้เลยโดยไม่ต้องติดตั้ง: ดาวน์โหลดร่างอีเมล (.eml) แล้วดับเบิลคลิก จะเปิดในโปรแกรม Outlook แบบ Classic พร้อมผู้รับและไฟล์แนบ</p>
    <div class="row end"><button class="btn link" onclick="useOutlookWeb('${id}')">Outlook เว็บ</button><button class="btn" onclick="markMailed('${id}')">Outlook เปิดร่างแล้ว</button>${why === 'embedded' ? '' : '<button class="btn" onclick="installHelper()">ติดตั้งตัวช่วย</button>'}<button class="btn primary" onclick="useOutlookEml('${id}')">${ic('download', 16, 2)}เปิดใน Outlook (ไฟล์ .eml)</button></div>`);
}
/* ตัวช่วย Outlook: ตรวจว่าติดตั้งแล้วและเป็นรุ่นล่าสุดหรือยัง · ยังไม่มี → ติดตั้งให้ครั้งเดียว แล้วทำงานต่อเอง
   ตรวจ: ขอรหัสครั้งเดียวจาก server → เปิด guru-outlook://ping → ตัวช่วยเรียกกลับ server พร้อมเลขรุ่น → หน้าเว็บเห็นผล (ไม่ตอบ = ยังไม่ติดตั้งหรือเป็นรุ่นเก่า)
   ติดตั้ง: เว็บสั่งรันโปรแกรมบนเครื่องเองไม่ได้ จึงดาวน์โหลดตัวติดตั้งให้เปิดหนึ่งครั้ง — ตัวติดตั้งเรียกกลับ server เมื่อเสร็จ หน้าเว็บจับได้และแสดงปุ่มทำต่อ
   shortcut: ผลตรวจจำไว้ในเบราว์เซอร์นี้ (ถ้าถอนตัวช่วยทีหลัง ตัวตรวจการเปิดจริงจะเตือนและเสนอติดตั้งใหม่) · ตัวช่วยรุ่นเก่า (v1) ไม่รู้จัก ping จะขึ้นกล่องแจ้งผิดพลาดหนึ่งครั้ง */
// หน้าต่างเบราว์เซอร์ในแอป Claude (Electron) ส่งลิงก์ guru-outlook:// ให้ Windows ไม่ได้ — รู้ล่วงหน้าไม่ต้องรอ 12 วินาที
const EMBEDDED = /Electron|Claude\//.test(navigator.userAgent);
const EMBEDDED_MSG = 'เบราว์เซอร์ที่ใช้อยู่ตอนนี้ (หน้าต่างในแอป Claude) เปิดโปรแกรมบน Windows ไม่ได้ — เปิดหน้านี้ใน Edge หรือ Chrome แล้วกดอีกครั้ง หรือใช้ Outlook เว็บไปก่อน';
const HELPER_VERSION = 12;   // ต้องเท่ากับ $HelperVersion ใน public/outlook-helper/outlook.ps1
// ตัวช่วยติดตั้งต่อเครื่อง (ไม่ใช่ต่อบัญชี) → จำผลไว้ต่อเบราว์เซอร์ · อ่านค่าเดิมที่เคยจำแยกตามบัญชีด้วย
const helperKey = () => 'gitsd-helper-v';
const helperV = () => Math.max(+store.get(helperKey(), 0), +store.get(`gitsd-helper-v-${currentUser?.id}`, 0));
const helperCached = () => helperV() >= HELPER_VERSION;
const helperSeen = () => helperV() > 0;   // เคยเปิดผ่านตัวช่วยได้ (รุ่นใดก็ได้) บนเบราว์เซอร์นี้
const helperAck = () => location.origin + '/api/helper/ack';
async function helperWait(t, ms, every = 600) {
  for (const end = Date.now() + ms; Date.now() < end;) {
    await new Promise(r => setTimeout(r, every));
    try { const { v } = await api(`/helper/status?t=${t}`); if (v != null) return v; } catch { return null; }   // รหัสหมดอายุ/ออกจากระบบ = เลิกรอ
  }
  return null;
}
async function helperCheck() {
  const t = (await api('/helper/nonce')).t;
  location.href = `guru-outlook://ping?cb=${encodeURIComponent(helperAck())}&t=${t}`;
  const v = await helperWait(t, 4000);
  if (v != null && v >= HELPER_VERSION) store.set(helperKey(), v);
  return v;
}
let helperThen = null;
async function installHelper(then = null) {
  try {
    const t = (await api('/helper/nonce')).t;
    const get = u => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(u); return r; });
    const enc = b64(new Uint8Array(await (await get('outlook-helper/outlook.ps1')).arrayBuffer())), tpl = (await (await get('outlook-helper/install.template.cmd')).text()).replace(/\r?\n/g, '\r\n');
    // ต่อท้ายไฟล์ชั่วคราวทีละบรรทัด — ห้ามรวมในตัวแปรเดียว: cmd รับบรรทัดได้ 8191 ตัวอักษร (เกิน = "The input line is too long" ไม่ได้ติดตั้งอะไรเลย)
    const chunks = enc.match(/.{1,3000}/g).map(c => `>>"%T%" echo ${c}`).join('\r\n');
    const ping = `powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%D%\\outlook.ps1" "guru-outlook://ping?cb=${encodeURIComponent(helperAck())}&t=${t}"`;
    saveBlob(new Blob([tpl.replace('__CHUNKS__', chunks).replace('__PING__', ping)], { type: 'application/octet-stream' }), 'install-guru-outlook.cmd');
    helperThen = then;
    openModal(`<div class="mh"><h3>ติดตั้งตัวช่วย Outlook</h3>${modalLock ? '' : xbtn()}</div>
      <p class="hint">ดาวน์โหลดไฟล์ <b>install-guru-outlook.cmd</b> แล้ว — เปิดไฟล์นั้นหนึ่งครั้ง หน้านี้จะตรวจเองเมื่อติดตั้งเสร็จ</p>
      <p class="hint" style="margin-top:6px"><b>ถ้ามีกล่องเตือน (มักโดนบล็อกตรงนี้):</b><br>① Edge บอก "ไม่ค่อยมีคนดาวน์โหลด" → กด ⋯ ข้างไฟล์ › <b>เก็บไว้ (Keep)</b> › <b>เก็บไว้ต่อไป (Keep anyway)</b><br>② Windows ขึ้นจอสีฟ้า "Windows protected your PC" → กด <b>More info</b> › <b>Run anyway</b><br>③ หน้าต่างสีดำขึ้นแล้วปิดเอง = ติดตั้งเสร็จ (ไม่ต้องเป็นผู้ดูแลระบบ)</p>
      <p class="hint" id="hpWait" role="status">กำลังรอการติดตั้ง…</p><div class="row end" id="hpBtns">${modalLock ? '' : '<button class="btn" onclick="closeModal()">ข้าม</button>'}</div>`);
    const v = await helperWait(t, 180000, 1500);
    if (!$('hpWait')) return;   // ผู้ใช้ปิดหน้าต่างไปแล้ว
    if (v == null) { $('hpWait').textContent = 'ยังไม่พบการติดตั้ง — เปิดไฟล์ที่ดาวน์โหลดแล้วลองใหม่ที่หน้า "ฉัน" › ตัวช่วย Outlook'; return; }
    store.set(helperKey(), v);
    $('hpWait').textContent = `ติดตั้งตัวช่วย Outlook แล้ว (รุ่น ${v})`;
    $('hpBtns').innerHTML = helperThen ? '<button class="btn primary" onclick="helperContinue()">ทำต่อ</button>' : modalLock ? '<button class="btn primary" onclick="helperContinue()">ทำต่อ</button>' : '<button class="btn primary" onclick="closeModal()">ปิด</button>';
  } catch { toast('ดาวน์โหลดตัวติดตั้งไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
// ต้องกดปุ่มเอง (ไม่เปิด Outlook เองหลังรอนาน): เบราว์เซอร์ยอมให้เปิดโปรแกรมภายนอกเฉพาะตอนมีการกดล่าสุด
function helperContinue() { const f = helperThen; helperThen = null; closeModal(); if (f) f(); else if (modalLock) mailGate(); }
// หน้า "ฉัน" › ตัวช่วย Outlook: ตรวจ แล้วติดตั้งให้ถ้ายังไม่มี/เป็นรุ่นเก่า
async function helperSetup() {
  if (EMBEDDED) return toast('เบราว์เซอร์นี้ (แอป Claude) ตรวจ/ติดตั้งตัวช่วย Outlook ไม่ได้ — เปิด Guru ใน Edge หรือ Chrome', 6000);
  toast('กำลังตรวจตัวช่วย Outlook…', 4000);
  let v = null; try { v = await helperCheck(); } catch { /* ออฟไลน์ */ }
  if (v != null && v >= HELPER_VERSION) return toast(`ตัวช่วย Outlook ติดตั้งแล้ว (รุ่น ${v}) ใช้งานได้`, 4000);
  installHelper();
}
/* ตัวช่วย Guru ไฟล์เดียว: ตรวจก่อนว่าเครื่องนี้มีตัวช่วยอะไรแล้ว → ดาวน์โหลดตัวติดตั้งไฟล์เดียวที่ติดตั้งเฉพาะส่วนที่ยังขาด (รันซ้ำได้)
   · ตัวช่วย Outlook: ติดตั้งเองทั้งหมด (HKCU ไม่ต้องใช้สิทธิ์ผู้ดูแล) · ตัวช่วยแชท LINE (ส่วนขยายเบราว์เซอร์): ตัวติดตั้งวางไฟล์ เปิดหน้าส่วนขยาย และคัดลอกที่อยู่โฟลเดอร์ไว้ให้
     เบราว์เซอร์ไม่ยอมให้โปรแกรมติดตั้งส่วนขยายนอกสโตร์เองบนเครื่องที่ไม่ได้อยู่ในโดเมน จึงต้องกด "โหลดแบบคลายแพ็ก" เองหนึ่งครั้ง */
const lineHelperOn = () => !!document.documentElement.dataset.guruLineHelper;
const toolsStatus = () => { const o = helperCached(), l = lineHelperOn(); return o && l ? 'ติดตั้งครบแล้ว — แตะเพื่อตรวจ/อัปเดต' : `ยังขาด: ${[!o && 'Outlook', !l && 'แชท LINE'].filter(Boolean).join(', ')} — แตะเพื่อติดตั้ง (ไฟล์เดียว)`; };
async function toolsSetup() {
  if (EMBEDDED) return toast('เบราว์เซอร์นี้ (แอป Claude) ติดตั้งตัวช่วยไม่ได้ — เปิด Guru ใน Edge หรือ Chrome', 6000);
  if (!/Windows/.test(navigator.userAgent) || isPhone()) return toast('ตัวช่วย Guru ใช้กับคอมพิวเตอร์ Windows (Edge / Chrome) เท่านั้น', 5000);
  toast('กำลังตรวจตัวช่วยบนเครื่องนี้…', 4000);
  let v = null; try { v = await helperCheck(); } catch { /* ออฟไลน์ */ }
  const needO = !(v != null && v >= HELPER_VERSION), needL = !lineHelperOn();
  if (!needO && !needL) return toast(`ตัวช่วย Guru ติดตั้งครบแล้ว (Outlook รุ่น ${v} · แชท LINE)`, 4000);
  try {
    const get = u => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(u); return r; });
    // base64 ต่อท้ายไฟล์ชั่วคราว %T% ทีละบรรทัด (cmd รับบรรทัดได้ 8191 ตัวอักษร — ใส่ตัวแปรเดียวแล้วตัวช่วยใหญ่เกิน ติดตั้งไม่ได้)
    const chunk = async u => b64(new Uint8Array(await (await get(u)).arrayBuffer())).match(/.{1,3000}/g).map(c => `>>"%T%" echo ${c}`).join('\r\n');
    const write = (dst, chunks) => `set "T=%D%\\part.b64"\r\ndel "%T%" 2>nul\r\n${chunks}\r\npowershell -NoProfile -ExecutionPolicy Bypass -Command "[IO.File]::WriteAllBytes('${dst}', [Convert]::FromBase64String(([IO.File]::ReadAllText($env:T) -replace '\\s','')))"\r\ndel "%T%" 2>nul`;
    const parts = ['@echo off', 'rem Guru IT helpers: installs only what this PC is missing (no admin rights needed). Safe to run again.', 'set "D=%LOCALAPPDATA%\\GuruITSM"', 'mkdir "%D%" 2>nul'];
    let t = null;
    if (needO) {
      t = (await api('/helper/nonce')).t;
      const tpl = (await (await get('outlook-helper/install.template.cmd')).text()).split(/\r?\n/).filter(l => l && !/^@echo off|^echo Guru Outlook|^timeout|^set "D=|^mkdir "%D%"/.test(l)).join('\r\n');
      const ping = `powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%D%\\outlook.ps1" "guru-outlook://ping?cb=${encodeURIComponent(helperAck())}&t=${t}"`;
      parts.push('echo [1] Installing the Outlook helper...', tpl.replace('__CHUNKS__', await chunk('outlook-helper/outlook.ps1')).replace('__PING__', ping));
    }
    if (needL) {
      parts.push('echo [2] Preparing the LINE chat helper...', 'set "L=%D%\\line-helper"', 'mkdir "%L%" 2>nul');
      for (const f of ['manifest.json', 'content.js', 'mark.js']) parts.push(write(`%L%\\${f}`, await chunk(`line-helper/${f}`)));
      parts.push('<nul set /p="%L%" | clip', 'start "" msedge "edge://extensions" 2>nul || start "" chrome "chrome://extensions"',
        'echo.', 'echo LINE chat helper: in the Extensions page turn on "Developer mode", click "Load unpacked"', 'echo and paste this folder (already copied - press Ctrl+V):  %L%', 'echo Then go back to the Guru web page and press F5.');
    }
    parts.push('echo.', 'echo Done. You can close this window.', 'pause >nul');
    saveBlob(new Blob([parts.join('\r\n') + '\r\n'], { type: 'application/octet-stream' }), 'install-guru-tools.cmd');
    openModal(`<div class="mh"><h3>ติดตั้งตัวช่วย Guru</h3>${xbtn()}</div>
      <p class="hint">ดาวน์โหลดไฟล์ <b>install-guru-tools.cmd</b> แล้ว — เปิดไฟล์นั้นหนึ่งครั้ง (ถ้า Windows ถาม ให้กด "เรียกใช้" / "More info → Run anyway")</p>
      ${needO ? `<p class="hint" id="tsO" role="status">ตัวช่วย Outlook: กำลังรอการติดตั้ง…</p>` : '<p class="hint">ตัวช่วย Outlook: ติดตั้งแล้ว ✓</p>'}
      ${needL ? `<div class="tsL"><b>ตัวช่วยแชท LINE (ทำเองครั้งเดียว ประมาณ 30 วินาที)</b><ol class="lh-steps">
        <li>ตัวติดตั้งจะเปิดหน้า <b>ส่วนขยาย (Extensions)</b> ของ Edge ให้เอง</li>
        <li>เปิดสวิตช์ <b>โหมดนักพัฒนา (Developer mode)</b></li>
        <li>กด <b>โหลดแบบคลายแพ็ก (Load unpacked)</b> แล้วกด <b>Ctrl+V</b> ในช่องที่อยู่โฟลเดอร์ (ตัวติดตั้งคัดลอกไว้ให้แล้ว) → เลือกโฟลเดอร์</li>
        <li>กลับมาหน้านี้แล้วกด <button class="btn sm" onclick="location.reload()">${ic('undo', 14, 2)}รีเฟรช</button> ระบบจะตรวจอีกครั้ง</li></ol></div>` : '<p class="hint">ตัวช่วยแชท LINE: ติดตั้งแล้ว ✓</p>'}
      <div class="row end"><button class="btn" onclick="closeModal()">ปิด</button></div>`);
    if (t != null) { const ov = await helperWait(t, 180000, 1500); if ($('tsO')) $('tsO').textContent = ov == null ? 'ตัวช่วย Outlook: ยังไม่พบการติดตั้ง — เปิดไฟล์ที่ดาวน์โหลดแล้วลองใหม่' : `ตัวช่วย Outlook: ติดตั้งแล้ว ✓ (รุ่น ${ov})`; if (ov != null) store.set(helperKey(), ov); }
  } catch { toast('ดาวน์โหลดตัวติดตั้งไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
function useOutlookEml(id) { const l = modalLock; modalLock = false; closeModal(); modalLock = l; sendConfirmMail(id); }
function useOutlookHelper(id) { const l = modalLock; modalLock = false; closeModal(); modalLock = l; sendConfirmMail(id, 'helper'); }
function useOutlookWeb(id) { const l = modalLock; modalLock = false; closeModal(); modalLock = l; sendConfirmMail(id, true); }
const SUPPORT_CC = 'Support@guru-itsolution.com';   // ทุกเมลใบรายงานส่งสำเนาให้ฝ่ายสนับสนุน
// ผู้รับฝั่งลูกค้า: งานแจ้งเหตุ → ผู้แจ้ง · งาน MA → Contact Person (ไม่มี → อีเมลบริษัท)
function customerRecipients(tk) {
  const ru = users[tk.history[0]?.by], reporter = ru?.role === 'customer' ? ru.email : '';   // ผู้แจ้งต้องเป็นลูกค้า (ทีมงาน/บอทเปิดงานแทน = ใช้อีเมล Contact Person/บริษัท)
  const apprs = Object.values(users).filter(u => u.role === 'customer' && u.customer === tk.customer && u.approver && !u.removed && u.email).map(u => u.email);
  // งาน MA / งานที่ทีมเปิด: อีเมลบริษัทลูกค้า + Contact Person ทุกคน (เดิมใช้อีเมลบริษัทเฉพาะตอนไม่มี Contact Person)
  return [...new Set(isMAJob(tk) || !reporter ? [...splitEmails(customers[tk.customer]?.email), ...apprs.map(e => e.toLowerCase())] : [reporter])];
}
function mailDraft(id) {
  const tk = tickets.find(x => x.id === id), r = tk?.report;
  if (!r) return null;
  const to = customerRecipients(tk);
  if (!to.length) { toast('ไม่พบอีเมลผู้รับของงานนี้'); return null; }
  const mt = (v) => String(v).split(' · ')[0].replace(/ตรวจเช็[กค]\s*MA\b/g, 'IT Maintenance Service').replace(/\bMA\b/g, 'IT Maintenance Service').replace(/ตรวจเช็[กค]/g, 'Inspection');  // ในอีเมลไม่ใช้คำย่อ MA
  // เนื้อความแบบทางการ สั้นกระชับ: รายละเอียดอยู่ใน PDF ที่แนบ · คำลงท้าย/ลายเซ็นใช้ของ Outlook ของแต่ละคน
  // ข้อมูล "สิ่งที่ทำ" ดึงจากฟอร์มที่ช่างติ๊ก (checklist): อุปกรณ์ที่ติ๊ก, จำนวนเครื่องผู้ใช้ + งานที่ทำ, หมายเหตุ
  const c = r.checklist, L = String.fromCharCode(10);
  const pd = tk.plan ? tk.plan.date.split('-').map(Number) : null, rd = new Date(r.at);
  const [yy, mm, dd] = pd || [rd.getFullYear(), rd.getMonth() + 1, rd.getDate()];
  const when = `${EN_DAYS[new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay()]}, ${dd} ${EN_MONTHS[mm - 1]} ${yy}${tk.plan ? ` (${tk.plan.from}–${tk.plan.to})` : ''}`;
  const done: string[] = [], remarks: string[] = [];
  if (c) {
    const hw = (c.hw || []).filter(x => x.ok);
    if (hw.length) done.push(`Equipment inspected: ${hw.map(x => x.item).join(', ')}`);
    const pcs = c.pc || [], n = pcs.length;
    if (n) {
      const ops = [['disk', 'disk cleanup'], ['win', 'Windows updates'], ['virus', 'virus scan']].map(([k, l]) => [l, pcs.filter(x => x[k]).length]).filter(o => o[1] > 0)
        .map(([l, k]) => k === n ? l : `${l} ${k} of ${n}`);
      done.push(`User computers serviced: ${n}${ops.length ? ` (${ops.join(', ')})` : ''}`);
    }
    (c.hw || []).filter(x => x.note).forEach(x => remarks.push(`${x.item}: ${x.note}`));
    if (c.notes) remarks.push(c.notes);
    if (r.summary && r.summary !== c.notes) remarks.push(r.summary);
  } else if (r.summary) done.push(r.summary);
  const latinN = v => !!v && /^[\x20-\x7E]+$/.test(v), engNames = techsOf(tk).map(x => { const u = users[x]; return u?.engName || [u?.name].find(latinN) || u?.name || u?.nick; }).filter(Boolean);   // ชื่อจริง (อังกฤษถ้ามี) ไม่ใช้ชื่อเล่น
  const body = [`Dear ${enCust(tk.customer)} Team,`, '',
    'Thank you for choosing Guru IT Solution. Our engineer has completed the service below. A signed copy of the service report is attached as a PDF for your records.', '',
    `Service: ${mt(tk.subject)}`, `Date: ${when}`, ...(engNames.length ? [`${engNames.length > 1 ? 'Engineers' : 'Engineer'}: ${engNames.join(', ')}`] : []), `Report No.: ${r.no}`, '',
    ...(done.length ? ['Work performed', ...done.map(d => (/^[A-Za-z][A-Za-z ]+:\s/.test(d) ? d : `Summary: ${d}`)), ''] : []),
    ...(remarks.length ? ['Remarks', ...remarks.map((x, k) => (/^[A-Za-z][A-Za-z .\/]{1,28}:\s/.test(x) ? x : `Note ${k + 1}: ${x}`)), ''] : []),
    'If anything in this report looks incorrect, simply reply to this email and we will follow up.'].join(L);
  return { to: to.join(','), cc: SUPPORT_CC, subject: `Service Report ${r.no} — ${mt(tk.subject)}`, body };
}
const mailQuery = d => `to=${encodeURIComponent(d.to)}&cc=${encodeURIComponent(d.cc)}&subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
function mailtoReport(id) { const d = mailDraft(id); if (d && isPhone()) d.body += '\n' + phoneSig(); if (d) location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`; }
function outlookWebReport(id) { const d = mailDraft(id); if (d) window.open(`https://outlook.office.com/mail/deeplink/compose?${mailQuery(d)}`, '_blank', 'noopener'); }
/* คำเชิญนัดหมายเมื่อมอบหมายงาน / วางนัด: อังกฤษ ตามรูปแบบเมลนัดหมายที่หัวหน้าส่งให้ลูกค้าเดิม (ผู้รับผิดชอบ สถานที่ แผนที่ เวลา รายละเอียดงาน)
   มีวันเวลา → คำเชิญนัดหมายใน Outlook (ผู้เข้าร่วมหลัก = ลูกค้า + ช่าง · เสริม = Support) · ยังไม่มีวันเวลา → ร่างอีเมลแจ้งว่าใครรับผิดชอบ · ผู้ใช้กดส่งเอง
   shortcut: Windows ใช้ตัวช่วย Outlook (ต้องติดตั้งรุ่นใหม่) · เครื่องอื่นเปิดร่างอีเมลธรรมดา (mailto) ไม่เป็นคำเชิญนัดหมาย */
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ordinalEn = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
/* รูปแบบตามเมลนัด MA ที่ทีมส่งลูกค้าเดิม: "Friday 27th    Full-day visit  (Head Office)    |    Engineer Name is Gun" + Google map
   ผู้ส่ง = Support (ส่งจากกล่อง Support) · ถึง = ลูกค้า · สำเนา = ช่างทุกคนในงาน (ไม่มีอีเมลลูกค้า → ส่งถึงช่างแทน) */
function inviteDraft(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !tk.assignee) return null;
  const ids = [tk.assignee, ...techsOf(tk).filter(x => x !== tk.assignee)];
  const side = customerRecipients(tk).filter(Boolean);
  const techMails = [...new Set(ids.map(x => users[x]?.email).filter(Boolean))].filter(e => !side.includes(e));
  const to = side.length ? side : techMails, cc = side.length ? techMails : [], noCust = !side.length;   // ถึง = ลูกค้า · สำเนา = ช่าง (ไม่มีอีเมลลูกค้า = ส่งถึงช่างอย่างเดียว และเตือนก่อนส่ง)
  if (!to.length) { toast('ไม่พบอีเมลผู้รับของงานนี้'); return null; }
  const s = siteOf(tk), p = tk.plan, ma = isMAJob(tk), co = enCust(tk.customer);   // เมลภาษาอังกฤษ: ชื่อบริษัทภาษาอังกฤษ
  const nameCase = n => /^[A-Z][A-Z .'-]*$/.test(n) ? n.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, q, ch) => q + ch.toUpperCase()) : n;   // GUN → Gun
  const latin = v => !!v && /^[\x20-\x7E]+$/.test(v), engs = ids.map(x => { const u = users[x]; return u?.engName || [u?.name].find(latin) || u?.name || u?.nick; }).filter(Boolean).map(nameCase);   // ชื่อจริง (อังกฤษถ้ามี) ไม่ใช้ชื่อเล่น   // ชื่อเล่น (ภาษาอังกฤษ) ก่อน
  const eng = engs.length > 1 ? `Engineer Names are ${engs.slice(0, -1).join(', ')} and ${engs.at(-1)}` : `Engineer Name is ${engs[0] || '-'}`;
  const [y, m, d] = p ? p.date.split('-').map(Number) : [0, 0, 0];
  const mins = hm => { const [h, mi] = hm.split(':').map(Number); return h * 60 + mi; };
  const visit = p ? (mins(p.to) - mins(p.from) >= 420 ? 'Full-day visit' : `Visit ${p.from}–${p.to}`) : '';
  const placeName = [s && s.name !== 'ที่ตั้งหลัก' ? s.name : '', tk.location].filter(Boolean).join(' – ');   // ไม่ใส่คำว่า "ที่ตั้งหลัก" ในเมลภาษาอังกฤษ
  const place = [placeName, realAddr(s)].filter(Boolean).join(', ');
  const map = s ? siteMap(s) : '';
  const SV = { printer: 'printer and scanner support', network: 'network and Wi-Fi support', account: 'user account and email support', install: 'software and equipment installation', repair: 'hardware repair', cctv: 'CCTV camera installation and service', other: 'IT support' };
  const service = ma ? 'IT Maintenance (MA)' : (SV[tk.category] || SV.other).replace(/^./, c => c.toUpperCase());
  const timeText = p ? `${p.from} – ${p.to}${mins(p.to) - mins(p.from) >= 420 ? ' (full day)' : ''}` : '';
  const dateText = p ? `${EN_DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${ordinalEn(d)} ${EN_MONTHS[m - 1]} ${y}` : 'To be confirmed';
  const engList = engs.length > 1 ? `${engs.slice(0, -1).join(', ')} and ${engs.at(-1)}` : engs[0] || '-';
  const intro = ma ? 'We would like to inform you that our engineer will visit your office for the regular IT Maintenance service as scheduled below.'
    : `We would like to inform you that our engineer will visit your office to provide ${SV[tk.category] || SV.other} as scheduled below.`;
  const body = [co ? `Dear ${co} Team,` : 'Dear Valued Customer,', '', intro, '',
    `Date: ${dateText}`, ...(p ? [`Time: ${timeText}`] : []), `Service: ${service}`, `${engs.length > 1 ? 'Engineers' : 'Engineer'}: ${engList}`, ...(place ? [`Location: ${place}`] : []),
    ...(map ? ['', `Google Maps: ${map}`] : []), '',
    p ? 'If the proposed schedule is not convenient, please let us know an alternative date and time and we will be glad to rearrange.' : 'We will confirm the exact date and time shortly.'].join('\n');
  return { to: to.join(','), cc: cc.join(','), noCust, body, start: p ? `${p.date}T${p.from}` : '', end: p ? `${p.date}T${p.to}` : '', location: place.slice(0, 250),
    subject: `${ma ? 'IT Maintenance Visit' : 'IT Service Visit'} – ${co}${p ? ` – ${d} ${EN_MONTHS[m - 1]} ${y}` : ''}` };
}
/* หลังมอบหมาย / วางนัด / ส่งเมลซ้ำ: อีเมลของระบบพร้อม (ตั้ง SMTP แล้วและล็อกอินผ่าน) → ระบบส่งคำเชิญนัดหมายถึงลูกค้า+ช่างเอง ไม่ต้องกดอะไร ไม่ต้องติดตั้งอะไร
   ยังไม่พร้อม หรือยังไม่มีวันเวลา → เปิดหน้าต่างให้เปิดร่างใน Outlook เหมือนเดิม (ตัวช่วย Outlook / Outlook เว็บ) */
/* รูปแบบเมลนัดหมาย: ปกติ (อีเมลธรรมดา) / มีทติ้ง (คำเชิญนัดประชุมลงปฏิทิน Outlook) · จำค่าที่เลือกล่าสุดไว้ในเครื่อง */
let inviteKind: 'mail' | 'meeting' = (() => { try { return localStorage.getItem('inviteKind') === 'meeting' ? 'meeting' : 'mail'; } catch { return 'mail'; } })();
const inviteKindPick = () => `<div class="pm-list" role="radiogroup" aria-label="รูปแบบเมลนัดหมาย" style="margin-top:6px">
  <label class="pm-row"><input type="radio" name="invKind" value="mail" ${inviteKind === 'mail' ? 'checked' : ''}><span class="pm-av">${ic('mail', 16, 2)}</span><span class="pm-t"><b>อีเมลปกติ</b><small>ข้อความแจ้งวันเวลา ไม่มีไฟล์ปฏิทิน</small></span></label>
  <label class="pm-row"><input type="radio" name="invKind" value="meeting" ${inviteKind === 'meeting' ? 'checked' : ''}><span class="pm-av">${ic('calendar', 16, 2)}</span><span class="pm-t"><b>มีทติ้ง</b><small>คำเชิญนัดประชุมลงปฏิทิน Outlook มีปุ่มตอบรับ</small></span></label></div>`;
function readInviteKind() {
  const v = document.querySelector<HTMLInputElement>('input[name=invKind]:checked')?.value;
  if (v === 'mail' || v === 'meeting') { inviteKind = v; try { localStorage.setItem('inviteKind', v); } catch { /* ไม่เก็บก็ได้ */ } }
}
/* ส่งเมลซ้ำ: ถามรูปแบบก่อนส่ง */
function askInviteKind(id) { offerInvite(id); }
/* Outlook เว็บ: สร้างนัดประชุมในปฏิทิน (กรอกผู้เข้าร่วม เวลา สถานที่ให้ · เปิด Teams ได้ในหน้านั้น) */
/* ร่างอีเมลนัดหมายเป็นไฟล์ .eml (ไม่ใช่เว็บ) ให้ Outlook Classic บนเครื่องเปิด · แบบมีทติ้ง: แนบส่วนปฏิทิน (text/calendar REQUEST) ให้เปิดเป็นคำเชิญนัดประชุม */
function inviteIcs(d) {
  const utc = (iso: string) => { const [dt, tm] = iso.split('T'), [y, mo, da] = dt.split('-').map(Number), [h, mi] = tm.split(':').map(Number); return new Date(Date.UTC(y, mo - 1, da, h - 7, mi)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  const e2 = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:REQUEST', 'BEGIN:VEVENT', `UID:${Date.now()}@guru-service-desk`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${utc(d.start)}`, `DTEND:${utc(d.end)}`, `SUMMARY:${e2(d.subject)}`, `DESCRIPTION:${e2(d.body)}`, ...(d.location ? [`LOCATION:${e2(d.location)}`] : []),
    ...d.to.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`), ...d.cc.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=OPT-PARTICIPANT:mailto:${a}`),
    'STATUS:CONFIRMED', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
/* เมลนัดหมายแบบ "อีเมลปกติ" (ไม่ใช่แบบฟอร์ม): ย่อหน้าธรรมดา Calibri 11pt เหมือนพิมพ์ใน Outlook + ลายเซ็นแบบเดียวกับลายเซ็นบริษัทใน Outlook
   ใช้กับไฟล์ .eml (เครื่องที่ไม่มีตัวช่วย) — .eml ไม่ได้ลายเซ็นของ Outlook จึงสร้างจากโปรไฟล์ผู้ส่ง */
function plainMailHtml(body: string, logoSrc = 'cid:guru-logo') {
  const F = "font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:11pt;color:#000000";
  const line = (l: string) => esc(l).replace(/https?:\/\/[^\s<]+/g, mailLink);
  const paras = body.split(/\n[ \t]*\n/).map(p => `<p style="margin:0 0 11pt;${F}">${p.split('\n').map(line).join('<br>')}</p>`).join('');
  const me = users[currentUser.id] ?? currentUser, latin = (v: string) => !!v && /^[\x20-\x7E]+$/.test(v);
  const nm = me.engName || (latin(me.name) ? me.name : '') || me.name, nick = latin(me.nick) ? me.nick.toUpperCase() : '';
  const S = "font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:10pt;color:#404040";
  const sig = `<p style="margin:0;${F}">Best Regards,</p><p style="margin:0;${F}">&nbsp;</p>
    <p style="margin:0;${F}"><b>${esc(nm)}${nick && !nm.toUpperCase().includes(nick) ? ` (${esc(nick)})` : ''}</b><br>IT Helpdesk</p>
    <p style="margin:8pt 0 6pt"><img src="${logoSrc}" alt="Guru IT Solution" width="116" height="34" style="width:116px;height:34px;border:0"></p>
    <p style="margin:0;${S}">----------------------------------------------------------------------------------------</p>
    <p style="margin:0;${S}"><b>Guru IT Solution Co.,Ltd.</b><br>206/120 Metro Park Sathorn-Kanlapaphruek Village,<br>Bang Wa, Phasi Charoen, Bangkok 10160, Thailand</p>
    <p style="margin:6pt 0 0;${S}">Phone: 02 114 7328${me.phone ? ` &nbsp;·&nbsp; Mobile: ${esc(me.phone)}` : ''}${me.email ? ` &nbsp;&nbsp; Email: <a href="mailto:${esc(me.email)}">${esc(me.email)}</a>` : ''}<br>Web: <a href="https://www.guru-itsolution.com">www.guru-itsolution.com</a></p>
    <p style="margin:0;${S}">----------------------------------------------------------------------------------------</p>`;
  return `<div style="${F}">${thaiFont(paras, 10.5)}${sig}</div>`;   // ไทยคู่กับ Calibri 11pt
}
const plainSigText = () => { const me = users[currentUser.id] ?? currentUser; return ['Best Regards,', '', me.engName || me.name, 'IT Helpdesk', '', 'Guru IT Solution Co.,Ltd.', '206/120 Metro Park Sathorn-Kanlapaphruek Village,', 'Bang Wa, Phasi Charoen, Bangkok 10160, Thailand', `Phone: 02 114 7328${me.email ? `   Email: ${me.email}` : ''}`, 'Web: www.guru-itsolution.com'].join('\n'); };
/* มีทติ้งแบบไม่ต้องติดตั้ง: ไฟล์ปฏิทิน .ics (METHOD:PUBLISH ไม่ระบุผู้จัด) — Outlook คลาสสิกเปิดเป็นหน้าต่างนัดประชุมของเรา มีผู้เข้าร่วมครบ กด "ส่ง" แล้วคำเชิญออกไป
   (.eml ทำไม่ได้: Outlook เปิดเป็นคำเชิญที่ได้รับ) · เนื้อหา = อีเมลปกติ + ลายเซ็น ผ่าน X-ALT-DESC (HTML) · โลโก้ใช้ลิงก์รูปบนเว็บ (ไฟล์ปฏิทินฝังรูปไม่ได้) */
function inviteIcsPublish(d) {
  const utc = (iso: string) => { const [dt, tm] = iso.split('T'), [y, mo, da] = dt.split('-').map(Number), [h, mi] = tm.split(':').map(Number); return new Date(Date.UTC(y, mo - 1, da, h - 7, mi)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  const e2 = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const enc = new TextEncoder();
  const fold = (line: string) => { const out: string[] = []; let cur = '', n = 0; for (const ch of line) { const b = enc.encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; } out.push(cur); return out.join('\r\n'); };
  const html = `<html><body>${plainMailHtml(d.body, location.origin + '/img/logo.png')}</body></html>`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@guru-service-desk`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${utc(d.start)}`, `DTEND:${utc(d.end)}`, `SUMMARY:${e2(d.subject)}`, `DESCRIPTION:${e2(`${d.body}\n\n${plainSigText()}`)}`, `X-ALT-DESC;FMTTYPE=text/html:${e2(html)}`, ...(d.location ? [`LOCATION:${e2(d.location)}`] : []),
    ...d.to.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`), ...d.cc.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=OPT-PARTICIPANT;RSVP=TRUE:mailto:${a}`),
    'TRANSP:OPAQUE', 'X-MICROSOFT-CDO-BUSYSTATUS:TENTATIVE', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
function downloadInviteIcs(id, d, quiet = false) {
  const name = `meeting-${id}-${Date.now().toString(36)}.ics`;
  saveBlob(new Blob([inviteIcsPublish(d)], { type: 'text/calendar' }), name);
  if (quiet) return name;
  let again = false; try { again = localStorage.getItem('inviteIcs') === '1'; localStorage.setItem('inviteIcs', '1'); localStorage.setItem('inviteVia', 'eml'); } catch { /* ไม่จำก็ได้ */ }
  if (again) return toast('ดาวน์โหลดนัดประชุมแล้ว — กดไฟล์ที่แถบดาวน์โหลด แล้วกด "ส่ง" ใน Outlook', 7000);
  openModal(`<div class="mh"><h3>เปิดนัดประชุม (มีทติ้ง) ใน Outlook</h3>${xbtn()}</div>
    <p class="hint redt" style="margin:0 0 8px">${ic('alert', 14, 2)} <b>ห้ามมีลิงก์ Teams ในนัดลูกค้า:</b> Outlook ของเครื่องใส่ลิงก์ Teams ให้เองทุกนัด — ปิดครั้งเดียวต่อเครื่อง: Outlook › File › Options › Calendar › เอาติ๊กออกที่ <b>"Add online meeting to all meetings"</b> › OK · หรือกดปุ่ม <b>Don't Host Online</b> ด้านบนของนัดนั้นก่อนส่ง</p>
    <p class="hint">ดาวน์โหลดไฟล์นัดประชุมแล้ว — <b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลด (มุมขวาบน) Outlook จะเปิดหน้าต่างนัดประชุม มีผู้เข้าร่วม วันเวลา สถานที่ และข้อความ + ลายเซ็นครบ → ตรวจแล้วกด <b>ส่ง / Send Update</b> คำเชิญจะออกไปและนัดขึ้นในปฏิทิน</p>
    <p class="hint" style="margin-top:6px"><b>ให้เปิดเองทุกครั้ง (ทำครั้งเดียว):</b> ที่แถบดาวน์โหลดกด ⋯ ข้างไฟล์ .ics → "เปิดไฟล์ประเภทนี้เสมอ" · ถ้าไฟล์ไปเปิดในแอปปฏิทินของ Windows แทน ให้ตั้ง Outlook (classic) เป็นแอปเปิดไฟล์ .ics</p>
    
    <div class="row end"><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`);
}
// quiet = แค่ดาวน์โหลดไฟล์ (ไม่เปิดผ่านตัวช่วย ไม่ขึ้นคำอธิบาย) คืนชื่อไฟล์ — ใช้ตอนเปิด Outlook ผ่านตัวช่วยไม่สำเร็จ
async function downloadInviteDraft(id, meeting = inviteKind === 'meeting', quiet = false): Promise<string | undefined> {
  const d = inviteDraft(id); if (!d) return;
  // .eml เปิดคำเชิญมีทติ้งเป็น "ร่างที่ส่งได้" ไม่ได้ (Outlook เปิดเป็นคำเชิญที่ได้รับ) → เครื่องที่ไม่มีตัวช่วยส่งเป็นอีเมลนัดหมายปกติ
  if (meeting && !d.start) { toast('ยังไม่มีวันเวลานัด — ส่งเป็นอีเมลนัดหมายปกติ', 6000); meeting = false; }
  if (meeting) return downloadInviteIcs(id, d, quiet) || undefined;
  const name = `invite-${id}-${Date.now().toString(36)}.eml`;
  const dd = { ...d, body: `${d.body}\n\n${plainSigText()}`, html: plainMailHtml(d.body) };
  if (quiet) { saveBlob(new Blob([await composeEml(dd)], { type: 'message/rfc822' }), name); return name; }
  const help = `<div class="mh"><h3>เปิดเมลนัดหมายใน Outlook</h3>${xbtn()}</div>
    <p class="hint">ดาวน์โหลดร่างอีเมลนัดหมายแล้ว (อีเมลปกติ + ลายเซ็น) — <b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลดของเบราว์เซอร์ (มุมขวาบน) Outlook จะเปิดร่างพร้อมผู้รับ ตรวจแล้วกดส่ง</p>
    <p class="hint" style="margin-top:6px"><b>ให้เปิดเองทุกครั้ง (ทำครั้งเดียว):</b> ที่แถบดาวน์โหลดของ Edge กด ⋯ ข้างไฟล์ .eml → <b>"เปิดไฟล์ประเภทนี้เสมอ"</b> (Chrome: กดลูกศรข้างไฟล์ → "เปิดไฟล์ประเภทนี้เสมอ")</p>
    <div class="row end"><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`;
  let again = false; try { again = localStorage.getItem('inviteVia') === 'eml'; localStorage.setItem('inviteVia', 'eml'); } catch { /* ไม่จำก็ได้ */ }
  if (deliverEml(new Blob([await composeEml(dd)], { type: 'message/rfc822' }), name, null, () => openModal(help))) return;
  if (again) toast('ดาวน์โหลดร่างอีเมลนัดหมายแล้ว — กดไฟล์ที่แถบดาวน์โหลดเพื่อเปิดใน Outlook', 7000); else openModal(help);   // ครั้งแรกอธิบายเต็ม ครั้งต่อไปแค่แจ้งสั้น ๆ
}
function outlookCalendarInvite(id) {
  const d = inviteDraft(id); if (!d) return;
  if (!d.start) return toast('ยังไม่มีวันเวลานัด — กำหนดวันนัดก่อน');
  const q = { path: '/calendar/action/compose', rru: 'addevent', subject: d.subject, body: d.body, startdt: d.start + ':00+07:00', enddt: d.end + ':00+07:00', location: d.location, to: [d.to, d.cc].filter(Boolean).join(',') };
  window.open('https://outlook.office.com/calendar/deeplink/compose?' + Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&'), '_blank', 'noopener');
}
/* ส่งเมลนัดหมาย (หลังมอบหมาย/วางนัด/กดส่งซ้ำ): ถามทุกครั้งว่า "มีทติ้ง" (คำเชิญนัดประชุม ขึ้นในปฏิทิน Outlook) หรือ "อีเมลปกติ" · จำค่าที่เลือกล่าสุด
   อีเมลของระบบพร้อม (SMTP) → ระบบส่งให้เลย · ไม่พร้อม → เปิดใน Outlook บนเครื่องนี้ทันที แล้วกดส่งเอง */
async function offerInvite(id) {
  const d = inviteDraft(id), tk = tickets.find(x => x.id === id);
  if (!d || !tk) return;
  let st = null; if (tk.plan) { try { st = (await api('/mail/status')).state; } catch { /* ออฟไลน์ */ } }
  const auto = st === 'ok';
  openModal(`<div class="mh"><h3>ส่งเมลนัดหมาย${isMAJob(tk) ? ' MA' : ''}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 4px">${esc(tk.subject)}${tk.plan ? ` · ${tk.plan.date} ${tk.plan.from}–${tk.plan.to}` : ' · ยังไม่มีวันเวลา'}</p>
    <div class="inv-to"><div><b>ถึง (ลูกค้า)</b><span>${d.noCust ? '<em class="redt">ยังไม่มีอีเมลลูกค้า</em>' : esc(d.to.split(',').join(', '))}</span></div><div><b>สำเนา (ช่าง)</b><span>${esc((d.noCust ? d.to : d.cc).split(',').filter(Boolean).join(', ') || '-')}</span></div></div>
    ${d.noCust ? `<p class="hint redt" style="margin:6px 0 0">${ic('alert', 14, 2)} บริษัทนี้ยังไม่มีอีเมลของลูกค้า (Contact Person หรืออีเมลบริษัท) — ถ้าส่งตอนนี้ จะส่งถึงช่างอย่างเดียว${isManager(currentUser) ? ` · <a class="lnk" onclick="closeModal();openPartner('${tk.customer}')">เพิ่มอีเมลที่หน้าบริษัท</a>` : ''}</p>` : ''}
    ${tk.plan ? inviteKindPick() : '<p class="hint">ยังไม่มีวันเวลานัด — ส่งได้เฉพาะอีเมลปกติ</p>'}
    <p class="hint" style="margin:8px 0 0">${auto ? 'ระบบส่งจากอีเมลของบริษัทให้เลย ไม่ต้องเปิด Outlook' : 'ระบบเขียนข้อความภาษาอังกฤษให้ แล้วเปิด Outlook บนเครื่องนี้ทันที — ตรวจแล้วกดส่งใน Outlook'}</p>
    <div class="row end" style="flex-wrap:wrap"><button class="btn" onclick="closeModal()">ข้าม</button>${auto ? '' : `<button class="btn" onclick="sendInviteFile('${id}')" title="สำรอง: ใช้เมื่อ Outlook ไม่เปิด — กดไฟล์ที่ดาวน์โหลดแล้ว Outlook เปิดให้">${ic('download', 16, 2)}ดาวน์โหลดไฟล์</button>`}<button class="btn primary" onclick="sendInviteNow('${id}', ${auto})">${ic('send', 16, 2)}${auto ? 'ส่งเลย' : 'เปิดใน Outlook'}</button></div>`);
}
async function sendInviteNow(id, auto) {
  const tk = tickets.find(x => x.id === id);
  if (tk?.plan) readInviteKind(); else inviteKind = 'mail';
  closeModal();
  if (auto) {
    try { const r = await api(`/tickets/${id}/invite`, { meeting: inviteKind === 'meeting' }); toast(`ระบบส่ง${inviteKind === 'meeting' ? 'คำเชิญนัดประชุม' : 'อีเมลนัดหมาย'}แล้ว → ${r.to.join(', ')}${r.cc?.length ? ` (สำเนา ${r.cc.join(', ')})` : ''}`, 8000); return; }
    catch (e) { toast(`ระบบส่งเองไม่สำเร็จ (${e.message}) — เปิดใน Outlook แทน`, 6000); }
  }
  openMeetingInvite(id);
}
async function mailStatusCheck() {
  toast('กำลังตรวจอีเมลของระบบ…', 4000);
  let r = null; try { r = await api('/mail/status'); } catch (e) { return toast(e.message); }
  toast(r.state === 'ok' ? 'อีเมลของระบบพร้อม — ส่งคำเชิญนัดหมายให้ลูกค้าและช่างเองอัตโนมัติ' : r.state === 'off' ? 'ยังไม่ได้ตั้งค่า SMTP ที่เซิร์ฟเวอร์ (backend/.env) — ระบบยังส่งเมลเองไม่ได้ ใช้ Outlook ในเครื่องแทน' : `อีเมลของระบบใช้ไม่ได้ (${r.reason}) — ตรวจ SMTP_USER / SMTP_PASS ใน backend/.env`, 9000);
}
/* เปิด Outlook ผ่านตัวช่วยแล้วรอสัญญาณว่าตัวช่วยตอบ: ตัวช่วยรุ่น 3 เรียกกลับ server ทันทีที่รับคำสั่ง (ack) · รุ่นเก่าไม่เรียกกลับ จึงถือว่าเปิดแล้วถ้าหน้าเว็บเสียโฟกัส (Outlook ขึ้นหน้าต่าง)
   ไม่มีสัญญาณใน 12 วินาที (ยังไม่ติดตั้ง / เบราว์เซอร์ไม่อนุญาต) → onFail เสนอทางเลือกที่ไม่ต้องติดตั้ง (Outlook เว็บ / อีเมลธรรมดา)
   เปิดลิงก์ทันทีที่กด ไม่ตรวจล่วงหน้า: เบราว์เซอร์ถามขออนุญาตเปิดโปรแกรมครั้งเดียว (ให้ติ๊ก "จำไว้") และการรอผู้ใช้กดอนุญาตไม่ทำให้ถือว่าไม่ได้ติดตั้ง */
async function launchHelper(url, onOpen, onFail) {
  if (EMBEDDED) { onFail?.('embedded'); return; }
  let t = null; try { t = (await api('/helper/nonce')).t; } catch { /* ออฟไลน์: ไม่มี ack ใช้สัญญาณเสียโฟกัสอย่างเดียว */ }
  let done = false, poll = null, to = null;
  // มีรหัส (ปกติ): ถือว่าเปิดได้ "เฉพาะ" เมื่อตัวช่วยตอบกลับ — เสียโฟกัสอย่างเดียวไม่นับ (เครื่องที่ไม่มีตัวช่วย Windows ขึ้นกล่อง "หาแอปเปิดลิงก์" ทำให้เสียโฟกัส เว็บเลยเข้าใจผิดว่าเปิดแล้ว)
  const onBlur = () => { if (!t) finish(true); }, onVis = () => { if (document.hidden && !t) finish(true); };
  const finish = (opened) => {
    if (done) return; done = true;
    window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onVis); clearInterval(poll); clearTimeout(to);
    if (!opened) api('/helper/log?e=noack').catch(() => {});   // ให้ทีมดูได้ว่าเครื่องไหนเปิดตัวช่วยไม่ได้
    (opened ? onOpen : onFail)?.();
  };
  window.addEventListener('blur', onBlur); document.addEventListener('visibilitychange', onVis);
  if (t) poll = setInterval(async () => { try { const { v } = await api(`/helper/status?t=${t}`); if (v != null) { store.set(helperKey(), v); finish(true); } } catch { /* รหัสหมดอายุ */ } }, 700);
  to = setTimeout(() => finish(false), 20000);   // เผื่อเวลากด "เปิด" ในกล่องถามของเบราว์เซอร์
  location.href = url + (t ? `&cb=${encodeURIComponent(helperAck())}&t=${t}` : '');
}
// Outlook เว็บ (ไม่ต้องติดตั้งอะไร): เปิดร่างอีเมลนัดหมาย · ต้องล็อกอินอีเมลบริษัท (Microsoft 365) ในเบราว์เซอร์
// เมลนัดเป็นอีเมลธรรมดา (ไม่ใช่นัดประชุม) — นัดประชุมใน Outlook ใส่ลิงก์ Microsoft Teams ให้เองและไม่ใส่ลายเซ็น
function outlookWebInvite(id) {
  const d = inviteDraft(id); if (!d) return;
  window.open(`https://outlook.office.com/mail/deeplink/compose?${mailQuery(d)}`, '_blank', 'noopener');
}
function openMeetingInvite(id, useHelper = false) {
  const d = inviteDraft(id); if (!d) return;
  closeModal();
  const meeting = inviteKind === 'meeting' && !!d.start;
  // เบราว์เซอร์นี้ยังไม่เคยเปิด Outlook ผ่านตัวช่วยได้ (เครื่องอื่นในออฟฟิศ): ไม่ปล่อยให้รอ 12 วินาทีเปล่า ๆ → ชวนติดตั้งตัวช่วยก่อน (เมลแบบฟอร์ม + ลายเซ็น + มีทติ้ง ต้องใช้ตัวช่วย)
  if (/Windows/.test(navigator.userAgent) && !isPhone() && !EMBEDDED && !useHelper && !helperSeen()) {
    return inviteHelperModal(id, 'new');   // ทางหลักคือเปิดใน Outlook ผ่านตัวช่วย — ถามทุกครั้งจนกว่าจะติดตั้ง (ไม่จำ "ไม่ต้องติดตั้ง" ไว้ ไม่งั้นเครื่องนั้นจะไม่ถูกชวนติดตั้งอีก)
  }
  if (/Windows/.test(navigator.userAgent) && !isPhone() && !EMBEDDED) {
    toast('กำลังเปิด Outlook…', 5000);
    const url = meeting ? `guru-outlook://meeting?${mailQuery(d)}&start=${encodeURIComponent(d.start)}&end=${encodeURIComponent(d.end)}&location=${encodeURIComponent(d.location)}` : `guru-outlook://compose?${mailQuery(d)}`;
    launchHelper(url, () => { const v = +store.get(helperKey(), 0);
      if (v && v < HELPER_VERSION) return helperOldModal(v);   // ตัวช่วยรุ่นเก่า: เปิดได้ แต่มีทติ้งไม่มีลายเซ็น/รูปแบบ และเปิดช้ากว่า
      toast(meeting ? 'เปิดคำเชิญนัดประชุมใน Outlook แล้ว — กด "ส่ง" (Send) แล้วนัดจะขึ้นในปฏิทิน' : 'เปิดร่างอีเมลใน Outlook แล้ว — ตรวจแล้วกด "ส่ง"', 7000); }, why => why === 'embedded' ? inviteHelperModal(id, why) : inviteFileFallback(id, meeting));
    return;
  }
  if (meeting) outlookCalendarInvite(id); else location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`;
}
/* แก้เบี้ยเลี้ยงของงาน (ไม่ใช่ MA) ภายหลัง */
function openFeeEdit(id) {
  const tk = tickets.find(x => x.id === id); if (!tk || !isManager(currentUser)) return;
  openModal(`<div class="mh"><h3>เบี้ยเลี้ยง ${id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 6px">${esc(tk.subject)}</p>
    <label class="fl">บาท ต่อช่าง 1 คน <small>ไม่บังคับ — เว้นว่าง = ไม่มีเบี้ยเลี้ยง</small><input id="feeIn" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${tk.fee ?? ''}" placeholder="เช่น 500"></label>
    <div class="err" id="feeErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveFee('${id}')">บันทึก</button></div>`);
}
async function saveFee(id) {
  const v = $('feeIn').value.trim();
  if (v !== '' && !(Number(v) >= 0 && Number(v) <= 1000000)) { $('feeErr').textContent = 'ใส่จำนวนเงิน 0–1,000,000 บาท'; return; }
  if (await call(`/tickets/${id}/fee`, { fee: v === '' ? null : Number(v) }, 'feeErr')) { closeModal(); toast('บันทึกเบี้ยเลี้ยงแล้ว'); renderAll(); if (sheetStack.length) renderSheet(); }
}
/* ตัวช่วยไม่ตอบ (Outlook ไม่ขึ้น) → ดาวน์โหลดไฟล์ให้ทันทีโดยไม่ต้องกดอะไรเพิ่ม: .ics = นัดประชุมลงปฏิทิน · .eml = อีเมลนัดหมายปกติ (ทั้งคู่มีลายเซ็น) แล้วชวนติดตั้งตัวช่วยไว้ครั้งหน้า */
async function inviteFileFallback(id, meeting) {
  let name; try { name = await downloadInviteDraft(id, meeting, true); } catch { /* สร้างไฟล์ไม่ได้ */ }
  if (!name) return inviteHelperModal(id, 'fail');
  const ics = name.endsWith('.ics');
  openModal(`<div class="mh"><h3>Outlook ไม่เปิด — ดาวน์โหลดไฟล์ให้แล้ว</h3>${xbtn()}</div>
    <p class="hint"><b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลดของเบราว์เซอร์ (มุมขวาบน) Outlook จะเปิด${ics ? 'นัดประชุม มีผู้เข้าร่วม วันเวลา สถานที่ ข้อความและลายเซ็นครบ → ตรวจแล้วกด <b>Send / Send Update</b> นัดจะขึ้นในปฏิทิน' : 'ร่างอีเมลนัดหมาย มีผู้รับและลายเซ็นครบ → ตรวจแล้วกด <b>ส่ง</b>'}</p>
    ${ics ? `<p class="hint redt" style="margin-top:6px">${ic('alert', 14, 2)} ถ้าในนัดมีลิงก์ Teams ให้กด <b>Don't Host Online</b> ด้านบนของนัดก่อนส่ง</p>` : ''}
    <p class="hint" style="margin-top:6px">ครั้งหน้าให้ Outlook เปิดเองทันที (ไม่ต้องกดไฟล์): ติดตั้งตัวช่วย Outlook ครั้งเดียวต่อเครื่อง</p>
    <div class="row end" style="flex-wrap:wrap"><button class="btn" onclick="installHelper()">${ic('download', 16, 2)}ติดตั้งตัวช่วย</button><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`);
}
async function sendInviteFile(id) {
  const tk = tickets.find(x => x.id === id);
  if (tk?.plan) readInviteKind(); else inviteKind = 'mail';
  closeModal();
  const name = await downloadInviteDraft(id, inviteKind === 'meeting', true);
  if (name) openModal(`<div class="mh"><h3>ดาวน์โหลดไฟล์แล้ว</h3>${xbtn()}</div>
    <p class="hint"><b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลด (มุมขวาบน) Outlook จะเปิด${name.endsWith('.ics') ? 'นัดประชุมให้ → กด <b>Send / Send Update</b> นัดจะขึ้นในปฏิทิน · ถ้ามีลิงก์ Teams ให้กด <b>Don\'t Host Online</b> ก่อนส่ง' : 'ร่างอีเมลนัดหมาย → ตรวจแล้วกด <b>ส่ง</b>'}</p>
    <div class="row end"><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`);
}
function helperOldModal(v) {
  openModal(`<div class="mh"><h3>อัปเดตตัวช่วย Outlook</h3>${xbtn()}</div>
    <p class="hint">เครื่องนี้ใช้ตัวช่วย Outlook รุ่น ${v} (ล่าสุดรุ่น ${HELPER_VERSION}) — รุ่นเก่ายังเปิด Outlook ได้ แต่เนื้อเมลยังเป็นแบบเก่า (ตาราง) — รุ่นใหม่เป็นอีเมลปกติ · อัปเดตครั้งเดียวต่อเครื่อง ไม่ต้องเป็นผู้ดูแลระบบ</p>
    <div class="row end"><button class="btn" onclick="closeModal()">ไว้ทีหลัง</button><button class="btn primary" onclick="installHelper()">${ic('download', 16, 2)}อัปเดตตัวช่วย</button></div>`);
}
/* เปิด Outlook ไม่ได้: ส่วนใหญ่ = เครื่องนี้ยังไม่ได้ติดตั้งตัวช่วย Outlook (ติดตั้งครั้งเดียวต่อเครื่อง ไม่ต้องเป็นผู้ดูแลระบบ) → ติดตั้งแล้วเปิดต่อให้ทันที */
/* why: 'new' = เบราว์เซอร์นี้ยังไม่เคยใช้ตัวช่วย (ชวนติดตั้งก่อน ไม่ต้องรอ) · 'embedded' = หน้าต่างในแอป Claude · อื่น ๆ = สั่งเปิดแล้วไม่ตอบใน 12 วินาที */
function inviteHelperModal(id, why = '') {
  const emb = why === 'embedded', fresh = why === 'new';
  openModal(`<div class="mh"><h3>${emb ? 'เปิดโปรแกรม Outlook จากเบราว์เซอร์นี้ไม่ได้' : fresh ? 'ติดตั้งตัวช่วย Outlook (ครั้งเดียวต่อเครื่อง)' : 'ยังเปิด Outlook บนเครื่องนี้ไม่ได้'}</h3>${xbtn()}</div>
    <p class="hint">${emb ? EMBEDDED_MSG : `${fresh ? 'เครื่องนี้ยังไม่ได้ติดตั้งตัวช่วย Outlook' : 'Outlook ไม่ตอบ: เครื่องนี้น่าจะยังไม่ได้ติดตั้งตัวช่วย Outlook หรือเป็นรุ่นเก่า'} — เลือกได้ 2 ทาง:<br>① <b>เปิดแบบไม่ต้องติดตั้ง</b>: ดาวน์โหลดร่าง (.eml) เป็นอีเมลนัดหมายปกติ + ลายเซ็นบริษัท กดไฟล์แล้ว Outlook เปิดให้ · เลือก "มีทติ้ง" ได้ไฟล์นัดประชุม (.ics) กดแล้ว Outlook เปิดหน้าต่างนัดประชุมให้กดส่ง<br>② <b>ติดตั้งตัวช่วย</b> (แนะนำ · 1 นาที ครั้งเดียว): Outlook เปิดเองทันทีทุกครั้ง ใช้ลายเซ็นจริงใน Outlook ของคุณ และมีทติ้งลงปฏิทินได้สมบูรณ์<br>กด "ติดตั้ง" → เปิดไฟล์ <b>install-guru-outlook.cmd</b> ที่ดาวน์โหลด (ไม่ต้องเป็นผู้ดูแลระบบ) → กลับมาที่หน้านี้กด "ทำต่อ" Outlook จะเปิดเมลให้ทันที · ถ้าเบราว์เซอร์ถาม "เปิด guru-outlook?" ให้ติ๊ก "อนุญาตเสมอ" แล้วกดเปิด<br><small>ใช้กับโปรแกรม Outlook บนคอม (Outlook คลาสสิก) · ถ้าเครื่องใช้ "Outlook (new)" ให้สลับกลับเป็นคลาสสิกก่อน</small>`}</p>
    <div class="row end" style="flex-wrap:wrap"><button class="btn link" onclick="closeModal();inviteKind === 'meeting' ? outlookCalendarInvite('${id}') : outlookWebInvite('${id}')">Outlook เว็บ</button><button class="btn" onclick="closeModal();downloadInviteDraft('${id}')">${fresh ? 'เปิดแบบไม่ต้องติดตั้ง (.eml)' : 'ไฟล์ .eml'}</button>${emb ? '' : `${fresh ? `<button class="btn" onclick="openMeetingInvite('${id}', true)">ติดตั้งไว้แล้ว เปิดเลย</button>` : ''}<button class="btn primary" onclick="installHelper(() => openMeetingInvite('${id}', true))">${ic('download', 16, 2)}${fresh ? 'ติดตั้ง' : 'ติดตั้ง/อัปเดตตัวช่วย'}</button>`}</div>`);
}
const reportMailBtns = id => isStaff(currentUser) ? `<button class="btn alert" onclick="sendConfirmMail('${id}')">${ic('send', 16, 2)}ส่งอีเมลยืนยัน</button>` : '';
/* ใบรายงานงาน MA: รูปแบบ Customer Service Report ของบริษัท จบใน A4 หน้าเดียว (รูปประกอบถ้ามีไปต่อหน้าสอง) */
const box = ok => (ok ? '&#9745;' : '&#9744;');
const CSR_L = {
  en: { rno: 'Report No.', job: 'Job No.', foot: 'This document was generated by the Guru IT Service Desk', title: 'IT MAINTENANCE REPORT', date: 'Date', cname: 'Customer Name', caddr: 'Customer Address', hw: 'MAINTENANCE SERVER AND NETWORK EQUIPMENTS', hardware: 'Hardware', check: 'Check', note: 'Note', pc: 'IT MAINTENANCE ( USERS COMPUTER )', name: 'Name', disk: 'Disk Clean', win: 'Windows update', virus: 'Virus Scan', notes: 'NOTE', done: 'WORK DONE', eng: 'ENGINEER SIGN', contact: 'CONTACT SIGN – OFF', sig: 'signature', photos: 'Photos' },
};
function csrDoc(tk, l = 'en') {
  const L = CSR_L.en;   // ใบรายงาน MA ใช้ป้ายภาษาอังกฤษทั้งสองฉบับ
  const r = tk.report, c = r.checklist, s = siteOf(tk), so = r.signoff;
  const hwCell = h => { if (!h) return '<td></td><td></td><td></td>'; const x = c.hw.find(y => y.item === h); return `<td>${h}</td><td class="c">${box(x?.ok)}</td><td>${esc(x?.note || '')}</td>`; };
  const d = r.at, date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;
  const pc = (c.pc || []).filter(x => x?.name);   // เฉพาะเครื่องที่ติ๊ก ไม่มีแถวว่าง
  return `<div class="csr">
    <header class="csr-top"><img src="img/logo-old.png" alt="Guru IT Solution Co., Ltd." width="150" height="44">
      <div class="csr-co"><b>Guru IT Solution Co.,Ltd.</b><br>206/120 Metro Park Sathorn-Kanlapaphruek Village,<br>Bang Wa, Phasi Charoen, Bangkok 10160, Thailand<br>Phone: 02 114 7328 Ext. 101<br>Email: Helpdesk1@guru-itsolution.com<br>Web: www.guru-itsolution.com</div></header>
    <div class="csr-bar blue">${L.title}</div>
    <div class="csr-meta"><span><b>${L.rno}:</b> ${esc(r.no)}</span><span><b>${L.job}:</b> ${tk.id}</span></div>
    <div class="csr-info"><div><div><b>${L.date} :</b> ${date}</div><div><b>${L.cname} :</b> ${esc(enCust(tk.customer))}</div></div><div><div><b>${L.caddr} :</b><br>${s?.name && s.name !== 'ที่ตั้งหลัก' ? esc(s.name) + '<br>' : ''}${esc(s?.address || '-')}</div></div></div>
    <div class="csr-bar orange"></div>
    <table class="csr-t csr-hw"><tr><th colspan="6" class="csr-h">${L.hw}</th></tr>
      <tr class="csr-sub"><th>${L.hardware}</th><th>${L.check}</th><th>${L.note}</th><th>${L.hardware}</th><th>${L.check}</th><th>${L.note}</th></tr>
      ${Array.from({ length: 5 }, (_, i) => [MA_HW[i], MA_HW[i + 5]]).map(([a, b]) => `<tr>${hwCell(a)}${hwCell(b)}</tr>`).join('')}
      </table>${pc.length ? `<table class="csr-t csr-u"><tr><th colspan="6" class="csr-h">${L.pc}</th></tr>
      <tr class="csr-sub"><th>#</th><th>${L.name}</th><th>${L.disk}</th><th>${L.win}</th><th>${L.virus}</th><th>${L.note}</th></tr>
      ${pc.map((x, i) => `<tr><td class="c">${i + 1}.</td><td>${esc(x.name)}</td><td class="c">${box(x.disk)}</td><td class="c">${box(x.win)}</td><td class="c">${box(x.virus)}</td><td>${esc(x.note || '')}</td></tr>`).join('')}
    </table>` : ''}
    <p class="csr-note"><b>${L.notes} :</b> ${esc(c.notes || '')}</p>
    <p class="csr-note"><b>${L.done} :</b> ${esc(String(r.summary || "").split(custName(tk.customer)).join(enCust(tk.customer)))} · ${num(r.hours)} hrs · ${esc(r.no)} / ${tk.id}</p>
    <div class="csr-sign"><div><div class="csr-sh">${L.eng}</div><div class="csr-sg typed${/[\u0E00-\u0E7F]/.test(enUser(r.by)) ? ' thname' : ''}">${esc(enUser(r.by)).split(' ').join('<i style="display:inline-block;width:.9em"></i>')}</div><div class="csr-sn" aria-hidden="true">&nbsp;</div><div class="csr-sd">${fmtD(r.at)}</div></div>
      <div><div class="csr-sh">${L.contact}</div><div class="csr-sg">${so ? `<img src="${so.sig}" alt="">` : ''}</div><div class="csr-sn">( ${so ? esc(so.name) : L.sig} )</div>${so ? `<div class="csr-sd">${fmtD(so.at)}</div>` : ''}</div></div>
    <footer class="csr-foot">${L.foot} · ${fmtS(new Date())}</footer>
    ${r.photos?.length ? `<div class="p-newpage"><h2>${L.photos}</h2><div class="p-photos">${r.photos.filter(p => PHOTOS[p]).map(p => `<img src="${PHOTOS[p]}" alt="">`).join('')}</div></div>` : ''}
  </div>`;
}
/* ตารางอุปกรณ์ที่ดำเนินการในใบรายงาน (แต่ละ "สิ่งที่ทำ" เป็นข้อความแยก ให้แปลเป็นอังกฤษได้ทีละคำ) */
/* ชื่อที่ใช้ในใบรายงาน: ชื่อผู้ใช้ ถ้าไม่มีใช้ชื่อเครื่อง (Computer name) ถ้าไม่มีอีกใช้รุ่น — ชื่อเดียว ไม่ต่อกันให้ยาว */
const devName = d => d.user || d.host || d.name;
function devDocTable(r) {
  const d = r.devices || []; if (!d.length) return '';
  return `<h2>อุปกรณ์ที่ดำเนินการ</h2><table class="p-grid p-dev"><tr><th>#</th><th>เครื่อง</th>${DEV_ACTS.map(([, l]) => `<th class="c">${l}</th>`).join('')}<th>หมายเหตุ</th></tr>
    ${d.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc(devName(x))}${devName(x) !== x.name ? `<br><small>${esc(x.name)}</small>` : ''}</td>${DEV_ACTS.map(([k]) => `<td class="c">${box((x.acts || []).includes(k))}</td>`).join('')}<td>${esc(x.note || '')}</td></tr>`).join('')}</table>`;
}
function reportHtml(tk, l?) {
  const r = tk.report, s = siteOf(tk), so = r.signoff, st = signState(tk);
  const started = tk.history.filter(h => h.to === 'in_progress').at(-1)?.at;
  if (r.checklist) return csrDoc(tk, l || 'en');
  return paperHead('IT Maintenance Report', 'Service Report', `<div class="p-no">เลขที่ <b>${r.no}</b></div><div class="p-no">วันที่ ${fmtD(r.at)}</div>`)
  + `<table class="p-grid">
      <tr><th>ชื่อลูกค้า</th><td colspan="3"><b>${esc(custName(tk.customer))}</b></td></tr>
      <tr><th>สถานที่ปฏิบัติงาน</th><td colspan="3">${[s?.name && s.name !== 'ที่ตั้งหลัก' ? s.name : '', tk.location].filter(Boolean).map(esc).join(' · ') || '-'}<br><small>${esc(s?.address || '')}</small></td></tr>
      <tr><th>ผู้ติดต่อ</th><td>${esc(s?.contact || '-')}</td><th>โทรศัพท์</th><td>${esc(s?.phone || '-')}</td></tr>
      <tr><th>เลขที่งาน</th><td class="mono">${tk.id}</td><th>วันที่ได้รับแจ้ง</th><td>${fmt(tk.history[0].at)}</td></tr>
      <tr><th>ประเภทงาน</th><td>${(CATEGORIES[tk.category] || CATEGORIES.other).label}</td><th>ระดับความสำคัญ</th><td>${PRIORITY_LABEL[tk.priority]}</td></tr>
      <tr><th>ปัญหาที่ได้รับแจ้ง</th><td colspan="3">${esc(tk.subject)}</td></tr>
    </table>
    <h2>รายละเอียดการดำเนินงาน</h2><p class="p-text">${esc(r.summary)}</p>
    ${devDocTable(r)}
    <table class="p-grid">
      <tr><th>อุปกรณ์ / อะไหล่ที่ใช้ในการปฏิบัติงาน</th><td colspan="3">${esc(r.parts || '-')}</td></tr>
      <tr><th>ช่างผู้ปฏิบัติงาน</th><td>${esc(nameOf(r.by))}</td><th>ระยะเวลาปฏิบัติงาน</th><td>${hrs(r.hours)}</td></tr>
      <tr><th>เริ่มดำเนินการ</th><td>${started ? fmt(started) : '-'}</td><th>แล้วเสร็จเมื่อ</th><td>${fmt(r.at)}</td></tr>
    </table>
    ${r.photos?.length ? `<h2>รูปภาพประกอบ</h2><div class="p-photos">${r.photos.filter(p => PHOTOS[p]).map(p => `<img src="${PHOTOS[p]}" alt="รูปหลังดำเนินการ">`).join('')}</div>` : ''}
    <div class="p-signs">
      <div class="p-sign"><div class="p-sigbox typed">${esc(nameOf(r.by))}</div><b>( ${esc(nameOf(r.by))} )</b><small>ผู้ปฏิบัติงาน · ${fmtD(r.at)}</small><small class="muted">ยืนยันตัวตนผ่านบัญชีผู้ใช้ของระบบ</small></div>
      <div class="p-sign"><div class="p-sigbox">${so ? `<img src="${so.sig}" alt="ลายเซ็นผู้รับบริการ">` : `<span class="p-wait">${st === 'nosign' ? 'ปิดงานโดยไม่มีลายมือชื่อผู้รับบริการ' : 'อยู่ระหว่างรอลงนามรับงาน'}</span>`}</div>
        <b>( ${so ? esc(so.name) : '.................................'} )</b><small>ผู้รับบริการ${so?.position ? ' · ' + esc(so.position) : ''}${so ? ' · ' + fmtD(so.at) : ''}</small>
        ${so ? `<small class="muted">${so.via === 'onsite' ? 'ลงนามรับงานด้วยลายมืออิเล็กทรอนิกส์ ณ สถานที่ปฏิบัติงาน' : 'ลงนามรับงานทางอิเล็กทรอนิกส์ผ่านระบบ'} · ${fmtS(so.at)}</small>` : ''}</div>
    </div>
    ${st === 'nosign' ? `<div class="p-note">หมายเหตุ: ปิดงานโดยไม่มีลายมือชื่อผู้รับบริการ — เหตุผล: ${esc(r.closedNoSign || '-')}</div>` : ''}
    <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · สถานะเอกสาร: ${DOC_SIGN[st]} · วันที่จัดพิมพ์ ${fmtS(new Date())}</footer>`;
}
function openReport(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !canSeeReport(currentUser, tk)) return;
  openDoc(`ใบรายงาน ${tk.report.no}`, reportHtml(tk), reportMailBtns(id));
}

/* ---------- รายงานสรุป (หัวหน้าทีม / ผู้ดูแล) ---------- */
/* ช่วงเวลาแบบ YouTube Studio: ช่วงล่าสุด (7/28/90/365 วัน) · ตลอดเวลา · รายเดือน 'm:YYYY-MM' · รายปี 'y:YYYY'
   ทุกส่วนของแดชบอร์ดอ่านช่วงจาก rptRange() ที่เดียว · prevRange = ช่วงก่อนหน้าที่ยาวเท่ากัน (เดือนก่อน / ปีก่อน) ไว้เทียบ ▲▼ */
const PERIODS = { 7: '7 วันล่าสุด', 28: '28 วันล่าสุด', 90: '90 วันล่าสุด', 365: '365 วันล่าสุด', all: 'ตลอดเวลา' };
function rptRange(f: any = rpt) {
  const p = String(f.period), now = Date.now(), cap = (t: number) => Math.min(t, now + 1);
  let m = p.match(/^m:(\d{4})-(\d\d)$/);
  if (m) { const a = new Date(+m[1], +m[2] - 1, 1), b = new Date(+m[1], +m[2], 1);
    return { from: a.getTime(), to: cap(b.getTime()), all: false, kind: 'month', label: a.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }), short: a.toLocaleDateString(loc(), { month: 'short' }) }; }
  m = p.match(/^d:(\d{4})-(\d\d)-(\d\d)$/);   // รายวัน 'd:YYYY-MM-DD' (วันในอนาคตได้ ไว้ดูงานที่นัดไว้)
  if (m) { const a = new Date(+m[1], +m[2] - 1, +m[3]), b = new Date(+m[1], +m[2] - 1, +m[3] + 1);
    return { from: a.getTime(), to: b.getTime(), all: false, kind: 'day', label: a.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), short: a.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }; }
  m = p.match(/^y:(\d{4})$/);
  if (m) { const a = new Date(+m[1], 0, 1), b = new Date(+m[1] + 1, 0, 1);
    return { from: a.getTime(), to: cap(b.getTime()), all: false, kind: 'year', label: 'ปี ' + a.toLocaleDateString(loc(), { year: 'numeric' }), short: a.toLocaleDateString(loc(), { year: 'numeric' }) }; }
  if (p === 'all') return { from: 0, to: now + 1, all: true, kind: 'all', label: 'ตลอดเวลา', short: 'ทั้งหมด' };
  const d = +p || 28;
  return { from: now - d * 86400000, to: now + 1, all: false, kind: 'recent', label: PERIODS[d] || `${d} วันล่าสุด`, short: `${d} วัน` };
}
function prevRange(r = rptRange()) {
  if (r.all) return null;
  // เดือนก่อน / ปีก่อน: ทั้งเดือน (ทั้งปี) · ถ้าช่วงที่เลือกยังไม่จบ (เดือนนี้/ปีนี้) เทียบเฉพาะจำนวนวันเท่ากัน
  if (r.kind === 'month' || r.kind === 'year') { const a = new Date(r.from); if (r.kind === 'month') a.setMonth(a.getMonth() - 1); else a.setFullYear(a.getFullYear() - 1);
    return { from: a.getTime(), to: r.to < Date.now() - 60000 ? r.from : Math.min(r.from, a.getTime() + (r.to - r.from)) }; }   // จบแล้ว = เทียบทั้งเดือน/ปีก่อน (ก.พ. เทียบ ม.ค. ทั้งเดือน)
  return { from: r.from - (r.to - r.from), to: r.from };
}
const periodLabel = () => rptRange().label;
const rangeDays = (r = rptRange()) => Math.max(1, Math.round((r.to - r.from) / 86400000));
function reportRows(f: any = rpt) {
  const rr = rptRange(f);
  return (f === rpt ? rptTickets(currentUser) : visibleTickets(currentUser)).filter(x => x.report && x.report.at.getTime() >= rr.from && x.report.at.getTime() < rr.to && (f.partner === 'all' || x.customer === f.partner) && (!f.tech || f.tech === 'all' || x.report.by === f.tech))
    .sort((a, b) => b.report.at - a.report.at);
}
function byPartner(rows) {
  const g: Record<string, any> = {};
  rows.forEach(x => { const p = g[x.customer] ||= { id: x.customer, n: 0, signed: 0, hours: 0, sites: new Set(), rows: [] };
    p.n++; p.hours += +x.report.hours || 0; p.sites.add(x.siteId); p.rows.push(x); if (x.report.signoff) p.signed++; });
  return Object.values(g).sort((a, b) => b.n - a.n);
}
function setRptView(v) { rpt.view = v; renderAll(); }
/* แดชบอร์ดสรุปผล: เลือกดูแยกตามบริษัทลูกค้า / ช่าง / หมวดงาน / สถานะ เป็นแท่งเทียบกัน */
const DASH = [['partner', 'บริษัทลูกค้า'], ['tech', 'ช่าง'], ['cat', 'หมวดงาน'], ['status', 'สถานะ'], ['time', 'ตามเวลา']];
function setRptDim(k) { rpt.dim = k; renderAll(); }
function dashGroups(rows) {
  const g: Record<string, any> = {}, add = (k, label, h) => { const o = g[k] ||= { label, n: 0, h: 0 }; o.n++; o.h += h; };
  if (rpt.dim === 'status') rptTickets(currentUser).filter(x => rpt.partner === 'all' || x.customer === rpt.partner).forEach(x => add(x.status, STATUS_LABEL[x.status], 0));
  else rows.forEach(x => { const h = +x.report.hours || 0;
    if (rpt.dim === 'tech') add(x.report.by, nameOf(x.report.by), h); else if (rpt.dim === 'cat') add(catOf(x), CATEGORIES[catOf(x)].label, h);
    else if (rpt.dim === 'time') { // รายวัน (ช่วงสั้น) หรือรายสัปดาห์เมื่อเลือก 90 วัน/ทั้งหมด — เรียงตามวันที่
      const wk = rptRange().all || rangeDays() > 45, d = new Date(x.report.at); if (wk) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      add(d.toLocaleDateString('sv'), `${wk ? 'สัปดาห์ ' : ''}${fmtD(d)}`, h); }
    else add(x.customer, custName(x.customer), h); });
  return Object.entries(g).sort(rpt.dim === 'time' ? (a, b) => (a[0] < b[0] ? -1 : 1) : (a, b) => b[1].n - a[1].n).map(e => e[1]);
}
const dashHtml = rows => { const d = dashGroups(rows), max = Math.max(1, ...d.map(x => x.n));
  return `<div class="tchips dim" role="tablist" aria-label="เลือกข้อมูล">${DASH.map(([k, l]) => `<button role="tab" aria-selected="${rpt.dim === k}" class="${rpt.dim === k ? 'on' : ''}" onclick="setRptDim('${k}')">${l}</button>`).join('')}</div>
  <div class="card dash">${d.length ? d.map(x => `<div class="dbar"><div class="dl"><b>${esc(x.label)}</b><small>${x.n} งาน${x.h ? ' · ' + hrs(x.h) : ''}</small></div><div class="dtrack"><i style="width:${Math.round(x.n / max * 100)}%"></i></div></div>`).join('') : empty('ยังไม่มีข้อมูลในช่วงนี้', 'chart')}</div>`; };
/* แดชบอร์ดผู้บริหาร: ตัวเลขหลัก · งานที่ต้องดูแล · แนวโน้ม 8 สัปดาห์ · งานเสร็จต่อบริษัท (ใช้ข้อมูลเดิมทั้งหมด) */
/* แดชบอร์ดหน้ารายงาน (สไตล์ Purple): การ์ดตัวเลขไล่สี 3 ใบ · กราฟแท่งงานใหม่รายเดือนแยกประเภท · โดนัทสัดส่วนงานตามหมวด
   สีของข้อมูลใช้ชุด categorical ที่ผ่านการตรวจแล้ว (ฟ้า ส้ม เขียวน้ำทะเล เหลือง ชมพู) · การ์ดไล่สีเป็นของตกแต่ง ไม่ได้แทนข้อมูล */
function purpleDash(chartsOnly = false) {
  const u = currentUser, DAY_MS = 86400000, now = Date.now(), today = new Date().toLocaleDateString('sv');
  const all = rptTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner);
  const rr = rptRange(), pr = prevRange(rr), span = pr ? 1 : 0, since = rr.from;
  const at = x => x.history[0].at.getTime(), doneAt = x => x.report.at.getTime();
  const done = all.filter(x => x.report && doneAt(x) >= since && doneAt(x) < rr.to);
  const prevDone = pr ? all.filter(x => x.report && doneAt(x) >= pr.from && doneAt(x) < pr.to).length : 0;
  const open = all.filter(isOpen), overdue = open.filter(x => x.plan && x.plan.date < today);
  const rate = avgRating(done), rated = done.filter(x => x.rating).length;
  const chg = prevDone ? Math.round((done.length - prevDone) / prevDone * 100) : null;
  const doneFoot = !span ? 'ทั้งหมดในระบบ' : chg === null ? (done.length ? 'ช่วงก่อนหน้าไม่มีงาน' : 'ยังไม่มีงานเสร็จ') : chg === 0 ? 'เท่ากับช่วงก่อนหน้า' : `${chg > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${Math.abs(chg)}% จากช่วงก่อนหน้า`;
  const card = (cls, title, val, foot, icon) => `<div class="pd-card ${cls}"><div class="pd-ic">${ic(icon, 26, 1.8)}</div><div class="pd-t">${title}</div><div class="pd-v">${val}</div><div class="pd-f">${foot}</div></div>`;
  // กราฟแท่ง: งานใหม่ 8 เดือนล่าสุด แยกแจ้งเหตุ / MA / ร้องเรียน / ทิกเก็ต (LINE)
  const TY = [['service', 'งานช่าง/บริการ'], ['incident', 'แจ้งเหตุ'], ['ma', 'MA'], ['complaint', 'ร้องเรียน'], ['line', 'ทิกเก็ต']] as const;
  const months = Array.from({ length: 8 }, (_, i) => { const d = new Date(new Date().getFullYear(), new Date().getMonth() - (7 - i), 1); return { key: d.toLocaleDateString('sv').slice(0, 7), label: d.toLocaleDateString(loc(), { month: 'short' }) }; });
  const cnt = months.map(m => TY.map(([k]) => all.filter(x => typeOf(x) === k && x.history[0].at.toLocaleDateString('sv').slice(0, 7) === m.key).length));
  const raw = Math.max(1, ...cnt.flat()), step = raw <= 5 ? 1 : raw <= 10 ? 2 : raw <= 25 ? 5 : raw <= 50 ? 10 : raw <= 100 ? 20 : Math.pow(10, Math.floor(Math.log10(raw))) , top = Math.ceil(raw / step) * step;
  const W = 640, H = 250, L = 34, R = 8, T = 10, B = 28, pw = W - L - R, ph = H - T - B, gw = pw / months.length, bw = 14, gap = 3;
  const Y = v => T + ph - v / top * ph;
  const bar = (x, v, k) => { if (!v) return ''; const h = v / top * ph, r = Math.min(4, h / 2), y = Y(v); return `<path d="M${x},${T + ph}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${T + ph}Z" class="pd-s${k + 1}"/>`; };
  const grid = Array.from({ length: top / step + 1 }, (_, i) => i * step).map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="pd-grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="pd-ax">${v}</text>`).join('');
  const groups = months.map((m, i) => { const x0 = L + i * gw + (gw - (TY.length * bw + (TY.length - 1) * gap)) / 2;
    return `<g>${cnt[i].map((v, k) => bar(x0 + k * (bw + gap), v, k)).join('')}<text x="${L + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle" class="pd-ax">${esc(m.label)}</text>
      <rect x="${L + i * gw}" y="${T}" width="${gw}" height="${ph}" fill="transparent"><title>${esc(m.label)} · ${TY.map(([, l], k) => `${l} ${cnt[i][k]}`).join(' · ')}</title></rect></g>`; }).join('');
  const legend = TY.map(([, l], k) => `<span class="pd-lg"><i class="pd-d${k + 1}"></i>${l}</span>`).join('');
  const totalNew = cnt.flat().reduce((a, b) => a + b, 0);
  const chart = totalNew ? `<svg viewBox="0 0 ${W} ${H}" class="pd-svg" role="img" aria-label="งานใหม่รายเดือน 8 เดือนล่าสุด แยกตามประเภท">${grid}${groups}</svg>` : empty('ยังไม่มีงานใน 8 เดือนล่าสุด', 'chart');
  // โดนัท: สัดส่วนงานใหม่ในช่วงที่เลือกตามหมวด (5 หมวดแรก + อื่น ๆ)
  const inPeriod = all.filter(x => at(x) >= since && at(x) < rr.to), byCat: Record<string, number> = {};
  inPeriod.forEach(x => { const k = x.category && CATEGORIES[x.category] ? x.category : 'other'; byCat[k] = (byCat[k] || 0) + 1; });
  const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]), head = sorted.slice(0, 5), rest = sorted.slice(5).reduce((a, [, n]) => a + n, 0);
  const slices: [string, number, string][] = [...head.map(([k, n], i) => [CATEGORIES[k]?.label || 'อื่น ๆ', n, `pd-s${i + 1}`] as [string, number, string]), ...(rest ? [['อื่น ๆ', rest, 'pd-sx'] as [string, number, string]] : [])];
  const tot = inPeriod.length, R2 = 42, C = 2 * Math.PI * R2;
  let acc = 0;
  const arcs = slices.map(([l, n, cls]) => { const len = n / tot * C, seg = `<circle r="${R2}" cx="60" cy="60" class="${cls}" fill="none" stroke-width="20" stroke-dasharray="${Math.max(0, len - (slices.length > 1 ? 2 : 0))} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 60 60)"><title>${esc(l)} · ${n} งาน (${Math.round(n / tot * 100)}%)</title></circle>`; acc += len; return seg; }).join('');
  const donut = tot ? `<div class="pd-donut"><svg viewBox="0 0 120 120" role="img" aria-label="สัดส่วนงานตามหมวด">${arcs}<text x="60" y="58" text-anchor="middle" class="pd-big">${tot}</text><text x="60" y="73" text-anchor="middle" class="pd-ax">งาน</text></svg>
    <ul class="pd-list">${slices.map(([l, n, cls]) => `<li><i class="${cls.replace('pd-s', 'pd-d')}"></i><span>${esc(l)}</span><b>${Math.round(n / tot * 100)}%</b><small>${n}</small></li>`).join('')}</ul></div>` : empty('ยังไม่มีงานในช่วงนี้', 'chart');
  return `<div class="pd">
    ${chartsOnly ? '' : `<div class="pd-cards">${card('c1', 'งานที่เสร็จ', done.length, doneFoot, 'check')}${card('c2', 'งานที่เปิดอยู่', open.length, overdue.length ? `เกินกำหนด ${overdue.length} งาน` : 'ไม่มีงานเกินกำหนด', 'list')}${card('c3', 'ความพึงพอใจลูกค้า', rate ? '★ ' + num(rate) : '–', rated ? `จาก ${rated} คะแนน` : 'ยังไม่มีคะแนน', 'star')}</div>`}
    <div class="pd-row">
      <section class="pd-panel"><div class="pd-ph"><h3>สถิติงานใหม่รายเดือน</h3><div class="pd-legend">${legend}</div></div>${chart}</section>
      <section class="pd-panel"><div class="pd-ph"><h3>สัดส่วนงานตามหมวด</h3></div>${donut}</section>
    </div></div>`;
}
function execHtml() {
  const u = currentUser, DAY_MS = 86400000, now = Date.now(), today = new Date().toLocaleDateString('sv');
  const rr = rptRange(), since = rr.from, inR = t => t >= since && t < rr.to;
  const all = rptTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner);
  const open = all.filter(isOpen), overdue = open.filter(x => x.plan && x.plan.date < today);
  const done = all.filter(x => x.report && inR(x.report.at.getTime()));
  const days = done.map(x => (x.report.at - x.history[0].at) / DAY_MS);
  const avgDays = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
  const ma = all.filter(x => isMAJob(x) && inR(x.history[0].at.getTime()));
  const maDone = ma.length ? Math.round(ma.filter(x => !isOpen(x)).length / ma.length * 100) : null;
  const rate = avgRating(done);
  const attention = [
    ['ยังไม่มอบหมายช่าง', all.filter(x => x.status === 'new').length],
    ['เกินกำหนด', overdue.length],
    ['รอลูกค้าเซ็นรับ', all.filter(x => x.status === 'resolved').length],
    ['ใบรายงานยังไม่ได้ส่งอีเมล', mailGateOn ? all.filter(x => x.report && !x.report.mailedAt && mailRequired(x)).length : 0],
    ['ตาราง MA ยังไม่มีช่างประจำ', maSchedules.filter(x => x.active && !x.assignee).length],
  ];
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = now - i * 7 * DAY_MS, start = end - 7 * DAY_MS, inW = t => t > start && t <= end;
    return { label: new Date(end).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }), created: all.filter(x => inW(x.history[0].at.getTime())).length, closed: all.filter(x => x.report && inW(x.report.at.getTime())).length };
  }).reverse();
  const wmax = Math.max(1, ...weeks.flatMap(w => [w.created, w.closed]));
  const byCo = Object.values<any>(done.reduce((g: Record<string, any>, x) => { (g[x.customer] ||= { id: x.customer, n: 0 }).n++; return g; }, {})).sort((a, b) => b.n - a.n).slice(0, 5);
  const cmax = Math.max(1, ...byCo.map(c => c.n));
  // แท่งแนวนอนทุกการ์ดใช้ .xco เดียวกัน: ชื่อ · แท่ง · ตัวเลข
  const bl = (rows, empty) => rows.length ? rows.map(([l, n]) => `<div class="xco"><span>${esc(l)}</span><div class="xbar"><i style="width:${n / Math.max(1, ...rows.map(r => r[1])) * 100}%"></i></div><b>${n}</b></div>`).join('') : `<p class="hint">${empty}</p>`;
  const stat = ['new', 'assigned', 'in_progress', 'pending', 'resolved'].map(s => [STATUS_LABEL[s], all.filter(x => x.status === s).length]);
  const ages = ([['0–2 วัน', 0, 2], ['3–7 วัน', 3, 7], ['8–14 วัน', 8, 14], ['มากกว่า 14 วัน', 15, Infinity]] as [string, number, number][]).map(([l, a, b]) => [l, open.filter(x => { const d = Math.floor((now - x.history[0].at) / DAY_MS); return d >= a && d <= b; }).length]);
  const techs = Object.entries<number>(open.reduce((g: Record<string, number>, x) => { if (x.assignee) g[x.assignee] = (g[x.assignee] || 0) + 1; return g; }, {} as Record<string, number>)).sort((a, b) => b[1] - a[1]).map(([id, n]) => [nameOf(id), n]);
  const kpi = (v, l) => `<div class="xk"><b>${v}</b><span>${l}</span></div>`;
  return `<div class="xkpis">${kpi(open.length, 'งานเปิดอยู่')}${kpi(overdue.length, 'เกินกำหนด')}${kpi(done.length, 'เสร็จในช่วงนี้')}${kpi(avgDays == null ? '–' : num(avgDays) + ' วัน', 'เวลาเฉลี่ยถึงปิดงาน')}${kpi(rate ? '★ ' + num(rate) : '–', 'ความพึงพอใจ')}${kpi(maDone == null ? '–' : maDone + '%', 'งาน MA ปิดแล้ว')}</div>
  <div class="xcols">
    <div class="xcard ${attention.some(([, n]) => n) ? 'alert' : ''}"><h3>ต้องดูแล</h3>${attention.map(([l, n]) => `<div class="xrow ${n ? 'hot' : ''}"><span>${l}</span><b>${n}</b></div>`).join('')}</div>
    <div class="xcard"><h3>สถานะงานตอนนี้</h3>${bl(stat, 'ยังไม่มีงาน')}</div>
    <div class="xcard"><h3>อายุงานที่ยังไม่ปิด</h3>${bl(ages, 'ไม่มีงานค้าง')}</div>
    <div class="xcard"><h3>8 สัปดาห์ล่าสุด</h3><div class="xchart">${weeks.map(w => `<div class="xcol"><div class="xbars"><i class="c" style="height:${w.created / wmax * 100}%"></i><i class="d" style="height:${w.closed / wmax * 100}%"></i></div><small>${w.label}</small></div>`).join('')}</div><p class="xleg"><i class="c"></i>เปิดใหม่ <i class="d"></i>เสร็จแล้ว</p></div>
    <div class="xcard"><h3>ภาระช่าง (งานค้าง)</h3>${bl(techs, 'ไม่มีงานค้างที่มอบหมายแล้ว')}</div>
    <div class="xcard"><h3>งานเสร็จต่อบริษัท</h3>${byCo.map(c => `<div class="xco"><span>${esc(custName(c.id))}</span><div class="xbar"><i style="width:${c.n / cmax * 100}%"></i></div><b>${c.n}</b></div>`).join('') || '<p class="hint">ยังไม่มีงานเสร็จในช่วงนี้</p>'}</div>
  </div>`;
}
/* ---------- ใบเบิกค่าเดินทาง (ค่าน้ำมัน/ทางด่วน/ที่จอดรถ) พร้อมรูปสลิปเป็นหลักฐาน ----------
   ทีมงานยื่นเองจากหน้า "ฉัน" หรือปุ่ม "แนบสลิป" ในหน้างาน · หัวหน้าทีม/ผู้ดูแลอนุมัติ/ปฏิเสธ/จ่ายแล้วในหน้าสรุปผล → เบี้ยเลี้ยงช่าง · เดือนเดียวกับยอดเบี้ยเลี้ยง (payYm) */
const CLAIM_KIND = { fuel: 'ค่าน้ำมัน', toll: 'ทางด่วน', parking: 'ที่จอดรถ', other: 'อื่น ๆ' };
const CLAIM_ST = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', paid: 'จ่ายแล้ว', rejected: 'ไม่ผ่าน' };
let claims: any[] = [], claimsYm = '', claimsUser = '', claimsErr = '', claimsBusy = false;
async function ensureClaims(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  const ym = payYm || curYm();
  if (claimsUser !== u.id) { claimsUser = u.id; claims = []; claimsYm = ''; claimsErr = ''; }
  if (!force && (claimsYm === ym || claimsBusy)) return;
  claimsBusy = true;
  try { const d = await api(`/expenses?ym=${ym}`); claims = d.claims; claimsYm = ym; claimsErr = ''; await loadPhotos(claims.flatMap(c => [...c.photos, ...(c.payPhotos || [])])); }
  catch (e) { claims = []; claimsYm = ym; claimsErr = e.message; }
  finally { claimsBusy = false; }
  renderAll(); if (sheetStack.length) renderSheet();
}
const claimSum = (uid, sts?) => claims.filter(c => (uid ? c.user === uid : true) && (!sts || sts.includes(c.status))).reduce((a, c) => a + c.amount, 0);
/* ---- รายการใบเบิกตามช่วงเวลา: รายสัปดาห์ (จันทร์–อาทิตย์) หรือรายเดือน · เลื่อนดูย้อนหลังได้ = ประวัติทั้งหมด ---- */
let clMode = 'week', clStart = '', clData: any[] = [], clKey = '', clErr = '', clBusy = false, clUser = '', clWho = 'all';
const isoD = (d: Date) => d.toLocaleDateString('sv');
const clAddDays = (s: string, n: number) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return isoD(d); };
const weekStartOf = (s: string) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoD(d); };
const monthStartOf = (s: string) => { const d = new Date(s + 'T00:00'); return isoD(new Date(d.getFullYear(), d.getMonth(), 1)); };
const periodStart = () => (clMode === 'week' ? weekStartOf(isoD(new Date())) : monthStartOf(isoD(new Date())));
function clRange(): [string, string] {
  if (!clStart) clStart = periodStart();
  if (clMode === 'week') return [clStart, clAddDays(clStart, 6)];
  const d = new Date(clStart + 'T00:00');
  return [isoD(new Date(d.getFullYear(), d.getMonth(), 1)), isoD(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
}
const dShort = (s: string) => new Date(s + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
const dYear = (s: string) => new Date(s + 'T00:00').toLocaleDateString(loc(), { year: 'numeric' });
function clLabel() {
  const [f, t] = clRange();
  return clMode === 'month' ? new Date(f + 'T00:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' }) : `${dShort(f)} – ${dShort(t)} ${dYear(t)}`;
}
const clKeyNow = () => { const [f, t] = clRange(); return `${f}|${t}|${currentUser && isManager(currentUser) ? clWho : ''}`; };
async function ensureCl(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  if (clUser !== u.id) { clUser = u.id; clData = []; clKey = ''; clErr = ''; clWho = 'all'; }
  const key = clKeyNow();
  if (!force && (clKey === key || clBusy)) return;
  clBusy = true;
  const [f, t] = clRange();
  try { const d = await api(`/expenses?from=${f}&to=${t}${isManager(u) && clWho !== 'all' ? `&user=${encodeURIComponent(clWho)}` : ''}`); clData = d.claims; clKey = key; clErr = ''; await loadPhotos(clData.map(c => c.photos[0]).filter(Boolean)); }
  catch (e) { clData = []; clKey = key; clErr = e.message; }
  finally { clBusy = false; }
  renderAll(); if (sheetStack.length) renderSheet();
  if (clKeyNow() !== clKey) ensureCl();   // กดเลื่อนช่วงระหว่างรอโหลด → โหลดช่วงล่าสุดต่อ
}
function clReload() { clKey = ''; renderAll(); if (sheetStack.length) renderSheet(); ensureCl(true); }
function clSetMode(k: string) { clMode = k; clStart = k === 'month' ? monthStartOf(clStart || periodStart()) : weekStartOf(clStart || periodStart()); clReload(); }
function clNav(n: number) {
  clRange();
  const next = clMode === 'week' ? clAddDays(clStart, 7 * n) : (() => { const d = new Date(clStart + 'T00:00'); return isoD(new Date(d.getFullYear(), d.getMonth() + n, 1)); })();
  if (next > periodStart()) return;   // ไม่เลื่อนไปอนาคต
  clStart = next; clReload();
}
function clToday() { clStart = periodStart(); clReload(); }
function clFilter(id: string) { clWho = clWho === id ? 'all' : id; clReload(); }

const clTot = (list: any[], sts?: string[]) => list.filter(c => !sts || sts.includes(c.status)).reduce((a, c) => a + c.amount, 0);
const clRow = (c, who) => `<button class="paylist cl-row" onclick="openClaim('${c.id}')">${c.photos[0] && PHOTOS[c.photos[0]] ? `<span class="cl-thw"><img class="cl-th" src="${PHOTOS[c.photos[0]]}" alt="สลิป">${c.photos.length > 1 ? `<i>${c.photos.length}</i>` : ''}</span>` : `<span class="cl-th ph">${ic('camera', 18, 2)}</span>`}
  <span class="cl-m"><b>${CLAIM_KIND[c.kind]}${who ? ' · ' + esc(nameOf(c.user)) : ''}</b><small>${c.subject ? esc(c.subject) : (c.note ? esc(c.note) : thDate(c.date))}</small></span>
  <span class="paynum">${num(c.amount)} ฿<small class="cl-st st-${c.status}">${CLAIM_ST[c.status]}</small></span></button>`;
function clGroups(list: any[]) {
  const by = new Map<string, any[]>();
  for (const c of list) { const k = clMode === 'week' ? c.date : weekStartOf(c.date); (by.get(k) || by.set(k, []).get(k)).push(c); }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
}
function clPanel(manager: boolean) {
  ensureCl();
  const nav = `<div class="paynav"><button class="ibtn" onclick="clNav(-1)" aria-label="ช่วงก่อนหน้า">${ic('back', 20, 2)}</button><b>${clLabel()}${clRange()[0] === periodStart() ? `<small class="cl-now">${clMode === 'week' ? 'สัปดาห์นี้' : 'เดือนนี้'}</small>` : ''}</b><button class="ibtn" onclick="clNav(1)" aria-label="ช่วงถัดไป" ${clRange()[0] >= periodStart() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>`;
  const seg = `<div class="tbar cl-seg">${textTabs([['week', 'รายสัปดาห์'], ['month', 'รายเดือน']], clMode, 'clSetMode')}${clRange()[0] !== periodStart() ? `<button class="btn link sm" onclick="clToday()">กลับมาปัจจุบัน</button>` : ''}</div>`;
  if (clErr) return nav + seg + `<p class="hint" style="margin:12px 0 0">${esc(clErr)}</p>`;
  if (clKey !== clKeyNow()) return nav + seg + '<p class="hint" style="margin:12px 0;text-align:center">กำลังโหลดใบเบิก…</p>';
  const list = clData, ok = ['approved', 'paid'], pend = list.filter(c => c.status === 'pending');
  const sum = `<div class="cl-sum"><div><b>${list.length}</b><span>ใบเบิก</span></div><div><b>${num(clTot(list, ['pending', 'approved', 'paid']))}</b><span>ยอดรวม ฿</span></div><div class="${pend.length ? 'hot' : ''}"><b>${num(clTot(pend))}</b><span>รออนุมัติ ฿${pend.length ? ` (${pend.length})` : ''}</span></div><div><b>${num(clTot(list, ok))}</b><span>อนุมัติ/จ่ายแล้ว ฿</span></div></div>`;
  let who = '';
  if (manager) {
    const ids = [...new Set(list.map(c => c.user))];
    who = ids.length > 1 || clWho !== 'all' ? `<div class="tblwrap" style="margin-top:10px"><table class="matrix"><thead><tr><th>ช่าง</th><th>ใบ</th><th>รออนุมัติ ฿</th><th>อนุมัติ/จ่าย ฿</th></tr></thead><tbody>${ids.map(id => { const l = list.filter(c => c.user === id); return `<tr class="${clWho === id ? 'sel' : ''}"><td><button class="btn link sm" onclick="clFilter('${id}')">${esc(nameOf(id))}</button></td><td>${l.length}</td><td>${num(clTot(l, ['pending']))}</td><td><b>${num(clTot(l, ok))}</b></td></tr>`; }).join('')}</tbody></table></div>${clWho !== 'all' ? `<p class="hint" style="margin:6px 0 0">แสดงเฉพาะ ${esc(nameOf(clWho))} · <button class="btn link sm" onclick="clFilter('${clWho}')">ดูทุกคน</button></p>` : '<p class="hint" style="margin:6px 0 0">แตะชื่อช่างเพื่อดูเฉพาะคนนั้น</p>'}` : '';
  }
  const groups = clGroups(list).map(([k, l]) => {
    const head = clMode === 'week' ? new Date(k + 'T00:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' }) : `${dShort(k)} – ${dShort(clAddDays(k, 6))}`;
    return `<div class="cl-gh"><b>${head}</b><span>${l.length} ใบ · ${num(clTot(l, ['pending', 'approved', 'paid']))} ฿</span></div><div class="paylist-box">${l.map(c => clRow(c, manager)).join('')}</div>`;
  }).join('');
  const empty = `<p class="hint" style="margin:14px 0 6px;text-align:center">ไม่มีใบเบิกใน${clMode === 'week' ? 'สัปดาห์' : 'เดือน'}นี้</p>`;
  const csv = manager && list.length ? `<div class="row" style="margin-top:10px"><button class="btn sm" onclick="downloadClaimsCsv()">${ic('download', 15, 2)}ส่งออกใบเบิกช่วงนี้ (CSV)</button></div>` : '';
  return nav + seg + sum + who + (groups || empty) + csv;
}
function claimCard() {
  return `<h4 class="sec-h">ค่าน้ำมัน / ค่าเดินทาง (แนบสลิปเบิกเงิน)</h4><div class="card paycard">
    <button class="btn primary block" onclick="openClaimForm()">${ic('camera', 18, 2)}แนบสลิป / ยื่นใบเบิก</button>
    ${clPanel(false)}<p class="hint" style="margin:8px 0 0">ถ่ายรูปสลิปให้เห็นยอดและวันที่ชัด แนบได้สูงสุด ${MAX_CLAIM_PHOTOS} รูป · หัวหน้าทีมจะอนุมัติและแจ้งผลให้ · ลบได้ตอนที่ยังรออนุมัติ</p></div>`;
}

function openClaimForm(ticketId = '') {
  const u = currentUser; if (u.role !== 'technician') return;
  clearPending('claim');
  const mine = visibleTickets(u).filter(t => techsOf(t).includes(u.id) || t.report?.by === u.id).sort((a, b) => +new Date(b.history[0].at) - +new Date(a.history[0].at)).slice(0, 40);
  openModal(`<div class="mh"><h3>แนบสลิป / ยื่นใบเบิก</h3>${xbtn()}</div>
    <div class="fl">ประเภท<div class="catpick kindpick cl-kinds">${Object.entries(CLAIM_KIND).map(([k, l], i) => `<label><input type="radio" name="clKind" value="${k}" ${i ? '' : 'checked'}><span>${l}</span></label>`).join('')}</div></div>
    <div class="fl">รูปสลิป <em>*</em><div class="tools">${photoBtn('claim', 'ถ่าย / แนบสลิป')}</div>${thumbsBox('claim')}</div>
    <div class="two"><label class="fl">จำนวนเงิน (บาท) <em>*</em><input id="clAmt" type="number" inputmode="decimal" min="1" step="0.01" placeholder="เช่น 350"></label>
    <label class="fl">วันที่ในสลิป <em>*</em><input id="clDate" type="date" value="${new Date().toLocaleDateString('sv')}" max="${new Date().toLocaleDateString('sv')}"></label></div>
    <label class="fl">งานที่เกี่ยวข้อง (ไม่ผูกก็ได้)<select id="clTicket"><option value="">— ไม่ผูกกับงาน —</option>${mine.map(t => `<option value="${t.id}" ${t.id === ticketId ? 'selected' : ''}>${t.id} · ${esc(t.subject.slice(0, 40))} · ${esc(custName(t.customer))}</option>`).join('')}</select></label>
    <label class="fl">หมายเหตุ<input id="clNote" maxlength="300" placeholder="เช่น ไป-กลับ ลูกค้า A ระยะ 45 กม."></label>
    <div class="err" id="clErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="clGo" onclick="submitClaim()">ยื่นใบเบิก</button></div>`);
}
async function submitClaim() {
  const kind = document.querySelector<HTMLInputElement>('input[name=clKind]:checked')?.value || 'fuel', amount = +$('clAmt').value, date = $('clDate').value;
  const err = !pending.claim.length ? 'ต้องแนบรูปสลิปเป็นหลักฐาน' : !(amount > 0) ? 'กรอกจำนวนเงิน' : amount > 100000 ? 'จำนวนเงินสูงเกินไป' : !date ? 'เลือกวันที่ในสลิป' : '';
  if (err) { $('clErr').textContent = err; return; }
  $('clGo').setAttribute('disabled', '');
  const d = await call('/expenses', { kind, date, amount, ticketId: $('clTicket').value, note: $('clNote').value.trim(), photos: pending.claim.map(x => PHOTOS[x]) }, 'clErr');
  if (!d) { $('clGo')?.removeAttribute('disabled'); return; }
  clearPending('claim'); closeModal(); toast('ยื่นใบเบิกแล้ว — รอหัวหน้าทีมอนุมัติ');
  payYm = date.slice(0, 7) > curYm() ? curYm() : date.slice(0, 7); claimsYm = '';
  clStart = clMode === 'month' ? monthStartOf(date) : weekStartOf(date);
  ensureClaims(true); clReload();
}
/* ประวัติใบเบิก: ดึงจากบันทึกตรวจสอบ (ใครทำอะไรเมื่อไหร่) · ใบเบิกเก่าที่ยังไม่มีบันทึก สร้างจากข้อมูลที่เก็บไว้ในใบเบิก */
const CL_ACT = [['ยื่น', 'ยื่นใบเบิก', 'new'], ['อนุมัติ', 'อนุมัติแล้ว', 'ok'], ['จ่ายแล้ว', 'จ่ายเงินแล้ว', 'ok'], ['ปฏิเสธ', 'ไม่ผ่าน', 'no']];
const clTimeline = (evs: any[]) => evs.map(e => { const a = CL_ACT.find(x => e.action.startsWith(x[0])); return `<li><i class="tl-dot tl-${a ? a[2] : 'new'}"></i><div><b>${esc(a ? a[1] : e.action)}</b><small>${esc(e.actor)} · ${fmt(new Date(e.at))}</small>${e.note ? `<p>${esc(e.note)}</p>` : ''}</div></li>`; }).join('');
const clFallback = c => [{ action: 'ยื่น', actor: nameOf(c.user), at: c.at, note: '' }, ...(c.decidedAt && c.status !== 'pending' ? [{ action: c.status === 'approved' ? 'อนุมัติ' : c.status === 'paid' ? 'จ่ายแล้ว' : 'ปฏิเสธ', actor: c.decidedBy ? nameOf(c.decidedBy) : '', at: c.decidedAt, note: c.decisionNote || '' }] : [])];

async function openClaim(id) {
  const c = [...clData, ...claims].find(x => x.id === id), u = currentUser; if (!c) return;
  clearPending('pay'); await loadPhotos([...c.photos, ...(c.payPhotos || [])]);
  const mgr = isManager(u) && (c.user !== u.id || u.role === 'admin'), canDel = u.role === 'admin' || (c.user === u.id && c.status === 'pending');
  openModal(`<div class="mh"><h3>${CLAIM_KIND[c.kind]} ${num(c.amount)} บาท</h3>${xbtn()}</div>
    ${gallery(c.photos, true)}
    ${c.payPhotos?.length ? `<h4 class="sec-h" style="margin:10px 0 6px">สลิปโอนเงิน</h4>${gallery(c.payPhotos, true)}` : ''}
    <dl class="facts"><dt>ผู้ยื่น</dt><dd>${esc(nameOf(c.user))}</dd><dt>วันที่ในสลิป</dt><dd>${thDate(c.date)}</dd>${c.subject ? `<dt>งาน</dt><dd><a class="lnk" onclick="closeModal();openTicket('${c.ticketId}')">${esc(c.ticketId)} · ${esc(c.subject)}</a></dd>` : ''}${c.note ? `<dt>หมายเหตุ</dt><dd>${esc(c.note)}</dd>` : ''}
      <dt>สถานะ</dt><dd><b class="cl-st st-${c.status}">${CLAIM_ST[c.status]}</b>${c.decidedBy ? ` · โดย ${esc(nameOf(c.decidedBy))}` : ''}${c.decisionNote ? `<br>${esc(c.decisionNote)}` : ''}</dd></dl>
    <h4 class="sec-h" style="margin:14px 0 6px">ประวัติ</h4><ol class="cl-tl" id="clTl">${clTimeline(clFallback(c))}</ol>
    ${mgr && c.status === 'approved' ? `<div class="fl">สลิปโอนเงิน (แนบแล้วช่างจะเห็น)<div class="tools">${photoBtn('pay', 'แนบสลิปโอน')}</div>${thumbsBox('pay')}</div>` : ''}
    ${mgr && c.status !== 'paid' ? `<label class="fl">หมายเหตุถึงช่าง (จำเป็นเมื่อไม่ผ่าน)<input id="clDec" maxlength="300"></label>` : ''}
    <div class="err" id="clErr" role="alert"></div>
    <div class="row end">${canDel ? `<button class="btn ghost-red" onclick="delClaim('${c.id}')">${ic('trash', 16, 2)}ลบ</button>` : ''}${mgr && c.status === 'pending' ? `<button class="btn" onclick="decideClaim('${c.id}','rejected')">ไม่ผ่าน</button><button class="btn primary" onclick="decideClaim('${c.id}','approved')">อนุมัติ</button>` : ''}${mgr && c.status === 'approved' ? `<button class="btn primary" onclick="decideClaim('${c.id}','paid')">จ่ายแล้ว</button>` : ''}</div>`);
  api(`/expenses/${id}/history`).then(d => { const el = $('clTl'); if (el && d.events?.length) el.innerHTML = clTimeline(d.events); }).catch(() => { });
}
async function decideClaim(id, status) {
  if (!await call(`/expenses/${id}/decide`, { status, note: $('clDec')?.value.trim() || '', photos: status === 'paid' ? pending.pay.map(x => PHOTOS[x]) : undefined }, 'clErr')) return;
  clearPending('pay'); closeModal(); toast(status === 'approved' ? 'อนุมัติแล้ว' : status === 'paid' ? 'บันทึกว่าจ่ายแล้ว' : 'ปฏิเสธแล้ว'); ensureClaims(true); clReload();
}
function delClaim(id) {
  confirmDo('ลบใบเบิกนี้?', 'ใบเบิกและรูปสลิปจะถูกลบถาวร', async () => {
    if (!await call(`/expenses/${id}/delete`, {}, 'cfErr')) return;
    closeModal(); toast('ลบใบเบิกแล้ว'); ensureClaims(true); clReload();
  }, () => openClaim(id));
}
function downloadClaimsCsv() {
  const [f, t] = clRange(), head = ['สัปดาห์ที่เริ่ม', 'วันที่ในสลิป', 'ช่าง', 'ประเภท', 'จำนวนเงิน(บาท)', 'สถานะ', 'จำนวนรูป', 'เลขงาน', 'หมายเหตุ', 'ผู้อนุมัติ', 'เหตุผล/หมายเหตุอนุมัติ'];
  const csv = '\uFEFF' + [head, ...clData.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map(c => [weekStartOf(c.date), c.date, nameOf(c.user), CLAIM_KIND[c.kind], c.amount, CLAIM_ST[c.status], c.photos.length, c.ticketId || '', c.note, c.decidedBy ? nameOf(c.decidedBy) : '', c.decisionNote])].map(rw => rw.map(csvCell).join(',')).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `claims-${f}_${t}.csv`);
}
/* ---------- OT ของช่าง: ครั้งละ 400 บาท (ยอดตั้งที่ server) · ช่างบันทึกเองจากหน้า "ฉัน" · หัวหน้าทีม/ผู้ดูแลเห็นของช่างทุกคนในหน้าสรุปผล → เบี้ยเลี้ยงช่าง · เดือนเดียวกับ payYm ---------- */
let ots: any[] = [], otsYm = '', otsUser = '', otBusy = false, otRate = 400;
async function ensureOts(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  const ym = payYm || curYm();
  if (otsUser !== u.id) { otsUser = u.id; ots = []; otsYm = ''; }
  if (!force && (otsYm === ym || otBusy)) return;
  otBusy = true;
  try { const d = await api(`/overtime?ym=${ym}`); ots = d.items; otRate = d.rate; }
  catch { ots = []; }   // ยังไม่ได้รัน migration 023 → แสดงว่าง
  finally { otBusy = false; otsYm = ym; myOt.ym = ''; }   // ยอดรวมเดือนนี้บนหน้า ฉัน โหลดใหม่ด้วย
  renderAll(); if (sheetStack.length) renderSheet();
}
/* นับเป็นเงินเฉพาะ OT ที่อนุมัติแล้ว (pending = รออนุมัติ · rejected = ไม่ผ่าน) */
const otOf = (uid: string) => { const l = ots.filter(o => o.user === uid && o.status === 'approved'); return { n: l.length, amt: l.reduce((a, o) => a + o.amount, 0), pend: ots.filter(o => o.user === uid && o.status === 'pending').length }; };
const OT_ST = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', rejected: 'ไม่ผ่าน' };
const otTag = o => `<span class="tag ${o.status === 'approved' ? 'ok' : o.status === 'rejected' ? 'no' : ''}">${OT_ST[o.status]}${o.source === 'assigned' ? ' · หัวหน้ามอบหมาย' : ''}</span>`;
const otDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
function otCard() {
  ensureOts();
  const me = currentUser, mine = ots.filter(o => o.user === me.id), s = otOf(me.id);
  const rows = mine.map(o => `<div class="paylist"><span><b>${otDay(o.date)}${o.ticketId ? ' · ' + esc(o.subject || o.ticketId) : ''}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}<small>${otTag(o)}${o.status === 'rejected' && o.decisionNote ? ' · ' + esc(o.decisionNote) : ''}</small></span><span class="paynum">${num(o.amount)} ฿${o.status === 'pending' ? `<small><button class="btn link sm" onclick="deleteOt('${o.id}')">ยกเลิกคำขอ</button></small>` : ''}</span></div>`).join('');
  return `<h4 class="sec-h">OT (฿${num(otRate)} ต่อครั้ง)</h4><div class="card paycard">
    <button class="btn primary block" onclick="openOtForm()">${ic('clock', 18, 2)}ขอ OT</button>
    <p class="hint" style="margin:10px 0 0;text-align:center"><b>${s.n}</b> ครั้ง · <b>${num(s.amt)}</b> บาท${s.pend ? ` · รออนุมัติ <b>${s.pend}</b>` : ''}</p>
    ${rows ? `<div class="paylist-box">${rows}</div>` : ''}
    <p class="hint" style="margin:8px 0 0">หัวหน้าทีมอนุมัติและแจ้งผลให้ · หัวหน้ามอบหมาย OT ให้จะขึ้นที่นี่และนับยอดทันที</p></div>`;
}
function openOtForm(ticketId = '') {
  const u = currentUser; if (u.role !== 'technician') return;
  const mine = visibleTickets(u).filter(t => techsOf(t).includes(u.id) || t.report?.by === u.id).sort((a, b) => +new Date(b.history[0].at) - +new Date(a.history[0].at)).slice(0, 40), today = new Date().toLocaleDateString('sv');
  openModal(`<div class="mh"><h3>ขอ OT</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ครั้งละ ${num(otRate)} บาท · ส่งให้หัวหน้าทีมอนุมัติ</p>
    <label class="fl">วันที่ทำ OT <em>*</em><input id="otDate" type="date" value="${today}" max="${today}"></label>
    <label class="fl">งานที่เกี่ยวข้อง (ไม่ผูกก็ได้)<select id="otTicket"><option value="">— ไม่ผูกกับงาน —</option>${mine.map(t => `<option value="${t.id}" ${t.id === ticketId ? 'selected' : ''}>${t.id} · ${esc(t.subject.slice(0, 40))} · ${esc(custName(t.customer))}</option>`).join('')}</select></label>
    <label class="fl">หมายเหตุ<input id="otNote" maxlength="300" placeholder="เช่น แก้ระบบหลังเลิกงานถึง 21:00"></label>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="otGo" onclick="submitOt()">ส่งคำขอ OT</button></div>`);
}
async function submitOt() {
  const date = $('otDate').value; if (!date) { $('otErr').textContent = 'เลือกวันที่'; return; }
  $('otGo').setAttribute('disabled', '');
  const d = await call('/overtime', { date, ticketId: $('otTicket').value, note: $('otNote').value.trim() }, 'otErr');
  if (!d) { $('otGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast('ส่งคำขอ OT แล้ว — รอหัวหน้าทีมอนุมัติ');
  payYm = date.slice(0, 7) > curYm() ? curYm() : date.slice(0, 7);
  ensureOts(true);
}
/* หัวหน้าทีม/ผู้ดูแลมอบหมาย OT ให้ช่าง (เช่น เข้าออฟฟิศวันหยุด) · อนุมัติทันที · หัวหน้าทีมเลือกได้เฉพาะช่างในทีมตัวเอง */
function openOtAssign() {
  const u = currentUser; if (!isManager(u)) return;
  const list = techs().filter(t => u.role === 'admin' || (!!u.team && t.team === u.team)), today = new Date().toLocaleDateString('sv');
  openModal(`<div class="mh"><h3>มอบหมาย OT ให้ช่าง</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ยอดมาตรฐานครั้งละ ${num(otRate)} บาท (ปรับได้) · นับยอดทันที และแจ้งช่าง</p>
    <label class="fl">ช่าง <em>*</em><select id="otaUser"><option value="">— เลือกช่าง —</option>${list.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>
    <label class="fl">วันที่ทำ OT <em>*</em><input id="otaDate" type="date" value="${today}"></label>
    <label class="fl">ยอดเงิน (บาท)<input id="otaAmt" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${otRate}"></label>
    <label class="fl">เหตุผล / งานที่ให้ทำ <em>*</em><input id="otaNote" maxlength="300" placeholder="เช่น เข้าออฟฟิศวันหยุด ย้ายเครื่องลูกค้า"></label>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="otGo" onclick="submitOtAssign()">มอบหมาย OT</button></div>`);
}
async function submitOtAssign() {
  const user = $('otaUser').value, date = $('otaDate').value, note = $('otaNote').value.trim(), amt = Number($('otaAmt').value);
  const err = !user ? 'เลือกช่าง' : !date ? 'เลือกวันที่' : !Number.isInteger(amt) || amt < 0 || amt > 100000 ? 'ยอดเงินต้องเป็นจำนวนเต็มบาท 0–100,000' : !note ? 'ระบุเหตุผลหรืองานที่ให้ทำ' : '';
  if (err) { $('otErr').textContent = err; return; }
  $('otGo').setAttribute('disabled', '');
  const d = await call('/overtime', { user, date, note, amount: amt }, 'otErr');
  if (!d) { $('otGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast(`มอบหมาย OT ให้ ${nameOf(user)} แล้ว`);
  payYm = date.slice(0, 7) > curYm() ? curYm() : date.slice(0, 7);
  ensureOts(true);
}
async function decideOt(id, status) {
  if (status === 'approved') { if (await call(`/overtime/${id}/decide`, { status }, '')) { toast('อนุมัติ OT แล้ว'); ensureOts(true); } return; }
  openModal(`<div class="mh"><h3>ไม่อนุมัติ OT</h3>${xbtn()}</div>
    <label class="fl">เหตุผล <em>*</em><input id="otRej" maxlength="300" placeholder="เช่น ไม่ตรงกับตารางงานของวันนั้น"></label>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary danger-btn" onclick="rejectOt('${id}')">ไม่อนุมัติ</button></div>`);
}
async function rejectOt(id) {
  const note = $('otRej').value.trim(); if (!note) { $('otErr').textContent = 'ต้องระบุเหตุผล'; return; }
  if (!await call(`/overtime/${id}/decide`, { status: 'rejected', note }, 'otErr')) return;
  closeModal(); toast('ไม่อนุมัติ OT แล้ว'); ensureOts(true);
}
function deleteOt(id) {
  confirmDo('ลบ OT นี้?', 'รายการ OT และยอดเงินจะถูกลบ', async () => {
    if (!await call(`/overtime/${id}/delete`, {}, 'cfErr')) return;
    closeModal(); toast('ลบ OT แล้ว'); ensureOts(true);
  });
}
/* รายการ OT ของทีม (หัวหน้าทีม/ผู้ดูแล): ใครทำวันไหน งานอะไร เท่าไร */
function otTeamList() {
  const list = ots.slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.date.localeCompare(a.date) || nameOf(a.user).localeCompare(nameOf(b.user), 'th'));
  const me = currentUser, mayDecide = o => o.status === 'pending' && (me.role === 'admin' || (!!me.team && users[o.user]?.team === me.team));
  return `<div class="row" style="margin:16px 0 6px;justify-content:space-between;align-items:center"><h4 class="sec-h" style="margin:0">OT ของทีม (฿${num(otRate)} ต่อครั้ง)</h4><button class="btn sm primary" onclick="openOtAssign()">${ic('plus', 15, 2)}มอบหมาย OT ให้ช่าง</button></div>` + (list.length
    ? `<div class="tblwrap"><table class="matrix"><thead><tr><th>วันที่</th><th>ช่าง</th><th>งาน / เหตุผล</th><th>สถานะ</th><th>บาท</th><th></th></tr></thead><tbody>
    ${list.map(o => `<tr><td>${otDay(o.date)}</td><td><button class="btn link sm" onclick="openTech('${o.user}')">${esc(nameOf(o.user))}</button></td><td>${o.ticketId ? `<button class="btn link sm" onclick="openTicket('${o.ticketId}')">${esc((o.subject || o.ticketId).slice(0, 30))}</button> ` : ''}${esc(o.note || '')}</td><td>${otTag(o)}${o.status === 'rejected' && o.decisionNote ? `<small> ${esc(o.decisionNote)}</small>` : ''}</td><td><b>${num(o.amount)}</b></td><td>${mayDecide(o) ? `<button class="btn sm primary" onclick="decideOt('${o.id}','approved')">อนุมัติ</button> <button class="btn sm" onclick="decideOt('${o.id}','rejected')">ไม่อนุมัติ</button>` : ''}${me.role === 'admin' ? ` <button class="btn link sm" onclick="deleteOt('${o.id}')">ลบ</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="hint" style="margin:8px 0;text-align:center">ไม่มี OT ในเดือนนี้</p>');
}
/* สรุปเบี้ยเลี้ยงช่างรายเดือน (หัวหน้าทีม/ผู้ดูแล): ช่างทุกคนที่มีงานออกใบรายงานในเดือนนั้น · ส่งออก CSV (UTF-8 มี BOM เปิดใน Excel ภาษาไทยได้) ใช้ทำเงินเดือน */
/* ช่างที่มียอดในเดือนนั้น: มีงานออกใบรายงาน · ไปทำงานโปรเจกต์ · มี OT */
const payIds = ym => { const ids = new Set<string>(); tickets.filter(t => t.report && ymOf(t.report.at) === ym).forEach(t => (techsOf(t).length ? techsOf(t) : [t.report.by]).forEach(x => x && !isExcl(t, x) && ids.add(x)));
  projects.forEach(p => { p.tasks.forEach(x => x.done && x.doneBy && x.doneAt && ymOf(x.doneAt) === ym && ids.add(x.doneBy)); (p.reports ?? []).forEach(r => r.by && r.day.startsWith(ym) && ids.add(r.by)); (p.visits ?? []).forEach(v => v.day.startsWith(ym) && ids.add(v.user)); });
  if (otsYm === ym) ots.forEach(o => ids.add(o.user)); return [...ids].filter(x => users[x]?.role === 'technician'); };
const monthEnd = ym => lastDayOf(ym);   // ทั้งเดือน รวมงานที่ลงวันล่วงหน้า
/* ยอดรายเดือนของช่างแต่ละคน: ตัวคำนวณเดียวกับหน้า "ฉัน" (ทุกประเภทงาน) · OT ใช้ของเดือนที่โหลดไว้ */
const payRows = ym => payIds(ym).map(id => ({ id, name: nameOf(id), ...techPay(id, ym + '-01', monthEnd(ym), ALL_TYPES, otsYm === ym ? otOf(id) : { n: 0, amt: 0 }) })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'th'));
const csvCell = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function downloadPayCsv(detail) {
  const ym = payYm || curYm(), rows0 = payRows(ym);
  const head = detail ? ['วันที่', 'เลขงาน', 'ประเภท', 'บริษัท / โปรเจกต์', 'ช่าง', 'ไปหน้างาน', 'ยอดเงิน(บาท)', 'ระยะทาง(กม.)']
    : ['ช่าง', 'งาน MA', 'MA(บาท)', 'โปรเจกต์(วัน)', 'โปรเจกต์(บาท)', 'งานช่าง/บริการ', 'งานช่าง/บริการ(บาท)', 'OT(ครั้ง)', 'OT(บาท)', 'รวม(บาท)', 'ระยะทาง(กม.)', 'ใบเบิกที่อนุมัติ/จ่ายแล้ว(บาท)'];
  const rows = detail
    ? [...rows0.flatMap(x => x.jobs.map(t => [new Date(t.report.at).toLocaleDateString('sv'), t.id, isMAJob(t) ? 'MA' : t.jobKind === 'special' ? 'งานพิเศษ' : t.jobKind === 'tech' ? 'งานช่าง' : 'งานบริการ', custName(t.customer), x.name, t.mode === 'remote' ? 'ไม่ใช่ (รีโมท)' : 'ใช่', jobFee(t) || 0, t.report.km || 0])),
      ...rows0.flatMap(x => x.pw.map(w => [w.days.join(' '), '', 'โปรเจกต์', w.p.name, x.name, `${w.days.length} วัน`, pjFee(w.p, x.id) > 0 ? w.days.length * pjFee(w.p, x.id) : 0, ''])),
      ...(otsYm === ym ? ots.filter(o => o.status === 'approved').map(o => [o.date, o.ticketId || '', 'OT', o.ticketId ? custName(tickets.find(t => t.id === o.ticketId)?.customer) : '', nameOf(o.user), '', o.amount, '']) : [])]
    : rows0.map(x => [x.name, x.ma.jobs.length, x.ma.fee, x.pjDays, x.pj.total, x.sv.jobs.length, x.sv.fee, x.ot?.n || 0, x.ot?.amt || 0, x.total, Math.round(x.km * 10) / 10, claimSum(x.id, ['approved', 'paid'])]);
  const csv = '﻿' + [head, ...rows].map(rw => rw.map(csvCell).join(',')).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `allowance-${ym}${detail ? '-detail' : ''}.csv`);
}
/* หน้า อนุมัติ OT (แอดมิน/หัวหน้าทีม): คำขอที่รออยู่ขึ้นก่อน อนุมัติ/ไม่อนุมัติได้ทีละรายการหรืออนุมัติทั้งหมด · แอดมินอนุมัติได้ทุกทีม หัวหน้าทีมเฉพาะช่างในทีมตัวเอง */
const otInScope = o => { const me = currentUser; return me.role === 'admin' || (!!me.team && users[o.user]?.team === me.team); };
const otMayDecide = o => o.status === 'pending' && otInScope(o);
const otMayEdit = o => o.status !== 'rejected' && otInScope(o);   // แก้ยอดเงินได้ทั้งที่รออนุมัติและที่อนุมัติแล้ว
const otPendingTotal = () => ots.filter(otMayDecide).length;
/* ผู้ดูแลระบบ: เปลี่ยนอัตรา OT ต่อครั้ง (ใช้กับรายการใหม่ · รายการเดิมแก้ทีละรายการด้วย "แก้ยอด") */
function openOtRate() {
  if (currentUser.role !== 'admin') return;
  openModal(`<div class="mh"><h3>อัตรา OT ต่อครั้ง</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ใช้กับ OT ที่ขอหรือมอบหมายหลังจากนี้ · รายการที่บันทึกไว้แล้วคงยอดเดิม (แก้ทีละรายการได้ที่ "แก้ยอด")</p>
    <label class="fl">ยอดเงินต่อครั้ง (บาท)<input id="otRateIn" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${otRate}"></label>
    <div class="err" id="otRateErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveOtRate()">${ic('check', 16, 2)}บันทึก</button></div>`);
  focusLater('otRateIn');
}
async function saveOtRate() {
  const v = ($('otRateIn') as HTMLInputElement).value.trim(), n = Number(v);
  if (v === '' || !Number.isInteger(n) || n < 0 || n > 100000) { $('otRateErr').textContent = 'กรอกจำนวนเต็ม 0–100,000 บาท'; return; }
  try { await api('/overtime/rate', { rate: n }); } catch (e) { $('otRateErr').textContent = e.message; return; }
  otRate = n; closeModal(); toast(`ตั้งอัตรา OT เป็น ${num(n)} บาท/ครั้งแล้ว`); otsYm = ''; renderAll();
}
function openOtAmount(id) {
  const o = ots.find(x => x.id === id); if (!o || !otMayEdit(o)) return;
  openModal(`<div class="mh"><h3>แก้ยอดเงิน OT</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(nameOf(o.user))} · ${isoToDmy(o.date)} · ยอดมาตรฐาน ${num(otRate)} บาท/ครั้ง</p>
    <label class="fl">ยอดเงิน (บาท) <em>*</em><input id="otAmt" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${o.amount}"></label>
    <p class="hint" style="margin:6px 0 0">${o.status === 'approved' ? 'อนุมัติแล้ว — ยอดในเงินเดือนเปลี่ยนทันที และช่างจะได้รับแจ้งว่ายอดถูกปรับ' : 'ยังไม่อนุมัติ — ยอดนี้จะใช้เมื่ออนุมัติ'} · บันทึกประวัติไว้ทุกครั้ง</p>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="otGo" onclick="saveOtAmount('${id}')">บันทึกยอด</button></div>`);
  focusLater('otAmt');
}
async function saveOtAmount(id) {
  const raw = $('otAmt').value.trim(), n = Number(raw);
  if (!raw || !Number.isInteger(n) || n < 0 || n > 100000) { $('otErr').textContent = 'ยอดเงินต้องเป็นจำนวนเต็มบาท 0–100,000'; return; }
  $('otGo').setAttribute('disabled', '');
  if (!await call(`/overtime/${id}/amount`, { amount: n }, 'otErr')) { $('otGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast(`ปรับยอด OT เป็น ${num(n)} บาทแล้ว`); ensureOts(true);
}
function approveAllOt() {
  const list = ots.filter(otMayDecide); if (!list.length) return;
  const tot = list.reduce((a, o) => a + o.amount, 0);
  confirmDo('อนุมัติ OT ทั้งหมด?', `${list.length} รายการ รวม ${num(tot)} บาท — ช่างแต่ละคนจะได้รับการแจ้งเตือน`, async () => {
    let ok = 0;
    for (const o of list) if (await call(`/overtime/${o.id}/decide`, { status: 'approved' }, 'cfErr')) ok++; else break;
    closeModal(); toast(ok === list.length ? `อนุมัติ OT ${ok} รายการแล้ว` : `อนุมัติได้ ${ok} จาก ${list.length} รายการ`); ensureOts(true);
  }, undefined, 'อนุมัติทั้งหมด');
}
function otView() {
  ensureOts();
  const ym = payYm || curYm(), [y, mo] = ym.split('-'), label = new Date(+y, +mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' });
  const pend = ots.filter(o => o.status === 'pending').sort((a, b) => a.date.localeCompare(b.date) || nameOf(a.user).localeCompare(nameOf(b.user), 'th'));
  const done = ots.filter(o => o.status !== 'pending').sort((a, b) => b.date.localeCompare(a.date));
  const sum = (st: string) => ots.filter(o => o.status === st).reduce((a, o) => a + o.amount, 0);
  const card = (o, act) => `<div class="ot-card"><div class="ot-top"><button class="btn link sm" onclick="openTech('${o.user}')"><b>${esc(nameOf(o.user))}</b></button><span class="ot-amt">${num(o.amount)} ฿</span></div>
    <div class="ot-meta">${isoToDmy(o.date)}${o.ticketId ? ` · <button class="btn link sm" onclick="openTicket('${o.ticketId}')">${esc((o.subject || o.ticketId).slice(0, 40))}</button>` : ''}${o.source === 'assigned' ? ' · หัวหน้ามอบหมาย' : ''}</div>
    ${o.note ? `<div class="ot-note">${esc(o.note)}</div>` : ''}
    ${act ? `<div class="row end" style="margin-top:8px"><button class="btn sm" onclick="decideOt('${o.id}','rejected')">ไม่อนุมัติ</button><button class="btn sm" onclick="openOtAmount('${o.id}')">แก้ยอด</button><button class="btn sm primary" onclick="decideOt('${o.id}','approved')">อนุมัติ</button></div>`
      : `<div class="ot-meta">${otTag(o)}${o.decidedBy ? ' · โดย ' + esc(nameOf(o.decidedBy)) : ''}${o.status === 'rejected' && o.decisionNote ? ' · ' + esc(o.decisionNote) : ''}${otMayEdit(o) ? ` · <button class="btn link sm" onclick="openOtAmount('${o.id}')">แก้ยอด</button>` : ''}</div>`}</div>`;
  return `<div class="card paycard"><div class="paynav"><button class="ibtn" onclick="setPayMonth(-1)" aria-label="เดือนก่อน">${ic('back', 20, 2)}</button><b>${label}</b><button class="ibtn" onclick="setPayMonth(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>
    <div class="paysum"><div class="${pend.length ? 'hot' : ''}"><b>${pend.length}</b><span>รออนุมัติ</span></div><div><b>${num(sum('approved'))}</b><span>อนุมัติแล้ว ฿</span></div><div><b>${ots.filter(o => o.status === 'rejected').length}</b><span>ไม่ผ่าน</span></div><div>${currentUser.role === 'admin' ? `<button class="ot-rate" onclick="openOtRate()" title="เปลี่ยนอัตรา OT ต่อครั้ง"><b>${num(otRate)}</b><span>฿ ต่อครั้ง · ${ic('pen', 12, 2)}แก้</span></button>` : `<b>${num(otRate)}</b><span>฿ ต่อครั้ง</span>`}</div></div></div>
    <div class="row" style="margin:16px 0 6px;justify-content:space-between;align-items:center"><h4 class="sec-h" style="margin:0">รออนุมัติ${pend.length ? ` <span class="cnt hot">${pend.length}</span>` : ''}</h4>${ots.some(otMayDecide) ? `<button class="btn sm primary" onclick="approveAllOt()">${ic('check', 15, 2.2)}อนุมัติทั้งหมด</button>` : ''}</div>
    ${pend.length ? `<div class="ot-list">${pend.map(o => card(o, otMayDecide(o))).join('')}</div>` : '<p class="hint" style="margin:8px 0;text-align:center">ไม่มี OT ที่รออนุมัติในเดือนนี้</p>'}
    <div class="row" style="margin:18px 0 6px;justify-content:space-between;align-items:center"><h4 class="sec-h" style="margin:0">ผลที่ตัดสินแล้ว</h4><button class="btn sm primary" onclick="openOtAssign()">${ic('plus', 15, 2)}มอบหมาย OT ให้ช่าง</button></div>
    ${done.length ? `<div class="ot-list">${done.map(o => card(o, false)).join('')}</div>` : '<p class="hint" style="margin:8px 0;text-align:center">ยังไม่มีรายการ</p>'}
    <p class="hint" style="margin:10px 0 0">ครั้งละ ${num(otRate)} บาท · เมื่ออนุมัติหรือไม่อนุมัติ ช่างจะได้รับการแจ้งเตือนในแอป · ยอดนับเฉพาะรายการที่อนุมัติแล้ว</p>`;
}
function payView() {
  ensureClaims(); ensureOts();
  const ym = payYm || curYm(), [y, mo] = ym.split('-'), label = new Date(+y, +mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' }), rows = payRows(ym);
  const add = (k: (x: any) => number) => rows.reduce((a, x) => a + k(x), 0);
  const tot = { ma: add(x => x.ma.fee), pj: add(x => x.pj.total), sv: add(x => x.sv.fee), ot: add(x => x.ot?.amt || 0), all: add(x => x.total) };
  ensurePayReps(); const wait = payReps.filter(r => !r.leadId && canLeadSign(r.user));
  return `<div class="card paycard"><div class="paynav"><button class="ibtn" onclick="setPayMonth(-1)" aria-label="เดือนก่อน">${ic('back', 20, 2)}</button><b>${label}</b><button class="ibtn" onclick="setPayMonth(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>
    <div class="paysum pay4"><div><b>${num(tot.ma)}</b><span>MA</span></div><div><b>${num(tot.pj)}</b><span>โปรเจกต์</span></div><div><b>${num(tot.sv)}</b><span>งานช่าง/บริการ</span></div><div><b>${num(tot.ot)}</b><span>OT</span></div></div>
    <div class="pay-tot"><span>รวมทั้งทีม (บาท)</span><b>฿${num(tot.all)}</b></div>
    <div class="tblwrap" style="margin-top:12px"><table class="matrix"><thead><tr><th>ช่าง</th><th>MA</th><th>โปรเจกต์</th><th>งานช่าง/บริการ</th><th>OT</th><th>รวม (บาท)</th><th>กม.</th><th>เบิกที่อนุมัติ</th></tr></thead><tbody>
    ${rows.map(x => `<tr><td><button class="btn link sm" onclick="openTech('${x.id}')">${esc(x.name)}</button></td><td>${num(x.ma.fee)}<small> · ${x.ma.jobs.length} งาน</small></td><td>${num(x.pj.total)}<small> · ${x.pjDays} วัน</small></td><td>${num(x.sv.fee)}<small> · ${x.sv.jobs.length} งาน</small></td><td>${num(x.ot?.amt || 0)}<small> · ${x.ot?.n || 0} ครั้ง</small></td><td><b>${num(x.total)}</b></td><td>${num(x.km)}</td><td>${num(claimSum(x.id, ['approved', 'paid']))}</td></tr>`).join('') || '<tr><td colspan="8" class="hint">ไม่มีงานหรือ OT ในเดือนนี้</td></tr>'}</tbody></table></div>
    ${wait.length ? `<h4 class="sec-h" style="margin:16px 0 6px">รายงานยอดเงินรอเซ็นอนุมัติ <span class="cnt hot">${wait.length}</span></h4><div class="card">${wait.map(r => `<button class="paylist" onclick="openPayReport('${r.id}')"><span><b>${esc(nameOf(r.user))}</b><small>${esc(rngLabel(r.from, r.to))} · ช่างเซ็น ${esc(fmtD(new Date(r.techAt)))}</small></span><span class="paynum">฿${num(r.total)}<small>เปิดและเซ็น</small></span></button>`).join('')}</div>` : ''}
    ${otTeamList()}
    <h4 class="sec-h" style="margin:16px 0 6px">ใบเบิกค่าเดินทางของทีม</h4>${clPanel(true)}
    <div class="row" style="margin-top:12px"><button class="btn sm" onclick="downloadPayCsv(false)">${ic('download', 15, 2)}ส่งออกสรุป (CSV)</button><button class="btn sm" onclick="downloadPayCsv(true)">${ic('download', 15, 2)}ส่งออกรายละเอียดรายงาน (CSV)</button><button class="btn sm" onclick="downloadClaimsCsv()">${ic('download', 15, 2)}ส่งออกใบเบิก (CSV)</button></div>
    <p class="hint" style="margin:8px 0 0">นับตามวันที่ออกใบรายงาน · เบี้ยเลี้ยงเฉพาะงานที่ไปหน้างาน ตามค่า On-site ของแต่ละบริษัท งานที่ไปหลายคนได้เต็มจำนวนทุกคน · กม. ตามที่ช่างกรอกในใบรายงาน</p></div>`;
}
/* ตัวกรองแดชบอร์ด: ปุ่มเดียว — กดแล้วเลือกทุกอย่างในหน้าต่างเดียวด้วยการ์ดใหญ่ (ช่วงเวลา · วัน · บริษัท · ช่าง · ประเภท · หมวด · ความสำคัญ) */
function rptFilters(u) {
  const r = rptRange(), techs = canSeeAudit(u) ? staffTechs(u) : [];
  const fd = t => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' });
  const span = r.all ? 'ข้อมูลทั้งหมดในระบบ' : r.kind === 'day' ? '' : `${fd(r.from)} – ${fd(Math.min(r.to, Date.now()) - 1)}`;
  const f = jobF(), jn = [...f.type.map(k => TYPE_LABEL[k]), ...f.cat.map(k => CATEGORIES[k]?.label), ...f.prio.map(k => PRIORITY_LABEL[k])].filter(Boolean);
  const chips = [[ 'clock', r.label, false ], [ 'building', rpt.partner === 'all' ? 'ทุกบริษัท' : custName(rpt.partner), rpt.partner !== 'all' ],
    [ 'filter', jn.length ? jn.slice(0, 2).join(', ') + (jn.length > 2 ? ` +${jn.length - 2}` : '') : 'ทุกงาน', jn.length > 0 ],
    ...(techs.length ? [[ 'user', rpt.tech === 'all' ? 'ช่างทุกคน' : nameOf(rpt.tech), rpt.tech !== 'all' ]] : [])] as [string, string, boolean][];
  const n = chips.filter(c => c[2]).length + (String(rpt.period) === '28' ? 0 : 1);
  return `<div class="rf3"><button type="button" class="rf3-btn${n ? ' on' : ''}" onclick="openRptFilter()">${ic('filter', 18, 2)}<b>ตัวกรอง</b>${n ? `<span class="rf3-n">${n}</span>` : ''}
    <span class="rf3-sum">${chips.map(([i, l, on]) => `<span class="rf3-c${on ? ' on' : ''}">${ic(i, 14, 2)}${esc(l)}</span>`).join('')}</span></button>${span ? `<span class="rf-range">${span}</span>` : ''}</div>`;
}
function rfSet(k, v) { rpt[k] = v; renderAll(); openRptFilter(true); }
function rfJob(key, v) { const f = jobF(), on = !f[key].includes(v); f[key] = on ? [...f[key], v] : f[key].filter(x => x !== v); store.set(jfKey(), f); renderAll(); openRptFilter(true); }
function rfReset() { rpt.period = '28'; rpt.partner = 'all'; rpt.tech = 'all'; jf = jfEmpty(); store.set(jfKey(), jf); renderAll(); openRptFilter(true); }
function openRptFilter(keep = false) {
  const u = currentUser, sc = keep ? $('modalCard').scrollTop : 0, f = jobF(), per = String(rpt.period), now = new Date();
  const techs = canSeeAudit(u) ? staffTechs(u) : [];
  const vis = visibleTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner), cnt = pred => vis.filter(pred).length;
  const t = (on, fn, icon, label, sub = '') => `<button type="button" class="rfm-t${on ? ' on' : ''}" onclick="${fn}" title="${esc(label)}">${icon}<b>${esc(label)}</b>${sub !== '' ? `<small>${sub}</small>` : ''}</button>`;
  const c = (on, fn, label) => `<button type="button" class="rfm-t sm${on ? ' on' : ''}" onclick="${fn}"><b>${esc(label)}</b></button>`;
  const sec = (title, body) => `<section class="rfm-s"><h4>${title}</h4>${body}</section>`;
  const dayV = d => d.toLocaleDateString('sv'), dOf = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  const quick = [[`d:${dayV(dOf(0))}`, 'วันนี้'], [`d:${dayV(dOf(1))}`, 'เมื่อวาน'], ['7', '7 วัน'], ['28', '28 วัน'], ['90', '90 วัน'], ['365', '1 ปี'], ['all', 'ทั้งหมด']];
  const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - i, 1)), years = [0, 1, 2].map(i => now.getFullYear() - i);
  const mLbl = d => d.toLocaleDateString(loc(), { month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: '2-digit' } : {}) });
  const day = per.startsWith('d:') ? per.slice(2) : '', dayLbl = day ? new Date(day + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' }) : 'เลือกวัน…';
  const custs = Object.values(customers).sort((a: any, b: any) => a.name.localeCompare(b.name, 'th')) as any[];
  openModal(`<div class="mh"><h3>ตัวกรอง</h3>${xbtn()}</div><div class="rfm-cols"><div class="rfm-c">
    ${sec('ช่วงเวลา', `<div class="rfm-g">${quick.map(([v, l]) => t(per === v, `rfSet('period','${v}')`, ic('clock', 16, 2), l)).join('')}
      <label class="rfm-t rfm-day${day && !quick.some(q => q[0] === per) ? ' on' : ''}">${ic('calendar', 16, 2)}<b>${esc(dayLbl)}</b><input type="date" value="${day}" aria-label="เลือกวัน" onchange="this.value && rfSet('period','d:'+this.value)" onclick="try{this.showPicker()}catch{}"></label></div>`)}
    ${sec('รายเดือน', `<div class="rfm-g">${months.map(d => { const v = 'm:' + dayV(d).slice(0, 7); return c(per === v, `rfSet('period','${v}')`, mLbl(d)); }).join('')}</div>`)}
    ${sec('รายปี', `<div class="rfm-g">${years.map(y => c(per === 'y:' + y, `rfSet('period','y:${y}')`, new Date(y, 0, 1).toLocaleDateString(loc(), { year: 'numeric' }).replace(/^พ\.ศ\.\s*/, ''))).join('')}</div>`)}
    </div><div class="rfm-c">
    ${sec('บริษัทลูกค้า', `<label class="rfm-sel big${rpt.partner !== 'all' ? ' on' : ''}">${ic('building', 16, 2)}<select aria-label="บริษัทลูกค้า" onchange="rfSet('partner',this.value)"><option value="all">ทุกบริษัท</option>${custs.map(x => `<option value="${x.id}" ${rpt.partner === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`)}
    ${techs.length ? sec('ช่าง', `<div class="rfm-g">${t(rpt.tech === 'all', `rfSet('tech','all')`, ic('team', 16, 2), 'ช่างทุกคน')}${techs.map(x => t(rpt.tech === x.id, `rfSet('tech','${x.id}')`, avatarHtml(x, 20), x.name)).join('')}</div>`) : ''}
    ${sec('ประเภทงาน <small class="rfm-hint">เลือกได้หลายอย่าง · ไม่เลือก = ทุกงาน</small>', `<div class="rfm-g">${[['service', 'f:warn'], ['line', 'f:chat'], ['ma', 'f:ma'], ['complaint', 'f:feedback']].filter(([k]) => lineOk || k !== 'line').map(([k, i]) => t(f.type.includes(k), `rfJob('type','${k}')`, ic(i, 16, 2), TYPE_LABEL[k], `${cnt(x => typeOf(x) === k)}`)).join('')}</div>`)}
    ${sec('ความสำคัญ', `<div class="rfm-g">${['urgent', 'high', 'medium', 'low'].map(k => t(f.prio.includes(k), `rfJob('prio','${k}')`, `<i class="rfm-dot prio-${k}"></i>`, PRIORITY_LABEL[k], `${cnt(x => x.priority === k)}`)).join('')}</div>`)}
    </div></div><div class="row end rfm-foot"><button class="btn" onclick="rfReset()">ล้างทั้งหมด</button><button class="btn primary" onclick="closeModal()">ดูผล</button></div>`);
  $('modalCard').classList.add('rfm'); if (sc) $('modalCard').scrollTop = sc;
}
/* แท็บแดชบอร์ด: ไอคอน + ชื่อสั้น 7 แท็บหลัก · เบี้ยเลี้ยง / OT / ตรวจสอบ อยู่ในเมนู "เพิ่มเติม" */
const RPT_MAIN = [['summary', 'ภาพรวม', 'chart'], ['staff', 'ช่าง', 'team'], ['company', 'บริษัท', 'building'], ['ma', 'งาน MA', 'ma'], ['tickets', 'ทิกเก็ต', 'ticket']];
const RPT_MORE = [['done', 'งานที่เสร็จ', 'check'], ['detail', 'เจาะลึก', 'board'], ['pay', 'เบี้ยเลี้ยง', 'car'], ['ot', 'อนุมัติ OT', 'clock'], ['audit', 'ตรวจสอบ', 'shield']];
function rptNav(v) {
  const ot = otPendingTotal() || 0, cur = RPT_MORE.find(x => x[0] === v);
  /* พิมพ์ / CSV ย้ายมาอยู่ในเมนูเพิ่มเติม (หัวหน้าไม่ต้องเห็นปุ่มตลอด) */
  const ea = (fn, i, l) => `<button type="button" class="rm-x" onclick="this.closest('details').removeAttribute('open');${fn}">${ic(i, 18, 1.9)}<span>${l}</span></button>`;
  const exp = ['pay', 'ot', 'audit'].includes(v) ? '' : '<hr class="rm-sep">' + ea('openCoMonthly()', 'print', 'พิมพ์รายงานรายเดือนรายบริษัท') + (v === 'staff' ? ea('openStaffDoc()', 'print', 'พิมพ์สรุปงานช่าง') + ea('downloadStaffCsv()', 'download', 'CSV สรุปช่าง') : ea('openSummaryDoc()', 'print', 'พิมพ์รายงานสรุป') + ea('downloadCsv()', 'download', 'ดาวน์โหลด CSV'));
  const b = ([k, l, i]: string[], n = 0) => `<button aria-current="${v === k ? 'page' : 'false'}" class="${v === k ? 'on' : ''}" onclick="setRptView('${k}')">${ic(i, 18, 1.9)}<span>${l}</span>${n ? `<span class="tn">${n}</span>` : ''}</button>`;
  return `<nav class="rpt-nav" aria-label="หมวดรายงาน">${RPT_MAIN.filter(x => lineOk || x[0] !== 'tickets').map(x => b(x)).join('')}
    <details class="rpt-more${cur ? ' on' : ''}"><summary>${ic('menu', 18, 1.9)}<span>${cur ? cur[1] : 'เพิ่มเติม'}</span>${ot ? `<span class="tn">${ot}</span>` : ''}</summary>
      <div class="rpt-more-m">${RPT_MORE.map(x => b(x, x[0] === 'ot' ? ot : 0)).join('')}${exp}</div></details></nav>`;
}
/* แถวงานที่เสร็จ: มีใบรายงาน = เลขรายงาน ชั่วโมง ปุ่มดูใบรายงาน · ไม่มีใบรายงาน (เช่น งาน LINE ที่ปิดเลย) = เลขงานและเวลาที่ปิด */
const finRow = x => x.report ? `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.report.no}</span><span>${fmtD(x.report.at)}</span></div><b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(nameOf(x.report.by))} · ${hrs(x.report.hours)}</small></div><button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}">${ic('doc', 20, 1.8)}</button></div>`
  : `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.id}</span><span>${fmt(new Date(tkDoneT(x)))}</span></div><b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(techsOf(x).map(shortOf).join(', ') || (x.line ? 'ปิดจาก LINE' : 'ปิดงาน'))} · ไม่มีใบรายงาน</small></div></div>`;
const finListHtml = rows => fold('r-list', 'งานที่ทำเสร็จ', rows.length ? `<div class="card">${rows.map(finRow).join('')}</div>` : empty('ยังไม่มีงานที่ทำเสร็จในช่วงนี้', 'doc'), { count: rows.length, open: true });
const doneListHtml = rows => fold('r-list', 'งานที่ทำเสร็จ', rows.length ? `<div class="card">${rows.map(x => `<div class="rrow">
      <div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.report.no}</span><span>${fmtD(x.report.at)}</span></div>
        <b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(siteLabel(x))} · ${esc(nameOf(x.report.by))} · ${hrs(x.report.hours)}</small>${signBadge(x)} ${x.rating ? starsHtml(x.rating.score, 12) : ''}</div>
      <button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}" title="ดูใบรายงาน">${ic('doc', 20, 1.8)}</button></div>`).join('')}</div>` : empty('ยังไม่มีงานที่ทำเสร็จในช่วงนี้', 'doc'), { count: rows.length, open: true });
const KPI_BTN = 'border:0;font:inherit;color:inherit;cursor:pointer;width:100%';
const kpiB = (v, l, fn = '', warn = false) => `<button class="kpi" style="${KPI_BTN}${warn ? ';color:var(--danger,#c0392b)' : ''}" ${fn ? `onclick="${fn}"` : ''}><b>${v}</b><span>${l}</span></button>`;
/* ตัวเลขผู้บริหาร: เลือกจากงานวิจัยตัวชี้วัด service desk/MSP — ปริมาณงาน · งานค้าง · เวลารับงาน · เวลาปิดงาน · ความพึงพอใจ · ปิดตรงนัด · ภาระงานช่าง · เทียบช่วงก่อนหน้า */
function execMetrics(u, from, to) {
  const tech = rpt.tech || 'all', H = 3600000;
  const base = rptTickets(u).filter(x => (rpt.partner === 'all' || x.customer === rpt.partner) && (tech === 'all' || techsOf(x).includes(tech)));
  const fresh = base.filter(x => { const t = x.history[0].at.getTime(); return t >= from && t < to; });
  const done = base.filter(x => { const t = tkDoneT(x); return t >= from && t < to; });   // กติกาเดียวกับ rptScope: รวมงานที่ปิดไม่มีใบรายงาน
  const resp = fresh.map(x => { const h = x.history.find(y => y.to === 'assigned' || y.to === 'in_progress'); return h ? (h.at - x.history[0].at) / H : null; }).filter(v => v != null) as number[];
  const avg = (a: number[]) => a.length ? a.reduce((p, c) => p + c, 0) / a.length : null;
  const planned = done.filter(x => x.plan), ontime = planned.length ? Math.round(planned.filter(x => new Date(tkDoneT(x)).toLocaleDateString('sv') <= x.plan.date).length / planned.length * 100) : null;
  return { fresh: fresh.length, done: done.length, resp: avg(resp), close: avg(done.map(x => (tkDoneT(x) - tkOpenT(x)) / 86400000)), rate: avgRating(done), ontime, hours: done.reduce((a, x) => a + (+x.report?.hours || 0), 0) };
}
function execKpis(u, open, overdue, free) {
  const rr = rptRange(), pr = prevRange(rr), all = rr.all;
  const cur = execMetrics(u, rr.from, rr.to), prev = pr ? execMetrics(u, pr.from, pr.to) : null;
  const delta = (c, p, lowerBetter = false, unit = '', neutral = false) => { if (prev == null || c == null || p == null || p === 0) return ''; const pct = Math.round((c - p) / p * 100); if (!pct) return '<span class="hk-d">เท่าช่วงก่อน</span>'; if (Math.abs(pct) > 500) return '';   // ช่วงก่อนน้อยมาก = % เพี้ยน (เช่น 82857%) ไม่แสดง
    const good = lowerBetter ? pct < 0 : pct > 0; return `<span class="hk-d ${neutral ? '' : good ? 'good' : 'bad'}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%${unit} จากช่วงก่อน</span>`; };
  const techN = staffTechs(u).filter(t => rpt.tech === 'all' || !rpt.tech || t.id === rpt.tech).length, workH = all ? 0 : techN * (rangeDays(rr) * 5 / 7) * 8;
  const util = workH ? Math.round(cur.hours / workH * 100) : null;
  const card = (label, val, d, sub, tone, fn = '') => `<button class="hk ${tone}" ${fn ? `onclick="${fn}"` : ''}><span class="hk-l">${label}</span><b class="hk-v">${val}</b>${d}<small class="hk-s">${sub}</small></button>`;
  const hoursTxt = v => v == null ? '–' : v < 1 / 60 ? '< 1 นาที' : v < 1 ? `${Math.round(v * 60)} นาที` : v < 48 ? `${num(v)} ชม.` : `${num(v / 24)} วัน`;
  const bad = new Set([...overdue, ...free]).size;
  const banner = bad ? `<div class="hk-ban warn"><b>มีงานต้องดูแล ${bad} งาน</b><span>${overdue.length ? `เกินกำหนด ${overdue.length}` : ''}${overdue.length && free.length ? ' · ' : ''}${free.length ? `ยังไม่มีผู้รับ ${free.length}` : ''}</span></div>`
    : '<div class="hk-ban ok"><b>ทุกอย่างอยู่ในเกณฑ์</b><span>ไม่มีงานเกินกำหนดหรือรอผู้รับ</span></div>';
  const bad2 = bad;
  return banner + studioCard(u, cur, prev, delta) + `<div class="hk-grid">
    ${card('งานค้างคงเหลือ', open.length, '', `เกินกำหนด ${overdue.length} · ไม่มีผู้รับ ${free.length}`, bad2 ? 'bad' : 'info', "setRptView('tickets')")}
    ${card('เวลาตอบรับเฉลี่ย', hoursTxt(cur.resp), delta(cur.resp, prev?.resp, true), 'จากแจ้งงานถึงมอบหมายช่าง', 'info', "setRptView('tickets')")}
    ${card('ปิดงานตรงนัด', cur.ontime == null ? '–' : cur.ontime + '%', delta(cur.ontime, prev?.ontime), 'งานที่มีนัด ปิดไม่เกินวันนัด', cur.ontime != null && cur.ontime < 80 ? 'warn' : 'good', "setRptView('done')")}
    ${card('อัตราการใช้งานช่าง', util == null ? '–' : util + '%', '', util == null ? 'เลือกช่วงเวลาที่ไม่ใช่ "ทั้งหมด"' : `เป้าหมายราว 70–90% · ช่าง ${techN} คน`, util == null ? 'info' : util > 100 ? 'bad' : util < 40 ? 'warn' : 'good', "setRptView('staff')")}
  </div>`;
}
/* การ์ดวิเคราะห์แบบ YouTube Studio: ตัวเลขหลักเป็นแท็บ · กดเลือกแล้วกราฟเส้นเปลี่ยนตาม · เส้นประ = ช่วงก่อนหน้า */
const YS_METRICS = [
  { k: 'fresh', l: 'งานเข้าใหม่', get: m => m.fresh, fmt: v => num(Math.round(v)), lower: false, neutral: true },
  { k: 'done', l: 'งานที่เสร็จ', get: m => m.done, fmt: v => num(Math.round(v)), lower: false },
  { k: 'hours', l: 'ชั่วโมงทำงาน', get: m => m.hours, fmt: v => num(v) + ' ชม.', lower: false },
  { k: 'close', l: 'เวลาปิดงานเฉลี่ย', get: m => m.close, fmt: v => num(v) + ' วัน', lower: true },
  { k: 'rate', l: 'ความพึงพอใจ', get: m => m.rate || null, fmt: v => v.toFixed(1) + ' / 5', lower: false },
];
function studioBuckets(u) {
  const DAY = 86400000, r = rptRange(), now = new Date(), out: any[] = [];
  const dayLbl = t => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
  const months = (a: Date, n: number) => { for (let i = 0; i < n; i++) { const x = new Date(a.getFullYear(), a.getMonth() + i, 1), y = new Date(a.getFullYear(), a.getMonth() + i + 1, 1);
    if (x.getTime() > Date.now()) break; out.push({ from: x.getTime(), to: Math.min(y.getTime(), Date.now() + 1), label: x.toLocaleDateString(loc(), { month: 'short', year: '2-digit' }), end: '' }); } };
  if (r.all) { months(new Date(now.getFullYear(), now.getMonth() - 11, 1), 12); return out; }   // ตลอดเวลา: 12 เดือนล่าสุด
  if (r.kind === 'year') { months(new Date(r.from), 12); return out; }                        // รายปี: ทีละเดือน
  const days = rangeDays(r);
  if (days > 120) { months(new Date(new Date(r.from).getFullYear(), new Date(r.from).getMonth(), 1), 13); return out.filter(b => b.to > r.from); }   // 365 วัน: ทีละเดือน
  const step = days <= 31 ? 1 : 7;                                                              // ≤ 1 เดือน: ทีละวัน · 90 วัน: ทีละสัปดาห์
  for (let t = r.from; t < r.to; t += step * DAY) { const e = Math.min(t + step * DAY, r.to); out.push({ from: t, to: e, label: dayLbl(t), end: dayLbl(e - 1) }); }
  return out;
}
function studioCard(u, cur, prev, delta) {
  const metric = YS_METRICS.find(m => m.k === rpt.metric) || YS_METRICS[1];
  const bk = studioBuckets(u), rr = rptRange(), pr = prevRange(rr), all = !pr, span = pr ? rr.from - pr.from : 0;
  const ser = bk.map(b => metric.get(execMetrics(u, b.from, b.to)));
  const pser = all ? null : bk.map(b => metric.get(execMetrics(u, b.from - span, b.to - span)));
  const tabs = YS_METRICS.map(m => { const c = m.get(cur), p = prev ? m.get(prev) : null;
    return `<button role="tab" aria-selected="${m.k === metric.k}" class="${m.k === metric.k ? 'on' : ''}" onclick="rpt.metric='${m.k}';renderAll()"><span class="ys-l">${m.l}</span><b class="ys-v">${c == null || (m.k === 'rate' && !c) ? '–' : m.fmt(c)}</b>${delta(c, p, m.lower, '', !!m.neutral)}</button>`; }).join('');
  const W = Math.max(300, Math.min(1000, window.innerWidth < 960 ? window.innerWidth - 30 : 940)), H = W < 600 ? 230 : 250, L = 40, R = 14, T = 16, B = 30, vals = [...ser, ...(pser || [])].filter(v => v != null) as number[];
  const mx = Math.max(...vals, ['rate', 'close', 'hours'].includes(metric.k) ? 0 : 2), top = mx <= 0 ? 1 : (() => { const e = Math.pow(10, Math.floor(Math.log10(mx))), f = mx / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; })();
  const X = i => L + (bk.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (bk.length - 1)), Y = v => T + (H - T - B) * (1 - v / top);
  const line = arr => { let d = '', pen = false; arr.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; }); return d; };
  const area = (() => { const pts = ser.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean) as number[][]; if (pts.length < 2) return ''; return `M${pts[0][0].toFixed(1)} ${(H - B)} ` + pts.map(q => `L${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0].toFixed(1)} ${H - B} Z`; })();
  const grid = [0, .5, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${Y(top * f)}" y2="${Y(top * f)}" class="ys-g"/><text x="${L - 8}" y="${Y(top * f) + 4}" class="ys-y" text-anchor="end">${metric.k === 'rate' || metric.k === 'close' || metric.k === 'hours' ? num(top * f) : num(Math.round(top * f))}</text>`).join('');
  const xl = [0, Math.floor((bk.length - 1) / 2), bk.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i, k, a) => `<text x="${X(i)}" y="${H - 8}" class="ys-x" text-anchor="${k === 0 ? 'start' : k === a.length - 1 ? 'end' : 'middle'}">${bk[i].label}</text>`).join('');
  const colW = (W - L - R) / Math.max(1, bk.length - 1);
  const cols = bk.map((b, i) => { const v = ser[i], pv = pser ? pser[i] : null, x = X(i), tx = Math.min(Math.max(x - 78, L), W - R - 156);
    const lab = all || b.label === b.end ? b.label : `${b.label} – ${b.end}`;
    return `<g class="ys-col"><rect x="${x - colW / 2}" y="${T}" width="${colW}" height="${H - T - B}" fill="transparent"/><g class="ys-tip"><line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" class="ys-vl"/>${v != null ? `<circle cx="${x}" cy="${Y(v)}" r="5" class="ys-dot"/>` : ''}<rect x="${tx}" y="${T}" width="156" height="${pser ? 62 : 46}" rx="8" class="ys-tb"/><text x="${tx + 12}" y="${T + 18}" class="ys-tt">${lab}</text><text x="${tx + 12}" y="${T + 38}" class="ys-tv">${v == null ? '–' : metric.fmt(v)}</text>${pser ? `<text x="${tx + 12}" y="${T + 55}" class="ys-tp">ช่วงก่อน ${pv == null ? '–' : metric.fmt(pv)}</text>` : ''}</g></g>`; }).join('');
  const sum = `${rr.all ? 'ตลอดเวลา' : rr.label} ทีมรับงานใหม่ ${cur.fresh} งาน และปิดงานได้ ${cur.done} งาน`;
  const ysKey = [metric.k, rpt.period, rpt.partner, rpt.tech].join('|'), ysAnim = ysKey !== lastYsKey; lastYsKey = ysKey;
  return `<section class="ys"><div class="ys-h"><h3>ภาพรวมการให้บริการ</h3><p>${sum}</p></div><div class="ys-tabs" role="tablist">${tabs}</div>
    <div class="ys-chart${ysAnim ? ' anim' : ''}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${metric.l}">${grid}${xl}${area ? `<path d="${area}" class="ys-a"/>` : ''}${pser ? `<path d="${line(pser)}" class="ys-p"/>` : ''}<path d="${line(ser)}" class="ys-ln" pathLength="1"/>${cols}</svg></div>
    <div class="ys-f"><span class="ys-lg"><i class="a"></i>ช่วงนี้</span>${pser ? '<span class="ys-lg"><i class="b"></i>ช่วงก่อน</span>' : ''}<a class="lnk" onclick="setRptView('detail')">ดูเพิ่มเติม</a></div></section>`;
}
/* ภาพรวมหน้าเดียว (ผู้ดูแล/หัวหน้าทีม): ตัวเลขหลัก · งานที่ต้องดูแล · ตารางช่าง · กราฟ — อยากดูละเอียดค่อยกดแท็บ */
function overviewView(u) {
  const today = new Date().toLocaleDateString('sv'), tech = rpt.tech || 'all';
  const sc = rptScope(u), open = sc.open;   // กติกาเดียวกับ rptScope
  const overdue = open.filter(x => x.plan && x.plan.date < today), free = open.filter(x => !techsOf(x).length);
  const done = sc.finished, hours = done.reduce((a, x) => a + (+x.report?.hours || 0), 0), rate = avgRating(done);
  const days = done.map(x => (tkDoneT(x) - tkOpenT(x)) / 86400000), avg = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
  const kpis = execKpis(u, open, overdue, free);
  const att: any[] = []; [...free.map(x => [x, 'ยังไม่มีผู้รับ']), ...overdue.map(x => [x, 'เกินนัด ' + x.plan.date])].forEach(e => { if (!att.some(y => y[0] === e[0])) att.push(e); });
  const attention = `<section class="pd-panel"><div class="pd-ph"><h3>ต้องดูแลตอนนี้${att.length ? ` (${att.length})` : ''}</h3></div>${att.length ? att.slice(0, 6).map(([k, why]) => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${esc(why)}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))} · ${esc(techsOf(k).map(nameOf).join(', ') || 'รอมอบหมาย')}</small></div></div>`).join('') + (att.length > 6 ? `<small>และอีก ${att.length - 6} งาน — <a class="lnk" onclick="goTab('tickets')">ดูทั้งหมด</a></small>` : '') : '<div class="hint">ไม่มีงานที่ต้องเร่ง</div>'}</section>`;
  const st = staffStats(u);
  const table = `<section class="pd-panel" style="padding-left:0;padding-right:0"><div class="pd-ph" style="padding:0 18px"><h3>ช่างแต่ละคน</h3><a class="lnk" onclick="setRptView('staff')">ดูรายละเอียด</a></div>${st.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>ช่าง</th><th>ค้าง</th><th>เกิน</th><th>เสร็จ<small>${rptRange().short}</small></th><th>ชม.</th><th>★</th></tr></thead><tbody>${st.map(x => `<tr role="button" tabindex="0" onclick="rpt.tech='${x.t.id}';rpt.view='staff';renderAll()"><td><b>${esc(x.t.name)}</b><small>${x.last ? 'ทำงานล่าสุด ' + ago(x.last.at) : 'ยังไม่มีความเคลื่อนไหว'}</small></td><td>${x.open.length || '–'}</td><td class="${x.overdue.length ? 'warn' : ''}">${x.overdue.length || '–'}</td><td>${x.done.length || '–'}</td><td>${x.hours ? num(x.hours) : '–'}</td><td>${x.rate ? num(x.rate) : '–'}</td></tr>`).join('')}</tbody></table></div>` : empty('ยังไม่มีช่างในระบบ', 'team')}</section>`;
  const pipe = `<div class="hk-pipe" aria-label="สถานะทิกเก็ตตอนนี้">${Object.keys(STATUS_LABEL).map(k => { const n = sc.period.filter(x => x.status === k).length; return `<button class="${n ? '' : 'z'}" onclick="setRptView('tickets')"><span class="sdot d-${k}"></span>${STATUS_LABEL[k]} <b>${n}</b></button>`; }).join('')}</div>`;
  return kpis + pipe + `<div class="ovr-2">${attention}${table}</div>` + companyBrief(u) + purpleDash(true) + `<p class="hint" style="margin-top:10px">ดูเจาะลึก: แท็บ "ช่างรายคน" · "งานที่เสร็จ" · "เจาะลึก" (แยกตามบริษัท หมวดงาน สถานะ ช่วงเวลา)</p>`;
}
/* ภาพรวมแบบอ่านง่าย (หน้าแรกของแดชบอร์ด): ตัวเลขใหญ่ 4 ช่อง + หัวข้อที่กดเปิดดูรายละเอียด
   หัวข้อบอกสรุปไว้ในบรรทัดเดียว ไม่ต้องเปิดก็รู้ · อยากดูกราฟ/ตัวชี้วัดเต็มอยู่แท็บ "เจาะลึก" */
function simpleOverview(u) {
  const { open, finished, period, today, cal } = rptScope(u), rr = rptRange();
  const noRep = finished.filter(x => !x.report).length, doneN = finished.length;
  const dayAll = rr.kind === 'day' ? period : null;   // เลือกวันไว้ = การ์ดแรกนับทุกงานของวันนั้น (เปิด/นัด/เสร็จ)
  const dayKey = rr.kind === 'day' ? new Date(rr.from).toLocaleDateString('sv') : today;   // เลือกวันไว้ = การ์ดแรกเป็นงานของวันนั้น
  const overdue = open.filter(x => x.plan && x.plan.date < today), free = open.filter(x => !techsOf(x).length), todayJobs = open.filter(x => x.plan?.date === dayKey);
  const per = rr.label;
  const tile = (label, val, sub, tone, fn) => `<button class="hk ${tone}" onclick="${fn}"><span class="hk-l">${label}</span><b class="hk-v">${val}</b><small class="hk-s">${sub}</small></button>`;
  const tiles = `<div class="hk-grid so-tiles">
    ${dayAll ? tile(dayKey === today ? 'งานวันนี้' : 'งานวันที่เลือก', dayAll.length, `เสร็จ ${dayAll.filter(x => !isOpen(x)).length} · ค้าง ${dayAll.filter(isOpen).length}`, 'info', "setRptView('tickets')")
      : tile('งานวันนี้', todayJobs.length, 'นัดวันนี้ ยังไม่เสร็จ', 'info', "setRptView('tickets')")}
    ${tile('งานค้าง', open.length, (free.length ? `รอมอบหมาย ${free.length}` : 'มอบหมายครบแล้ว') + (cal ? ' · ' + per : ' · นับทุกงานที่ยังค้าง'), free.length ? 'warn' : 'info', "setRptView('tickets')")}
    ${tile('เกินนัด', overdue.length, overdue.length ? 'ต้องรีบตาม' : 'ไม่มี', overdue.length ? 'bad' : 'good', "setRptView('tickets')")}
    ${tile('เสร็จแล้ว', doneN, noRep ? `มีใบรายงาน ${doneN - noRep} · ปิดไม่มีใบรายงาน ${noRep}` : per, 'good', "setRptView('done')")}</div>`;
  const sum = (title, s) => `${title}<small class="so-sum">${s}</small>`;
  const tkRow = (k, why) => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${esc(why)}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))}${techsOf(k).length ? ' · ' + esc(techsOf(k).map(shortOf).join(', ')) : ''}</small></div></div>`;
  const more = (n, fn, label = 'ดูทั้งหมด') => n ? `<p class="so-more"><a class="lnk" onclick="${fn}">${label}${n > 0 ? ` (${n})` : ''}</a></p>` : '';
  // 1) ต้องดูแลตอนนี้
  const att: any[] = []; [...overdue.map(x => [x, 'เกินนัด ' + fmtD(new Date(x.plan.date + 'T00:00'))]), ...free.map(x => [x, 'รอมอบหมาย'])].forEach(e => { if (!att.some(y => y[0] === e[0])) att.push(e); });
  const s1 = fold('so-att', sum('ต้องดูแลตอนนี้', att.length ? `เกินนัด ${overdue.length} · รอมอบหมาย ${free.length}` : 'ไม่มีงานที่ต้องเร่ง'),
    att.length ? `<div class="card">${att.slice(0, 10).map(([k, why]) => tkRow(k, why)).join('')}</div>${more(att.length > 10 ? att.length : 0, "goTab('tickets')")}` : '<p class="hint">ทุกอย่างอยู่ในเกณฑ์</p>',
    { count: att.length || null, hot: att.length > 0, start: att.length ? '' : 'closed' });
  // 2) ช่างแต่ละคน
  const st = staffStats(u);
  const s2 = fold('so-tech', sum('ช่างแต่ละคน', st.map(x => `${esc(x.t.nick || shortOf(x.t.id))} ${x.open.length}`).join(' · ') || '-'),
    st.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>ช่าง</th><th>ค้าง</th><th>เกินนัด</th><th>เสร็จ</th><th>ชม.</th><th>★</th></tr></thead><tbody>${st.map(x => `<tr role="button" tabindex="0" onclick="rpt.tech='${x.t.id}';rpt.view='staff';renderAll()"><td><b>${esc(x.t.name)}</b><small>${x.last ? 'ทำงานล่าสุด ' + ago(x.last.at) : 'ยังไม่มีความเคลื่อนไหว'}</small></td><td>${x.open.length || '–'}</td><td class="${x.overdue.length ? 'warn' : ''}">${x.overdue.length || '–'}</td><td>${x.done.length || '–'}</td><td>${x.hours ? num(x.hours) : '–'}</td><td>${x.rate ? num(x.rate) : '–'}</td></tr>`).join('')}</tbody></table></div><p class="hint" style="margin:6px 0 0">กดชื่อช่างเพื่อดูงานของคนนั้น</p>` : empty('ยังไม่มีช่างในระบบ', 'team'),
    { count: st.length, start: 'closed' });
  // 3) ลูกค้า
  const cs = companyStats(u);
  const s3 = fold('so-cust', sum('ลูกค้า', cs.slice(0, 3).map(r => esc(customers[r.id]?.shortName || custName(r.id))).join(' · ') || 'ไม่มีงานในช่วงนี้'),
    cs.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>บริษัท</th><th>งานเข้า</th><th>ค้าง</th><th>เกินนัด</th><th>เสร็จ</th><th>ชม.</th></tr></thead><tbody>${cs.slice(0, 15).map(r => `<tr role="button" tabindex="0" onclick="openPartner('${r.id}')"><td><b>${esc(custName(r.id))}</b><small>${esc(CONTRACT_LABEL[customers[r.id]?.contract] || '')}</small></td><td>${r.fresh || '–'}</td><td>${r.open || '–'}</td><td class="${r.overdue ? 'warn' : ''}">${r.overdue || '–'}</td><td>${r.done || '–'}</td><td>${r.hours ? num(r.hours) : '–'}</td></tr>`).join('')}</tbody></table></div>${more(cs.length > 15 ? cs.length : 0, "setRptView('company')")}` : '<p class="hint">ไม่มีงานในช่วงนี้</p>',
    { count: cs.length || null, start: 'closed' });
  // 4) งาน MA
  const ma = period.filter(isMAJob), maOpen = ma.filter(isOpen), maDone = ma.length - maOpen.length;
  const s4 = fold('so-ma', sum('งาน MA', ma.length ? `เสร็จ ${maDone}/${ma.length}${maOpen.filter(x => x.plan && x.plan.date < today).length ? ` · เกินนัด ${maOpen.filter(x => x.plan && x.plan.date < today).length}` : ''}` : 'ไม่มีงาน MA ในช่วงนี้'),
    (maOpen.length ? `<div class="card">${maOpen.sort((a, b) => (a.plan?.date || '9') < (b.plan?.date || '9') ? -1 : 1).slice(0, 10).map(k => tkRow(k, k.plan ? 'นัด ' + fmtD(new Date(k.plan.date + 'T00:00')) : 'ยังไม่นัด')).join('')}</div>` : `<p class="hint">${ma.length ? 'งาน MA เสร็จครบแล้ว' : 'ไม่มีงาน MA ในช่วงนี้'}</p>`) + more(1, "setRptView('ma')", 'ดูตาราง MA ทั้งเดือน').replace(' (1)', ''),
    { count: maOpen.length || null, start: 'closed' });
  // 5) โปรเจกต์
  const pj = projects.filter(p => canSeeProject(u, p) && pct(p) < 100).sort((a, b) => a.due - b.due), pjLate = pj.filter(p => p.due < new Date());
  const s5 = fold('so-pj', sum('โปรเจกต์', pj.length ? `กำลังทำ ${pj.length}${pjLate.length ? ` · เลยกำหนด ${pjLate.length}` : ''}` : 'ไม่มีโปรเจกต์ที่กำลังทำ'),
    pj.length ? `<div class="list">${pj.slice(0, 6).map(projCard).join('')}</div>${more(pj.length > 6 ? pj.length : 0, "goTab('projects')")}` : '<p class="hint">ไม่มีโปรเจกต์ที่กำลังทำ</p>',
    { count: pj.length || null, start: 'closed' });
  // 6) งานที่เสร็จล่าสุด
  const s6 = fold('so-done', sum('งานที่เสร็จล่าสุด', finished.length ? `${finished.length} งาน · ${num(finished.reduce((a, x) => a + (+x.report?.hours || 0), 0))} ชม.` : 'ยังไม่มี'),
    finished.length ? `<div class="card">${finished.slice(0, 8).map(finRow).join('')}</div>${more(finished.length > 8 ? finished.length : 0, "setRptView('done')")}` : '<p class="hint">ยังไม่มีงานที่เสร็จในช่วงนี้</p>',
    { count: finished.length || null, start: 'closed' });
  return tiles + `<div class="so-list">${s1}${s2}${s3}${s4}${s5}${s6}</div>`;
}
const RPT_VIEWS = ['summary', 'staff', 'company', 'ma', 'tickets', 'done', 'detail', 'pay', 'ot', 'audit'];
function renderReports() {
  const u = currentUser, mgr = canSeeAudit(u);
  if (mgr && !RPT_VIEWS.includes(rpt.view)) rpt.view = 'summary';
  const v = rpt.view;
  const sub = { audit: 'ทุกการกระทำถูกบันทึกและแก้ไขไม่ได้', pay: 'ยอดเบี้ยเลี้ยงและระยะทางของช่างรายเดือน', ot: 'อนุมัติ OT ของช่างรายเดือน', staff: 'การทำงานของช่างแต่ละคน · ' + periodLabel(), company: 'งานที่มาจากแต่ละบริษัท · ' + periodLabel(), ma: 'งานบำรุงรักษา (MA) · ' + periodLabel(), tickets: 'ทิกเก็ตทั้งหมด · สถานะ ความเร่งด่วน อายุงาน', summary: 'ภาพรวมทั้งหมด · ' + periodLabel() }[v] || periodLabel();
  const docBtns = ibtn('print', 'พิมพ์รายงานสรุป', 'openSummaryDoc()') + ibtn('download', 'ดาวน์โหลด CSV', 'downloadCsv()');
  const staffBtns = ibtn('print', 'พิมพ์สรุปงานช่าง', 'openStaffDoc()') + ibtn('download', 'CSV สรุปช่าง', 'downloadStaffCsv()');
  const head = pageHead('แดชบอร์ด', sub, mgr ? '' : v === 'staff' ? staffBtns : docBtns);   // หัวหน้า/แอดมิน: ปุ่มพิมพ์·CSV อยู่ในเมนูเพิ่มเติม
  const tabs = mgr ? rptNav(v) : '';
  if (v === 'audit') return head + tabs + auditPanel();
  if (v === 'pay' && mgr) return head + tabs + payView();
  if (v === 'ot' && mgr) return head + tabs + otView();
  const rows = reportRows(), filters = rptFilters(u);
  if (mgr && v === 'summary') return head + tabs + filters + simpleOverview(u);
  if (mgr && v === 'staff') return head + tabs + filters + staffView();
  if (mgr && v === 'company') return head + tabs + filters + companyView(u);
  if (mgr && v === 'ma') return head + tabs + filters + maReportView(u);
  if (mgr && v === 'tickets') return head + tabs + filters + ticketView(u);
  if (mgr && v === 'done') return head + tabs + filters + finListHtml(rptScope(u).finished);
  if (mgr && v === 'detail') return head + tabs + filters + overviewView(u) + execHtml() + dashHtml(rows);   // ตัวชี้วัด กราฟ และตารางเต็ม
  return head + tabs + filters + purpleDash() + execHtml() + dashHtml(rows) + doneListHtml(rows).replace("open: true", "open: false");
}
/* ---------- การทำงานของช่างแต่ละคน (ผู้ดูแล/หัวหน้าทีม) ---------- */
const staffTechs = u => assignableTechs(u);
function staffStats(u) {
  const DAY_MS = 86400000, today = new Date().toLocaleDateString('sv');
  const rr = rptRange(), since = rr.from, inR = t => t >= since && t < rr.to, sc = rptScope(u);
  const all = rptTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner);
  return staffTechs(u).filter(t => !rpt.tech || rpt.tech === 'all' || t.id === rpt.tech).map(t => {
    const mine = all.filter(x => techsOf(x).includes(t.id));
    const open = mine.filter(x => isOpen(x) && (!sc.cal || sc.active(x))), overdue = open.filter(x => x.plan && x.plan.date < today);   // กติกาเดียวกับ rptScope
    const done = all.filter(x => inR(tkDoneT(x)) && (techsOf(x).includes(t.id) || x.report?.by === t.id)).sort((a, b) => tkDoneT(b) - tkDoneT(a));   // ช่างร่วมงานได้เครดิตด้วย · รวมงานที่ปิดไม่มีใบรายงาน
    const days = done.map(x => (tkDoneT(x) - tkOpenT(x)) / DAY_MS);
    const logs = mine.flatMap(x => [...(x.worklogs || []).filter(w => w.by === t.id), ...(x.history || []).filter(h => h.by === t.id && h.to !== 'new')].map(w => ({ at: w.at, tk: x })));
    const last = logs.reduce((m, w) => (!m || w.at > m.at ? w : m), null as any);
    return { t, open, overdue, done, rated: done.filter(x => x.rating),
      n: { in_progress: open.filter(x => x.status === 'in_progress').length, assigned: open.filter(x => x.status === 'assigned').length, pending: open.filter(x => x.status === 'pending').length },
      hours: done.reduce((a, x) => a + (+x.report?.hours || 0), 0), rate: avgRating(done),
      avgDays: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
      logs: logs.filter(w => inR(w.at.getTime())).length, last };
  }).sort((a, b) => b.open.length - a.open.length || b.done.length - a.done.length);
}
function staffView() {
  const u = currentUser, st = staffStats(u);
  if (!st.length) return empty('ไม่พบช่างตามที่เลือก', 'team');
  const kp = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
  const idle = st.filter(x => !x.open.length).map(x => x.t.name);
  const card = x => `<div class="card" style="margin-bottom:12px;padding:14px 16px">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><div><b style="font-size:1.05em">${esc(x.t.name)}</b>${x.t.nickname ? ` <small>(${esc(x.t.nickname)})</small>` : ''}
      <div><small>${x.last ? `ทำงานล่าสุด ${ago(x.last.at)} · ${esc(x.last.tk.id)}` : 'ยังไม่มีความเคลื่อนไหวในช่วงนี้'}</small></div></div>
      ${x.overdue.length ? `<span class="pill p-pending">เกินกำหนด ${x.overdue.length}</span>` : x.open.length ? `<span class="pill p-in_progress">มีงาน ${x.open.length}</span>` : '<span class="pill p-closed">ว่าง</span>'}</div>
    <div class="xkpis" style="margin-top:10px">${kp(x.n.assigned, 'รอเริ่ม')}${kp(x.n.in_progress, 'กำลังทำ')}${kp(x.n.pending, 'พักงาน')}${kp(x.done.length, 'เสร็จ')}${kp(hrs(x.hours), 'ชั่วโมง')}${kp(x.rate ? '★ ' + num(x.rate) : '–', `คะแนน${x.rated.length ? ` (${x.rated.length})` : ''}`)}</div>
    <small>เวลาเฉลี่ยถึงปิดงาน ${x.avgDays == null ? '–' : num(x.avgDays) + ' วัน'} · บันทึกงาน ${x.logs} ครั้ง</small>
    ${x.open.length ? `<div style="margin-top:8px">${x.open.slice(0, 8).map(k => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${STATUS_LABEL[k.status]}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))}${k.plan ? ' · นัด ' + esc(k.plan.date) : ''}</small></div></div>`).join('')}${x.open.length > 8 ? `<small>และอีก ${x.open.length - 8} งาน</small>` : ''}</div>` : ''}</div>`;
  return (idle.length && st.length > 1 ? `<div class="hint" style="margin:8px 0">ไม่มีงานค้างในมือ: ${esc(idle.join(', '))}</div>` : '') + st.map(card).join('');
}
function openStaffDoc() {
  if (!canSeeAudit(currentUser)) return;
  const st = staffStats(currentUser), p = rpt.partner === 'all' ? null : customers[rpt.partner];
  const html = paperHead('รายงานสรุปการทำงานของช่าง', 'Technician Performance Report', `<div class="p-no">${periodLabel()}</div><div class="p-no">วันที่ออกเอกสาร ${fmtD(new Date())}</div>`)
  + `<p><b>ลูกค้า:</b> ${p ? esc(p.name) : 'ทุกบริษัท'}</p>
  <table class="p-table"><thead><tr><th>ช่าง</th><th>รอเริ่ม</th><th>กำลังทำ</th><th>พักงาน</th><th>เกินกำหนด</th><th>งานเสร็จ</th><th>ชั่วโมง</th><th>เฉลี่ยถึงปิด (วัน)</th><th>คะแนน</th></tr></thead>
  <tbody>${st.map(x => `<tr><td>${esc(x.t.name)}</td><td class="c">${x.n.assigned}</td><td class="c">${x.n.in_progress}</td><td class="c">${x.n.pending}</td><td class="c">${x.overdue.length}</td><td class="c">${x.done.length}</td><td class="c">${num(x.hours)}</td><td class="c">${x.avgDays == null ? '-' : num(x.avgDays)}</td><td class="c">${x.rate ? num(x.rate) + '/5' : '-'}</td></tr>`).join('')}</tbody></table>
  ${st.map(x => x.done.length ? `<h2>${esc(x.t.name)} · งานที่เสร็จ ${x.done.length} งาน</h2><table class="p-table"><thead><tr><th>วันที่</th><th>เลขที่รายงาน</th><th>ลูกค้า</th><th>งาน / ผล</th><th>ชม.</th><th>คะแนน</th></tr></thead><tbody>${x.done.map(k => `<tr><td>${fmtD(new Date(tkDoneT(k)))}</td><td class="mono">${k.report?.no || k.id}</td><td>${esc(custName(k.customer))}</td><td><b>${esc(k.subject)}</b><br><small>${esc(k.report?.summary || 'ปิดงาน (ไม่มีใบรายงาน)')}</small></td><td class="c">${k.report?.hours ?? '-'}</td><td class="c">${k.rating ? k.rating.score + '/5' : '-'}</td></tr>`).join('')}</tbody></table>` : '').join('')}
  <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk</footer>`;
  openDoc('รายงานสรุปการทำงานของช่าง', html, `<button class="btn sm" onclick="downloadStaffCsv()">${ic('download', 15, 2)}CSV</button>`);
}
function downloadStaffCsv() {
  if (!canSeeAudit(currentUser)) return;
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['ช่าง', 'รอเริ่ม', 'กำลังทำ', 'พักงาน', 'เกินกำหนด', 'งานเสร็จ', 'ชั่วโมง', 'เฉลี่ยถึงปิด (วัน)', 'คะแนนเฉลี่ย', 'จำนวนที่ให้คะแนน', 'บันทึกงาน (ครั้ง)'];
  const lines = staffStats(currentUser).map(x => [x.t.name, x.n.assigned, x.n.in_progress, x.n.pending, x.overdue.length, x.done.length, num(x.hours), x.avgDays == null ? '' : num(x.avgDays), x.rate ? num(x.rate) : '', x.rated.length, x.logs].map(q).join(','));
  const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `technician-report-${String(rpt.period).replace(':', '-')}-${new Date().toLocaleDateString('sv')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('ดาวน์โหลด CSV แล้ว (เปิดด้วย Excel ได้)');
}
/* ---------- รายงานตามบริษัท / งาน MA / ทิกเก็ต (ผู้ดูแล/หัวหน้าทีม) ---------- */
const barList = (items: [string, number, string?][]) => { const max = Math.max(1, ...items.map(x => x[1]));
  return items.length ? `<div class="card dash">${items.map(([l, n, sub]) => `<div class="dbar"><div class="dl"><b>${esc(l)}</b><small>${n}${sub ? ' · ' + sub : ''}</small></div><div class="dtrack"><i style="width:${Math.round(n / max * 100)}%"></i></div></div>`).join('')}</div>` : empty('ยังไม่มีข้อมูลในช่วงนี้', 'chart'); };
/* กติกาเดียวของทุกแท็บในแดชบอร์ด
   · งานในช่วง (period) = เปิด หรือ นัด หรือ เสร็จ ในช่วงที่เลือก
   · เสร็จ (finished) = ปิด/ส่งใบรายงานในช่วง — รวมงาน LINE ที่ปิดโดยไม่มีใบรายงาน (เวลาเสร็จ = ใบรายงาน ไม่มีก็ใช้เวลาที่ปิดงาน)
   · ค้าง (open) = เลือกวัน/เดือน/ปี: งานในช่วงที่ยังไม่เสร็จ · ช่วงล่าสุด (7/28/90 วัน) และทั้งหมด: งานค้างทั้งหมด ณ ตอนนี้ */
const tkOpenT = x => x.history[0].at.getTime();
const tkPlanT = x => (x.plan?.date ? new Date(x.plan.date + 'T00:00').getTime() : NaN);
/* วันที่เสร็จ = วันที่ปิดงานจริง (ลูกค้าเซ็น/ปิดงาน) · รอเซ็นรับ = วันที่ออกใบรายงาน — เดิมใช้วันออกใบรายงานเสมอ: ออกใบรายงาน 30 แล้วเซ็นวันนี้ ขึ้นว่าเสร็จวันที่ 30 (แก้ 1 ธ.ค. 2026) */
const tkDoneT = x => { if (isOpen(x)) return NaN; const h = x.history.filter(h => h.to === (x.status === 'closed' ? 'closed' : 'resolved')).at(-1); return h ? new Date(h.at).getTime() : x.report ? x.report.at.getTime() : NaN; };
function rptScope(u) {
  const rr = rptRange(), since = rr.from, to = rr.to, today = new Date().toLocaleDateString('sv'), tech = rpt.tech || 'all';
  const all = rptTickets(u).filter(x => (rpt.partner === 'all' || x.customer === rpt.partner) && (tech === 'all' || techsOf(x).includes(tech)));
  const cal = ['day', 'month', 'year'].includes(rr.kind), inR = (t: number) => t >= since && t < to;
  const active = x => rr.all || inR(tkOpenT(x)) || inR(tkPlanT(x)) || inR(tkDoneT(x));
  const period = all.filter(active);
  return { since, to, today, all, cal, inR, active, period, open: (cal ? period : all).filter(isOpen), fresh: all.filter(x => inR(tkOpenT(x))),
    finished: all.filter(x => inR(tkDoneT(x))).sort((a, b) => tkDoneT(b) - tkDoneT(a)), done: reportRows() };
}
function companyStats(u) {
  const { today, period, open, fresh, finished } = rptScope(u), g: Record<string, any> = {};   // กติกาเดียวกับ rptScope
  const row = id => g[id] ||= { id, fresh: 0, open: 0, overdue: 0, ma: 0, done: 0, hours: 0, rows: [], techs: new Set<string>() };
  fresh.forEach(x => row(x.customer).fresh++);
  period.filter(isMAJob).forEach(x => row(x.customer).ma++);
  open.forEach(x => { const r = row(x.customer); r.open++; if (x.plan && x.plan.date < today) r.overdue++; });
  finished.forEach(x => { const r = row(x.customer); r.done++; r.hours += +x.report?.hours || 0; r.rows.push(x); });
  [...period, ...open].forEach(x => techsOf(x).forEach(t => row(x.customer).techs.add(t)));
  return Object.values<any>(g).map(r => ({ ...r, rate: avgRating(r.rows) })).filter(r => r.fresh || r.open || r.done).sort((a, b) => b.open - a.open || b.fresh - a.fresh);
}
const companyTable = (rows, limit = 0) => `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>บริษัท</th><th>ใหม่</th><th>ค้าง</th><th>เสร็จ</th><th>MA</th><th>ชม.</th><th>★</th></tr></thead><tbody>${(limit ? rows.slice(0, limit) : rows).map(r => `<tr role="button" tabindex="0" onclick="rpt.partner='${r.id}';rpt.view='done';renderAll()"><td><b>${esc(custName(r.id))}</b><small>${r.techs.size ? esc([...r.techs].map(nameOf).slice(0, 3).join(', ')) : 'ยังไม่มีช่าง'}${r.overdue ? ` · เกินกำหนด ${r.overdue}` : ''}</small></td><td>${r.fresh || '–'}</td><td class="${r.overdue ? 'warn' : ''}">${r.open || '–'}</td><td>${r.done || '–'}</td><td>${r.ma || '–'}</td><td>${r.hours ? num(r.hours) : '–'}</td><td>${r.rate ? num(r.rate) : '–'}</td></tr>`).join('')}</tbody></table></div>`;
function companyBrief(u) {
  const rows = companyStats(u);
  return `<section class="pd-panel" style="padding-left:0;padding-right:0;margin-top:12px"><div class="pd-ph" style="padding:0 18px"><h3>งานตามบริษัท${rows.length ? ` (${rows.length})` : ''}</h3><a class="lnk" onclick="setRptView('company')">ดูทั้งหมด</a></div>${rows.length ? companyTable(rows, 5) : empty('ยังไม่มีงานในช่วงนี้', 'building')}</section>`;
}
function companyView(u) {
  const rows = companyStats(u), kp = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`, sum = f => rows.reduce((a, r) => a + f(r), 0);
  return `<div class="xkpis">${kp(rows.length, 'บริษัทที่มีงาน')}${kp(sum(r => r.fresh), 'งานใหม่')}${kp(sum(r => r.open), 'งานค้าง')}${kp(sum(r => r.done), 'งานที่เสร็จ')}${kp(sum(r => r.ma), 'งาน MA')}${kp(hrs(sum(r => r.hours)), 'ชั่วโมง')}</div>
  <section class="pd-panel" style="padding-left:0;padding-right:0;margin-top:12px"><div class="pd-ph" style="padding:0 18px"><h3>ทุกบริษัท (กดชื่อ = ดูงานที่เสร็จของบริษัทนั้น)</h3></div>${rows.length ? companyTable(rows) : empty('ยังไม่มีงานในช่วงนี้', 'building')}</section>
  <h3 style="margin:14px 0 6px">สัดส่วนงานใหม่ตามบริษัท</h3>${barList(rows.filter(r => r.fresh).sort((a, b) => b.fresh - a.fresh).slice(0, 12).map(r => [custName(r.id), r.fresh, r.done ? `เสร็จ ${r.done}` : '']))}`;
}
function maReportView(u) {
  const { period, today } = rptScope(u), ma = period.filter(isMAJob), cl = ma.filter(x => !isOpen(x)), op = ma.filter(isOpen), late = op.filter(x => x.plan && x.plan.date < today);   // MA ที่เปิด/นัด/เสร็จในช่วง
  const hours = ma.filter(x => x.report).reduce((a, x) => a + (+x.report.hours || 0), 0), pct = ma.length ? Math.round(cl.length / ma.length * 100) : null;
  const kp = (v, l, w = false) => `<div class="kpi"${w ? ' style="color:var(--danger,#c0392b)"' : ''}><b>${v}</b><span>${l}</span></div>`;
  const g: Record<string, any> = {}; ma.forEach(x => { const r = g[x.customer] ||= { id: x.customer, n: 0, done: 0, open: 0, techs: new Set<string>() }; r.n++; isOpen(x) ? r.open++ : r.done++; techsOf(x).forEach(t => r.techs.add(t)); });
  const rows = Object.values<any>(g).sort((a, b) => b.open - a.open || b.n - a.n);
  return `<div class="xkpis">${kp(ma.length, 'งาน MA ในช่วงนี้')}${kp(cl.length, 'ปิดแล้ว')}${kp(op.length, 'ยังค้าง')}${kp(late.length, 'เกินกำหนด', late.length > 0)}${kp(pct == null ? '–' : pct + '%', 'สำเร็จ')}${kp(hrs(hours), 'ชั่วโมง')}</div>
  <section class="pd-panel" style="padding-left:0;padding-right:0;margin-top:12px"><div class="pd-ph" style="padding:0 18px"><h3>งาน MA แยกบริษัท</h3></div>${rows.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>บริษัท</th><th>ทั้งหมด</th><th>เสร็จ</th><th>ค้าง</th></tr></thead><tbody>${rows.map(r => `<tr role="button" tabindex="0" onclick="rpt.partner='${r.id}';rpt.view='done';renderAll()"><td><b>${esc(custName(r.id))}</b><small>${r.techs.size ? esc([...r.techs].map(nameOf).join(', ')) : 'ยังไม่มีช่าง'}</small></td><td>${r.n}</td><td>${r.done || '–'}</td><td class="${r.open ? 'warn' : ''}">${r.open || '–'}</td></tr>`).join('')}</tbody></table></div>` : empty('ยังไม่มีงาน MA ในช่วงนี้', 'tool')}</section>
  <h3 style="margin:14px 0 6px">ตารางงาน MA ประจำเดือนนี้</h3>${maMonthFold('r-ma', true)}`;
}
function ticketView(u) {
  const { all, period, open, fresh, finished, today } = rptScope(u), DAY_MS = 86400000, now = Date.now(), kp = (v, l, w = false) => `<div class="kpi"${w ? ' style="color:var(--danger,#c0392b)"' : ''}><b>${v}</b><span>${l}</span></div>`;
  const cnt = (arr, f) => { const m: Record<string, number> = {}; arr.forEach(x => { const k = f(x); m[k] = (m[k] || 0) + 1; }); return m; };
  const st = cnt(period, x => x.status), ty = cnt(fresh, x => x.jobKind === 'special' ? 'special' : x.jobKind === 'tech' ? 'tech' : typeOf(x)), pr = cnt(open, x => x.priority), cat = cnt(fresh.filter(x => typeOf(x) === 'service'), x => CATEGORIES[x.category] ? x.category : 'other');
  const ages = ([['0–2 วัน', 0, 2], ['3–7 วัน', 3, 7], ['8–14 วัน', 8, 14], ['มากกว่า 14 วัน', 15, Infinity]] as [string, number, number][]).map(([l, a, b]): [string, number] => [l, open.filter(x => { const d = Math.floor((now - x.history[0].at) / DAY_MS); return d >= a && d <= b; }).length]);
  const oldest = [...open].sort((a, b) => a.history[0].at - b.history[0].at).slice(0, 8), low = finished.filter(x => x.rating && x.rating.score <= 2).slice(0, 5);
  const li = (k, why) => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${esc(why)}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))} · ${esc(techsOf(k).map(nameOf).join(', ') || 'รอมอบหมาย')}</small></div></div>`;
  const noOwn = open.filter(x => !techsOf(x).length).length, late = open.filter(x => x.plan && x.plan.date < today).length;
  return `<div class="xkpis">${kp(period.length, 'งานในช่วงนี้')}${kp(open.length, 'ยังไม่เสร็จ')}${kp(noOwn, 'รอมอบหมาย', noOwn > 0)}${kp(late, 'เกินกำหนด', late > 0)}${kp(fresh.length, 'เปิดใหม่ในช่วงนี้')}${kp(finished.length, 'เสร็จในช่วงนี้')}</div>
  ${tkDayList(all)}
  <h3 style="margin:14px 0 6px">สถานะของงานในช่วงนี้</h3>${barList(Object.keys(STATUS_LABEL).map(k => [STATUS_LABEL[k], st[k] || 0] as [string, number]))}
  <div class="ovr-2"><div><h3 style="margin:6px 0">งานที่ค้างแยกตามความเร่งด่วน</h3>${barList(Object.keys(PRIORITY_LABEL).map(k => [PRIORITY_LABEL[k], pr[k] || 0] as [string, number]))}</div>
  <div><h3 style="margin:6px 0">อายุงานที่ยังค้าง</h3>${barList(ages)}</div>
  <div><h3 style="margin:6px 0">ประเภทงานที่เปิดใหม่</h3>${barList([...Object.keys(TYPE_LABEL).map(k => [k === 'service' ? 'งานบริการ' : TYPE_LABEL[k], ty[k] || 0] as [string, number]), ['งานช่าง', ty.tech || 0], ['งานพิเศษ', ty.special || 0]])}</div>
  <div><h3 style="margin:6px 0">หมวดปัญหา (งานแจ้งเหตุ)</h3>${barList(Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, n]) => [CATEGORIES[k].label, n] as [string, number]))}</div></div>
  <section class="pd-panel" style="margin-top:12px"><div class="pd-ph"><h3>งานค้างนานที่สุด</h3></div>${oldest.length ? oldest.map(k => li(k, `เปิด ${fmt(k.history[0].at)} · อายุ ${Math.floor((now - k.history[0].at) / DAY_MS)} วัน`)).join('') : '<div class="hint">ไม่มีงานค้าง</div>'}</section>
  <section class="pd-panel" style="margin-top:12px"><div class="pd-ph"><h3>ลูกค้าให้คะแนนต่ำ (≤ 2 ดาว)</h3></div>${low.length ? low.map(k => li(k, `★ ${k.rating.score}`)).join('') : '<div class="hint">ไม่มีในช่วงนี้</div>'}</section>`;
}
/* รายการทิกเก็ตพร้อมวันเวลา: งานที่ เปิด / นัด / เสร็จ ในวัน (ช่วง) ที่เลือก · บริษัทตามตัวกรองด้านบน */
function tkDayList(all) {
  const r = rptRange(), inR = (t: number) => t >= r.from && t < r.to, planT = x => x.plan ? new Date(x.plan.date + 'T' + (x.plan.from || '00:00')).getTime() : NaN;
  const rows = all.map(x => { const o = x.history[0].at.getTime(), pl = planT(x), dn = tkDoneT(x);
      const hit = r.all || inR(o) || inR(pl) || inR(dn); if (!hit) return null;
      const key = r.kind === 'day' ? (inR(pl) ? pl : inR(o) ? o : dn) : Math.max(o, isNaN(dn) ? 0 : dn, isNaN(pl) || pl > Date.now() ? 0 : pl);
      return { x, key }; }).filter(Boolean)
    .sort((a, b) => r.kind === 'day' ? a.key - b.key : b.key - a.key);
  const hm = (t: Date) => t.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  const dt = (t: Date) => t.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) + ' ' + hm(t);
  const row = ({ x }) => { const pd = x.plan ? new Date(x.plan.date + 'T00:00') : null;
    return `<div class="rrow tkd"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')">
      <div class="rr-top"><span class="mono">${x.id}</span><span class="pill p-${x.status}">${STATUS_LABEL[x.status]}</span></div>
      <b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(techsOf(x).map(shortOf).join(', ') || 'รอมอบหมาย')}</small>
      <div class="tkd-t"><span title="เวลาที่เปิดงาน">${ic('ticket', 13, 2)}เปิด ${dt(x.history[0].at)}</span>${pd ? `<span title="วันเวลานัด">${ic('calendar', 13, 2)}นัด ${pd.toLocaleDateString(loc(), { day: 'numeric', month: 'short' })} ${x.plan.from || ''}${x.plan.to ? '–' + x.plan.to : ''}</span>` : ''}${!isNaN(tkDoneT(x)) ? `<span title="เวลาที่ปิดงาน">${ic('check', 13, 2)}เสร็จ ${dt(new Date(tkDoneT(x)))}</span>` : ''}</div></div></div>`; };
  const max = 100;
  return `<section class="pd-panel tkd-panel"><div class="pd-ph"><h3>รายการทิกเก็ต · ${esc(r.label)}</h3><span class="cnt">${rows.length}</span></div>
    ${rows.length ? `<div class="card">${rows.slice(0, max).map(row).join('')}</div>${rows.length > max ? `<p class="hint" style="text-align:center">แสดง ${max} รายการล่าสุด จากทั้งหมด ${rows.length} รายการ — เลือกวันหรือบริษัทด้านบนเพื่อดูให้แคบลง</p>` : ''}` : '<p class="hint">ไม่มีทิกเก็ตในวันนี้ (ช่วงนี้) — ลองเลือกวันอื่นหรือบริษัทอื่นด้านบน</p>'}</section>`;
}
function openSummaryDoc() {
  if (!canSeeSummaryReport(currentUser)) return;
  const rows = reportRows(), groups = byPartner(rows), p = rpt.partner === 'all' ? null : customers[rpt.partner];
  const totalH = rows.reduce((s, x) => s + (+x.report.hours || 0), 0), signed = rows.filter(x => x.report.signoff).length, avg = avgRating(rows);
  const html = paperHead('รายงานสรุปผลการให้บริการ', 'Service Summary Report', `<div class="p-no">${periodLabel()}</div><div class="p-no">วันที่ออกเอกสาร ${fmtD(new Date())}</div>`)
  + `<table class="p-grid"><tr><th>ชื่อลูกค้า</th><td colspan="3"><b>${p ? esc(p.name) : 'ทุกบริษัท'}</b>${p ? ` · ${CONTRACT_LABEL[p.contract] || ''}` : ''}</td></tr>
      <tr><th>จำนวนงานที่แล้วเสร็จ</th><td>${rows.length} งาน</td><th>ชั่วโมงปฏิบัติงานรวม</th><td>${hrs(totalH)}</td></tr>
      <tr><th>จำนวนงานที่ผู้รับบริการลงนามรับแล้ว</th><td>${signed} งาน</td><th>ความพึงพอใจเฉลี่ย</th><td>${avg ? `${num(avg)} / 5` : '-'}</td></tr></table>
  ${!p && groups.length ? `<h2>สรุปตามบริษัทลูกค้า</h2><table class="p-table"><thead><tr><th>บริษัทลูกค้า</th><th>สถานที่</th><th>งาน</th><th>ลงนามแล้ว</th><th>ชั่วโมง</th><th>คะแนน</th></tr></thead>
    <tbody>${groups.map(g => { const a = avgRating(g.rows); return `<tr><td>${esc(custName(g.id))}</td><td class="c">${g.sites.size}</td><td class="c">${g.n}</td><td class="c">${g.signed}</td><td class="c">${num(g.hours)}</td><td class="c">${a ? num(a) : '-'}</td></tr>`; }).join('')}</tbody></table>` : ''}
  <h2>รายละเอียดการปฏิบัติงาน</h2>
  <table class="p-table"><thead><tr><th>#</th><th>วันที่</th><th>เลขที่รายงาน</th>${p ? '' : '<th>ลูกค้า</th>'}<th>สถานที่</th><th>งาน / ผลการดำเนินงาน</th><th>ผู้ปฏิบัติงาน</th><th>ชม.</th><th>ลงนาม</th><th>คะแนน</th></tr></thead>
    <tbody>${rows.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${fmtD(x.report.at)}</td><td class="mono">${x.report.no}<br><small>${x.id}</small></td>${p ? '' : `<td>${esc(custName(x.customer))}</td>`}
      <td>${esc(siteLabel(x).replace(/^ที่ตั้งหลัก$/, '-'))}</td><td><b>${esc(x.subject)}</b><br><small>${esc(x.report.summary)}</small></td><td>${esc(nameOf(x.report.by))}</td><td class="c">${x.report.hours}</td>
      <td>${x.report.signoff ? `✓ ${esc(x.report.signoff.name)}` : DOC_SIGN[signState(x)]}</td><td class="c">${x.rating ? `${x.rating.score}/5` : '-'}</td></tr>`).join('') || `<tr><td colspan="10" class="c">ไม่มีข้อมูลในช่วงนี้</td></tr>`}</tbody></table>
  <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · ใบรายงานแต่ละฉบับพร้อมลายมือชื่อผู้รับบริการสามารถเรียกดูได้ในระบบ · วันที่จัดพิมพ์ ${fmtS(new Date())}</footer>`;
  openDoc('รายงานสรุปผลการให้บริการ', html, `<button class="btn sm" onclick="downloadCsv()">${ic('download', 15, 2)}CSV</button>`);
}
/* ---------- รายงานรายเดือนรายบริษัท (พิมพ์ / บันทึกเป็น PDF): เลือกบริษัทและเดือน — งานของบริษัทนั้นที่แจ้ง นัดไปทำ หรือเสร็จในเดือนนั้น ---------- */
let coMoCid = '', coMoYm = '';
function openCoMonthly() {
  if (!canSeeSummaryReport(currentUser)) return;
  const ids = Object.keys(customers).sort((a, b) => custName(a).localeCompare(custName(b), 'th'));
  if (!coMoCid || !customers[coMoCid]) coMoCid = rpt.partner !== 'all' && customers[rpt.partner] ? rpt.partner : ids[0] || '';
  openModal(`<div class="mh"><h3>รายงานรายเดือนรายบริษัท</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">เลือกบริษัทและเดือน แล้วพิมพ์ หรือบันทึกเป็น PDF · แสดงงานที่แจ้ง นัดไปทำ หรือเสร็จในเดือนนั้น พร้อมสรุปตามประเภทและช่างผู้ปฏิบัติงาน</p>
    <label class="fl">บริษัทลูกค้า<select id="cmCo">${ids.map(id => `<option value="${id}" ${id === coMoCid ? 'selected' : ''}>${esc(custName(id))}</option>`).join('')}</select></label>
    <label class="fl">เดือน<input type="month" id="cmYm" value="${coMoYm || curYm()}" max="${curYm()}"></label>
    <div class="row" style="margin-top:12px"><button class="btn primary block" onclick="printCoMonthly()">${ic('print', 16, 2)}แสดงรายงานเพื่อพิมพ์</button></div>`);
}
function printCoMonthly() {
  const cid = ($('cmCo') as HTMLSelectElement)?.value, ym = ($('cmYm') as HTMLInputElement)?.value;
  if (!cid || !/^\d{4}-\d{2}$/.test(ym || '')) return toast('เลือกบริษัทและเดือนให้ครบ');
  coMoCid = cid; coMoYm = ym; closeModal();
  openDoc(`รายงานรายเดือน ${lineMonth(ym)} · ${custName(cid)}`, coMonthlyHtml(cid, ym));
}
function coMonthlyHtml(cid, ym) {
  const c = customers[cid], inM = d => !!d && ymOf(d) === ym, dayOf = t => t.plan?.date || new Date(t.history[0].at).toLocaleDateString('sv');
  const rel = visibleTickets(currentUser).filter(t => t.customer === cid && (inM(t.history[0].at) || (t.plan?.date || '').slice(0, 7) === ym || (!isNaN(tkDoneT(t)) && inM(tkDoneT(t)))))
    .sort((a, b) => dayOf(a).localeCompare(dayOf(b)) || String(a.id).localeCompare(String(b.id)));
  const fin = rel.filter(t => !isOpen(t) && !isNaN(tkDoneT(t)) && inM(tkDoneT(t))), opened = rel.filter(t => inM(t.history[0].at)), still = rel.filter(isOpen);
  const reps = rel.filter(t => t.report && inM(t.report.at)), hours = reps.reduce((s, t) => s + (+t.report.hours || 0), 0), signed = reps.filter(t => t.report.signoff).length, avg = avgRating(rel);
  const kinds = [['service', 'งานช่าง/บริการ'], ['incident', 'แจ้งเหตุ / ร้องเรียน'], ['line', TYPE_LABEL.line], ['ma', MA_NAME()]] as [string, string][];
  const byKind = kinds.map(([k, l]) => { const of = rel.filter(t => typeGroup(t) === k), h = of.filter(t => t.report && inM(t.report.at)).reduce((s, t) => s + (+t.report.hours || 0), 0);
    return { l, n: of.length, d: of.filter(t => !isOpen(t)).length, o: of.filter(isOpen).length, h }; }).filter(x => x.n);
  const techIds = [...new Set(rel.flatMap(t => techsOf(t)))];
  const byTech = techIds.map(id => ({ id, n: rel.filter(t => techsOf(t).includes(id)).length, h: reps.filter(t => t.report.by === id).reduce((s, t) => s + (+t.report.hours || 0), 0) })).sort((a, b) => b.n - a.n);
  const d2 = d => new Date(d + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const sites = (c?.sites || []).map(s => s.name).join(', ') || '-';
  const sigLine = (name, role) => `<div class="p-sign"><div style="width:80%;height:54px;border-bottom:1px solid #9CA3AF"></div><b>${esc(name) || '&nbsp;'}</b><small>${role}</small><small class="muted">วันที่ ........ / ........ / ........</small></div>`;
  return `${paperHead('รายงานสรุปงานบริการประจำเดือน', 'Monthly Service Report', `<div class="p-no"><b>ประจำเดือน:</b> ${esc(lineMonth(ym))}</div><div class="p-no">วันที่ออกเอกสาร ${fmtD(new Date())}</div>`)}
    <table class="p-grid"><tr><th>ชื่อบริษัท</th><td colspan="3"><b>${esc(custName(cid))}</b></td></tr>
      <tr><th>ประเภทสัญญา</th><td>${esc(CONTRACT_LABEL[c?.contract] || '-')}</td><th>สถานที่ให้บริการ</th><td>${esc(sites)}</td></tr></table>
    <h2>1. สรุปภาพรวมประจำเดือน</h2>
    <table class="p-grid"><tr><th>งานทั้งหมดที่เกี่ยวข้องในเดือน</th><td>${rel.length} งาน</td><th>แจ้งใหม่ในเดือน</th><td>${opened.length} งาน</td></tr>
      <tr><th>งานที่แล้วเสร็จในเดือน</th><td>${fin.length} งาน</td><th>งานที่ยังดำเนินการอยู่</th><td>${still.length} งาน</td></tr>
      <tr><th>ชั่วโมงปฏิบัติงานรวม</th><td>${hrs(hours)}</td><th>ผู้รับบริการลงนามรับแล้ว</th><td>${signed} / ${reps.length} งาน</td></tr>
      <tr><th>ความพึงพอใจเฉลี่ย</th><td colspan="3">${avg ? `${num(avg)} / 5` : '-'}</td></tr></table>
    ${byKind.length ? `<h2>2. สรุปตามประเภทงาน</h2><table class="p-table"><thead><tr><th>ประเภทงาน</th><th class="c">จำนวนงาน</th><th class="c">เสร็จแล้ว</th><th class="c">ยังไม่เสร็จ</th><th class="c">ชั่วโมงปฏิบัติงาน</th></tr></thead>
      <tbody>${byKind.map(x => `<tr><td>${esc(x.l)}</td><td class="c">${x.n}</td><td class="c">${x.d}</td><td class="c">${x.o}</td><td class="c">${num(x.h)}</td></tr>`).join('')}</tbody></table>` : ''}
    <h2>${byKind.length ? '3' : '2'}. รายละเอียดงานที่ให้บริการ</h2>
    <table class="p-table co-mo"><thead><tr><th>#</th><th>วันที่</th><th>เลขที่งาน</th><th>ประเภท</th><th>สถานที่</th><th>งาน / ผลการดำเนินงาน</th><th>ผู้ปฏิบัติงาน</th><th>สถานะ</th><th class="c">ชม.</th><th>ลงนามรับ</th></tr></thead>
      <tbody>${rel.map((t, i) => `<tr><td class="c">${i + 1}</td><td class="nw">${esc(d2(dayOf(t)))}</td><td class="mono">${esc(t.id)}${t.report ? `<br><small>${esc(t.report.no)}</small>` : ''}</td><td>${esc(TYPE_LABEL[typeOf(t)])}</td>
        <td>${esc(siteLabel(t).replace(/^ที่ตั้งหลัก$/, '-'))}</td><td><b>${esc(t.subject)}</b>${t.report?.summary ? `<br><small>${esc(t.report.summary)}</small>` : ''}</td>
        <td>${esc(techsOf(t).map(nameOf).join(', ') || '-')}</td><td>${esc(STATUS_LABEL[t.status] || t.status)}</td><td class="c">${t.report ? num(+t.report.hours || 0) : '-'}</td>
        <td>${t.report?.signoff ? `✓ ${esc(t.report.signoff.name)}` : t.report ? esc(DOC_SIGN[signState(t)] || '-') : '-'}</td></tr>`).join('') || '<tr><td colspan="10" class="c">ไม่มีงานในเดือนนี้</td></tr>'}</tbody></table>
    ${byTech.length ? `<h2>${byKind.length ? '4' : '3'}. สรุปตามผู้ปฏิบัติงาน</h2><table class="p-table"><thead><tr><th>ช่างผู้ปฏิบัติงาน</th><th class="c">จำนวนงานที่เกี่ยวข้อง</th><th class="c">ชั่วโมงปฏิบัติงาน</th></tr></thead>
      <tbody>${byTech.map(x => `<tr><td>${esc(nameOf(x.id))}</td><td class="c">${x.n}</td><td class="c">${num(x.h)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="p-signs">${sigLine(currentUser.name, 'ผู้จัดทำรายงาน')}${sigLine('', 'ผู้รับบริการ (ตัวแทนบริษัท)')}</div>
    <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · ${esc(fmtS(new Date()))}</footer>`;
}
function downloadCsv() {
  if (!canSeeSummaryReport(currentUser)) return;
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['เลขที่รายงาน', 'เลขที่งาน', 'วันที่เสร็จ', 'ลูกค้า', 'สถานที่', 'ที่อยู่', 'หัวข้อ', 'สรุปงาน', 'อุปกรณ์/อะไหล่', 'ช่าง', 'ชั่วโมง', 'สถานะลงนาม', 'ผู้ลงนาม', 'วันที่ลงนาม', 'คะแนน (1-5)', 'ความคิดเห็นลูกค้า'];
  const lines = reportRows().map(x => { const r = x.report, so = r.signoff;
    return [r.no, x.id, fmt(r.at), custName(x.customer), siteLabel(x), siteOf(x)?.address, x.subject, r.summary, r.parts, nameOf(r.by), r.hours, SIGN_LABEL[signState(x)], so?.name, so ? fmt(so.at) : '', x.rating?.score, x.rating?.comment].map(q).join(','); });
  const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `service-report-${rpt.partner}-${new Date().toLocaleDateString('sv')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('ดาวน์โหลด CSV แล้ว (เปิดด้วย Excel ได้)');
}

/* ---------- บริษัทลูกค้า & สถานที่ ---------- */
const openCount = cid => tickets.filter(t => t.customer === cid && isOpen(t)).length;
const pjCount = cid => projects.filter(p => p.customer === cid).length;
function partnerMatches(c) {
  const q = pquery.trim().toLowerCase();
  const top = !canManagePartners(currentUser) || (ptab === 'proj' ? c.contract === 'project' : c.contract !== 'project');   // แท็บบน: บริษัทลูกค้า · ลูกค้าโปรเจกต์
  return top && (pfilter === 'all' || c.contract === pfilter) && (!q || [c.name, c.contact, ...c.sites.flatMap(s => [s.name, s.address])].some(v => String(v || '').toLowerCase().includes(q)));
}
function partnerListHtml() {
  const arr = Object.values(customers).filter(c => !c.lite && partnerMatches(c));   // lite = บริษัทที่ช่างเลือกได้ตอนบันทึกงานเท่านั้น
  if (!arr.length) return empty('ไม่พบบริษัทลูกค้าที่ตรงเงื่อนไข', 'search');
  return `<div class="list ${dense ? 'dense' : ''}">${arr.map(c => dense
    ? `<div class="trow" onclick="openPartner('${c.id}')" role="button" tabindex="0"><span class="sdot ${openCount(c.id) ? 'd-in_progress' : 'd-closed'}"></span><div class="tr-m"><b>${esc(c.name)}</b><small>${c.sites.length} สถานที่${openCount(c.id) ? ` · ${openCount(c.id)} งานเปิด` : ''}</small></div>${ic('right', 16, 2)}</div>`
    : `<div class="tcard" onclick="openPartner('${c.id}')" role="group" tabindex="0">
      <div class="tc-h"><i class="tc-ic">${ic('building', 20, 1.8)}</i><div class="tc-t"><b>${esc(c.name)}</b><small>${c.sites.map(s => esc(s.name)).join(' · ')}</small></div></div>
      <div class="tc-f"><span class="tag">${CONTRACT_LABEL[c.contract] || '-'}</span><span class="tag">${ic('pin', 13, 2)}${c.sites.length} สถานที่</span>${pjCount(c.id) ? `<span class="tag">${ic('folder', 13, 2)}${pjCount(c.id)} โปรเจกต์</span>` : ''}${openCount(c.id) ? `<span class="pill p-in_progress">${openCount(c.id)} งานเปิด</span>` : ''}</div></div>`).join('')}</div>`;
}
function setPFilter(k) { pfilter = k; renderAll(); }
function togglePSearch() { showSearch = !showSearch; if (!showSearch) pquery = ''; renderAll(); if (showSearch) setTimeout(() => $('pq')?.focus(), 30); }
/* หน้าเดียว สามแท็บ: บริษัทลูกค้า (MA/รายครั้ง) · ลูกค้าโปรเจกต์ · พาร์ทเนอร์ (ผู้นำงานมาให้) — แท็บเห็นเฉพาะผู้ดูแล/หัวหน้าทีม */
let ptab = 'cust';
function setPTab(k) { ptab = k; pfilter = 'all'; renderAll(); }
const ptabs = () => { const all = Object.values(customers).filter(c => !c.lite), pj = all.filter(c => c.contract === 'project').length;
  return `<div class="tbar">${textTabs([['cust', 'บริษัทลูกค้า', all.length - pj], ['proj', 'ลูกค้าโปรเจกต์', pj], ['partner', 'พาร์ทเนอร์', partners.length]], ptab, 'setPTab')}</div>`; };
function renderPartners() { return ptab === 'partner' && canManagePartners(currentUser) ? renderRefs() : renderCustomers(); }
function renderRefs() {
  return pageHead('บริษัทลูกค้าและพาร์ทเนอร์', `${partners.length} พาร์ทเนอร์ที่นำงานมาให้`, ibtn('plus', 'เพิ่มพาร์ทเนอร์', 'openRefForm()')) + ptabs()
  + `<p class="hint" style="margin:0 0 10px">พาร์ทเนอร์ คือผู้ที่นำงานมาให้เรา · บริษัทลูกค้า คือที่ที่เราไปให้บริการ (เช่น งาน MA)</p>`
  + (partners.length ? `<div class="list">${partners.map(p => `<div class="tcard" onclick="openRefForm('${p.id}')" role="group" tabindex="0"><div class="tc-h"><i class="tc-ic">${ic('user', 20, 1.8)}</i><div class="tc-t"><b>${esc(p.name)}</b><small>${esc(p.contact || '-')}</small></div></div>
      <div class="tc-f">${p.phone ? `<span class="tag"><a href="tel:${esc(p.phone)}" onclick="event.stopPropagation()">${esc(p.phone)}</a></span>` : ''}${p.email ? `<span class="tag"><a href="mailto:${esc(p.email)}" onclick="event.stopPropagation()">${esc(p.email)}</a></span>` : ''}${p.note ? `<span class="tag">${esc(p.note)}</span>` : ''}</div></div>`).join('')}</div>` : empty('ยังไม่มีพาร์ทเนอร์ — กด + เพื่อเพิ่ม', 'user'));
}
function openRefForm(id) {
  if (!canManagePartners(currentUser)) return;
  const p = id ? partners.find(x => x.id === id) : null;
  openModal(`<div class="mh"><h3>${p ? 'แก้ไขพาร์ทเนอร์' : 'เพิ่มพาร์ทเนอร์'}</h3>${xbtn()}</div>
    <label class="fl">ชื่อ <em>*</em><input id="rfName" maxlength="100" value="${esc(p?.name || '')}"></label>
    <label class="fl">ผู้ติดต่อ<input id="rfContact" maxlength="100" value="${esc(p?.contact || '')}"></label>
    <div class="two"><label class="fl">เบอร์โทร<input id="rfPhone" type="tel" inputmode="tel" maxlength="20" value="${esc(p?.phone || '')}"></label>
      </div>
    <div class="fl">อีเมล <small class="muted">ช่องละ 1 อีเมล</small>${emlList('rfEmail', p?.email || '')}</div>
    <label class="fl">หมายเหตุ<textarea id="rfNote" rows="2" maxlength="500">${esc(p?.note || '')}</textarea></label>
    <div class="err" id="refErr" role="alert"></div>
    <div class="row end">${p ? `<button class="btn ghost-red" onclick="delRef('${p.id}')">ลบ</button>` : '<button class="btn" onclick="closeModal()">ยกเลิก</button>'}<button class="btn primary" onclick="saveRef('${p?.id || ''}')">บันทึก</button></div>`);
}
async function saveRef(id) {
  const body = { name: $('rfName').value.trim(), contact: $('rfContact').value.trim(), phone: $('rfPhone').value.trim(), email: emlVals('rfEmail').join(', '), note: $('rfNote').value.trim() };
  if (!body.name) { $('refErr').textContent = 'กรุณากรอกชื่อพาร์ทเนอร์'; return; }
  if (!await call(id ? `/partners/${id}` : '/partners', body, 'refErr')) return;
  closeModal(); toast('บันทึกแล้ว'); renderAll();
}
/* ลบแบบกดสองครั้ง: window.confirm ถูกบล็อกในหน้าต่างแอป จึงไม่ใช้ (เหมือน deleteMa) */
function delRef(id) {
  const p = partners.find(x => x.id === id); if (!p) return;
  confirmDo(`ลบ ${p.name}?`, 'รายการนี้จะหายจากรายชื่อ', async () => {
    if (!await call(`/partners/${id}`, { ...p, removed: true }, 'cfErr')) return;
    closeModal(); toast('ลบแล้ว'); renderAll();
  }, () => openRefForm(id));
}
function renderCustomers() {
  const u = currentUser, mgr = canManagePartners(u), proj = mgr && ptab === 'proj';
  const all = Object.values(customers).filter(c => !c.lite && (!mgr || (proj ? c.contract === 'project' : c.contract !== 'project')));
  const kinds = Object.entries(CONTRACT_LABEL).filter(([k]) => !mgr || k !== 'project');
  return pageHead(mgr ? 'บริษัทลูกค้าและพาร์ทเนอร์' : 'บริษัทลูกค้า', proj ? `${all.length} ลูกค้าโปรเจกต์ · ${projects.length} โปรเจกต์` : `ดูแลอยู่ ${allSites().length} สถานที่ จาก ${Object.keys(customers).length} บริษัทลูกค้า`,
    ibtn('search', 'ค้นหา', 'togglePSearch()', showSearch) + (mgr ? ibtn('plus', proj ? 'เพิ่มลูกค้าโปรเจกต์' : 'เพิ่มบริษัทลูกค้า', proj ? "openPartnerForm('', 'project')" : 'openPartnerForm()') : ''))
  + (canManagePartners(u) ? ptabs() : '')
  + (showSearch ? `<div class="searchbox">${ic('search', 18)}<input id="pq" type="search" placeholder="ค้นหาชื่อ สถานที่ หรือที่อยู่…" value="${esc(pquery)}" oninput="pquery=this.value;$('plist').innerHTML=partnerListHtml()" aria-label="ค้นหาบริษัทลูกค้า"></div>` : '')
  + (proj ? `<div class="tbar"><span class="hint" style="margin:0">บริษัทหรือหน่วยงานที่จ้างทำโปรเจกต์ · เพิ่มจากฟอร์มโปรเจกต์ได้ด้วย</span><span class="sp"></span>${densityBtn()}</div>`
    : `<div class="tbar">${textTabs([['all', 'ทั้งหมด', all.length], ...kinds.map(([k, l]) => [k, l.replace(/\s*\(.*\)/, ''), all.filter(c => c.contract === k).length])], pfilter, 'setPFilter')}<span class="sp"></span>${densityBtn()}</div>`)
  + `<div id="plist">${partnerListHtml()}</div>`;
}
/* ตารางงาน MA ประจำเดือน (หัวหน้าทีม/ผู้ดูแล): ตั้งวันที่ของเดือน ผู้รับผิดชอบ แล้ว server สร้างงานให้เองทุกเดือน — เดือนที่ไม่มีวันนั้นใช้วันสุดท้ายของเดือน */
let maSchedules = [], maErr = '', maLoaded = false;
let maCust: string[] = [];   // บริษัทที่ช่างรับผิดชอบงาน MA (server คำนวณ ใช้กติกาเดียวกับสิทธิ์แก้อุปกรณ์)
let maDue = [];   // ตาราง MA ที่ช่างคนนี้ประจำ (ช่างเท่านั้น): เดือนนี้ไปแล้วหรือยัง
let mqDayPick = null, mqFromPick = '09:00', mqToPick = '17:00';   // ค่าที่เลือกในฟอร์ม MA ประจำ — คงไว้ตอนหน้าวาดใหม่ (ไม่งั้นกลับไปเป็นค่าเริ่มต้น)
async function loadMaSchedules() { try { maSchedules = await api('/ma-schedules'); maErr = ''; maLoaded = true; } catch (e) { maSchedules = []; maErr = e.message; } }
function maPane(cid) {
  const list = maSchedules.filter(x => x.customerId === cid), c = customers[cid];
  const row = x => `<div class="card ma-sch ${x.active ? '' : 'off'}">
    <dl class="facts"><dt>ทุกวันที่</dt><dd>${x.dayOfMonth}${x.startTime ? ' · ' + x.startTime + (x.endTime ? '–' + x.endTime : '') + ' น.' : ''}${x.active ? '' : ' · พักอยู่'}</dd>
      <dt>ช่างประจำ</dt><dd>${x.assignee ? esc(nameOf(x.assignee)) : '<span class="prio-urgent">ยังไม่กำหนด</span>'}</dd>
      <dt>สถานที่</dt><dd>${esc(c.sites.find(s => s.id === x.siteId)?.name || 'ทุกสถานที่')}</dd></dl>
    <div class="row"><button class="btn sm" onclick="openMaForm('${cid}', '${x.id}')">${ic('pen', 15, 2)}แก้ไข</button><button class="btn sm" onclick="deleteMa('${x.id}')">${ic('trash', 15, 2)}ลบ</button></div></div>`;
  const quick = `<div class="card"><p class="hint" style="margin:0 0 8px">ตั้งครั้งเดียว ระบบสร้างงานและมอบหมายช่างให้อัตโนมัติทุกเดือน — แก้เมื่อมีการเปลี่ยนแปลงเท่านั้น</p>
    <div class="two"><label class="fl">ทำทุกวันที่<select id="mqDay" onchange="mqDayPick = +this.value">${maDayOpts(mqDayPick)}</select></label><label class="fl">ช่างประจำ<select id="mqWho">${maTechOpts()}</select></label></div>
    <div class="two"><label class="fl">เวลาเริ่มงาน<input id="mqFrom" type="time" value="${mqFromPick}" onchange="mqFromPick = this.value"></label><label class="fl">เวลาเลิกงาน<input id="mqTo" type="time" value="${mqToPick}" onchange="mqToPick = this.value"></label></div>
    <div class="err" id="mqErr" role="alert"></div><button class="btn primary block" onclick="saveMaQuick('${cid}')">ตั้งเวลา MA ประจำ</button></div>`;
  return (maErr ? `<div class="locked">${ic('alert', 18)}<div>${esc(maErr)}</div></div>` : '') + (list.length ? list.map(row).join('') + `<div class="row"><button class="btn sm" onclick="openMaForm('${cid}')">${ic('plus', 15, 2)}เพิ่มตารางอีกชุด (เช่น แยกตามสถานที่)</button></div>` : quick);
}
/* ตารางงาน MA: กรอกแค่ วันที่/สถานที่/ช่าง — ชื่องานตั้งให้เอง (ชื่อบริษัท + สถานที่) แก้ได้ · ตัวเลือกอื่นพับไว้ · ติ๊กสร้างงานเดือนนี้ทันที */
const maAuto = (cid, sid) => { const c = customers[cid], st = c.sites.find(x => x.id === sid); return st ? `${c.name} · ${st.name}` : c.name; };
function maSiteChange(cid) { const n = $('maName'); if (!n.dataset.m) n.value = maAuto(cid, $('maSite').value); }
function openMaForm(cid, id) {
  const c = customers[cid], x = id ? maSchedules.find(m => m.id === id) : null;
  const techs = Object.values(users).filter(t => t.role === 'technician' && !t.removed), oneSite = c.sites.length === 1 ? c.sites[0].id : '';
  const site = x ? x.siteId || '' : oneSite;
  openModal(`<div class="mh"><h3>${x ? 'แก้ไขตารางงาน MA' : 'สร้างงาน MA ประจำเดือน'} <small class="muted">(MA = สัญญาบำรุงรักษา)</small></h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(c.name)}</p>
    <div class="two"><label class="fl">ทำทุกวันที่ <em>*</em><select id="maDay">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${(x?.dayOfMonth || new Date().getDate()) === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
      <label class="fl">เวลาเริ่มงาน<input id="maTime" type="time" value="${x ? x.startTime || '' : '09:00'}"></label>
      <label class="fl">เวลาเลิกงาน<input id="maEnd" type="time" value="${x ? x.endTime || '' : '17:00'}"></label></div>
    <label class="fl">สถานที่<select id="maSite" onchange="maSiteChange('${cid}')"><option value="">ทุกสถานที่</option>${c.sites.map(s => `<option value="${s.id}" ${site === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label class="fl">ช่างผู้รับผิดชอบ<select id="maWho"><option value="">ยังไม่กำหนด (มอบหมายทีหลังได้)</option>${techs.map(t => `<option value="${t.id}" ${x?.assignee === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
    <label class="fl">ชื่องาน (ตั้งให้อัตโนมัติ แก้ได้)<input id="maName" maxlength="120" value="${esc(x?.name || maAuto(cid, site))}" oninput="this.dataset.m=1"></label>
    <details class="fl" ${x ? 'open' : ''}><summary>ตัวเลือกเพิ่มเติม</summary>
      <label class="fl">รายละเอียด (ช่างเห็น)<textarea id="maDesc" rows="2" maxlength="1000">${esc(x?.description || '')}</textarea></label>
      <label class="fl">ความสำคัญ<select id="maPri">${Object.entries(PRIORITY_LABEL).map(([k, l]) => `<option value="${k}" ${(x?.priority || 'medium') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="fl" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="maOn" style="width:20px;height:20px;min-height:0" ${x?.active !== false ? 'checked' : ''}>เปิดใช้งาน (ปิด = พัก ไม่สร้างงานใหม่)</label>
    </details>
    ${x ? '' : '<label class="fl" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="maNow" style="width:20px;height:20px;min-height:0" checked>สร้างงานของเดือนนี้ทันที (ถ้าถึงวันที่กำหนดแล้ว)</label>'}
    <div class="err" id="maErrBox" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveMa('${cid}', ${x ? `'${x.id}'` : 'null'})">${x ? 'บันทึก' : 'สร้าง'}</button></div>`);
}
async function saveMa(cid, id) {
  const body = { customerId: cid, name: $('maName').value.trim() || maAuto(cid, $('maSite').value), description: $('maDesc').value.trim(), dayOfMonth: +$('maDay').value, startTime: $('maTime').value, endTime: $('maEnd').value, siteId: $('maSite').value, assignee: $('maWho').value, priority: $('maPri').value, active: $('maOn').checked };
  try { await api(id ? `/ma-schedules/${id}` : '/ma-schedules', body); } catch (e) { $('maErrBox').textContent = e.message; return; }
  const now = !id && $('maNow')?.checked;
  await loadMaSchedules(); closeModal(); toast(body.assignee ? 'บันทึกตารางงาน MA แล้ว' : 'บันทึกแล้ว — ยังไม่ได้เลือกช่างประจำ ระบบจะเตือนหัวหน้าทีมก่อนถึงวันที่กำหนด', body.assignee ? 2400 : 6000); renderSheet();
  if (now) await runMaNow();
}
/* ลบแบบกดสองครั้ง: window.confirm ถูกบล็อกในหน้าต่างแอป จึงไม่ใช้ · งานที่สร้างไปแล้วยังอยู่ */
function deleteMa(id) {
  confirmDo('ลบตารางงาน MA นี้?', 'ระบบจะไม่สร้างงาน MA รอบถัดไปจากตารางนี้ (งานที่สร้างแล้วยังอยู่)', async () => {
    try { await api(`/ma-schedules/${id}`, { delete: true }); } catch (e) { return toast(e.message); }
    await loadMaSchedules(); closeModal(); toast('ลบตารางงาน MA แล้ว'); renderSheet();
  }, () => renderSheet());
}
async function saveMaQuick(cid) {
  try { await api('/ma-schedules', { customerId: cid, name: customers[cid].name, description: '', startTime: $('mqFrom').value, endTime: $('mqTo').value, siteId: '', priority: 'medium', active: true, dayOfMonth: +$('mqDay').value, assignee: $('mqWho').value }); }
  catch (e) { $('mqErr').textContent = e.message; return; }
  mqDayPick = null; mqFromPick = '09:00'; mqToPick = '17:00';
  await loadMaSchedules(); renderSheet(); toast('ตั้งเวลา MA ประจำแล้ว — ระบบสร้างงานให้ทุกเดือน');
  await runMaNow();
}
async function runMaNow() { try { const d = await api('/ma-schedules/run', {}); await loadState(); await loadMaSchedules(); toast(d.created ? `สร้างงาน MA ${d.created} งานแล้ว` : 'ไม่มีงานที่ถึงกำหนดและยังไม่ได้สร้าง'); renderAll(); } catch (e) { toast(e.message); } }

/* ---------- อินเวนเทอรี่อุปกรณ์ของบริษัทลูกค้า: มีอะไรบ้าง กี่เครื่อง ใครใช้ ----------
   shortcut: ส่งทุกรายการมากับ /api/state (ทีมงานเห็นทุกบริษัท) — แยกโหลดต่อบริษัทเมื่ออุปกรณ์รวมหลายพันรายการ */
const ASSET_TYPES = [['computer', 'คอมพิวเตอร์ตั้งโต๊ะ'], ['laptop', 'โน้ตบุ๊ก'], ['printer', 'เครื่องพิมพ์'], ['network', 'อุปกรณ์เครือข่าย'], ['server', 'เซิร์ฟเวอร์'], ['cctv', 'กล้องวงจรปิด'], ['other', 'อื่น ๆ']];
const ASSET_STATUS = { active: 'ใช้งานอยู่', repair: 'ซ่อม', retired: 'เลิกใช้' };
const ASSET_ICON = { computer: 'pc', laptop: 'laptop', printer: 'print', network: 'router', server: 'server', cctv: 'cctv', other: 'box' };
const devChip = (name: string) => `<i class="dev-ic" aria-hidden="true">${ic(name, 20, 1.8)}</i>`;   // ป้ายไอคอนมุมมน หน้าแถวอุปกรณ์/บริษัท
let invType = 'all';
function setInvType(k) { invType = k; invRefresh(); }
/* อุปกรณ์ลูกค้า: หัวหน้าทีม/ผู้ดูแลเห็นทุกบริษัท · ช่างเห็นเฉพาะบริษัทที่ตัวเองรับผิดชอบงาน MA (server ส่งมาให้เท่านั้น) — เลือกบริษัท → รายการอุปกรณ์ (สแกน QR เพิ่ม/อัปเดตได้) */
let devCid = null;
/* รายชื่อบริษัทในหน้า อุปกรณ์ลูกค้า: บริษัทที่กำลังทำงานอยู่ หรือมีนัด (MA/แจ้งเหตุ) วันนี้ขึ้นก่อน ที่เหลือเรียงตามชื่อ */
function devFocus(u): Record<string, string> {
  const today = new Date().toLocaleDateString('sv'), f: Record<string, string> = {};
  for (const t of visibleTickets(u)) {
    if (!isOpen(t)) continue;
    const mine = isManager(u) || techsOf(t).includes(u.id) || t.assignee === u.id;
    if (!mine) continue;
    if (t.status === 'in_progress') f[t.customer] = 'กำลังทำงานอยู่';
    else if (t.plan?.date === today && !f[t.customer]) f[t.customer] = isMAJob(t) ? 'นัด MA วันนี้' : 'นัดวันนี้';
  }
  return f;
}
const devCompanies = u => { const f = devFocus(u), rk = c => f[c.id] === 'กำลังทำงานอยู่' ? 0 : f[c.id] ? 1 : 2;
  return Object.values(customers).filter(c => canSeeCompany(u, c.id)).sort((a, b) => rk(a) - rk(b) || a.name.localeCompare(b.name, 'th')); };
function openDevices() {
  const u = currentUser; if (!isStaff(u)) return;
  devCid = null; assetSitePre = '';
  const list = devCompanies(u), focus = devFocus(u);
  openModal(`<div class="mh"><h3>อุปกรณ์ลูกค้า</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${isManager(u) ? 'ทุกบริษัท' : 'เฉพาะบริษัทที่คุณรับผิดชอบงาน MA'} · เลือกบริษัทเพื่อดูอุปกรณ์ที่สแกนเข้าระบบ</p>
    ${list.length ? `<div class="card cols2">${list.map(c => { const n = assets.filter(a => a.customer === c.id).length; return `<button class="trow" onclick="openDevicesOf('${c.id}')">${devChip('building')}<div class="tr-m"><b>${esc(c.name)}</b><small>${focus[c.id] ? `<span class="dv-now">${focus[c.id]}</span> · ` : ''}${n ? n + ' เครื่อง' : 'ยังไม่มีอุปกรณ์'}${c.contract === 'ma' ? ' · MA' : ''}</small></div>${ic('right', 16, 2)}</button>`; }).join('')}</div>` : empty('ยังไม่มีบริษัท MA ที่คุณรับผิดชอบ', 'building')}`);
}
function openDevicesOf(cid) {
  const c = customers[cid]; if (!c || !canSeeCompany(currentUser, cid)) return;
  if (devCid !== cid) invAll = false;
  devCid = cid;
  openModal(`<div class="mh"><button class="ibtn" onclick="openDevices()" aria-label="กลับไปรายชื่อบริษัท">${ic('back', 18, 2)}</button><h3>${esc(c.name)}</h3>${xbtn()}</div>${invList(cid, true)}`);
}
// คำแนะนำจากสเปคที่เครื่องส่งมา: อายุ 6 ปีขึ้นไปควรเปลี่ยน · Windows 10 / RAM ต่ำกว่า 8 GB / ฮาร์ดดิสก์ HDD ควรอัปเกรด
function advice(x) {
  if (!x.specs) return ['ยังไม่มีข้อมูลสเปค', ''];
  const s = x.specs, age = s.year ? new Date().getFullYear() - s.year : 0;
  if (age >= 6) return [`ควรเปลี่ยนเครื่อง · อายุ ${age} ปี`, 'p-pending'];
  if (s.score != null && s.score < 60) return [`ควรตรวจเช็ก · คะแนนสุขภาพ ${s.score}`, 'p-pending'];
  if ((s.os || '').includes('Windows 10') || s.ramGB < 8 || s.diskType === 'HDD') return ['ควรอัปเกรด', 'p-pending'];
  return ['ใช้งานได้ดี', 'p-in_progress'];
}
// การ์ดสเปคละเอียดของเครื่อง (ข้อมูลจากตัวเก็บสเปค) — แสดงในฟอร์มอุปกรณ์ ทีมงานอ่านอย่างเดียว
/* พื้นที่ไดรฟ์: "C: เหลือ 120 GB จาก 476 GB (ใช้ไป 75%)" · ใช้ไป 90% ขึ้นไป = สีแดง ใกล้เต็ม */
const driveFree = s => { const ds = s.drives?.length ? s.drives : s.diskFreeGB != null && s.diskGB ? [{ d: 'C:', sizeGB: s.diskGB, freeGB: s.diskFreeGB }] : [];
  return ds.filter(d => d.sizeGB > 0).map(d => { const used = Math.round((1 - d.freeGB / d.sizeGB) * 100); return `<span${used >= 90 ? ' class="drv-full"' : ''}>${esc(d.d || '')} เหลือ ${num(d.freeGB)} GB จาก ${num(d.sizeGB)} GB (ใช้ไป ${used}%)${used >= 90 ? ' · ใกล้เต็ม' : ''}</span>`; }).join('<br>'); };
function specsCard(x) {
  const s = x?.specs; if (!s) return '';
  const row = (l, v) => v ? `<dt>${l}</dt><dd>${v}</dd>` : '';
  const disks = (s.disks || []).map(d => esc(`${d.name} · ${d.type || '-'} · ${d.sizeGB} GB`)).join('<br>');
  return `<div class="card"><b>สเปคเครื่อง</b><dl class="facts" style="margin-top:8px">${row('รุ่น', esc(s.model))}${row('ชื่อเครื่อง', esc(s.hostname))}${row('Serial', esc(s.serial))}${row('คะแนนสุขภาพ', s.score != null ? `${s.score}/100${s.verdict ? ' · ' + esc(s.verdict) : ''}` : '')}${row('CPU', esc(s.cpu))}${row('GPU', esc(s.gpu))}${row('RAM', esc(s.ram || (s.ramGB ? s.ramGB + ' GB' : '')))}${row('ดิสก์', disks)}${row('พื้นที่ไดรฟ์', driveFree(s))}${row('ระบบปฏิบัติการ', esc(s.os ? `${s.os} ${s.osBuild || ''}` : ''))}${row('ผู้ใช้ Windows', esc(s.user))}${row('ไลเซนส์ Windows', esc(s.license))}${row('ไลเซนส์หมดอายุ', esc(s.licenseEnd))}${row('Office', esc(s.office))}${row('BIOS', esc(s.bios))}${row('MAC', esc(s.mac))}${row('IP', esc(s.ip))}${row('เปิดเครื่องล่าสุด', esc(s.lastBoot))}${row('ปีที่ผลิต', esc(s.year))}</dl>${x.specsAt ? `<p class="hint" style="margin:6px 0 0">ข้อมูล ${fmtS(new Date(x.specsAt))}</p>` : ''}</div>`;
}
/* ความรุนแรงของปัญหา (มาก = แย่กว่า) เพื่อเลือก 3 เครื่องที่ต้องดูแลก่อน: ซ่อม > ควรเปลี่ยน (อายุมาก) > คะแนนสุขภาพต่ำ > ควรอัปเกรด · 0 = ไม่มีปัญหา/ไม่มีสเปค */
function devSeverity(x) {
  const [msg] = advice(x), age = x.specs?.year ? new Date().getFullYear() - x.specs.year : 0;
  if (x.status === 'repair') return 1000;
  if (!x.specs) return 0;
  if (msg.startsWith('ควรเปลี่ยน')) return 500 + age;
  if (msg.startsWith('ควรตรวจเช็ก')) return 300 + (100 - (x.specs.score ?? 100));
  if (msg === 'ควรอัปเกรด') return 100;
  return 0;
}
/* รายงานอุปกรณ์ของบริษัท (PDF): เลือกได้ว่าจะพิมพ์เครื่องไหน (ตามสถานะ/คำแนะนำ หรือติ๊กทีละเครื่อง) · สรุปเป็นป้ายตัวเลข + การ์ดต่อเครื่องจัดกลุ่มตามความเร่งด่วน */
const DEV_CLS = [['repair', 'ซ่อม', 'dc-repair'], ['replace', 'ควรเปลี่ยน', 'dc-replace'], ['check', 'ควรตรวจเช็ก', 'dc-check'], ['upgrade', 'ควรอัปเกรด', 'dc-upgrade'], ['ok', 'ใช้งานได้ดี', 'dc-ok'], ['nospec', 'ยังไม่มีสเปค', 'dc-nospec'], ['retired', 'เลิกใช้', 'dc-retired']];
const DEV_PROB = ['repair', 'replace', 'check', 'upgrade'];
function devClass(x) {
  if (x.status === 'repair') return 'repair';
  if (x.status === 'retired') return 'retired';
  const [m] = advice(x);
  return !x.specs ? 'nospec' : m.startsWith('ควรเปลี่ยน') ? 'replace' : m.startsWith('ควรตรวจเช็ก') ? 'check' : m === 'ควรอัปเกรด' ? 'upgrade' : 'ok';
}
const devOrder = x => DEV_CLS.findIndex(c => c[0] === devClass(x));
const devCls = x => DEV_CLS.find(c => c[0] === devClass(x));
let arSel: Set<string> = new Set(), arCid = '';
function openAssetReport(cid) {
  const c = customers[cid]; if (!c || !canSeeCompany(currentUser, cid)) return;
  arCid = cid;
  const mine = assets.filter(x => x.customer === cid).sort((a, b) => devOrder(a) - devOrder(b) || a.name.localeCompare(b.name));
  const cnt = k => mine.filter(x => devClass(x) === k).length, nProb = mine.filter(x => DEV_PROB.includes(devClass(x))).length;
  arSel = new Set(mine.filter(x => !nProb || DEV_PROB.includes(devClass(x))).map(x => x.id));
  openModal(`<div class="mh"><h3>รายงานอุปกรณ์ · ${esc(c.name)}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">เลือกกลุ่มที่ต้องการพิมพ์ หรือติ๊กทีละเครื่องด้านล่าง</p>
    <div class="ar-chips"><button class="ar-chip" onclick="arPick('all')">ทั้งหมด <b>${mine.length}</b></button>${nProb ? `<button class="ar-chip" onclick="arPick('prob')">ที่มีปัญหา <b>${nProb}</b></button>` : ''}
      ${DEV_CLS.filter(([k]) => cnt(k)).map(([k, l, cl]) => `<button class="ar-chip ${cl}" onclick="arPick('${k}')">${l} <b>${cnt(k)}</b></button>`).join('')}</div>
    <div class="ar-list">${mine.map(x => { const cl = devCls(x); return `<label class="ar-pick"><input type="checkbox" value="${x.id}" ${arSel.has(x.id) ? 'checked' : ''} onchange="arToggle(this)"><span class="ar-dot ${cl[2]}"></span><span class="ar-n"><b>${esc(x.name)}</b><small>${esc(x.usedBy || '-')}</small></span><span class="ar-tag ${cl[2]}">${cl[1]}</span></label>`; }).join('')}</div>
    <div class="row end"><span class="hint" id="arCount" style="margin:0 auto 0 0"></span><button class="btn" onclick="arGo(false)">ดูตัวอย่าง</button><button class="btn primary" onclick="arGo(true)">${ic('download', 16, 2)}สร้าง PDF</button></div>`);
  arCount();
}
function arCount() { const el = $('arCount'); if (el) el.textContent = `เลือก ${arSel.size} เครื่อง`; }
function arToggle(el) { el.checked ? arSel.add(el.value) : arSel.delete(el.value); arCount(); }
function arPick(k) {
  const list = assets.filter(x => x.customer === arCid);
  arSel = new Set(list.filter(x => k === 'all' || (k === 'prob' ? DEV_PROB.includes(devClass(x)) : devClass(x) === k)).map(x => x.id));
  ($('modalCard') as any).querySelectorAll('.ar-pick input').forEach(i => { i.checked = arSel.has(i.value); });
  arCount();
}
function arGo(pdf) {
  if (!arSel.size) return toast('เลือกอย่างน้อย 1 เครื่อง');
  if (pdf) return downloadAssetPdf();
  closeModal();
  openDoc(`รายงานอุปกรณ์ ${customers[arCid].name}`, assetReportHtml(arCid, [...arSel]), `<button class="btn sm" onclick="downloadAssetPdf()">${ic('download', 16, 2)}ดาวน์โหลด PDF</button>`);
}
function assetReportHtml(cid, ids) {
  const c = customers[cid], all = assets.filter(x => x.customer === cid);
  const pick = (ids ? all.filter(x => ids.includes(x.id)) : all).sort((a, b) => devOrder(a) - devOrder(b) || a.name.localeCompare(b.name));
  const siteName = x => c.sites.find(s => s.id === x.site)?.name || '', typeName = x => ASSET_TYPES.find(t => t[0] === x.type)?.[1] || '';
  const today = new Date().toLocaleDateString('sv'), year = new Date().getFullYear(), docNo = `AR-${cid}-${today.replace(/-/g, '')}`;
  const nAll = k => all.filter(x => devClass(x) === k).length, nPick = k => pick.filter(x => devClass(x) === k).length;
  const spec = x => {
    const s = x.specs; if (!s) return '<span class="ar2-mute">ไม่มีข้อมูลสเปค</span>';
    const j = (arr) => arr.filter(Boolean).map(esc).join(' · ');
    return [esc(s.cpu || ''), j([s.ramGB ? `RAM ${s.ramGB} GB` : s.ram, s.diskType ? `${s.diskType}${s.diskGB ? ' ' + s.diskGB + ' GB' : ''}` : '', s.os]), j([s.year ? `ปี ${s.year} (อายุ ${year - s.year} ปี)` : '', s.score != null ? `คะแนน ${s.score}/100` : ''])].filter(Boolean).join('<br>');
  };
  const rows = pick.map((x, i) => {
    const k = devClass(x), cl = devCls(x), [msg] = advice(x);
    const rec = k === 'repair' ? 'อยู่ระหว่างซ่อม' : DEV_PROB.includes(k) ? msg : k === 'ok' ? 'ใช้งานได้ดี' : k === 'retired' ? 'เลิกใช้งาน' : 'รอข้อมูลสเปค';
    return `<div class="ar2-r keep"><span class="c">${i + 1}</span>
      <span><b>${esc(x.name)}</b><br><span class="ar2-mute">${esc(typeName(x))}</span></span>
      <span>${esc(x.usedBy || '-')}<br><span class="ar2-mute">${esc(siteName(x) || '-')}</span></span>
      <span class="ar2-sn">${esc(x.serial || '-')}</span>
      <span>${spec(x)}</span>
      <span><b class="ar2-st ${DEV_PROB.slice(0, 2).includes(k) ? 'hot' : ''}">${cl[1]}</b><br><span class="ar2-mute">${esc(rec === cl[1] ? '' : rec)}</span>${x.note ? `<br><span class="ar2-mute">หมายเหตุ: ${esc(x.note)}</span>` : ''}</span></div>`;
  }).join('');
  const sumRows = DEV_CLS.filter(([k]) => nAll(k)).map(([k, l]) => `<tr><td>${l}</td><td class="n">${nAll(k)}</td><td class="n">${nPick(k) || '-'}</td></tr>`).join('');
  const names = k => pick.filter(x => devClass(x) === k).map(x => `${esc(x.name)}${x.usedBy ? ` (${esc(x.usedBy)})` : ''}`).join(', ');
  const recs = [['repair', 'อยู่ระหว่างซ่อม — ติดตามความคืบหน้าและกำหนดส่งมอบ'], ['replace', 'ควรเปลี่ยนเครื่อง — เสนอจัดซื้อทดแทนตามอายุและสภาพการใช้งาน'], ['check', 'ควรตรวจเช็ก — นัดตรวจสภาพฮาร์ดแวร์และสุขภาพระบบ'], ['upgrade', 'ควรอัปเกรด — เพิ่ม RAM / เปลี่ยนเป็น SSD / อัปเดตระบบปฏิบัติการ']]
    .filter(([k]) => nPick(k)).map(([k, t]) => `<li><b>${t.split(' — ')[0]} ${nPick(k)} เครื่อง</b> — ${t.split(' — ')[1]}<br><span class="ar2-mute">${names(k)}</span></li>`).join('');
  const scope = pick.length < all.length ? `รายงานฉบับนี้แสดงเฉพาะอุปกรณ์ที่เลือก ${pick.length} จากทั้งหมด ${all.length} รายการ` : `รายงานฉบับนี้ครอบคลุมอุปกรณ์ทั้งหมด ${all.length} รายการ`;
  return paperHead('รายงานสรุปอุปกรณ์ไอที', 'IT Asset Summary Report', `<span class="p-no">เลขที่เอกสาร ${esc(docNo)}</span>`)
    + `<table class="ar2-info"><tr><th>บริษัท</th><td>${esc(c.name)}</td><th>วันที่จัดทำ</th><td>${esc(thDate(today))}</td></tr>
      <tr><th>ผู้ติดต่อ</th><td>${esc(c.contact || '-')}</td><th>ผู้จัดทำ</th><td>${esc(currentUser.name)}</td></tr></table>
    <h2 class="ar2-h keep">1. สรุปภาพรวม</h2>
    <table class="ar2-sum keep"><thead><tr><th>สถานะ</th><th class="n">ทั้งหมดของบริษัท</th><th class="n">ในรายงานนี้</th></tr></thead><tbody>${sumRows}
      <tr class="tot"><td>รวม</td><td class="n">${all.length}</td><td class="n">${pick.length}</td></tr></tbody></table>
    <p class="ar2-scope">${scope}</p>
    ${recs ? `<h2 class="ar2-h keep">2. ข้อเสนอแนะ</h2><ol class="ar2-rec">${recs}</ol>` : ''}
    <h2 class="ar2-h keep">${recs ? '3' : '2'}. รายการอุปกรณ์</h2>
    <div class="ar2-t"><div class="ar2-r ar2-th keep"><span class="c">ที่</span><span>อุปกรณ์</span><span>ผู้ใช้งาน / สถานที่</span><span>Serial No.</span><span>สเปค</span><span>สถานะ / ข้อสังเกต</span></div>${rows}</div>
    <div class="ar2-sign keep"><div><i></i><b>ผู้จัดทำ</b><small>${esc(currentUser.name)}</small><small>วันที่ ${esc(thDate(today))}</small></div><div><i></i><b>ผู้ตรวจสอบ / อนุมัติ</b><small>(................................................)</small><small>วันที่ ........ / ........ / ........</small></div></div>
    <div class="p-foot keep">Guru IT Solution Co., Ltd. · เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · ข้อมูล ณ ${esc(thDate(today))}</div>`;
}
async function downloadAssetPdf() {
  const c = customers[arCid]; if (!c) return;
  toast('กำลังสร้าง PDF…');
  try { saveBlob(pdfBlob(await htmlToPdf(assetReportHtml(arCid, [...arSel]))), `รายงานอุปกรณ์-${c.name}-${new Date().toLocaleDateString('sv')}.pdf`); }
  catch (e) { toast(e.message || 'สร้าง PDF ไม่สำเร็จ'); }
}
let invAll = false;   // false = สรุป (3 เครื่องที่ต้องดูแล) · true = รายการทั้งหมด
function setInvAll(v) { invAll = v; invRefresh(); }
function invRefresh() { if (sheetStack.length) renderSheet(); else if (devCid) openDevicesOf(devCid); else openInventory(); }
function invList(cid, edit) {
  const mine = assets.filter(x => x.customer === cid), sites = customers[cid]?.sites || [];
  const by = Object.fromEntries(ASSET_TYPES.map(([k]) => [k, mine.filter(x => x.type === k)])), shown = invType === 'all' ? mine : by[invType] || [];
  const tabs = [['all', 'ทั้งหมด', mine.length], ...ASSET_TYPES.filter(([k]) => by[k].length).map(([k, l]) => [k, l, by[k].length])];
  const typeName = x => ASSET_TYPES.find(t => t[0] === x.type)?.[1] || '';
  // แถวกะทัดรัด: ชื่อ + (ประเภท · ผู้ใช้) · ปัญหาขึ้นบรรทัดสีแดงใต้ชื่อ · รายละเอียดสเปคเปิดดูได้ในฟอร์ม
  const row = (x, why = false) => `<${edit ? `button class="trow dev-row" onclick="openAssetForm('${cid}', '${x.id}')"` : 'div class="trow dev-row"'}>${devChip(ASSET_ICON[x.type] || 'box')}<div class="tr-m"><b>${esc(x.name)}</b><small>${typeName(x)}${x.usedBy ? ' · ' + esc(x.usedBy) : ''}${sites.length > 1 && x.site ? ' · ' + esc(sites.find(s => s.id === x.site)?.name || '') : ''}</small>${why ? `<small class="dev-why">${x.status === 'repair' ? 'อยู่ระหว่างซ่อม' : esc(advice(x)[0])}</small>` : ''}</div>${x.status !== 'active' && !why ? `<span class="pill p-pending">${ASSET_STATUS[x.status]}</span>` : ''}${edit && !why && x.specs ? `<span class="pill ${advice(x)[1]}">${esc(advice(x)[0].split(' · ')[0])}</span>` : ''}${edit ? ic('right', 16, 2) : ''}</${edit ? 'button' : 'div'}>`;
  const repBtn = mine.length ? `<button class="btn sm" onclick="openAssetReport('${cid}')">${ic('doc', 15, 2)}รายงาน PDF</button>` : '';
  const actions = edit ? `<div class="row dev-act"><button class="btn sm" onclick="openScan('${cid}')">${ic('camera', 15, 2)}สแกนคิวอาร์</button><button class="btn sm" onclick="openAssetForm('${cid}')">${ic('plus', 15, 2)}เพิ่มอุปกรณ์</button>${repBtn}</div>` : repBtn ? `<div class="row dev-act">${repBtn}</div>` : '';
  const summary = `<p class="hint" style="margin:0 0 8px">${mine.length ? ASSET_TYPES.filter(([k]) => by[k].length).map(([k, l]) => `${l} ${by[k].length}`).join(' · ') + ` — รวม ${mine.length} รายการ` : 'ยังไม่มีข้อมูลอุปกรณ์'}</p>`;
  if (!mine.length) return actions + summary;
  if (invAll) return actions + summary + `<div class="tbar tk-tabs">${textTabs(tabs, invType, 'setInvType')}</div><div class="card dev-card">${shown.map(x => row(x)).join('') || '<p class="hint">ไม่มีรายการในหมวดนี้</p>'}</div><button class="btn sm" onclick="setInvAll(false)">${ic('back', 15, 2)}กลับไปสรุป</button>`;
  const bad = mine.map(x => ({ x, sev: devSeverity(x) })).filter(o => o.sev > 0).sort((p, q) => q.sev - p.sev), top = bad.slice(0, 3);
  return actions + summary + `<h4 class="sec-h" style="margin-top:6px">ต้องดูแลก่อน${bad.length ? ` <small class="muted">· ${top.length} จาก ${bad.length} เครื่องที่มีปัญหา</small>` : ''}</h4>`
    + (top.length ? `<div class="card dev-card">${top.map(o => row(o.x, true)).join('')}</div>` : '<div class="card"><p class="hint" style="margin:0;text-align:center">ไม่มีเครื่องที่มีปัญหา ✓</p></div>')
    + `<button class="btn block" onclick="setInvAll(true)">ดูอุปกรณ์ทั้งหมด (${mine.length})${ic('right', 15, 2)}</button>`;
}
/* สแกน QR จากโปรแกรมบนเครื่องลูกค้า — 2 แบบ: (1) asset-collector/collect.ps1: {key, specs} บันทึกลงอุปกรณ์ที่มีคีย์ (2) โปรแกรมบันทึกสเปค (pcinfo): {v:1, kind, specs} ไม่มีคีย์
   = ลงทะเบียนเครื่องใหม่ในบริษัทที่เปิดรายการอยู่ (cid) หรืออัปเดตเครื่องเดิมถ้า Serial ตรงกัน */
/* ข้อความบอกสาเหตุเมื่อเปิดกล้องไม่ได้ (เดิมขึ้นข้อความเดียวทุกกรณี จึงไม่รู้ว่าติดที่ไหน) */
const camErr = (e, secure = window.isSecureContext) => !secure ? 'เปิดกล้องไม่ได้ — ต้องเปิดเว็บผ่าน https (หรือ localhost)'
  : e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'กล้องถูกบล็อก — กดไอคอนกล้อง/กุญแจที่แถบที่อยู่เว็บ เลือก "อนุญาต" แล้วเปิดหน้าต่างนี้ใหม่ (หรือถ้า Windows ปิดกล้องไว้ ให้เปิดที่ การตั้งค่า > ความเป็นส่วนตัว > กล้อง)'
  : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'ไม่พบกล้องในเครื่องนี้ — เปิดเว็บบนมือถือ หรือกด "เลือกรูปคิวอาร์" ด้านล่างเพื่อใช้รูป/ภาพหน้าจอแทน'
  : e?.name === 'NotReadableError' || e?.name === 'AbortError' ? 'กล้องถูกใช้งานอยู่ (เช่น Teams / Zoom / แท็บอื่น) — ปิดโปรแกรมนั้นแล้วเปิดหน้าต่างนี้ใหม่'
  : `เปิดกล้องไม่ได้ (${e?.name || e?.message || 'error'}) — ลอง "เลือกรูปคิวอาร์" ด้านล่างแทน`;
let scanTake: ((data: string) => Promise<boolean>) | null = null;
async function openScan(cid) {
  const back = devCid;
  if (!isStaff(currentUser)) return;
  // รับข้อมูลจากคิวอาร์: true = เป็นคิวอาร์ของระบบและจัดการแล้ว · false = คิวอาร์อื่น (ข้าม)
  scanTake = async data => {
    let p = null; try { p = JSON.parse(data); } catch { return false; }   // QR อื่นที่ไม่ใช่ของระบบ
    const fromTool = !p?.key && p?.v === 1 && p.specs && typeof p.specs === 'object';
    if (!fromTool && !(p?.key && p.specs)) return false;
    if (fromTool) { registerScan(cid, cleanScan(p)); return true; }
    try { await api('/assets/collect', p); await loadState(); closeModal(); toast('บันทึกสเปคแล้ว'); renderAll(); if (back) openDevicesOf(back); } catch (e) { toast(e.message); }
    return true;
  };
  openModal(`<div class="mh"><h3>สแกนคิวอาร์เครื่องลูกค้า</h3>${xbtn()}</div><video id="qrv" playsinline muted style="width:100%;border-radius:12px;background:#000"></video><p class="hint" id="qrMsg" role="status">กำลังเปิดกล้อง…</p>
    <label class="btn block" style="margin-top:6px">${ic('camera', 16, 2)}เลือกรูปคิวอาร์ / ถ่ายรูป<input type="file" accept="image/*" hidden onchange="scanFromImage(this)"></label>`);
  const failCam = e => { $('qrv') && (($('qrv') as HTMLElement).hidden = true); if ($('qrMsg')) $('qrMsg').textContent = camErr(e); };
  try { await loadScript('vendor/jsQR.js'); }
  catch { if ($('qrv')) ($('qrv') as HTMLElement).hidden = true; if ($('qrMsg')) $('qrMsg').textContent = 'โหลดตัวอ่านคิวอาร์ไม่ได้ — ตรวจอินเทอร์เน็ต หรือเว็บ cdnjs.cloudflare.com ถูกบล็อกอยู่'; return; }
  let stream: MediaStream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) return failCam(new Error('unsupported'));
    // กล้องหลังก่อน ถ้าไม่มี (เช่น คอมพิวเตอร์ตั้งโต๊ะ) ใช้กล้องใดก็ได้
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .catch(e => (e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? Promise.reject(e) : navigator.mediaDevices.getUserMedia({ video: true })));
  } catch (e) { return failCam(e); }
  try {
    const v = $('qrv') as HTMLVideoElement, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    if (!v) { stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = stream; await v.play(); $('qrMsg').textContent = 'เล็งกล้องที่คิวอาร์บนหน้าจอเครื่องลูกค้า';
    let busy = false;
    const stop = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); };
    const timer = setInterval(async () => {
      if (!$('modal').classList.contains('open')) return stop();   // ปิดหน้าต่างแล้ว → ปิดกล้อง
      if (!v.videoWidth || busy) return;
      c.width = v.videoWidth; c.height = v.videoHeight; g.drawImage(v, 0, 0);
      const code = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (!code) return;
      busy = true;
      if (await scanTake?.(code.data)) stop(); else busy = false;
    }, 250);
  } catch (e) { stream.getTracks().forEach(t => t.stop()); failCam(e); }
}
/* อ่านคิวอาร์จากรูป (ถ่ายด้วยกล้องเครื่อง หรือภาพหน้าจอ) — ใช้เมื่อเปิดกล้องสดไม่ได้ */
async function scanFromImage(input: HTMLInputElement) {
  const f = input.files?.[0]; input.value = ''; if (!f || !scanTake) return;
  const msg = (t: string) => { if ($('qrMsg')) $('qrMsg').textContent = t; };
  msg('กำลังอ่านรูป…');
  try {
    await loadScript('vendor/jsQR.js');
    const bmp = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    const code = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!code) return msg('ไม่พบคิวอาร์ในรูปนี้ — ถ่ายให้เห็นคิวอาร์ชัดเจนทั้งอัน แล้วลองใหม่');
    if (!(await scanTake(code.data))) msg('คิวอาร์นี้ไม่ใช่ของโปรแกรมบันทึกสเปค Guru');
  } catch { msg('อ่านรูปนี้ไม่ได้ — ลองรูปอื่น'); }
}
/* เมนบอร์ดบางรุ่นไม่ได้ใส่ข้อมูลใน BIOS จึงได้ค่าเช่น "To Be Filled By O.E.M." เหมือนกันทุกเครื่อง — ถ้าเก็บไว้ ชื่อรุ่นจะขึ้นเป็นข้อความนี้
   และ Serial ซ้ำกันจะทำให้เครื่องใหม่ถูกนับเป็นเครื่องเดิม (อัปเดตทับ ไม่เพิ่มเครื่องใหม่) → ตัดค่าที่ไม่ใช่ข้อมูลจริงทิ้ง */
const JUNK_SPEC = /^(to be filled by o\.?e\.?m\.?|default string|system (product name|serial number|manufacturer|version)|not (specified|available|applicable)|n\/a|none|unknown|o\.?e\.?m\.?|oem|type1(productconfigid|serial)|0+|123456789\d*|x+|-+)$/i;
const goodSpec = (v: any) => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t && !JUNK_SPEC.test(t) ? t : ''; };
const cleanModel = (v: any) => String(v ?? '').split(/\s+/).filter(w => w).join(' ').replace(/(to be filled by o\.?e\.?m\.?\s*)+/gi, '').replace(/\b(default string|system product name)\b/gi, '').replace(/\s+/g, ' ').trim();
function cleanScan(p) {
  const s = { ...p.specs };
  s.serial = goodSpec(s.serial) || goodSpec(s.board?.serial) || '';
  s.model = goodSpec(cleanModel(s.model)) || goodSpec(s.board?.product ? `${goodSpec(s.board.vendor)} ${goodSpec(s.board.product)}`.trim() : '') || goodSpec(s.hostname) || '';
  return { ...p, specs: s };
}
async function registerScan(cid, p) {
  const back = devCid;
  const sn = String(p.specs.serial || '').trim().toLowerCase(), mac = String(p.specs.mac || '').trim().toLowerCase(), host = String(p.specs.hostname || '').trim().toLowerCase();
  // เครื่องที่ไม่มี Serial จริง (BIOS ว่าง) → จับคู่ด้วย MAC แล้วค่อยชื่อเครื่องในบริษัทเดียวกัน กันสแกนเครื่องเดิมซ้ำแล้วเพิ่มเป็นเครื่องใหม่
  const found = assets.find(a => a.collectKey && (sn ? (a.serial || '').trim().toLowerCase() === sn : (mac && (a.specs?.mac || '').trim().toLowerCase() === mac) || (!mac && host && a.customer === cid && (a.specs?.hostname || '').trim().toLowerCase() === host)));
  if (!found) { closeModal(); return openAssetForm(cid, '', p); }
  try {
    await api('/assets/collect', { key: found.collectKey, specs: p.specs }); await loadState(); closeModal();
    toast(`อัปเดตสเปค ${found.name} แล้ว${found.customer !== cid ? ` (เครื่องนี้อยู่ในบริษัท ${custName(found.customer)})` : ''}`, 5000); renderAll(); if (back) openDevicesOf(back);
  } catch (e) { toast(e.message); }
}
/* Contact Person ดูรายการอุปกรณ์ของบริษัทตัวเอง (ดูอย่างเดียว) */
function openInventory() { devCid = null; invAll = false; const cid = currentUser.customer; openModal(`<div class="mh"><h3>อุปกรณ์ของบริษัท</h3>${xbtn()}</div>${invList(cid, false)}`); }
/* ตัวสร้าง QR เดาว่าเป็น "โน้ตบุ๊ก" ถ้าเครื่องมีแบตเตอรี่ ทำให้ All-in-One ที่มีแบต/UPS ขึ้นผิดประเภท — ถ้ารุ่นเป็น All-in-One ให้ถือเป็นคอมพิวเตอร์ตั้งโต๊ะ
   (ชื่อรุ่นที่ระบุ AIO ชัดเจน · Lenovo รหัสรุ่น F0xx… คือ IdeaCentre AIO · iMac/ProOne/EliteOne ฯลฯ) */
const AIO_RE = /all[s-]*in[s-]*one|aio|imac|proone|eliteone|ideacentres*(aio|ad)|f0[a-z0-9]{2}d{3}[a-z]{2,4}|aspires*[cz]d|veritons*z|vivos*aio|vd{3}s*aio/i;
const scanKind = (pre: any) => (pre?.kind === 'laptop' && AIO_RE.test(`${pre.specs?.model || ''} ${pre.specs?.hostname || ''}`) ? 'computer' : pre?.kind);
let scanPre = null;   // {kind, specs} จาก QR ที่สแกน — ใช้เติมฟอร์มและแนบสเปคตอนบันทึกเครื่องใหม่
/* ประวัติงานของเครื่อง: ใบรายงานที่ช่างติ๊กเครื่องนี้ (ใหม่สุดก่อน) */
function devHistory(aid) {
  const rows = tickets.filter(t => t.report?.devices?.some(d => d.id === aid)).sort((a, b) => b.report.at - a.report.at);
  return `<div class="card rd-hist"><b>ประวัติงานของเครื่องนี้</b>${rows.length ? rows.slice(0, 20).map(t => { const d = t.report.devices.find(y => y.id === aid);
    return `<button class="rd-hr" onclick="closeModal();openTicket('${t.id}')"><span class="mono">${fmtD(t.report.at)}</span><span><b data-notr>${esc(t.subject)}</b><small>${(d.acts || []).map(actLabel).join(' · ') || '-'} · ${esc(nameOf(t.report.by))}</small></span>${ic('right', 15, 2)}</button>`; }).join('') : '<p class="hint" style="margin:4px 0 0">ยังไม่มีงานที่บันทึกกับเครื่องนี้</p>'}</div>`;
}
function openAssetForm(cid, id, pre = null) {
  if (!isStaff(currentUser)) return;
  const x = id ? assets.find(a => a.id === id) : null, c = customers[cid];
  scanPre = x ? null : pre;
  const people = Object.values(users).filter(u => u.role === 'customer' && u.customer === cid && !u.removed).map(u => u.name);
  openModal(`<div class="mh"><h3>${x ? 'แก้ไขอุปกรณ์' : 'เพิ่มอุปกรณ์'}</h3>${xbtn()}</div><p class="hint" style="margin:0">${esc(c.name)}</p>
    ${x || scanPre ? '' : `<button type="button" class="btn block" style="margin-top:8px" onclick="openScan('${cid}')">${ic('camera', 16, 2)}สแกนคิวอาร์เครื่องลูกค้า (เติมสเปคให้อัตโนมัติ)</button><p class="hint" style="margin:6px 0 0;text-align:center">หรือกรอกเองด้านล่าง</p>`}
    <label class="fl">ประเภท<select id="asType">${ASSET_TYPES.map(([k, l]) => `<option value="${k}" ${(x?.type || (ASSET_TYPES.some(t => t[0] === scanKind(scanPre)) ? scanKind(scanPre) : invType !== 'all' ? invType : 'computer')) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="fl">ยี่ห้อ / รุ่น <em>*</em><input id="asName" maxlength="100" value="${esc(x?.name || scanPre?.specs.model || '')}" placeholder="เช่น Dell OptiPlex 3080"></label>
    <div class="two"><label class="fl">ผู้ใช้งาน<input id="asUser" maxlength="100" list="asPeople" value="${esc(x?.usedBy || scanPre?.specs.user || '')}" placeholder="ใครใช้เครื่องนี้"><datalist id="asPeople">${people.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
      <label class="fl">Serial / Asset tag<input id="asSerial" maxlength="60" value="${esc(x?.serial || scanPre?.specs.serial || '')}"></label></div>
    ${c.sites.length > 1 ? `<label class="fl">สถานที่<select id="asSite"><option value="">ไม่ระบุ</option>${c.sites.map(s => `<option value="${s.id}" ${x?.site === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : `<input type="hidden" id="asSite" value="${c.sites[0]?.id || ''}">`}
    <label class="fl">สถานะ<select id="asStatus">${Object.entries(ASSET_STATUS).map(([k, l]) => `<option value="${k}" ${(x?.status || 'active') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="fl">หมายเหตุ<textarea id="asNote" rows="2" maxlength="500">${esc(x?.note || '')}</textarea></label>
    ${specsCard(x || (scanPre && { specs: scanPre.specs }))}
    ${x?.collectKey ? `<div class="card"><b>ตัวเก็บสเปคอัตโนมัติ</b><p class="hint" style="margin:4px 0 6px">คัดลอกคำสั่งนี้ไปรันใน PowerShell บนเครื่องนี้ จะขึ้น QR ให้ช่างสแกนด้วยปุ่มสแกนคิวอาร์ในหน้านี้</p><code class="mono" style="word-break:break-all;font-size:0.75rem">powershell -ExecutionPolicy Bypass -Command "iwr ${location.origin}/asset-collector/collect.ps1 -OutFile $env:TEMP\\collect.ps1; & $env:TEMP\\collect.ps1 -Key ${x.collectKey}"</code>${x.specsAt ? `<p class="hint" style="margin:6px 0 0">ข้อมูลล่าสุด ${fmtS(new Date(x.specsAt))}</p>` : ''}</div>` : ''}
    ${x ? devHistory(x.id) : ''}
    <div class="err" id="asErr" role="alert"></div>
    <div class="row end">${x && isManager(currentUser) ? `<button class="btn" onclick="openHistoryOf('${x.id}')">${ic('clock', 15, 2)}ประวัติ</button>` : ''}${x ? `<button class="btn ghost-red" onclick="delAsset('${cid}', '${x.id}')">ลบ</button>` : '<button class="btn" onclick="closeModal()">ยกเลิก</button>'}<button class="btn primary" onclick="saveAsset('${cid}', '${x?.id || ''}')">บันทึก</button></div>`);
  const site = document.getElementById('asSite') as HTMLSelectElement | HTMLInputElement | null;
  if (!x && assetSitePre && site) { try { site.value = assetSitePre; } catch { /* สถานที่ไม่อยู่ในรายการ → ปล่อยเป็นไม่ระบุ */ } }
}
/* เพิ่มอุปกรณ์จากหน้างาน: เปิดฟอร์มของบริษัทและสถานที่ของงานนี้ทันที (ในฟอร์มมีปุ่มสแกนคิวอาร์) */
let assetSitePre = '';
function openAssetFromTicket(id) {
  const tk = tickets.find(t => t.id === id); if (!tk) return;
  devCid = null; assetSitePre = tk.siteId || ''; openAssetForm(tk.customer, '');
}
async function saveAsset(cid, id) {
  const back = devCid;
  const body: any = { customerId: cid, type: $('asType').value, name: $('asName').value.trim(), usedBy: $('asUser').value.trim(), serial: $('asSerial').value.trim(), siteId: $('asSite').value, status: $('asStatus').value, note: $('asNote').value.trim() };
  if (!body.name) { $('asErr').textContent = 'กรุณากรอกยี่ห้อ / รุ่น'; return; }
  if (!id && scanPre) body.specs = scanPre.specs;
  if (!await call(id ? `/assets/${id}` : '/assets', body, 'asErr')) return;
  scanPre = null; assetSitePre = ''; closeModal(); toast(body.specs ? 'บันทึกอุปกรณ์พร้อมสเปคแล้ว' : 'บันทึกแล้ว'); renderAll(); if (back) openDevicesOf(back);
}
/* ลบแบบกดสองครั้ง: window.confirm ถูกบล็อกในหน้าต่างแอป จึงไม่ใช้ (เหมือน deleteMa) */
function delAsset(cid, id) {
  const back = devCid;
  const x = assets.find(a => a.id === id); if (!x) return;
  confirmDo(`ลบอุปกรณ์ ${x.name || x.id}?`, 'อุปกรณ์นี้จะหายจากรายการของบริษัท', async () => {
    if (!await call(`/assets/${id}`, { ...x, customerId: cid, siteId: x.site || '', removed: true }, 'cfErr')) return;
    closeModal(); toast('ลบแล้ว'); renderAll(); if (back) openDevicesOf(back);
  }, () => openAssetForm(cid, id));
}
/* พนักงานของบริษัท: บัญชีที่ใช้งานอยู่ (Contact Person = หัวหน้าพนักงาน / พนักงาน) + คำขอสมัครที่ยังรอContact Personยืนยัน */
function staffPane(cid) {
  const members = Object.values(users).filter(x => x.role === 'customer' && x.customer === cid && !x.removed).sort((a, b) => (b.approver ? 1 : 0) - (a.approver ? 1 : 0) || a.name.localeCompare(b.name, 'th'));
  const pend = joinRequests.filter(r => r.customer === cid && r.status === 'pending');
  const row = (name, sub, pill, cls = '') => `<div class="trow jrow"><span class="javatar">${ic('user', 20, 1.8)}</span><div class="tr-m"><b>${esc(name)}</b><small>${sub}</small></div><span class="pill ${cls}">${pill}</span></div>`;
  const contact = x => [x.email && `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>`, x.phone && `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>`].filter(Boolean).join(' · ') || '-';
  return members.length + pend.length
    ? `<div class="card">${members.map(x => row(x.name, contact(x), x.approver ? 'Contact Person' : 'พนักงาน', x.approver ? 'p-in_progress' : '')).join('')}${pend.map(r => row(r.name, contact(r), 'รอยืนยัน', 'p-pending')).join('')}</div>`
    : empty('ยังไม่มีพนักงานในระบบ — ให้Contact Personส่งลิงก์ชวนหรือแจ้งรหัสบริษัท', 'user');
}
function partnerSheet(id) {
  const c = customers[id], u = currentUser;
  if (!c || !canSeeCompany(u, id)) return [id, empty('ไม่พบข้อมูล', 'search')];
  const tks = tickets.filter(t => t.customer === id).sort(byPriority);
  const manage = canManagePartners(u);
  const siteCards = c.sites.map(s => { const n = tks.filter(t => t.siteId === s.id && isOpen(t)).length;
    return `<div class="card site">
      <div class="site-head"><i>${ic('pin', 18, 2)}</i><b>${esc(s.name)}</b>${n ? `<span class="pill p-in_progress">${n} งานเปิด</span>` : ''}</div>
      <p class="addr">${esc(s.address)}</p>
      ${s.contact || s.phone ? `<div class="hint">ผู้ติดต่อ: ${esc(s.contact || '-')}${s.phone ? ` · <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>` : ''}</div>` : ''}
      <div class="row"><a class="btn sm" href="${esc(siteMap(s))}" target="_blank" rel="noopener">${ic('pin', 15, 2)}เปิดแผนที่</a>
        ${manage ? `<button class="btn sm" onclick="openSiteForm('${id}','${s.id}')">${ic('pen', 15, 2)}แก้ไข</button>` : ''}</div></div>`; }).join('');
  // ช่างที่ประจำตารางนี้: จุดแดงถ้าเดือนนี้ยังไม่ได้ไป พร้อมวันที่ต้องไป
  const md = maDue.find(x => x.customerId === id), thisMonth = new Date().toLocaleDateString('sv').slice(0, 7);
  const maBadge = md ? (md.next.slice(0, 7) === thisMonth ? `<div class="card"><b><span class="mdot" aria-hidden="true"></span>เดือนนี้ยังไม่ได้ไป</b><small>ต้องไปวันที่ ${fmtD(new Date(md.next + 'T00:00'))}</small></div>` : `<div class="card"><b>เดือนนี้ไปแล้ว</b><small>ครั้งถัดไป ${fmtD(new Date(md.next + 'T00:00'))}</small></div>`) : '';
  // ประวัติงาน: แยก งาน MA กับ แจ้งเหตุ เป็นแท็บย่อย (งานค้างอยู่ด้านบนของแต่ละกลุ่ม)
  const histMA = tks.filter(isMAJob), histSvc = tks.filter(t => !isMAJob(t) && typeOf(t) !== 'line'), histLine = tks.filter(t => typeOf(t) === 'line');   // แยกตาม typeOf เดียวกับทุกหน้า
  const histTabNow = ['svc', 'line'].includes(histTab) ? histTab : 'ma', histNow = histTabNow === 'svc' ? histSvc : histTabNow === 'line' ? histLine : histMA;
  const histBody = `<div class="tbar tk-tabs">${textTabs([['ma', MA_NAME(), histMA.length], ['svc', 'งานช่าง/บริการ', histSvc.length], ['line', 'ทิกเก็ต', histLine.length]], histTabNow, 'setHistTab')}</div>${histNow.length ? list(histNow) : empty(histTabNow === 'svc' ? 'ยังไม่มีงานแจ้งเหตุ' : histTabNow === 'line' ? 'ยังไม่มีทิกเก็ต' : 'ยังไม่มีงาน MA', 'list')}`;
  const info = `<div class="card">
      <div class="badges"><span class="tag">${CONTRACT_LABEL[c.contract] || '-'}</span><span class="sp"></span>${manage ? `<button class="btn sm" onclick="openPartnerForm('${id}')">${ic('pen', 15, 2)}แก้ไข</button><button class="btn sm ghost-red" onclick="openCompanyDelete('${id}')">${ic('trash', 15, 2)}ลบ</button>` : ''}</div>
      <h3 class="tk-title">${esc(c.name)}</h3>
      <dl class="facts"><dt>รหัสบริษัท</dt><dd><b class="mono">${esc(id)}</b> <button class="btn link sm" onclick="copyCode('${esc(id)}')">คัดลอก</button></dd>
        <dt>ผู้ติดต่อหลัก</dt><dd>${esc(c.contact || '-')}</dd>
        <dt>โทร</dt><dd>${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : '-'}</dd>
        <dt>อีเมล</dt><dd>${emailLinks(c.email)}</dd>
        ${c.engName ? `<dt>ชื่อภาษาอังกฤษ</dt><dd>${esc(c.engName)}</dd>` : ''}${c.website ? `<dt>เว็บไซต์</dt><dd>${webLink(c.website)}</dd>` : ''}${c.onsiteFee != null ? `<dt>ค่าเบี้ยเลี้ยง On-site</dt><dd>${num(c.onsiteFee)} บาท/ครั้ง</dd>` : ''}</dl>
    </div>`;
  return [c.name, `${maBadge}
    ${isManager(u) ? `<button class="mcard" onclick="rpt.partner='${id}';rpt.view='summary';goTab('reports')"><i>${ic('chart', 22)}</i><div><b>รายงานผลงานของบริษัทลูกค้านี้</b><small>สรุปงานที่ทำ พร้อมพิมพ์ส่งลูกค้า</small></div>${ic('right', 18, 2)}</button>` : ''}
    ${paneTabs(id, [{ k: 'sites', l: 'สถานที่', n: c.sites.length, body: (siteCards || empty('ยังไม่มีสถานที่', 'pin')) + (manage ? `<button class="btn sm" onclick="openSiteForm('${id}')">${ic('plus', 15, 2)}เพิ่มสถานที่</button>` : '') }, { k: 'staff', l: 'พนักงาน', n: Object.values(users).filter(x => x.role === 'customer' && x.customer === id && !x.removed).length + joinRequests.filter(r => r.customer === id && r.status === 'pending').length, body: staffPane(id) }, { k: 'inv', l: 'อุปกรณ์', n: assets.filter(x => x.customer === id).length, body: invList(id, true) }, { k: 'hist', l: 'ประวัติ', n: tks.length, body: histBody }, manage && c.contract === 'ma' && { k: 'ma', l: 'MA ประจำเดือน', n: maSchedules.filter(x => x.customerId === id).length, body: maPane(id) }])}${fold('co-info', 'ข้อมูลบริษัท', info, { open: false })}`];
}
const maDayOpts = (sel?) => Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${(sel || new Date().getDate()) === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('');
const maTechOpts = (sel?) => `<option value="">ยังไม่กำหนด (มอบหมายทีหลังได้)</option>${Object.values(users).filter(t => t.role === 'technician' && !t.removed).map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}`;
/* อีเมลแยกช่องละ 1 อีเมล (+ เพิ่มอีเมล · x ลบ) — เก็บรวมคั่นด้วย , เหมือนเดิม */
const emlRow = (v = '', ph = 'name@company.com') => `<div class="eml-row"><input type="email" inputmode="email" maxlength="120" autocomplete="off" value="${esc(v)}" placeholder="${ph}" aria-label="อีเมล"><button type="button" class="pj-ib" onclick="emlDel(this)" aria-label="ลบอีเมลนี้">${ic('x', 15, 2)}</button></div>`;
const emlList = (id: string, val = '') => { const xs = String(val || '').split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
  return `<div class="eml-list" id="${id}">${(xs.length ? xs : ['']).map(x => emlRow(x)).join('')}</div><button type="button" class="btn link sm eml-add" onclick="emlAdd('${id}')">${ic('plus', 14, 2.2)}เพิ่มอีเมล</button>`; };
function emlAdd(id: string) { $(id).insertAdjacentHTML('beforeend', emlRow()); ($(id).lastElementChild.querySelector('input') as HTMLInputElement).focus(); }
function emlDel(b: HTMLElement) { const row = b.parentElement, list = row.parentElement; if (list.children.length > 1) row.remove(); else (row.querySelector('input') as HTMLInputElement).value = ''; }
const emlVals = (id: string) => [...(($(id) as HTMLElement).querySelectorAll("input") as NodeListOf<HTMLInputElement>)].map(x => x.value.trim()).filter(Boolean);
function openPartnerForm(id, defContract = '') {
  if (!canManagePartners(currentUser)) return;
  partnerBranchAfter = '';   // เปิดฟอร์มจากที่อื่น = ไม่ใส่สาขาให้ (newCustInBranch ตั้งค่าหลังเปิดฟอร์ม)
  const c = id ? customers[id] : null;
  openModal(`<div class="mh"><h3>${c ? 'แก้ไขบริษัทลูกค้า' : defContract === 'project' ? 'เพิ่มลูกค้าโปรเจกต์' : 'เพิ่มบริษัทลูกค้า'}</h3>${xbtn()}</div>
    <label class="fl">ชื่อบริษัท / องค์กร <em>*</em><input id="pName" value="${esc(c?.name || '')}" placeholder="เช่น บริษัท ตัวอย่าง จำกัด"></label>
    <label class="fl">รูปแบบสัญญา<select id="pContract" onchange="$('pMaBox') && ($('pMaBox').hidden = this.value !== 'ma')">${Object.entries(CONTRACT_LABEL).map(([k, v]) => `<option value="${k}" ${(c?.contract || defContract) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${c ? '' : `<div id="pMaBox" ${defContract && defContract !== 'ma' ? 'hidden' : ''}><div class="divider">MA ประจำเดือน <small class="muted">(ตั้งครั้งเดียว ระบบสร้างงานและมอบหมายช่างให้ทุกเดือน)</small></div>
      <div class="two"><label class="fl">ทำทุกวันที่<select id="pMaDay">${maDayOpts()}</select></label><label class="fl">ช่างประจำ<select id="pMaWho">${maTechOpts()}</select></label></div></div>`}
    <div class="two"><label class="fl">ผู้ติดต่อหลัก<input id="pContact" value="${esc(c?.contact || '')}"></label>
    <label class="fl">โทร<input id="pPhone" type="tel" value="${esc(c?.phone || '')}"></label></div>
    <div class="fl">อีเมลบริษัท <small class="muted">ช่องละ 1 อีเมล</small>${emlList('pEmail', c?.email || '')}</div>
    <label class="fl">ตัวย่อ <small class="muted">ใช้เดาบริษัทจากชื่อ LINE / ชื่อกลุ่ม · หลายตัวคั่นด้วย ,</small><input id="pShort" maxlength="60" value="${esc(c?.shortName || '')}" placeholder="เช่น GCF, SSC"></label>
    <label class="fl">ชื่อภาษาอังกฤษ <small class="muted">ไม่บังคับ</small><input id="pEng" maxlength="150" value="${esc(c?.engName || '')}" placeholder="เช่น Example Co., Ltd."></label>
    <div class="two"><label class="fl">เว็บไซต์<input id="pWeb" maxlength="200" inputmode="url" autocomplete="off" value="${esc(c?.website || '')}" placeholder="www.example.com"></label>
    <label class="fl">เบี้ยเลี้ยง On-site (บาท/ครั้ง)<input id="pFee" type="number" inputmode="numeric" min="0" step="1" value="${c?.onsiteFee ?? ''}"></label></div>
    ${c ? '' : `<div class="divider">สถานที่แรก</div>
    <label class="fl">ชื่อสถานที่ <em>*</em><input id="sName" placeholder="เช่น สำนักงานใหญ่"></label>
    <label class="fl">ที่อยู่ <em>*</em><textarea id="sAddr" rows="2" placeholder="เลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"></textarea></label>
    ${MAP_FIELD('sMap')}`}
    <div class="err" id="pErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="savePartner(${c ? `'${id}'` : ''})">บันทึก</button></div>`);
  focusLater('pName');
}
async function savePartner(id) {
  const u = currentUser; if (!canManagePartners(u)) return;
  const name = $('pName').value.trim();
  if (!name) { $('pErr').textContent = 'กรุณากรอกชื่อบริษัทลูกค้า'; return; }
  const emailTokens = emlVals('pEmail'), badEmail = emailTokens.find(t => !validEmail(t.toLowerCase()));
  if (badEmail) { $('pErr').textContent = `อีเมลบริษัทไม่ถูกต้อง: ${badEmail}`; return; }
  const data = { name, contract: $('pContract').value, contact: $('pContact').value.trim(), phone: $('pPhone').value.trim(), email: emailTokens.join(', '),
    engName: $('pEng').value.trim(), shortName: $('pShort').value.trim(), website: $('pWeb').value.trim(), onsiteFee: $('pFee').value.trim() };
  /* Contact Person = บัญชีลูกค้าคนแรกของบริษัท (approver) — server สร้างบัญชีพร้อมรหัสผ่านเริ่มต้น */
  const rep = normEmail($('pRepEmail')?.value), repPassword = $('pRepPw')?.value || '';
  const repErr = !rep ? '' : emailErr(rep) || (repPassword ? pwErr(repPassword, true) : '');
  if (repErr) { $('pErr').textContent = repErr; return; }
  const ma = !id && data.contract === 'ma' ? { dayOfMonth: +$('pMaDay').value, assignee: $('pMaWho').value } : null;   // อ่านก่อนปิดหน้าต่าง
  const site = id ? undefined : { name: $('sName').value.trim(), address: $('sAddr').value.trim(), mapUrl: $('sMap').value.trim() };
  if (site && (!site.name || !site.address)) { $('pErr').textContent = 'กรุณากรอกชื่อและที่อยู่ของสถานที่แรก'; return; }
  if (site && mapUrlErr(site.mapUrl)) { $('pErr').textContent = mapUrlErr(site.mapUrl); return; }
  const d = await call(id ? `/customers/${id}` : '/customers', { ...data, site, repEmail: rep, repPassword }, 'pErr');
  if (!d) return;
  if (ma) { try { await api('/ma-schedules', { customerId: d.id, name: customers[d.id]?.name || name, description: '', startTime: '', siteId: '', priority: 'medium', active: true, ...ma }); maLoaded = false; } catch (e) { toast(e.message); } }
  if (!id && partnerBranchAfter) { const bid = partnerBranchAfter; partnerBranchAfter = ''; try { await api(`/branches/${bid}/customers`, { add: [d.id] }); if (customers[d.id]) customers[d.id].branch = bid; } catch (e) { toast(e.message); } }
  closeModal(); toast(id ? 'บันทึกแล้ว' : rep ? `เพิ่ม ${name} แล้ว — ตัวแทนเข้าระบบด้วย ${rep}` : `เพิ่ม ${name} แล้ว`); renderAll();
  if (ma) await runMaNow();   // ถึงกำหนดแล้วก็สร้างงานเดือนนี้ให้เลย
  if (!id) openPartner(d.id);
}
function openSiteForm(cid, sid) {
  if (!canManagePartners(currentUser)) return;
  const s = sid ? customers[cid].sites.find(x => x.id === sid) : null;
  openModal(`<div class="mh"><h3>${s ? 'แก้ไขสถานที่' : 'เพิ่มสถานที่'}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(custName(cid))}</p>
    <label class="fl">ชื่อสถานที่ <em>*</em><input id="sName" value="${esc(s?.name || '')}" placeholder="เช่น สาขาบางนา"></label>
    <label class="fl">ที่อยู่ <em>*</em><textarea id="sAddr" rows="3" placeholder="เลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์">${esc(s?.address || '')}</textarea></label>
    ${MAP_FIELD('sMap', s?.mapUrl || '')}
    <div class="two"><label class="fl">ผู้ติดต่อที่สถานที่<input id="sContact" value="${esc(s?.contact || '')}"></label>
    <label class="fl">โทร<input id="sPhone" type="tel" value="${esc(s?.phone || '')}"></label></div>
    <label class="fl">เบี้ยเลี้ยง On-site MA ของสถานที่นี้ (บาท/ครั้ง) <small>ไม่บังคับ — เว้นว่าง = ใช้ค่าของบริษัท${customers[cid].onsiteFee > 0 ? ` (${num(customers[cid].onsiteFee)} บาท)` : ''} · ตั้งไว้เมื่อสาขานี้อยู่ไกล</small><input id="sFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${s?.onsiteFee ?? ''}" placeholder="เช่น 500"></label>
    <div class="err" id="sErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveSite('${cid}'${sid ? `,'${sid}'` : ''})">บันทึก</button></div>`);
  focusLater('sName');
}
async function saveSite(cid, sid) {
  const u = currentUser; if (!canManagePartners(u)) return;
  const data = { name: $('sName').value.trim(), address: $('sAddr').value.trim(), mapUrl: $('sMap').value.trim(), contact: $('sContact').value.trim(), phone: $('sPhone').value.trim(), onsiteFee: $('sFee').value.trim() };
  if (!data.name || !data.address) { $('sErr').textContent = 'กรุณากรอกชื่อและที่อยู่'; return; }
  if (mapUrlErr(data.mapUrl)) { $('sErr').textContent = mapUrlErr(data.mapUrl); return; }
  if (!await call(`/customers/${cid}/sites${sid ? `/${sid}` : ''}`, data, 'sErr')) return;
  closeModal(); toast('บันทึกสถานที่แล้ว'); renderAll();
}

/* ---------- ภารกิจภาคสนาม ---------- */
const MISSION_LABEL = { assigned: 'มอบหมายแล้ว', en_route: 'กำลังเดินทาง', arrived: 'ถึงหน้างาน', working: 'กำลังปฏิบัติงาน', completed: 'เสร็จสิ้น' };
const MISSION_FLOW = { assigned: 'en_route', en_route: 'arrived', arrived: 'working', working: 'completed' };
const MISSION_NEXT_LABEL = { assigned: 'ออกเดินทาง', en_route: 'ถึงหน้างานแล้ว', arrived: 'เริ่มปฏิบัติงาน', working: 'จบภารกิจ' };
function freshness(d) { const s = (Date.now() - d.getTime()) / 1000; return s < 30 ? 'fresh' : s < 120 ? 'stale' : 'lost'; }

function renderMission() {
  const u = currentUser;
  const ms = Object.values(missions).filter(m => canSeeTicket(u, tickets.find(t => t.id === m.ticketId)));
  return pageHead(u.role === 'technician' ? 'ภารกิจ' : 'ติดตามช่าง',
    u.role === 'technician' ? 'แชร์ตำแหน่งเฉพาะระหว่างภารกิจ · ลูกค้าเห็นแค่ "กำลังเดินทาง"' : 'เห็นตำแหน่งเฉพาะช่างในทีมของคุณ', '',
    {})
  + `<div class="list">${ms.map(missionCard).join('') || empty('ไม่มีภารกิจในขณะนี้', 'pin')}</div>`;
}
function missionCard(m) {
  const u = currentUser, see = canSeeLocation(u, m), next = MISSION_FLOW[m.status];
  const canAct = u.role === 'technician' && u.id === m.technician;
  const tk = tickets.find(t => t.id === m.ticketId);
  const order = ['assigned', 'en_route', 'arrived', 'working', 'completed'], idx = order.indexOf(m.status);
  const steps = `<div class="steps">${order.map((s, i) => `<div class="step ${i < idx || m.status === 'completed' ? 'done' : i === idx ? 'now' : ''}"><i></i>${MISSION_LABEL[s]}</div>`).join('')}</div>`;
  let body;
  if (!see) {
    body = `<div class="locked">${ic('lock', 20)}<div>ไม่แสดงตำแหน่ง — อยู่นอกขอบเขตสิทธิ์ของบทบาทนี้</div></div>`;
  } else {
    const fr = m.session ? freshness(m.session.lastAt) : null, [px, py] = mapXY(m, m.posLL);
    body = `<div class="mapwrap">
        <svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none"><path id="routeLine" d="M ${px} ${py} L 85 20" stroke-width="1.6" stroke-dasharray="3 2.5" fill="none" vector-effect="non-scaling-stroke"/></svg>
        <div class="pin-dest" style="left:85%;top:20%"><svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22s8-6.5 8-12a8 8 0 10-16 0c0 5.5 8 12 8 12z"/><circle cx="12" cy="10" r="3" fill="#fff"/></svg></div>
        <div class="dot" id="gpsDot" style="left:${px}%;top:${py}%"></div></div>
      ${m.session ? `<div class="row" style="align-items:center;margin-top:8px"><span class="fresh f-${fr}">${fr === 'fresh' ? 'ตำแหน่งล่าสุด' : fr === 'stale' ? 'ล่าช้า' : 'ขาดการเชื่อมต่อ'}</span><span class="hint mono">${fmtS(m.session.lastAt)} · ±${m.session.acc}m</span></div>`
        : `<div class="hint" style="margin-top:8px">${canAct ? 'จะเริ่มแชร์ตำแหน่งเมื่อกด "ออกเดินทาง"' : 'ช่างยังไม่เริ่มแชร์ตำแหน่ง'} · แผนที่จำลอง</div>`}`;
  }
  const e = m.status === 'completed' ? null : eta(m);
  return `<div class="card">
    <h4>${ic('pin', 18)} ${esc(m.dest)} <span class="pill p-in_progress" style="margin-left:auto">${MISSION_LABEL[m.status]}</span></h4>
    ${e ? `<div class="eta" id="eta-${m.id}" aria-live="polite">${ic('nav', 20, 1.9)}<b>${etaText(e)}</b></div>` : ''}
    <div class="hint" style="margin-bottom:12px">ช่าง: ${esc(nameOf(m.technician))} · งาน <a class="lnk" onclick="openTicket('${m.ticketId}')">${m.ticketId}</a></div>
    ${fold('m-site', 'สถานที่', tk ? siteBox(tk, true) : '', { open: false })}
    ${fold('m-map', 'แผนที่', body)}${steps}
    ${canAct && next ? `<div class="row"><button class="btn primary block" onclick="missionTransition('${m.id}')">${MISSION_NEXT_LABEL[m.status]}</button></div>`
      : !canAct && next ? '<div class="hint" style="margin-top:10px">ช่างที่รับผิดชอบเป็นผู้อัปเดตขั้นตอน</div>' : ''}
  </div>`;
}
function missionTransition(id) {
  const m = missions[id], next = MISSION_FLOW[m.status];
  if (!next || currentUser.id !== m.technician) return;
  m.status = next; logAudit(currentUser, `ภารกิจ ${id}`, `→ ${MISSION_LABEL[next]}`);
  if (next === 'en_route') startGps(m);
  if (next === 'working' && !gpsTimer) startGps(m);
  if (next === 'completed') stopGps(m);
  toast(MISSION_LABEL[next]); renderAll();
}
function startGps(m) {
  m.session = { lastAt: new Date(), acc: Math.round(10 + Math.random() * 20) };
  logAudit(users[m.technician], 'เริ่มแชร์ตำแหน่ง', `ภารกิจ ${m.id} (จำลอง consent)`);
  clearInterval(gpsTimer);
  gpsTimer = setInterval(() => {
    if (m.status !== 'en_route' && m.status !== 'working') { clearInterval(gpsTimer); gpsTimer = null; return; }
    // shortcut: จำลองการเคลื่อนที่เข้าหาที่หมาย — ของจริงรับพิกัดจาก GPS มือถือช่างผ่าน server
    const s = siteById(m.siteId), k = m.status === 'en_route' ? .12 : 0;
    m.posLL = [m.posLL[0] + (s.lat - m.posLL[0]) * k, m.posLL[1] + (s.lng - m.posLL[1]) * k];
    m.session.lastAt = new Date(); m.session.acc = Math.round(10 + Math.random() * 20);
    const [x, y] = mapXY(m, m.posLL), dot = $('gpsDot'), ln = $('routeLine'), el = $(`eta-${m.id}`);
    if (dot) { dot.style.left = x + '%'; dot.style.top = y + '%'; }
    if (ln) ln.setAttribute('d', `M ${x} ${y} L 85 20`);
    if (el) el.querySelector('b').textContent = etaText(eta(m));
  }, 3000);
}
function stopGps(m) { clearInterval(gpsTimer); gpsTimer = null; logAudit(users[m.technician], 'สิ้นสุดการแชร์ตำแหน่ง', `ภารกิจ ${m.id}`); }

/* ---------- ผู้ใช้และสิทธิ์ (ผู้ดูแลระบบ) ---------- */
let userFilter = 'all';
function renderUsers() {
  const cell = v => v === 1 ? `<span class="yes">${ic('check', 16, 2.6)}</span>` : v === 0 ? '<span class="nope">–</span>' : `<small>${v}</small>`;
  const isTech = r => r === 'technician';
  const chips = [['all', 'ทั้งหมด'], ...ROLE_ORDER.map(r => [r, ROLE_LABEL[r]])];
  const list = Object.values(users).filter(x => !x.removed && (userFilter === 'all' || x.role === userFilter))
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name, 'th'));
  const rows = list.map(x => `<div class="urow">${avatarHtml(x, 36)}<div style="flex:1;min-width:0"><b>${esc(x.name)}${x.approver ? ' <span class="role-chip">Contact Person</span>' : ''}</b>
      <small>${ROLE_LABEL[x.role]}${x.customer ? ' · ' + esc(custName(x.customer)) : ''}${x.team ? ' · ทีม ' + esc(x.team) : ''}${x.email ? ' · ' + esc(x.email) : ''}</small></div>
      ${ibtn('pen', `แก้ไข ${esc(x.name)}`, isTech(x.role) ? `openTechForm('${x.id}')` : `openUserForm('${x.role}','${x.id}')`)}
      ${x.id === currentUser.id ? '' : ibtn('trash', `ลบ ${esc(x.name)}`, isTech(x.role) ? `removeTech('${x.id}')` : `removeUser('${x.id}')`)}</div>`).join('');
  return pageHead('ผู้ใช้และสิทธิ์', 'เฉพาะผู้ดูแลระบบ', ibtn('plus', 'เพิ่มผู้ใช้', 'openRolePick()'))
  + `<div class="tchips">${chips.map(([k, l]) => `<button class="${userFilter === k ? 'on' : ''}" onclick="userFilter='${k}';renderAll()">${l}</button>`).join('')}</div>`
  + `<div class="card">${rows || '<div class="hint">ยังไม่มี</div>'}</div>`
  + fold('u-matrix', 'ตารางสิทธิ์ตามบทบาท', `<div class="card tblwrap"><table class="matrix"><thead><tr><th></th>${ROLE_ORDER.map(r => `<th><span class="role-chip">${ROLE_LABEL[r]}</span></th>`).join('')}</tr></thead>
    <tbody>${PERMISSION_MATRIX.map(([p, v]) => `<tr><th>${p}</th>${ROLE_ORDER.map(r => `<td>${cell(v[r])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, { open: false })
  + `<div class="note">${ic('lock', 18)}<div><b>ผู้ดูแลระบบไม่เห็นตำแหน่ง GPS ของช่าง</b>ข้อมูลตำแหน่งเปิดให้เฉพาะช่างเจ้าของภารกิจและหัวหน้าทีมของเขา เพื่อความเป็นส่วนตัว</div></div>`;
}
// เลือกบทบาทก่อนเพิ่มผู้ใช้ (ช่างใช้ฟอร์มช่าง ที่เหลือใช้ฟอร์มผู้ใช้)
function openRolePick() {
  openModal(`<div class="mh"><h3>เพิ่มผู้ใช้</h3>${xbtn()}</div>
    <div class="opts">${[['customer', 'ลูกค้า (พนักงานบริษัท)'], ['technician', 'ช่างเทคนิค'], ['team_leader', 'หัวหน้าทีม'], ['admin', 'ผู้ดูแลระบบ']].map(([r, l]) => `<button class="btn block" onclick="closeModal();${r === 'technician' ? 'openTechForm()' : `openUserForm('${r}')`}">${l}</button>`).join('')}</div>`);
}

/* เพิ่ม / แก้ไข ลูกค้า · หัวหน้าทีม · ผู้ดูแลระบบ (ช่างใช้ openTechForm) */
function openUserForm(role, id) {
  if (!canManageUsers(currentUser) || !ROLE_LABEL[role] || role === 'technician') return;
  const x = id ? users[id] : null, cs = Object.values(customers);
  if (role === 'customer' && !cs.length) return toast('เพิ่มบริษัทลูกค้าก่อน แล้วจึงเพิ่มพนักงานของบริษัทนั้น');
  openModal(`<div class="mh"><h3>${x ? 'แก้ไข' : 'เพิ่ม'}${ROLE_LABEL[role]}</h3>${xbtn()}</div>
    <label class="fl">ชื่อ <em>*</em><input id="usName" maxlength="60" value="${esc(x?.name || '')}"></label>
    ${emailField('usEmail', x?.email)}
    <label class="fl">เบอร์โทร <em>*</em><input id="usPhone" type="tel" inputmode="tel" maxlength="15" value="${esc(x?.phone || '')}"></label>
    ${pwField('usPw', !x)}
    ${x && currentUser.role === 'admin' && (role === 'admin' || role === 'team_leader') ? `<label class="fl">บทบาท<select id="usRole">${['team_leader', 'admin'].map(r => `<option value="${r}" ${role === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></label>` : ''}
    ${role === 'customer' ? `<label class="fl">บริษัท <em>*</em><select id="usCust">${cs.map(c => `<option value="${c.id}" ${x?.customer === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label style="display:flex;flex-direction:row;align-items:center;gap:10px;margin-top:12px"><input type="checkbox" id="usRep" style="width:20px;height:20px;padding:0" ${x?.approver ? 'checked' : ''}><span>Contact Person<small>ชวนและอนุมัติพนักงานของบริษัทได้</small></span></label>` : ''}
    <div class="err" id="usErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveUser('${role}'${x ? `,'${id}'` : ''})">บันทึก</button></div>`);
  focusLater('usName');
}
async function saveUser(role, id, reopen = false) {   // reopen: เปิดใช้บัญชีที่ปิดไว้อีกครั้ง โดยใช้ชื่อ/เบอร์/รหัสที่กรอกในฟอร์ม
  const u = currentUser; if (!canManageUsers(u) || role === 'technician') return;
  const picked = ($('usRole') as HTMLSelectElement | null)?.value; if (picked === 'admin' || picked === 'team_leader') role = picked;   // เปลี่ยนบทบาทหัวหน้าทีม ↔ ผู้ดูแล (เฉพาะผู้ดูแลระบบ)
  const name = $('usName').value.trim(), email = normEmail($('usEmail').value), phone = $('usPhone').value.replace(/[\s-]/g, ''), pw = $('usPw').value;
  const cid = $('usCust')?.value;
  const dup = validEmail(email) && Object.values<any>(users).find(x => x.email === email && x.id !== id);   // รวมบัญชีที่ปิดไว้ (ยังถือครองอีเมลอยู่)
  if (dup && !(currentUser.role === 'customer')) { $('usErr').innerHTML = emailTakenHtml(dup, `saveUser('${role}','${dup.id}',true)`); return; }
  const err = !name ? 'กรุณากรอกชื่อ' : emailErr(email, id) || (!validPhone(phone) ? 'เบอร์โทรไม่ถูกต้อง' : phoneTaken(phone, id) ? 'เบอร์นี้มีในระบบแล้ว'
    : role === 'customer' && !customers[cid] ? 'กรุณาเลือกบริษัท' : pwErr(pw, !id));
  if (err) { $('usErr').textContent = err; return; }
  const data = { name, email, phone, role, ...(role === 'customer' ? { customer: cid, siteId: customers[cid].sites[0]?.id, approver: $('usRep').checked } : {}),
    ...(role === 'team_leader' ? { team: users[id]?.team || 'T1' } : {}) };
  const commit = async errId => {
    if (!await call(id ? `/users/${id}` : '/users', { ...userBody({ ...users[id], ...data }), ...(reopen ? { removed: false } : {}), password: pw }, errId)) return;
    closeModal(); toast(`บันทึก ${name} แล้ว — เข้าสู่ระบบด้วย ${email}`); renderAll();
  };
  if (id && pw) return confirmModal(`ยืนยันตั้งรหัสผ่านใหม่ให้ ${esc(name)}`, [`บัญชี: <b>${esc(email)}</b>`, ...['รหัสผ่านใหม่ใช้ได้ทันที', 'เครื่องที่เจ้าของบัญชีเข้าสู่ระบบไว้จะถูกออกจากระบบ', 'ระบบจะแจ้งเตือนเจ้าของบัญชีและบันทึกประวัติว่าใครเป็นคนตั้ง']], 'ยืนยันและบันทึก', commit);
  return commit('usErr');
}
/* อีเมลซ้ำ: บอกว่าเป็นของใคร แล้วให้ไปแก้ไขบัญชีนั้น หรือเปิดใช้อีกครั้งถ้าถูกปิดไว้ (บัญชีที่ปิดแล้วยังถือครองอีเมลอยู่ แต่ไม่แสดงในรายชื่อ) */
const emailTakenHtml = (o, reopenCall = '') => `อีเมลนี้เป็นของ ${esc(o.name)} (${esc(ROLE_LABEL[o.role] || o.role)}${o.removed ? ' · ปิดบัญชีไว้' : ' · ใช้งานอยู่'})
  <div class="row" style="margin-top:8px;justify-content:flex-start">${o.removed
    ? (reopenCall ? `<button class="btn sm" onclick="${reopenCall}">เปิดใช้บัญชีเดิมด้วยข้อมูลที่กรอก</button>` : `<button class="btn sm" onclick="restoreUser('${esc(o.id)}')">เปิดใช้บัญชีนี้อีกครั้ง</button>`)
    : `<button class="btn sm" onclick="editExistingUser('${esc(o.id)}','${esc(o.role)}')">ไปแก้ไขบัญชีนั้น</button>`}</div>`;
function editExistingUser(id, role) { closeModal(); if (role === 'technician') openTechForm(id); else openUserForm(role, id); }
async function restoreUser(id) {
  const x = users[id]; if (!x || !canManageUsers(currentUser)) return;
  if (!await call(`/users/${id}`, userBody({ ...x, removed: false }), 'usErr')) return;
  closeModal(); toast(`เปิดใช้บัญชี ${x.name} อีกครั้งแล้ว — เข้าสู่ระบบด้วย ${x.email}`); renderAll();
}
/* ลบ = ปิดบัญชี (ประวัติงานยังอยู่) · ห้ามลบตัวเอง และต้องเหลือผู้ดูแลอย่างน้อย 1 คน */
const activeAdmins = () => Object.values(users).filter(x => x.role === 'admin' && !x.removed).length;
function removeUser(id) {
  const x = users[id]; if (!x || !canManageUsers(currentUser) || x.id === currentUser.id) return;
  if (x.role === 'admin' && activeAdmins() <= 1) return toast('ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน');
  openModal(`<div class="mh"><h3>ลบ ${esc(x.name)}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${ROLE_LABEL[x.role]}คนนี้จะเข้าระบบไม่ได้อีก ประวัติงานเดิมยังอยู่ครบ</p>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmRemoveUser('${id}')">ลบ</button></div>`);
}
async function confirmRemoveUser(id) {
  const x = users[id]; if (!x || !canManageUsers(currentUser) || x.id === currentUser.id || x.role === 'technician') return;
  if (x.role === 'admin' && activeAdmins() <= 1) return;
  if (!await call(`/users/${id}`, userBody({ ...x, removed: true }))) return;
  closeModal(); toast(`ลบ ${x.name} แล้ว`); renderAll();
}
const phoneTaken = (phone, exceptId) => Object.values(users).some(x => x.phone === phone && x.id !== exceptId && !x.removed);

/* ---------- บันทึกตรวจสอบ ---------- */
/* ประวัติทั้งระบบ: ค้นหา/กรองตามคน บทบาท วันที่ · ดึงจาก /api/audit ครั้งละ 100 รายการ (หัวหน้าทีม/ผู้ดูแล) */
const au: any = { q: '', actor: '', role: '', from: '', to: '', rows: [], more: false, actors: [], loaded: false, busy: false, err: '' };
async function auLoad(reset = true) {
  if (au.busy) return; au.busy = true; au.err = '';
  const p = new URLSearchParams(); for (const k of ['q', 'actor', 'role', 'from', 'to']) if (au[k]) p.set(k, au[k]); if (!reset) p.set('offset', String(au.rows.length));
  try { const d = await api('/audit?' + p); au.rows = reset ? d.rows : [...au.rows, ...d.rows]; au.more = d.more; if (d.actors) au.actors = d.actors; au.loaded = true; }
  catch (e) { au.err = e.message; au.loaded = true; }
  finally { au.busy = false; renderAll(); }
}
/* ไปหน้าประวัติทั้งระบบพร้อมค้นคำที่กำหนด (เช่น รหัสเครื่อง) */
function openHistoryOf(term: string) { closeModal(); Object.assign(au, { q: term, actor: '', role: '', from: '', to: '', rows: [], loaded: false }); rpt.view = 'audit'; goTab('reports'); }
function auSet(k: string, v: string) { au[k] = v; }
function auApply() { au.rows = []; auLoad(true); }
function auClear() { Object.assign(au, { q: '', actor: '', role: '', from: '', to: '' }); auApply(); }
function auditPanel() {
  if (!au.loaded && !au.busy) setTimeout(() => auLoad(true), 0);
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="card au-filter">
    <div class="au-row"><label class="fl au-q">ค้นหา<input id="auQ" value="${esc(au.q)}" maxlength="80" placeholder="รหัสงาน T-2001 · รหัสเครื่อง · ชื่อบริษัท · คำในรายละเอียด" onchange="auSet('q',this.value)" onkeydown="if(event.key==='Enter'){auSet('q',this.value);auApply()}"></label></div>
    <div class="au-row">
      <label class="fl">ผู้ทำรายการ<select onchange="auSet('actor',this.value);auApply()">${opt('', 'ทุกคน', !au.actor)}${([...new Map(au.actors.map(a => [a.name, a])).values()] as any[]).map(a => opt(a.name, `${a.name} (${ROLE_LABEL[a.role] || a.role})`, au.actor === a.name)).join('')}</select></label>
      <label class="fl">บทบาท<select onchange="auSet('role',this.value);auApply()">${opt('', 'ทุกบทบาท', !au.role)}${[['technician', 'ช่าง'], ['team_leader', 'หัวหน้าทีม'], ['admin', 'ผู้ดูแล'], ['customer', 'ลูกค้า'], ['system', 'ระบบ']].map(([k, l]) => opt(k, l, au.role === k)).join('')}</select></label>
      <label class="fl">ตั้งแต่วันที่<input type="date" value="${esc(au.from)}" onchange="auSet('from',this.value);auApply()"></label>
      <label class="fl">ถึงวันที่<input type="date" value="${esc(au.to)}" onchange="auSet('to',this.value);auApply()"></label>
    </div>
    <div class="row end"><button class="btn sm" onclick="auClear()">ล้างตัวกรอง</button><button class="btn primary sm" onclick="auSet('q',$('auQ').value);auApply()">${ic('search', 15, 2)}ค้นหา</button></div></div>
    <div class="card" style="margin-top:12px">${au.err ? `<p class="err" style="display:block">${esc(au.err)}</p>` : !au.loaded ? '<p class="hint" style="padding:14px">กำลังโหลด…</p>' : auditRows(au.rows)}
      ${au.more ? `<div class="row" style="padding:10px"><button class="btn block" onclick="auLoad(false)" ${au.busy ? 'disabled' : ''}>โหลดเพิ่ม</button></div>` : ''}</div>
    <p class="hint" style="margin:8px 0 0">${au.loaded && !au.err ? `แสดง ${au.rows.length} รายการ${au.more ? ' (มีเพิ่ม)' : ''} · ` : ''}บันทึกทุกการกระทำของทุกบทบาท แก้ไขไม่ได้</p>`;
}
function auditRows(rows) {
  return rows.map(a => `<div class="auditline"><span class="role-dot rc-${a.role}" title="${ROLE_LABEL[a.role] || ''}"></span><div><b>${esc(a.actor)}</b> ${esc(a.action)} ${a.detail ? '<span>' + esc(a.detail) + '</span>' : ''}<br><small class="mono">${fmtS(a.at)}</small></div></div>`).join('') || '<div class="hint">ยังไม่มีเหตุการณ์</div>';
}

/* ---------- Render ---------- */
/* ---------- บันทึก / สำรอง / กู้คืนข้อมูล ---------- */
/* ทุกการแก้ไขจบด้วย renderAll() จึงบันทึกที่นี่ที่เดียว */
let saveWarned = false;
function persist() {
  if (saveDb()) { saveWarned = false; return; }
  if (!saveWarned) { saveWarned = true; toast('บันทึกไม่สำเร็จ: พื้นที่ในเครื่องเต็ม — สำรองข้อมูลแล้วลบรูปที่ไม่จำเป็น'); }
}
/* เปิดหลายแท็บ: แท็บอื่นบันทึกแล้ว → โหลดใหม่ กันแท็บเก่าเขียนทับข้อมูลใหม่ */
addEventListener('storage', e => { if (e.key === DB_KEY) location.reload(); });

/* ปุ่มเปลี่ยนภาษา/โหมดสี: อยู่ในแถบหัวของหน้า ไม่ลอยทับเนื้อหา */
function toolBtns() {
  return `<button type="button" class="ftool" onclick="toggleLang()" aria-label="${lang === 'en' ? 'ภาษาไทย' : 'Switch to English'}" title="${lang === 'en' ? 'ภาษาไทย' : 'English'}">${lang === 'en' ? 'ไทย' : 'EN'}</button>
    <button type="button" class="ftool" onclick="setTheme(theme === 'dark' ? 'light' : 'dark')" aria-label="${theme === 'dark' ? 'โหมดกลางวัน' : 'โหมดกลางคืน'}" title="${theme === 'dark' ? 'กลางวัน' : 'กลางคืน'}">${ic(theme === 'dark' ? 'sun' : 'moon', 20, 1.8)}</button>`;
}
let lastShownTab = '';
let lastYsKey = '';
function renderAll() {
  persist();
  try { sessionStorage.setItem(TAB_KEY, tab); } catch { /* ใช้ไม่ได้ก็แค่เริ่มที่หน้าหลักหลังรีเฟรช */ }
  const u = currentUser;
  $('tabbar').hidden = !!joinCid || !u;
  if (joinCid || !u) { $('shell').className = 'shell joining'; $('fab').hidden = true; $('screen').innerHTML = `<div class="page">${resetToken ? renderReset() : joinCid ? renderJoin() : renderLogin()}</div>`; return; }
  $('shell').className = `shell role-${u.role}`;
  renderTabbar();
  const home0 = { customer: homeCustomer, technician: homeTech, team_leader: homeLead, admin: homeAdmin }[u.role];
  const home = wantsDash(u) ? (x => homeDash(x, home0(x))) : home0;   // แดชบอร์ดภาพรวม: ผู้ดูแลทุกคน + บัญชีหัวหน้าทีมใน DASH_EMAILS
  const screens = { home: () => home(u), tickets: renderTickets, mission: renderMission, partners: renderPartners, reports: renderReports, users: renderUsers, me: renderMe, settings: renderSettings, projects: renderProjects, line: renderLine, team: renderTeam, history: renderHistory };
  const enter = tab !== lastShownTab; lastShownTab = tab;   // แอนิเมชันเข้าหน้าเฉพาะตอนเปลี่ยนหน้า ไม่ใช่ทุกครั้งที่ระบบรีเฟรช
  $('screen').innerHTML = `<div class="page pg-${tab}${enter ? ' pg-enter' : swapAnim ? ' pg-swap' : ''}">${screens[tab]()}</div>`;
  swapAnim = false;
  /* แท็บประเภทบนสุดของหน้า (แจ้งเหตุ/MA/ร้องเรียน ฯลฯ) ย้ายขึ้นไปอยู่แถวเดียวกับปุ่มสร้างงาน */
  const phT = document.querySelector('#screen .page > .phead.notitle .ph-t'), topChips = document.querySelector('#screen .page > .tchips:not(.dim), #screen .page > .hm-main > .tchips:not(.dim)');
  if (phT && topChips && !phT.querySelector('.tchips')) { phT.appendChild(topChips); phT.closest('.phead')!.classList.add('has-chips'); }
  renderFab();
  if (sheetStack.length) renderSheet();
}
/* เมนูแบบพับ (ตัวกรองงาน / เมนูเพิ่มเติมของแดชบอร์ด): แตะที่อื่นแล้วปิดเอง */
document.addEventListener('click', e => { document.querySelectorAll('details.jf[open], details.rpt-more[open]').forEach(d => { if (!d.contains(e.target as Node)) d.removeAttribute('open'); }); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeTop();
  const tg = e.target as HTMLElement;
  if (e.key === 'Enter' && (tg.classList?.contains('tcard') || tg.classList?.contains('trow'))) tg.click();
  else if ((e.key === 'Enter' || e.key === ' ') && tg.getAttribute?.('role') === 'button' && tg.tagName !== 'BUTTON') { e.preventDefault(); tg.click(); }
  // กด Tab ในหน้าต่างป๊อปอัป: วนอยู่ภายในหน้าต่าง ไม่หลุดไปหน้าด้านหลัง
  if (e.key === 'Tab' && $('modal').classList.contains('open')) {
    const card = $('modalCard'), f = ([...card.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')] as HTMLElement[]).filter(x => x.offsetParent !== null), a = document.activeElement;
    if (!f.length) { e.preventDefault(); return; }
    if (!card.contains(a)) { e.preventDefault(); f[0].focus(); }
    else if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
applyTheme();
// เปิดหน้า: ถ้ายังมี session ที่ server ให้เข้าใช้งานต่อเลย ไม่งั้นแสดงหน้าเข้าสู่ระบบ
loadState().catch(() => {}).finally(() => {
  const jc = new URLSearchParams(location.search).get('join');
  if (resetToken && !currentUser) return renderAll();   // ลิงก์รีเซ็ตรหัสผ่านจากอีเมล
  if (jc && !currentUser) return pickJoin(jc);   // ลิงก์ชวนพนักงาน
  if (currentUser) { const saved = readTab(); if (saved && screensFor(currentUser).has(saved)) tab = saved; }
  renderAll();
  if (currentUser) {
    setTimeout(deliverNotifs, 600); syncPush();   // ไม่เด้งหน้าต่างชวนเปิดแจ้งเตือนเอง — ใช้แถบแจ้งด้านบนแทน (กดเปิดได้เมื่อพร้อม)
    const op = new URLSearchParams(location.search).get('open');
    if (op) { history.replaceState(null, '', location.pathname); openFromUrl(`/?open=${op}`); }
  }
});

/* กดปุ่ม: สั่นเบา ๆ บนมือถือ (รู้ว่ากดติดแล้ว) · กดค้างเกิน 0.35 วิ = ใส่คลาส is-hold ให้เห็นว่ากำลังกดค้าง */
(() => {
  const SEL = 'button,[role=button],.lnk,a[href],label.opt,.catpick label,.urg label,.kindpick label,summary,.tab,[onclick]:not(.modal-bg):not(.modal)';
  const RIP = '.btn,.fab,.tool-btn,.ar-chip,.theme-pick button,.ttabs button,.tchips button,.stars button';
  let held: Element | null = null, timer = 0;
  const clear = () => { clearTimeout(timer); held?.classList.remove('is-hold'); held = null; };
  document.addEventListener('pointerdown', e => {
    const el = (e.target as Element)?.closest?.(SEL) as HTMLButtonElement | null;
    if (!el || el.disabled || el.getBoundingClientRect().height > 320) return;
    if (e.pointerType === 'touch') try { navigator.vibrate?.(8); } catch { }
    clear(); timer = window.setTimeout(() => { held = el; el.classList.add('is-hold'); }, 350);
    const rp = (e.target as Element)?.closest?.(RIP) as HTMLElement | null;
    if (rp && !(rp as HTMLButtonElement).disabled && getComputedStyle(rp).overflow === 'hidden' && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const b = rp.getBoundingClientRect(), d = Math.max(b.width, b.height) * 2, s = document.createElement('span');
      s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - b.left - d / 2}px;top:${e.clientY - b.top - d / 2}px`;
      rp.appendChild(s); setTimeout(() => s.remove(), 650);
    }
  }, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'dragstart', 'scroll']) document.addEventListener(t, clear, { passive: true, capture: true });
})();

/* ความสูงหน้าจอจริงของมือถือ: บางเบราว์เซอร์ (เช่น Samsung Internet) นับ 100vh รวมพื้นที่แถบเครื่องมือที่ซ่อนอยู่ ทำให้แถบเมนูล่างจมลงใต้ขอบจอ
   → ตั้งความสูงจาก innerHeight จริง แล้วอัปเดตทุกครั้งที่ขนาดจอเปลี่ยน */
(function setAppHeight() {
  // คอม: html ถูกย่อด้วย zoom .9 → หน่วย px ในหน้าเล็กลงตาม ต้องหารด้วย zoom ไม่งั้นแอปสูงแค่ 90% ของจอ (มีแถบขาวด้านล่าง)
  /* คีย์บอร์ดมือถือเปิด (กำลังพิมพ์ + พื้นที่มองเห็นเตี้ยลงมาก): ไม่ย่อความสูงแอปตาม — เดิมแอปหดเหลือครึ่งจอแล้ว iOS เลื่อนหน้าลง
     ช่องที่กำลังพิมพ์จึงหลุดไปอยู่ใต้ส่วนที่หด (เห็นแต่พื้นที่ว่าง ไม่เห็นข้อความที่พิมพ์) */
  const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && !/^(checkbox|radio|button|submit|file|range|color)$/.test((a as HTMLInputElement).type || ''); };
  const apply = () => {
    const vv = window.visualViewport?.height || 0, ih = window.innerHeight || 0;
    if (typing() && vv && ih && vv < ih * 0.8 && matchMedia('(pointer:coarse)').matches) return;
    const h = vv || ih, z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; if (h > 0) document.documentElement.style.setProperty('--app-h', Math.round(h / z) + 'px');
  };
  apply();
  /* แตะช่องพิมพ์บนมือถือ: รอคีย์บอร์ดขึ้น แล้วเลื่อนช่องนั้นมาอยู่กลางพื้นที่ที่มองเห็น */
  document.addEventListener('focusin', e => {
    const el = e.target as HTMLElement; if (!matchMedia('(pointer:coarse)').matches || !typing() || el.closest('#sigwrap')) return;
    setTimeout(() => {
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect(), vv = window.visualViewport, top = vv?.offsetTop || 0, h = vv?.height || window.innerHeight;
      if (r.top < top + 8 || r.bottom > top + h - 8) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 320);
  });
  document.addEventListener('focusout', () => setTimeout(apply, 350));   // คีย์บอร์ดปิด → คืนความสูงจริง
  window.addEventListener('resize', apply); window.addEventListener('orientationchange', () => setTimeout(apply, 250));
  window.visualViewport?.addEventListener('resize', apply);
  window.addEventListener('pageshow', apply); document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
})();

/* ไม่แสดงแถบเลื่อน: ถ้ายังมีข้อมูลอยู่ด้านบน/ล่าง ขึ้นสามเหลี่ยมเล็ก ▲ ▼ ที่มุมขวาของกล่องแทน (ไม่รับการแตะ ไม่บังเนื้อหา)
   กล่องหลักก่อน (หน้าต่าง · แผ่นรายละเอียด · หน้า) แล้วค่อยกล่องย่อย · ตัวชี้ที่จะไปซ้อนกับอันที่วางแล้วจะไม่แสดง · หารด้วย zoom ของจอคอม */
(() => {
  const SEL = '.modal-card,.sheet-body,.scroll,.ag-scroll,.tech-opts,.opts.compact,.paylist-box,.ar-list,.rd-list,.nv-sc,.combo-list,.dm-msgs,.dm-full>.dm-list,.thread,.doc-scroll,.jf-panel';
  const HSEL = '.ttabs,.tchips,.lt-views,.hk-pipe,.ht-row,.rpt-nav,.phead .tiles,.hd-tiles .tiles,.ys-tabs';
  const map = new Map<HTMLElement, [HTMLElement, HTMLElement]>();
  const mk = cls => { const b = document.createElement('i'); b.className = 'sh-ind ' + cls; b.setAttribute('aria-hidden', 'true'); document.body.appendChild(b); return b; };
  let raf = 0;
  const upd = () => {
    raf = 0;
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const modalOpen = document.getElementById('modal')?.classList.contains('open'), sheetOpen = document.getElementById('sheet')?.classList.contains('open');
    const bar = document.querySelector<HTMLElement>('.tabbar'), barR = bar && getComputedStyle(bar).position !== 'relative' ? bar.getBoundingClientRect() : null;
    const live = [...document.querySelectorAll<HTMLElement>(SEL)], liveSet = new Set(live), placed: [number, number][] = [];
    for (const [el, [u, d]] of map) if (!liveSet.has(el)) { u.remove(); d.remove(); map.delete(el); }
    const put = (ind: HTMLElement, on: boolean, x: number, y: number) => {
      if (on && placed.some(([px, py]) => Math.abs(px - x) < 26 && Math.abs(py - y) < 26)) on = false;
      ind.classList.toggle('on', on); if (!on) return;
      placed.push([x, y]); ind.style.left = x / z + 'px'; ind.style.top = y / z + 'px';
    };
    for (const el of live) {
      let p = map.get(el); if (!p) { p = [mk('up'), mk('dn')]; map.set(el, p); }
      const [u, d] = p, r0 = el.getBoundingClientRect();
      /* ส่วนที่มองเห็นจริงของกล่อง = ตัดด้วยกล่องแม่ที่เลื่อนได้/ตัดขอบ (เช่นกล่องแชทในแผงรายละเอียด) — เดิมตัดแค่ขอบจอ
         ตัวชี้จึงไปลอยบนแถบหัวแผง (ทับปุ่ม) หรือใต้ขอบล่างของแผงเมื่อกล่องเลื่อนออกไปครึ่งหนึ่ง */
      let vt = Math.max(r0.top, 0), vb = Math.min(r0.bottom, innerHeight);
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ov = getComputedStyle(a).overflowY; if (ov === 'visible') continue;
        const ar = a.getBoundingClientRect(); vt = Math.max(vt, ar.top); vb = Math.min(vb, ar.bottom);
      }
      const r = { top: vt, bottom: vb, left: r0.left, right: r0.right, width: r0.width, height: vb - vt };
      const top = modalOpen ? !!el.closest('#modal') : sheetOpen ? !!el.closest('#sheet,#modal') : true;
      const shown = top && r.height > 40 && r0.height > 60 && r.width > 60 && r.bottom > 0 && r.top < innerHeight && !el.closest('[aria-hidden="true"],[hidden]') && el.scrollHeight > el.clientHeight + 2;
      if (!shown) { u.classList.remove('on'); d.classList.remove('on'); continue; }
      const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0, rest = el.scrollHeight - el.scrollTop - el.clientHeight;
      let bottom = Math.min(r.bottom, innerHeight);
      const foot = el.querySelector<HTMLElement>('.rfm-foot,.stick-act'), fr = foot?.getBoundingClientRect();   // ปุ่มติดล่างในหน้าต่าง: วางตัวชี้ไว้เหนือปุ่ม
      if (fr && fr.height && fr.top > r.top && fr.top < bottom) bottom = fr.top;
      if (barR && barR.height && barR.top < bottom && barR.bottom >= bottom - 2 && barR.left < r.right && barR.right > r.left) bottom = barR.top;   // แถบเมนูล่างมือถือทับกล่อง
      // แชทงาน LINE บนคอม: มุมขวาบนมีเอไอลอยอยู่ → ตัวชี้ของกล่องแชทไปไว้กลางแทน (ไม่ทับหุ่นยนต์)
      const aiF = el.classList.contains('thread') ? el.parentElement?.querySelector<HTMLElement>('.lk-ai-float') : null;
      const x = aiF && aiF.offsetParent ? r.left + r.width / 2 : r.right - 12;
      put(u, el.scrollTop > 4, x, r.top + 6);
      put(d, rest > Math.max(4, pad - 8), x, bottom - 12);
    }
    /* แถบเลื่อนแนวนอน (แท็บ · ปุ่มชิป): ด้านที่ยังมีปุ่มต่อ = ขอบจาง บอกว่าปัดได้ */
    for (const el of document.querySelectorAll<HTMLElement>(HSEL)) {
      const more = el.scrollWidth > el.clientWidth + 2, l = more && el.scrollLeft > 2, r = more && el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      const v = l && r ? 'lr' : l ? 'l' : r ? 'r' : '';
      if ((el.dataset.ovx || '') !== v) { if (v) el.dataset.ovx = v; else delete el.dataset.ovx; }
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(upd); };
  document.addEventListener('scroll', kick, true);
  window.addEventListener('resize', kick);
  new MutationObserver(kick).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden', 'open'] });
  document.addEventListener('transitionend', kick, true);
  setInterval(kick, 1500);
})();
