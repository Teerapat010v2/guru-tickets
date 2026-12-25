/* สถานะเอไอ LINE: กฎ สกิล และคลังความรู้ที่เอไออ่านแล้ว (จุดเขียว) หรือยัง (จุดแดง) · สั่งอ่านใหม่ · เพิ่ม/แก้/ลบไฟล์กฎและความรู้ */
let aiMon: any = null, aiMonErr = '', aiMonTab = 'code', aiMonBusy = false, aiMonTimer: any = null;
const AI_MON_ACT = { none: 'เงียบ', handoff: 'เงียบ แจ้งช่าง', greet: 'ตอบรับเรื่อง', security: 'ตอบเตือน แจ้งช่าง', intake: 'ถามข้อมูล 1 ครั้ง', draft: 'เอไอตอบ' };
async function aiMonLoad() {
  if (aiMonBusy) return; aiMonBusy = true;
  try { aiMon = await api('/line-bot/ai'); aiMonErr = ''; } catch (e) { aiMonErr = e.message; }
  aiMonBusy = false; clearTimeout(aiMonTimer);
  if (aiMon?.busy && aiMonBox()) aiMonTimer = setTimeout(aiMonLoad, 2000);   // กำลังอ่าน: ถามซ้ำจนเสร็จ
  aiMonDraw();
}
const aiMonBox = () => document.querySelector('.ai-p .ai-mon') as HTMLElement | null;
/* วาดเฉพาะแผงนี้ ค่าที่พิมพ์ค้างในแผงตั้งค่าอื่นจึงไม่หาย */
function aiMonDraw() { const el = aiMonBox(); if (el) el.outerHTML = aiMonHtml(); }
function aiMonSet(k: string) { aiMonTab = k; aiMonDraw(); }
const aiMonDot = (ok: boolean) => `<i class="ai-ld ${ok ? 'on' : ''}" role="img" aria-label="${ok ? 'อ่านแล้ว' : 'ยังไม่อ่านหรือไม่ผ่าน'}"></i>`;
const aiMonRow = (ok: boolean, title: string, sub = '', right = '') => `<div class="ai-mr">${aiMonDot(ok)}<div class="ai-mt"><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right}</div>`;
const aiMonFiles = (kind: string) => aiMon.files.filter(f => f.kind === kind && !f.del);
function aiMonFileRow(f: any, canEdit: boolean) {
  const use = f.secs.filter(s => s.use).length, why = f.bad || (f.ok ? 'อ่านแล้ว' : aiMon.busy ? 'กำลังอ่าน' : 'ยังไม่ได้อ่าน กดรีสตาร์ทเอไอ');
  const who = f.at ? ` · แก้ล่าสุด ${esc(fmt(new Date(f.at)))}${f.by ? ' โดย ' + esc(nameOf(f.by)) : ''}` : '';
  return `<div class="ai-mf">${aiMonRow(f.ok, f.name, `${esc(why)} · ${num(f.chars)} ตัวอักษร${f.kind === 'know' ? ` · ใช้ตอบลูกค้า ${use} จาก ${f.secs.length} หัวข้อ` : ''}${who}`,
    canEdit ? `<span class="ai-mb">${ibtn('pen', 'แก้ไฟล์ ' + esc(f.name), `aiFileOpen('${esc(f.id)}')`)}${ibtn('trash', 'ลบไฟล์ ' + esc(f.name), `aiFileDel('${esc(f.id)}')`)}</span>` : '')}
    ${f.secs.length ? `<details><summary>ดูหัวข้อในไฟล์</summary><ul>${f.secs.map(s => `<li class="${s.use ? '' : 'off'}">${esc(s.title)}${s.use ? '' : ' <small>ไม่ใช้ตอบลูกค้า</small>'}</li>`).join('')}</ul></details>` : ''}</div>`;
}
function aiMonHtml() {
  if (!aiMon) { if (!aiMonErr) aiMonLoad(); return `<div class="ai-mon"><p class="hint">${aiMonErr ? esc(aiMonErr) : 'กำลังโหลด…'}</p>${aiMonErr ? '<button type="button" class="btn sm" onclick="aiMonErr=\'\';aiMonLoad()">ลองใหม่</button>' : ''}</div>`; }
  const canEdit = canLineAdmin(currentUser), c = aiMon.check, code = [...aiMon.must, ...aiMon.rules], del = aiMon.files.filter(f => f.del), wait = aiMon.files.some(f => !f.del && !f.ok);
  const mute = !aiSet || aiSet.hold ? '' : !aiSet.enabled ? 'เอไอปิดอยู่ จึงไม่ตอบลูกค้า' : aiSet.mode === 'collect' ? 'ตั้งเป็นโหมด “เก็บข้อมูลอย่างเดียว” เอไอจึงไม่ตอบลูกค้า' : '';   // อ่านกฎครบแต่ถูกตั้งไม่ให้ตอบ ต้องบอกให้ชัด
  const tabs: [string, string, any[]][] = [['code', 'กฎในระบบ', code], ['rule', 'กฎของทีม', aiMonFiles('rule')], ['skill', 'สกิล', aiMon.skills], ['know', 'คลังความรู้', aiMonFiles('know')]];
  const files = (kind: 'rule' | 'know', hint: string, empty: string) => `<p class="hint">${hint}</p>${aiMonFiles(kind).map(f => aiMonFileRow(f, canEdit)).join('') || `<p class="ai-me">${empty}</p>`}
    ${canEdit ? `<button type="button" class="btn soft" onclick="aiFileOpen('', '${kind}')">${ic('plus', 15, 2)}${kind === 'rule' ? 'เพิ่มไฟล์กฎ' : 'เพิ่มไฟล์ความรู้'}</button>` : ''}
    ${del.some(f => f.kind === kind) ? `<details class="ai-mx"><summary>ไฟล์ที่ลบไว้ (${del.filter(f => f.kind === kind).length})</summary>${del.filter(f => f.kind === kind).map(f => `<div class="ai-mr"><div class="ai-mt"><b>${esc(f.name)}</b></div>${canEdit ? `<button type="button" class="btn sm" onclick="aiFileAct('${esc(f.id)}', 'restore')">กู้คืน</button>` : ''}</div>`).join('')}</details>` : ''}`;
  const body = aiMonTab === 'rule' ? files('rule', `กฎที่ทีมเขียนเพิ่มเอง เอไออ่านทุกครั้งก่อนตอบ รวมทุกไฟล์ไม่เกิน ${num(aiMon.ruleMax)} ตัวอักษร · ลบล้างกฎในระบบไม่ได้`, 'ยังไม่มีกฎของทีม')
    : aiMonTab === 'know' ? files('know', 'วิธีแก้ปัญหาที่เอไอหยิบไปตอบลูกค้า หยิบเฉพาะหัวข้อที่ตรงกับอาการ', 'ยังไม่มีไฟล์ความรู้')
    : aiMonTab === 'skill' ? `<div class="ai-mg">${aiMon.skills.map(s => aiMonRow(s.ok, s.name, esc(s.desc))).join('')}</div>`
    : `<p class="hint">กฎชุดนี้ล็อกไว้ แก้หรือลบจากหน้านี้ไม่ได้ เพื่อกันเรื่องเงินและรหัสผ่านหลุด</p>
      <h4>ข้อห้ามสำคัญ ทดสอบด้วยประโยคจริง</h4><div class="ai-mg">${aiMon.must.map(r => aiMonRow(r.ok, r.name)).join('')}</div>
      <h4>ลำดับการตัดสินใจ ใช้ข้อแรกที่ตรง</h4><div class="ai-mg">${aiMon.rules.map((r, i) => aiMonRow(r.ok, `${i + 1}. ${r.name}`, '', `<em>${AI_MON_ACT[r.act]}</em>`)).join('')}</div>`;
  return `<div class="ai-mon"><div class="ai-ms"><div class="ai-mt">${aiMonDot(!!c?.ok && !wait && !aiMon.busy)}<div><b>${aiMon.busy ? 'กำลังอ่านกฎและทดสอบ…' : !c ? 'ยังไม่เคยอ่านกฎ' : c.ok ? (wait ? 'มีไฟล์ที่ยังไม่ได้อ่าน กดรีสตาร์ทเอไอ' : 'อ่านครบ พร้อมทำงาน') : c.block ? 'ไม่ผ่าน เอไอหยุดตอบไว้ก่อน' : 'อ่านแล้ว แต่มีบางอย่างต้องดู'}</b>
      <small>${c ? `อ่านล่าสุด ${esc(fmt(new Date(c.at)))} · ` : ''}อ่านเองทุกวัน 8:30 น. · โมเดล ${esc(aiMon.model)}</small>${c && !c.ok && !aiMon.busy ? `<small class="bad">${esc(c.fails.join(' · '))}</small>` : ''}</div></div>
      ${canEdit ? `<button type="button" class="btn primary" onclick="aiMonRestart()" ${aiMon.busy ? 'disabled' : ''}>${ic('undo', 16, 2)}รีสตาร์ทเอไอ</button>` : ''}</div>
    ${mute ? `<div class="ai-mw" role="status">${ic('info', 18, 2)}<b>${mute}</b><button type="button" class="btn sm" onclick="aiOpenPanel('mode')">ดูโหมดการตอบ</button></div>` : ''}
    <div class="ai-mtabs" role="tablist" aria-label="กฎ สกิล และคลังความรู้">${tabs.map(([k, l, a]) => { const ok = a.filter(x => x.ok).length; return `<button type="button" role="tab" aria-selected="${aiMonTab === k}" class="${aiMonTab === k ? 'on' : ''}" onclick="aiMonSet('${k}')">${a.length ? aiMonDot(ok === a.length) : ''}<b>${l}</b><small>${ok}/${a.length}</small></button>`; }).join('')}</div>
    <p class="ai-mk">${aiMonDot(true)}อ่านแล้วและผ่าน ${aiMonDot(false)}ยังไม่อ่านหรือไม่ผ่าน</p>
    ${body}</div>`;
}
async function aiMonRestart() {
  try { await api('/line-bot/ai/check', {}); aiMon.busy = true; aiMonDraw(); toast('กำลังรีสตาร์ทเอไอ อ่านกฎใหม่ทั้งหมด'); aiMonTimer = setTimeout(aiMonLoad, 2000); } catch (e) { toast(e.message, 8000); }
}
let aiFile: any = null;   // ไฟล์ที่กำลังแก้
async function aiFileOpen(id: string, kind: 'rule' | 'know' = 'know') {
  try { aiFile = id ? await api('/line-bot/ai-files/' + encodeURIComponent(id)) : { id: '', name: '', kind, text: '' }; } catch (e) { return toast(e.message, 8000); }
  const rule = aiFile.kind === 'rule';
  openModal(`<div class="mh"><h3>${id ? 'แก้ไฟล์' : rule ? 'เพิ่มไฟล์กฎ' : 'เพิ่มไฟล์ความรู้'}</h3>${xbtn()}</div>
    <label class="fl">ชื่อไฟล์<input id="aiFn" maxlength="80" value="${esc(aiFile.name)}" placeholder="${rule ? 'เช่น เวลาทำการ' : 'เช่น เครื่องพิมพ์'}"></label>
    <label class="fl">${rule ? 'กฎ บรรทัดละ 1 ข้อ' : 'เนื้อหา'}<textarea id="aiFt" class="ai-ft" rows="14" maxlength="${rule ? aiMon.ruleMax : 60000}" placeholder="${rule ? 'ถ้าลูกค้าถามเวลาทำการ ให้ตอบว่าจันทร์ถึงศุกร์ 9:00 ถึง 18:00' : '## ปริ้นไม่ออก งานค้างคิว\nปิดเครื่องพิมพ์ 10 วินาทีแล้วเปิดใหม่'}">${esc(aiFile.text)}</textarea></label>
    <p class="hint">${rule ? 'เขียนสั้นและชัด · เรื่องเงิน รหัสผ่าน และรีโมท ระบบกันไว้เสมอ เขียนให้ตอบก็ไม่มีผล' : 'แต่ละเรื่องขึ้นต้นด้วย ## ตามด้วยอาการที่ลูกค้าชอบพิมพ์'} · ห้ามใส่รหัสผ่านหรือข้อมูลลูกค้า</p>
    ${rule ? '' : `<label class="btn sm">${ic('doc', 15, 2)}เลือกไฟล์ .md หรือ .txt<input type="file" accept=".md,.txt,text/plain,text/markdown" hidden onchange="aiFilePick(this)"></label>`}
    <div class="err" id="aiFe" role="alert"></div>
    <div class="row end"><button type="button" class="btn" onclick="closeModal()">ยกเลิก</button><button type="button" class="btn primary" id="aiFs" onclick="aiFileSave()">บันทึกและให้เอไออ่าน</button></div>`);
}
async function aiFilePick(inp: any) {
  const f = inp.files?.[0]; if (!f) return;
  if (f.size > 250000) { $('aiFe').textContent = 'ไฟล์ใหญ่เกินไป แบ่งเป็นหลายไฟล์'; return; }
  $('aiFt').value = await f.text(); if (!$('aiFn').value.trim()) $('aiFn').value = f.name.replace(/\.\w+$/, '').slice(0, 80);
}
async function aiFileSave() {
  const b = $('aiFs') as any; b.disabled = true;
  try {
    await api('/line-bot/ai-files', { id: aiFile.id, hash: aiFile.hash, kind: aiFile.kind, name: $('aiFn').value.trim(), text: $('aiFt').value });
    closeModal(); toast('บันทึกแล้ว เอไอกำลังอ่านไฟล์นี้'); aiMonLoad();
  } catch (e) { b.disabled = false; $('aiFe').textContent = e.message; }
}
function aiFileDel(id: string) {
  const f = aiMon.files.find(x => x.id === id);
  confirmDo('ลบไฟล์นี้?', `${f.name} · เอไอจะเลิกใช้ไฟล์นี้ทันทีที่อ่านใหม่เสร็จ กู้คืนได้จาก “ไฟล์ที่ลบไว้”`, () => { closeModal(); return aiFileAct(id, 'delete'); });
}
async function aiFileAct(id: string, act: 'delete' | 'restore') {
  try { await api(`/line-bot/ai-files/${encodeURIComponent(id)}/${act}`, {}); toast(act === 'delete' ? 'ลบไฟล์แล้ว' : 'กู้คืนไฟล์แล้ว'); aiMonLoad(); } catch (e) { toast(e.message, 8000); }
}
