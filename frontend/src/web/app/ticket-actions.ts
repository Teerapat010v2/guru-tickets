/* ---------- การเปลี่ยนสถานะ ---------- */
const REASON_FOR = {
  pending: ['พักงาน', 'เหตุผลที่พักงาน (ลูกค้าเห็น)', 'เช่น รออะไหล่ 2-3 วัน / รอลูกค้าสะดวก'],
  reopen: ['เปิดงานอีกครั้ง', 'เหตุผลที่เปิดงานอีกครั้ง', 'เช่น ลูกค้าแจ้งว่าปัญหากลับมาอีก'],
  sendback: ['ส่งกลับไปแก้ไข', 'สิ่งที่ต้องแก้ไขเพิ่ม', 'เช่น ทดสอบไม่ผ่านที่เครื่องลูกค้าอีก 1 เครื่อง'],
  nosign: ['ปิดงานโดยไม่มีลายเซ็นลูกค้า', 'เหตุผล (จะแสดงในใบรายงาน)', 'เช่น ลูกค้ายืนยันทางโทรศัพท์ / ติดต่อลูกค้าไม่ได้เกิน 7 วัน'],
};
/* กล่อง "การแก้ไขปัญหา" ของงาน LINE (กฎ 29 พ.ย. 2026): IT Helpdesk อัปเดตระหว่างทำงานจนจบ · ต้องมีก่อนปิดงาน · ลูกค้าไม่เห็น */
/* วันที่ทำงานของงานพิเศษ = วันของใบรายงาน · ถ้าค่าอ่านไม่ได้ ใช้เวลาปิดงาน แล้วเวลาเปิดงาน แทนที่จะขึ้น Invalid Date */
const specialDay = tk => { for (const x of [tk.report?.at, tk.history.findLast(h => h.to === 'closed')?.at, tk.history[0]?.at]) { const d = new Date(x); if (x && !isNaN(+d)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
const canEditResolution = (u, tk) => tk.status !== 'closed' && (u.role === 'technician' || isManager(u));
function resolutionBox(tk, u) {
  const tj = isTj(tk);   // งานช่าง: กล่อง "รายละเอียดการทำงาน" เขียนระหว่างทำงาน (ใช้เป็นข้อความตั้งต้นตอนปิดงาน)
  if ((!tk.line && !tj) || !isStaff(u)) return '';
  const edit = canEditResolution(u, tk) ? `<button class="btn sm" onclick="openResolution('${tk.id}')">${ic('pen', 14, 2)}${tk.resolution ? 'แก้ไข' : 'บันทึก'}</button>` : '';
  const res = tk.resolution || (tk.jobKind === 'special' ? tk.report?.summary : '');   // งานพิเศษเก็บคำอธิบายไว้ในใบรายงาน (ไม่ได้ลงช่อง resolution)
  return `<div class="lc2-x"><small>${tj ? 'รายละเอียดการทำงาน' : 'การแก้ไขปัญหา'}</small>${res ? `<p data-notr style="white-space:pre-wrap">${esc(res)}</p>` : (tj ? '<p><em>ยังไม่ได้เขียน — เขียนว่าทำอะไรบ้างระหว่างทำงาน (ใช้เป็นสรุปตอนกดทำเสร็จ)</em></p>' : '<p><em>ยังไม่ได้บันทึก — บันทึกวิธีแก้ระหว่างทำงานจนจบ (ต้องมีก่อนกดทำเสร็จ)</em></p>')}${edit}</div>`;
}
function openResolution(id, thenClose = false) {
  const tk = tickets.find(x => x.id === id); if (!tk) return;
  openModal(`<div class="mh"><h3>${thenClose ? 'ทำเสร็จ — ' : ''}${isTj(tk) ? 'รายละเอียดการทำงาน' : 'การแก้ไขปัญหา'} · ${tk.id}</h3>${xbtn()}</div>
    <label class="fl">สาเหตุ / สิ่งที่ทำ / ผลลัพธ์ <em>*</em><textarea id="resText" rows="6" maxlength="8000" placeholder="เช่น ลูกค้าพิมพ์ไม่ได้ → ล้างคิวงานพิมพ์ รีสตาร์ต Print Spooler ทดสอบพิมพ์ผ่าน ลูกค้ายืนยันใช้งานได้">${esc(tk.resolution || '')}</textarea></label>
    <div class="err" id="resErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveResolution('${id}', ${thenClose})">${thenClose ? 'บันทึกและปิดงาน' : 'บันทึก'}</button></div>`);
  focusLater('resText');
}
async function saveResolution(id, thenClose) {
  const text = $('resText').value.trim();
  if (text.length < 5) { $('resErr').textContent = 'กรุณาบันทึกการแก้ไขปัญหาอย่างน้อย 5 ตัวอักษร'; $('resText').focus(); return; }
  try {
    if (thenClose) { await api(`/line-tickets/${id}/done`, { resolution: text }); toast(`ปิดงาน ${id} แล้ว`); }
    else { await api(`/line-tickets/${id}/resolution`, { text }); toast(`บันทึกการแก้ไขปัญหา ${id} แล้ว`); }
    closeModal();
  } catch (e) { $('resErr').textContent = e.message; return; }
  await loadState().catch(() => {}); renderAll(); if (sheetStack.at(-1)?.id === id) renderSheet();
}
/* งาน LINE: กดทำเสร็จ = ปิดงาน (ผู้รับเรื่องปิดเองเท่านั้น) · ยังไม่ได้บันทึกการแก้ไขปัญหา = เปิดกล่องให้บันทึกก่อน */
async function lineDone(id) {
  const tk = tickets.find(x => x.id === id);
  if (tk && !(tk.resolution || '').trim()) return openResolution(id, true);
  try { await api(`/line-tickets/${id}/done`, {}); toast(`ปิดงาน ${id} แล้ว`); } catch (e) { if (/การแก้ไขปัญหา/.test(e.message)) return openResolution(id, true); toast(e.message); }
  await loadState().catch(() => {}); renderAll(); if (sheetStack.at(-1)?.id === id) renderSheet();
}
function requestTransition(id, to) {
  const tk = tickets.find(x => x.id === id);
  if (!canTransition(currentUser, tk, to)) return;
  if (to === 'resolved') return tk.line ? lineDone(id) : openResolve(id);
  const key = to === 'pending' ? 'pending' : to === 'closed' ? 'nosign'
    : to === 'in_progress' && tk.status === 'closed' ? 'reopen' : to === 'in_progress' && tk.status === 'resolved' ? 'sendback' : null;
  if (!key) return doTransition(id, to, null);
  const [title, label, ph] = REASON_FOR[key];
  openModal(`<div class="mh"><h3>${title} · ${tk.id}</h3>${xbtn()}</div>
    <label class="fl">${label} <em>*</em><textarea id="reason" rows="3" placeholder="${ph}"></textarea></label>
    <div class="err" id="reasonErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmReason('${id}','${to}')">ยืนยัน</button></div>`);
  focusLater('reason');
}
function confirmReason(id, to) {
  const r = $('reason').value.trim();
  if (!r) { $('reasonErr').textContent = 'กรุณากรอกข้อมูลนี้'; $('reason').focus(); return; }
  closeModal(); doTransition(id, to, r);
}
/* เปลี่ยนสถานะที่ server (ตรวจสิทธิ์และกันสองคนเปลี่ยนพร้อมกัน) — ทำเสร็จอีกครั้งจะออกใบรายงานใหม่แทนใบเดิม */
async function doTransition(id, to, reason) {
  const tk = tickets.find(x => x.id === id);
  if (!canTransition(currentUser, tk, to)) return;
  if (!await call(`/tickets/${id}/status`, { to, reason })) return;
  toast(`${id}: ${STATUS_LABEL[to]}`); renderAll();
}

/* ---------- ทำเสร็จ → ออกใบรายงาน (แนบรูปหลังซ่อมเป็นหลักฐานได้) ---------- */
function suggestHours(tk) {
  if (isMAJob(tk)) return 8;   // งาน MA: 1 วันทำงาน = 8 ชม. (ช่างปรับเองได้)
  return 1;   // งานอื่นเริ่มที่ 1 ชม. ช่างปรับเอง — เวลาที่งานเปิดค้างอยู่ไม่ใช่เวลาทำงานจริง
}
/* เช็กลิสต์งาน MA ตามใบ Customer Service Report: อุปกรณ์ระบบ + เครื่องผู้ใช้ — เฉพาะลูกค้าสัญญา MA */
const PC_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8];   // แถวเครื่องผู้ใช้ตามใบ CSR
const MA_HW = ['Firewall', 'Server', 'Switch', 'NAS', 'UPS', 'CCTV', 'Printers', 'Router ISP', 'Wireless AP', 'Backup'];
const isMA = isMAJob;
const maForm = tk => !isMA(tk) ? '' : `<div class="rs-b1"><div class="rd-h"><span class="fl" style="margin:0">เช็กลิสต์ MA — อุปกรณ์ระบบ</span><button type="button" class="btn sm" onclick="maHwAll()">${ic('check', 14, 2.4)}ติ๊กทั้งหมด</button></div>
  <div class="card ma-box">${MA_HW.map((h, i) => `<div class="ma-row"><label><input type="checkbox" id="mhw${i}"> ${h}</label><input id="mhn${i}" placeholder="หมายเหตุ" maxlength="200" aria-label="หมายเหตุ ${h}"></div>`).join('')}</div>
  </div><div class="rs-b2">${rdAssets(tk.customer).length ? `${devPick(tk, 'เครื่องผู้ใช้')}<details class="rd-more"><summary>เครื่องที่ไม่มีในรายการ (พิมพ์เอง)</summary>` : '<div class="fl">เครื่องผู้ใช้ (ไม่ต้องกรอกทุกช่อง)</div>'}
  <div class="card ma-box">${PC_ROWS.map(i => `<div class="ma-row"><input id="mpn${i}" placeholder="ชื่อผู้ใช้" maxlength="60" aria-label="ชื่อผู้ใช้ ${i + 1}"><span class="ma-chk"><label><input type="checkbox" id="mpd${i}">ดิสก์</label><label><input type="checkbox" id="mpw${i}">อัปเดต</label><label><input type="checkbox" id="mpv${i}">ไวรัส</label></span></div>`).join('')}</div>${rdAssets(tk.customer).length ? '</details>' : ''}
  <input id="mNotes" placeholder="หมายเหตุอื่นๆ (เช่น ตั้งค่า WiFi, Shared Calendar)" maxlength="500" aria-label="หมายเหตุอื่นๆ"></div>`;
const maBox = tk => !isMA(tk) ? null : {
  hw: MA_HW.map((h, i) => ({ item: h, ok: $('mhw' + i).checked, note: $('mhn' + i).value.trim() })),
  pc: [...Object.entries(rdSel).map(([id, v]) => { const a = assets.find(x => x.id === id); const h = a ? devHost(a) || a.name : id; return { name: a?.usedBy || h, disk: v.acts.includes('disk'), win: v.acts.includes('win'), virus: v.acts.includes('virus'), note: v.note.trim() }; }),
    ...PC_ROWS.map(i => ({ name: $('mpn' + i).value.trim(), disk: $('mpd' + i).checked, win: $('mpw' + i).checked, virus: $('mpv' + i).checked, note: '' })).filter(x => x.name)].slice(0, 20),
  notes: $('mNotes').value.trim(),
};
/* ---------- อุปกรณ์ที่ทำในงานนี้: ตารางติ๊ก 3 ช่องแบบใบ Customer Service Report (Disk Clean / Windows Update / Virus Scan) จากอินเวนเทอรี่ของบริษัท ---------- */
const DEV_ACTS = [['disk', 'Disk Clean'], ['win', 'Windows Update'], ['virus', 'Virus Scan']];
const actLabel = k => DEV_ACTS.find(a => a[0] === k)?.[1] || k;
const W10_NOTE = 'Windows 10 cannot be updated';   // ภาษาอังกฤษเสมอ: ใบรายงาน PDF ทั้งไทยและอังกฤษใช้ข้อความเดียวกัน   // Microsoft หยุดอัปเดต Windows 10 แล้ว: เติมหมายเหตุให้เองเมื่อติ๊กเครื่องที่สเปคเป็น Windows 10
const devHost = x => String(x?.specs?.hostname || '').trim();   // ชื่อเครื่อง (Computer name) จากตัวเก็บสเปค
const isWin10 = x => /windows\s*10\b/i.test(x?.specs?.os || '');
const DEV_TYPE_ORDER = ['computer', 'laptop', 'server', 'printer', 'network', 'cctv', 'other'];
let rdSel: Record<string, { acts: string[], note: string }> = {}, rdCid = '';
const rdAssets = cid => assets.filter(a => a.customer === cid && a.status !== 'retired')
  .sort((a, b) => DEV_TYPE_ORDER.indexOf(a.type) - DEV_TYPE_ORDER.indexOf(b.type) || (devHost(a) || a.name).localeCompare(devHost(b) || b.name));
function rdRow(x) {
  const on = rdSel[x.id], typ = ASSET_TYPES.find(t => t[0] === x.type)?.[1] || '', host = devHost(x), who = host || x.name;
  return `<div class="rd-row${on ? ' on' : ''}" id="rd-${x.id}" data-q="${esc([host, x.name, x.usedBy, x.serial, typ].join(' ').toLowerCase())}">
    <div class="rd-n"><i class="rd-ic" aria-hidden="true">${ic(ASSET_ICON[x.type] || 'box', 18, 1.8)}</i><span><b data-notr>${esc(who)}</b>
      <span class="rd-u">${ic('user', 13, 2)}${x.usedBy ? `<span data-notr>${esc(x.usedBy)}</span>` : '<span class="muted">ไม่ระบุผู้ใช้</span>'}</span>
      <small><span data-notr>${esc(host ? x.name : (x.serial || ''))}</span>${host || x.serial ? ' · ' : ''}${typ}${isWin10(x) ? ' · <span class="rd-w10">Win 10</span>' : ''}</small></span></div>
    ${DEV_ACTS.map(([k, l]) => `<label class="rd-tk"><input type="checkbox" ${on?.acts.includes(k) ? 'checked' : ''} onchange="rdAct('${x.id}','${k}',this.checked)" aria-label="${l} · ${esc(who)}"></label>`).join('')}
    ${on ? `<input class="rd-note" maxlength="200" placeholder="หมายเหตุเครื่องนี้ (ถ้ามี)" value="${esc(on.note)}" oninput="rdNote('${x.id}',this.value)" aria-label="หมายเหตุเครื่องนี้">` : ''}</div>`;
}
function devPick(tk, title = 'คอมที่ทำในงานนี้') {
  rdCid = tk.customer;
  rdSel = Object.fromEntries((tk.report?.devices || []).map(d => [d.id, { acts: (d.acts || []).filter(k => DEV_ACTS.some(a => a[0] === k)), note: d.note || '' }]).filter(([, v]: any) => v.acts.length));
  const list = rdAssets(tk.customer);
  if (!list.length) return `<div class="rd"><div class="fl">คอมที่ทำในงานนี้</div><p class="hint rd-none">${ic('devices', 16, 2)}บริษัทนี้ยังไม่มีอุปกรณ์ในระบบ${isStaff(currentUser) ? ` · <a class="lnk" onclick="closeModal();openAssetFromTicket('${tk.id}')">เพิ่มอุปกรณ์</a>` : ''}</p></div>`;
  return `<div class="rd"><div class="rd-h"><span class="fl" style="margin:0">${title}</span><span class="rd-sum" id="rdSum"></span><button type="button" class="btn sm" onclick="rdAll()">${ic('check', 14, 2.4)}ติ๊กทั้งหมด</button></div>
    <p class="hint" style="margin:2px 0 6px">ติ๊กช่องที่ทำของแต่ละเครื่อง เหมือนในใบรายงาน · กดหัวคอลัมน์ = ติ๊กทุกเครื่องที่แสดง</p>
    ${list.length > 6 ? `<input class="rd-q" type="search" placeholder="ค้นหาชื่อเครื่อง / ผู้ใช้" oninput="rdFilter(this.value)" aria-label="ค้นหาชื่อเครื่อง / ผู้ใช้">` : ''}
    <div class="rd-list" id="rdList"><div class="rd-row rd-head"><span>เครื่อง</span>${DEV_ACTS.map(([k, l]) => `<button type="button" class="rd-col" onclick="rdCol('${k}')" title="ติ๊ก/เอาออกทุกเครื่องที่แสดง">${l}</button>`).join('')}</div>${list.map(rdRow).join('')}</div></div>`;
}
function rdRedraw(id) { const x = assets.find(a => a.id === id), el = $('rd-' + id); if (x && el) { el.outerHTML = rdRow(x); } rdCount(); }
function rdCount() { const el = $('rdSum'), n = Object.keys(rdSel).length; if (el) el.textContent = n ? `เลือก ${n} เครื่อง` : ''; }
function rdSet(id, k, on) {
  const was = !!rdSel[id], x = rdSel[id] ??= { acts: [], note: isWin10(assets.find(a => a.id === id)) ? W10_NOTE : '' };
  x.acts = on ? DEV_ACTS.map(a => a[0]).filter(a => a === k || x.acts.includes(a)) : x.acts.filter(a => a !== k);
  if (!x.acts.length) delete rdSel[id];
  return was !== !!rdSel[id];
}
function rdAct(id, k, on) { if (rdSet(id, k, on)) rdRedraw(id); else rdCount(); }
function rdCol(k) {
  const rows = [...document.querySelectorAll<HTMLElement>('#rdList .rd-row:not(.rd-head):not([hidden])')].map(r => r.id.slice(3));
  const all = rows.length && rows.every(id => rdSel[id]?.acts.includes(k));
  rows.forEach(id => { rdSet(id, k, !all); rdRedraw(id); });
}
/* ติ๊กทั้งหมด: กดอีกครั้ง = เอาออกทั้งหมด */
function maHwAll() { const xs = [...document.querySelectorAll<HTMLInputElement>('input[id^="mhw"]')], on = !xs.every(x => x.checked); xs.forEach(x => { x.checked = on; }); }
function rdAll() {
  const rows = [...document.querySelectorAll<HTMLElement>('#rdList .rd-row:not(.rd-head):not([hidden])')].map(r => r.id.slice(3));
  const all = rows.length && rows.every(id => DEV_ACTS.every(([k]) => rdSel[id]?.acts.includes(k)));
  rows.forEach(id => { DEV_ACTS.forEach(([k]) => rdSet(id, k, !all)); rdRedraw(id); });
}
function rdNote(id, v) { if (rdSel[id]) rdSel[id].note = v; }
function rdFilter(q) { q = q.trim().toLowerCase(); document.querySelectorAll<HTMLElement>('#rdList .rd-row:not(.rd-head)').forEach(r => { r.hidden = !!q && !r.dataset.q.includes(q) && !rdSel[r.id.slice(3)]; }); }
const rdOut = () => Object.entries(rdSel).map(([id, v]) => ({ id, acts: v.acts, note: v.note.trim() }));
function openResolve(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!canResolveWithReport(u, tk)) return;
  const onsite = u.role === 'technician', tj = isTj(tk);   // งานช่าง: ไม่ต้องเซ็นรับ · ต้องเขียนงานที่ทำ + รูป ≥ 2
  clearPending('report');
  openModal(`<div class="mh"><h3>${tj ? 'ทำเสร็จ — งานช่าง' : 'ทำเสร็จ — ออกใบรายงาน'}</h3>${xbtn()}</div>
    <div class="rs-grid"><div class="rs-a">
    <p class="hint" style="margin:0 0 4px">${tk.id} · ${esc(tk.subject)}<br>${tj ? 'งานช่างไม่ต้องให้ลูกค้าเซ็นรับ — กดปิดงานได้เลย แต่ต้อง <b>เขียนว่าทำอะไรบ้าง</b> และ <b>เพิ่มรูปอย่างน้อย 2 รูป</b>' : 'ลูกค้าจะเห็นใบรายงานนี้และใช้เซ็นรับงาน — เขียนให้ลูกค้าเข้าใจ'}</p>
    <label class="fl" for="rSum">${tj ? 'งานที่ทำ <em>*</em> <small class="hint">(ทำอะไรบ้าง)</small>' : 'สรุปงานที่ทำ <small class="hint">(ว่างไว้ = IT Maintenance Service)</small>'}</label>
    ${voiceBox('rSum', `rows="${tj ? 4 : 2}" placeholder="${tj ? 'เช่น เดินสาย LAN ใหม่ 3 จุด ชั้น 2 · เปลี่ยนหัวสาย · ทดสอบเน็ตใช้ได้ทุกเครื่อง' : esc(defReportSum(tk))}"`)}
    <div class="tools">${voiceBtn('rSum', 'พูดแทนพิมพ์')}${photoBtn('report', tj ? 'รูปงาน (อย่างน้อย 2 รูป)' : 'รูปหลังซ่อม')}</div>
    ${thumbsBox('report')}
    <div class="two"><label class="fl">อุปกรณ์ / อะไหล่ที่ใช้<input id="rParts" placeholder="ไม่มีให้เว้นว่าง"></label>
    <label class="fl">เวลาที่ใช้ (ชั่วโมง)<input id="rHours" type="number" min="0" step="0.5" value="${suggestHours(tk)}" inputmode="decimal"></label></div>
    <label class="fl">ระยะทางที่ไปหน้างาน (กม.)<input id="rKm" type="number" min="0" step="0.1" inputmode="decimal" placeholder="ไม่มีให้เว้นว่าง" value="${esc(tk.report?.km ?? '')}"></label>
    ${isMA(tk) || tj ? '' : devPick(tk)}
    <div class="fl" ${tj ? 'hidden' : ''}>ขั้นตอนถัดไป<div class="opts" style="margin-top:6px">
      ${onsite ? `<label class="opt"><input type="radio" name="nextSign" value="now" checked><div><b>ให้ลูกค้าเซ็นบนเครื่องนี้ทันที</b><small>เหมาะเมื่ออยู่หน้างานกับลูกค้า</small></div></label>` : ''}
      <label class="opt"><input type="radio" name="nextSign" value="app" ${onsite ? '' : 'checked'}><div><b>ส่งให้ลูกค้าเซ็นในแอป</b><small>ลูกค้าจะเห็น "รอคุณเซ็นรับ"</small></div></label>
    </div></div>
    </div>${isMA(tk) ? `<div class="rs-b">${maForm(tk)}</div>` : ''}</div>
    <div class="mailreq" ${tj ? 'hidden' : ''}>${ic('alert', 16, 2)}หลังออกใบรายงาน ต้องส่งอีเมลยืนยันถึงลูกค้าทุกครั้ง (ระบบแนบ PDF ภาษาอังกฤษให้)</div>
    <div class="err" id="rErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="submitResolve('${id}')">${ic(tj ? 'check' : 'doc', 16, 2)}${tj ? 'ปิดงาน' : 'ออกใบรายงาน'}</button></div>`);
  if (tj && tk.resolution && !$('rSum').value) $('rSum').value = tk.resolution;   // งานช่าง: ใช้รายละเอียดการทำงานที่เขียนไว้เป็นข้อความตั้งต้น
  rdCount(); focusLater('rSum');
}
const defReportSum = tk => `IT Maintenance Service - ${enCust(tk.customer)}`;
async function submitResolve(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, tj = isTj(tk), summary = $('rSum').value.trim() || (tj ? '' : defReportSum(tk));
  if (!canResolveWithReport(u, tk)) return;
  // งานช่าง: ต้องเขียนงานที่ทำ (ไม่ใช้ข้อความอัตโนมัติ) และมีรูป ≥ 2 · server ตรวจซ้ำ
  if (tj && summary.length < 10) { $('rErr').textContent = 'เขียนว่าทำอะไรบ้าง (อย่างน้อย 10 ตัวอักษร)'; $('rSum').focus(); return; }
  if (tj && pending.report.length < 2) { $('rErr').textContent = `เพิ่มรูปถ่ายอย่างน้อย 2 รูป (ตอนนี้ ${pending.report.length} รูป)`; return; }
  stopVoice();
  const next = tj ? 'none' : document.querySelector<HTMLInputElement>('input[name=nextSign]:checked')?.value;
  if (!await call(`/tickets/${id}/resolve`, { summary, parts: $('rParts').value.trim(), hours: Math.max(0, +$('rHours').value || 0), km: $('rKm').value.trim(), photos: pending.report.map(p => PHOTOS[p]), checklist: maBox(tk), devices: rdOut() }, 'rErr')) return;
  clearPending('report');
  const no = tickets.find(x => x.id === id)?.report?.no;
  if (tj) { renderAll(); closeModal(); toast(`ปิดงาน ${id} แล้ว — งานช่างไม่ต้องให้ลูกค้าเซ็นรับ`); return; }
  if (next !== 'now') notify(Object.values(users).filter(x => x.customer === tk.customer).map(x => x.id), 'งานเสร็จแล้ว — กรุณาเซ็นรับ', tk.subject, id);
  renderAll();
  if (next === 'now') openSignOff(id); else { closeModal(); toast(`ออกใบรายงาน ${no} แล้ว — รอลูกค้าเซ็นรับ`); }
}

/* ---------- เซ็นรับงาน (ลายเซ็นบนจอ) → ให้คะแนน ---------- */
function openSignOff(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, r = tk?.report;
  if (!tk || !canSignOff(u, tk)) return;
  const onsite = u.role === 'technician', s = siteOf(tk);
  openModal(`<div class="mh"><h3>เซ็นรับงาน</h3>${xbtn()}</div>
    ${onsite ? `<div class="note-sm">${ic('pen', 16, 2)}ยื่นเครื่องให้ลูกค้าตรวจสอบและเซ็นรับงาน</div>` : ''}
    <div class="mini-report">
      <div class="mr-head"><span class="mono">${r.no}</span><span>${tk.id}</span></div>
      <b>${esc(tk.subject)}</b>
      <small>${esc(s?.name || '')}${tk.location ? ' · ' + esc(tk.location) : ''}</small>
      ${gallery(r.photos)}
      <div class="mr-sum">${esc(r.summary)}</div>
      <div class="rmeta"><span>${ic('user', 13, 2)}ช่าง${esc(nameOf(r.by))}</span><span>${ic('clock', 13, 2)}${hrs(r.hours)}</span>${r.parts ? `<span>${ic('tool', 13, 2)}${esc(r.parts)}</span>` : ''}</div>
      <a class="lnk" onclick="openReport('${id}')" style="font-size:13px">ดูใบรายงานฉบับเต็ม</a>
    </div>
    <label class="fl">ชื่อผู้รับงาน <em>*</em><input id="sgName" value="${onsite ? esc(s?.contact || '') : esc(customers[tk.customer]?.contact || u.name)}" autocomplete="name"></label>
    ${onsite ? `<label class="fl">ตำแหน่ง<input id="sgPos" placeholder="เช่น ผู้จัดการสาขา"></label>` : ''}
    <div class="fl">เซ็นชื่อ <em>*</em>
      <div class="sigwrap" id="sigwrap"><canvas id="sigpad" aria-label="ช่องเซ็นชื่อ"></canvas><span class="sig-ph">ใช้นิ้วหรือเมาส์เซ็นในกรอบนี้</span>
        <button type="button" class="sig-clear" onclick="clearSig()">${ic('undo', 14, 2)}ล้าง</button></div></div>
    <p class="agree-txt">การเซ็นนี้ยืนยันว่าได้รับบริการตามใบรายงานนี้เรียบร้อยแล้ว</p>
    <div class="err" id="sgErr" role="alert"></div>
    <button class="btn primary block" onclick="submitSignOff('${id}')">${ic('check', 18, 2.4)}ยืนยัน งานเรียบร้อย</button>`);
  initSigPad();
}
let sig = null;
function initSigPad() {
  const c = $('sigpad'); if (!c) return;
  /* ใช้ขนาด layout (ไม่ถูกแอนิเมชันย่อ/ขยายของหน้าต่างรบกวน) */
  const w = c.offsetWidth, h = c.offsetHeight, dpr = window.devicePixelRatio || 1;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1F2937';
  sig = { c, ctx, ink: false, drawing: false };
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; };
  c.onpointerdown = e => {
    e.preventDefault(); c.setPointerCapture?.(e.pointerId); sig.drawing = true;
    const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke();
    sig.ink = true; $('sigwrap').classList.add('inked');
  };
  c.onpointermove = e => { if (!sig.drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); };
  c.onpointerup = c.onpointercancel = () => { sig.drawing = false; };
}
function clearSig() { if (!sig) return; sig.ctx.clearRect(0, 0, sig.c.width, sig.c.height); sig.ink = false; $('sigwrap').classList.remove('inked'); }
async function submitSignOff(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, name = $('sgName').value.trim();
  const err = !name ? 'กรุณากรอกชื่อผู้รับงาน' : !sig?.ink ? 'กรุณาเซ็นชื่อในกรอบ' : '';
  if (err) { $('sgErr').textContent = err; return; }
  if (!canSignOff(u, tk)) return;
  // server ตรวจว่าเป็นไฟล์ PNG จริง และบันทึกว่าเซ็นผ่านแอป (ลูกค้า) หรือหน้างาน (ช่าง)
  if (!await call(`/tickets/${id}/signoff`, { name, position: $('sgPos')?.value.trim() || '', signature: sig.c.toDataURL('image/png') }, 'sgErr')) return;
  renderAll();
  openRating(id, true);
}
let ratePick = 0;
function openRating(id, justSigned) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !canRate(currentUser, tk)) { if (justSigned) { closeModal(); toast('เซ็นรับงานแล้ว — ปิดงานเรียบร้อย'); } return; }
  ratePick = 0;
  openModal(`${justSigned ? `<div class="done"><div class="done-ic">${ic('check', 34, 3)}</div><h3>เซ็นรับงานเรียบร้อย</h3><p class="hint">งาน ${tk.id} ปิดแล้ว ขอบคุณที่ใช้บริการ</p></div>` : `<div class="mh"><h3>ให้คะแนนบริการ</h3>${xbtn()}</div>`}
    <div class="rate-box"><b>${currentUser.role === 'technician' ? 'ให้ลูกค้าให้คะแนนบริการ' : 'บริการครั้งนี้เป็นอย่างไร?'}</b>
      <div class="stars" role="radiogroup" aria-label="คะแนน">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" aria-label="${n} ดาว ${RATE_LABEL[n]}" onclick="pickRate(${n})">${ic('star', 40, 1.5)}</button>`).join('')}</div>
      <div class="rate-label" id="rateLabel">แตะดาวเพื่อให้คะแนน</div>
      <textarea id="rateCmt" rows="2" placeholder="อยากบอกอะไรเพิ่มเติม (ไม่บังคับ)" hidden aria-label="ความคิดเห็น"></textarea></div>
    <button class="btn primary block" id="rateSend" disabled onclick="submitRating('${id}')">ส่งคะแนน</button>
    <div class="row center"><button class="btn link" onclick="closeModal()">ไว้ทีหลัง</button><button class="btn link" onclick="openReport('${id}')">ดูใบรายงาน</button></div>`);
}
function pickRate(n) {
  ratePick = n;
  document.querySelectorAll('.stars button').forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', String(i === n - 1)); });
  $('rateLabel').textContent = RATE_LABEL[n]; $('rateCmt').hidden = false; $('rateSend').disabled = false;
}
async function submitRating(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!ratePick || !canRate(u, tk)) return;
  if (!await call(`/tickets/${id}/rating`, { score: ratePick, comment: $('rateCmt').value.trim() })) return;
  closeModal(); toast('ขอบคุณสำหรับคะแนน'); renderAll();
}
function openReject(id) {
  const tk = tickets.find(x => x.id === id);
  if (!canRejectWork(currentUser, tk)) return;
  openModal(`<div class="mh"><h3>งานยังไม่เรียบร้อย</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${tk.id} · ${esc(tk.subject)}<br>งานจะถูกส่งกลับให้ช่างดำเนินการต่อ</p>
    <label class="fl" for="reason">ปัญหาที่ยังพบ <em>*</em></label>
    ${voiceBox('reason', 'rows="3" placeholder="เช่น ยังพิมพ์ไม่ออกที่เครื่องชั้น 2"')}
    <div class="tools">${voiceBtn('reason', 'พูดแทนพิมพ์')}</div>
    <div class="err" id="reasonErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="submitReject('${id}')">ส่งกลับให้ช่าง</button></div>`);
  focusLater('reason');
}
async function submitReject(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser, r = $('reason').value.trim();
  if (!r) { $('reasonErr').textContent = 'กรุณาระบุปัญหาที่ยังพบ'; return; }
  if (!canRejectWork(u, tk)) return;
  stopVoice();
  // server บันทึกประวัติและความเห็น "ยังไม่เรียบร้อย" ให้ช่างเห็น
  if (!await call(`/tickets/${id}/status`, { to: 'in_progress', reason: r }, 'reasonErr')) return;
  closeModal(); toast('ส่งกลับให้ช่างแล้ว'); renderAll();
}

