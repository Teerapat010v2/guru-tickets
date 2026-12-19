/* ---------- Sheet (หน้าซ้อน: งาน / บริษัทลูกค้า) ---------- */
function pushSheet(v) {
  sheetStack.push(v); renderSheet();
  $('sheet').classList.add('open'); $('sheet').setAttribute('aria-hidden', 'false'); $('sheetBg').classList.add('on');
  $('sheet').querySelector('.sheet-body').scrollTo(0, 0);
  $('sheet').querySelector('.sheet-bar .ibtn')?.focus({ preventScroll: true });
  syncHistory();
}
/* งานที่ยังไม่อ่าน/ใหม่ = มีแจ้งเตือนของงานนี้ที่ยังไม่อ่าน (ข้อความใหม่ มอบหมาย นัดหมาย ฯลฯ) หรือหัวหน้า/ผู้ดูแลเห็นงานใหม่ที่ยังไม่มอบหมาย → ขึ้นจุดแดงให้เห็นเด่น เปิดงานแล้วถือว่าอ่านแล้ว */
/* จุดแดงมุมขวาบน: งานใหม่ที่ยังไม่เปิดดู · งานที่ถึงวันนัดแล้ว (วันนี้หรือเลยมา) แต่ยังไม่กดเริ่มงาน (รวมงาน MA) — ทีมงานเท่านั้น */
const dueNotStarted = tk => { if (!currentUser || !isStaff(currentUser) || !['new', 'assigned'].includes(tk.status)) return false; const d = tk.plan?.date || (isMAJob(tk) ? openedAt(tk).toLocaleDateString('sv') : ''); return !!d && d <= new Date().toLocaleDateString('sv'); };   // งาน MA ที่ยังไม่มีวันนัด นับวันที่เปิดงานเป็นวันทำ (เหมือนข้อความ "ต้องไปวันที่")
/* งานของฉันที่ถึงวันทำ (วันนี้หรือเลยมา) แต่ยังไม่กดเริ่ม — ใช้แสดงจุดแดงที่ปุ่มปฏิทินด้านบน (ทีมงานเห็นเฉพาะงานที่ตัวเองมองเห็น) */
/* งาน MA ที่ต้องทำวันนี้ (หรือเลยกำหนด) / กำลังทำ: ขึ้นบนสุด · ขอบส้ม (ma-hot) · กดเริ่มแล้วส้มอ่อนทั้งการ์ด (ma-go) */
const maGo = tk => isMAJob(tk) && tk.status === 'in_progress';
const maHot = tk => isMAJob(tk) && (tk.status === 'in_progress' || dueNotStarted(tk));
/* งานวันนี้ที่ยังไม่กดรับ/เริ่ม: การ์ดสีขาวขอบส้ม + จุดแดงขวาบน (.due-now) */
const maCls = tk => (dueNotStarted(tk) ? ' due-now' : '') + (maGo(tk) ? ' ma-hot ma-go' : maHot(tk) ? ' ma-hot' : '');
/* งานที่ยังไม่เสร็จและมีวันนัด: วันที่ไปทำใกล้สุด (รวมเลยกำหนด) ขึ้นก่อน · ไม่มีวันนัดไว้ท้าย เรียงตามเดิม */
const byNextVisit = cmp => (a, b) => { const ka = isOpen(a) ? planKey(a) : '', kb = isOpen(b) ? planKey(b) : ''; return ka && kb ? (ka < kb ? -1 : ka > kb ? 1 : 0) || cmp(a, b) : ka ? -1 : kb ? 1 : cmp(a, b); };
const hotFirst = cmp => (a, b) => Number(maHot(b)) - Number(maHot(a)) || cmp(a, b);
const dueToday = tk => dueNotStarted(tk) && (isManager(currentUser) || techsOf(tk).includes(currentUser.id));
const isUnread = tk => !!currentUser && (myNotifs().some(n => !n.read && n.ticketId === tk.id) || (isManager(currentUser) && tk.status === 'new' && !tk.assignee) || dueNotStarted(tk));
function markTicketRead(id) {
  const un = myNotifs().filter(n => !n.read && n.ticketId === id);
  un.forEach(n => { n.read = true; api('/notifications/read', { id: n.id }).catch(() => {}); });
}
function openTicket(id) {
  markTicketRead(id);
  if (sheetStack.at(-1)?.id !== id) { tkTab = 'chat'; cmtVis = 'public'; cmtDraft = ''; clearPending('cmt'); clearPending('wl'); }
  pushSheet({ t: 'ticket', id });
}
function openPartner(id) { pushSheet({ t: 'partner', id }); if (canManagePartners(currentUser) && customers[id]?.contract === 'ma') loadMaSchedules().then(() => sheetStack.at(-1)?.id === id && renderSheet()); }
function backSheet() { stopVoice(); sheetStack.pop(); if (sheetStack.length) renderSheet(); else hideSheet(); syncHistory(); }
function closeSheet() { stopVoice(); sheetStack = []; hideSheet(); syncHistory(); }
function hideSheet() { $('sheet').classList.remove('open'); $('sheet').setAttribute('aria-hidden', 'true'); $('sheetBg').classList.remove('on'); }

function renderSheet() {
  const v = sheetStack.at(-1); if (!v) return;
  const body = $('sheet').querySelector('.sheet-body');
  const keep = body && body.dataset.key === v.t + v.id ? body.scrollTop : 0;
  /* วาดแผ่นใหม่ (ข้อความใหม่/ส่งข้อความ/ซิงก์) ต้องไม่ทำให้ช่องพิมพ์แชทหลุดโฟกัสหรือเคอร์เซอร์เด้งไปต้นข้อความ */
  const ta = document.activeElement as HTMLTextAreaElement | null, typingBack = ta?.id === 'newCmt' ? [ta.selectionStart, ta.selectionEnd] : null;
  const [title, inner] = ({ partner: partnerSheet, tech: techSheet, project: projectSheet, branch: branchSheet }[v.t] || ticketSheet)(v.id);
  $('sheet').dataset.t = v.t;   // โปรเจกต์ใช้แผงกว้าง (CSS)
  const lt = v.t === 'ticket' && isStaff(currentUser) && tickets.find(x => x.id === v.id)?.line;
  $('sheet').dataset.line = lt ? '1' : '';   // งาน LINE บนคอม: แผงกว้าง 90% · รายละเอียดซ้าย แชทขวา
  $('sheet').innerHTML = `<div class="sheet-bar"><button class="ibtn" onclick="backSheet()" aria-label="กลับ">${ic('back', 22, 2)}</button><h2>${esc(title)}</h2>
    ${ibtn('fold', 'ย่อ / ขยายทั้งหมด', "toggleAllFolds('sheetInner')")}</div>
    <div class="sheet-body" data-key="${v.t + v.id}"><div class="sheet-inner" id="sheetInner">${inner}</div></div>`;
  $('sheet').querySelector('.sheet-body').scrollTop = keep;
  const thread = $('sheet').querySelector('.thread'); if (thread) thread.scrollTop = thread.scrollHeight;   // ข้อความล่าสุดอยู่ล่างกล่องแชท
  const nb = typingBack && ($('newCmt') as HTMLTextAreaElement | null);
  if (nb) { nb.focus({ preventScroll: true }); nb.setSelectionRange(typingBack[0], typingBack[1]); }
}

