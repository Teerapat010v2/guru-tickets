/* ---------- Render ---------- */
/* ---------- บันทึก / สำรอง / กู้คืนข้อมูล ---------- */
/* ทุกการแก้ไขจบด้วย renderAll() จึงบันทึกที่นี่ที่เดียว */
let saveWarned = false;
function persist() {
  if (saveDb()) { saveWarned = false; return; }
  if (!saveWarned) { saveWarned = true; toast('บันทึกไม่สำเร็จ: พื้นที่ในเครื่องเต็ม — สำรองข้อมูลแล้วลบรูปที่ไม่จำเป็น'); }
}
/* เปิดหลายแท็บ: แท็บอื่นบันทึกแล้ว → โหลดใหม่ กันแท็บเก่าเขียนทับข้อมูลใหม่ */
addEventListener('storage', e => { if (e.key === DB_KEY) location.reload(); });

/* ปุ่มเปลี่ยนภาษา/โหมดสี: อยู่ในแถบหัวของหน้า ไม่ลอยทับเนื้อหา */
function toolBtns() {
  return `<button type="button" class="ftool" onclick="toggleLang()" aria-label="${lang === 'en' ? 'ภาษาไทย' : 'Switch to English'}" title="${lang === 'en' ? 'ภาษาไทย' : 'English'}">${lang === 'en' ? 'ไทย' : 'EN'}</button>
    <button type="button" class="ftool" onclick="setTheme(theme === 'dark' ? 'light' : 'dark')" aria-label="${theme === 'dark' ? 'โหมดกลางวัน' : 'โหมดกลางคืน'}" title="${theme === 'dark' ? 'กลางวัน' : 'กลางคืน'}">${ic(theme === 'dark' ? 'sun' : 'moon', 20, 1.8)}</button>`;
}
let lastShownTab = '';
let lastYsKey = '';
function renderAll() {
  persist();
  try { sessionStorage.setItem(TAB_KEY, tab); } catch { /* ใช้ไม่ได้ก็แค่เริ่มที่หน้าหลักหลังรีเฟรช */ }
  const u = currentUser;
  $('tabbar').hidden = !!joinCid || !u;
  if (joinCid || !u) { $('shell').className = 'shell joining'; $('fab').hidden = true; $('screen').innerHTML = `<div class="page">${resetToken ? renderReset() : joinCid ? renderJoin() : renderLogin()}</div>`; return; }
  $('shell').className = `shell role-${u.role}`;
  renderTabbar();
  const home0 = { customer: homeCustomer, technician: homeTech, team_leader: homeLead, admin: homeAdmin }[u.role];
  const home = wantsDash(u) ? (x => homeDash(x, home0(x))) : home0;   // แดชบอร์ดภาพรวม: ผู้ดูแลทุกคน + บัญชีหัวหน้าทีมใน DASH_EMAILS
  const screens = { home: () => home(u), tickets: renderTickets, mission: renderMission, partners: renderPartners, reports: renderReports, users: renderUsers, me: renderMe, settings: renderSettings, projects: renderProjects, line: renderLine, team: renderTeam, history: renderHistory };
  const enter = tab !== lastShownTab; lastShownTab = tab;   // แอนิเมชันเข้าหน้าเฉพาะตอนเปลี่ยนหน้า ไม่ใช่ทุกครั้งที่ระบบรีเฟรช
  $('screen').innerHTML = `<div class="page pg-${tab}${enter ? ' pg-enter' : swapAnim ? ' pg-swap' : ''}">${screens[tab]()}</div>`;
  swapAnim = false;
  /* แท็บประเภทบนสุดของหน้า (แจ้งเหตุ/MA/ร้องเรียน ฯลฯ) ย้ายขึ้นไปอยู่แถวเดียวกับปุ่มสร้างงาน */
  const phT = document.querySelector('#screen .page > .phead.notitle .ph-t'), topChips = document.querySelector('#screen .page > .tchips:not(.dim), #screen .page > .hm-main > .tchips:not(.dim)');
  if (phT && topChips && !phT.querySelector('.tchips')) { phT.appendChild(topChips); phT.closest('.phead')!.classList.add('has-chips'); }
  renderFab();
  if (sheetStack.length) renderSheet();
}
/* เมนูแบบพับ (ตัวกรองงาน / เมนูเพิ่มเติมของแดชบอร์ด): แตะที่อื่นแล้วปิดเอง */
document.addEventListener('click', e => { document.querySelectorAll('details.jf[open], details.rpt-more[open]').forEach(d => { if (!d.contains(e.target as Node)) d.removeAttribute('open'); }); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeTop();
  const tg = e.target as HTMLElement;
  if (e.key === 'Enter' && (tg.classList?.contains('tcard') || tg.classList?.contains('trow'))) tg.click();
  else if ((e.key === 'Enter' || e.key === ' ') && tg.getAttribute?.('role') === 'button' && tg.tagName !== 'BUTTON') { e.preventDefault(); tg.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }   // ไม่ใช้ .click(): แท่งกราฟเป็น SVG ไม่มีคำสั่งนี้
  // กด Tab ในหน้าต่างป๊อปอัป: วนอยู่ภายในหน้าต่าง ไม่หลุดไปหน้าด้านหลัง
  if (e.key === 'Tab' && $('modal').classList.contains('open')) {
    const card = $('modalCard'), f = ([...card.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')] as HTMLElement[]).filter(x => x.offsetParent !== null), a = document.activeElement;
    if (!f.length) { e.preventDefault(); return; }
    if (!card.contains(a)) { e.preventDefault(); f[0].focus(); }
    else if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
applyTheme();
// เปิดหน้า: ถ้ายังมี session ที่ server ให้เข้าใช้งานต่อเลย ไม่งั้นแสดงหน้าเข้าสู่ระบบ
loadState().catch(() => {}).finally(() => {
  const jc = new URLSearchParams(location.search).get('join');
  if (resetToken && !currentUser) return renderAll();   // ลิงก์รีเซ็ตรหัสผ่านจากอีเมล
  if (jc && !currentUser) return pickJoin(jc);   // ลิงก์ชวนพนักงาน
  if (currentUser) { const saved = readTab(); if (saved && screensFor(currentUser).has(saved)) tab = saved; }
  renderAll();
  if (currentUser) {
    setTimeout(deliverNotifs, 600); syncPush();   // ไม่เด้งหน้าต่างชวนเปิดแจ้งเตือนเอง — ใช้แถบแจ้งด้านบนแทน (กดเปิดได้เมื่อพร้อม)
    const op = new URLSearchParams(location.search).get('open');
    if (op) { history.replaceState(null, '', location.pathname); openFromUrl(`/?open=${op}`); }
  }
});

/* กดปุ่ม: สั่นเบา ๆ บนมือถือ (รู้ว่ากดติดแล้ว) · กดค้างเกิน 0.35 วิ = ใส่คลาส is-hold ให้เห็นว่ากำลังกดค้าง */
(() => {
  const SEL = 'button,[role=button],.lnk,a[href],label.opt,.catpick label,.urg label,.kindpick label,summary,.tab,[onclick]:not(.modal-bg):not(.modal)';
  const RIP = '.btn,.fab,.tool-btn,.ar-chip,.theme-pick button,.ttabs button,.tchips button,.stars button';
  let held: Element | null = null, timer = 0;
  const clear = () => { clearTimeout(timer); held?.classList.remove('is-hold'); held = null; };
  document.addEventListener('pointerdown', e => {
    const el = (e.target as Element)?.closest?.(SEL) as HTMLButtonElement | null;
    if (!el || el.disabled || el.getBoundingClientRect().height > 320) return;
    if (e.pointerType === 'touch') try { navigator.vibrate?.(8); } catch { }
    clear(); timer = window.setTimeout(() => { held = el; el.classList.add('is-hold'); }, 350);
    const rp = (e.target as Element)?.closest?.(RIP) as HTMLElement | null;
    if (rp && !(rp as HTMLButtonElement).disabled && getComputedStyle(rp).overflow === 'hidden' && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const b = rp.getBoundingClientRect(), d = Math.max(b.width, b.height) * 2, s = document.createElement('span');
      s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - b.left - d / 2}px;top:${e.clientY - b.top - d / 2}px`;
      rp.appendChild(s); setTimeout(() => s.remove(), 650);
    }
  }, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'dragstart', 'scroll']) document.addEventListener(t, clear, { passive: true, capture: true });
})();

/* ความสูงหน้าจอจริงของมือถือ: บางเบราว์เซอร์ (เช่น Samsung Internet) นับ 100vh รวมพื้นที่แถบเครื่องมือที่ซ่อนอยู่ ทำให้แถบเมนูล่างจมลงใต้ขอบจอ
   → ตั้งความสูงจาก innerHeight จริง แล้วอัปเดตทุกครั้งที่ขนาดจอเปลี่ยน */
(function setAppHeight() {
  // คอม: html ถูกย่อด้วย zoom .9 → หน่วย px ในหน้าเล็กลงตาม ต้องหารด้วย zoom ไม่งั้นแอปสูงแค่ 90% ของจอ (มีแถบขาวด้านล่าง)
  /* คีย์บอร์ดมือถือเปิด (กำลังพิมพ์ + พื้นที่มองเห็นเตี้ยลงมาก): ไม่ย่อความสูงแอปตาม — เดิมแอปหดเหลือครึ่งจอแล้ว iOS เลื่อนหน้าลง
     ช่องที่กำลังพิมพ์จึงหลุดไปอยู่ใต้ส่วนที่หด (เห็นแต่พื้นที่ว่าง ไม่เห็นข้อความที่พิมพ์) */
  const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && !/^(checkbox|radio|button|submit|file|range|color)$/.test((a as HTMLInputElement).type || ''); };
  const apply = () => {
    const vv = window.visualViewport?.height || 0, ih = window.innerHeight || 0;
    if (typing() && vv && ih && vv < ih * 0.8 && matchMedia('(pointer:coarse)').matches) return;
    const h = vv || ih, z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; if (h > 0) document.documentElement.style.setProperty('--app-h', Math.round(h / z) + 'px');
  };
  apply();
  /* แตะช่องพิมพ์บนมือถือ: รอคีย์บอร์ดขึ้น แล้วเลื่อนช่องนั้นมาอยู่กลางพื้นที่ที่มองเห็น */
  document.addEventListener('focusin', e => {
    const el = e.target as HTMLElement; if (!matchMedia('(pointer:coarse)').matches || !typing() || el.closest('#sigwrap')) return;
    setTimeout(() => {
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect(), vv = window.visualViewport, top = vv?.offsetTop || 0, h = vv?.height || window.innerHeight;
      if (r.top < top + 8 || r.bottom > top + h - 8) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 320);
  });
  document.addEventListener('focusout', () => setTimeout(apply, 350));   // คีย์บอร์ดปิด → คืนความสูงจริง
  window.addEventListener('resize', apply); window.addEventListener('orientationchange', () => setTimeout(apply, 250));
  window.visualViewport?.addEventListener('resize', apply);
  window.addEventListener('pageshow', apply); document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
})();

/* ไม่แสดงแถบเลื่อน: ถ้ายังมีข้อมูลอยู่ด้านบน/ล่าง ขึ้นสามเหลี่ยมเล็ก ▲ ▼ ที่มุมขวาของกล่องแทน (ไม่รับการแตะ ไม่บังเนื้อหา)
   กล่องหลักก่อน (หน้าต่าง · แผ่นรายละเอียด · หน้า) แล้วค่อยกล่องย่อย · ตัวชี้ที่จะไปซ้อนกับอันที่วางแล้วจะไม่แสดง · หารด้วย zoom ของจอคอม */
(() => {
  const SEL = '.modal-card,.sheet-body,.scroll,.ag-scroll,.tech-opts,.opts.compact,.paylist-box,.ar-list,.rd-list,.nv-sc,.combo-list,.dm-msgs,.dm-full>.dm-list,.thread,.doc-scroll,.jf-panel';
  const HSEL = '.ttabs,.tchips,.lt-views,.hk-pipe,.ht-row,.rpt-nav,.phead .tiles,.hd-tiles .tiles,.ys-tabs';
  const map = new Map<HTMLElement, [HTMLElement, HTMLElement]>();
  const mk = cls => { const b = document.createElement('i'); b.className = 'sh-ind ' + cls; b.setAttribute('aria-hidden', 'true'); document.body.appendChild(b); return b; };
  let raf = 0;
  const upd = () => {
    raf = 0;
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const modalOpen = document.getElementById('modal')?.classList.contains('open'), sheetOpen = document.getElementById('sheet')?.classList.contains('open');
    const bar = document.querySelector<HTMLElement>('.tabbar'), barR = bar && getComputedStyle(bar).position !== 'relative' ? bar.getBoundingClientRect() : null;
    const live = [...document.querySelectorAll<HTMLElement>(SEL)], liveSet = new Set(live), placed: [number, number][] = [];
    for (const [el, [u, d]] of map) if (!liveSet.has(el)) { u.remove(); d.remove(); map.delete(el); }
    const put = (ind: HTMLElement, on: boolean, x: number, y: number) => {
      if (on && placed.some(([px, py]) => Math.abs(px - x) < 26 && Math.abs(py - y) < 26)) on = false;
      ind.classList.toggle('on', on); if (!on) return;
      placed.push([x, y]); ind.style.left = x / z + 'px'; ind.style.top = y / z + 'px';
    };
    for (const el of live) {
      let p = map.get(el); if (!p) { p = [mk('up'), mk('dn')]; map.set(el, p); }
      const [u, d] = p, r0 = el.getBoundingClientRect();
      /* ส่วนที่มองเห็นจริงของกล่อง = ตัดด้วยกล่องแม่ที่เลื่อนได้/ตัดขอบ (เช่นกล่องแชทในแผงรายละเอียด) — เดิมตัดแค่ขอบจอ
         ตัวชี้จึงไปลอยบนแถบหัวแผง (ทับปุ่ม) หรือใต้ขอบล่างของแผงเมื่อกล่องเลื่อนออกไปครึ่งหนึ่ง */
      let vt = Math.max(r0.top, 0), vb = Math.min(r0.bottom, innerHeight);
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ov = getComputedStyle(a).overflowY; if (ov === 'visible') continue;
        const ar = a.getBoundingClientRect(); vt = Math.max(vt, ar.top); vb = Math.min(vb, ar.bottom);
      }
      const r = { top: vt, bottom: vb, left: r0.left, right: r0.right, width: r0.width, height: vb - vt };
      const top = modalOpen ? !!el.closest('#modal') : sheetOpen ? !!el.closest('#sheet,#modal') : true;
      const shown = top && r.height > 40 && r0.height > 60 && r.width > 60 && r.bottom > 0 && r.top < innerHeight && !el.closest('[aria-hidden="true"],[hidden]') && el.scrollHeight > el.clientHeight + 2;
      if (!shown) { u.classList.remove('on'); d.classList.remove('on'); continue; }
      const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0, rest = el.scrollHeight - el.scrollTop - el.clientHeight;
      let bottom = Math.min(r.bottom, innerHeight);
      const foot = el.querySelector<HTMLElement>('.rfm-foot,.stick-act'), fr = foot?.getBoundingClientRect();   // ปุ่มติดล่างในหน้าต่าง: วางตัวชี้ไว้เหนือปุ่ม
      if (fr && fr.height && fr.top > r.top && fr.top < bottom) bottom = fr.top;
      if (barR && barR.height && barR.top < bottom && barR.bottom >= bottom - 2 && barR.left < r.right && barR.right > r.left) bottom = barR.top;   // แถบเมนูล่างมือถือทับกล่อง
      // แชทงาน LINE บนคอม: มุมขวาบนมีเอไอลอยอยู่ → ตัวชี้ของกล่องแชทไปไว้กลางแทน (ไม่ทับหุ่นยนต์)
      const aiF = el.classList.contains('thread') ? el.parentElement?.querySelector<HTMLElement>('.lk-ai-float') : null;
      const x = aiF && aiF.offsetParent ? r.left + r.width / 2 : r.right - 12;
      put(u, el.scrollTop > 4, x, r.top + 6);
      put(d, rest > Math.max(4, pad - 8), x, bottom - 12);
    }
    /* แถบเลื่อนแนวนอน (แท็บ · ปุ่มชิป): ด้านที่ยังมีปุ่มต่อ = ขอบจาง บอกว่าปัดได้ */
    for (const el of document.querySelectorAll<HTMLElement>(HSEL)) {
      const more = el.scrollWidth > el.clientWidth + 2, l = more && el.scrollLeft > 2, r = more && el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      const v = l && r ? 'lr' : l ? 'l' : r ? 'r' : '';
      if ((el.dataset.ovx || '') !== v) { if (v) el.dataset.ovx = v; else delete el.dataset.ovx; }
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(upd); };
  document.addEventListener('scroll', kick, true);
  window.addEventListener('resize', kick);
  new MutationObserver(kick).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden', 'open'] });
  document.addEventListener('transitionend', kick, true);
  setInterval(kick, 1500);
})();