/* ---------- มอบหมายงาน ---------- */
// ติดต่อร้องขอ: ติ๊กได้หลายเรื่อง ช่องกรอกเปลี่ยนตามที่ติ๊ก
// เลื่อนนัด → ความเห็นในงาน + แจ้งหัวหน้าทีม · ขอสร้างบัญชี → งานใหม่ + แจ้งผู้ดูแล · เรื่องอื่น → งานใหม่ แจ้งทีมงาน
const CONTACT_LABEL = { reschedule: 'เลื่อนนัดงาน', account: 'ขอสร้างบัญชีพนักงาน', other: 'เรื่องอื่น ๆ' };
const CONTACT_SUB = { reschedule: 'ส่งถึงหัวหน้าทีม', account: 'ส่งถึงผู้ดูแลระบบ', other: 'ทีมงานจะติดต่อกลับ' };
function openContact() {
  const open = tickets.filter(isOpen), today = new Date().toLocaleDateString('sv-SE');
  const kinds = Object.keys(CONTACT_LABEL).filter(k => k !== 'reschedule' || open.length);
  openModal(`<div class="mh"><h3>ติดต่อร้องขอ</h3>${xbtn()}</div>
    <div class="opts">${kinds.map(k => `<label class="opt"><input type="checkbox" name="ctype" value="${k}" onchange="$('ct-${k}').style.display = this.checked ? '' : 'none'"><div><b>${CONTACT_LABEL[k]}</b><small>${CONTACT_SUB[k]}</small></div></label>`).join('')}</div>
    <div id="ct-reschedule" style="display:none"><label class="fl">งานที่ต้องการเลื่อน <em>*</em><select id="ctTicket">${open.map(t => `<option value="${t.id}">${esc(t.subject)}</option>`).join('')}</select></label>
      <label class="fl">วันที่สะดวก <em>*</em><input id="ctDate" type="date" min="${today}"></label>
      <div class="two"><label class="fl">เริ่ม <em>*</em><input id="ctFrom" type="time" value="09:00"></label><label class="fl">ถึง <em>*</em><input id="ctTo" type="time" value="12:00"></label></div>
      <label class="fl" for="ctRsText">เหตุผล (ไม่บังคับ)</label>${voiceBox('ctRsText', 'rows="2" maxlength="300" placeholder="เช่น ไม่มีคนรับเรื่องในช่วงนั้น"')}<div class="tools">${voiceBtn('ctRsText', 'พูดแทนพิมพ์')}</div></div>
    <div id="ct-account" style="display:none"><label class="fl">ชื่อพนักงานใหม่ <em>*</em><input id="ctAccName" maxlength="80"></label>
      ${emailField('ctAccEmail')}
      <label class="fl">เบอร์โทร<input id="ctAccPhone" type="tel" inputmode="tel" maxlength="15" placeholder="เช่น 081-234-5678"></label></div>
    <div id="ct-other" style="display:none"><label class="fl" for="ctOtherText">รายละเอียด <em>*</em></label>${voiceBox('ctOtherText', 'rows="3" maxlength="1000" placeholder="บอกเราสั้น ๆ ว่าต้องการอะไร"')}<div class="tools">${voiceBtn('ctOtherText', 'พูดแทนพิมพ์')}</div></div>
    <div class="err" id="ctErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveContact()">ส่งคำขอ</button></div>`);
}
async function saveContact() {
  const kinds = [...document.querySelectorAll<HTMLInputElement>('input[name=ctype]:checked')].map(i => i.value), v = id => $(id).value.trim(), err = m => { $('ctErr').textContent = m; };
  if (!kinds.length) return err('กรุณาติ๊กเรื่องที่ต้องการอย่างน้อย 1 ข้อ');
  const date = kinds.includes('reschedule') && $('ctDate').value, from = kinds.includes('reschedule') && $('ctFrom').value, to = kinds.includes('reschedule') && $('ctTo').value;
  if (kinds.includes('reschedule')) {
    if (!date) return err('เลื่อนนัด: กรุณาเลือกวันที่');
    if (!from || !to || from >= to) return err('เลื่อนนัด: เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม');
  }
  const email = kinds.includes('account') ? normEmail($('ctAccEmail').value) : '', phone = kinds.includes('account') ? $('ctAccPhone').value.replace(/[\s-]/g, '') : '';
  if (kinds.includes('account')) {
    if (!v('ctAccName')) return err('ขอสร้างบัญชี: กรุณากรอกชื่อพนักงาน');
    if (!validEmail(email)) return err('ขอสร้างบัญชี: อีเมลไม่ถูกต้อง (เช่น name@company.com)');
    if (phone && !validPhone(phone)) return err('ขอสร้างบัญชี: เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)');
  }
  if (kinds.includes('other') && !v('ctOtherText')) return err('เรื่องอื่น ๆ: กรุณากรอกรายละเอียด');
  err(''); stopVoice();
  const sent = k => { document.querySelector<HTMLInputElement>(`input[name=ctype][value=${k}]`).checked = false; $('ct-' + k).style.display = 'none'; };   // ส่งสำเร็จแล้วไม่ส่งซ้ำถ้าอีกเรื่องล้มเหลว
  if (kinds.includes('reschedule')) {
    const why = v('ctRsText');
    if (!await call(`/tickets/${v('ctTicket')}/comments`, { text: `ขอเลื่อนนัดเป็น ${date} ${from}–${to}${why ? ' — ' + why : ''}`, vis: 'public', route: 'team_leader' }, 'ctErr')) return;
    sent('reschedule');
  }
  if (kinds.includes('account')) {
    const desc = `ขอสร้างบัญชีพนักงาน: ${v('ctAccName')} · ${email}${phone ? ' · ' + phone : ''}`;
    if (!await call('/tickets', { type: 'service', desc, urgent: false, siteId: currentUser.siteId || '', category: 'account', route: 'admin' }, 'ctErr')) return;
    sent('account');
  }
  if (kinds.includes('other')) {
    if (!await call('/tickets', { type: 'service', desc: `เรื่องอื่น ๆ: ${v('ctOtherText')}`, urgent: false, siteId: currentUser.siteId || '', category: 'other' }, 'ctErr')) return;
  }
  closeModal(); toast('ส่งคำขอแล้ว ทีมงานจะติดต่อกลับ'); renderAll();
}
function openReschedule(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !isOpen(tk)) return;
  openModal(`<div class="mh"><h3>ขอเลื่อนนัด ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${esc(tk.subject)}</p>
    <label class="fl">วันที่สะดวก <em>*</em><input id="rsDate" type="date" min="${new Date().toLocaleDateString('sv-SE')}"></label>
    <div class="two"><label class="fl">เริ่ม <em>*</em><input id="rsFrom" type="time" value="09:00"></label>
    <label class="fl">ถึง <em>*</em><input id="rsTo" type="time" value="12:00"></label></div>
    <label class="fl">เหตุผล (ไม่บังคับ)<input id="rsWhy" maxlength="200" placeholder="เช่น ไม่มีคนรับเรื่องในช่วงนั้น"></label>
    <div class="err" id="rsErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveReschedule('${tk.id}')">ส่งคำขอ</button></div>`);
}
async function saveReschedule(id) {
  const date = $('rsDate').value, from = $('rsFrom').value, to = $('rsTo').value, why = $('rsWhy').value.trim();
  const err = !date ? 'กรุณาเลือกวันที่' : !from || !to || from >= to ? 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม' : '';
  if (err) { $('rsErr').textContent = err; return; }
  const text = `ขอเลื่อนนัดเป็น ${date} ${from}–${to}${why ? ' — ' + why : ''}`;
  if (!await call(`/tickets/${id}/comments`, { text, vis: 'public' }, 'rsErr')) return;
  closeModal(); toast('ส่งคำขอเลื่อนนัดแล้ว ทีมงานจะยืนยันให้'); renderAll();
}
// วางแผนงานในปฏิทิน: วันที่ + ช่วงเวลา · ปล่อยวันที่ว่างเพื่อล้างแผน
function openPlan(id) {
  const tk = tickets.find(x => x.id === id);
  if (!isManager(currentUser) || !tk) return;
  openModal(`<div class="mh"><h3>วางแผน ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${esc(tk.subject)}</p>
    <label class="fl">วันที่ <em>*</em><input id="plDate" type="date" value="${tk.plan?.date || ''}"></label>
    <div class="two"><label class="fl">เริ่ม <em>*</em><input id="plFrom" type="time" value="${tk.plan?.from || '09:00'}"></label>
    <label class="fl">ถึง <em>*</em><input id="plTo" type="time" value="${tk.plan?.to || '12:00'}"></label></div>
    <div class="err" id="plErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button>${tk.plan ? `<button class="btn ghost-red" onclick="savePlan('${tk.id}', true)">ล้างแผน</button>` : ''}<button class="btn primary" onclick="savePlan('${tk.id}')">บันทึก</button></div>`);
}
async function setMode(id, mode) {
  if (!await call(`/tickets/${id}/mode`, { mode })) return;
  toast(mode === 'remote' ? 'เปลี่ยนเป็นรีโมทแล้ว' : 'เปลี่ยนเป็นไปหน้างานแล้ว'); renderAll();
}
async function savePlan(id, clear = false) {
  const body = clear ? { date: '' } : { date: $('plDate').value, from: $('plFrom').value, to: $('plTo').value };
  if (!clear && !body.date) { $('plErr').textContent = 'กรุณาเลือกวันที่'; return; }
  if (!await call(`/tickets/${id}/schedule`, body, 'plErr')) return;
  closeModal(); toast(clear ? 'ล้างแผนแล้ว' : 'บันทึกแผนแล้ว'); renderAll();
  if (!clear && tickets.find(x => x.id === id)?.assignee) offerInvite(id);
}
/* เมนูแก้ไขของหน้างาน (หัวหน้าทีม/ผู้ดูแล): รวมวางแผน · มอบหมาย · รีโมท/ลงพื้นที่ · แก้ไขรายละเอียด · ลบ ไว้ที่เดียว */
function openTicketMenu(id) {
  const tk = tickets.find(x => x.id === id); if (!tk || !isManager(currentUser)) return;
  const rows = actionsFor(currentUser, tk).filter(a => a.manage);
  if (!rows.length) return;
  openModal(`<div class="mh"><h3>แก้ไข ${tk.id}</h3>${xbtn()}</div><p class="hint" style="margin:0 0 8px">${esc(tk.subject)}</p>
    <div class="card">${rows.map(a => `<button class="trow" onclick="closeModal();${a.fn}"><i>${ic(a.icon, 20, 1.8)}</i><div class="tr-m"><b class="${a.icon === 'trash' ? 'prio-urgent' : ''}">${esc(a.label)}</b></div>${ic('right', 16, 2)}</button>`).join('')}</div>`);
}
/* แก้ไขงาน (หัวหน้าทีม/ผู้ดูแล): ฟอร์มเดียวแก้ได้ทุกอย่าง ทุกสถานะที่ยังไม่ปิดงาน — ชนิดงาน ประเภท หัวข้อ บริษัท สถานที่ ความสำคัญ รูปแบบ ช่าง วันนัด
   บันทึกทีละส่วนผ่าน API เดิม (edit → assign → schedule) จึงได้แจ้งเตือนช่าง/ลูกค้าเหมือนเดิม · ลบงานใช้ openTicketDelete */
