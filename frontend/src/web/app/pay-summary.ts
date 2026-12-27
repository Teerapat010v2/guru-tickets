/* สรุปเบี้ยเลี้ยงช่างรายเดือน (หัวหน้าทีม/ผู้ดูแล): ช่างทุกคนที่มีงานออกใบรายงานในเดือนนั้น · ส่งออก CSV (UTF-8 มี BOM เปิดใน Excel ภาษาไทยได้) ใช้ทำเงินเดือน */
/* ช่างที่มียอดในเดือนนั้น: มีงานออกใบรายงาน · ไปทำงานโปรเจกต์ · มี OT */
const payAll = ym => { const ids = new Set<string>(); tickets.filter(t => t.report && ymOf(t.report.at) === ym).forEach(t => (techsOf(t).length ? techsOf(t) : [t.report.by]).forEach(x => x && !isExcl(t, x) && ids.add(x)));
  projects.forEach(p => { p.tasks.forEach(x => x.done && x.doneBy && x.doneAt && ymOf(x.doneAt) === ym && ids.add(x.doneBy)); (p.reports ?? []).forEach(r => r.by && r.day.startsWith(ym) && ids.add(r.by)); (p.visits ?? []).forEach(v => v.day.startsWith(ym) && ids.add(v.user)); });
  if (otsYm === ym) ots.forEach(o => ids.add(o.user)); return [...ids]; };
const payIds = ym => payAll(ym).filter(x => users[x]?.role === 'technician');
/* งาน/โปรเจกต์ที่ลงชื่อบัญชีที่ไม่ใช่ช่าง (เช่น แอดมิน) ไม่เข้าตารางนี้ — บอกไว้ เงินจะได้ไม่ตกหล่นเงียบ ๆ */
const payOutside = ym => payAll(ym).filter(x => users[x]?.role !== 'technician').map(id => ({ id, p: techPay(id, ym + '-01', monthEnd(ym), ALL_TYPES, { n: 0, amt: 0 }) })).filter(x => x.p.total > 0)
  .map(({ id, p }) => `${nameOf(id)} ฿${num(p.total)} (${[...p.jobs.filter(jobFee).map(t => t.id), ...p.pw.filter(w => pjFee(w.p, id) > 0).map(w => `${w.p.name} ${w.days.length} วัน`)].join(', ')})`);
