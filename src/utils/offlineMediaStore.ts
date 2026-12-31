import { KUMUDINI_SEED_VIDEOS } from '../data/youtubeChannel';
import { getMonthDays, SUPPORTED_YEARS } from './calendarLogic';
import { DATTA_JAYANTI_2026_DAYS } from '../data/dattaJayanti2026';
import { GURUPITH_INFO } from '../data/calendar2026Data';

const DB_NAME = 'swami_offline_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'media_files';
const VAULT_EVENT = 'swami-offline-vault-updated';
const OFFLINE_CACHE_NAME = 'swami-offline-seva-assets-v1';
export const CALENDAR_PRECACHE_CACHE_NAME = 'swami-core-calendar-data-v1';
export const CALENDAR_PRECACHE_SNAPSHOT_URL = '/__offline-core-calendar-2026.json';
const PREPARED_AT_KEY = 'swami_offline_seva_prepared_at';
const CALENDAR_PRECACHE_AT_KEY = 'swami_core_calendar_precached_at';
const CHANNEL_CACHE_KEY = 'swami_kumudini_videos_cache_v1';

export const CORE_CALENDAR_PRECACHE_URLS = [
  '/',
  '/splash-murti-mobile.webp',
  '/splash-murti-opt.webp',
  '/splash-murti-opt.jpg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/datta-jayanti-poster-2026.jpg',
] as const;

export const TARAK_MANTRA_MEDIA_ID = 'tarak_mantra_9f5E0fBuJdU';
export const MAX_OFFLINE_FILE_BYTES = 150 * 1024 * 1024; // 150 MB per devotional audio/video file

const ALLOWED_EXTENSIONS = ['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.opus', '.flac', '.mp4', '.webm', '.mov'];

export interface OfflineMediaMeta {
  mediaId: string;
  title: string;
  fileName: string;
  mimeType: string;
  mediaKind: 'audio' | 'video';
  sizeBytes: number;
  savedAt: string;
}

export interface OfflineMediaRecord extends OfflineMediaMeta {
  blob: Blob;
}

export interface VaultStorageSummary {
  savedCount: number;
  vaultBytes: number;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
  browserAvailableBytes: number | null;
  estimateIsApproximate: boolean;
  idbAvailable: boolean;
  isPersisted: boolean;
}

export type OfflineVaultErrorCode =
  | 'quota'
  | 'idb_unavailable'
  | 'validation'
  | 'not_found'
  | 'unknown';

export class OfflineVaultError extends Error {
  readonly code: OfflineVaultErrorCode;
  readonly messageMr: string;
  readonly messageEn: string;

  constructor(code: OfflineVaultErrorCode, messageMr: string, messageEn: string) {
    super(messageEn);
    this.name = 'OfflineVaultError';
    this.code = code;
    this.messageMr = messageMr;
    this.messageEn = messageEn;
  }
}

export function classifyOfflineVaultError(err: unknown): OfflineVaultError {
  if (err instanceof OfflineVaultError) return err;

  const maybeErr =
    err && typeof err === 'object'
      ? (err as { name?: string; code?: number; message?: string })
      : null;
  const name = maybeErr?.name || '';
  const code = maybeErr?.code;
  const msg = (maybeErr?.message || '').toLowerCase();

  if (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014 ||
    msg.includes('quota')
  ) {
    return new OfflineVaultError(
      'quota',
      'डिव्हाइसवरील ब्राऊझर स्टोरेज भरले आहे — ही फाईल सेव्ह करता आली नाही. तुमची आधीची सेव्ह केलेली भजने सुरक्षित आहेत; जागा हवी असल्यास स्वतः नको असलेली फाईल काढा किंवा लहान फाईल निवडा.',
      'Browser storage quota is full — this file could not be saved. Existing saved media was kept untouched; manually remove unused files or pick a smaller file.'
    );
  }

  if (
    typeof indexedDB === 'undefined' ||
    name === 'SecurityError' ||
    name === 'InvalidStateError' ||
    msg.includes('indexeddb') ||
    msg.includes('not supported') ||
    msg.includes('access denied')
  ) {
    return new OfflineVaultError(
      'idb_unavailable',
      'या ब्राऊझर किंवा प्रायव्हेट सेशनमध्ये ऑफलाईन वॉल्ट साठवण (IndexedDB) उपलब्ध नाही किंवा अवरोधित आहे.',
      'Offline Vault storage (IndexedDB) is blocked or unavailable in this browser/private session.'
    );
  }

  return new OfflineVaultError(
    'unknown',
    'ऑफलाईन वॉल्टमध्ये फाईल सेव्ह किंवा वाचताना तांत्रिक अडचण आली. कृपया पुन्हा प्रयत्न करा.',
    'A storage error occurred in Offline Vault. Please try again.'
  );
}

