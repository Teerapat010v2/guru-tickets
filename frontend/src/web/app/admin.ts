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
const AU_CATS: [string, string][] = [['', 'ทั้งหมด'], ['ticket', 'งาน'], ['money', 'เงิน'], ['project', 'โปรเจกต์/MA'], ['line', 'LINE/เอไอ'], ['company', 'บริษัท'], ['user', 'บัญชี'], ['delete', 'ลบ/กู้คืน'], ['other', 'อื่น ๆ']];
const au: any = { cat: '', q: '', actor: '', role: '', from: '', to: '', rows: [], more: false, actors: [], loaded: false, busy: false, err: '' };
async function auLoad(reset = true) {
  if (au.busy) return; au.busy = true; au.err = '';
  const p = new URLSearchParams(); for (const k of ['cat', 'q', 'actor', 'role', 'from', 'to']) if (au[k]) p.set(k, au[k]); if (!reset) p.set('offset', String(au.rows.length));
  try { const d = await api('/audit?' + p); au.rows = reset ? d.rows : [...au.rows, ...d.rows]; au.more = d.more; if (d.actors) au.actors = d.actors; au.loaded = true; }
  catch (e) { au.err = e.message; au.loaded = true; }
  finally { au.busy = false; renderAll(); }
}
/* ไปหน้าประวัติทั้งระบบพร้อมค้นคำที่กำหนด (เช่น รหัสเครื่อง) */
function openHistoryOf(term: string) { closeModal(); Object.assign(au, { cat: '', q: term, actor: '', role: '', from: '', to: '', rows: [], loaded: false }); rpt.view = 'audit'; goTab('reports'); }
function auSet(k: string, v: string) { au[k] = v; }
function auCat(k: string) { au.cat = k; auApply(); }
function auApply() { au.rows = []; auLoad(true); }
function auClear() { Object.assign(au, { q: '', actor: '', role: '', from: '', to: '' }); auApply(); }
/* ใบสรุปสำหรับพิมพ์ (ผู้ดูแลเท่านั้น): ใครเปิดดู/ปริ้น/ส่งรายงานยอดเงินเมื่อไร ของช่วงวันไหน · ใช้ช่วง "ตั้งแต่–ถึง" ของตัวกรอง (ว่าง = เดือนนี้ถึงวันนี้) */
async function printPayLog(month = '') {   // month = 'YYYY-MM' (จากหน้า รายงานยอดเงิน) = ทั้งเดือนนั้น
  const to = month ? `${month}-${new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate()}` : au.to || todayS(), from = month ? `${month}-01` : au.from || to.slice(0, 8) + '01', rows: any[] = [];
  try {
    for (let more = true; more;) {
      const d = await api('/audit?' + new URLSearchParams({ q: 'รายงานยอดเงิน:', from, to, offset: String(rows.length) }));
      rows.push(...d.rows); more = d.more && d.rows.length > 0;
    }
  } catch { return toast('โหลดประวัติไม่สำเร็จ ลองใหม่อีกครั้ง'); }   // โหลดไม่ครบ = ไม่พิมพ์ กันยอดตกหล่น
  const day = (s: string) => new Date(s + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const list = rows.map(a => { const [, owner = a.detail || '', period = ''] = /^ของ (.*) · ช่วง (.*)$/.exec(a.detail || '') || []; return { at: a.at, actor: a.actor, what: String(a.action).split(': ')[1] || a.action, owner, period }; });
  const count = new Map<string, Record<string, number>>();
  for (const x of list) { const c = count.get(x.actor) || {}; c[x.what] = (c[x.what] || 0) + 1; count.set(x.actor, c); }
  const cell = (tag: string, v: unknown) => `<${tag} style="border:1px solid #bbb;padding:5px 7px;text-align:left;vertical-align:top">${esc(String(v))}</${tag}>`;
  const table = (head: string[], body: unknown[][]) => `<table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px"><thead><tr>${head.map(h => cell('th', h)).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(v => cell('td', v)).join('')}</tr>`).join('')}</tbody></table>`;
  const kinds = ['เปิดดู', 'ปริ้น', 'ดาวน์โหลด PDF', 'ส่งอีเมล'];
  openDoc(`สรุปการใช้รายงานยอดเงิน ${day(from)} – ${day(to)}`, `<h2 style="margin:0 0 4px">สรุปการใช้รายงานยอดเงิน</h2><p style="margin:0 0 14px">กดในช่วง ${day(from)} – ${day(to)} · ${list.length} รายการ</p>` + (list.length
    ? table(['ผู้กด', ...kinds], [...count].map(([who, c]) => [who, ...kinds.map(k => c[k] || 0)])) + table(['วันเวลาที่กด', 'ผู้กด', 'ทำอะไร', 'รายงานของ', 'ช่วงวันที่ในรายงาน'], list.map(x => [fmtS(x.at), x.actor, x.what, x.owner, x.period]))
    : '<p>ไม่มีการกดในช่วงนี้</p>'), '');
}
function auditPanel() {
  if (!au.loaded && !au.busy) setTimeout(() => auLoad(true), 0);
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="tbar au-cats">${textTabs(AU_CATS.map(([k, l]) => [k, l, null]), au.cat, 'auCat')}</div>
    <div class="card au-filter">
    <div class="au-row"><label class="fl au-q">ค้นหา<input id="auQ" value="${esc(au.q)}" maxlength="80" placeholder="รหัสงาน T-2001 · รหัสเครื่อง · ชื่อบริษัท · คำในรายละเอียด" onchange="auSet('q',this.value)" onkeydown="if(event.key==='Enter'){auSet('q',this.value);auApply()}"></label></div>
    <div class="au-row">
      <label class="fl">ผู้ทำรายการ<select onchange="auSet('actor',this.value);auApply()">${opt('', 'ทุกคน', !au.actor)}${([...new Map(au.actors.map(a => [a.name, a])).values()] as any[]).map(a => opt(a.name, `${a.name} (${ROLE_LABEL[a.role] || a.role})`, au.actor === a.name)).join('')}</select></label>
      <label class="fl">บทบาท<select onchange="auSet('role',this.value);auApply()">${opt('', 'ทุกบทบาท', !au.role)}${[['technician', 'ช่าง'], ['team_leader', 'หัวหน้าทีม'], ['admin', 'ผู้ดูแล'], ['customer', 'ลูกค้า'], ['system', 'ระบบ']].map(([k, l]) => opt(k, l, au.role === k)).join('')}</select></label>
      <label class="fl">ตั้งแต่วันที่<input type="date" value="${esc(au.from)}" onchange="auSet('from',this.value);auApply()"></label>
      <label class="fl">ถึงวันที่<input type="date" value="${esc(au.to)}" onchange="auSet('to',this.value);auApply()"></label>
    </div>
    <div class="row end">${currentUser.role === 'admin' ? `<button class="btn sm" onclick="printPayLog()">${ic('print', 15, 2)}พิมพ์สรุปยอดเงิน</button>` : ''}<button class="btn sm" onclick="auClear()">ล้างตัวกรอง</button><button class="btn primary sm" onclick="auSet('q',$('auQ').value);auApply()">${ic('search', 15, 2)}ค้นหา</button></div></div>
    <div class="card" style="margin-top:12px">${au.err ? `<p class="err" style="display:block">${esc(au.err)}</p>` : !au.loaded ? '<p class="hint" style="padding:14px">กำลังโหลด…</p>' : auditRows(au.rows)}
      ${au.more ? `<div class="row" style="padding:10px"><button class="btn block" onclick="auLoad(false)" ${au.busy ? 'disabled' : ''}>โหลดเพิ่ม</button></div>` : ''}</div>
    <p class="hint" style="margin:8px 0 0">${au.loaded && !au.err ? `แสดง ${au.rows.length} รายการ${au.more ? ' (มีเพิ่ม)' : ''} · ` : ''}บันทึกทุกการกระทำของทุกบทบาท แก้ไขไม่ได้</p>`;
}
function auditRows(rows) {
  if (!rows.length) return '<div class="hint">ยังไม่มีเหตุการณ์</div>';
  const cats = new Map(AU_CATS);
  return `<table class="au-t"><thead><tr><th>เวลา</th><th>เรื่อง</th><th>ผู้ทำ</th><th>การกระทำ</th><th>รายละเอียด</th></tr></thead><tbody>${rows.map(a => `<tr><td class="mono">${fmtS(a.at)}</td><td><span class="tag">${esc(cats.get(a.cat) || 'อื่น ๆ')}</span></td><td><span class="role-dot rc-${a.role}" title="${ROLE_LABEL[a.role] || ''}"></span> ${esc(a.actor)}</td><td>${esc(a.action)}</td><td>${esc(a.detail || '')}</td></tr>`).join('')}</tbody></table>`;
}

