/* Guru LINE Chat Helper: เมื่อเปิด chat.line.biz จากปุ่ม "เปิดแชท LINE" (ลิงก์มี #guru_q=ชื่อ)
   จะพิมพ์ชื่อลงช่องค้นหาของหน้าแชทให้ แล้วเปิดห้องแรกที่ตรงชื่อ (ถ้ามีห้องเดียว) · ไม่ส่งข้อมูลไปที่ไหน */
(function () {
  const KEY = 'guru_q=';
  const getQ = () => { const h = decodeURIComponent(location.hash || ''); const i = h.indexOf(KEY); return i >= 0 ? h.slice(i + KEY.length).trim() : ''; };
  const findBox = () => [...document.querySelectorAll('input')].find(el => el.offsetParent && /ค้นหา|search/i.test((el.placeholder || '') + (el.getAttribute('aria-label') || '')));
  const typeInto = (el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    el.focus(); set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
  };
  const openOnly = q => {   // ถ้าผลค้นหาเหลือห้องเดียวที่ชื่อตรง ให้เปิดห้องนั้นเลย
    const hits = [...document.querySelectorAll('a[href*="/chat/"]')].filter(a => a.offsetParent && a.innerText.includes(q));
    if (hits.length === 1) hits[0].click();
  };
  function run() {
    const q = getQ(); if (!q) return;
    let n = 0;
    const t = setInterval(() => {
      const box = findBox();
      if (box) { clearInterval(t); typeInto(box, q); setTimeout(() => openOnly(q), 1500); history.replaceState(null, '', location.pathname + location.search); }
      else if (++n > 40) clearInterval(t);   // รอสูงสุด ~20 วินาที
    }, 500);
  }
  run();
  window.addEventListener('hashchange', run);
})();
