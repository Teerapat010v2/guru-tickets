/* ทำงานในหน้า chat.line.biz: ดักตอนหน้าเว็บ "ส่งข้อความ" สำเร็จ แล้วส่งต่อให้ relay.js
   shortcut: LINE ไม่มีเอกสารของคำสั่งส่งในหน้านี้ จับจากรูปแบบ POST .../chats/<id>/... ที่มี {type:'text', text} · ถ้า LINE เปลี่ยนต้องแก้ตรงนี้ */
(function () {
  const pick = (url, body) => {
    const m = /\/chats\/([A-Za-z0-9]{10,64})\//.exec(String(url)); if (!m || typeof body !== 'string') return null;
    try { const d = JSON.parse(body), x = d.message || d; return x.type === 'text' && typeof x.text === 'string' && x.text.trim() ? { chat: m[1], text: x.text } : null; } catch { return null; }
  };
  const emit = r => window.postMessage({ guruOA: r }, location.origin);
  /* ชั่วคราว จนกว่าจะยืนยันรูปแบบคำสั่งส่งของจริง: ส่งเฉพาะที่อยู่ (ซ่อนรหัส) กับชื่อช่อง ไม่มีเนื้อข้อความ */
  const keys = v => Object.keys(v).map(k => k + (k === 'type' ? '=' + String(v[k]).slice(0, 20) : v[k] && typeof v[k] === 'object' ? ':{' + Object.keys(v[k]).join(',') + '}' : '')).join(',');
  const diag = (url, body) => {
    let shape = typeof body;
    try { shape = '{' + keys(JSON.parse(body)) + '}'; } catch { shape = body?.constructor?.name || shape; }
    try { window.postMessage({ guruDiag: new URL(url, location.origin).pathname.replace(/[A-Za-z0-9_-]{16,}|\d{5,}/g, '{id}') + ' ' + shape }, location.origin); } catch { /* ไม่ให้กระทบการส่งของ LINE */ }
  };
  const f = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input?.url || String(input), method = String(init?.method || input?.method || 'GET').toUpperCase();
    const r = method === 'POST' ? pick(url, init?.body) : null;
    if (method !== 'GET' && !r) diag(url, init?.body);
    const p = f.apply(this, arguments);
    if (r) p.then(res => { if (res.ok) emit(r); }, () => {});
    return p;
  };
  const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) { this._guru = String(method).toUpperCase() === 'POST' ? url : null; return open.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (body) {
    const r = this._guru ? pick(this._guru, body) : null;
    if (this._guru && !r) diag(this._guru, body);
    if (r) this.addEventListener('load', () => { if (this.status >= 200 && this.status < 300) emit(r); });
    return send.apply(this, arguments);
  };
})();
