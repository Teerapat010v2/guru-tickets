/* Guru LINE Chat Helper 1.2: เปิด chat.line.biz จากปุ่ม "เปิดแชท LINE" (ลิงก์มี #guru_q=ชื่อ)
   1) ถ้าเห็นชื่อในรายการแชทอยู่แล้ว → คลิกเปิดห้องนั้นเลย  2) ไม่เห็น → พิมพ์ชื่อในช่องค้นหา แล้วเปิดห้องที่ตรงชื่อ
   แสดงป้ายเล็ก ๆ มุมล่างขวาบอกผล · ไม่ส่งข้อมูลไปที่ไหน */
(function () {
  const KEY = 'guru_q=';
  const getQ = () => { const h = decodeURIComponent(location.hash || ''); const i = h.indexOf(KEY); return i >= 0 ? h.slice(i + KEY.length).trim() : ''; };
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  let badge;
  const say = (msg, ok) => {
    if (!document.body) return setTimeout(() => say(msg, ok), 300);
    if (!badge || !badge.isConnected) { badge = document.createElement('div'); badge.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:8px 14px;border-radius:10px;font:14px sans-serif;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25)'; document.body.appendChild(badge); }
    badge.style.background = ok ? '#06c755' : '#c4320f'; badge.textContent = 'Guru: ' + msg;
    clearTimeout(badge._t); badge._t = setTimeout(() => badge.remove(), 6000);
  };
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  /* หาห้องในรายการที่ชื่อตรง: องค์ประกอบล่างสุดที่ข้อความตรงกับชื่อ แล้วคลิกตัวมันและกล่องที่ห่ออยู่ */
  const findRoom = q => {
    const want = norm(q), hits = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length || !visible(el) || el.closest('input,textarea,header,nav')) continue;
      if (norm(el.textContent) === want) hits.push(el);
    }
    return hits;
  };
  const clickRoom = el => { const box = el.closest('a,[role="button"],[role="listitem"],li,[class*="item" i],[class*="chat" i]') || el; box.scrollIntoView({ block: 'center' }); for (const t of [box, el]) { t.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); t.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); t.click(); } };
  const findBox = () => [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].find(el => visible(el) && /ค้นหา|search/i.test([el.placeholder, el.getAttribute('aria-label'), el.getAttribute('name'), el.type].join(' ')));
  const typeInto = (el, v) => {
    el.focus();
    if (el.isContentEditable) { el.textContent = v; } else { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); }
    for (const ev of ['input', 'change']) el.dispatchEvent(new Event(ev, { bubbles: true }));
    for (const ev of ['keydown', 'keypress', 'keyup']) el.dispatchEvent(new KeyboardEvent(ev, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
  };
  function run() {
    const q = getQ(); if (!q) return;
    history.replaceState(null, '', location.pathname + location.search);
    say('กำลังหา "' + q + '"…', true);
    let n = 0, typed = false;
    const t = setInterval(() => {
      n++;
      const rooms = findRoom(q);
      if (rooms.length) { clearInterval(t); clickRoom(rooms[0]); say('เปิดแชท "' + q + '" แล้ว', true); return; }
      if (!typed && n >= 4) { const box = findBox(); if (box) { typeInto(box, q); typed = true; say('ค้นหา "' + q + '"…', true); } }
      if (n > 40) { clearInterval(t); say(typed ? 'ไม่พบห้องชื่อ "' + q + '"' : 'หาช่องค้นหาไม่เจอ — ส่งภาพหน้าจอให้ทีม IT', false); }
    }, 500);
  }
  run();
  window.addEventListener('hashchange', run);
})();
