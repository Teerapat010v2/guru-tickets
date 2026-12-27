/* ---- บังคับส่งอีเมลหลังจบงาน ---- */
let modalLock = false, gateChecked = false;
/* งานบริการ (แอดมิน/หัวหน้าทีมสั่ง) ไม่บังคับส่งอีเมลยืนยัน — ส่งเองได้ถ้าต้องการ */
const mailRequired = t => tkCatOf(t) !== 'service';
const pendingMail = u => (mailGateOn && u && isStaff(u) ? tickets.filter(t => t.report && !t.report.mailedAt && mailRequired(t) && (isManager(u) || t.report.by === u.id || t.assignee === u.id)) : []);
const myPendingMail = u => pendingMail(u).filter(t => t.report.by === u.id || t.assignee === u.id);
/* หน้าต่างบังคับส่งอีเมล: กดส่งไม่ได้ (เช่น ไม่มีอินเทอร์เน็ต) → "ส่งทีหลัง" ได้ 3 ครั้งต่องาน ครั้งละ 30 นาที · แบนเนอร์ค้างส่งยังอยู่ตลอด */
const MD_KEY = 'mail-defer';
const mailDefers = (): Record<string, { n: number; until: number }> => store.get(MD_KEY, {});
const mailDeferred = (id: string) => (mailDefers()[id]?.until || 0) > Date.now();
const mailDeferLeft = (id: string) => 3 - (mailDefers()[id]?.n || 0);
function mailLater(id: string) {
  if (mailDeferLeft(id) <= 0) return;
  const d = mailDefers(); d[id] = { n: (d[id]?.n || 0) + 1, until: Date.now() + 30 * 60000 };
  store.set(MD_KEY, d); modalLock = false; closeModal(); toast('ส่งทีหลังได้ — จะเตือนอีกครั้งใน 30 นาที'); setTimeout(mailGateSoon, 30 * 60000 + 1000); renderAll();
}
function mailGate(listAll = false) {
  const u = currentUser, mine = myPendingMail(u);
  if (!u || !mailGateOn) return;
  if (listAll || !mine.length) {
    const all = pendingMail(u); if (!all.length) return;
    openModal(`<div class="mh"><h3>ค้างส่งอีเมลยืนยัน (${all.length})</h3>${xbtn()}</div><div class="list">${all.map(t => `<div class="trow"><div class="tr-m"><b>${esc(t.subject)}</b><small>${t.id} · ${esc(custName(t.customer))} · ${esc(nameOf(t.report.by))}</small></div><button class="btn sm primary" onclick="closeModal();sendConfirmMail('${t.id}')">ส่ง</button></div>`).join('')}</div>`);
    return;
  }
  const ready = mine.filter(x => !mailDeferred(x.id)); if (!ready.length) return;
  const t = ready[0], hasTo = !!(isMAJob(t) || users[t.history[0]?.by]?.email || Object.values(users).some(x => x.role === 'customer' && x.customer === t.customer && x.approver && x.email) || customers[t.customer]?.email);
  modalLock = true;
  if (isPhone()) prefetchMailPdf(t.id).catch(() => {});   // เตรียม PDF ไว้ก่อน ให้ปุ่มส่งเรียกหน้าต่างแชร์ได้ทันที (ดู mailPdfCache)
  openModal(`<div class="mh"><h3 class="redt">ต้องส่งอีเมลยืนยันก่อน</h3></div>
    <p class="hint">งาน ${t.id} · ${esc(t.subject)} เสร็จแล้ว — ต้องส่งใบรายงานถึงลูกค้าทุกครั้ง ระบบแนบ PDF ภาษาอังกฤษให้อัตโนมัติ${ready.length > 1 ? `<br><b>ยังค้างอีก ${ready.length - 1} งาน</b>` : ''}</p>
    ${hasTo ? `<button class="btn big alert block" onclick="sendConfirmMail('${t.id}')">${ic('send', 16, 2)}ส่งอีเมลยืนยัน</button>
    <p class="hint" style="margin:12px 0 0;text-align:center"><a class="lnk" onclick="sendPlain('${t.id}')">สร้าง PDF ไม่ได้? ส่งโดยไม่แนบไฟล์</a></p>${mailDeferLeft(t.id) > 0 ? `<p class="hint" style="margin:8px 0 0;text-align:center"><a class="lnk" onclick="mailLater('${t.id}')">ส่งทีหลัง (เตือนอีกใน 30 นาที · เหลือ ${mailDeferLeft(t.id)} ครั้ง)</a></p>` : ''}` : `<p class="err">ไม่พบอีเมลผู้รับของงานนี้ ให้หัวหน้าทีมใส่อีเมลของลูกค้าก่อน</p>
    <button class="btn block" onclick="markMailed('${t.id}')">ยืนยันว่าแจ้งลูกค้าทางช่องทางอื่นแล้ว</button>`}`);
}
function mailGateSoon() {
  const u = currentUser;
  if (!u || modalLock || !mailGateOn || $('modal').classList.contains('open') || $('doc').classList.contains('open') || !myPendingMail(u).some(t => !mailDeferred(t.id))) return;
  mailGate();
}
/* ตัวช่วยเปิด Outlook: ติดตั้งครั้งเดียวต่อเครื่อง (ไม่ต้องเป็นผู้ดูแลระบบ) — ไฟล์ติดตั้งประกอบจาก /outlook-helper/outlook.ps1 + install.template.cmd */
function helperModal(id, why = '') {
  openModal(`<div class="mh"><h3>เปิด Outlook ไม่ได้</h3>${modalLock ? '' : xbtn()}</div>
    <p class="hint">${why === 'embedded' ? EMBEDDED_MSG : 'Outlook ไม่ตอบสนองภายใน 12 วินาที: เครื่องนี้อาจยังไม่ได้ติดตั้งตัวช่วย Outlook (ใช้กับ Outlook แบบ Desktop) หรือเบราว์เซอร์ยังไม่ได้รับอนุญาตให้เปิดโปรแกรม (ถามแล้วให้กด "เปิด" และติ๊ก "จำไว้") — ใช้ Outlook เว็บไปก่อนได้ หรือติดตั้งตัวช่วย (ครั้งเดียว) แล้วกด "ส่งอีเมลยืนยัน" อีกครั้ง'}</p>
    <p class="hint" style="margin-top:8px">ใช้ได้เลยโดยไม่ต้องติดตั้ง: ดาวน์โหลดร่างอีเมล (.eml) แล้วดับเบิลคลิก จะเปิดในโปรแกรม Outlook แบบ Classic พร้อมผู้รับและไฟล์แนบ</p>
    <div class="row end"><button class="btn link" onclick="useOutlookWeb('${id}')">Outlook เว็บ</button><button class="btn" onclick="markMailed('${id}')">Outlook เปิดร่างแล้ว</button>${why === 'embedded' ? '' : '<button class="btn" onclick="installHelper()">ติดตั้งตัวช่วย</button>'}<button class="btn primary" onclick="useOutlookEml('${id}')">${ic('download', 16, 2)}เปิดใน Outlook (ไฟล์ .eml)</button></div>`);
}
/* ตัวช่วย Outlook: ตรวจว่าติดตั้งแล้วและเป็นรุ่นล่าสุดหรือยัง · ยังไม่มี → ติดตั้งให้ครั้งเดียว แล้วทำงานต่อเอง
   ตรวจ: ขอรหัสครั้งเดียวจาก server → เปิด guru-outlook://ping → ตัวช่วยเรียกกลับ server พร้อมเลขรุ่น → หน้าเว็บเห็นผล (ไม่ตอบ = ยังไม่ติดตั้งหรือเป็นรุ่นเก่า)
   ติดตั้ง: เว็บสั่งรันโปรแกรมบนเครื่องเองไม่ได้ จึงดาวน์โหลดตัวติดตั้งให้เปิดหนึ่งครั้ง — ตัวติดตั้งเรียกกลับ server เมื่อเสร็จ หน้าเว็บจับได้และแสดงปุ่มทำต่อ
   shortcut: ผลตรวจจำไว้ในเบราว์เซอร์นี้ (ถ้าถอนตัวช่วยทีหลัง ตัวตรวจการเปิดจริงจะเตือนและเสนอติดตั้งใหม่) · ตัวช่วยรุ่นเก่า (v1) ไม่รู้จัก ping จะขึ้นกล่องแจ้งผิดพลาดหนึ่งครั้ง */
