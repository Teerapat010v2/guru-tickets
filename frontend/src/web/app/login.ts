/* ---------- เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน (ตรวจที่ server) ---------- */
/* หน้าลูกค้า / หน้าเจ้าหน้าที่ ต่างกันแค่ข้อความ — ทุกบัญชีเข้าได้จากทั้งสองหน้า */
let login = { id: '', staff: false };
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
/* งาน MA = ค่า On-site ของบริษัท (มี tk.fee = ค่าที่ตรึงไว้ก่อนบริษัทเปลี่ยนเรต หรือที่ผู้ดูแลแก้) · งานอื่น (แจ้งเหตุ/ทิกเก็ต) = ที่แอดมินระบุเองรายงาน (ไม่ระบุ = ไม่มีเบี้ยเลี้ยง) */
const jobFee = tk => isMAJob(tk) ? (tk.mode === 'remote' ? null : tk.fee != null ? tk.fee || null : siteOf(tk)?.onsiteFee > 0 ? siteOf(tk).onsiteFee : customers[tk.customer]?.onsiteFee > 0 ? customers[tk.customer].onsiteFee : null) : (tk.fee > 0 ? tk.fee : null);   // งานบริการ: ยอดที่แอดมินระบุ นับเสมอ (ไม่ผูกกับรูปแบบงาน)
const techsOf = tk => tk.techs?.length ? tk.techs : tk.assignee ? [tk.assignee] : [];
const techLoad = id => tickets.filter(t => techsOf(t).includes(id) && isOpen(t)).length;
/* งานเสร็จ = ทุกงานที่ปิดแล้ว (รวม LINE) ตรงกับแท็บ เสร็จแล้ว */
const techStats = id => { const done = tickets.filter(t => !isOpen(t) && workOf(t, id)); return { open: techLoad(id), done: done.length, avg: avgRating(done) }; };
/* ยอดเดือนของช่าง: งานที่ออกใบรายงานในเดือนนั้น · เบี้ยเลี้ยง = ค่า On-site ของบริษัท ต่อครั้งที่ไปหน้างาน (ช่างทุกคนในงานได้เต็มจำนวน) · ระยะทาง = กม. ในใบรายงาน (ทุกคนนับเท่ากัน) */
const ymOf = d => new Date(d).toLocaleDateString('sv').slice(0, 7);
/* งานที่นับให้ช่างคนนี้: อยู่ในทีมของงาน (หรือเป็นคนออกใบรายงาน) และแอดมินไม่ได้เอางานนี้ออกจากประวัติ/ยอดเงินของช่างคนนั้น */
const isExcl = (t, id) => (t.excl || []).includes(id);
const workOf = (t, id) => !isExcl(t, id) && (techsOf(t).includes(id) || (!techsOf(t).length && t.report?.by === id));
let payYm = '';   // เดือนที่เลือกดูยอด (YYYY-MM) ว่าง = เดือนนี้
const curYm = () => new Date().toLocaleDateString('sv').slice(0, 7);
function setPayMonth(delta) {
  const [y, m] = (payYm || curYm()).split('-').map(Number), d = new Date(y, m - 1 + delta, 1), n = d.toLocaleDateString('sv').slice(0, 7);
  payYm = n > curYm() ? curYm() : n;   // ดูอนาคตไม่ได้
  renderAll(); if (sheetStack.length) renderSheet();
}
