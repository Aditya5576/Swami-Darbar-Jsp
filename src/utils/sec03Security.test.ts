import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeClientIp,
  resolveTrustProxySetting,
  resolveClientRateLimitKey,
  createDownloadRateLimiter,
  buildSecurityHeaders,
  parseGooglePhotosFromHtml,
  MAX_PHOTO_DOWNLOAD_BYTES,
} from '../../server.ts';
import {
  GALLERY_CACHE_KEY,
  GALLERY_CACHE_MAX_AGE_MS,
  GALLERY_CACHE_MAX_ITEMS,
  GALLERY_FEED_CACHE_NAME,
  GALLERY_MEDIA_CACHE_NAME,
  loadCachedGalleryState,
  saveCachedGalleryState,
  pruneWithdrawnGalleryMediaCaches,
  type StorageLike,
  type CacheStorageLike,
} from './galleryCache.ts';
import { TEMPLE_SEED_PHOTOS } from '../data/templeGallery.ts';

function makeMemoryStorage(): StorageLike & { dump(): Map<string, string> } {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    dump: () => data,
  };
}

function makeFakeCaches(initial: Record<string, string[]>): {
  api: CacheStorageLike;
  snapshot(): Record<string, string[]>;
} {
  const buckets = new Map<string, Set<string>>();
  for (const [name, urls] of Object.entries(initial)) {
    buckets.set(name, new Set(urls));
  }
  return {
    api: {
      async open(cacheName: string) {
        if (!buckets.has(cacheName)) {
          buckets.set(cacheName, new Set());
        }
        const set = buckets.get(cacheName)!;
        return {
          async keys() {
            return Array.from(set, (url) => ({ url }));
          },
          async delete(request) {
            const url = typeof request === 'string' ? request : request.url;
            return set.delete(url);
          },
        };
      },
    },
    snapshot() {
      const out: Record<string, string[]> = {};
      for (const [name, set] of buckets.entries()) {
        out[name] = Array.from(set);
      }
      return out;
    },
  };
}

const VALID_PHOTO_A =
  'https://lh3.googleusercontent.com/pw/AP1GczAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA1111';
const VALID_PHOTO_B =
  'https://lh3.googleusercontent.com/pw/AP1GczBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB2222';
const VALID_PHOTO_C =
  'https://lh3.googleusercontent.com/pw/AP1GczCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC3333';

describe('SEC-03 Rate Limiter & Proxy Trust', () => {
  it('resolveTrustProxySetting defaults to false and only accepts explicit integer hops 1..5', () => {
    assert.equal(resolveTrustProxySetting(undefined), false);
    assert.equal(resolveTrustProxySetting(''), false);
    assert.equal(resolveTrustProxySetting('true'), false);
    assert.equal(resolveTrustProxySetting('0'), false);
    assert.equal(resolveTrustProxySetting('6'), false);
    assert.equal(resolveTrustProxySetting('1.5'), false);
    assert.equal(resolveTrustProxySetting('1'), 1);
    assert.equal(resolveTrustProxySetting(' 2 '), 2);
    assert.equal(resolveTrustProxySetting('5'), 5);
  });

  it('resolveClientRateLimitKey ignores spoofed headers/req.ip when proxy trust is disabled', () => {
    const req = {
      ip: '203.0.113.99',
      socket: { remoteAddress: '::ffff:198.51.100.10' },
    };
    assert.equal(resolveClientRateLimitKey(req, false), '198.51.100.10');
    assert.equal(resolveClientRateLimitKey(req, 1), '203.0.113.99');
    assert.equal(normalizeClientIp('::FFFF:127.0.0.1'), '127.0.0.1');
    assert.equal(normalizeClientIp('   '), 'unknown');
  });

  it('enforces hard memory bound without evicting active blocked clients', () => {
    const limiter = createDownloadRateLimiter({
      maxPerWindow: 2,
      windowMs: 60_000,
      maxEntries: 3,
      maxOverflowPerWindow: 2,
    });
    const t0 = 1_000_000;

    // Fill attacker IP slot to blocked state
    assert.equal(limiter.check('10.0.0.1', t0).allowed, true);
    assert.equal(limiter.check('10.0.0.1', t0).allowed, true);
    assert.equal(limiter.check('10.0.0.1', t0).allowed, false);

    // Occupy remaining slots
    assert.equal(limiter.check('10.0.0.2', t0).allowed, true);
    assert.equal(limiter.check('10.0.0.3', t0).allowed, true);
    assert.equal(limiter.size(), 3);

    // Flood with new unseen IPs: map stays capped at 3, overflow bucket strictly bounded
    const o1 = limiter.check('10.0.0.4', t0);
    assert.equal(o1.allowed, true);
    assert.equal(o1.overflow, true);
    const o2 = limiter.check('10.0.0.5', t0);
    assert.equal(o2.allowed, true);
    assert.equal(o2.overflow, true);
    const o3 = limiter.check('10.0.0.6', t0);
    assert.equal(o3.allowed, false);
    assert.equal(o3.overflow, true);
    assert.equal(limiter.size(), 3);

    // Attacker MUST still be blocked (no eviction reset bypass!)
    assert.equal(limiter.check('10.0.0.1', t0).allowed, false);

    // Existing tracked client within quota can still proceed
    assert.equal(limiter.check('10.0.0.2', t0).allowed, true);
    assert.equal(limiter.check('10.0.0.2', t0).allowed, false);

    // After window expires, expired entries sweep cleanly
    assert.equal(limiter.check('10.0.0.9', t0 + 60_001).allowed, true);
    assert.equal(limiter.size(), 1);
  });

  it('preserves 15 MB download byte cap constant', () => {
    assert.equal(MAX_PHOTO_DOWNLOAD_BYTES, 15 * 1024 * 1024);
  });
});

