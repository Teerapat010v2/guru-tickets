/* ---------- แนะนำหมวดงานจากข้อความลูกค้า (ใช้จับคู่ช่างที่ถนัด) ---------- */
const CAT_WORDS = { printer: ['พิมพ์', 'ปริ้น', 'printer', 'หมึก'], network: ['เน็ต', 'wifi', 'ไวไฟ', 'เครือข่าย', 'lan'], account: ['รหัส', 'password', 'vpn', 'ล็อกอิน', 'login', 'อีเมล'],
  cctv: ['กล้อง', 'cctv', 'nvr'], install: ['ติดตั้ง', 'ลงโปรแกรม'], repair: ['เสีย', 'ซ่อม', 'จอ', 'เปิดไม่ติด', 'ค้าง', 'พัง'] };
const guessCategory = text => { const s = String(text).toLowerCase(); return Object.keys(CAT_WORDS).find(k => CAT_WORDS[k].some(w => s.includes(w))) || 'other'; };
console.assert(guessCategory('เครื่องพิมพ์ชั้น 2 พิมพ์ไม่ออก') === 'printer' && guessCategory('ติดตั้งกล้องหน้าร้าน') === 'cctv' && guessCategory('สวัสดี') === 'other', 'guessCategory');

/* ---------- GPS: ระยะทางและเวลาถึงโดยประมาณ ---------- */
const toRad = d => d * Math.PI / 180;
function kmBetween([a, b], [c, d]) { const h = Math.sin(toRad(c - a) / 2) ** 2 + Math.cos(toRad(a)) * Math.cos(toRad(c)) * Math.sin(toRad(d - b) / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); }
console.assert(kmBetween([13.75, 100.5], [13.75, 100.5]) === 0 && Math.abs(kmBetween([0, 0], [0, 1]) - 111.19) < .1, 'kmBetween');
// shortcut: ระยะเส้นตรง ×1.3 และความเร็วเมืองคงที่ 25 กม./ชม. — ใช้ Directions API (Google/Longdo) เมื่อต้องการตามถนนและการจราจรจริง
function eta(m) {
  const s = siteById(m.siteId); if (!s?.lat || !m.posLL) return null;
  const km = kmBetween(m.posLL, [s.lat, s.lng]) * 1.3;
  return { km, min: Math.max(1, Math.round(km / 25 * 60)) };
}
const etaText = e => !e ? '' : e.km < .1 ? 'ถึงที่หมายแล้ว' : `อีก ${num(e.km)} กม. · ประมาณ ${e.min} นาที`;
/* แปลงพิกัดเป็นตำแหน่งบนแผนที่จำลอง: จุดเริ่ม (15,80) → ที่หมาย (85,20) */
function mapXY(m, ll) {
  const s = siteById(m.siteId), a = m.startLL;
  return [15 + 70 * (ll[1] - a[1]) / ((s.lng - a[1]) || 1), 80 - 60 * (ll[0] - a[0]) / ((s.lat - a[0]) || 1)];
}

