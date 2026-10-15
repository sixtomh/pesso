// ==================== PESSO SERVICE WORKER ====================
// Cache Name with Version
const CACHE_NAME = 'pesso-v1.3.7';
const STATIC_CACHE = 'pesso-static-v1.3.7';
const DYNAMIC_CACHE = 'pesso-dynamic-v1.3.7';

// Assets to cache on install (relative paths for portability)
const STATIC_ASSETS = [
  './',
  'index.html',
  'goals.html',
  'alerts.html',
  'profile.html',
  'login.html',
  'style.css',
  'style.css?v=1.3.7',
  'app.js',
  'app.js?v=1.3.7',
  'manifest.json',
  'assets/icons/favicon.png',
  'assets/icons/icon-152.png',
  'assets/icons/icon-180.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  // External resources
  'https://unpkg.com/ionicons@5.0.0/dist/ionicons/ionicons.js',
  'https://fonts.googleapis.com/css2?family=Varela+Round&display=swap'
];

// Install Event - Cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing Pesso Service Worker v1.3.7...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(async (cache) => {
        console.log('[SW] Caching static assets');
        for (const asset of STATIC_ASSETS) {
          try {
            await cache.add(asset);
          } catch (err) {
            console.warn('[SW] Non-critical cache skip for asset:', asset);
          }
        }
      })
      .then(() => {
        console.log('[SW] Static assets cached successfully');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Error caching static assets:', error);
        return self.skipWaiting();
      })
  );
});

// Activate Event - Clean old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Pesso Service Worker v1.3.7...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            // Delete old caches
            if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('[SW] Service Worker activated');
        return self.clients.claim();
      })
  );
});

// Fetch Event - Serve from cache or network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension requests
  if (url.protocol === 'chrome-extension:') {
    return;
  }

  const isHtml = request.mode === 'navigate' ||
    (request.headers.get('accept') && request.headers.get('accept').includes('text/html')) ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/');

  // Network First for HTML navigation to ensure users always receive latest app structure
  if (isHtml) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then((cachedResponse) => {
            return cachedResponse || caches.match('index.html') || caches.match('./');
          });
        })
    );
    return;
  }

  // Strategy: Cache First for static assets, Network First for dynamic
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        // Return cached version if available
        if (cachedResponse) {
          // Update cache in background (stale-while-revalidate)
          fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                const responseClone = networkResponse.clone();
                caches.open(DYNAMIC_CACHE)
                  .then((cache) => {
                    cache.put(request, responseClone);
                  });
              }
            })
            .catch(() => {
              // Network failed, but we have cached version
            });
          
          return cachedResponse;
        }

        // Not in cache, fetch from network
        return fetch(request)
          .then((networkResponse) => {
            // Don't cache non-successful responses
            if (!networkResponse || networkResponse.status !== 200) {
              return networkResponse;
            }

            // Clone response to cache it
            const responseClone = networkResponse.clone();
            
            // Determine which cache to use
            const cacheToUse = isStaticAsset(url) ? STATIC_CACHE : DYNAMIC_CACHE;
            
            caches.open(cacheToUse)
              .then((cache) => {
                cache.put(request, responseClone);
              });

            return networkResponse;
          })
          .catch((error) => {
            console.error('[SW] Fetch failed:', error);
            
            // Return offline fallback for HTML pages
            const acceptHeader = request.headers.get('accept');
            if (acceptHeader && acceptHeader.includes('text/html')) {
              return caches.match('index.html') || caches.match('./');
            }
            
            throw error;
          });
      })
  );
});

// Helper function to check if URL is a static asset
function isStaticAsset(url) {
  const staticExtensions = ['.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2'];
  return staticExtensions.some(ext => url.pathname.endsWith(ext));
}

// Background Sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-transactions') {
    console.log('[SW] Syncing transactions...');
    event.waitUntil(syncTransactions());
  }
});

// Push Notifications
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: 'assets/icons/icon-192.png',
      badge: 'assets/icons/icon-72.png',
      vibrate: [100, 50, 100],
      data: {
        url: data.url || 'index.html'
      },
      actions: [
        {
          action: 'open',
          title: 'Open Pesso'
        },
        {
          action: 'close',
          title: 'Close'
        }
      ]
    };

    event.waitUntil(
      self.registration.showNotification('Pesso', options)
    );
  }
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      clients.openWindow(event.notification.data.url)
    );
  }
});

// Message handler from main thread
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  
  if (event.data === 'getVersion') {
    event.ports[0].postMessage(CACHE_NAME);
  }
});

// Helper: Sync transactions
async function syncTransactions() {
  console.log('[SW] Transactions synced');
  return Promise.resolve();
}

// Periodic background sync
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'update-data') {
    console.log('[SW] Periodic sync triggered');
    event.waitUntil(updateData());
  }
});

async function updateData() {
  console.log('[SW] Data updated in background');
  return Promise.resolve();
}

console.log('[SW] Pesso Service Worker v1.3.7 loaded');