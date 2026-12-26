/* ---------- การแจ้งเตือน: กระดิ่งในแอป + เด้งเตือนของเครื่อง + เสียง ---------- */
// shortcut: แจ้งเตือนเก็บในเบราว์เซอร์นี้ และเด้งเมื่อผู้รับเปิดแอป — ส่งถึงมือถือ/คอมที่ปิดแอปอยู่ต้องมี server + Web Push
const myNotifs = () => currentUser ? notifs.filter(n => n.to === currentUser.id).sort((a, b) => b.at - a.at) : [];
const dispatchers = () => Object.values(users).filter(u => isManager(u) && !u.removed).map(u => u.id);
// การแจ้งเตือนสร้างที่ server แล้ว (ดู backend/server.js) หน้าเว็บแค่โหลดและแสดง
function notify(..._args: any[]) {}
let audioCtx = null;
function chime(notes = [880, 1320]) {   // ค่าเริ่มต้นคือเสียงงาน
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + i * .18;
      o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.25, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .35);
      o.start(t0); o.stop(t0 + .4);
    });
  } catch { /* เบราว์เซอร์ไม่รองรับเสียง */ }
}
/* แสดงแจ้งเตือนที่ยังไม่เคยเด้งของผู้ใช้ปัจจุบัน: เสียง + แจ้งเตือนของเครื่อง (ถ้าอนุญาต) ไม่งั้นแถบข้อความ */
// เก็บ id ไว้ที่นี่ ไม่ใช่ที่ตัวข้อมูล: loadState สร้างรายการใหม่ทุกครั้ง ถ้าเก็บที่ตัวข้อมูลจะเด้งซ้ำทุกรอบ
const shownIds = new Set();
/* ป้ายแจ้งเตือนเด้งบนหัวจอ (คอมและมือถือ ทุกบทบาท): แตะเพื่อเปิด · ปิดเองใน 8 วินาที (แชท 12) · ซ้อนได้สูงสุด 3 ป้าย */
function showBanner(n) {
  let box = $('banners');
  if (!box) { box = document.createElement('div'); box.id = 'banners'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const chat = isChat(n), el = document.createElement('div');
  el.className = 'banner' + (chat ? ' chat' : '');
  el.innerHTML = `<i class="bn-ic">${ic(chat ? 'chat' : 'bell', 20, 2)}</i><div class="bn-m"><b>${esc(n.title)}</b><span>${esc(n.body)}</span></div><button class="bn-x" aria-label="ปิด">${ic('x', 16, 2.4)}</button>`;
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.addEventListener('click', e => { if ((e.target as HTMLElement).closest('.bn-x')) return kill(); kill(); openNotif(n.id); });
  box.prepend(el);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(kill, chat ? 12000 : 8000);
}
function deliverNotifs() {
  const all = myNotifs().filter(n => !n.read && !shownIds.has(n.id));
  all.forEach(n => shownIds.add(n.id));
  // เด้งเฉพาะแจ้งเตือนใหม่ (10 นาทีล่าสุด) — ของเก่าที่ยังไม่อ่านอยู่ในกระดิ่งแล้ว ไม่ต้องเด้งทับหน้าจอทุกครั้งที่เปิดเว็บ
  const fresh = all.filter(n => !n.at || Date.now() - +new Date(n.at) < 600000);
  if (!fresh.length) return;
  const chat = isChat(fresh[0]);
  chime(chat ? [1760] : [880, 1320]);   // แชท = เสียงติ้งโน้ตเดียว
  if (chat) navigator.vibrate?.([120, 80, 120]);   // มือถือ: สั่นสองครั้งให้รู้ว่าเป็นแชท
  // เปิดหน้าอยู่และอยู่หน้าต่างนี้: แสดงแบบบับเบิลในจอ · ไม่ได้อยู่หน้าต่างนี้: แจ้งเตือนของเครื่อง (ถ้าอนุญาต) — แชทค้างจนกว่าจะกด
  let shown = false;
  if (!pushActive && (document.hidden || !document.hasFocus()) && 'Notification' in window && Notification.permission === 'granted') {
    try { fresh.slice(0, 3).forEach(n => { const x = new Notification(n.title, { body: n.body, icon: 'img/icon-192.png', tag: n.id, requireInteraction: true }); x.onclick = () => { window.focus(); openNotif(n.id); }; }); shown = true; }
    catch { /* มือถือบางรุ่นเด้งได้เฉพาะผ่าน service worker */ }
  }
  if (!shown) fresh.slice(0, 3).forEach(showBanner);   // ป้ายเด้งบนหัวจอ แตะแล้วเปิดงาน/แชทนั้นทันที   // แชท: แถบแดงด้านบนจอ   // แตะบับเบิลแล้วเปิดงานแชททันที
}
/* ---------- แจ้งเตือนเข้าเครื่อง (Web Push): มือถือ/คอมได้รับแจ้งเตือนแม้ไม่ได้เปิดเว็บ ----------
   ผู้ใช้อนุญาตเป็นรายเครื่อง: ขอสิทธิ์ → สมัครรับผ่าน service worker (sw.js) → ส่งข้อมูลสมัครให้ server เก็บ (ตาราง push_subscriptions)
   server ส่งแจ้งเตือนทุกครั้งที่สร้างแจ้งเตือนในระบบ (งานใหม่ มอบหมาย แชท ฯลฯ) · iPhone/iPad: ใช้ได้เฉพาะเมื่อเพิ่มเว็บลงหน้าจอโฮมแล้วเปิดจากไอคอนนั้น (iOS 16.4 ขึ้นไป) */
const pushCapable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
let pushActive = false, pushOff = false, pushDenied = false;   // pushOff: เครื่องนี้รองรับแต่ยังไม่ได้เปิด — แสดงแถบชวนเปิดที่หัวหน้าจอจนกว่าจะเปิด   // เครื่องนี้สมัครรับแจ้งเตือนอยู่ (ถ้าใช่ ไม่ต้องเด้งซ้ำจากหน้าเว็บ — ดู deliverNotifs)
const b64ToU8 = (s: string) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const pushReg = () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
const subJson = (s: PushSubscription) => { const j: any = s.toJSON(); return { endpoint: j.endpoint, keys: j.keys }; };
/* 'unsupported' (เบราว์เซอร์/iOS ที่ยังไม่ได้เพิ่มลงหน้าจอโฮม) · 'denied' · 'off' (ยังไม่เปิด) · 'on' */
async function pushStatus(): Promise<'unsupported' | 'denied' | 'off' | 'on'> {
  if (!pushCapable()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const s = await (await pushReg()).pushManager.getSubscription(); return s && Notification.permission === 'granted' ? 'on' : 'off'; } catch { return 'off'; }
}
async function enablePush() {
  if (!pushCapable()) return toast('เบราว์เซอร์นี้ยังไม่รองรับแจ้งเตือนเข้าเครื่อง');
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('ยังไม่ได้อนุญาตการแจ้งเตือน — เปิดได้ในการตั้งค่าของเบราว์เซอร์'); return renderPushBox(); }
    const reg = await pushReg(), { publicKey } = await api('/push/key');
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(publicKey) });
    await api('/push/subscribe', subJson(sub));
    pushActive = true; pushOff = false; toast('เปิดแจ้งเตือนเข้าเครื่องนี้แล้ว');
  } catch (e) { toast(e.message?.includes('migration') ? e.message : `เปิดแจ้งเตือนไม่ได้: ${e.message || e.name}`); }
  renderPushBox(); if (!$('modal').classList.contains('open')) renderAll();
}
async function disablePush() {
  try { const s = await (await pushReg()).pushManager.getSubscription(); if (s) { await api('/push/unsubscribe', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } pushActive = false; pushOff = true; toast('ปิดแจ้งเตือนเข้าเครื่องนี้แล้ว'); } catch (e) { toast(e.message); }
  renderPushBox();
}
/* แจ้งเตือนส่งถึงเครื่องแล้ว แต่ไม่ขึ้นบนหน้าจอล็อก/ไม่มีเสียง = ตั้งค่าของเครื่อง (เว็บบังคับไม่ได้) — บอกวิธีตั้งทีละระบบ */
function pushHelp() {
  const ios = isIOS(), android = /Android/.test(navigator.userAgent);
  const steps = ios ? ['ต้องเพิ่มเว็บลงหน้าจอโฮมก่อน (ปุ่มแชร์ → เพิ่มลงหน้าจอโฮม) แล้วเปิดจากไอคอนนั้น กดเปิดแจ้งเตือนอีกครั้ง', 'ตั้งค่า → การแจ้งเตือน → Guru IT Service Desk → เปิด "อนุญาตการแจ้งเตือน", "หน้าจอล็อก", "แบนเนอร์" และ "เสียง"', 'ปิดโหมดห้ามรบกวน/โฟกัสที่ซ่อนแจ้งเตือน']
    : android ? ['ตั้งค่า → แอป → Chrome (หรือ Guru IT ถ้าติดตั้งเป็นแอป) → การแจ้งเตือน → เปิดทั้งหมด และเลือกหมวด "เว็บไซต์/Sites" ให้เป็น "เสียงและแสดงเป็นป๊อปอัป" (ความสำคัญสูง)', 'การแจ้งเตือนบนหน้าจอล็อก → เลือก "แสดงเนื้อหาทั้งหมด"', 'แบตเตอรี่ → Chrome → เลือก "ไม่จำกัด" (ไม่งั้นมือถือหลับแล้วแจ้งเตือนช้าหรือไม่มา)', 'ปิดโหมดห้ามรบกวน และเปิดเสียงแจ้งเตือนของมือถือ']
    : ['Windows ไม่แสดงแจ้งเตือนของเบราว์เซอร์บนหน้าจอล็อก — จะขึ้นที่มุมจอและศูนย์แจ้งเตือนเมื่อปลดล็อกแล้ว', 'ตั้งค่า Windows → ระบบ → การแจ้งเตือน → เปิดการแจ้งเตือน และปิด "ช่วยโฟกัส/ห้ามรบกวน" · เปิดเสียงแจ้งเตือนของ Edge/Chrome', 'เบราว์เซอร์ต้องเปิดอยู่ (ปิดแค่แท็บได้) ถ้าปิดทั้งโปรแกรมจะไม่เด้ง'];
  openModal(`<div class="mh"><h3>${ic('bell', 20, 2)} แจ้งเตือนไม่ขึ้นหน้าจอล็อก/ไม่มีเสียง</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">ระบบส่งแจ้งเตือนถึงเครื่องแล้ว แต่การแสดงบนหน้าจอล็อกและเสียงขึ้นกับการตั้งค่าของเครื่อง ลองตามนี้ แล้วกด "ทดสอบ" อีกครั้ง</p>
    <ol class="helplist">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div class="row end"><button class="btn primary" onclick="closeModal();testPush()">ส่งทดสอบเลย</button></div>`);
}
async function testPush() {
  try { const r = await api('/push/test', {}); toast(r.sent ? 'ส่งแล้ว — รอสักครู่ จะมีแจ้งเตือนเด้งที่เครื่องนี้' : 'ส่งไม่ได้ — ยังไม่มีเครื่องที่สมัครไว้ หรือบริการแจ้งเตือนไม่ตอบ ลองปิดแล้วเปิดใหม่'); } catch (e) { toast(e.message); }
}
async function renderPushBox() {
  const box = $('pushBox'); if (!box) return;
  const st = await pushStatus();
  box.innerHTML = st === 'on'
    ? `<div class="pushline"><span>${ic('bell', 15, 2)} แจ้งเตือนเข้าเครื่องนี้: เปิดอยู่</span><span class="sp"></span><button class="btn link sm" onclick="testPush()">ทดสอบ</button><button class="btn link sm" onclick="pushHelp()">ไม่ขึ้น/ไม่มีเสียง?</button><button class="btn link sm" onclick="disablePush()">ปิด</button></div>`
    : st === 'off' ? `<div class="pushline"><span>${ic('bell', 15, 2)} แจ้งเตือนเข้าเครื่องนี้: ปิดอยู่</span><span class="sp"></span><button class="btn link sm" onclick="enablePush()">เปิดแจ้งเตือน</button></div>`
    : st === 'denied' ? `<p class="hint">เครื่องนี้บล็อกการแจ้งเตือนของเว็บนี้ไว้ — เปิดได้ที่การตั้งค่าเบราว์เซอร์ (ไอคอนกุญแจ/ตั้งค่าไซต์ข้างช่องที่อยู่) แล้วเลือก "อนุญาต" จากนั้นกลับมากดเปิดใหม่</p>`
    : isIOS() && !isStandalone() ? `<p class="hint">iPhone/iPad: ต้องเพิ่มเว็บนี้ลงหน้าจอโฮมก่อน (ปุ่มแชร์ → เพิ่มลงหน้าจอโฮม) แล้วเปิดจากไอคอนนั้น จึงจะเปิดแจ้งเตือนเข้าเครื่องได้ (iOS 16.4 ขึ้นไป)</p>`
    : `<p class="hint">เบราว์เซอร์นี้ยังไม่รองรับแจ้งเตือนเข้าเครื่อง — ใช้ Chrome / Edge / Firefox / Safari เวอร์ชันล่าสุด</p>`;
}
/* ซิงก์สถานะตอนเข้าใช้งาน: เครื่องที่เคยอนุญาตแล้ว ผูกกับผู้ใช้ที่ล็อกอินอยู่ตอนนี้ (เครื่องเดียวใช้หลายบัญชีได้ เจ้าของล่าสุดได้รับแจ้งเตือน) */
async function syncPush() {
  const needInstall = isIOS() && !isStandalone();
  pushDenied = !!currentUser && pushCapable() && Notification.permission === 'denied';   // ถูกบล็อกไว้ (เผลอกดไม่อนุญาต): ชวนไปดูวิธีเปิด
  if (!currentUser || !pushCapable() || Notification.permission !== 'granted') { pushActive = false; pushOff = !!currentUser && (needInstall || (pushCapable() && Notification.permission !== 'denied')); if (pushOff || pushDenied) renderAll(); return; }
  try { const s = await (await pushReg()).pushManager.getSubscription(); if (s) { await api('/push/subscribe', subJson(s)); pushActive = true; } else pushActive = false; } catch { pushActive = false; }
  pushOff = !pushActive;
}
/* แชทส่วนตัวระหว่างทีมงาน (หัวหน้าทีม/ผู้ดูแล/ช่าง): ปุ่มแชทที่หัวหน้าจอ → รายชื่อ → ห้องคุย · ข้อความใหม่เด้งแจ้งเตือนเข้าเครื่องเหมือนแจ้งเตือนอื่น */
let dmPeer = '';
const dmOpen = () => !!dmPeer && $('modal').classList.contains('open') && !!$('dmThread');
const dmTime = (d: Date) => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', hour12: false });
const dmDay = (d: Date) => { const t = new Date(), y = new Date(t.getTime() - 86400000), k = x => x.toLocaleDateString('sv');
  return k(d) === k(t) ? 'วันนี้' : k(d) === k(y) ? 'เมื่อวาน' : d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
async function openDm(peer = '') {
  if (!isStaff(currentUser)) return;
  dmPeer = peer;
  if (peer) return renderDmThread();
  let d;
  try { d = await api('/dm'); } catch (e) { toast(e.message); return; }
  const last = Object.fromEntries(d.peers.map(p => [p.id, p]));
  const people = Object.values(users).filter(x => x.role !== 'customer' && !x.removed && x.id !== currentUser.id)
    .sort((a, b) => (last[b.id] ? new Date(last[b.id].at).getTime() : 0) - (last[a.id] ? new Date(last[a.id].at).getTime() : 0) || a.name.localeCompare(b.name));
  // รายชื่อแบบไลน์: รูปกลม · ชื่อ · ข้อความล่าสุด · เวลา · ตัวเลขสีเขียวถ้ายังไม่อ่าน
  const item = x => { const p = last[x.id];
    return `<button class="dm-li" onclick="openDm('${x.id}')">${avatarHtml(x, 46)}<div class="dm-li-m"><b>${esc(x.name)}</b><small>${p ? `${p.mine ? 'คุณ: ' : ''}${esc(dmPrev(p.text).replace(/\s+/g, ' ').slice(0, 44))}` : (ROLE_LABEL[x.role] || '')}</small></div>
      <div class="dm-li-r">${p ? `<time>${new Date(p.at).toLocaleDateString('sv') === new Date().toLocaleDateString('sv') ? dmTime(new Date(p.at)) : dmDay(new Date(p.at))}</time>` : ''}${p?.unread ? `<i class="dm-badge">${p.unread}</i>` : ''}</div></button>`; };
  openModal(`<div class="dm-full"><div class="dm-head"><h3>${ic('chat', 22, 2)} แชท</h3><span class="sp"></span><button class="dm-x" onclick="closeModal()" aria-label="ปิด">${ic('x', 22, 2.2)}</button></div>
    <div class="dm-list">${people.map(item).join('') || empty('ยังไม่มีทีมงานคนอื่น', 'team')}</div></div>`);
}
let dmDraft = '';
async function renderDmThread(keepDraft = false) {
  let d;
  try { d = await api(`/dm/${encodeURIComponent(dmPeer)}`); } catch (e) { toast(e.message); return; }
  const x = users[dmPeer];
  const box = $('dmMsgs'), atEnd = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  // บับเบิลแบบไลน์: ของเรา = เขียว ชิดขวา · ของอีกฝ่าย = ขาว ชิดซ้าย + รูปกลม · เวลาอยู่ข้างบับเบิล · คั่นวันด้วยป้ายกลาง · "อ่านแล้ว" ใต้ข้อความของเราที่อีกฝ่ายเปิดอ่านแล้ว
  let day = '', prev = null;
  const msgs = d.messages.map((m, i) => {
    const at = new Date(m.at), dk = at.toLocaleDateString('sv'), sep = dk !== day ? `<div class="dm-day"><span>${dmDay(at)}</span></div>` : ''; day = dk;
    const first = !prev || prev.mine !== m.mine || dk !== new Date(prev.at).toLocaleDateString('sv'); prev = m;
    const lastMine = m.mine && m.read && !d.messages.slice(i + 1).some(n => n.mine && n.read);
    return sep + `<div class="dm-row ${m.mine ? 'me' : ''}">${!m.mine ? (first ? avatarHtml(x, 34) : '<span class="dm-sp"></span>') : ''}<div class="dm-b${DM_MEDIA.test(m.text) ? ' media' : ''}">${dmBody(m.text)}</div><div class="dm-t">${lastMine ? 'อ่านแล้ว<br>' : ''}${dmTime(at)}${m.mine ? `<br><button type="button" class="dm-un" onclick="dmUnsend('${m.id}')">ยกเลิกส่ง</button>` : ''}</div></div>`; }).join('')
    || `<div class="dm-empty">${avatarHtml(x, 64)}<b>${esc(x?.name || '')}</b><small>ยังไม่มีข้อความ — พิมพ์ข้อความแรกได้เลย</small></div>`;
  if (keepDraft && $('dmThread')) { $('dmMsgs').innerHTML = msgs; if (atEnd) $('dmMsgs').scrollTop = $('dmMsgs').scrollHeight; return; }
  openModal(`<div class="dm-wrap dm-full" id="dmThread"><div class="dm-head"><button class="dm-x" onclick="openDm()" aria-label="กลับไปรายชื่อแชท">${ic('back', 22, 2.2)}</button>${avatarHtml(x, 38)}<div class="dm-hm"><b>${esc(x?.name || '')}</b><small>${ROLE_LABEL[x?.role] || ''}${x?.team && teams[x.team] ? ' · ' + teams[x.team] : ''}</small></div><button class="dm-x" onclick="closeModal()" aria-label="ปิดแชท">${ic('x', 22, 2.2)}</button></div>
    <div class="dm-msgs" id="dmMsgs">${msgs}</div>
    <div class="dm-err" id="dmErr" role="alert"></div>
    <div class="dm-bar" id="dmBar"><input type="file" id="dmFile" accept="image/*" hidden onchange="dmPickImage(this)">
    <button class="dm-tool" onclick="$('dmFile').click()" aria-label="ส่งรูปภาพ" title="ส่งรูปภาพ">${ic('camera', 24, 1.9)}</button><input type="file" id="dmDoc" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" hidden onchange="dmPickFile(this)"><button class="dm-tool" onclick="$('dmDoc').click()" aria-label="ส่งไฟล์" title="ส่งไฟล์ (PDF, Word, Excel, ZIP ไม่เกิน 2.5 MB)">${ic('link', 24, 1.9)}</button>${ocrBtn('dmText', 'dm-tool')}
    <textarea id="dmText" rows="1" placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,110)+'px'" enterkeyhint="send" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();sendDm()}">${esc(dmDraft)}</textarea>
    <button class="dm-tool" onclick="dmRecStart()" aria-label="ส่งข้อความเสียง" title="ส่งข้อความเสียง">${ic('mic', 24, 1.9)}</button>
    <button class="dm-send" onclick="sendDm()" aria-label="ส่ง">${ic('send', 20, 2)}</button></div>
    <div class="dm-recbar" id="dmRecBar" hidden><span class="dm-recdot"></span><b id="dmRecT">0:00</b><small>กำลังอัดเสียง…</small><span class="sp"></span><button class="btn" onclick="dmRecStop(true)">ยกเลิก</button><button class="dm-send" onclick="dmRecStop(false)" aria-label="ส่งเสียง">${ic('send', 20, 2)}</button></div></div>`);
  $('dmMsgs').scrollTop = $('dmMsgs').scrollHeight;
  loadState().then(() => { if (!dmOpen()) renderAll(); }, () => {});
}
async function dmUnsend(id: string) {
  if (!confirm('ยกเลิกการส่งข้อความนี้? อีกฝ่ายจะไม่เห็นข้อความนี้อีก')) return;
  try { await api('/dm/unsend', { id }); await renderDmThread(true); } catch (e) { toast(e.message); }
}
/* ข้อความรูป/เสียงในแชทส่วนตัว: ข้อความเก็บเป็นตัวอ้างอิง [[img:รหัส]] / [[aud:รหัส]] */
const DM_MEDIA = /^\[\[(img|aud):(dm:[ma]:[0-9a-f]{12})\]\]$/;
const DM_FILE = /^\[\[file:(dm:f:[0-9a-f]{12}):([^\[\]\n]{1,80})\]\]$/;
const dmPrev = (t: string) => { const f = DM_FILE.exec(t); if (f) return '📎 ' + f[2]; const m = DM_MEDIA.exec(t); return m ? (m[1] === 'img' ? '📷 รูปภาพ' : '🎤 ข้อความเสียง') : t; };
function dmBody(text: string) {
  const f = DM_FILE.exec(text);
  if (f) return `<a class="dm-file" href="/api/photos/${encodeURIComponent(f[1])}?name=${encodeURIComponent(f[2])}" download>${ic('doc', 22, 1.8)}<span>${esc(f[2])}</span></a>`;
  const m = DM_MEDIA.exec(text);
  if (!m) return esc(text).replace(/\n/g, '<br>');
  const url = `/api/photos/${encodeURIComponent(m[2])}`;
  return m[1] === 'img' ? `<img class="dm-img" src="${url}" alt="รูปภาพ" loading="lazy" onclick="dmZoom(this.src)">` : `<audio class="dm-aud" controls preload="metadata" src="${url}"></audio>`;
}
function dmZoom(src: string) { $('lbImg').src = src; $('lightbox').classList.add('open'); syncHistory(); lbOcrBtn(); }
async function dmSendMedia(body: Record<string, any>) {
  try { await api('/dm', { to: dmPeer, ...body }); $('dmErr').textContent = ''; }
  catch (e) { $('dmErr').textContent = e.message === 'invalid_audio' ? 'ไฟล์เสียงนี้ส่งไม่ได้' : e.message === 'invalid_image' ? 'ไฟล์รูปนี้ส่งไม่ได้' : e.message === 'invalid_file' ? 'ไฟล์นี้ส่งไม่ได้ (ชนิดไม่รองรับหรือใหญ่เกินไป)' : e.message; return; }
  await renderDmThread(true);
}
async function dmPickImage(input: HTMLInputElement) {
  const f = input.files?.[0]; input.value = '';
  if (!f) return;
  let id = '';
  try { id = await compressPhoto(f, 1280, 0.72); } catch { $('dmErr').textContent = 'เปิดไฟล์รูปนี้ไม่ได้'; return; }
  const data = PHOTOS[id]; delete PHOTOS[id];
  $('dmErr').textContent = 'กำลังส่งรูป…';
  await dmSendMedia({ image: data });
}
async function dmPickFile(input: HTMLInputElement) {
  const f = input.files?.[0]; input.value = '';
  if (!f) return;
  if (f.size > 2_500_000) { $('dmErr').textContent = 'ไฟล์ใหญ่เกิน 2.5 MB'; return; }
  const data: string = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ok(''); r.readAsDataURL(f); });
  const type = f.type || ({ pdf: 'application/pdf', csv: 'text/csv', txt: 'text/plain', zip: 'application/zip', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })[f.name.split('.').pop()?.toLowerCase() || ''] || '';
  if (!data || !type) { $('dmErr').textContent = 'ส่งไฟล์ชนิดนี้ไม่ได้ (รับ PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP)'; return; }
  $('dmErr').textContent = 'กำลังส่งไฟล์…';
  await dmSendMedia({ file: data.replace(/^data:[^;,]*/, 'data:' + type), name: f.name });
}
let dmRec: any = null;
const dmClock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
async function dmRecStart() {
  if (dmRec) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { $('dmErr').textContent = 'เบราว์เซอร์นี้อัดเสียงไม่ได้'; return; }
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { $('dmErr').textContent = voiceErr((e as any)?.name); return; }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined), chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const st = { rec, t0: Date.now(), cancel: false, timer: 0 as any };
  st.timer = setInterval(() => {
    const el = $('dmRecT');
    if (!el) { dmRecStop(true); return; }   // ปิดหน้าแชทระหว่างอัด = ยกเลิก
    const ms = Date.now() - st.t0; el.textContent = dmClock(ms);
    if (ms >= 120000) dmRecStop(false);       // ยาวสุด 2 นาที
  }, 250);
  rec.onstop = async () => {
    clearInterval(st.timer); stream.getTracks().forEach(t => t.stop());
    const ms = Date.now() - st.t0; dmRec = null;
    if ($('dmBar')) { $('dmBar').hidden = false; $('dmRecBar').hidden = true; }
    if (st.cancel || ms < 700 || !chunks.length) return;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
    const data: string = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(blob); });
    $('dmErr') && ($('dmErr').textContent = 'กำลังส่งเสียง…');
    await dmSendMedia({ audio: data });   // dataURL ที่ได้จาก FileReader อยู่ในรูปแบบ data:audio/…;base64,… ที่เซิร์ฟเวอร์รับได้อยู่แล้ว
  };
  dmRec = st; rec.start();
  $('dmBar').hidden = true; $('dmRecBar').hidden = false; $('dmRecT').textContent = '0:00';
}
function dmRecStop(cancel: boolean) { if (!dmRec) return; dmRec.cancel = cancel; try { dmRec.rec.state !== 'inactive' && dmRec.rec.stop(); } catch { /* หยุดไปแล้ว */ } }
async function sendDm() {
  const el = $('dmText'), text = el.value.trim();
  if (!text) return;
  el.disabled = true;
  try { await api('/dm', { to: dmPeer, text }); } catch (e) { el.disabled = false; $('dmErr').textContent = e.message; return; }
  el.disabled = false; el.value = ''; el.style.height = 'auto'; dmDraft = ''; $('dmErr').textContent = '';
  await renderDmThread(true); el.focus();
}
function dmRefresh() {
  if (dmOpen()) { dmDraft = $('dmText')?.value || ''; renderDmThread(true); }
}
/* เข้าใช้ครั้งแรกบนเครื่องนี้: ชวนเปิดแจ้งเตือนเข้าเครื่อง (เด้งแม้ปิดหน้าจอ/ปิดเว็บ) — ถามครั้งเดียวต่อเครื่อง กด "ไว้ทีหลัง" แล้วไม่ถามซ้ำ (เปิดเองได้ที่ตั้งค่า) */
const pushBanTap = () => (isIOS() && !isStandalone() ? offerPush(true) : enablePush());
async function offerPush(force = false) {
  try {
    const asked = +(localStorage.getItem('pushAsked') || 0);   // เวลาที่กด "ไว้ทีหลัง" — ถามใหม่ได้หลังผ่านไป 1 วัน (ช่างมักเผลอกดข้าม)
    if (!currentUser || (!force && asked && Date.now() - asked < 86400000) || $('modal').classList.contains('open')) return;
    const needInstall = isIOS() && !isStandalone();   // iPhone/iPad เปิดแจ้งเตือนได้เฉพาะเว็บที่เพิ่มลงหน้าจอโฮม
    if (!needInstall && (!pushCapable() || (await pushStatus()) !== 'off')) return;
    openModal(`<div class="mh"><h3>${ic('bell', 20, 2)} เปิดแจ้งเตือนเข้าเครื่อง</h3>${xbtn()}</div>
      <p class="hint" style="margin:0 0 12px">งานใหม่ มอบหมาย และแชท จะเด้งที่เครื่องนี้ทันที <b>แม้ปิดหน้าจอหรือปิดเว็บอยู่</b> (ทั้งมือถือและคอมพิวเตอร์)${needInstall ? '<br><br>iPhone/iPad: กดปุ่มแชร์ → <b>เพิ่มลงหน้าจอโฮม</b> แล้วเปิดจากไอคอนนั้น จึงจะเปิดแจ้งเตือนได้' : ''}</p>
      <div class="row end"><button class="btn" onclick="localStorage.setItem('pushAsked',Date.now());closeModal()">ไว้ทีหลัง</button>${needInstall ? '' : `<button class="btn primary" onclick="closeModal();enablePush()">${ic('bell', 16, 2)}เปิดแจ้งเตือน</button>`}</div>`);
  } catch {}
}
/* แตะแจ้งเตือน → เปิดงานนั้น: เปิดหน้าใหม่ด้วย ?open=รหัสงาน หรือหน้าที่เปิดอยู่ได้รับข้อความจาก service worker */
function openFromUrl(url: string) {
  const dmWith = new URL(url, location.href).searchParams.get('dm');
  if (dmWith && currentUser && isStaff(currentUser)) { closeModal(); openDm(dmWith); return; }
  const id = new URL(url, location.href).searchParams.get('open');
  if (id === 'me' && currentUser) { closeModal(); goTab('me'); return; }
  if (id && currentUser && tickets.some(t => t.id === id)) { closeModal(); openTicket(id); }
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'open') loadState().then(() => { renderAll(); openFromUrl(e.data.url); }, () => openFromUrl(e.data.url)); });
// แจ้งเตือนแชทขึ้นต้นด้วย "ข้อความใหม่" (ตั้งที่ backend/server.js ตอนส่งความเห็น)
const isChat = n => n.title.startsWith('ข้อความใหม่');
function openNotifs() {
  const list = myNotifs();
  const row = n => `<button class="trow notif-r ${n.read ? '' : 'unread'}" onclick="openNotif('${n.id}')"><span class="sdot ${n.read ? '' : 'd-new'}" aria-hidden="true"></span>
      <div class="tr-m"><b>${esc(n.title)}</b><small>${esc(n.body)} · ${ago(n.at)}</small></div>${ic('right', 16, 2)}</button>`;
  const chat = list.filter(isChat), jobs = list.filter(n => !isChat(n)), cur = (notifTab === 'job' ? jobs : chat).sort((a, b) => a.read - b.read);   // ยังไม่อ่านขึ้นก่อน (เรียงตามเวลาในแต่ละกลุ่ม)
  const unread = arr => arr.filter(n => !n.read).length || null;
  openModal(`<div class="mh notif-pop"><h3>การแจ้งเตือน</h3>${xbtn()}</div>
    <div class="tbar">${textTabs([['chat', 'แชท', unread(chat)], ['job', 'งาน', unread(jobs)]], notifTab === 'job' ? 'job' : 'chat', 'setNotifTab')}</div>
    ${cur.length ? `<div class="list dense">${cur.map(row).join('')}</div>` : empty(notifTab === 'job' ? 'ยังไม่มีแจ้งเตือนงาน' : 'ยังไม่มีแจ้งเตือนแชท', 'bell')}
    ${cur.some(n => !n.read) ? `<div class="row end"><button class="btn link" onclick="markTabRead()">อ่านแล้วในแท็บนี้</button></div>` : ''}`);
}
/* ตั้งค่าแจ้งเตือนเข้าเครื่อง (เปิด/ปิด/ทดสอบ/วิธีแก้ไม่ขึ้น) — อยู่ในหน้า "ฉัน" ไม่ปนกับรายการแจ้งเตือน */
function openPushSettings() {
  openModal(`<div class="mh"><h3>${ic('bell', 20, 2)} ตั้งค่าการแจ้งเตือน</h3>${xbtn()}</div>
    <p class="hint" style="margin:0 0 8px">เด้งเตือนงานและข้อความบนเครื่องนี้ แม้ปิดหน้าเว็บอยู่ (ต้องเปิดแยกในแต่ละเครื่อง)</p>
    <div id="pushBox"></div>`);
  renderPushBox();
}
let notifTab = 'chat';   // แท็บในหน้าการแจ้งเตือน: แชท · งาน
function setNotifTab(k) { notifTab = k; openNotifs(); }
function openNotif(id) {
  const n = notifs.find(x => x.id === id && x.to === currentUser?.id); if (!n) return;
  n.read = true; api('/notifications/read', { id }).catch(() => {}); closeModal();
  if (n.go === 'linecases') { closeModal(); lineView = 'new'; goTab('line'); return; } if (n.go?.startsWith('pay:')) { closeModal(); openPayReport(n.go.slice(4)); return; } if (n.go?.startsWith('pj:')) { closeModal(); openProject(n.go.slice(3)); return; } if (n.go?.startsWith('dev:')) { closeModal(); openDevicesOf(n.go.slice(4)); return; } if (n.go?.startsWith('dm:')) { closeModal(); openDm(n.go.slice(3)); } else if (n.go) goTab(n.go); else renderAll();
  if (n.ticketId) openTicket(n.ticketId);
}
// อ่านเฉพาะแท็บที่เปิดอยู่ (แชทหรืองาน) — ทีละรายการ เพราะ server อ่านได้ทีละ id หรือทั้งหมด
function markTabRead() {
  const want = notifTab !== 'job', unread = myNotifs().filter(n => !n.read && isChat(n) === want);
  Promise.all(unread.map(n => api('/notifications/read', { id: n.id }))).then(loadState).then(() => { renderAll(); openNotifs(); }, () => {});
}

