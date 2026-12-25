/* เรื่องจากบอท LINE ที่รอยืนยันบริษัท (หัวหน้าทีม/ผู้ดูแล): เลือกบริษัทให้ แล้วระบบเปิดงานและจำ LINE คนนี้ไว้ให้ครั้งต่อไป · ชื่อบริษัทที่ลูกค้าพิมพ์เป็นแค่คำบอกเล่า ต้องให้ทีมยืนยันเอง */
let lineCases: any[] = [], lcAt = 0;
function lcLoad() {
  if (!currentUser || !(isManager(currentUser) || currentUser.role === 'technician') || !lineOk || Date.now() - lcAt < 20000) return;
  lcAt = Date.now();
  api('/line-cases').then(r => { const ch = r.length !== lineCases.length; lineCases = r; if (ch && !modalOpen()) renderAll(); }).catch(() => {});
}
const modalOpen = () => !!$('modal')?.classList.contains('open');
const lcCard = () => { lcLoad(); return lineCases.length ? `<button class="mcard" onclick="lineView='new';goTab('line')"><i>${ic('chat', 22, 1.8)}</i><div><b>เรื่องจาก LINE รอยืนยัน</b><small>${lineCases.length} เรื่อง · เลือกบริษัทเพื่อเปิดงาน</small></div>${ic('right', 18, 2)}</button>` : ''; };
const lcNorm = v => String(v || '').toLowerCase().replace(/\(มหาชน\)|บริษัท|ห้างหุ้นส่วนจำกัด|หจก\.?|จำกัด|บจก\.?|มูลนิธิ|public company|company limited|co\.?,? ?ltd\.?|limited|corporation|corp\.?|\bltd\.?|\bco\.?\b|\binc\.?/g, '').replace(/[\s.,()\-_'"/&]+/g, '');
const lcGuess = c => { if (c.customerId) return c.customerId; const all = Object.values<any>(customers); for (const q of [c.groupName, c.companyText]) { const t = lcNorm(q); if (t.length < 3) continue; const hit = all.filter(x => [x.name, x.engName].some(n => { const m = lcNorm(n); return m.length >= 3 && (m === t || (t.length >= 4 && m.length >= 4 && (m.includes(t) || t.includes(m)))); })); if (hit.length === 1) return hit[0].id; } return ''; };
const lcCardsHtml = () => { const opts = Object.values<any>(customers).sort((a, b) => String(a.name).localeCompare(String(b.name), 'th')); return `<div class="lc-grid">` + lineCases.map(c => { const g = lcGuess(c), when = c.createdAt || c.at || c.created_at; return `<div class="lc-c">
    <div class="lc-top"><span class="lc-av">${esc(String(c.displayName || '?').trim().slice(0, 1).toUpperCase())}</span><div class="lc-who"><b>${esc(c.displayName || 'ไม่ทราบชื่อ')}</b><small>${c.groupName ? 'กลุ่ม “' + esc(c.groupName) + '”' : c.companyText ? 'แจ้งว่าเป็น “' + esc(c.companyText) + '”' : 'ไม่ได้บอกบริษัท'}${when ? ' · ' + esc(fmtD(when)) : ''}</small></div>${c.photos ? `<span class="lc-ph">รูป ${c.photos}</span>` : ''}</div>
    <h4 class="lc-s">${esc(c.subject)}</h4>
    ${c.detail && c.detail !== c.subject ? `<p class="lc-d">${esc(c.detail)}</p>` : ''}
    ${c.aiNote ? `<p class="lc-ai"><b>เอไอสรุป</b> ${esc(c.aiNote)}</p>` : ''}
    <label class="lc-pick"><span>เลือกบริษัทลูกค้า${g ? ' <em>· เทียบจากชื่อกลุ่ม/ชื่อที่แจ้ง (ชื่อไทย-อังกฤษ)</em>' : ''}</span><select id="lc-${c.id}"><option value="">— เลือกบริษัท —</option>${opts.map(o => `<option value="${o.id}" ${o.id === g ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
    <div class="lc-act"><button class="btn ghost-red" onclick="lcAct('${c.id}','reject')">ไม่ใช่งาน</button><button class="btn primary" onclick="lcAct('${c.id}','confirm')">${ic('check', 16, 2.2)}เปิดงาน</button></div></div>`; }).join('') + `</div>`; };

/* ---------- แท็บ LINE (หัวหน้าทีม/ผู้ดูแล): งานที่บอท LINE ส่งเข้ามา — รอยืนยัน · งานค้าง · ประวัติและรายงานรายบริษัท (พิมพ์/ส่งอีเมลลูกค้า) · ไม่มีเรื่องเงิน (ส่วนใหญ่เป็นงานรีโมท) ---------- */
let lineView = 'all', lineFilter = 'new', lineCo = '', lineYm = '';
const lineTickets = () => tickets.filter(t => t.line);
/* หน้าทิกเก็ต แยกหมวดตามที่มาของงาน (เก็บประวัติทุกงานรวมที่เสร็จแล้ว · ไม่รวมงาน MA):
   งานจากไลน์ = มาจาก LINE · แจ้งเหตุ = ลูกค้าแจ้งเองในระบบ · งานบริการ = แอดมิน/หัวหน้าทีมสร้างสั่งงาน */
let tkCat = store.get('gitsd-tkcat', 'line');
// กติกาเดียวกับหน้าหลัก/หน้างาน (typeGroup) — เดิมเรียงต่างกัน: งาน LINE ที่เป็น MA / ร้องเรียนที่ทีมงานสร้าง ไปคนละหมวด ตัวเลขไม่ตรงกัน
const tkCatOf = t => { const g = typeGroup(t); return g === 'ma' ? '' : g; };
const TK_CATS = (): [string, string][] => [['incident', 'เหตุด่วน'], ...(lineOk ? [['line', 'งานจากไลน์'] as [string, string]] : [])];   // งานช่าง/บริการอยู่หน้า งาน ไม่แสดงในหน้า ทิกเก็ต
const curTkCat = () => (TK_CATS().some(([k]) => k === tkCat) ? tkCat : TK_CATS()[0][0]);
const tkTickets = () => { const k = curTkCat(); return tickets.filter(t => tkCatOf(t) === k); };
function setTkCat(k) { tkCat = k; store.set('gitsd-tkcat', k); lineSumCo = ''; lineFilter = 'new'; if (['sum', 'ai'].includes(lineView) || (k !== 'line' && ['new', 'ai', 'active'].includes(lineView))) lineView = 'all'; renderAll(); }
function setTkSumCat(k) { tkCat = k; store.set('gitsd-tkcat', k); lineSumCo = ''; renderAll(); }
/* หน้าสรุป: แท็บเลือกว่าจะสรุปหมวดไหน */
const tkSumCatTabs = () => `<div class="tbar tk-sumcat">${textTabs(TK_CATS().map(([k, l]) => [k, l, null]), curTkCat(), 'setTkSumCat')}</div>`;
/* งานจากไลน์: แท็บย่อย งาน / รอยืนยัน / เอไอ (เฉพาะหมวดไลน์ · ไม่อยู่ในหน้าสรุป) */
const tkLineTabs = () => !lineCases.length && lineView !== 'new' ? '' : `<div class="tbar lt-vbar">${textTabs([['all', 'งาน', null], ['new', 'รอยืนยัน', lineCases.length]], lineView === 'new' ? 'new' : 'all', 'setLineView')}</div>`;
const TK_CAT_IC = { incident: 'siren', line: 'ticket', service: 'tool' };
/* ชิปหมวดหน้าตาเดียวกับชิปประเภทงานหน้าหลัก/หน้างาน (typeChips) — ระบบย้ายชิปชุดแรกของหน้าขึ้นไปแถวหัวให้เอง */
const tkCatTabs = () => { const cur = curTkCat(); const on = k => (['sum', 'ai'].includes(k) ? lineView === k : !['sum', 'ai'].includes(lineView) && cur === k);
  const btn = (k, l, icon, n, fn) => `<button role="tab" aria-selected="${on(k)}" class="${on(k) ? 'on' : ''}" onclick="animSwap();${fn}">${ic(icon, 18, 1.9)}<span class="tc-l">${l}${n ? ` <b>${n}</b>` : ''}</span></button>`;
  return `<div class="tchips tk-cat" role="tablist" aria-label="ประเภทงาน">${TK_CATS().map(([k, l]) => btn(k, l, TK_CAT_IC[k], tickets.filter(t => tkCatOf(t) === k && isOpen(t)).length, `setTkCat('${k}')`)).join('')}${btn('sum', 'ประวัติการทำงาน', 'chart', 0, "setLineView('sum')")}${canLineAdmin(currentUser) ? `<button role="tab" aria-selected="${on('ai')}" class="tc-ic${on('ai') ? ' on' : ''}" onclick="animSwap();setLineView('ai')" title="ตั้งค่าเอไอ LINE" aria-label="ตั้งค่าเอไอ LINE">${ic('bot', 19, 1.9)}</button>` : ''}${isStaff(currentUser) ? `<button class="tc-pc" onclick="openLineHelper()">${ic('download', 18, 1.9)}<span class="tc-l">ติดตั้งตัวช่วย LINE</span></button>` : ''}</div>`; };   // เอไอ = ปุ่มไอคอนหุ่นยนต์ข้าง สรุป (แอดมิน)
/* ตัวช่วยอ่านแชท LINE OA: ใช้ได้เฉพาะ Edge บนคอม (ปุ่มซ่อนบนจอสัมผัส) */
function openLineHelper() {
  openModal(`<div class="mh"><h3>ติดตั้งตัวช่วย LINE OA</h3>${xbtn()}</div><ol class="helplist"><li>กด <b>ดาวน์โหลด</b> แล้วดับเบิลคลิกไฟล์ install.cmd (ถ้า Windows เตือน กด “ข้อมูลเพิ่มเติม” แล้ว “เรียกใช้ต่อไป”)</li><li>หน้าต่าง Edge สำหรับ LINE จะเปิดเอง เข้าสู่ระบบ guru-tickets.com และ LINE ครั้งแรกครั้งเดียว</li><li>ครั้งต่อไปเปิดจากไอคอน “LINE OA (Guru)” บนเดสก์ท็อป ตอบลูกค้าในหน้าต่างนี้เท่านั้น</li></ol><div class="row end"><a class="btn pri" href="/line-helper/install.cmd" download>ดาวน์โหลด</a></div>`);
}
const lineBadge = () => lineCases.length + lineTickets().filter(t => t.status === 'new').length;
const setLineView = k => { lineView = k; lineSumCo = ''; renderAll(); };
const setLineFilter = k => { lineFilter = k; renderAll(); };
/* แท็บ เสร็จแล้ว ของทิกเก็ต: เลือกช่วงตามวันที่ทำเสร็จ (ค่าเริ่มต้น เดือนนี้) แทนตัวเลือกวัน */
let tkPer = 'month';
const setTkPer = k => { tkPer = k; renderAll(); };
const tkPerOk = t => tkPer === 'all' || inPer(new Date(tkDoneT(t) || t.history[t.history.length - 1].at).toLocaleDateString('sv'), tkPer);
const tkDoneSort = (a, b) => (tkDoneT(b) || 0) - (tkDoneT(a) || 0);
const tkPerBar = () => `<span class="per-w">${jobPerText(tkPer) ? `<span class="per-d">${esc(jobPerText(tkPer))}</span>` : ''}<label class="perpick ${tkPer !== 'all' ? 'on' : ''}"><select aria-label="ช่วงเวลา" onchange="setTkPer(this.value)">${[['all', 'ทั้งหมด'], ['month', 'เดือนนี้'], ['week', 'สัปดาห์นี้'], ['day', 'วันนี้']].map(([k, l]) => `<option value="${k}" ${tkPer === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></span>`;
/* เลือกวันที่จะดู (หน้าทิกเก็ต · งานทั้งหมด): งานที่ลูกค้าแจ้ง / นัด / เสร็จ ในวันนั้น · ว่าง = ทุกวัน */
let lineDay = '';
/* งานของวันที่เลือก = แจ้ง/นัด/เสร็จวันนั้น · เลือก "วันนี้" รวมทุกงานที่ยังค้างอยู่ด้วย (แจ้งมาก่อนแต่ยังไม่เสร็จ = ยังเป็นงานของวันนี้ ห้ามหาย) */
const lineOnDay = t => [openedAt(t).toLocaleDateString('sv'), t.plan?.date, isNaN(tkDoneT(t)) ? '' : new Date(tkDoneT(t)).toLocaleDateString('sv')].includes(lineDay)
  || (isOpen(t) && lineDay >= new Date().toLocaleDateString('sv') && openedAt(t).toLocaleDateString('sv') <= lineDay);
function setLineDay(v) { lineDay = v || ''; renderAll(); }
function lineDayStep(n) { const b = lineDay ? new Date(lineDay + 'T00:00') : new Date(); b.setDate(b.getDate() + n); setLineDay(b.toLocaleDateString('sv')); }
const lineDayCtl = () => { const today = new Date().toLocaleDateString('sv');
  const lbl = !lineDay ? 'ทุกวัน' : lineDay === today ? 'วันนี้' : new Date(lineDay + 'T00:00').toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' });
  return `<span class="ldp${lineDay ? ' on' : ''}"><button type="button" class="ldp-s" onclick="lineDayStep(-1)" aria-label="วันก่อนหน้า" title="วันก่อนหน้า">${ic('back', 15, 2)}</button>
    <label class="ldp-d" title="เลือกวัน">${ic('calendar', 15, 2)}<span>${esc(lbl)}</span><input type="date" value="${lineDay}" aria-label="เลือกวัน" onchange="setLineDay(this.value)" onclick="try{this.showPicker()}catch{}"></label>
    <button type="button" class="ldp-s" onclick="lineDayStep(1)" aria-label="วันถัดไป" title="วันถัดไป">${ic('right', 15, 2)}</button>
    ${lineDay ? `<button type="button" class="ldp-x" onclick="setLineDay('')">ทุกวัน</button>` : `<button type="button" class="ldp-x" onclick="setLineDay('${today}')">วันนี้</button>`}</span>`; };
const lineJobs = (cid, ym) => tkTickets().filter(t => (!cid || t.customer === cid) && ymOf(t.history[0].at) === ym).sort((a, b) => +new Date(a.history[0].at) - +new Date(b.history[0].at));   // ทุกเรื่องที่แจ้งในเดือนนั้น (รวมที่ยังไม่เสร็จ) · cid ว่าง = ทุกบริษัท
/* แถบมุมมอง: ชิปแบบเดียวกับประเภทงานหน้าหลัก (แจ้งเหตุ / MA / ร้องเรียน) */
/* แผงข้าง "เดือนนี้": จำนวนเรื่อง เสร็จ/ค้าง และบริษัทที่แจ้งบ่อย — กดบริษัทดูงานของเดือน */
function lineSide(lt) {
  const ym = curYm(), mo = lt.filter(t => ymOf(t.history[0].at) === ym), done = mo.filter(t => !isOpen(t)).length;
  const by: Record<string, number> = {}; mo.forEach(t => { by[t.customer] = (by[t.customer] || 0) + 1; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<aside class="hm-side">${fold('l-month-r', `เดือนนี้ · ${esc(lineMonth(ym))}`, `<div class="card lsd">
    <div class="lsd-k"><div><b>${mo.length}</b><small>เรื่องที่แจ้ง</small></div><div><b>${done}</b><small>เสร็จแล้ว</small></div><div><b>${mo.length - done}</b><small>ยังค้าง</small></div></div>
    ${top.length ? `<div class="lsd-h">แจ้งบ่อยที่สุด</div>${top.map(([c, n]) => `<button class="trow" onclick="openLineSumCo('${c}','${ym}')"><div class="tr-m"><b>${esc(custName(c))}</b></div><span class="lsd-n">${n}</span>${ic('right', 16, 2)}</button>`).join('')}` : '<p class="hint" style="margin:6px 0 0">ยังไม่มีเรื่องเดือนนี้</p>'}
    <button class="btn sm block" onclick="setLineView('sum')">${ic('chart', 16, 2)}ดูสรุปรายเดือน</button></div>`, { start: 'closed' })}</aside>`;
}
function renderLine() {
  if (currentUser.role === 'technician') return renderLineTech();
  lcLoad();
  const lt = tkTickets(), act = lt.filter(isOpen), unas = act.filter(t => t.status === 'new').length;
  const cos: Record<string, any> = {}; lt.forEach(t => { const g = cos[t.customer] ||= { id: t.customer, n: 0, done: 0, last: 0 }; g.n++; if (t.report) { g.done++; g.last = Math.max(g.last, +new Date(t.report.at)); } });
  /* ดูง่าย: ตัวกรองเป็นปุ่มตัวเลขแถวเดียว · รายการเป็นแถว เรียงงานใหม่ที่ยังไม่มีคนรับขึ้นก่อน */
  const fNew = t => t.status === 'new', fDoing = t => isOpen(t) && t.status !== 'new', fDone = t => !isOpen(t);
  const F = { all: () => true, new: fNew, doing: fDoing, done: fDone }, fk = F[lineFilter] ? lineFilter : 'new';
  const ld = lineDay ? lt.filter(lineOnDay) : lt;
  const dn = lt.filter(t => fDone(t) && tkPerOk(t));
  const all = fk === 'done' ? dn.sort(tkDoneSort) : ld.filter(F[fk]).sort((a, b) => Number(fNew(b)) - Number(fNew(a)) || +new Date(b.history[0].at) - +new Date(a.history[0].at));
  /* หน้าตาเดียวกับหน้าหลัก: แท็บสถานะแบบตัวอักษร+ตัวเลข · รายการคอลัมน์เดียว · แผงสรุปเดือนนี้ด้านขวา */
  const seg = `<div class="tbar lt-bar">${textTabs([['new', 'ใหม่', ld.filter(fNew).length], ['doing', 'กำลังทำ', ld.filter(fDoing).length], ['done', 'เสร็จแล้ว', dn.length], ['all', 'ทั้งหมด', ld.length]], fk, 'setLineFilter')}${fk === 'done' ? tkPerBar() : lineDayCtl()}</div>`;
  const body = lineView === 'all' ? `<div class="hm-main">${seg}${all.length ? ltList(all.slice(0, 80)) + `${all.length > 80 ? '<p class="hint">แสดง 80 งานล่าสุด · ดูย้อนหลังที่ "สรุปรายเดือน"</p>' : ''}` : empty(fk === 'new' ? 'ไม่มีงานใหม่ที่รอคนรับ' : 'ไม่มีงานในหมวดนี้', 'check')}</div>${lineSide(lt)}`
    : lineView === 'new' ? (lineCases.length ? lcCardsHtml() : empty('ไม่มีเรื่องรอยืนยัน — เมื่อบอทส่งเรื่องจากลูกค้าใหม่ จะขึ้นที่นี่', 'check'))
    : lineView === 'active' ? (act.length ? list(act.slice().sort((a, b) => Number(b.status === 'new') - Number(a.status === 'new') || byPriority(a, b)), { quick: true }) : empty('ไม่มีงานค้างจาก LINE', 'check'))
    : lineView === 'sum' ? lineSumHtml()
    : lineView === 'ai' && canLineAdmin(currentUser) ? aiPanelHtml()
    : (Object.keys(cos).length ? `<div class="card">${Object.values(cos).sort((a: any, b: any) => b.last - a.last).map((g: any) => `<button class="trow" onclick="openLineCo('${g.id}')"><div class="tr-m"><b>${esc(custName(g.id))}</b><small>${g.n} งาน · เสร็จแล้ว ${g.done}${g.last ? ' · ล่าสุด ' + esc(fmtD(new Date(g.last))) : ''}</small></div>${ic('doc', 18, 2)}</button>`).join('')}</div>` : empty('ยังไม่มีงานจาก LINE', 'inbox'));
  const isLine = curTkCat() === 'line';
  return pageHead('ทิกเก็ต', 'ทุกเรื่องที่เข้ามา แยกตามที่มา · ใครแจ้ง จากบริษัทไหน แก้อย่างไร') + tkCatTabs()
    + (lineView === 'sum' ? tkSumCatTabs() : lineView === 'ai' ? '' : isLine ? tkLineTabs() : '')
    + (lineView === 'active' && unas ? `<p class="hint lc-hint">${unas} งานยังไม่มอบหมาย — เปิดงานแล้วกดมอบหมายช่าง</p>` : '') + body;
}
/* รายการทิกเก็ตแบ่งตามวันที่แจ้ง: ชื่อเรื่อง · ผู้แจ้ง (ชื่อ LINE) · บริษัท · สถานะ · เวลา */
const ltDayLabel = (key: string) => { const t = new Date(); t.setHours(0, 0, 0, 0); const d = new Date(key + 'T00:00'), diff = Math.round((+t - +d) / 864e5);
  return diff === 0 ? 'วันนี้' : diff === 1 ? 'เมื่อวาน' : d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== t.getFullYear() ? { year: '2-digit' } : {}) }); };
function ltList(rows) {
  const g = new Map<string, any[]>();
  rows = rows.slice().sort((a, b) => +openedAt(b) - +openedAt(a));   // แบ่งตามวัน: ใหม่สุดก่อน
  for (const t of rows) { const k = openedAt(t).toLocaleDateString('sv'); if (!g.has(k)) g.set(k, []); g.get(k).push(t); }
  return `<div class="ltg">${[...g].map(([k, ts]) => `<section class="ltl-g"><div class="ltl-d"><b>${ltDayLabel(k)}</b><span>${ts.length} เรื่อง</span></div><div class="ltl">${ts.map(ltRow).join('')}</div></section>`).join('')}</div>`;
}
/* การ์ดงานจากไลน์แบบกระชับ: หัว (ชื่อ + สถานะ + ปุ่มรับงาน ✓) + บรรทัดเดียว (บริษัท · ผู้แจ้ง · เวลา · ช่าง · เลขงาน) */
const ltRow = t => {
  const u = currentUser, co = t.customer === 'C-LINE-UNKNOWN' ? 'ยังไม่ระบุบริษัท' : t.customer ? custName(t.customer) : '-', from = t.line?.name;
  const claim = isOpen(t) && lineCanJoin(u, t) ? `<button type="button" class="jc-claim" onclick="event.stopPropagation();claimLine('${t.id}')" title="${lineUnclaimed(t) ? 'รับงาน' : 'ร่วมทำงาน'}" aria-label="${lineUnclaimed(t) ? 'รับงาน' : 'ร่วมทำงาน'} ${t.id}">${ic('check', 18, 2.6)}</button>` : '';
  return `<div class="jc jc-line s-${t.status}${isOpen(t) && !lineUnclaimed(t) ? ' lt-taken' : ''}${isUnread(t) ? ' tkun' : ''}${maCls(t)}" onclick="openTicket('${t.id}')" role="button" tabindex="0">
    <div class="jc-h">${rowIc(t)}<b data-notr>${esc(t.subject)}</b><span class="pill p-${t.status}">${esc(STATUS_LABEL[t.status])}</span>${claim}</div>
    <div class="jc-b jc-1"><span data-notr>${esc(co)}${from ? ' · ' + esc(from) : ''}</span><span>${fmtW(openedAt(t))}</span><span>${techsOf(t).length ? esc(nicksOf(t)) : '<em class="lr-un">ยังไม่มีคนรับ</em>'}</span><span class="mono">${t.id}</span></div></div>`;
};
const ltCard = t => { const l = t.line, who = l.name || 'ลูกค้า LINE', snip = l.solution ? String(l.solution).split('\n').filter(Boolean).slice(0, 2).join(' · ') : '';
  const claim = lineCanJoin(currentUser, t) ? `<button class="btn primary sm lt-claim" onclick="event.stopPropagation();claimLine('${t.id}')">${ic('check', 15, 2)}${lineUnclaimed(t) ? 'รับงานนี้' : 'ร่วมทำงาน'}</button>` : '';
  return `<div class="lt-c" role="button" tabindex="0" onclick="openTicket('${t.id}')"><div class="lt-av">${esc([...who.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•')}</div><div class="lt-m">
    <div class="lt-top"><b data-notr>${esc(t.subject)}</b><span class="lt-st-b s-${t.status}">${STATUS_LABEL[t.status]}</span></div>
    <div class="lt-s">${ic('user', 13, 2)}${esc(who)}<span>·</span>${canLineCust(currentUser, t) ? `<button type="button" class="lk-cust sm" onclick="event.stopPropagation();openLineCustomer('${t.id}')" title="แก้บริษัทลูกค้า">${ic('building', 13, 2)}${t.customer === 'C-LINE-UNKNOWN' ? '<em class="lk-warn">ยังไม่ระบุบริษัท</em>' : esc(custName(t.customer))}${ic('pen', 12, 2)}</button>` : `${ic('building', 13, 2)}${esc(custName(t.customer))}`}${l.group ? `<span>·</span>กลุ่ม ${esc(l.group)}` : ''}</div>
    ${snip ? `<div class="lt-sol">${ic('check', 13, 2.2)}<span data-notr>${esc(snip)}</span></div>` : l.msg ? `<div class="lt-msg" data-notr>${esc(String(l.msg).split('\n')[0].slice(0, 120))}</div>` : ''}
    <div class="lt-f"><span class="lt-tag ${l.byBot ? 'bot' : 'team'}">${ic(l.byBot ? 'check' : 'team', 14, 2)}${l.byBot ? 'บอทแก้ให้' : 'ทีมดูแล'}</span><span>${ic('clock', 13, 2)}${esc(fmt(new Date(t.history[0].at)))}</span><span class="mono">${t.id}</span>${t.assignee ? `<span>${ic('user', 12, 2)}${esc(nameOf(t.assignee))}</span>` : ''}${claim}</div></div></div>`; };
async function claimLine(id) {
  const join = !lineUnclaimed(tickets.find(x => x.id === id));
  try { await api(`/line-tickets/${id}/claim`, {}); toast(join ? `ร่วมทำงาน ${id} แล้ว` : `รับงาน ${id} แล้ว · กำลังทำ`); } catch (e) { toast(e.message); }
  await loadState().catch(() => {}); renderAll(); if (sheetStack.at(-1)?.id === id) renderSheet();
}
/* แผงควบคุมเอไอ */
let aiSet: any = null, aiErr = '', aiBusy = false;
const AI_MODES = [
  ['collect', 'เก็บข้อมูลอย่างเดียว', 'ดึงชื่อผู้แจ้ง บริษัท และข้อความเข้าเป็นทิกเก็ต ไม่ตอบลูกค้าเลย', 'inbox'],
  ['greet', 'ตอบแค่ทักทาย / รับเรื่อง', 'ตอบสั้น ๆ ว่า "รับเรื่องแล้ว กำลังดำเนินการให้" ไม่ให้คำแนะนำ', 'chat'],
  ['normal', 'ตอบปกติ', 'ตอบคำถามและแนะนำวิธีแก้เบื้องต้น · ลองแล้วไม่หายหรือเรื่องที่ทำเองไม่ได้ ส่งต่อช่าง (เรื่องที่ทำเองไม่ได้ถามเก็บข้อมูล 3 ข้อ)', 'user']];
async function aiLoad(force = false) {
  if (aiBusy || (aiSet && !force)) return; aiBusy = true;
  try { aiSet = await api('/line-bot/settings'); aiErr = ''; } catch (e) { aiErr = e.message; } finally { aiBusy = false; renderAll(); }
}
const aiKeepGreet = () => { const g = $('aiGreet') as any, d = $('aiDelay') as any; if (aiSet && g) aiSet.greetText = g.value; if (aiSet && d) aiSet.delay = d.value; };   // ไม่ให้ข้อความที่พิมพ์ค้างหายตอนสลับโหมด
const aiPick = k => { if (aiSet) { aiKeepAll(); aiSet._mode = k; renderAll(); } };
const aiToggle = () => { if (aiSet) { aiKeepAll(); aiSet._en = !(aiSet._en ?? aiSet.enabled); renderAll(); } };
async function aiSave() {
  const mode = aiSet._mode ?? aiSet.mode, enabled = aiSet._en ?? aiSet.enabled, greetText = ($('aiGreet') as any)?.value?.trim() ?? aiSet.greetText;
  try { aiSet = await api('/line-bot/settings', { mode, enabled, greetText, delay: ($('aiDelay') as any)?.value ?? aiSet.delay }); toast('บันทึกการตั้งค่าเอไอแล้ว'); aiLoad(true); } catch (e) { toast(e.message); }
}
/* ข้อความ + สติกเกอร์ตอนกดรับงาน/เสร็จงาน: แก้ในช่องแล้วกดบันทึก · สติกเกอร์เลือกด้วยรูปเล็ก (กดซ้ำ = ไม่ส่ง) */
/* ปุ่มในภาพเมนู: อ่านค่าจากช่องบนจอ (ยังไม่กดบันทึกก็ไม่หาย เมื่อหน้าวาดใหม่) */
const aiTopicsRead = () => Object.fromEntries(Object.entries(aiSet.topics || {}).map(([k, t]: [string, any]) => [k, { ...t, ask: ($('aiTa-' + k) as any)?.value.trim() ?? t.ask, priority: ($('aiTp-' + k) as any)?.value ?? t.priority, mode: ($('aiTm-' + k) as any)?.value ?? t.mode, show: ($('aiTs-' + k) as any)?.checked ?? t.show !== false }]));
const aiMsgsRead = () => { if (aiSet?.topics) aiSet.topics = aiTopicsRead(); return aiMsgsRead0(); };
const aiMsgsRead0 = () => ({ on: ($('aiMsgOn') as any)?.checked ?? aiSet.msgs.on, claim: { text: ($('aiClaim') as any)?.value.trim() ?? aiSet.msgs.claim.text, sticker: aiSet._st?.claim ?? aiSet.msgs.claim.sticker }, done: { text: ($('aiDone') as any)?.value.trim() ?? aiSet.msgs.done.text, sticker: aiSet._st?.done ?? aiSet.msgs.done.sticker } });
function aiSticker(k: 'claim' | 'done', id: string) { const m = aiMsgsRead(); aiSet.msgs = m; aiSet._st = { claim: m.claim.sticker, done: m.done.sticker }; aiSet._st[k] = aiSet._st[k] === id ? '' : id; aiSet.msgs[k].sticker = aiSet._st[k]; renderAll(); }
/* เปิด/ปิด Rich menu (แถบใต้ช่องพิมพ์ใน LINE) และภาพเมนู 4 ปุ่ม: สลับแล้วสั่งเซิร์ฟเวอร์ทันที (Rich menu ต้องเรียก LINE ใช้เวลาสองสามวินาที) */
let aiMenuBusy = false;
/* เมนูแต่ละอันเลือกได้อย่างเดียว: ปิด / เปิดตลอด (มีผลทันที ปิดตารางเวลาไปด้วย) / ตามเวลา (ตั้งค่าแล้วกดบันทึกทั้งหมด) */
async function aiMenuMode(k: 'rich' | 'imagemap' | 'holiday', m: 'off' | 'on' | 'time' | 'offhours') {
  if (aiMenuBusy || !aiSet?.menu) return; aiKeepAll();
  if (m === 'time') { delete aiSched()[k].off; aiSched()[k].on = true; renderAll(); return; }
  aiMenuBusy = true; const keep = aiMsgsRead(), ht = aiSet.menu.holidayText, days = aiSet.menu.days, sc: any = aiSchedRead(); sc[k].on = m === 'offhours'; if (m === 'offhours') sc[k].off = true; else delete sc[k].off; renderAll();
  try { aiSet.menu = { ...(await api('/line-bot/menu', m === 'offhours' ? { schedule: { [k]: sc[k] } } : { [k]: m === 'on', schedule: { [k]: sc[k] } })), holidayText: ht, days, schedule: sc }; aiSet.msgs = keep; toast(m === 'on' ? 'เปิดแล้ว' : m === 'offhours' ? 'ตั้งให้ขึ้นนอกเวลาทำการแล้ว' : 'ปิดแล้ว'); } catch (e) { toast(e.message, 8000); }
  aiMenuBusy = false; renderAll();
}
/* ปุ่มบันทึกปุ่มเดียวท้ายหน้า: เก็บค่าจากทุกช่องก่อน แล้วค่อยส่งทีละส่วน (aiSave โหลดหน้าใหม่ จึงต้องอ่านทุกอย่างให้ครบก่อน) */
/* เก็บค่าที่พิมพ์ค้างไว้ใน aiSet ก่อนวาดหน้าใหม่ (สวิตช์/โหมดวาดหน้าใหม่ทั้งหน้า) */
const aiKeepAll = () => { if (!aiSet) return; aiKeepGreet(); if (aiSet.menu) { aiSet.menu.holidayText = ($('aiHol') as any)?.value ?? aiSet.menu.holidayText; aiSet.menu.schedule = aiSchedRead(); aiSet.menu.days = aiDaysRead(); } if (aiSet.topics) aiSet.topics = aiTopicsRead(); aiSet.msgs = aiMsgsRead0(); aiSet._st = { claim: aiSet.msgs.claim.sticker, done: aiSet.msgs.done.sticker }; };
/* หน้าตั้งค่าเอไอแบบ LINE OA Manager: เมนูหัวข้อซ้าย เนื้อหาขวา · ทุกแผงอยู่ในหน้าตลอด ซ่อนด้วย hidden จึงไม่ต้องวาดใหม่ และค่าที่พิมพ์ค้างไม่หาย */
let aiOpen = '';
function aiOpenPanel(k: string) {
  aiOpen = k;
  document.querySelectorAll('.ai-p .ai-pn').forEach((el: any) => { el.hidden = el.dataset.pn !== k; });
  document.querySelectorAll('.ai-p .ai-nv').forEach((el: any) => { const on = el.dataset.panel === k; el.classList.toggle('on', on); if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });
}
/* ตั้งเวลาเปิด-ปิดแถบเมนู/ภาพเมนู: ค่าเก็บใน aiSet.menu.schedule.{rich,imagemap} · อ่านจากช่องบนจอตอนบันทึก (aiSchedRead) · server สั่งเปิด/ปิดใน LINE เองตามเวลาไทย */
const SCH_DAYS: [number, string][] = [[1, 'จ'], [2, 'อ'], [3, 'พ'], [4, 'พฤ'], [5, 'ศ'], [6, 'ส'], [0, 'อา']];
const SCH_MENUS: [string, string, string][] = [['rich', 'list', 'แถบเมนู'], ['imagemap', 'grip', 'ภาพเมนู 4 ปุ่ม'], ['holiday', 'siren', 'เมนูวันหยุด']];
const schDef = (k = '') => k === 'holiday' ? { on: false, days: [6, 0], from: '00:00', to: '00:00', start: '', end: '' } : { on: false, days: [1, 2, 3, 4, 5], from: '09:00', to: '18:00', start: '', end: '' };   // เมนูวันหยุด: เสาร์–อาทิตย์ทั้งวัน
const aiSched = (): any => aiSet.menu.schedule ??= { rich: schDef(), imagemap: schDef(), holiday: schDef('holiday') };
const aiSchedRead = () => Object.fromEntries(SCH_MENUS.map(([k]) => {
  const d = aiSet?.menu?.schedule?.[k] ?? schDef(k), v = (id: string, f: string) => ($(`aiS${id}-${k}`) as any)?.value ?? f;
  return [k, { on: d.on, days: $(`aiSd-${k}`) ? SCH_DAYS.filter(([n]) => ($(`aiSd-${k}-${n}`) as any)?.checked).map(([n]) => n) : d.days, from: v('f', d.from), to: v('t', d.to), start: schIso(v('a', schThai(d.start))), end: schIso(v('e', schThai(d.end))), ...(d.off ? { off: true } : {}) }];
}));
/* ช่องวันที่แสดง/พิมพ์เป็น วว/ดด/พ.ศ. · เวลาเป็นแบบ 24 ชม. (ช่องเวลา/วันที่ของเบราว์เซอร์ขึ้น AM/PM, mm/dd ตามภาษาเครื่อง) */
const schThai = (iso: string) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${+iso.slice(0, 4) + 543}` : '';
const schIso = (dmy: string) => dmyToIso(dmy);
const schTimes = (cur: string) => [...new Set([...Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`), cur])].sort().map(t => `<option value="${esc(t)}" ${t === cur ? 'selected' : ''}>${esc(t)} น.</option>`).join('');
/* วันหยุดพิเศษ: ระหว่างแก้ date เป็น ISO หรือข้อความที่พิมพ์ค้าง (ยังไม่ครบ) · ตอนบันทึกต้องเป็น ISO ทุกแถว */
const aiDaysRead = () => (aiSet?.menu?.days || []).map((d: any, i: number) => { const el = $('aiDd-' + i) as any; return el ? { date: schIso(el.value) || el.value, text: ($('aiDt-' + i) as any).value, urgent: ($('aiDu-' + i) as any).checked } : d; });
const aiDayAdd = () => { aiKeepAll(); (aiSet.menu.days ??= []).push({ date: '', text: 'วันนี้เป็นวันหยุดครับ ทีมจะติดต่อกลับในวันทำการถัดไป', urgent: false }); renderAll(); };
const aiDayDel = (i: number) => { aiKeepAll(); aiSet.menu.days.splice(i, 1); renderAll(); };
const aiDaysCard = (canEdit: boolean) => { const dis = canEdit ? '' : 'disabled';
  return `<div class="card ai-days"><div><b>วันหยุดพิเศษ</b><p class="hint">ถึงวันที่กำหนด ข้อความนี้จะขึ้นแทนเมนูปกติ เมื่อลูกค้ากดเมนูหรือแจ้งเรื่องใหม่</p></div>${(aiSet.menu.days || []).map((d: any, i: number) => `
    <div class="ai-day"><label class="fl">วันที่<input type="text" inputmode="numeric" maxlength="10" placeholder="วว/ดด/พ.ศ." id="aiDd-${i}" value="${esc(/^\d{4}-/.test(d.date) ? schThai(d.date) : d.date)}" oninput="maskDate(this)" ${dis}></label>
      <label class="fl">ข้อความที่ตอบ<textarea id="aiDt-${i}" rows="2" maxlength="300" ${dis}>${esc(d.text)}</textarea></label>
      <label class="cf-chk"><input type="checkbox" id="aiDu-${i}" ${d.urgent ? 'checked' : ''} ${dis}><span>เปิดปุ่ม “แจ้งเหตุด่วน” ให้กด</span></label>
      <button type="button" class="btn sm" onclick="aiDayDel(${i})" ${dis}>ลบวันนี้ออก</button></div>`).join('')}
    <button type="button" class="btn soft" onclick="aiDayAdd()" ${dis}>${ic('plus', 15, 2)}เพิ่มวันหยุด</button></div>`; };
const schPct = (hm: string) => { const [h, m] = hm.split(':').map(Number); return +((h * 60 + m) / 14.4).toFixed(1); };
const schGrad = (f: string, t: string) => { const a = schPct(f), b = schPct(t); return f === t ? 'var(--primary)' : a < b ? `linear-gradient(90deg,var(--line) ${a}%,var(--primary) ${a}% ${b}%,var(--line) ${b}%)` : `linear-gradient(90deg,var(--primary) ${b}%,var(--line) ${b}% ${a}%,var(--primary) ${a}%)`; };
const schDate = (iso: string) => iso ? `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}/${+iso.slice(0, 4) + 543}` : '';
const schSum = (s: any, dates = true) => { if (s.off) return 'เปิดเองนอกเวลา จ–ศ 9:00–18:00'; const ds = [...s.days].sort((a: number, b: number) => (a || 7) - (b || 7)).join(), days = ds === '1,2,3,4,5' ? 'จ–ศ' : ds.split(',').length === 7 ? 'ทุกวัน' : SCH_DAYS.filter(([n]) => s.days.includes(n)).map(x => x[1]).join(' '), r = dates && (s.start || s.end) ? ` · ${schDate(s.start) || '…'} ถึง ${schDate(s.end) || '…'}` : ''; return `${days} ${s.from === s.to ? 'ทั้งวัน' : `${s.from}–${s.to}`}${r}`; };
function aiSchBar(k: string) { const f = ($(`aiSf-${k}`) as any)?.value, t = ($(`aiSt-${k}`) as any)?.value, bar = $(`aiSb-${k}`); if (bar && f && t) bar.style.background = schGrad(f, t); }
/* เวลาที่ใช้บ่อย: แตะครั้งเดียวได้ทั้งวันและเวลา · [ชื่อ, วัน, เปิด, ปิด] (เปิด = ปิด คือทั้งวัน) */
const SCH_PRESETS: [string, number[], string, string][] = [['เวลาทำการ จ–ศ', [1, 2, 3, 4, 5], '09:00', '18:00'], ['นอกเวลา จ–ศ', [1, 2, 3, 4, 5], '18:00', '09:00'], ['เสาร์–อาทิตย์', [6, 0], '00:00', '00:00'], ['ทุกวัน ทั้งวัน', [1, 2, 3, 4, 5, 6, 0], '00:00', '00:00']];
const schIsPreset = (s: any, p: (typeof SCH_PRESETS)[number]) => [...s.days].sort().join() === [...p[1]].sort().join() && s.from === p[2] && s.to === p[3];
function aiSchPreset(k: string, i: number) { if (!aiSet?.menu) return; aiKeepAll(); const [, days, from, to] = SCH_PRESETS[i]; Object.assign(aiSched()[k], { days: [...days], from, to }); renderAll(); }
const aiSchCard = (k: string, canEdit: boolean, icon = 'clock', title = 'การแสดงผล') => { const s = aiSched()[k], dis = canEdit ? '' : 'disabled', cur = s.on ? (s.off ? 'offhours' : 'time') : aiSet.menu[k] ? 'on' : 'off';
  return `<div class="ai-sc${s.on ? ' on' : ''}"><div class="ai-sch"><i class="ai-ti">${ic(icon, 20, 1.9)}</i><div class="ai-tt"><b>${title}</b><small>${s.on ? esc(schSum(s)) : cur === 'on' ? 'เปิดตลอดเวลา' : 'ปิดอยู่'}</small></div></div>
    <div class="ai-seg${k === 'holiday' ? ' four' : ''}" role="group" aria-label="${title}">${([['off', 'ปิด'], ['on', 'เปิดตลอด'], ...(k === 'holiday' ? [['offhours', 'นอกเวลาทำการ']] : []), ['time', 'ตามเวลา']] as [any, string][]).map(([m, l]) => `<button type="button" class="btn ${cur === m ? 'primary' : 'soft'}" aria-pressed="${cur === m}" onclick="aiMenuMode('${k}', '${m}')" ${canEdit && !aiMenuBusy ? '' : 'disabled'}>${l}</button>`).join('')}</div>${s.on && !s.off ? `
    <div class="ai-pre" role="group" aria-label="เวลาที่ใช้บ่อย">${SCH_PRESETS.map((p, i) => `<button type="button" class="btn sm ${schIsPreset(s, p) ? 'primary' : 'soft'}" aria-pressed="${schIsPreset(s, p)}" onclick="aiSchPreset('${k}', ${i})" ${dis}>${p[0]}</button>`).join('')}</div>
    <div class="ai-ds" id="aiSd-${k}" role="group" aria-label="วันที่ใช้งาน">${SCH_DAYS.map(([n, l]) => `<label class="ai-dy"><input type="checkbox" id="aiSd-${k}-${n}" ${s.days.includes(n) ? 'checked' : ''} ${dis}><span>${l}</span></label>`).join('')}</div>
    <div class="ai-sr"><label>เปิดเมื่อ<select id="aiSf-${k}" ${dis} onchange="aiSchBar('${k}')">${schTimes(s.from)}</select></label><label>ปิดเมื่อ<select id="aiSt-${k}" ${dis} onchange="aiSchBar('${k}')">${schTimes(s.to)}</select></label></div>
    <div class="ai-h24" id="aiSb-${k}" style="background:${schGrad(s.from, s.to)}" aria-hidden="true"></div><div class="ai-tk" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
    <details class="ai-rg" ${s.start || s.end ? 'open' : ''}><summary>เฉพาะช่วงวันที่ (ไม่บังคับ)</summary><div class="ai-sr"><label>ตั้งแต่วันที่<input type="text" inputmode="numeric" maxlength="10" placeholder="วว/ดด/พ.ศ." id="aiSa-${k}" value="${schThai(s.start)}" oninput="maskDate(this)" ${dis}></label><label>ถึงวันที่<input type="text" inputmode="numeric" maxlength="10" placeholder="วว/ดด/พ.ศ." id="aiSe-${k}" value="${schThai(s.end)}" oninput="maskDate(this)" ${dis}></label></div></details>
    <p class="hint">กด “บันทึกทั้งหมด” เพื่อเริ่มใช้เวลานี้</p>` : ''}</div>`; };
const aiNavItem = (k: string, icon: string, title: string, desc: string, on: boolean | null) => `<button type="button" class="ai-nv${aiOpen === k ? ' on' : ''}" data-panel="${k}" onclick="aiOpenPanel('${k}')" ${aiOpen === k ? 'aria-current="page"' : ''}><i>${ic(icon, 20, 1.9)}</i><span class="ai-nt"><b>${title}</b><small>${esc(desc)}</small></span>${on === null ? '' : `<em class="ai-st${on ? ' on' : ''}">${on ? 'เปิด' : 'ปิด'}</em>`}</button>`;
const aiPaneHead = (icon: string, title: string, desc: string) => `<div class="ai-ph"><i class="ai-ti">${ic(icon, 22, 1.9)}</i><div class="ai-tt"><b>${title}</b><small>${esc(desc)}</small></div></div>`;
async function aiSaveAll() {
  if (SCH_MENUS.some(([k]) => ['a', 'e'].some(id => { const v = ($(`aiS${id}-${k}`) as any)?.value; return v && !schIso(v); }))) return toast('วันที่ไม่ถูกต้อง พิมพ์เป็น วว/ดด/ปปปป เช่น 25/12/2569', 8000);
  const days = aiSet.menu ? aiDaysRead() : [];
  if (days.some((d: any) => !/^\d{4}-/.test(d.date))) return toast('วันหยุดพิเศษ: ใส่วันที่ให้ครบ เป็น วว/ดด/พ.ศ. เช่น 31/12/2569', 8000);
  const body = { mode: aiSet._mode ?? aiSet.mode, enabled: aiSet._en ?? aiSet.enabled, greetText: ($('aiGreet') as any)?.value?.trim() ?? aiSet.greetText, delay: ($('aiDelay') as any)?.value ?? aiSet.delay };
  const topics = aiSet.topics ? aiTopicsRead() : null, msgs = aiMsgsRead();
  try {
    await api('/line-bot/settings', body);
    if (topics) await api('/line-bot/topics', { topics });
    if (aiSet.menu) await api('/line-bot/menu', { days, holidayText: ($('aiHol') as any)?.value ?? aiSet.menu.holidayText, schedule: aiSchedRead() });
    await api('/line-bot/messages', msgs);
    toast('บันทึกแล้ว'); aiSet = null; aiLoad(true);
  } catch (e) { toast(e.message, 8000); }
}
const TOPIC_ICON = { remote: 'globe', urgent: 'alert', general: 'chat', contact: 'user' };
const aiTopicCard = (k: string, t: any, canEdit: boolean) => `<div class="ai-tp ai-tr"><span class="ai-tn"><i>${ic(TOPIC_ICON[k] || 'chat', 18, 2)}</i><b>${esc(t.text)}</b><label class="ai-show"><input type="checkbox" id="aiTs-${k}" ${t.show !== false ? 'checked' : ''} ${canEdit ? '' : 'disabled'}> แสดงปุ่มนี้</label></span>
  <textarea id="aiTa-${k}" rows="2" maxlength="500" aria-label="ข้อความตอบกลับ (ถามข้อมูลต่อ)" ${canEdit ? '' : 'disabled'}>${esc(t.ask)}</textarea>
  <select id="aiTp-${k}" aria-label="ความเร่งด่วน" ${canEdit ? '' : 'disabled'}>${[['urgent', 'ด่วนมาก'], ['high', 'สูง'], ['medium', 'ปานกลาง'], ['low', 'ต่ำ']].map(([v, l]) => `<option value="${v}" ${t.priority === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <select id="aiTm-${k}" aria-label="ประเภทงาน" ${canEdit ? '' : 'disabled'}><option value="remote" ${t.mode === 'remote' ? 'selected' : ''}>รีโมท</option><option value="onsite" ${t.mode === 'onsite' ? 'selected' : ''}>ลงพื้นที่ (ออนไซต์)</option></select></div>`;
const aiStkUrl = (id: string) => /^u[a-z0-9]+$/.test(id) ? `/api/line-sticker/${id}.png` : `/line-stickers/${id}.png`;
/* อัปโหลดสติกเกอร์ของทีม: ย่อเป็น PNG ด้านยาวไม่เกิน 512px (คงพื้นหลังโปร่งใส) แล้วส่งขึ้นเซิร์ฟเวอร์ */
async function aiUploadSticker(input) {
  const f = input.files?.[0]; input.value = ''; if (!f) return;
  try {
    const bmp = await createImageBitmap(f); let out = '';
    for (const side of [512, 400, 300]) {
      const s = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); out = c.toDataURL('image/png'); if (out.length < 900_000) break;
    }
    const keep = aiMsgsRead(); const d = await api('/line-bot/stickers', { data: out }); aiSet.msgs = keep; aiSet.stickers = d.stickers; toast('อัปโหลดสติกเกอร์แล้ว'); renderAll();
  } catch (e) { toast(e.message || 'เปิดไฟล์รูปนี้ไม่ได้'); }
}
async function aiRemoveSticker(id: string) {
  if (!confirm('ลบสติกเกอร์นี้?')) return;
  try { const keep = aiMsgsRead(); const d = await api('/line-bot/stickers', { remove: id }); aiSet.msgs = keep; aiSet.stickers = d.stickers; renderAll(); } catch (e) { toast(e.message); }
}
const aiMsgRow = (k: 'claim' | 'done', label: string, canEdit: boolean) => `<div class="ai-msg"><b>${label}</b>
  <input id="${k === 'claim' ? 'aiClaim' : 'aiDone'}" maxlength="200" placeholder="ข้อความ" value="${esc(aiSet.msgs[k].text)}" ${canEdit ? '' : 'disabled'}>
  <span class="ai-stk" role="radiogroup" aria-label="สติกเกอร์">${(aiSet.stickers || []).map(id => `<button type="button" role="radio" aria-checked="${aiSet.msgs[k].sticker === id}" class="${aiSet.msgs[k].sticker === id ? 'on' : ''}" onclick="aiSticker('${k}','${id}')" ${canEdit ? '' : 'disabled'}><img src="${aiStkUrl(id)}" alt="สติกเกอร์"></button>`).join('')}</span></div>`;
/* มิเตอร์โควต้าข้อความ LINE เดือนนี้ (เซิร์ฟเวอร์ถาม LINE) · เหลือไม่ถึง 20% = ระบบหยุดส่งข้อความที่ไม่จำเป็นเอง เหลือไว้ให้เอไอ */
function aiQuotaHtml() {
  const q = aiSet?.quota; if (!q) return '';
  if (!q.limit) return `<small>โควต้า LINE: ใช้ไปแล้ว ${num(q.used)} ข้อความเดือนนี้ (ไม่จำกัด)</small>`;
  const left = Math.max(0, q.limit - q.used), low = left / q.limit < 0.2;
  return `<small ${low ? 'style="color:var(--danger,#c0392b);font-weight:600"' : ''}>โควต้า LINE เดือนนี้: ใช้แล้ว ${num(q.used)} / ${num(q.limit)} · เหลือ ${num(left)}${low ? ' — ใกล้หมด ระบบหยุดส่งข้อความที่ไม่จำเป็น เหลือไว้ให้เอไอ' : ''}</small>`;
}
/* ผลตรวจความพร้อมเอไอประจำวัน (เซิร์ฟเวอร์ตรวจเอง 8:30 ก่อนเริ่มงาน 9:00) */
function aiCheckHtml() {
  const c = aiSet?.check; if (!c) return '<small>ตรวจความพร้อมทุกวัน 8:30 น. ก่อนเริ่มงาน 9:00 น.</small>';
  return c.ok ? `<small>ตรวจความพร้อมแล้ว ผ่านทุกข้อ (${esc(fmt(new Date(c.at)))})</small>`
    : `<small style="color:var(--danger,#c0392b);font-weight:600">ตรวจความพร้อมไม่ผ่าน (${esc(fmt(new Date(c.at)))}): ${esc(c.fails.join(' · '))}${c.block ? ' — เอไอหยุดตอบไว้ก่อน' : ''}</small>`;
}
function aiPanelHtml() {
  if (!aiSet) { aiLoad(); return aiErr ? `<p class="hint">${esc(aiErr)}</p>` : '<p class="hint">กำลังโหลด…</p>'; }
  const mode = (aiSet._mode ?? aiSet.mode) === 'full' ? 'normal' : (aiSet._mode ?? aiSet.mode), en = aiSet._en ?? aiSet.enabled, canEdit = canLineAdmin(currentUser);
  const mainH = `
    <div class="ai-modes">${AI_MODES.map(([k, l, d, i]) => `<button class="ai-m ${mode === k ? 'on' : ''}" onclick="aiPick('${k}')" ${en && canEdit ? '' : 'disabled'}><i>${ic(i, 20, 2)}</i><div><b>${l}</b><small>${d}</small></div><span class="ai-r"></span></button>`).join('')}</div>
    ${mode === 'normal' && aiSet.delay != null ? `<div class="card ai-dl"><div><b>เวลารอก่อนเอไอตอบ</b><small>รอให้ลูกค้าเงียบครบเวลานี้ก่อน แล้วเอไออ่านทุกข้อความรวมกันและตอบครั้งเดียว · ถ้าลูกค้าพิมพ์เพิ่มระหว่างรอ จะเริ่มนับใหม่ · เอไอตอบหลังรอเกิน 40 วินาทีจะส่งแบบ push (นับโควต้าข้อความ LINE) · ถ้าช่างตอบลูกค้าแล้ว เอไอจะหยุดตอบ</small></div><label class="ai-dn"><input id="aiDelay" type="number" inputmode="numeric" min="5" max="300" step="5" value="${esc(String(aiSet.delay))}" ${canEdit ? '' : 'disabled'} aria-label="เวลารอก่อนเอไอตอบ (วินาที)"><span>วินาที</span></label></div>` : ''}
    ${mode === 'greet' ? `<label class="fl">ข้อความตอบรับ<textarea id="aiGreet" rows="2" maxlength="500" placeholder="รับเรื่องแล้วครับ กำลังดำเนินการให้ครับ">${esc(aiSet.greetText || '')}</textarea></label>` : ''}
  `, holH = aiSet.menu?.holidayText != null ? `<div class="card"><label class="fl">ข้อความที่ขึ้นพร้อมปุ่มแจ้งเหตุด่วน (วันหยุด ลูกค้าพิมพ์มาหรือกดเมนู)<textarea id="aiHol" rows="2" maxlength="300" ${canEdit ? '' : 'disabled'}>${esc(aiSet.menu.holidayText)}</textarea></label></div>` : '', tpH = aiSet.topics ? `<div class="card ai-tps"><div class="ai-trh"><span>ปุ่ม</span><span>ข้อความตอบกลับ (ถามข้อมูลต่อ)</span><span>ความเร่งด่วน</span><span>ประเภทงาน</span></div><div class="ai-tpg">${Object.entries(aiSet.topics).map(([k, t]) => aiTopicCard(k, t, canEdit)).join('')}</div>
      <p class="hint">ทิกเกตที่เปิดอยู่แล้วจะไม่ถูกเปลี่ยนความเร่งด่วน/ประเภทงาน</p></div>` : '', msgsH = `
    <div class="card ai-msgs"><label class="cf-chk" style="margin-top:0"><input type="checkbox" id="aiMsgOn" ${aiSet.msgs.on ? 'checked' : ''} ${canEdit ? '' : 'disabled'}><span>ส่งข้อความหาลูกค้าตอนช่างกดรับงาน / เสร็จงาน (ปิดไว้ = ไม่เสียโควต้า LINE · ส่งทุกครั้งนับโควต้า ~2 ข้อความ)</span></label>${aiMsgRow('claim', 'กดรับงาน', canEdit)}${aiMsgRow('done', 'กดเสร็จงาน', canEdit)}
      ${canEdit ? `<div class="ai-up"><label class="btn sm">${ic('plus', 15, 2)}อัปโหลดสติกเกอร์<input type="file" accept="image/png" hidden onchange="aiUploadSticker(this)"></label>${(aiSet.stickers || []).filter(id => /^u/.test(id)).map(id => `<span class="ai-ux"><img src="${aiStkUrl(id)}" alt="สติกเกอร์ของทีม"><button type="button" onclick="aiRemoveSticker('${id}')" aria-label="ลบสติกเกอร์">${ic('x', 12, 2.8)}</button></span>`).join('')}</div>` : ''}
      <p class="hint">ข้อความว่าง = ไม่ส่งข้อความ ส่งแต่สติกเกอร์ · กดสติกเกอร์ที่เลือกซ้ำ = ไม่ส่งสติกเกอร์ · อัปโหลดเป็น PNG</p></div>
  `;
  const sw = (k: string) => !!aiSet.menu?.[k], sch = (k: string) => aiSet.menu ? aiSched()[k] : null, navSub = (k: string, d: string) => sch(k)?.on ? 'ตามเวลา ' + schSum(sch(k), false) : d;
  aiOpen = aiOpen || 'monitor';
  const panes: [string, string][] = [
    ['monitor', aiPaneHead('shield', 'สถานะเอไอ', 'กฎ สกิล และคลังความรู้ที่เอไอใช้อยู่') + aiMonHtml()],
    ['mode', aiPaneHead('bot', 'โหมดการตอบลูกค้า', 'เอไอตอบลูกค้าใน LINE อย่างไร') + mainH + '<p class="hint">ทุกโหมด: เอไอยังดึงชื่อผู้แจ้ง บริษัท และข้อความเข้าเป็นทิกเก็ตเสมอ ให้แอดมินและช่างเห็น ใครว่างกดรับงานได้ · เอไอหยุดตอบเมื่อช่างรับงานหรือตอบลูกค้าแล้ว และไม่ปิดงานเอง</p>'],
    ['rich', aiPaneHead('list', 'แถบเมนู', 'แถบใต้ช่องพิมพ์ใน LINE ลูกค้าแตะแล้วขึ้นภาพ 4 ปุ่ม') + (aiSet.menu ? aiSchCard('rich', canEdit) : '')],
    ['imagemap', aiPaneHead('grip', 'ภาพเมนู 4 ปุ่ม', 'ลูกค้ากดเลือกเรื่องที่แจ้ง') + (aiSet.menu ? aiSchCard('imagemap', canEdit) : '') + tpH],
    ['holiday', aiPaneHead('siren', 'เมนูวันหยุด', 'ขึ้นเฉพาะปุ่มเหตุด่วน') + (aiSet.menu ? aiSchCard('holiday', canEdit) : '') + holH + (aiSet.menu ? aiDaysCard(canEdit) : '')],
    ['msgs', aiPaneHead('chat', 'ข้อความอัตโนมัติ', 'ตอนช่างกดรับงาน / เสร็จงาน') + msgsH]];
  return `<div class="ai-p">${canEdit ? '' : '<div class="ai-note" role="alert">ดูได้อย่างเดียว เปลี่ยนโหมดเอไอได้เฉพาะผู้ดูแลระบบ</div>'}
    <div class="ai-head card"><div class="ai-dot ${en && !aiSet.hold ? 'on' : ''}"></div><div class="ai-ht"><b>เอไอ LINE ${aiSet.hold ? 'ถูกพักไว้' : en ? 'กำลังทำงาน' : 'ปิดอยู่'}</b><small>${aiSet.lastAt ? `เรื่องล่าสุด ${esc(fmt(new Date(aiSet.lastAt)))} · 24 ชม. ล่าสุด ${aiSet.today} เรื่อง` : 'ยังไม่มีเรื่องเข้ามา'}</small>${aiCheckHtml()}${aiQuotaHtml()}</div>
      <button class="ai-sw ${en ? 'on' : ''}" onclick="aiToggle()" ${canEdit ? '' : 'disabled'} role="switch" aria-checked="${en}" aria-label="เปิด/ปิดเอไอ"><i></i></button></div>
    ${aiSet.hold ? `<div class="ai-note ai-hold" role="alert">${ic('info', 16, 2)}<div><b>ล็อกพักเอไอเปิดอยู่ เอไอจะไม่ตอบลูกค้า</b><br>เลือกโหมดและบันทึกได้ แต่จะมีผลเมื่อเจ้าของสั่งปลดล็อกบนเซิร์ฟเวอร์</div></div>` : ''}
    <div class="ai-wrap"><nav class="ai-nav" aria-label="หัวข้อตั้งค่า">${[
      aiNavItem('monitor', 'shield', 'สถานะเอไอ', 'กฎ สกิล คลังความรู้', null),
      aiNavItem('mode', 'bot', 'โหมดการตอบลูกค้า', AI_MODES.find(m => m[0] === mode)?.[1] ?? '', null),
      aiNavItem('rich', 'list', 'แถบเมนู', navSub('rich', 'แถบใต้ช่องพิมพ์ใน LINE'), sw('rich')),
      aiNavItem('imagemap', 'grip', 'ภาพเมนู 4 ปุ่ม', navSub('imagemap', 'ลูกค้ากดเลือกเรื่องที่แจ้ง'), sw('imagemap')),
      aiNavItem('holiday', 'siren', 'เมนูวันหยุด', navSub('holiday', 'ขึ้นเฉพาะปุ่มเหตุด่วน'), sw('holiday')),
      aiNavItem('msgs', 'chat', 'ข้อความอัตโนมัติ', 'ตอนช่างกดรับงาน / เสร็จงาน', null)].join('')}</nav>
      <div class="ai-ct">${panes.map(([k, body]) => `<section class="ai-pn card" data-pn="${k}" ${aiOpen === k ? '' : 'hidden'}>${body}</section>`).join('')}</div></div>
    <div class="ai-bar"><span class="hint">${aiSet.updatedAt ? `แก้ล่าสุด ${esc(fmt(new Date(aiSet.updatedAt)))}${aiSet.updatedBy ? ' โดย ' + esc(nameOf(aiSet.updatedBy)) : ''}` : ''}</span><button class="btn primary" onclick="aiSaveAll()" ${canEdit ? '' : 'disabled'}>${ic('check', 16, 2)}บันทึกทั้งหมด</button></div>
  </div>`;
}
let lineSumYm = '';
const lineSumGo = d => { const [y, m] = (lineSumYm || curYm()).split('-').map(Number), n = new Date(y, m - 1 + d, 1).toLocaleDateString('sv').slice(0, 7); lineSumYm = n > curYm() ? curYm() : n; renderAll(); };
/* ตารางสรุป: บริษัท × 6 เดือน (ถึงเดือนที่เลือก) จำนวนครั้งที่ใช้ทิกเก็ต · แถวรวมท้ายตาราง · ส่งออก CSV */
let lineSumMode = 'list', lineSumCo = '', lineSumCoYm = '';
const setLineSumMode = k => { lineSumMode = k; lineSumCo = ''; renderAll(); };
/* กดบริษัท = ดูงานของบริษัทนั้นในหน้าเดิม (มีปุ่มกลับ) แทนหน้าต่างที่เด้งจากล่างจอ */
function openLineSumCo(cid, ym = '') { lineSumCo = cid; lineSumCoYm = ym || lineSumYm || curYm(); lineView = 'sum'; if (tab !== 'line') goTab('line'); else renderAll(); scrollTo(0, 0); }
const closeLineSumCo = () => { lineSumCo = ''; renderAll(); };
/* ตัวเลขสรุปของชุดงาน: ทั้งหมด · เสร็จ · ค้าง · เวลาปิดเฉลี่ย · บอทแก้ให้ · ชั่วโมงงาน */
const durTxt = ms => ms < 36e5 ? `${Math.max(1, Math.round(ms / 6e4))} นาที` : ms < 864e5 ? `${(ms / 36e5).toFixed(1)} ชม.` : `${(ms / 864e5).toFixed(1)} วัน`;
const closeMs = t => tkDoneT(t) - new Date(t.history[0].at).getTime();
function kpiOf(js) {
  const done = js.filter(t => !isOpen(t)), ts = done.map(closeMs).filter(x => x >= 0);
  return { n: js.length, done: done.length, open: js.length - done.length, avg: ts.length ? ts.reduce((a, x) => a + x, 0) / ts.length : NaN,
    hours: js.reduce((a, t) => a + (+t.report?.hours || 0), 0), bot: js.filter(t => t.line?.byBot).length, pct: js.length ? Math.round(done.length / js.length * 100) : 0 };
}
function sumKpi(js) {
  const K = kpiOf(js), isL = lineOk && curTkCat() === 'line', k = (l, v, c = '') => `<div class="sk ${c}"><b>${v}</b><span>${l}</span></div>`;
  return `<div class="sum-kpi">${k('เรื่องทั้งหมด', K.n)}${k('เสร็จแล้ว', `${K.done}${K.n ? ` <small>${K.pct}%</small>` : ''}`)}${k('ยังค้าง', K.open, K.open ? 'warn' : '')}${k('ปิดงานเฉลี่ย', isNaN(K.avg) ? '–' : durTxt(K.avg))}${k(isL ? 'บอทแก้ให้' : 'ชั่วโมงงาน', isL ? K.bot : num(K.hours))}</div>`;
}
/* แถบสัดส่วนสถานะ (แถบเดียว + คำอธิบาย) */
const ST_ORDER = ['new', 'assigned', 'in_progress', 'pending', 'resolved', 'closed'];
function stBar(js) {
  if (!js.length) return '';
  const c = ST_ORDER.map(k => [k, js.filter(t => t.status === k).length]).filter(x => x[1]);
  return `<div class="sum-card"><h4>สถานะงาน</h4><div class="st-bar" role="img" aria-label="สัดส่วนสถานะ">${c.map(([k, n]) => `<i class="p-${k}" style="flex:${n}" title="${STATUS_LABEL[k]} ${n}"></i>`).join('')}</div>
    <div class="st-leg">${c.map(([k, n]) => `<span class="pill p-${k}">${STATUS_LABEL[k]} <b>${n}</b></span>`).join('')}</div></div>`;
}
function lineSumCoHtml() {
  const ym = lineSumCoYm || curYm(), js = lineJobs(lineSumCo, ym).reverse();
  const act = js.length ? `<span class="ls-act"><button class="btn sm" onclick="openLineCo('${lineSumCo}','${ym}')">${ic('print', 15, 2)}รายงาน</button></span>` : '';
  return `<div class="ls-coh"><button class="ibtn" onclick="closeLineSumCo()" aria-label="กลับไปสรุปรายเดือน" title="กลับ">${ic('back', 20, 2)}</button><div><b>${esc(custName(lineSumCo))}</b><small>${esc(lineMonth(ym))} · ${js.length} ครั้ง</small></div>${act}</div>`
    + sumKpi(js) + (js.length ? `<div class="card sum-two">${stBar(js)}</div>` : '') + (js.length ? list(js) : empty('เดือนนี้บริษัทนี้ไม่มีเรื่องเข้ามา', 'inbox'));
}
const lineYms = (end, n = 6) => { const [y, m] = end.split('-').map(Number); return Array.from({ length: n }, (_, i) => new Date(y, m - n + i, 1).toLocaleDateString('sv').slice(0, 7)); };
const lineMoShort = ym => { const [y, m] = ym.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(loc(), { month: 'short', year: '2-digit' }); };
/* ตาราง: เลือกช่วงเดือนเอง (ตั้งแต่–ถึง) หรือกดช่วงสำเร็จรูป · สูงสุด 24 เดือน */
const LG_MAX = 24;
let lgFrom = '', lgTo = '';
const lgRange = () => { const to = lgTo || curYm(), from = lgFrom || lineYms(to)[0]; return from <= to ? [from, to] : [to, from]; };
const ymDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const lgMonths = () => { const [from, to] = lgRange(); return lineYms(to, Math.min(LG_MAX, ymDiff(from, to) + 1)); };
function setLgPreset(k) {
  const now = curYm();
  if (k === 'year') { lgFrom = now.slice(0, 4) + '-01'; lgTo = now; }
  else if (k === 'lastyear') { const y = +now.slice(0, 4) - 1; lgFrom = `${y}-01`; lgTo = `${y}-12`; }
  else { const n = +k; lgTo = now; lgFrom = lineYms(now, n)[0]; }
  renderAll();
}
function setLgRange() {
  const ok = v => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
  const f = ($('lgFrom') as HTMLInputElement)?.value, t = ($('lgTo') as HTMLInputElement)?.value;
  if (ok(f)) lgFrom = f > curYm() ? curYm() : f;
  if (ok(t)) lgTo = t > curYm() ? curYm() : t;
  renderAll();
}
const lgPresetOn = k => { const [from, to] = lgRange(), now = curYm();
  return k === 'year' ? from === now.slice(0, 4) + '-01' && to === now : k === 'lastyear' ? from.endsWith('-01') && to.endsWith('-12') && from.slice(0, 4) === to.slice(0, 4) && +to.slice(0, 4) === +now.slice(0, 4) - 1 : to === now && ymDiff(from, to) + 1 === +k; };
function lineGrid() {
  const yms = lgMonths(), set = new Set(yms), M: Record<string, Record<string, number>> = {};
  tkTickets().forEach(t => { const k = ymOf(t.history[0].at); if (set.has(k)) { const r = M[t.customer] ||= {}; r[k] = (r[k] || 0) + 1; } });
  const sum = r => yms.reduce((a, k) => a + (r[k] || 0), 0);
  const rows = Object.entries(M).map(([c, r]) => ({ c, r, n: sum(r) })).sort((a, b) => b.n - a.n || custName(a.c).localeCompare(custName(b.c), 'th'));
  const col = Object.fromEntries(yms.map(k => [k, rows.reduce((a, x) => a + (x.r[k] || 0), 0)]));
  return { yms, rows, col, total: rows.reduce((a, x) => a + x.n, 0) };
}
function lineTableHtml() {
  const g = lineGrid(), [from, to] = lgRange(), now = curYm(), cut = ymDiff(from, to) + 1 > LG_MAX;
  const ctl = `<div class="lg-ctl">
    <div class="lg-pre" role="group" aria-label="ช่วงสำเร็จรูป">${[['3', '3 เดือน'], ['6', '6 เดือน'], ['12', '12 เดือน'], ['year', 'ปีนี้'], ['lastyear', 'ปีที่แล้ว']].map(([k, l]) => `<button class="${lgPresetOn(k) ? 'on' : ''}" onclick="setLgPreset('${k}')">${l}</button>`).join('')}</div>
    <div class="lg-rng"><label>ตั้งแต่<input type="month" id="lgFrom" value="${from}" max="${now}" onchange="setLgRange()" aria-label="ตั้งแต่เดือน"></label><span>–</span><label>ถึง<input type="month" id="lgTo" value="${to}" max="${now}" onchange="setLgRange()" aria-label="ถึงเดือน"></label></div></div>`
    + (cut ? `<p class="hint" style="margin:0 0 8px">แสดง ${LG_MAX} เดือนล่าสุดของช่วงที่เลือก</p>` : '');
  if (!g.rows.length) return ctl + empty('ช่วงนี้ยังไม่มีเรื่องเข้ามา', 'inbox');
  const cell = (n, c, k) => n ? `<td class="n"><button class="lnk" onclick="openLineSumCo('${c}','${k}')">${n}</button></td>` : '<td class="n z">–</td>';
  return ctl + `<div class="card lg-wrap"><table class="lg"><thead><tr><th class="co">บริษัท</th>${g.yms.map(k => `<th class="n${k === now ? ' cur' : ''}">${esc(lineMoShort(k))}</th>`).join('')}<th class="n t">รวม</th></tr></thead>
    <tbody>${g.rows.map(x => `<tr><td class="co">${esc(custName(x.c))}</td>${g.yms.map(k => cell(x.r[k] || 0, x.c, k)).join('')}<td class="n t">${x.n}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td class="co">รวมทุกบริษัท</td>${g.yms.map(k => `<td class="n">${g.col[k] || '–'}</td>`).join('')}<td class="n t">${g.total}</td></tr></tfoot></table></div>
    <div class="row lg-foot"><span class="hint" style="margin:0 auto 0 0">นับจากวันที่ลูกค้าแจ้งเข้ามา · กดตัวเลขเพื่อดูงานของบริษัทในเดือนนั้น</span><button class="btn sm" onclick="lineTableCsv()">${ic('download', 15, 2)}ส่งออก CSV</button></div>`;
}
function lineTableCsv() {
  const g = lineGrid();
  const csv = '﻿' + [['บริษัท', ...g.yms.map(lineMoShort), 'รวม'], ...g.rows.map(x => [custName(x.c), ...g.yms.map(k => x.r[k] || 0), x.n]), ['รวมทุกบริษัท', ...g.yms.map(k => g.col[k] || 0), g.total]].map(rw => rw.map(csvCell).join(',')).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${curTkCat()}-tickets-${g.yms[0]}_${g.yms.at(-1)}.csv`);
}
function lineSumHtml() {
  if (lineSumCo) return lineSumCoHtml();
  const ym = lineSumYm || curYm(), rows: Record<string, any> = {};
  /* แท็บมุมมอง + ตัวเลือกเดือนเล็ก ๆ อยู่แถวเดียวกัน (ตัวเลือกเดือนเฉพาะมุมมองรายบริษัท) */
  const nav = lineSumMode === 'table' ? '' : `<div class="ls-mnav"><button class="ibtn" onclick="lineSumGo(-1)" aria-label="เดือนก่อน">${ic('back', 16, 2)}</button><b>${esc(lineMonth(ym))}</b><button class="ibtn" onclick="lineSumGo(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 16, 2)}</button></div>`;
  const head = `<div class="tbar ls-head">${textTabs([['list', 'รายบริษัท', null], ['table', 'ตาราง', null]], lineSumMode, 'setLineSumMode')}${nav}<div class="ls-acts"><button class="btn sm primary" onclick="openTkPrint('${lineSumMode === 'table' ? '' : ym}')">${ic('print', 15, 2)}พิมพ์รายงาน</button><button class="btn sm" onclick="lineTableCsv()">${ic('download', 15, 2)}CSV</button></div></div>`;
  if (lineSumMode === 'table') return head + lineTableHtml();
  const mo = lineJobs('', ym);
  mo.forEach(t => { (rows[t.customer] ||= { id: t.customer, js: [] }).js.push(t); });
  const list: any[] = Object.values(rows).map((g: any) => ({ ...g, K: kpiOf(g.js) })).sort((a: any, b: any) => b.K.n - a.K.n);
  return `<div class="rp">${head}${lineRpKpi(mo, ym)}`
    + (lineCases.length ? `<div class="ls-warn">${ic('alert', 16, 2)}ยังมี ${lineCases.length} เรื่องรอยืนยันบริษัท — ยังไม่นับในสรุปนี้</div>` : '')
    + lineRpCharts(mo, ym) + lineRpOpen() + lineRpCos(list) + '</div>';
}
/* ตัวเลขหลักของเดือน พร้อมค่าเดือนก่อนไว้เทียบ · ความพึงพอใจแสดงเฉพาะเมื่อมีลูกค้าให้คะแนน */
function lineRpKpi(mo, ym) {
  const K = kpiOf(mo), prev = lineJobs('', lineYms(ym, 2)[0]), P = kpiOf(prev), avg = v => isNaN(v) ? '–' : durTxt(v), score = avgRating(mo);
  const k = (l, v, sub, c = '') => `<div class="rp-k ${c}"><span>${l}</span><b>${v}</b><small>${sub}</small></div>`;
  return `<div class="rp-kpi">${k('เรื่องที่แจ้ง', K.n, `เดือนก่อน ${P.n}`)}${k('ปิดงานแล้ว', `${K.pct}%`, `${K.done} จาก ${K.n} เรื่อง`, 'ok')}${k('ยังค้าง', K.open, `เดือนก่อน ${P.open}`, K.open ? 'warn' : '')}${k('เวลาปิดงานเฉลี่ย', avg(K.avg), `เดือนก่อน ${avg(P.avg)}`)}${mo.some(t => t.rating) ? k('ความพึงพอใจ', `${score.toFixed(1)}/5`, `${mo.filter(t => t.rating).length} รีวิว`) : ''}</div>`;
}
const rpBox = (title: string, body: string, sub = '') => `<section class="rp-box"><h4>${title}${sub ? `<small>${sub}</small>` : ''}</h4>${body}</section>`;
/* แท่งแนวนอน: นับเรื่องตามคีย์ เรียงมากไปน้อย */
function rpBars(js, keys: (t) => string[]) {
  const m: Record<string, number> = {};
  js.forEach(t => keys(t).forEach(k => { m[k] = (m[k] || 0) + 1; }));
  const e = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = e[0]?.[1] || 1;
  return `<div class="rp-bars">${e.map(([k, n]) => `<div><span>${esc(k)}</span><i><u style="width:${n / mx * 100}%"></u></i><b>${n}</b></div>`).join('')}</div>`;
}
function lineRpCharts(mo, ym) {
  const six = lineYms(ym).map(k => ({ k, K: kpiOf(lineJobs('', k)) })), mx = Math.max(1, ...six.map(x => x.K.n));
  const trend = rpBox('แนวโน้ม 6 เดือน', `<div class="rp-trend">${six.map(x => `<div class="${x.k === ym ? 'on' : ''}" title="${esc(lineMonth(x.k))}: แจ้ง ${x.K.n} · เสร็จ ${x.K.done}"><b>${x.K.n || ''}</b><p><i style="height:${x.K.n / mx * 100}%"><u style="height:${x.K.pct}%"></u></i></p><span>${esc(lineMoShort(x.k))}</span></div>`).join('')}</div>`, '<em></em>เสร็จ <em class="o"></em>ค้าง');
  if (!mo.length) return trend;
  return `<div class="rp-grid">${trend}${stBar(mo).replace('sum-card', 'rp-box')}${rpBox('ประเภทปัญหา', rpBars(mo, t => [CATEGORIES[catOf(t)].label]))}${rpBox('ผู้ดำเนินการ', rpBars(mo, t => techsOf(t).length ? techsOf(t).map(nickOf) : ['ยังไม่มีผู้รับ']))}</div>`;
}
/* งานค้างตอนนี้ทุกเดือน เก่าสุดขึ้นก่อน = สิ่งที่ต้องตามต่อ */
function lineRpOpen() {
  const op = tkTickets().filter(isOpen).sort((a, b) => +new Date(a.history[0].at) - +new Date(b.history[0].at));
  if (!op.length) return '';
  return rpBox(`งานที่ยังค้างตอนนี้ (${op.length})`, op.slice(0, 5).map(t => `<button class="ox-r" onclick="openTicket('${t.id}')"><i class="ox-d p-${t.status}" title="${esc(STATUS_LABEL[t.status])}"></i><span class="ox-s">${esc(t.subject)}</span><span class="ox-m">${esc(custName(t.customer))}</span><span class="ox-m">${esc(techsOf(t).map(nickOf).join(', ') || 'ยังไม่มีผู้รับ')}</span><time>${esc(ago(new Date(t.history[0].at)))}</time></button>`).join(''), op.length > 5 ? 'แสดง 5 เรื่องที่เก่าที่สุด' : 'เรียงจากเก่าสุด');
}
function lineRpCos(list: any[]) {
  if (!list.length) return empty('เดือนนี้ยังไม่มีเรื่องเข้ามา', 'inbox');
  const all = sumOpen.size < list.length;
  const row = (g: any) => { const on = sumOpen.has(g.id), K = g.K;
    return `<button class="rp-co${on ? ' on' : ''}" onclick="sumTog('${g.id}')" aria-expanded="${on}"><span>${ic('right', 14, 2.4)}${esc(custName(g.id))}</span><b>${K.n}</b><b>${K.done}</b><b class="${K.open ? 'warn' : ''}">${K.open}</b><b>${isNaN(K.avg) ? '–' : durTxt(K.avg)}</b></button>`
      + (on ? `<div class="rp-sub">${g.js.slice().reverse().map(t => `<button class="ox-r" onclick="openTicket('${t.id}')"><i class="ox-d p-${t.status}" title="${esc(STATUS_LABEL[t.status])}"></i><span class="ox-s">${esc(t.subject)}</span><span class="ox-m">${esc(techsOf(t).map(nickOf).join(', ') || '–')}</span><span class="ox-m">${isOpen(t) || isNaN(closeMs(t)) ? esc(STATUS_LABEL[t.status]) : durTxt(closeMs(t))}</span><time>${esc(fmtD(t.history[0].at))}</time></button>`).join('')}</div>` : ''); };
  return rpBox('แยกตามบริษัท', `<div class="rp-co h"><span>บริษัท</span><b>เรื่อง</b><b>เสร็จ</b><b>ค้าง</b><b>เฉลี่ย</b></div>${list.map(row).join('')}`, `<button class="lnk" onclick="sumAll(${all})">${all ? 'ขยายทั้งหมด' : 'ยุบทั้งหมด'}</button>`);
}
const sumOpen = new Set<string>();
const sumTog = id => { sumOpen.has(id) ? sumOpen.delete(id) : sumOpen.add(id); renderAll(); };
const sumAll = on => { if (!on) sumOpen.clear(); else lineJobs('', lineSumYm || curYm()).forEach(t => sumOpen.add(t.customer)); renderAll(); };
/* หน้าต่างพิมพ์รายงานทิกเก็ต: เลือกบริษัท · ช่วงวันที่แจ้ง · หมวด · สถานะ (ติ๊กได้หลายอัน ไม่ติ๊ก = ทั้งหมด) แล้วเห็นจำนวนเรื่องก่อนพิมพ์ */
function openTkPrint(ym = '') {
  const cos = [...new Set<string>(tickets.filter(t => TK_CATS().some(([k]) => k === tkCatOf(t))).map(t => t.customer))].sort((a, b) => custName(a).localeCompare(custName(b), 'th'));
  const [y, m] = (ym || curYm()).split('-').map(Number), iso = (d: Date) => d.toLocaleDateString('sv');
  const chips = (name: string, items: string[][], on = '', type = 'checkbox') => `<div class="catpick">${items.map(([k, l]) => `<label><input type="${type}" name="${name}" value="${k}" ${k === on ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const sts = ST_ORDER.filter(k => tickets.some(t => t.status === k)).map(k => [k, STATUS_LABEL[k]]), any = '<small>ไม่เลือก = ทั้งหมด</small>';
  openModal(`<div class="mh"><h3>พิมพ์รายงานทิกเก็ต</h3>${xbtn()}</div>
    <div class="tkp" onchange="tkPrintSync()">
      <div class="fl">บริษัท ${any}<div class="tkp-co">${chips('tpCo', cos.map(c => [c, esc(custName(c))]))}</div></div>
      <div class="fl">ช่วงวันที่แจ้ง${chips('tpPer', [['all', 'ทั้งหมด'], ['month', 'เดือนนี้'], ['prev', 'เดือนก่อน'], ['custom', 'เลือกวันที่']], !ym || ym === curYm() ? 'month' : 'custom', 'radio')}
        <div class="two" id="tpRange"><label class="fl">ตั้งแต่<input type="date" id="tpFrom" value="${iso(new Date(y, m - 1, 1))}"></label><label class="fl">ถึง<input type="date" id="tpTo" value="${iso(new Date(y, m, 0))}"></label></div></div>
      <div class="fl">หมวด ${any}${chips('tpCat', TK_CATS())}</div>
      <div class="fl">สถานะ ${any}${chips('tpSt', sts)}</div>
    </div>
    <p class="tkp-n" id="tpN" role="status"></p>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="tpGo" onclick="tkPrintGo()">${ic('print', 16, 2)}พิมพ์ / PDF</button></div>`);
  tkPrintSync();
}
function tkPrintPick() {
  const vals = (n: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name=${n}]:checked`)].map(x => x.value);
  const cos = vals('tpCo'), per = vals('tpPer')[0], cats = vals('tpCat'), sts = vals('tpSt'), now = new Date(), has = (a: string[], v: string) => !a.length || a.includes(v);
  const iso = (d: Date) => d.toLocaleDateString('sv'), mon = (n: number) => [iso(new Date(now.getFullYear(), now.getMonth() + n, 1)), iso(new Date(now.getFullYear(), now.getMonth() + n + 1, 0))];
  const [from, to] = per === 'month' ? mon(0) : per === 'prev' ? mon(-1) : per === 'custom' ? [$('tpFrom').value, $('tpTo').value] : ['', ''];
  const js = tickets.filter(t => {
    const k = tkCatOf(t), d = new Date(t.history[0].at).toLocaleDateString('sv');
    return TK_CATS().some(([x]) => x === k) && has(cats, k) && has(cos, t.customer) && has(sts, t.status) && (!from || d >= from) && (!to || d <= to);
  }).sort((a, b) => +new Date(a.history[0].at) - +new Date(b.history[0].at));
  const day = (d: string) => new Date(d + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const label = [from || to ? `${from ? day(from) : '…'} – ${to ? day(to) : '…'}` : 'ทั้งหมด', TK_CATS().filter(([x]) => cats.includes(x)).map(x => x[1]).join(', '), sts.map(k => STATUS_LABEL[k]).join(', ')].filter(Boolean).join(' · ');
  return { cid: cos.length === 1 ? cos[0] : '', coName: cos.map(custName).join(', '), per, js, label };
}
function tkPrintSync() {
  const x = tkPrintPick();
  $('tpRange').hidden = x.per !== 'custom';
  $('tpN').textContent = x.js.length ? `พบ ${x.js.length} เรื่อง` : 'ไม่พบเรื่องตามที่เลือก';
  ($('tpGo') as HTMLButtonElement).disabled = !x.js.length;
}
function tkPrintGo() {
  const x = tkPrintPick(); if (!x.js.length) return;
  const html = lineCoHtml(x.cid, '', x.js, x.label, x.coName);
  closeModal(); openDoc(`รายงานทิกเก็ต ${x.label}${x.cid ? ' · ' + x.coName : ''}`, html);
}

function renderLineTech() {
  const u = currentUser, lt0 = tkTickets(), lt = lineDay ? lt0.filter(lineOnDay) : lt0, mineF = t => techsOf(t).includes(u.id);
  // ใหม่ = รอคนรับ (ตรงกับเลขบนเมนู) · กำลังทำ = มีคนรับแล้วยังไม่เสร็จ
  const fNew = t => lineUnclaimed(t), fDoing = t => isOpen(t) && !lineUnclaimed(t), fDone = t => !isOpen(t);
  const F = { new: fNew, doing: fDoing, mine: t => mineF(t) && isOpen(t), done: fDone, all: () => true }, fk = F[lineFilter] ? lineFilter : 'new';
  const dn = lt0.filter(t => fDone(t) && tkPerOk(t));
  const all = fk === 'done' ? dn.sort(tkDoneSort) : lt.filter(F[fk]).sort((a, b) => Number(fNew(b)) - Number(fNew(a)) || +new Date(b.history[0].at) - +new Date(a.history[0].at));
  const seg = `<div class="tbar lt-bar">${textTabs([['new', 'รอคนรับ', lt.filter(fNew).length], ['doing', 'กำลังทำ', lt.filter(fDoing).length], ['mine', 'งานของฉัน', lt.filter(F.mine).length], ['done', 'เสร็จแล้ว', dn.length], ['all', 'ทั้งหมด', lt.length]], fk, 'setLineFilter')}${fk === 'done' ? tkPerBar() : lineDayCtl()}</div>`;   // แบบเดียวกับหน้าแอดมิน (ไม่มีตัวดันกลาง ไม่งั้นแท็บถูกบีบจนตัด)
  if (lineView === 'sum') return pageHead('ทิกเก็ต', 'ทุกคนเห็นทุกงาน · ใครว่างกดรับ หรือกดร่วมทำงานได้') + tkCatTabs() + tkSumCatTabs() + lineSumHtml();
  if (lineView === 'ai') return pageHead('ทิกเก็ต', 'ตั้งค่าเอไอ LINE') + tkCatTabs() + aiPanelHtml();
  return pageHead('ทิกเก็ต', 'ทุกคนเห็นทุกงาน · ใครว่างกดรับ หรือกดร่วมทำงานได้') + tkCatTabs()
    + `<div class="hm-main">${seg}${all.length ? ltList(all.slice(0, 80)) : empty(fk === 'new' ? 'ไม่มีงานใหม่ที่รอคนรับ' : 'ไม่มีงานในหมวดนี้', 'check')}</div>${lineSide(lt0)}`;   // แผงเดือนนี้นับจากทุกงาน ไม่ขึ้นกับวันที่เลือก
}
const lineMonth = ym => { const [y, m] = ym.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' }); };
function openLineCo(cid, ym = '') {
  lineCo = cid; lineYm = ym || lineYm || curYm();
  const js = lineJobs(cid, lineYm), K = kpiOf(js);
  openModal(`<div class="mh"><h3>${esc(custName(cid))}</h3>${xbtn()}</div>
    <div class="cal-h"><button class="ibtn" onclick="lineCoGo(-1)" aria-label="เดือนก่อน">${ic('back', 18, 2)}</button><b>${esc(lineMonth(lineYm))}</b><span class="cal-r"><button class="ibtn" onclick="lineCoGo(1)" aria-label="เดือนถัดไป">${ic('right', 18, 2)}</button></span></div>
    <p class="hint">${K.n} เรื่อง · เสร็จ ${K.done} · ค้าง ${K.open}${K.hours ? ` · ${num(K.hours)} ชม.` : ''}</p>
    ${js.length ? `<div class="card">${js.map(t => `<button class="trow" onclick="closeModal();openTicket('${t.id}')"><div class="tr-m"><b>${esc(fmtD(t.history[0].at))} · ${esc(t.subject)}</b><small>${esc(STATUS_LABEL[t.status])} · ${esc(t.report?.summary || '-')}</small></div>${ic('right', 16, 2)}</button>`).join('')}</div>` : '<p class="hint">เดือนนี้ไม่มีเรื่อง</p>'}
    <div class="row end"><button class="btn" onclick="printLineCo()" ${js.length ? '' : 'disabled'}>${ic('print', 16, 2)}พิมพ์ / PDF</button><button class="btn primary" onclick="mailLineCo()" ${js.length ? '' : 'disabled'}>${ic('send', 16, 2)}ส่งอีเมลลูกค้า</button></div>`);
}
function lineCoGo(d) { const [y, m] = lineYm.split('-').map(Number), n = new Date(y, m - 1 + d, 1).toLocaleDateString('sv').slice(0, 7); openLineCo(lineCo, n > curYm() ? curYm() : n); }
function lineCoHtml(cid, ym, js = lineJobs(cid, ym), period = '', coName = '') {
  const K = kpiOf(js), d2 = d => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const by = ST_ORDER.map(k => [k, js.filter(t => t.status === k).length]).filter(x => x[1]);
  const who = t => esc(techsOf(t).map(nickOf).join(', ') || '-');
  const dt = d => `${d2(d)} ${new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`;
  const tally = (head: string, keys: (t) => string[]) => { const m: Record<string, any> = {};
    js.forEach(t => keys(t).forEach(k => { const r = m[k] ||= { n: 0, d: 0 }; r.n++; if (!isOpen(t)) r.d++; }));
    return `<table class="p-table"><thead><tr><th>${head}</th><th>เรื่อง</th><th>เสร็จ</th><th>ค้าง</th></tr></thead><tbody>${Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, r]) => `<tr><td>${esc(k)}</td><td>${r.n}</td><td>${r.d}</td><td>${r.n - r.d}</td></tr>`).join('')}</tbody></table>`; };
  let sec = 1;
  const co = !cid ? Object.values(js.reduce((a, t) => { (a[t.customer] ||= { id: t.customer, n: 0, d: 0 }).n++; if (!isOpen(t)) a[t.customer].d++; return a; }, {})).sort((a: any, b: any) => b.n - a.n) : [];
  return `${paperHead('รายงานสรุปการให้บริการ', 'Service Summary Report', `<div class="p-no"><b>${period ? 'ช่วง' : 'ประจำเดือน'}:</b> ${esc(period || lineMonth(ym))}</div>`)}
    <table class="p-grid"><tr><th>บริษัท</th><td>${esc(coName || (cid ? custName(cid) : 'ทุกบริษัท'))}</td></tr></table>
    <h2>${sec++}. สรุป</h2>
    <div class="mr-kpi"><div><span>เรื่องทั้งหมด</span><b>${K.n}</b></div><div><span>เสร็จแล้ว</span><b>${K.done} (${K.pct}%)</b></div><div><span>ยังค้าง</span><b>${K.open}</b></div>
      <div><span>เวลาปิดงานเฉลี่ย</span><b>${isNaN(K.avg) ? '–' : durTxt(K.avg)}</b></div><div><span>เวลาที่ให้บริการรวม</span><b>${num(K.hours)} ชม.</b></div><div><span>แก้ผ่านบอท</span><b>${K.bot}</b></div></div>
    <p class="hint" style="margin:6px 0 0">สถานะ: ${by.map(([k, n]) => `${esc(STATUS_LABEL[k])} ${n}`).join(' · ') || '-'}</p>
    ${co.length ? `<h2>${sec++}. แยกตามบริษัท</h2><table class="p-table"><thead><tr><th>บริษัท</th><th>เรื่อง</th><th>เสร็จ</th><th>ค้าง</th></tr></thead><tbody>${co.map((c: any) => `<tr><td>${esc(custName(c.id))}</td><td>${c.n}</td><td>${c.d}</td><td>${c.n - c.d}</td></tr>`).join('')}</tbody></table>` : ''}
    <h2>${sec++}. แยกตามผู้ดำเนินการ</h2>${tally('ผู้ดำเนินการ', t => techsOf(t).length ? techsOf(t).map(nickOf) : ['ยังไม่มีผู้รับ'])}
    <h2>${sec++}. แยกตามประเภทปัญหา</h2>${tally('ประเภท', t => [CATEGORIES[catOf(t)].label])}
    <h2>${sec++}. รายละเอียดงาน</h2>
    <table class="p-table mr-det">${js.map(t => `<tbody><tr class="h"><td colspan="2"><b>${t.id} · ${esc(t.subject)}</b></td><td class="r">${esc(STATUS_LABEL[t.status])}</td></tr>
      <tr><td>แจ้ง ${esc(dt(t.history[0].at))}<br>ปิด ${isOpen(t) || isNaN(closeMs(t)) ? '–' : `${esc(dt(tkDoneT(t)))} (${durTxt(closeMs(t))})`}</td>
      <td>${cid ? '' : `บริษัท: ${esc(custName(t.customer))}<br>`}ผู้แจ้ง: ${esc(t.line?.name || nameOf(t.history[0].by))}<br>ความสำคัญ: ${esc(PRIORITY_LABEL[t.priority] || '-')}</td><td class="r">ผู้ดำเนินการ<br>${who(t)}</td></tr>
      <tr><td colspan="3"><b>อาการ:</b> ${esc(t.desc || '-')}<br><b>การดำเนินการ:</b> ${esc(t.report?.summary || '-')}</td></tr></tbody>`).join('')}</table>
    <footer class="p-foot">เอกสารนี้สร้างโดยระบบ Guru IT Service Desk · ${esc(fmtS(new Date()))}</footer>`;
}
function printLineCo() { closeModal(); openDoc(`สรุปการให้บริการ ${lineMonth(lineYm)} · ${custName(lineCo)}`, lineCoHtml(lineCo, lineYm)); }
function lineCoMail(cid, ym) {
  const js = lineJobs(cid, ym), K = kpiOf(js), h = K.hours, L = String.fromCharCode(10), [y, m] = ym.split('-').map(Number);
  const to = Object.values<any>(users).filter(u => u.customer === cid && u.approver && u.email && !u.removed).map(u => u.email), rec = to.length ? to : splitEmails(customers[cid]?.email);
  if (!rec.length) { toast('ไม่พบอีเมลผู้รับของบริษัทนี้'); return null; }
  const mon = `${EN_MONTHS[m - 1]} ${y}`, dd = d => { const x = new Date(d); return `${x.getDate()} ${EN_MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
  const body = [`Dear ${custName(cid)} Team,`, '', `Thank you for choosing Guru IT Solution. Please find below the summary of the support services provided to your company in ${mon}.`, '',
    'Summary', `Total requests: ${K.n}`, `Completed: ${K.done} (${K.pct}%)`, `Open: ${K.open}`, ...(isNaN(K.avg) ? [] : [`Average time to close: ${durTxt(K.avg)}`]), ...(h ? [`Total support time: ${num(h)} hours`] : []), '', 'Work log', ...js.map(t => `${dd(t.history[0].at)} - ${t.subject} [${t.status === 'closed' ? 'Closed' : t.status === 'resolved' ? 'Resolved' : 'Open'}]${t.report?.summary ? `: ${t.report.summary}` : ''}`), '',
    'Should you have any questions, please reply to this email and we will follow up.'].join(L);
  return { to: rec.join(','), cc: SUPPORT_CC, subject: `Service Summary - ${mon}`, body };
}
function mailLineCo() {
  const d = lineCoMail(lineCo, lineYm); if (!d) return;
  if (/Windows/.test(navigator.userAgent) && !isPhone()) { closeModal(); launchHelper(`guru-outlook://compose?${mailQuery(d)}`, () => toast('เปิดร่างอีเมลใน Outlook แล้ว'), () => { location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`; }); return; }
  closeModal(); location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`;
}
async function lcAct(id, act) {
  const cid = act === 'confirm' ? ($('lc-' + id) as HTMLSelectElement)?.value : '';
  if (act === 'confirm' && !cid) { toast('เลือกบริษัทก่อน'); return; }
  try { const r = await api(`/line-cases/${id}/${act}`, act === 'confirm' ? { customerId: cid } : {}); lcLast = act === 'confirm' ? r.ticketId : ''; await loadState(); toast(act === 'confirm' ? `เปิดงาน ${r.ticketId} แล้ว` : 'ปฏิเสธแล้ว'); }
  catch (e) { toast(e.message); return; }
  renderAll(); closeModal(); lcAt = 0;
  if (act === 'confirm' && lcLast) openTicket(lcLast);   // เปิดหน้างานให้แอดมินกดมอบหมายช่างต่อทันที
}
let lcLast = '';
function openCalendar() { calViewPick = ''; openModal(`<div class="mh"><h3>ปฏิทินงาน</h3>${xbtn()}</div>${calHtml(plannedTickets(currentUser))}`); }
/* หัวหน้าทีม/ผู้ดูแลสร้างงานจากปฏิทิน: ประเภท MA หรืออื่นๆ · ผู้รับผิดชอบเป็นตัวเองหรือช่าง · วันเวลาเป็นนัดทันที
   shortcut: ทำเป็นลำดับ (สร้างงาน → มอบหมาย → วางวัน) ถ้าขั้นหลังล้ม งานที่สร้างแล้วยังอยู่ ให้แก้ในหน้างาน */
/* ปฏิทิน: ดับเบิลคลิกวัน = ฟอร์มสร้างงานเดียวกับปุ่มสร้างงาน (ใส่วันที่ให้แล้ว) */
function openJobForm(date) { openCreate('', '', date); }
