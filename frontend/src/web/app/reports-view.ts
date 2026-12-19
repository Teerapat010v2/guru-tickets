/* ตัวกรองแดชบอร์ด: ปุ่มเดียว — กดแล้วเลือกทุกอย่างในหน้าต่างเดียวด้วยการ์ดใหญ่ (ช่วงเวลา · วัน · บริษัท · ช่าง · ประเภท · หมวด · ความสำคัญ) */
function rptFilters(u) {
  const r = rptRange(), techs = canSeeAudit(u) ? staffTechs(u) : [];
  const fd = t => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' });
  const span = r.all ? 'ข้อมูลทั้งหมดในระบบ' : r.kind === 'day' ? '' : `${fd(r.from)} – ${fd(Math.min(r.to, Date.now()) - 1)}`;
  const f = jobF(), jn = [...f.type.map(k => TYPE_LABEL[k]), ...f.cat.map(k => CATEGORIES[k]?.label), ...f.prio.map(k => PRIORITY_LABEL[k])].filter(Boolean);
  const chips = [[ 'clock', r.label, false ], [ 'building', rpt.partner === 'all' ? 'ทุกบริษัท' : custName(rpt.partner), rpt.partner !== 'all' ],
    [ 'filter', jn.length ? jn.slice(0, 2).join(', ') + (jn.length > 2 ? ` +${jn.length - 2}` : '') : 'ทุกงาน', jn.length > 0 ],
    ...(techs.length ? [[ 'user', rpt.tech === 'all' ? 'ช่างทุกคน' : nameOf(rpt.tech), rpt.tech !== 'all' ]] : [])] as [string, string, boolean][];
  const n = chips.filter(c => c[2]).length + (String(rpt.period) === '28' ? 0 : 1);
  return `<div class="rf3"><button type="button" class="rf3-btn${n ? ' on' : ''}" onclick="openRptFilter()">${ic('filter', 18, 2)}<b>ตัวกรอง</b>${n ? `<span class="rf3-n">${n}</span>` : ''}
    <span class="rf3-sum">${chips.map(([i, l, on]) => `<span class="rf3-c${on ? ' on' : ''}">${ic(i, 14, 2)}${esc(l)}</span>`).join('')}</span></button>${span ? `<span class="rf-range">${span}</span>` : ''}</div>`;
}
function rfSet(k, v) { rpt[k] = v; renderAll(); openRptFilter(true); }
function rfJob(key, v) { const f = jobF(), on = !f[key].includes(v); f[key] = on ? [...f[key], v] : f[key].filter(x => x !== v); store.set(jfKey(), f); renderAll(); openRptFilter(true); }
function rfReset() { rpt.period = '28'; rpt.partner = 'all'; rpt.tech = 'all'; jf = jfEmpty(); store.set(jfKey(), jf); renderAll(); openRptFilter(true); }
function openRptFilter(keep = false) {
  const u = currentUser, sc = keep ? $('modalCard').scrollTop : 0, f = jobF(), per = String(rpt.period), now = new Date();
  const techs = canSeeAudit(u) ? staffTechs(u) : [];
  const vis = visibleTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner), cnt = pred => vis.filter(pred).length;
  const t = (on, fn, icon, label, sub = '') => `<button type="button" class="rfm-t${on ? ' on' : ''}" onclick="${fn}" title="${esc(label)}">${icon}<b>${esc(label)}</b>${sub !== '' ? `<small>${sub}</small>` : ''}</button>`;
  const c = (on, fn, label) => `<button type="button" class="rfm-t sm${on ? ' on' : ''}" onclick="${fn}"><b>${esc(label)}</b></button>`;
  const sec = (title, body) => `<section class="rfm-s"><h4>${title}</h4>${body}</section>`;
  const dayV = d => d.toLocaleDateString('sv'), dOf = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  const quick = [[`d:${dayV(dOf(0))}`, 'วันนี้'], [`d:${dayV(dOf(1))}`, 'เมื่อวาน'], ['7', '7 วัน'], ['28', '28 วัน'], ['90', '90 วัน'], ['365', '1 ปี'], ['all', 'ทั้งหมด']];
  const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - i, 1)), years = [0, 1, 2].map(i => now.getFullYear() - i);
  const mLbl = d => d.toLocaleDateString(loc(), { month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: '2-digit' } : {}) });
  const day = per.startsWith('d:') ? per.slice(2) : '', dayLbl = day ? new Date(day + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' }) : 'เลือกวัน…';
  const custs = Object.values(customers).sort((a: any, b: any) => a.name.localeCompare(b.name, 'th')) as any[];
  openModal(`<div class="mh"><h3>ตัวกรอง</h3>${xbtn()}</div><div class="rfm-cols"><div class="rfm-c">
    ${sec('ช่วงเวลา', `<div class="rfm-g">${quick.map(([v, l]) => t(per === v, `rfSet('period','${v}')`, ic('clock', 16, 2), l)).join('')}
      <label class="rfm-t rfm-day${day && !quick.some(q => q[0] === per) ? ' on' : ''}">${ic('calendar', 16, 2)}<b>${esc(dayLbl)}</b><input type="date" value="${day}" aria-label="เลือกวัน" onchange="this.value && rfSet('period','d:'+this.value)" onclick="try{this.showPicker()}catch{}"></label></div>`)}
    ${sec('รายเดือน', `<div class="rfm-g">${months.map(d => { const v = 'm:' + dayV(d).slice(0, 7); return c(per === v, `rfSet('period','${v}')`, mLbl(d)); }).join('')}</div>`)}
    ${sec('รายปี', `<div class="rfm-g">${years.map(y => c(per === 'y:' + y, `rfSet('period','y:${y}')`, new Date(y, 0, 1).toLocaleDateString(loc(), { year: 'numeric' }).replace(/^พ\.ศ\.\s*/, ''))).join('')}</div>`)}
    </div><div class="rfm-c">
    ${sec('บริษัทลูกค้า', `<label class="rfm-sel big${rpt.partner !== 'all' ? ' on' : ''}">${ic('building', 16, 2)}<select aria-label="บริษัทลูกค้า" onchange="rfSet('partner',this.value)"><option value="all">ทุกบริษัท</option>${custs.map(x => `<option value="${x.id}" ${rpt.partner === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`)}
    ${techs.length ? sec('ช่าง', `<div class="rfm-g">${t(rpt.tech === 'all', `rfSet('tech','all')`, ic('team', 16, 2), 'ช่างทุกคน')}${techs.map(x => t(rpt.tech === x.id, `rfSet('tech','${x.id}')`, avatarHtml(x, 20), x.name)).join('')}</div>`) : ''}
    ${sec('ประเภทงาน <small class="rfm-hint">เลือกได้หลายอย่าง · ไม่เลือก = ทุกงาน</small>', `<div class="rfm-g">${[['service', 'f:warn'], ['line', 'f:chat'], ['ma', 'f:ma'], ['complaint', 'f:feedback']].filter(([k]) => lineOk || k !== 'line').map(([k, i]) => t(f.type.includes(k), `rfJob('type','${k}')`, ic(i, 16, 2), TYPE_LABEL[k], `${cnt(x => typeOf(x) === k)}`)).join('')}</div>`)}
    ${sec('ความสำคัญ', `<div class="rfm-g">${['urgent', 'high', 'medium', 'low'].map(k => t(f.prio.includes(k), `rfJob('prio','${k}')`, `<i class="rfm-dot prio-${k}"></i>`, PRIORITY_LABEL[k], `${cnt(x => x.priority === k)}`)).join('')}</div>`)}
    </div></div><div class="row end rfm-foot"><button class="btn" onclick="rfReset()">ล้างทั้งหมด</button><button class="btn primary" onclick="closeModal()">ดูผล</button></div>`);
  $('modalCard').classList.add('rfm'); if (sc) $('modalCard').scrollTop = sc;
}
/* แท็บแดชบอร์ด: ไอคอน + ชื่อสั้น 7 แท็บหลัก · เบี้ยเลี้ยง / OT / ตรวจสอบ อยู่ในเมนู "เพิ่มเติม" */
const RPT_MAIN = [['summary', 'ภาพรวม', 'chart'], ['staff', 'ช่าง', 'team'], ['company', 'บริษัท', 'building'], ['ma', 'งาน MA', 'ma'], ['tickets', 'ทิกเก็ต', 'ticket']];
const RPT_MORE = [['done', 'งานที่เสร็จ', 'check'], ['detail', 'เจาะลึก', 'board'], ['pay', 'เบี้ยเลี้ยง', 'car'], ['ot', 'อนุมัติ OT', 'clock'], ['audit', 'ตรวจสอบ', 'shield']];
function rptNav(v) {
  const ot = otPendingTotal() || 0, cur = RPT_MORE.find(x => x[0] === v);
  /* พิมพ์ / CSV ย้ายมาอยู่ในเมนูเพิ่มเติม (หัวหน้าไม่ต้องเห็นปุ่มตลอด) */
  const ea = (fn, i, l) => `<button type="button" class="rm-x" onclick="this.closest('details').removeAttribute('open');${fn}">${ic(i, 18, 1.9)}<span>${l}</span></button>`;
  const exp = ['pay', 'ot', 'audit'].includes(v) ? '' : '<hr class="rm-sep">' + ea('openCoMonthly()', 'print', 'พิมพ์รายงานรายเดือนรายบริษัท') + (v === 'staff' ? ea('openStaffDoc()', 'print', 'พิมพ์สรุปงานช่าง') + ea('downloadStaffCsv()', 'download', 'CSV สรุปช่าง') : ea('openSummaryDoc()', 'print', 'พิมพ์รายงานสรุป') + ea('downloadCsv()', 'download', 'ดาวน์โหลด CSV'));
  const b = ([k, l, i]: string[], n = 0) => `<button aria-current="${v === k ? 'page' : 'false'}" class="${v === k ? 'on' : ''}" onclick="setRptView('${k}')">${ic(i, 18, 1.9)}<span>${l}</span>${n ? `<span class="tn">${n}</span>` : ''}</button>`;
  return `<nav class="rpt-nav" aria-label="หมวดรายงาน">${RPT_MAIN.filter(x => lineOk || x[0] !== 'tickets').map(x => b(x)).join('')}
    <details class="rpt-more${cur ? ' on' : ''}"><summary>${ic('menu', 18, 1.9)}<span>${cur ? cur[1] : 'เพิ่มเติม'}</span>${ot ? `<span class="tn">${ot}</span>` : ''}</summary>
      <div class="rpt-more-m">${RPT_MORE.map(x => b(x, x[0] === 'ot' ? ot : 0)).join('')}${exp}</div></details></nav>`;
}
/* แถวงานที่เสร็จ: มีใบรายงาน = เลขรายงาน ชั่วโมง ปุ่มดูใบรายงาน · ไม่มีใบรายงาน (เช่น งาน LINE ที่ปิดเลย) = เลขงานและเวลาที่ปิด */
const finRow = x => x.report ? `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.report.no}</span><span>${fmtD(x.report.at)}</span></div><b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(nameOf(x.report.by))} · ${hrs(x.report.hours)}</small></div><button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}">${ic('doc', 20, 1.8)}</button></div>`
  : `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.id}</span><span>${fmt(new Date(tkDoneT(x)))}</span></div><b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(techsOf(x).map(shortOf).join(', ') || (x.line ? 'ปิดจาก LINE' : 'ปิดงาน'))} · ไม่มีใบรายงาน</small></div></div>`;
