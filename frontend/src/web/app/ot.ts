/* ---------- OT ของช่าง: ครั้งละ 400 บาท (ยอดตั้งที่ server) · ช่างบันทึกเองจากหน้า "ฉัน" · หัวหน้าทีม/ผู้ดูแลเห็นของช่างทุกคนในหน้าสรุปผล → เบี้ยเลี้ยงช่าง · เดือนเดียวกับ payYm ---------- */
let ots: any[] = [], otsYm = '', otsUser = '', otBusy = false, otRate = 400;
async function ensureOts(force = false) {
  const u = currentUser; if (!u || !isStaff(u)) return;
  const ym = payYm || curYm();
  if (otsUser !== u.id) { otsUser = u.id; ots = []; otsYm = ''; }
  if (!force && (otsYm === ym || otBusy)) return;
  otBusy = true;
  try { const d = await api(`/overtime?ym=${ym}`); ots = d.items; otRate = d.rate; }
  catch { ots = []; }   // ยังไม่ได้รัน migration 023 → แสดงว่าง
  finally { otBusy = false; otsYm = ym; myOt.ym = ''; }   // ยอดรวมเดือนนี้บนหน้า ฉัน โหลดใหม่ด้วย
  renderAll(); if (sheetStack.length) renderSheet();
}
/* นับเป็นเงินเฉพาะ OT ที่อนุมัติแล้ว (pending = รออนุมัติ · rejected = ไม่ผ่าน) */
const otOf = (uid: string) => { const l = ots.filter(o => o.user === uid && o.status === 'approved'); return { n: l.length, amt: l.reduce((a, o) => a + o.amount, 0), pend: ots.filter(o => o.user === uid && o.status === 'pending').length }; };
const OT_ST = { pending: 'รออนุมัติ', approved: 'อนุมัติแล้ว', rejected: 'ไม่ผ่าน' };
const otTag = o => `<span class="tag ${o.status === 'approved' ? 'ok' : o.status === 'rejected' ? 'no' : ''}">${OT_ST[o.status]}${o.source === 'assigned' ? ' · หัวหน้ามอบหมาย' : ''}</span>`;
const otDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
function otCard() {
  ensureOts();
  const me = currentUser, mine = ots.filter(o => o.user === me.id), s = otOf(me.id);
  const rows = mine.map(o => `<div class="paylist"><span><b>${otDay(o.date)}${o.ticketId ? ' · ' + esc(o.subject || o.ticketId) : ''}</b>${o.note ? `<small>${esc(o.note)}</small>` : ''}<small>${otTag(o)}${o.status === 'rejected' && o.decisionNote ? ' · ' + esc(o.decisionNote) : ''}</small></span><span class="paynum">${num(o.amount)} ฿${o.status === 'pending' ? `<small><button class="btn link sm" onclick="deleteOt('${o.id}')">ยกเลิกคำขอ</button></small>` : ''}</span></div>`).join('');
  return `<h4 class="sec-h">OT (฿${num(otRate)} ต่อครั้ง)</h4><div class="card paycard">
    <button class="btn primary block" onclick="openOtForm()">${ic('clock', 18, 2)}ขอ OT</button>
    <p class="hint" style="margin:10px 0 0;text-align:center"><b>${s.n}</b> ครั้ง · <b>${num(s.amt)}</b> บาท${s.pend ? ` · รออนุมัติ <b>${s.pend}</b>` : ''}</p>
    ${rows ? `<div class="paylist-box">${rows}</div>` : ''}
    <p class="hint" style="margin:8px 0 0">หัวหน้าทีมอนุมัติและแจ้งผลให้ · หัวหน้ามอบหมาย OT ให้จะขึ้นที่นี่และนับยอดทันที</p></div>`;
}
function openOtForm(ticketId = '') {
  const u = currentUser; if (u.role !== 'technician') return;
  const mine = visibleTickets(u).filter(t => techsOf(t).includes(u.id) || t.report?.by === u.id).sort((a, b) => +new Date(b.history[0].at) - +new Date(a.history[0].at)).slice(0, 40), today = new Date().toLocaleDateString('sv');
  openModal(`<div class="mh"><h3>ขอ OT</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ครั้งละ ${num(otRate)} บาท · ส่งให้หัวหน้าทีมอนุมัติ</p>
    <label class="fl">วันที่ทำ OT <em>*</em><input id="otDate" type="date" value="${today}" max="${today}"></label>
    <label class="fl">งานที่เกี่ยวข้อง (ไม่ผูกก็ได้)<select id="otTicket"><option value="">— ไม่ผูกกับงาน —</option>${mine.map(t => `<option value="${t.id}" ${t.id === ticketId ? 'selected' : ''}>${t.id} · ${esc(t.subject.slice(0, 40))} · ${esc(custName(t.customer))}</option>`).join('')}</select></label>
    <label class="fl">หมายเหตุ<input id="otNote" maxlength="300" placeholder="เช่น แก้ระบบหลังเลิกงานถึง 21:00"></label>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="otGo" onclick="submitOt()">ส่งคำขอ OT</button></div>`);
}
async function submitOt() {
  const date = $('otDate').value; if (!date) { $('otErr').textContent = 'เลือกวันที่'; return; }
  $('otGo').setAttribute('disabled', '');
  const d = await call('/overtime', { date, ticketId: $('otTicket').value, note: $('otNote').value.trim() }, 'otErr');
  if (!d) { $('otGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast('ส่งคำขอ OT แล้ว — รอหัวหน้าทีมอนุมัติ');
  payYm = date.slice(0, 7) > curYm() ? curYm() : date.slice(0, 7);
  ensureOts(true);
}
/* หัวหน้าทีม/ผู้ดูแลมอบหมาย OT ให้ช่าง (เช่น เข้าออฟฟิศวันหยุด) · อนุมัติทันที · หัวหน้าทีมเลือกได้เฉพาะช่างในทีมตัวเอง */
function openOtAssign() {
  const u = currentUser; if (!isManager(u)) return;
  const list = techs().filter(t => u.role === 'admin' || (!!u.team && t.team === u.team)), today = new Date().toLocaleDateString('sv');
  openModal(`<div class="mh"><h3>มอบหมาย OT ให้ช่าง</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ยอดมาตรฐานครั้งละ ${num(otRate)} บาท (ปรับได้) · นับยอดทันที และแจ้งช่าง</p>
    <label class="fl">ช่าง <em>*</em><select id="otaUser"><option value="">— เลือกช่าง —</option>${list.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>
    <label class="fl">วันที่ทำ OT <em>*</em><input id="otaDate" type="date" value="${today}"></label>
    <label class="fl">ยอดเงิน (บาท)<input id="otaAmt" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${otRate}"></label>
    <label class="fl">เหตุผล / งานที่ให้ทำ <em>*</em><input id="otaNote" maxlength="300" placeholder="เช่น เข้าออฟฟิศวันหยุด ย้ายเครื่องลูกค้า"></label>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="otGo" onclick="submitOtAssign()">มอบหมาย OT</button></div>`);
}
async function submitOtAssign() {
  const user = $('otaUser').value, date = $('otaDate').value, note = $('otaNote').value.trim(), amt = Number($('otaAmt').value);
  const err = !user ? 'เลือกช่าง' : !date ? 'เลือกวันที่' : !Number.isInteger(amt) || amt < 0 || amt > 100000 ? 'ยอดเงินต้องเป็นจำนวนเต็มบาท 0–100,000' : !note ? 'ระบุเหตุผลหรืองานที่ให้ทำ' : '';
  if (err) { $('otErr').textContent = err; return; }
  $('otGo').setAttribute('disabled', '');
  const d = await call('/overtime', { user, date, note, amount: amt }, 'otErr');
  if (!d) { $('otGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast(`มอบหมาย OT ให้ ${nameOf(user)} แล้ว`);
  payYm = date.slice(0, 7) > curYm() ? curYm() : date.slice(0, 7);
  ensureOts(true);
}
async function decideOt(id, status) {
  if (status === 'approved') { if (await call(`/overtime/${id}/decide`, { status }, '')) { toast('อนุมัติ OT แล้ว'); ensureOts(true); } return; }
  openModal(`<div class="mh"><h3>ไม่อนุมัติ OT</h3>${xbtn()}</div>
    <label class="fl">เหตุผล <em>*</em><input id="otRej" maxlength="300" placeholder="เช่น ไม่ตรงกับตารางงานของวันนั้น"></label>
    <div class="err" id="otErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary danger-btn" onclick="rejectOt('${id}')">ไม่อนุมัติ</button></div>`);
}
async function rejectOt(id) {
  const note = $('otRej').value.trim(); if (!note) { $('otErr').textContent = 'ต้องระบุเหตุผล'; return; }
  if (!await call(`/overtime/${id}/decide`, { status: 'rejected', note }, 'otErr')) return;
  closeModal(); toast('ไม่อนุมัติ OT แล้ว'); ensureOts(true);
}
function deleteOt(id) {
  confirmDo('ลบ OT นี้?', 'รายการ OT และยอดเงินจะถูกลบ', async () => {
    if (!await call(`/overtime/${id}/delete`, {}, 'cfErr')) return;
    closeModal(); toast('ลบ OT แล้ว'); ensureOts(true);
  });
}
/* รายการ OT ของทีม (หัวหน้าทีม/ผู้ดูแล): ใครทำวันไหน งานอะไร เท่าไร */
function otTeamList() {
  const list = ots.slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.date.localeCompare(a.date) || nameOf(a.user).localeCompare(nameOf(b.user), 'th'));
  const me = currentUser, mayDecide = o => o.status === 'pending' && (me.role === 'admin' || (!!me.team && users[o.user]?.team === me.team));
  return `<div class="row" style="margin:16px 0 6px;justify-content:space-between;align-items:center"><h4 class="sec-h" style="margin:0">OT ของทีม (฿${num(otRate)} ต่อครั้ง)</h4><button class="btn sm primary" onclick="openOtAssign()">${ic('plus', 15, 2)}มอบหมาย OT ให้ช่าง</button></div>` + (list.length
    ? `<div class="tblwrap"><table class="matrix"><thead><tr><th>วันที่</th><th>ช่าง</th><th>งาน / เหตุผล</th><th>สถานะ</th><th>บาท</th><th></th></tr></thead><tbody>
    ${list.map(o => `<tr><td>${otDay(o.date)}</td><td><button class="btn link sm" onclick="openTech('${o.user}')">${esc(nameOf(o.user))}</button></td><td>${o.ticketId ? `<button class="btn link sm" onclick="openTicket('${o.ticketId}')">${esc((o.subject || o.ticketId).slice(0, 30))}</button> ` : ''}${esc(o.note || '')}</td><td>${otTag(o)}${o.status === 'rejected' && o.decisionNote ? `<small> ${esc(o.decisionNote)}</small>` : ''}</td><td><b>${num(o.amount)}</b></td><td>${mayDecide(o) ? `<button class="btn sm primary" onclick="decideOt('${o.id}','approved')">อนุมัติ</button> <button class="btn sm" onclick="decideOt('${o.id}','rejected')">ไม่อนุมัติ</button>` : ''}${me.role === 'admin' ? ` <button class="btn link sm" onclick="deleteOt('${o.id}')">ลบ</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="hint" style="margin:8px 0;text-align:center">ไม่มี OT ในเดือนนี้</p>');
}
