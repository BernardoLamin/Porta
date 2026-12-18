// Porta — service worker: notificações push
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Se a conversa já está aberta e visível, não precisa avisar
    // Menção (@nome) avisa mesmo com a conversa aberta; mensagem comum não precisa avisar
    if (!d.mencao && wins.some((w) => w.visibilityState === 'visible' && w.focused && d.room && w.url.includes('#' + d.room + '.'))) return;
    await self.registration.showNotification(d.title || 'Porta', {
      body: d.body || 'Nova mensagem',
      tag: d.tag || 'porta',
      renotify: true,
      requireInteraction: !!d.mencao,
      vibrate: d.mencao ? [120, 60, 120] : undefined,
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

// Receber arquivos pelo menu Compartilhar do Android (app instalado)
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || !u.pathname.endsWith('/share-target')) return;
  e.respondWith((async () => {
    try {
      const fd = await e.request.formData();
      const c = await caches.open('porta-share');
      for (const k of await c.keys()) await c.delete(k);
      const files = fd.getAll('files').filter((f) => f && typeof f !== 'string');
      let i = 0;
      for (const f of files) {
        await c.put(new Request(`share/${i++}`), new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'arquivo') } }));
      }
      const text = [fd.get('title'), fd.get('text'), fd.get('url')].filter(Boolean).join('\n').trim();
      if (text) await c.put(new Request('share/text'), new Response(text));
    } catch (err) {}
    return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
  })());
});