/* ---------- รายละเอียดงาน (แต่ละส่วนย่อ/ขยายได้) ---------- */
function siteBox(tk, withActions) {
  const s = siteOf(tk); if (!s) return '';
  return `<div class="sitebox"><i>${ic('building', 20)}</i><div><b>${esc(s.name)}${tk.location ? ` · ${esc(tk.location)}` : ''}</b><small>${esc(s.address)}</small>
    ${s.contact ? `<small>ผู้ติดต่อ: ${esc(s.contact)}${s.phone ? ` · <a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>` : ''}</small>` : ''}</div>
    ${withActions ? `<a class="btn sm" href="${esc(siteMap(s))}" target="_blank" rel="noopener">${ic('pin', 15, 2)}แผนที่</a>` : ''}</div>`;
}
function reportCard(tk) {
  const u = currentUser, r = tk.report; if (!r || !canSeeReport(u, tk)) return '';
  const s = signState(tk), cust = u.role === 'customer';
  // ปุ่มส่งอีเมลยืนยัน: ใหญ่ สีแดง เต็มความกว้าง ไว้บนสุดของการ์ด จนกว่าจะส่ง (กันลืม)
  const mailBtn = !isStaff(u) ? '' : !mailRequired(tk) && !r.mailedAt ? (!isMAJob(tk) ? '' : `<button class="btn block" onclick="sendConfirmMail('${tk.id}')">${ic('send', 16, 2)}ส่งอีเมลถึงลูกค้า (ไม่บังคับ)</button>`) : mailGateOn && r.mailedAt
    ? `<button class="btn block" onclick="sendConfirmMail('${tk.id}')">${ic('check', 16, 2)}ส่งอีเมลยืนยันแล้ว · ส่งอีกครั้ง</button>`
    : `<button class="btn big alert block" onclick="sendConfirmMail('${tk.id}')">${ic('send', 20, 2)}ส่งอีเมลยืนยันถึงลูกค้า${mailGateOn ? ' — ยังไม่ได้ส่ง' : ''}</button>`;
  const buttons = [];
  if (canSignOff(u, tk)) buttons.push(`<button class="btn primary" onclick="openSignOff('${tk.id}')">${ic('pen', 16, 2)}${cust ? 'ตรวจสอบและเซ็นรับงาน' : 'ให้ลูกค้าเซ็นบนเครื่องนี้'}</button>`);
  buttons.push(`<button class="btn" onclick="openReport('${tk.id}')">${ic('doc', 16, 2)}ดูใบรายงาน</button>`);
  if (canRejectWork(u, tk)) buttons.push(`<button class="btn ghost-red" onclick="openReject('${tk.id}')">${ic('undo', 16, 2)}ยังไม่เรียบร้อย</button>`);
  return fold('d-report', `ใบรายงาน <span class="mono muted">${r.no}</span>`, `<div class="card ${s === 'waiting' && cust ? 'attn' : ''}">
    ${mailBtn}
    <div class="badges">${signBadge(tk)}</div>
    ${gallery(r.photos)}
    <p class="rsum" data-notr>${esc(r.summary)}</p>
    ${r.devices?.length ? `<div class="rd-done">${r.devices.map(d => `<div class="rd-di"><i aria-hidden="true">${ic(ASSET_ICON[d.type] || 'box', 16, 1.8)}</i><div><b data-notr>${esc(devName(d))}</b><small>${(d.acts || []).map(actLabel).join(' · ') || '-'}</small></div></div>`).join('')}</div>` : ''}
    <div class="rmeta"><span>${ic('user', 13, 2)}${esc(nameOf(r.by))}</span><span>${ic('clock', 13, 2)}${hrs(r.hours)}</span>${r.parts ? `<span>${ic('tool', 13, 2)}${esc(r.parts)}</span>` : ''}</div>
    ${r.signoff ? `<div class="signed"><img src="${r.signoff.sig}" alt="ลายเซ็น"><div><b>${esc(r.signoff.name)}</b><small>${esc(r.signoff.position || '')}${r.signoff.position ? ' · ' : ''}${fmt(r.signoff.at)} · ${r.signoff.via === 'onsite' ? 'เซ็นหน้างาน' : 'เซ็นผ่านแอป'}</small></div></div>` : ''}
    ${s === 'nosign' ? `<div class="locked">${ic('alert', 18)}<div>ปิดงานโดยไม่มีลายเซ็น: ${esc(r.closedNoSign || '-')}</div></div>` : ''}
    <div class="row">${buttons.join('')}</div></div>`, { open: true });
}
function ratingCard(tk) {
  const u = currentUser;
  if (tk.rating) return `<div class="card rating-card">${starsHtml(tk.rating.score, 20)}<div><b>${RATE_LABEL[tk.rating.score]}</b>${tk.rating.comment ? `<small>“${esc(tk.rating.comment)}”</small>` : ''}</div></div>`;
  if (canRate(u, tk)) return `<button class="mcard nudge" onclick="openRating('${tk.id}')"><i>${ic('star', 22, 1.8)}</i><div><b>บริการครั้งนี้เป็นอย่างไร?</b><small>แตะเพื่อให้คะแนน — ใช้เวลา 5 วินาที</small></div>${ic('right', 18, 2)}</button>`;
  return '';
}
function composerHtml(tk) {
  const u = currentUser, cust = u.role === 'customer';
  return `<div class="composer ${cust ? 'public' : cmtVis}">
    ${isStaff(u) ? `<div class="seg" role="tablist"><button role="tab" aria-selected="${cmtVis === 'public'}" class="${cmtVis === 'public' ? 'on' : ''}" onclick="setCmtVis('public')">${ic('chat', 14, 2)}ตอบลูกค้า</button><button role="tab" aria-selected="${cmtVis === 'internal'}" class="${cmtVis === 'internal' ? 'on' : ''}" onclick="setCmtVis('internal')">${ic('lock', 14, 2)}บันทึกภายใน</button></div>
    <div class="vis-hint">${cmtVis === 'public' ? (tk.line ? 'ส่งเข้า LINE ของลูกค้า · งานเป็น "กำลังทำ" อัตโนมัติ' : 'ลูกค้าจะเห็นข้อความนี้') : 'เห็นเฉพาะทีมงาน — ลูกค้าไม่เห็น'}</div>
    ${tk.line?.pending ? `<div class="vis-hint" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>${tk.line.pending} ข้อความรอส่งถึงลูกค้า — จะส่งฟรีเมื่อลูกค้าพิมพ์มาอีกครั้ง</span><button class="btn sm" onclick="lineSendNow('${tk.id}')">ส่งทันที (ใช้โควต้า)</button></div>` : ''}
    ${cmtVis === 'public' && tk.line ? `<label class="vis-hint" style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" ${lineSkip ? 'checked' : ''} onchange="lineSkip=this.checked"> ตอบในแอป LINE OA แล้ว — บันทึกในทิกเก็ตอย่างเดียว ไม่ส่งซ้ำ (ไม่ใช้โควต้า)</label>` : ''}` : ''}
    ${voiceBox('newCmt', `rows="2" oninput="cmtDraft=this.value" placeholder="${cust ? 'พิมพ์ข้อความถึงทีมงาน…' : cmtVis === 'public' ? 'พิมพ์ข้อความถึงลูกค้า…' : 'บันทึกสำหรับทีมงาน…'}" aria-label="ข้อความ" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();addComment('${tk.id}')}"`, cmtDraft)}
    ${thumbsBox('cmt')}
    <div class="crow">${voiceBtn('newCmt')}${photoBtn('cmt')}${isStaff(currentUser) ? ocrBtn('newCmt', 'tool-btn ocr') : ''}<span class="sp"></span><button class="btn primary sm" onclick="addComment('${tk.id}')">${ic('send', 16, 2)}ส่ง</button></div></div>`;
}
/* งานที่มาจาก LINE: ใครแจ้ง จากบริษัท/กลุ่มไหน พิมพ์ว่าอะไร ใครตอบ (บอท/ทีม) และแก้อย่างไร */
/* งานจาก LINE: แถบสั้น ๆ ใครแจ้ง + ปุ่มเปิดแชท LINE คุยต่อ · รายละเอียดเพิ่มเติมแสดงเฉพาะที่ไม่ซ้ำกับหัวข้อ */
let lineChatBase = '';
/* LINE ไม่มีลิงก์เข้าห้องแชทด้วยรหัสผู้ใช้ (ห้องแชทใช้รหัสภายในของ LINE) → เปิดหน้าแชทของบัญชี OA แล้วคัดลอกชื่อลูกค้าไว้ให้วางค้นหา */
/* ตัวช่วย "Guru LINE Chat Helper" (ส่วนขยายเบราว์เซอร์) อ่าน #guru_q=ชื่อ แล้วพิมพ์ค้นหาในหน้าแชท LINE ให้เอง */
const lineChatUrl = (q = '') => (lineChatBase || 'https://chat.line.biz/') + (q ? `#guru_q=${encodeURIComponent(q)}` : '');
/* คัดลอกชื่อก่อน แล้วค่อยเปิดแท็บแชท LINE: ถ้าเปิดแท็บก่อน หน้านี้จะเสียโฟกัสและเบราว์เซอร์ไม่ยอมให้คัดลอก */
function copyNow(text) {
  const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* เบราว์เซอร์ไม่รองรับ */ }
  t.remove(); return ok;
}
/* กดเปิดแชท: คัดลอกชื่อก่อน (ต้องทำก่อนเปิดแท็บใหม่ ไม่งั้นหน้านี้เสียโฟกัสและคัดลอกไม่ได้) → เปิดหน้าแชท LINE ทันที
   → เด้งแจ้งเตือนของระบบ (มุมจอ เห็นได้แม้อยู่แท็บ LINE) ถ้าเครื่องอนุญาตแจ้งเตือน · ไม่อนุญาต = แถบแจ้งในหน้านี้ */