// หน้าต่างเบราว์เซอร์ในแอป Claude (Electron) ส่งลิงก์ guru-outlook:// ให้ Windows ไม่ได้ — รู้ล่วงหน้าไม่ต้องรอ 12 วินาที
const EMBEDDED = /Electron|Claude\//.test(navigator.userAgent);
const EMBEDDED_MSG = 'เบราว์เซอร์ที่ใช้อยู่ตอนนี้ (หน้าต่างในแอป Claude) เปิดโปรแกรมบน Windows ไม่ได้ — เปิดหน้านี้ใน Edge หรือ Chrome แล้วกดอีกครั้ง หรือใช้ Outlook เว็บไปก่อน';
const HELPER_VERSION = 12;   // ต้องเท่ากับ $HelperVersion ใน public/outlook-helper/outlook.ps1
// ตัวช่วยติดตั้งต่อเครื่อง (ไม่ใช่ต่อบัญชี) → จำผลไว้ต่อเบราว์เซอร์ · อ่านค่าเดิมที่เคยจำแยกตามบัญชีด้วย
const helperKey = () => 'gitsd-helper-v';
const helperV = () => Math.max(+store.get(helperKey(), 0), +store.get(`gitsd-helper-v-${currentUser?.id}`, 0));
const helperCached = () => helperV() >= HELPER_VERSION;
const helperSeen = () => helperV() > 0;   // เคยเปิดผ่านตัวช่วยได้ (รุ่นใดก็ได้) บนเบราว์เซอร์นี้
const helperAck = () => location.origin + '/api/helper/ack';
async function helperWait(t, ms, every = 600) {
  for (const end = Date.now() + ms; Date.now() < end;) {
    await new Promise(r => setTimeout(r, every));
    try { const { v } = await api(`/helper/status?t=${t}`); if (v != null) return v; } catch { return null; }   // รหัสหมดอายุ/ออกจากระบบ = เลิกรอ
  }
  return null;
}
async function helperCheck() {
  const t = (await api('/helper/nonce')).t;
  location.href = `guru-outlook://ping?cb=${encodeURIComponent(helperAck())}&t=${t}`;
  const v = await helperWait(t, 4000);
  if (v != null && v >= HELPER_VERSION) store.set(helperKey(), v);
  return v;
}
let helperThen = null;
async function installHelper(then = null) {
  try {
    const t = (await api('/helper/nonce')).t;
    const get = u => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(u); return r; });
    const enc = b64(new Uint8Array(await (await get('outlook-helper/outlook.ps1')).arrayBuffer())), tpl = (await (await get('outlook-helper/install.template.cmd')).text()).replace(/\r?\n/g, '\r\n');
    // ต่อท้ายไฟล์ชั่วคราวทีละบรรทัด — ห้ามรวมในตัวแปรเดียว: cmd รับบรรทัดได้ 8191 ตัวอักษร (เกิน = "The input line is too long" ไม่ได้ติดตั้งอะไรเลย)
    const chunks = enc.match(/.{1,3000}/g).map(c => `>>"%T%" echo ${c}`).join('\r\n');
    const ping = `powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%D%\\outlook.ps1" "guru-outlook://ping?cb=${encodeURIComponent(helperAck())}&t=${t}"`;
    saveBlob(new Blob([tpl.replace('__CHUNKS__', chunks).replace('__PING__', ping)], { type: 'application/octet-stream' }), 'install-guru-outlook.cmd');
    helperThen = then;
    openModal(`<div class="mh"><h3>ติดตั้งตัวช่วย Outlook</h3>${modalLock ? '' : xbtn()}</div>
      <p class="hint">ดาวน์โหลดไฟล์ <b>install-guru-outlook.cmd</b> แล้ว — เปิดไฟล์นั้นหนึ่งครั้ง หน้านี้จะตรวจเองเมื่อติดตั้งเสร็จ</p>
      <p class="hint" style="margin-top:6px"><b>ถ้ามีกล่องเตือน (มักโดนบล็อกตรงนี้):</b><br>① Edge บอก "ไม่ค่อยมีคนดาวน์โหลด" → กด ⋯ ข้างไฟล์ › <b>เก็บไว้ (Keep)</b> › <b>เก็บไว้ต่อไป (Keep anyway)</b><br>② Windows ขึ้นจอสีฟ้า "Windows protected your PC" → กด <b>More info</b> › <b>Run anyway</b><br>③ หน้าต่างสีดำขึ้นแล้วปิดเอง = ติดตั้งเสร็จ (ไม่ต้องเป็นผู้ดูแลระบบ)</p>
      <p class="hint" id="hpWait" role="status">กำลังรอการติดตั้ง…</p><div class="row end" id="hpBtns">${modalLock ? '' : '<button class="btn" onclick="closeModal()">ข้าม</button>'}</div>`);
    const v = await helperWait(t, 180000, 1500);
    if (!$('hpWait')) return;   // ผู้ใช้ปิดหน้าต่างไปแล้ว
    if (v == null) { $('hpWait').textContent = 'ยังไม่พบการติดตั้ง — เปิดไฟล์ที่ดาวน์โหลดแล้วลองใหม่ที่หน้า "ฉัน" › ตัวช่วย Outlook'; return; }
    store.set(helperKey(), v);
    $('hpWait').textContent = `ติดตั้งตัวช่วย Outlook แล้ว (รุ่น ${v})`;
    $('hpBtns').innerHTML = helperThen ? '<button class="btn primary" onclick="helperContinue()">ทำต่อ</button>' : modalLock ? '<button class="btn primary" onclick="helperContinue()">ทำต่อ</button>' : '<button class="btn primary" onclick="closeModal()">ปิด</button>';
  } catch { toast('ดาวน์โหลดตัวติดตั้งไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
// ต้องกดปุ่มเอง (ไม่เปิด Outlook เองหลังรอนาน): เบราว์เซอร์ยอมให้เปิดโปรแกรมภายนอกเฉพาะตอนมีการกดล่าสุด
function helperContinue() { const f = helperThen; helperThen = null; closeModal(); if (f) f(); else if (modalLock) mailGate(); }
// หน้า "ฉัน" › ตัวช่วย Outlook: ตรวจ แล้วติดตั้งให้ถ้ายังไม่มี/เป็นรุ่นเก่า
async function helperSetup() {
  if (EMBEDDED) return toast('เบราว์เซอร์นี้ (แอป Claude) ตรวจ/ติดตั้งตัวช่วย Outlook ไม่ได้ — เปิด Guru ใน Edge หรือ Chrome', 6000);
  toast('กำลังตรวจตัวช่วย Outlook…', 4000);
  let v = null; try { v = await helperCheck(); } catch { /* ออฟไลน์ */ }
  if (v != null && v >= HELPER_VERSION) return toast(`ตัวช่วย Outlook ติดตั้งแล้ว (รุ่น ${v}) ใช้งานได้`, 4000);
  installHelper();
}
function useOutlookEml(id) { const l = modalLock; modalLock = false; closeModal(); modalLock = l; sendConfirmMail(id); }
function useOutlookWeb(id) { const l = modalLock; modalLock = false; closeModal(); modalLock = l; sendConfirmMail(id, true); }
const SUPPORT_CC = 'Support@guru-itsolution.com';   // ทุกเมลใบรายงานส่งสำเนาให้ฝ่ายสนับสนุน
// ผู้รับฝั่งลูกค้า: งานแจ้งเหตุ → ผู้แจ้ง · งาน MA → Contact Person (ไม่มี → อีเมลบริษัท)
function customerRecipients(tk) {
  const ru = users[tk.history[0]?.by], reporter = ru?.role === 'customer' ? ru.email : '';   // ผู้แจ้งต้องเป็นลูกค้า (ทีมงาน/บอทเปิดงานแทน = ใช้อีเมล Contact Person/บริษัท)
  const apprs = Object.values(users).filter(u => u.role === 'customer' && u.customer === tk.customer && u.approver && !u.removed && u.email).map(u => u.email);
  // งาน MA / งานที่ทีมเปิด: อีเมลบริษัทลูกค้า + Contact Person ทุกคน (เดิมใช้อีเมลบริษัทเฉพาะตอนไม่มี Contact Person)
  return [...new Set(isMAJob(tk) || !reporter ? [...splitEmails(customers[tk.customer]?.email), ...apprs.map(e => e.toLowerCase())] : [reporter])];
}
function mailDraft(id) {
  const tk = tickets.find(x => x.id === id), r = tk?.report;
  if (!r) return null;
  const to = customerRecipients(tk);
  if (!to.length) { toast('ไม่พบอีเมลผู้รับของงานนี้'); return null; }
  const mt = (v) => String(v).split(' · ')[0].replace(/ตรวจเช็[กค]\s*MA\b/g, 'IT Maintenance Service').replace(/\bMA\b/g, 'IT Maintenance Service').replace(/ตรวจเช็[กค]/g, 'Inspection');  // ในอีเมลไม่ใช้คำย่อ MA
  // เนื้อความแบบทางการ สั้นกระชับ: รายละเอียดอยู่ใน PDF ที่แนบ · คำลงท้าย/ลายเซ็นใช้ของ Outlook ของแต่ละคน
  // ข้อมูล "สิ่งที่ทำ" ดึงจากฟอร์มที่ช่างติ๊ก (checklist): อุปกรณ์ที่ติ๊ก, จำนวนเครื่องผู้ใช้ + งานที่ทำ, หมายเหตุ
  const c = r.checklist, L = String.fromCharCode(10);
  const pd = tk.plan ? tk.plan.date.split('-').map(Number) : null, rd = new Date(r.at);
  const [yy, mm, dd] = pd || [rd.getFullYear(), rd.getMonth() + 1, rd.getDate()];
  const when = `${EN_DAYS[new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay()]}, ${dd} ${EN_MONTHS[mm - 1]} ${yy}${tk.plan ? ` (${tk.plan.from}–${tk.plan.to})` : ''}`;
  const done: string[] = [], remarks: string[] = [];
  if (c) {
    const hw = (c.hw || []).filter(x => x.ok);
    if (hw.length) done.push(`Equipment inspected: ${hw.map(x => x.item).join(', ')}`);
    const pcs = c.pc || [], n = pcs.length;
    if (n) {
      const ops = [['disk', 'disk cleanup'], ['win', 'Windows updates'], ['virus', 'virus scan']].map(([k, l]) => [l, pcs.filter(x => x[k]).length]).filter(o => o[1] > 0)
        .map(([l, k]) => k === n ? l : `${l} ${k} of ${n}`);
      done.push(`User computers serviced: ${n}${ops.length ? ` (${ops.join(', ')})` : ''}`);
    }
    (c.hw || []).filter(x => x.note).forEach(x => remarks.push(`${x.item}: ${x.note}`));
    if (c.notes) remarks.push(c.notes);
    if (r.summary && r.summary !== c.notes) remarks.push(r.summary);
  } else if (r.summary) done.push(r.summary);
  const latinN = v => !!v && /^[\x20-\x7E]+$/.test(v), engNames = techsOf(tk).map(x => { const u = users[x]; return u?.engName || [u?.name].find(latinN) || u?.name || u?.nick; }).filter(Boolean);   // ชื่อจริง (อังกฤษถ้ามี) ไม่ใช้ชื่อเล่น
  const body = [`Dear ${enCust(tk.customer)} Team,`, '',
    'Thank you for choosing Guru IT Solution. Our engineer has completed the service below. A signed copy of the service report is attached as a PDF for your records.', '',
    `Service: ${mt(tk.subject)}`, `Date: ${when}`, ...(engNames.length ? [`${engNames.length > 1 ? 'Engineers' : 'Engineer'}: ${engNames.join(', ')}`] : []), `Report No.: ${r.no}`, '',
    ...(done.length ? ['Work performed', ...done.map(d => (/^[A-Za-z][A-Za-z ]+:\s/.test(d) ? d : `Summary: ${d}`)), ''] : []),
    ...(remarks.length ? ['Remarks', ...remarks.map((x, k) => (/^[A-Za-z][A-Za-z .\/]{1,28}:\s/.test(x) ? x : `Note ${k + 1}: ${x}`)), ''] : []),
    'If anything in this report looks incorrect, simply reply to this email and we will follow up.'].join(L);
  return { to: to.join(','), cc: SUPPORT_CC, subject: `Service Report ${r.no} — ${mt(tk.subject)}`, body };
}
const mailQuery = d => `to=${encodeURIComponent(d.to)}&cc=${encodeURIComponent(d.cc)}&subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
function mailtoReport(id) { const d = mailDraft(id); if (d && isPhone()) d.body += '\n' + phoneSig(); if (d) location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`; }
function outlookWebReport(id) { const d = mailDraft(id); if (d) window.open(`https://outlook.office.com/mail/deeplink/compose?${mailQuery(d)}`, '_blank', 'noopener'); }
/* คำเชิญนัดหมายเมื่อมอบหมายงาน / วางนัด: อังกฤษ ตามรูปแบบเมลนัดหมายที่หัวหน้าส่งให้ลูกค้าเดิม (ผู้รับผิดชอบ สถานที่ แผนที่ เวลา รายละเอียดงาน)
   มีวันเวลา → คำเชิญนัดหมายใน Outlook (ผู้เข้าร่วมหลัก = ลูกค้า + ช่าง · เสริม = Support) · ยังไม่มีวันเวลา → ร่างอีเมลแจ้งว่าใครรับผิดชอบ · ผู้ใช้กดส่งเอง
   shortcut: Windows ใช้ตัวช่วย Outlook (ต้องติดตั้งรุ่นใหม่) · เครื่องอื่นเปิดร่างอีเมลธรรมดา (mailto) ไม่เป็นคำเชิญนัดหมาย */
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ordinalEn = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
/* รูปแบบตามเมลนัด MA ที่ทีมส่งลูกค้าเดิม: "Friday 27th    Full-day visit  (Head Office)    |    Engineer Name is Gun" + Google map
   ผู้ส่ง = Support (ส่งจากกล่อง Support) · ถึง = ลูกค้า · สำเนา = ช่างทุกคนในงาน (ไม่มีอีเมลลูกค้า → ส่งถึงช่างแทน) */
function inviteDraft(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !tk.assignee) return null;
  const ids = [tk.assignee, ...techsOf(tk).filter(x => x !== tk.assignee)];
  const side = customerRecipients(tk).filter(Boolean);
  const techMails = [...new Set(ids.map(x => users[x]?.email).filter(Boolean))].filter(e => !side.includes(e));
  const to = side.length ? side : techMails, cc = side.length ? techMails : [], noCust = !side.length;   // ถึง = ลูกค้า · สำเนา = ช่าง (ไม่มีอีเมลลูกค้า = ส่งถึงช่างอย่างเดียว และเตือนก่อนส่ง)
  if (!to.length) { toast('ไม่พบอีเมลผู้รับของงานนี้'); return null; }
  const s = siteOf(tk), p = tk.plan, ma = isMAJob(tk), co = enCust(tk.customer);   // เมลภาษาอังกฤษ: ชื่อบริษัทภาษาอังกฤษ
  const nameCase = n => /^[A-Z][A-Z .'-]*$/.test(n) ? n.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, q, ch) => q + ch.toUpperCase()) : n;   // GUN → Gun
  const latin = v => !!v && /^[\x20-\x7E]+$/.test(v), engs = ids.map(x => { const u = users[x]; return u?.engName || [u?.name].find(latin) || u?.name || u?.nick; }).filter(Boolean).map(nameCase);   // ชื่อจริง (อังกฤษถ้ามี) ไม่ใช้ชื่อเล่น   // ชื่อเล่น (ภาษาอังกฤษ) ก่อน
  const [y, m, d] = p ? p.date.split('-').map(Number) : [0, 0, 0];
  const mins = hm => { const [h, mi] = hm.split(':').map(Number); return h * 60 + mi; };
  const placeName = [s && s.name !== 'ที่ตั้งหลัก' ? s.name : '', tk.location].filter(Boolean).join(' – ');   // ไม่ใส่คำว่า "ที่ตั้งหลัก" ในเมลภาษาอังกฤษ
  const place = [placeName, realAddr(s)].filter(Boolean).join(', ');
  const map = s ? siteMap(s) : '';
  const SV = { printer: 'printer and scanner support', network: 'network and Wi-Fi support', account: 'user account and email support', install: 'software and equipment installation', repair: 'hardware repair', cctv: 'CCTV camera installation and service', other: 'IT support' };
  const service = ma ? 'IT Maintenance (MA)' : (SV[tk.category] || SV.other).replace(/^./, c => c.toUpperCase());
  const timeText = p ? `${p.from} – ${p.to}${mins(p.to) - mins(p.from) >= 420 ? ' (full day)' : ''}` : '';
  const dateText = p ? `${EN_DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${ordinalEn(d)} ${EN_MONTHS[m - 1]} ${y}` : 'To be confirmed';
  const engList = engs.length > 1 ? `${engs.slice(0, -1).join(', ')} and ${engs.at(-1)}` : engs[0] || '-';
  const intro = ma ? 'We would like to inform you that our engineer will visit your office for the regular IT Maintenance service as scheduled below.'
    : `We would like to inform you that our engineer will visit your office to provide ${SV[tk.category] || SV.other} as scheduled below.`;
  const body = [co ? `Dear ${co} Team,` : 'Dear Valued Customer,', '', intro, '',
    `Date: ${dateText}`, ...(p ? [`Time: ${timeText}`] : []), `Service: ${service}`, `${engs.length > 1 ? 'Engineers' : 'Engineer'}: ${engList}`, ...(place ? [`Location: ${place}`] : []),
    ...(map ? ['', `Google Maps: ${map}`] : []), '',
    p ? 'If the proposed schedule is not convenient, please let us know an alternative date and time and we will be glad to rearrange.' : 'We will confirm the exact date and time shortly.'].join('\n');
  return { to: to.join(','), cc: cc.join(','), noCust, body, start: p ? `${p.date}T${p.from}` : '', end: p ? `${p.date}T${p.to}` : '', location: place.slice(0, 250),
    subject: `${ma ? 'IT Maintenance Visit' : 'IT Service Visit'} – ${co}${p ? ` – ${d} ${EN_MONTHS[m - 1]} ${y}` : ''}` };
}
/* หลังมอบหมาย / วางนัด / ส่งเมลซ้ำ: อีเมลของระบบพร้อม (ตั้ง SMTP แล้วและล็อกอินผ่าน) → ระบบส่งคำเชิญนัดหมายถึงลูกค้า+ช่างเอง ไม่ต้องกดอะไร ไม่ต้องติดตั้งอะไร
   ยังไม่พร้อม หรือยังไม่มีวันเวลา → เปิดหน้าต่างให้เปิดร่างใน Outlook เหมือนเดิม (ตัวช่วย Outlook / Outlook เว็บ) */
/* รูปแบบเมลนัดหมาย: ปกติ (อีเมลธรรมดา) / มีทติ้ง (คำเชิญนัดประชุมลงปฏิทิน Outlook) · จำค่าที่เลือกล่าสุดไว้ในเครื่อง */
let inviteKind: 'mail' | 'meeting' = (() => { try { return localStorage.getItem('inviteKind') === 'meeting' ? 'meeting' : 'mail'; } catch { return 'mail'; } })();
const inviteKindPick = () => `<div class="pm-list" role="radiogroup" aria-label="รูปแบบเมลนัดหมาย" style="margin-top:6px">
  <label class="pm-row"><input type="radio" name="invKind" value="mail" ${inviteKind === 'mail' ? 'checked' : ''}><span class="pm-av">${ic('mail', 16, 2)}</span><span class="pm-t"><b>อีเมลปกติ</b><small>ข้อความแจ้งวันเวลา ไม่มีไฟล์ปฏิทิน</small></span></label>
  <label class="pm-row"><input type="radio" name="invKind" value="meeting" ${inviteKind === 'meeting' ? 'checked' : ''}><span class="pm-av">${ic('calendar', 16, 2)}</span><span class="pm-t"><b>มีทติ้ง</b><small>คำเชิญนัดประชุมลงปฏิทิน Outlook มีปุ่มตอบรับ</small></span></label></div>`;
function readInviteKind() {
  const v = document.querySelector<HTMLInputElement>('input[name=invKind]:checked')?.value;
  if (v === 'mail' || v === 'meeting') { inviteKind = v; try { localStorage.setItem('inviteKind', v); } catch { /* ไม่เก็บก็ได้ */ } }
}
/* ส่งเมลซ้ำ: ถามรูปแบบก่อนส่ง */
function askInviteKind(id) { offerInvite(id); }
/* Outlook เว็บ: สร้างนัดประชุมในปฏิทิน (กรอกผู้เข้าร่วม เวลา สถานที่ให้ · เปิด Teams ได้ในหน้านั้น) */
/* ร่างอีเมลนัดหมายเป็นไฟล์ .eml (ไม่ใช่เว็บ) ให้ Outlook Classic บนเครื่องเปิด · แบบมีทติ้ง: แนบส่วนปฏิทิน (text/calendar REQUEST) ให้เปิดเป็นคำเชิญนัดประชุม */
function inviteIcs(d) {
  const utc = (iso: string) => { const [dt, tm] = iso.split('T'), [y, mo, da] = dt.split('-').map(Number), [h, mi] = tm.split(':').map(Number); return new Date(Date.UTC(y, mo - 1, da, h - 7, mi)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  const e2 = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:REQUEST', 'BEGIN:VEVENT', `UID:${Date.now()}@guru-service-desk`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${utc(d.start)}`, `DTEND:${utc(d.end)}`, `SUMMARY:${e2(d.subject)}`, `DESCRIPTION:${e2(d.body)}`, ...(d.location ? [`LOCATION:${e2(d.location)}`] : []),
    ...d.to.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`), ...d.cc.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=OPT-PARTICIPANT:mailto:${a}`),
    'STATUS:CONFIRMED', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
/* เมลนัดหมายแบบ "อีเมลปกติ" (ไม่ใช่แบบฟอร์ม): ย่อหน้าธรรมดา Calibri 11pt เหมือนพิมพ์ใน Outlook + ลายเซ็นแบบเดียวกับลายเซ็นบริษัทใน Outlook
   ใช้กับไฟล์ .eml (เครื่องที่ไม่มีตัวช่วย) — .eml ไม่ได้ลายเซ็นของ Outlook จึงสร้างจากโปรไฟล์ผู้ส่ง */
function plainMailHtml(body: string, logoSrc = 'cid:guru-logo') {
  const F = "font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:11pt;color:#000000";
  const line = (l: string) => esc(l).replace(/https?:\/\/[^\s<]+/g, mailLink);
  const paras = body.split(/\n[ \t]*\n/).map(p => `<p style="margin:0 0 11pt;${F}">${p.split('\n').map(line).join('<br>')}</p>`).join('');
  const me = users[currentUser.id] ?? currentUser, latin = (v: string) => !!v && /^[\x20-\x7E]+$/.test(v);
  const nm = me.engName || (latin(me.name) ? me.name : '') || me.name, nick = latin(me.nick) ? me.nick.toUpperCase() : '';
  const S = "font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:10pt;color:#404040";
  const sig = `<p style="margin:0;${F}">Best Regards,</p><p style="margin:0;${F}">&nbsp;</p>
    <p style="margin:0;${F}"><b>${esc(nm)}${nick && !nm.toUpperCase().includes(nick) ? ` (${esc(nick)})` : ''}</b><br>IT Helpdesk</p>
    <p style="margin:8pt 0 6pt"><img src="${logoSrc}" alt="Guru IT Solution" width="116" height="34" style="width:116px;height:34px;border:0"></p>
    <p style="margin:0;${S}">----------------------------------------------------------------------------------------</p>
    <p style="margin:0;${S}"><b>Guru IT Solution Co.,Ltd.</b><br>206/120 Metro Park Sathorn-Kanlapaphruek Village,<br>Bang Wa, Phasi Charoen, Bangkok 10160, Thailand</p>
    <p style="margin:6pt 0 0;${S}">Phone: 02 114 7328${me.phone ? ` &nbsp;·&nbsp; Mobile: ${esc(me.phone)}` : ''}${me.email ? ` &nbsp;&nbsp; Email: <a href="mailto:${esc(me.email)}">${esc(me.email)}</a>` : ''}<br>Web: <a href="https://www.guru-itsolution.com">www.guru-itsolution.com</a></p>
    <p style="margin:0;${S}">----------------------------------------------------------------------------------------</p>`;
  return `<div style="${F}">${thaiFont(paras, 10.5)}${sig}</div>`;   // ไทยคู่กับ Calibri 11pt
}
const plainSigText = () => { const me = users[currentUser.id] ?? currentUser; return ['Best Regards,', '', me.engName || me.name, 'IT Helpdesk', '', 'Guru IT Solution Co.,Ltd.', '206/120 Metro Park Sathorn-Kanlapaphruek Village,', 'Bang Wa, Phasi Charoen, Bangkok 10160, Thailand', `Phone: 02 114 7328${me.email ? `   Email: ${me.email}` : ''}`, 'Web: www.guru-itsolution.com'].join('\n'); };
/* มีทติ้งแบบไม่ต้องติดตั้ง: ไฟล์ปฏิทิน .ics (METHOD:PUBLISH ไม่ระบุผู้จัด) — Outlook คลาสสิกเปิดเป็นหน้าต่างนัดประชุมของเรา มีผู้เข้าร่วมครบ กด "ส่ง" แล้วคำเชิญออกไป
   (.eml ทำไม่ได้: Outlook เปิดเป็นคำเชิญที่ได้รับ) · เนื้อหา = อีเมลปกติ + ลายเซ็น ผ่าน X-ALT-DESC (HTML) · โลโก้ใช้ลิงก์รูปบนเว็บ (ไฟล์ปฏิทินฝังรูปไม่ได้) */
function inviteIcsPublish(d) {
  const utc = (iso: string) => { const [dt, tm] = iso.split('T'), [y, mo, da] = dt.split('-').map(Number), [h, mi] = tm.split(':').map(Number); return new Date(Date.UTC(y, mo - 1, da, h - 7, mi)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  const e2 = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const enc = new TextEncoder();
  const fold = (line: string) => { const out: string[] = []; let cur = '', n = 0; for (const ch of line) { const b = enc.encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; } out.push(cur); return out.join('\r\n'); };
  const html = `<html><body>${plainMailHtml(d.body, location.origin + '/img/logo-old.png')}</body></html>`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Guru IT Service Desk//TH', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@guru-service-desk`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${utc(d.start)}`, `DTEND:${utc(d.end)}`, `SUMMARY:${e2(d.subject)}`, `DESCRIPTION:${e2(`${d.body}\n\n${plainSigText()}`)}`, `X-ALT-DESC;FMTTYPE=text/html:${e2(html)}`, ...(d.location ? [`LOCATION:${e2(d.location)}`] : []),
    ...d.to.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${a}`), ...d.cc.split(',').filter(Boolean).map(a => `ATTENDEE;ROLE=OPT-PARTICIPANT;RSVP=TRUE:mailto:${a}`),
    'TRANSP:OPAQUE', 'X-MICROSOFT-CDO-BUSYSTATUS:TENTATIVE', 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
function downloadInviteIcs(id, d, quiet = false) {
  const name = `meeting-${id}-${Date.now().toString(36)}.ics`;
  saveBlob(new Blob([inviteIcsPublish(d)], { type: 'text/calendar' }), name);
  if (quiet) return name;
  let again = false; try { again = localStorage.getItem('inviteIcs') === '1'; localStorage.setItem('inviteIcs', '1'); localStorage.setItem('inviteVia', 'eml'); } catch { /* ไม่จำก็ได้ */ }
  if (again) return toast('ดาวน์โหลดนัดประชุมแล้ว — กดไฟล์ที่แถบดาวน์โหลด แล้วกด "ส่ง" ใน Outlook', 7000);
  openModal(`<div class="mh"><h3>เปิดนัดประชุม (มีทติ้ง) ใน Outlook</h3>${xbtn()}</div>
    <p class="hint redt" style="margin:0 0 8px">${ic('alert', 14, 2)} <b>ห้ามมีลิงก์ Teams ในนัดลูกค้า:</b> Outlook ของเครื่องใส่ลิงก์ Teams ให้เองทุกนัด — ปิดครั้งเดียวต่อเครื่อง: Outlook › File › Options › Calendar › เอาติ๊กออกที่ <b>"Add online meeting to all meetings"</b> › OK · หรือกดปุ่ม <b>Don't Host Online</b> ด้านบนของนัดนั้นก่อนส่ง</p>
    <p class="hint">ดาวน์โหลดไฟล์นัดประชุมแล้ว — <b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลด (มุมขวาบน) Outlook จะเปิดหน้าต่างนัดประชุม มีผู้เข้าร่วม วันเวลา สถานที่ และข้อความ + ลายเซ็นครบ → ตรวจแล้วกด <b>ส่ง / Send Update</b> คำเชิญจะออกไปและนัดขึ้นในปฏิทิน</p>
    <p class="hint" style="margin-top:6px"><b>ให้เปิดเองทุกครั้ง (ทำครั้งเดียว):</b> ที่แถบดาวน์โหลดกด ⋯ ข้างไฟล์ .ics → "เปิดไฟล์ประเภทนี้เสมอ" · ถ้าไฟล์ไปเปิดในแอปปฏิทินของ Windows แทน ให้ตั้ง Outlook (classic) เป็นแอปเปิดไฟล์ .ics</p>
    
    <div class="row end"><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`);
}
// quiet = แค่ดาวน์โหลดไฟล์ (ไม่เปิดผ่านตัวช่วย ไม่ขึ้นคำอธิบาย) คืนชื่อไฟล์ — ใช้ตอนเปิด Outlook ผ่านตัวช่วยไม่สำเร็จ
async function downloadInviteDraft(id, meeting = inviteKind === 'meeting', quiet = false): Promise<string | undefined> {
  const d = inviteDraft(id); if (!d) return;
  // .eml เปิดคำเชิญมีทติ้งเป็น "ร่างที่ส่งได้" ไม่ได้ (Outlook เปิดเป็นคำเชิญที่ได้รับ) → เครื่องที่ไม่มีตัวช่วยส่งเป็นอีเมลนัดหมายปกติ
  if (meeting && !d.start) { toast('ยังไม่มีวันเวลานัด — ส่งเป็นอีเมลนัดหมายปกติ', 6000); meeting = false; }
  if (meeting) return downloadInviteIcs(id, d, quiet) || undefined;
  const name = `invite-${id}-${Date.now().toString(36)}.eml`;
  const dd = { ...d, body: `${d.body}\n\n${plainSigText()}`, html: plainMailHtml(d.body) };
  if (quiet) { saveBlob(new Blob([await composeEml(dd)], { type: 'message/rfc822' }), name); return name; }
  const help = `<div class="mh"><h3>เปิดเมลนัดหมายใน Outlook</h3>${xbtn()}</div>
    <p class="hint">ดาวน์โหลดร่างอีเมลนัดหมายแล้ว (อีเมลปกติ + ลายเซ็น) — <b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลดของเบราว์เซอร์ (มุมขวาบน) Outlook จะเปิดร่างพร้อมผู้รับ ตรวจแล้วกดส่ง</p>
    <p class="hint" style="margin-top:6px"><b>ให้เปิดเองทุกครั้ง (ทำครั้งเดียว):</b> ที่แถบดาวน์โหลดของ Edge กด ⋯ ข้างไฟล์ .eml → <b>"เปิดไฟล์ประเภทนี้เสมอ"</b> (Chrome: กดลูกศรข้างไฟล์ → "เปิดไฟล์ประเภทนี้เสมอ")</p>
    <div class="row end"><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`;
  let again = false; try { again = localStorage.getItem('inviteVia') === 'eml'; localStorage.setItem('inviteVia', 'eml'); } catch { /* ไม่จำก็ได้ */ }
  if (deliverEml(new Blob([await composeEml(dd)], { type: 'message/rfc822' }), name, null, () => openModal(help))) return;
  if (again) toast('ดาวน์โหลดร่างอีเมลนัดหมายแล้ว — กดไฟล์ที่แถบดาวน์โหลดเพื่อเปิดใน Outlook', 7000); else openModal(help);   // ครั้งแรกอธิบายเต็ม ครั้งต่อไปแค่แจ้งสั้น ๆ
}
function outlookCalendarInvite(id) {
  const d = inviteDraft(id); if (!d) return;
  if (!d.start) return toast('ยังไม่มีวันเวลานัด — กำหนดวันนัดก่อน');
  const q = { path: '/calendar/action/compose', rru: 'addevent', subject: d.subject, body: d.body, startdt: d.start + ':00+07:00', enddt: d.end + ':00+07:00', location: d.location, to: [d.to, d.cc].filter(Boolean).join(',') };
  window.open('https://outlook.office.com/calendar/deeplink/compose?' + Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&'), '_blank', 'noopener');
}
/* ส่งเมลนัดหมาย (หลังมอบหมาย/วางนัด/กดส่งซ้ำ): ถามทุกครั้งว่า "มีทติ้ง" (คำเชิญนัดประชุม ขึ้นในปฏิทิน Outlook) หรือ "อีเมลปกติ" · จำค่าที่เลือกล่าสุด
   อีเมลของระบบพร้อม (SMTP) → ระบบส่งให้เลย · ไม่พร้อม → เปิดใน Outlook บนเครื่องนี้ทันที แล้วกดส่งเอง */
async function offerInvite(id) {
  const d = inviteDraft(id), tk = tickets.find(x => x.id === id);
  if (!d || !tk) return;
  let st = null; if (tk.plan) { try { st = (await api('/mail/status')).state; } catch { /* ออฟไลน์ */ } }
  const auto = st === 'ok';
  openModal(`<div class="mh"><h3>ส่งเมลนัดหมาย${isMAJob(tk) ? ' MA' : ''}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 4px">${esc(tk.subject)}${tk.plan ? ` · ${tk.plan.date} ${tk.plan.from}–${tk.plan.to}` : ' · ยังไม่มีวันเวลา'}</p>
    <div class="inv-to"><div><b>ถึง (ลูกค้า)</b><span>${d.noCust ? '<em class="redt">ยังไม่มีอีเมลลูกค้า</em>' : esc(d.to.split(',').join(', '))}</span></div><div><b>สำเนา (ช่าง)</b><span>${esc((d.noCust ? d.to : d.cc).split(',').filter(Boolean).join(', ') || '-')}</span></div></div>
    ${d.noCust ? `<p class="hint redt" style="margin:6px 0 0">${ic('alert', 14, 2)} บริษัทนี้ยังไม่มีอีเมลของลูกค้า (Contact Person หรืออีเมลบริษัท) — ถ้าส่งตอนนี้ จะส่งถึงช่างอย่างเดียว${isManager(currentUser) ? ` · <a class="lnk" onclick="closeModal();openPartner('${tk.customer}')">เพิ่มอีเมลที่หน้าบริษัท</a>` : ''}</p>` : ''}
    ${tk.plan ? inviteKindPick() : '<p class="hint">ยังไม่มีวันเวลานัด — ส่งได้เฉพาะอีเมลปกติ</p>'}
    <p class="hint" style="margin:8px 0 0">${auto ? 'ระบบส่งจากอีเมลของบริษัทให้เลย ไม่ต้องเปิด Outlook' : 'ระบบเขียนข้อความภาษาอังกฤษให้ แล้วเปิด Outlook บนเครื่องนี้ทันที — ตรวจแล้วกดส่งใน Outlook'}</p>
    <div class="row end" style="flex-wrap:wrap"><button class="btn" onclick="closeModal()">ข้าม</button>${auto ? '' : `<button class="btn" onclick="sendInviteFile('${id}')" title="สำรอง: ใช้เมื่อ Outlook ไม่เปิด — กดไฟล์ที่ดาวน์โหลดแล้ว Outlook เปิดให้">${ic('download', 16, 2)}ดาวน์โหลดไฟล์</button>`}<button class="btn primary" onclick="sendInviteNow('${id}', ${auto})">${ic('send', 16, 2)}${auto ? 'ส่งเลย' : 'เปิดใน Outlook'}</button></div>`);
}
async function sendInviteNow(id, auto) {
  const tk = tickets.find(x => x.id === id);
  if (tk?.plan) readInviteKind(); else inviteKind = 'mail';
  closeModal();
  if (auto) {
    try { const r = await api(`/tickets/${id}/invite`, { meeting: inviteKind === 'meeting' }); toast(`ระบบส่ง${inviteKind === 'meeting' ? 'คำเชิญนัดประชุม' : 'อีเมลนัดหมาย'}แล้ว → ${r.to.join(', ')}${r.cc?.length ? ` (สำเนา ${r.cc.join(', ')})` : ''}`, 8000); return; }
    catch (e) { toast(`ระบบส่งเองไม่สำเร็จ (${e.message}) — เปิดใน Outlook แทน`, 6000); }
  }
  openMeetingInvite(id);
}
async function mailStatusCheck() {
  toast('กำลังตรวจอีเมลของระบบ…', 4000);
  let r = null; try { r = await api('/mail/status'); } catch (e) { return toast(e.message); }
  toast(r.state === 'ok' ? 'อีเมลของระบบพร้อม — ส่งคำเชิญนัดหมายให้ลูกค้าและช่างเองอัตโนมัติ' : r.state === 'off' ? 'ยังไม่ได้ตั้งค่า SMTP ที่เซิร์ฟเวอร์ (backend/.env) — ระบบยังส่งเมลเองไม่ได้ ใช้ Outlook ในเครื่องแทน' : `อีเมลของระบบใช้ไม่ได้ (${r.reason}) — ตรวจ SMTP_USER / SMTP_PASS ใน backend/.env`, 9000);
}
/* เปิด Outlook ผ่านตัวช่วยแล้วรอสัญญาณว่าตัวช่วยตอบ: ตัวช่วยรุ่น 3 เรียกกลับ server ทันทีที่รับคำสั่ง (ack) · รุ่นเก่าไม่เรียกกลับ จึงถือว่าเปิดแล้วถ้าหน้าเว็บเสียโฟกัส (Outlook ขึ้นหน้าต่าง)
   ไม่มีสัญญาณใน 12 วินาที (ยังไม่ติดตั้ง / เบราว์เซอร์ไม่อนุญาต) → onFail เสนอทางเลือกที่ไม่ต้องติดตั้ง (Outlook เว็บ / อีเมลธรรมดา)
   เปิดลิงก์ทันทีที่กด ไม่ตรวจล่วงหน้า: เบราว์เซอร์ถามขออนุญาตเปิดโปรแกรมครั้งเดียว (ให้ติ๊ก "จำไว้") และการรอผู้ใช้กดอนุญาตไม่ทำให้ถือว่าไม่ได้ติดตั้ง */
async function launchHelper(url, onOpen, onFail) {
  if (EMBEDDED) { onFail?.('embedded'); return; }
  let t = null; try { t = (await api('/helper/nonce')).t; } catch { /* ออฟไลน์: ไม่มี ack ใช้สัญญาณเสียโฟกัสอย่างเดียว */ }
  let done = false, poll = null, to = null;
  // มีรหัส (ปกติ): ถือว่าเปิดได้ "เฉพาะ" เมื่อตัวช่วยตอบกลับ — เสียโฟกัสอย่างเดียวไม่นับ (เครื่องที่ไม่มีตัวช่วย Windows ขึ้นกล่อง "หาแอปเปิดลิงก์" ทำให้เสียโฟกัส เว็บเลยเข้าใจผิดว่าเปิดแล้ว)
  const onBlur = () => { if (!t) finish(true); }, onVis = () => { if (document.hidden && !t) finish(true); };
  const finish = (opened) => {
    if (done) return; done = true;
    window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onVis); clearInterval(poll); clearTimeout(to);
    if (!opened) api('/helper/log?e=noack').catch(() => {});   // ให้ทีมดูได้ว่าเครื่องไหนเปิดตัวช่วยไม่ได้
    (opened ? onOpen : onFail)?.();
  };
  window.addEventListener('blur', onBlur); document.addEventListener('visibilitychange', onVis);
  if (t) poll = setInterval(async () => { try { const { v } = await api(`/helper/status?t=${t}`); if (v != null) { store.set(helperKey(), v); finish(true); } } catch { /* รหัสหมดอายุ */ } }, 700);
  to = setTimeout(() => finish(false), 20000);   // เผื่อเวลากด "เปิด" ในกล่องถามของเบราว์เซอร์
  location.href = url + (t ? `&cb=${encodeURIComponent(helperAck())}&t=${t}` : '');
}
// Outlook เว็บ (ไม่ต้องติดตั้งอะไร): เปิดร่างอีเมลนัดหมาย · ต้องล็อกอินอีเมลบริษัท (Microsoft 365) ในเบราว์เซอร์
// เมลนัดเป็นอีเมลธรรมดา (ไม่ใช่นัดประชุม) — นัดประชุมใน Outlook ใส่ลิงก์ Microsoft Teams ให้เองและไม่ใส่ลายเซ็น
function outlookWebInvite(id) {
  const d = inviteDraft(id); if (!d) return;
  window.open(`https://outlook.office.com/mail/deeplink/compose?${mailQuery(d)}`, '_blank', 'noopener');
}
function openMeetingInvite(id, useHelper = false) {
  const d = inviteDraft(id); if (!d) return;
  closeModal();
  const meeting = inviteKind === 'meeting' && !!d.start;
  // เบราว์เซอร์นี้ยังไม่เคยเปิด Outlook ผ่านตัวช่วยได้ (เครื่องอื่นในออฟฟิศ): ไม่ปล่อยให้รอ 12 วินาทีเปล่า ๆ → ชวนติดตั้งตัวช่วยก่อน (เมลแบบฟอร์ม + ลายเซ็น + มีทติ้ง ต้องใช้ตัวช่วย)
  if (/Windows/.test(navigator.userAgent) && !isPhone() && !EMBEDDED && !useHelper && !helperSeen()) {
    return inviteHelperModal(id, 'new');   // ทางหลักคือเปิดใน Outlook ผ่านตัวช่วย — ถามทุกครั้งจนกว่าจะติดตั้ง (ไม่จำ "ไม่ต้องติดตั้ง" ไว้ ไม่งั้นเครื่องนั้นจะไม่ถูกชวนติดตั้งอีก)
  }
  if (/Windows/.test(navigator.userAgent) && !isPhone() && !EMBEDDED) {
    toast('กำลังเปิด Outlook…', 5000);
    const url = meeting ? `guru-outlook://meeting?${mailQuery(d)}&start=${encodeURIComponent(d.start)}&end=${encodeURIComponent(d.end)}&location=${encodeURIComponent(d.location)}` : `guru-outlook://compose?${mailQuery(d)}`;
    launchHelper(url, () => { const v = +store.get(helperKey(), 0);
      if (v && v < HELPER_VERSION) return helperOldModal(v);   // ตัวช่วยรุ่นเก่า: เปิดได้ แต่มีทติ้งไม่มีลายเซ็น/รูปแบบ และเปิดช้ากว่า
      toast(meeting ? 'เปิดคำเชิญนัดประชุมใน Outlook แล้ว — กด "ส่ง" (Send) แล้วนัดจะขึ้นในปฏิทิน' : 'เปิดร่างอีเมลใน Outlook แล้ว — ตรวจแล้วกด "ส่ง"', 7000); }, why => why === 'embedded' ? inviteHelperModal(id, why) : inviteFileFallback(id, meeting));
    return;
  }
  if (meeting) outlookCalendarInvite(id); else location.href = `mailto:${d.to}?${mailQuery(d).replace(/^to=[^&]*&/, '')}`;
}
/* แก้เบี้ยเลี้ยงของงานภายหลัง (งาน MA ที่ออกใบรายงานแล้ว = ผู้ดูแลเท่านั้น) */
function openFeeEdit(id) {
  const tk = tickets.find(x => x.id === id); if (!tk || !isManager(currentUser)) return;
  openModal(`<div class="mh"><h3>เบี้ยเลี้ยง ${id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 6px">${esc(tk.subject)}</p>
    <label class="fl">บาท ต่อช่าง 1 คน <small>ไม่บังคับ — เว้นว่าง = ${isMAJob(tk) ? 'ใช้ค่า On-site ของบริษัท' : 'ไม่มีเบี้ยเลี้ยง'}</small><input id="feeIn" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${tk.fee ?? ''}" placeholder="เช่น 500"></label>
    <div class="err" id="feeErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveFee('${id}')">บันทึก</button></div>`);
}
async function saveFee(id) {
  const v = $('feeIn').value.trim();
  if (v !== '' && !isWholeBaht(v)) { $('feeErr').textContent = 'ใส่เป็นบาทเต็ม ไม่มีทศนิยม (0–1,000,000 บาท)'; return; }
  if (await call(`/tickets/${id}/fee`, { fee: v === '' ? null : Number(v) }, 'feeErr')) { closeModal(); toast('บันทึกเบี้ยเลี้ยงแล้ว'); renderAll(); if (sheetStack.length) renderSheet(); }
}
/* ตัวช่วยไม่ตอบ (Outlook ไม่ขึ้น) → ดาวน์โหลดไฟล์ให้ทันทีโดยไม่ต้องกดอะไรเพิ่ม: .ics = นัดประชุมลงปฏิทิน · .eml = อีเมลนัดหมายปกติ (ทั้งคู่มีลายเซ็น) แล้วชวนติดตั้งตัวช่วยไว้ครั้งหน้า */
async function inviteFileFallback(id, meeting) {
  let name; try { name = await downloadInviteDraft(id, meeting, true); } catch { /* สร้างไฟล์ไม่ได้ */ }
  if (!name) return inviteHelperModal(id, 'fail');
  const ics = name.endsWith('.ics');
  openModal(`<div class="mh"><h3>Outlook ไม่เปิด — ดาวน์โหลดไฟล์ให้แล้ว</h3>${xbtn()}</div>
    <p class="hint"><b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลดของเบราว์เซอร์ (มุมขวาบน) Outlook จะเปิด${ics ? 'นัดประชุม มีผู้เข้าร่วม วันเวลา สถานที่ ข้อความและลายเซ็นครบ → ตรวจแล้วกด <b>Send / Send Update</b> นัดจะขึ้นในปฏิทิน' : 'ร่างอีเมลนัดหมาย มีผู้รับและลายเซ็นครบ → ตรวจแล้วกด <b>ส่ง</b>'}</p>
    ${ics ? `<p class="hint redt" style="margin-top:6px">${ic('alert', 14, 2)} ถ้าในนัดมีลิงก์ Teams ให้กด <b>Don't Host Online</b> ด้านบนของนัดก่อนส่ง</p>` : ''}
    <p class="hint" style="margin-top:6px">ครั้งหน้าให้ Outlook เปิดเองทันที (ไม่ต้องกดไฟล์): ติดตั้งตัวช่วย Outlook ครั้งเดียวต่อเครื่อง</p>
    <div class="row end" style="flex-wrap:wrap"><button class="btn" onclick="installHelper()">${ic('download', 16, 2)}ติดตั้งตัวช่วย</button><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`);
}
async function sendInviteFile(id) {
  const tk = tickets.find(x => x.id === id);
  if (tk?.plan) readInviteKind(); else inviteKind = 'mail';
  closeModal();
  const name = await downloadInviteDraft(id, inviteKind === 'meeting', true);
  if (name) openModal(`<div class="mh"><h3>ดาวน์โหลดไฟล์แล้ว</h3>${xbtn()}</div>
    <p class="hint"><b>กดไฟล์ ${esc(name)}</b> ที่แถบดาวน์โหลด (มุมขวาบน) Outlook จะเปิด${name.endsWith('.ics') ? 'นัดประชุมให้ → กด <b>Send / Send Update</b> นัดจะขึ้นในปฏิทิน · ถ้ามีลิงก์ Teams ให้กด <b>Don\'t Host Online</b> ก่อนส่ง' : 'ร่างอีเมลนัดหมาย → ตรวจแล้วกด <b>ส่ง</b>'}</p>
    <div class="row end"><button class="btn primary" onclick="closeModal()">ตกลง</button></div>`);
}
function helperOldModal(v) {
  openModal(`<div class="mh"><h3>อัปเดตตัวช่วย Outlook</h3>${xbtn()}</div>
    <p class="hint">เครื่องนี้ใช้ตัวช่วย Outlook รุ่น ${v} (ล่าสุดรุ่น ${HELPER_VERSION}) — รุ่นเก่ายังเปิด Outlook ได้ แต่เนื้อเมลยังเป็นแบบเก่า (ตาราง) — รุ่นใหม่เป็นอีเมลปกติ · อัปเดตครั้งเดียวต่อเครื่อง ไม่ต้องเป็นผู้ดูแลระบบ</p>
    <div class="row end"><button class="btn" onclick="closeModal()">ไว้ทีหลัง</button><button class="btn primary" onclick="installHelper()">${ic('download', 16, 2)}อัปเดตตัวช่วย</button></div>`);
}
/* เปิด Outlook ไม่ได้: ส่วนใหญ่ = เครื่องนี้ยังไม่ได้ติดตั้งตัวช่วย Outlook (ติดตั้งครั้งเดียวต่อเครื่อง ไม่ต้องเป็นผู้ดูแลระบบ) → ติดตั้งแล้วเปิดต่อให้ทันที */
/* why: 'new' = เบราว์เซอร์นี้ยังไม่เคยใช้ตัวช่วย (ชวนติดตั้งก่อน ไม่ต้องรอ) · 'embedded' = หน้าต่างในแอป Claude · อื่น ๆ = สั่งเปิดแล้วไม่ตอบใน 12 วินาที */
function inviteHelperModal(id, why = '') {
  const emb = why === 'embedded', fresh = why === 'new';
  openModal(`<div class="mh"><h3>${emb ? 'เปิดโปรแกรม Outlook จากเบราว์เซอร์นี้ไม่ได้' : fresh ? 'ติดตั้งตัวช่วย Outlook (ครั้งเดียวต่อเครื่อง)' : 'ยังเปิด Outlook บนเครื่องนี้ไม่ได้'}</h3>${xbtn()}</div>
    <p class="hint">${emb ? EMBEDDED_MSG : `${fresh ? 'เครื่องนี้ยังไม่ได้ติดตั้งตัวช่วย Outlook' : 'Outlook ไม่ตอบ: เครื่องนี้น่าจะยังไม่ได้ติดตั้งตัวช่วย Outlook หรือเป็นรุ่นเก่า'} — เลือกได้ 2 ทาง:<br>① <b>เปิดแบบไม่ต้องติดตั้ง</b>: ดาวน์โหลดร่าง (.eml) เป็นอีเมลนัดหมายปกติ + ลายเซ็นบริษัท กดไฟล์แล้ว Outlook เปิดให้ · เลือก "มีทติ้ง" ได้ไฟล์นัดประชุม (.ics) กดแล้ว Outlook เปิดหน้าต่างนัดประชุมให้กดส่ง<br>② <b>ติดตั้งตัวช่วย</b> (แนะนำ · 1 นาที ครั้งเดียว): Outlook เปิดเองทันทีทุกครั้ง ใช้ลายเซ็นจริงใน Outlook ของคุณ และมีทติ้งลงปฏิทินได้สมบูรณ์<br>กด "ติดตั้ง" → เปิดไฟล์ <b>install-guru-outlook.cmd</b> ที่ดาวน์โหลด (ไม่ต้องเป็นผู้ดูแลระบบ) → กลับมาที่หน้านี้กด "ทำต่อ" Outlook จะเปิดเมลให้ทันที · ถ้าเบราว์เซอร์ถาม "เปิด guru-outlook?" ให้ติ๊ก "อนุญาตเสมอ" แล้วกดเปิด<br><small>ใช้กับโปรแกรม Outlook บนคอม (Outlook คลาสสิก) · ถ้าเครื่องใช้ "Outlook (new)" ให้สลับกลับเป็นคลาสสิกก่อน</small>`}</p>
    <div class="row end" style="flex-wrap:wrap"><button class="btn link" onclick="closeModal();inviteKind === 'meeting' ? outlookCalendarInvite('${id}') : outlookWebInvite('${id}')">Outlook เว็บ</button><button class="btn" onclick="closeModal();downloadInviteDraft('${id}')">${fresh ? 'เปิดแบบไม่ต้องติดตั้ง (.eml)' : 'ไฟล์ .eml'}</button>${emb ? '' : `${fresh ? `<button class="btn" onclick="openMeetingInvite('${id}', true)">ติดตั้งไว้แล้ว เปิดเลย</button>` : ''}<button class="btn primary" onclick="installHelper(() => openMeetingInvite('${id}', true))">${ic('download', 16, 2)}${fresh ? 'ติดตั้ง' : 'ติดตั้ง/อัปเดตตัวช่วย'}</button>`}</div>`);
}
const reportMailBtns = id => isStaff(currentUser) ? `<button class="btn alert" onclick="sendConfirmMail('${id}')">${ic('send', 16, 2)}ส่งอีเมลยืนยัน</button>` : '';
