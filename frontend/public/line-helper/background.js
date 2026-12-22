/* ส่งด้วยคุกกี้เข้าสู่ระบบของผู้ใช้เอง (host_permissions) */
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  fetch('https://guru-tickets.com/api/line-oa-reply', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat: m.chat, text: m.text }) })
    .then(async r => reply(r.ok ? await r.json() : { status: r.status }), () => reply({ status: 0 }));
  return true;
});