function openLineChat(ev, name, url, tid = '') {
  ev?.preventDefault();
  const ok = name ? copyNow(name) : false;
  if (name && !ok) navigator.clipboard?.writeText(name).catch(() => {});
  window.open(url, '_blank', 'noopener');
  // ช่างกดเปิดแชทจากงานที่ยังไม่มีคนรับ = รับงานนี้ทันที (เป็น "กำลังทำ")
  const tk = tid ? tickets.find(x => x.id === tid) : null;
  if (tk && currentUser.role === 'technician' && lineUnclaimed(tk)) api(`/line-tickets/${tid}/claim`, {}).then(() => { toast(`รับงาน ${tid} แล้ว · กำลังทำ`); return loadState().then(() => { renderAll(); if (sheetStack.at(-1)?.id === tid) renderSheet(); }); }).catch(() => {});
  if (!name) return false;
  const title = ok ? `คัดลอกชื่อ "${name}" แล้ว` : `ชื่อลูกค้า: ${name}`, body = ok ? 'คลิกช่องค้นหาในหน้าแชท LINE แล้วกด Ctrl+V' : 'พิมพ์ชื่อนี้ในช่องค้นหาของหน้าแชท LINE';
  let shown = false;
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const plain = () => { new Notification(title, { body, tag: 'guru-line-copy', silent: true }); };
      navigator.serviceWorker?.getRegistration().then(r => { if (r) r.showNotification(title, { body, tag: 'guru-line-copy', silent: true }); else plain(); }).catch(plain);
      shown = true;
    }
  } catch { /* เบราว์เซอร์ไม่รองรับ */ }
  toast(`${title} — ${body}`, shown ? 5000 : 10000);
  return false;
}
function lineCard(tk) {
  const l = tk.line; if (!l || !isStaff(currentUser)) return '';
  const who = l.name || 'ลูกค้า LINE';
  const claim = lineCanJoin(currentUser, tk) ? `<button class="btn primary block" onclick="claimLine('${tk.id}')">${ic('check', 18, 2)}${lineUnclaimed(tk) ? 'รับงานนี้' : 'ร่วมทำงานนี้'}</button>` : '';
  const extra = l.solution ? [[l.byBot ? 'บอทแก้ให้แล้ว' : 'วิธีแก้', l.solution]] : [];   // ข้อความลูกค้าอยู่ในแชทแล้ว ไม่แสดงซ้ำ
  return claim + `<div class="card lc2">
    <div class="lc2-top"><span class="lc2-av">${esc([...who.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•')}</span>
      <div class="lc2-who"><b data-notr>${esc(who)}</b><small>แจ้งทาง LINE${l.group ? ` · กลุ่ม <span data-notr>${esc(l.group)}</span>` : ''}${l.byBot ? ' · <em>บอทแก้ให้</em>' : ''}</small></div>
      <a class="btn primary sm lc2-chat" href="${esc(l.chat || lineChatUrl())}" target="_blank" rel="noopener" onclick="return openLineChat(event, ${esc(JSON.stringify(l.name || l.group || ''))}, this.href, '${tk.id}')">${ic('chat', 16, 2)}เปิดแชท LINE</a>
      ${l.chat ? '' : `<button class="ibtn" onclick="openLineChatLink('${tk.id}')" title="ผูกห้องแชท LINE (ครั้งต่อไปกดแล้วเข้าห้องเลย)" aria-label="ผูกห้องแชท LINE">${ic('link', 18, 2)}</button>`}
      ${isManager(currentUser) ? `<button class="ibtn" onclick="openLineCustomer('${tk.id}')" title="เปลี่ยนบริษัทลูกค้า" aria-label="เปลี่ยนบริษัทลูกค้า">${ic('building', 18, 2)}</button>` : ''}</div>
    ${aiBox(l.analysis)}
    ${extra.map(([h, v]) => `<div class="lc2-x"><small>${h}</small><p data-notr>${esc(v)}</p></div>`).join('')}
  </div>`;
}
/* หัวงาน LINE (ทีมงาน): การ์ดเดียวจบ — สถานะ · หัวข้อ · บริษัท/คนรับ · สรุปปัญหา + ควรทำอะไร · คนแจ้ง + ปุ่มแชท · ปุ่มรับงาน/ปุ่มทำงาน
   ตัดกล่อง "เปลี่ยนสถานะได้เฉพาะ…" และหมวด "อื่น ๆ" ออก (ไม่ช่วยตัดสินใจ) */
