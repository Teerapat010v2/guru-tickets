/* ปฏิทินงาน (ช่าง = นัดของตัวเอง · หัวหน้าทีม = ทั้งหมด): งานที่วางวันไว้และยังไม่เสร็จ แยกเป็นวัน */
const plannedTickets = u => visibleTickets(u).filter(t => t.plan && isOpen(t)).sort((a, b) => (a.plan.date + a.plan.from) < (b.plan.date + b.plan.from) ? -1 : 1);
/* ปฏิทินแสดงงานทั้งหมดของผู้ใช้ (รวมที่เสร็จแล้ว/เคยทำ) แยกสี: ฟ้า = ได้รับมอบหมายและยังไม่เสร็จ · ส้ม = เลยกำหนดแล้วยังไม่เสร็จ · เขียว = เสร็จแล้ว
   งานที่ไม่มีวันนัดแต่ออกใบรายงานแล้ว วางตามวันที่ออกใบรายงาน */
const hm2 = (d: Date) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
const calTickets = u => visibleTickets(u).map(t => t.plan ? t : t.report ? { ...t, plan: { date: new Date(t.report.at).toLocaleDateString('sv'), from: hm2(new Date(t.report.at)), to: hm2(new Date(t.report.at)) } } : null)
  .filter(Boolean).sort((a, b) => (a.plan.date + a.plan.from) < (b.plan.date + b.plan.from) ? -1 : 1);
/* สีปฏิทินตามสถานะจริง: ปิดงาน = เสร็จ · รอเซ็นรับ · พักงาน · กำลังทำ · เลยวันนัด (ยังไม่เริ่ม) = แดง · ที่เหลือ = รอทำ */
/* งานนัดวันนี้ที่ยังไม่กดรับ (ยังไม่เป็น "กำลังทำ") = today → วงส้มโปร่ง · กดรับแล้ว = prog → จุดส้มทึบ */
const calKind = t => { const d = new Date().toLocaleDateString('sv'); return !isOpen(t) ? (t.status === 'resolved' ? 'sign' : 'done') : t.status === 'in_progress' ? 'prog' : t.status === 'pending' ? 'hold' : t.plan.date < d ? 'late' : t.plan.date === d ? 'today' : 'open'; };
const CAL_KIND_LABEL = { today: 'รอรับงาน', open: 'รอทำ', prog: 'กำลังทำ', hold: 'พักงาน', sign: 'รอเซ็นรับ', late: 'เลยกำหนด', done: 'เสร็จแล้ว' };
const thDate = d => new Date(d + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });   // เช่น 26 ตุลาคม 2569
/* ปฏิทินรายเดือน: ตารางเดือน (จุดบอกวันที่มีนัด) + รายการนัดของวันที่เลือกอยู่ใต้ตาราง */
let calMonth = null, calSel = null;   // calMonth = วันที่ 1 ของเดือนที่แสดง · calSel = 'YYYY-MM-DD'
const ymd = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/* หัวข้อในปฏิทิน: งาน MA ตัดคำนำ "IT Maintenance Service ·" ที่เหมือนกันทุกงานออก ให้เห็นชื่อบริษัททันที (บรรทัดล่างไม่ซ้ำชื่อบริษัท) */
const calTitle = t => (isMAJob(t) ? t.subject.replace(/^(?:ตรวจเช็ก MA|IT Maintenance Service)\s*·?\s*/, '') || t.subject : t.subject);
const calRow = t => { const co = t.customer ? custName(t.customer) : '', ttl = calTitle(t), tm = t.plan.from === t.plan.to ? t.plan.from : t.plan.from + '–' + t.plan.to;   // ชื่อบริษัทขึ้นก่อน · เวลาเป็นตัวเล็ก
  return `<button class="trow k-${calKind(t)}${dueNotStarted(t) ? ' tkun' : ''}" onclick="closeModal();openTicket('${t.id}')"><div class="tr-m"><b>${esc(co && co !== '-' ? co : ttl)}</b><small><span class="cal-tm">${tm}</span> · ${TYPE_LABEL[typeOf(t)] || 'งานช่าง/บริการ'}${co && !isMAJob(t) ? ' · ' + esc(ttl) : ''}${siteLabel(t) !== '-' && !co.includes(siteLabel(t)) ? ' · ' + esc(siteLabel(t)) : ''}${isManager(currentUser) ? ' · ' + esc(t.assignee ? shortOf(t.assignee) : 'ยังไม่มอบหมาย') : ''}</small></div><span class="ck ck-${calKind(t)}">${CAL_KIND_LABEL[calKind(t)]}</span>${ic('right', 16, 2)}</button>`; };
/* นัดส่วนตัวของทีมงาน (ช่าง/หัวหน้า/ผู้ดูแล): เลือกวันในปฏิทินก่อน แล้วค่อยใส่รายละเอียด + เตือนความจำ
   shortcut: เก็บในเบราว์เซอร์เครื่องนี้ (เหมือนโน้ตส่วนตัว) และเตือนได้เฉพาะตอนเปิดหน้าเว็บค้างไว้ — เพิ่มลงปฏิทินในเครื่อง (.ics) เพื่อให้มือถือเตือนแม้ปิดเว็บ; ย้ายไปเก็บที่ server + Web Push เมื่อมีโดเมน HTTPS */
