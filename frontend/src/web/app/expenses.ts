/* ---------- ใบเบิกค่าเดินทาง (ค่าน้ำมัน/ทางด่วน/ที่จอดรถ) พร้อมรูปสลิปเป็นหลักฐาน ----------
   ทีมงานยื่นเองจากหน้า "ฉัน" หรือปุ่ม "แนบสลิป" ในหน้างาน · หัวหน้าทีม/ผู้ดูแลอนุมัติ/ปฏิเสธ/จ่ายแล้วในหน้าสรุปผล → เบี้ยเลี้ยงช่าง · เดือนเดียวกับยอดเบี้ยเลี้ยง (payYm) */
const CLAIM_KIND = { fuel: 'ค่าน้ำมัน', toll: 'ทางด่วน', parking: 'ที่จอดรถ', other: 'อื่น ๆ' };
const CLAIM_ST = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', paid: 'จ่ายแล้ว', rejected: 'ไม่ผ่าน' };
let claims: any[] = [], claimsYm = '', claimsUser = '', claimsErr = '', claimsBusy = false;
async function ensureClaims(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  const ym = payYm || curYm();
  if (claimsUser !== u.id) { claimsUser = u.id; claims = []; claimsYm = ''; claimsErr = ''; }
  if (!force && (claimsYm === ym || claimsBusy)) return;
  claimsBusy = true;
  try { const d = await api(`/expenses?ym=${ym}`); claims = d.claims; claimsYm = ym; claimsErr = ''; await loadPhotos(claims.flatMap(c => [...c.photos, ...(c.payPhotos || [])])); }
  catch (e) { claims = []; claimsYm = ym; claimsErr = e.message; }
  finally { claimsBusy = false; }
  renderAll(); if (sheetStack.length) renderSheet();
}
const claimSum = (uid, sts?) => claims.filter(c => (uid ? c.user === uid : true) && (!sts || sts.includes(c.status))).reduce((a, c) => a + c.amount, 0);
/* ---- รายการใบเบิกตามช่วงเวลา: รายสัปดาห์ (จันทร์–อาทิตย์) หรือรายเดือน · เลื่อนดูย้อนหลังได้ = ประวัติทั้งหมด ---- */
let clMode = 'week', clStart = '', clData: any[] = [], clKey = '', clErr = '', clBusy = false, clUser = '', clWho = 'all';
const isoD = (d: Date) => d.toLocaleDateString('sv');
const clAddDays = (s: string, n: number) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return isoD(d); };
const weekStartOf = (s: string) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoD(d); };
const monthStartOf = (s: string) => { const d = new Date(s + 'T00:00'); return isoD(new Date(d.getFullYear(), d.getMonth(), 1)); };
const periodStart = () => (clMode === 'week' ? weekStartOf(isoD(new Date())) : monthStartOf(isoD(new Date())));
function clRange(): [string, string] {
  if (!clStart) clStart = periodStart();
  if (clMode === 'week') return [clStart, clAddDays(clStart, 6)];
  const d = new Date(clStart + 'T00:00');
  return [isoD(new Date(d.getFullYear(), d.getMonth(), 1)), isoD(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
}
const dShort = (s: string) => new Date(s + 'T00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
const dYear = (s: string) => new Date(s + 'T00:00').toLocaleDateString(loc(), { year: 'numeric' });
function clLabel() {
  const [f, t] = clRange();
  return clMode === 'month' ? new Date(f + 'T00:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' }) : `${dShort(f)} – ${dShort(t)} ${dYear(t)}`;
}
const clKeyNow = () => { const [f, t] = clRange(); return `${f}|${t}|${currentUser && isManager(currentUser) ? clWho : ''}`; };
async function ensureCl(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  if (clUser !== u.id) { clUser = u.id; clData = []; clKey = ''; clErr = ''; clWho = 'all'; }
  const key = clKeyNow();
  if (!force && (clKey === key || clBusy)) return;
  clBusy = true;
  const [f, t] = clRange();
  try { const d = await api(`/expenses?from=${f}&to=${t}${isManager(u) && clWho !== 'all' ? `&user=${encodeURIComponent(clWho)}` : ''}`); clData = d.claims; clKey = key; clErr = ''; await loadPhotos(clData.map(c => c.photos[0]).filter(Boolean)); }
  catch (e) { clData = []; clKey = key; clErr = e.message; }
  finally { clBusy = false; }
  renderAll(); if (sheetStack.length) renderSheet();
  if (clKeyNow() !== clKey) ensureCl();   // กดเลื่อนช่วงระหว่างรอโหลด → โหลดช่วงล่าสุดต่อ
}
function clReload() { clKey = ''; renderAll(); if (sheetStack.length) renderSheet(); ensureCl(true); }
function clSetMode(k: string) { clMode = k; clStart = k === 'month' ? monthStartOf(clStart || periodStart()) : weekStartOf(clStart || periodStart()); clReload(); }
function clNav(n: number) {
  clRange();
  const next = clMode === 'week' ? clAddDays(clStart, 7 * n) : (() => { const d = new Date(clStart + 'T00:00'); return isoD(new Date(d.getFullYear(), d.getMonth() + n, 1)); })();
  if (next > periodStart()) return;   // ไม่เลื่อนไปอนาคต
  clStart = next; clReload();
}
function clToday() { clStart = periodStart(); clReload(); }
function clFilter(id: string) { clWho = clWho === id ? 'all' : id; clReload(); }

const clTot = (list: any[], sts?: string[]) => list.filter(c => !sts || sts.includes(c.status)).reduce((a, c) => a + c.amount, 0);
const clRow = (c, who) => `<button class="paylist cl-row" onclick="openClaim('${c.id}')">${c.photos[0] && PHOTOS[c.photos[0]] ? `<span class="cl-thw"><img class="cl-th" src="${PHOTOS[c.photos[0]]}" alt="สลิป">${c.photos.length > 1 ? `<i>${c.photos.length}</i>` : ''}</span>` : `<span class="cl-th ph">${ic('camera', 18, 2)}</span>`}
  <span class="cl-m"><b>${CLAIM_KIND[c.kind]}${who ? ' · ' + esc(nameOf(c.user)) : ''}</b><small>${c.subject ? esc(c.subject) : (c.note ? esc(c.note) : thDate(c.date))}</small></span>
  <span class="paynum">${num(c.amount)} ฿<small class="cl-st st-${c.status}">${CLAIM_ST[c.status]}</small></span></button>`;
function clGroups(list: any[]) {
  const by = new Map<string, any[]>();
  for (const c of list) { const k = clMode === 'week' ? c.date : weekStartOf(c.date); (by.get(k) || by.set(k, []).get(k)).push(c); }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
}
function clPanel(manager: boolean) {
  ensureCl();
  const nav = `<div class="paynav"><button class="ibtn" onclick="clNav(-1)" aria-label="ช่วงก่อนหน้า">${ic('back', 20, 2)}</button><b>${clLabel()}${clRange()[0] === periodStart() ? `<small class="cl-now">${clMode === 'week' ? 'สัปดาห์นี้' : 'เดือนนี้'}</small>` : ''}</b><button class="ibtn" onclick="clNav(1)" aria-label="ช่วงถัดไป" ${clRange()[0] >= periodStart() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>`;
  const seg = `<div class="tbar cl-seg">${textTabs([['week', 'รายสัปดาห์'], ['month', 'รายเดือน']], clMode, 'clSetMode')}${clRange()[0] !== periodStart() ? `<button class="btn link sm" onclick="clToday()">กลับมาปัจจุบัน</button>` : ''}</div>`;
  if (clErr) return nav + seg + `<p class="hint" style="margin:12px 0 0">${esc(clErr)}</p>`;
  if (clKey !== clKeyNow()) return nav + seg + '<p class="hint" style="margin:12px 0;text-align:center">กำลังโหลดใบเบิก…</p>';
  const list = clData, ok = ['approved', 'paid'], pend = list.filter(c => c.status === 'pending');
  const sum = `<div class="cl-sum"><div><b>${list.length}</b><span>ใบเบิก</span></div><div><b>${num(clTot(list, ['pending', 'approved', 'paid']))}</b><span>ยอดรวม ฿</span></div><div class="${pend.length ? 'hot' : ''}"><b>${num(clTot(pend))}</b><span>รออนุมัติ ฿${pend.length ? ` (${pend.length})` : ''}</span></div><div><b>${num(clTot(list, ok))}</b><span>อนุมัติ/จ่ายแล้ว ฿</span></div></div>`;
  let who = '';
  if (manager) {
    const ids = [...new Set(list.map(c => c.user))];
    who = ids.length > 1 || clWho !== 'all' ? `<div class="tblwrap" style="margin-top:10px"><table class="matrix"><thead><tr><th>ช่าง</th><th>ใบ</th><th>รออนุมัติ ฿</th><th>อนุมัติ/จ่าย ฿</th></tr></thead><tbody>${ids.map(id => { const l = list.filter(c => c.user === id); return `<tr class="${clWho === id ? 'sel' : ''}"><td><button class="btn link sm" onclick="clFilter('${id}')">${esc(nameOf(id))}</button></td><td>${l.length}</td><td>${num(clTot(l, ['pending']))}</td><td><b>${num(clTot(l, ok))}</b></td></tr>`; }).join('')}</tbody></table></div>${clWho !== 'all' ? `<p class="hint" style="margin:6px 0 0">แสดงเฉพาะ ${esc(nameOf(clWho))} · <button class="btn link sm" onclick="clFilter('${clWho}')">ดูทุกคน</button></p>` : '<p class="hint" style="margin:6px 0 0">แตะชื่อช่างเพื่อดูเฉพาะคนนั้น</p>'}` : '';
  }
  const groups = clGroups(list).map(([k, l]) => {
    const head = clMode === 'week' ? new Date(k + 'T00:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short' }) : `${dShort(k)} – ${dShort(clAddDays(k, 6))}`;
    return `<div class="cl-gh"><b>${head}</b><span>${l.length} ใบ · ${num(clTot(l, ['pending', 'approved', 'paid']))} ฿</span></div><div class="paylist-box">${l.map(c => clRow(c, manager)).join('')}</div>`;
  }).join('');
  const empty = `<p class="hint" style="margin:14px 0 6px;text-align:center">ไม่มีใบเบิกใน${clMode === 'week' ? 'สัปดาห์' : 'เดือน'}นี้</p>`;
  const csv = manager && list.length ? `<div class="row" style="margin-top:10px"><button class="btn sm" onclick="downloadClaimsCsv()">${ic('download', 15, 2)}ส่งออกใบเบิกช่วงนี้ (CSV)</button></div>` : '';
  return nav + seg + sum + who + (groups || empty) + csv;
}
function claimCard() {
  return `<h4 class="sec-h">ค่าน้ำมัน / ค่าเดินทาง (แนบสลิปเบิกเงิน)</h4><div class="card paycard">
    <button class="btn primary block" onclick="openClaimForm()">${ic('camera', 18, 2)}แนบสลิป / ยื่นใบเบิก</button>
    ${clPanel(false)}<p class="hint" style="margin:8px 0 0">ถ่ายรูปสลิปให้เห็นยอดและวันที่ชัด แนบได้สูงสุด ${MAX_CLAIM_PHOTOS} รูป · หัวหน้าทีมจะอนุมัติและแจ้งผลให้ · ลบได้ตอนที่ยังรออนุมัติ</p></div>`;
}

function openClaimForm(ticketId = '') {
  const u = currentUser; if (u.role !== 'technician') return;
  clearPending('claim');
  const mine = visibleTickets(u).filter(t => techsOf(t).includes(u.id) || t.report?.by === u.id).sort((a, b) => +new Date(b.history[0].at) - +new Date(a.history[0].at)).slice(0, 40);
  openModal(`<div class="mh"><h3>แนบสลิป / ยื่นใบเบิก</h3>${xbtn()}</div>
    <div class="fl">ประเภท<div class="catpick kindpick cl-kinds">${Object.entries(CLAIM_KIND).map(([k, l], i) => `<label><input type="radio" name="clKind" value="${k}" ${i ? '' : 'checked'}><span>${l}</span></label>`).join('')}</div></div>
    <div class="fl">รูปสลิป <em>*</em><div class="tools">${photoBtn('claim', 'ถ่าย / แนบสลิป')}</div>${thumbsBox('claim')}</div>
    <div class="two"><label class="fl">จำนวนเงิน (บาท) <em>*</em><input id="clAmt" type="number" inputmode="decimal" min="1" step="0.01" placeholder="เช่น 350"></label>
    <label class="fl">วันที่ในสลิป <em>*</em><input id="clDate" type="date" value="${new Date().toLocaleDateString('sv')}" max="${new Date().toLocaleDateString('sv')}"></label></div>
    <label class="fl">งานที่เกี่ยวข้อง (ไม่ผูกก็ได้)<select id="clTicket"><option value="">— ไม่ผูกกับงาน —</option>${mine.map(t => `<option value="${t.id}" ${t.id === ticketId ? 'selected' : ''}>${t.id} · ${esc(t.subject.slice(0, 40))} · ${esc(custName(t.customer))}</option>`).join('')}</select></label>
    <label class="fl">หมายเหตุ<input id="clNote" maxlength="300" placeholder="เช่น ไป-กลับ ลูกค้า A ระยะ 45 กม."></label>
    <div class="err" id="clErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="clGo" onclick="submitClaim()">ยื่นใบเบิก</button></div>`);
}
async function submitClaim() {
  const kind = document.querySelector<HTMLInputElement>('input[name=clKind]:checked')?.value || 'fuel', amount = +$('clAmt').value, date = $('clDate').value;
  const err = !pending.claim.length ? 'ต้องแนบรูปสลิปเป็นหลักฐาน' : !(amount > 0) ? 'กรอกจำนวนเงิน' : amount > 100000 ? 'จำนวนเงินสูงเกินไป' : !date ? 'เลือกวันที่ในสลิป' : '';
  if (err) { $('clErr').textContent = err; return; }
  $('clGo').setAttribute('disabled', '');
  const d = await call('/expenses', { kind, date, amount, ticketId: $('clTicket').value, note: $('clNote').value.trim(), photos: pending.claim.map(x => PHOTOS[x]) }, 'clErr');
  if (!d) { $('clGo')?.removeAttribute('disabled'); return; }
  clearPending('claim'); closeModal(); toast('ยื่นใบเบิกแล้ว — รอหัวหน้าทีมอนุมัติ');
  payYm = date.slice(0, 7) > curYm() ? curYm() : date.slice(0, 7); claimsYm = '';
  clStart = clMode === 'month' ? monthStartOf(date) : weekStartOf(date);
  ensureClaims(true); clReload();
}
/* ประวัติใบเบิก: ดึงจากบันทึกตรวจสอบ (ใครทำอะไรเมื่อไหร่) · ใบเบิกเก่าที่ยังไม่มีบันทึก สร้างจากข้อมูลที่เก็บไว้ในใบเบิก */
const CL_ACT = [['ยื่น', 'ยื่นใบเบิก', 'new'], ['อนุมัติ', 'อนุมัติแล้ว', 'ok'], ['จ่ายแล้ว', 'จ่ายเงินแล้ว', 'ok'], ['ปฏิเสธ', 'ไม่ผ่าน', 'no']];
const clTimeline = (evs: any[]) => evs.map(e => { const a = CL_ACT.find(x => e.action.startsWith(x[0])); return `<li><i class="tl-dot tl-${a ? a[2] : 'new'}"></i><div><b>${esc(a ? a[1] : e.action)}</b><small>${esc(e.actor)} · ${fmt(new Date(e.at))}</small>${e.note ? `<p>${esc(e.note)}</p>` : ''}</div></li>`; }).join('');
const clFallback = c => [{ action: 'ยื่น', actor: nameOf(c.user), at: c.at, note: '' }, ...(c.decidedAt && c.status !== 'pending' ? [{ action: c.status === 'approved' ? 'อนุมัติ' : c.status === 'paid' ? 'จ่ายแล้ว' : 'ปฏิเสธ', actor: c.decidedBy ? nameOf(c.decidedBy) : '', at: c.decidedAt, note: c.decisionNote || '' }] : [])];

async function openClaim(id) {
  const c = [...clData, ...claims].find(x => x.id === id), u = currentUser; if (!c) return;
  clearPending('pay'); await loadPhotos([...c.photos, ...(c.payPhotos || [])]);
  const mgr = isManager(u) && (c.user !== u.id || u.role === 'admin'), canDel = u.role === 'admin' || (c.user === u.id && c.status === 'pending');
  openModal(`<div class="mh"><h3>${CLAIM_KIND[c.kind]} ${num(c.amount)} บาท</h3>${xbtn()}</div>
    ${gallery(c.photos, true)}
    ${c.payPhotos?.length ? `<h4 class="sec-h" style="margin:10px 0 6px">สลิปโอนเงิน</h4>${gallery(c.payPhotos, true)}` : ''}
    <dl class="facts"><dt>ผู้ยื่น</dt><dd>${esc(nameOf(c.user))}</dd><dt>วันที่ในสลิป</dt><dd>${thDate(c.date)}</dd>${c.subject ? `<dt>งาน</dt><dd><a class="lnk" onclick="closeModal();openTicket('${c.ticketId}')">${esc(c.ticketId)} · ${esc(c.subject)}</a></dd>` : ''}${c.note ? `<dt>หมายเหตุ</dt><dd>${esc(c.note)}</dd>` : ''}
      <dt>สถานะ</dt><dd><b class="cl-st st-${c.status}">${CLAIM_ST[c.status]}</b>${c.decidedBy ? ` · โดย ${esc(nameOf(c.decidedBy))}` : ''}${c.decisionNote ? `<br>${esc(c.decisionNote)}` : ''}</dd></dl>
    <h4 class="sec-h" style="margin:14px 0 6px">ประวัติ</h4><ol class="cl-tl" id="clTl">${clTimeline(clFallback(c))}</ol>
    ${mgr && c.status === 'approved' ? `<div class="fl">สลิปโอนเงิน (แนบแล้วช่างจะเห็น)<div class="tools">${photoBtn('pay', 'แนบสลิปโอน')}</div>${thumbsBox('pay')}</div>` : ''}
    ${mgr && c.status !== 'paid' ? `<label class="fl">หมายเหตุถึงช่าง (จำเป็นเมื่อไม่ผ่าน)<input id="clDec" maxlength="300"></label>` : ''}
    <div class="err" id="clErr" role="alert"></div>
    <div class="row end">${canDel ? `<button class="btn ghost-red" onclick="delClaim('${c.id}')">${ic('trash', 16, 2)}ลบ</button>` : ''}${mgr && c.status === 'pending' ? `<button class="btn" onclick="decideClaim('${c.id}','rejected')">ไม่ผ่าน</button><button class="btn primary" onclick="decideClaim('${c.id}','approved')">อนุมัติ</button>` : ''}${mgr && c.status === 'approved' ? `<button class="btn primary" onclick="decideClaim('${c.id}','paid')">จ่ายแล้ว</button>` : ''}</div>`);
  api(`/expenses/${id}/history`).then(d => { const el = $('clTl'); if (el && d.events?.length) el.innerHTML = clTimeline(d.events); }).catch(() => { });
}
async function decideClaim(id, status) {
  if (!await call(`/expenses/${id}/decide`, { status, note: $('clDec')?.value.trim() || '', photos: status === 'paid' ? pending.pay.map(x => PHOTOS[x]) : undefined }, 'clErr')) return;
  clearPending('pay'); closeModal(); toast(status === 'approved' ? 'อนุมัติแล้ว' : status === 'paid' ? 'บันทึกว่าจ่ายแล้ว' : 'ปฏิเสธแล้ว'); ensureClaims(true); clReload();
}
function delClaim(id) {
  confirmDo('ลบใบเบิกนี้?', 'ใบเบิกและรูปสลิปจะถูกลบถาวร', async () => {
    if (!await call(`/expenses/${id}/delete`, {}, 'cfErr')) return;
    closeModal(); toast('ลบใบเบิกแล้ว'); ensureClaims(true); clReload();
  }, () => openClaim(id));
}
function downloadClaimsCsv() {
  const [f, t] = clRange(), head = ['สัปดาห์ที่เริ่ม', 'วันที่ในสลิป', 'ช่าง', 'ประเภท', 'จำนวนเงิน(บาท)', 'สถานะ', 'จำนวนรูป', 'เลขงาน', 'หมายเหตุ', 'ผู้อนุมัติ', 'เหตุผล/หมายเหตุอนุมัติ'];
  const csv = '\uFEFF' + [head, ...clData.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map(c => [weekStartOf(c.date), c.date, nameOf(c.user), CLAIM_KIND[c.kind], c.amount, CLAIM_ST[c.status], c.photos.length, c.ticketId || '', c.note, c.decidedBy ? nameOf(c.decidedBy) : '', c.decisionNote])].map(rw => rw.map(csvCell).join(',')).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `claims-${f}_${t}.csv`);
}