/* งาน LINE มี 3 ขั้นพอ: ลูกค้าส่งงานมา → รับงาน → เสร็จ (สถานะย่อยในระบบยุบรวมตามนี้) */
const LINE_STEP = { new: 0, assigned: 1, in_progress: 1, resolved: 2, closed: 2 };
const lineStep = (i: number) => (lang === 'en' ? ['Received', 'Accepted', 'Done'] : ['ลูกค้าส่งงานมา', 'รับงาน', 'เสร็จ'])[i];
/* เวลาทำงาน = ตั้งแต่กดรับงานจนกดเสร็จ (นับตามนาฬิกา ไม่ใช่ชั่วโมงใน Work log) */
const spanText = (ms: number, en = false) => {
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
  if (m < 1) return en ? 'under 1 min' : 'ไม่ถึง 1 นาที';
  return [d && `${d} ${en ? 'd' : 'วัน'}`, h && `${h} ${en ? 'h' : 'ชม.'}`, !d && mm && `${mm} ${en ? 'min' : 'นาที'}`].filter(Boolean).join(' ');
};
console.assert(spanText(30e3, true) === 'under 1 min' && spanText(80 * 60e3, true) === '1 h 20 min' && spanText(26 * 60 * 60e3, true) === '1 d 2 h', 'spanText');
/* แท็บประวัติของงาน LINE: ลำดับการทำงาน บนลงล่าง ลูกค้าส่งงานมา → รับงาน → เสร็จ (พักงาน/เปิดใหม่แทรกตามจริง) + เวลาทำงานรวม */
function lineHistory(tk) {
  const over = /^(resolved|closed)$/.test(tk.status), opened = openedAt(tk), en = lang === 'en';
  const got = tk.history.find(h => /^(assigned|in_progress|resolved|closed)$/.test(h.to));
  const end = over ? tk.history.slice().reverse().find(h => /^(resolved|closed)$/.test(h.to)) : null;
  const claimed = over || techsOf(tk).length > 0;
  const rows: { cls: string; label: string; at?: any; by?: string; note?: string }[] = [{ cls: 's0', label: lineStep(0), at: opened }];
  let last = 's0';
  for (const h of tk.history) {
    if (h.to === 'new') continue;
    const reopen = /^(resolved|closed)$/.test(h.from || '') && !/^(resolved|closed)$/.test(h.to), step = h.to in LINE_STEP ? LINE_STEP[h.to] : -1;
    const cls = step < 0 ? 'sx' : `s${step}`;
    if (cls === last && !reopen) continue;   // มอบหมาย → กำลังทำ = "รับงาน" ครั้งเดียว
    rows.push({ cls, label: step < 0 ? STATUS_LABEL[h.to] : lineStep(step), at: h.at, by: nameOf(h.by), note: step < 0 || reopen ? h.reason : '' });
    last = cls;
  }
  if (!claimed) rows.push({ cls: 's1 todo', label: lineStep(1) });
  if (!over) rows.push({ cls: 's2 todo', label: lineStep(2) });
  const from = claimed && got && got !== end ? new Date(got.at) : opened, ms = (end ? +new Date(end.at) : Date.now()) - +from;   // ปิดโดยไม่เคยกดรับ: นับจากตอนลูกค้าส่ง
  const total = claimed && (!over || end) ? `${en ? (over ? 'Time spent' : 'Working for') : (over ? 'ใช้เวลาทำงาน' : 'ทำมาแล้ว')} <b>${spanText(ms, en)}</b>`
    : `${en ? 'Waiting for' : 'รอมาแล้ว'} <b>${spanText(Date.now() - +opened, en)}</b>`;
  return `<div class="lk-time${over ? ' over' : ''}" data-notr>${ic('clock', 14, 2)}<span>${total}</span></div>
    <ol class="lk-seq">${rows.map(r => `<li class="${r.cls}"><i></i><b>${r.label}</b><small>${r.at ? `<span data-notr>${fmt(r.at)}</span>${r.by ? ` · ${esc(r.by)}` : ''}` : ''}</small>${r.note ? `<p data-notr>${esc(r.note)}</p>` : ''}</li>`).join('')}</ol>`;
}
function lineSummary(tk, u, acts0) {
  const acts = acts0.filter(x => x.icon !== 'devices');   // งาน LINE: ไม่ต้องมีปุ่มเพิ่มอุปกรณ์ (ทำจากหน้าบริษัทได้)
  const l = tk.line, a = l.analysis || {}, who = l.name || 'ลูกค้า LINE', sameAsTitle = v => !v || String(v).trim() === String(tk.subject).trim();
  const unk = tk.customer === 'C-LINE-UNKNOWN', cname = unk ? '<em class="lk-warn">ยังไม่ระบุบริษัท</em>' : esc(custName(tk.customer));
  const cust = canLineCust(u, tk) ? `<button type="button" class="lk-cust" onclick="openLineCustomer('${tk.id}')" title="แก้บริษัทลูกค้า">${cname}${ic('pen', 13, 2)}</button>`
    : !unk && canSeeCompany(u, tk.customer) ? `<a class="lnk" onclick="openPartner('${tk.customer}')">${cname}</a>` : cname;
  const owner = techsOf(tk).length ? techsOf(tk).map(x => esc(shortOf(x))).join(', ') : '<em class="lk-warn">ยังไม่มีคนรับ</em>';
  const chips = [a.mode && `${ic(a.mode === 'remote' ? 'globe' : 'pin', 13, 2)}${a.mode === 'remote' ? 'รีโมทได้' : 'ต้องไปหน้างาน'}`,
    a.device && `${ic('devices', 13, 2)}<span data-notr>${esc(a.device)}</span>`, tk.plan && `${ic('clock', 13, 2)}${thDate(tk.plan.date)} ${tk.plan.from}`, jobFee(tk) && `${num(jobFee(tk))} บาท`].filter(Boolean);
  const claimL = lineUnclaimed(tk) ? 'รับงานนี้' : 'ร่วมทำงานนี้';
  const claim = lineCanJoin(u, tk) ? `<button class="lk-claim-ic" onclick="claimLine('${tk.id}')" title="${claimL}" aria-label="${claimL}">${ic('check', 20, 2.6)}</button>` : '';   // ปุ่มรับงาน: เครื่องหมายถูกเล็ก ๆ มุมขวาบน
  const btns = acts.length ? `<div class="row sq">${acts.map(x => `<button class="btn sqb ${x.primary ? 'primary' : ''} ${x.danger ? 'ghost-red' : ''}" onclick="${x.fn}" title="${esc(x.label)}" aria-label="${esc(x.label)}">${ic(x.icon, 22, 1.8)}<span>${esc(x.short || x.label)}</span></button>`).join('')}</div>` : '';
  /* เอไอสรุป: แสดงในหัวงาน (มือถือ/จอแคบ) · บนคอมลอยอยู่มุมขวาบนของกล่องแชท (CSS เลือกว่าจะโชว์ที่ไหน) */
  const ai = `${a.summary && !sameAsTitle(a.summary) || a.next ? `<div class="lk-bot"><span class="lk-bot-ic" title="เอไอสรุป · แตะเพื่อย่อ/ขยาย" aria-label="เอไอสรุป" onclick="this.closest('.lk-ai-float')?.classList.toggle('min')">${ic('bot', 15, 2)}</span><div class="lk-bot-b">${a.summary && !sameAsTitle(a.summary) ? `<div class="lk-say" data-notr onclick="this.classList.toggle('open')" title="แตะเพื่ออ่านทั้งหมด">${esc(a.summary)}</div>` : ''}${a.next ? `<div class="lk-todo">${ic('right', 13, 2.4)}<b>ควรทำ</b><span data-notr>${esc(a.next)}</span></div>` : ''}</div></div>` : ''}`;
  const head = `<div class="card lk">
    <div class="lk-top"><span class="pill p-${tk.status}">${tk.status in LINE_STEP ? lineStep(LINE_STEP[tk.status]) : STATUS_LABEL[tk.status]}</span>${['urgent', 'high'].includes(tk.priority) || ['urgent', 'high'].includes(a.priority) ? `<span class="prio prio-${['urgent', 'high'].includes(tk.priority) ? tk.priority : a.priority}">${PRIORITY_LABEL[['urgent', 'high'].includes(tk.priority) ? tk.priority : a.priority]}</span>` : ''}<span class="sp"></span><small class="lk-ago">${esc(ago(new Date(openedAt(tk))))}</small>${claim}</div>
    <h3 class="tk-title" data-notr>${esc(tk.subject)}</h3>
    <div class="lk-meta"><span class="lk-mr lk-mr1">${ic('building', 14, 2)}${cust}</span><span class="lk-mr">${ic('user', 14, 2)}${isManager(u) && canAssign(u, tk) ? `<button type="button" class="lk-cust" onclick="openOwnerPick('${tk.id}')" title="รับเอง หรือ ส่งให้คนอื่น">${owner}${ic('pen', 13, 2)}</button>` : owner}</span>${chips.map(c => `<span class="lk-chip">${c}</span>`).join('')}</div>
    ${ai}
  </div>`;
  const manage = claim && !isManager(u) || !btns ? '' : `<div class="lk-sec">จัดการงาน</div>${btns}`;   // หัวหน้าทีม/แอดมิน: ปุ่มรับงาน + ปุ่มจัดการ (มอบหมายให้คนอื่น) คู่กัน
  const foot = `<div class="card lk lk-foot">
    ${l.solution ? `<div class="lc2-x"><small>${l.byBot ? 'บอทแก้ให้แล้ว' : 'วิธีแก้'}</small><p data-notr>${esc(l.solution)}</p></div>` : ''}
    ${resolutionBox(tk, u)}${manage}</div>`;
  /* หัวกล่องแชท: ลูกค้าคนไหน (กลุ่ม/ส่วนตัว) + เปิดในหน้าแชท LINE OA ได้ถ้าต้องการ */
  const whoRow = `<div class="lk-who"><span class="lc2-av">${esc([...who.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '•')}</span>
      <div class="lc2-who"><b data-notr>${esc(who)}</b><small>${l.group ? `กลุ่ม <span data-notr>${esc(l.group)}</span>` : 'แชทส่วนตัว'}</small></div>
      ${l.chat ? '' : `<button class="ibtn sm" onclick="openLineChatLink('${tk.id}')" title="ผูกห้องแชท LINE" aria-label="ผูกห้องแชท LINE">${ic('link', 16, 2)}</button>`}
      <a class="btn sm lc2-chat" href="${esc(l.chat || lineChatUrl())}" target="_blank" rel="noopener" onclick="return openLineChat(event, ${esc(JSON.stringify(l.name || l.group || ''))}, this.href, '${tk.id}')" title="เปิดในหน้าแชท LINE OA">${ic('chat', 16, 2)}เปิดใน LINE</a></div>`;
  return { head, whoRow, foot, ai };
}
/* แอดมิน/หัวหน้าทีม กดที่ "ผู้รับงาน" ในหัวงาน LINE: เลือกรับเอง หรือส่งให้คนอื่น */
function openOwnerPick(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser; if (!tk) return;
  if (!lineCanJoin(u, tk)) return openAssign(id);
  openModal(`<div class="mh"><h3>ใครรับงานนี้ · ${tk.id}</h3>${xbtn()}</div>
    <div class="own-pick"><button class="btn primary big" onclick="closeModal();claimLine('${id}')">${ic('check', 20, 2.4)}${lineUnclaimed(tk) ? 'รับเอง' : 'ร่วมทำงานนี้ด้วย'}</button>
    <button class="btn big" onclick="closeModal();openAssign('${id}')">${ic('user', 20, 2)}ส่งให้คนอื่น</button></div>`);
}
/* ปุ่มตอบด่วน (งาน LINE): กดแล้วส่งข้อความเข้า LINE ของลูกค้าทันที */
const LINE_QUICK = [
  ['ขอรีโมท', 'รบกวนขอรีโมท RustDesk ครับ'],
  ['รับเรื่องแล้ว', 'รับเรื่องแล้วครับ กำลังตรวจสอบให้ครับ'],
  ['ขอรูปหน้าจอ', 'รบกวนถ่ายรูปหน้าจอที่มีปัญหาส่งมาให้หน่อยครับ'],
  ['แก้ไขแล้ว', 'แก้ไขเรียบร้อยแล้วครับ รบกวนลองใช้งานอีกครั้งนะครับ'],
];
const lineQuickBar = (tk, u) => canComment(u, 'public') && tk.status !== 'closed'
  ? `<div class="lk-quick" role="group" aria-label="ตอบด่วน">${isStaff(u) ? `<button type="button" class="lkq lkq-ai" onclick="lineDraft('${tk.id}', this)">${ic('info', 14, 2)}เอไอร่างคำตอบ</button><button type="button" class="lkq" onclick="lineDraftClear()">ล้างข้อความ</button>` : ''}${LINE_QUICK.map(([l, t], i) => `<button type="button" class="lkq" onclick="lineQuick('${tk.id}', ${i})" title="${esc(t)}">${esc(l)}</button>`).join('')}${isManager(u) ? `<button type="button" class="lkq lkq-go" onclick="lineOnsite('${tk.id}')" title="นัดงานบริการ แล้วแจ้งวันเข้าให้ลูกค้า">${ic('car', 17, 2.2)}ลงพื้นที่</button>` : ''}</div>` : '';
