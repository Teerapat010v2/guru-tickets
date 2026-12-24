/* ---------- อินเวนเทอรี่อุปกรณ์ของบริษัทลูกค้า: มีอะไรบ้าง กี่เครื่อง ใครใช้ ----------
   shortcut: ส่งทุกรายการมากับ /api/state (ทีมงานเห็นทุกบริษัท) — แยกโหลดต่อบริษัทเมื่ออุปกรณ์รวมหลายพันรายการ */
const ASSET_TYPES = [['computer', 'คอมพิวเตอร์ตั้งโต๊ะ'], ['laptop', 'โน้ตบุ๊ก'], ['printer', 'เครื่องพิมพ์'], ['network', 'อุปกรณ์เครือข่าย'], ['server', 'เซิร์ฟเวอร์'], ['cctv', 'กล้องวงจรปิด'], ['other', 'อื่น ๆ']];
const ASSET_STATUS = { active: 'ใช้งานอยู่', repair: 'ซ่อม', retired: 'เลิกใช้' };
const ASSET_ICON = { computer: 'pc', laptop: 'laptop', printer: 'print', network: 'router', server: 'server', cctv: 'cctv', other: 'box' };
const devChip = (name: string) => `<i class="dev-ic" aria-hidden="true">${ic(name, 20, 1.8)}</i>`;   // ป้ายไอคอนมุมมน หน้าแถวอุปกรณ์/บริษัท
let invType = 'all';
function setInvType(k) { invType = k; invRefresh(); }
/* อุปกรณ์ลูกค้า: หัวหน้าทีม/ผู้ดูแลเห็นทุกบริษัท · ช่างเห็นเฉพาะบริษัทที่ตัวเองรับผิดชอบงาน MA (server ส่งมาให้เท่านั้น) — เลือกบริษัท → รายการอุปกรณ์ (สแกน QR เพิ่ม/อัปเดตได้) */
let devCid = null;
/* รายชื่อบริษัทในหน้า อุปกรณ์ลูกค้า: บริษัทที่กำลังทำงานอยู่ หรือมีนัด (MA/แจ้งเหตุ) วันนี้ขึ้นก่อน ที่เหลือเรียงตามชื่อ */
function devFocus(u): Record<string, string> {
  const today = new Date().toLocaleDateString('sv'), f: Record<string, string> = {};
  for (const t of visibleTickets(u)) {
    if (!isOpen(t)) continue;
    const mine = isManager(u) || techsOf(t).includes(u.id) || t.assignee === u.id;
    if (!mine) continue;
    if (t.status === 'in_progress') f[t.customer] = 'กำลังทำงานอยู่';
    else if (t.plan?.date === today && !f[t.customer]) f[t.customer] = isMAJob(t) ? 'นัด MA วันนี้' : 'นัดวันนี้';
  }
  return f;
}
const devCompanies = u => { const f = devFocus(u), rk = c => f[c.id] === 'กำลังทำงานอยู่' ? 0 : f[c.id] ? 1 : 2;
  return Object.values(customers).filter(c => canSeeCompany(u, c.id)).sort((a, b) => rk(a) - rk(b) || a.name.localeCompare(b.name, 'th')); };
function openDevices() {
  const u = currentUser; if (!isStaff(u)) return;
  devCid = null; assetSitePre = '';
  const list = devCompanies(u), focus = devFocus(u);
  openModal(`<div class="mh"><h3>อุปกรณ์ลูกค้า</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">${isManager(u) ? 'ทุกบริษัท' : 'เฉพาะบริษัทที่คุณรับผิดชอบงาน MA'} · เลือกบริษัทเพื่อดูอุปกรณ์ที่สแกนเข้าระบบ</p>
    ${list.length ? `<div class="card cols2">${list.map(c => { const n = assets.filter(a => a.customer === c.id).length; return `<button class="trow" onclick="openDevicesOf('${c.id}')">${devChip('building')}<div class="tr-m"><b>${esc(c.name)}</b><small>${focus[c.id] ? `<span class="dv-now">${focus[c.id]}</span> · ` : ''}${n ? n + ' เครื่อง' : 'ยังไม่มีอุปกรณ์'}${c.contract === 'ma' ? ' · MA' : ''}</small></div>${ic('right', 16, 2)}</button>`; }).join('')}</div>` : empty('ยังไม่มีบริษัท MA ที่คุณรับผิดชอบ', 'building')}`);
}
function openDevicesOf(cid) {
  const c = customers[cid]; if (!c || !canSeeCompany(currentUser, cid)) return;
  if (devCid !== cid) invAll = false;
  devCid = cid;
  openModal(`<div class="mh"><button class="ibtn" onclick="openDevices()" aria-label="กลับไปรายชื่อบริษัท">${ic('back', 18, 2)}</button><h3>${esc(c.name)}</h3>${xbtn()}</div>${invList(cid, true)}`);
}
// คำแนะนำจากสเปคที่เครื่องส่งมา: อายุ 6 ปีขึ้นไปควรเปลี่ยน · Windows 10 / RAM ต่ำกว่า 8 GB / ฮาร์ดดิสก์ HDD ควรอัปเกรด
function advice(x) {
  if (!x.specs) return ['ยังไม่มีข้อมูลสเปค', ''];
  const s = x.specs, age = s.year ? new Date().getFullYear() - s.year : 0;
  if (age >= 6) return [`ควรเปลี่ยนเครื่อง · อายุ ${age} ปี`, 'p-pending'];
  if (s.score != null && s.score < 60) return [`ควรตรวจเช็ก · คะแนนสุขภาพ ${s.score}`, 'p-pending'];
  if ((s.os || '').includes('Windows 10') || s.ramGB < 8 || s.diskType === 'HDD') return ['ควรอัปเกรด', 'p-pending'];
  return ['ใช้งานได้ดี', 'p-in_progress'];
}
// การ์ดสเปคละเอียดของเครื่อง (ข้อมูลจากตัวเก็บสเปค) — แสดงในฟอร์มอุปกรณ์ ทีมงานอ่านอย่างเดียว
/* พื้นที่ไดรฟ์: "C: เหลือ 120 GB จาก 476 GB (ใช้ไป 75%)" · ใช้ไป 90% ขึ้นไป = สีแดง ใกล้เต็ม */
const driveFree = s => { const ds = s.drives?.length ? s.drives : s.diskFreeGB != null && s.diskGB ? [{ d: 'C:', sizeGB: s.diskGB, freeGB: s.diskFreeGB }] : [];
  return ds.filter(d => d.sizeGB > 0).map(d => { const used = Math.round((1 - d.freeGB / d.sizeGB) * 100); return `<span${used >= 90 ? ' class="drv-full"' : ''}>${esc(d.d || '')} เหลือ ${num(d.freeGB)} GB จาก ${num(d.sizeGB)} GB (ใช้ไป ${used}%)${used >= 90 ? ' · ใกล้เต็ม' : ''}</span>`; }).join('<br>'); };
