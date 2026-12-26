/* ---------- หน้า "ฉัน": โปรไฟล์ · โหมดสี · ตั้งค่า ---------- */
/* ยอดรวมของช่างตั้งแต่ 27 เดือนที่แล้วถึงวันนี้ (เบี้ยเลี้ยง + OT ที่อนุมัติแล้ว) แสดงเล็ก ๆ มุมขวาบนของหน้า ฉัน */
let myOt = { uid: '', key: '', amt: 0, busy: false };
async function ensureMyOt() {
  const u = currentUser, [f, e] = payDef(), key = `${f}|${e}`; if (!u || u.role !== 'technician') return;
  if (myOt.busy || (myOt.uid === u.id && myOt.key === key)) return;
  myOt.busy = true;
  let amt = 0;
  try { const ds = await Promise.all([f, e].map(d => api(`/overtime?ym=${d.slice(0, 7)}`))); amt = ds.flatMap(d => d.items).filter(o => o.user === u.id && o.status === 'approved' && o.date >= f && o.date <= e).reduce((a, o) => a + o.amount, 0); } catch { /* ยังไม่ได้รัน migration OT → นับเป็น 0 */ }
  myOt = { uid: u.id, key, amt, busy: false }; renderAll();
}
/* หน้า ฉัน (ช่าง): ส่วนเงินพับไว้เป็นแถวหัวข้อ + ยอดสั้น ๆ ไม่ให้รก · แตะเพื่อขยาย (จำการพับ/ขยายไว้ในเครื่อง) */
const meFold = (key: string, html: string, sub = '') => {
  const m = html.match(/^\s*<h4 class="sec-h">([\s\S]*?)<\/h4>/);
  return fold(key, `${m ? m[1] : ''}${sub ? ` <small class="me-fsub">${sub}</small>` : ''}`, m ? html.slice(m[0].length) : html, { start: 'closed' });
};
function meMoneyFolds(u) {
  ensureMyOt(); ensureOts(); ensureClaims();
  const o = otOf(u.id), pend = claimSum(u.id, ['pending']);
  return fold('me-pay', `ยอดเงินของฉัน <small class="me-fsub">รวม ${payDefDay()} – วันนี้ ฿${num(defAll(u).total)}</small>`, payRangeCard(u.id), { start: 'closed' })
    + meFold('me-pj', projHistoryCard(u.id))
    + meFold('me-ot', otCard(), `${o.n} ครั้ง · ฿${num(o.amt)}${o.pend ? ` · รออนุมัติ ${o.pend}` : ''}`)
    + meFold('me-claim', claimCard(), pend ? `รออนุมัติ ฿${num(pend)}` : '');
}
/* ยอดรวมช่วงเริ่มต้น (27 เดือนที่แล้ว–วันนี้) = ทุกงาน: MA + โปรเจกต์ + งานบริการ + OT ที่อนุมัติ (ตัวคำนวณเดียวกับการ์ดยอดเงินและหน้าแอดมิน) */
const defAll = u => { const [f, e] = payDef(); return techPay(u.id, f, e, ALL_TYPES, { n: 0, amt: myOt.uid === u.id && myOt.key === `${f}|${e}` ? myOt.amt : 0 }); };
const payDefDay = () => new Date(payDef()[0] + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
function monthTotalChip(u) {
  ensureMyOt();
  const m = defAll(u), ot = m.ot ? m.ot.amt : 0;
  return `<span class="mtot" title="MA ${num(m.ma.fee)} + โปรเจกต์ ${num(m.pj.total)} + งานช่าง/บริการ ${num(m.sv.fee)} + OT ${num(ot)} บาท" aria-label="ยอดเงินรวม ${payDefDay()} ถึงวันนี้ ${num(m.total)} บาท"><small>รวม ${payDefDay()} – วันนี้</small><b>฿${num(m.total)}</b></span>`;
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
    u.role === 'admin' ? meAct('doc', 'รายงานยอดเงิน', 'openPayBoard()') : '',
    meAct('trash', 'ถังขยะ', 'openTrash()')]) : '';
  const acct = meActs('บัญชี', [meAct('lock', 'เปลี่ยนรหัสผ่าน', 'openPassword()'), meAct('logout', 'ออกจากระบบ', 'logout()')]);
  return pageHead('ฉัน', '', tech ? monthTotalChip(u) : '') + (tech ? payDueBar(u.id) : '') + head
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

