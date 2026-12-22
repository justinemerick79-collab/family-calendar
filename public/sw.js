// Lets the app open without wifi. Pages come from the network first; the saved copy is only the fallback.
const CACHE = 'app';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function saveApp(response) {
  const html = await response.clone().text();
  // Not this app (a wifi login page, for example): do not keep it.
  if (!response.ok || response.redirected || !html.includes('/assets/index-')) return;
  const cache = await caches.open(CACHE);
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  // The page is saved only once all its files are, so the saved copy always works.
  await Promise.all(files.map(async (file) => (await cache.match(file)) || cache.add(file)));
  await cache.put('/', response);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/assets/') && !files.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Leave Google, Firebase and the sign-in pages (/__/) alone.
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          event.waitUntil(saveApp(response.clone()).catch(() => {}));
          return response;
        } catch (error) {
          const saved = await (await caches.open(CACHE)).match('/');
          if (saved) return saved;
          throw error;
        }
      })(),
    );
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(url.pathname)) || fetch(request))());
  }
});

// The first visit's page was loaded before this worker existed, so the app asks for it to be saved.
self.addEventListener('message', (event) => {
  if (event.data === 'save') event.waitUntil(fetch('/', { cache: 'no-store' }).then(saveApp).catch(() => {}));
});
