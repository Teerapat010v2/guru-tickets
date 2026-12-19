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