export function formatOfflineVaultError(err: unknown, language: 'mr' | 'en'): string {
  const classified = classifyOfflineVaultError(err);
  return language === 'mr' ? classified.messageMr : classified.messageEn;
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(classifyOfflineVaultError(new Error('IndexedDB is not supported in this browser.')));
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'mediaId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(classifyOfflineVaultError(request.error));
      request.onblocked = () =>
        reject(
          new OfflineVaultError(
            'idb_unavailable',
            'इतर टॅबमुळे ऑफलाईन वॉल्ट डेटाबेस तात्पुरता लॉक आहे.',
            'Offline Vault database is temporarily blocked by another tab.'
          )
        );
    } catch (err) {
      reject(classifyOfflineVaultError(err));
    }
  });
}

function notifyVaultUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VAULT_EVENT));
  }
}

export function subscribeVaultChanges(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(VAULT_EVENT, listener);
  return () => window.removeEventListener(VAULT_EVENT, listener);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function validateMediaFile(file: File): {
  valid: boolean;
  mediaKind: 'audio' | 'video';
  mimeType: string;
  errorMr?: string;
  errorEn?: string;
} {
  if (!file || file.size <= 0) {
    return {
      valid: false,
      mediaKind: 'audio',
      mimeType: 'audio/mpeg',
      errorMr: 'कृपया वैध MP3 किंवा MP4 फाईल निवडा.',
      errorEn: 'Please choose a valid MP3 or MP4 file.',
    };
  }

  if (file.size > MAX_OFFLINE_FILE_BYTES) {
    return {
      valid: false,
      mediaKind: 'audio',
      mimeType: file.type || 'audio/mpeg',
      errorMr: 'फाईल १५० MB पेक्षा लहान असावी.',
      errorEn: 'File must be smaller than 150 MB.',
    };
  }

  const lowerName = (file.name || '').toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some(ext => lowerName.endsWith(ext));
  const mime = (file.type || '').toLowerCase();
  const isAudioMime = mime.startsWith('audio/');
  const isVideoMime = mime.startsWith('video/');

  if (!isAudioMime && !isVideoMime && !hasAllowedExt) {
    return {
      valid: false,
      mediaKind: 'audio',
      mimeType: 'audio/mpeg',
      errorMr: 'केवळ ऑडिओ (MP3, M4A, WAV) किंवा व्हिडिओ (MP4, WebM) फाईल्स चालतील.',
      errorEn: 'Only audio (MP3, M4A, WAV) or video (MP4, WebM) files are supported.',
    };
  }

  const isVideo =
    isVideoMime ||
    lowerName.endsWith('.mp4') ||
    lowerName.endsWith('.webm') ||
    lowerName.endsWith('.mov');

  const resolvedMime =
    mime ||
    (isVideo
      ? lowerName.endsWith('.webm')
        ? 'video/webm'
        : 'video/mp4'
      : lowerName.endsWith('.wav')
      ? 'audio/wav'
      : lowerName.endsWith('.ogg')
      ? 'audio/ogg'
      : lowerName.endsWith('.m4a')
      ? 'audio/mp4'
      : 'audio/mpeg');

  return {
    valid: true,
    mediaKind: isVideo ? 'video' : 'audio',
    mimeType: resolvedMime,
  };
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const alreadyPersisted = navigator.storage.persisted
        ? await navigator.storage.persisted()
        : false;
      if (alreadyPersisted) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // ignore browser restrictions
  }
  return false;
}