/* ---------- โน้ตส่วนตัวของแต่ละบัญชี ---------- */
// shortcut: โน้ตเก็บในเบราว์เซอร์เครื่องนี้ — ย้ายไปเก็บที่ server เมื่อต้องเปิดจากหลายเครื่อง
const notesKey = () => `gitsd-notes-${currentUser.id}`;
/* วิธีใช้งานสั้น ๆ ตามบทบาท (ไม่มีเอกสารอื่น — เปิดจากหน้า ฉัน) */
const HELP_STEPS: Record<string, string[]> = {
  customer: ['กดปุ่ม "แจ้งปัญหา" เล่าอาการสั้น ๆ แนบรูปได้ แล้วส่ง', 'ติดตามสถานะที่หน้า "งานของฉัน" ทีมงานจะติดต่อกลับและนัดวันเข้าไป', 'เมื่อช่างทำเสร็จ จะมีรายการ "รอคุณเซ็นรับ" — ตรวจงานแล้วเซ็นรับและให้คะแนน', 'ติดต่อทีมงานหรือร้องเรียนได้จากปุ่มบนหน้าแรก', 'เปิดแจ้งเตือนในหน้า ฉัน > ตั้งค่า จะได้ไม่พลาดความคืบหน้า'],
  technician: ['งานที่ได้รับมอบหมายอยู่ที่หน้าแรก กดเปิดดูรายละเอียดและกดเริ่มงาน', 'บันทึกความคืบหน้าและแนบรูประหว่างทำงานได้ที่หน้างานนั้น', 'ทำเสร็จกด "ทำเสร็จ" กรอกใบรายงาน แล้วให้ลูกค้าเซ็นบนเครื่อง หรือส่งให้เซ็นในแอป', 'หลังออกใบรายงาน ต้องกดส่งอีเมลยืนยันถึงลูกค้า ระบบแนบ PDF ให้', 'ค่าน้ำมัน/ทางด่วน: กด "แนบสลิป" ในหน้า ฉัน ดูสรุปรายสัปดาห์และสถานะอนุมัติได้ที่เดียวกัน'],
  manager: ['งานใหม่ที่ยังไม่มีผู้รับอยู่ที่หน้าแรก กด "มอบหมาย" เลือกช่างและวันนัดในขั้นตอนเดียว', 'สร้างงานเองด้วยปุ่ม "สร้างงาน" เลือกประเภท งานช่าง/บริการ MA หรือโปรเจกต์ ได้ในฟอร์มเดียว', 'อนุมัติใบเบิกค่าเดินทางที่ สรุปผล > เบี้ยเลี้ยงช่าง (ดูรายสัปดาห์หรือรายเดือน ส่งออก CSV ได้)', 'อุปกรณ์ลูกค้า: ดูสเปคและสร้างรายงาน PDF เลือกเฉพาะเครื่องที่ต้องดูแลได้', 'ลบงานหรือบริษัทแล้วกู้คืนได้ในถังขยะภายใน 30 วัน (หน้า ฉัน)']
};
function openHelp() {
  const steps = HELP_STEPS[isManager(currentUser) ? 'manager' : currentUser.role] || HELP_STEPS.customer;
  openModal(`<div class="mh"><h3>วิธีใช้งาน · ${ROLE_LABEL[currentUser.role]}</h3>${xbtn()}</div><ol class="helplist">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="row end"><button class="btn primary" onclick="closeModal()">เข้าใจแล้ว</button></div>`);
}
/* เครื่องมือ (หน้า "ฉัน" ของทีมงาน): ลิงก์/ไฟล์ ≤ 50 MB ไว้ใช้งาน — ส่วนกลางของทีม (หัวหน้า/ผู้ดูแลจัดการ) และส่วนตัว */
let toolList: any[] | null = null, toolTab = 'team', toolErr = '', toolFiles: { name: string; size: number; file: File }[] = [], toolMode = 'link';
const TOOL_BATCH = 30;   // เลือกไฟล์ได้ครั้งละหลายไฟล์ (แต่ละไฟล์ไม่เกิน 50 MB · อัปโหลดทีละไฟล์)
const TOOL_MAX = 50 * 1024 * 1024;   // ไฟล์ละไม่เกิน 50 MB (ตรงกับ server)
const toolSize = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
async function openTools() {
  if (!isStaff(currentUser)) return;
  toolFiles = []; toolMode = 'link'; toolErr = '';
  if (!toolList) { try { toolList = (await api('/tools')).tools; } catch (e) { toolList = []; toolErr = e.message === 'migration_needed' ? 'ยังไม่ได้เปิดใช้ตารางเครื่องมือ — ให้ผู้ดูแลรันไฟล์ migration 022' : e.message; } }
  renderTools();
}
function renderTools() {
  const u = currentUser, mgr = isManager(u), list = (toolList || []).filter(t => t.scope === toolTab), canAdd = toolTab === 'user' || mgr;
  const item = t => `<div class="trow jrow tool-r"><i class="tool-ic">${ic(t.url ? 'link' : 'note', 20, 1.8)}</i><div class="tr-m"><b>${esc(t.title)}</b><small>${t.url ? esc(t.url.replace(/^https?:\/\//, '').slice(0, 60)) : esc(t.fileName || '')} · ${t.url ? 'ลิงก์' : toolSize(t.fileSize || 0)}</small></div>
    ${t.url ? `<a class="btn sm" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">เปิด</a>` : `<a class="btn sm" href="/api/tools/${t.id}/file" download>${ic('download', 15, 2)}ดาวน์โหลด</a>`}
    ${t.scope === 'user' || mgr ? ibtn('trash', 'ลบ', `delTool('${t.id}')`) : ''}</div>`;
  openModal(`<div class="mh"><h3>เครื่องมือ</h3>${xbtn()}</div>
    <div class="seg" role="tablist"><button role="tab" aria-selected="${toolTab === 'team'}" class="${toolTab === 'team' ? 'on' : ''}" onclick="setToolTab('team')">ส่วนกลางของทีม</button><button role="tab" aria-selected="${toolTab === 'user'}" class="${toolTab === 'user' ? 'on' : ''}" onclick="setToolTab('user')">ส่วนตัว</button></div>
    <p class="hint" style="margin:8px 0 10px">${toolTab === 'team' ? (mgr ? 'ทีมงานทุกคนเห็น — คุณเพิ่มและลบได้' : 'หัวหน้าทีมและผู้ดูแลเป็นคนเพิ่ม — ทุกคนเปิดใช้ได้') : 'เห็นเฉพาะคุณ'}</p>
    ${toolErr ? `<div class="err" role="alert" style="display:block">${esc(toolErr)}</div>` : ''}
    ${list.length ? `<div class="card">${list.map(item).join('')}</div>` : empty(toolTab === 'team' ? 'ยังไม่มีเครื่องมือส่วนกลาง' : 'ยังไม่มีเครื่องมือส่วนตัว', 'tool')}
    ${canAdd && !toolErr.startsWith('ยังไม่ได้เปิด') ? `<h4 class="sec-h" style="margin:16px 0 6px">เพิ่มเครื่องมือ</h4>
      <label class="fl">ชื่อ <em>*</em><input id="tlTitle" maxlength="100" placeholder="เช่น ไดรเวอร์เครื่องพิมพ์ HP"></label>
      <div class="seg" role="tablist" style="margin-bottom:8px"><button role="tab" aria-selected="${toolMode === 'link'}" class="${toolMode === 'link' ? 'on' : ''}" onclick="setToolMode('link')">ลิงก์</button><button role="tab" aria-selected="${toolMode === 'file'}" class="${toolMode === 'file' ? 'on' : ''}" onclick="setToolMode('file')">ไฟล์ (ไม่เกิน 50 MB)</button></div>
      ${toolMode === 'link' ? `<label class="fl">ลิงก์ <em>*</em><input id="tlUrl" type="url" inputmode="url" maxlength="1000" placeholder="https://…"></label>`
        : `${toolFiles.length ? `<div class="tool-files">${toolFiles.map((x, i) => `<span class="tool-f">${ic('note', 14, 2)}<b>${esc(x.name)}</b><small>${toolSize(x.size)}</small><button type="button" onclick="toolFiles.splice(${i},1);keepToolTitle(renderTools)" aria-label="เอาไฟล์ ${esc(x.name)} ออก">${ic('x', 12, 2.4)}</button></span>`).join('')}</div>` : ''}
          <label class="btn block">${ic('plus', 16, 2)}${toolFiles.length ? `เลือกเพิ่ม (${toolFiles.length} ไฟล์)` : 'เลือกไฟล์ (เลือกได้หลายไฟล์)'}<input type="file" multiple hidden onchange="pickToolFile(this)"></label>
          <p class="hint" style="margin:6px 0 0">ไฟล์ละไม่เกิน 50 MB · ครั้งละไม่เกิน ${TOOL_BATCH} ไฟล์ · หลายไฟล์ = ใช้ชื่อไฟล์เป็นชื่อเครื่องมือ</p>`}
      <div class="err" id="tlErr" role="alert"></div>
      <div class="row end"><button class="btn primary" id="tlGo" onclick="addTool()">${ic('plus', 16, 2)}เพิ่ม</button></div>` : ''}`);
}
function setToolTab(k: string) { toolTab = k; toolFiles = []; toolMode = 'link'; renderTools(); }
const readDataUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('อ่านไฟล์ไม่ได้')); r.readAsDataURL(f); });
function keepToolTitle(fn: () => void) { const t = ($('tlTitle') as HTMLInputElement)?.value || ''; fn(); const el = $('tlTitle') as HTMLInputElement; if (el) el.value = t; }
function setToolMode(k: string) { const t = ($('tlTitle') as HTMLInputElement)?.value || ''; toolMode = k; renderTools(); ($('tlTitle') as HTMLInputElement).value = t; }
async function pickToolFile(input: HTMLInputElement) {
  const fs0 = [...(input.files || [])]; input.value = ''; if (!fs0.length) return;
  const big = fs0.filter(f => f.size > TOOL_MAX), ok = fs0.filter(f => f.size <= TOOL_MAX).slice(0, Math.max(0, TOOL_BATCH - toolFiles.length));
  for (const f of ok) toolFiles.push({ name: f.name, size: f.size, file: f });   // อ่านไฟล์ตอนอัปโหลดทีละไฟล์ (ไม่โหลดไฟล์ใหญ่ทั้งหมดเข้าหน่วยความจำพร้อมกัน)
  toolMode = 'file';
  keepToolTitle(() => { renderTools(); const el = $('tlTitle') as HTMLInputElement; if (el && !el.value && toolFiles.length === 1) el.value = toolFiles[0].name.replace(/\.[^.]+$/, ''); });
  const skip = fs0.length - ok.length - big.length;
  if (big.length || skip > 0) $('tlErr').textContent = [big.length && `ข้าม ${big.length} ไฟล์ที่ใหญ่เกิน 50 MB (${big.map(f => f.name).slice(0, 3).join(', ')}) — ใช้ลิงก์ Google Drive/OneDrive แทน`, skip > 0 && `ครั้งละไม่เกิน ${TOOL_BATCH} ไฟล์`].filter(Boolean).join(' · ');
}
async function addTool() {
  const title = ($('tlTitle') as HTMLInputElement).value.trim(), url = ($('tlUrl') as HTMLInputElement)?.value.trim(), file = toolMode === 'file';
  const err = file ? (toolFiles.length ? (toolFiles.length === 1 && !title ? 'กรอกชื่อเครื่องมือ' : '') : 'เลือกไฟล์ก่อน') : !title ? 'กรอกชื่อเครื่องมือ' : !/^https?:\/\/\S+$/i.test(url || '') ? 'ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://' : '';
  if (err) { $('tlErr').textContent = err; return; }
  const btn = $('tlGo'); btn.setAttribute('disabled', '');
  if (!file) { if (!await call('/tools', { scope: toolTab, title, url }, 'tlErr')) { btn.removeAttribute('disabled'); return; } toolList = null; toast('เพิ่มเครื่องมือแล้ว'); return openTools(); }
  // หลายไฟล์: อัปโหลดทีละไฟล์ ชื่อ = ชื่อไฟล์ (ไฟล์เดียว = ชื่อที่กรอก) · ไฟล์ที่ไม่ผ่านยังค้างไว้ให้ลองใหม่
  const left: typeof toolFiles = [], errs: string[] = []; let done = 0;
  for (const [i, x] of toolFiles.entries()) {
    btn.innerHTML = `${ic('clock', 16, 2)}กำลังอัปโหลด ${i + 1}/${toolFiles.length}…`;
    try { await api('/tools', { scope: toolTab, title: (toolFiles.length === 1 && title ? title : x.name.replace(/\.[^.]+$/, '') || x.name).slice(0, 100), file: { name: x.name, data: await readDataUrl(x.file) } }); done++; }
    catch (e) { left.push(x); errs.push(`${x.name}: ${e.message}`); if (e.code === 'too_many') { left.push(...toolFiles.slice(i + 1)); break; } }
  }
  toolFiles = left; toolList = null;
  if (done) toast(`เพิ่มไฟล์แล้ว ${done} ไฟล์`);
  await openTools(); toolFiles = left;
  if (errs.length) { toolMode = 'file'; renderTools(); $('tlErr').textContent = `ไม่สำเร็จ ${errs.length} ไฟล์ — ${errs.slice(0, 2).join(' · ')}`; }
}
function delTool(id: string) {
  const t = (toolList || []).find(x => x.id === id); if (!t) return;
  confirmDo(`ลบเครื่องมือ "${t.title}"?`, t.scope === 'team' ? 'ทีมงานทุกคนจะไม่เห็นรายการนี้อีก' : 'รายการนี้จะหายจากรายการของคุณ', async () => {
    if (!await call(`/tools/${id}/delete`, {}, 'cfErr')) return;
    toolList = null; toast('ลบแล้ว'); openTools();
  }, () => renderTools());
}
function openNotes() {
  const notes = store.get(notesKey(), []);
  openModal(`<div class="mh"><h3>โน้ตส่วนตัว</h3>${xbtn()}</div><p class="hint" style="margin:0 0 10px">เห็นเฉพาะคุณ</p>
    ${voiceBox('noteText', 'rows="3" maxlength="2000" placeholder="จดอะไรก็ได้…" aria-label="โน้ตใหม่"')}
    <div class="crow">${voiceBtn('noteText')}<span class="sp"></span><button class="btn primary sm" onclick="addNote()">${ic('plus', 16, 2)}บันทึก</button></div>
    ${notes.length ? `<div class="list dense" style="margin-top:14px">${notes.map((n, i) => `<div class="trow jrow"><div class="tr-m"><b class="note-txt">${esc(n.text)}</b><small>${fmt(new Date(n.at))}</small></div>${ibtn('trash', 'ลบโน้ต', `delNote(${i})`)}</div>`).join('')}</div>` : empty('ยังไม่มีโน้ต', 'note')}`);
}
function addNote() {
  const t = $('noteText').value.trim(); if (!t) return;
  stopVoice(); const notes = store.get(notesKey(), []); notes.unshift({ text: t, at: Date.now() }); store.set(notesKey(), notes); openNotes();
}
/* หน้าต่างยืนยันก่อนลบ (window.confirm ถูกบล็อกในหน้าต่างแอป): ยกเลิก = กลับหน้าเดิม · ยืนยัน = ทำต่อ (ถ้าล้มจะแจ้งในหน้าต่างนี้) */
let cfAct: { yes: () => any; back?: () => any } | null = null;
function confirmDo(title: string, text: string, yes: () => any, back?: () => any, label = 'ลบ') {
  cfAct = { yes, back };
  openModal(`<div class="mh"><h3>${esc(title)}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0">${esc(text)}</p><div class="err" id="cfErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="confirmNo()">ยกเลิก</button><button class="btn primary danger-btn" onclick="confirmYes()">${esc(label)}</button></div>`);
}
function confirmNo() { const b = cfAct?.back; cfAct = null; if (b) b(); else closeModal(); }
async function confirmYes() { const a = cfAct; cfAct = null; if (a) await a.yes(); }
function delNote(i) {
  confirmDo('ลบโน้ตนี้?', 'ลบแล้วกู้คืนไม่ได้', () => { const notes = store.get(notesKey(), []); notes.splice(i, 1); store.set(notesKey(), notes); openNotes(); }, () => openNotes());
}

