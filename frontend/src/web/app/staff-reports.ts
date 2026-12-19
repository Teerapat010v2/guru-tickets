/* ---------- การทำงานของช่างแต่ละคน (ผู้ดูแล/หัวหน้าทีม) ---------- */
const staffTechs = u => assignableTechs(u);
function staffStats(u) {
  const DAY_MS = 86400000, today = new Date().toLocaleDateString('sv');
  const rr = rptRange(), since = rr.from, inR = t => t >= since && t < rr.to, sc = rptScope(u);
  const all = rptTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner);
  return staffTechs(u).filter(t => !rpt.tech || rpt.tech === 'all' || t.id === rpt.tech).map(t => {
    const mine = all.filter(x => techsOf(x).includes(t.id));
    const open = mine.filter(x => isOpen(x) && (!sc.cal || sc.active(x))), overdue = open.filter(x => x.plan && x.plan.date < today);   // กติกาเดียวกับ rptScope
    const done = all.filter(x => inR(tkDoneT(x)) && (techsOf(x).includes(t.id) || x.report?.by === t.id)).sort((a, b) => tkDoneT(b) - tkDoneT(a));   // ช่างร่วมงานได้เครดิตด้วย · รวมงานที่ปิดไม่มีใบรายงาน
    const days = done.map(x => (tkDoneT(x) - tkOpenT(x)) / DAY_MS);
    const logs = mine.flatMap(x => [...(x.worklogs || []).filter(w => w.by === t.id), ...(x.history || []).filter(h => h.by === t.id && h.to !== 'new')].map(w => ({ at: w.at, tk: x })));
    const last = logs.reduce((m, w) => (!m || w.at > m.at ? w : m), null as any);
    return { t, open, overdue, done, rated: done.filter(x => x.rating),
      n: { in_progress: open.filter(x => x.status === 'in_progress').length, assigned: open.filter(x => x.status === 'assigned').length, pending: open.filter(x => x.status === 'pending').length },
      hours: done.reduce((a, x) => a + (+x.report?.hours || 0), 0), rate: avgRating(done),
      avgDays: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
      logs: logs.filter(w => inR(w.at.getTime())).length, last };
  }).sort((a, b) => b.open.length - a.open.length || b.done.length - a.done.length);
}
function staffView() {
  const u = currentUser, st = staffStats(u);
  if (!st.length) return empty('ไม่พบช่างตามที่เลือก', 'team');
  const kp = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
  const idle = st.filter(x => !x.open.length).map(x => x.t.name);
  const card = x => `<div class="card" style="margin-bottom:12px;padding:14px 16px">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><div><b style="font-size:1.05em">${esc(x.t.name)}</b>${x.t.nickname ? ` <small>(${esc(x.t.nickname)})</small>` : ''}
      <div><small>${x.last ? `ทำงานล่าสุด ${ago(x.last.at)} · ${esc(x.last.tk.id)}` : 'ยังไม่มีความเคลื่อนไหวในช่วงนี้'}</small></div></div>
      ${x.overdue.length ? `<span class="pill p-pending">เกินกำหนด ${x.overdue.length}</span>` : x.open.length ? `<span class="pill p-in_progress">มีงาน ${x.open.length}</span>` : '<span class="pill p-closed">ว่าง</span>'}</div>
    <div class="xkpis" style="margin-top:10px">${kp(x.n.assigned, 'รอเริ่ม')}${kp(x.n.in_progress, 'กำลังทำ')}${kp(x.n.pending, 'พักงาน')}${kp(x.done.length, 'เสร็จ')}${kp(hrs(x.hours), 'ชั่วโมง')}${kp(x.rate ? '★ ' + num(x.rate) : '–', `คะแนน${x.rated.length ? ` (${x.rated.length})` : ''}`)}</div>
    <small>เวลาเฉลี่ยถึงปิดงาน ${x.avgDays == null ? '–' : num(x.avgDays) + ' วัน'} · บันทึกงาน ${x.logs} ครั้ง</small>
    ${x.open.length ? `<div style="margin-top:8px">${x.open.slice(0, 8).map(k => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${STATUS_LABEL[k.status]}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))}${k.plan ? ' · นัด ' + esc(k.plan.date) : ''}</small></div></div>`).join('')}${x.open.length > 8 ? `<small>และอีก ${x.open.length - 8} งาน</small>` : ''}</div>` : ''}</div>`;
  return (idle.length && st.length > 1 ? `<div class="hint" style="margin:8px 0">ไม่มีงานค้างในมือ: ${esc(idle.join(', '))}</div>` : '') + st.map(card).join('');
}
function openStaffDoc() {
  if (!canSeeAudit(currentUser)) return;
  const st = staffStats(currentUser), p = rpt.partner === 'all' ? null : customers[rpt.partner];
  const html = paperHead('รายงานสรุปการทำงานของช่าง', 'Technician Performance Report', `<div class="p-no">${periodLabel()}</div><div class="p-no">วันที่ออกเอกสาร ${fmtD(new Date())}</div>`)
  + `<p><b>ลูกค้า:</b> ${p ? esc(p.name) : 'ทุกบริษัท'}</p>
  <table class="p-table"><thead><tr><th>ช่าง</th><th>รอเริ่ม</th><th>กำลังทำ</th><th>พักงาน</th><th>เกินกำหนด</th><th>งานเสร็จ</th><th>ชั่วโมง</th><th>เฉลี่ยถึงปิด (วัน)</th><th>คะแนน</th></tr></thead>
  <tbody>${st.map(x => `<tr><td>${esc(x.t.name)}</td><td class="c">${x.n.assigned}</td><td class="c">${x.n.in_progress}</td><td class="c">${x.n.pending}</td><td class="c">${x.overdue.length}</td><td class="c">${x.done.length}</td><td class="c">${num(x.hours)}</td><td class="c">${x.avgDays == null ? '-' : num(x.avgDays)}</td><td class="c">${x.rate ? num(x.rate) + '/5' : '-'}</td></tr>`).join('')}</tbody></table>
  ${st.map(x => x.done.length ? `<h2>${esc(x.t.name)} · งานที่เสร็จ ${x.done.length} งาน</h2><table class="p-table"><thead><tr><th>วันที่</th><th>เลขที่รายงาน</th><th>ลูกค้า</th><th>งาน / ผล</th><th>ชม.</th><th>คะแนน</th></tr></thead><tbody>${x.done.map(k => `<tr><td>${fmtD(new Date(tkDoneT(k)))}</td><td class="mono">${k.report?.no || k.id}</td><td>${esc(custName(k.customer))}</td><td><b>${esc(k.subject)}</b><br><small>${esc(k.report?.summary || 'ปิดงาน (ไม่มีใบรายงาน)')}</small></td><td class="c">${k.report?.hours ?? '-'}</td><td class="c">${k.rating ? k.rating.score + '/5' : '-'}</td></tr>`).join('')}</tbody></table>` : '').join('')}
  <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk</footer>`;
  openDoc('รายงานสรุปการทำงานของช่าง', html, `<button class="btn sm" onclick="downloadStaffCsv()">${ic('download', 15, 2)}CSV</button>`);
}
function downloadStaffCsv() {
  if (!canSeeAudit(currentUser)) return;
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['ช่าง', 'รอเริ่ม', 'กำลังทำ', 'พักงาน', 'เกินกำหนด', 'งานเสร็จ', 'ชั่วโมง', 'เฉลี่ยถึงปิด (วัน)', 'คะแนนเฉลี่ย', 'จำนวนที่ให้คะแนน', 'บันทึกงาน (ครั้ง)'];
  const lines = staffStats(currentUser).map(x => [x.t.name, x.n.assigned, x.n.in_progress, x.n.pending, x.overdue.length, x.done.length, num(x.hours), x.avgDays == null ? '' : num(x.avgDays), x.rate ? num(x.rate) : '', x.rated.length, x.logs].map(q).join(','));
  const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `technician-report-${String(rpt.period).replace(':', '-')}-${new Date().toLocaleDateString('sv')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('ดาวน์โหลด CSV แล้ว (เปิดด้วย Excel ได้)');
}
/* ---------- รายงานตามบริษัท / งาน MA / ทิกเก็ต (ผู้ดูแล/หัวหน้าทีม) ---------- */
const barList = (items: [string, number, string?][]) => { const max = Math.max(1, ...items.map(x => x[1]));
  return items.length ? `<div class="card dash">${items.map(([l, n, sub]) => `<div class="dbar"><div class="dl"><b>${esc(l)}</b><small>${n}${sub ? ' · ' + sub : ''}</small></div><div class="dtrack"><i style="width:${Math.round(n / max * 100)}%"></i></div></div>`).join('')}</div>` : empty('ยังไม่มีข้อมูลในช่วงนี้', 'chart'); };
