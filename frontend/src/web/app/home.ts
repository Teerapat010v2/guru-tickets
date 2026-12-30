/* ---------- หน้าแรก: ลูกค้า ---------- */
function homeCustomer(u) {
  const vis = visibleTickets(u).slice().sort(byPriority);
  const toSign = vis.filter(x => canSignOff(u, x));
  const open = vis.filter(isOpen);
  const toRate = vis.filter(x => canRate(u, x)).slice(0, 1);
  const myProjects = projects.filter(p => canSeeProject(u, p) && pct(p) < 100);
  return pageHead(`สวัสดี ${/^คุณ/.test(u.name.trim()) ? '' : 'คุณ'}${esc(u.name)}`, custName(u.customer), '', { tools: false })
  + tiles([
      { icon: 'alert', label: 'แจ้งเหตุ', fn: 'openCreate()' },
      { icon: 'chat', label: 'ติดต่อ', fn: 'openContact()' },
      { icon: 'doc', label: 'รายงาน', fn: "goTab('tickets')" },
      { icon: 'pen', label: 'ร้องเรียน', fn: "openCreate('complaint')" }], 'compact')
  + (pendingJoins(u).length ? fold('c-join', 'คำขอเข้าใช้งาน', `<div class="list dense">${pendingJoins(u).map(joinRow).join('')}</div>`, { count: pendingJoins(u).length, hot: true }) : '')
  + (toSign.length ? fold('c-sign', 'รอคุณเซ็นรับ', list(toSign, { quick: true }), { count: toSign.length, hot: true }) : '')
  + `<div class="sec-h"><h2>งานของฉัน${open.length ? ` <span class="cnt">${open.length}</span>` : ''}</h2><button onclick="goTab('tickets')">ดูทั้งหมด ›</button></div>`
  + (open.length ? list(open.slice(0, 4)) : empty('ไม่มีงานค้าง — ทุกอย่างเรียบร้อย'))
  + (myProjects.length ? fold('c-projects', 'โปรเจกต์ของบริษัท', `<div class="list">${myProjects.map(projCard).join('')}</div>`, { count: myProjects.length }) : '')
  + (toRate.length ? `<button class="mcard nudge" onclick="openRating('${toRate[0].id}')"><i>${ic('star', 22, 1.8)}</i><div><b>บริการครั้งล่าสุดเป็นอย่างไร?</b><small>${esc(toRate[0].subject)} — แตะเพื่อให้คะแนน</small></div>${ic('right', 18, 2)}</button>` : '');
}

/* ---------- ประเภทงานสำหรับทีมงาน: งานบริการ · ร้องเรียน · โปรเจกต์ (ลูกค้าเห็นรายการเดียว ไม่ต้องเลือก) ---------- */
const isMAJob = tk => /^(?:ตรวจเช็ก MA|IT Maintenance Service)/.test(tk.subject) || !!tk.report?.checklist;
/* งานที่มาจาก LINE = "ทิกเก็ต" แยกจาก "แจ้งเหตุ" (งานที่ลูกค้า/ทีมเปิดเองในระบบ) ทั้งชิปหน้างาน ตัวกรอง กราฟ และรายงาน */
/* งานบริการ = งานที่ทีมสั่งให้ช่างไปทำ (รวมงานที่ไปทำให้ลูกค้าแล้ว) · แจ้งเหตุ = เรื่องจาก LINE ที่เอไอคิดว่าต้องไปหน้างาน และยังไม่มีช่างรับ · ทิกเก็ต = เรื่องจาก LINE ที่แก้รีโมท */
const typeOf = tk => isTj(tk) ? 'service' : tk.type === 'complaint' ? 'complaint' : isMAJob(tk) ? 'ma' : tk.line ? 'line' : (b => b && isStaff(b) ? 'service' : 'incident')(users[tk.history?.[0]?.by]);   // ลูกค้าแจ้งเอง = แจ้งเหตุ · ทีมงานสร้าง = งานบริการ (กติกาเดียวกับหน้า ทิกเก็ต: tkCatOf)   // ทุกงานจาก LINE = ทิกเก็ต (รีโมทหรือลงพื้นที่ก็อยู่หมวดเดียวกัน ตัวเลขตรงกับหน้า ทิกเก็ต) · ลงพื้นที่มีป้าย "ลงพื้นที่" บอก
/* ป้ายประเภทงานให้ทีมงานแยกออกทันที: MA (น้ำเงินเข้ม) · แจ้งเหตุ (เทา) · ทิกเก็ต (จาก LINE) · ร้องเรียนมีป้ายของตัวเอง */
/* ป้ายประเภทงานใช้ typeOf เดียวกับทุกหน้า: ทิกเก็ต (ทุกงานจาก LINE) · แจ้งเหตุ · MA · ร้องเรียนมีป้ายของตัวเอง */
const typeTag = tk => { const k = typeOf(tk); return tk.jobKind === 'special' ? '<span class="tag jk-tech" title="งานพิเศษ: ช่าง/แอดมินบันทึกเอง ไม่ต้องเซ็นรับ">งานพิเศษ</span>' : tk.jobKind === 'tech' ? '<span class="tag jk-tech" title="งานช่าง: ไม่ต้องให้ลูกค้าเซ็น · ปิดงานต้องมีรูป ≥ 2">งานช่าง</span>' : k === 'complaint' ? '' : k === 'ma' ? '<span class="tag ma" title="MA = Maintenance Agreement (สัญญาบำรุงรักษา)">MA</span>' : k === 'line' ? '<span class="tag" title="งานจาก LINE">ทิกเก็ต</span>' : '<span class="tag" title="งานที่ต้องลงพื้นที่">แจ้งเหตุ</span>'; };
/* แจ้งเหตุ + ร้องเรียน อยู่ปุ่ม/หน้าเดียวกัน (กลุ่ม 'incident') */
const typeGroup = tk => { const k = typeOf(tk); return k === 'complaint' ? 'incident' : k; };
/* หน้า งาน: ช่างเห็นเฉพาะงานของตัวเอง (หลักหรือร่วม) + งาน MA ของบริษัทที่รับผิดชอบ · ทิกเก็ต LINE ของคนอื่น/ที่ยังไม่มีคนรับอยู่ที่หน้า ทิกเก็ต */
const jobVis = u => visibleTickets(u);   // ช่างถูกกรองเหลือของตัวเองใน visibleTickets แล้ว (ปฏิทิน หน้าแรก รายงาน ใช้ชุดเดียวกัน)
const ofType = (u, arr) => isStaff(u) ? arr.filter(tk => typeGroup(tk) === jobType) : arr;
function jobGo(k) { if (k === 'other') goTab('projects'); else if (k === 'line') { lineView = 'all'; goTab('line'); } else { goTab('tickets'); setJobType(k); } }
function setJobType(k) { jobType = k; maStat = 'all'; maView = 'co'; homeTab = null; filter = 'all'; renderAll(); }
function typeChips(u) {
  const open = k => jobVis(u).filter(tk => typeGroup(tk) === k && isOpen(tk)).length;
  if (jobType === 'line') jobType = 'service';   // ทิกเก็ต LINE อยู่ที่เมนู ทิกเก็ต ไม่ใช่หน้า งาน
  if (jobType === 'complaint') jobType = 'incident';
  const items = [['ma', TYPE_LABEL.ma, 'ma', open('ma')], ['service', TYPE_LABEL.service, 'tool', open('service')], ['incident', 'แจ้งเหตุ / ร้องเรียน', 'siren', open('incident')]];
  return `<div class="tchips tc-type" role="tablist" aria-label="ประเภทงาน">${items.map(([k, l, icon, n]) =>
    `<button role="tab" aria-selected="${jobType === k}" class="${jobType === k ? 'on' : ''}" onclick="animSwap();setJobType('${k}')">${ic(icon, 18, 1.9)}<span class="tc-l">${k === 'ma' ? `<span class="tl-f">${l}</span><span class="tl-s">งาน MA</span>` : k === 'incident' ? `<span class="tl-f">${l}</span><span class="tl-s">แจ้งเหตุ/ร้องเรียน</span>` : l}${n ? ` <b>${n}</b>` : ''}</span></button>`).join('')}</div>`;
}
/* ค่าตัวกรองงานของแดชบอร์ด (ประเภทงาน · ความสำคัญ) — ตั้งในหน้าต่างตัวกรอง (openRptFilter) · ไม่เลือก = ทุกงาน · จำค่าไว้ในเครื่องของแต่ละคน */
type JobF = { type: string[]; cat: string[]; prio: string[] };
let jf: JobF | null = null, jfUid = '';
const jfKey = () => `gitsd-rf-${currentUser?.id}`;
const jfEmpty = (): JobF => ({ type: [], cat: [], prio: [] });
function jobF(): JobF {
  if (!jf || jfUid !== currentUser?.id) {
    const v = store.get(jfKey(), null), arr = x => Array.isArray(x) ? x.map(String) : [];
    jf = { type: arr(v?.type), cat: [], prio: arr(v?.prio) };   // หมวดงานเอาออกจากตัวกรองแล้ว (ค่าที่เคยเลือกไว้ไม่ใช้) jfUid = currentUser?.id;
  }
  return jf;
}
const jfCount = () => { const f = jobF(); return f.type.length + f.cat.length + f.prio.length; };
const jfMatch = tk => { const f = jobF(); return (!f.type.length || f.type.includes(typeOf(tk))) && (!f.cat.length || f.cat.includes(catOf(tk))) && (!f.prio.length || f.prio.includes(tk.priority)); };
/* งานที่แดชบอร์ดนับ = งานที่ผู้ใช้เห็น ผ่านตัวกรองงาน */
const rptTickets = u => { const v = visibleTickets(u); return jfCount() ? v.filter(jfMatch) : v; };

