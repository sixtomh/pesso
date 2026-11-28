// ==================== PESSO SERVICE WORKER ====================
// Cache Name with Version
const CACHE_NAME = 'pesso-v1';
const STATIC_CACHE = 'pesso-static-v1';
const DYNAMIC_CACHE = 'pesso-dynamic-v1';

// Assets to cache on install
const STATIC_ASSETS = [
  './',
  'index.html',
  'login.html',
  'profile.html',
  'transfer.html',
  'style.css',
  'app.js',
  'goals.js',
  'alerts.js',
  'transfer.js',
  'favicon.ico',
  'manifest.json',
  'assets/icons/favicon.png',
  'assets/icons/icon-72.png',
  'assets/icons/icon-96.png',
  'assets/icons/icon-128.png',
  'assets/icons/icon-144.png',
  'assets/icons/icon-152.png',
  'assets/icons/icon-180.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-384.png',
  'assets/icons/icon-512.png'
];

// Install Event - Cache static assets
self.addEventListener('install', (event) => {
  console.log(`[SW] Installing Pesso Service Worker ${CACHE_NAME}...`);
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(async (cache) => {
        console.log('[SW] Caching static assets');
        for (const asset of STATIC_ASSETS) {
          try {
            await cache.add(asset);
          } catch (err) {
            console.warn('[SW] Could not pre-cache asset:', asset, err);
          }
        }
      })
      .then(() => {
        console.log('[SW] Static assets cached successfully');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Error caching static assets:', error);
      })
  );
});

// Activate Event - Clean old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Pesso Service Worker...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cache) => {
            // Delete old caches
            if (cache !== STATIC_CACHE && cache !== DYNAMIC_CACHE) {
              console.log('[SW] Deleting old cache:', cache);
              return caches.delete(cache);
            }
          })
        );
      })
      .then(() => {
        console.log('[SW] Claiming clients');
        return self.clients.claim();
      })
  );
});

// Fetch Event - Network First for HTML, Cache First for assets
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

  // Strategy: Network First for HTML documents (always get fresh UI when connected)
  const acceptHeader = request.headers.get('accept') || '';
  if (acceptHeader.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request, { ignoreSearch: true })
            .then((cached) => cached || caches.match('index.html', { ignoreSearch: true }));
        })
    );
    return;
  }

  // Strategy: Cache First for static assets, Network First for dynamic
  event.respondWith(
    caches.match(request, { ignoreSearch: true })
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

// Push Notifications (preparado para futuro)
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: 'assets/icons/icon-192.png',
      badge: 'assets/icons/icon-72.png',
      vibrate: [100, 50, 100],
      data: {
        url: data.url || '/'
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
    const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || 'index.html';
    if (self.clients && typeof self.clients.openWindow === 'function') {
      event.waitUntil(
        self.clients.openWindow(targetUrl)
      );
    }
  }
});

// Message handler from main thread
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  
  if (event.data === 'getVersion' && event.ports && event.ports[0]) {
    event.ports[0].postMessage(CACHE_NAME);
  }
});

// Helper: Sync transactions (placeholder for future implementation)
async function syncTransactions() {
  // Implementar sincronización de transacciones pendientes
  console.log('[SW] Transactions synced');
  return Promise.resolve();
}

// Periodic background sync (preparado para futuro)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'update-data') {
    console.log('[SW] Periodic sync triggered');
    event.waitUntil(updateData());
  }
});

async function updateData() {
  // Actualizar datos en segundo plano
  console.log('[SW] Data updated in background');
  return Promise.resolve();
}

console.log('[SW] Pesso Service Worker loaded');