function specsCard(x) {
  const s = x?.specs; if (!s) return '';
  const row = (l, v) => v ? `<dt>${l}</dt><dd>${v}</dd>` : '';
  const disks = (s.disks || []).map(d => esc(`${d.name} · ${d.type || '-'} · ${d.sizeGB} GB`)).join('<br>');
  return `<div class="card"><b>สเปคเครื่อง</b><dl class="facts" style="margin-top:8px">${row('รุ่น', esc(s.model))}${row('ชื่อเครื่อง', esc(s.hostname))}${row('Serial', esc(s.serial))}${row('คะแนนสุขภาพ', s.score != null ? `${esc(s.score)}/100${s.verdict ? ' · ' + esc(s.verdict) : ''}` : '')}${row('CPU', esc(s.cpu))}${row('GPU', esc(s.gpu))}${row('RAM', esc(s.ram || (s.ramGB ? s.ramGB + ' GB' : '')))}${row('ดิสก์', disks)}${row('พื้นที่ไดรฟ์', driveFree(s))}${row('ระบบปฏิบัติการ', esc(s.os ? `${s.os} ${s.osBuild || ''}` : ''))}${row('ผู้ใช้ Windows', esc(s.user))}${row('ไลเซนส์ Windows', esc(s.license))}${row('ไลเซนส์หมดอายุ', esc(s.licenseEnd))}${row('Office', esc(s.office))}${row('BIOS', esc(s.bios))}${row('MAC', esc(s.mac))}${row('IP', esc(s.ip))}${row('เปิดเครื่องล่าสุด', esc(s.lastBoot))}${row('ปีที่ผลิต', esc(s.year))}</dl>${x.specsAt ? `<p class="hint" style="margin:6px 0 0">ข้อมูล ${fmtS(new Date(x.specsAt))}</p>` : ''}</div>`;
}
/* ความรุนแรงของปัญหา (มาก = แย่กว่า) เพื่อเลือก 3 เครื่องที่ต้องดูแลก่อน: ซ่อม > ควรเปลี่ยน (อายุมาก) > คะแนนสุขภาพต่ำ > ควรอัปเกรด · 0 = ไม่มีปัญหา/ไม่มีสเปค */
function devSeverity(x) {
  const [msg] = advice(x), age = x.specs?.year ? new Date().getFullYear() - x.specs.year : 0;
  if (x.status === 'repair') return 1000;
  if (!x.specs) return 0;
  if (msg.startsWith('ควรเปลี่ยน')) return 500 + age;
  if (msg.startsWith('ควรตรวจเช็ก')) return 300 + (100 - (x.specs.score ?? 100));
  if (msg === 'ควรอัปเกรด') return 100;
  return 0;
}
/* รายงานอุปกรณ์ของบริษัท (PDF): เลือกได้ว่าจะพิมพ์เครื่องไหน (ตามสถานะ/คำแนะนำ หรือติ๊กทีละเครื่อง) · สรุปเป็นป้ายตัวเลข + การ์ดต่อเครื่องจัดกลุ่มตามความเร่งด่วน */
const DEV_CLS = [['repair', 'ซ่อม', 'dc-repair'], ['replace', 'ควรเปลี่ยน', 'dc-replace'], ['check', 'ควรตรวจเช็ก', 'dc-check'], ['upgrade', 'ควรอัปเกรด', 'dc-upgrade'], ['ok', 'ใช้งานได้ดี', 'dc-ok'], ['nospec', 'ยังไม่มีสเปค', 'dc-nospec'], ['retired', 'เลิกใช้', 'dc-retired']];
const DEV_PROB = ['repair', 'replace', 'check', 'upgrade'];
function devClass(x) {
  if (x.status === 'repair') return 'repair';
  if (x.status === 'retired') return 'retired';
  const [m] = advice(x);
  return !x.specs ? 'nospec' : m.startsWith('ควรเปลี่ยน') ? 'replace' : m.startsWith('ควรตรวจเช็ก') ? 'check' : m === 'ควรอัปเกรด' ? 'upgrade' : 'ok';
}
const devOrder = x => DEV_CLS.findIndex(c => c[0] === devClass(x));
const devCls = x => DEV_CLS.find(c => c[0] === devClass(x));
let arSel: Set<string> = new Set(), arCid = '';
function openAssetReport(cid) {
  const c = customers[cid]; if (!c || !canSeeCompany(currentUser, cid)) return;
  arCid = cid;
  const mine = assets.filter(x => x.customer === cid).sort((a, b) => devOrder(a) - devOrder(b) || a.name.localeCompare(b.name));
  const cnt = k => mine.filter(x => devClass(x) === k).length, nProb = mine.filter(x => DEV_PROB.includes(devClass(x))).length;
  arSel = new Set(mine.filter(x => !nProb || DEV_PROB.includes(devClass(x))).map(x => x.id));
  openModal(`<div class="mh"><h3>รายงานอุปกรณ์ · ${esc(c.name)}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">เลือกกลุ่มที่ต้องการพิมพ์ หรือติ๊กทีละเครื่องด้านล่าง</p>
    <div class="ar-chips"><button class="ar-chip" onclick="arPick('all')">ทั้งหมด <b>${mine.length}</b></button>${nProb ? `<button class="ar-chip" onclick="arPick('prob')">ที่มีปัญหา <b>${nProb}</b></button>` : ''}
      ${DEV_CLS.filter(([k]) => cnt(k)).map(([k, l, cl]) => `<button class="ar-chip ${cl}" onclick="arPick('${k}')">${l} <b>${cnt(k)}</b></button>`).join('')}</div>
    <div class="ar-list">${mine.map(x => { const cl = devCls(x); return `<label class="ar-pick"><input type="checkbox" value="${x.id}" ${arSel.has(x.id) ? 'checked' : ''} onchange="arToggle(this)"><span class="ar-dot ${cl[2]}"></span><span class="ar-n"><b>${esc(x.name)}</b><small>${esc(x.usedBy || '-')}</small></span><span class="ar-tag ${cl[2]}">${cl[1]}</span></label>`; }).join('')}</div>
    <div class="row end"><span class="hint" id="arCount" style="margin:0 auto 0 0"></span><button class="btn" onclick="arGo(false)">ดูตัวอย่าง</button><button class="btn primary" onclick="arGo(true)">${ic('download', 16, 2)}สร้าง PDF</button></div>`);
  arCount();
}
function arCount() { const el = $('arCount'); if (el) el.textContent = `เลือก ${arSel.size} เครื่อง`; }
function arToggle(el) { el.checked ? arSel.add(el.value) : arSel.delete(el.value); arCount(); }
function arPick(k) {
  const list = assets.filter(x => x.customer === arCid);
  arSel = new Set(list.filter(x => k === 'all' || (k === 'prob' ? DEV_PROB.includes(devClass(x)) : devClass(x) === k)).map(x => x.id));
  ($('modalCard') as any).querySelectorAll('.ar-pick input').forEach(i => { i.checked = arSel.has(i.value); });
  arCount();
}
function arGo(pdf) {
  if (!arSel.size) return toast('เลือกอย่างน้อย 1 เครื่อง');
  if (pdf) return downloadAssetPdf();
  closeModal();
  openDoc(`รายงานอุปกรณ์ ${customers[arCid].name}`, assetReportHtml(arCid, [...arSel]), `<button class="btn sm" onclick="downloadAssetPdf()">${ic('download', 16, 2)}ดาวน์โหลด PDF</button>`);
}
function assetReportHtml(cid, ids) {
  const c = customers[cid], all = assets.filter(x => x.customer === cid);
  const pick = (ids ? all.filter(x => ids.includes(x.id)) : all).sort((a, b) => devOrder(a) - devOrder(b) || a.name.localeCompare(b.name));
  const siteName = x => c.sites.find(s => s.id === x.site)?.name || '', typeName = x => ASSET_TYPES.find(t => t[0] === x.type)?.[1] || '';
  const today = new Date().toLocaleDateString('sv'), year = new Date().getFullYear(), docNo = `AR-${cid}-${today.replace(/-/g, '')}`;
  const nAll = k => all.filter(x => devClass(x) === k).length, nPick = k => pick.filter(x => devClass(x) === k).length;
  const spec = x => {
    const s = x.specs; if (!s) return '<span class="ar2-mute">ไม่มีข้อมูลสเปค</span>';
    const j = (arr) => arr.filter(Boolean).map(esc).join(' · ');
    return [esc(s.cpu || ''), j([s.ramGB ? `RAM ${s.ramGB} GB` : s.ram, s.diskType ? `${s.diskType}${s.diskGB ? ' ' + s.diskGB + ' GB' : ''}` : '', s.os]), j([s.year ? `ปี ${s.year} (อายุ ${year - s.year} ปี)` : '', s.score != null ? `คะแนน ${s.score}/100` : ''])].filter(Boolean).join('<br>');
  };
  const rows = pick.map((x, i) => {
    const k = devClass(x), cl = devCls(x), [msg] = advice(x);
    const rec = k === 'repair' ? 'อยู่ระหว่างซ่อม' : DEV_PROB.includes(k) ? msg : k === 'ok' ? 'ใช้งานได้ดี' : k === 'retired' ? 'เลิกใช้งาน' : 'รอข้อมูลสเปค';
    return `<div class="ar2-r keep"><span class="c">${i + 1}</span>
      <span><b>${esc(x.name)}</b><br><span class="ar2-mute">${esc(typeName(x))}</span></span>
      <span>${esc(x.usedBy || '-')}<br><span class="ar2-mute">${esc(siteName(x) || '-')}</span></span>
      <span class="ar2-sn">${esc(x.serial || '-')}</span>
      <span>${spec(x)}</span>
      <span><b class="ar2-st ${DEV_PROB.slice(0, 2).includes(k) ? 'hot' : ''}">${cl[1]}</b><br><span class="ar2-mute">${esc(rec === cl[1] ? '' : rec)}</span>${x.note ? `<br><span class="ar2-mute">หมายเหตุ: ${esc(x.note)}</span>` : ''}</span></div>`;
  }).join('');
  const sumRows = DEV_CLS.filter(([k]) => nAll(k)).map(([k, l]) => `<tr><td>${l}</td><td class="n">${nAll(k)}</td><td class="n">${nPick(k) || '-'}</td></tr>`).join('');
  const names = k => pick.filter(x => devClass(x) === k).map(x => `${esc(x.name)}${x.usedBy ? ` (${esc(x.usedBy)})` : ''}`).join(', ');
  const recs = [['repair', 'อยู่ระหว่างซ่อม — ติดตามความคืบหน้าและกำหนดส่งมอบ'], ['replace', 'ควรเปลี่ยนเครื่อง — เสนอจัดซื้อทดแทนตามอายุและสภาพการใช้งาน'], ['check', 'ควรตรวจเช็ก — นัดตรวจสภาพฮาร์ดแวร์และสุขภาพระบบ'], ['upgrade', 'ควรอัปเกรด — เพิ่ม RAM / เปลี่ยนเป็น SSD / อัปเดตระบบปฏิบัติการ']]
    .filter(([k]) => nPick(k)).map(([k, t]) => `<li><b>${t.split(' — ')[0]} ${nPick(k)} เครื่อง</b> — ${t.split(' — ')[1]}<br><span class="ar2-mute">${names(k)}</span></li>`).join('');
  const scope = pick.length < all.length ? `รายงานฉบับนี้แสดงเฉพาะอุปกรณ์ที่เลือก ${pick.length} จากทั้งหมด ${all.length} รายการ` : `รายงานฉบับนี้ครอบคลุมอุปกรณ์ทั้งหมด ${all.length} รายการ`;
  return paperHead('รายงานสรุปอุปกรณ์ไอที', 'IT Asset Summary Report', `<span class="p-no">เลขที่เอกสาร ${esc(docNo)}</span>`)
    + `<table class="ar2-info"><tr><th>บริษัท</th><td>${esc(c.name)}</td><th>วันที่จัดทำ</th><td>${esc(thDate(today))}</td></tr>
      <tr><th>ผู้ติดต่อ</th><td>${esc(c.contact || '-')}</td><th>ผู้จัดทำ</th><td>${esc(currentUser.name)}</td></tr></table>
    <h2 class="ar2-h keep">1. สรุปภาพรวม</h2>
    <table class="ar2-sum keep"><thead><tr><th>สถานะ</th><th class="n">ทั้งหมดของบริษัท</th><th class="n">ในรายงานนี้</th></tr></thead><tbody>${sumRows}
      <tr class="tot"><td>รวม</td><td class="n">${all.length}</td><td class="n">${pick.length}</td></tr></tbody></table>
    <p class="ar2-scope">${scope}</p>
    ${recs ? `<h2 class="ar2-h keep">2. ข้อเสนอแนะ</h2><ol class="ar2-rec">${recs}</ol>` : ''}
    <h2 class="ar2-h keep">${recs ? '3' : '2'}. รายการอุปกรณ์</h2>
    <div class="ar2-t"><div class="ar2-r ar2-th keep"><span class="c">ที่</span><span>อุปกรณ์</span><span>ผู้ใช้งาน / สถานที่</span><span>Serial No.</span><span>สเปค</span><span>สถานะ / ข้อสังเกต</span></div>${rows}</div>
    <div class="ar2-sign keep"><div><i></i><b>ผู้จัดทำ</b><small>${esc(currentUser.name)}</small><small>วันที่ ${esc(thDate(today))}</small></div><div><i></i><b>ผู้ตรวจสอบ / อนุมัติ</b><small>(................................................)</small><small>วันที่ ........ / ........ / ........</small></div></div>
    <div class="p-foot keep">Guru IT Solution Co., Ltd. · เอกสารฉบับนี้จัดทำโดยระบบ Guru IT Service Desk · ข้อมูล ณ ${esc(thDate(today))}</div>`;
}
async function downloadAssetPdf() {
  const c = customers[arCid]; if (!c) return;
  toast('กำลังสร้าง PDF…');
  try { saveBlob(pdfBlob(await htmlToPdf(assetReportHtml(arCid, [...arSel]))), `รายงานอุปกรณ์-${c.name}-${new Date().toLocaleDateString('sv')}.pdf`); }
  catch (e) { toast(e.message || 'สร้าง PDF ไม่สำเร็จ'); }
}
let invAll = false;   // false = สรุป (3 เครื่องที่ต้องดูแล) · true = รายการทั้งหมด
function setInvAll(v) { invAll = v; invRefresh(); }
function invRefresh() { if (sheetStack.length) renderSheet(); else if (devCid) openDevicesOf(devCid); else openInventory(); }
function invList(cid, edit) {
  const mine = assets.filter(x => x.customer === cid), sites = customers[cid]?.sites || [];
  const by = Object.fromEntries(ASSET_TYPES.map(([k]) => [k, mine.filter(x => x.type === k)])), shown = invType === 'all' ? mine : by[invType] || [];
  const tabs = [['all', 'ทั้งหมด', mine.length], ...ASSET_TYPES.filter(([k]) => by[k].length).map(([k, l]) => [k, l, by[k].length])];
  const typeName = x => ASSET_TYPES.find(t => t[0] === x.type)?.[1] || '';
  // แถวกะทัดรัด: ชื่อ + (ประเภท · ผู้ใช้) · ปัญหาขึ้นบรรทัดสีแดงใต้ชื่อ · รายละเอียดสเปคเปิดดูได้ในฟอร์ม
  const row = (x, why = false) => `<${edit ? `button class="trow dev-row" onclick="openAssetForm('${cid}', '${x.id}')"` : 'div class="trow dev-row"'}>${devChip(ASSET_ICON[x.type] || 'box')}<div class="tr-m"><b>${esc(x.name)}</b><small>${typeName(x)}${x.usedBy ? ' · ' + esc(x.usedBy) : ''}${sites.length > 1 && x.site ? ' · ' + esc(sites.find(s => s.id === x.site)?.name || '') : ''}</small>${why ? `<small class="dev-why">${x.status === 'repair' ? 'อยู่ระหว่างซ่อม' : esc(advice(x)[0])}</small>` : ''}</div>${x.status !== 'active' && !why ? `<span class="pill p-pending">${ASSET_STATUS[x.status]}</span>` : ''}${edit && !why && x.specs ? `<span class="pill ${advice(x)[1]}">${esc(advice(x)[0].split(' · ')[0])}</span>` : ''}${edit ? ic('right', 16, 2) : ''}</${edit ? 'button' : 'div'}>`;
  const repBtn = mine.length ? `<button class="btn sm" onclick="openAssetReport('${cid}')">${ic('doc', 15, 2)}รายงาน PDF</button>` : '';
  const actions = edit ? `<div class="row dev-act"><button class="btn sm" onclick="openScan('${cid}')">${ic('camera', 15, 2)}สแกนคิวอาร์</button><button class="btn sm" onclick="openAssetForm('${cid}')">${ic('plus', 15, 2)}เพิ่มอุปกรณ์</button>${repBtn}</div>` : repBtn ? `<div class="row dev-act">${repBtn}</div>` : '';
  const summary = `<p class="hint" style="margin:0 0 8px">${mine.length ? ASSET_TYPES.filter(([k]) => by[k].length).map(([k, l]) => `${l} ${by[k].length}`).join(' · ') + ` — รวม ${mine.length} รายการ` : 'ยังไม่มีข้อมูลอุปกรณ์'}</p>`;
  if (!mine.length) return actions + summary;
  if (invAll) return actions + summary + `<div class="tbar tk-tabs">${textTabs(tabs, invType, 'setInvType')}</div><div class="card dev-card">${shown.map(x => row(x)).join('') || '<p class="hint">ไม่มีรายการในหมวดนี้</p>'}</div><button class="btn sm" onclick="setInvAll(false)">${ic('back', 15, 2)}กลับไปสรุป</button>`;
  const bad = mine.map(x => ({ x, sev: devSeverity(x) })).filter(o => o.sev > 0).sort((p, q) => q.sev - p.sev), top = bad.slice(0, 3);
  return actions + summary + `<h4 class="sec-h" style="margin-top:6px">ต้องดูแลก่อน${bad.length ? ` <small class="muted">· ${top.length} จาก ${bad.length} เครื่องที่มีปัญหา</small>` : ''}</h4>`
    + (top.length ? `<div class="card dev-card">${top.map(o => row(o.x, true)).join('')}</div>` : '<div class="card"><p class="hint" style="margin:0;text-align:center">ไม่มีเครื่องที่มีปัญหา ✓</p></div>')
    + `<button class="btn block" onclick="setInvAll(true)">ดูอุปกรณ์ทั้งหมด (${mine.length})${ic('right', 15, 2)}</button>`;
}
/* สแกน QR จากโปรแกรมบนเครื่องลูกค้า — 2 แบบ: (1) asset-collector/collect.ps1: {key, specs} บันทึกลงอุปกรณ์ที่มีคีย์ (2) โปรแกรมบันทึกสเปค (pcinfo): {v:1, kind, specs} ไม่มีคีย์
   = ลงทะเบียนเครื่องใหม่ในบริษัทที่เปิดรายการอยู่ (cid) หรืออัปเดตเครื่องเดิมถ้า Serial ตรงกัน */
