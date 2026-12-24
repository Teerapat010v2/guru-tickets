/* ---------- อีเมลรายงานความคืบหน้า + PDF ถึงผู้ติดต่อลูกค้า ----------
   ผู้รับที่เสนอ: อีเมลผู้ติดต่อของบริษัท + บัญชีลูกค้าของบริษัทนั้น + ที่เคยส่งครั้งก่อน · พิมพ์เพิ่มเองได้
   อีเมลระบบพร้อม (SMTP) → ระบบส่งเองพร้อมแนบ PDF (สำเนาถึง Support) · ยังไม่พร้อม → ดาวน์โหลด PDF แล้วเปิดร่างใน Outlook ให้แนบเอง */
function pjMailCands(p) {
  const out = new Map(), add = (e, label, on = false) => { const k = String(e || '').trim().toLowerCase(); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) && !out.has(k)) out.set(k, { email: k, label, on }); };
  const c = customers[p.customer];
  if (c?.email) String(c.email).split(/[,;\s]+/).forEach(e => add(e, `${c.contact || 'ผู้ติดต่อบริษัท'} · ${c.name}`, true));
  Object.values<any>(users).filter(x => x.role === 'customer' && x.customer === p.customer && x.email && !x.removed).forEach(x => add(x.email, `${x.name}${x.approver ? ' · Contact Person' : ''}`, !!x.approver));
  (p.reports ?? []).flatMap(r => r.mailedTo ?? []).forEach(e => add(e, 'เคยส่งครั้งก่อน', true));
  return [...out.values()];
}
let pjMailTo: string[] = [];
function openMailReport(pid, day, afterSave = false, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r || !canEditProject(currentUser, p)) return;
  const cands = pjMailCands(p); pjMailTo = cands.filter(x => x.on).map(x => x.email);
  openModal(`<div class="mh"><h3>ส่งรายงานทางอีเมล</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">${esc(p.name)} · ${pjDayLabel(day)} · แนบไฟล์ PDF รายงานความคืบหน้า (สำเนาถึง Support อัตโนมัติ)</p>
    <div class="pm-list" role="group" aria-label="ผู้รับ">${cands.length ? cands.map((x, i) => `<label class="pm-row"><input type="checkbox" value="${esc(x.email)}" ${x.on ? 'checked' : ''} onchange="pmToggle(this.value,this.checked)"><span class="pm-av">${ic('user', 16, 2)}</span><span class="pm-t"><b>${esc(x.email)}</b><small>${esc(x.label)}</small></span></label>`).join('')
      : `<p class="hint" style="margin:0">ยังไม่มีอีเมลผู้ติดต่อของบริษัทนี้ — พิมพ์อีเมลด้านล่าง${p.customer && isManager(currentUser) ? ' หรือเพิ่มอีเมลในหน้าบริษัทลูกค้า' : ''}</p>`}</div>
    <label class="fl">อีเมลอื่น <small>(คั่นด้วยเครื่องหมายจุลภาค)</small><input id="pmExtra" type="text" inputmode="email" placeholder="name@company.com, ..." maxlength="600"></label>
    <div class="err" id="pmErr" role="alert"></div>
    <div class="row end pm-foot"><button class="btn" onclick="previewReportPdf('${pid}','${day}','${r.by || ''}')">${ic('doc', 16, 2)}ดู PDF</button><span class="sp"></span><button class="btn" onclick="closeModal()">${afterSave ? 'ข้าม' : 'ยกเลิก'}</button><button class="btn primary" id="pmBtn" onclick="sendMailReport('${pid}','${day}','${r.by || ''}')">${ic('send', 16, 2)}ส่งอีเมล</button></div>`);
}
function pmToggle(e, on) { pjMailTo = on ? [...new Set([...pjMailTo, e])] : pjMailTo.filter(x => x !== e); }
const pjPdfName = (p, day) => `Progress Report - ${String(p.name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60)} - ${day}.pdf`;
async function previewReportPdf(pid, day, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r) return;
  toast('กำลังสร้าง PDF…', 4000);
  try { saveBlob(pdfBlob(await htmlToPdf(projectReportHtml(p, r))), pjPdfName(p, day)); } catch { toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
async function sendMailReport(pid, day, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r) return;
  const extra = $('pmExtra').value.split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean), bad = extra.find(x => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  if (bad) { $('pmErr').textContent = `อีเมลไม่ถูกต้อง: ${bad}`; return $('pmExtra').focus(); }
  const to = [...new Set([...pjMailTo, ...extra])];
  if (!to.length) { $('pmErr').textContent = 'เลือกหรือพิมพ์อีเมลผู้รับอย่างน้อย 1 คน'; return; }
  if (to.length > 10) { $('pmErr').textContent = 'ส่งได้ครั้งละไม่เกิน 10 อีเมล'; return; }
  const btn = $('pmBtn'); btn.disabled = true; btn.innerHTML = `${ic('clock', 16, 2)}กำลังสร้าง PDF…`;
  let buf: ArrayBuffer;
  try { buf = await htmlToPdf(projectReportHtml(p, r)); } catch { btn.disabled = false; btn.innerHTML = `${ic('send', 16, 2)}ส่งอีเมล`; $('pmErr').textContent = 'สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'; return; }
  let st = null; try { st = (await api('/mail/status')).state; } catch { /* ออฟไลน์ */ }
  if (st === 'ok') {
    const bytes = new Uint8Array(buf); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    btn.innerHTML = `${ic('send', 16, 2)}กำลังส่ง…`;
    const ok = await call(`/projects/${pid}/reports/mail`, { day, by: r.by, to, pdf: 'data:application/pdf;base64,' + btoa(bin) }, 'pmErr');
    btn.disabled = false; btn.innerHTML = `${ic('send', 16, 2)}ส่งอีเมล`;
    if (ok) { closeModal(); toast(`ส่งอีเมลรายงานแล้ว → ${to.join(', ')}`, 6000); renderAll(); }
    return;
  }
  // อีเมลระบบยังไม่พร้อม: ประกอบเมลแบบมีแบรนด์ + แนบ PDF → คอม Windows เปิด Outlook Classic ให้ (ไฟล์ .eml) · มือถือ คัดลอกเนื้อเมลแล้วเปิดหน้าต่างแชร์พร้อม PDF
  const [y, m, d] = day.split('-').map(Number), co = p.customer ? enCust(p.customer) : '';
  const lines = (s: string) => drLines(s).map(x => `• ${x}`);
  const engN = pjTechs(p).map(x => { const u = users[x]; return u?.engName || (/^[\x20-\x7E]+$/.test(u?.name || '') ? u.name : '') || u?.name || u?.nick; }).filter(Boolean).join(', ');
  const body = [co ? `Dear ${co} Team,` : 'Dear Valued Customer,', '', 'Please find below the progress update for your project. The full report is attached as a PDF for your records.', '',
    `Project: ${p.name}`, `Date: ${d} ${EN_MONTHS[m - 1]} ${y}`, `Progress: ${r.pct}%`, ...(engN ? [`Engineer: ${engN}`] : []), '',
    'Completed today', ...lines(r.done), ...(r.issue ? ['', 'Issues / blockers', ...lines(r.issue)] : []), ...(r.next ? ['', 'Next steps', ...lines(r.next)] : []), '',
    'Should you have any questions, please reply to this email and we will follow up.'].join('\n');
  const draft = { to: to.join(','), cc: 'Support@guru-itsolution.com', subject: `Project Progress Report — ${p.name} (${d} ${EN_MONTHS[m - 1]} ${y})`, body }, name = pjPdfName(p, day);
  btn.disabled = false; btn.innerHTML = `${ic('send', 16, 2)}ส่งอีเมล`;
  if (isPhone()) { pjMailPending = { draft, buf, name, pid, day }; return pjPhoneReady(); }
  const emlName = `project-${pid}-${Date.now().toString(36)}.eml`, blob = new Blob([await composeEml(draft, [{ name, buf }])], { type: 'message/rfc822' });
  closeModal();
  if (deliverEml(blob, emlName, null, () => toast('เปิด Outlook อัตโนมัติไม่ได้ — ดับเบิลคลิกไฟล์ .eml ในรายการดาวน์โหลด', 9000))) return;
  toast('ดาวน์โหลดร่างอีเมล (.eml) แล้ว — ดับเบิลคลิกเพื่อเปิดใน Outlook พร้อมไฟล์ PDF แนบ (ติดตั้ง/อัปเดตตัวช่วยที่เมนู "ฉัน" เพื่อให้เปิดเอง)', 9000);
}
/* มือถือ: ส่งรายงานโปรเจกต์ — คัดลอกเนื้อเมลแบบมีแบรนด์ + เปิดหน้าต่างแชร์พร้อม PDF (เรียกตรงจากการแตะปุ่ม) */
let pjMailPending: { draft: any; buf: ArrayBuffer; name: string; pid: string; day: string } | null = null;
function pjPhoneReady() {
  const x = pjMailPending; if (!x) return; logoB64().catch(() => {});
  openModal(`<div class="mh"><h3>ส่งรายงานทางอีเมล</h3>${xbtn()}</div><p class="hint">เตรียมเมลและไฟล์ PDF พร้อมแล้ว กดปุ่มด้านล่าง เลือก <b>Outlook</b> ในหน้าต่างแชร์ แล้วแตะค้างที่ช่องเนื้อความเลือก "วาง" (แอปคัดลอกเนื้อเมลแบบมีแบรนด์ให้แล้ว)</p>
    <div class="card"><small>ผู้รับ</small><br><b style="word-break:break-all">${esc(x.draft.to)}</b><br><small>สำเนา: ${esc(x.draft.cc)}</small></div>
    <div class="row end"><button class="btn" onclick="navigator.clipboard?.writeText(pjMailPending.draft.to).then(() => toast('คัดลอกผู้รับแล้ว'))">คัดลอกผู้รับ</button><button class="btn primary" onclick="shareProjectNow()">${ic('send', 16, 2)}ส่งทาง Outlook</button></div>`);
}
function shareProjectNow() {
  const x = pjMailPending; if (!x) return;
  const html = bodyHtml(x.draft.body, x.draft.subject, logoCache ? `data:image/png;base64,${logoCache}` : `${location.origin}/img/logo-old.png`);
  try { navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([x.draft.body.replace(/==(.+?)==/g, '$1')], { type: 'text/plain' }) })]).then(() => toast('คัดลอกเนื้อเมลแล้ว — แตะค้างที่ช่องข้อความแล้วเลือก "วาง"', 9000), () => {}); } catch { /* ไม่รองรับ: ใช้เนื้อความธรรมดาในหน้าต่างแชร์ */ }
  const list = [new File([x.buf], x.name, { type: 'application/pdf' })];
  if (!navigator.share || !navigator.canShare?.({ files: list })) { saveBlob(pdfBlob(x.buf), x.name); toast('ดาวน์โหลด PDF แล้ว — เปิดอีเมล วางเนื้อเมล และแนบ PDF', 9000); return; }
  navigator.share({ files: list, title: x.draft.subject }).then(() => { closeModal(); renderAll(); }).catch(e => { if (e?.name !== 'AbortError') toast('เปิดหน้าต่างแชร์ไม่ได้'); });
}
/* PDF บันทึกการทำงานของโปรเจกต์: ทำอะไรไปบ้าง · วันที่และเวลา · ใครทำ · และ "ผู้ออกเอกสาร" (คนที่กดออก PDF) พร้อมวันเวลาที่ออก */
const issuedBy = () => `${currentUser.name} (${ROLE_LABEL[currentUser.role] || currentUser.role})`;
const dtTH = (d: any) => new Date(d).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
function projectLogHtml(p) {
  const s = siteById(p.siteId), done = p.tasks.filter(x => x.done).length, F = 'font-family:Prompt,sans-serif';
  const th = 'style="text-align:left;background:#eef3fa;padding:6px 8px;border-bottom:1.5px solid #0f2a5c;font-size:12px"', td = 'style="padding:6px 8px;border-bottom:1px solid #eaecf0;vertical-align:top;font-size:12.5px"';
  const events = [
    ...p.tasks.filter(x => x.done && x.doneAt).map(x => ({ at: +new Date(x.doneAt), who: x.doneBy ? nameOf(x.doneBy) : '-', what: 'ทำขั้นตอนเสร็จ: ' + x.text })),
    ...(p.reports ?? []).map(r => ({ at: +new Date(r.at), who: r.by ? nameOf(r.by) : '-', what: `รายงานประจำวัน ${r.day} (${r.pct}%): ` + drLines(r.done).join('; ') + (r.issue ? ' · ปัญหา: ' + drLines(r.issue).join('; ') : '') })),
  ].sort((a, b) => a.at - b.at);
  const h = (x: string) => `<div class="keep" style="margin-top:18px;font-size:13px;font-weight:700;color:#0f2a5c;border-bottom:1.5px solid #0f2a5c;padding-bottom:4px;margin-bottom:6px">${x}</div>`;
  return `<div style="${F};color:#101828">
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0f2a5c;padding-bottom:12px">
      <img src="img/logo-old.png" alt="Guru IT" style="height:40px"><div style="text-align:right"><div style="font-size:19px;font-weight:700;color:#0f2a5c">PROJECT WORK LOG</div><div style="font-size:13px;color:#475467">บันทึกการทำงานโครงการ</div></div></div>
    <table class="keep" style="width:100%;border-collapse:collapse;margin-top:14px;font-size:13px">
      <tr><td style="width:150px;color:#475467;padding:4px 0">โครงการ</td><td style="font-weight:700">${esc(p.name)}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">ลูกค้า</td><td>${esc(p.customer ? custName(p.customer) : '-')}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">สถานที่</td><td>${esc([s?.name !== 'ที่ตั้งหลัก' ? s?.name : '', p.location && !isUrl(p.location) ? p.location : ''].filter(Boolean).join(', ') || '-')}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">ช่างผู้รับผิดชอบ</td><td>${esc(pjTechs(p).map(nameOf).join(', ') || '-')}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">กำหนดเสร็จ</td><td>${esc(fmtD(p.due))}</td></tr>
      <tr><td style="color:#475467;padding:4px 0">ความคืบหน้า</td><td><b>${pct(p)}%</b> (${done}/${p.tasks.length} ขั้นตอน)</td></tr></table>
    ${h('1. ขั้นตอนงาน / Project steps')}
    <table style="width:100%;border-collapse:collapse"><thead><tr><th ${th}>#</th><th ${th}>ขั้นตอน</th><th ${th}>สถานะ</th><th ${th}>วันที่-เวลาที่เสร็จ</th><th ${th}>ผู้ทำ</th></tr></thead><tbody>
      ${p.tasks.map((x, i) => `<tr class="keep"><td ${td}>${i + 1}</td><td ${td}>${esc(x.text)}</td><td ${td}><b style="color:${x.done ? '#067647' : '#b54708'}">${x.done ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ'}</b></td><td ${td}>${x.done && x.doneAt ? esc(dtTH(x.doneAt)) : '-'}</td><td ${td}>${x.done && x.doneBy ? esc(nameOf(x.doneBy)) : '-'}</td></tr>`).join('') || `<tr><td ${td} colspan="5">ยังไม่มีขั้นตอน</td></tr>`}</tbody></table>
    ${h('2. บันทึกการทำงานเรียงตามเวลา / Work history')}
    <table style="width:100%;border-collapse:collapse"><thead><tr><th ${th} style="width:22%">วันที่-เวลา</th><th ${th} style="width:20%">ผู้บันทึก</th><th ${th}>สิ่งที่ทำ</th></tr></thead><tbody>
      ${events.map(ev => `<tr class="keep"><td ${td}>${esc(dtTH(ev.at))}</td><td ${td}>${esc(ev.who)}</td><td ${td}>${esc(ev.what)}</td></tr>`).join('') || `<tr><td ${td} colspan="3">ยังไม่มีบันทึกการทำงาน</td></tr>`}</tbody></table>
    <div class="keep" style="margin-top:26px;padding-top:10px;border-top:1px solid #eaecf0;font-size:12px;color:#475467;display:flex;justify-content:space-between;gap:12px">
      <span><b>ออกเอกสารโดย / Issued by:</b> ${esc(issuedBy())}</span><span>${esc(dtTH(new Date()))}</span></div></div>`;
}
async function exportProjectLog(id: string) {
  const p = projects.find(x => x.id === id); if (!p) return;
  toast('กำลังสร้าง PDF…', 4000);
  try { saveBlob(pdfBlob(await htmlToPdf(projectLogHtml(p))), `Project-Work-Log_${String(p.name).replace(/[^A-Za-z0-9ก-๙]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)}_${todayS()}.pdf`); toast('ดาวน์โหลด PDF แล้ว'); } catch { toast('สร้าง PDF ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
}
/* PDF รายงานความคืบหน้า (A4): หัวกระดาษบริษัท · ข้อมูลโปรเจกต์ · ความคืบหน้า · งานที่ทำ/ปัญหา/แผน · ขั้นตอนทั้งหมด · รูป */
function projectReportHtml(p, r) {
  const [y, m, d] = r.day.split('-').map(Number), when = `${d} ${EN_MONTHS[m - 1]} ${y}`, s = siteById(p.siteId);
  const row = (l, v) => `<tr><th style="text-align:left;font-weight:600;color:#475467;padding:5px 12px 5px 0;width:190px;vertical-align:top;white-space:nowrap">${l}</th><td style="padding:5px 0;color:#101828">${v}</td></tr>`;
  const block = (t, v, color = '#0f2a5c') => v ? `<div class="keep" style="margin-top:16px"><div style="font-size:13px;font-weight:700;color:${color};letter-spacing:.3px;border-bottom:1.5px solid ${color};padding-bottom:4px;margin-bottom:6px">${t}</div><div style="white-space:pre-line;font-size:14px;line-height:1.6;color:#101828">${esc(drLines(v).map(l => '• ' + l).join('\n'))}</div></div>` : '';
  const steps = p.tasks.map((x, i) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eaecf0;color:#667085;width:28px">${i + 1}</td><td style="padding:6px 8px;border-bottom:1px solid #eaecf0">${esc(x.text)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #eaecf0;white-space:nowrap;color:${x.done ? '#067647' : '#b54708'};font-weight:600">${x.done ? '&#10003; Done / เสร็จ' : 'Pending / รอดำเนินการ'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #eaecf0;white-space:nowrap;color:#475467">${x.done && x.doneAt ? new Date(x.doneAt).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}</td></tr>`).join('');
  const pics = (r.photos ?? []).filter(id => PHOTOS[id]);
  return `<div style="font-family:Prompt,sans-serif;color:#101828">
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0f2a5c;padding-bottom:12px">
      <img src="img/logo-old.png" alt="Guru IT" style="height:40px"><div style="text-align:right"><div style="font-size:20px;font-weight:700;color:#0f2a5c">PROJECT PROGRESS REPORT</div><div style="font-size:13px;color:#475467">รายงานความคืบหน้าโครงการ · ${esc(when)}</div></div></div>
    <table class="keep" style="width:100%;border-collapse:collapse;font-size:14px;margin-top:14px">
      ${row('Project / โครงการ', `<b>${esc(p.name)}</b>`)}${row('Customer / ลูกค้า', esc(p.customer ? (enCust(p.customer) || custName(p.customer)) : '-'))}
      ${row('Site / สถานที่', esc([s?.name !== 'ที่ตั้งหลัก' ? s?.name : '', s ? realAddr(s) : '', p.location && !isUrl(p.location) ? p.location : ''].filter(Boolean).join(', ') || '-'))}
      ${row('Engineers / ช่าง', esc(pjTechs(p).map(t => users[t]?.engName || nameOf(t)).join(', ') || '-'))}${row('Due date / กำหนดเสร็จ', p.due.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}</table>
    <div class="keep" style="margin-top:16px;background:#f2f6fb;border-radius:10px;padding:12px 16px">
      <div style="display:flex;justify-content:space-between;font-size:13px;color:#475467"><span>Overall progress / ความคืบหน้ารวม</span><span>${p.tasks.filter(x => x.done).length} / ${p.tasks.length} steps</span></div>
      <div style="display:flex;align-items:center;gap:12px;margin-top:6px"><div style="flex:1;height:10px;background:#dfe6ef;border-radius:99px;overflow:hidden"><div style="width:${r.pct}%;height:100%;background:#0668d3"></div></div><b style="font-size:20px;color:#0f2a5c">${r.pct}%</b></div></div>
    ${block('WORK DONE / งานที่ทำ', r.done)}${block('ISSUES / ปัญหาและอุปสรรค', r.issue, '#b42318')}${block('NEXT STEPS / แผนต่อไป', r.next)}
    ${steps ? `<div class="keep" style="margin-top:18px;font-size:13px;font-weight:700;color:#0f2a5c;letter-spacing:.3px;border-bottom:1.5px solid #0f2a5c;padding-bottom:4px">PROJECT STEPS / ขั้นตอนงาน</div><table style="width:100%;border-collapse:collapse;font-size:13px">${steps}</table>` : ''}
    ${pics.length ? `<div class="keep" style="margin-top:18px;font-size:13px;font-weight:700;color:#0f2a5c;letter-spacing:.3px;border-bottom:1.5px solid #0f2a5c;padding-bottom:4px">PHOTOS / รูปภาพ</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">${pics.map(id => `<img class="keep" src="${PHOTOS[id]}" style="width:100%;height:220px;object-fit:cover;border-radius:8px">`).join('')}</div>` : ''}
    <div class="keep" style="margin-top:26px;padding-top:10px;border-top:1px solid #eaecf0;font-size:12px;color:#667085;display:flex;justify-content:space-between"><span>Prepared by ${esc(users[r.by]?.engName || nameOf(r.by))} · Guru IT Solution Co., Ltd.</span><span>${esc(when)}</span></div></div>`;
}
/* ส่งต่อรายงานเป็นข้อความ (เช่น วางในกลุ่ม LINE ลูกค้า): มือถือเปิดเมนูแชร์ · คอมพิวเตอร์คัดลอก */
async function shareDailyReport(pid, day, by = '') {
  const p = projects.find(x => x.id === pid), r = pjRep(p, day, by); if (!r) return;
  const text = [`รายงานความคืบหน้า: ${p.name}`, `${pjDayLabel(day)} · ความคืบหน้า ${r.pct}%`, '', 'งานที่ทำ', r.done,
    ...(r.issue ? ['', 'ปัญหา / อุปสรรค', r.issue] : []), ...(r.next ? ['', 'แผนต่อไป', r.next] : []), '', `— ${nameOf(r.by)}`].join('\n');
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: `รายงาน ${p.name}`, text });
    else { await navigator.clipboard.writeText(text); toast('คัดลอกรายงานแล้ว — วางในแชทได้เลย'); }
  } catch (e) { if (e.name !== 'AbortError') toast('คัดลอกไม่ได้ในเบราว์เซอร์นี้'); }
}
/* ขั้นตอนที่ติ๊กแล้ว: คนที่ติ๊กเท่านั้นยกเลิกหรือแก้เวลาได้ (ผู้ดูแลระบบแก้ให้ได้) · ขั้นที่ยังไม่ติ๊ก ใครในโปรเจกต์ก็ติ๊กได้ */
const stepMine = x => !x.done || !x.doneBy || x.doneBy === currentUser.id || currentUser.role === 'admin';
async function toggleTask(id, i) {
  const p = projects.find(x => x.id === id); if (!p || !canEditProject(currentUser, p)) return;
  if (!stepMine(p.tasks[i])) { renderAll(); return toast(`ขั้นตอนนี้ ${nameOf(p.tasks[i].doneBy)} ติ๊กไว้ — เฉพาะคนที่ติ๊กเท่านั้นยกเลิกได้`); }
  const was = p.tasks[i].done;
  if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { done: !was })) toast(was ? 'ยกเลิกการติ๊กแล้ว' : `บันทึกเสร็จเวลา ${hm2(new Date())}`);
  renderAll();
}
/* แก้เวลาเสร็จของขั้นตอน (ติ๊กช้ากว่าที่ทำจริง) — ห้ามเป็นเวลาในอนาคต */
function editDoneAt(id, i) {
  const p = projects.find(x => x.id === id), x = p?.tasks[i]; if (!x?.done || !canEditProject(currentUser, p) || !stepMine(x)) return;
  const d = new Date(x.doneAt || Date.now()), pad = n => String(n).padStart(2, '0'), v = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const now = new Date(), mx = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  openModal(`<div class="mh"><h3>แก้เวลาเสร็จ</h3>${xbtn()}</div><p class="hint" style="margin:0 0 10px">${esc(x.text)}</p>
    <label class="fl">ทำเสร็จเมื่อ<input id="pjDoneAt" type="datetime-local" value="${v}" max="${mx}"></label>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveDoneAt('${id}',${i})">บันทึก</button></div>`);
}
async function saveDoneAt(id, i) {
  const p = projects.find(x => x.id === id), v = $('pjDoneAt').value, d = new Date(v);
  if (!p || !v || isNaN(+d)) return toast('เลือกวันและเวลาให้ครบ');
  if (+d > Date.now() + 60000) return toast('เวลาเสร็จต้องไม่เกินตอนนี้');
  if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { doneAt: d.toISOString() })) { closeModal(); toast('แก้เวลาเสร็จแล้ว'); }
  renderAll();
}
/* รูปหลักฐานของขั้นตอน: ย่อรูปเหมือนรูปแนบงาน แล้วเก็บในเซิร์ฟเวอร์ (แทนรูปเดิมของขั้นตอนนั้น) */
async function attachProof(id, i, input) {
  const file = input.files?.[0]; input.value = '';
  const p = projects.find(x => x.id === id); if (!file || !p || !canEditProject(currentUser, p)) return;
  let photo;
  try { const pid = await compressPhoto(file); photo = PHOTOS[pid]; dropPhoto(pid); } catch { return toast('เปิดไฟล์รูปนี้ไม่ได้'); }
  if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { photo })) toast('แนบรูปหลักฐานแล้ว');
  renderAll();
}
async function removeProof(id, i) {
  const p = projects.find(x => x.id === id); if (!p || !canEditProject(currentUser, p)) return;
  confirmDo('ลบรูปหลักฐาน?', 'รูปนี้จะถูกลบออกจากขั้นตอนของโปรเจกต์', async () => {
    if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { photo: null })) { closeModal(); toast('ลบรูปหลักฐานแล้ว'); }
    renderAll();
  });
}
function delTask(id, i) {
  const p = projects.find(x => x.id === id); if (!p || !canEditProject(currentUser, p)) return;
  confirmDo(`ลบขั้นตอน "${p.tasks[i].text}"?`, 'ขั้นตอนนี้และรูปหลักฐานจะถูกลบ', async () => {
    if (await call(`/projects/${id}/tasks/${p.tasks[i].id}`, { delete: true })) { closeModal(); toast('ลบขั้นตอนแล้ว'); }
    renderAll();
  });
}
/* ย้ายลำดับขั้นตอน: ลากที่จับ (เมาส์/นิ้ว) ไปวางตำแหน่งใหม่ · คีย์บอร์ด: ที่จับ + ลูกศรขึ้น/ลง (บันทึกที่ server) */
async function moveTaskTo(id, i, to) {
  const p = projects.find(x => x.id === id), t = p?.tasks[i];
  if (!t || !canEditProject(currentUser, p) || to === i || to < 0 || to >= p.tasks.length) return;
  const [m] = p.tasks.splice(i, 1); p.tasks.splice(to, 0, m); renderAll();   // แสดงผลทันที ไม่รอ server
  await call(`/projects/${id}/tasks/${t.id}`, { moveTo: to });
  renderAll();
}
function pjGripKey(e, id, i) {
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  e.preventDefault(); const to = i + (e.key === 'ArrowUp' ? -1 : 1);
  moveTaskTo(id, i, to).then(() => setTimeout(() => (document.querySelector(`.pj-step[data-i="${to}"] .pj-grip`) as HTMLElement)?.focus(), 0));
}
function pjDragStart(e: PointerEvent, id, i) {
  const grip = e.currentTarget as HTMLElement, row = grip.closest('.pj-step') as HTMLElement, list = row?.parentElement;
  if (!row || !list || e.button > 0) return;
  e.preventDefault();
  const rows = [...list.querySelectorAll<HTMLElement>(':scope > .pj-step')], h = row.getBoundingClientRect().height + (parseFloat(getComputedStyle(row).marginBottom) || 0);
  const mids = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
  const y0 = e.clientY; let to = i;
  row.classList.add('pj-dragging'); list.classList.add('pj-sorting'); grip.setPointerCapture(e.pointerId);
  const move = (ev: PointerEvent) => {
    const dy = ev.clientY - y0, y = mids[i] + dy;
    row.style.transform = `translateY(${dy}px)`;
    to = i; for (let k = 0; k < rows.length; k++) { if (k < i && y < mids[k]) { to = k; break; } if (k > i && y > mids[k]) to = k; }
    rows.forEach((r, k) => { if (k === i) return; r.style.transform = k >= Math.min(i, to) && k <= Math.max(i, to) && to !== i ? `translateY(${to > i ? -h : h}px)` : ''; });
  };
  const end = () => {
    grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
    rows.forEach(r => { r.style.transform = ''; }); row.classList.remove('pj-dragging'); list.classList.remove('pj-sorting');
    if (to !== i) moveTaskTo(id, i, to);
  };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
}
async function addTask(id) {
  const p = projects.find(x => x.id === id), t = $('newTask').value.trim();
  if (!t || !p || !canEditProject(currentUser, p)) return;
  await call(`/projects/${id}/tasks`, { text: t });
  renderAll();
  setTimeout(() => $('newTask')?.focus(), 0);   // พิมพ์ขั้นต่อไปได้เลย
}
/* ฟอร์มโปรเจกต์ (สร้าง/แก้ไขใช้ฟอร์มเดียว): ช่างเลือกได้หลายคน · ประเภท บริษัท สถานที่ ไม่บังคับ · ใส่สถานที่อื่นที่ไม่ใช่ลูกค้าได้ (ชื่อที่/ที่อยู่/ลิงก์แผนที่) */
function pjTechSum() {
  const n = [...document.querySelectorAll<HTMLInputElement>('input[name=pjtech]:checked')].map(x => x.dataset.name);
  $('pjTechSum').textContent = n.length ? n.join(', ') : 'ยังไม่เลือก';
}
let pjNewCust = '';   // ลูกค้าใหม่ที่สร้างจากฟอร์มนี้แล้ว (บันทึกโปรเจกต์ไม่ผ่าน → กดซ้ำไม่สร้างลูกค้าซ้ำ)
function pjCustChange() {
  const c = $('pjCust').value, isNew = c === '__new';
  $('pjNewBox').hidden = !isNew; $('pjSiteBox').hidden = isNew;
  $('pjSite').innerHTML = `<option value="">${c && !isNew ? 'ไม่ระบุ' : 'เลือกบริษัทก่อน'}</option>${c && !isNew ? siteOptions(c) + '<option value="__newbr">+ เพิ่มสถานที่ใหม่</option>' : ''}`;
  $('pjSite').disabled = !c || isNew;
  pjSiteChange();
  if (isNew) $('pjNcName').focus();
}
function pjSiteChange() {
  const on = ($('pjSite') as HTMLSelectElement)?.value === '__newbr';
  if ($('pjBrBox')) $('pjBrBox').hidden = !on;
  if (on) $('pjBrName').focus();
}
function pjCatChange() {
  const o = $('pjCat').value === '__other';
  $('pjCatOtherBox').hidden = !o;
  if (o) $('pjCatOther').focus();
}
function delProject(id) {
  const p = projects.find(x => x.id === id); if (!p || currentUser.role !== 'admin') return;
  confirmDo(`ลบโปรเจกต์ "${p.name}"?`, 'ขั้นตอนงานและรูปหลักฐานทั้งหมดจะถูกลบ กู้คืนไม่ได้', async () => {
    if (!await call(`/projects/${id}`, { delete: true }, 'cfErr')) return;
    closeModal(); toast('ลบโปรเจกต์แล้ว');
    if (sheetStack.at(-1)?.id === id) backSheet();
    renderAll();
  });
}
/* แท็บชนิดงานในฟอร์มโปรเจกต์: สลับไปฟอร์มงานช่าง/บริการ หรือ MA (หน้าต่างขนาดเดียวกัน) */
function goCreateKind(k: string) { if (k === 'special') return openSpecialForm(); openCreate(); (document.querySelector(`input[name=kind][value=${k}]`) as HTMLInputElement).checked = true; setCreateKind(k); }
function openProjectForm(id = '', name = '', branchId = '') {
  if (!isManager(currentUser)) return;
  const p = id ? projects.find(x => x.id === id) : null;
  if (id && !p) return;
  const sel = new Set(p ? pjTechs(p) : []);
  const catKey = p?.category && PROJECT_CATS[p.category] ? p.category : '', catOther = p?.category && !catKey ? pjCatLabel(p.category) : '';
  pjNewCust = '';
  const custOpts = (label, f) => { const l = Object.values(customers).filter(f).sort((a, b) => a.name.localeCompare(b.name, 'th')); return l.length ? `<optgroup label="${label}">${l.map(c => `<option value="${c.id}" ${p?.customer === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>` : ''; };
  const due = p ? p.due.toLocaleDateString('sv') : new Date(Date.now() + 7 * DAY * 1000).toLocaleDateString('sv');
  openModal(`<div class="mh"><h3>${p ? 'แก้ไขโปรเจกต์' : 'สร้างโปรเจกต์'}</h3>${xbtn()}</div>
    <div class="fl">ชนิดงาน <em>*</em><div class="catpick kindpick"><label><input type="radio" name="kind" value="service" onchange="goCreateKind('service')"><span>${ic('tool', 18)}งานช่าง/บริการ</span></label>
      ${currentUser.role === 'admin' ? `<label><input type="radio" name="kind" value="special" onchange="goCreateKind('special')"><span>${ic('star', 18)}งานพิเศษ</span></label>` : ''}
      <label><input type="radio" name="kind" value="ma" onchange="goCreateKind('ma')"><span>${ic('clock', 18)}${MA_NAME()}</span></label>
      <label><input type="radio" name="kind" value="project" checked><span>${ic('folder', 18)}โปรเจกต์</span></label></div></div>
    <div class="create-grid"><div class="cg-col">
    <label class="fl">ชื่อโปรเจกต์ <em>*</em><input id="pjName" maxlength="120" list="pjNameIdeas" autocomplete="off" placeholder="พิมพ์ เช่น ทำแอป · ทำห้องคอม · ติดตั้งเซิร์ฟเวอร์" value="${esc(p ? p.name : name)}"></label>
    <datalist id="pjNameIdeas">${[...new Set([...PROJECT_NAME_IDEAS, ...projects.map(x => x.name)])].map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>
    <div class="two"><label class="fl">ประเภทงาน (ไม่บังคับ)<select id="pjCat" onchange="pjCatChange()"><option value="">ไม่ระบุ</option>${Object.entries(PROJECT_CATS).map(([k, c]) => `<option value="${k}" ${catKey === k ? 'selected' : ''}>${c.label}</option>`).join('')}<option value="__other" ${catOther ? 'selected' : ''}>อื่นๆ (พิมพ์เอง)</option></select></label>
    <label class="fl">กำหนดเสร็จ <em>*</em><input id="pjDue" type="date" value="${due}"></label></div>
    <label class="fl" id="pjCatOtherBox" ${catOther ? '' : 'hidden'}>ประเภทงานอื่นๆ<input id="pjCatOther" maxlength="60" list="pjCatIdeas" autocomplete="off" placeholder="เช่น ระบบเสียง · เครื่องพิมพ์ · ระบบไฟฟ้า" value="${esc(catOther)}"></label>
    <datalist id="pjCatIdeas">${[...new Set([...PROJECT_CAT_IDEAS, ...projects.map(x => x.category).filter(c => c && !PROJECT_CATS[c] && !CATEGORIES[c])])].map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>
    <label class="fl">สาขา (ไม่บังคับ)<select id="pjBranch" onchange="$('pjBrNewBox').hidden = this.value !== '__new'; if (this.value === '__new') $('pjBrNew').focus()"><option value="">ไม่ระบุสาขา</option>${branches.map(b => `<option value="${b.id}" ${p?.branch === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}<option value="__new">+ เพิ่มสาขาใหม่</option></select></label>
    <label class="fl" id="pjBrNewBox" hidden>ชื่อสาขาใหม่ <em>*</em><input id="pjBrNew" maxlength="100" placeholder="เช่น สาขาบางนา"></label>
    <label class="fl">ลูกค้า (ไม่บังคับ)<select id="pjCust" onchange="pjCustChange()"><option value="">ไม่ระบุบริษัท</option><option value="__new">+ เพิ่มลูกค้าใหม่ (ลูกค้าโปรเจกต์)</option>${custOpts('ลูกค้าโปรเจกต์', c => c.contract === 'project')}${custOpts('ลูกค้า MA / งานช่าง/บริการ', c => c.contract !== 'project')}</select></label>
    <div class="card pj-newcust" id="pjNewBox" hidden><p class="hint" style="margin:0 0 8px">ลูกค้าใหม่จะอยู่ในหมวด "ลูกค้าโปรเจกต์" ในหน้าลูกค้า — เข้าไปเพิ่ม/แก้ข้อมูลทีหลังได้</p>
      <label class="fl">ชื่อลูกค้า / บริษัท <em>*</em><input id="pjNcName" maxlength="100" placeholder="เช่น บริษัท เอบีซี จำกัด หรือ คุณสมชาย"></label>
      <label class="fl">ที่อยู่<input id="pjNcAddr" maxlength="300" placeholder="ที่อยู่หน้างาน (ใส่ทีหลังได้)"></label>
      <div class="two"><label class="fl">ผู้ติดต่อ<input id="pjNcContact" maxlength="100"></label><label class="fl">เบอร์โทร<input id="pjNcPhone" maxlength="20" inputmode="tel"></label></div>
      <label class="fl">อีเมล<input id="pjNcEmail" maxlength="300" type="email" inputmode="email"></label></div>
    <div id="pjSiteBox"><label class="fl">สถานที่ของบริษัท (ไม่บังคับ)<select id="pjSite" onchange="pjSiteChange()"></select></label>
      <div class="pj-newbr" id="pjBrBox" hidden><div class="two"><label class="fl">ชื่อสถานที่ใหม่ <em>*</em><input id="pjBrName" maxlength="100" placeholder="เช่น โกดังบางนา"></label>
        <label class="fl">ที่อยู่<input id="pjBrAddr" maxlength="300" placeholder="ใส่ทีหลังได้"></label></div></div></div>
    <label class="fl">สถานที่อื่น / ที่อยู่ / ลิงก์แผนที่ (ไม่บังคับ)<input id="pjAddr" maxlength="300" placeholder="เช่น โกดังบางนา · 99 ถ.สุขุมวิท · หรือวางลิงก์ Google Maps" autocomplete="off" value="${esc(p?.location || '')}"></label>
    </div><div class="cg-col">
    <label class="fl">ค่าเดินทาง/เบี้ยเลี้ยง วันละ (บาท ต่อช่าง 1 คน) <small>ไม่บังคับ — ค่ากลางของทุกคน คิดตามจำนวนวันที่ช่างไปทำงานโปรเจกต์ (ติ๊กขั้นตอน/เขียนรายงานประจำวัน) · กำหนดแยกรายคนได้ที่ช่องข้างชื่อช่างด้านล่าง</small><input id="pjDayFee" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${p?.dayFee ?? ''}" placeholder="เช่น 500"></label>
    <div class="fl">ช่าง <em>*</em> <small class="hint">(เลือกได้หลายคน · คนแรกที่เลือกเป็นผู้รับผิดชอบหลัก)</small>
      <details class="techsel" id="pjTechSel" open><summary><span id="pjTechSum">ยังไม่เลือก</span></summary>
      <div class="tech-opts">${techs().map(x => `<label class="tchk"><input type="checkbox" name="pjtech" value="${x.id}" data-name="${esc(x.name)}" ${sel.has(x.id) ? 'checked' : ''} onchange="pjTechSum()">${avatarHtml(x, 26)}<b>${esc(x.name)}</b><small>${techLoad(x.id) ? `${techLoad(x.id)} งานเปิด` : 'ว่าง'}</small><input class="pj-tfee" type="number" inputmode="numeric" min="0" max="1000000" step="1" data-tech="${x.id}" value="${p?.techFees?.[x.id] ?? ''}" placeholder="บาท/วัน" title="เบี้ยเลี้ยงต่อวันของ ${esc(x.name)} (เว้นว่าง = ใช้ค่ากลาง)" aria-label="เบี้ยเลี้ยงต่อวันของ ${esc(x.name)}"></label>`).join('') || '<small class="hint">ยังไม่มีช่างในทีม</small>'}</div></details></div>
    ${p ? '' : `<label class="fl">ขั้นตอนงาน (บรรทัดละ 1 ขั้น · เพิ่มทีหลังได้)<textarea id="pjTasks" rows="4" placeholder="สำรวจหน้างาน&#10;เดินสาย&#10;ติดตั้ง&#10;ส่งมอบ"></textarea></label>`}
    </div></div>
    <div class="err" id="pjErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" id="pjGo" onclick="saveProject('${p ? p.id : ''}')">${p ? 'บันทึก' : 'สร้างโปรเจกต์'}</button></div>`);
  pjCustChange();
  if (branchId) $('pjBranch').value = branchId;
  if (p?.siteId) $('pjSite').value = p.siteId;
  pjTechSum();
  if (!p) $('pjName').focus();
}
async function saveProject(id = '') {
  if (!isManager(currentUser)) return;
  const name = $('pjName').value.trim(), due = $('pjDue').value, isNew = $('pjCust').value === '__new';
  const techIds = [...document.querySelectorAll<HTMLInputElement>('input[name=pjtech]:checked')].map(x => x.value);
  const cat = $('pjCat').value === '__other' ? $('pjCatOther').value.trim() : $('pjCat').value;
  const err = !name ? 'กรุณากรอกชื่อโปรเจกต์' : !due ? 'กรุณาเลือกวันกำหนดเสร็จ' : !techIds.length ? 'กรุณาเลือกช่างอย่างน้อย 1 คน'
    : $('pjCat').value === '__other' && !cat ? 'กรุณาพิมพ์ประเภทงาน' : isNew && !pjNewCust && !$('pjNcName').value.trim() ? 'กรุณากรอกชื่อลูกค้าใหม่'
    : !isNew && $('pjSite').value === '__newbr' && !$('pjBrName').value.trim() ? 'กรุณากรอกชื่อสถานที่ใหม่'
    : $('pjBranch').value === '__new' && !$('pjBrNew').value.trim() ? 'กรุณากรอกชื่อสาขาใหม่'
    : [$('pjDayFee'), ...document.querySelectorAll<HTMLInputElement>('.pj-tfee')].some(i => i && i.value.trim() !== '' && !isWholeBaht(i.value)) ? 'เบี้ยเลี้ยงต้องเป็นบาทเต็ม ไม่มีทศนิยม (0–1,000,000 บาท)' : '';
  if (err) { $('pjErr').textContent = err; return; }
  $('pjGo').setAttribute('disabled', '');
  let customer = $('pjCust').value, siteId = customer && !isNew ? $('pjSite').value : '';
  if (siteId === '__newbr') {   // เพิ่มสาขาใหม่ของบริษัทนี้ แล้วใช้กับโปรเจกต์เลย
    const name = $('pjBrName').value.trim(), have = sitesFor(currentUser, customer).find(x => x.name.trim() === name);
    if (have) siteId = have.id;
    else {
      const r = await call(`/customers/${customer}/sites`, { name, address: $('pjBrAddr').value.trim() || '-' }, 'pjErr');
      if (!r) { $('pjGo')?.removeAttribute('disabled'); return; }
      siteId = r.id || sitesFor(currentUser, customer).find(x => x.name.trim() === name)?.id || '';
    }
  }
  if (isNew) {   // ลูกค้าใหม่ → บริษัทลูกค้าแบบ "ลูกค้าโปรเจกต์" พร้อมสถานที่แรก
    if (!pjNewCust) {
      const addr = $('pjNcAddr').value.trim(), contact = $('pjNcContact').value.trim(), phone = $('pjNcPhone').value.trim();
      const c = await call('/customers', { name: $('pjNcName').value.trim(), contract: 'project', contact, phone, email: $('pjNcEmail').value.trim(),
        site: { name: 'ที่ตั้งหลัก', address: addr || '-', contact, phone } }, 'pjErr');
      if (!c) { $('pjGo')?.removeAttribute('disabled'); return; }
      pjNewCust = c.id;
    }
    customer = pjNewCust; siteId = sitesFor(currentUser, customer)[0]?.id || '';
  }
  let branchId = $('pjBranch').value;
  if (branchId === '__new') {   // เพิ่มสาขาใหม่แล้วใช้กับโปรเจกต์เลย (ชื่อซ้ำ = ใช้สาขาเดิม)
    const nm = $('pjBrNew').value.trim(), have = branches.find(b => b.name.trim().toLowerCase() === nm.toLowerCase());
    if (have) branchId = have.id;
    else { const r = await call('/branches', { name: nm }, 'pjErr'); if (!r) { $('pjGo')?.removeAttribute('disabled'); return; } branchId = r.id; }
  }
  const body: any = { branchId, name, category: cat, customerId: customer, siteId, techIds, due, location: $('pjAddr').value.trim(), dayFee: $('pjDayFee').value.trim() === '' ? null : Number($('pjDayFee').value),
    techFees: Object.fromEntries([...document.querySelectorAll<HTMLInputElement>('.pj-tfee')].filter(i => i.value.trim() !== '' && techIds.includes(i.dataset.tech)).map(i => [i.dataset.tech, Number(i.value)])) };
  if (!id) body.tasks = $('pjTasks').value.split('\n').map(s => s.trim()).filter(Boolean);
  const d = await call(id ? `/projects/${id}` : '/projects', body, 'pjErr');
  if (!d) { $('pjGo')?.removeAttribute('disabled'); return; }
  closeModal(); toast(id ? 'บันทึกโปรเจกต์แล้ว' : 'สร้างโปรเจกต์แล้ว'); renderAll();
  if (!id) openProject(d.id);
}