describe('SEC-03 Gallery Empty Album Distinction & Privacy Cache Retention', () => {
  it('parseGooglePhotosFromHtml distinguishes confirmed empty ds:1 album from malformed HTML', () => {
    const emptyAlbumHtml =
      `<html><head><meta property="og:title" content="Darbar Gallery"></head>` +
      `<script>AF_initDataCallback({key: 'ds:1', hash: '1', data:[[],[],null,["id","Darbar Gallery"]], sideChannel: {}});</script></html>`;
    const parsedEmpty = parseGooglePhotosFromHtml(emptyAlbumHtml);
    assert.equal(parsedEmpty.emptyConfirmed, true);
    assert.deepEqual(parsedEmpty.photos, []);
    assert.equal(parsedEmpty.title, 'Darbar Gallery');

    const populatedHtml =
      `<html><head><meta property="og:title" content="Darbar Gallery"></head>` +
      `<script>AF_initDataCallback({key: 'ds:1', hash: '1', data:[[],[["item12345678",["${VALID_PHOTO_A}",800,600],1700000000000]],null,["id","Darbar Gallery"]], sideChannel: {}});</script></html>`;
    const parsedPopulated = parseGooglePhotosFromHtml(populatedHtml);
    assert.equal(parsedPopulated.emptyConfirmed, false);
    assert.equal(parsedPopulated.photos.length, 1);
    assert.equal(parsedPopulated.photos[0].baseUrl, VALID_PHOTO_A);

    assert.throws(() => parseGooglePhotosFromHtml('<html><body>Blocked or error</body></html>'), /No photos found/);
  });

  it('migrates legacy raw-array cache into expiring envelope and expires after 7 days', () => {
    const storage = makeMemoryStorage();
    const now = 10_000_000;
    storage.setItem(
      GALLERY_CACHE_KEY,
      JSON.stringify([{ id: 'legacy-1', baseUrl: VALID_PHOTO_A, index: 1 }])
    );

    const loaded = loadCachedGalleryState(storage, now);
    assert.equal(loaded.photos.length, 1);
    assert.equal(loaded.photos[0].baseUrl, VALID_PHOTO_A);
    assert.equal(loaded.isExpired, false);
    assert.equal(loaded.isEmptyConfirmed, false);

    // Migrated into v1 envelope with savedAt
    const rawMigrated = JSON.parse(storage.getItem(GALLERY_CACHE_KEY)!) as { version: number; savedAt: number };
    assert.equal(rawMigrated.version, 1);
    assert.equal(rawMigrated.savedAt, now);

    // Still valid just before 7 days
    const beforeExpiry = loadCachedGalleryState(storage, now + GALLERY_CACHE_MAX_AGE_MS - 1000);
    assert.equal(beforeExpiry.photos.length, 1);
    assert.equal(beforeExpiry.isExpired, false);

    // Expired past 7 days: cleared and falls back
    const afterExpiry = loadCachedGalleryState(storage, now + GALLERY_CACHE_MAX_AGE_MS + 1000);
    assert.equal(afterExpiry.isExpired, true);
    assert.equal(afterExpiry.source, 'fallback');
    assert.equal(afterExpiry.photos.length, TEMPLE_SEED_PHOTOS.length);
    assert.equal(storage.getItem(GALLERY_CACHE_KEY), null);
  });

  it('caps saved gallery cache items and preserves confirmed empty live album without seed fallback', () => {
    const storage = makeMemoryStorage();
    const now = 20_000_000;
    const manyPhotos = Array.from({ length: GALLERY_CACHE_MAX_ITEMS + 25 }, (_, i) => ({
      id: `p-${i}`,
      baseUrl: `https://lh3.googleusercontent.com/pw/AP1Gcz${String(i).padStart(40, '0')}`,
      index: i + 1,
    }));
    saveCachedGalleryState(storage, { photos: manyPhotos, source: 'live', order: 'newest' }, now);
    const loadedMany = loadCachedGalleryState(storage, now + 5000);
    assert.equal(loadedMany.photos.length, GALLERY_CACHE_MAX_ITEMS);

    // Confirmed empty live update supersedes stale cache without reverting to seed photos
    saveCachedGalleryState(storage, { photos: [], source: 'live', order: 'album', emptyConfirmed: true }, now + 6000);
    const loadedEmpty = loadCachedGalleryState(storage, now + 7000);
    assert.equal(loadedEmpty.isEmptyConfirmed, true);
    assert.deepEqual(loadedEmpty.photos, []);
  });

  it('prunes withdrawn media ONLY from app-managed gallery caches and preserves unrelated caches', async () => {
    const fake = makeFakeCaches({
      [GALLERY_MEDIA_CACHE_NAME]: [
        `${VALID_PHOTO_A}=w360-h360-c`,
        `${VALID_PHOTO_B}=w1080`,
        `${VALID_PHOTO_C}=w360-h360-c`,
      ],
      [GALLERY_FEED_CACHE_NAME]: [
        'https://swami-darbar-jsp.ai.studio/api/gallery/temple-photos',
      ],
      'swami-youtube-thumbs-cache': ['https://i.ytimg.com/vi/EE_JQ03aKkY/hqdefault.jpg'],
      'google-fonts-cache': ['https://fonts.googleapis.com/css2?family=Poppins'],
    });

    const firstPass = await pruneWithdrawnGalleryMediaCaches([VALID_PHOTO_A], {
      cachesApi: fake.api,
    });
    assert.equal(firstPass.deletedMediaCount, 2);
    assert.equal(firstPass.deletedFeedCount, 0);
    let snap = fake.snapshot();
    assert.deepEqual(snap[GALLERY_MEDIA_CACHE_NAME], [`${VALID_PHOTO_A}=w360-h360-c`]);
    assert.equal(snap['swami-youtube-thumbs-cache'].length, 1);
    assert.equal(snap['google-fonts-cache'].length, 1);

    // Confirmed empty live album clears remaining media + feed cache only
    const emptyPass = await pruneWithdrawnGalleryMediaCaches([], {
      clearFeedCache: true,
      cachesApi: fake.api,
    });
    assert.equal(emptyPass.deletedMediaCount, 1);
    assert.equal(emptyPass.deletedFeedCount, 1);
    snap = fake.snapshot();
    assert.deepEqual(snap[GALLERY_MEDIA_CACHE_NAME], []);
    assert.deepEqual(snap[GALLERY_FEED_CACHE_NAME], []);
    assert.equal(snap['swami-youtube-thumbs-cache'].length, 1);
    assert.equal(snap['google-fonts-cache'].length, 1);
  });
});

