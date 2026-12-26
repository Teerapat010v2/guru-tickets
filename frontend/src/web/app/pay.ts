/* ---------- ยอดเงิน / ประวัติงาน ตามช่วงวันที่ที่เลือก (หน้า "ฉัน") + รายงานตามช่วงวันที่ (รวมงานโปรเจกต์) ---------- */
const dayOf = (d: any) => new Date(d).toLocaleDateString('sv');
let payFrom = '', payTo = '';
const todayS = () => new Date().toLocaleDateString('sv');
const payDef = (): [string, string] => { const t = todayS(), [y, m] = t.split('-').map(Number); return [new Date(y, m - 2, 27).toLocaleDateString('sv'), t]; };   // ช่วงเริ่มต้น = วันที่ 27 ของเดือนที่แล้ว ถึงวันนี้ (เจ้าของสั่ง 26 ธ.ค. 2026)
/* รอบส่งรายงานล่าสุดที่ถึงกำหนดแล้ว: 27 เดือนก่อน – 26 (ถึงกำหนดทุกวันที่ 26) */
const payCycle = (): [string, string] => { const [y, m, d] = todayS().split('-').map(Number), k = d >= 26 ? m : m - 1; return [new Date(y, k - 2, 27), new Date(y, k - 1, 26)].map(x => x.toLocaleDateString('sv')) as [string, string]; };
/* แถบแดงในหน้า ฉัน ของช่าง: ค้างไว้จนกว่าจะเซ็นรายงานที่คลุมรอบนั้น */
function payDueBar(id: string) {
  if (!payRepsAt || !payRepsOk) return '';   // ยังไม่รู้ว่าเซ็นแล้วหรือยัง = ไม่เตือนผิด
  const [f, e] = payCycle(); if (payReps.some(r => r.user === id && r.from <= f && r.to >= e)) return '';
  return `<div class="pay-due" role="alert">${ic('bell', 22, 2)}<div><b>ถึงกำหนดส่งรายงานการทำงาน</b><span>ช่วง ${esc(rngLabel(f, e))}</span></div><button class="btn sm" onclick="openPayDue()">ดูและเซ็น</button></div>`;
}
function openPayDue() { [payFrom, payTo] = payCycle(); payCal = ''; payPick = 'start'; payTypes = { ...ALL_TYPES }; renderAll(); return openRangeReport(currentUser.id); }
const payBounds = (): [string, string] => { const [f, e] = payDef(); return [payFrom || f, payTo || e]; };
function payReset() { payFrom = payTo = payCal = ''; payPick = 'start'; }   // เข้าหน้า ฉัน ใหม่ = กลับไปช่วงเริ่มต้น
const payCalYm = () => payCal || [payBounds()[1], todayS()].sort()[0].slice(0, 7);   // เดือนที่ปฏิทินเปิดอยู่ = เดือนท้ายช่วง
const lastDayOf = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`; };
/* เลือกช่วงวันที่จากปฏิทินย่อ: แตะวันเริ่มต้น แล้วแตะวันสิ้นสุด (แตะวันเดียว = วันเดียว) · ประเภทงานที่นับ ติ๊กเลือกได้ */
let payTypes = { ma: true, pj: true, sv: true }, payCal = '', payPick: 'start' | 'end' = 'start', payCalOpen = (() => { try { return localStorage.getItem('payCalOpen') === '1'; } catch { return false; } })();
function payShowAll(id: string) {   // ขยายช่วงให้ครอบคลุมทุกงานพิเศษของช่างคนนี้
  const d = tickets.filter(t => t.report && t.jobKind === 'special' && workOf(t, id)).map(t => dayOf(t.report.at)).sort(), [f, e] = payBounds();
  if (d.length) { payFrom = [f, d[0]].sort()[0]; payTo = [e, d.at(-1)].sort().at(-1); payPick = 'start'; }
  renderAll();
}
function togglePayCal() { payCalOpen = !payCalOpen; try { localStorage.setItem('payCalOpen', payCalOpen ? '1' : '0'); } catch { /* ไม่จำก็ได้ */ } renderAll(); }
function payDay(d: string) {
  if (d > todayS()) return;
  const [f] = payBounds();
  if (payPick === 'end' && d >= f) { payTo = d; payPick = 'start'; }
  else { payFrom = d; payTo = d; payPick = 'end'; }
  ensureOtRange(true); renderAll();
}
function payMonthGo(n: number) { const [y, m] = payCalYm().split('-').map(Number), d = new Date(y, m - 1 + n, 1), ym = d.toLocaleDateString('sv').slice(0, 7); if (ym > todayS().slice(0, 7)) return; payCal = ym; renderAll(); }
function payWholeMonth() { const ym = payCalYm(), e = lastDayOf(ym); payFrom = ym + '-01'; payTo = e; payPick = 'start'; ensureOtRange(true); renderAll(); }
function payType(k: 'ma' | 'pj' | 'sv') { payTypes[k] = !payTypes[k]; if (!payTypes.ma && !payTypes.pj && !payTypes.sv) payTypes[k] = true; renderAll(); }
/* OT ตามช่วงวันที่: API ให้ทีละเดือน → ดึงทุกเดือนในช่วง (สูงสุด 24 เดือน) แล้วกรองตามวันที่ */
let otR: { key: string; items: any[]; busy: boolean } = { key: '', items: [], busy: false };
async function ensureOtRange(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  const [f, e] = payBounds(), key = `${f}|${e}`;   // OT ของทุกคนที่เห็นได้ในช่วงนี้ (หัวหน้า/แอดมินเปิดดูช่างคนไหนก็ใช้ชุดเดียวกัน)
  if ((!force && otR.key === key) || otR.busy) return;
  otR.busy = true; const items: any[] = [];
  try {
    for (let [y, m] = f.slice(0, 7).split('-').map(Number), n = 0; `${y}-${String(m).padStart(2, '0')}` <= e.slice(0, 7) && n < 24; n++, m++) {
      if (m > 12) { m = 1; y++; }
      const ym = `${y}-${String(m).padStart(2, '0')}`; if (ym > e.slice(0, 7)) break;
      try { const d = await api(`/overtime?ym=${ym}`); otRate = d.rate; items.push(...d.items); } catch { /* ยังไม่ได้รัน migration OT */ }
    }
  } finally { otR = { key, items, busy: false }; }
  renderAll(); if (sheetStack.length) renderSheet();
}
const otIn = (uid: string, f: string, e: string) => { const l = otR.items.filter(o => o.user === uid && o.status === 'approved' && o.date >= f && o.date <= e); return { n: l.length, amt: l.reduce((a, o) => a + o.amount, 0), list: l }; };
const otReady = (f: string, e: string) => otR.key === `${f}|${e}`;
const ALL_TYPES = { ma: true, pj: true, sv: true };
function techRange(id: string, f: string, e: string, types = payTypes) {
  const jobs = tickets.filter(t => t.report && (isMAJob(t) ? types.ma : types.sv) && dayOf(t.report.at) >= f && dayOf(t.report.at) <= e && workOf(t, id));
  const onsite = jobs.filter(t => t.mode !== 'remote');
  return { jobs, visits: onsite.length, fee: jobs.reduce((a, t) => a + (jobFee(t) || 0), 0), km: jobs.reduce((a, t) => a + (t.report.km || 0), 0) };
}
/* งานโปรเจกต์ที่ช่างทำในช่วงวันที่: ขั้นตอนที่ติ๊กเสร็จโดยช่างคนนี้ + รายงานประจำวันที่ช่างเขียน + วันที่ลงชื่อมาทำงาน (แยกตามโปรเจกต์) · days = วันที่ไปทำงาน (นับวันละครั้ง) */
function projWork(id: string, f: string, e: string) {
  return projects.filter(p => canSeeProject(currentUser, p)).map(p => {
    const steps = p.tasks.filter(x => x.done && x.doneAt && x.doneBy === id && dayOf(x.doneAt) >= f && dayOf(x.doneAt) <= e).map(x => ({ text: x.text, at: new Date(x.doneAt) })).sort((a, b) => +a.at - +b.at);
    const reps = (p.reports ?? []).filter(r => r.by === id && r.day >= f && r.day <= e).sort((a, b) => (a.day < b.day ? -1 : 1));
    const vis = (p.visits ?? []).filter(v => v.user === id && v.day >= f && v.day <= e);
    const days = [...new Set<string>([...steps.map(s => dayOf(s.at)), ...reps.map(r => r.day), ...vis.map(v => v.day)])].sort();
    return { p, steps, reps, vis, days };
  }).filter(x => x.days.length).sort((a, b) => b.days.length - a.days.length || b.steps.length - a.steps.length);
}
/* ค่าเดินทางโปรเจกต์: วันละ dayFee × จำนวนวันที่ช่างไปทำงานโปรเจกต์นั้นในช่วง */
const pjFee = (p, uid: string): number => p.techFees?.[uid] ?? p.dayFee ?? 0;   // เบี้ยเลี้ยง/วันของช่างคนนี้ในโปรเจกต์: ค่าเฉพาะคน ถ้าไม่ตั้งใช้ค่ากลาง
function projFee(id: string, f: string, e: string) {
  const rows = projWork(id, f, e).filter(x => pjFee(x.p, id) > 0).map(x => ({ p: x.p, days: x.days.length, fee: x.days.length * pjFee(x.p, id) }));
  return { rows, total: rows.reduce((a, r) => a + r.fee, 0) };
}
/* ยอดเงินของช่างในช่วงวันที่ แยก MA / โปรเจกต์ / งานบริการ / OT — หน้า "ฉัน" หน้าข้อมูลช่างของแอดมิน สรุปเบี้ยเลี้ยง และรายงาน PDF ใช้ตัวเดียวกัน ยอดจึงตรงกันทุกที่
   ot: null = ยังโหลด OT ของช่วงนี้ไม่เสร็จ · otOverride = ใช้ OT ที่โหลดไว้แล้ว (เช่น ของทั้งเดือนในหน้าสรุปเบี้ยเลี้ยง) */
function techPay(id: string, f: string, e: string, types = payTypes, otOverride: { n: number; amt: number; list?: any[] } | null = null) {
  const m = techRange(id, f, e, types), ma = m.jobs.filter(isMAJob), sv = m.jobs.filter(t => !isMAJob(t));
  const sum = (l: any[]) => l.reduce((a, t) => a + (jobFee(t) || 0), 0);
  const pw = types.pj ? projWork(id, f, e) : [], pj = types.pj ? projFee(id, f, e) : { rows: [], total: 0 };
  const ot = otOverride ? { list: [], ...otOverride } : otReady(f, e) ? otIn(id, f, e) : null;
  const kind = (k: string) => sv.filter(t => (t.jobKind || (t.line ? 'line' : 'svc')) === k), svk = [['svc', 'งานบริการ (แจ้งเหตุ)'], ['line', 'ทิกเก็ต (LINE)'], ['tech', 'งานช่าง'], ['special', 'งานพิเศษ']].map(([k, label]) => ({ k, label, jobs: kind(k), fee: sum(kind(k)) }));   // แยกชนิดงานในรายงาน (ยอดรวม sv เท่าเดิม)
  return { ...m, ma: { jobs: ma, fee: sum(ma) }, sv: { jobs: sv, fee: sum(sv) }, svk, pw, pj, pjDays: pw.reduce((a, x) => a + x.days.length, 0), ot, total: sum(ma) + sum(sv) + pj.total + (ot ? ot.amt : 0) };
}
const rngLabel = (f: string, e: string) => f === e ? fmtD(new Date(f + 'T00:00')) : `${fmtD(new Date(f + 'T00:00'))} – ${fmtD(new Date(e + 'T00:00'))}`;
/* แอดมิน: เอางานที่เสร็จแล้วออกจากประวัติ/ยอดเงินของช่างคนนี้ (งานยังอยู่ ช่างคนอื่นในงานไม่กระทบ) · on=false คืนกลับ */
function exclJob(tid: string, uid: string, on = true) {
  const t = tickets.find(x => x.id === tid); if (!t || currentUser.role !== 'admin') return;
  const go = async () => { if (!await call('/work-excl', { ticketId: tid, user: uid, on }, on ? 'cfErr' : '')) return; closeModal(); t.excl = on ? [...new Set([...(t.excl || []), uid])] : (t.excl || []).filter(x => x !== uid); toast(on ? `เอางานออกจากยอดของ ${nameOf(uid)} แล้ว` : 'คืนงานกลับแล้ว'); renderAll(); if (sheetStack.length) renderSheet(); };
  if (!on) return go();
  confirmDo(`เอางานนี้ออกจากประวัติ/ยอดเงินของ ${nameOf(uid)}?`, `${t.id} · ${t.subject} — งานยังอยู่ในระบบ ช่างคนอื่นในงานไม่กระทบ (คืนกลับได้ที่แท็บ "เสร็จแล้ว" ของช่าง)`, go, undefined, 'เอาออก');
}
const payJobRow = (t, id) => { const fee = jobFee(t) || 0, adm = currentUser.role === 'admin';
  const b = `<button class="paylist" onclick="openTicket('${t.id}')"><span><b>${esc(t.subject)}</b><small>${jobKindTag(t, currentUser)}${new Date(t.report.at).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })} · ${esc(t.customer ? custName(t.customer) : (branches.find(b => b.id === t.branch)?.name || '-'))}</small></span><span class="paynum">${fee ? num(fee) + ' ฿' : '–'}</span></button>`;
  return adm ? `<div class="pl-x">${b}<button type="button" class="pj-ib" onclick="exclJob('${t.id}','${id}')" title="เอาออกจากยอดของช่างคนนี้" aria-label="เอางาน ${t.id} ออกจากยอดของช่างคนนี้">${ic('x', 15, 2)}</button></div>` : b; };
/* รายการงานในการ์ดยอดเงิน: แยกหัวข้อ MA / โปรเจกต์ / งานบริการ / OT พร้อมยอดของแต่ละหัวข้อ */
function payGroups(id: string, m: ReturnType<typeof techPay>) {
  const g = (title: string, sub: string, amt: number, body: string) => body ? `<section class="pl-g"><header><b>${title}</b><span>${sub} · ฿${num(amt)}</span></header>${body}</section>` : '';
  const desc = (l: any[]) => l.slice().sort((a, b) => +new Date(b.report.at) - +new Date(a.report.at)).slice(0, 60);
  return [payTypes.ma ? g('งาน MA', `${m.ma.jobs.length} งาน`, m.ma.fee, desc(m.ma.jobs).map(t => payJobRow(t, id)).join('')) : '',
    payTypes.pj ? g('โปรเจกต์', `${m.pjDays} วัน`, m.pj.total, m.pw.map(x => `<button class="paylist" onclick="openProject('${x.p.id}')"><span><b>${esc(x.p.name)}</b><small>${x.days.length} วัน${pjFee(x.p, id) > 0 ? ` × ${num(pjFee(x.p, id))} บาท` : ' · ไม่มีค่าเดินทาง'}</small></span><span class="paynum">${pjFee(x.p, id) > 0 ? num(x.days.length * pjFee(x.p, id)) + ' ฿' : '–'}</span></button>`).join('')) : '',
    ...(payTypes.sv ? m.svk.map(x => g(x.label.replace(/ \(.*$/, ''), `${x.jobs.length} งาน`, x.fee, desc(x.jobs).map(t => payJobRow(t, id)).join(''))) : []),
    m.ot?.n ? g('OT', `${m.ot.n} ครั้ง`, m.ot.amt, (m.ot.list || []).map(o => `<div class="paylist"><span><b>${otDay(o.date)}${o.subject ? ' · ' + esc(o.subject) : ''}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}</span><span class="paynum">${num(o.amount)} ฿</span></div>`).join('')) : ''].join('');
}
function payRangeCard(id: string) {
  ensureOtRange(); ensurePayReps(); const [f, e] = payBounds(), m = techPay(id, f, e), tdy = todayS();
  const ym = payCalYm(), [y, mo] = ym.split('-').map(Number), first = new Date(y, mo - 1, 1).getDay(), days = new Date(y, mo, 0).getDate();
  // วันที่มีงาน (จุดใต้เลข): งานที่ออกใบรายงาน + งานโปรเจกต์ที่ช่างทำ/มาทำงาน
  const busy = new Set<string>(); tickets.filter(t => t.report && workOf(t, id)).forEach(t => busy.add(dayOf(t.report.at)));
  projects.filter(p => canSeeProject(currentUser, p)).forEach(p => { p.tasks.filter(x => x.done && x.doneBy === id && x.doneAt).forEach(x => busy.add(dayOf(x.doneAt))); (p.reports ?? []).filter(r => r.by === id).forEach(r => busy.add(r.day)); (p.visits ?? []).filter(v => v.user === id).forEach(v => busy.add(v.day)); });
  const cells = [...Array(first).fill('<i></i>'), ...Array.from({ length: days }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`, inR = d >= f && d <= e, edge = d === f || d === e;
    return `<button type="button" class="rc-d${inR ? ' in' : ''}${edge ? ' edge' : ''}${d === tdy ? ' today' : ''}${busy.has(d) ? ' hasw' : ''}" ${d > tdy ? 'disabled' : ''} onclick="payDay('${d}')" aria-label="${i + 1}">${i + 1}</button>`; })];
  const tb = (k: 'ma' | 'pj' | 'sv', l: string) => `<button type="button" class="pt-chk${payTypes[k] ? ' on' : ''}" role="checkbox" aria-checked="${payTypes[k]}" onclick="payType('${k}')"><i>${payTypes[k] ? ic('check', 13, 3) : ''}</i>${l}</button>`;
  const cell = (on: boolean, v: number, l: string) => `<div${on ? '' : ' class="off"'}><b>${num(v)}</b><span>${l}</span></div>`;
  const list = payGroups(id, m);
  // งานที่ออกใบรายงานแล้วแต่วันที่อยู่นอกช่วงที่เลือก (เช่น งานพิเศษที่ใส่วันย้อนหลัง/ล่วงหน้า) — บอกให้เห็น จะได้ไม่ตกหล่น
  const outR = tickets.filter(t => t.report && workOf(t, id) && (dayOf(t.report.at) < f || dayOf(t.report.at) > e)), outSp = outR.filter(t => t.jobKind === 'special');
  const outHint = outSp.length ? `<button type="button" class="btn link sm" style="display:block;margin:8px auto 0" onclick="payShowAll('${id}')">มีงานพิเศษนอกช่วงนี้อีก ${outSp.length} งาน (฿${num(outSp.reduce((a, t) => a + (jobFee(t) || 0), 0))}) — กดเพื่อดูทั้งหมด</button>` : '';
  return `<div class="card paycard prc">
    <div class="rc-top"><div class="rc-sum"><small>${payPick === 'end' ? 'แตะวันสิ้นสุดในปฏิทิน' : 'ช่วงที่เลือก'}</small><b>${esc(rngLabel(f, e))}</b></div>
      <button type="button" class="btn sm rc-tg" aria-expanded="${payCalOpen}" onclick="togglePayCal()">${ic('calendar', 15, 2)}${payCalOpen ? 'ย่อปฏิทิน' : 'เลือกวัน'}${ic('chev', 14, 2)}</button></div>
    <div class="rc"${payCalOpen ? '' : ' hidden'}><div class="rc-h"><button class="ibtn" onclick="payMonthGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><b>${new Date(y, mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><button class="ibtn" onclick="payMonthGo(1)" aria-label="เดือนถัดไป" ${ym >= tdy.slice(0, 7) ? 'disabled' : ''}>${ic('right', 18, 2)}</button></div>
      <div class="rc-g">${(lang === 'en' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']).map(w => `<span>${w}</span>`).join('')}${cells.join('')}</div>
      <div class="rc-f"><small>แตะวันเริ่มต้น แล้วแตะวันสิ้นสุด · จุด = วันที่มีงาน</small><button class="btn link sm" onclick="payWholeMonth()">ทั้งเดือน</button></div></div>
    <div class="pt-row"><small>นับงานประเภท</small>${tb('ma', 'MA')}${tb('pj', 'โปรเจกต์')}${tb('sv', 'บริการ/ช่าง/พิเศษ')}</div>
    <div class="paysum pay4">${cell(payTypes.ma, m.ma.fee, `MA · ${m.ma.jobs.length} งาน`)}${cell(payTypes.pj, m.pj.total, `โปรเจกต์ · ${m.pjDays} วัน`)}${cell(payTypes.sv, m.sv.fee, `ช่าง/บริการ · ${m.sv.jobs.length} งาน`)}${cell(true, m.ot ? m.ot.amt : 0, `OT${m.ot?.n ? ` · ${m.ot.n}` : ''}`)}</div>
    <div class="pay-tot"><span>รวมทั้งหมด</span><b>${m.ot ? '' : '… '}฿${num(m.total)}</b></div>
    ${list ? `<div class="paylist-box">${list}</div>` : '<p class="hint" style="margin:8px 0 0;text-align:center">ไม่มีงานในช่วงนี้</p>'}${outHint}
    <div class="row sq" style="margin-top:12px"><button class="btn" style="flex:1" onclick="openRangeReport('${id}')">${ic('doc', 16, 2)}ดูรายงาน</button><button class="btn" style="flex:1" onclick="downloadRangePdf('${id}')">${ic('download', 16, 2)}PDF</button></div>
    ${paySignBlock(id, f, e, m.total)}</div>`;
}
/* ประวัติการทำงานโปรเจกต์ (แยกจากงานแจ้งเหตุ/MA) ตามช่วงวันที่เดียวกัน */
/* งานช่างของช่างคนนี้ในช่วงวันที่ที่เลือก (หน้า ฉัน › โปรเจกต์ · เจ้าของสั่ง 1 ธ.ค. 2026): วันที่ = วันปิดงาน (ยังไม่เสร็จ = วันที่บันทึก) */
const techJobsOf = (id: string, f: string, e: string) => tickets.filter(t => isTj(t) && (t.assignee === id || t.techs?.includes(id)))
  .map(t => ({ t, d: t.report?.at ? new Date(t.report.at) : openedAt(t) })).filter(x => { const s = x.d.toLocaleDateString('sv'); return s >= f && s <= e; })
  .sort((a, b) => +b.d - +a.d);
