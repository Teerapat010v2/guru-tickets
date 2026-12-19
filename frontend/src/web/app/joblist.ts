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
  const dt = tkDoneT(t), done = isNaN(dt) ? '' : new Date(dt).toLocaleDateString('sv');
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