/* ---------- หน้าแรก: ทีมงาน (แท็บ = สิ่งที่ต้องทำ) ---------- */
function workTabs(u) {
  const vis = (wantsDash(u) ? jobVis(u) : ofType(u, jobVis(u))).slice().sort(byPriority);   // แดชบอร์ด: ไม่มีปุ่มประเภทงาน แสดงทุกประเภท
  const f = (k, l, pred) => { const arr = vis.filter(pred); return { k, l, arr }; };
  const dn = () => { const a = f('done', 'เสร็จแล้ว', x => x.status === 'closed'); a.arr = a.arr.slice().sort((x, y) => +new Date(y.report?.at || y.history?.at(-1)?.at || 0) - +new Date(x.report?.at || x.history?.at(-1)?.at || 0)); return a; };
  if (u.role === 'technician') return [
    f('todo', 'ต้องทำ', x => ['assigned', 'in_progress', 'pending'].includes(x.status)),   // รวมงานที่พักไว้
    f('sign', 'รอเซ็นรับ', x => x.status === 'resolved'),
    dn()];
  return [
    f('new', 'รอมอบหมาย', x => x.status === 'new'),
    f('active', 'กำลังทำ', x => ['assigned', 'in_progress', 'pending'].includes(x.status)),
    f('sign', 'รอเซ็นรับ', x => x.status === 'resolved'), dn()];
}
function setHomeTab(k) { homeTab = k; renderAll(); }
function workSection(u) {
  const tabsData = workTabs(u);
  const cur = tabsData.find(t => t.k === homeTab) || tabsData.find(t => t.arr.length) || tabsData[0];
  return `${isStaff(u) && !wantsDash(u) ? typeChips(u) : ''}<div class="tbar">${textTabs(tabsData.map(t => [t.k, t.l, t.arr.length]), cur.k, 'setHomeTab')}</div>
    ${cur.arr.length ? list(cur.k === 'done' ? cur.arr.slice(0, 40) : cur.arr, { quick: true }) : empty('ไม่มีงานในหมวดนี้ตอนนี้')}${cur.k === 'done' && cur.arr.length > 40 ? `<p class="hint" style="text-align:center">แสดง 40 งานล่าสุด จากทั้งหมด ${cur.arr.length} งาน — ดูทั้งหมดที่แท็บ งาน</p>` : ''}`;
}
/* งานที่ช่างคนนี้ออกใบรายงานแล้ว (ใหม่สุดก่อน) — รวมงานที่เป็นช่างร่วม ให้ตรงกับยอดเงิน (techRange ใช้ workOf เหมือนกัน) */
const historyRows = u => visibleTickets(u).filter(x => x.report && workOf(x, u.id)).sort((x, y) => y.report.at - x.report.at);
const monthKey = d => d.getFullYear() * 12 + d.getMonth();
/* งานที่ได้รับมอบหมาย: นัดใกล้สุดขึ้นก่อน (เลยกำหนดอยู่บนสุด) · งานที่ยังไม่นัดวันไว้ท้าย เรียงตามความสำคัญ */
const planKey = x => x.plan?.date ? `${x.plan.date}T${x.plan.from || '00:00'}` : '';
const byPlanSoon = (a, b) => { const ka = planKey(a), kb = planKey(b); return ka && kb ? (ka < kb ? -1 : ka > kb ? 1 : byPriority(a, b)) : ka ? -1 : kb ? 1 : byPriority(a, b); };
const planLate = x => !!x.plan?.date && x.plan.date < new Date().toLocaleDateString('sv');
function planLabel(x) {
  if (!x.plan?.date) return 'ยังไม่นัดวัน';
  const today = new Date().toLocaleDateString('sv'), tmr = new Date(Date.now() + 86400000).toLocaleDateString('sv');
  const tag = x.plan.date === today ? 'วันนี้ · ' : x.plan.date === tmr ? 'พรุ่งนี้ · ' : x.plan.date < today ? 'เลยกำหนด · ' : '';
  return `${tag}${isoToDmy(x.plan.date)} ${x.plan.from}–${x.plan.to}`;
}
function homeTech(u) {
  const mine = visibleTickets(u), today = new Date().toLocaleDateString('sv');
  const m = Object.values(missions).find(x => x.technician === u.id && x.status !== 'completed');
  const todo = mine.filter(x => ['assigned', 'in_progress'].includes(x.status)).length;
  // วันนี้ = นัดวันนี้ + ทิกเก็ต LINE ที่ถืออยู่ (ไม่มีวันนัด ต้องตอบให้จบวันนี้)
  const todayN = mine.filter(x => isOpen(x) && (x.plan?.date === today || (x.line && !x.plan))).length;
  // เสร็จเดือนนี้: ทุกงานที่ช่างอยู่ในทีมและปิดในเดือนนี้ (รวมทิกเก็ต LINE ที่ปิดโดยไม่มีใบรายงาน) — ยอดเงินยังคิดจากใบรายงานเหมือนเดิม
  const doneAll = tickets.filter(t => !isOpen(t) && workOf(t, u.id)).sort((p, q) => (tkDoneT(q) || 0) - (tkDoneT(p) || 0));
  const doneMonth = doneAll.filter(t => ymOf(tkDoneT(t) || 0) === curYm()).length;
  return pageHead(`สวัสดี ${esc(u.name)}`, teams[u.team], '', { tools: false })
  + `<div class="kpis tech-kpis"><div class="kpi"><b>${todo}</b><span>ต้องทำ</span></div><div class="kpi"><b>${todayN}</b><span>งานวันนี้</span></div><div class="kpi"><b>${doneMonth}</b><span>เสร็จเดือนนี้</span></div></div>`
  + `<button class="mcard" onclick="openDevices()"><i>${ic('devices', 22, 1.8)}</i><div><b>อุปกรณ์ลูกค้า</b><small>${devCompanies(u).length} บริษัท MA ที่คุณรับผิดชอบ</small></div>${ic('right', 18, 2)}</button>`
  + (m ? `<button class="mcard" onclick="goTab('mission')"><i>${ic('pin', 22, 1.8)}</i><div><b>ภารกิจที่กำลังทำ</b><small>${MISSION_LABEL[m.status]}</small></div>${ic('right', 18, 2)}</button>` : '')
  + (() => { const a = mine.filter(isOpen).sort(hotFirst(byPlanSoon)), pl = plannedTickets(u);
    const panes = [{ k: 'jobs', l: 'งานที่ได้รับมอบหมาย', n: a.length, body: a.length ?`<div class="jc-grid">${a.slice(0, 3).map(x => jobCard(x)).join('')}</div><button class="btn sm" onclick="goTab('tickets')">ดูทั้งหมด ›</button>` : empty('ไม่มีงานที่ได้รับมอบหมาย') },
      { k: 'plan', l: 'ปฏิทินงาน', n: pl.length, body: calHtml(pl) },
      // งานที่เสร็จแล้ว (ทุกประเภท รวม LINE) ล่าสุดก่อน — ประวัติเต็มอยู่เมนู ประวัติการทำงาน
      { k: 'done', l: 'เสร็จแล้ว', n: doneAll.length, body: doneAll.length ? `<div class="jc-grid">${doneAll.slice(0, 10).map(x => jobCard(x)).join('')}</div><button class="btn sm" onclick="goTab('history')">ประวัติทั้งหมด ›</button>` : empty('ยังไม่มีงานที่เสร็จ', 'doc') }];
    const cur = panes.find(p => p.k === techTab) || panes[0];
    return `<div class="tbar">${textTabs(panes.map(p => [p.k, p.l, p.n]), cur.k, 'setTechTab')}</div>${cur.body}`; })()
}
function setTechTab(k) { techTab = k; renderAll(); }
/* ประวัติการทำงานของช่าง: แยกเป็นเดือน เดือนล่าสุดเปิดไว้ */
let histView = 'all';
const setHistView = k => { histView = k; renderAll(); };
/* ประวัติทิกเก็ต LINE ของช่าง (แยกจากใบรายงาน): ทุกงาน LINE ที่รับไว้ จัดกลุ่มรายเดือน */
function lineHistHtml(uid) {
  const rows = lineTickets().filter(t => techsOf(t).includes(uid)).sort((a, b) => +new Date(b.history[0].at) - +new Date(a.history[0].at)), months = [];
  rows.forEach(t => { const k = ymOf(t.history[0].at); (months.find(g => g.k === k) || (months.push({ k, rows: [] }), months.at(-1))).rows.push(t); });
  return months.length ? months.map((g, i) => fold('lh-' + g.k, lineMonth(g.k), `<div class="lt-list">${g.rows.map(ltCard).join('')}</div>`, { count: g.rows.length, open: i === 0 })).join('')
    : empty('ยังไม่มีทิกเก็ต LINE ที่รับไว้', 'chat');
}
function renderHistory() {
  const u = currentUser, rows = historyRows(u), months = [];
  const ln = lineTickets().filter(t => techsOf(t).includes(u.id)).length;
  const tabs = lineOk ? `<div class="tbar">${textTabs([['all', 'ใบรายงาน', rows.length], ['line', 'ทิกเก็ต LINE', ln]], histView, 'setHistView')}</div>` : '';
  if (histView === 'line' && lineOk) return pageHead('ประวัติการทำงาน', `ทิกเก็ต LINE ${ln} งาน`) + tabs + lineHistHtml(u.id);
  rows.forEach(x => { const k = monthKey(x.report.at); (months.find(g => g.k === k) || (months.push({ k, d: x.report.at, rows: [] }), months.at(-1))).rows.push(x); });
  return pageHead('ประวัติการทำงาน', rows.length ? `ทั้งหมด ${rows.length} งาน · ${hrs(rows.reduce((t, x) => t + (+x.report.hours || 0), 0))}` : '')
  + tabs + (months.length ? months.map((g, i) => fold('h-' + g.k, g.d.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }),
      `<div class="card">${g.rows.map(x => `<div class="rrow">
        <div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span>${fmtD(x.report.at)}</span><span>${hrs(x.report.hours)}</span></div>
          <b>${esc(x.subject)}</b><p class="rr-sum" data-notr>${esc(x.report.summary)}</p><small>${esc(custName(x.customer))} · ${esc(siteLabel(x))}${x.report.km != null ? ` · ${num(x.report.km)} กม.` : ''}</small>${signBadge(x)}</div>
        <button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}" title="ดูใบรายงาน">${ic('doc', 20, 1.8)}</button></div>`).join('')}</div>`,
      { count: g.rows.length, open: i === 0 })).join('')
    : empty('ยังไม่มีงานที่ทำเสร็จ — งานที่ออกใบรายงานแล้วจะมาอยู่ที่นี่', 'clock'));
}
/* ลูกค้าสัญญา MA: เดือนนี้มีงาน MA แล้วหรือยัง ทำถึงไหน — คนที่ยังไม่มีงานขึ้นก่อน */
/* ปุ่มแผนที่ในการ์ด MA (เฉพาะงานที่ต้องไปวันนี้): สถานที่ของงาน (หรือสถานที่แรกของบริษัท) → Google Maps แท็บใหม่ · อยู่ในการ์ดจึงเป็น span ไม่ใช่ปุ่มซ้อนปุ่ม */
const maMapBtn = (c, t) => { const st = (t && siteOf(t)) || c.sites?.[0], u = st ? siteMap(st) : '';
  return u ? `<span class="ma-map" role="link" tabindex="0" title="เปิดแผนที่ ${esc(st.name || c.name)}" aria-label="เปิดแผนที่ ${esc(c.name)}" data-href="${esc(u)}" onclick="event.stopPropagation();window.open(this.dataset.href,'_blank','noopener')" onkeydown="if(event.key==='Enter'){event.stopPropagation();event.preventDefault();this.click()}">${ic('pin', 14, 2.2)}แผนที่</span>` : ''; };
