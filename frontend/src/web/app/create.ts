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
  const subj = $('fSubj') as HTMLInputElement | null, typed = subj?.dataset.own ? subj.value.trim() : '';   // เฉพาะชื่อที่ผู้ใช้พิมพ์เอง — ชื่อที่ระบบเติมให้งาน MA ห้ามติดไปฟอร์มอื่น
  if (k === 'special') return openSpecialForm(typed);   // งานพิเศษใช้ฟอร์มสั้นของตัวเอง
  if (k === 'project') return openProjectForm('', typed || 'Project');   // โปรเจกต์ใช้ฟอร์มโปรเจกต์ (ช่างหลายคน · สถานที่อื่นได้ · ประเภทไม่บังคับ)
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
  const err = !subject ? 'กรุณากรอกชื่องาน' : !desc ? 'กรุณาอธิบายการทำงาน' : !pending.create.length ? 'กรุณาแนบรูปหลักฐานอย่างน้อย 1 รูป' : !isWholeBaht(feeV) ? 'กรุณาใส่ค่างานเป็นบาทเต็ม ไม่มีทศนิยม (0–1,000,000 บาท)' : raw && !date ? 'วันที่ไม่ถูกต้อง (พิมพ์เป็น วว/ดด/ปปปป)' : '';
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
  if (kind === 'service' && feeV !== '' && !isWholeBaht(feeV)) { $('fErr').textContent = 'เบี้ยเลี้ยงต้องเป็นบาทเต็ม ไม่มีทศนิยม (0–1,000,000 บาท)'; return; }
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