/* ข้อความบอกสาเหตุเมื่อเปิดกล้องไม่ได้ (เดิมขึ้นข้อความเดียวทุกกรณี จึงไม่รู้ว่าติดที่ไหน) */
const camErr = (e, secure = window.isSecureContext) => !secure ? 'เปิดกล้องไม่ได้ — ต้องเปิดเว็บผ่าน https (หรือ localhost)'
  : e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'กล้องถูกบล็อก — กดไอคอนกล้อง/กุญแจที่แถบที่อยู่เว็บ เลือก "อนุญาต" แล้วเปิดหน้าต่างนี้ใหม่ (หรือถ้า Windows ปิดกล้องไว้ ให้เปิดที่ การตั้งค่า > ความเป็นส่วนตัว > กล้อง)'
  : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'ไม่พบกล้องในเครื่องนี้ — เปิดเว็บบนมือถือ หรือกด "เลือกรูปคิวอาร์" ด้านล่างเพื่อใช้รูป/ภาพหน้าจอแทน'
  : e?.name === 'NotReadableError' || e?.name === 'AbortError' ? 'กล้องถูกใช้งานอยู่ (เช่น Teams / Zoom / แท็บอื่น) — ปิดโปรแกรมนั้นแล้วเปิดหน้าต่างนี้ใหม่'
  : `เปิดกล้องไม่ได้ (${e?.name || e?.message || 'error'}) — ลอง "เลือกรูปคิวอาร์" ด้านล่างแทน`;
