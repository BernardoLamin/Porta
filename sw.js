// Porta — service worker: notificações push
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Se a conversa já está aberta e visível, não precisa avisar
    if (wins.some((w) => w.visibilityState === 'visible' && w.focused && d.room && w.url.includes('#' + d.room + '.'))) return;
    await self.registration.showNotification(d.title || 'Porta', {
      body: d.body || 'Nova mensagem',
      tag: d.tag || 'porta',
      renotify: true,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      data: { room: d.room },
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const room = e.notification.data && e.notification.data.room;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find((c) => room && c.url.includes('#' + room + '.')) || wins[0];
    if (w) { await w.focus(); if (room) w.postMessage({ open: room }); return; }
    await self.clients.openWindow('./?open=' + encodeURIComponent(room || ''));
  })());
});