/* ลงพื้นที่: เปิดฟอร์มสร้างงานบริการ ใส่ข้อมูลจากทิกเก็ตให้ · สร้างแล้วส่งวันนัดเข้า LINE ของทิกเก็ตเดิม (ติ๊กออกได้) */
function lineOnsite(id: string) {
  const tk = tickets.find(x => x.id === id); if (!tk) return;
  openCreate('service');
  if (tk.customer !== 'C-LINE-UNKNOWN') pickCustId(tk.customer);
  const cat = document.querySelector<HTMLInputElement>(`input[name=cat][value="${tk.category}"]`); if (cat) cat.checked = true;
  $('fSubj').value = tk.subject; $('fSubj').dataset.own = '1'; $('fDesc').value = `จากทิกเก็ต ${tk.id}`;
  $('fErr').insertAdjacentHTML('beforebegin', `<label class="tell-line"><input type="checkbox" id="fTellLine" data-from="${id}" checked> แจ้งลูกค้าทาง LINE ว่าทีมงานจะเข้าไปตามวันนัด</label>`);
}
const onsiteMsg = (date: string, from: string, to: string) => `ทีมงานจะเข้าไป${new Date(date + 'T12:00').toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} เวลา ${from}–${to} น. ครับ`;
let quickBusy = false;
/* เอไอร่างคำตอบลงช่องพิมพ์ — ยังไม่ส่ง: ทีมงานแก้/ลบ แล้วกด "ส่ง" เอง */
async function lineDraft(id, btn: HTMLButtonElement) {
  if (btn.disabled) return;
  btn.disabled = true; toast('เอไอกำลังร่างคำตอบ…');
  try {
    const d = await api(`/line-tickets/${id}/draft`, {});
    if (sheetStack.at(-1)?.id !== id) return;   // เปลี่ยนไปงานอื่นระหว่างรอ: ไม่ใส่ข้อความผิดงาน
    if (cmtVis !== 'public') setCmtVis('public');
    const box = $('newCmt') as HTMLTextAreaElement; if (!box) return;
    box.value = cmtDraft = box.value.trim() ? `${box.value.trim()}\n${d.text}` : d.text;
    box.focus(); toast('ร่างแล้ว — ตรวจ/แก้ก่อนกดส่ง');
  } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}