let scanTake: ((data: string) => Promise<boolean>) | null = null;
async function openScan(cid) {
  const back = devCid;
  if (!isStaff(currentUser)) return;
  // รับข้อมูลจากคิวอาร์: true = เป็นคิวอาร์ของระบบและจัดการแล้ว · false = คิวอาร์อื่น (ข้าม)
  scanTake = async data => {
    let p = null; try { p = JSON.parse(data); } catch { return false; }   // QR อื่นที่ไม่ใช่ของระบบ
    const fromTool = !p?.key && p?.v === 1 && p.specs && typeof p.specs === 'object';
    if (!fromTool && !(p?.key && p.specs)) return false;
    if (fromTool) { registerScan(cid, cleanScan(p)); return true; }
    try { await api('/assets/collect', p); await loadState(); closeModal(); toast('บันทึกสเปคแล้ว'); renderAll(); if (back) openDevicesOf(back); } catch (e) { toast(e.message); }
    return true;
  };
  openModal(`<div class="mh"><h3>สแกนคิวอาร์เครื่องลูกค้า</h3>${xbtn()}</div><video id="qrv" playsinline muted style="width:100%;border-radius:12px;background:#000"></video><p class="hint" id="qrMsg" role="status">กำลังเปิดกล้อง…</p>
    <label class="btn block" style="margin-top:6px">${ic('camera', 16, 2)}เลือกรูปคิวอาร์ / ถ่ายรูป<input type="file" accept="image/*" hidden onchange="scanFromImage(this)"></label>`);
  const failCam = e => { $('qrv') && (($('qrv') as HTMLElement).hidden = true); if ($('qrMsg')) $('qrMsg').textContent = camErr(e); };
  try { await loadScript('vendor/jsQR.js'); }
  catch { if ($('qrv')) ($('qrv') as HTMLElement).hidden = true; if ($('qrMsg')) $('qrMsg').textContent = 'โหลดตัวอ่านคิวอาร์ไม่ได้ — ตรวจอินเทอร์เน็ต หรือเว็บ cdnjs.cloudflare.com ถูกบล็อกอยู่'; return; }
  let stream: MediaStream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) return failCam(new Error('unsupported'));
    // กล้องหลังก่อน ถ้าไม่มี (เช่น คอมพิวเตอร์ตั้งโต๊ะ) ใช้กล้องใดก็ได้
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .catch(e => (e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? Promise.reject(e) : navigator.mediaDevices.getUserMedia({ video: true })));
  } catch (e) { return failCam(e); }
  try {
    const v = $('qrv') as HTMLVideoElement, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    if (!v) { stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = stream; await v.play(); $('qrMsg').textContent = 'เล็งกล้องที่คิวอาร์บนหน้าจอเครื่องลูกค้า';
    let busy = false;
    const stop = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); };
    const timer = setInterval(async () => {
      if (!$('modal').classList.contains('open')) return stop();   // ปิดหน้าต่างแล้ว → ปิดกล้อง
      if (!v.videoWidth || busy) return;
      c.width = v.videoWidth; c.height = v.videoHeight; g.drawImage(v, 0, 0);
      const code = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (!code) return;
      busy = true;
      if (await scanTake?.(code.data)) stop(); else busy = false;
    }, 250);
  } catch (e) { stream.getTracks().forEach(t => t.stop()); failCam(e); }
}
/* อ่านคิวอาร์จากรูป (ถ่ายด้วยกล้องเครื่อง หรือภาพหน้าจอ) — ใช้เมื่อเปิดกล้องสดไม่ได้ */
async function scanFromImage(input: HTMLInputElement) {
  const f = input.files?.[0]; input.value = ''; if (!f || !scanTake) return;
  const msg = (t: string) => { if ($('qrMsg')) $('qrMsg').textContent = t; };
  msg('กำลังอ่านรูป…');
  try {
    await loadScript('vendor/jsQR.js');
    const bmp = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    const code = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!code) return msg('ไม่พบคิวอาร์ในรูปนี้ — ถ่ายให้เห็นคิวอาร์ชัดเจนทั้งอัน แล้วลองใหม่');
    if (!(await scanTake(code.data))) msg('คิวอาร์นี้ไม่ใช่ของโปรแกรมบันทึกสเปค Guru');
  } catch { msg('อ่านรูปนี้ไม่ได้ — ลองรูปอื่น'); }
}
/* เมนบอร์ดบางรุ่นไม่ได้ใส่ข้อมูลใน BIOS จึงได้ค่าเช่น "To Be Filled By O.E.M." เหมือนกันทุกเครื่อง — ถ้าเก็บไว้ ชื่อรุ่นจะขึ้นเป็นข้อความนี้
   และ Serial ซ้ำกันจะทำให้เครื่องใหม่ถูกนับเป็นเครื่องเดิม (อัปเดตทับ ไม่เพิ่มเครื่องใหม่) → ตัดค่าที่ไม่ใช่ข้อมูลจริงทิ้ง */