const MA_RX = /^(?:ตรวจเช็ก MA|IT Maintenance Service)\s*·?\s*/;
function teSites(cid, sel = '') {
  const ss = customers[cid]?.sites || [];
  $('teSite').innerHTML = ss.length ? ss.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('') : '<option value="">ไม่มีสถานที่</option>';
}
function teKind() {
  const ma = document.querySelector<HTMLInputElement>('input[name=teKind]:checked')?.value === 'ma';
  $('teCatBox').hidden = ma;
  document.querySelectorAll<HTMLInputElement>('input[name=teTech]').forEach(x => { x.type = ma ? 'checkbox' : 'radio'; });
  if (!ma) document.querySelectorAll<HTMLInputElement>('input[name=teTech]:checked').forEach((x, i) => { if (i) x.checked = false; });
  $('teTechL').textContent = ma ? 'ช่าง (เลือกได้หลายคน)' : 'ช่าง (1 คน)';
}
function openTicketEdit(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!tk || !isManager(u) || tk.status === 'closed') return;
  const ma = isMAJob(tk), on = techsOf(tk), assign = canAssign(u, tk);
  const custs = Object.values(customers).sort((a: any, b: any) => a.name.localeCompare(b.name, 'th')) as any[];
  const techs = [{ ...u, name: `ตัวเอง (${u.name})` }, ...assignableTechs(u)].filter((x, i, arr) => arr.findIndex(y => y.id === x.id) === i);
  for (const t of on) if (!techs.some(x => x.id === t) && users[t]) techs.push(users[t]);   // ช่างทีมอื่นที่อยู่ในงานแล้วยังเห็น
  openModal(`<div class="mh"><h3>แก้ไข ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0"><span>${STATUS_LABEL[tk.status]}</span> · <span>แก้ได้ทุกช่อง</span></p>
    <div class="fl">ชนิดงาน<div class="catpick kindpick"><label><input type="radio" name="teKind" value="service" ${ma ? '' : 'checked'} onchange="teKind()"><span>${ic('tool', 18)}งานช่าง/บริการ</span></label>
      <label><input type="radio" name="teKind" value="ma" ${ma ? 'checked' : ''} onchange="teKind()"><span>${ic('clock', 18)}${MA_NAME()}</span></label></div></div>
    <div class="fl" id="teCatBox">ประเภท<div class="catpick">${Object.entries(CATEGORIES).map(([k, x]) => `<label><input type="radio" name="teCat" value="${k}" ${(tk.category || 'other') === k ? 'checked' : ''}><span>${ic(x.icon, 18)}${x.label}</span></label>`).join('')}</div></div>
    <label class="fl">หัวข้อ <em>*</em><input id="teSubj" maxlength="120" value="${esc(ma ? tk.subject.replace(MA_RX, '') : tk.subject)}" placeholder="${ma ? 'ไม่ใส่ก็ได้' : ''}"></label>
    <div class="two"><label class="fl">บริษัทลูกค้า<select id="teCust" onchange="teSites(this.value)">${custs.map(c => `<option value="${c.id}" ${c.id === tk.customer ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="fl">สถานที่<select id="teSite"></select></label></div>
    <div class="two"><label class="fl">ชั้น / ห้อง / จุด<input id="teLoc" maxlength="100" value="${esc(tk.location || '')}"></label>
    <label class="fl">ความสำคัญ<select id="tePrio">${Object.entries(PRIORITY_LABEL).map(([k, l]) => `<option value="${k}" ${tk.priority === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${ma ? '' : `<label class="fl">เบี้ยเลี้ยงงานช่าง/บริการ (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — เว้นว่าง = ไม่มี</small><input id="teFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${tk.fee ?? ''}" placeholder="เช่น 500"></label>`}
    <label class="fl">รูปแบบงาน<select id="teMode"><option value="onsite" ${tk.mode !== 'remote' ? 'selected' : ''}>ลงพื้นที่</option><option value="remote" ${tk.mode === 'remote' ? 'selected' : ''}>รีโมท</option></select></label>
    ${assign ? `<div class="fl"><span id="teTechL"></span><div class="tech-opts">${techs.map(x => `<label class="tchk"><input type="${ma ? 'checkbox' : 'radio'}" name="teTech" value="${x.id}" ${on.includes(x.id) ? 'checked' : ''}>${avatarHtml(x, 26)}<b>${esc(x.name)}</b><small>${techLoad(x.id) ? `${techLoad(x.id)} งานเปิด` : 'ว่าง'}</small></label>`).join('')}</div></div>` : ''}
    <div class="fl">วันนัด (เว้นว่าง = ไม่มีนัด)<div class="two" style="margin-top:6px"><input id="teDate" type="date" value="${tk.plan?.date || ''}" aria-label="วันนัด"><div class="two"><input id="teFrom" type="time" value="${tk.plan?.from || '09:00'}" aria-label="เริ่ม"><input id="teTo" type="time" value="${tk.plan?.to || '17:00'}" aria-label="ถึง"></div></div></div>
    <div class="err" id="teErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveTicketEdit('${id}')">บันทึก</button></div>`);
  teSites(tk.customer, tk.siteId); if (assign) teKind(); else $('teCatBox').hidden = ma;
}
async function saveTicketEdit(id) {
  const tk = tickets.find(x => x.id === id); if (!tk) return;
  const ma = document.querySelector<HTMLInputElement>('input[name=teKind]:checked')?.value === 'ma', raw = $('teSubj').value.trim().replace(MA_RX, '');
  const subject = ma ? `IT Maintenance Service${raw ? ' · ' + raw : ''}`.slice(0, 120) : raw;
  const category = ma ? (tk.category || 'other') : document.querySelector<HTMLInputElement>('input[name=teCat]:checked')?.value;
  const picked = [...document.querySelectorAll<HTMLInputElement>('input[name=teTech]:checked')].map(x => x.value);
  const date = $('teDate').value, from = $('teFrom').value, to = $('teTo').value, before = techsOf(tk);
  const err = !subject ? 'กรุณากรอกหัวข้อ' : !category ? 'กรุณาเลือกประเภท' : !ma && picked.length > 1 ? 'งานช่าง/บริการเลือกช่างได้ 1 คน' : date && (!from || !to || to <= from) ? 'เวลาถึงต้องหลังเวลาเริ่ม' : '';
  if (err) { $('teErr').textContent = err; return; }
  if ($('teFee') && !ma && $('teFee').value.trim() !== '' && !isWholeBaht($('teFee').value)) { $('teErr').textContent = 'เบี้ยเลี้ยงต้องเป็นบาทเต็ม ไม่มีทศนิยม (0–1,000,000 บาท)'; return; }
  if (!await call(`/tickets/${id}/edit`, { subject, category, priority: $('tePrio').value, customerId: $('teCust').value, siteId: $('teSite').value, location: $('teLoc').value.trim(), mode: $('teMode').value, ...($('teFee') && !ma ? { fee: $('teFee').value.trim() === '' ? null : Number($('teFee').value) } : {}) }, 'teErr')) return;
  const techChanged = picked.length > 0 && (picked.length !== before.length || picked.some(x => !before.includes(x)));
  if (techChanged && !await call(`/tickets/${id}/assign`, picked.length > 1 ? { techIds: picked } : { assigneeId: picked[0] }, 'teErr')) { $('teErr').textContent = 'บันทึกรายละเอียดแล้ว แต่เปลี่ยนช่างไม่สำเร็จ — ' + $('teErr').textContent; return; }
  const p = tk.plan, planChanged = date ? !p || p.date !== date || p.from !== from || p.to !== to : !!p;
  if (planChanged && !await call(`/tickets/${id}/schedule`, date ? { date, from, to } : { date: '' }, 'teErr')) { $('teErr').textContent = 'บันทึกรายละเอียดแล้ว แต่ตั้งวันนัดไม่สำเร็จ — ' + $('teErr').textContent; return; }
  closeModal(); toast('บันทึกแล้ว'); renderAll();
  if ((planChanged && date) || (techChanged && tk.plan)) offerInvite(id);   // วันนัดหรือช่างเปลี่ยน: เสนอส่งคำเชิญใหม่
}
function openTicketDelete(id) {
  const tk = tickets.find(x => x.id === id);
  if (!tk || !isManager(currentUser)) return;
  openModal(`<div class="mh"><h3>ลบ ${tk.id}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(tk.subject)}<br>ย้ายเข้าถังขยะ: งานจะหายจากรายการ แต่กู้คืนได้ภายใน 30 วัน (ครบแล้วระบบลบถาวรเอง ทั้งแชท ประวัติ รูป ใบรายงาน)${tk.report ? '<br><b>งานนี้มีใบรายงานแล้ว</b>' : ''}${isMAJob(tk) ? '<br><b>งาน MA: เดือนนี้ระบบจะไม่สร้างงานนี้ใหม่เอง</b>' : ''}${tk.assignee ? `<br>ช่าง ${esc(nameOf(tk.assignee))} จะได้รับแจ้งว่างานถูกลบ` : ''}</p>
    <div class="err" id="tdErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn ghost-red" onclick="confirmTicketDelete('${id}')">${ic('trash', 16, 2)}ย้ายเข้าถังขยะ</button></div>`);
}
async function confirmTicketDelete(id) {
  if (!await call(`/tickets/${id}/delete`, {}, 'tdErr')) return;
  closeModal(); closeSheet(); toast(`ย้ายงาน ${id} เข้าถังขยะแล้ว`); renderAll();
}
function openCompanyDelete(id) {
  const c = customers[id];
  if (!c || !canManagePartners(currentUser)) return;
  const n = tickets.filter(t => t.customer === id).length, staffN = Object.values(users).filter(x => x.customer === id && !x.removed).length;
  openModal(`<div class="mh"><h3>ลบบริษัท ${esc(c.name)}?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">ย้ายเข้าถังขยะ: บริษัทนี้ สถานที่ ${c.sites.length} แห่ง งาน ${n} งาน และโปรเจกต์/อุปกรณ์/ตาราง MA จะหายจากระบบ${staffN ? `<br>บัญชีพนักงานลูกค้า ${staffN} คนจะเข้าระบบไม่ได้จนกว่าจะกู้คืน` : ''}<br><b>กู้คืนได้ภายใน 30 วัน</b> หลังจากนั้นระบบลบถาวรเอง</p>
    <div class="err" id="cdErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn ghost-red" onclick="confirmCompanyDelete('${id}')">${ic('trash', 16, 2)}ย้ายเข้าถังขยะ</button></div>`);
}
async function confirmCompanyDelete(id) {
  const name = customers[id]?.name;
  if (!await call(`/trash/customers/${id}/trash`, {}, 'cdErr')) return;
  closeModal(); closeSheet(); toast(`ย้าย ${name} เข้าถังขยะแล้ว`); renderAll();
}
/* ถังขยะ: บริษัทและงานที่ลบ — กู้คืนได้ · ผู้ดูแลลบถาวรทันทีได้ (พิมพ์ชื่อยืนยัน) · ครบ 30 วันระบบลบเอง */
let trashD: any = null, trashTab = 'all';
/* ประเภทของในถังขยะ: ใช้ typeOf เดียวกับหน้างาน (งานพิเศษแยกออกมา · ร้องเรียนอยู่กับแจ้งเหตุ) */
const trashKinds = (): [string, string][] => [['service', TYPE_LABEL.service], ['ma', TYPE_LABEL.ma], ['line', TYPE_LABEL.line], ['incident', 'แจ้งเหตุ / ร้องเรียน'], ['special', 'งานพิเศษ'], ['company', 'บริษัท']];
const trashTk = x => ({ ...x, history: [{ by: x.by ?? x.history?.[0]?.by }], report: { checklist: x.checklist ?? x.report?.checklist } });   // รูปแบบที่ typeOf อ่านได้
const trashKind = x => x.jobKind === 'special' ? 'special' : typeGroup(trashTk(x));
const trashTag = (k: string) => `<span class="tag${k === 'ma' ? ' ma' : k === 'special' ? ' jk-tech' : ''}">${k === 'ma' ? 'MA' : trashKinds().find(x => x[0] === k)[1]}</span>`;   // ชื่อเดียวกับแท็บ (typeTag เรียกงานบริการว่าแจ้งเหตุ)
const trashF = { q: '', co: '', left: 0 };   // ตัวกรอง: คำค้น · บริษัท ('-' = ไม่ระบุ) · เหลือไม่เกินกี่วัน
let trashTop = 0;   // ตำแหน่งที่เลื่อนค้างไว้ก่อนเปิดรายละเอียด
const trashBox = () => { const w = $('trWrap'); return w && getComputedStyle(w).overflowY === 'auto' ? w : $('modalCard'); };   // คอม = เลื่อนในตาราง · มือถือ = เลื่อนทั้งหน้าต่าง
const trashDraw = () => { $('trBody').innerHTML = trashBody(); $('trClear').hidden = !(trashF.q || trashF.co || trashF.left); };   // วาดเฉพาะตาราง ช่องค้นหาไม่เสียโฟกัสตอนพิมพ์
function setTrashTab(k: string) { trashTab = k; trashDraw(); }
function setTrashF(k: 'q' | 'co' | 'left', v: string) { (trashF as any)[k] = k === 'left' ? +v : v; trashDraw(); }
function clearTrashF() { Object.assign(trashF, { q: '', co: '', left: 0 }); $('trQ').value = ''; $('trCo').value = ''; $('trLeft').value = '0'; trashDraw(); }
async function openTrash() {
  if (!isManager(currentUser)) return;
  try { trashD = await api('/trash'); } catch (e) { toast(e.message); return; }
  trashList();
}
function trashList() {
  const cos = [...new Set<string>(trashD.tickets.map(x => x.customer).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'th')), none = trashD.tickets.some(x => !x.customer);
  if (trashF.co && !(trashF.co === '-' ? none : cos.includes(trashF.co))) trashF.co = '';
  const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(l)}</option>`;
  openModal(`<div class="mh tr-h"><h3>ถังขยะ</h3><p class="hint">ของที่ลบจะอยู่ที่นี่ ${trashD.days} วัน แล้วระบบลบถาวรเอง</p>${xbtn()}</div>
    <div class="tr-f"><input id="trQ" type="search" value="${esc(trashF.q)}" maxlength="80" aria-label="ค้นหา" placeholder="ค้นหา รหัสงาน · หัวข้อ · บริษัท · ช่าง · ชื่อ LINE" oninput="setTrashF('q',this.value)">
      <select id="trCo" aria-label="บริษัท" onchange="setTrashF('co',this.value)">${opt('', 'ทุกบริษัท', !trashF.co)}${none ? opt('-', 'ไม่ระบุบริษัท', trashF.co === '-') : ''}${cos.map(x => opt(x, x, trashF.co === x)).join('')}</select>
      <select id="trLeft" aria-label="เวลาที่เหลือ" onchange="setTrashF('left',this.value)">${[[0, 'เหลือกี่วันก็ได้'], [3, 'เหลือไม่เกิน 3 วัน'], [7, 'เหลือไม่เกิน 7 วัน']].map(([v, l]) => opt(String(v), l, trashF.left === v)).join('')}</select>
      <button class="btn sm" id="trClear" onclick="clearTrashF()" hidden>ล้างตัวกรอง</button></div>
    <div class="err" id="trErr" role="alert"></div><div id="trBody"></div>`);
  trashDraw(); trashBox().scrollTop = trashTop; trashTop = 0;
}
const trashDay = d => new Date(d).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' });
function trashBody() {
  const all = trashD.customers.map(x => ({ x, api: 'customers', k: 'company', id: '', title: x.name, co: x.name, sub: `${x.tickets} งาน` }))
    .concat(trashD.tickets.map(x => ({ x, api: 'tickets', k: trashKind(x), id: x.id, title: x.subject, co: x.customer || '-', sub: x.customer || (x.lineName ? `LINE: ${x.lineName}` : '-') })));
  if (!all.length) return empty('ถังขยะว่าง', 'trash');
  const q = trashF.q.trim().toLowerCase(), text = r => [r.id, r.title, r.co, r.x.lineName, ...techsOf(r.x).flatMap(t => [nameOf(t), nickOf(t)])].filter(Boolean).join(' ').toLowerCase();
  const rows = all.filter(r => (!q || text(r).includes(q)) && (!trashF.co || r.co === trashF.co) && (!trashF.left || r.x.days_left <= trashF.left))
    .sort((a, b) => +new Date(a.x.deleted_at) - +new Date(b.x.deleted_at));   // ลบก่อนขึ้นก่อน (= ใกล้ลบถาวรที่สุด)
  const groups = trashKinds().map(([k, l]) => ({ k, l, rows: rows.filter(r => r.k === k) })).filter(g => g.rows.length || g.k === trashTab && all.some(r => r.k === g.k));
  if (!groups.some(g => g.k === trashTab)) trashTab = 'all';   // ประเภทที่เลือกไว้หมดแล้ว (กู้คืน/ลบถาวรตัวสุดท้าย)
  const shown = trashTab === 'all' ? rows : groups.find(g => g.k === trashTab).rows;
  const row = r => `<tr class="trash-row" onclick="openTrashItem('${r.api}','${esc(r.x.id)}')"><td class="mono tr-id">${esc(r.id)}</td><td class="tr-t" title="${esc(r.title)}"><button type="button">${esc(r.title)}</button></td><td class="tr-k">${trashTag(r.k)}</td><td class="tr-c" title="${esc(r.sub)}">${esc(r.sub)}</td><td class="tr-w">${esc(techsOf(r.x).map(nickOf).join(', ') || '-')}</td><td class="tr-d">${trashDay(r.x.deleted_at)}</td><td class="tr-l"><span class="${r.x.days_left <= 3 ? 'hot' : r.x.days_left <= 7 ? 'soon' : ''}">เหลือ ${r.x.days_left} วัน</span></td>
    <td class="tr-a" onclick="event.stopPropagation()">${trashBtns(r.api, r.x.id, true)}</td></tr>`;
  return `<div class="tbar tk-tabs">${textTabs([['all', 'ทั้งหมด', rows.length], ...groups.map(g => [g.k, g.l, g.rows.length])], trashTab, 'setTrashTab')}</div>
    <p class="hint tr-n" role="status">แสดง ${shown.length} จาก ${all.length} รายการ</p>`
    + (shown.length ? `<div id="trWrap"><table class="au-t trt"><thead><tr><th>รหัสงาน</th><th>หัวข้อ</th><th>ประเภท</th><th>บริษัท</th><th>ช่าง</th><th aria-sort="ascending">วันที่ลบ ↑</th><th>ลบถาวรใน</th><th></th></tr></thead><tbody>${shown.map(row).join('')}</tbody></table></div>` : '<p class="hint" style="padding:14px 0">ไม่พบรายการที่ตรงกับตัวกรอง</p>');
}
const trashBtns = (kind, id, row = false) => `<button class="btn sm" onclick="restoreTrash('${kind}','${esc(id)}')">กู้คืน</button>${currentUser.role === 'admin' ? `<button class="btn sm ghost-red" onclick="openTrashPurge('${kind}','${esc(id)}')" title="ลบถาวร" aria-label="ลบถาวร">${ic('trash', 15, 2)}${row ? '' : 'ลบถาวร'}</button>` : ''}`;
/* กดแถวในถังขยะ: ดูรายละเอียดก่อนตัดสินใจกู้คืน (อ่านอย่างเดียว) */
async function openTrashItem(kind, id) {
  let d; try { d = await api(`/trash/${kind}/${id}`); } catch (e) { toast(e.message); return; }
  trashTop = $('trBody') ? trashBox().scrollTop : 0;
  const fact = (l, v) => v ? `<dt>${l}</dt><dd>${v}</dd>` : '', tx = s => `<div class="tr-tx" data-notr>${esc(s)}</div>`, sec = (l, n, h) => h ? `<section><h4>${l}${n ? ` <small>${n}</small>` : ''}</h4>${h}</section>` : '';
  const page = (name, a, b) => openModal(`<div class="mh"><button class="btn sm" id="trBack" onclick="trashList()">${ic('back', 16, 2)}กลับ</button><h3>${esc(name)}</h3>${xbtn()}</div><div class="tr-dt"><div>${a}</div><div>${b}</div></div><div class="err" id="trErr" role="alert"></div><div class="row end tr-act">${trashBtns(kind, id)}</div>`);
  if (kind === 'customers') return page(d.name, `<dl class="facts">${fact('ผู้ติดต่อ', esc(d.contact))}${fact('โทร', esc(d.phone))}${fact('อีเมล', esc(d.email))}${fact('ลบเมื่อ', fmt(d.deleted))}</dl>${sec('สถานที่', d.sites.length, d.sites.map(s => `<div class="cmt"><b>${esc(s.name)}</b><div class="meta">${esc(s.address)}</div></div>`).join(''))}`,
    sec('งานของบริษัทนี้', d.tickets.length, d.tickets.map(t => `<div class="cmt"><div class="meta"><span class="mono">${esc(t.id)}</span> · ${fmt(t.created)} · ${STATUS_LABEL[t.status]}</div>${esc(t.subject)}</div>`).join('') || '<p class="hint">ยังไม่มีงาน</p>'));
  const ids = [d, d.report, ...d.comments, ...d.worklogs].flatMap(x => x?.photos ?? []); for (const p of ids) PHOTOS[p] ??= `/api/photos/${encodeURIComponent(p)}`;
  const who = c => c.by === 'ubot-line' && c.vis !== 'internal' ? `${d.line?.name || 'ลูกค้า'} · LINE` : c.by === 'ubot-ai' ? 'เอไอ · LINE' : c.by === 'uline-team' ? (c.author ? `${c.author} · LINE` : 'ทีมงาน · ตอบใน LINE') : nameOf(c.by);
  const note = (w, c) => `<div class="cmt"><div class="meta">${c.vis === 'internal' ? ic('lock', 12, 2.2) : ''}<span data-notr>${esc(w)}</span> · ${fmt(c.at)}</div>${gallery(c.photos)}${c.text ? tx(c.text) : ''}</div>`, r = d.report, tk = trashTk(d);
  const pay = d.fee != null ? `<b>${num(d.fee)} บาท</b>${d.techs.length > 1 ? ' ต่อช่าง 1 คน' : ''}` : isMAJob(tk) ? 'ตามค่า On-site ของบริษัท' : 'ไม่มี';
  page(d.id, `<div class="badges">${trashTag(trashKind(d))}<span class="pill p-${d.status}">${STATUS_LABEL[d.status]}</span>${['urgent', 'high'].includes(d.priority) ? `<span class="prio prio-${d.priority}">${PRIORITY_LABEL[d.priority]}</span>` : ''}</div><h3 class="tk-title">${esc(d.subject)}</h3>
    <dl class="facts">${fact('บริษัท', esc(d.customer || 'ไม่ระบุบริษัท'))}${fact('ชื่อ LINE', esc(d.line?.name))}${fact('สถานที่', esc([d.site, d.location].filter(Boolean).join(' · ')))}${fact('ผู้รับผิดชอบ', esc(d.techs.map(nameOf).join(', ')) || 'ยังไม่มอบหมาย')}${fact('เบี้ยเลี้ยง', pay)}${fact('วันนัด', d.plan && `${thDate(d.plan.date)} · ${d.plan.from}–${d.plan.to}`)}${fact('แจ้งเมื่อ', fmt(d.created))}${fact('ลบเมื่อ', fmt(d.deleted))}${fact('ลบโดย', esc(d.deletedBy))}</dl>${gallery(d.photos)}
    ${sec('ข้อความจากลูกค้า', 0, d.line?.msg && !d.comments.length ? tx(d.line.msg) : '')}${sec('การแก้ไขปัญหา', 0, d.resolution && tx(d.resolution))}
    ${sec('ใบรายงาน', 0, r && `<dl class="facts">${fact('เลขที่', esc(r.no))}${fact('ผู้ทำ', esc(nameOf(r.by)))}${fact('เวลาทำงาน', r.hours ? hrs(r.hours) : '')}${fact('อะไหล่', esc(r.parts))}${fact('เซ็นรับ', r.signedAt ? `${esc(r.signed)} · ${fmt(r.signedAt)}` : 'ยังไม่ได้เซ็น')}</dl>${tx(r.summary)}${gallery(r.photos)}`)}`,
  sec('ข้อความ', d.comments.length, d.comments.map(c => note(who(c), c)).join('') || '<p class="hint">ยังไม่มีข้อความ</p>') + sec('Work log', d.worklogs.length, d.worklogs.map(w => note(nameOf(w.by), w)).join(''))
    + sec('ประวัติ', d.history.length, `<div class="timeline">${d.history.map(h => `<div><b>${h.from ? STATUS_LABEL[h.from] + ' → ' : ''}${STATUS_LABEL[h.to]}</b> <span>โดย ${esc(nameOf(h.by))}</span><br><span class="mono">${fmt(h.at)}</span>${h.reason ? `<div class="reason">${esc(h.reason)}</div>` : ''}</div>`).join('')}</div>`));
}
async function restoreTrash(kind, id) {
  if (!await call(`/trash/${kind}/${id}/restore`, {}, 'trErr')) return;
  closeModal(); toast('กู้คืนแล้ว'); renderAll();
}
function openTrashPurge(kind, id) {
  openModal(`<div class="mh"><h3>ลบถาวร?</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ลบทันที ย้อนกลับไม่ได้ · พิมพ์${kind === 'customers' ? 'ชื่อบริษัท' : 'หัวข้องาน'}ให้ตรงเพื่อยืนยัน</p>
    <input id="tpConf" autocomplete="off"><div class="err" id="tpErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="openTrash()">ยกเลิก</button><button class="btn ghost-red" onclick="confirmTrashPurge('${kind}','${esc(id)}')">${ic('trash', 16, 2)}ลบถาวร</button></div>`);
}
async function confirmTrashPurge(kind, id) {
  if (!await call(`/trash/${kind}/${id}/purge`, { confirm: $('tpConf').value.trim() }, 'tpErr')) return;
  toast('ลบถาวรแล้ว'); openTrash();
}
function openAssign(id) {
  const tk = tickets.find(x => x.id === id);
  if (!canAssign(currentUser, tk)) return;
  /* แนะนำช่าง: ถนัดหมวดงานนี้ก่อน แล้วค่อยดูว่าใครว่างที่สุด */
  const cat = catOf(tk);
  const ranked = assignableTechs(currentUser).map(x => ({ ...x, load: techLoad(x.id), fit: (x.skills || []).includes(cat) }))
    .sort((a, b) => (b.fit - a.fit) || (a.load - b.load));
  openModal(`<div class="mh"><h3>มอบหมาย ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 12px">${esc(tk.subject)} · <span class="prio-${tk.priority}">${PRIORITY_LABEL[tk.priority]}</span> · ${CATEGORIES[cat].label}<br>${esc(custName(tk.customer))} · ${esc(siteLabel(tk))}</p>
    <p class="hint" style="margin:0 0 8px">เลือกช่างได้มากกว่า 1 คน — งานจะเข้าประวัติของทุกคน${isMAJob(tk) ? '' : ' · เบี้ยเลี้ยงคิดต่อช่าง 1 คน'}</p>
    <div class="opts">${ranked.map((x, i) => `<label class="opt"><input type="checkbox" name="tech" value="${x.id}" ${(tk.assignee ? techsOf(tk).includes(x.id) : i === 0) ? 'checked' : ''}>
      ${avatarHtml(x, 36)}<div><b>${esc(x.name)}</b>${i === 0 ? ' <span class="tagok">แนะนำ</span>' : ''}<small>${x.fit ? `ถนัด${CATEGORIES[cat].label} · ` : ''}${x.load ? `${x.load} งานเปิดอยู่` : 'ว่าง'}</small></div></label>`).join('') || empty('ยังไม่มีช่างในทีม', 'team')}</div>
    <div class="fl" style="margin-top:12px">นัดหมาย (ไม่ใส่ก็ได้ — วางแผนทีหลังได้) <div class="two" style="margin-top:6px"><input id="asDate" type="date" value="${tk.plan?.date || ''}" aria-label="วันนัด"><div class="two"><input id="asFrom" type="time" value="${tk.plan?.from || '09:00'}" aria-label="เริ่ม"><input id="asTo" type="time" value="${tk.plan?.to || '12:00'}" aria-label="ถึง"></div></div></div>
    ${isMAJob(tk) ? '<p class="hint" style="margin:10px 0 0">เบี้ยเลี้ยง: ตามค่า On-site ของบริษัทลูกค้า (งาน MA)</p>' : `<label class="fl">เบี้ยเลี้ยง (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — เว้นว่าง = ไม่มีเบี้ยเลี้ยง</small><input id="asFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${tk.fee ?? ''}" placeholder="เช่น 500"></label>`}
    <div class="fl" style="margin-top:12px">ส่งเมลนัดหมายแบบ ${inviteKindPick()}</div>
    <div class="err" id="asErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="confirmAssign('${id}')">มอบหมาย</button></div>`);
}
async function confirmAssign(id) {
  const tk = tickets.find(x => x.id === id), picked = [...document.querySelectorAll<HTMLInputElement>('input[name=tech]:checked')].map(x => x.value), techId = picked[0];
  if (!techId || !canAssign(currentUser, tk)) return;
  const date = $('asDate').value, from = $('asFrom').value, to = $('asTo').value;
  if (date && (!from || !to || to <= from)) { $('asErr').textContent = 'เวลาถึงต้องหลังเวลาเริ่ม'; return; }
  const feeRaw = $('asFee')?.value.trim() ?? '', feeBody = $('asFee') ? { fee: feeRaw === '' ? null : Number(feeRaw) } : {};
  if ($('asFee') && feeRaw !== '' && !isWholeBaht(feeRaw)) { $('asErr').textContent = 'เบี้ยเลี้ยงต้องเป็นบาทเต็ม ไม่มีทศนิยม (0–1,000,000 บาท)'; return; }
  readInviteKind();
  if (!await call(`/tickets/${id}/assign`, { ...(picked.length > 1 ? { techIds: picked } : { assigneeId: techId }), ...feeBody }, 'asErr')) return;
  if (date && !await call(`/tickets/${id}/schedule`, { date, from, to }, 'asErr')) return;   // มอบหมาย + นัดในขั้นตอนเดียว
  notify(picked, `ได้รับมอบหมายงาน${tk.priority === 'urgent' ? ' · ด่วนมาก' : ''}`, `${tk.subject} — ${siteLabel(tk)}`, id);
  if (date) calSel = date;
  closeModal(); toast(`มอบหมาย ${id} ให้ ${picked.map(nameOf).join(', ')} แล้ว${date ? ' · นัด ' + date : ''}`); renderAll();
  if (date) offerInvite(id);   // มีวันนัด: ส่งคำเชิญ · ไม่มีวันนัดไม่ต้องขึ้นหน้าต่างเพิ่ม (ส่งเมลแจ้งซ้ำได้จากเมนูงาน)
}