function techJobsHtml(id: string, f: string, e: string) {
  const l = techJobsOf(id, f, e); if (!l.length) return '';
  const brName = (t) => branches.find(b => b.id === t.branch)?.name || '';
  return `<section class="ph-p tj-sec"><div class="ph-h tj-h"><b>${ic('gear', 15, 2)}งานช่าง</b><small>${l.length} งาน · ปิดแล้ว ${l.filter(x => !isOpen(x.t)).length} · ฿${num(l.reduce((a, x) => a + (jobFee(x.t) || 0), 0))}</small></div>
    <ul class="ph-l">${l.map(({ t, d }) => `<li class="tj-li" onclick="openTicket('${t.id}')" role="button" tabindex="0"><span class="ph-d">${d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}</span><span>${esc(t.subject)}<small class="hint"> · ${esc([brName(t), t.customer ? custName(t.customer) : ''].filter(Boolean).join(' · ') || '-')} · ${esc(STATUS_LABEL[t.status])}</small></span></li>`).join('')}</ul></section>`;
}
function projHistoryCard(id: string) {
  const [f, e] = payBounds(), w = payTypes.pj ? projWork(id, f, e) : [], nS = w.reduce((a, x) => a + x.steps.length, 0), nD = w.reduce((a, x) => a + x.days.length, 0);
  const hm = (d: Date) => d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) + ' ' + hm2(d);
  return `<h4 class="sec-h">ประวัติการทำงานโปรเจกต์ และงานช่าง</h4><div class="card paycard prc">
    <div class="paysum" style="grid-template-columns:repeat(3,1fr)"><div><b>${w.length}</b><span>โปรเจกต์</span></div><div><b>${nD}</b><span>วันที่ไปทำงาน</span></div><div><b>${nS}</b><span>ขั้นตอนที่ทำเสร็จ</span></div></div>
    ${techJobsHtml(id, f, e)}
    ${w.length ? w.map(x => `<section class="ph-p"><button class="ph-h" onclick="openProject('${x.p.id}')"><b>${esc(x.p.name)}</b><small>${x.p.customer ? esc(custName(x.p.customer)) + ' · ' : ''}ความคืบหน้า ${pct(x.p)}% · ${x.days.length} วัน${pjFee(x.p, id) > 0 ? ` × ${num(pjFee(x.p, id))} = ${num(x.days.length * pjFee(x.p, id))} ฿` : ''}</small>${ic('right', 15, 2)}</button>
      <ul class="ph-l">${x.steps.map(s => `<li><span class="ph-d">${hm(s.at)}</span><span>${ic('check', 13, 2)}${esc(s.text)}</span></li>`).join('')}${x.reps.map(r => `<li><span class="ph-d">${pjDayShort(r.day)}</span><span>${ic('doc', 13, 2)}รายงานประจำวัน · ${esc(drLines(r.done).slice(0, 2).join('; '))}</span></li>`).join('')}${x.vis.filter(v => !x.steps.some(s => dayOf(s.at) === v.day) && !x.reps.some(r => r.day === v.day)).map(v => `<li><span class="ph-d">${pjDayShort(v.day)}</span><span>${ic('pin', 13, 2)}มาทำงาน${v.note ? ' · ' + esc(v.note) : ''}</span></li>`).join('')}</ul></section>`).join('')
      : `<p class="hint" style="margin:8px 0 0;text-align:center">${payTypes.pj ? `ไม่มีงานโปรเจกต์ในช่วง ${esc(rngLabel(f, e))}` : 'ปิดการนับโปรเจกต์อยู่ (ติ๊ก "โปรเจกต์" ด้านบนเพื่อรวม)'}</p>`}
    <p class="hint" style="margin:8px 0 0">นับจากขั้นตอนที่ติ๊กเสร็จ รายงานประจำวัน และการลงชื่อมาทำงานในโปรเจกต์ · รวมอยู่ในรายงานที่พิมพ์ของช่วงเดียวกัน</p></div>`;
}
const thRange = (f: string, e: string) => { const d = (s: string) => new Date(s + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }); return f === e ? d(f) : `${d(f)} ถึง ${d(e)}`; };
function workReportHtml(id: string, f: string, e: string, title: string, en: string, _periodHtml = '') {
  const m = techPay(id, f, e), ot = m.ot, pw = m.pw, sumH = m.jobs.reduce((a, t) => a + (+t.report.hours || 0), 0), nRemote = m.jobs.length - m.visits;
  const d2 = d => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const feeOf = t => jobFee(t) || 0;
  const jobTable = (l: any[], empty: string) => `<table class="p-table mr-jobs"><colgroup><col style="width:13%"><col style="width:26%"><col><col style="width:8%"><col style="width:13%"></colgroup><thead><tr><th>วันที่</th><th>บริษัท</th><th>สิ่งที่ปฏิบัติ</th><th class="c">ชม.</th><th class="c">บาท</th></tr></thead><tbody>
      ${l.slice().sort((a, b) => +new Date(a.report.at) - +new Date(b.report.at)).map(t => `<tr><td class="nw">${esc(d2(t.report.at))}</td><td>${esc(custName(t.customer))}</td><td>${esc(t.subject)}${t.report.summary ? ` — ${esc(t.report.summary)}` : ''}</td><td class="c">${num(+t.report.hours || 0)}</td><td class="c">${feeOf(t) ? num(feeOf(t)) : '-'}</td></tr>`).join('') || `<tr><td colspan="5" class="c">${empty}</td></tr>`}
      ${l.length ? `<tr class="sub"><td colspan="4" class="r">รวม</td><td class="c"><b>${num(l.reduce((a, t) => a + feeOf(t), 0))}</b></td></tr>` : ''}</tbody></table>`;
  const rep = payRepFor(id, f, e), r = paySame(rep, m.total) ? rep : null, sg = r ? paySigs[r.id] : null;   // ยอดไม่ตรงกับที่เซ็น = ไม่ใส่ลายเซ็นและชื่อผู้อนุมัติ
  const sigBox = (src: string | undefined) => `<div class="p-sigbox">${src ? `<img src="${src}" alt="ลายเซ็น">` : ''}</div>`;
  let n = 0; const h = (s: string) => `<h2>${++n}. ${s}</h2>`;
  return `${paperHead(title, en, `<div class="p-no p-period"><b>ช่วงวันที่</b> <mark>${esc(thRange(f, e))}</mark></div>`)}
    <table class="p-grid"><tr><th>ชื่อพนักงาน</th><td>${esc(nameOf(id))}</td></tr><tr><th>ประเภทงานที่นับ</th><td>${[payTypes.ma && 'งาน MA', payTypes.pj && 'งานโปรเจกต์', payTypes.sv && 'งานบริการ · งานช่าง · งานพิเศษ'].filter(Boolean).join(' · ')}</td></tr></table>
    ${h('สรุปยอดเงินแยกประเภทงาน')}
    <table class="p-table wr-sum"><colgroup><col><col style="width:26%"><col style="width:24%"></colgroup><thead><tr><th>ประเภท</th><th class="c">จำนวน</th><th class="c">ยอดเงิน (บาท)</th></tr></thead><tbody>
      ${payTypes.ma ? `<tr><td>งาน MA</td><td class="c">${m.ma.jobs.length} งาน</td><td class="c">${num(m.ma.fee)}</td></tr>` : ''}
      ${payTypes.pj ? `<tr><td>งานโปรเจกต์</td><td class="c">${m.pjDays} วัน</td><td class="c">${num(m.pj.total)}</td></tr>` : ''}
      ${payTypes.sv ? m.svk.map(x => `<tr><td>${x.label}</td><td class="c">${x.jobs.length} งาน</td><td class="c">${num(x.fee)}</td></tr>`).join('') : ''}
      <tr><td>OT ที่อนุมัติ</td><td class="c">${ot ? `${ot.n} ครั้ง` : '-'}</td><td class="c">${ot ? num(ot.amt) : '-'}</td></tr>
      <tr class="tot"><td>รวมเป็นเงินทั้งสิ้น</td><td class="c"></td><td class="c"><mark>${num(m.total)}</mark></td></tr></tbody></table>
    <p class="p-note" style="margin-top:4px">งานทั้งหมด ${m.jobs.length} งาน (หน้างาน ${m.visits} · รีโมท ${nRemote}) · ชั่วโมงรวม ${num(sumH)} ชม.${pw.length ? ` · โปรเจกต์ที่ร่วมทำ ${pw.length} โปรเจกต์` : ''}</p>
    ${payTypes.ma ? h('งาน MA') + jobTable(m.ma.jobs, 'ไม่มีงาน MA ในช่วงนี้') : ''}
    ${payTypes.pj ? `${h('งานโปรเจกต์')}<table class="p-table mr-jobs"><colgroup><col style="width:30%"><col><col style="width:13%"></colgroup><thead><tr><th>โปรเจกต์</th><th>วันที่ไปทำงาน / สิ่งที่ปฏิบัติ</th><th class="c">บาท</th></tr></thead><tbody>
      ${pw.map(x => `<tr><td>${esc(x.p.name)}${x.p.customer ? `<br><small>${esc(custName(x.p.customer))}</small>` : ''}</td><td>${x.days.map(d => esc(d2(d + 'T12:00'))).join(', ')}${x.steps.length ? `<br><small>ขั้นตอนที่เสร็จ: ${x.steps.map(s => esc(s.text)).join(' · ')}</small>` : ''}</td><td class="c">${pjFee(x.p, id) > 0 ? `${x.days.length} × ${num(pjFee(x.p, id))}<br><b>${num(x.days.length * pjFee(x.p, id))}</b>` : '-'}</td></tr>`).join('') || '<tr><td colspan="3" class="c">ไม่มีงานโปรเจกต์ในช่วงนี้</td></tr>'}
      ${pw.length ? `<tr class="sub"><td colspan="2" class="r">รวม</td><td class="c"><b>${num(m.pj.total)}</b></td></tr>` : ''}</tbody></table>` : ''}
    ${payTypes.sv ? m.svk.map(x => h(x.label) + jobTable(x.jobs, `ไม่มี${x.label.replace(/ \(.*$/, '')}ในช่วงนี้`)).join('') : ''}
    ${ot?.n ? `${h('OT ที่อนุมัติ')}<table class="p-table mr-jobs"><colgroup><col style="width:16%"><col><col style="width:13%"></colgroup><thead><tr><th>วันที่</th><th>งาน / เหตุผล</th><th class="c">บาท</th></tr></thead><tbody>
      ${(ot.list || []).map(o => `<tr><td class="nw">${esc(d2(o.date + 'T12:00'))}</td><td>${esc([o.subject, o.note].filter(Boolean).join(' · ') || '-')}</td><td class="c">${num(o.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
    <p class="p-note">หมายเหตุ: นับเฉพาะงานที่ออกใบรายงานแล้ว (งาน MA ตามอัตรา On-site ของบริษัท เฉพาะที่ไปหน้างาน · งานช่าง/บริการตามยอดที่หัวหน้าทีมระบุ) · โปรเจกต์คิดวันละครั้งตามวันที่ไปทำงาน (ลงชื่อมาทำงาน ติ๊กขั้นตอน หรือเขียนรายงานประจำวัน)</p>
    ${rep && !r ? `<p class="p-note"><b>ยอดในเอกสารนี้ (${num(m.total)} บาท) ไม่ตรงกับยอดที่เซ็นไว้ (${num(rep.total)} บาท) จึงไม่แสดงลายเซ็น — ต้องเซ็นใหม่</b></p>` : ''}
    <div class="p-signs"><div class="p-sign">${sigBox(sg?.techSig)}<b>${esc(nameOf(id))}</b><small>ผู้จัดทำรายงาน (เจ้าหน้าที่เทคนิค)${r ? ` · ${esc(fmtD(new Date(r.techAt)))}` : ''}</small></div>
      <div class="p-sign">${sigBox(sg?.leadSig)}<b>${r?.leadId ? esc(nameOf(r.leadId)) : '&nbsp;'}</b><small>ผู้อนุมัติ (หัวหน้าทีม / ผู้ดูแลระบบ)${r?.leadAt ? ` · ${esc(fmtD(new Date(r.leadAt)))}` : ''}</small></div></div>
    <footer class="p-foot">ออกเอกสารโดย ${esc(issuedBy())} · เอกสารนี้สร้างโดยระบบ Guru IT Service Desk · ${esc(fmtS(new Date()))}</footer>`;
}
/* ---------- รายงานยอดเงินที่เซ็นแล้ว: ช่างเซ็น → หัวหน้าทีมเซ็นอนุมัติในแอป → ลายเซ็นอยู่ใน PDF · ส่งอีเมลถึง Support พร้อม PDF ---------- */
let payReps: any[] = [], payRepsAt = 0, payRepsOk = true, payRepsBusy = false;
const paySigs: Record<string, { techSig: string; leadSig: string | null }> = {};
async function ensurePayReps(force = false) {
  const u = currentUser; if (!u || !isStaff(u) || payRepsBusy || (!force && Date.now() - payRepsAt < 60000)) return;
  payRepsBusy = true;
  try { payReps = (await api('/pay-reports')).items; payRepsOk = true; } catch { payRepsOk = false; }
  finally { payRepsBusy = false; payRepsAt = Date.now(); }
  renderAll(); if (sheetStack.length) renderSheet();
}
/* ยอดที่เซ็นไว้ตรงกับยอดตอนนี้ไหม (server เก็บเป็นบาทเต็ม) */
const paySame = (r, total: number) => !!r && r.total === Math.round(total);
const payRepFor = (id: string, f: string, e: string) => payReps.find(r => r.user === id && r.from === f && r.to === e) || null;
async function loadPaySigs(r) { if (!r) return; try { const d = await api(`/pay-reports/${r.id}`); paySigs[r.id] = { techSig: d.techSig, leadSig: d.leadSig }; } catch { /* ไม่มีลายเซ็นก็ออกรายงานได้ */ } }
const canLeadSign = (id: string) => { const me = currentUser; return isManager(me) && me.id !== id && (me.role === 'admin' || (!!me.team && users[id]?.team === me.team)); };
function paySignBlock(id: string, f: string, e: string, total: number) {
  if (!payRepsOk) return '';
  const r = payRepFor(id, f, e), last = r ? null : payReps.filter(x => x.user === id && x.from <= e && x.to >= f).sort((a, b) => +new Date(b.techAt) - +new Date(a.techAt))[0], me = currentUser, mine = me.id === id && me.role === 'technician', changed = r && !paySame(r, total);
  const st = !r ? `<p class="ps-st">${ic('pen', 13, 2)}${mine ? 'ยังไม่ได้เซ็น — เซ็นแล้วส่งให้หัวหน้าทีมเซ็นอนุมัติ ลายเซ็นทั้งสองจะอยู่ใน PDF' : 'ช่างยังไม่ได้เซ็นรายงานช่วงนี้'}</p>`
    : `<p class="ps-st${r.leadId && !changed ? ' ok' : ''}">${ic(r.leadId ? 'check' : 'clock', 13, 2.2)}ช่างเซ็นแล้ว ${esc(fmtD(new Date(r.techAt)))} · ${r.leadId ? `${esc(shortOf(r.leadId))} เซ็นอนุมัติแล้ว` : 'รอหัวหน้าทีมเซ็น'}${r.mailedAt ? ' · ส่งอีเมลแล้ว' : ''}${changed ? `<br><b class="warn">ยอดเปลี่ยนหลังเซ็น (${num(r.total)} → ${num(total)} บาท) — เซ็นใหม่</b>` : ''}</p>`;
  const b = [mine && (!r || changed) ? `<button class="btn primary" style="flex:1" onclick="openPaySign('tech','${id}')">${ic('pen', 16, 2)}${r ? 'เซ็นใหม่' : 'เซ็นและส่งหัวหน้า'}</button>` : '',
    r && !r.leadId && !changed && canLeadSign(id) ? `<button class="btn primary" style="flex:1" onclick="openPaySign('lead','${id}')">${ic('pen', 16, 2)}เซ็นอนุมัติ</button>` : '',
    mine || isManager(me) ? `<button class="btn" style="flex:1" onclick="sendPayMail('${id}')">${ic('mail', 16, 2)}ส่งอีเมล Support</button>` : ''].filter(Boolean).join('');
  return `<div class="pay-sign">${st}${last ? `<button type="button" class="btn link sm" onclick="openPayReport('${last.id}')">เซ็นไว้แล้วช่วง ${esc(rngLabel(last.from, last.to))} — กดเพื่อดู</button>` : ''}${b ? `<div class="row sq">${b}</div>` : ''}</div>`;
}
/* หน้าต่างเซ็น: kind=tech ช่างเซ็นรายงานของตัวเอง · kind=lead หัวหน้าทีม/ผู้ดูแลเซ็นอนุมัติรายงานของช่าง id (ช่วงวันที่ = ที่เลือกอยู่) */
function openPaySign(kind: 'tech' | 'lead', id: string, after = '') {
  const [f, e] = payBounds(), m = techPay(id, f, e);
  openModal(`<div class="mh"><h3>${kind === 'tech' ? 'เซ็นรายงานยอดเงิน' : 'เซ็นอนุมัติรายงานยอดเงิน'}</h3>${xbtn()}</div>
    <div class="ps-box"><div><small>ชื่อ</small><b>${esc(nameOf(id))}</b></div><div><small>ช่วงวันที่</small><b class="hl">${esc(rngLabel(f, e))}</b></div>
      <div><small>MA · โปรเจกต์ · ช่าง/บริการ · OT</small><b>${num(m.ma.fee)} · ${num(m.pj.total)} · ${num(m.sv.fee)} · ${num(m.ot ? m.ot.amt : 0)}</b></div><div><small>ยอดรวม</small><b class="hl">฿${num(m.total)}</b></div></div>
    <button type="button" class="btn link sm" onclick="closeModal();openRangeReport('${id}')">${ic('doc', 14, 2)}ดูรายงานฉบับเต็มก่อนเซ็น</button>
    <div class="fl">เซ็นชื่อ <em>*</em>
      <div class="sigwrap" id="sigwrap"><canvas id="sigpad" aria-label="ช่องเซ็นชื่อ"></canvas><span class="sig-ph">ใช้นิ้วหรือเมาส์เซ็นในกรอบนี้</span>
        <button type="button" class="sig-clear" onclick="clearSig()">${ic('undo', 14, 2)}ล้าง</button></div></div>
    <p class="agree-txt">${kind === 'tech' ? 'ยืนยันว่ารายการงานและยอดเงินในรายงานนี้ถูกต้อง · ระบบแจ้งหัวหน้าทีมให้เซ็นอนุมัติในแอป' : 'อนุมัติรายงานยอดเงินนี้ · ลายเซ็นจะอยู่ใน PDF และแจ้งช่าง'}</p>
    <div class="err" id="psErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="psGo" onclick="submitPaySign('${kind}','${id}','${after}')">${ic('check', 16, 2.4)}${kind === 'tech' ? 'เซ็นและส่ง' : 'เซ็นอนุมัติ'}</button></div>`);
  initSigPad();
}
/* ลายเซ็นเป็น PNG ย่อเหลือกว้างไม่เกิน 520 px (ไฟล์เล็ก ใส่ PDF ได้คมพอ) */
function sigDataUrl() {
  const c = sig.c as HTMLCanvasElement, w = Math.min(520, c.width), o = document.createElement('canvas');
  o.width = w; o.height = Math.round(c.height * w / c.width); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
async function submitPaySign(kind: 'tech' | 'lead', id: string, after = '') {
  if (!sig?.ink) { $('psErr').textContent = 'กรุณาเซ็นชื่อในกรอบ'; return; }
  const [f, e] = payBounds(), m = techPay(id, f, e), s = sigDataUrl(), btn = $('psGo'); btn.disabled = true;
  if (kind === 'lead') { const r = payRepFor(id, f, e); if (!r) { btn.disabled = false; return; } if (!await call(`/pay-reports/${r.id}/sign`, { sig: s }, 'psErr')) { btn.disabled = false; return; } paySigs[r.id] = { ...(paySigs[r.id] || { techSig: '' }), leadSig: s }; }
  else { const d = await call('/pay-reports', { from: f, to: e, total: m.total, sig: s }, 'psErr'); if (!d) { btn.disabled = false; return; } paySigs[d.id] = { techSig: s, leadSig: null }; }
  closeModal(); toast(kind === 'tech' ? 'เซ็นแล้ว — แจ้งหัวหน้าทีมให้เซ็นอนุมัติแล้ว' : 'เซ็นอนุมัติแล้ว — แจ้งช่างแล้ว');
  await ensurePayReps(true);
  if (after === 'mail') sendPayMail(id);
}
/* เปิดรายงานยอดเงินที่เซ็นแล้ว (จากการแจ้งเตือน / รายการรอเซ็นของหัวหน้า) → เลือกช่วงวันที่ของรายงาน แล้วเปิดเอกสารพร้อมปุ่มเซ็นอนุมัติ */
async function openPayReport(rid: string) {
  await ensurePayReps(true); const r = payReps.find(x => x.id === String(rid)); if (!r) return toast('ไม่พบรายงานนี้ (อาจถูกลบแล้ว)');
  payFrom = r.from; payTo = r.to; payPick = 'start'; payTypes = { ...ALL_TYPES }; await ensureOtRange(true);
  await openRangeReport(r.user);
}
/* ส่งอีเมลรายงานถึง Support พร้อม PDF (Outlook ใส่ลายเซ็นอีเมลให้) · ช่วงวันที่และยอดรวมไฮไลต์ไว้ในเนื้อเมล */
async function sendPayMail(id: string) {
  const [f, e] = payBounds(); await ensureOtRange(true); await ensurePayReps(true);
  const r = payRepFor(id, f, e), m = techPay(id, f, e);
  if (currentUser.id === id && currentUser.role === 'technician' && !paySame(r, m.total)) return openPaySign('tech', id, 'mail');   // ช่างต้องเซ็นก่อน ลายเซ็นจะอยู่ใน PDF
  await loadPaySigs(r); toast('กำลังสร้าง PDF…', 4000);
  let buf: ArrayBuffer;
  try { buf = await htmlToPdf(`<div class="paper-doc">${workReportHtml(id, f, e, 'รายงานการปฏิบัติงาน', 'Work Report')}</div>`); } catch { return toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  const u = users[id], en = (s: string) => new Date(s + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), period = f === e ? en(f) : `${en(f)} – ${en(e)}`;
  const who = u?.engName || u?.name || nameOf(id), thb = (n: number) => `${num(n)} THB`;
  const body = ['Dear Support Team,', '', `Please find attached the work report of ${who} for the period below.`, '',
    `Name: ${who}`, `Period: ==${period}==`, `MA: ${m.ma.jobs.length} jobs · ${thb(m.ma.fee)}`, `Project: ${m.pjDays} days · ${thb(m.pj.total)}`, `Service: ${m.sv.jobs.length} jobs · ${thb(m.sv.fee)}`, `OT: ${m.ot ? `${m.ot.n} times · ${thb(m.ot.amt)}` : '-'}`, `Total: ==${thb(m.total)}==`,
    ...(paySame(r, m.total) ? ['', `Signed by ${who}${r.leadId ? ` · approved by ${users[r.leadId]?.engName || nameOf(r.leadId)}` : ' · awaiting team leader approval'}`] : []), '', 'Best regards,', who].join('\n');
  const draft = { to: 'support@guru-itsolution.com', cc: '', subject: `Work Report — ${who} (${period})`, body }, name = `Work-Report_${f}_${e}.pdf`;
  const mailed = () => { payLog('mail', id, [f, e]); if (r) api(`/pay-reports/${r.id}/mailed`, {}).then(() => ensurePayReps(true)).catch(() => {}); };
  if (isPhone()) { pjMailPending = { draft, buf, name, pid: '', day: '' }; mailed(); return pjPhoneReady(); }
  const emlName = `work-report-${Date.now().toString(36)}.eml`, blob = new Blob([await composeEml(draft, [{ name, buf }])], { type: 'message/rfc822' });
  if (deliverEml(blob, emlName, mailed, () => toast('เปิด Outlook อัตโนมัติไม่ได้ — ดับเบิลคลิกไฟล์ .eml ในรายการดาวน์โหลด', 9000))) return;
  mailed(); toast('ดาวน์โหลดร่างอีเมล (.eml) แล้ว — ดับเบิลคลิกเพื่อเปิดใน Outlook พร้อม PDF แนบ', 9000);
}
/* บันทึกว่าเปิดดู/ปริ้นรายงานยอดเงินเมื่อไร (เห็นเฉพาะผู้ดูแลในหน้าบันทึกตรวจสอบ) · พลาดก็ไม่ขวางการทำงาน */
const payLog = (kind: 'view' | 'print' | 'pdf' | 'mail', uid: string, [from, to] = payBounds()) => { api('/audit/pay', { kind, uid, from, to }).catch(() => {}); };
async function downloadRangePdf(id: string) {
  const [f, e] = payBounds(); toast('กำลังสร้าง PDF…', 4000); await ensureOtRange(true); await loadPaySigs(payRepFor(id, f, e));
  try { payLog('pdf', id); saveBlob(pdfBlob(await htmlToPdf(`<div class="paper-doc">${workReportHtml(id, f, e, 'รายงานการปฏิบัติงาน', 'Work Report', `<div class="p-no"><b>ช่วงวันที่:</b> ${esc(rngLabel(f, e))}</div>`)}</div>`)), `Work-Report_${f}_${e}.pdf`); toast('ดาวน์โหลด PDF แล้ว'); } catch { toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
async function openRangeReport(id: string) {
  const [f, e] = payBounds(); await ensureOtRange(true); await ensurePayReps(true);
  const r = payRepFor(id, f, e), total = techPay(id, f, e).total, mine = currentUser.id === id && currentUser.role === 'technician'; await loadPaySigs(r);
  const extra = mine && !paySame(r, total) ? `<button class="btn sm" onclick="closeDoc();openPaySign('tech','${id}')">${ic('pen', 15, 2)}เซ็น</button>` : r && !r.leadId && paySame(r, total) && canLeadSign(id) ? `<button class="btn sm" onclick="closeDoc();openPaySign('lead','${id}')">${ic('pen', 15, 2)}เซ็นอนุมัติ</button>` : '';
  openDoc(`รายงานการปฏิบัติงาน ${rngLabel(f, e)} · ${nameOf(id)}`, workReportHtml(id, f, e, 'รายงานการปฏิบัติงาน', 'Work Report'), extra);
  payLog('view', id);
  document.querySelector('[onclick="window.print()"]')?.addEventListener('click', () => payLog('print', id));
}
/* หน้า "ฉัน" ของผู้ดูแล › รายงานยอดเงิน: ใครออก (เซ็น) ใบรายงานของช่วงไหน ยอดเท่าไร ใครอนุมัติ ส่งอีเมลแล้วหรือยัง · แตะแถว = เปิดใบรายงาน */
let payBoardYm = '';
async function openPayBoard(ym = payBoardYm || todayS().slice(0, 7)) {
  payBoardYm = ym; await ensurePayReps(true);
  if (!payRepsOk) return toast('โหลดรายงานไม่สำเร็จ ลองใหม่อีกครั้ง');
  const th = (s) => new Date(s).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
  const list = payReps.filter(r => r.to.slice(0, 7) === ym).sort((a, b) => +new Date(b.techAt) - +new Date(a.techAt));
  openModal(`<div class="mh"><h3>รายงานยอดเงิน</h3>${xbtn()}</div>
    <label class="fl">เดือนที่สิ้นสุดรายงาน<input type="month" value="${ym}" max="${todayS().slice(0, 7)}" onchange="openPayBoard(this.value||undefined)"></label>
    <p class="hint">ออกแล้ว ${list.length} ใบ · รวม ฿${num(list.reduce((a, r) => a + r.total, 0))}</p>
    <div class="paylist-box">${list.map(r => `<button class="paylist" onclick="closeModal();openPayReport('${r.id}')"><span><b>${esc(nameOf(r.user))}</b>
      <small>ช่วง ${esc(rngLabel(r.from, r.to))}</small><small>ออกเมื่อ ${th(r.techAt)} · ${r.leadId ? `อนุมัติโดย ${esc(nameOf(r.leadId))}` : 'รออนุมัติ'} · ${r.mailedAt ? `ส่งอีเมล ${th(r.mailedAt)}` : 'ยังไม่ส่งอีเมล'}</small></span><span class="paynum">${num(r.total)} ฿</span></button>`).join('') || '<p class="hint" style="text-align:center">เดือนนี้ยังไม่มีใครออกใบรายงาน</p>'}</div>
    <div class="row end"><button class="btn" onclick="closeModal();printPayLog('${ym}')">${ic('print', 15, 2)}ใครกดดู/ปริ้นในเดือนนี้</button></div>`);
}
const skillTags = u => (u.skills || []).map(k => `<span class="tag">${ic(CATEGORIES[k]?.icon || 'help', 13, 2)}${CATEGORIES[k]?.label || k}</span>`).join('');
function renderTeam() {
  const all = techs();
  return pageHead('ทีมช่าง', `${all.length} คน · ${teams[currentUser.team] || teams.T1}`, canManageTeam(currentUser) ? ibtn('send', 'ส่งหาทุกคน', 'openMsgForm()') + ibtn('plus', 'เพิ่มช่าง', 'openTechForm()') : '')
  + (all.length ? `<div class="list">${all.map(x => { const s = techStats(x.id);
    return `<div class="tcard" onclick="openTech('${x.id}')" role="group" tabindex="0">
      <div class="tc-h">${avatarHtml(x, 44)}<div class="tc-t"><b>${esc(x.name)}</b><small>${s.open ? `${s.open} งานเปิด` : 'ว่าง'} · เสร็จ ${s.done} งาน${s.avg ? ` · ★ ${num(s.avg)}` : ''}</small></div></div>
      <div class="tc-f tc-f-wide">${skillTags(x) || '<span class="hint">ยังไม่ระบุความถนัด</span>'}</div>
      ${canManageTeam(currentUser) ? `<div class="row" onclick="event.stopPropagation()"><button class="btn sm" onclick="openMsgForm(['${x.id}'])">${ic('chat', 15, 2)}ส่งข้อความ</button>${x.email ? `<a class="btn sm" href="${teamsCall(x.email)}" target="_blank" rel="noopener">${ic('phone', 15, 2)}โทรผ่าน Teams</a>` : ''}</div>` : ''}</div>`; }).join('')}</div>` : empty('ยังไม่มีช่าง — กด + เพิ่มช่าง', 'team'));
}
// ลิงก์เปิดการโทรใน Microsoft Teams ไปหาช่างตามอีเมลที่ลงระบบ (msteams: เปิดแอปเดสก์ท็อปตรง ๆ)
const teamsCall = email => `msteams:/l/call/0/0?users=${encodeURIComponent(email)}`;
/* ส่งข้อความถึงช่าง: ids = รายคน · ไม่ส่ง = ทุกคน · ช่างเห็นเป็นแชท (แจ้งเตือนสีแดง) ตอบกลับไม่ได้ในนี้ */
let msgTo = 'all';
function openMsgForm(ids) {
  if (!canManageTeam(currentUser)) return;
  msgTo = ids || 'all';
  const label = ids ? esc(users[ids[0]]?.name || '') : `ช่างทุกคน (${techs().length} คน)`;
  openModal(`<div class="mh"><h3>ส่งข้อความ</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ถึง: ${label}</p>
    <label class="fl">ข้อความ <em>*</em><textarea id="msgText" rows="4" maxlength="500" placeholder="เช่น วันนี้ให้ไปชั้น 3 ก่อน 10 โมง"></textarea></label>
    <div class="err" id="msgErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="sendTeamMsg()">ส่งข้อความ</button></div>`);
}
async function sendTeamMsg() {
  const text = $('msgText').value.trim();
  if (!text) { $('msgErr').textContent = 'กรุณาพิมพ์ข้อความ'; return; }
  if (!await call('/team/message', { to: msgTo, text }, 'msgErr')) return;
  closeModal(); toast('ส่งข้อความแล้ว');
}
function openTech(id) { pushSheet({ t: 'tech', id }); }
/* หน้าข้อมูลช่าง/บริษัทลูกค้า: ส่วนต่าง ๆ เป็นแท็บ (จำแท็บตามรหัส) */
const subTab = {};
const paneTabs = (key, panes) => { const list = panes.filter(Boolean), cur = list.find(p => p.k === subTab[key]) || list[0];
  return `<div class="tbar tk-tabs">${textTabs(list.map(p => [p.k, p.l, p.n]), cur.k, 'setSubTab')}</div>${cur.body}`; };
function setSubTab(k) { const id = sheetStack.at(-1)?.id; if (id) subTab[id] = k; renderSheet(); }
function techDoneRow(x, uid = '') {
  const adm = !!uid && currentUser.role === 'admin' && !!x.report, out = !!uid && isExcl(x, uid);
  return `<div class="rrow${out ? ' excl' : ''}">
      <div class="rr-main" role="button" tabindex="0" onclick="openTicket('${x.id}')"><div class="rr-top"><span class="mono">${x.report ? x.report.no : x.id}</span><span>${x.report ? fmtD(x.report.at) : ''}</span></div>
        <b>${esc(x.subject)}</b><small>${esc(custName(x.customer))} · ${esc(siteLabel(x))}${x.report ? ' · ' + hrs(x.report.hours) : ''}</small>${x.report ? signBadge(x) : ''} ${x.rating ? starsHtml(x.rating.score, 12) : ''}</div>
      ${x.report ? `<button class="ibtn" onclick="openReport('${x.id}')" aria-label="ดูใบรายงาน ${x.report.no}" title="ดูใบรายงาน">${ic('doc', 20, 1.8)}</button>` : ''}
      ${adm ? (out ? `<button class="btn sm" onclick="exclJob('${x.id}','${uid}',false)" title="คืนงานนี้กลับเข้าประวัติ/ยอดเงินของช่าง">${ic('undo', 14, 2)}คืน</button>` : `<button class="ibtn" onclick="exclJob('${x.id}','${uid}')" aria-label="เอางาน ${x.id} ออกจากประวัติ/ยอดเงินของช่างคนนี้" title="เอาออกจากประวัติ/ยอดเงินของช่างคนนี้">${ic('trash', 18, 1.8)}</button>`) : ''}</div>`;
}
function techSheet(id) {
  const x = users[id];
  if (!x || x.role !== 'technician' || x.removed || !canManageTeam(currentUser)) return [id, empty('ไม่พบข้อมูล', 'search')];
  const s = techStats(id), open = tickets.filter(t => techsOf(t).includes(id) && isOpen(t)).sort(byPriority), done = tickets.filter(t => techsOf(t).includes(id) && !isOpen(t)).sort((p, q) => String(q.report?.at || q.updated || '').localeCompare(String(p.report?.at || p.updated || ''))), pj = projects.filter(p => p.owner === id);
  return [x.name, `<div class="card profile-card">${avatarHtml(x, 88)}<h3 class="tk-title">${esc(x.name)}</h3><p class="hint">${ROLE_LABEL[x.role]} · ${teams[x.team] || ''}</p>
      ${x.phone ? `<a class="btn sm" href="tel:${esc(x.phone)}">${ic('phone', 15, 2)}${esc(x.phone)}</a>` : ''}</div>
    <h4 class="sec-h">ยอดเงิน <small class="muted">(ตัวเลขเดียวกับหน้า "ฉัน" ของช่าง)</small></h4>${payRangeCard(id)}
    <div class="kpis in-sheet"><div class="kpi"><b>${s.open}</b><span>งานเปิด</span></div><div class="kpi"><b>${s.done}</b><span>งานเสร็จ</span></div>
      <div class="kpi"><b>${s.avg ? '★ ' + num(s.avg) : '–'}</b><span>คะแนน</span></div><div class="kpi"><b>${pj.length}</b><span>โปรเจกต์</span></div></div>
    ${paneTabs(id, [{ k: 'jobs', l: 'งานที่ทำ', n: open.length, body: open.length ? list(open) : empty('ไม่มีงานค้าง') }, { k: 'done', l: 'เสร็จแล้ว', n: done.length, body: done.length ? `<div class="card">${done.map(x => techDoneRow(x, id)).join('')}</div>` : empty('ยังไม่มีงานที่เสร็จ', 'doc') }, { k: 'line', l: 'ทิกเก็ต LINE', n: lineTickets().filter(t => techsOf(t).includes(id)).length, body: lineHistHtml(id) }, pj.length && { k: 'pj', l: 'โปรเจกต์', n: pj.length, body: `<div class="list">${pj.map(projCard).join('')}</div>` }, { k: 'skill', l: 'ความถนัด', n: null, body: `<div class="card"><div class="badges">${skillTags(x) || '<span class="hint">ยังไม่ระบุ</span>'}</div></div>` }])}
    <div class="row"><button class="btn" onclick="openTechForm('${id}')">${ic('pen', 16, 2)}แก้ไข</button><button class="btn ghost-red" onclick="removeTech('${id}')">${ic('trash', 16, 2)}ลบช่าง</button></div>`];
}
/* รหัสผ่าน: บัญชีใหม่ต้องตั้งรหัสเริ่มต้น (แจ้งเจ้าของบัญชีเอง) · แก้ไขแล้วเว้นว่าง = ใช้รหัสเดิม */
const pwField = (id, isNew) => `<label class="fl">${isNew ? 'รหัสผ่านเริ่มต้น <em>*</em>' : 'ตั้งรหัสผ่านใหม่'}<input id="${id}" type="password" autocomplete="new-password" maxlength="200" placeholder="${isNew ? 'อย่างน้อย 8 ตัว — แจ้งเจ้าของบัญชีเอง' : 'เว้นว่าง = ใช้รหัสเดิม'}"></label>`;
const pwErr = (v, isNew) => (isNew || v) && v.length < 8 ? 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว' : '';
// ข้อมูลบัญชีที่ส่งให้ server — ส่งครบทุกช่องเพราะ server บันทึกทั้งแถว
const userBody = x => ({ name: x.name, email: x.email, role: x.role, phone: x.phone || '', team: x.team || '', skills: x.skills || [], nick: x.nick || '',
  customerId: x.customer || '', siteId: x.siteId || '', approver: !!x.approver, removed: !!x.removed });
let techPhoto = null;
async function techPhotoPick(input) {
  const f = input.files[0]; input.value = '';
  if (!f) return;
  try { techPhoto = await compressPhoto(f); $('techPh').innerHTML = `<img src="${PHOTOS[techPhoto]}" alt="">`; } catch { toast('เปิดไฟล์รูปนี้ไม่ได้'); }
}
function openTechForm(id) {
  if (!canManageTeam(currentUser)) return;
  const x = id ? users[id] : null; techPhoto = null;
  openModal(`<div class="mh"><h3>${x ? 'แก้ไขข้อมูลช่าง' : 'เพิ่มช่าง'}</h3>${xbtn()}</div>
    <button type="button" class="join-photo" onclick="$('techFile').click()"><i id="techPh">${x?.photo && PHOTOS[x.photo] ? `<img src="${PHOTOS[x.photo]}" alt="">` : ic('camera', 28, 1.7)}</i>รูปโปรไฟล์</button>
    <input type="file" id="techFile" accept="image/*" hidden onchange="techPhotoPick(this)">
    <label class="fl">ชื่อ <em>*</em><input id="tName" maxlength="60" value="${esc(x?.name || '')}"></label>
    <label class="fl">ชื่อเล่น (เก็บไว้เฉย ๆ ระบบแสดงชื่อจริง)<input id="tNick" maxlength="20" value="${esc(x?.nick || '')}"></label>
    ${emailField('tEmail', x?.email)}
    <label class="fl">เบอร์โทร <em>*</em><input id="tPhone" type="tel" inputmode="tel" maxlength="15" value="${esc(x?.phone || '')}"></label>
    ${pwField('tPw', !x)}
    <div class="fl">ถนัดงาน<div class="catpick">${Object.entries(CATEGORIES).filter(([k]) => k !== 'other').map(([k, c]) =>
      `<label><input type="checkbox" name="skill" value="${k}" ${x?.skills?.includes(k) ? 'checked' : ''}><span>${ic(c.icon, 18)}${c.label}</span></label>`).join('')}</div></div>
    <div class="err" id="tErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveTech(${x ? `'${id}'` : ''})">บันทึก</button></div>`);
}
async function saveTech(id, reopen = false) {
  const u = currentUser; if (!canManageTeam(u)) return;
  const name = $('tName').value.trim(), email = normEmail($('tEmail').value), phone = $('tPhone').value.replace(/[\s-]/g, ''), pw = $('tPw').value;
  const skills = [...document.querySelectorAll<HTMLInputElement>('input[name=skill]:checked')].map(i => i.value);
  const dup = validEmail(email) && Object.values<any>(users).find(x => x.email === email && x.id !== id);   // รวมบัญชีที่ปิดไว้ (ยังถือครองอีเมลอยู่)
  if (dup) { $('tErr').innerHTML = emailTakenHtml(dup, `saveTech('${dup.id}',true)`); return; }
  const err = !name ? 'กรุณากรอกชื่อ' : emailErr(email, id) || (!validPhone(phone) ? 'เบอร์โทรไม่ถูกต้อง' : phoneTaken(phone, id) ? 'เบอร์นี้มีในระบบแล้ว' : pwErr(pw, !id));
  if (err) { $('tErr').textContent = err; return; }
  const x = id ? users[id] : { role: 'technician', team: u.team || 'T1' };
  const body = { ...userBody({ ...x, name, nick: $('tNick').value.trim(), email, phone, skills }), ...(reopen ? { removed: false } : {}), password: pw, photo: techPhoto ? PHOTOS[techPhoto] : undefined };
  const commit = async errId => {
    if (!await call(id ? `/users/${id}` : '/users', body, errId)) return;
    closeModal(); toast(id ? 'บันทึกแล้ว' : `เพิ่ม ${name} แล้ว — เข้าสู่ระบบด้วย ${email}`); renderAll();
  };
  if (id && pw) return confirmModal(`ยืนยันตั้งรหัสผ่านใหม่ให้ ${esc(name)}`, [`บัญชี: <b>${esc(email)}</b>`, ...['รหัสผ่านใหม่ใช้ได้ทันที', 'เครื่องที่เจ้าของบัญชีเข้าสู่ระบบไว้จะถูกออกจากระบบ', 'ระบบจะแจ้งเตือนเจ้าของบัญชีและบันทึกประวัติว่าใครเป็นคนตั้ง']], 'ยืนยันและบันทึก', commit);
  return commit('tErr');
}
/* ลบ = ปิดบัญชี (เก็บประวัติงานเดิมไว้) และต้องย้ายงาน/โปรเจกต์ที่ค้างก่อน ไม่ให้งานลูกค้าหลุด */
function removeTech(id) {
  const x = users[id]; if (!x || !canManageTeam(currentUser)) return;
  const busy = techLoad(id) + projects.filter(p => p.owner === id && pct(p) < 100).length;
  if (busy) return toast(`${x.name} มีงาน/โปรเจกต์ค้าง ${busy} รายการ — ย้ายให้คนอื่นก่อนจึงลบได้`);
  openModal(`<div class="mh"><h3>ลบ ${esc(x.name)}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ช่างคนนี้จะเข้าระบบไม่ได้อีก ประวัติงานเดิมยังอยู่ครบ</p>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmRemoveTech('${id}')">ลบช่าง</button></div>`);
}
async function confirmRemoveTech(id) {
  const x = users[id]; if (!x || !canManageTeam(currentUser) || techLoad(id)) return;
  if (!await call(`/users/${id}`, userBody({ ...x, removed: true }))) return;
  closeModal(); closeSheet(); toast(`ลบ ${x.name} แล้ว`); renderAll();
}

