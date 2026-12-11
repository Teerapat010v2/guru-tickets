/* Service worker ของ Guru IT Service Desk — ใช้รับ "แจ้งเตือนเข้าเครื่อง" (Web Push) ตอนปิดหน้าเว็บอยู่ ไม่ทำแคชหรือทำงานออฟไลน์ */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  const chat = /^ข้อความ/.test(d.title || '');   // ข้อความจากลูกค้า/แชทส่วนตัว: แต่ละข้อความเป็นแจ้งเตือนแยก ค้างบนหน้าจอล็อกจนกว่าจะอ่าน
  e.waitUntil(self.registration.showNotification(d.title || 'Guru IT Service Desk', {
    body: d.body || '', icon: 'img/icon-192.png?v=2', badge: 'img/icon-192.png?v=2',
    vibrate: chat ? [250, 120, 250, 120, 250] : [200, 100, 200, 100, 200],   // มือถือสั่นให้รู้แม้ปิดเสียง
    requireInteraction: chat,                   // คอม: ค้างบนจอจนกว่าจะกด ไม่หายเองใน 5 วินาที
    timestamp: Date.now(),
    tag: chat ? undefined : d.tag || undefined, renotify: !chat && !!d.tag,          // งานเดียวกัน: แทนที่การแจ้งเตือนเดิม แต่ยังเด้ง/สั่นใหม่
    data: { url: d.url || '/' },
  }));
});

// แตะแจ้งเตือน: มีหน้าเว็บเปิดอยู่แล้วก็ดึงมาข้างหน้าและสั่งให้เปิดงาน · ไม่มีก็เปิดหน้าใหม่ที่ลิงก์ตรงงาน (?open=รหัสงาน)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin !== self.location.origin) continue;
      await c.focus(); c.postMessage({ type: 'open', url }); return;
    }
    await self.clients.openWindow(url);
  })());
});