function lineDraftClear() { const box = $('newCmt') as HTMLTextAreaElement; cmtDraft = ''; if (box) { box.value = ''; box.focus(); } }
async function lineQuick(id, i) {
  const q = LINE_QUICK[i]; if (!q || quickBusy) return;
  quickBusy = true;
  try { await sendChat(id, q[1], 'public', []); } finally { quickBusy = false; }
}
let lineSkip = false;   // ช่างตอบในแอป LINE OA เองแล้ว (ไม่นับโควต้า) — บันทึกในทิกเก็ตอย่างเดียว ไม่ส่งซ้ำ
async function lineSendNow(id: string) {
  try { const d = await api(`/line-tickets/${id}/send-pending`, {}); toast(d.line === 'failed' ? 'ส่งเข้า LINE ไม่สำเร็จ (โควต้าข้อความของ LINE OA อาจเต็ม) — ข้อความยังรอส่งอยู่' : 'ส่งเข้า LINE ของลูกค้าแล้ว', d.line === 'failed' ? 8000 : undefined); await loadState(); renderAll(); }
  catch (e) { toast(e.message); }
}
const lineSentMsg = d => ({ queued: 'บันทึกแล้ว · รอส่งถึงลูกค้า — ส่งฟรีเมื่อลูกค้าพิมพ์มาอีกครั้ง หรือกด "ส่งทันที" (ใช้โควต้า)', recorded: 'บันทึกในทิกเก็ตแล้ว (ตอบทางแอป LINE OA — ไม่ส่งซ้ำ)', sent: 'ส่งเข้า LINE ของลูกค้าแล้ว', failed: 'บันทึกแล้ว แต่ส่งเข้า LINE ไม่สำเร็จ — ตอบในแชท LINE แทน', not_configured: 'บันทึกในทิกเก็ตแล้ว · ยังส่งเข้า LINE ไม่ได้ (ยังไม่ได้ตั้งค่า LINE_CHANNEL_TOKEN) — ตอบในแชท LINE แทน' }[d.line]);
/* ผลวิเคราะห์ของเอไอ (ทีมงานเห็นเท่านั้น): สรุปปัญหา · อุปกรณ์ ความเร่งด่วน รีโมท/หน้างาน · สิ่งที่ช่างควรทำ */
function aiBox(a) {
  if (!a || !a.summary) return '';
  const chips = [a.device && `${ic('devices', 13, 2)}<span data-notr>${esc(a.device)}</span>`, a.priority && `${ic('alert', 13, 2)}${PRIORITY_LABEL[a.priority] || a.priority}`,
    a.mode && `${ic(a.mode === 'remote' ? 'globe' : 'pin', 13, 2)}${a.mode === 'remote' ? 'รีโมทได้' : 'ต้องไปหน้างาน'}`].filter(Boolean);
  return `<div class="lc2-ai"><div class="lc2-aih">${ic('info', 14, 2)}เอไอวิเคราะห์${a.state === 'resolved' ? ' · <em>จบงานแล้ว</em>' : ''}</div>
    <p data-notr>${esc(a.summary)}</p>${chips.length ? `<div class="lc2-chips">${chips.map(c => `<span>${c}</span>`).join('')}</div>` : ''}
    ${a.next ? `<div class="lc2-next"><b>ช่างควรทำ</b> <span data-notr>${esc(a.next)}</span></div>` : ''}</div>`;
}
function openLineChatLink(id) {
  const tk = tickets.find(x => x.id === id); if (!tk?.line) return;
  openModal(`<div class="mh"><h3>ผูกห้องแชท LINE</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">เปิดห้องแชทของ <b data-notr>${esc(tk.line.group || tk.line.name || 'ลูกค้า')}</b> ในหน้าแชท LINE แล้วคัดลอกที่อยู่เว็บด้านบนมาวาง</p>
    <label class="fl">ลิงก์ห้องแชท<input id="lclUrl" placeholder="https://chat.line.biz/U…/chat/U…" autocomplete="off"></label>
    <div class="err" id="lclErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveLineChatLink('${id}')">${ic('check', 16, 2)}บันทึก</button></div>`);
  focusLater('lclUrl');
}
async function saveLineChatLink(id) {
  const tk = tickets.find(x => x.id === id), url = $('lclUrl').value.trim();
  if (!/^https:\/\/chat\.line\.biz\/U[0-9a-f]{32}\/chat\/[A-Za-z0-9]+/.test(url)) { $('lclErr').textContent = 'ลิงก์ต้องเป็นห้องแชท เช่น https://chat.line.biz/U…/chat/U…'; return; }
  const d = await call('/line-chat-link', { lineId: tk.line.gid || tk.line.uid, url }, 'lclErr');
  if (!d) return; closeModal(); toast('ผูกห้องแชทแล้ว — ครั้งต่อไปกดแล้วเข้าห้องเลย'); if (sheetStack.at(-1)?.id === id) renderSheet(); renderAll();
}
/* แก้บริษัทของงาน LINE: หัวหน้าทีม/ผู้ดูแล หรือช่าง (งานที่ยังเปิด หรือเป็นงานของตัวเอง) — server ตรวจซ้ำ */
const canLineCust = (u, tk) => !!tk?.line && (isManager(u) || (u.role === 'technician' && (isOpen(tk) || techsOf(tk).includes(u.id))));
/* ช่องบริษัทของงาน LINE: พิมพ์ค้นหาได้ (ชื่อไทย/อังกฤษ ไม่ต้องพิมพ์ บริษัท/จำกัด) แล้วเลือกจากรายการ — lcuSel เก็บรหัสบริษัท */
const lcuLabel = c => `${c.name}${c.engName ? ` (${c.engName})` : ''}`;
let lcuHi = 0;
const lcuMatches = q => { const n = custNorm(q), all = Object.values<any>(customers).sort((a, b) => String(a.name).localeCompare(String(b.name), 'th'));
  if (!n) return all; const key = c => custNorm(c.name) + '|' + custNorm(c.engName || '');
  return all.filter(c => key(c).includes(n)).sort((a, b) => Number(custNorm(b.name).startsWith(n) || custNorm(b.engName || '').startsWith(n)) - Number(custNorm(a.name).startsWith(n) || custNorm(a.engName || '').startsWith(n))); };