const monthEnd = ym => lastDayOf(ym);   // ทั้งเดือน รวมงานที่ลงวันล่วงหน้า
/* ยอดรายเดือนของช่างแต่ละคน: ตัวคำนวณเดียวกับหน้า "ฉัน" (ทุกประเภทงาน) · OT ใช้ของเดือนที่โหลดไว้ */
const payRows = ym => payIds(ym).map(id => ({ id, name: nameOf(id), ...techPay(id, ym + '-01', monthEnd(ym), ALL_TYPES, otsYm === ym ? otOf(id) : { n: 0, amt: 0 }) })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'th'));
const csvCell = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function downloadPayCsv(detail) {
  const ym = payYm || curYm(), rows0 = payRows(ym);
  const head = detail ? ['วันที่', 'เลขงาน', 'ประเภท', 'บริษัท / โปรเจกต์', 'ช่าง', 'ไปหน้างาน', 'ยอดเงิน(บาท)', 'ระยะทาง(กม.)']
    : ['ช่าง', 'งาน MA', 'MA(บาท)', 'โปรเจกต์(วัน)', 'โปรเจกต์(บาท)', 'งานช่าง/บริการ', 'งานช่าง/บริการ(บาท)', 'OT(ครั้ง)', 'OT(บาท)', 'รวม(บาท)', 'ระยะทาง(กม.)', 'ใบเบิกที่อนุมัติ/จ่ายแล้ว(บาท)'];
  const rows = detail
    ? [...rows0.flatMap(x => x.jobs.map(t => [new Date(t.report.at).toLocaleDateString('sv'), t.id, isMAJob(t) ? 'MA' : t.jobKind === 'special' ? 'งานพิเศษ' : t.jobKind === 'tech' ? 'งานช่าง' : 'งานบริการ', custName(t.customer), x.name, t.mode === 'remote' ? 'ไม่ใช่ (รีโมท)' : 'ใช่', jobFee(t) || 0, t.report.km || 0])),
      ...rows0.flatMap(x => x.pw.map(w => [w.days.join(' '), '', 'โปรเจกต์', w.p.name, x.name, `${w.days.length} วัน`, pjFee(w.p, x.id) > 0 ? w.days.length * pjFee(w.p, x.id) : 0, ''])),
      ...(otsYm === ym ? ots.filter(o => o.status === 'approved').map(o => [o.date, o.ticketId || '', 'OT', o.ticketId ? custName(tickets.find(t => t.id === o.ticketId)?.customer) : '', nameOf(o.user), '', o.amount, '']) : [])]
    : rows0.map(x => [x.name, x.ma.jobs.length, x.ma.fee, x.pjDays, x.pj.total, x.sv.jobs.length, x.sv.fee, x.ot?.n || 0, x.ot?.amt || 0, x.total, Math.round(x.km * 10) / 10, claimSum(x.id, ['approved', 'paid'])]);
  const csv = '﻿' + [head, ...rows].map(rw => rw.map(csvCell).join(',')).join('\r\n');
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `allowance-${ym}${detail ? '-detail' : ''}.csv`);
}
/* หน้า อนุมัติ OT (แอดมิน/หัวหน้าทีม): คำขอที่รออยู่ขึ้นก่อน อนุมัติ/ไม่อนุมัติได้ทีละรายการหรืออนุมัติทั้งหมด · แอดมินอนุมัติได้ทุกทีม หัวหน้าทีมเฉพาะช่างในทีมตัวเอง */
const otInScope = o => { const me = currentUser; return me.role === 'admin' || (!!me.team && users[o.user]?.team === me.team); };
const otMayDecide = o => o.status === 'pending' && otInScope(o);
const otMayEdit = o => o.status !== 'rejected' && otInScope(o);   // แก้ยอดเงินได้ทั้งที่รออนุมัติและที่อนุมัติแล้ว
const otPendingTotal = () => ots.filter(otMayDecide).length;
/* ผู้ดูแลระบบ: เปลี่ยนอัตรา OT ต่อครั้ง (ใช้กับรายการใหม่ · รายการเดิมแก้ทีละรายการด้วย "แก้ยอด") */
function openOtRate() {
  if (currentUser.role !== 'admin') return;
  openModal(`<div class="mh"><h3>อัตรา OT ต่อครั้ง</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ใช้กับ OT ที่ขอหรือมอบหมายหลังจากนี้ · รายการที่บันทึกไว้แล้วคงยอดเดิม (แก้ทีละรายการได้ที่ "แก้ยอด")</p>
    <label class="fl">ยอดเงินต่อครั้ง (บาท)<input id="otRateIn" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${otRate}"></label>
    <div class="err" id="otRateErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveOtRate()">${ic('check', 16, 2)}บันทึก</button></div>`);
  focusLater('otRateIn');
}
async function saveOtRate() {
  const v = ($('otRateIn') as HTMLInputElement).value.trim(), n = Number(v);
  if (v === '' || !Number.isInteger(n) || n < 0 || n > 100000) { $('otRateErr').textContent = 'กรอกจำนวนเต็ม 0–100,000 บาท'; return; }
  try { await api('/overtime/rate', { rate: n }); } catch (e) { $('otRateErr').textContent = e.message; return; }
  otRate = n; closeModal(); toast(`ตั้งอัตรา OT เป็น ${num(n)} บาท/ครั้งแล้ว`); otsYm = ''; renderAll();
}
function openOtAmount(id) {
  const o = ots.find(x => x.id === id); if (!o || !otMayEdit(o)) return;
  openModal(`<div class="mh"><h3>แก้ยอดเงิน OT</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(nameOf(o.user))} · ${isoToDmy(o.date)} · ยอดมาตรฐาน ${num(otRate)} บาท/ครั้ง</p>
    <label class="fl">ยอดเงิน (บาท) <em>*</em><input id="otAmt" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${o.amount}"></label>
    <p class="hint" style="margin:6px 0 0">${o.status === 'approved' ? 'อนุมัติแล้ว — ยอดในเงินเดือนเปลี่ยนทันที และช่างจะได้รับแจ้งว่ายอดถูกปรับ' : 'ยังไม่อนุมัติ — ยอดนี้จะใช้เมื่ออนุมัติ'} · บันทึกประวัติไว้ทุกครั้ง</p>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="otGo" onclick="saveOtAmount('${id}')">บันทึกยอด</button></div>`);
  focusLater('otAmt');
}
async function saveOtAmount(id) {
  const raw = $('otAmt').value.trim(), n = Number(raw);
  if (!raw || !Number.isInteger(n) || n < 0 || n > 100000) { $('otErr').textContent = 'ยอดเงินต้องเป็นจำนวนเต็มบาท 0–100,000'; return; }
  $('otGo').setAttribute('disabled', '');
  if (!await call(`/overtime/${id}/amount`, { amount: n }, 'otErr')) { $('otGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast(`ปรับยอด OT เป็น ${num(n)} บาทแล้ว`); ensureOts(true);
}
function approveAllOt() {
  const list = ots.filter(otMayDecide); if (!list.length) return;
  const tot = list.reduce((a, o) => a + o.amount, 0);
  confirmDo('อนุมัติ OT ทั้งหมด?', `${list.length} รายการ รวม ${num(tot)} บาท — ช่างแต่ละคนจะได้รับการแจ้งเตือน`, async () => {
    let ok = 0;
    for (const o of list) if (await call(`/overtime/${o.id}/decide`, { status: 'approved' }, 'cfErr')) ok++; else break;
    closeModal(); toast(ok === list.length ? `อนุมัติ OT ${ok} รายการแล้ว` : `อนุมัติได้ ${ok} จาก ${list.length} รายการ`); ensureOts(true);
  }, undefined, 'อนุมัติทั้งหมด');
}
function otView() {
  ensureOts();
  const ym = payYm || curYm(), [y, mo] = ym.split('-'), label = new Date(+y, +mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' });
  const pend = ots.filter(o => o.status === 'pending').sort((a, b) => a.date.localeCompare(b.date) || nameOf(a.user).localeCompare(nameOf(b.user), 'th'));
  const done = ots.filter(o => o.status !== 'pending').sort((a, b) => b.date.localeCompare(a.date));
  const sum = (st: string) => ots.filter(o => o.status === st).reduce((a, o) => a + o.amount, 0);
  const card = (o, act) => `<div class="ot-card"><div class="ot-top"><button class="btn link sm" onclick="openTech('${o.user}')"><b>${esc(nameOf(o.user))}</b></button><span class="ot-amt">${num(o.amount)} ฿</span></div>
    <div class="ot-meta">${isoToDmy(o.date)}${o.ticketId ? ` · <button class="btn link sm" onclick="openTicket('${o.ticketId}')">${esc((o.subject || o.ticketId).slice(0, 40))}</button>` : ''}${o.source === 'assigned' ? ' · หัวหน้ามอบหมาย' : ''}</div>
    ${o.note ? `<div class="ot-note">${esc(o.note)}</div>` : ''}
    ${act ? `<div class="row end" style="margin-top:8px"><button class="btn sm" onclick="decideOt('${o.id}','rejected')">ไม่อนุมัติ</button><button class="btn sm" onclick="openOtAmount('${o.id}')">แก้ยอด</button><button class="btn sm primary" onclick="decideOt('${o.id}','approved')">อนุมัติ</button></div>`
      : `<div class="ot-meta">${otTag(o)}${o.decidedBy ? ' · โดย ' + esc(nameOf(o.decidedBy)) : ''}${o.status === 'rejected' && o.decisionNote ? ' · ' + esc(o.decisionNote) : ''}${otMayEdit(o) ? ` · <button class="btn link sm" onclick="openOtAmount('${o.id}')">แก้ยอด</button>` : ''}</div>`}</div>`;
  return `<div class="card paycard"><div class="paynav"><button class="ibtn" onclick="setPayMonth(-1)" aria-label="เดือนก่อน">${ic('back', 20, 2)}</button><b>${label}</b><button class="ibtn" onclick="setPayMonth(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>
    <div class="paysum"><div class="${pend.length ? 'hot' : ''}"><b>${pend.length}</b><span>รออนุมัติ</span></div><div><b>${num(sum('approved'))}</b><span>อนุมัติแล้ว ฿</span></div><div><b>${ots.filter(o => o.status === 'rejected').length}</b><span>ไม่ผ่าน</span></div><div>${currentUser.role === 'admin' ? `<button class="ot-rate" onclick="openOtRate()" title="เปลี่ยนอัตรา OT ต่อครั้ง"><b>${num(otRate)}</b><span>฿ ต่อครั้ง · ${ic('pen', 12, 2)}แก้</span></button>` : `<b>${num(otRate)}</b><span>฿ ต่อครั้ง</span>`}</div></div></div>
    <div class="row" style="margin:16px 0 6px;justify-content:space-between;align-items:center"><h4 class="sec-h" style="margin:0">รออนุมัติ${pend.length ? ` <span class="cnt hot">${pend.length}</span>` : ''}</h4>${ots.some(otMayDecide) ? `<button class="btn sm primary" onclick="approveAllOt()">${ic('check', 15, 2.2)}อนุมัติทั้งหมด</button>` : ''}</div>
    ${pend.length ? `<div class="ot-list">${pend.map(o => card(o, otMayDecide(o))).join('')}</div>` : '<p class="hint" style="margin:8px 0;text-align:center">ไม่มี OT ที่รออนุมัติในเดือนนี้</p>'}
    <div class="row" style="margin:18px 0 6px;justify-content:space-between;align-items:center"><h4 class="sec-h" style="margin:0">ผลที่ตัดสินแล้ว</h4><button class="btn sm primary" onclick="openOtAssign()">${ic('plus', 15, 2)}มอบหมาย OT ให้ช่าง</button></div>
    ${done.length ? `<div class="ot-list">${done.map(o => card(o, false)).join('')}</div>` : '<p class="hint" style="margin:8px 0;text-align:center">ยังไม่มีรายการ</p>'}
    <p class="hint" style="margin:10px 0 0">ครั้งละ ${num(otRate)} บาท · เมื่ออนุมัติหรือไม่อนุมัติ ช่างจะได้รับการแจ้งเตือนในแอป · ยอดนับเฉพาะรายการที่อนุมัติแล้ว</p>`;
}
function payView() {
  ensureClaims(); ensureOts();
  const ym = payYm || curYm(), [y, mo] = ym.split('-'), label = new Date(+y, +mo - 1, 1).toLocaleDateString(loc(), { month: 'long', year: 'numeric' }), rows = payRows(ym);
  const add = (k: (x: any) => number) => rows.reduce((a, x) => a + k(x), 0);
  const tot = { ma: add(x => x.ma.fee), pj: add(x => x.pj.total), sv: add(x => x.sv.fee), ot: add(x => x.ot?.amt || 0), all: add(x => x.total) };
  ensurePayReps(); const wait = payReps.filter(r => !r.leadId && canLeadSign(r.user));
  return `<div class="card paycard"><div class="paynav"><button class="ibtn" onclick="setPayMonth(-1)" aria-label="เดือนก่อน">${ic('back', 20, 2)}</button><b>${label}</b><button class="ibtn" onclick="setPayMonth(1)" aria-label="เดือนถัดไป" ${ym >= curYm() ? 'disabled' : ''}>${ic('right', 20, 2)}</button></div>
    <div class="paysum pay4"><div><b>${num(tot.ma)}</b><span>MA</span></div><div><b>${num(tot.pj)}</b><span>โปรเจกต์</span></div><div><b>${num(tot.sv)}</b><span>งานช่าง/บริการ</span></div><div><b>${num(tot.ot)}</b><span>OT</span></div></div>
    <div class="pay-tot"><span>รวมทั้งทีม (บาท)</span><b>฿${num(tot.all)}</b></div>
    <div class="tblwrap" style="margin-top:12px"><table class="matrix"><thead><tr><th>ช่าง</th><th>MA</th><th>โปรเจกต์</th><th>งานช่าง/บริการ</th><th>OT</th><th>รวม (บาท)</th><th>กม.</th><th>เบิกที่อนุมัติ</th></tr></thead><tbody>
    ${rows.map(x => `<tr><td><button class="btn link sm" onclick="openTech('${x.id}')">${esc(x.name)}</button></td><td>${num(x.ma.fee)}<small> · ${x.ma.jobs.length} งาน</small></td><td>${num(x.pj.total)}<small> · ${x.pjDays} วัน</small></td><td>${num(x.sv.fee)}<small> · ${x.sv.jobs.length} งาน</small></td><td>${num(x.ot?.amt || 0)}<small> · ${x.ot?.n || 0} ครั้ง</small></td><td><b>${num(x.total)}</b></td><td>${num(x.km)}</td><td>${num(claimSum(x.id, ['approved', 'paid']))}</td></tr>`).join('') || '<tr><td colspan="8" class="hint">ไม่มีงานหรือ OT ในเดือนนี้</td></tr>'}</tbody></table></div>
    ${(o => o.length ? `<p class="hint redt" style="margin:8px 0 0">ไม่รวมในตาราง เพราะลงชื่อด้วยบัญชีที่ไม่ใช่ช่าง: ${esc(o.join(' · '))}</p>` : '')(payOutside(ym))}
    ${wait.length ? `<h4 class="sec-h" style="margin:16px 0 6px">รายงานยอดเงินรอเซ็นอนุมัติ <span class="cnt hot">${wait.length}</span></h4><div class="card">${wait.map(r => `<button class="paylist" onclick="openPayReport('${r.id}')"><span><b>${esc(nameOf(r.user))}</b><small>${esc(rngLabel(r.from, r.to))} · ช่างเซ็น ${esc(fmtD(new Date(r.techAt)))}</small></span><span class="paynum">฿${num(r.total)}<small>เปิดและเซ็น</small></span></button>`).join('')}</div>` : ''}
    ${otTeamList()}
    <h4 class="sec-h" style="margin:16px 0 6px">ใบเบิกค่าเดินทางของทีม</h4>${clPanel(true)}
    <div class="row" style="margin-top:12px"><button class="btn sm" onclick="downloadPayCsv(false)">${ic('download', 15, 2)}ส่งออกสรุป (CSV)</button><button class="btn sm" onclick="downloadPayCsv(true)">${ic('download', 15, 2)}ส่งออกรายละเอียดรายงาน (CSV)</button><button class="btn sm" onclick="downloadClaimsCsv()">${ic('download', 15, 2)}ส่งออกใบเบิก (CSV)</button></div>
    <p class="hint" style="margin:8px 0 0">นับตามวันที่ออกใบรายงาน · เบี้ยเลี้ยงเฉพาะงานที่ไปหน้างาน ตามค่า On-site ของแต่ละบริษัท งานที่ไปหลายคนได้เต็มจำนวนทุกคน · กม. ตามที่ช่างกรอกในใบรายงาน</p></div>`;
}
