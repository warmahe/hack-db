// public/sw.js
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'TEST_NOTIFICATION') {
    setTimeout(() => {
      self.registration.showNotification('Test Notification', {
        body: 'This is your 1-minute test notification!',
        icon: '/favicon.ico',
        vibrate: [100, 50, 100],
      });
    }, 60000);
  }
});

// Listener to handle incoming push alerts from the background
self.addEventListener('push', (event) => {
  let data = { title: 'Upcoming Deadline', body: 'A tracked milestone is closing soon.' };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: 'Upcoming Deadline', body: event.data.text() };
    }
  }

  const options = {
    body: data.body,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Opens the event link when the user clicks the notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clientList) => {
      const targetUrl = event.notification.data?.url || '/';
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});