function lcuSuggest(el, all = false) {
  if (!all) $('lcuSel').value = '';
  const m = lcuMatches(all ? '' : el.value).slice(0, 60), list = $('lcuList'), sel = $('lcuSel').value;
  lcuHi = Math.max(0, m.findIndex(c => c.id === sel));
  list.innerHTML = m.length ? m.map((c, i) => `<li role="option" data-id="${c.id}" class="${i === lcuHi ? 'on' : ''}" onmousedown="event.preventDefault();lcuPick('${c.id}')">${esc(lcuLabel(c))}</li>`).join('') : '<li class="none">ไม่พบบริษัทที่ตรงกัน</li>';
  list.hidden = false; el.setAttribute('aria-expanded', 'true');
  list.querySelector('li.on')?.scrollIntoView({ block: 'nearest' });
}
function lcuPick(id) { const c = customers[id]; if (!c) return; $('lcuSel').value = id; $('lcuQ').value = lcuLabel(c); $('lcuList').hidden = true; $('lcuQ').setAttribute('aria-expanded', 'false'); $('lcuErr').textContent = ''; }
function lcuKey(e) {
  const list = $('lcuList'), items = [...document.querySelectorAll<HTMLElement>('#lcuList li[data-id]')];
  if (e.key === 'Escape') { if (!list.hidden) { e.stopPropagation(); list.hidden = true; } return; }
  if (list.hidden && e.key === 'ArrowDown') { lcuSuggest(e.target); return; }
  if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); lcuHi = (lcuHi + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((x, i) => x.classList.toggle('on', i === lcuHi)); items[lcuHi].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && !list.hidden) { e.preventDefault(); lcuPick(items[lcuHi].dataset.id); }
}
function lcuBlur() {   // พิมพ์จนเหลือบริษัทเดียวแล้วออกจากช่อง = เลือกให้เลย
  setTimeout(() => { const list = document.getElementById('lcuList'), q = document.getElementById('lcuQ') as HTMLInputElement | null; if (!list || !q) return;
    list.hidden = true; if (!(document.getElementById('lcuSel') as HTMLInputElement).value && q.value.trim()) { const m = lcuMatches(q.value); if (m.length === 1) lcuPick(m[0].id); } }, 120);
}
function openLineCustomer(id) {
  const tk = tickets.find(x => x.id === id); if (!tk?.line || !canLineCust(currentUser, tk)) return;
  const cur = customers[tk.customer];
  openModal(`<div class="mh"><h3>เปลี่ยนบริษัทลูกค้า · ${tk.id}</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 10px">ผู้แจ้ง <span data-notr>${esc(tk.line.name || 'ลูกค้า LINE')}</span>${tk.line.group ? ` · กลุ่ม <span data-notr>${esc(tk.line.group)}</span>` : ''} · ตอนนี้: <b>${esc(custName(tk.customer))}</b></p>
    <div class="fl">บริษัทที่ถูกต้อง<div class="combo"><input id="lcuQ" autocomplete="off" role="combobox" aria-controls="lcuList" aria-expanded="false" placeholder="พิมพ์ชื่อบริษัท ไทยหรืออังกฤษ (ไม่ต้องพิมพ์คำว่า บริษัท)" value="${esc(cur ? lcuLabel(cur) : '')}" oninput="lcuSuggest(this)" onfocus="this.select();lcuSuggest(this, true)" onkeydown="lcuKey(event)" onblur="lcuBlur()"><input type="hidden" id="lcuSel" value="${cur ? cur.id : ''}"><ul class="combo-list" id="lcuList" role="listbox" hidden></ul></div></div>
    <label class="chk"><input type="checkbox" id="lcuRem" checked> จำ${tk.line.group ? 'กลุ่ม LINE' : 'บัญชี LINE'}นี้กับบริษัทที่เลือก (ครั้งหน้าเปิดงานให้อัตโนมัติ)</label>
    <p class="hint">ถ้าไม่ติ๊ก ระบบจะลืม${tk.line.group ? 'กลุ่ม' : 'บัญชี'}นี้ ข้อความครั้งหน้าจะขึ้นที่ "รอยืนยัน" ให้เลือกบริษัทใหม่</p>
    <div class="err" id="lcuErr" role="alert"></div>
    <div class="row end"><button class="btn" onclick="closeModal()">ยกเลิก</button><button class="btn primary" onclick="saveLineCustomer('${tk.id}')">${ic('check', 16, 2)}บันทึก</button></div>`);
}
async function saveLineCustomer(id) {
  if (!$('lcuSel').value) { $('lcuErr').textContent = 'เลือกบริษัทจากรายการ — พิมพ์ชื่อแล้วแตะบริษัทที่ต้องการ'; $('lcuQ').focus(); return; }
  const d = await call(`/line-tickets/${id}/customer`, { customerId: $('lcuSel').value, remember: ($('lcuRem') as any).checked }, 'lcuErr');
  if (!d) return; closeModal(); toast('เปลี่ยนบริษัทแล้ว'); if (sheetStack.at(-1)?.id === id) renderSheet(); renderAll();
}
function ticketSheet(id) {
  const tk = tickets.find(x => x.id === id), u = currentUser;
  if (!tk || !canSeeTicket(u, tk)) return [id, `<div class="card">${empty('ไม่พบงานนี้', 'search')}<p class="hint" style="text-align:center">งานนี้อาจถูกลบ หรือคุณไม่มีสิทธิ์เปิดดู</p></div>`];
  const cat = CATEGORIES[tk.category] || CATEGORIES.other, cust = u.role === 'customer';
  const m = missionOf(tk);
  const all = actionsFor(u, tk), vis = all.filter(a => !a.manage || a.primary);
  const menuAct = all.some(a => a.manage) && isManager(u) ? { label: 'แก้ไข / จัดการงาน', short: 'แก้ไข', fn: `openTicketMenu('${tk.id}')`, primary: false, icon: 'pen' } : null;
  const acts = menuAct ? [...vis.filter(a => a.manage), menuAct, ...vis.filter(a => !a.manage)] : all;
  const seen = [...tk.comments.filter(c => canSeeComment(u, c)), ...heldOf(tk.id)];
  /* งานจาก LINE (ทีมงานดู): ลูกค้าอยู่ซ้าย · ทีมงานอยู่ขวา · ข้อความระบบเป็นบรรทัดเล็กกลางแชท */
  const lineT = !!tk.line && !cust, hm = d => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  /* ขึ้นวันใหม่ = แถบวัน วันที่ คั่นกลางแชท (ในฟองยังเป็นเวลา) ทุกข้อความจึงรู้ทั้งวันและเวลา */
  const dayOf = d => d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  let lastDay = '';
  const msgs = seen.map(c => {
    const day = dayOf(c.at), sep = day !== lastDay ? `<div class="sysnote">${ic('calendar', 12, 2)}<span data-notr>${esc(day)}</span></div>` : '';
    lastDay = day;
    return sep + bubbleOf(c);
  }).join('') || '<div class="hint">ยังไม่มีข้อความ</div>';
  function bubbleOf(c) {
    if (lineT && c.by === 'ubot-line' && c.vis === 'internal') return `<div class="sysnote">${ic('info', 12, 2)}<span data-notr>${esc(c.text)}</span><small>${hm(c.at)}</small></div>`;
    const fromCust = lineT && c.by === 'ubot-line', team = c.by === 'uline-team', ai = c.by === 'ubot-ai';
    const right = lineT ? !fromCust : c.by === u.id;
    const who = ai ? 'เอไอ · LINE' : fromCust ? `${tk.line.name || 'ลูกค้า'} · LINE` : team ? (c.author ? `${c.author} · LINE` : 'ทีมงาน · ตอบใน LINE') : nameOf(c.by);   // ทีมตอบใน LINE OA: ชื่อตามที่เห็นใน LINE
    return `<div class="bubble ${right ? 'me' : ''}${c.sending ? ' sending' : ''} ${fromCust ? 'cust' : ''} ${c.vis === 'internal' ? 'internal' : ''}">
      <div class="meta">${c.vis === 'internal' ? ic('lock', 12, 2.2) : ''}<span data-notr>${esc(who)}</span> · ${hm(c.at)}</div>${gallery(c.photos)}${c.text && !(c.photos?.length && /^\[ส่งรูปภาพ\]$/.test(c.text)) ? `<div class="btxt" data-notr>${esc(c.text)}</div>` : ''}${c.held ? `<button type="button" class="unsend" onclick="cancelSend('${c.id}')">ยกเลิก · กำลังจะส่ง</button>` : ''}${c.vis === 'internal' && c.by === u.id && /^\d+$/.test(String(c.id)) ? `<button type="button" class="unsend" onclick="delOwnNote('${tk.id}','${c.id}')">ลบข้อความนี้</button>` : ''}</div>`;   // รูปจาก LINE ขึ้นแล้ว ไม่ต้องมีคำว่า [ส่งรูปภาพ]
  }
  const convo =`<div class="card"><div class="thread">${msgs}</div>${composerHtml(tk)}</div>`;
  const timeline = `<div class="timeline">${tk.history.slice().reverse().map(h => `<div><b>${h.from ? STATUS_LABEL[h.from] + ' → ' : ''}${STATUS_LABEL[h.to]}</b> <span>โดย ${esc(nameOf(h.by))}</span><br><span class="mono">${fmt(h.at)}</span>${h.reason ? `<div class="reason">${esc(h.reason)}</div>` : ''}</div>`).join('')}</div>`;
  const history = `<div class="card">${tk.line && isStaff(u) ? lineHistory(tk) : timeline}</div>`;
  // ส่วนต่าง ๆ ของงานเป็นแท็บ ไม่เลื่อนหาลงไปยาว ๆ
  const tabsHtml = panes => { const list = panes.filter(Boolean), cur = list.find(p => p.k === tkTab) || list[0];
    return `<div class="tbar tk-tabs">${textTabs(list.map(p => [p.k, p.l, p.n]), cur.k, 'setTkTab')}</div>${cur.body}`; };

  if (cust) {
    const cs = custStatus(tk);
    const status = `<div class="card status-card st-${tk.status}">
      <div class="st-row"><div class="st-ic">${ic(cs.icon, 22, 1.9)}</div><div class="st-t"><b>${esc(cs.t)}</b><small>${esc(cs.d)}</small></div>
      </div>
      <div class="st-meta"><span class="spill">${ic('clock', 14, 2)}${STATUS_LABEL[tk.status]}</span>${tk.assignee ? `<small class="st-who" title="ช่างผู้ดูแลงาน">${esc(nameOf(tk.assignee))}</small>` : ''}</div>
    </div>`;
    const details = (`<div class="card"><h3 class="tk-title">${esc(tk.subject)}</h3>
      <dl class="facts"><dt>สถานที่</dt><dd>${esc(siteLabel(tk))}</dd><dt>แจ้งเมื่อ</dt><dd>${fmt(openedAt(tk))}</dd></dl>
      ${gallery(tk.photos, true)}</div>`);
    return [tk.id, status + reportCard(tk) + ratingCard(tk) + tabsHtml([{ k: 'chat', l: 'แชท', n: seen.length, body: convo }, { k: 'info', l: 'รายละเอียด', n: tk.photos?.length || null, body: details }])];
  }

  const summary = `<div class="card">
    <div class="badges">${typeTag(tk)}<span class="pill p-${tk.status}">${STATUS_LABEL[tk.status]}</span>${['urgent', 'high'].includes(tk.priority) ? `<span class="prio prio-${tk.priority}">${PRIORITY_LABEL[tk.priority]}</span>` : ''}<span class="sp"></span><span class="hint">${cat.label}</span></div>
    <h3 class="tk-title">${esc(tk.subject)}</h3>
    <dl class="facts">
      ${isTj(tk) && tk.branch ? `<dt>สาขา</dt><dd>${esc(branches.find(b => b.id === tk.branch)?.name || '-')}</dd>` : ''}${isTj(tk) && !tk.customer ? '' : `<dt>ลูกค้า</dt><dd>${canSeeCompany(u, tk.customer) ? `<a class="lnk" onclick="openPartner('${tk.customer}')">${esc(custName(tk.customer))}</a>` : esc(custName(tk.customer))}</dd>`}
      <dt>ผู้รับผิดชอบ</dt><dd>${techsOf(tk).length > 1 ? techsOf(tk).map(x => esc(nameOf(x))).join(', ') : tk.assignee ? (isManager(u) && users[tk.assignee]?.role === 'technician' ? `<a class="lnk" onclick="openTech('${tk.assignee}')">${esc(nameOf(tk.assignee))}</a>` : esc(nameOf(tk.assignee))) : '<span class="prio-urgent">ยังไม่มอบหมาย</span>'}</dd>
      ${isStaff(u) && !(tk.line && tk.mode === 'remote') ? `<dt>เบี้ยเลี้ยง</dt><dd>${tk.mode === 'remote' ? 'รีโมท — ไม่มีเบี้ยเลี้ยง On-site' : jobFee(tk) ? `<b>${num(jobFee(tk))} บาท</b>${techsOf(tk).length > 1 ? ' ต่อช่าง 1 คน' : ''}` : isMAJob(tk) ? '<span class="hint">ยังไม่ได้ตั้งค่า On-site ของบริษัทนี้</span>' : '<span class="hint">ไม่มี</span>'}${isManager(u) && !isMAJob(tk) && tk.status !== 'closed' ? ` <a class="lnk" onclick="openFeeEdit('${tk.id}')">${jobFee(tk) ? 'แก้' : 'ระบุ'}</a>` : ''}</dd>` : ''}
      ${tk.jobKind === 'special' ? `<dt>วันที่ทำงาน</dt><dd>${thDate(specialDay(tk))}</dd>` : ''}${tk.jobKind === 'special' || (tk.line && !tk.plan) ? '' : `<dt>วันและเวลา</dt><dd>${tk.plan ? `${thDate(tk.plan.date)} · ${tk.plan.from}–${tk.plan.to}${lang === 'en' ? '' : ' น.'}` : '<span class="prio-urgent">ยังไม่กำหนด</span>'}</dd>`}
    </dl>
    ${isTj(tk) ? resolutionBox(tk, u) : ''}
    ${acts.length ? `<div class="row sq">${acts.map(a => `<button class="btn sqb ${a.primary ? 'primary' : ''} ${a.danger ? 'ghost-red' : ''}" onclick="${a.fn}" title="${esc(a.label)}" aria-label="${esc(a.label)}">${ic(a.icon, 22, 1.8)}<span>${esc(a.short || a.label)}</span></button>`).join('')}</div>`
      : `<div class="locked" style="margin-top:12px">${ic('info', 18)}<div>${whyNoAction(u, tk)}</div></div>`}
  </div>`;
  const where = (`<div class="card">${siteBox(tk, true)}
    <dl class="facts" style="margin-top:12px"><dt>แจ้งเมื่อ</dt><dd>${fmt(openedAt(tk))} โดย ${esc(nameOf(tk.history[0].by))}</dd><dt>ประเภท</dt><dd>${cat.label}</dd><dt>ความสำคัญ</dt><dd>${PRIORITY_LABEL[tk.priority]}</dd></dl>
    ${gallery(tk.photos, true)}</div>`);
  const worklog = canSeeWorklog(u) ? (`<div class="card">
    ${tk.worklogs.map(w => `<div class="cmt"><div class="meta">${esc(nameOf(w.by))} · ${fmt(w.at)}</div>${gallery(w.photos)}${esc(w.text)}</div>`).join('') || '<div class="hint">ยังไม่มีบันทึกการทำงาน</div>'}
    ${canAddWorklog(u, tk) ? `<div class="cbox" style="margin-top:10px"><textarea id="newWl" rows="2" placeholder="ทำอะไรไป ใช้เวลาเท่าไร… (แนบรูปหลักฐานได้)" aria-label="บันทึกการทำงาน"></textarea><button class="btn primary send" onclick="addWorklog('${tk.id}')" aria-label="บันทึก">${ic('plus', 18, 2.4)}</button></div>
    <div class="tools">${photoBtn('wl', 'แนบรูปหลักฐาน')}</div>${thumbsBox('wl')}` : ''}</div>`) : '';
  const mission = m && canSeeMissions(u) ? `<button class="mcard" onclick="closeSheet();goTab('mission')"><i>${ic('pin', 22)}</i><div><b>ภารกิจภาคสนาม ${m.id}</b><small>${MISSION_LABEL[m.status]} — แตะเพื่อดูแผนที่</small></div>${ic('right', 18, 2)}</button>` : '';
  /* ช่างบนมือถือ: ปุ่มขั้นตอนถัดไป (ลงพื้นที่ / ทำเสร็จ / ให้ลูกค้าเซ็น) ค้างติดล่างจอ แตะง่ายด้วยนิ้วโป้ง ไม่ต้องเลื่อนกลับขึ้นไปหา */
  const qb = u.role === 'technician' ? quickFor(u, tk) : null, stick = qb ? `<div class="stick-act"><button class="btn primary block" onclick="${qb.fn}">${ic(qb.icon, 20, 2)}${esc(qb.label)}</button></div>` : '';
  /* งาน LINE (ทีมงาน): หัวงาน → แชทกับลูกค้า (เด่น อยู่บนสุดรองจากหัวงาน + ปุ่มตอบด่วน) → การแก้ไขปัญหา/ปุ่มจัดการ → แท็บรายละเอียด */
  if (tk.line && isStaff(u)) {
    const ls = lineSummary(tk, u, acts);
    const chat = `<div class="card lk-chat">${ls.whoRow}${ls.ai ? `<div class="lk-ai-float">${ls.ai}</div>` : ''}<div class="thread">${msgs}</div>${lineQuickBar(tk, u)}${composerHtml(tk)}</div>`;
    return [tk.id, `<div class="lk-grid"><div class="lk-a">${ls.head}</div><div class="lk-c">${chat}</div><div class="lk-r">` + ls.foot + reportCard(tk) + ratingCard(tk) + mission + tabsHtml([{ k: 'info', l: 'รายละเอียด', n: null, body: where }, canSeeWorklog(u) && { k: 'wl', l: 'Work log', n: tk.worklogs.length, body: worklog }, { k: 'hist', l: 'ประวัติ', n: tk.history.length, body: history }]) + '</div></div>' + stick];
  }
  return [tk.id, summary + lineCard(tk) + reportCard(tk) + ratingCard(tk) + mission + tabsHtml([{ k: 'chat', l: 'แชท', n: seen.length, body: convo }, { k: 'info', l: 'รายละเอียด', n: null, body: where }, canSeeWorklog(u) && { k: 'wl', l: 'Work log', n: tk.worklogs.length, body: worklog }, { k: 'hist', l: 'ประวัติ', n: tk.history.length, body: history }]) + stick];
}
function setTkTab(k) { tkTab = k; renderSheet(); }
function setCmtVis(v) { cmtVis = v; renderSheet(); $('newCmt')?.focus(); }

