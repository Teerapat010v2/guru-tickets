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
  if ($('modal').classList.contains('open')) return $('trBack') ? trashList() : closeModal();   // รายละเอียดในถังขยะ: ถอยกลับไปตารางก่อน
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

// เบี้ยเลี้ยง/ค่างาน: บาทเต็ม 0–1,000,000 · มีทศนิยมไม่ส่ง (server ปัดเศษเอง เช่น 250.5 → 251 = เงินคลาดโดยไม่มีใครเห็น)
const isWholeBaht = (v: string) => { const n = Number(v); return v.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 1000000; };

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

