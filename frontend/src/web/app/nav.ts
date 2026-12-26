/* ---------- เมนู (มือถือ = แถบล่าง, คอมพิวเตอร์ = แถบซ้าย) — สูงสุด 5 ช่อง ---------- */
function tabsFor(u) {
  if (u.role !== 'customer' && !lineOk) return tabsForAll(u).filter(t => t.id !== 'line');   // งานจาก LINE: เฉพาะบัญชีที่กำหนด
  return tabsForAll(u);
}
function tabsForAll(u) {
  if (u.role === 'customer') return [{ id: 'home', label: 'หน้าหลัก', icon: 'home' }, { id: 'tickets', label: 'งานของฉัน', icon: 'list' }];
  const projectsTab = { id: 'projects', label: u.role === 'customer' ? 'โปรเจกต์' : 'งานอื่นๆ', icon: 'flagline' };
  if (u.role === 'technician') return [{ id: 'home', label: 'หน้าหลัก', icon: 'home' }, { id: 'tickets', label: 'งานออนไซต์', icon: 'list' }, { id: 'line', label: 'ทิกเก็ต', icon: 'ticket' }, { id: 'mission', label: 'ภารกิจ', icon: 'pin' }, projectsTab];
  return [{ id: 'home', label: 'หน้าหลัก', icon: 'home' }, { id: 'tickets', label: 'งานออนไซต์', icon: 'list' }, { id: 'line', label: 'ทิกเก็ต', icon: 'ticket' }, projectsTab, { id: 'team', label: 'ทีมช่าง', icon: 'team' }];
}
/* หน้าที่เข้าถึงได้แต่ไม่อยู่ในเมนูหลัก (เปิดจากทางลัดหน้าหลัก / หน้า "ฉัน") */
function screensFor(u) {
  const s = new Set(tabsFor(u).map(t => t.id)); s.add('me'); s.add('settings');   // หน้า "ฉัน" เปิดจากรูปโปรไฟล์มุมซ้ายบน
  if (canSeeMissions(u)) s.add('mission');
  if (canManageUsers(u)) s.add('users');
  if (canSeePartners(u)) s.add('partners');
  if (canSeeSummaryReport(u)) s.add('reports');
  if (u.role === 'customer') s.add('projects');
  if (u.role === 'technician') { s.add('history'); if (lineOk) s.add('line'); }
  return s;
}
function tabBadge(u, id) {
  const vis = visibleTickets(u);
  if (id === 'home' && u.role === 'customer') return vis.filter(x => canSignOff(u, x)).length + pendingJoins(u).length;
  if (id === 'line') return isManager(u) ? lineBadge() : u.role === 'technician' ? tickets.filter(lineUnclaimed).length : 0;   // ช่าง: งาน LINE ที่ยังไม่มีคนรับ
  if (id === 'projects') return isStaff(u) ? projects.filter(p => canSeeProject(u, p) && pct(p) < 100).length : 0;   // ทุกโปรเจกต์ที่ยังไม่เสร็จ (การ์ดมีจุดแดงเฉพาะที่ถึงกำหนด)
  if (id !== 'tickets') return 0;
  if (isManager(u)) return vis.filter(x => x.status === 'new').length;
  if (u.role === 'technician') return vis.filter(x => x.status === 'assigned').length;
  return 0;
}
function renderTabbar() {
  const list = tabsFor(currentUser);
  if (!screensFor(currentUser).has(tab)) tab = 'home';
  const item = x => { const b = tabBadge(currentUser, x.id);
    return `<button class="tab ${x.id === tab ? 'on' : ''}" onclick="goTab('${x.id}')" aria-label="${x.label}" title="${x.label}" ${x.id === tab ? 'aria-current="page"' : ''}>
      <i>${ic(x.icon, 24, 1.7)}${b ? `<span class="bdg" aria-label="${b} รายการ">${b}</span>` : ''}</i><span>${x.label}</span></button>`; };
  $('tabbar').innerHTML = `<button class="rail-hb" onclick="toggleNav()" aria-label="เมนู" title="เมนู">${hbIcon}</button>`
    + list.map(item).join('')
    + `<button class="tab rail-only ${tab === 'me' || tab === 'settings' ? 'on' : ''}" onclick="goTab('me')"><i>${ic('user', 24, 1.8)}</i><span>คุณ</span></button>`;
  renderNav();
}
/* เมนูสามขีด (แบบ YouTube): หน้าหลักทั้งหมด · ทางลัดผู้ดูแล · คุณ · ตั้งค่า */
const hbIcon = '<span class="hbi" aria-hidden="true"><i></i><i></i><i></i></span>';
let navOpen = false;
function toggleNav(v?: boolean) { navOpen = v === undefined ? !navOpen : v; renderNav(); }
function renderNav() {
  let el = document.getElementById('navDrawer');
  if (!el) { el = document.createElement('div'); el.id = 'navDrawer'; document.body.appendChild(el); }
  const u = currentUser; if (!u || joinCid) { el.innerHTML = ''; return; }
  const list = tabsFor(u), sc = isManager(u) ? shortcutItems(u) : [];
  const oldIc = (n: string) => ({ 'f:work': 'list', 'f:flag': 'folder' } as Record<string, string>)[n] || n.replace(/^f:/, '');   // เมนูสามขีดใช้ไอคอนเส้นแบบเดิม
  const row = (icon, label, fn, on = false, sub = '', badge: any = '') => `<button class="nv-i${on ? ' on' : ''}" onclick="toggleNav(false);${fn}">${ic(oldIc(icon), 22, 1.8)}<span class="nv-l">${label}</span>${sub ? `<span class="nv-s">${sub}</span>` : ''}${badge ? `<b class="nv-b">${badge}</b>` : ''}</button>`;
  const html = `<div class="nv-bg" onclick="toggleNav(false)"></div><aside class="nv-p" role="dialog" aria-label="เมนู">
    <div class="nv-h"><button class="rail-hb" onclick="toggleNav(false)" aria-label="ปิดเมนู">${hbIcon}</button><button class="logo-btn" onclick="toggleNav(false);goHome()" aria-label="กลับหน้าหลัก">${wordmark()}</button></div>
    <div class="nv-sc">
    ${list.map(x => row(x.icon, x.label, `goTab('${x.id}')`, x.id === tab, '', tabBadge(u, x.id))).join('')}
    ${sc.length ? `<div class="nv-sep"></div><div class="nv-t">ทางลัด</div>${sc.map(t => row(t.icon, t.label, t.fn.replace(/"/g, "'"), false, t.sub || '', t.badge)).join('')}` : ''}
    ${isStaff(u) ? `<div class="nv-sep"></div>${row('building', 'จัดการสาขา', 'openBranches()', false, branches.length ? `${branches.length} สาขา` : '')}` : ''}
    <div class="nv-sep"></div>
    ${row('f:user', 'คุณ', "goTab('me')", tab === 'me')}
    ${row('f:gear', 'ตั้งค่า', "goTab('settings')", tab === 'settings')}
    </div><div class="nv-f">${footLogo}</div></aside>`;
  /* วาดใหม่เฉพาะตอนเนื้อหาเปลี่ยนจริง — ระบบรีเฟรชหน้าเป็นระยะ ถ้าสร้างเมนูใหม่ทุกครั้งจะกดไม่ติดและเลื่อนเข้าซ้ำ */
  if (el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; }
  el.className = navOpen ? 'nv open' : 'nv';
  el.setAttribute('aria-hidden', String(!navOpen)); el.toggleAttribute('inert', !navOpen);   // ปิดอยู่ = กด Tab ไม่เข้าไปในเมนู
}
function renderFab() {
  const u = currentUser, show = canCreateTicket(u) && ['home', 'tickets'].includes(tab);
  const label = u.role === 'customer' ? 'แจ้งปัญหา' : 'สร้างงาน';
  $('fab').hidden = !show;
  $('fab').setAttribute('aria-label', label);
  $('fab').innerHTML = `${ic('plus', 26, 2.2)}<span>${label}</span>`;
}
/* ประวัติหน้าในแอป — ปุ่มย้อนกลับพากลับหน้าก่อนหน้าจริง ๆ ไม่ใช่หน้าหลักเสมอ */
let tabStack = [];
function goTab(id, back?) {
  if (id === tab) return;
  if (back) tabStack.pop(); else { tabStack.push(tab); if (tabStack.length > 20) tabStack.shift(); }
  if (id === 'me') payReset();
  tab = id; filter = 'all'; lineFilter = 'new'; maStat = 'all'; maView = 'co'; homeTab = null; query = ''; showSearch = false; closeSheet(); renderAll(); $('screen').scrollTo(0, 0); syncTab();
}
function goBack() { goTab(tabStack.at(-1) ?? 'home', true); }
/* โลโก้: หน้าหลักของผู้ใช้ที่เข้าแล้ว หรือกลับหน้าเข้าสู่ระบบถ้ายังไม่เข้า */
function goHome() { if (currentUser) goTab('home'); else leaveJoin(); }

/* ---------- การกระทำที่ทำได้กับงาน ---------- */
function actionLabel(tk, to) {
  if (to === 'in_progress') return { assigned: 'เริ่มงาน', pending: 'กลับมาทำต่อ', resolved: 'ส่งกลับไปแก้ไข', closed: 'เปิดงานอีกครั้ง' }[tk.status];
  return { pending: 'พักงาน', resolved: 'ทำเสร็จ — ออกใบรายงาน', closed: 'ปิดงาน (ไม่มีลายเซ็น)' }[to] || STATUS_LABEL[to];
}
function actionsFor(u, tk) {
  const acts = [];
  if (isManager(u) && tk.status !== 'closed') acts.push({ label: 'แก้ไขงาน (ทุกช่อง)', short: 'แก้ไข', fn: `openTicketEdit('${tk.id}')`, primary: false, icon: 'pen', manage: true });
  if (u.role === 'customer' && isOpen(tk)) acts.push({ label: 'ขอเลื่อนนัด', short: 'เลื่อนนัด', fn: `openReschedule('${tk.id}')`, primary: false, icon: 'clock' });
  if (isManager(u) && tk.status !== 'closed') acts.push({ label: tk.plan ? 'แก้ไขวันและเวลา' : 'วางแผนวันและเวลา', short: 'วางแผน', fn: `openPlan('${tk.id}')`, primary: false, icon: 'clock', manage: true });
  if (canAssign(u, tk)) acts.push({ label: tk.assignee ? 'ย้ายผู้รับผิดชอบ' : 'มอบหมายช่าง', short: 'มอบหมาย', fn: `openAssign('${tk.id}')`, primary: !tk.assignee, icon: 'user', manage: true });
  if (isStaff(u) && tk.status !== 'closed' && !isTj(tk) && (isManager(u) || tk.assignee === u.id)) {   // งานช่าง: ไม่มีรีโมท
    const to = tk.mode === 'remote' ? 'ลงพื้นที่' : 'รีโมท';
    acts.push({ label: `เปลี่ยนเป็น${to}`, short: `เปลี่ยนเป็น${to}`, fn: `setMode('${tk.id}', '${tk.mode === 'remote' ? 'onsite' : 'remote'}')`, primary: false, icon: tk.mode === 'remote' ? 'car' : 'globe', manage: isManager(u) });
  }
  if (canSignOff(u, tk) && u.role === 'technician') acts.push({ label: 'ให้ลูกค้าเซ็นรับงานบนเครื่องนี้', short: 'ให้ลูกค้าเซ็น', fn: `openSignOff('${tk.id}')`, primary: true, icon: 'pen' });
  if (isManager(u) && tk.assignee) acts.push({ label: 'ส่งเมลแจ้งเตือนอีกครั้ง', short: 'ส่งเมล', fn: `askInviteKind('${tk.id}')`, primary: false, icon: 'send' });
  ([...(STATUS_FLOW[tk.status] || []), ...(lineQuickClose(tk) ? ['resolved'] : [])]).filter(to => canTransition(u, tk, to)).forEach(to => {
    const forward = to === 'resolved' || (to === 'in_progress' && ['assigned', 'pending'].includes(tk.status));
    const icon = to === 'pending' ? 'pause' : to === 'resolved' ? 'doc' : forward ? 'check' : 'undo';
    const lineDone = to === 'resolved' && !!tk.line;   // งาน LINE: ทำเสร็จ = ปิดงานเลย ไม่ออกใบรายงาน
    acts.push({ label: lineDone ? 'ทำเสร็จ' : actionLabel(tk, to), short: to === 'resolved' ? 'ทำเสร็จ' : actionLabel(tk, to), fn: `requestTransition('${tk.id}','${to}')`, primary: forward, icon: lineDone ? 'check' : icon });
  });
  // แผนที่ไปหน้างาน: งานที่ยังไม่เสร็จ ลงพื้นที่ และสถานที่มีที่อยู่/ลิงก์แผนที่ (ไม่ต้องไปเปิดดูในหน้าบริษัท)
  if (isStaff(u) && isOpen(tk) && tk.mode !== 'remote' && tkMapUrl(tk)) acts.push({ label: 'เปิดแผนที่ไปหน้างาน', short: 'แผนที่', fn: `openTkMap('${tk.id}')`, primary: false, icon: 'pin' });
  if (u.role === 'technician' && techsOf(tk).includes(u.id)) acts.push({ label: 'แนบสลิปค่าเดินทาง/ค่าน้ำมัน', short: 'แนบสลิป', fn: `openClaimForm('${tk.id}')`, primary: false, icon: 'camera' });
  if (isStaff(u) && tk.status !== 'closed' && !isTj(tk) && (isManager(u) || techsOf(tk).includes(u.id) || tk.assignee === u.id)) acts.push({ label: 'เพิ่มอุปกรณ์ของลูกค้า', short: 'เพิ่มอุปกรณ์', fn: `openAssetFromTicket('${tk.id}')`, primary: false, icon: 'devices' });
  if (isManager(u)) acts.push({ label: 'ลบงาน', short: 'ลบ', fn: `openTicketDelete('${tk.id}')`, primary: false, icon: 'trash', danger: true });   // ปุ่มลบแสดงตรงๆ ไม่ซ่อนในเมนู (ย้ายเข้าถังขยะ กู้คืนได้ 30 วัน)
  return acts;
}
const tkMapUrl = tk => { const st = siteOf(tk) || customers[tk.customer]?.sites?.[0]; return st ? siteMap(st) : ''; };
function openTkMap(id: string) { const tk = tickets.find(x => x.id === id), u = tk && tkMapUrl(tk); if (u) window.open(u, '_blank', 'noopener'); }
function quickFor(u, tk) {
  if (u.role === 'customer') return canSignOff(u, tk) ? { label: 'ตรวจสอบและเซ็นรับงาน', fn: `openSignOff('${tk.id}')`, icon: 'pen' } : null;
  const p = actionsFor(u, tk).find(a => a.primary);
  if (p) return { ...p, label: p.short };
  if (isManager(u) && tk.status === 'resolved' && canSeeReport(u, tk)) return { label: 'ใบรายงาน', fn: `openReport('${tk.id}')`, icon: 'doc' };
  return null;
}
function whyNoAction(u, tk) {
  if (u.role === 'technician' && tk.assignee !== u.id) return 'เปลี่ยนสถานะได้เฉพาะช่างที่รับผิดชอบงานนี้';
  if (tk.status === 'resolved') return 'รอลูกค้าเซ็นรับงาน — เมื่อเซ็นแล้วงานจะปิดอัตโนมัติ';
  if (tk.status === 'closed') return 'งานนี้ปิดแล้ว — หัวหน้าทีมเปิดงานอีกครั้งได้';
  if (tk.status === 'new') return 'รอหัวหน้าทีมมอบหมายช่าง';
  return 'ไม่มีขั้นตอนถัดไปสำหรับบทบาทนี้';
}
function signState(tk) {
  if (!tk.report) return null;
  if (tk.report.signoff) return 'signed';
  return tk.status === 'closed' ? 'nosign' : 'waiting';
}
const DOC_SIGN = { signed: 'ผู้รับบริการลงนามรับงานแล้ว', waiting: 'อยู่ระหว่างรอผู้รับบริการลงนามรับงาน', nosign: 'ปิดงานโดยไม่มีลายมือชื่อผู้รับบริการ' };   // ถ้อยคำทางการสำหรับเอกสารใบรายงาน (หน้าจอใช้ SIGN_LABEL แบบสั้น)
const SIGN_LABEL = { signed: 'ลูกค้าเซ็นรับแล้ว', waiting: 'รอลูกค้าเซ็นรับ', nosign: 'ปิดโดยไม่มีลายเซ็น' };
const signBadge = tk => { const s = signState(tk); return s ? `<span class="sbadge s-${s}">${SIGN_LABEL[s]}</span>` : ''; };
const starsHtml = (n, size = 14) => `<span class="stars-sm" aria-label="${n} จาก 5 ดาว">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${ic('star', size, 1.8)}</i>`).join('')}</span>`;
const avgRating = rows => { const r = rows.filter(x => x.rating); return r.length ? r.reduce((s, x) => s + x.rating.score, 0) / r.length : null; };

/* ---------- สถานะแบบภาษาคน สำหรับลูกค้า ---------- */
const missionOf = tk => tk.missionId ? missions[tk.missionId] : null;
function custStatus(tk) {
  const tech = ''; // ชื่อช่างแสดงที่มุมขวาบนของการ์ดสถานะแทน
  const m = missionOf(tk), ms = m && canSeeMissionStatus(currentUser, tk) ? m.status : null;
  if (tk.status === 'new') return { icon: 'inbox', t: 'ได้รับเรื่องแล้ว', d: 'ทีมงานกำลังจัดช่างที่เหมาะสมให้คุณ' };
  if (tk.status === 'resolved') return { icon: 'pen', t: 'งานเสร็จแล้ว — รอคุณเซ็นรับ', d: 'ตรวจสอบผลงานแล้วเซ็นรับได้เลย' };
  if (tk.status === 'closed') return { icon: 'check', t: 'เสร็จเรียบร้อย', d: 'ขอบคุณที่ใช้บริการ' };
  if (tk.status === 'pending') return { icon: 'pause', t: 'พักงานชั่วคราว', d: tk.history.filter(h => h.to === 'pending').at(-1)?.reason || 'ทีมงานจะแจ้งความคืบหน้า' };
  if (ms === 'en_route') return { icon: 'car', t: `${tech}กำลังเดินทางไปหาคุณ`, d: etaText(eta(m)) || 'ช่างจะถึงในไม่ช้า' };
  if (ms === 'arrived' || ms === 'working') return { icon: 'tool', t: `${tech}อยู่ที่หน้างานแล้ว`, d: 'กำลังตรวจสอบและแก้ไข' };
  if (tk.status === 'assigned') return { icon: 'user', t: `${tech}รับงานแล้ว`, d: 'จะเริ่มดำเนินการเร็ว ๆ นี้' };
  return { icon: 'tool', t: `${tech}กำลังแก้ไข`, d: 'เราจะแจ้งทันทีเมื่อเสร็จ' };
}

/* ---------- ส่วนประกอบหน้า ---------- */
const xbtn = () => `<button class="xbtn" onclick="closeModal()" aria-label="ปิด">${ic('x', 18, 2.2)}</button>`;
const ibtn = (icon, label, fn, pressed?) => `<button class="ibtn ${pressed ? 'on' : ''}" onclick="${fn}" title="${label}" aria-label="${label}" ${pressed != null ? `aria-pressed="${!!pressed}"` : ''}>${ic(icon, 22, 1.7)}</button>`;
const wordmark = () => '<span class="wm">Guru<b>IT</b></span>';
const footLogo = '<img class="foot-logo" src="img/logo.png" alt="Guru IT Solution Co., Ltd." width="80" height="24">';
/* แบนเนอร์ชวนเปิดแจ้งเตือน: ปิดได้ จำไว้ 30 วันในเครื่องนี้ (ตั้งค่าได้ที่หน้า ฉัน > ตั้งค่า เสมอ) */
const PB_KEY = 'pushban-hide';
const pushBanHidden = () => Date.now() - (+store.get(PB_KEY, 0) || 0) < 30 * 864e5;
const pushBanner = (fn: string, text: string) => `<div class="banwrap"><button class="mailban pushban" onclick="${fn}">${ic('bell', 16, 2)}${text}</button><button class="ban-x" onclick="dismissPushBan()" aria-label="ซ่อนข้อความนี้ 30 วัน" title="ซ่อน 30 วัน">${ic('x', 16, 2.2)}</button></div>`;
function dismissPushBan() { store.set(PB_KEY, Date.now()); toast('ซ่อนแล้ว — เปิดแจ้งเตือนได้ที่ ฉัน > ตั้งค่า'); renderAll(); }
/* ทางลัดของผู้ดูแล/หัวหน้าทีม (แสดงในเมนูสามขีด) */
const htiles = items => items.filter(Boolean);
function shortcutItems(u) {
  if (u.role === 'admin') { ensureOts(); return htiles([
      { icon: 'f:team', label: 'ผู้ใช้และสิทธิ์', sub: `${Object.values<any>(users).filter(x => !x.removed).length} คน`, fn: "goTab('users')" },
      { icon: 'f:building', label: 'ลูกค้า', sub: `${allSites().length} สถานที่`, fn: "goTab('partners')" },
      { icon: 'f:devices', label: 'อุปกรณ์ลูกค้า', sub: `${assets.length} เครื่อง`, fn: 'openDevices()' },
      { icon: 'f:clock', label: 'อนุมัติ OT', sub: otPendingTotal() ? `รออนุมัติ ${otPendingTotal()}` : 'ไม่มีรอ', badge: otPendingTotal() || '', fn: "rpt.view='ot';goTab('reports')" },
      { icon: 'f:chart', label: 'แดชบอร์ด', fn: "rpt.view='summary';rpt.tech='all';goTab('reports')" }]); }
  if (u.role === 'team_leader') { const done7 = reportRows({ partner: 'all', period: '7' }); return htiles([
      { icon: 'f:pin', label: 'ติดตามช่าง', fn: "goTab('mission')" },
      { icon: 'f:building', label: 'ลูกค้า', sub: `${allSites().length} สถานที่`, fn: "goTab('partners')" },
      { icon: 'f:devices', label: 'อุปกรณ์ลูกค้า', sub: `${assets.length} เครื่อง`, fn: 'openDevices()' },
      { icon: 'f:chart', label: 'แดชบอร์ด', sub: `${done7.length} งาน · 7 วัน`, fn: "rpt.view='summary';goTab('reports')" }]); }
  return '';
}
function pageHead(title, sub = '', actions = '', opt: any = {}) {
  /* ย้อนกลับได้ทุกหน้าที่เปิดต่อจากหน้าอื่น (opt.back = false เพื่อซ่อน) */
  const back = opt.back !== false && tabStack.length > 0 && !tabsFor(currentUser).some(t => t.id === tab) && !['me', 'settings'].includes(tab);   // หน้าในเมนูล่างไม่ต้องมีปุ่มย้อนกลับ
  const unread = myNotifs().filter(n => !n.read).length;
  const hdt = '', inl = false;   // หน้าเมนูหลัก: ทางลัดอยู่ในแถบหัว · หน้าที่มีชื่อ/ปุ่มย้อน: แถวใต้หัว
  const pm = pendingMail(currentUser).length, banner = (pm ? `<button class="mailban" onclick="mailGate(true)">${ic('alert', 16, 2)}ค้างส่งอีเมลยืนยัน ${pm} งาน — กดเพื่อส่ง</button>` : '')
    + (pushDenied && !pushBanHidden() ? pushBanner('openPushSettings()', 'เบราว์เซอร์บล็อกแจ้งเตือนของเว็บนี้ไว้ — กดดูวิธีเปิด') : '')
    + (pushOff && !pushBanHidden() ? pushBanner('pushBanTap()', isIOS() && !isStandalone() ? 'iPhone: เพิ่มเว็บลงหน้าจอโฮมเพื่อรับแจ้งเตือน — กดดูวิธี' : 'ยังไม่ได้เปิดแจ้งเตือนเข้าเครื่องนี้ — กดเพื่อเปิด จะได้ไม่พลาดงาน/ข้อความ') : '');
  return `<header class="phead${back || opt.logo ? '' : ' notitle'}${inl ? ' has-tiles' : ''}">
    ${back ? `<button class="ibtn back" onclick="goBack()" aria-label="กลับไปหน้าก่อนหน้า" title="กลับไปหน้าก่อนหน้า">${ic('back', 22, 2)}</button>` : ''}
    ${back ? '' : `<button class="ibtn hb-m" onclick="toggleNav()" aria-label="เมนู" title="เมนู">${hbIcon}</button>`}
    ${back ? '' : `<button class="me-av${tab === 'me' ? ' on' : ''}" onclick="goTab('me')" aria-label="ฉัน · ${esc(currentUser.name)}" title="ฉัน">${avatarHtml(currentUser, 38)}</button>`}
    <div class="ph-t">${opt.logo ? '<button class="logo-btn" onclick="goHome()" aria-label="กลับหน้าหลัก">' + wordmark() + '</button>' : ''}<h1>${title}</h1>${sub ? `<small>${esc(sub)}</small>` : ''}${inl ? hdt : ''}</div>${opt.mid ? `<div class="ph-mid">${opt.mid}</div>` : ''}
    <div class="ph-a">${actions}${tab === 'home' && canSeeSummaryReport(currentUser) ? `<button class="btn sm hd-print" onclick="openCoMonthly()">${ic('print', 16, 2)}พิมพ์รายงาน</button>` : ''}${isManager(currentUser) && ['home', 'tickets', 'projects', 'reports', 'line', 'mission'].includes(tab) ? `<button class="btn primary sm hd-create" onclick="openCreate()">${ic('plus', 16, 2.2)}สร้างงาน</button>` : ''}${isStaff(currentUser) ? `<button class="ibtn cal-btn${tickets.some(dueToday) ? ' has-dot' : ''}" onclick="openCalendar()" title="ปฏิทินงาน (เลื่อนดูรายวัน)" aria-label="ปฏิทินงาน${tickets.some(dueToday) ? ' · มีงานถึงวันทำที่ยังไม่เริ่ม' : ''}">${ic('calendar', 22, 1.9)}</button>` : ''}${isStaff(currentUser) ? `<button class="ibtn bell" onclick="openDm()" title="แชทส่วนตัว" aria-label="แชทส่วนตัว${dmUnread ? ` ยังไม่อ่าน ${dmUnread}` : ''}">${ic('chat', 24, 1.9)}${dmUnread ? `<b class="tbdg">${dmUnread}</b>` : ''}</button>` : ''}<button class="ibtn bell" onclick="openNotifs()" title="การแจ้งเตือน" aria-label="การแจ้งเตือน${unread ? ` ยังไม่อ่าน ${unread}` : ''}">${ic('bell', 24, 1.9)}${unread ? `<b class="tbdg">${unread}</b>` : ''}</button></div></header>${hdt && !inl ? `<div class="hd-tiles">${hdt}</div>` : ''}${banner ? `<div class="banrow">${banner}</div>` : ''}`;
}
const tiles = (items, cls = '') => `<div class="tiles ${cls}" style="--n:${items.filter(Boolean).length}">${items.filter(Boolean).map(t => `<button class="tile" onclick="${t.fn}"><i>${ic(t.icon, 26, 1.7)}${t.badge ? `<b class="tbdg">${t.badge}</b>` : ''}</i><span>${t.label}</span>${t.sub ? `<small>${t.sub}</small>` : ''}</button>`).join('')}</div>`;
/* เปลี่ยนแท็บ/หมวดภายในหน้า: เนื้อหาเฟดเข้านุ่ม ๆ ครั้งถัดไปที่วาดหน้า (ไม่ใช่ทุกครั้งที่ระบบรีเฟรชข้อมูลเอง) */
let swapAnim = false;
const animSwap = () => { swapAnim = true; };
function textTabs(items, cur, setter) {
  /* ปุ่มเม็ดยา: ตัวเลขอยู่ในวงกลม · เลข 0 = ปุ่มจาง ไม่แสดงเลข (ยังกดได้ ตำแหน่งปุ่มไม่ขยับ) */
  return `<div class="ttabs" role="tablist">${items.map(([k, l, n]) => `<button role="tab" data-k="${k}" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}${n === 0 ? ' z' : ''}" onclick="animSwap();${setter}('${k}')">${l}${n ? `<span class="tn">${n}</span>` : ''}</button>`).join('')}</div>`;
}
const densityBtn = () => '';   // เลิกปุ่มสลับมุมมองรายการแล้ว (ดู dense)
const empty = (msg, icon = 'check') => `<div class="empty">${ic(icon, 30, 1.5)}<div>${msg}</div></div>`;
/* ไอคอนงาน: รูปที่ลูกค้าถ่ายมา (ถ้ามี) ไม่งั้นใช้ไอคอนตามหมวดงาน */
const catOf = tk => CATEGORIES[tk.category] ? tk.category : 'other';
/* ไอคอนเส้นสีเทานำหน้าแถวงาน (รายการแบบย่อ / หน้าหลัก / ทิกเก็ต): ร้องเรียน · MA · หมวดงาน */
const rowIc = tk => `<span class="tr-ic" title="${tk.type === 'complaint' ? 'ร้องเรียน' : isMAJob(tk) ? 'MA' : CATEGORIES[catOf(tk)].label}">${ic(tk.type === 'complaint' ? 'alert' : isMAJob(tk) ? 'ma' : CATEGORIES[catOf(tk)].icon, 18, 1.8)}</span>`;
const complaintTag = tk => (tk.type === 'complaint' ? `<span class="tag warn">${ic('alert', 13, 2)}ร้องเรียน</span>` : '');
function ticketIcon(tk) {
  const p = tk.photos?.find(id => PHOTOS[id]);
  return p ? `<i class="tc-ic photo"><img src="${PHOTOS[p]}" alt="รูปปัญหาที่ลูกค้าถ่าย" loading="lazy"></i>`
    : `<i class="tc-ic cat-${catOf(tk)}" title="${CATEGORIES[catOf(tk)].label}">${ic(tk.type === 'complaint' ? 'alert' : isMAJob(tk) ? 'ma' : CATEGORIES[catOf(tk)].icon, 22, 1.7)}</i>`;
}

/* รายการงาน: แบบเต็ม (การ์ด) หรือแบบย่อ (แถวเดียว) */
/* ช่องทางที่งานเข้ามา: ป้ายบนการ์ดแทน "รีโมท" · เพิ่มช่องทางใหม่ได้ที่นี่ (เช่น อีเมล โทรศัพท์) แล้วให้ sourceOf คืนคีย์นั้น */
const TK_SOURCES: Record<string, { label: string, icon: string }> = { line: { label: 'LINE', icon: 'chat' } };
const sourceOf = tk => (tk.line ? 'line' : tk.source && TK_SOURCES[tk.source] ? tk.source : null);
/* เวลาที่ลูกค้าแจ้ง: งานจาก LINE ใช้เวลาที่ลูกค้าส่งข้อความ (บอทอาจเปิดงานทีหลังตอนยืนยันบริษัท) · งานอื่นใช้เวลาเปิดงาน */
const openedAt = tk => new Date(tk.line?.at || tk.history[0].at);
const sourceTag = tk => { const k = sourceOf(tk); return k ? `<span class="tag src src-${k}">${ic(TK_SOURCES[k].icon, 13, 2)}${TK_SOURCES[k].label}</span>` : ''; };
/* หน้า งานช่าง/บริการ: ทีมงานเห็นทันทีว่าแต่ละงานเป็น "งานช่าง" (ช่างบันทึกเอง · ไม่ต้องเซ็น) หรือ "งานบริการ" (เจ้าของสั่ง 1 ธ.ค. 2026) */
const isTj = tk => tk?.jobKind === 'tech' || tk?.jobKind === 'special';   // งานช่าง/งานพิเศษ: ไม่ต้องเซ็นรับ ไม่มีรีโมท
const jobKindTag = (tk, u) => !isStaff(u) || typeGroup(tk) !== 'service' ? '' : tk.jobKind === 'special' ? '<span class="jk jk-tech">งานพิเศษ</span>' : tk.jobKind === 'tech' ? '<span class="jk jk-tech">งานช่าง</span>' : '<span class="jk jk-svc">งานบริการ</span>';
/* การ์ดงานแบบเดียวใช้ทุกรายการ: หัว (ชื่อ + สถานะ) · กลาง (บริษัท + วันเวลา) · ท้าย (ประเภท + ช่าง + เลขงาน) · เรียงแถวละ 2 (CSS .jc) */
function jobCard(tk, sign = false) {
  const u = currentUser, cust = u.role === 'customer', st = cust ? custStatus(tk).t : STATUS_LABEL[tk.status];
  const co = tk.customer === 'C-LINE-UNKNOWN' ? 'ยังไม่ระบุบริษัท' : tk.customer ? custName(tk.customer) : branches.find(b => b.id === tk.branch)?.name || '-';
  const open = isOpen(tk), when = open && tk.plan?.date ? 'นัด ' + planLabel(tk) : open || isNaN(tkDoneT(tk)) ? 'แจ้ง ' + fmtW(openedAt(tk)) : 'เสร็จ ' + fmtW(new Date(tkDoneT(tk)));
  const who = techsOf(tk).length ? nicksOf(tk) : 'ยังไม่มอบหมาย', from = tk.line?.name;
  return `<div class="jc s-${tk.status}${isUnread(tk) ? ' tkun' : ''}${maCls(tk)}" onclick="openTicket('${tk.id}')" role="button" tabindex="0">
    <div class="jc-h">${rowIc(tk)}<b data-notr>${esc(tk.subject)}</b><span class="pill p-${tk.status}">${esc(st)}</span></div>
    <div class="jc-b"><span>${ic('building', 14, 2)}<span data-notr>${esc(co)}${from ? ' · ผู้แจ้ง ' + esc(from) : ''}</span></span><span class="${open && planLate(tk) ? 'late' : ''}">${ic('clock', 14, 2)}${when}</span></div>
    <div class="jc-f">${jobKindTag(tk, u)}<span>${jobKindTag(tk, u) ? '' : TYPE_LABEL[typeOf(tk)]}${tk.mode === 'remote' ? ' · รีโมท' : ''}${!cust && tk.priority === 'urgent' ? ' · <em>ด่วนมาก</em>' : ''}</span><span class="sp"></span>${sign ? `<span class="tr-flag">${ic('pen', 14, 2)}เซ็นรับ</span>` : cust ? '' : `<span>${ic('user', 13, 2)}${esc(who)}</span>`}<span class="mono">${tk.id}</span></div></div>`;
}
function ticketCard(tk, opts: any = {}) {
  const u = currentUser, cust = u.role === 'customer';
  if (opts.lineClaim && isStaff(u)) return ltRow(tk);   // หน้าทิกเก็ตของช่าง: การ์ดกระชับแบบเดียวกับแอดมิน มีปุ่มรับงาน ✓
  /* หน้าทิกเก็ต LINE: งานที่ยังไม่มีคนรับ = ปุ่ม "รับงาน" (ทีมงานทุกคนกดได้) · ช่างที่ยังไม่อยู่ในงาน = "ร่วมทำงาน" */
  const lc = opts.lineClaim && isOpen(tk) && lineCanJoin(u, tk)
    ? { label: lineUnclaimed(tk) ? 'รับงาน' : 'ร่วมทำงาน', fn: `claimLine('${tk.id}')`, icon: 'check' } : null;
  const quick = lc ?? (opts.quick ? quickFor(u, tk) : null);
  if (dense) return jobCard(tk, !!quick && cust);
  const qbtn = quick ? `<button class="btn ${cust ? 'primary block-sm' : 'soft'} sm" onclick="event.stopPropagation();${quick.fn}">${ic(quick.icon, 16, 2)}${quick.label}</button>` : '';
  if (cust) {
    const cs = custStatus(tk);
    return `<div class="tcard s-${tk.status} ${tk.status === 'resolved' ? 'attn' : ''} ${isUnread(tk) ? 'tkun' : ''}${maCls(tk)}" onclick="openTicket('${tk.id}')" role="group" tabindex="0">
      <div class="tc-h">${ticketIcon(tk)}<div class="tc-t"><b>${esc(tk.subject)}</b><small>${tk.id} · แจ้ง ${ago(tk.history[0].at)}</small></div></div>
      <div class="tc-f">${complaintTag(tk)}<span class="pill p-${tk.status}">${esc(cs.t)}</span>${tk.photos?.length ? `<span class="tag">${ic('camera', 13, 2)}${tk.photos.length}</span>` : ''}</div>
      ${qbtn}
    </div>`;
  }
  return `<div class="tcard s-${tk.status} ${isUnread(tk) ? 'tkun' : ''}${maCls(tk)}" onclick="openTicket('${tk.id}')" role="group" tabindex="0">
    <div class="tc-h">${ticketIcon(tk)}<div class="tc-t"><b>${esc(tk.subject)}</b><small>${tk.id} · <span class="tc-when" title="แจ้งเมื่อ">${ic('clock', 12, 2)}${fmtW(openedAt(tk))}</span> · ${canLineCust(u, tk) ? `<button type="button" class="lk-cust sm" onclick="event.stopPropagation();openLineCustomer('${tk.id}')" title="แก้บริษัทลูกค้า">${tk.customer === 'C-LINE-UNKNOWN' ? '<em class="lk-warn">ยังไม่ระบุบริษัท</em>' : esc(custName(tk.customer))}${ic('pen', 12, 2)}</button>` : esc(custName(tk.customer))}</small></div>
      ${['urgent', 'high'].includes(tk.priority) ? `<span class="prio prio-${tk.priority}">${PRIORITY_LABEL[tk.priority]}</span>` : ''}</div>
    <div class="tc-f">${complaintTag(tk)}<span class="pill p-${tk.status}">${STATUS_LABEL[tk.status]}</span>
      ${tk.line && !tk.assignee && !isOpen(tk) ? '' : isManager(u) || tk.line ? `<span class="tag ${tk.assignee ? '' : 'warn'}">${ic('user', 13, 2)}${tk.assignee ? esc(shortOf(tk.assignee)) : tk.line ? 'ยังไม่มีคนรับ' : 'รอมอบหมาย'}</span>` : `<span class="tag">${esc(siteOf(tk)?.name || '-')}</span>`}
      ${jobFee(tk) ? `<span class="tag fee">฿ ${num(jobFee(tk))}</span>` : ''}${tk.plan ? `<span class="tag">${ic('clock', 13, 2)}${tk.plan.date.slice(5)} ${tk.plan.from}–${tk.plan.to}</span>` : ''}${sourceTag(tk) || (tk.mode === 'remote' ? `<span class="tag">${ic('globe', 13, 2)}รีโมท</span>` : '')}${tk.line && tk.mode === 'onsite' ? `<span class="tag warn">${ic('pin', 13, 2)}ลงพื้นที่</span>` : ''}
      ${tk.rating ? starsHtml(tk.rating.score, 12) : ''}<span class="sp"></span>${qbtn}</div>
  </div>`;
}
const list = (arr, opts?: any) => `<div class="list ${dense ? 'dense' : ''}">${arr.map(tk => ticketCard(tk, opts)).join('')}</div>`;