/* กติกาเดียวของทุกแท็บในแดชบอร์ด
   · งานในช่วง (period) = เปิด หรือ นัด หรือ เสร็จ ในช่วงที่เลือก
   · เสร็จ (finished) = ปิด/ส่งใบรายงานในช่วง — รวมงาน LINE ที่ปิดโดยไม่มีใบรายงาน (เวลาเสร็จ = ใบรายงาน ไม่มีก็ใช้เวลาที่ปิดงาน)
   · ค้าง (open) = เลือกวัน/เดือน/ปี: งานในช่วงที่ยังไม่เสร็จ · ช่วงล่าสุด (7/28/90 วัน) และทั้งหมด: งานค้างทั้งหมด ณ ตอนนี้ */
const tkOpenT = x => x.history[0].at.getTime();
const tkPlanT = x => (x.plan?.date ? new Date(x.plan.date + 'T00:00').getTime() : NaN);
/* วันที่เสร็จ = วันที่ปิดงานจริง (ลูกค้าเซ็น/ปิดงาน) · รอเซ็นรับ = วันที่ออกใบรายงาน — เดิมใช้วันออกใบรายงานเสมอ: ออกใบรายงาน 30 แล้วเซ็นวันนี้ ขึ้นว่าเสร็จวันที่ 30 (แก้ 1 ธ.ค. 2026) */
const tkDoneT = x => { if (isOpen(x)) return NaN; const h = x.history.filter(h => h.to === (x.status === 'closed' ? 'closed' : 'resolved')).at(-1); return h ? new Date(h.at).getTime() : x.report ? x.report.at.getTime() : NaN; };
function rptScope(u) {
  const rr = rptRange(), since = rr.from, to = rr.to, today = new Date().toLocaleDateString('sv'), tech = rpt.tech || 'all';
  const all = rptTickets(u).filter(x => (rpt.partner === 'all' || x.customer === rpt.partner) && (tech === 'all' || techsOf(x).includes(tech)));
  const cal = ['day', 'month', 'year'].includes(rr.kind), inR = (t: number) => t >= since && t < to;
  const active = x => rr.all || inR(tkOpenT(x)) || inR(tkPlanT(x)) || inR(tkDoneT(x));
  const period = all.filter(active);
  return { since, to, today, all, cal, inR, active, period, open: (cal ? period : all).filter(isOpen), fresh: all.filter(x => inR(tkOpenT(x))),
    finished: all.filter(x => inR(tkDoneT(x))).sort((a, b) => tkDoneT(b) - tkDoneT(a)), done: reportRows() };
}
function companyStats(u) {
  const { today, period, open, fresh, finished } = rptScope(u), g: Record<string, any> = {};   // กติกาเดียวกับ rptScope
  const row = id => g[id] ||= { id, fresh: 0, open: 0, overdue: 0, ma: 0, done: 0, hours: 0, rows: [], techs: new Set<string>() };
  fresh.forEach(x => row(x.customer).fresh++);
  period.filter(isMAJob).forEach(x => row(x.customer).ma++);
  open.forEach(x => { const r = row(x.customer); r.open++; if (x.plan && x.plan.date < today) r.overdue++; });
  finished.forEach(x => { const r = row(x.customer); r.done++; r.hours += +x.report?.hours || 0; r.rows.push(x); });
  [...period, ...open].forEach(x => techsOf(x).forEach(t => row(x.customer).techs.add(t)));
  return Object.values<any>(g).map(r => ({ ...r, rate: avgRating(r.rows) })).filter(r => r.fresh || r.open || r.done).sort((a, b) => b.open - a.open || b.fresh - a.fresh);
}
const companyTable = (rows, limit = 0) => `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>บริษัท</th><th>ใหม่</th><th>ค้าง</th><th>เสร็จ</th><th>MA</th><th>ชม.</th><th>★</th></tr></thead><tbody>${(limit ? rows.slice(0, limit) : rows).map(r => `<tr role="button" tabindex="0" onclick="rpt.partner='${r.id}';rpt.view='done';renderAll()"><td><b>${esc(custName(r.id))}</b><small>${r.techs.size ? esc([...r.techs].map(nameOf).slice(0, 3).join(', ')) : 'ยังไม่มีช่าง'}${r.overdue ? ` · เกินกำหนด ${r.overdue}` : ''}</small></td><td>${r.fresh || '–'}</td><td class="${r.overdue ? 'warn' : ''}">${r.open || '–'}</td><td>${r.done || '–'}</td><td>${r.ma || '–'}</td><td>${r.hours ? num(r.hours) : '–'}</td><td>${r.rate ? num(r.rate) : '–'}</td></tr>`).join('')}</tbody></table></div>`;
function companyBrief(u) {
  const rows = companyStats(u);
  return `<section class="pd-panel" style="padding-left:0;padding-right:0;margin-top:12px"><div class="pd-ph" style="padding:0 18px"><h3>งานตามบริษัท${rows.length ? ` (${rows.length})` : ''}</h3><a class="lnk" onclick="setRptView('company')">ดูทั้งหมด</a></div>${rows.length ? companyTable(rows, 5) : empty('ยังไม่มีงานในช่วงนี้', 'building')}</section>`;
}
function companyView(u) {
  const rows = companyStats(u), kp = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`, sum = f => rows.reduce((a, r) => a + f(r), 0);
  return `<div class="xkpis">${kp(rows.length, 'บริษัทที่มีงาน')}${kp(sum(r => r.fresh), 'งานใหม่')}${kp(sum(r => r.open), 'งานค้าง')}${kp(sum(r => r.done), 'งานที่เสร็จ')}${kp(sum(r => r.ma), 'งาน MA')}${kp(hrs(sum(r => r.hours)), 'ชั่วโมง')}</div>
  <section class="pd-panel" style="padding-left:0;padding-right:0;margin-top:12px"><div class="pd-ph" style="padding:0 18px"><h3>ทุกบริษัท (กดชื่อ = ดูงานที่เสร็จของบริษัทนั้น)</h3></div>${rows.length ? companyTable(rows) : empty('ยังไม่มีงานในช่วงนี้', 'building')}</section>
  <h3 style="margin:14px 0 6px">สัดส่วนงานใหม่ตามบริษัท</h3>${barList(rows.filter(r => r.fresh).sort((a, b) => b.fresh - a.fresh).slice(0, 12).map(r => [custName(r.id), r.fresh, r.done ? `เสร็จ ${r.done}` : '']))}`;
}
function maReportView(u) {
  const { period, today } = rptScope(u), ma = period.filter(isMAJob), cl = ma.filter(x => !isOpen(x)), op = ma.filter(isOpen), late = op.filter(x => x.plan && x.plan.date < today);   // MA ที่เปิด/นัด/เสร็จในช่วง
  const hours = ma.filter(x => x.report).reduce((a, x) => a + (+x.report.hours || 0), 0), pct = ma.length ? Math.round(cl.length / ma.length * 100) : null;
  const kp = (v, l, w = false) => `<div class="kpi"${w ? ' style="color:var(--danger,#c0392b)"' : ''}><b>${v}</b><span>${l}</span></div>`;
  const g: Record<string, any> = {}; ma.forEach(x => { const r = g[x.customer] ||= { id: x.customer, n: 0, done: 0, open: 0, techs: new Set<string>() }; r.n++; isOpen(x) ? r.open++ : r.done++; techsOf(x).forEach(t => r.techs.add(t)); });
  const rows = Object.values<any>(g).sort((a, b) => b.open - a.open || b.n - a.n);
  return `<div class="xkpis">${kp(ma.length, 'งาน MA ในช่วงนี้')}${kp(cl.length, 'ปิดแล้ว')}${kp(op.length, 'ยังค้าง')}${kp(late.length, 'เกินกำหนด', late.length > 0)}${kp(pct == null ? '–' : pct + '%', 'สำเร็จ')}${kp(hrs(hours), 'ชั่วโมง')}</div>
  <section class="pd-panel" style="padding-left:0;padding-right:0;margin-top:12px"><div class="pd-ph" style="padding:0 18px"><h3>งาน MA แยกบริษัท</h3></div>${rows.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>บริษัท</th><th>ทั้งหมด</th><th>เสร็จ</th><th>ค้าง</th></tr></thead><tbody>${rows.map(r => `<tr role="button" tabindex="0" onclick="rpt.partner='${r.id}';rpt.view='done';renderAll()"><td><b>${esc(custName(r.id))}</b><small>${r.techs.size ? esc([...r.techs].map(nameOf).join(', ')) : 'ยังไม่มีช่าง'}</small></td><td>${r.n}</td><td>${r.done || '–'}</td><td class="${r.open ? 'warn' : ''}">${r.open || '–'}</td></tr>`).join('')}</tbody></table></div>` : empty('ยังไม่มีงาน MA ในช่วงนี้', 'tool')}</section>
  <h3 style="margin:14px 0 6px">ตารางงาน MA ประจำเดือนนี้</h3>${maMonthFold('r-ma', true)}`;
}
function ticketView(u) {
  const { all, period, open, fresh, finished, today } = rptScope(u), DAY_MS = 86400000, now = Date.now(), kp = (v, l, w = false) => `<div class="kpi"${w ? ' style="color:var(--danger,#c0392b)"' : ''}><b>${v}</b><span>${l}</span></div>`;
  const cnt = (arr, f) => { const m: Record<string, number> = {}; arr.forEach(x => { const k = f(x); m[k] = (m[k] || 0) + 1; }); return m; };
  const st = cnt(period, x => x.status), ty = cnt(fresh, x => x.jobKind === 'special' ? 'special' : x.jobKind === 'tech' ? 'tech' : typeOf(x)), pr = cnt(open, x => x.priority), cat = cnt(fresh.filter(x => typeOf(x) === 'service'), x => CATEGORIES[x.category] ? x.category : 'other');
  const ages = ([['0–2 วัน', 0, 2], ['3–7 วัน', 3, 7], ['8–14 วัน', 8, 14], ['มากกว่า 14 วัน', 15, Infinity]] as [string, number, number][]).map(([l, a, b]): [string, number] => [l, open.filter(x => { const d = Math.floor((now - x.history[0].at) / DAY_MS); return d >= a && d <= b; }).length]);
  const oldest = [...open].sort((a, b) => a.history[0].at - b.history[0].at).slice(0, 8), low = finished.filter(x => x.rating && x.rating.score <= 2).slice(0, 5);
  const li = (k, why) => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${esc(why)}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))} · ${esc(techsOf(k).map(nameOf).join(', ') || 'รอมอบหมาย')}</small></div></div>`;
  const noOwn = open.filter(x => !techsOf(x).length).length, late = open.filter(x => x.plan && x.plan.date < today).length;
  return `<div class="xkpis">${kp(period.length, 'งานในช่วงนี้')}${kp(open.length, 'ยังไม่เสร็จ')}${kp(noOwn, 'รอมอบหมาย', noOwn > 0)}${kp(late, 'เกินกำหนด', late > 0)}${kp(fresh.length, 'เปิดใหม่ในช่วงนี้')}${kp(finished.length, 'เสร็จในช่วงนี้')}</div>
  ${tkDayList(all)}
  <h3 style="margin:14px 0 6px">สถานะของงานในช่วงนี้</h3>${barList(Object.keys(STATUS_LABEL).map(k => [STATUS_LABEL[k], st[k] || 0] as [string, number]))}
  <div class="ovr-2"><div><h3 style="margin:6px 0">งานที่ค้างแยกตามความเร่งด่วน</h3>${barList(Object.keys(PRIORITY_LABEL).map(k => [PRIORITY_LABEL[k], pr[k] || 0] as [string, number]))}</div>
  <div><h3 style="margin:6px 0">อายุงานที่ยังค้าง</h3>${barList(ages)}</div>
  <div><h3 style="margin:6px 0">ประเภทงานที่เปิดใหม่</h3>${barList([...Object.keys(TYPE_LABEL).map(k => [k === 'service' ? 'งานบริการ' : TYPE_LABEL[k], ty[k] || 0] as [string, number]), ['งานช่าง', ty.tech || 0], ['งานพิเศษ', ty.special || 0]])}</div>
  <div><h3 style="margin:6px 0">หมวดปัญหา (งานแจ้งเหตุ)</h3>${barList(Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, n]) => [CATEGORIES[k].label, n] as [string, number]))}</div></div>
  <section class="pd-panel" style="margin-top:12px"><div class="pd-ph"><h3>งานค้างนานที่สุด</h3></div>${oldest.length ? oldest.map(k => li(k, `เปิด ${fmt(k.history[0].at)} · อายุ ${Math.floor((now - k.history[0].at) / DAY_MS)} วัน`)).join('') : '<div class="hint">ไม่มีงานค้าง</div>'}</section>
  <section class="pd-panel" style="margin-top:12px"><div class="pd-ph"><h3>ลูกค้าให้คะแนนต่ำ (≤ 2 ดาว)</h3></div>${low.length ? low.map(k => li(k, `★ ${k.rating.score}`)).join('') : '<div class="hint">ไม่มีในช่วงนี้</div>'}</section>`;
}
/* รายการทิกเก็ตพร้อมวันเวลา: งานที่ เปิด / นัด / เสร็จ ในวัน (ช่วง) ที่เลือก · บริษัทตามตัวกรองด้านบน */
function tkDayList(all) {
  const r = rptRange(), inR = (t: number) => t >= r.from && t < r.to, planT = x => x.plan ? new Date(x.plan.date + 'T' + (x.plan.from || '00:00')).getTime() : NaN;
  const rows = all.map(x => { const o = x.history[0].at.getTime(), pl = planT(x), dn = tkDoneT(x);
      const hit = r.all || inR(o) || inR(pl) || inR(dn); if (!hit) return null;
      const key = r.kind === 'day' ? (inR(pl) ? pl : inR(o) ? o : dn) : Math.max(o, isNaN(dn) ? 0 : dn, isNaN(pl) || pl > Date.now() ? 0 : pl);
      return { x, key }; }).filter(Boolean)
    .sort((a, b) => r.kind === 'day' ? a.key - b.key : b.key - a.key);
  const hm = (t: Date) => t.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  const dt = (t: Date) => t.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) + ' ' + hm(t);
  const row = ({ x }) => { const pd = x.plan ? new Date(x.plan.date + 'T00:00') : null;
    return `<div class="rrow tkd"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')">
      <div class="rr-top"><span class="mono">${x.id}</span><span class="pill p-${x.status}">${STATUS_LABEL[x.status]}</span></div>
      <b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(techsOf(x).map(shortOf).join(', ') || 'รอมอบหมาย')}</small>
      <div class="tkd-t"><span title="เวลาที่เปิดงาน">${ic('ticket', 13, 2)}เปิด ${dt(x.history[0].at)}</span>${pd ? `<span title="วันเวลานัด">${ic('calendar', 13, 2)}นัด ${pd.toLocaleDateString(loc(), { day: 'numeric', month: 'short' })} ${x.plan.from || ''}${x.plan.to ? '–' + x.plan.to : ''}</span>` : ''}${!isNaN(tkDoneT(x)) ? `<span title="เวลาที่ปิดงาน">${ic('check', 13, 2)}เสร็จ ${dt(new Date(tkDoneT(x)))}</span>` : ''}</div></div></div>`; };
  const max = 100;
  return `<section class="pd-panel tkd-panel"><div class="pd-ph"><h3>รายการทิกเก็ต · ${esc(r.label)}</h3><span class="cnt">${rows.length}</span></div>
    ${rows.length ? `<div class="card">${rows.slice(0, max).map(row).join('')}</div>${rows.length > max ? `<p class="hint" style="text-align:center">แสดง ${max} รายการล่าสุด จากทั้งหมด ${rows.length} รายการ — เลือกวันหรือบริษัทด้านบนเพื่อดูให้แคบลง</p>` : ''}` : '<p class="hint">ไม่มีทิกเก็ตในวันนี้ (ช่วงนี้) — ลองเลือกวันอื่นหรือบริษัทอื่นด้านบน</p>'}</section>`;
}
function openSummaryDoc() {
  if (!canSeeSummaryReport(currentUser)) return;
  const rows = reportRows(), groups = byPartner(rows), p = rpt.partner === 'all' ? null : customers[rpt.partner];
  const totalH = rows.reduce((s, x) => s + (+x.report.hours || 0), 0), signed = rows.filter(x => x.report.signoff).length, avg = avgRating(rows);
  const html = paperHead('รายงานสรุปผลการให้บริการ', 'Service Summary Report', `<div class="p-no">${periodLabel()}</div><div class="p-no">วันที่ออกเอกสาร ${fmtD(new Date())}</div>`)
  + `<table class="p-grid"><tr><th>ชื่อลูกค้า</th><td colspan="3"><b>${p ? esc(p.name) : 'ทุกบริษัท'}</b>${p ? ` · ${CONTRACT_LABEL[p.contract] || ''}` : ''}</td></tr>
      <tr><th>จำนวนงานที่แล้วเสร็จ</th><td>${rows.length} งาน</td><th>ชั่วโมงปฏิบัติงานรวม</th><td>${hrs(totalH)}</td></tr>
      <tr><th>จำนวนงานที่ผู้รับบริการลงนามรับแล้ว</th><td>${signed} งาน</td><th>ความพึงพอใจเฉลี่ย</th><td>${avg ? `${num(avg)} / 5` : '-'}</td></tr></table>
  ${!p && groups.length ? `<h2>สรุปตามบริษัทลูกค้า</h2><table class="p-table"><thead><tr><th>บริษัทลูกค้า</th><th>สถานที่</th><th>งาน</th><th>ลงนามแล้ว</th><th>ชั่วโมง</th><th>คะแนน</th></tr></thead>
    <tbody>${groups.map(g => { const a = avgRating(g.rows); return `<tr><td>${esc(custName(g.id))}</td><td class="c">${g.sites.size}</td><td class="c">${g.n}</td><td class="c">${g.signed}</td><td class="c">${num(g.hours)}</td><td class="c">${a ? num(a) : '-'}</td></tr>`; }).join('')}</tbody></table>` : ''}
  <h2>รายละเอียดการปฏิบัติงาน</h2>
  <table class="p-table"><thead><tr><th>#</th><th>วันที่</th><th>เลขที่รายงาน</th>${p ? '' : '<th>ลูกค้า</th>'}<th>สถานที่</th><th>งาน / ผลการดำเนินงาน</th><th>ผู้ปฏิบัติงาน</th><th>ชม.</th><th>ลงนาม</th><th>คะแนน</th></tr></thead>
    <tbody>${rows.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${fmtD(x.report.at)}</td><td class="mono">${x.report.no}<br><small>${x.id}</small></td>${p ? '' : `<td>${esc(custName(x.customer))}</td>`}
      <td>${esc(siteLabel(x).replace(/^ที่ตั้งหลัก$/, '-'))}</td><td><b>${esc(x.subject)}</b><br><small>${esc(x.report.summary)}</small></td><td>${esc(nameOf(x.report.by))}</td><td class="c">${x.report.hours}</td>
      <td>${x.report.signoff ? `✓ ${esc(x.report.signoff.name)}` : DOC_SIGN[signState(x)]}</td><td class="c">${x.rating ? `${x.rating.score}/5` : '-'}</td></tr>`).join('') || `<tr><td colspan="10" class="c">ไม่มีข้อมูลในช่วงนี้</td></tr>`}</tbody></table>
  <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · ใบรายงานแต่ละฉบับพร้อมลายมือชื่อผู้รับบริการสามารถเรียกดูได้ในระบบ · วันที่จัดพิมพ์ ${fmtS(new Date())}</footer>`;
  openDoc('รายงานสรุปผลการให้บริการ', html, `<button class="btn sm" onclick="downloadCsv()">${ic('download', 15, 2)}CSV</button>`);
}
/* ---------- รายงานรายเดือนรายบริษัท (พิมพ์ / บันทึกเป็น PDF): เลือกบริษัทและเดือน — งานของบริษัทนั้นที่แจ้ง นัดไปทำ หรือเสร็จในเดือนนั้น ---------- */
let coMoCid = '', coMoYm = '';
function openCoMonthly() {
  if (!canSeeSummaryReport(currentUser)) return;
  const ids = Object.keys(customers).sort((a, b) => custName(a).localeCompare(custName(b), 'th'));
  if (!coMoCid || !customers[coMoCid]) coMoCid = rpt.partner !== 'all' && customers[rpt.partner] ? rpt.partner : ids[0] || '';
  openModal(`<div class="mh"><h3>รายงานรายเดือนรายบริษัท</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">เลือกบริษัทและเดือน แล้วพิมพ์ หรือบันทึกเป็น PDF · แสดงงานที่แจ้ง นัดไปทำ หรือเสร็จในเดือนนั้น พร้อมสรุปตามประเภทและช่างผู้ปฏิบัติงาน</p>
    <label class="fl">บริษัทลูกค้า<select id="cmCo">${ids.map(id => `<option value="${id}" ${id === coMoCid ? 'selected' : ''}>${esc(custName(id))}</option>`).join('')}</select></label>
    <label class="fl">เดือน<input type="month" id="cmYm" value="${coMoYm || curYm()}" max="${curYm()}"></label>
    <div class="row" style="margin-top:12px"><button class="btn primary block" onclick="printCoMonthly()">${ic('print', 16, 2)}แสดงรายงานเพื่อพิมพ์</button></div>`);
}
function printCoMonthly() {
  const cid = ($('cmCo') as HTMLSelectElement)?.value, ym = ($('cmYm') as HTMLInputElement)?.value;
  if (!cid || !/^\d{4}-\d{2}$/.test(ym || '')) return toast('เลือกบริษัทและเดือนให้ครบ');
  coMoCid = cid; coMoYm = ym; closeModal();
  openDoc(`รายงานรายเดือน ${lineMonth(ym)} · ${custName(cid)}`, coMonthlyHtml(cid, ym));
}
function coMonthlyHtml(cid, ym) {
  const c = customers[cid], inM = d => !!d && ymOf(d) === ym, dayOf = t => t.plan?.date || new Date(t.history[0].at).toLocaleDateString('sv');
  const rel = visibleTickets(currentUser).filter(t => t.customer === cid && (inM(t.history[0].at) || (t.plan?.date || '').slice(0, 7) === ym || (!isNaN(tkDoneT(t)) && inM(tkDoneT(t)))))
    .sort((a, b) => dayOf(a).localeCompare(dayOf(b)) || String(a.id).localeCompare(String(b.id)));
  const fin = rel.filter(t => !isOpen(t) && !isNaN(tkDoneT(t)) && inM(tkDoneT(t))), opened = rel.filter(t => inM(t.history[0].at)), still = rel.filter(isOpen);
  const reps = rel.filter(t => t.report && inM(t.report.at)), hours = reps.reduce((s, t) => s + (+t.report.hours || 0), 0), signed = reps.filter(t => t.report.signoff).length, avg = avgRating(rel);
  const kinds = [['service', 'งานช่าง/บริการ'], ['incident', 'แจ้งเหตุ / ร้องเรียน'], ['line', TYPE_LABEL.line], ['ma', MA_NAME()]] as [string, string][];
  const byKind = kinds.map(([k, l]) => { const of = rel.filter(t => typeGroup(t) === k), h = of.filter(t => t.report && inM(t.report.at)).reduce((s, t) => s + (+t.report.hours || 0), 0);
    return { l, n: of.length, d: of.filter(t => !isOpen(t)).length, o: of.filter(isOpen).length, h }; }).filter(x => x.n);
  const techIds = [...new Set(rel.flatMap(t => techsOf(t)))];
  const byTech = techIds.map(id => ({ id, n: rel.filter(t => techsOf(t).includes(id)).length, h: reps.filter(t => t.report.by === id).reduce((s, t) => s + (+t.report.hours || 0), 0) })).sort((a, b) => b.n - a.n);
  const d2 = d => new Date(d + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const sites = (c?.sites || []).map(s => s.name).join(', ') || '-';
  const sigLine = (name, role) => `<div class="p-sign"><div style="width:80%;height:54px;border-bottom:1px solid #9CA3AF"></div><b>${esc(name) || '&nbsp;'}</b><small>${role}</small><small class="muted">วันที่ ........ / ........ / ........</small></div>`;
  return `${paperHead('รายงานสรุปงานบริการประจำเดือน', 'Monthly Service Report', `<div class="p-no"><b>ประจำเดือน:</b> ${esc(lineMonth(ym))}</div><div class="p-no">วันที่ออกเอกสาร ${fmtD(new Date())}</div>`)}
    <table class="p-grid"><tr><th>ชื่อบริษัท</th><td colspan="3"><b>${esc(custName(cid))}</b></td></tr>
      <tr><th>ประเภทสัญญา</th><td>${esc(CONTRACT_LABEL[c?.contract] || '-')}</td><th>สถานที่ให้บริการ</th><td>${esc(sites)}</td></tr></table>
    <h2>1. สรุปภาพรวมประจำเดือน</h2>
    <table class="p-grid"><tr><th>งานทั้งหมดที่เกี่ยวข้องในเดือน</th><td>${rel.length} งาน</td><th>แจ้งใหม่ในเดือน</th><td>${opened.length} งาน</td></tr>
      <tr><th>งานที่แล้วเสร็จในเดือน</th><td>${fin.length} งาน</td><th>งานที่ยังดำเนินการอยู่</th><td>${still.length} งาน</td></tr>
      <tr><th>ชั่วโมงปฏิบัติงานรวม</th><td>${hrs(hours)}</td><th>ผู้รับบริการลงนามรับแล้ว</th><td>${signed} / ${reps.length} งาน</td></tr>
      <tr><th>ความพึงพอใจเฉลี่ย</th><td colspan="3">${avg ? `${num(avg)} / 5` : '-'}</td></tr></table>
    ${byKind.length ? `<h2>2. สรุปตามประเภทงาน</h2><table class="p-table"><thead><tr><th>ประเภทงาน</th><th class="c">จำนวนงาน</th><th class="c">เสร็จแล้ว</th><th class="c">ยังไม่เสร็จ</th><th class="c">ชั่วโมงปฏิบัติงาน</th></tr></thead>
      <tbody>${byKind.map(x => `<tr><td>${esc(x.l)}</td><td class="c">${x.n}</td><td class="c">${x.d}</td><td class="c">${x.o}</td><td class="c">${num(x.h)}</td></tr>`).join('')}</tbody></table>` : ''}
    <h2>${byKind.length ? '3' : '2'}. รายละเอียดงานที่ให้บริการ</h2>
    <table class="p-table co-mo"><thead><tr><th>#</th><th>วันที่</th><th>เลขที่งาน</th><th>ประเภท</th><th>สถานที่</th><th>งาน / ผลการดำเนินงาน</th><th>ผู้ปฏิบัติงาน</th><th>สถานะ</th><th class="c">ชม.</th><th>ลงนามรับ</th></tr></thead>
      <tbody>${rel.map((t, i) => `<tr><td class="c">${i + 1}</td><td class="nw">${esc(d2(dayOf(t)))}</td><td class="mono">${esc(t.id)}${t.report ? `<br><small>${esc(t.report.no)}</small>` : ''}</td><td>${esc(TYPE_LABEL[typeOf(t)])}</td>
        <td>${esc(siteLabel(t).replace(/^ที่ตั้งหลัก$/, '-'))}</td><td><b>${esc(t.subject)}</b>${t.report?.summary ? `<br><small>${esc(t.report.summary)}</small>` : ''}</td>
        <td>${esc(techsOf(t).map(nameOf).join(', ') || '-')}</td><td>${esc(STATUS_LABEL[t.status] || t.status)}</td><td class="c">${t.report ? num(+t.report.hours || 0) : '-'}</td>
        <td>${t.report?.signoff ? `✓ ${esc(t.report.signoff.name)}` : t.report ? esc(DOC_SIGN[signState(t)] || '-') : '-'}</td></tr>`).join('') || '<tr><td colspan="10" class="c">ไม่มีงานในเดือนนี้</td></tr>'}</tbody></table>
    ${byTech.length ? `<h2>${byKind.length ? '4' : '3'}. สรุปตามผู้ปฏิบัติงาน</h2><table class="p-table"><thead><tr><th>ช่างผู้ปฏิบัติงาน</th><th class="c">จำนวนงานที่เกี่ยวข้อง</th><th class="c">ชั่วโมงปฏิบัติงาน</th></tr></thead>
      <tbody>${byTech.map(x => `<tr><td>${esc(nameOf(x.id))}</td><td class="c">${x.n}</td><td class="c">${num(x.h)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="p-signs">${sigLine(currentUser.name, 'ผู้จัดทำรายงาน')}${sigLine('', 'ผู้รับบริการ (ตัวแทนบริษัท)')}</div>
    <footer class="p-foot">เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · ${esc(fmtS(new Date()))}</footer>`;
}
function downloadCsv() {
  if (!canSeeSummaryReport(currentUser)) return;
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['เลขที่รายงาน', 'เลขที่งาน', 'วันที่เสร็จ', 'ลูกค้า', 'สถานที่', 'ที่อยู่', 'หัวข้อ', 'สรุปงาน', 'อุปกรณ์/อะไหล่', 'ช่าง', 'ชั่วโมง', 'สถานะลงนาม', 'ผู้ลงนาม', 'วันที่ลงนาม', 'คะแนน (1-5)', 'ความคิดเห็นลูกค้า'];
  const lines = reportRows().map(x => { const r = x.report, so = r.signoff;
    return [r.no, x.id, fmt(r.at), custName(x.customer), siteLabel(x), siteOf(x)?.address, x.subject, r.summary, r.parts, nameOf(r.by), r.hours, SIGN_LABEL[signState(x)], so?.name, so ? fmt(so.at) : '', x.rating?.score, x.rating?.comment].map(q).join(','); });
  const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `service-report-${rpt.partner}-${new Date().toLocaleDateString('sv')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('ดาวน์โหลด CSV แล้ว (เปิดด้วย Excel ได้)');
}

