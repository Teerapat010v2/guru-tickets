/* ---------- โปรเจกต์: ทีมช่าง (หลายคน) + ความคืบหน้าตามขั้นตอน (บันทึกเวลาที่ติ๊กเสร็จ) ---------- */
const pct = p => p.tasks.length ? Math.round(p.tasks.filter(x => x.done).length / p.tasks.length * 100) : 0;
const pjTechs = p => (p.techs?.length ? p.techs : p.owner ? [p.owner] : []);
const isUrl = v => /^https?:\/\/\S+$/i.test(v || '');
const pjPlace = p => siteById(p.siteId)?.name || (p.location ? (isUrl(p.location) ? 'ลิงก์แผนที่' : p.location) : '');
/* โปรเจกต์ถึงกำหนดวันนี้ (หรือเลยกำหนด) และยังไม่เสร็จ: จุดแดงที่การ์ด (ทีมงานเท่านั้น) */
const pjDueToday = p => isStaff(currentUser) && pct(p) < 100 && p.due.toLocaleDateString('sv') <= new Date().toLocaleDateString('sv');
const pjDays = p => Math.round((new Date(p.due).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);   // เหลือกี่วันถึงกำหนด (ติดลบ = เลย)
const pjLeft = p => { const d = pjDays(p); return pct(p) === 100 ? 'เสร็จครบแล้ว' : d < 0 ? `เลยกำหนด ${-d} วัน` : d === 0 ? 'ครบกำหนดวันนี้' : `เหลือ ${d} วัน`; };
const projCard = p => `<div class="tcard${pjDueToday(p) ? ' tkun' : ''}" onclick="openProject('${p.id}')" role="group" tabindex="0">
  <div class="tc-h"><i class="tc-ic cat-${CATEGORIES[p.category] ? p.category : 'other'}">${ic(pjCatIcon(p.category), 22, 1.7)}</i><div class="tc-t"><b>${esc(p.name)}</b><small>${esc([brOf(p) ? brLabel(brOf(p)) : '', pjCatLabel(p.category), p.customer ? custName(p.customer) : '', pjPlace(p)].filter(Boolean).join(' · ') || 'ไม่ระบุสถานที่')}</small></div><b class="pct">${pct(p)}%</b></div>
  <div class="pbar" role="progressbar" aria-label="ความคืบหน้า ${pct(p)}%" aria-valuenow="${pct(p)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(p)}%"></i></div>
  <div class="tc-f pj-f"><span class="tag ${pct(p) < 100 && pjDays(p) <= 0 ? 'warn' : ''}">${ic('clock', 13, 2)}<b>${pjLeft(p)}</b></span><span class="tag">${ic('calendar', 13, 2)}${fmtD(p.due)}</span><span class="tag">${ic('check', 13, 2.2)}ขั้นตอน ${p.tasks.filter(x => x.done).length}/${p.tasks.length}</span><span class="tag pj-who">${ic('user', 13, 2)}${esc(pjTechs(p).map(shortOf).join(', ') || '-')}</span></div></div>`;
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
  // แบ่งส่วน: ต้องเร่งก่อน → กำลังทำ → ยังไม่เริ่ม (แท็บเสร็จแล้วไม่แบ่ง)
  const secs: [string, string, any[]][] = pjFilter === 'done' ? [['', '', arr]] : [['late', 'ถึงกำหนดแล้ว', arr.filter(pjDueToday)], ['doing', 'กำลังทำ', arr.filter(p => !pjDueToday(p) && pct(p) > 0)], ['wait', 'ยังไม่เริ่ม', arr.filter(p => !pjDueToday(p) && pct(p) === 0)]];
  const chip = (k, l, icon, n) => `<button role="tab" aria-selected="${(pjFilter === 'special') === (k === 'special')}" class="${(pjFilter === 'special') === (k === 'special') ? 'on' : ''}" onclick="animSwap();setPjKind('${k}')">${ic(icon, 18, 1.9)}<span class="tc-l">${l} <b>${n}</b></span></button>`;
  const mid = staff ? `<div class="tchips tc-type" role="tablist" aria-label="ประเภทงาน">${chip('active', 'โปรเจกต์', 'folder', vis.length)}${chip('special', 'งานพิเศษ', 'star', specials.length)}</div>` : '';
  const spHtml = specials.length
    ? `<p class="hint" style="margin:0 0 8px">${specials.length} งาน · รวมค่างาน ฿${num(specials.reduce((a, t) => a + (t.fee || 0), 0))}${isManager(u) ? ' · เห็นทุกคน' : ''}</p><div class="list">${specials.map(t => jobCard(t)).join('')}</div>`
    : empty('ยังไม่มีงานพิเศษ', 'folder');
  return pageHead(staff ? 'งานอื่นๆ' : 'โปรเจกต์', u.role === 'customer' ? custName(u.customer) : 'งานพิเศษและโปรเจกต์', '', { mid })
  + `<div class="tbar">${pjFilter === 'special' ? '' : textTabs([['active', 'ยังไม่เสร็จ', vis.filter(p => pct(p) < 100).length], ['done', 'เสร็จแล้ว', vis.filter(p => pct(p) === 100).length]], pjFilter, 'setPjFilter')}<span class="per-w">${opPer !== 'all' && opPer !== 'custom' ? `<span class="per-d">${esc(jobPerText(opPer))}</span>` : ''}<label class="perpick ${opPer !== 'all' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setOpPer(this.value)">${PER_SEG.map(([k, l]) => `<option value="${k}" ${opPer === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></span></div>`
  + (opPer === 'custom' ? `<div class="dsh-rg" style="margin:-4px 0 10px"><input type="date" id="opFrom" value="${opFrom}" onchange="setOpRange()" aria-label="ตั้งแต่วันที่"><span>–</span><input type="date" id="opTo" value="${opTo}" onchange="setOpRange()" aria-label="ถึงวันที่"></div>` : '')
  + (pjFilter === 'special' ? spHtml : arr.length ? secs.filter(s => s[2].length).map(([k, l, a]) => `<section class="pj-sec ${k}">${l ? `<h2>${l}<span>${a.length}</span></h2>` : ''}<div class="list">${a.map(projCard).join('')}</div></section>`).join('') : empty('ไม่มีโปรเจกต์', 'folder'));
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
  const late = !fin && pjDays(p) <= 0;
  const cust = p.customer ? (canManagePartners(u) ? `<a class="lnk" onclick="openPartner('${p.customer}')">${esc(custName(p.customer))}</a>` : esc(custName(p.customer))) : 'ไม่ระบุบริษัท';
  const hero = `<section class="card pjh pjh3">
      <div class="pjh3-top"><span class="pjh-ic">${ic(pjCatIcon(p.category), 20, 1.8)}</span>
        <div class="pjh-t"><h3>${esc(p.name)}</h3>${p.category ? `<span class="pjh3-cat">${esc(pjCatLabel(p.category))}</span>` : ''}</div>
        ${isStaff(u) ? `<div class="pjh-acts"><button class="pj-ib" onclick="exportProjectLog('${id}')" title="ออก PDF บันทึกการทำงาน" aria-label="ออก PDF บันทึกการทำงานของโปรเจกต์">${ic('download', 16, 2)}</button>${isManager(u) ? `<button class="pj-ib" onclick="openProjectForm('${id}')" title="แก้ไขโปรเจกต์" aria-label="แก้ไขโปรเจกต์">${ic('pen', 16, 2)}</button>` : ''}${u.role === 'admin' ? `<button class="pj-ib danger" onclick="delProject('${id}')" title="ลบโปรเจกต์" aria-label="ลบโปรเจกต์">${ic('trash', 16, 2)}</button>` : ''}</div>` : ''}</div>
      <div class="pjh-prog"><div class="pbar pj-bar"><i style="width:${pc}%"></i></div><b>${pc}%</b></div>
      <div class="pj-stats">
        <div class="pj-st ${late ? 'late' : fin ? 'ok' : ''}"><small>${ic('calendar', 13, 2)}กำหนดเสร็จ</small><b>${p.due.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' })}</b><span>${pjLeft(p)}</span></div>
        <div class="pj-st ${fin ? 'ok' : ''}"><small>${ic('check', 13, 2.2)}ขั้นตอน</small><b>${done}/${total}</b><span>${total ? (fin ? 'ครบแล้ว' : `เหลือ ${total - done}`) : 'ยังไม่มี'}</span></div>
        <div class="pj-st"><small>${ic('doc', 13, 2)}รายงาน</small><b>${reps.length}</b><span>${last ? `ล่าสุด ${pjDayShort(last.day)}` : 'ยังไม่มี'}</span></div>
      </div>
    </section>`;
  const row = (icon: string, l: string, v: string) => `<div class="pj-inf">${ic(icon, 16, 2)}<small>${l}</small><div>${v}</div></div>`;
  const info = `<section class="card pjc"><header class="pjc-h">${ic('building', 18, 2)}<h4>ข้อมูลโปรเจกต์</h4></header><div class="pj-infs">
      ${row('building', 'บริษัท', cust)}${place !== '-' ? row('pin', 'สถานที่', place) : ''}${brOf(p) ? row('f:flag', 'สาขา', `<a class="lnk" onclick="openBranch('${p.branch}')">${esc(brLabel(brOf(p)))}</a>`) : ''}
      ${row('team', 'ทีมช่าง', `<div class="pj-chips">${pjTechs(p).length ? pjTechs(p).map(t => { const n = nameOf(t), av = esc([...String(n).replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•'); return isManager(u) ? `<button type="button" class="pj-chip" onclick="openTech('${t}')"><i>${av}</i>${esc(n)}</button>` : `<span class="pj-chip"><i>${av}</i>${esc(n)}</span>`; }).join('') : '<span class="pj-chip none">ยังไม่มอบหมาย</span>'}</div>`)}</div></section>`;
  // จอแคบ: แสดงทีละส่วนตามแท็บ · จอกว้าง: เห็นครบทุกส่วน 2 คอลัมน์ (ซ่อนแท็บด้วย CSS)
  const vdays = new Set((p.visits ?? []).map(v => v.day)).size, panes = [['steps', 'ขั้นตอน', total ? `${done}/${total}` : 0], ['reports', 'รายงาน', reps.length], ['visits', 'มาทำงาน', vdays], ['info', 'ข้อมูล']], cur = panes.some(x => x[0] === subTab[id]) ? subTab[id] : 'steps';
  const pane = (k: string, html: string) => `<div class="pjp${cur === k ? ' on' : ''}">${html}</div>`;
  return [p.name, `<div class="pj-grid"><div class="pj-col">${hero}<div class="tbar tk-tabs pj-tabs">${textTabs(panes, cur, 'setSubTab')}</div>
    ${pane('steps', `<section class="card pjc"><header class="pjc-h">${ic('list', 18, 2)}<h4>ขั้นตอนงาน</h4><span class="pjc-n">${done}/${total}</span>${edit && total ? '<span class="pjc-hint">ติ๊กเมื่อเสร็จ · แตะเวลาเพื่อแก้</span>' : ''}</header>
      <div class="pj-steps">${steps || `<p class="pjc-empty">${ic('list', 20, 1.8)}<span>ยังไม่มีขั้นตอน${edit ? ' — พิมพ์ขั้นตอนแรกด้านล่าง' : ''}</span></p>`}</div>
      ${edit ? `<div class="pj-add">${ic('plus', 16, 2.2)}<input id="newTask" placeholder="เพิ่มขั้นตอน แล้วกด Enter" maxlength="120" aria-label="ขั้นตอนใหม่" onkeydown="if(event.key==='Enter')addTask('${id}')"><button class="btn primary sm" onclick="addTask('${id}')">เพิ่ม</button></div>` : ''}</section>`)}${pane('info', info)}</div>
    <div class="pj-col">${pane('reports', pjDailyFold(p, edit))}${pane('visits', pjVisitsFold(p, edit))}</div></div>`];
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
  const reps = p.reports ?? [], today = reps.find(r => r.day === isoDay() && r.by === currentUser.id), shown = pjRepAll === p.id ? reps : reps.slice(0, 3);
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
