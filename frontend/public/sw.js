/* Service worker ของ Guru IT Service Desk — ใช้รับ "แจ้งเตือนเข้าเครื่อง" (Web Push) ตอนปิดหน้าเว็บอยู่ ไม่ทำแคชหรือทำงานออฟไลน์ */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Guru IT Service Desk', {
    body: d.body || '', icon: 'img/icon-192.png', badge: 'img/icon-192.png',
    vibrate: [200, 100, 200, 100, 200],   // มือถือสั่นให้รู้แม้ปิดเสียง
    tag: d.tag || undefined, renotify: !!d.tag,          // งานเดียวกัน: แทนที่การแจ้งเตือนเดิม แต่ยังเด้ง/สั่นใหม่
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