export async function saveOfflineMedia(
  mediaId: string,
  title: string,
  file: File
): Promise<OfflineMediaMeta> {
  const check = validateMediaFile(file);
  if (!check.valid) {
    throw new OfflineVaultError(
      'validation',
      check.errorMr || 'कृपया वैध ऑडिओ किंवा व्हिडिओ फाईल निवडा.',
      check.errorEn || 'Unsupported media file.'
    );
  }

  // Ask browser to protect offline media from automatic eviction
  await requestPersistentStorage();

  const db = await openVaultDB();
  const record: OfflineMediaRecord = {
    mediaId,
    title: title.trim() || file.name,
    fileName: file.name,
    mimeType: check.mimeType,
    mediaKind: check.mediaKind,
    sizeBytes: file.size,
    savedAt: new Date().toISOString(),
    blob: file,
  };

  try {
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(classifyOfflineVaultError(tx.error || req.error));
        tx.onabort = () => reject(classifyOfflineVaultError(tx.error || req.error));
      } catch (err) {
        reject(classifyOfflineVaultError(err));
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }

  notifyVaultUpdated();

  const { blob: _ignored, ...meta } = record;
  return meta;
}

export async function getOfflineMedia(mediaId: string): Promise<OfflineMediaRecord | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDB();
    const record = await new Promise<OfflineMediaRecord | null>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(mediaId);
      req.onsuccess = () => resolve((req.result as OfflineMediaRecord | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    return record;
  } catch {
    return null;
  } finally {
    try {
      db?.close();
    } catch {
      // ignore
    }
  }
}

export async function listOfflineMediaMeta(): Promise<OfflineMediaMeta[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDB();
    const list = await new Promise<OfflineMediaMeta[]>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const items: OfflineMediaMeta[] = [];
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const val = cursor.value as OfflineMediaRecord;
          items.push({
            mediaId: val.mediaId,
            title: val.title,
            fileName: val.fileName,
            mimeType: val.mimeType,
            mediaKind: val.mediaKind,
            sizeBytes: val.sizeBytes,
            savedAt: val.savedAt,
          });
          cursor.continue();
        } else {
          resolve(items);
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
    return list;
  } catch {
    return [];
  } finally {
    try {
      db?.close();
    } catch {
      // ignore
    }
  }
}

export async function deleteOfflineMedia(mediaId: string): Promise<void> {
  const db = await openVaultDB();
  try {
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(mediaId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(classifyOfflineVaultError(tx.error || req.error));
        tx.onabort = () => reject(classifyOfflineVaultError(tx.error || req.error));
      } catch (err) {
        reject(classifyOfflineVaultError(err));
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
  notifyVaultUpdated();
}

export async function getVaultStorageSummary(): Promise<VaultStorageSummary> {
  let idbAvailable = typeof indexedDB !== 'undefined';
  let items: OfflineMediaMeta[] = [];

  if (idbAvailable) {
    let db: IDBDatabase | null = null;
    try {
      db = await openVaultDB();
      items = await new Promise<OfflineMediaMeta[]>((resolve, reject) => {
        const tx = db!.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const rows: OfflineMediaMeta[] = [];
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            const val = cursor.value as OfflineMediaRecord;
            rows.push({
              mediaId: val.mediaId,
              title: val.title,
              fileName: val.fileName,
              mimeType: val.mimeType,
              mediaKind: val.mediaKind,
              sizeBytes: val.sizeBytes,
              savedAt: val.savedAt,
            });
            cursor.continue();
          } else {
            resolve(rows);
          }
        };
        cursorReq.onerror = () => reject(cursorReq.error);
      });
    } catch {
      idbAvailable = false;
      items = [];
    } finally {
      try {
        db?.close();
      } catch {
        // ignore
      }
    }
  }

  const vaultBytes = items.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);

  let browserUsageBytes: number | null = null;
  let browserQuotaBytes: number | null = null;
  let browserAvailableBytes: number | null = null;
  let estimateIsApproximate = false;
  let isPersisted = false;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number' && Number.isFinite(est.usage)) {
          browserUsageBytes = est.usage;
        }
        if (typeof est.quota === 'number' && Number.isFinite(est.quota)) {
          browserQuotaBytes = est.quota;
        }
        if (browserQuotaBytes !== null && browserUsageBytes !== null) {
          browserAvailableBytes = Math.max(0, browserQuotaBytes - browserUsageBytes);
          estimateIsApproximate = true;
        }
      }
      if (navigator.storage.persisted) {
        isPersisted = await navigator.storage.persisted();
      }
    }
  } catch {
    // ignore browser restrictions
  }

  return {
    savedCount: items.length,
    vaultBytes,
    browserUsageBytes,
    browserQuotaBytes,
    browserAvailableBytes,
    estimateIsApproximate,
    idbAvailable,
    isPersisted,
  };
}

export function getLastPreparedTimestamp(): string | null {
  try {
    return localStorage.getItem(PREPARED_AT_KEY);
  } catch {
    return null;
  }
}