const finListHtml = rows => fold('r-list', 'งานที่ทำเสร็จ', rows.length ? `<div class="card">${rows.map(finRow).join('')}</div>` : empty('ยังไม่มีงานที่ทำเสร็จในช่วงนี้', 'doc'), { count: rows.length, open: true });
const doneListHtml = rows => fold('r-list', 'งานที่ทำเสร็จ', rows.length ? `<div class="card">${rows.map(x => `<div class="rrow">
      <div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.report.no}</span><span>${fmtD(x.report.at)}</span></div>
        <b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(siteLabel(x))} · ${esc(nameOf(x.report.by))} · ${hrs(x.report.hours)}</small>${signBadge(x)} ${x.rating ? starsHtml(x.rating.score, 12) : ''}</div>
      <button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}" title="ดูใบรายงาน">${ic('doc', 20, 1.8)}</button></div>`).join('')}</div>` : empty('ยังไม่มีงานที่ทำเสร็จในช่วงนี้', 'doc'), { count: rows.length, open: true });
/* ตัวเลขผู้บริหาร: เลือกจากงานวิจัยตัวชี้วัด service desk/MSP — ปริมาณงาน · งานค้าง · เวลารับงาน · เวลาปิดงาน · ความพึงพอใจ · ปิดตรงนัด · ภาระงานช่าง · เทียบช่วงก่อนหน้า */
function execMetrics(u, from, to) {
  const tech = rpt.tech || 'all', H = 3600000;
  const base = rptTickets(u).filter(x => (rpt.partner === 'all' || x.customer === rpt.partner) && (tech === 'all' || techsOf(x).includes(tech)));
  const fresh = base.filter(x => { const t = x.history[0].at.getTime(); return t >= from && t < to; });
  const done = base.filter(x => { const t = tkDoneT(x); return t >= from && t < to; });   // กติกาเดียวกับ rptScope: รวมงานที่ปิดไม่มีใบรายงาน
  const resp = fresh.map(x => { const h = x.history.find(y => y.to === 'assigned' || y.to === 'in_progress'); return h ? (h.at - x.history[0].at) / H : null; }).filter(v => v != null) as number[];
  const avg = (a: number[]) => a.length ? a.reduce((p, c) => p + c, 0) / a.length : null;
  const planned = done.filter(x => x.plan), ontime = planned.length ? Math.round(planned.filter(x => new Date(tkDoneT(x)).toLocaleDateString('sv') <= x.plan.date).length / planned.length * 100) : null;
  return { fresh: fresh.length, done: done.length, resp: avg(resp), close: avg(done.map(x => (tkDoneT(x) - tkOpenT(x)) / 86400000)), rate: avgRating(done), ontime, hours: done.reduce((a, x) => a + (+x.report?.hours || 0), 0) };
}
function execKpis(u, open, overdue, free) {
  const rr = rptRange(), pr = prevRange(rr), all = rr.all;
  const cur = execMetrics(u, rr.from, rr.to), prev = pr ? execMetrics(u, pr.from, pr.to) : null;
  const delta = (c, p, lowerBetter = false, unit = '', neutral = false) => { if (prev == null || c == null || p == null || p === 0) return ''; const pct = Math.round((c - p) / p * 100); if (!pct) return '<span class="hk-d">เท่าช่วงก่อน</span>'; if (Math.abs(pct) > 500) return '';   // ช่วงก่อนน้อยมาก = % เพี้ยน (เช่น 82857%) ไม่แสดง
    const good = lowerBetter ? pct < 0 : pct > 0; return `<span class="hk-d ${neutral ? '' : good ? 'good' : 'bad'}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%${unit} จากช่วงก่อน</span>`; };
  const techN = staffTechs(u).filter(t => rpt.tech === 'all' || !rpt.tech || t.id === rpt.tech).length, workH = all ? 0 : techN * (rangeDays(rr) * 5 / 7) * 8;
  const util = workH ? Math.round(cur.hours / workH * 100) : null;
  const card = (label, val, d, sub, tone, fn = '') => `<button class="hk ${tone}" ${fn ? `onclick="${fn}"` : ''}><span class="hk-l">${label}</span><b class="hk-v">${val}</b>${d}<small class="hk-s">${sub}</small></button>`;
  const hoursTxt = v => v == null ? '–' : v < 1 / 60 ? '< 1 นาที' : v < 1 ? `${Math.round(v * 60)} นาที` : v < 48 ? `${num(v)} ชม.` : `${num(v / 24)} วัน`;
  const bad = new Set([...overdue, ...free]).size;
  const banner = bad ? `<div class="hk-ban warn"><b>มีงานต้องดูแล ${bad} งาน</b><span>${overdue.length ? `เกินกำหนด ${overdue.length}` : ''}${overdue.length && free.length ? ' · ' : ''}${free.length ? `ยังไม่มีผู้รับ ${free.length}` : ''}</span></div>`
    : '<div class="hk-ban ok"><b>ทุกอย่างอยู่ในเกณฑ์</b><span>ไม่มีงานเกินกำหนดหรือรอผู้รับ</span></div>';
  const bad2 = bad;
  return banner + studioCard(u, cur, prev, delta) + `<div class="hk-grid">
    ${card('งานค้างคงเหลือ', open.length, '', `เกินกำหนด ${overdue.length} · ไม่มีผู้รับ ${free.length}`, bad2 ? 'bad' : 'info', "setRptView('tickets')")}
    ${card('เวลาตอบรับเฉลี่ย', hoursTxt(cur.resp), delta(cur.resp, prev?.resp, true), 'จากแจ้งงานถึงมอบหมายช่าง', 'info', "setRptView('tickets')")}
    ${card('ปิดงานตรงนัด', cur.ontime == null ? '–' : cur.ontime + '%', delta(cur.ontime, prev?.ontime), 'งานที่มีนัด ปิดไม่เกินวันนัด', cur.ontime != null && cur.ontime < 80 ? 'warn' : 'good', "setRptView('done')")}
    ${card('อัตราการใช้งานช่าง', util == null ? '–' : util + '%', '', util == null ? 'เลือกช่วงเวลาที่ไม่ใช่ "ทั้งหมด"' : `เป้าหมายราว 70–90% · ช่าง ${techN} คน`, util == null ? 'info' : util > 100 ? 'bad' : util < 40 ? 'warn' : 'good', "setRptView('staff')")}
  </div>`;
}
/* การ์ดวิเคราะห์แบบ YouTube Studio: ตัวเลขหลักเป็นแท็บ · กดเลือกแล้วกราฟเส้นเปลี่ยนตาม · เส้นประ = ช่วงก่อนหน้า */
const YS_METRICS = [
  { k: 'fresh', l: 'งานเข้าใหม่', get: m => m.fresh, fmt: v => num(Math.round(v)), lower: false, neutral: true },
  { k: 'done', l: 'งานที่เสร็จ', get: m => m.done, fmt: v => num(Math.round(v)), lower: false },
  { k: 'hours', l: 'ชั่วโมงทำงาน', get: m => m.hours, fmt: v => num(v) + ' ชม.', lower: false },
  { k: 'close', l: 'เวลาปิดงานเฉลี่ย', get: m => m.close, fmt: v => num(v) + ' วัน', lower: true },
  { k: 'rate', l: 'ความพึงพอใจ', get: m => m.rate || null, fmt: v => v.toFixed(1) + ' / 5', lower: false },
];
function studioBuckets(u) {
  const DAY = 86400000, r = rptRange(), now = new Date(), out: any[] = [];
  const dayLbl = t => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
  const months = (a: Date, n: number) => { for (let i = 0; i < n; i++) { const x = new Date(a.getFullYear(), a.getMonth() + i, 1), y = new Date(a.getFullYear(), a.getMonth() + i + 1, 1);
    if (x.getTime() > Date.now()) break; out.push({ from: x.getTime(), to: Math.min(y.getTime(), Date.now() + 1), label: x.toLocaleDateString(loc(), { month: 'short', year: '2-digit' }), end: '' }); } };
  if (r.all) { months(new Date(now.getFullYear(), now.getMonth() - 11, 1), 12); return out; }   // ตลอดเวลา: 12 เดือนล่าสุด
  if (r.kind === 'year') { months(new Date(r.from), 12); return out; }                        // รายปี: ทีละเดือน
  const days = rangeDays(r);
  if (days > 120) { months(new Date(new Date(r.from).getFullYear(), new Date(r.from).getMonth(), 1), 13); return out.filter(b => b.to > r.from); }   // 365 วัน: ทีละเดือน
  const step = days <= 31 ? 1 : 7;                                                              // ≤ 1 เดือน: ทีละวัน · 90 วัน: ทีละสัปดาห์
  for (let t = r.from; t < r.to; t += step * DAY) { const e = Math.min(t + step * DAY, r.to); out.push({ from: t, to: e, label: dayLbl(t), end: dayLbl(e - 1) }); }
  return out;
}
function studioCard(u, cur, prev, delta) {
  const metric = YS_METRICS.find(m => m.k === rpt.metric) || YS_METRICS[1];
  const bk = studioBuckets(u), rr = rptRange(), pr = prevRange(rr), all = !pr, span = pr ? rr.from - pr.from : 0;
  const ser = bk.map(b => metric.get(execMetrics(u, b.from, b.to)));
  const pser = all ? null : bk.map(b => metric.get(execMetrics(u, b.from - span, b.to - span)));
  const tabs = YS_METRICS.map(m => { const c = m.get(cur), p = prev ? m.get(prev) : null;
    return `<button role="tab" aria-selected="${m.k === metric.k}" class="${m.k === metric.k ? 'on' : ''}" onclick="rpt.metric='${m.k}';renderAll()"><span class="ys-l">${m.l}</span><b class="ys-v">${c == null || (m.k === 'rate' && !c) ? '–' : m.fmt(c)}</b>${delta(c, p, m.lower, '', !!m.neutral)}</button>`; }).join('');
  const W = Math.max(300, Math.min(1000, window.innerWidth < 960 ? window.innerWidth - 30 : 940)), H = W < 600 ? 230 : 250, L = 40, R = 14, T = 16, B = 30, vals = [...ser, ...(pser || [])].filter(v => v != null) as number[];
  const mx = Math.max(...vals, ['rate', 'close', 'hours'].includes(metric.k) ? 0 : 2), top = mx <= 0 ? 1 : (() => { const e = Math.pow(10, Math.floor(Math.log10(mx))), f = mx / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; })();
  const X = i => L + (bk.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (bk.length - 1)), Y = v => T + (H - T - B) * (1 - v / top);
  const line = arr => { let d = '', pen = false; arr.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; }); return d; };
  const area = (() => { const pts = ser.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean) as number[][]; if (pts.length < 2) return ''; return `M${pts[0][0].toFixed(1)} ${(H - B)} ` + pts.map(q => `L${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0].toFixed(1)} ${H - B} Z`; })();
  const grid = [0, .5, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${Y(top * f)}" y2="${Y(top * f)}" class="ys-g"/><text x="${L - 8}" y="${Y(top * f) + 4}" class="ys-y" text-anchor="end">${metric.k === 'rate' || metric.k === 'close' || metric.k === 'hours' ? num(top * f) : num(Math.round(top * f))}</text>`).join('');
  const xl = [0, Math.floor((bk.length - 1) / 2), bk.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i, k, a) => `<text x="${X(i)}" y="${H - 8}" class="ys-x" text-anchor="${k === 0 ? 'start' : k === a.length - 1 ? 'end' : 'middle'}">${bk[i].label}</text>`).join('');
  const colW = (W - L - R) / Math.max(1, bk.length - 1);
  const cols = bk.map((b, i) => { const v = ser[i], pv = pser ? pser[i] : null, x = X(i), tx = Math.min(Math.max(x - 78, L), W - R - 156);
    const lab = all || b.label === b.end ? b.label : `${b.label} – ${b.end}`;
    return `<g class="ys-col"><rect x="${x - colW / 2}" y="${T}" width="${colW}" height="${H - T - B}" fill="transparent"/><g class="ys-tip"><line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" class="ys-vl"/>${v != null ? `<circle cx="${x}" cy="${Y(v)}" r="5" class="ys-dot"/>` : ''}<rect x="${tx}" y="${T}" width="156" height="${pser ? 62 : 46}" rx="8" class="ys-tb"/><text x="${tx + 12}" y="${T + 18}" class="ys-tt">${lab}</text><text x="${tx + 12}" y="${T + 38}" class="ys-tv">${v == null ? '–' : metric.fmt(v)}</text>${pser ? `<text x="${tx + 12}" y="${T + 55}" class="ys-tp">ช่วงก่อน ${pv == null ? '–' : metric.fmt(pv)}</text>` : ''}</g></g>`; }).join('');
  const sum = `${rr.all ? 'ตลอดเวลา' : rr.label} ทีมรับงานใหม่ ${cur.fresh} งาน และปิดงานได้ ${cur.done} งาน`;
  const ysKey = [metric.k, rpt.period, rpt.partner, rpt.tech].join('|'), ysAnim = ysKey !== lastYsKey; lastYsKey = ysKey;
  return `<section class="ys"><div class="ys-h"><h3>ภาพรวมการให้บริการ</h3><p>${sum}</p></div><div class="ys-tabs" role="tablist">${tabs}</div>
    <div class="ys-chart${ysAnim ? ' anim' : ''}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${metric.l}">${grid}${xl}${area ? `<path d="${area}" class="ys-a"/>` : ''}${pser ? `<path d="${line(pser)}" class="ys-p"/>` : ''}<path d="${line(ser)}" class="ys-ln" pathLength="1"/>${cols}</svg></div>
    <div class="ys-f"><span class="ys-lg"><i class="a"></i>ช่วงนี้</span>${pser ? '<span class="ys-lg"><i class="b"></i>ช่วงก่อน</span>' : ''}<a class="lnk" onclick="setRptView('detail')">ดูเพิ่มเติม</a></div></section>`;
}
/* ภาพรวมหน้าเดียว (ผู้ดูแล/หัวหน้าทีม): ตัวเลขหลัก · งานที่ต้องดูแล · ตารางช่าง · กราฟ — อยากดูละเอียดค่อยกดแท็บ */
function overviewView(u) {
  const today = new Date().toLocaleDateString('sv');
  const sc = rptScope(u), open = sc.open;   // กติกาเดียวกับ rptScope
  const overdue = open.filter(x => x.plan && x.plan.date < today), free = open.filter(x => !techsOf(x).length);
  const kpis = execKpis(u, open, overdue, free);
  const att: any[] = []; [...free.map(x => [x, 'ยังไม่มีผู้รับ']), ...overdue.map(x => [x, 'เกินนัด ' + x.plan.date])].forEach(e => { if (!att.some(y => y[0] === e[0])) att.push(e); });
  const attention = `<section class="pd-panel"><div class="pd-ph"><h3>ต้องดูแลตอนนี้${att.length ? ` (${att.length})` : ''}</h3></div>${att.length ? att.slice(0, 6).map(([k, why]) => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${esc(why)}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))} · ${esc(techsOf(k).map(nameOf).join(', ') || 'รอมอบหมาย')}</small></div></div>`).join('') + (att.length > 6 ? `<small>และอีก ${att.length - 6} งาน — <a class="lnk" onclick="goTab('tickets')">ดูทั้งหมด</a></small>` : '') : '<div class="hint">ไม่มีงานที่ต้องเร่ง</div>'}</section>`;
  const st = staffStats(u);
  const table = `<section class="pd-panel" style="padding-left:0;padding-right:0"><div class="pd-ph" style="padding:0 18px"><h3>ช่างแต่ละคน</h3><a class="lnk" onclick="setRptView('staff')">ดูรายละเอียด</a></div>${st.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>ช่าง</th><th>ค้าง</th><th>เกิน</th><th>เสร็จ<small>${rptRange().short}</small></th><th>ชม.</th><th>★</th></tr></thead><tbody>${st.map(x => `<tr role="button" tabindex="0" onclick="rpt.tech='${x.t.id}';rpt.view='staff';renderAll()"><td><b>${esc(x.t.name)}</b><small>${x.last ? 'ทำงานล่าสุด ' + ago(x.last.at) : 'ยังไม่มีความเคลื่อนไหว'}</small></td><td>${x.open.length || '–'}</td><td class="${x.overdue.length ? 'warn' : ''}">${x.overdue.length || '–'}</td><td>${x.done.length || '–'}</td><td>${x.hours ? num(x.hours) : '–'}</td><td>${x.rate ? num(x.rate) : '–'}</td></tr>`).join('')}</tbody></table></div>` : empty('ยังไม่มีช่างในระบบ', 'team')}</section>`;
  const pipe = `<div class="hk-pipe" aria-label="สถานะทิกเก็ตตอนนี้">${Object.keys(STATUS_LABEL).map(k => { const n = sc.period.filter(x => x.status === k).length; return `<button class="${n ? '' : 'z'}" onclick="setRptView('tickets')"><span class="sdot d-${k}"></span>${STATUS_LABEL[k]} <b>${n}</b></button>`; }).join('')}</div>`;
  return kpis + pipe + `<div class="ovr-2">${attention}${table}</div>` + companyBrief(u) + purpleDash(true) + `<p class="hint" style="margin-top:10px">ดูเจาะลึก: แท็บ "ช่างรายคน" · "งานที่เสร็จ" · "เจาะลึก" (แยกตามบริษัท หมวดงาน สถานะ ช่วงเวลา)</p>`;
}
/* ภาพรวมแบบอ่านง่าย (หน้าแรกของแดชบอร์ด): ตัวเลขใหญ่ 4 ช่อง + หัวข้อที่กดเปิดดูรายละเอียด
   หัวข้อบอกสรุปไว้ในบรรทัดเดียว ไม่ต้องเปิดก็รู้ · อยากดูกราฟ/ตัวชี้วัดเต็มอยู่แท็บ "เจาะลึก" */
