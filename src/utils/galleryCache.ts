import {
  TemplePhoto,
  TEMPLE_SEED_PHOTOS,
  isValidGooglePhotoBaseUrl,
} from '../data/templeGallery';

export const GALLERY_CACHE_KEY = 'swami_temple_gallery_cache_v1';
export const GALLERY_FEED_CACHE_NAME = 'swami-gallery-feed-cache';
export const GALLERY_MEDIA_CACHE_NAME = 'swami-temple-photos-cache';
export const GALLERY_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const GALLERY_CACHE_MAX_ITEMS = 120;

export interface GalleryCacheEnvelope {
  version: 1;
  savedAt: number;
  fetchedAt?: string;
  order?: 'newest' | 'album';
  source: 'live' | 'cache' | 'fallback';
  emptyConfirmed?: boolean;
  photos: TemplePhoto[];
}

export interface LoadedGalleryState {
  photos: TemplePhoto[];
  source: 'live' | 'cache' | 'fallback';
  isExpired: boolean;
  isEmptyConfirmed: boolean;
  fetchedAt: string | null;
  order: 'newest' | 'album' | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CacheBucketLike {
  keys(): Promise<ReadonlyArray<{ url: string }>>;
  delete(request: { url: string } | string): Promise<boolean>;
}

export interface CacheStorageLike {
  open(cacheName: string): Promise<CacheBucketLike>;
}

export function sanitizeGalleryPhotos(items: unknown, maxItems = GALLERY_CACHE_MAX_ITEMS): TemplePhoto[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const clean: TemplePhoto[] = [];
  for (const raw of items) {
    if (clean.length >= maxItems) break;
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<TemplePhoto>;
    const baseUrl = typeof item.baseUrl === 'string' ? item.baseUrl.trim() : '';
    if (!isValidGooglePhotoBaseUrl(baseUrl) || seen.has(baseUrl)) continue;
    seen.add(baseUrl);
    const takenAt =
      typeof item.takenAt === 'number' && Number.isFinite(item.takenAt) && item.takenAt > 0
        ? item.takenAt
        : undefined;
    clean.push({
      id: typeof item.id === 'string' && item.id ? item.id : `photo-${clean.length + 1}`,
      baseUrl,
      index: clean.length + 1,
      ...(takenAt ? { takenAt } : {}),
    });
  }
  return clean;
}

export function saveCachedGalleryState(
  storage: StorageLike | null | undefined,
  state: {
    photos: ReadonlyArray<TemplePhoto>;
    source: 'live' | 'cache' | 'fallback';
    fetchedAt?: string;
    order?: 'newest' | 'album';
    emptyConfirmed?: boolean;
  },
  now = Date.now()
): void {
  if (!storage) return;
  const boundedPhotos = sanitizeGalleryPhotos(state.photos, GALLERY_CACHE_MAX_ITEMS);
  const envelope: GalleryCacheEnvelope = {
    version: 1,
    savedAt: now,
    source: state.source,
    ...(state.fetchedAt ? { fetchedAt: state.fetchedAt } : {}),
    ...(state.order ? { order: state.order } : {}),
    ...(state.emptyConfirmed ? { emptyConfirmed: true } : {}),
    photos: boundedPhotos,
  };
  try {
    storage.setItem(GALLERY_CACHE_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadCachedGalleryState(
  storage: StorageLike | null | undefined,
  now = Date.now(),
  fallbackPhotos: TemplePhoto[] = TEMPLE_SEED_PHOTOS
): LoadedGalleryState {
  const fallbackResult = (isExpired = false): LoadedGalleryState => ({
    photos: fallbackPhotos,
    source: 'fallback',
    isExpired,
    isEmptyConfirmed: false,
    fetchedAt: null,
    order: null,
  });

  if (!storage) return fallbackResult(false);

  try {
    const raw = storage.getItem(GALLERY_CACHE_KEY);
    if (!raw) return fallbackResult(false);
    const parsed: unknown = JSON.parse(raw);

    // Backward compatibility: migrate legacy raw TemplePhoto[] into a bounded, expiring envelope.
    if (Array.isArray(parsed)) {
      const clean = sanitizeGalleryPhotos(parsed, GALLERY_CACHE_MAX_ITEMS);
      if (clean.length === 0) {
        storage.removeItem(GALLERY_CACHE_KEY);
        return fallbackResult(false);
      }
      saveCachedGalleryState(storage, { photos: clean, source: 'cache' }, now);
      return {
        photos: clean,
        source: 'cache',
        isExpired: false,
        isEmptyConfirmed: false,
        fetchedAt: null,
        order: null,
      };
    }

    if (!parsed || typeof parsed !== 'object') {
      storage.removeItem(GALLERY_CACHE_KEY);
      return fallbackResult(false);
    }

    const env = parsed as Partial<GalleryCacheEnvelope>;
    const savedAt = typeof env.savedAt === 'number' && Number.isFinite(env.savedAt) ? env.savedAt : NaN;
    if (env.version !== 1 || !Number.isFinite(savedAt) || savedAt <= 0 || now < savedAt - 60_000) {
      storage.removeItem(GALLERY_CACHE_KEY);
      return fallbackResult(false);
    }

    if (now - savedAt > GALLERY_CACHE_MAX_AGE_MS) {
      storage.removeItem(GALLERY_CACHE_KEY);
      return fallbackResult(true);
    }

    const clean = sanitizeGalleryPhotos(env.photos, GALLERY_CACHE_MAX_ITEMS);
    const fetchedAt = typeof env.fetchedAt === 'string' && env.fetchedAt ? env.fetchedAt : null;
    const order = env.order === 'newest' || env.order === 'album' ? env.order : null;
    const source = env.source === 'live' || env.source === 'cache' || env.source === 'fallback' ? env.source : 'cache';

    if (env.emptyConfirmed === true && clean.length === 0) {
      return {
        photos: [],
        source,
        isExpired: false,
        isEmptyConfirmed: true,
        fetchedAt,
        order,
      };
    }

    if (clean.length === 0) {
      storage.removeItem(GALLERY_CACHE_KEY);
      return fallbackResult(false);
    }

    return {
      photos: clean,
      source,
      isExpired: false,
      isEmptyConfirmed: false,
      fetchedAt,
      order,
    };
  } catch {
    try {
      storage.removeItem(GALLERY_CACHE_KEY);
    } catch {
      // ignore
    }
    return fallbackResult(false);
  }
}

export function extractGooglePhotoBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname !== 'lh3.googleusercontent.com' || !parsed.pathname.startsWith('/pw/')) {
      return null;
    }
    const basePath = parsed.pathname.split('=')[0];
    const candidate = `${parsed.origin}${basePath}`;
    return isValidGooglePhotoBaseUrl(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * Deletes withdrawn Google Photos media entries from app-managed gallery caches ONLY.
 * Never modifies unrelated caches or personal devotee storage.
 */
export async function pruneWithdrawnGalleryMediaCaches(
  liveBaseUrls: ReadonlyArray<string>,
  options: { clearFeedCache?: boolean; cachesApi?: CacheStorageLike | null } = {}
): Promise<{ deletedMediaCount: number; deletedFeedCount: number }> {
  const cachesApi =
    options.cachesApi !== undefined
      ? options.cachesApi
      : typeof globalThis !== 'undefined' && 'caches' in globalThis
      ? (globalThis.caches as unknown as CacheStorageLike)
      : null;

  if (!cachesApi || typeof cachesApi.open !== 'function') {
    return { deletedMediaCount: 0, deletedFeedCount: 0 };
  }

  const allowed = new Set<string>(
    liveBaseUrls.filter(url => isValidGooglePhotoBaseUrl(url))
  );
  let deletedMediaCount = 0;
  let deletedFeedCount = 0;

  try {
    const mediaCache = await cachesApi.open(GALLERY_MEDIA_CACHE_NAME);
    const mediaKeys = await mediaCache.keys();
    for (const req of mediaKeys) {
      const base = extractGooglePhotoBaseUrl(req.url);
      if (base && !allowed.has(base)) {
        const deleted = await mediaCache.delete(req);
        if (deleted) deletedMediaCount += 1;
      }
    }
  } catch {
    // Ignore cache API failures on restricted/private browsing contexts
  }

  if (options.clearFeedCache) {
    try {
      const feedCache = await cachesApi.open(GALLERY_FEED_CACHE_NAME);
      const feedKeys = await feedCache.keys();
      for (const req of feedKeys) {
        if (req.url.includes('/api/gallery/temple-photos')) {
          const deleted = await feedCache.delete(req);
          if (deleted) deletedFeedCount += 1;
        }
      }
    } catch {
      // Ignore cache API failures cleanly
    }
  }

  return { deletedMediaCount, deletedFeedCount };
}
