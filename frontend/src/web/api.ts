/* เชื่อมฐานข้อมูลจริงผ่าน backend (/api) — งาน ลูกค้า สถานที่ และผู้ใช้ มาจาก server เท่านั้น
   ทุกการแก้ไขส่งไปให้ server ตรวจสิทธิ์และบันทึก แล้วโหลดข้อมูลชุดใหม่กลับมาวาดหน้าจอ */

// ข้อความเมื่อ server ปฏิเสธ (รหัสตรงกับที่ backend/server.js ส่งกลับ)
const API_ERR = {
  invalid_email: 'อีเมลไม่ถูกต้อง (เช่น name@company.com)',
  invalid_password: 'กรุณากรอกรหัสผ่าน',
  bad_credentials: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  not_signed_in: 'หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบใหม่',
  forbidden: 'ไม่มีสิทธิ์ทำรายการนี้',
  not_yours: 'ขั้นตอนนี้คนอื่นติ๊กไว้ — เฉพาะคนที่ติ๊กเสร็จเท่านั้นยกเลิกหรือแก้เวลาได้',
  not_found: 'ไม่พบข้อมูลนี้ (อาจถูกลบหรือย้ายไปแล้ว)',
  status_changed: 'สถานะงานเปลี่ยนไปแล้ว — ข้อมูลล่าสุดแสดงอยู่บนจอ',
  resolution_required: 'กรุณาบันทึก "การแก้ไขปัญหา" ก่อนปิดงาน (อย่างน้อย 5 ตัวอักษร)',
  migration_046_required: 'ระบบยังไม่พร้อมบันทึกการแก้ไขปัญหา (ผู้ดูแลต้องรัน migration 046)',
  use_resolve: 'กรุณาใช้ปุ่มทำเสร็จ (ต้องกรอกใบรายงาน)',
  has_report: 'ลบไม่ได้ — งานนี้มีใบรายงานแล้ว (เป็นหลักฐานที่ส่งลูกค้า)',
  company_removed: 'บริษัทของคุณถูกลบออกจากระบบ — ติดต่อ Guru IT Solution', company_trashed: 'กู้คืนบริษัทของงานนี้ก่อน แล้วค่อยกู้คืนงาน',
  ai_file_invalid: 'ใส่ชื่อไฟล์และเนื้อหาให้ครบ (เนื้อหาไม่เกิน 60,000 ตัวอักษร)', ai_file_no_topic: 'ยังไม่มีหัวข้อที่เอไอใช้ได้ แต่ละเรื่องต้องขึ้นต้นด้วย ## ตามด้วยอาการ',
  ai_file_changed: 'มีคนแก้ไฟล์นี้ไปก่อนแล้ว คัดลอกข้อความของคุณไว้ แล้วเปิดไฟล์ใหม่', ai_rules_too_long: 'กฎของทีมรวมกับสกิลที่ใช้ทุกครั้ง ยาวเกิน 1,500 ตัวอักษร ย่อหรือลบบางข้อก่อน', ai_skill_too_long: 'สกิลที่ใส่คำไว้ ยาวได้ไม่เกิน 1,000 ตัวอักษร', ai_word_missing: 'ใส่คำที่ให้จับอย่างน้อย 1 คำ', ai_word_broad: 'มีคำที่กว้างเกินไป (เช่น ค่ะ สวัสดี หรือตัวอักษรเดียว) เอไอจะเงียบแทบทุกแชท ใช้คำที่เจาะจงกว่านี้', ai_files_full: 'พื้นที่เก็บไฟล์ของเอไอเต็ม ลดขนาดไฟล์บางไฟล์ก่อน',
  ai_unavailable: 'เอไอร่างคำตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง',
  invalid_amount: 'จำนวนเงินไม่ถูกต้อง', need_photo: 'ต้องแนบรูปสลิปเป็นหลักฐาน', invalid_ticket: 'งานที่เลือกไม่ถูกต้อง', invalid_status: 'สถานะไม่ถูกต้อง',
  not_trashed: 'รายการนี้ไม่ได้อยู่ในถังขยะ', already_trashed: 'บริษัทนี้อยู่ในถังขยะแล้ว', confirm_mismatch: 'พิมพ์ชื่อไม่ตรง ลบไม่สำเร็จ',
  invalid_assignee: 'มอบหมายช่างคนนี้ไม่ได้ — บัญชีอาจถูกปิดหรืออยู่ทีมอื่น (งานช่าง/บริการมอบได้ช่าง 1 คน)', duplicate: 'บันทึก OT ของวันและงานนี้ไว้แล้ว',
  invalid_text: 'กรุณาพิมพ์ข้อความ (ยาวไม่เกิน 2,000 ตัวอักษร)',
  invalid_hours: 'จำนวนชั่วโมงไม่ถูกต้อง (0–999)',
  tech_job_summary: 'งานช่าง: เขียนว่าทำอะไรบ้าง (อย่างน้อย 10 ตัวอักษร)',
  tech_job_photos: 'งานช่าง: ต้องเพิ่มรูปถ่ายอย่างน้อย 2 รูป',
  invalid_request: 'คำขอไม่ถูกต้อง ลองใหม่อีกครั้ง',
  tech_job_branch: 'งานช่าง: กรุณาเลือกสาขา',
  invalid_name: 'กรุณากรอกชื่อ (ไม่เกิน 100 ตัว)',
  too_many: 'เพิ่มได้สูงสุด 500 รายการต่อคน — ลบรายการเก่าที่ไม่ใช้ก่อน',
  file_too_large: 'ไฟล์ใหญ่เกิน 50 MB — ใช้ลิงก์ Google Drive/OneDrive แทน',
  duplicate_name: 'มีชื่อนี้อยู่แล้ว — ใช้ชื่ออื่น',
  invalid_signature: 'กรุณาเซ็นชื่อในกรอบก่อน',
  invalid_score: 'กรุณาเลือกคะแนน 1–5',
  already_rated: 'งานนี้ให้คะแนนไปแล้ว',
  invalid_role: 'บทบาทไม่ถูกต้อง',
  invalid_phone: 'เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)',
  invalid_new_password: 'รหัสผ่านต้องยาว 8–200 ตัว',
  password_same: 'รหัสผ่านใหม่ต้องไม่ซ้ำรหัสผ่านเดิม',
  invalid_company: 'กรุณาเลือกบริษัท',
  invalid_site: 'สถานที่ไม่ถูกต้อง — เลือกสถานที่ของบริษัทนี้ หรือกรอกชื่อและที่อยู่ให้ครบ',
  ma_duplicate: 'บริษัทนี้มีตาราง MA วันเดียวกันที่สถานที่นี้อยู่แล้ว — พักหรือลบตารางเดิมก่อน',
  invalid_fee: 'ค่าเบี้ยเลี้ยงต้องเป็นจำนวนเต็มบาท (0–1,000,000) หรือเว้นว่างไว้',
  invalid_map_url: 'ลิงก์แผนที่ไม่ถูกต้อง — ต้องขึ้นต้นด้วย https:// (คัดลอกจากปุ่มแชร์ใน Google Maps) หรือเว้นว่างไว้',
  self_lockout: 'เปลี่ยนบทบาทหรือปิดบัญชีของตัวเองไม่ได้',
  email_taken: 'อีเมลนี้มีบัญชีอยู่แล้ว',
  invalid_subject: 'กรุณากรอกหัวข้อ (ไม่เกิน 120 ตัว)',
  invalid_category: 'กรุณาเลือกประเภทปัญหา',
  invalid_priority: 'กรุณาเลือกความสำคัญ',
  pending_approval: 'บัญชีนี้รอตัวแทนบริษัทยอมรับก่อน — ติดต่อตัวแทนของบริษัทคุณ',
  join_pending: 'อีเมลหรือเบอร์นี้ส่งคำขอแล้ว รอตัวแทนบริษัทยอมรับ',
  join_busy: 'มีคำขอค้างอยู่มากเกินไป ลองใหม่ภายหลัง',
  too_many_attempts: 'ใส่รหัสผิดหลายครั้ง — ติดต่อผู้ดูแลระบบเพื่อรีเซ็ต แล้วลองใหม่',
  mail_off: 'ระบบยังส่งอีเมลเองไม่ได้ (ยังไม่ได้ตั้งค่า SMTP)',
  no_plan: 'งานนี้ยังไม่มีวันและเวลานัด',
  no_assignee: 'งานนี้ยังไม่ได้มอบหมายช่าง',
  no_recipient: 'ยังไม่มีอีเมลของหัวหน้าพนักงานหรือบริษัทนี้ — เพิ่มอีเมลที่หน้าบริษัทลูกค้าก่อน',
  mail_failed: 'ส่งอีเมลไม่สำเร็จ ลองใหม่ภายหลัง หรือตรวจการตั้งค่า SMTP',
  invalid_reset_token: 'ลิงก์รีเซ็ตไม่ถูกต้องหรือหมดอายุ/ใช้ไปแล้ว — ขอลิงก์ใหม่จากหน้าเข้าสู่ระบบ',
  invalid_day: 'วันที่ของเดือนต้องเป็น 1–31',
  line_not_configured: 'ยังไม่ได้ตั้งค่า LINE ในระบบ (ผู้ดูแลต้องใส่ LINE_CHANNEL_TOKEN ใน backend/.env)',
  migration_needed: 'ฟีเจอร์นี้ยังใช้ไม่ได้ — ต้องอัปเดตฐานข้อมูลก่อน (แจ้งผู้ดูแลระบบ)',
  wrong_password:'รหัสผ่านปัจจุบันไม่ถูกต้อง',
  invalid_photo:'รูปไม่ถูกต้องหรือใหญ่เกินไป',
  invalid_date: 'วันที่ไม่ถูกต้อง',
  invalid_time: 'เวลาไม่ถูกต้อง (เช่น 09:00)',
  invalid_range: 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม',
  already_taken: 'มีคนรับงานนี้ไปแล้ว',
  invalid_chat_link: 'ลิงก์ห้องแชทไม่ถูกต้อง — ต้องเป็น https://chat.line.biz/U…/chat/…',
  invalid_mode: 'เลือกได้แค่ ลงพื้นที่ หรือ รีโมท',
};