function simpleOverview(u) {
  const { open, finished, period, today, cal } = rptScope(u), rr = rptRange();
  const noRep = finished.filter(x => !x.report).length, doneN = finished.length;
  const dayAll = rr.kind === 'day' ? period : null;   // เลือกวันไว้ = การ์ดแรกนับทุกงานของวันนั้น (เปิด/นัด/เสร็จ)
  const dayKey = rr.kind === 'day' ? new Date(rr.from).toLocaleDateString('sv') : today;   // เลือกวันไว้ = การ์ดแรกเป็นงานของวันนั้น
  const overdue = open.filter(x => x.plan && x.plan.date < today), free = open.filter(x => !techsOf(x).length), todayJobs = open.filter(x => x.plan?.date === dayKey);
  const per = rr.label;
  const tile = (label, val, sub, tone, fn) => `<button class="hk ${tone}" onclick="${fn}"><span class="hk-l">${label}</span><b class="hk-v">${val}</b><small class="hk-s">${sub}</small></button>`;
  const tiles = `<div class="hk-grid so-tiles">
    ${dayAll ? tile(dayKey === today ? 'งานวันนี้' : 'งานวันที่เลือก', dayAll.length, `เสร็จ ${dayAll.filter(x => !isOpen(x)).length} · ค้าง ${dayAll.filter(isOpen).length}`, 'info', "setRptView('tickets')")
      : tile('งานวันนี้', todayJobs.length, 'นัดวันนี้ ยังไม่เสร็จ', 'info', "setRptView('tickets')")}
    ${tile('งานค้าง', open.length, (free.length ? `รอมอบหมาย ${free.length}` : 'มอบหมายครบแล้ว') + (cal ? ' · ' + per : ' · นับทุกงานที่ยังค้าง'), free.length ? 'warn' : 'info', "setRptView('tickets')")}
    ${tile('เกินนัด', overdue.length, overdue.length ? 'ต้องรีบตาม' : 'ไม่มี', overdue.length ? 'bad' : 'good', "setRptView('tickets')")}
    ${tile('เสร็จแล้ว', doneN, noRep ? `มีใบรายงาน ${doneN - noRep} · ปิดไม่มีใบรายงาน ${noRep}` : per, 'good', "setRptView('done')")}</div>`;
  const sum = (title, s) => `${title}<small class="so-sum">${s}</small>`;
  const tkRow = (k, why) => `<div class="rrow"><div class="rr-main" role="button" tabindex="0" onclick="openTicket('${k.id}')"><div class="rr-top"><span class="mono">${k.id}</span><span>${esc(why)}</span></div><b>${esc(k.subject)}</b><small>${esc(custName(k.customer))}${techsOf(k).length ? ' · ' + esc(techsOf(k).map(shortOf).join(', ')) : ''}</small></div></div>`;
  const more = (n, fn, label = 'ดูทั้งหมด') => n ? `<p class="so-more"><a class="lnk" onclick="${fn}">${label}${n > 0 ? ` (${n})` : ''}</a></p>` : '';
  // 1) ต้องดูแลตอนนี้
  const att: any[] = []; [...overdue.map(x => [x, 'เกินนัด ' + fmtD(new Date(x.plan.date + 'T00:00'))]), ...free.map(x => [x, 'รอมอบหมาย'])].forEach(e => { if (!att.some(y => y[0] === e[0])) att.push(e); });
  const s1 = fold('so-att', sum('ต้องดูแลตอนนี้', att.length ? `เกินนัด ${overdue.length} · รอมอบหมาย ${free.length}` : 'ไม่มีงานที่ต้องเร่ง'),
    att.length ? `<div class="card">${att.slice(0, 10).map(([k, why]) => tkRow(k, why)).join('')}</div>${more(att.length > 10 ? att.length : 0, "goTab('tickets')")}` : '<p class="hint">ทุกอย่างอยู่ในเกณฑ์</p>',
    { count: att.length || null, hot: att.length > 0, start: att.length ? '' : 'closed' });
  // 2) ช่างแต่ละคน
  const st = staffStats(u);
  const s2 = fold('so-tech', sum('ช่างแต่ละคน', st.map(x => `${esc(x.t.nick || shortOf(x.t.id))} ${x.open.length}`).join(' · ') || '-'),
    st.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>ช่าง</th><th>ค้าง</th><th>เกินนัด</th><th>เสร็จ</th><th>ชม.</th><th>★</th></tr></thead><tbody>${st.map(x => `<tr role="button" tabindex="0" onclick="rpt.tech='${x.t.id}';rpt.view='staff';renderAll()"><td><b>${esc(x.t.name)}</b><small>${x.last ? 'ทำงานล่าสุด ' + ago(x.last.at) : 'ยังไม่มีความเคลื่อนไหว'}</small></td><td>${x.open.length || '–'}</td><td class="${x.overdue.length ? 'warn' : ''}">${x.overdue.length || '–'}</td><td>${x.done.length || '–'}</td><td>${x.hours ? num(x.hours) : '–'}</td><td>${x.rate ? num(x.rate) : '–'}</td></tr>`).join('')}</tbody></table></div><p class="hint" style="margin:6px 0 0">กดชื่อช่างเพื่อดูงานของคนนั้น</p>` : empty('ยังไม่มีช่างในระบบ', 'team'),
    { count: st.length, start: 'closed' });
  // 3) ลูกค้า
  const cs = companyStats(u);
  const s3 = fold('so-cust', sum('ลูกค้า', cs.slice(0, 3).map(r => esc(customers[r.id]?.shortName || custName(r.id))).join(' · ') || 'ไม่มีงานในช่วงนี้'),
    cs.length ? `<div style="overflow-x:auto"><table class="stt"><thead><tr><th>บริษัท</th><th>งานเข้า</th><th>ค้าง</th><th>เกินนัด</th><th>เสร็จ</th><th>ชม.</th></tr></thead><tbody>${cs.slice(0, 15).map(r => `<tr role="button" tabindex="0" onclick="openPartner('${r.id}')"><td><b>${esc(custName(r.id))}</b><small>${esc(CONTRACT_LABEL[customers[r.id]?.contract] || '')}</small></td><td>${r.fresh || '–'}</td><td>${r.open || '–'}</td><td class="${r.overdue ? 'warn' : ''}">${r.overdue || '–'}</td><td>${r.done || '–'}</td><td>${r.hours ? num(r.hours) : '–'}</td></tr>`).join('')}</tbody></table></div>${more(cs.length > 15 ? cs.length : 0, "setRptView('company')")}` : '<p class="hint">ไม่มีงานในช่วงนี้</p>',
    { count: cs.length || null, start: 'closed' });
  // 4) งาน MA
  const ma = period.filter(isMAJob), maOpen = ma.filter(isOpen), maDone = ma.length - maOpen.length;
  const s4 = fold('so-ma', sum('งาน MA', ma.length ? `เสร็จ ${maDone}/${ma.length}${maOpen.filter(x => x.plan && x.plan.date < today).length ? ` · เกินนัด ${maOpen.filter(x => x.plan && x.plan.date < today).length}` : ''}` : 'ไม่มีงาน MA ในช่วงนี้'),
    (maOpen.length ? `<div class="card">${maOpen.sort((a, b) => (a.plan?.date || '9') < (b.plan?.date || '9') ? -1 : 1).slice(0, 10).map(k => tkRow(k, k.plan ? 'นัด ' + fmtD(new Date(k.plan.date + 'T00:00')) : 'ยังไม่นัด')).join('')}</div>` : `<p class="hint">${ma.length ? 'งาน MA เสร็จครบแล้ว' : 'ไม่มีงาน MA ในช่วงนี้'}</p>`) + more(1, "setRptView('ma')", 'ดูตาราง MA ทั้งเดือน').replace(' (1)', ''),
    { count: maOpen.length || null, start: 'closed' });
  // 5) โปรเจกต์
  const pj = projects.filter(p => canSeeProject(u, p) && pct(p) < 100).sort((a, b) => a.due - b.due), pjLate = pj.filter(p => p.due < new Date());
  const s5 = fold('so-pj', sum('โปรเจกต์', pj.length ? `กำลังทำ ${pj.length}${pjLate.length ? ` · เลยกำหนด ${pjLate.length}` : ''}` : 'ไม่มีโปรเจกต์ที่กำลังทำ'),
    pj.length ? `<div class="list">${pj.slice(0, 6).map(projCard).join('')}</div>${more(pj.length > 6 ? pj.length : 0, "goTab('projects')")}` : '<p class="hint">ไม่มีโปรเจกต์ที่กำลังทำ</p>',
    { count: pj.length || null, start: 'closed' });
  // 6) งานที่เสร็จล่าสุด
  const s6 = fold('so-done', sum('งานที่เสร็จล่าสุด', finished.length ? `${finished.length} งาน · ${num(finished.reduce((a, x) => a + (+x.report?.hours || 0), 0))} ชม.` : 'ยังไม่มี'),
    finished.length ? `<div class="card">${finished.slice(0, 8).map(finRow).join('')}</div>${more(finished.length > 8 ? finished.length : 0, "setRptView('done')")}` : '<p class="hint">ยังไม่มีงานที่เสร็จในช่วงนี้</p>',
    { count: finished.length || null, start: 'closed' });
  return tiles + `<div class="so-list">${s1}${s2}${s3}${s4}${s5}${s6}</div>`;
}
const RPT_VIEWS = ['summary', 'staff', 'company', 'ma', 'tickets', 'done', 'detail', 'pay', 'ot', 'audit'];
function renderReports() {
  const u = currentUser, mgr = canSeeAudit(u);
  if (mgr && !RPT_VIEWS.includes(rpt.view)) rpt.view = 'summary';
  const v = rpt.view;
  const sub = { audit: 'ทุกการกระทำถูกบันทึกและแก้ไขไม่ได้', pay: 'ยอดเบี้ยเลี้ยงและระยะทางของช่างรายเดือน', ot: 'อนุมัติ OT ของช่างรายเดือน', staff: 'การทำงานของช่างแต่ละคน · ' + periodLabel(), company: 'งานที่มาจากแต่ละบริษัท · ' + periodLabel(), ma: 'งานบำรุงรักษา (MA) · ' + periodLabel(), tickets: 'ทิกเก็ตทั้งหมด · สถานะ ความเร่งด่วน อายุงาน', summary: 'ภาพรวมทั้งหมด · ' + periodLabel() }[v] || periodLabel();
  const docBtns = ibtn('print', 'พิมพ์รายงานสรุป', 'openSummaryDoc()') + ibtn('download', 'ดาวน์โหลด CSV', 'downloadCsv()');
  const staffBtns = ibtn('print', 'พิมพ์สรุปงานช่าง', 'openStaffDoc()') + ibtn('download', 'CSV สรุปช่าง', 'downloadStaffCsv()');
  const head = pageHead('แดชบอร์ด', sub, mgr ? '' : v === 'staff' ? staffBtns : docBtns);   // หัวหน้า/แอดมิน: ปุ่มพิมพ์·CSV อยู่ในเมนูเพิ่มเติม
  const tabs = mgr ? rptNav(v) : '';
  if (v === 'audit') return head + tabs + auditPanel();
  if (v === 'pay' && mgr) return head + tabs + payView();
  if (v === 'ot' && mgr) return head + tabs + otView();
  const rows = reportRows(), filters = rptFilters(u);
  if (mgr && v === 'summary') return head + tabs + filters + simpleOverview(u);
  if (mgr && v === 'staff') return head + tabs + filters + staffView();
  if (mgr && v === 'company') return head + tabs + filters + companyView(u);
  if (mgr && v === 'ma') return head + tabs + filters + maReportView(u);
  if (mgr && v === 'tickets') return head + tabs + filters + ticketView(u);
  if (mgr && v === 'done') return head + tabs + filters + finListHtml(rptScope(u).finished);
  if (mgr && v === 'detail') return head + tabs + filters + overviewView(u) + execHtml() + dashHtml(rows);   // ตัวชี้วัด กราฟ และตารางเต็ม
  return head + tabs + filters + purpleDash() + execHtml() + dashHtml(rows) + doneListHtml(rows).replace("open: true", "open: false");
}