export async function isServiceWorkerActive(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.getRegistration();
    return Boolean(reg && (reg.active || reg.waiting || reg.installing));
  } catch {
    return false;
  }
}

export type OfflineReadinessStatus = 'ready' | 'partial' | 'failed';

export interface OfflinePrepareReport {
  status: OfflineReadinessStatus;
  swActive: boolean;
  cacheStorageAvailable: boolean;
  cachedCoreCount: number;
  totalCoreCount: number;
  missingCoreUrls: string[];
  cachedThumbsCount: number;
  totalThumbsAttempted: number;
  savedSongsCount: number;
  verifiedVaultCount: number;
  unreadableVaultCount: number;
  preparedAt: string | null;
  isPersisted: boolean;
}

const PREPARED_STATUS_KEY = 'swami_offline_seva_prepared_status';

export function getLastPreparedStatus(): OfflineReadinessStatus | null {
  try {
    const val = localStorage.getItem(PREPARED_STATUS_KEY);
    if (val === 'ready' || val === 'partial' || val === 'failed') return val;
    return null;
  } catch {
    return null;
  }
}

export async function verifyOfflineVaultIntegrity(): Promise<{
  verifiedCount: number;
  unreadableCount: number;
}> {
  try {
    const db = await openVaultDB();
    const result = await new Promise<{ verifiedCount: number; unreadableCount: number }>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      let verifiedCount = 0;
      let unreadableCount = 0;
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const val = cursor.value as OfflineMediaRecord;
          if (val && val.blob instanceof Blob && val.blob.size > 0) {
            verifiedCount++;
          } else {
            unreadableCount++;
          }
          cursor.continue();
        } else {
          resolve({ verifiedCount, unreadableCount });
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
    db.close();
    return result;
  } catch {
    return { verifiedCount: 0, unreadableCount: 0 };
  }
}

async function hasVerifiedWorkboxCopy(url: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    if (typeof caches.keys === 'function') {
      const names = await caches.keys();
      for (const name of names) {
        if (!name.startsWith('workbox-precache-')) continue;
        const wbCache = await caches.open(name);
        const match = await wbCache.match(url, { ignoreSearch: true });
        if (match && (match.ok || match.type === 'opaque')) return true;
      }
    }
  } catch {
    // ignore optional cache inspection errors
  }
  return false;
}

export const OFFLINE_SEVA_CORE_URLS = [
  '/',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/aistudio/img_2912_1024_edcd846d.jpg',
  '/audio/swami_samarth_chant.mp3',
] as const;

export interface ObsoleteCacheCleanupReport {
  removedSnapshot: boolean;
  removedDuplicateUrls: string[];
  deletedEmptyCalendarCache: boolean;
}

/**
 * Safely prunes confirmed obsolete app-owned manual cache entries so existing users transition
 * cleanly without duplicating Workbox-precached assets or storing the unused 1.33 MiB calendar JSON.
 * Strictly NEVER touches Workbox caches, font/media/gallery/YouTube caches, IndexedDB vault blobs,
 * personal notes, or user preferences.
 */
export async function cleanupObsoleteOfflineCacheEntries(): Promise<ObsoleteCacheCleanupReport> {
  const report: ObsoleteCacheCleanupReport = {
    removedSnapshot: false,
    removedDuplicateUrls: [],
    deletedEmptyCalendarCache: false,
  };
  if (typeof caches === 'undefined') return report;

  try {
    const cacheNames = typeof caches.keys === 'function' ? await caches.keys() : [];

    // 1. Clean legacy swami-core-calendar-data-v1 (unused JSON snapshot + Workbox-duplicated assets)
    if (cacheNames.includes(CALENDAR_PRECACHE_CACHE_NAME)) {
      const calCache = await caches.open(CALENDAR_PRECACHE_CACHE_NAME);
      if (typeof calCache.delete === 'function') {
        const deletedSnap = await calCache.delete(CALENDAR_PRECACHE_SNAPSHOT_URL);
        if (deletedSnap) report.removedSnapshot = true;

        for (const url of CORE_CALENDAR_PRECACHE_URLS) {
          if (await hasVerifiedWorkboxCopy(url)) {
            const removed = await calCache.delete(url);
            if (removed) report.removedDuplicateUrls.push(`${CALENDAR_PRECACHE_CACHE_NAME}:${url}`);
          }
        }
      }
      if (typeof calCache.keys === 'function' && typeof caches.delete === 'function') {
        const remaining = await calCache.keys();
        if (remaining.length === 0) {
          report.deletedEmptyCalendarCache = await caches.delete(CALENDAR_PRECACHE_CACHE_NAME);
        }
      }
    }

    // 2. Clean Workbox-duplicated core assets from swami-offline-seva-assets-v1 while keeping YouTube feed/thumbs
    if (cacheNames.includes(OFFLINE_CACHE_NAME)) {
      const sevaCache = await caches.open(OFFLINE_CACHE_NAME);
      if (typeof sevaCache.delete === 'function') {
        for (const url of OFFLINE_SEVA_CORE_URLS) {
          if (await hasVerifiedWorkboxCopy(url)) {
            const removed = await sevaCache.delete(url);
            if (removed) report.removedDuplicateUrls.push(`${OFFLINE_CACHE_NAME}:${url}`);
          }
        }
      }
    }
  } catch {
    // Non-fatal cleanup; never disrupt app startup or user data
  }
  return report;
}