const JUNK_SPEC = /^(to be filled by o\.?e\.?m\.?|default string|system (product name|serial number|manufacturer|version)|not (specified|available|applicable)|n\/a|none|unknown|o\.?e\.?m\.?|oem|type1(productconfigid|serial)|0+|123456789\d*|x+|-+)$/i;
const goodSpec = (v: any) => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t && !JUNK_SPEC.test(t) ? t : ''; };
const cleanModel = (v: any) => String(v ?? '').split(/\s+/).filter(w => w).join(' ').replace(/(to be filled by o\.?e\.?m\.?\s*)+/gi, '').replace(/\b(default string|system product name)\b/gi, '').replace(/\s+/g, ' ').trim();
function cleanScan(p) {
  const s = { ...p.specs };
  s.serial = goodSpec(s.serial) || goodSpec(s.board?.serial) || '';
  s.model = goodSpec(cleanModel(s.model)) || goodSpec(s.board?.product ? `${goodSpec(s.board.vendor)} ${goodSpec(s.board.product)}`.trim() : '') || goodSpec(s.hostname) || '';
  return { ...p, specs: s };
}
async function registerScan(cid, p) {
  const back = devCid;
  const sn = String(p.specs.serial || '').trim().toLowerCase(), mac = String(p.specs.mac || '').trim().toLowerCase(), host = String(p.specs.hostname || '').trim().toLowerCase();
  // เครื่องที่ไม่มี Serial จริง (BIOS ว่าง) → จับคู่ด้วย MAC แล้วค่อยชื่อเครื่องในบริษัทเดียวกัน กันสแกนเครื่องเดิมซ้ำแล้วเพิ่มเป็นเครื่องใหม่
  const found = assets.find(a => a.collectKey && (sn ? (a.serial || '').trim().toLowerCase() === sn : (mac && (a.specs?.mac || '').trim().toLowerCase() === mac) || (!mac && host && a.customer === cid && (a.specs?.hostname || '').trim().toLowerCase() === host)));
  if (!found) { closeModal(); return openAssetForm(cid, '', p); }
  try {
    await api('/assets/collect', { key: found.collectKey, specs: p.specs }); await loadState(); closeModal();
    toast(`อัปเดตสเปค ${found.name} แล้ว${found.customer !== cid ? ` (เครื่องนี้อยู่ในบริษัท ${custName(found.customer)})` : ''}`, 5000); renderAll(); if (back) openDevicesOf(back);
  } catch (e) { toast(e.message); }
}
/* Contact Person ดูรายการอุปกรณ์ของบริษัทตัวเอง (ดูอย่างเดียว) */
function openInventory() { devCid = null; invAll = false; const cid = currentUser.customer; openModal(`<div class="mh"><h3>อุปกรณ์ของบริษัท</h3>${xbtn()}</div>${invList(cid, false)}`); }
/* ตัวสร้าง QR เดาว่าเป็น "โน้ตบุ๊ก" ถ้าเครื่องมีแบตเตอรี่ ทำให้ All-in-One ที่มีแบต/UPS ขึ้นผิดประเภท — ถ้ารุ่นเป็น All-in-One ให้ถือเป็นคอมพิวเตอร์ตั้งโต๊ะ
   (ชื่อรุ่นที่ระบุ AIO ชัดเจน · Lenovo รหัสรุ่น F0xx… คือ IdeaCentre AIO · iMac/ProOne/EliteOne ฯลฯ) */
