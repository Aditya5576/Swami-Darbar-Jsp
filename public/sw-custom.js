/**
 * Service Worker Extension for Shree Swami Samarth Seva Kendra PWA
 * Handles Periodic Background Sync, Notification Triggers, and notification click navigation.
 * Reads user preferences from IndexedDB (swami_notif_prefs_v1) so background reminders
 * strictly respect opt-in status, preferred local time, preferred language, and daily deduplication.
 */

const NOTIF_PREFS_DB = 'swami_notif_prefs_v1';
const NOTIF_PREFS_STORE = 'prefs';
const NOTIF_PREFS_KEY = 'daily';

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function openNotifPrefsDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(NOTIF_PREFS_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NOTIF_PREFS_STORE)) {
        db.createObjectStore(NOTIF_PREFS_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readNotifPrefs() {
  try {
    const db = await openNotifPrefsDB();
    const prefs = await new Promise((resolve, reject) => {
      const tx = db.transaction(NOTIF_PREFS_STORE, 'readonly');
      const req = tx.objectStore(NOTIF_PREFS_STORE).get(NOTIF_PREFS_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return prefs;
  } catch {
    return null;
  }
}

async function writeNotifPrefs(prefs) {
  try {
    const db = await openNotifPrefsDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(NOTIF_PREFS_STORE, 'readwrite');
      tx.objectStore(NOTIF_PREFS_STORE).put(prefs, NOTIF_PREFS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore IDB write errors
  }
}

function isPastScheduledLocalTime(now, timeStr) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '06:00').trim());
  const targetH = match ? Number(match[1]) : 6;
  const targetM = match ? Number(match[2]) : 0;
  if (!Number.isInteger(targetH) || targetH < 0 || targetH > 23 || !Number.isInteger(targetM) || targetM < 0 || targetM > 59) {
    return now.getHours() >= 6;
  }
  return (
    now.getHours() > targetH ||
    (now.getHours() === targetH && now.getMinutes() >= targetM)
  );
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'daily-darshan-sync' || event.tag === 'swami-daily-darshan') {
    event.waitUntil(showDailyMorningNotification());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'daily-check-sync' || event.tag === 'swami-sync') {
    event.waitUntil(showDailyMorningNotification());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

async function showDailyMorningNotification() {
  try {
    const prefs = await readNotifPrefs();

    // Respect user opt-in: never notify if user has disabled reminders or never persisted opt-in
    if (!prefs || prefs.enabled !== true) {
      return;
    }

    const now = new Date();
    const localDateKey = getLocalDateKey(now);

    // Prevent duplicate daily notifications
    if (prefs.lastNotifiedDate === localDateKey) {
      return;
    }

    // Respect user's preferred local notification time
    if (!isPastScheduledLocalTime(now, prefs.time)) {
      return;
    }

    const lang = prefs.language === 'en' ? 'en' : 'mr';
    const title =
      lang === 'en'
        ? 'Shree Swami Samarth Seva Darbar, Jaysingpur'
        : '॥ श्री स्वामी समर्थ ॥ जयसिंगपूर सेवा दरबार';
    const body =
      lang === 'en'
        ? 'Good Morning! "Fear not, I am always with you." Tap to view today\'s Panchang and Nitya Seva.'
        : 'शुभ प्रभात! "भिऊ नकोस मी तुझ्या पाठीशी आहे." आजचे पंचांग व नित्यसेवा दर्शनासाठी येथे टॅप करा.';

    await self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: `swami-daily-${localDateKey}`,
      renotify: false,
      data: {
        url: '/',
        date: localDateKey,
      },
    });

    await writeNotifPrefs({
      ...prefs,
      lastNotifiedDate: localDateKey,
    });
  } catch (err) {
    console.error('Failed to show background notification:', err);
  }
}

function replyToMessagePort(event, payload) {
  try {
    if (event.ports && event.ports[0] && typeof event.ports[0].postMessage === 'function') {
      event.ports[0].postMessage(payload);
    }
  } catch {
    // Ignore closed MessagePort errors
  }
}

// Receive messages from main application window
self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'SYNC_NOTIF_PREFS' && event.data.prefs) {
    event.waitUntil(writeNotifPrefs(event.data.prefs));
    return;
  }

  if (event.data.type === 'TEST_BACKGROUND_NOTIFICATION') {
    const rawDelay = Number(event.data.delayMs);
    const delayMs = Number.isFinite(rawDelay)
      ? Math.min(Math.max(rawDelay, 0), 15000)
      : 3000;
    const awaitDelivery = Boolean(event.data.awaitDelivery);

    event.waitUntil(
      (async () => {
        if (
          typeof self.Notification !== 'undefined' &&
          self.Notification.permission !== 'granted'
        ) {
          replyToMessagePort(event, { ok: false, reason: 'permission_denied' });
          return;
        }

        if (!self.registration || typeof self.registration.showNotification !== 'function') {
          replyToMessagePort(event, { ok: false, reason: 'unsupported' });
          return;
        }

        if (!awaitDelivery) {
          replyToMessagePort(event, { ok: true, accepted: true });
        }

        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }

        try {
          await self.registration.showNotification(
            event.data.title || '॥ श्री स्वामी समर्थ ॥',
            {
              body:
                event.data.body ||
                'चाचणी बॅकग्राउंड सूचना (बेस्ट-एफर्ट ब्राऊझर सूचना)',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'swami-test-bg-notif',
              data: { url: '/' },
            }
          );
          if (awaitDelivery) {
            replyToMessagePort(event, { ok: true });
          }
        } catch (err) {
          console.warn('Test background notification failed:', err);
          if (awaitDelivery) {
            replyToMessagePort(event, {
              ok: false,
              reason: 'failed',
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }
      })()
    );
    return;
  }

  if (event.data.type === 'SCHEDULE_DAY_ALARM') {
    const { title, body, timestamp, tag } = event.data;

    event.waitUntil(
      (async () => {
        if (
          typeof self.Notification !== 'undefined' &&
          self.Notification.permission !== 'granted'
        ) {
          replyToMessagePort(event, { ok: false, reason: 'permission_denied' });
          return;
        }

        if (
          typeof self.Notification === 'undefined' ||
          !self.Notification.prototype ||
          !('showTrigger' in self.Notification.prototype) ||
          typeof self.TimestampTrigger === 'undefined' ||
          !self.registration ||
          typeof self.registration.showNotification !== 'function'
        ) {
          replyToMessagePort(event, { ok: false, reason: 'unsupported' });
          return;
        }

        try {
          await self.registration.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: tag || `swami-alarm-${timestamp}`,
            showTrigger: new self.TimestampTrigger(timestamp),
            data: { url: '/' },
          });
          replyToMessagePort(event, { ok: true });
        } catch (err) {
          console.warn('TimestampTrigger registration failed:', err);
          replyToMessagePort(event, {
            ok: false,
            reason: 'failed',
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })()
    );
    return;
  }

  if (event.data.type === 'PRECACHE_CORE_CALENDAR') {
    const cacheName =
      typeof event.data.cacheName === 'string' && event.data.cacheName.trim()
        ? event.data.cacheName.trim()
        : 'swami-core-calendar-data-v1';
    const rawUrls = Array.isArray(event.data.urls) ? event.data.urls : [];
    const safeUrls = rawUrls.filter(
      (u) => typeof u === 'string' && u.startsWith('/') && !u.startsWith('//')
    );
    const urlsToCache =
      safeUrls.length > 0
        ? safeUrls
        : [
            '/',
            '/splash-murti-mobile.webp',
            '/splash-murti-opt.webp',
            '/splash-murti-opt.jpg',
            '/pwa-192x192.png',
            '/pwa-512x512.png',
            '/datta-jayanti-poster-2026.jpg',
          ];

    event.waitUntil(
      (async () => {
        if (typeof caches === 'undefined') {
          replyToMessagePort(event, { ok: false, reason: 'cache_unavailable', refreshedCount: 0, totalCount: urlsToCache.length });
          return;
        }
        try {
          const cacheNames = typeof caches.keys === 'function' ? await caches.keys() : [];
          let refreshedCount = 0;
          let fallbackCache = null;

          const hasWorkboxEntry = async (url) => {
            for (const name of cacheNames) {
              if (!name.startsWith('workbox-precache-')) continue;
              const wb = await caches.open(name);
              const match = await wb.match(url, { ignoreSearch: true });
              if (match && (match.ok || match.type === 'opaque')) return true;
            }
            return false;
          };

          // Prune legacy unused 1.33 MiB snapshot entry if present
          if (cacheNames.includes(cacheName)) {
            const legacyCache = await caches.open(cacheName);
            if (typeof legacyCache.delete === 'function') {
              await legacyCache.delete('/__offline-core-calendar-2026.json');
            }
          }

          await Promise.all(
            urlsToCache.map(async (url) => {
              if (await hasWorkboxEntry(url)) {
                if (cacheNames.includes(cacheName)) {
                  const legacyCache = await caches.open(cacheName);
                  if (typeof legacyCache.delete === 'function') {
                    await legacyCache.delete(url);
                  }
                }
                refreshedCount++;
                return;
              }
              try {
                const res = await fetch(url, { cache: 'reload' });
                if (res && res.ok) {
                  if (!fallbackCache) fallbackCache = await caches.open(cacheName);
                  await fallbackCache.put(url, res.clone());
                  refreshedCount++;
                  return;
                }
              } catch {
                // Fall back to existing cached copy when offline
              }
              const existing = await caches.match(url, { ignoreSearch: true });
              if (existing) {
                refreshedCount++;
              }
            })
          );
          if (cacheNames.includes(cacheName) && typeof caches.delete === 'function') {
            const maybeEmpty = await caches.open(cacheName);
            if (typeof maybeEmpty.keys === 'function') {
              const rem = await maybeEmpty.keys();
              if (rem.length === 0) await caches.delete(cacheName);
            }
          }
          replyToMessagePort(event, {
            ok: refreshedCount > 0,
            refreshedCount,
            totalCount: urlsToCache.length,
          });
        } catch (err) {
          replyToMessagePort(event, {
            ok: false,
            reason: 'failed',
            refreshedCount: 0,
            totalCount: urlsToCache.length,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })()
    );
  }
});