/**
 * One-tap "Prepare Offline Seva" helper:
 * Verifies active Service Worker, verifies required core assets (reusing Workbox precache
 * instead of storing duplicate copies), prunes obsolete manual duplicates, verifies imported
 * vault blobs, and optionally warms thumbnails separately.
 * Reports honest ready / partial / failed status without false 100% completion.
 */
export async function prepareOfflineSevaApp(
  onProgress?: (percent: number, stepKey: 'sw' | 'core' | 'channel' | 'done') => void
): Promise<OfflinePrepareReport> {
  onProgress?.(15, 'sw');
  const swActive = await isServiceWorkerActive();
  const isPersisted = await requestPersistentStorage();

  const coreUrls = [...OFFLINE_SEVA_CORE_URLS];

  let cacheStorageAvailable = false;
  let cachedCoreCount = 0;
  const missingCoreUrls: string[] = [];
  let cachedThumbsCount = 0;
  let totalThumbsAttempted = 0;

  onProgress?.(40, 'core');
  if (typeof caches !== 'undefined') {
    try {
      await cleanupObsoleteOfflineCacheEntries();
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      cacheStorageAvailable = true;

      await Promise.all(
        coreUrls.map(async url => {
          // Reuse verified Workbox precache copy directly — avoid duplicating assets into manual cache
          if (await hasVerifiedWorkboxCopy(url)) {
            cachedCoreCount++;
            return;
          }
          let verified = false;
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res && res.ok) {
              await cache.put(url, res.clone());
              const confirmMatch = await cache.match(url);
              verified = Boolean(confirmMatch);
            }
          } catch {
            // Network refresh failed — fall back safely to existing cached copy
          }
          if (!verified) {
            const existing = (await cache.match(url)) || (await caches.match(url));
            verified = Boolean(existing && (existing.ok || existing.type === 'opaque'));
          }

          if (verified) {
            cachedCoreCount++;
          } else {
            missingCoreUrls.push(url);
          }
        })
      );

      onProgress?.(72, 'channel');
      // Optional enrichment: refresh channel feed & cache thumbnails (kept separate from core readiness)
      let thumbUrls = KUMUDINI_SEED_VIDEOS.map(v => v.thumbnailUrl);

      if (typeof navigator !== 'undefined' && navigator.onLine) {
        const controller = new AbortController();
        const timer = globalThis.setTimeout(() => controller.abort(), 5000);
        try {
          const feedRes = await fetch('/api/youtube/kumudinidabade', { signal: controller.signal });
          if (feedRes.ok) {
            await cache.put('/api/youtube/kumudinidabade', feedRes.clone());
            const json = await feedRes.json();
            if (Array.isArray(json?.videos) && json.videos.length > 0) {
              try {
                localStorage.setItem(CHANNEL_CACHE_KEY, JSON.stringify(json.videos));
              } catch {
                // Ignore localStorage quota errors during optional feed caching
              }
              thumbUrls = json.videos
                .map((v: { thumbnailUrl?: string }) => v.thumbnailUrl)
                .filter((u: unknown): u is string => typeof u === 'string' && u.startsWith('https://i.ytimg.com/'));
            }
          }
        } catch {
          // Optional network refresh failed — core readiness unaffected
        } finally {
          globalThis.clearTimeout(timer);
        }
      }

      const thumbsToWarm = thumbUrls.slice(0, 15);
      totalThumbsAttempted = thumbsToWarm.length;
      await Promise.all(
        thumbsToWarm.map(async thumbUrl => {
          try {
            const existing = (await cache.match(thumbUrl)) || (await caches.match(thumbUrl));
            if (existing) {
              cachedThumbsCount++;
              return;
            }
            if (typeof navigator !== 'undefined' && navigator.onLine) {
              const req = new Request(thumbUrl, { mode: 'no-cors' });
              const res = await fetch(req);
              if (res && (res.ok || res.type === 'opaque')) {
                await cache.put(thumbUrl, res);
                cachedThumbsCount++;
              }
            }
          } catch {
            // Optional thumbnail caching error does not affect core readiness
          }
        })
      );
    } catch {
      cacheStorageAvailable = false;
      missingCoreUrls.push(...coreUrls);
    }
  } else {
    missingCoreUrls.push(...coreUrls);
  }

  const [savedItems, vaultIntegrity] = await Promise.all([
    listOfflineMediaMeta(),
    verifyOfflineVaultIntegrity(),
  ]);

  let status: OfflineReadinessStatus;
  if (!cacheStorageAvailable || cachedCoreCount === 0) {
    status = 'failed';
  } else if (swActive && cachedCoreCount === coreUrls.length && vaultIntegrity.unreadableCount === 0) {
    status = 'ready';
  } else {
    status = 'partial';
  }

  const preparedAt = status === 'ready' ? new Date().toISOString() : null;
  try {
    localStorage.setItem(PREPARED_STATUS_KEY, status);
    if (preparedAt) {
      localStorage.setItem(PREPARED_AT_KEY, preparedAt);
    } else {
      localStorage.removeItem(PREPARED_AT_KEY);
    }
  } catch {
    // ignore storage errors
  }

  const finalPercent =
    status === 'ready'
      ? 100
      : status === 'partial'
      ? Math.max(25, Math.min(90, Math.round((cachedCoreCount / coreUrls.length) * 85)))
      : 0;
  onProgress?.(finalPercent, 'done');

  return {
    status,
    swActive,
    cacheStorageAvailable,
    cachedCoreCount,
    totalCoreCount: coreUrls.length,
    missingCoreUrls,
    cachedThumbsCount,
    totalThumbsAttempted,
    savedSongsCount: savedItems.length,
    verifiedVaultCount: vaultIntegrity.verifiedCount,
    unreadableVaultCount: vaultIntegrity.unreadableCount,
    preparedAt,
    isPersisted,
  };
}