const AIO_RE = /all[s-]*in[s-]*one|aio|imac|proone|eliteone|ideacentres*(aio|ad)|f0[a-z0-9]{2}d{3}[a-z]{2,4}|aspires*[cz]d|veritons*z|vivos*aio|vd{3}s*aio/i;
const scanKind = (pre: any) => (pre?.kind === 'laptop' && AIO_RE.test(`${pre.specs?.model || ''} ${pre.specs?.hostname || ''}`) ? 'computer' : pre?.kind);
let scanPre = null;   // {kind, specs} จาก QR ที่สแกน — ใช้เติมฟอร์มและแนบสเปคตอนบันทึกเครื่องใหม่
/* ประวัติงานของเครื่อง: ใบรายงานที่ช่างติ๊กเครื่องนี้ (ใหม่สุดก่อน) */
function devHistory(aid) {
  const rows = tickets.filter(t => t.report?.devices?.some(d => d.id === aid)).sort((a, b) => b.report.at - a.report.at);
  return `<div class="card rd-hist"><b>ประวัติงานของเครื่องนี้</b>${rows.length ? rows.slice(0, 20).map(t => { const d = t.report.devices.find(y => y.id === aid);
    return `<button class="rd-hr" onclick="closeModal();openTicket('${t.id}')"><span class="mono">${fmtD(t.report.at)}</span><span><b data-notr>${esc(t.subject)}</b><small>${(d.acts || []).map(actLabel).join(' · ') || '-'} · ${esc(nameOf(t.report.by))}</small></span>${ic('right', 15, 2)}</button>`; }).join('') : '<p class="hint" style="margin:4px 0 0">ยังไม่มีงานที่บันทึกกับเครื่องนี้</p>'}</div>`;
}
function openAssetForm(cid, id, pre = null) {
  if (!isStaff(currentUser)) return;
  const x = id ? assets.find(a => a.id === id) : null, c = customers[cid];
  scanPre = x ? null : pre;
  const people = Object.values(users).filter(u => u.role === 'customer' && u.customer === cid && !u.removed).map(u => u.name);
  openModal(`<div class="mh"><h3>${x ? 'แก้ไขอุปกรณ์' : 'เพิ่มอุปกรณ์'}</h3>${xbtn()}</div><p class="hint" style="margin:0">${esc(c.name)}</p>
    ${x || scanPre ? '' : `<button type="button" class="btn block" style="margin-top:8px" onclick="openScan('${cid}')">${ic('camera', 16, 2)}สแกนคิวอาร์เครื่องลูกค้า (เติมสเปคให้อัตโนมัติ)</button><p class="hint" style="margin:6px 0 0;text-align:center">หรือกรอกเองด้านล่าง</p>`}
    <label class="fl">ประเภท<select id="asType">${ASSET_TYPES.map(([k, l]) => `<option value="${k}" ${(x?.type || (ASSET_TYPES.some(t => t[0] === scanKind(scanPre)) ? scanKind(scanPre) : invType !== 'all' ? invType : 'computer')) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="fl">ยี่ห้อ / รุ่น <em>*</em><input id="asName" maxlength="100" value="${esc(x?.name || scanPre?.specs.model || '')}" placeholder="เช่น Dell OptiPlex 3080"></label>
    <div class="two"><label class="fl">ผู้ใช้งาน<input id="asUser" maxlength="100" list="asPeople" value="${esc(x?.usedBy || scanPre?.specs.user || '')}" placeholder="ใครใช้เครื่องนี้"><datalist id="asPeople">${people.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
      <label class="fl">Serial / Asset tag<input id="asSerial" maxlength="60" value="${esc(x?.serial || scanPre?.specs.serial || '')}"></label></div>
    ${c.sites.length > 1 ? `<label class="fl">สถานที่<select id="asSite"><option value="">ไม่ระบุ</option>${c.sites.map(s => `<option value="${s.id}" ${x?.site === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : `<input type="hidden" id="asSite" value="${c.sites[0]?.id || ''}">`}
    <label class="fl">สถานะ<select id="asStatus">${Object.entries(ASSET_STATUS).map(([k, l]) => `<option value="${k}" ${(x?.status || 'active') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="fl">หมายเหตุ<textarea id="asNote" rows="2" maxlength="500">${esc(x?.note || '')}</textarea></label>
    ${specsCard(x || (scanPre && { specs: scanPre.specs }))}
    ${x?.collectKey ? `<div class="card"><b>ตัวเก็บสเปคอัตโนมัติ</b><p class="hint" style="margin:4px 0 6px">คัดลอกคำสั่งนี้ไปรันใน PowerShell บนเครื่องนี้ จะขึ้น QR ให้ช่างสแกนด้วยปุ่มสแกนคิวอาร์ในหน้านี้</p><code class="mono" style="word-break:break-all;font-size:0.75rem">powershell -ExecutionPolicy Bypass -Command "iwr ${location.origin}/asset-collector/collect.ps1 -OutFile $env:TEMP\\collect.ps1; & $env:TEMP\\collect.ps1 -Key ${x.collectKey}"</code>${x.specsAt ? `<p class="hint" style="margin:6px 0 0">ข้อมูลล่าสุด ${fmtS(new Date(x.specsAt))}</p>` : ''}</div>` : ''}
    ${x ? devHistory(x.id) : ''}
    <div class="err" id="asErr" role="alert"></div>
    <div class="row end">${x && isManager(currentUser) ? `<button class="btn" onclick="openHistoryOf('${x.id}')">${ic('clock', 15, 2)}ประวัติ</button>` : ''}${x ? `<button class="btn ghost-red" onclick="delAsset('${cid}', '${x.id}')">ลบ</button>` : '<button class="btn" onclick="closeModal()">ยกเลิก</button>'}<button class="btn primary" onclick="saveAsset('${cid}', '${x?.id || ''}')">บันทึก</button></div>`);
  const site = document.getElementById('asSite') as HTMLSelectElement | HTMLInputElement | null;
  if (!x && assetSitePre && site) { try { site.value = assetSitePre; } catch { /* สถานที่ไม่อยู่ในรายการ → ปล่อยเป็นไม่ระบุ */ } }
}
/* เพิ่มอุปกรณ์จากหน้างาน: เปิดฟอร์มของบริษัทและสถานที่ของงานนี้ทันที (ในฟอร์มมีปุ่มสแกนคิวอาร์) */
let assetSitePre = '';
function openAssetFromTicket(id) {
  const tk = tickets.find(t => t.id === id); if (!tk) return;
  devCid = null; assetSitePre = tk.siteId || ''; openAssetForm(tk.customer, '');
}
async function saveAsset(cid, id) {
  const back = devCid;
  const body: any = { customerId: cid, type: $('asType').value, name: $('asName').value.trim(), usedBy: $('asUser').value.trim(), serial: $('asSerial').value.trim(), siteId: $('asSite').value, status: $('asStatus').value, note: $('asNote').value.trim() };
  if (!body.name) { $('asErr').textContent = 'กรุณากรอกยี่ห้อ / รุ่น'; return; }
  if (!id && scanPre) body.specs = scanPre.specs;
  if (!await call(id ? `/assets/${id}` : '/assets', body, 'asErr')) return;
  scanPre = null; assetSitePre = ''; closeModal(); toast(body.specs ? 'บันทึกอุปกรณ์พร้อมสเปคแล้ว' : 'บันทึกแล้ว'); renderAll(); if (back) openDevicesOf(back);
}
/* ลบแบบกดสองครั้ง: window.confirm ถูกบล็อกในหน้าต่างแอป จึงไม่ใช้ (เหมือน deleteMa) */
function delAsset(cid, id) {
  const back = devCid;
  const x = assets.find(a => a.id === id); if (!x) return;
  confirmDo(`ลบอุปกรณ์ ${x.name || x.id}?`, 'อุปกรณ์นี้จะหายจากรายการของบริษัท', async () => {
    if (!await call(`/assets/${id}`, { ...x, customerId: cid, siteId: x.site || '', removed: true }, 'cfErr')) return;
    closeModal(); toast('ลบแล้ว'); renderAll(); if (back) openDevicesOf(back);
  }, () => openAssetForm(cid, id));
}
/* พนักงานของบริษัท: บัญชีที่ใช้งานอยู่ (Contact Person = หัวหน้าพนักงาน / พนักงาน) + คำขอสมัครที่ยังรอContact Personยืนยัน */
function staffPane(cid) {
  const members = Object.values(users).filter(x => x.role === 'customer' && x.customer === cid && !x.removed).sort((a, b) => (b.approver ? 1 : 0) - (a.approver ? 1 : 0) || a.name.localeCompare(b.name, 'th'));
  const pend = joinRequests.filter(r => r.customer === cid && r.status === 'pending');
  const row = (name, sub, pill, cls = '') => `<div class="trow jrow"><span class="javatar">${ic('user', 20, 1.8)}</span><div class="tr-m"><b>${esc(name)}</b><small>${sub}</small></div><span class="pill ${cls}">${pill}</span></div>`;
  const contact = x => [x.email && `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>`, x.phone && `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>`].filter(Boolean).join(' · ') || '-';
  return members.length + pend.length
    ? `<div class="card">${members.map(x => row(x.name, contact(x), x.approver ? 'Contact Person' : 'พนักงาน', x.approver ? 'p-in_progress' : '')).join('')}${pend.map(r => row(r.name, contact(r), 'รอยืนยัน', 'p-pending')).join('')}</div>`
    : empty('ยังไม่มีพนักงานในระบบ — ให้Contact Personส่งลิงก์ชวนหรือแจ้งรหัสบริษัท', 'user');
}
function partnerSheet(id) {
  const c = customers[id], u = currentUser;
  if (!c || !canSeeCompany(u, id)) return [id, empty('ไม่พบข้อมูล', 'search')];
  const tks = tickets.filter(t => t.customer === id).sort(byPriority);
  const manage = canManagePartners(u);
  const siteCards = c.sites.map(s => { const n = tks.filter(t => t.siteId === s.id && isOpen(t)).length;
    return `<div class="card site">
      <div class="site-head"><i>${ic('pin', 18, 2)}</i><b>${esc(s.name)}</b>${n ? `<span class="pill p-in_progress">${n} งานเปิด</span>` : ''}</div>
      <p class="addr">${esc(s.address)}</p>
      ${s.contact || s.phone ? `<div class="hint">ผู้ติดต่อ: ${esc(s.contact || '-')}${s.phone ? ` · <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>` : ''}</div>` : ''}
      <div class="row"><a class="btn sm" href="${esc(siteMap(s))}" target="_blank" rel="noopener">${ic('pin', 15, 2)}เปิดแผนที่</a>
        ${manage ? `<button class="btn sm" onclick="openSiteForm('${id}','${s.id}')">${ic('pen', 15, 2)}แก้ไข</button>` : ''}</div></div>`; }).join('');
  // ช่างที่ประจำตารางนี้: จุดแดงถ้าเดือนนี้ยังไม่ได้ไป พร้อมวันที่ต้องไป
  const md = maDue.find(x => x.customerId === id), thisMonth = new Date().toLocaleDateString('sv').slice(0, 7);
  const maBadge = md ? (md.next.slice(0, 7) === thisMonth ? `<div class="card"><b><span class="mdot" aria-hidden="true"></span>เดือนนี้ยังไม่ได้ไป</b><small>ต้องไปวันที่ ${fmtD(new Date(md.next + 'T00:00'))}</small></div>` : `<div class="card"><b>เดือนนี้ไปแล้ว</b><small>ครั้งถัดไป ${fmtD(new Date(md.next + 'T00:00'))}</small></div>`) : '';
  // ประวัติงาน: แยก งาน MA กับ แจ้งเหตุ เป็นแท็บย่อย (งานค้างอยู่ด้านบนของแต่ละกลุ่ม)
  const histMA = tks.filter(isMAJob), histSvc = tks.filter(t => !isMAJob(t) && typeOf(t) !== 'line'), histLine = tks.filter(t => typeOf(t) === 'line');   // แยกตาม typeOf เดียวกับทุกหน้า
  const histTabNow = ['svc', 'line'].includes(histTab) ? histTab : 'ma', histNow = histTabNow === 'svc' ? histSvc : histTabNow === 'line' ? histLine : histMA;
  const histBody = `<div class="tbar tk-tabs">${textTabs([['ma', MA_NAME(), histMA.length], ['svc', 'งานช่าง/บริการ', histSvc.length], ['line', 'ทิกเก็ต', histLine.length]], histTabNow, 'setHistTab')}</div>${histNow.length ? list(histNow) : empty(histTabNow === 'svc' ? 'ยังไม่มีงานแจ้งเหตุ' : histTabNow === 'line' ? 'ยังไม่มีทิกเก็ต' : 'ยังไม่มีงาน MA', 'list')}`;
  const info = `<div class="card">
      <div class="badges"><span class="tag">${CONTRACT_LABEL[c.contract] || '-'}</span><span class="sp"></span>${manage ? `<button class="btn sm" onclick="openPartnerForm('${id}')">${ic('pen', 15, 2)}แก้ไข</button><button class="btn sm ghost-red" onclick="openCompanyDelete('${id}')">${ic('trash', 15, 2)}ลบ</button>` : ''}</div>
      <h3 class="tk-title">${esc(c.name)}</h3>
      <dl class="facts"><dt>รหัสบริษัท</dt><dd><b class="mono">${esc(id)}</b> <button class="btn link sm" onclick="copyCode('${esc(id)}')">คัดลอก</button></dd>
        <dt>ผู้ติดต่อหลัก</dt><dd>${esc(c.contact || '-')}</dd>
        <dt>โทร</dt><dd>${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : '-'}</dd>
        <dt>อีเมล</dt><dd>${emailLinks(c.email)}</dd>
        ${c.engName ? `<dt>ชื่อภาษาอังกฤษ</dt><dd>${esc(c.engName)}</dd>` : ''}${c.website ? `<dt>เว็บไซต์</dt><dd>${webLink(c.website)}</dd>` : ''}${c.onsiteFee != null ? `<dt>ค่าเบี้ยเลี้ยง On-site</dt><dd>${num(c.onsiteFee)} บาท/ครั้ง</dd>` : ''}</dl>
    </div>`;
  return [c.name, `${maBadge}
    ${isManager(u) ? `<button class="mcard" onclick="rpt.partner='${id}';rpt.view='summary';goTab('reports')"><i>${ic('chart', 22)}</i><div><b>รายงานผลงานของบริษัทลูกค้านี้</b><small>สรุปงานที่ทำ พร้อมพิมพ์ส่งลูกค้า</small></div>${ic('right', 18, 2)}</button>` : ''}
    ${paneTabs(id, [{ k: 'sites', l: 'สถานที่', n: c.sites.length, body: (siteCards || empty('ยังไม่มีสถานที่', 'pin')) + (manage ? `<button class="btn sm" onclick="openSiteForm('${id}')">${ic('plus', 15, 2)}เพิ่มสถานที่</button>` : '') }, { k: 'staff', l: 'พนักงาน', n: Object.values(users).filter(x => x.role === 'customer' && x.customer === id && !x.removed).length + joinRequests.filter(r => r.customer === id && r.status === 'pending').length, body: staffPane(id) }, { k: 'inv', l: 'อุปกรณ์', n: assets.filter(x => x.customer === id).length, body: invList(id, true) }, { k: 'hist', l: 'ประวัติ', n: tks.length, body: histBody }, manage && c.contract === 'ma' && { k: 'ma', l: 'MA ประจำเดือน', n: maSchedules.filter(x => x.customerId === id).length, body: maPane(id) }])}${fold('co-info', 'ข้อมูลบริษัท', info, { open: false })}`];
}
const maDayOpts = (sel?) => Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${(sel || new Date().getDate()) === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('');
const maTechOpts = (sel?) => `<option value="">ยังไม่กำหนด (มอบหมายทีหลังได้)</option>${Object.values(users).filter(t => t.role === 'technician' && !t.removed).map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}`;
/* อีเมลแยกช่องละ 1 อีเมล (+ เพิ่มอีเมล · x ลบ) — เก็บรวมคั่นด้วย , เหมือนเดิม */
const emlRow = (v = '', ph = 'name@company.com') => `<div class="eml-row"><input type="email" inputmode="email" maxlength="120" autocomplete="off" value="${esc(v)}" placeholder="${ph}" aria-label="อีเมล"><button type="button" class="pj-ib" onclick="emlDel(this)" aria-label="ลบอีเมลนี้">${ic('x', 15, 2)}</button></div>`;
const emlList = (id: string, val = '') => { const xs = String(val || '').split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
  return `<div class="eml-list" id="${id}">${(xs.length ? xs : ['']).map(x => emlRow(x)).join('')}</div><button type="button" class="btn link sm eml-add" onclick="emlAdd('${id}')">${ic('plus', 14, 2.2)}เพิ่มอีเมล</button>`; };
function emlAdd(id: string) { $(id).insertAdjacentHTML('beforeend', emlRow()); ($(id).lastElementChild.querySelector('input') as HTMLInputElement).focus(); }
function emlDel(b: HTMLElement) { const row = b.parentElement, list = row.parentElement; if (list.children.length > 1) row.remove(); else (row.querySelector('input') as HTMLInputElement).value = ''; }
const emlVals = (id: string) => [...(($(id) as HTMLElement).querySelectorAll("input") as NodeListOf<HTMLInputElement>)].map(x => x.value.trim()).filter(Boolean);
function openPartnerForm(id, defContract = '') {
  if (!canManagePartners(currentUser)) return;
  partnerBranchAfter = '';   // เปิดฟอร์มจากที่อื่น = ไม่ใส่สาขาให้ (newCustInBranch ตั้งค่าหลังเปิดฟอร์ม)
  const c = id ? customers[id] : null;
  openModal(`<div class="mh"><h3>${c ? 'แก้ไขบริษัทลูกค้า' : defContract === 'project' ? 'เพิ่มลูกค้าโปรเจกต์' : 'เพิ่มบริษัทลูกค้า'}</h3>${xbtn()}</div>
    <label class="fl">ชื่อบริษัท / องค์กร <em>*</em><input id="pName" value="${esc(c?.name || '')}" placeholder="เช่น บริษัท ตัวอย่าง จำกัด"></label>
    <label class="fl">รูปแบบสัญญา<select id="pContract" onchange="$('pMaBox') && ($('pMaBox').hidden = this.value !== 'ma')">${Object.entries(CONTRACT_LABEL).map(([k, v]) => `<option value="${k}" ${(c?.contract || defContract) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${c ? '' : `<div id="pMaBox" ${defContract && defContract !== 'ma' ? 'hidden' : ''}><div class="divider">MA ประจำเดือน <small class="muted">(ตั้งครั้งเดียว ระบบสร้างงานและมอบหมายช่างให้ทุกเดือน)</small></div>
      <div class="two"><label class="fl">ทำทุกวันที่<select id="pMaDay">${maDayOpts()}</select></label><label class="fl">ช่างประจำ<select id="pMaWho">${maTechOpts()}</select></label></div></div>`}
    <div class="two"><label class="fl">ผู้ติดต่อหลัก<input id="pContact" value="${esc(c?.contact || '')}"></label>
    <label class="fl">โทร<input id="pPhone" type="tel" value="${esc(c?.phone || '')}"></label></div>
    <div class="fl">อีเมลบริษัท <small class="muted">ช่องละ 1 อีเมล</small>${emlList('pEmail', c?.email || '')}</div>
    <label class="fl">ตัวย่อ <small class="muted">ใช้เดาบริษัทจากชื่อ LINE / ชื่อกลุ่ม · หลายตัวคั่นด้วย ,</small><input id="pShort" maxlength="60" value="${esc(c?.shortName || '')}" placeholder="เช่น GCF, SSC"></label>
    <label class="fl">ชื่อภาษาอังกฤษ <small class="muted">ไม่บังคับ</small><input id="pEng" maxlength="150" value="${esc(c?.engName || '')}" placeholder="เช่น Example Co., Ltd."></label>
    <div class="two"><label class="fl">เว็บไซต์<input id="pWeb" maxlength="200" inputmode="url" autocomplete="off" value="${esc(c?.website || '')}" placeholder="www.example.com"></label>
    <label class="fl">เบี้ยเลี้ยง On-site (บาท/ครั้ง)<input id="pFee" type="number" inputmode="numeric" min="0" step="1" value="${c?.onsiteFee ?? ''}"></label></div>
    ${c ? '' : `<div class="divider">สถานที่แรก</div>
    <label class="fl">ชื่อสถานที่ <em>*</em><input id="sName" placeholder="เช่น สำนักงานใหญ่"></label>
    <label class="fl">ที่อยู่ <em>*</em><textarea id="sAddr" rows="2" placeholder="เลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"></textarea></label>
    ${MAP_FIELD('sMap')}`}
    <div class="err" id="pErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="savePartner(${c ? `'${id}'` : ''})">บันทึก</button></div>`);
  focusLater('pName');
}
async function savePartner(id) {
  const u = currentUser; if (!canManagePartners(u)) return;
  const name = $('pName').value.trim();
  if (!name) { $('pErr').textContent = 'กรุณากรอกชื่อบริษัทลูกค้า'; return; }
  const emailTokens = emlVals('pEmail'), badEmail = emailTokens.find(t => !validEmail(t.toLowerCase()));
  if (badEmail) { $('pErr').textContent = `อีเมลบริษัทไม่ถูกต้อง: ${badEmail}`; return; }
  const data = { name, contract: $('pContract').value, contact: $('pContact').value.trim(), phone: $('pPhone').value.trim(), email: emailTokens.join(', '),
    engName: $('pEng').value.trim(), shortName: $('pShort').value.trim(), website: $('pWeb').value.trim(), onsiteFee: $('pFee').value.trim() };
  /* Contact Person = บัญชีลูกค้าคนแรกของบริษัท (approver) — server สร้างบัญชีพร้อมรหัสผ่านเริ่มต้น */
  const rep = normEmail($('pRepEmail')?.value), repPassword = $('pRepPw')?.value || '';
  const repErr = !rep ? '' : emailErr(rep) || (repPassword ? pwErr(repPassword, true) : '');
  if (repErr) { $('pErr').textContent = repErr; return; }
  const ma = !id && data.contract === 'ma' ? { dayOfMonth: +$('pMaDay').value, assignee: $('pMaWho').value } : null;   // อ่านก่อนปิดหน้าต่าง
  const site = id ? undefined : { name: $('sName').value.trim(), address: $('sAddr').value.trim(), mapUrl: $('sMap').value.trim() };
  if (site && (!site.name || !site.address)) { $('pErr').textContent = 'กรุณากรอกชื่อและที่อยู่ของสถานที่แรก'; return; }
  if (site && mapUrlErr(site.mapUrl)) { $('pErr').textContent = mapUrlErr(site.mapUrl); return; }
  const d = await call(id ? `/customers/${id}` : '/customers', { ...data, site, repEmail: rep, repPassword }, 'pErr');
  if (!d) return;
  if (ma) { try { await api('/ma-schedules', { customerId: d.id, name: customers[d.id]?.name || name, description: '', startTime: '', siteId: '', priority: 'medium', active: true, ...ma }); maLoaded = false; } catch (e) { toast(e.message); } }
  if (!id && partnerBranchAfter) { const bid = partnerBranchAfter; partnerBranchAfter = ''; try { await api(`/branches/${bid}/customers`, { add: [d.id] }); if (customers[d.id]) customers[d.id].branch = bid; } catch (e) { toast(e.message); } }
  closeModal(); toast(id ? 'บันทึกแล้ว' : rep ? `เพิ่ม ${name} แล้ว — ตัวแทนเข้าระบบด้วย ${rep}` : `เพิ่ม ${name} แล้ว`); renderAll();
  if (ma) await runMaNow();   // ถึงกำหนดแล้วก็สร้างงานเดือนนี้ให้เลย
  if (!id) openPartner(d.id);
}
function openSiteForm(cid, sid) {
  if (!canManagePartners(currentUser)) return;
  const s = sid ? customers[cid].sites.find(x => x.id === sid) : null;
  openModal(`<div class="mh"><h3>${s ? 'แก้ไขสถานที่' : 'เพิ่มสถานที่'}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(custName(cid))}</p>
    <label class="fl">ชื่อสถานที่ <em>*</em><input id="sName" value="${esc(s?.name || '')}" placeholder="เช่น สาขาบางนา"></label>
    <label class="fl">ที่อยู่ <em>*</em><textarea id="sAddr" rows="3" placeholder="เลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์">${esc(s?.address || '')}</textarea></label>
    ${MAP_FIELD('sMap', s?.mapUrl || '')}
    <div class="two"><label class="fl">ผู้ติดต่อที่สถานที่<input id="sContact" value="${esc(s?.contact || '')}"></label>
    <label class="fl">โทร<input id="sPhone" type="tel" value="${esc(s?.phone || '')}"></label></div>
    <label class="fl">เบี้ยเลี้ยง On-site MA ของสถานที่นี้ (บาท/ครั้ง) <small>ไม่บังคับ — เว้นว่าง = ใช้ค่าของบริษัท${customers[cid].onsiteFee > 0 ? ` (${num(customers[cid].onsiteFee)} บาท)` : ''} · ตั้งไว้เมื่อสาขานี้อยู่ไกล</small><input id="sFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${s?.onsiteFee ?? ''}" placeholder="เช่น 500"></label>
    <div class="err" id="sErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveSite('${cid}'${sid ? `,'${sid}'` : ''})">บันทึก</button></div>`);
  focusLater('sName');
}
async function saveSite(cid, sid) {
  const u = currentUser; if (!canManagePartners(u)) return;
  const data = { name: $('sName').value.trim(), address: $('sAddr').value.trim(), mapUrl: $('sMap').value.trim(), contact: $('sContact').value.trim(), phone: $('sPhone').value.trim(), onsiteFee: $('sFee').value.trim() };
  if (!data.name || !data.address) { $('sErr').textContent = 'กรุณากรอกชื่อและที่อยู่'; return; }
  if (mapUrlErr(data.mapUrl)) { $('sErr').textContent = mapUrlErr(data.mapUrl); return; }
  if (!await call(`/customers/${cid}/sites${sid ? `/${sid}` : ''}`, data, 'sErr')) return;
  closeModal(); toast('บันทึกสถานที่แล้ว'); renderAll();
}