describe('SEC-03 Security Headers, Inline Handlers & Workbox Retention', () => {
  it('buildSecurityHeaders keeps enforced baseline and emits compatible Report-Only CSP without HSTS', () => {
    const headers = buildSecurityHeaders();
    assert.equal(headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
    assert.equal(headers['Permissions-Policy'], 'camera=(), microphone=(), geolocation=(), payment=()');
    assert.equal(headers['Content-Security-Policy'], "base-uri 'self'; object-src 'none'");
    assert.equal('Strict-Transport-Security' in headers, false);

    const ro = headers['Content-Security-Policy-Report-Only'];
    assert.ok(ro.includes("default-src 'self'"));
    assert.ok(ro.includes("script-src 'self' 'wasm-unsafe-eval'"));
    assert.ok(!ro.includes("'unsafe-eval'"));
    assert.ok(ro.includes("worker-src 'self' blob:"));
    assert.ok(ro.includes("frame-ancestors 'self' https://aistudio.google.com https://*.aistudio.google.com https://ai.studio https://*.ai.studio"));
    assert.ok(ro.includes("object-src 'none'"));
    assert.ok(ro.includes("base-uri 'self'"));
    assert.ok(ro.includes("form-action 'self'"));
    assert.ok(ro.includes('https://lh3.googleusercontent.com'));
    assert.ok(ro.includes('https://i.ytimg.com'));
    assert.ok(ro.includes('https://www.youtube-nocookie.com'));
    assert.ok(ro.includes('https://fonts.googleapis.com'));
    assert.ok(ro.includes('https://fonts.gstatic.com'));
  });

  it('index.html has zero inline event handler attributes (onload/onerror/onclick)', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    assert.equal(/\bon[a-z]+\s*=/i.test(html), false);
    assert.ok(html.includes('id="swami-google-fonts"'));
    assert.ok(html.includes('id="swami-splash-img"'));
  });

  it('vite.config.ts enforces shortened gallery cache retention (1d feed, 7d / 60 photos)', () => {
    const cfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    assert.match(cfg, /cacheName:\s*'swami-gallery-feed-cache'[\s\S]*?maxEntries:\s*3,[\s\S]*?maxAgeSeconds:\s*60 \* 60 \* 24,/);
    assert.match(cfg, /cacheName:\s*'swami-temple-photos-cache'[\s\S]*?maxEntries:\s*60,[\s\S]*?maxAgeSeconds:\s*60 \* 60 \* 24 \* 7,/);
  });
});
