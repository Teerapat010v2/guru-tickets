/* รับข้อความที่ส่งแล้วจาก hook.js → ให้ background ส่งเข้า Guru Service Desk · แสดงผลมุมล่างซ้าย */
(function () {
  let badge;
  const say = (msg, ok) => {
    if (!badge?.isConnected) { badge = document.createElement('div'); badge.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;padding:8px 14px;border-radius:10px;font:14px sans-serif;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25)'; document.body.appendChild(badge); }
    badge.style.background = ok ? '#06c755' : '#c4320f'; badge.textContent = 'Guru: ' + msg;
    clearTimeout(badge._t); badge._t = setTimeout(() => badge.remove(), ok ? 4000 : 12000);
  };
  const WHY = { 401: 'ยังไม่ได้เข้าสู่ระบบ guru-tickets.com ในเบราว์เซอร์นี้', 404: 'ไม่พบทิกเก็ตที่เปิดอยู่ของแชทนี้ (ผูกห้องแชทในทิกเก็ตก่อน)' };
  let panel;
  const lines = [], proven = () => localStorage.getItem('guruOAok') === '1';
  window.addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.guruDiag && !proven()) {   // ยังไม่เคยบันทึกสำเร็จ: โชว์กล่องให้ถ่ายภาพส่งทีม IT
      lines.push(String(e.data.guruDiag)); if (lines.length > 6) lines.shift();
      if (!panel?.isConnected) { panel = document.createElement('pre'); panel.style.cssText = 'position:fixed;left:16px;bottom:64px;z-index:2147483647;max-width:640px;margin:0;padding:10px 12px;border-radius:8px;background:#111;color:#fff;font:12px/1.5 monospace;white-space:pre-wrap;word-break:break-all;pointer-events:none'; document.body.appendChild(panel); }
      panel.textContent = 'Guru ตัวตรวจ — ถ้าส่งแล้วไม่มีป้ายเขียว ถ่ายภาพกล่องนี้\n' + lines.join('\n');
    }
    if (!e.data?.guruOA) return;
    chrome.runtime.sendMessage(e.data.guruOA, r => { if (r?.ticketId) { localStorage.setItem('guruOAok', '1'); panel?.remove(); } say(r?.ticketId ? 'บันทึกลง ' + r.ticketId + ' แล้ว' : 'ยังไม่ได้บันทึก: ' + (WHY[r?.status] || 'ติดต่อระบบไม่ได้') + ' — บันทึกในทิกเก็ตเอง', !!r?.ticketId); });
  });
  say('ตัวอ่านพร้อม', true);
})();
