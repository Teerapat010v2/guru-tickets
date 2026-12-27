/* ---------- รายงานสรุป (หัวหน้าทีม / ผู้ดูแล) ---------- */
/* ช่วงเวลาแบบ YouTube Studio: ช่วงล่าสุด (7/28/90/365 วัน) · ตลอดเวลา · รายเดือน 'm:YYYY-MM' · รายปี 'y:YYYY'
   ทุกส่วนของแดชบอร์ดอ่านช่วงจาก rptRange() ที่เดียว · prevRange = ช่วงก่อนหน้าที่ยาวเท่ากัน (เดือนก่อน / ปีก่อน) ไว้เทียบ ▲▼ */
const PERIODS = { 7: '7 วันล่าสุด', 28: '28 วันล่าสุด', 90: '90 วันล่าสุด', 365: '365 วันล่าสุด', all: 'ตลอดเวลา' };
function rptRange(f: any = rpt) {
  const p = String(f.period), now = Date.now(), cap = (t: number) => Math.min(t, now + 1);
  let m = p.match(/^m:(\d{4})-(\d\d)$/);
  if (m) { const a = new Date(+m[1], +m[2] - 1, 1), b = new Date(+m[1], +m[2], 1);
    return { from: a.getTime(), to: cap(b.getTime()), all: false, kind: 'month', label: a.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }), short: a.toLocaleDateString(loc(), { month: 'short' }) }; }
  m = p.match(/^d:(\d{4})-(\d\d)-(\d\d)$/);   // รายวัน 'd:YYYY-MM-DD' (วันในอนาคตได้ ไว้ดูงานที่นัดไว้)
  if (m) { const a = new Date(+m[1], +m[2] - 1, +m[3]), b = new Date(+m[1], +m[2] - 1, +m[3] + 1);
    return { from: a.getTime(), to: b.getTime(), all: false, kind: 'day', label: a.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), short: a.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }; }
  m = p.match(/^y:(\d{4})$/);
  if (m) { const a = new Date(+m[1], 0, 1), b = new Date(+m[1] + 1, 0, 1);
    return { from: a.getTime(), to: cap(b.getTime()), all: false, kind: 'year', label: 'ปี ' + a.toLocaleDateString(loc(), { year: 'numeric' }), short: a.toLocaleDateString(loc(), { year: 'numeric' }) }; }
  if (p === 'all') return { from: 0, to: now + 1, all: true, kind: 'all', label: 'ตลอดเวลา', short: 'ทั้งหมด' };
  const d = +p || 28;
  return { from: now - d * 86400000, to: now + 1, all: false, kind: 'recent', label: PERIODS[d] || `${d} วันล่าสุด`, short: `${d} วัน` };
}
function prevRange(r = rptRange()) {
  if (r.all) return null;
  // เดือนก่อน / ปีก่อน: ทั้งเดือน (ทั้งปี) · ถ้าช่วงที่เลือกยังไม่จบ (เดือนนี้/ปีนี้) เทียบเฉพาะจำนวนวันเท่ากัน
  if (r.kind === 'month' || r.kind === 'year') { const a = new Date(r.from); if (r.kind === 'month') a.setMonth(a.getMonth() - 1); else a.setFullYear(a.getFullYear() - 1);
    return { from: a.getTime(), to: r.to < Date.now() - 60000 ? r.from : Math.min(r.from, a.getTime() + (r.to - r.from)) }; }   // จบแล้ว = เทียบทั้งเดือน/ปีก่อน (ก.พ. เทียบ ม.ค. ทั้งเดือน)
  return { from: r.from - (r.to - r.from), to: r.from };
}
const periodLabel = () => rptRange().label;
const rangeDays = (r = rptRange()) => Math.max(1, Math.round((r.to - r.from) / 86400000));
function reportRows(f: any = rpt) {
  const rr = rptRange(f);
  return (f === rpt ? rptTickets(currentUser) : visibleTickets(currentUser)).filter(x => x.report && x.report.at.getTime() >= rr.from && x.report.at.getTime() < rr.to && (f.partner === 'all' || x.customer === f.partner) && (!f.tech || f.tech === 'all' || x.report.by === f.tech))
    .sort((a, b) => b.report.at - a.report.at);
}
function byPartner(rows) {
  const g: Record<string, any> = {};
  rows.forEach(x => { const p = g[x.customer] ||= { id: x.customer, n: 0, signed: 0, hours: 0, sites: new Set(), rows: [] };
    p.n++; p.hours += +x.report.hours || 0; p.sites.add(x.siteId); p.rows.push(x); if (x.report.signoff) p.signed++; });
  return Object.values(g).sort((a, b) => b.n - a.n);
}
function setRptView(v) { rpt.view = v; renderAll(); }
/* แดชบอร์ดสรุปผล: เลือกดูแยกตามบริษัทลูกค้า / ช่าง / หมวดงาน / สถานะ เป็นแท่งเทียบกัน */
const DASH = [['partner', 'บริษัทลูกค้า'], ['tech', 'ช่าง'], ['cat', 'หมวดงาน'], ['status', 'สถานะ'], ['time', 'ตามเวลา']];
function setRptDim(k) { rpt.dim = k; renderAll(); }
function dashGroups(rows) {
  const g: Record<string, any> = {}, add = (k, label, h) => { const o = g[k] ||= { label, n: 0, h: 0 }; o.n++; o.h += h; };
  if (rpt.dim === 'status') rptTickets(currentUser).filter(x => rpt.partner === 'all' || x.customer === rpt.partner).forEach(x => add(x.status, STATUS_LABEL[x.status], 0));
  else rows.forEach(x => { const h = +x.report.hours || 0;
    if (rpt.dim === 'tech') add(x.report.by, nameOf(x.report.by), h); else if (rpt.dim === 'cat') add(catOf(x), CATEGORIES[catOf(x)].label, h);
    else if (rpt.dim === 'time') { // รายวัน (ช่วงสั้น) หรือรายสัปดาห์เมื่อเลือก 90 วัน/ทั้งหมด — เรียงตามวันที่
      const wk = rptRange().all || rangeDays() > 45, d = new Date(x.report.at); if (wk) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      add(d.toLocaleDateString('sv'), `${wk ? 'สัปดาห์ ' : ''}${fmtD(d)}`, h); }
    else add(x.customer, custName(x.customer), h); });
  return Object.entries(g).sort(rpt.dim === 'time' ? (a, b) => (a[0] < b[0] ? -1 : 1) : (a, b) => b[1].n - a[1].n).map(e => e[1]);
}
const dashHtml = rows => { const d = dashGroups(rows), max = Math.max(1, ...d.map(x => x.n));
  return `<div class="tchips dim" role="tablist" aria-label="เลือกข้อมูล">${DASH.map(([k, l]) => `<button role="tab" aria-selected="${rpt.dim === k}" class="${rpt.dim === k ? 'on' : ''}" onclick="setRptDim('${k}')">${l}</button>`).join('')}</div>
  <div class="card dash">${d.length ? d.map(x => `<div class="dbar"><div class="dl"><b>${esc(x.label)}</b><small>${x.n} งาน${x.h ? ' · ' + hrs(x.h) : ''}</small></div><div class="dtrack"><i style="width:${Math.round(x.n / max * 100)}%"></i></div></div>`).join('') : empty('ยังไม่มีข้อมูลในช่วงนี้', 'chart')}</div>`; };
