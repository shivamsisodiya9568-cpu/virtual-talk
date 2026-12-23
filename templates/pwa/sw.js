/* Virtual Talk 2.0 Service Worker (PWA + Safe Static Caching + Web Push) */
const CACHE_VERSION = 'vt-pwa-v2';
const OFFLINE_URL = '/offline/';

const SAFE_PRECACHE_URLS = [
  OFFLINE_URL,
  '/static/css/virtual_talk.css',
  '/static/js/vt_motion.js',
  '/static/icons/vt-icon.svg',
  '/static/icons/vt-logo-full.svg',
  '/static/icons/icon-192x192.png',
  '/static/icons/icon-512x512.png',
  '/static/icons/favicon-32x32.png',
];

const SENSITIVE_PREFIXES = [
  '/accounts/',
  '/messages/',
  '/friends/',
  '/notifications/',
  '/rooms/',
  '/admin/',
  '/dashboard/',
  '/discover/',
  '/settings/',
  '/api/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(SAFE_PRECACHE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never cache private/authenticated routes or APIs
  if (SENSITIVE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    if (req.mode === 'navigate') {
      event.respondWith(
        fetch(req).catch(() => caches.match(OFFLINE_URL))
      );
    }
    return;
  }

  // Safe static assets: stale-while-revalidate / cache-first
  if (url.pathname.startsWith('/static/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req).then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // Public page navigation: network-first with offline fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match(OFFLINE_URL))
    );
  }
});

/* Web Push Notifications */
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Virtual Talk',
    body: 'You have a new update.',
    url: '/notifications/',
  };
  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch (_) {
      payload.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/static/icons/icon-192x192.png',
      badge: '/static/icons/favicon-48x48.png',
      data: { url: payload.url || '/notifications/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/notifications/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
