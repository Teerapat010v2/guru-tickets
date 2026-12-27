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
/* ตาราง MA ที่เปิดอยู่และซ้ำกับอีกชุด (บริษัท + วัน + สถานที่เดียวกัน · ไม่ระบุสถานที่ = ทุกที่) — จะได้งานซ้ำทุกเดือน */
const maDup = x => x.active && maSchedules.some(y => y.active && y.id !== x.id && y.customerId === x.customerId && y.dayOfMonth === x.dayOfMonth && (!y.siteId || !x.siteId || y.siteId === x.siteId));
function maPane(cid) {
  const list = maSchedules.filter(x => x.customerId === cid), c = customers[cid];
  const row = x => `<div class="card ma-sch ${x.active ? '' : 'off'}">
    <dl class="facts"><dt>ทุกวันที่</dt><dd>${x.dayOfMonth}${x.startTime ? ' · ' + x.startTime + (x.endTime ? '–' + x.endTime : '') + ' น.' : ''}${x.active ? '' : ' · พักอยู่'}</dd>
      <dt>ช่างประจำ</dt><dd>${x.assignee ? esc(nameOf(x.assignee)) : '<span class="prio-urgent">ยังไม่กำหนด</span>'}</dd>
      <dt>สถานที่</dt><dd>${esc(c.sites.find(s => s.id === x.siteId)?.name || 'ทุกสถานที่')}</dd></dl>${maDup(x) ? '<p class="hint redt" style="margin:6px 0">ซ้ำกับอีกตาราง ระบบจะสร้างงานซ้ำทุกเดือน — พักหรือลบให้เหลือตารางเดียว</p>' : ''}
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