/* แดชบอร์ดผู้บริหาร: ตัวเลขหลัก · งานที่ต้องดูแล · แนวโน้ม 8 สัปดาห์ · งานเสร็จต่อบริษัท (ใช้ข้อมูลเดิมทั้งหมด) */
/* แดชบอร์ดหน้ารายงาน (สไตล์ Purple): การ์ดตัวเลขไล่สี 3 ใบ · กราฟแท่งงานใหม่รายเดือนแยกประเภท · โดนัทสัดส่วนงานตามหมวด
   สีของข้อมูลใช้ชุด categorical ที่ผ่านการตรวจแล้ว (ฟ้า ส้ม เขียวน้ำทะเล เหลือง ชมพู) · การ์ดไล่สีเป็นของตกแต่ง ไม่ได้แทนข้อมูล */
function purpleDash(chartsOnly = false) {
  const u = currentUser, today = new Date().toLocaleDateString('sv');
  const all = rptTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner);
  const rr = rptRange(), pr = prevRange(rr), span = pr ? 1 : 0, since = rr.from;
  const at = x => x.history[0].at.getTime(), doneAt = x => x.report.at.getTime();
  const done = all.filter(x => x.report && doneAt(x) >= since && doneAt(x) < rr.to);
  const prevDone = pr ? all.filter(x => x.report && doneAt(x) >= pr.from && doneAt(x) < pr.to).length : 0;
  const open = all.filter(isOpen), overdue = open.filter(x => x.plan && x.plan.date < today);
  const rate = avgRating(done), rated = done.filter(x => x.rating).length;
  const chg = prevDone ? Math.round((done.length - prevDone) / prevDone * 100) : null;
  const doneFoot = !span ? 'ทั้งหมดในระบบ' : chg === null ? (done.length ? 'ช่วงก่อนหน้าไม่มีงาน' : 'ยังไม่มีงานเสร็จ') : chg === 0 ? 'เท่ากับช่วงก่อนหน้า' : `${chg > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${Math.abs(chg)}% จากช่วงก่อนหน้า`;
  const card = (cls, title, val, foot, icon) => `<div class="pd-card ${cls}"><div class="pd-ic">${ic(icon, 26, 1.8)}</div><div class="pd-t">${title}</div><div class="pd-v">${val}</div><div class="pd-f">${foot}</div></div>`;
  // กราฟแท่ง: งานใหม่ 8 เดือนล่าสุด แยกแจ้งเหตุ / MA / ร้องเรียน / ทิกเก็ต (LINE)
  const TY = [['service', 'งานช่าง/บริการ'], ['incident', 'แจ้งเหตุ'], ['ma', 'MA'], ['complaint', 'ร้องเรียน'], ['line', 'ทิกเก็ต']] as const;
  const months = Array.from({ length: 8 }, (_, i) => { const d = new Date(new Date().getFullYear(), new Date().getMonth() - (7 - i), 1); return { key: d.toLocaleDateString('sv').slice(0, 7), label: d.toLocaleDateString(loc(), { month: 'short' }) }; });
  const cnt = months.map(m => TY.map(([k]) => all.filter(x => typeOf(x) === k && x.history[0].at.toLocaleDateString('sv').slice(0, 7) === m.key).length));
  const raw = Math.max(1, ...cnt.flat()), step = raw <= 5 ? 1 : raw <= 10 ? 2 : raw <= 25 ? 5 : raw <= 50 ? 10 : raw <= 100 ? 20 : Math.pow(10, Math.floor(Math.log10(raw))) , top = Math.ceil(raw / step) * step;
  const W = 640, H = 250, L = 34, R = 8, T = 10, B = 28, pw = W - L - R, ph = H - T - B, gw = pw / months.length, bw = 14, gap = 3;
  const Y = v => T + ph - v / top * ph;
  const bar = (x, v, k) => { if (!v) return ''; const h = v / top * ph, r = Math.min(4, h / 2), y = Y(v); return `<path d="M${x},${T + ph}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${T + ph}Z" class="pd-s${k + 1}"/>`; };
  const grid = Array.from({ length: top / step + 1 }, (_, i) => i * step).map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="pd-grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="pd-ax">${v}</text>`).join('');
  const groups = months.map((m, i) => { const x0 = L + i * gw + (gw - (TY.length * bw + (TY.length - 1) * gap)) / 2;
    return `<g>${cnt[i].map((v, k) => bar(x0 + k * (bw + gap), v, k)).join('')}<text x="${L + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle" class="pd-ax">${esc(m.label)}</text>
      <rect x="${L + i * gw}" y="${T}" width="${gw}" height="${ph}" fill="transparent"><title>${esc(m.label)} · ${TY.map(([, l], k) => `${l} ${cnt[i][k]}`).join(' · ')}</title></rect></g>`; }).join('');
  const legend = TY.map(([, l], k) => `<span class="pd-lg"><i class="pd-d${k + 1}"></i>${l}</span>`).join('');
  const totalNew = cnt.flat().reduce((a, b) => a + b, 0);
  const chart = totalNew ? `<svg viewBox="0 0 ${W} ${H}" class="pd-svg" role="img" aria-label="งานใหม่รายเดือน 8 เดือนล่าสุด แยกตามประเภท">${grid}${groups}</svg>` : empty('ยังไม่มีงานใน 8 เดือนล่าสุด', 'chart');
  // โดนัท: สัดส่วนงานใหม่ในช่วงที่เลือกตามหมวด (5 หมวดแรก + อื่น ๆ)
  const inPeriod = all.filter(x => at(x) >= since && at(x) < rr.to), byCat: Record<string, number> = {};
  inPeriod.forEach(x => { const k = x.category && CATEGORIES[x.category] ? x.category : 'other'; byCat[k] = (byCat[k] || 0) + 1; });
  const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]), head = sorted.slice(0, 5), rest = sorted.slice(5).reduce((a, [, n]) => a + n, 0);
  const slices: [string, number, string][] = [...head.map(([k, n], i) => [CATEGORIES[k]?.label || 'อื่น ๆ', n, `pd-s${i + 1}`] as [string, number, string]), ...(rest ? [['อื่น ๆ', rest, 'pd-sx'] as [string, number, string]] : [])];
  const tot = inPeriod.length, R2 = 42, C = 2 * Math.PI * R2;
  let acc = 0;
  const arcs = slices.map(([l, n, cls]) => { const len = n / tot * C, seg = `<circle r="${R2}" cx="60" cy="60" class="${cls}" fill="none" stroke-width="20" stroke-dasharray="${Math.max(0, len - (slices.length > 1 ? 2 : 0))} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 60 60)"><title>${esc(l)} · ${n} งาน (${Math.round(n / tot * 100)}%)</title></circle>`; acc += len; return seg; }).join('');
  const donut = tot ? `<div class="pd-donut"><svg viewBox="0 0 120 120" role="img" aria-label="สัดส่วนงานตามหมวด">${arcs}<text x="60" y="58" text-anchor="middle" class="pd-big">${tot}</text><text x="60" y="73" text-anchor="middle" class="pd-ax">งาน</text></svg>
    <ul class="pd-list">${slices.map(([l, n, cls]) => `<li><i class="${cls.replace('pd-s', 'pd-d')}"></i><span>${esc(l)}</span><b>${Math.round(n / tot * 100)}%</b><small>${n}</small></li>`).join('')}</ul></div>` : empty('ยังไม่มีงานในช่วงนี้', 'chart');
  return `<div class="pd">
    ${chartsOnly ? '' : `<div class="pd-cards">${card('c1', 'งานที่เสร็จ', done.length, doneFoot, 'check')}${card('c2', 'งานที่เปิดอยู่', open.length, overdue.length ? `เกินกำหนด ${overdue.length} งาน` : 'ไม่มีงานเกินกำหนด', 'list')}${card('c3', 'ความพึงพอใจลูกค้า', rate ? '★ ' + num(rate) : '–', rated ? `จาก ${rated} คะแนน` : 'ยังไม่มีคะแนน', 'star')}</div>`}
    <div class="pd-row">
      <section class="pd-panel"><div class="pd-ph"><h3>สถิติงานใหม่รายเดือน</h3><div class="pd-legend">${legend}</div></div>${chart}</section>
      <section class="pd-panel"><div class="pd-ph"><h3>สัดส่วนงานตามหมวด</h3></div>${donut}</section>
    </div></div>`;
}
function execHtml() {
  const u = currentUser, DAY_MS = 86400000, now = Date.now(), today = new Date().toLocaleDateString('sv');
  const rr = rptRange(), since = rr.from, inR = t => t >= since && t < rr.to;
  const all = rptTickets(u).filter(x => rpt.partner === 'all' || x.customer === rpt.partner);
  const open = all.filter(isOpen), overdue = open.filter(x => x.plan && x.plan.date < today);
  const done = all.filter(x => x.report && inR(x.report.at.getTime()));
  const days = done.map(x => (x.report.at - x.history[0].at) / DAY_MS);
  const avgDays = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
  const ma = all.filter(x => isMAJob(x) && inR(x.history[0].at.getTime()));
  const maDone = ma.length ? Math.round(ma.filter(x => !isOpen(x)).length / ma.length * 100) : null;
  const rate = avgRating(done);
  const attention = [
    ['ยังไม่มอบหมายช่าง', all.filter(x => x.status === 'new').length],
    ['เกินกำหนด', overdue.length],
    ['รอลูกค้าเซ็นรับ', all.filter(x => x.status === 'resolved').length],
    ['ใบรายงานยังไม่ได้ส่งอีเมล', mailGateOn ? all.filter(x => x.report && !x.report.mailedAt && mailRequired(x)).length : 0],
    ['ตาราง MA ยังไม่มีช่างประจำ', maSchedules.filter(x => x.active && !x.assignee).length],
    ['ตาราง MA ซ้ำกัน', maSchedules.filter(maDup).length],
  ];
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = now - i * 7 * DAY_MS, start = end - 7 * DAY_MS, inW = t => t > start && t <= end;
    return { label: new Date(end).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }), created: all.filter(x => inW(x.history[0].at.getTime())).length, closed: all.filter(x => x.report && inW(x.report.at.getTime())).length };
  }).reverse();
  const wmax = Math.max(1, ...weeks.flatMap(w => [w.created, w.closed]));
  const byCo = Object.values<any>(done.reduce((g: Record<string, any>, x) => { (g[x.customer] ||= { id: x.customer, n: 0 }).n++; return g; }, {})).sort((a, b) => b.n - a.n).slice(0, 5);
  const cmax = Math.max(1, ...byCo.map(c => c.n));
  // แท่งแนวนอนทุกการ์ดใช้ .xco เดียวกัน: ชื่อ · แท่ง · ตัวเลข
  const bl = (rows, empty) => rows.length ? rows.map(([l, n]) => `<div class="xco"><span>${esc(l)}</span><div class="xbar"><i style="width:${n / Math.max(1, ...rows.map(r => r[1])) * 100}%"></i></div><b>${n}</b></div>`).join('') : `<p class="hint">${empty}</p>`;
  const stat = ['new', 'assigned', 'in_progress', 'pending', 'resolved'].map(s => [STATUS_LABEL[s], all.filter(x => x.status === s).length]);
  const ages = ([['0–2 วัน', 0, 2], ['3–7 วัน', 3, 7], ['8–14 วัน', 8, 14], ['มากกว่า 14 วัน', 15, Infinity]] as [string, number, number][]).map(([l, a, b]) => [l, open.filter(x => { const d = Math.floor((now - x.history[0].at) / DAY_MS); return d >= a && d <= b; }).length]);
  const techs = Object.entries<number>(open.reduce((g: Record<string, number>, x) => { if (x.assignee) g[x.assignee] = (g[x.assignee] || 0) + 1; return g; }, {} as Record<string, number>)).sort((a, b) => b[1] - a[1]).map(([id, n]) => [nameOf(id), n]);
  const kpi = (v, l) => `<div class="xk"><b>${v}</b><span>${l}</span></div>`;
  return `<div class="xkpis">${kpi(open.length, 'งานเปิดอยู่')}${kpi(overdue.length, 'เกินกำหนด')}${kpi(done.length, 'เสร็จในช่วงนี้')}${kpi(avgDays == null ? '–' : num(avgDays) + ' วัน', 'เวลาเฉลี่ยถึงปิดงาน')}${kpi(rate ? '★ ' + num(rate) : '–', 'ความพึงพอใจ')}${kpi(maDone == null ? '–' : maDone + '%', 'งาน MA ปิดแล้ว')}</div>
  <div class="xcols">
    <div class="xcard ${attention.some(([, n]) => n) ? 'alert' : ''}"><h3>ต้องดูแล</h3>${attention.map(([l, n]) => `<div class="xrow ${n ? 'hot' : ''}"><span>${l}</span><b>${n}</b></div>`).join('')}</div>
    <div class="xcard"><h3>สถานะงานตอนนี้</h3>${bl(stat, 'ยังไม่มีงาน')}</div>
    <div class="xcard"><h3>อายุงานที่ยังไม่ปิด</h3>${bl(ages, 'ไม่มีงานค้าง')}</div>
    <div class="xcard"><h3>8 สัปดาห์ล่าสุด</h3><div class="xchart">${weeks.map(w => `<div class="xcol"><div class="xbars"><i class="c" style="height:${w.created / wmax * 100}%"></i><i class="d" style="height:${w.closed / wmax * 100}%"></i></div><small>${w.label}</small></div>`).join('')}</div><p class="xleg"><i class="c"></i>เปิดใหม่ <i class="d"></i>เสร็จแล้ว</p></div>
    <div class="xcard"><h3>ภาระช่าง (งานค้าง)</h3>${bl(techs, 'ไม่มีงานค้างที่มอบหมายแล้ว')}</div>
    <div class="xcard"><h3>งานเสร็จต่อบริษัท</h3>${byCo.map(c => `<div class="xco"><span>${esc(custName(c.id))}</span><div class="xbar"><i style="width:${c.n / cmax * 100}%"></i></div><b>${c.n}</b></div>`).join('') || '<p class="hint">ยังไม่มีงานเสร็จในช่วงนี้</p>'}</div>
  </div>`;
}