export interface CalendarPrecacheReport {
  status: OfflineReadinessStatus;
  cacheStorageAvailable: boolean;
  swNotified: boolean;
  refreshedAssetsCount: number;
  totalAssetsCount: number;
  calendarDaysCached: number;
  dattaSaptahDaysCached: number;
  missingUrls: string[];
  precachedAt: string | null;
}

export function getLastCalendarPrecacheTimestamp(): string | null {
  try {
    return localStorage.getItem(CALENDAR_PRECACHE_AT_KEY);
  } catch {
    return null;
  }
}

async function notifyServiceWorkerPrecache(urls: readonly string[]): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;
    if (typeof reg.update === 'function') {
      await reg.update().catch(() => {});
    }
    const targetWorker = reg.active || reg.waiting;
    if (!targetWorker || typeof MessageChannel === 'undefined') return Boolean(reg.active);

    return await new Promise<boolean>(resolve => {
      const channel = new MessageChannel();
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        channel.port1.onmessage = null;
        try {
          channel.port1.close();
        } catch {
          // ignore close error
        }
        resolve(ok);
      };
      const timer = globalThis.setTimeout(() => finish(false), 2500);
      channel.port1.onmessage = ev => {
        finish(Boolean(ev.data?.ok));
      };
      try {
        targetWorker.postMessage(
          {
            type: 'PRECACHE_CORE_CALENDAR',
            cacheName: CALENDAR_PRECACHE_CACHE_NAME,
            urls: [...urls],
          },
          [channel.port2]
        );
      } catch {
        finish(false);
      }
    });
  } catch {
    return false;
  }
}