const maCoRow = ({ c, t, flags, visit, due, rank }, always, tk = false) => `<button class="trow ma-r${t ? ' s-' + t.status : ''}${t && isUnread(t) ? ' tkun' : ''}${t ? maCls(t) : ''}${rank < 2 && !(t && techsOf(t).length) ? ' ma-wait' : ''}" onclick="${t && (!always || tk) ? `openTicket('${t.id}')` : `openPartner('${c.id}')`}"><span class="tr-ic">${ic('ma', 20, 1.8)}</span><div class="tr-m"><b>${always && tickets.some(x => x.customer === c.id && isMAJob(x) && (isOpen(x) || x.status === 'resolved')) ? `<span class="mdot${t && t.status === 'in_progress' ? ' ip' : ''}" aria-label="มีงานค้างหรือยังไม่เซ็น"></span>` : ''}${esc(c.name)}</b><small>${t ? `<span class="st">${t.status === 'closed' ? 'ปิดงานแล้ว' : STATUS_LABEL[t.status]}</span>` + (siteLabel(t) !== '-' ? ' · ' + esc(siteLabel(t)) : '') : esc(c.sites[0]?.name || '')}${always && (visit || due) ? ` · ${visit || due.slice(0, 7) === new Date().toLocaleDateString('sv').slice(0, 7) ? 'ต้องไปวันที่' : 'ครั้งถัดไป'} ${fmtD(new Date((visit || due) + 'T00:00'))}` : ''}${flags.length ? `<span class="ma-flag">${t || c.sites[0]?.name ? ' · ' : ''}${flags.join(' · ')}</span>` : ''}</small></div>${visit === isoDay() && t && isOpen(t) ? maMapBtn(c, t) : ''}${ic('right', 16, 2)}</button>`;
function maMonthFold(key, always = false) {
  if (!maLoaded && canManagePartners(currentUser)) { maLoaded = true; loadMaSchedules().then(renderAll); }   // ตารางงาน MA โหลดครั้งเดียว เพื่อรู้ว่าตารางไหนยังไม่มีช่างประจำ
  const ym = monthKey(new Date());
  const rows = Object.values(customers).filter(c => c.contract === 'ma' && canSeeCompany(currentUser, c.id)).flatMap(c => {
    // ช่างเห็นเฉพาะงาน MA ที่มอบหมายให้ตัวเอง (หัวหน้าทีม/แอดมินเห็นทุกงาน) — เดิมหยิบงานล่าสุดของบริษัทโดยไม่ดูผู้รับผิดชอบ
    const ts = visibleTickets(currentUser).filter(x => x.customer === c.id && isMAJob(x) && monthKey(x.plan?.date ? new Date(x.plan.date + 'T00:00') : x.history[0].at) === ym)   // เดือนของงาน = เดือนที่นัดไป (ไม่ใช่เดือนที่เปิดงาน) งานที่ไปแล้วเดือนนี้จึงไม่ขึ้น "ยังไม่มีงาน".sort((a, b) => b.history[0].at - a.history[0].at);
    const op = ts.filter(isOpen).sort(byPlanSoon);   // บริษัทเดียวมีหลายนัดในเดือน: แสดงทุกนัดที่ยังไม่เสร็จ เรียงวันที่ต้องไปก่อน (เดิมหยิบแค่งานใหม่สุด นัดแรกเลยหาย)
    return (op.length ? op : ts.slice(0, 1).concat(ts.length ? [] : [undefined])).map(t => {
    const sch = maSchedules.filter(x => x.customerId === c.id && x.active), noSched = maLoaded && !maErr && !sch.length, noTech = sch.some(x => !x.assignee);
    const flags = [!t && 'ยังไม่มอบหมาย', t && !t.assignee && !['resolved', 'closed'].includes(t.status) && 'ยังไม่มอบหมายช่าง', noTech && !(t && !t.assignee) && 'ตารางยังไม่มีช่างประจำ', noSched && 'ยังไม่ตั้งตารางงาน MA'].filter(Boolean);
    return { c, t, flags, visit: t && isOpen(t) ? t.plan?.date || new Date(t.history[0].at).toLocaleDateString('sv') : null, due: maDue.find(x => x.customerId === c.id)?.next, rank: flags.length ? 0 : ['resolved', 'closed'].includes(t.status) ? 2 : 1 };
  }); }).sort((a, b) => {   // เรียงตามวันที่ต้องไป/ครั้งถัดไป ใกล้สุดก่อน · งานเสร็จแล้วไว้ท้าย · ไม่มีวันที่ต่อท้ายงานที่มีวัน
    const da = a.visit || a.due || '', db = b.visit || b.due || '', fa = a.rank === 2, fb = b.rank === 2;
    return Number(!!b.t && maHot(b.t)) - Number(!!a.t && maHot(a.t)) || Number(fa) - Number(fb) || (da && db ? (da < db ? -1 : da > db ? 1 : 0) : da ? -1 : db ? 1 : 0) || custName(a.c.id).localeCompare(custName(b.c.id), 'th');
  });
  if (!rows.length) return always ? empty('ยังไม่มีบริษัท MA ที่คุณรับผิดชอบ', 'building') : '';
  const open = rows.filter(r => r.rank < 2).length;
  return fold(key, 'MA เดือนนี้ <small class="muted">(สัญญาบำรุงรักษา)</small>', `<div class="card cols2">${rows.map(r => maCoRow(r, always)).join('')}</div>`, { count: open, open: always || open > 0, start: ['r-ma', 'a-ma', 'l-ma'].includes(key) ? 'closed' : undefined });
}
/* ---------- หน้าหลักแบบแดชบอร์ด (ภาพรวมงาน) — เฉพาะบัญชีที่เจ้าของระบุ (สั่ง 1 ธ.ค. 2026) · บัญชีอื่นใช้หน้าหลักเดิม ----------
   การ์ดตัวเลข 4 ช่อง · กราฟงานเข้า/งานเสร็จ 7 วัน · งานเปิดตามประเภท (โดนัท) · งานล่าสุด · ช่างที่ปิดงานมากสุดเดือนนี้
   หน้าหลักเดิมของบัญชีนี้ยังอยู่ต่อด้านล่าง (ไม่ลบหน้าจอเดิม) */