const evKey = () => `gitsd-events-${currentUser.id}`, firedKey = () => `gitsd-events-fired-${currentUser.id}`;
const myEvents = () => (currentUser && isStaff(currentUser) ? store.get(evKey(), []) : []);
const REMIND = [[-1, 'ไม่เตือน'], [0, 'ตรงเวลา'], [15, 'ก่อน 15 นาที'], [60, 'ก่อน 1 ชั่วโมง'], [1440, 'ก่อน 1 วัน']];
const calKey = x => (x.ev ? x.ev.from : x.pj ? '' : x.plan.from);
/* โปรเจกต์ขึ้นในปฏิทินวันที่กำหนดเสร็จ (ช่างในโปรเจกต์ หัวหน้าทีม ผู้ดูแล ลูกค้าบริษัทนั้น) · สีตามความคืบหน้า: ครบ 100% = เสร็จ · เลยกำหนด = แดง */
const pjDay = p => (p.due instanceof Date && !isNaN(+p.due) ? p.due.toLocaleDateString('sv') : '');
const calProjects = () => (currentUser ? projects.filter(p => pjDay(p) && canSeeProject(currentUser, p)) : []);
const pjKind = p => (pct(p) >= 100 ? 'done' : pjDay(p) < new Date().toLocaleDateString('sv') ? 'late' : 'open');
const KIND_ORDER = ['late', 'today', 'prog', 'open', 'sign', 'hold', 'done', 'ev'];   // จุดในปฏิทินรายเดือน: 1 งาน = 1 จุด (สูงสุด 4 จุด) เรียงงานที่ต้องสนใจก่อน
const calKindX = x => (x.pj ? pjKind(x.pj) : calKind(x));
const pjRow = p => `<button class="trow k-${pjKind(p)}" onclick="closeModal();openProject('${p.id}')"><div class="tr-m"><b>${ic('folder', 14, 2)} กำหนดเสร็จ · ${esc(p.name)}</b><small>โปรเจกต์ · ${pct(p)}%${p.customer ? ' · ' + esc(custName(p.customer)) : ''}${pjTechs(p).length ? ' · ' + esc(pjTechs(p).map(shortOf).join(', ')) : ''}</small></div><span class="ck ck-${pjKind(p)}">${CAL_KIND_LABEL[pjKind(p)]}</span>${ic('right', 16, 2)}</button>`;
const calRowX = x => (x.ev ? evRow(x.ev) : x.pj ? pjRow(x.pj) : calRow(x));
const evRow = e => `<button class="trow" onclick="openEvForm('${e.date}', '${e.id}')"><div class="tr-m"><b>${e.from}${e.to ? '–' + e.to : ''} · ${esc(e.title)}</b><small>${e.src === 'outlook' ? 'นำเข้าจาก Outlook' : 'นัดของฉัน'}${e.remind >= 0 ? ' · เตือน' + String(REMIND.find(r => r[0] === e.remind)[1]).replace('ก่อน', 'ก่อน ') : ''}${e.note ? ' · ' + esc(e.note) : ''}</small></div>${ic('pen', 16, 2)}</button>`;
/* มุมมองรายการเลื่อนลง (เหมือน MS Teams): ทุกวันที่มีนัดเรียงต่อกัน หัววันติดบนขณะเลื่อน ชื่อเดือนด้านบนเปลี่ยนตามที่เลื่อนอยู่ · เปิดมาเลื่อนไปที่วันนี้ให้ */
let calViewPick = '';   // สลับเองได้ชั่วคราว ไม่จำ: เปิดปฏิทินใหม่เริ่มตามบทบาทเสมอ — ผู้ดูแล/หัวหน้าทีม = เดือน · ช่างและคนอื่น = รายการ (เจ้าของสั่ง 5 ธ.ค. 2026)
const calViewNow = () => calViewPick || (currentUser && isManager(currentUser) ? 'month' : 'agenda');
const calViewBtn = () => `<button class="btn sm ag-sw" onclick="calSetView('${calViewNow() === 'agenda' ? 'month' : 'agenda'}')" aria-label="สลับมุมมองปฏิทิน">${calViewNow() === 'agenda' ? 'เดือน' : 'รายการ'}</button>`;
function calSetView(v) { calViewPick = v; calRefresh(); }
function calToday() { const el = document.querySelector('.ag-scroll'); if (!el) { calMonth = null; calSel = null; calRefresh(); return; } agScrollTo(el, true); }
function agScrollTo(el, smooth) {
  const t = el.querySelector('.ag-d.today') || [...el.querySelectorAll('.ag-d')].find(d => d.dataset.d >= ymd(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  if (t) el.scrollTo({ top: t.offsetTop - el.offsetTop - 2, behavior: smooth ? 'smooth' : 'auto' }); agLabel(el);
}
function agLabel(el) {
  const top = el.scrollTop + 4, ds = [...el.querySelectorAll('.ag-d')]; let cur = ds[0];
  for (const d of ds) { if (d.offsetTop - el.offsetTop <= top + 40) cur = d; else break; }
  const l = el.parentElement.querySelector('.ag-month'); if (l && cur) l.textContent = cur.dataset.l;
}
document.addEventListener('scroll', e => { const t = e.target as HTMLElement; if (t && t.classList && t.classList.contains('ag-scroll')) agLabel(t); }, true);
new MutationObserver(() => document.querySelectorAll('.ag-scroll:not([data-i])').forEach(el => { el.setAttribute('data-i', '1'); agScrollTo(el, false); })).observe(document.body, { childList: true, subtree: true });
function agendaInner(pl) {
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), canAdd = isStaff(currentUser), addFn = isManager(currentUser) ? 'openJobForm' : 'openEvForm';   // ปฏิทินแบบย่อ: หัวหน้าทีม/แอดมินเพิ่มงานด้วยฟอร์มสร้างงานเหมือนปฏิทินเต็ม
  const by = {}; pl.forEach(t => (by[t.plan.date] ||= []).push(t)); myEvents().forEach(e => (by[e.date] ||= []).push({ ev: e })); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p })); by[today] ||= [];
  /* ทุกวันต่อเนื่อง ตั้งแต่ต้นเดือนก่อน ถึงสิ้นเดือนถัดไปอีก 2 เดือน (วันว่างเป็นแถวบาง) + วันที่มีนัดนอกช่วงนี้ */
  const all = new Set(Object.keys(by));
  for (let d = new Date(now.getFullYear(), now.getMonth() - 1, 1), end = new Date(now.getFullYear(), now.getMonth() + 3, 0); d <= end; d.setDate(d.getDate() + 1)) all.add(d.toLocaleDateString('sv'));
  const days = [...all].sort();
  const body = days.map(d => {
    const dt = new Date(d + 'T00:00'), rows = (by[d] || []).sort((p, q) => (calKey(p) < calKey(q) ? -1 : 1)).map(calRowX).join(''), wk = dt.getDay() === 0 || dt.getDay() === 6;
    const none = canAdd ? `<button class="ag-none" onclick="${addFn}('${d}')">ว่าง · เพิ่มนัด</button>` : '<span class="ag-none">ว่าง</span>';
    return `<section class="ag-d${d === today ? ' today' : ''}${d < today ? ' past' : ''}${rows ? '' : ' free'}${wk ? ' wkend' : ''}" data-d="${d}" data-l="${dt.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}"><div class="ag-h"><span class="ag-n">${dt.getDate()}</span><span class="ag-w">${dt.toLocaleDateString(loc(), { weekday: 'long' })}${d === today ? ' · วันนี้' : ''}</span>${rows ? '' : none}</div>${rows ? `<div class="ag-r">${rows}</div>` : ''}</section>`;
  }).join('');
  return `<div class="cal-h"><b class="ag-month">${now.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><span class="cal-r"><button class="btn sm ag-today" onclick="calToday()">วันนี้</button>${calViewBtn()}${canAdd ? `<button class="ibtn" onclick="${addFn}('${today}')" aria-label="${isManager(currentUser) ? 'สร้างงาน' : 'เพิ่มนัดของฉัน'}">${ic('plus', 18, 2)}</button><button class="ibtn cal-imp" onclick="openCalImport()" title="นำเข้านัดจาก Outlook" aria-label="นำเข้านัดจาก Outlook">${ic('download', 18, 2)}</button>` : ''}</span></div>
    <div class="cal-leg">${Object.entries(CAL_KIND_LABEL).map(([k, l]) => `<span class="ck ck-${k}">${l}</span>`).join('')}</div>
    <div class="ag-scroll">${body}</div>`;
}
function calInner(pl) {
  if (calViewNow() === 'agenda') return agendaInner(pl);
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), evs = myEvents(), canAdd = isStaff(currentUser);
  const base = calMonth || new Date(today.slice(0, 7) + '-01T00:00');
  const y = base.getFullYear(), m = base.getMonth(), first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), ym = ymd(y, m, 1).slice(0, 7);
  const by = {}; pl.forEach(t => (by[t.plan.date] ||= []).push(t)); evs.forEach(e => (by[e.date] ||= []).push({ ev: e })); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p }));
  const inMonth = Object.keys(by).filter(d => d.startsWith(ym)).sort();
  const sel = calSel && calSel.startsWith(ym) ? calSel : (by[today] || (canAdd && today.startsWith(ym)) ? today : inMonth[0] || null);
  const cells = [...Array(first).fill('<i></i>'), ...Array.from({ length: days }, (_, i) => { const d = ymd(y, m, i + 1), n = by[d]?.length || 0;
    return `<button class="cal-c${n ? ' has' : ''}${d === today ? ' today' : ''}${d === sel ? ' sel' : ''}" onclick="calPick('${d}')"${isManager(currentUser) ? ` ondblclick="openJobForm('${d}')"` : ''} aria-label="${i + 1} ${base.toLocaleDateString(loc(), { month: 'long' })}${n ? ' มีนัด ' + n + ' งาน' : ''}">${i + 1}${n ? `<span class="cal-dots">${(by[d] || []).map(x => (x.ev ? 'ev' : calKindX(x))).sort((p, q) => KIND_ORDER.indexOf(p) - KIND_ORDER.indexOf(q)).slice(0, 4).map(k => `<u class="k-${k}"></u>`).join('')}${n > 4 ? '<em>+</em>' : ''}</span>` : ''}</button>`; })];
  const rows = sel ? (by[sel] || []).sort((p, q) => (calKey(p) < calKey(q) ? -1 : 1)).map(calRowX).join('') : '';
  return `<div class="cal-h"><button class="ibtn" onclick="calGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><b>${base.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><span class="cal-r">${calViewBtn()}<button class="ibtn cal-exp" onclick="closeModal();openBigCal()" aria-label="ขยายปฏิทิน" title="ขยายปฏิทิน">${ic('expand', 18, 2)}</button><button class="ibtn" onclick="calGo(1)" aria-label="เดือนถัดไป">${ic('right', 18, 2)}</button>${canAdd ? `<button class="ibtn cal-imp" onclick="openCalImport()" title="นำเข้านัดจาก Outlook" aria-label="นำเข้านัดจาก Outlook">${ic('download', 18, 2)}</button>` : ''}</span></div>
    <div class="cal-g">${(lang === 'en' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']).map(w => `<span>${w}</span>`).join('')}${cells.join('')}</div>
    <div class="cal-leg">${Object.entries(CAL_KIND_LABEL).map(([k, l]) => `<span class="ck ck-${k}">${l}</span>`).join('')}</div>
    ${sel ? `<div class="cal-day"><b>${new Date(sel + 'T00:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</b>${rows || '<p class="hint cal-none">ไม่มีนัดในวันนี้</p>'}${canAdd ? `<button class="btn sm" onclick="openEvForm('${sel}')">${ic('plus', 15, 2)}เพิ่มนัดของฉัน</button>` : ''}${isManager(currentUser) ? `<button class="btn sm" onclick="openJobForm('${sel}')">${ic('plus', 15, 2)}สร้างงาน</button>` : ''}</div>` : `<div class="hint cal-none">เดือนนี้ไม่มีนัดหมาย${canAdd ? ' — แตะวันที่เพื่อเพิ่มนัด' : ''}</div>`}`;
}
const calHtml = _pl => { const all = currentUser ? calTickets(currentUser) : []; return (all.length || calProjects().length || (currentUser && isStaff(currentUser)) ? `<div class="calwrap">${calInner(all)}</div>` : empty('ยังไม่มีนัดหมาย — หัวหน้าทีมวางวันและเวลาได้ในหน้ารายละเอียดงาน', 'clock')); };
const calRefresh = () => document.querySelectorAll('.calwrap').forEach(e => { e.innerHTML = calInner(calTickets(currentUser)); });
function calGo(n) { const now = new Date(), b = calMonth || new Date(now.getFullYear(), now.getMonth(), 1); calMonth = new Date(b.getFullYear(), b.getMonth() + n, 1); calSel = null; calRefresh(); }
function calPick(d) { calSel = d; calRefresh(); }
/* ปฏิทินเต็มจอ (หน้างาน กดปุ่มขยาย): ตารางเดือนแบบ Outlook · ในแต่ละวันเห็นเวลา ชื่องาน บริษัท ช่าง · กดงานเพื่อเปิด */
let bigMonth: Date | null = null, bigOpenDay = '';
const BIG_MAX = 4;
function openBigCal() { bigMonth = null; bigOpenDay = ''; $('doc').classList.add('open', 'bigcal'); $('doc').setAttribute('aria-hidden', 'false'); bigRender(); syncHistory(); }
function closeBigCal() { $('doc').classList.remove('bigcal'); closeDoc(); }
const bigGo = n => { const b = bigMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1); bigMonth = n === 0 ? null : new Date(b.getFullYear(), b.getMonth() + n, 1); bigOpenDay = ''; bigRender(); };
/* เพิ่มงานจากปฏิทินเต็มจอ: หัวหน้าทีม/แอดมิน = สร้างงาน · ช่าง = นัดของฉัน (เหมือนปฏิทินปกติ) */
const bigAdd = d => { closeBigCal(); isManager(currentUser) ? openJobForm(d) : openEvForm(d, ''); };
const bigMore = d => { bigOpenDay = bigOpenDay === d ? '' : d; bigRender(); };
/* ปฏิทินเดือนบนแดชบอร์ด: ในช่องวันเห็นงานเป็นแถบสั้น "ตัวย่อประเภท + ชื่อเต็มบริษัท (อังกฤษ ถ้ามี)" · ช่องแคบตัดด้วย … · กดแถบ = เปิดงาน · กดเลขวัน = เพิ่มงาน/นัด */
let dcMonth: Date | null = null;
const DC_AB = { ma: 'MA', service: 'ช่าง', incident: 'เหตุ', line: 'TK' };
const dcGo = (n: number) => { const b = dcMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1); dcMonth = n === 0 ? null : new Date(b.getFullYear(), b.getMonth() + n, 1); renderAll(); };
const dcAdd = (d: string) => { isManager(currentUser) ? openJobForm(d) : openEvForm(d, ''); };
function dcMore(d: string) { openBigCal(); bigMonth = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, 1); bigOpenDay = d; bigRender(); }
const DC_MAX = 3;
function dashCalHtml(u) {
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), b = dcMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const y = b.getFullYear(), m = b.getMonth(), first = new Date(y, m, 1).getDay(), nd = new Date(y, m + 1, 0).getDate(), weeks = Math.ceil((first + nd) / 7), staff = isStaff(u);
  const by: Record<string, any[]> = {}; calTickets(u).forEach(t => (by[t.plan.date] ||= []).push(t)); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p })); myEvents().forEach(e => (by[e.date] ||= []).push({ ev: e }));
  const chip = x => x.ev ? `<button class="dcal-e k-ev" onclick="openEvForm('${x.ev.date}','${x.ev.id}')" title="${esc(x.ev.title)}"><b>นัด</b> ${esc(x.ev.title)}</button>`
    : x.pj ? `<button class="dcal-e k-${pjKind(x.pj)}" onclick="openProject('${x.pj.id}')" title="${esc(x.pj.name)}"><b>PJ</b> ${esc(x.pj.customer ? enCust(x.pj.customer) : x.pj.name)}</button>`
    : `<button class="dcal-e k-${calKind(x)}" onclick="openTicket('${x.id}')" title="${esc(custName(x.customer) + ' · ' + x.subject)}"><b>${DC_AB[typeGroup(x)] || 'งาน'}</b> ${esc(x.customer && custName(x.customer) !== '-' ? enCust(x.customer) : calTitle(x))}</button>`;
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const dn = i - first + 1, out = dn < 1 || dn > nd, dt = new Date(y, m, dn), d = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate()), rows = (by[d] || []).sort((p, q) => ((p.ev || p.pj ? '' : p.plan.from) < (q.ev || q.pj ? '' : q.plan.from) ? -1 : 1)), more = rows.length - DC_MAX;
    return `<div class="dcal-c${out ? ' out' : ''}${d === today ? ' today' : ''}${dt.getDay() % 6 === 0 ? ' wk' : ''}"${staff ? ` ondblclick="dcAdd('${d}')"` : ''}><span class="dcal-n">${dt.getDate()}</span>${rows.slice(0, DC_MAX).map(chip).join('')}${more > 0 ? `<button class="dcal-more" onclick="dcMore('${d}')">+${more} งาน</button>` : ''}</div>`;
  }).join('');
  return `<div class="dcal-h"><b>${esc(b.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }))}</b><span><button class="btn sm" onclick="dcGo(0)">วันนี้</button><button class="ibtn" onclick="dcGo(-1)" aria-label="เดือนก่อน">${ic('back', 16, 2)}</button><button class="ibtn" onclick="dcGo(1)" aria-label="เดือนถัดไป">${ic('right', 16, 2)}</button><button class="ibtn cal-exp" onclick="openBigCal()" aria-label="ขยายปฏิทิน" title="ขยายปฏิทิน">${ic('expand', 16, 2)}</button></span></div>
    <div class="dcal-w">${(lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']).map(w => `<span>${w}</span>`).join('')}</div>
    <div class="dcal-g" style="--wk:${weeks}">${cells}</div>`;
}
function bigRender() {
  const now = new Date(), today = ymd(now.getFullYear(), now.getMonth(), now.getDate()), b = bigMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const y = b.getFullYear(), m = b.getMonth(), first = new Date(y, m, 1).getDay(), nd = new Date(y, m + 1, 0).getDate(), weeks = Math.ceil((first + nd) / 7);
  const by: Record<string, any[]> = {}; calTickets(currentUser).forEach(t => (by[t.plan.date] ||= []).push(t)); calProjects().forEach(p => (by[pjDay(p)] ||= []).push({ pj: p }));
  const item = t => { const co = t.customer && custName(t.customer) !== '-' ? custName(t.customer) : '', k = calKind(t), tm = t.plan.from === t.plan.to ? t.plan.from : `${t.plan.from}–${t.plan.to}`, tc = techsOf(t).map(nickOf).join(', ');
    const sub = [isMAJob(t) ? '' : calTitle(t), siteLabel(t) !== '-' ? siteLabel(t) : ''].filter(Boolean).join(' · ');
    return `<button class="bc-e k-${k}" onclick="closeBigCal();openTicket('${t.id}')" title="${esc(co + ' · ' + t.subject)}"><span class="bc-t"><b>${tm}</b><em>${CAL_KIND_LABEL[k]}</em></span><b class="bc-co">${esc(co || calTitle(t))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}<small class="bc-tc">${ic('user', 11, 2)}${esc(tc || 'ยังไม่มีช่าง')}</small></button>`; };
  /* บริษัทเดียวกันในวันเดียวกัน = การ์ดเดียว (รายการงานเรียงเป็นบรรทัดข้างใน กดแต่ละบรรทัดเพื่อเปิดงาน) */
  const grpItem = ts => { if (ts.length === 1) return item(ts[0]);
    const k = KIND_ORDER.find(x => ts.some(t => calKind(t) === x)) || 'open', co = custName(ts[0].customer), tc = [...new Set(ts.flatMap(t => techsOf(t).map(nickOf)))].join(', ');
    return `<div class="bc-e bc-grp k-${k}"><span class="bc-t"><b>${ts.length} งาน</b></span><b class="bc-co">${esc(co)}</b>${ts.slice().sort((a, b) => (a.plan.from < b.plan.from ? -1 : 1)).map(t => `<button class="bc-sub k-${calKind(t)}" onclick="closeBigCal();openTicket('${t.id}')"><span>${t.plan.from === t.plan.to ? t.plan.from : t.plan.from + '–' + t.plan.to}</span><em>${CAL_KIND_LABEL[calKind(t)]}</em><span class="bc-st">${esc(isMAJob(t) ? 'งาน MA' : calTitle(t))}</span></button>`).join('')}<small class="bc-tc">${ic('user', 11, 2)}${esc(tc || 'ยังไม่มีช่าง')}</small></div>`; };
  const dayCards = rows => { const g: Record<string, any> = {}, out: any[] = []; rows.forEach(x => { if (x.pj || !x.customer || custName(x.customer) === '-') { out.push(x); return; } if (!g[x.customer]) { g[x.customer] = { grp: [] }; out.push(g[x.customer]); } g[x.customer].grp.push(x); }); return out; };
  const pjItem = p => `<button class="bc-e k-pj" onclick="closeBigCal();openProject('${p.id}')"><span class="bc-t"><b>โปรเจกต์</b><em>กำหนดเสร็จ ${pct(p)}%</em></span><b class="bc-co">${esc(p.name)}</b>${p.customer ? `<small>${esc(custName(p.customer))}</small>` : ''}</button>`;
  const cellsA = Array.from({ length: weeks * 7 }, (_, i) => {
    const dn = i - first + 1, out = dn < 1 || dn > nd, dt = new Date(y, m, dn), d = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate()), raw = (by[d] || []).sort((p, q) => ((p.pj ? '' : p.plan.from) < (q.pj ? '' : q.plan.from) ? -1 : 1)), rows = dayCards(raw), all = bigOpenDay === d, show = all ? rows : rows.slice(0, BIG_MAX);
    return `<div class="bc-c${out ? ' out' : ''}${d === today ? ' today' : ''}${dt.getDay() % 6 === 0 ? ' wk' : ''}"${isStaff(currentUser) ? ` ondblclick="bigAdd('${d}')"` : ''}>${isStaff(currentUser) ? `<button class="bc-add" onclick="bigAdd('${d}')" aria-label="${isManager(currentUser) ? 'เพิ่มงาน' : 'เพิ่มนัด'} ${d}" title="${isManager(currentUser) ? 'เพิ่มงาน' : 'เพิ่มนัดของฉัน'}">+</button>` : ''}<span class="bc-n"><b class="bc-dn">${dn === 1 || (i === 0) ? dt.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) : dt.getDate()}</b>${raw.length ? `<i>${raw.length} งาน</i>` : ''}</span>${show.map(x => (x.pj ? pjItem(x.pj) : x.grp ? grpItem(x.grp) : item(x))).join('')}${rows.length > BIG_MAX ? `<button class="bc-more" onclick="bigMore('${d}')">${all ? 'ย่อ' : `+${rows.length - BIG_MAX} งาน`}</button>` : ''}</div>`;
  });
  const cells = Array.from({ length: weeks }, (_, w) => `<div class="bc-wk">${cellsA.slice(w * 7, w * 7 + 7).join('')}</div>`).join('');   // 1 สัปดาห์ = 1 แถว ความสูงตามช่องที่สูงสุด (ไม่ทับกัน)
  $('doc').innerHTML = `<div class="bc-bar"><button class="ibtn" onclick="closeBigCal()" aria-label="ปิดปฏิทิน">${ic('back', 22, 2)}</button><b>${esc(b.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }))}</b><span class="cal-leg">${Object.entries(CAL_KIND_LABEL).map(([k, l]) => `<span class="ck ck-${k}">${l}</span>`).join('')}</span><span class="bc-nav"><button class="btn sm" onclick="bigGo(0)">วันนี้</button><button class="ibtn" onclick="bigGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><button class="ibtn" onclick="bigGo(1)" aria-label="เดือนถัดไป">${ic('right', 18, 2)}</button></span></div>
    <div class="bc-w">${(lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']).map(w => `<span>${w}</span>`).join('')}</div>
    <div class="bc-g">${cells}</div>`;
}
function openEvForm(date, id) {
  const e = id ? myEvents().find(x => x.id === id) : null;
  if (id && !e) return;
  openModal(`<div class="mh"><h3>${e ? 'แก้ไขนัดของฉัน' : 'เพิ่มนัดของฉัน'}</h3>${xbtn()}</div>
    <label class="fl">วันที่<input id="evDate" type="date" value="${e?.date || date}"></label>
    <label class="fl">เรื่อง <em>*</em><input id="evTitle" maxlength="100" value="${esc(e?.title || '')}" placeholder="เช่น ไปตรวจเช็กเครื่องที่ บริษัท…"></label>
    <div class="two"><label class="fl">เริ่ม <em>*</em><input id="evFrom" type="time" value="${e?.from || '09:00'}"></label><label class="fl">สิ้นสุด<input id="evTo" type="time" value="${e?.to || ''}"></label></div>
    <label class="fl">รายละเอียด<textarea id="evNote" rows="2" maxlength="500" placeholder="สถานที่ ผู้ติดต่อ สิ่งที่ต้องเตรียม…">${esc(e?.note || '')}</textarea></label>
    <label class="fl">เตือนความจำ<select id="evRemind">${REMIND.map(([v, l]) => `<option value="${v}" ${(e ? e.remind : 15) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="hint">เตือนเมื่อเปิดหน้าเว็บค้างไว้ · อยากให้มือถือเตือนแม้ปิดเว็บ กด "เพิ่มลงปฏิทินในเครื่อง" หลังบันทึก</p>
    <div class="err" id="evErr" role="alert"></div>
    <div class="row end">${e ? `<button class="btn ghost-red" onclick="delEv('${e.id}')">ลบ</button><button class="btn" onclick="evIcs('${e.id}')">เพิ่มลงปฏิทินในเครื่อง</button>` : '<button class="btn" onclick="closeModal()">ยกเลิก</button>'}<button class="btn primary" onclick="saveEv('${e?.id || ''}')">บันทึก</button></div>`);
}
function saveEv(id) {
  const v = k => $(k).value.trim(), date = v('evDate'), title = v('evTitle'), from = v('evFrom'), to = v('evTo'), remind = +$('evRemind').value;
  const err = !/^\d{4}-\d{2}-\d{2}$/.test(date) ? 'เลือกวันที่' : !title ? 'กรุณากรอกเรื่อง' : !from ? 'เลือกเวลาเริ่ม' : to && to <= from ? 'เวลาสิ้นสุดต้องหลังเวลาเริ่ม' : '';
  if (err) { $('evErr').textContent = err; return; }
  const evs = myEvents(), ev = { id: id || `E${Date.now().toString(36)}`, date, title, from, to, note: v('evNote'), remind };
  store.set(evKey(), id ? evs.map(x => (x.id === id ? ev : x)) : [...evs, ev]);
  const fired = store.get(firedKey(), {}); delete fired[ev.id]; store.set(firedKey(), fired);
  if (remind >= 0 && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  calSel = date; calMonth = new Date(date.slice(0, 7) + '-01T00:00'); closeModal(); calRefresh(); toast('บันทึกนัดแล้ว');
}
function delEv(id) {
  const e = myEvents().find(x => x.id === id); if (!e) return;
  confirmDo('ลบนัดนี้?', e.title, () => { store.set(evKey(), myEvents().filter(x => x.id !== id)); closeModal(); calRefresh(); toast('ลบนัดแล้ว'); }, () => openEvForm('', id));
}
function evIcs(id) {
  const e = myEvents().find(x => x.id === id); if (!e) return;
  const t = (d, hm) => `${d.replace(/-/g, '')}T${hm.replace(':', '')}00`, esc2 = x => String(x).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT//Service Desk//TH', 'BEGIN:VEVENT', `UID:${e.id}@guru-itsolution`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${t(e.date, e.from)}`, `DTEND:${t(e.date, e.to || e.from)}`, `SUMMARY:${esc2(e.title)}`, e.note ? `DESCRIPTION:${esc2(e.note)}` : '', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc2(e.title)}`, `TRIGGER:-PT${Math.max(0, e.remind)}M`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n') + '\r\n';
  saveBlob(new Blob([ics], { type: 'text/calendar' }), `event-${e.date}.ics`);
  toast('ดาวน์โหลดไฟล์นัดแล้ว — เปิดไฟล์เพื่อเพิ่มลงปฏิทินในเครื่อง');
}
/* นำเข้านัดจากไฟล์ปฏิทิน Outlook (.ics/.csv): แต่ละคนนำเข้าของตัวเอง เก็บเป็น "นัดของฉัน" ในเบราว์เซอร์เครื่องนี้ (ไม่ส่งขึ้นเซิร์ฟเวอร์) · ตัวอ่านไฟล์อยู่ calimport.ts */
let calImp: { all: any[]; fresh: any[]; skipped: number; name: string } | null = null;
const calImpRange = () => { const t = new Date(), a = new Date(t.getTime() - 30 * 86400000), b = new Date(t.getFullYear(), t.getMonth() + 12, t.getDate()); return [ymd(a.getFullYear(), a.getMonth(), a.getDate()), ymd(b.getFullYear(), b.getMonth(), b.getDate())]; };
/* Outlook ส่งออก CSV ตามรหัสอักขระของ Windows (ไทย = windows-874) ไฟล์ที่เป็น UTF-8/UTF-16 ก็อ่านได้ */
function decodeCalFile(buf: ArrayBuffer): string {
  const u = new Uint8Array(buf);
  if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
  if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-874').decode(buf); }
}
let calImpReopen = false;   // เปิดมาจากหน้าต่างปฏิทิน: นำเข้าเสร็จแล้วกลับไปเปิดปฏิทินให้เห็นผล
function openCalImport() {
  if (!currentUser || !isStaff(currentUser)) return;
  calImp = null; calImpReopen = !!$('modalCard').querySelector('.calwrap');
  const have = myEvents().filter(e => e.src === 'outlook').length;
  openModal(`<div class="mh"><h3>นำเข้านัดจาก Outlook</h3>${xbtn()}</div>
    <p class="hint">เลือกไฟล์ปฏิทินที่ส่งออกจาก Outlook ของคุณเอง (.ics หรือ .csv) ระบบเพิ่มเป็น "นัดของฉัน" นำเข้าไฟล์เดิมซ้ำได้ ไม่เกิดนัดซ้ำ</p>
    <p class="hint">ส่งออกจาก Outlook: ปฏิทิน → ไฟล์ → บันทึกปฏิทิน (.ics) · หรือ ไฟล์ → เปิดและส่งออก → นำเข้า/ส่งออก → ส่งออกเป็นไฟล์ → CSV (ชื่อเมนูอาจต่างกันตามเวอร์ชัน)</p>
    <label class="fl">ไฟล์ปฏิทิน<input id="calImpFile" type="file" accept=".ics,.csv,text/calendar,text/csv" onchange="calImpPick(this)"></label>
    <div id="calImpInfo" class="hint" role="status"></div>
    <p class="hint">นัดที่นำเข้าเก็บในเบราว์เซอร์เครื่องนี้ของคุณเท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์ และหัวหน้าทีมมองไม่เห็น · ช่วงที่นำเข้า: 30 วันก่อนถึง 12 เดือนข้างหน้า · ไม่ตั้งเตือนความจำ</p>
    <div class="err" id="calImpErr" role="alert"></div>
    <div class="row end">${have ? `<button class="btn ghost-red" onclick="calImpClear()">ลบนัดที่นำเข้า (${have})</button>` : ''}<button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="calImpGo" onclick="calImpApply()" disabled>นำเข้า</button></div>`);
}
async function calImpPick(input: HTMLInputElement) {
  const f = input.files?.[0]; calImp = null; $('calImpErr').textContent = ''; $('calImpInfo').textContent = ''; ($('calImpGo') as HTMLButtonElement).disabled = true;
  if (!f) return;
  if (f.size > 5_000_000) { $('calImpErr').textContent = 'ไฟล์ใหญ่เกิน 5 MB — ส่งออกเฉพาะช่วงวันที่ที่ต้องการ'; return; }
  try {
    const [from, to] = calImpRange(), all = importCalendarText(f.name, decodeCalFile(await f.arrayBuffer()), from, to);
    const have = new Set(myEvents().map(e => e.id)), fresh = all.filter(e => !have.has(e.id));
    calImp = { all, fresh, skipped: all.length - fresh.length, name: f.name };
    if (!all.length) { $('calImpErr').textContent = 'ไม่มีนัดในช่วง 30 วันก่อนถึง 12 เดือนข้างหน้า'; return; }
    const dates = all.map(e => e.date).sort(), sample = all.slice(0, 3).map(e => `${thDate(e.date)} ${e.from}${e.to ? '–' + e.to : ''} ${esc(e.title)}`).join('<br>');
    $('calImpInfo').innerHTML = `พบ <b>${all.length}</b> นัด (${thDate(dates[0])} – ${thDate(dates[dates.length - 1])}) · เพิ่มใหม่ <b>${fresh.length}</b>${calImp.skipped ? ` · ข้าม ${calImp.skipped} (มีอยู่แล้ว)` : ''}<br><small>ตัวอย่าง:<br>${sample}</small><br><small>ตรวจวันที่/เวลาของตัวอย่างว่าตรงกับ Outlook ก่อนกดนำเข้า</small>`;
    ($('calImpGo') as HTMLButtonElement).disabled = !fresh.length;
  } catch (e) { $('calImpErr').textContent = e.message || 'อ่านไฟล์ไม่ได้'; }
}
function calImpApply() {
  if (!calImp?.fresh.length) return;
  const evs = myEvents(), n = calImp.fresh.length, first = calImp.fresh[0];
  store.set(evKey(), [...evs, ...calImp.fresh.map(({ uid, ...e }) => e)]);
  calSel = first.date; calMonth = new Date(first.date.slice(0, 7) + '-01T00:00'); calImp = null; closeModal(); if (calImpReopen) openCalendar(); else calRefresh(); toast(`นำเข้า ${n} นัดแล้ว`);
}
function calImpClear() {
  const n = myEvents().filter(e => e.src === 'outlook').length;
  if (!n) return;   // ลบเฉพาะนัดที่นำเข้า (นัดที่เพิ่มเองไม่ถูกลบ) นำเข้าไฟล์เดิมใหม่ได้
  store.set(evKey(), myEvents().filter(e => e.src !== 'outlook')); closeModal(); if (calImpReopen) openCalendar(); else calRefresh(); toast('ลบนัดที่นำเข้าแล้ว');
}
/* เตือนความจำ: ตรวจทุก 30 วินาที — เตือนครั้งเดียวต่อนัด เมื่อถึงเวลาเตือนและนัดยังไม่จบ (เปิดเว็บทีหลังเวลาเตือนแต่นัดยังไม่จบ ก็เตือน) */
function checkReminders() {
  if (!currentUser || !isStaff(currentUser)) return;
  const fired = store.get(firedKey(), {}), now = Date.now(); let changed = false;
  for (const e of myEvents()) {
    if (e.remind < 0 || fired[e.id]) continue;
    const start = new Date(`${e.date}T${e.from}`).getTime(), end = e.to ? new Date(`${e.date}T${e.to}`).getTime() : start + 3600000;
    if (now < start - e.remind * 60000 || now >= end) continue;
    fired[e.id] = true; changed = true;
    const msg = `${e.from} ${e.title}`;
    toast(msg, 15000);
    if ('Notification' in window && Notification.permission === 'granted') try { new Notification('เตือนความจำ', { body: `${e.from} · ${e.title}`, icon: 'img/icon-192.png', tag: e.id }); } catch { /* ไม่รองรับ */ }
    if (navigator.vibrate) navigator.vibrate(200);
  }
  if (changed) store.set(firedKey(), fired);
}
setInterval(checkReminders, 30000);

