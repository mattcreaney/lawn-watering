/* Service worker: shows the daily lawn status pushed by the GitHub Action
   in lawn-watering-data, and opens the app when the notification is tapped.
   Every push must show a notification: Safari revokes permission otherwise. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Lawn watering', {
    body: d.body || 'Open the app for today’s watering advice.',
    icon: 'apple-touch-icon.png', badge: 'icon-192.png', tag: 'daily-status',
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) return w.focus();
    return self.clients.openWindow(url);
  }));
});