const DASH_EMAILS = ['teerapatchiaram5@gmail.com', 'teerapatchiamram5@gmail.com'];   // สะกดได้ทั้งสองแบบ (ชื่อบัญชี Chiamram)
const wantsDash = u => u.role === 'admin' || isManager(u) && DASH_EMAILS.includes(String(u.email || users[u.id]?.email || '').trim().toLowerCase());
/* ช่วงเวลาของแดชบอร์ด: วันนี้ / สัปดาห์นี้ (จันทร์–วันนี้) / เดือนนี้ / เลือกวันที่เอง */
let dashP = 'month', dashFrom = '', dashTo = '', dashYm = '';   // dashYm = เดือนย้อนหลังที่เลือก (ว่าง = เดือนนี้)
function dashRange() {
  const today = new Date().toLocaleDateString('sv'), len = (a: string, b: string) => Math.round((+new Date(b + 'T12:00') - +new Date(a + 'T12:00')) / 86400000) + 1;
  const custom = dashP === 'custom' && !!dashFrom && !!dashTo && dashFrom <= dashTo;
  let from = today.slice(0, 8) + '01', to = today, label = 'เดือนนี้', prevLabel = 'เดือนก่อน';
  if (dashP === 'today') { from = today; label = 'วันนี้'; prevLabel = 'เมื่อวาน'; }
  else if (dashP === 'week') { from = addDays(today, -((new Date().getDay() + 6) % 7)); label = 'สัปดาห์นี้'; prevLabel = 'สัปดาห์ก่อน'; }
  else if (custom) { from = dashFrom; to = dashTo; label = `${isoToDmy(from)}–${isoToDmy(to)}`; prevLabel = 'ช่วงก่อนหน้า'; }
  if (dashP === 'month' && dashYm && dashYm < today.slice(0, 7)) { from = dashYm + '-01'; to = new Date(+dashYm.slice(0, 4), +dashYm.slice(5), 0).toLocaleDateString('sv'); label = new Date(from + 'T12:00').toLocaleDateString(loc(), { month: 'short', year: 'numeric' }); prevLabel = 'เดือนก่อนหน้า'; }
  const pt = addDays(from, -1), monthMode = !(dashP === 'today' || dashP === 'week' || custom);
  const pf = monthMode ? pt.slice(0, 8) + '01' : addDays(pt, -(len(from, to) - 1));   // เดือนนี้เทียบทั้งเดือนก่อน · ช่วงอื่นเทียบช่วงก่อนหน้าที่ยาวเท่ากัน
  return { from, to, label, prevLabel, pf, pt, n: len(from, to) };
}
function setDashPeriod(k: string) { dashP = k; if (k === 'custom' && !dashFrom) { dashTo = new Date().toLocaleDateString('sv'); dashFrom = addDays(dashTo, -6); } renderAll(); }
let dashList: { title: string; k: string; items: any[] }[] = [];
const DASH_KL = { line: 'ทิกเก็ต', incident: 'แจ้งเหตุ', service: 'งานช่าง', project: 'โปรเจกต์', maA: 'MA มอบหมายแล้ว', maD: 'MA เสร็จแล้ว', maU: 'MA ยังไม่มอบหมาย' };
/* กดตัวเลขในตารางบริษัท: 1 งาน = เปิดเลย (MA ที่ยังไม่มอบหมาย = การ์ดมอบหมาย) · หลายงาน = รายการให้เลือก */
function dashCell(i: number) {
  const d = dashList[i]; if (!d) return;
  const kind = x => d.k !== 'day' ? '' : `<span>${x.pj ? 'โปรเจกต์' : x.jobKind === 'special' ? 'งานพิเศษ' : TYPE_LABEL[typeGroup(x)]}</span> · `;   // รายการของแท่งกราฟมีหลายประเภทปนกัน
  const one = (x: any) => x.pj ? openProject(x.pj.id) : x.c ? newMaFor(x.c.id) : d.k === 'maU' && canAssign(currentUser, x) ? openAssign(x.id) : openTicket(x.id);
  if (d.items.length === 1) return one(d.items[0]);
  openModal(`<div class="mh"><h3>${esc(d.title)}</h3>${xbtn()}</div><div class="dc-l">${d.items.map((x, j) => x.pj
    ? `<div class="dc-r"><button onclick="dashCellGo(${i},${j})"><b>${esc(x.pj.name)}</b><small>${kind(x)}ความคืบหน้า ${pct(x.pj)}%${pjDay(x.pj) ? ' · กำหนด ' + fmtD(new Date(pjDay(x.pj) + 'T00:00')) : ''}</small></button></div>`
    : x.c
    ? `<div class="dc-r"><button onclick="dashCellGo(${i},${j})"><b>${esc(x.c.name)}</b><small>ยังไม่มีงาน MA เดือนนี้</small></button></div>`
    : `<div class="dc-r"><button onclick="dashCellGo(${i},${j},1)"><b>${esc(x.subject)}</b><small>${kind(x)}${x.id} · ${STATUS_LABEL[x.status]}${d.k === 'day' && x.customer ? ' · ' + esc(custName(x.customer)) : ''}${x.plan?.date ? ' · นัด ' + fmtD(new Date(x.plan.date + 'T00:00')) : ''}${techsOf(x).length ? ' · ' + esc(nicksOf(x)) : ''}</small></button>${d.k === 'maU' && canAssign(currentUser, x) ? `<button class="btn sm primary" onclick="dashCellGo(${i},${j})">มอบหมาย</button>` : ''}</div>`).join('')}</div>`);
}
function newMaFor(cid: string) { openCreate(); pickCustId(cid); }   // บริษัท MA ที่ยังไม่มีงานเดือนนี้ → ฟอร์มสร้างงาน MA ใส่บริษัทให้แล้ว
function dashCellGo(i: number, j: number, view = 0) {
  const x = dashList[i].items[j]; closeModal();
  if (x.pj) openProject(x.pj.id); else if (x.c) newMaFor(x.c.id); else if (!view && dashList[i].k === 'maU') openAssign(x.id); else openTicket(x.id);
}
function dashYmGo(n: number) { const cur = new Date().toLocaleDateString('sv').slice(0, 7), b = dashYm || cur, d = new Date(+b.slice(0, 4), +b.slice(5) - 1 + n, 1), k = d.toLocaleDateString('sv').slice(0, 7); dashYm = k >= cur ? '' : k; renderAll(); }
function setDashRange() { dashFrom = ($('dFrom') as HTMLInputElement).value; dashTo = ($('dTo') as HTMLInputElement).value; renderAll(); }
function homeDash(u, base) {
  const day = (t: number) => new Date(t).toLocaleDateString('sv'), today = day(Date.now()), ym = today.slice(0, 7);
  const all = visibleTickets(u), open = all.filter(isOpen);
  const waiting = open.filter(t => t.status === 'new' && !t.assignee).length, signWait = all.filter(t => t.status === 'resolved').length;
  const rg = dashRange(); dashList = [];
  const doneIn = (a: string, b: string) => all.filter(t => !isOpen(t) && !isNaN(tkDoneT(t)) && day(tkDoneT(t)) >= a && day(tkDoneT(t)) <= b).length;
  const doneM = doneIn(rg.from, rg.to), doneP = doneIn(rg.pf, rg.pt), delta = doneP ? Math.round((doneM - doneP) / doneP * 100) : null;
  const kpi = (icon: string, label: string, val: string, sub: string, fn: string, hot = false) =>
    `<button class="dsh-kpi" onclick="${fn}"><i class="dsh-ki">${ic(icon, 22, 1.8)}</i><span><small>${label}</small><b>${val}</b><em class="${hot ? 'hot' : ''}">${sub}</em></span></button>`;
  // แถวบน = การ์ดประเภทงาน: ค้างอยู่ตอนนี้ + เข้า/เสร็จในช่วงที่เลือก (กดแล้วไปหน้างานของประเภทนั้น)
  const kinds: [string, string, string, string][] = [['service', TYPE_LABEL.service, 'dsh-c1', 'tool'], ['other', 'งานอื่นๆ', 'dsh-c2', 'flagline'], ['line', TYPE_LABEL.line, 'dsh-c3', 'ticket'], ['ma', 'IT Maintenance Service', 'dsh-c4', 'ma']];   // งานอื่นๆ = โปรเจกต์ + งานพิเศษ (เจ้าของสั่งแทนการ์ดแจ้งเหตุ/ร้องเรียน 11 ธ.ค. 2026)
  // งานช่าง/MA นับวันที่ไปทำจริง: วันที่กดเริ่มงาน → วันที่เสร็จ → (ยังไม่ไป) วันนัด → วันเปิดงาน · ไม่นับวันที่จ่ายงาน
  const at = (t): number => {
    if (!['service', 'ma'].includes(typeGroup(t))) return t.history[0].at.getTime();
    const go = t.history.find(h => h.to === 'in_progress');
    if (go) return new Date(go.at).getTime();
    const dn = tkDoneT(t); if (!isNaN(dn)) return dn;
    if (typeGroup(t) === 'ma') return NaN;   // MA ที่ยังไม่ได้ไป ยังไม่ขึ้นกราฟ
    return t.plan?.date ? new Date(`${t.plan.date}T${t.plan.from || '00:00'}`).getTime() : t.history[0].at.getTime();
  };
  const inRg = (ms: number) => day(ms) >= rg.from && day(ms) <= rg.to;
  // งานอื่นๆ = งานพิเศษ (วันที่ในใบรายงาน) + โปรเจกต์ (วันกำหนดเสร็จ) · งานพิเศษไม่นับซ้ำในการ์ดงานช่าง/บริการ
  const spJobs = all.filter(t => t.jobKind === 'special' && t.report), pjAll = projects.filter(p => canSeeProject(u, p));
  const spMs = (t): number => new Date(t.report.at).getTime(), pjMs = (p): number => new Date(p.due.toLocaleDateString('sv') + 'T12:00').getTime();
  const grp = (t) => t.jobKind === 'special' ? 'other' : typeGroup(t);
  const pjP = (p): number => p.tasks.length ? Math.round(p.tasks.filter(x => x.done).length / p.tasks.length * 100) : 0;   // ความคืบหน้าโปรเจกต์ (ชื่อ pct ในฟังก์ชันนี้ถูกใช้กับลูกศรเปอร์เซ็นต์)
  const inR = (ms: number, a: string, b: string) => day(ms) >= a && day(ms) <= b;
  const kc = kinds.map(([k, l, c, icon]) => {
    if (k === 'other') {
      const end = dashP === 'month' && rg.to >= today ? lastDayOf(rg.to.slice(0, 7)) : dashP === 'week' ? addDays(rg.from, 6) : rg.to;   // งานพิเศษที่ลงวันล่วงหน้าในเดือน/สัปดาห์นี้ต้องนับด้วย
      const sp = spJobs.filter(t => inR(spMs(t), rg.from, end)), pj = pjAll.filter(p => inR(pjMs(p), rg.from, end));
      return { k, l, c, icon, n: pjAll.filter(p => pjP(p) < 100).length, hot: 0, i: sp.length + pj.length, np: pj.length, ns: sp.length,
        p: spJobs.filter(t => inR(spMs(t), rg.pf, rg.pt)).length + pjAll.filter(p => inR(pjMs(p), rg.pf, rg.pt)).length, d: sp.length + pj.filter(p => pjP(p) === 100).length };
    }
    const of = all.filter(t => grp(t) === k); return { k, l, c, icon, n: of.filter(isOpen).length, hot: of.filter(t => t.priority === 'urgent' && inRg(at(t))).length, np: 0, ns: 0,
    i: of.filter(t => inRg(at(t))).length, p: of.filter(t => { const x = day(at(t)); return x >= rg.pf && x <= rg.pt; }).length, d: of.filter(t => !isOpen(t) && !isNaN(tkDoneT(t)) && inRg(tkDoneT(t))).length }; });
  const pct = (x) => x.p ? `<u class="dsh-pill ${x.i < x.p ? 'down' : ''}">${x.i >= x.p ? '↗' : '↘'} ${Math.round(Math.abs(x.i - x.p) / x.p * 100)}%</u>` : '';
  const kpis = `<div class="dsh-kpis">${kc.map(x => `<button class="dsh-kpi dsh-kc" onclick="jobGo('${x.k}')"><span class="dsh-kt"><i class="dsh-ki" style="--k:var(--${x.c.slice(4)})">${ic(x.icon, 22, 1.8)}</i><small>${esc(x.l)}</small></span><span class="dsh-kv"><b>${num(x.i)}</b>${pct(x)}<em>${rg.prevLabel} ${x.p}</em></span><em class="${x.hot ? 'hot' : ''}">${x.k === 'other' ? `โปรเจกต์ ${x.np} · งานพิเศษ ${x.ns} · ค้างอยู่ ${x.n}` : `${x.hot ? `ด่วนมาก ${x.hot} · ` : ''}เสร็จ ${x.d} · ค้างอยู่ ${x.n}`}</em></button>`).join('')}</div>`;
  // กราฟแท่งคู่: งานเข้า (เปิดใหม่) กับ งานเสร็จ ต่อวัน 7 วันล่าสุด
  // วันในกราฟ: ตามช่วงที่เลือก (ยาวเกิน 31 วันแสดง 31 วันสุดท้าย) · วันเดียวแสดง 7 วันจนถึงวันนั้นเพื่อให้เห็นแนวโน้ม
  const hourly = rg.n === 1, nd = hourly ? 24 : Math.min(rg.n, 31);   // วันเดียว = รายชั่วโมง
  const days = hourly ? Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) : Array.from({ length: nd }, (_, i) => addDays(rg.to, -(nd - 1) + i));
  const keyOf = (ms: number) => hourly ? (day(ms) === rg.from ? String(new Date(ms).getHours()).padStart(2, '0') : '') : day(ms);
  const inBar: any[][][] = kc.map(x => days.map(d => x.k === 'other' ? [...spJobs.filter(t => keyOf(spMs(t)) === d), ...pjAll.filter(p => keyOf(pjMs(p)) === d).map(pj => ({ pj }))] : all.filter(t => grp(t) === x.k && keyOf(at(t)) === d)));
  const perK = inBar.map(r => r.map(a => a.length));   // งานที่เปิดในแต่ละช่วง แยกตามประเภท
  const tots = days.map((_, i) => perK.reduce((a, r) => a + r[i], 0));
  const max = Math.max(4, ...tots), wide = window.innerWidth >= 960, W = wide ? 960 : 560, H = wide ? 220 : 240, L = 28, B = 26, T = 22, cw = (W - L) / nd, bw = Math.min(wide ? 46 : 30, cw / 1.6);   // คอม: กราฟแบนกว้าง (ไม่สูงเกินจอ)
  const y = (v: number) => T + (H - T - B) * (1 - v / max), step = Math.max(1, Math.ceil(max / 4));
  const grid = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="dsh-grid"/><text x="${L - 6}" y="${y(v) + 4}" class="dsh-ax" text-anchor="end">${v}</text>`).join('');
  const dl = (d: string) => hourly ? `${d}:00` : new Date(d + 'T12:00').toLocaleDateString(loc(), { weekday: 'short', day: 'numeric' });
  const axl = (d: string, i: number) => hourly ? (i % 3 === 0 ? d : '') : nd <= 10 ? dl(d) : i % Math.ceil(nd / 8) === 0 || i === nd - 1 ? String(new Date(d + 'T12:00').getDate()) : '';
  const sum = tots.reduce((a, b) => a + b, 0);
  // 1 วัน 1 แท่ง ซ้อนกันตามสีประเภทงาน: เลขในช่องสี = จำนวนงานประเภทนั้น, เลขบนแท่ง = รวมของวัน (ช่องเตี้ยเกินไม่ใส่เลข ดูได้จาก tooltip)
  const bars = days.map((d, i) => { const cx = L + cw * i + cw / 2;
    const tip = `${dl(d)} · ${tots[i]} งาน` + kc.map((x, k) => perK[k][i] ? ` · ${x.l} ${perK[k][i]}` : '').join('');
    let base = 0;
    const col = kc.map((x, k) => { const n = perK[k][i]; if (!n) return ''; const top = y(base + n), h = y(base) - top; base += n;
      return `<rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${Math.max(1, h - 1.5)}" rx="3" class="dsh-seg ${x.c}"/>${h >= 12 ? `<text x="${cx}" y="${top + h / 2 + 4}" class="dsh-sn" text-anchor="middle">${n}</text>` : ''}`; }).join('')
      + (tots[i] ? `<text x="${cx}" y="${y(tots[i]) - 5}" class="dsh-peak" text-anchor="middle">${nd <= 10 && !hourly ? `${tots[i]} งาน` : tots[i]}</text>` : '');
    const reg = tots[i] ? dashList.push({ title: `งานเข้าใหม่ · ${hourly ? `${d}:00` : new Date(d + 'T12:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short', year: '2-digit' })} · ${tots[i]} งาน`, k: 'day', items: inBar.flatMap(r => r[i]) }) - 1 : -1;   // กดแท่ง = รายชื่องานชุดเดียวกับที่นับในแท่ง
    return `<g class="dsh-hit"${reg < 0 ? '' : ` role="button" tabindex="0" aria-label="${tip}" onclick="dashCell(${reg})"`}><title>${tip}</title><rect x="${cx - cw / 2}" y="${T}" width="${cw}" height="${H - B - T}" fill="transparent"/>${col}</g><text x="${cx}" y="${H - 8}" class="dsh-ax" text-anchor="middle">${axl(d, i)}</text>`; }).join('');
  const legend = `<div class="dsh-leg dsh-kl">${kc.map((x, k) => `<span><i class="${x.c}"></i>${esc(x.l)} <b>${perK[k].reduce((a, n) => a + n, 0)}</b></span>`).join('')}</div>`;
  const chart = `<section class="card dsh-card dsh-chart"><div class="dsh-h"><h3>งานเข้าใหม่</h3><small>${hourly ? 'รายชั่วโมง · ' : ''}${esc(rg.label)} · รวม ${sum} งาน</small></div>${legend}
    <svg viewBox="0 0 ${W} ${H}" class="dsh-svg" role="group" aria-label="กราฟงานเข้าใหม่ ${esc(rg.label)} รวม ${sum} งาน">${grid}${bars}</svg></section>`;
  // โดนัท: งานที่ยังไม่เสร็จ แยกตามประเภท (สีตามประเภท ไม่ตามอันดับ)
  const tot = kc.reduce((a, x) => a + x.i, 0);
  const R = 52, C = 2 * Math.PI * R; let acc = 0;
  const arcs = tot ? kc.filter(x => x.i).map(x => { const len = x.i / tot * C, gap = kc.filter(z => z.i).length > 1 ? 3 : 0, s = `<circle r="${R}" cx="70" cy="70" class="${x.c}" fill="none" stroke-width="18" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"><title>${x.l} ${x.i} งาน</title></circle>`; acc += len; return s; }).join('') : `<circle r="${R}" cx="70" cy="70" fill="none" stroke-width="18" class="dsh-empty"/>`;
  const donut = `<section class="card dsh-card"><div class="dsh-h"><h3>ประเภทงานที่มีมากสุด</h3><small>${esc(rg.label)}</small></div>
    <div class="dsh-dn"><svg viewBox="0 0 140 140" class="dsh-donut" role="img" aria-label="งาน ${tot} งาน ${esc(rg.label)}">${arcs}<text x="70" y="66" text-anchor="middle" class="dsh-dn-l">ทั้งหมด</text><text x="70" y="88" text-anchor="middle" class="dsh-dn-n">${tot}</text></svg>
    <ul class="dsh-dl">${kc.slice().sort((a, b) => b.i - a.i).map(x => `<li><button onclick="jobGo('${x.k}')"><i class="${x.c}"></i><span>${esc(x.l)}</span><b>${x.i}</b><small>${tot ? Math.round(x.i / tot * 100) : 0}%</small></button></li>`).join('')}</ul></div></section>`;
  const where = t => t.customer ? enCust(t.customer) : branches.find(b => b.id === t.branch)?.name || '-';
  /* ตารางบริษัทที่มีงาน: ทิกเก็ต · แจ้งเหตุ · งานช่าง · MA (มอบหมายแล้ว / ยังไม่มอบหมาย / เสร็จแล้ว) · รวม
     MA นับตามวันนัดไป (ไม่มีวันนัด = วันเปิดงาน) · ช่วงที่คลุมเดือนนี้: บริษัท MA ที่ยังไม่มีงานเลย นับเป็น "ยังไม่มอบหมาย" */
  type CoRow = { syn: number; project: number; line: number; incident: number; service: number; maA: number; maU: number; maD: number };
  const coItems = new Map<string, any[]>(), pushIt = (n: string, k: string, x: any) => { const key = n + '|' + k; (coItems.get(key) ?? coItems.set(key, []).get(key)!).push(x); };
  
  const byCo = new Map<string, CoRow>(), rowOf = k => byCo.get(k) ?? (byCo.set(k, { syn: 0, project: 0, line: 0, incident: 0, service: 0, maA: 0, maU: 0, maD: 0 }), byCo.get(k)!);
  const rgAt = t => (typeGroup(t) === 'ma' && t.plan?.date ? new Date(t.plan.date + 'T00:00').getTime() : t.history[0].at.getTime());
  const maTo = rg.label === 'เดือนนี้' ? new Date(+rg.to.slice(0, 4), +rg.to.slice(5, 7), 0).toLocaleDateString('sv') : rg.to;   // งาน MA ที่นัดไว้ช่วงหลังวันนี้ของเดือนนี้ ก็นับเข้าเดือนนี้
  for (const t of all) if (typeGroup(t) === 'ma' ? day(rgAt(t)) >= rg.from && day(rgAt(t)) <= maTo : inRg(rgAt(t))) {
    const r = rowOf(where(t)), g = typeGroup(t);
    if (g === 'ma') { const k = !isOpen(t) ? 'maD' : techsOf(t).length ? 'maA' : 'maU'; r[k]++; pushIt(where(t), k, t); } else { r[g] = (r[g] || 0) + 1; pushIt(where(t), g, t); }
  }
  const today0 = new Date().toLocaleDateString('sv');
  for (const p of projects) if (canSeeProject(u, p)) { const d = pjDay(p) || (rg.to >= today0 ? today0 : ''); if (d >= rg.from && d <= maTo) { const n = p.customer ? enCust(p.customer) : 'ไม่ระบุบริษัท'; rowOf(n).project++; pushIt(n, 'project', { pj: p }); } }   // โปรเจกต์นับตามกำหนดส่ง · ไม่มีกำหนด = นับเข้าช่วงที่คลุมวันนี้
  if (rg.from <= today0.slice(0, 7) + '-01' && rg.to >= today0) Object.values<any>(customers).filter(c => c.contract === 'ma' && canSeeCompany(u, c.id)).forEach(c => { const nm = c.engName || c.name, r = rowOf(nm); if (!(r.maA + r.maU + r.maD)) { r.syn++; pushIt(nm, 'maU', { c }); } });
  const coTot = (r: CoRow) => r.project + r.line + r.incident + r.service + r.maA + r.maU + r.maD;
  const coRank = [...byCo].filter(([, r]) => coTot(r) + r.syn).sort((a, b) => coTot(b[1]) - coTot(a[1]) || a[0].localeCompare(b[0], 'th'));
  const coSum = (k: keyof CoRow) => coRank.reduce((a, [, r]) => a + r[k], 0), coCell = (n, c = '', nm = '', k = '') => `<td class="n${n ? '' : ' z'}${c}">${n ? (nm ? `<button class="dc" onclick="dashCell(${dashReg(nm, k)})">${n}</button>` : n) : '–'}</td>`;
  const dashReg = (nm: string, k: string) => dashList.push({ title: `${nm} · ${DASH_KL[k]}`, k, items: coItems.get(nm + '|' + k) || [] }) - 1;
  const lnk = (cls: string, txt: string, nm: string, k: string) => nm ? `<button class="${cls}" onclick="dashCell(${dashReg(nm, k)})">${txt}</button>` : `<span class="${cls}">${txt}</span>`;
  const maTxt = (a: number, d: number, u: number, nm = '') => [a ? lnk('mt-a', `มอบหมายแล้ว ${a}`, nm, 'maA') : '', d ? lnk('mt-d', `เสร็จแล้ว ${d}`, nm, 'maD') : '', u ? lnk('mt-u', `ยังไม่มอบหมาย ${u}`, nm, 'maU') : ''].filter(Boolean).join('') || '<span class="z">–</span>';
  const recentCard = `<section class="card dsh-card dsh-recent"><div class="dsh-h"><h3>บริษัทที่มีงาน <small class="muted">${coRank.length} บริษัท</small></h3><small>${esc(rg.label)}</small></div>
    <div class="dsh-tw"><table class="dsh-tb"><thead><tr><th class="co">บริษัท</th><th>ทิกเก็ต</th><th>แจ้งเหตุ</th><th>งานช่าง</th><th>โปรเจกต์</th><th class="ma">IT Maintenance Service</th><th>รวม</th></tr></thead>
    <tbody>${coRank.map(([name, r]) => `<tr><td class="co" title="${esc(name)}">${esc(name)}</td>${coCell(r.line, '', name, 'line')}${coCell(r.incident, '', name, 'incident')}${coCell(r.service, '', name, 'service')}${coCell(r.project, '', name, 'project')}<td class="ma">${maTxt(r.maA, r.maD, r.maU + r.syn, name)}</td><td class="n t">${coTot(r) || '–'}</td></tr>`).join('') || '<tr><td colspan="7" class="hint">ยังไม่มีงานในช่วงนี้</td></tr>'}</tbody>
    <tfoot><tr><td class="co">รวม</td>${(['line', 'incident', 'service', 'project'] as (keyof CoRow)[]).map(k => `<td class="n">${coSum(k) || '–'}</td>`).join('')}<td class="ma">${maTxt(coSum('maA'), coSum('maD'), coSum('maU') + coSum('syn'))}</td><td class="n t">${coRank.reduce((a, [, r]) => a + coTot(r), 0)}</td></tr></tfoot></table></div></section>`;
  const rated = reportRows({ partner: 'all', period: '28' }), avg = avgRating(rated);
  const minis = `<div class="dsh-kpis dsh-mini">
    ${kpi('user', 'รอมอบหมายช่าง', num(waiting), signWait ? `รอลูกค้าเซ็น ${signWait} งาน` : 'ไม่มีงานรอเซ็น', "goTab('tickets');setFilter('new')", waiting > 0)}
    ${kpi('check', `เสร็จ${rg.label}`, num(doneM), delta == null ? `${rg.prevLabel} ${doneP} งาน` : `${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta)}% จาก${rg.prevLabel}`, "goTab('reports')")}
    ${kpi('team', 'ช่างในทีม', num(assignableTechs(u).length), `งานค้างเฉลี่ย ${assignableTechs(u).length ? (open.length / assignableTechs(u).length).toFixed(1) : 0} งาน/คน`, "goTab('users')")}
    ${kpi('star', 'ความพึงพอใจ', avg ? String(avg) : '–', `28 วันล่าสุด · ${rated.filter(x => x.rating).length} รีวิว`, "goTab('reports')")}
  </div>`;
  const seg = [['today', 'วันนี้'], ['week', 'สัปดาห์นี้'], ['month', 'เดือนนี้'], ['custom', 'เลือกวันที่']];
  const per = `<div class="dsh-per"><label class="perpick ${dashP !== 'month' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setDashPeriod(this.value)">${seg.map(([k, l]) => `<option value="${k}" ${dashP === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${dashP === 'month' ? `<span class="dsh-ymp"><button onclick="dashYmGo(-1)" aria-label="เดือนก่อน">${ic('back', 16, 2)}</button><b>${new Date((dashYm || ym) + '-01T12:00').toLocaleDateString(loc(), { month: 'short', year: 'numeric' })}</b><button onclick="dashYmGo(1)" aria-label="เดือนถัดไป" ${dashYm && dashYm < ym ? '' : 'disabled'}>${ic('right', 16, 2)}</button></span>` : ''}${dashP === 'custom' ? `<span class="dsh-rg"><input type="date" id="dFrom" value="${dashFrom}" max="${today}" onchange="setDashRange()" aria-label="ตั้งแต่วันที่"><span>–</span><input type="date" id="dTo" value="${dashTo}" max="${today}" onchange="setDashRange()" aria-label="ถึงวันที่"></span>` : ''}</div>`;
  const ph = pageHead('หน้าหลัก'), rest = base.startsWith(ph) ? base.slice(ph.length) : base;
  return pageHead(`สวัสดี, ${esc(u.nick || String(u.name).split(' ')[0])}`, `ภาพรวมงาน · อัปเดต ${new Date().toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' })}`) + `<div class="dsh">${per}${kpis}<div class="dsh-row">${chart}${donut}</div><div class="dsh-row dsh-row2">${recentCard}<section class="card dsh-card dsh-cal">${dashCalHtml(u)}</section></div>${minis}</div>`
    + `<h4 class="sec-h dsh-more">รายละเอียดงานวันนี้</h4>` + rest;
}
function homeLead(u) {
  const techs = assignableTechs(u);
  return pageHead('หน้าหลัก') + '<div class="hm-main">'
  + (() => { const q = tickets.filter(t => t.status === 'new' && !t.assignee).sort(byPriority);   // งานรอมอบหมาย: แค่บอกว่าทำอะไรที่ไหน
    return `<div class="sec-h"><h2>ยังไม่มอบหมาย${q.length ? ` <span class="cnt hot">${q.length}</span>` : ''}</h2>${q.length ? `<button onclick="goTab('tickets');setFilter('new')">ดูทั้งหมด ›</button>` : ''}</div>`
      + (q.length ? `<div class="jc-grid">${q.slice(0, 5).map(x => jobCard(x)).join('')}</div>` : '<p class="hint" style="margin:0">ไม่มีงานรอมอบหมาย</p>'); })()
  + '</div><div class="hm-side">'
  + (() => { const pl = plannedTickets(u), np = visibleTickets(u).filter(t => !t.plan && isOpen(t)).sort(byPriority);   // งานเปิดที่ยังไม่มีวันนัด: ไม่อยู่ในปฏิทิน
    return (wantsDash(u) ? '' : fold('l-plan', 'ปฏิทินงาน', calHtml(pl), { count: pl.length, open: true }))   // แดชบอร์ดแสดงปฏิทินข้างตารางแล้ว
      + fold('l-noplan', 'ยังไม่มีวันนัด', np.length ? `<div class="jc-grid">${np.slice(0, 10).map(x => jobCard(x)).join('')}</div>` : '<p class="hint" style="margin:0">ทุกงานที่เปิดอยู่มีวันนัดแล้ว</p>', { count: np.length, open: np.length > 0 }); })()
  + lcCard() + maMonthFold('l-ma')
  + fold('l-load', 'ภาระงานของช่าง', `<div class="card">${techs.map(x => {
      const mine = tickets.filter(t => techsOf(t).includes(x.id) && isOpen(t)), n = mine.length;
      return `<div class="load"><div class="lname"><b>${esc(x.name)}</b><small>${n} งานเปิด${mine.some(t => t.priority === 'urgent') ? ' · <em class="prio-urgent">มีงานด่วน</em>' : ''}</small></div>
        <div class="lbar"><i style="width:${Math.min(100, n * 25)}%" class="${n >= 3 ? 'hi' : ''}"></i></div></div>`; }).join('')}</div>`, { open: false, count: techs.length }) + '</div>';
}
function homeAdmin(u) {
  ensureOts();   // โหลด OT เดือนนี้ไว้แสดงจำนวนที่รออนุมัติบนทางลัด
  return pageHead('หน้าหลัก') + '<div class="hm-main">' + workSection(u) + '</div><div class="hm-side">'
  + (wantsDash(u) ? '' : fold('a-plan', 'ปฏิทินงาน', calHtml(plannedTickets(u)), { count: plannedTickets(u).length, open: true }))
  + lcCard()
  + maMonthFold('a-ma')
  + '</div>';
}