// เรียก API (มี body = POST) · คืนข้อมูลที่ได้ หรือโยน Error ที่มีข้อความภาษาไทยพร้อมแสดง
/* ตัวบอกว่ากำลังติดต่อเซิร์ฟเวอร์: เซิร์ฟเวอร์อยู่ไกล/ปลุกจากหลับ ตอบช้าได้หลายวินาที — แถบบนสุดขึ้นถ้ารอเกิน 150 มิลลิวินาที (การเช็กข้อมูลใหม่เบื้องหลังไม่นับ) */
let netBusy = 0, netTimer: any = null;
const netStart = () => { if (++netBusy === 1) netTimer = setTimeout(() => document.documentElement.classList.add('net-busy'), 150); };
const netEnd = () => { if (--netBusy <= 0) { netBusy = 0; clearTimeout(netTimer); document.documentElement.classList.remove('net-busy'); } };
async function api(path: string, body?: any): Promise<any> {
  const track = path !== '/rev'; if (track) netStart();
  try { return await apiRaw(path, body); } finally { if (track) netEnd(); }
}
async function apiRaw(path: string, body?: any): Promise<any> {
  let r: Response;
  try {
    r = await fetch(`/api${path}`, body === undefined ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('ติดต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจการเชื่อมต่อ แล้วลองอีกครั้ง');
  }
  let d: any = {};
  try { d = JSON.parse(await r.text() || '{}', reviveDates); } catch { /* ตอบไม่ใช่ JSON */ }
  if (r.ok) return d;
  // session หมดอายุระหว่างใช้งาน: กลับไปหน้าเข้าสู่ระบบ
  if (r.status === 401 && currentUser) { clearData(); currentUser = null; closeModal(); closeSheet(); renderAll(); toast(API_ERR.not_signed_in); }
  const err: any = new Error(API_ERR[d.error] || 'ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง');
  err.code = d.error; err.existing = d.existing;   // email_taken: เจ้าของอีเมลเดิม (ผู้ดูแล/หัวหน้าทีมเห็น)
  throw err;
}

function clearData() {
  for (const o of [users, customers]) for (const k of Object.keys(o)) delete o[k];
  partners = []; assets = []; maDue = []; maCust = []; tickets = []; auditLog = []; joinRequests = []; projects = []; notifs = [];
}

// โหลดข้อมูลทั้งหมดที่ผู้ใช้คนนี้เห็นได้ แล้วแทนที่ของเดิม (ยังไม่เข้าสู่ระบบ = โยน Error)
let mailGateOn = false, partners = [], assets = [];   // assets = อินเวนเทอรี่อุปกรณ์ของบริษัทลูกค้า   // partners = ผู้นำงานมาให้ (เฉพาะผู้ดูแล/หัวหน้าทีมได้รับ)
async function loadState() {
  const s: any = await api('/state');
  clearData();
  branches = s.branches ?? [];   // สาขา (migration 045)
  dmUnread = s.dmUnread || 0; lineOk = !!s.lineOk; mailGateOn = !!s.mailGate; lineChatBase = s.lineChat || ''; partners = s.partners ?? []; assets = s.assets ?? []; maDue = s.maDue ?? []; maCust = s.maCust ?? [];   // เปิดเมื่อรัน migration 008 แล้ว
  Object.assign(users, s.users);
  Object.assign(customers, s.customers);
  tickets = s.tickets;
  auditLog = s.audit;
  joinRequests = s.joinRequests;
  projects = s.projects.map(p => ({ ...p, due: new Date(p.due + 'T17:00'), createdAt: new Date(p.createdAt) }));
  notifs = s.notifs.map(n => ({ ...n, at: new Date(n.at) }));
  currentUser = users[s.me] || null;
  /* รูปที่ยังไม่มีมีหลายรูป (เปิดแอป/เข้าสู่ระบบ = รูปทั้งหมดหลายสิบ MB → มือถือค้างที่หน้าโครงกระดูก):
     วาดหน้าก่อน รูปโหลดเบื้องหลังแล้ววาดซ้ำ · รูปใหม่ไม่กี่รูป (เพิ่งส่ง/ซิงก์) ยังรอให้ขึ้นพร้อมหน้าเหมือนเดิม */
  if (s.photoIds.filter(id => !PHOTOS[id]).length <= 12) return loadPhotos(s.photoIds);
  loadPhotos(s.photoIds).then(() => {
    if (!currentUser) return;
    const a = document.activeElement as HTMLInputElement;
    if (a?.matches?.('input,textarea,select') && (a.value || a.type === 'password')) syncPending = true;   // กำลังพิมพ์: วาดตอนออกจากช่อง
    else { renderAll(); renderSheet(); }
  });
}

// รูปจากเซิร์ฟเวอร์: โหลดเฉพาะรหัสที่ยังไม่มีในหน่วยความจำ แล้วเก็บใน PHOTOS เหมือนรูปที่เพิ่งแนบ (รูปที่โหลดไม่ได้ข้ามไป)
const photoLoading = new Set();   // รูปที่กำลังโหลดอยู่ — ซิงก์รอบถัดไประหว่างโหลดเบื้องหลังไม่โหลดซ้ำ
async function loadPhotos(ids) {
  await Promise.all(ids.filter(id => !PHOTOS[id] && !photoLoading.has(id)).map(async id => {
    photoLoading.add(id);
    try {
      const r = await fetch(`/api/photos/${encodeURIComponent(id)}`);
      if (!r.ok) return;
      const blob = await r.blob();
      PHOTOS[id] = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
    } catch { /* รูปเดียวโหลดไม่ได้ ไม่ทำให้ข้อมูลทั้งหน้าโหลดไม่ขึ้น */ } finally { photoLoading.delete(id); }
  }));
}


// ส่งคำสั่งแก้ไข แล้วโหลดข้อมูลล่าสุด · ไม่สำเร็จ: แสดงสาเหตุในช่อง errId (ถ้ามี) หรือ toast แล้วคืน null
async function call(path: string, body?: any, errId?: string) {
  try {
    const d = await api(path, body);
    await loadState();
    return d;
  } catch (e) {
    if (errId && $(errId) && e.existing) $(errId).innerHTML = emailTakenHtml(e.existing);
    else if (errId && $(errId)) $(errId).textContent = e.message; else toast(e.message);
    // ข้อมูลบนจอเก่าไปแล้ว (เช่น คนอื่นเปลี่ยนสถานะก่อน) — โหลดใหม่ให้ตรงกับ server
    if (currentUser) await loadState().then(renderAll, () => {});
    return null;
  }
}

/* ข้อมูลใหม่โดยไม่ต้องรีเฟรช (แชท สถานะงาน): ถามเลขแก้ไขล่าสุดของ server ทุก 3 วินาทีขณะเปิดหน้านี้อยู่ เปลี่ยนเมื่อไรก็โหลดข้อมูลใหม่
   ถ้ากำลังพิมพ์อยู่จะไม่วาดหน้าทับ (ข้อความที่พิมพ์ค้างไม่หาย) แล้ววาดใหม่ตอนออกจากช่องพิมพ์ */
let syncRev = null, syncPending = false;
async function syncTick() {
  if (!currentUser) { syncRev = null; return; }   // แท็บเบื้องหลังก็ต้องเช็ก — งานที่มอบหมายต้องเด้งทันที
  try {
    const { rev } = await api('/rev');
    if (syncRev === null) { syncRev = rev; return; }
    if (rev === syncRev) return;
    syncRev = rev;
    await loadState();
    const a = document.activeElement as HTMLInputElement;
    if (a?.matches?.('input,textarea,select') && (a.value || a.type === 'password')) syncPending = true; else renderAll();
    dmRefresh();      // แชทส่วนตัวที่เปิดอยู่เห็นข้อความใหม่ทันที
    mailGateSoon();   // ลูกค้าเซ็น/ให้คะแนนแล้ว → เด้งให้ส่งอีเมลต่อ
    deliverNotifs();  // เดิมเด้งเฉพาะตอนเข้าระบบ ทำให้งานที่มอบหมายระหว่างใช้งานไม่เด้ง
  } catch { /* ออฟไลน์/หมดอายุ: รอบหน้าลองใหม่ */ }
}
setInterval(syncTick, 3000);

/* หน้าเว็บที่เปิดค้างไว้ใช้โค้ดเก่า: ตรวจเวอร์ชันใหม่เป็นระยะและตอนกลับมาที่แท็บ แล้วโหลดใหม่ให้เอง (ตอนไม่ได้พิมพ์อะไรอยู่) หรือขึ้นแถบให้กดอัปเดต */
const curVer = () => document.querySelector<HTMLScriptElement>('script[src*="app.js"]')?.src.split('?v=')[1] || '';
let updAsked = false;
async function checkUpdate() {
  try {
    const t = await (await fetch('/', { cache: 'no-store' })).text(), nv = /js\/app\.js\?v=(\d+)/.exec(t)?.[1];
    if (!nv || nv === curVer()) { try { sessionStorage.removeItem('gitsd-upd'); } catch {} return; }
    if (updAsked || +nv < +curVer()) return;   // เซิร์ฟเวอร์ตอบหน้าที่เก่ากว่า (กำลังอัปเดต/หน้าสำรองของ Cloudflare) = ไม่โหลดตาม
    // กันโหลดซ้ำวนไม่จบ (เช่น ระหว่างอัปเดตเซิร์ฟเวอร์): โหลดใหม่อัตโนมัติได้ไม่เกิน 3 ครั้งต่อ 2 นาที
    let n = 0; try { const r = JSON.parse(sessionStorage.getItem('gitsd-upd') || '{}'); n = Date.now() - (r.t || 0) < 120000 ? r.n || 0 : 0; } catch {}
    if (n >= 3) return;
    const a = document.activeElement as HTMLInputElement, typing = a?.matches?.('input,textarea,select') && a.value;
    if (!typing && !$('modal').classList.contains('open')) { try { sessionStorage.setItem('gitsd-upd', JSON.stringify({ n: n + 1, t: Date.now() })); } catch {} location.reload(); return; }
    updAsked = true; toast('มีเวอร์ชันใหม่ — แตะที่นี่เพื่ออัปเดต', 60000, () => location.reload());
  } catch { /* ออฟไลน์: รอบหน้า */ }
}
// ตรวจตอนเปิดหน้า (หน้าเก่าจากแคช/Cloudflare = โหลดหน้าใหม่ทันที) · ทุก 1 นาที · ตอนกลับมาที่แท็บ/ย้อนกลับมาหน้านี้
setTimeout(checkUpdate, 1500);
setInterval(checkUpdate, 60000);
window.addEventListener('pageshow', e => { if (e.persisted) checkUpdate(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
document.addEventListener('focusout', () => { if (syncPending) { syncPending = false; setTimeout(renderAll, 0); } });