/**
 * Explicitly verifies all bundled offline calendar data across all supported years
 * (2026–2028, 1,096 Gregorian days), the 9-day Datta Jayanti Saptah schedule, Darbar Aarti
 * schedule, and core app shell/splash/poster assets for offline availability.
 *
 * MP074: Stops duplicating the unused 1.33 MiB JSON snapshot and Workbox-precached core assets
 * into manual Cache Storage, safely pruning legacy obsolete entries while storing fallback
 * copies ONLY when Workbox does not already hold a verified entry.
 */
export async function precacheCoreCalendarData(
  onProgress?: (percent: number, step: 'sw' | 'calendar' | 'assets' | 'done') => void
): Promise<CalendarPrecacheReport> {
  onProgress?.(15, 'sw');
  await requestPersistentStorage();
  const swNotified = await notifyServiceWorkerPrecache(CORE_CALENDAR_PRECACHE_URLS);

  onProgress?.(40, 'calendar');
  // Verify complete bundled offline calendar data in memory (zero duplicate JSON snapshot stored)
  let calendarDaysCached = 0;
  for (const year of SUPPORTED_YEARS) {
    for (let m = 1; m <= 12; m += 1) {
      calendarDaysCached += getMonthDays(m, year).length;
    }
  }
  const dattaSaptahDaysCached = DATTA_JAYANTI_2026_DAYS.length;
  const aartiCount = GURUPITH_INFO.aartiTimings.length;
  const expectedDays = 1096;
  const bundledDataVerified =
    calendarDaysCached === expectedDays && dattaSaptahDaysCached === 9 && aartiCount > 0;

  let cacheStorageAvailable = false;
  let refreshedAssetsCount = 0;
  const missingUrls: string[] = [];

  if (typeof caches !== 'undefined') {
    try {
      cacheStorageAvailable = true;
      // Safely remove legacy 1.33 MiB snapshot & Workbox-duplicated entries from prior versions
      await cleanupObsoleteOfflineCacheEntries();

      onProgress?.(70, 'assets');
      let fallbackCache: Cache | null = null;
      const getFallbackCache = async () => {
        if (!fallbackCache) {
          fallbackCache = await caches.open(CALENDAR_PRECACHE_CACHE_NAME);
        }
        return fallbackCache;
      };

      await Promise.all(
        CORE_CALENDAR_PRECACHE_URLS.map(async url => {
          // 1. Prefer verified Workbox precache copy — zero duplication
          if (await hasVerifiedWorkboxCopy(url)) {
            refreshedAssetsCount++;
            return;
          }

          // 2. Otherwise verify or fetch into fallback manual cache
          let ok = false;
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res && res.ok) {
              const cache = await getFallbackCache();
              await cache.put(url, res.clone());
              ok = Boolean(await cache.match(url));
            }
          } catch {
            // When offline, verify existing cached entry
          }
          if (!ok) {
            const existing = await caches.match(url, { ignoreSearch: true });
            ok = Boolean(existing && (existing.ok || existing.type === 'opaque'));
          }
          if (ok) {
            refreshedAssetsCount++;
          } else {
            missingUrls.push(url);
          }
        })
      );
    } catch {
      cacheStorageAvailable = false;
      missingUrls.push(...CORE_CALENDAR_PRECACHE_URLS);
    }
  } else {
    missingUrls.push(...CORE_CALENDAR_PRECACHE_URLS);
  }

  const totalAssetsCount = CORE_CALENDAR_PRECACHE_URLS.length;
  let status: OfflineReadinessStatus;
  if (!cacheStorageAvailable || refreshedAssetsCount === 0) {
    status = 'failed';
  } else if (bundledDataVerified && refreshedAssetsCount === totalAssetsCount) {
    status = 'ready';
  } else {
    status = 'partial';
  }

  const precachedAt = status !== 'failed' ? new Date().toISOString() : null;
  try {
    if (precachedAt) {
      localStorage.setItem(CALENDAR_PRECACHE_AT_KEY, precachedAt);
    }
  } catch {
    // ignore storage errors
  }

  onProgress?.(status === 'ready' ? 100 : status === 'partial' ? 80 : 0, 'done');

  return {
    status,
    cacheStorageAvailable,
    swNotified,
    refreshedAssetsCount,
    totalAssetsCount,
    calendarDaysCached: cacheStorageAvailable && bundledDataVerified && status !== 'failed' ? calendarDaysCached : 0,
    dattaSaptahDaysCached: cacheStorageAvailable && bundledDataVerified && status !== 'failed' ? dattaSaptahDaysCached : 0,
    missingUrls,
    precachedAt,
  };
}
