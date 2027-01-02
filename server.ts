import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_DEV_FLAG = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';
const HAS_DIST_BUILD = fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));
const IS_PROD = !IS_DEV_FLAG && (process.env.NODE_ENV === 'production' || HAS_DIST_BUILD);

// Fixed, allowlisted official YouTube channel metadata for @kumudinidabade
const YOUTUBE_CHANNEL_ID = 'UCO0GP_5MwcHC5E8WJj-t_hg';
const YOUTUBE_CHANNEL_HANDLE = '@kumudinidabade';
const YOUTUBE_CHANNEL_NAME = 'Swaamirajmaaulii';
const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@kumudinidabade';
const YOUTUBE_SUBSCRIBE_URL = 'https://www.youtube.com/@kumudinidabade?sub_confirmation=1';
const YOUTUBE_RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`;

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const REFRESH_COOLDOWN_MS = 3 * 1000; // 3 seconds

// Fixed, allowlisted official Google Photos shared album for Jaysingpur Seva Darbar
const TEMPLE_ALBUM_SHARE_URL = 'https://photos.app.goo.gl/Wi3gkoXLGPUSQeeX7';
const TEMPLE_ALBUM_TITLE = 'Swami Samarth Darbar';
const GOOGLE_PHOTO_URL_REGEX = /https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,}/g;
const GALLERY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (manual refresh bypasses)
const GALLERY_REFRESH_COOLDOWN_MS = 1000; // 1 second coalescing guard
export const MAX_PHOTO_DOWNLOAD_BYTES = 15 * 1024 * 1024; // 15 MB hard download cap
const MAX_RSS_RESPONSE_BYTES = 1 * 1024 * 1024; // 1 MB upstream YouTube XML cap
const MAX_GALLERY_HTML_BYTES = 5 * 1024 * 1024; // 5 MB upstream Google Photos HTML cap
const ALLOWED_DOWNLOAD_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_CONCURRENT_PHOTO_DOWNLOADS = 10;
export const MAX_DOWNLOADS_PER_IP_PER_MIN = 30;
export const MAX_RATE_LIMIT_ENTRIES = 500;
export const MAX_OVERFLOW_DOWNLOADS_PER_MIN = 30;
const DOWNLOAD_RATE_WINDOW_MS = 60 * 1000;
const OVERFLOW_RATE_LIMIT_KEY = '__overflow__';
let activePhotoDownloads = 0;

export function normalizeClientIp(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'unknown';
  return trimmed.toLowerCase().startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
}

/**
 * Only enables Express proxy trust when an operator explicitly configures a verified hop count (1..5).
 * Defaults to `false` so spoofed X-Forwarded-For headers are ignored when hosting topology is unverified.
 */
export function resolveTrustProxySetting(envValue = process.env.TRUST_PROXY_HOPS): false | number {
  if (typeof envValue !== 'string' || !/^[1-5]$/.test(envValue.trim())) {
    return false;
  }
  return Number(envValue.trim());
}

export function resolveClientRateLimitKey(
  req: { ip?: string; socket?: { remoteAddress?: string | undefined } },
  trustProxySetting: false | number
): string {
  if (trustProxySetting !== false && typeof req.ip === 'string' && req.ip.trim()) {
    return normalizeClientIp(req.ip);
  }
  const socketIp = typeof req.socket?.remoteAddress === 'string' ? req.socket.remoteAddress : '';
  return normalizeClientIp(socketIp);
}

export interface DownloadRateLimiterOptions {
  maxPerWindow?: number;
  windowMs?: number;
  maxEntries?: number;
  maxOverflowPerWindow?: number;
}

export interface DownloadRateCheckResult {
  allowed: boolean;
  overflow: boolean;
}

export function createDownloadRateLimiter(options: DownloadRateLimiterOptions = {}) {
  const maxPerWindow = options.maxPerWindow ?? MAX_DOWNLOADS_PER_IP_PER_MIN;
  const windowMs = options.windowMs ?? DOWNLOAD_RATE_WINDOW_MS;
  const maxEntries = options.maxEntries ?? MAX_RATE_LIMIT_ENTRIES;
  const maxOverflowPerWindow = options.maxOverflowPerWindow ?? MAX_OVERFLOW_DOWNLOADS_PER_MIN;

  const entries = new Map<string, { count: number; resetAt: number }>();
  let overflowBucket: { count: number; resetAt: number } | null = null;

  function sweepExpired(now: number) {
    for (const [key, val] of entries.entries()) {
      if (now >= val.resetAt) entries.delete(key);
    }
    if (overflowBucket && now >= overflowBucket.resetAt) {
      overflowBucket = null;
    }
  }

  return {
    check(rawKey: string, now: number): DownloadRateCheckResult {
      const key = normalizeClientIp(rawKey);
      const existing = entries.get(key);
      if (existing && now < existing.resetAt) {
        if (existing.count >= maxPerWindow) {
          return { allowed: false, overflow: false };
        }
        existing.count += 1;
        return { allowed: true, overflow: false };
      }

      if (existing) {
        entries.delete(key);
      }

      if (entries.size >= maxEntries) {
        sweepExpired(now);
      }

      // Never evict active counting clients to prevent limit-reset bypass under IP floods.
      // Route unseen excess keys into a single strictly bounded overflow bucket.
      if (entries.size >= maxEntries) {
        if (!overflowBucket || now >= overflowBucket.resetAt) {
          overflowBucket = { count: 1, resetAt: now + windowMs };
          return { allowed: maxOverflowPerWindow >= 1, overflow: true };
        }
        if (overflowBucket.count >= maxOverflowPerWindow) {
          return { allowed: false, overflow: true };
        }
        overflowBucket.count += 1;
        return { allowed: true, overflow: true };
      }

      entries.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, overflow: false };
    },
    size(): number {
      return entries.size;
    },
    clear(): void {
      entries.clear();
      overflowBucket = null;
    },
    overflowKey: OVERFLOW_RATE_LIMIT_KEY,
  };
}

const downloadRateLimiter = createDownloadRateLimiter();

export function buildSecurityHeaders(): Record<string, string> {
  const reportOnlyDirectives = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://i.ytimg.com",
    "media-src 'self' data: blob:",
    "connect-src 'self' blob: data: https://fonts.googleapis.com https://fonts.gstatic.com https://lh3.googleusercontent.com https://i.ytimg.com",
    "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
    "frame-ancestors 'self' https://aistudio.google.com https://*.aistudio.google.com https://ai.studio https://*.ai.studio",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Content-Security-Policy': "base-uri 'self'; object-src 'none'",
    'Content-Security-Policy-Report-Only': reportOnlyDirectives,
  };
}

async function readBoundedResponseText(response: globalThis.Response, maxBytes: number): Promise<string> {
  const rawLen = response.headers.get('content-length');
  const declared = rawLen !== null ? Number(rawLen) : NaN;
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error('UPSTREAM_RESPONSE_TOO_LARGE');
  }
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error('UPSTREAM_RESPONSE_TOO_LARGE');
    }
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('UPSTREAM_RESPONSE_TOO_LARGE');
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}

interface TemplePhotoItem {
  id: string;
  baseUrl: string;
  index: number;
  takenAt?: number;
}

const SEED_TEMPLE_PHOTOS: TemplePhotoItem[] = [
  'https://lh3.googleusercontent.com/pw/AP1GczPx3-YcCgJH8oFM8BOdnFAeAGk5QgmOaQZ6e-EsspkA9XkcC7jedv5EVCveBeWg7j4ZW4QmKTH2tq_76rzsvrAbviQhGFPVhB-OA4m_nJbpMc3hzYo',
  'https://lh3.googleusercontent.com/pw/AP1GczO4llDimcN7-2am-8kvxlfbgnAWHgBGBbo2XhHHTm2rwvlzISCC8TX5h2wjAM4i9MtUsOwX8eJhZnqbC4WO_es3HlNPzPlDbI1Lv-7Kcr4Fl4Lu5OM',
  'https://lh3.googleusercontent.com/pw/AP1GczPpsyWHA8fJLY5wUB-B_T7Ih0EmREN5Shs9nqsIykVAwACczYjSu46tZ5oxQlCxu5o0VENVU_Kb3SJZI9UfOUyzbvLNX6kFr9icrn_w1I18KNsLjWQ',
  'https://lh3.googleusercontent.com/pw/AP1GczMtYOaizJ1zWvgG5AhM-tKOU6qNn-dd8cS9eDHuNhY8V0Eb7rK-2dXTb9CzjiXA2WC_Wv1PjXYp3miKHsnKoE4PzJ7IJG7il_jLIPuq0usc3myIHeU',
  'https://lh3.googleusercontent.com/pw/AP1GczMbn0F596teJjT-pEUs_VamGy3JAEtMcg3Mlp7EMylRvZGx1loK4xFSSsAEFQaUrx9ELg-THslvWmA1sXZPXA1XqOnIOjrzO-JexlbfdJyK8dC9WkE',
  'https://lh3.googleusercontent.com/pw/AP1GczMDba03_lrODdZxAIuMYo8ZvK1fAPUPCxLlHbvUpoN_138umLI-7N-4eegjMSp9FNdHOM_qcpwFlzGL1aLDvg2Hh-KV_OUSY0p_ibMvJW31UJIEaEM',
].map((baseUrl, idx) => ({
  id: `seed-${idx + 1}`,
  baseUrl,
  index: idx + 1,
}));

let cachedGalleryPhotos: TemplePhotoItem[] | null = null;
let cachedGalleryEmptyConfirmed = false;
let cachedGalleryTitle = TEMPLE_ALBUM_TITLE;
let cachedGalleryOrder: 'newest' | 'album' = 'album';
let cachedGalleryAtMs = 0;
let inFlightGalleryPromise: Promise<{
  title: string;
  photos: TemplePhotoItem[];
  order: 'newest' | 'album';
  emptyConfirmed: boolean;
}> | null = null;

interface ChannelVideo {
  videoId: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  watchUrl: string;
}

interface ChannelFeedPayload {
  channel: {
    id: string;
    name: string;
    handle: string;
    url: string;
    subscribeUrl: string;
  };
  videos: ChannelVideo[];
  fetchedAt: string;
  source: 'live' | 'cache' | 'fallback';
}

const SEED_VIDEOS: ChannelVideo[] = [
  {
    videoId: 'EE_JQ03aKkY',
    title: 'Swami Vasale Swami Basale | Kumudini Dabade | Shri Swami Samarth Darbar Jaysingpur | Music Video',
    publishedAt: '2026-02-26T00:00:00Z',
    thumbnailUrl: 'https://i.ytimg.com/vi/EE_JQ03aKkY/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=EE_JQ03aKkY',
  },
  {
    videoId: 'lyW-xRJ6OOk',
    title: 'Kaay Zhala Swami | Kumudini Dabade | Shri Swami Samarth Darbar Jaysingpur | Music Video',
    publishedAt: '2025-07-11T00:00:00Z',
    thumbnailUrl: 'https://i.ytimg.com/vi/lyW-xRJ6OOk/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=lyW-xRJ6OOk',
  },
  {
    videoId: 'HemJIE_1nBA',
    title: 'Mi Aan Maze Swami | Kumudini Dabade | Shri Swami Samarth Darbar Jaysingpur | Music Video',
    publishedAt: '2025-04-26T00:00:00Z',
    thumbnailUrl: 'https://i.ytimg.com/vi/HemJIE_1nBA/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=HemJIE_1nBA',
  },
  {
    videoId: 'Zr-JRDNWce8',
    title: 'Swami Maze Swami Maze | Kumudini Dabade | Shri Swami Samarth Darbar Jaysingpur | Music Video',
    publishedAt: '2024-12-15T00:00:00Z',
    thumbnailUrl: 'https://i.ytimg.com/vi/Zr-JRDNWce8/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=Zr-JRDNWce8',
  },
];

let cachedVideos: ChannelVideo[] | null = null;
let cachedAtMs = 0;
let inFlightVideosPromise: Promise<ChannelVideo[]> | null = null;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .trim();
}

function parseYouTubeAtomFeed(xml: string): ChannelVideo[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const parsed: ChannelVideo[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
    const publishedMatch = entry.match(/<published>([^<]+)<\/published>/);

    const videoId = idMatch?.[1]?.trim() || '';
    if (!VIDEO_ID_REGEX.test(videoId) || seen.has(videoId)) {
      continue;
    }
    seen.add(videoId);

    const rawTitle = titleMatch?.[1] || 'Shree Swami Samarth Bhajan';
    const title = decodeXmlEntities(rawTitle);
    const publishedAt = publishedMatch?.[1]?.trim() || new Date().toISOString();

    parsed.push({
      videoId,
      title,
      publishedAt,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    });
  }

  return parsed;
}

async function fetchLiveChannelVideos(): Promise<ChannelVideo[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(YOUTUBE_RSS_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SwamiSamarthSevaApp/1.0 (+https://youtube.com/@kumudinidabade)',
        Accept: 'application/atom+xml, application/xml, text/xml',
      },
    });

    if (!response.ok) {
      throw new Error(`YouTube feed HTTP ${response.status}`);
    }

    const xmlText = await readBoundedResponseText(response, MAX_RSS_RESPONSE_BYTES);
    const videos = parseYouTubeAtomFeed(xmlText);
    if (videos.length === 0) {
      throw new Error('Empty YouTube feed response');
    }

    return videos;
  } finally {
    clearTimeout(timeout);
  }
}

export function parseGooglePhotosFromHtml(html: string): {
  title: string;
  photos: TemplePhotoItem[];
  order: 'newest' | 'album';
  emptyConfirmed: boolean;
} {
  const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/);
  const rawTitle = titleMatch?.[1] ? decodeXmlEntities(titleMatch[1]) : TEMPLE_ALBUM_TITLE;

  // Primary: parse structured AF_initDataCallback('ds:1') so we get true photo timestamps
  // and can present newly added photos first (instead of burying them at the end of a 140+ album).
  const ds1Match = html.match(/AF_initDataCallback\(\{key:\s*'ds:1'[^}]*data:([\s\S]*?),\s*sideChannel:/);
  if (ds1Match?.[1]) {
    try {
      const parsed = JSON.parse(ds1Match[1]) as unknown[];
      const items = Array.isArray(parsed?.[1]) ? parsed[1] : null;
      const metaTitle =
        Array.isArray(parsed?.[3]) && typeof parsed[3][1] === 'string' && parsed[3][1].trim()
          ? parsed[3][1].trim()
          : rawTitle;
      const seen = new Set<string>();
      const collected: Array<{ id: string; baseUrl: string; takenAt: number }> = [];

      if (items) {
        for (const item of items) {
          if (!Array.isArray(item)) continue;
          const itemId = typeof item[0] === 'string' && /^[A-Za-z0-9_-]{8,}$/.test(item[0]) ? item[0] : '';
          const mediaArr = Array.isArray(item[1]) ? item[1] : null;
          const rawUrl = mediaArr && typeof mediaArr[0] === 'string' ? mediaArr[0].trim() : '';
          if (!/^https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,}$/.test(rawUrl)) continue;
          if (seen.has(rawUrl)) continue;
          seen.add(rawUrl);
          const rawTs = typeof item[2] === 'number' && Number.isFinite(item[2]) ? item[2] : 0;
          collected.push({ id: itemId, baseUrl: rawUrl, takenAt: rawTs });
        }

        if (collected.length > 0) {
          const hasTimestamps = collected.some(entry => entry.takenAt > 0);
          if (hasTimestamps) {
            collected.sort((a, b) => b.takenAt - a.takenAt);
          }
          return {
            title: metaTitle,
            order: hasTimestamps ? 'newest' : 'album',
            emptyConfirmed: false,
            photos: collected.map((entry, idx) => ({
              id: entry.id || `gp-${idx + 1}`,
              baseUrl: entry.baseUrl,
              index: idx + 1,
              ...(entry.takenAt > 0 ? { takenAt: entry.takenAt } : {}),
            })),
          };
        }

        if (items.length === 0) {
          return {
            title: metaTitle,
            order: 'album',
            emptyConfirmed: true,
            photos: [],
          };
        }
      }
    } catch {
      // Fall through safely to regex extraction if Google changes ds:1 structure
    }
  }

  // Fallback: direct regex extraction (reverse order approximates newest-first for append-only albums)
  const rawMatches = html.match(GOOGLE_PHOTO_URL_REGEX) || [];
  const seen = new Set<string>();
  const uniqueUrls: string[] = [];
  for (const url of rawMatches) {
    if (seen.has(url)) continue;
    seen.add(url);
    uniqueUrls.push(url);
  }

  if (uniqueUrls.length === 0) {
    throw new Error('No photos found in shared album');
  }

  return {
    title: rawTitle,
    order: 'album',
    emptyConfirmed: false,
    photos: uniqueUrls.map((baseUrl, idx) => ({
      id: `gp-${idx + 1}`,
      baseUrl,
      index: idx + 1,
    })),
  };
}

async function fetchLiveTempleAlbumPhotos(): Promise<{
  title: string;
  photos: TemplePhotoItem[];
  order: 'newest' | 'album';
  emptyConfirmed: boolean;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(TEMPLE_ALBUM_SHARE_URL, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    });

    if (!response.ok) {
      throw new Error(`Google Photos album HTTP ${response.status}`);
    }

    const html = await readBoundedResponseText(response, MAX_GALLERY_HTML_BYTES);
    return parseGooglePhotosFromHtml(html);
  } finally {
    clearTimeout(timeout);
  }
}

function getCoalescedLiveChannelVideos(): Promise<ChannelVideo[]> {
  if (!inFlightVideosPromise) {
    inFlightVideosPromise = fetchLiveChannelVideos().finally(() => {
      inFlightVideosPromise = null;
    });
  }
  return inFlightVideosPromise;
}

function getCoalescedLiveTempleAlbumPhotos(): Promise<{
  title: string;
  photos: TemplePhotoItem[];
  order: 'newest' | 'album';
  emptyConfirmed: boolean;
}> {
  if (!inFlightGalleryPromise) {
    inFlightGalleryPromise = fetchLiveTempleAlbumPhotos().finally(() => {
      inFlightGalleryPromise = null;
    });
  }
  return inFlightGalleryPromise;
}

export interface PhotoDownloadOptions {
  url: string;
  fileNamePrefix: string;
  maxBytes?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Streams an upstream image directly to the HTTP response while enforcing:
 * - Hard download byte cap even when upstream omits Content-Length
 * - Immediate upstream abort when client disconnects
 * - Distinct error status codes for timeout (504), oversized payload (413), and other upstream failures (502)
 */
export async function streamBoundedImageDownload(
  _req: Request,
  res: Response,
  options: PhotoDownloadOptions
): Promise<void> {
  const maxBytes = options.maxBytes ?? MAX_PHOTO_DOWNLOAD_BYTES;
  const timeoutMs = options.timeoutMs ?? 12000;
  const fetchFn = options.fetchImpl ?? fetch;

  const controller = new AbortController();
  let timedOut = false;
  let clientDisconnected = false;
  let exceededLimit = false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

  const onClientClose = () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      controller.abort(new Error('CLIENT_DISCONNECTED'));
      if (reader) {
        void reader.cancel().catch(() => {});
      }
    }
  };

  res.on('close', onClientClose);
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error('UPSTREAM_TIMEOUT'));
    if (reader) {
      void reader.cancel().catch(() => {});
    }
    if (!clientDisconnected && !res.writableEnded && !res.destroyed) {
      if (!res.headersSent) {
        res.status(504).json({ error: 'Photo download timed out' });
      } else {
        res.destroy(new Error('UPSTREAM_TIMEOUT'));
      }
    }
  }, timeoutMs);

  try {
    const upstream = await fetchFn(options.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
        Accept: 'image/*',
      },
    });

    if (!upstream.ok) {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Unable to fetch photo for download' });
      }
      return;
    }

    const rawContentType = (upstream.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_DOWNLOAD_IMAGE_TYPES.has(rawContentType)) {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Unexpected response format' });
      }
      return;
    }
    const contentType = rawContentType;

    const rawContentLength = upstream.headers.get('content-length');
    const declaredLength = rawContentLength !== null ? Number(rawContentLength) : NaN;
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      exceededLimit = true;
      controller.abort(new Error('PAYLOAD_TOO_LARGE'));
      if (upstream.body) {
        void upstream.body.cancel().catch(() => {});
      }
      if (!res.headersSent) {
        res.status(413).json({ error: 'Photo exceeds maximum allowed download size' });
      }
      return;
    }

    if (!upstream.body) {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Empty upstream photo response' });
      }
      return;
    }

    const ext = contentType.includes('png')
      ? 'png'
      : contentType.includes('webp')
      ? 'webp'
      : 'jpg';

    reader = upstream.body.getReader();
    let totalBytes = 0;

    while (true) {
      if (clientDisconnected || timedOut) {
        break;
      }

      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        exceededLimit = true;
        controller.abort(new Error('PAYLOAD_TOO_LARGE'));
        await reader.cancel().catch(() => {});
        if (!res.headersSent) {
          res.status(413).json({ error: 'Photo exceeds maximum allowed download size' });
        } else {
          res.destroy();
        }
        return;
      }

      if (!res.headersSent) {
        res.setHeader('Content-Type', contentType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${options.fileNamePrefix}.${ext}"`
        );
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (Number.isFinite(declaredLength) && declaredLength >= 0 && declaredLength <= maxBytes) {
          res.setHeader('Content-Length', String(declaredLength));
        }
      }

      const chunkBuf = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      const canContinue = res.write(chunkBuf);
      if (!canContinue && !clientDisconnected && !res.destroyed) {
        await new Promise<void>((resolve) => {
          const onDrain = () => {
            res.off('close', onClose);
            resolve();
          };
          const onClose = () => {
            res.off('drain', onDrain);
            resolve();
          };
          res.once('drain', onDrain);
          res.once('close', onClose);
        });
      }
    }

    if (!clientDisconnected && !res.writableEnded && !res.destroyed) {
      if (exceededLimit) {
        if (!res.headersSent) {
          res.status(413).json({ error: 'Photo exceeds maximum allowed download size' });
        } else {
          res.destroy();
        }
      } else if (timedOut) {
        if (!res.headersSent) {
          res.status(504).json({ error: 'Photo download timed out' });
        } else {
          res.destroy();
        }
      } else if (!res.headersSent) {
        res.status(502).json({ error: 'Empty upstream photo response' });
      } else {
        res.end();
      }
    }
  } catch {
    if (clientDisconnected || res.writableEnded || res.destroyed) {
      return;
    }
    if (exceededLimit) {
      if (!res.headersSent) {
        res.status(413).json({ error: 'Photo exceeds maximum allowed download size' });
      } else {
        res.destroy();
      }
      return;
    }
    if (timedOut) {
      if (!res.headersSent) {
        res.status(504).json({ error: 'Photo download timed out' });
      } else {
        res.destroy();
      }
      return;
    }
    if (!res.headersSent) {
      res.status(502).json({ error: 'Upstream photo download failed' });
    } else {
      res.destroy();
    }
  } finally {
    clearTimeout(timeout);
    res.off('close', onClientClose);
  }
}

async function startServer() {
  const app = express();
  const trustProxySetting = resolveTrustProxySetting();
  app.set('trust proxy', trustProxySetting);
  app.disable('x-powered-by');
  const securityHeaders = buildSecurityHeaders();
  app.use((_req: Request, res: Response, next) => {
    for (const [headerName, headerValue] of Object.entries(securityHeaders)) {
      res.setHeader(headerName, headerValue);
    }
    next();
  });

  // Live YouTube channel feed proxy for @kumudinidabade (auto-updates with new uploads)
  app.get('/api/youtube/kumudinidabade', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    const now = Date.now();
    const cacheAge = now - cachedAtMs;

    const channelInfo = {
      id: YOUTUBE_CHANNEL_ID,
      name: YOUTUBE_CHANNEL_NAME,
      handle: YOUTUBE_CHANNEL_HANDLE,
      url: YOUTUBE_CHANNEL_URL,
      subscribeUrl: YOUTUBE_SUBSCRIBE_URL,
    };

    const canUseCache =
      cachedVideos !== null &&
      ((!forceRefresh && cacheAge < CACHE_TTL_MS) ||
        (forceRefresh && cacheAge < REFRESH_COOLDOWN_MS));

    if (canUseCache && cachedVideos) {
      const payload: ChannelFeedPayload = {
        channel: channelInfo,
        videos: cachedVideos,
        fetchedAt: new Date(cachedAtMs).toISOString(),
        source: 'cache',
      };
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json(payload);
      return;
    }

    try {
      const liveVideos = await getCoalescedLiveChannelVideos();
      cachedVideos = liveVideos;
      cachedAtMs = Date.now();

      const payload: ChannelFeedPayload = {
        channel: channelInfo,
        videos: liveVideos,
        fetchedAt: new Date(cachedAtMs).toISOString(),
        source: 'live',
      };
      res.setHeader('Cache-Control', 'no-cache');
      res.json(payload);
    } catch {
      const fallbackVideos = cachedVideos && cachedVideos.length > 0 ? cachedVideos : SEED_VIDEOS;
      const payload: ChannelFeedPayload = {
        channel: channelInfo,
        videos: fallbackVideos,
        fetchedAt: new Date(cachedAtMs || now).toISOString(),
        source: cachedVideos ? 'cache' : 'fallback',
      };
      res.setHeader('Cache-Control', 'no-cache');
      res.json(payload);
    }
  });

  // Allowlisted Google Photos shared album proxy for Jaysingpur Seva Darbar Gallery
  app.get('/api/gallery/temple-photos', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    const now = Date.now();
    const cacheAge = now - cachedGalleryAtMs;

    const canUseCache =
      cachedGalleryPhotos !== null &&
      ((!forceRefresh && cacheAge < GALLERY_CACHE_TTL_MS) ||
        (forceRefresh && cacheAge < GALLERY_REFRESH_COOLDOWN_MS));

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');

    if (canUseCache && cachedGalleryPhotos) {
      res.json({
        album: {
          title: cachedGalleryTitle,
          shareUrl: TEMPLE_ALBUM_SHARE_URL,
        },
        photos: cachedGalleryPhotos,
        totalCount: cachedGalleryPhotos.length,
        fetchedAt: new Date(cachedGalleryAtMs).toISOString(),
        source: 'cache',
        order: cachedGalleryOrder,
        ...(cachedGalleryEmptyConfirmed && cachedGalleryPhotos.length === 0 ? { emptyConfirmed: true } : {}),
      });
      return;
    }

    try {
      const live = await getCoalescedLiveTempleAlbumPhotos();
      cachedGalleryPhotos = live.photos;
      cachedGalleryEmptyConfirmed = live.emptyConfirmed;
      cachedGalleryTitle = live.title;
      cachedGalleryOrder = live.order;
      cachedGalleryAtMs = Date.now();

      res.json({
        album: {
          title: live.title,
          shareUrl: TEMPLE_ALBUM_SHARE_URL,
        },
        photos: live.photos,
        totalCount: live.photos.length,
        fetchedAt: new Date(cachedGalleryAtMs).toISOString(),
        source: 'live',
        order: live.order,
        ...(live.emptyConfirmed ? { emptyConfirmed: true } : {}),
      });
    } catch {
      const hasCachedLiveEmpty = cachedGalleryPhotos !== null && cachedGalleryEmptyConfirmed && cachedGalleryPhotos.length === 0;
      const fallbackPhotos = hasCachedLiveEmpty
        ? []
        : cachedGalleryPhotos && cachedGalleryPhotos.length > 0
        ? cachedGalleryPhotos
        : SEED_TEMPLE_PHOTOS;
      res.json({
        album: {
          title: cachedGalleryTitle,
          shareUrl: TEMPLE_ALBUM_SHARE_URL,
        },
        photos: fallbackPhotos,
        totalCount: fallbackPhotos.length,
        fetchedAt: new Date(cachedGalleryAtMs || now).toISOString(),
        source: cachedGalleryPhotos !== null ? 'cache' : 'fallback',
        order: cachedGalleryOrder,
        ...(hasCachedLiveEmpty ? { emptyConfirmed: true } : {}),
      });
    }
  });

  // Read-only, allowlisted high-res photo download proxy for Sevaks (no SSRF, lookup by index only)
  app.get('/api/gallery/download', async (req: Request, res: Response) => {
    const rawIdx = Number(req.query.index);
    if (!Number.isInteger(rawIdx) || rawIdx < 1 || rawIdx > 1000) {
      res.status(400).json({ error: 'Invalid photo index' });
      return;
    }

    let pool = cachedGalleryPhotos;
    if (pool === null || (pool.length === 0 && !cachedGalleryEmptyConfirmed)) {
      try {
        const live = await getCoalescedLiveTempleAlbumPhotos();
        cachedGalleryPhotos = live.photos;
        cachedGalleryEmptyConfirmed = live.emptyConfirmed;
        cachedGalleryTitle = live.title;
        cachedGalleryOrder = live.order;
        cachedGalleryAtMs = Date.now();
        pool = live.photos;
      } catch {
        pool = SEED_TEMPLE_PHOTOS;
      }
    }

    const photo = pool[rawIdx - 1];
    if (!photo || !/^https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,}$/.test(photo.baseUrl)) {
      res.status(404).json({ error: 'Photo not found in album' });
      return;
    }

    const clientIp = resolveClientRateLimitKey(req, trustProxySetting);
    const rateResult = downloadRateLimiter.check(clientIp, Date.now());
    if (!rateResult.allowed) {
      res.status(429).json({ error: 'Too many photo download requests. Please retry shortly.' });
      return;
    }
    if (activePhotoDownloads >= MAX_CONCURRENT_PHOTO_DOWNLOADS) {
      res.status(429).json({ error: 'Photo downloads are busy. Please retry shortly.' });
      return;
    }

    activePhotoDownloads += 1;
    try {
      await streamBoundedImageDownload(req, res, {
        url: `${photo.baseUrl}=w1800`,
        fileNamePrefix: `swami-samarth-darbar-darshan-${rawIdx}`,
        maxBytes: MAX_PHOTO_DOWNLOAD_BYTES,
        timeoutMs: 12000,
      });
    } finally {
      activePhotoDownloads = Math.max(0, activePhotoDownloads - 1);
    }
  });

  // Strict allowlisted OCR language pack route: serves raw .traineddata.gz bytes with
  // explicit application/octet-stream and NO Content-Encoding: gzip header so browsers/proxies
  // never auto-decompress the archive before Tesseract.js reads it.
  const ALLOWED_OCR_LANG_FILES = new Set(['eng.traineddata.gz', 'mar.traineddata.gz']);
  app.get('/ocr/lang/:file', (req: Request, res: Response) => {
    const file = String(req.params.file || '');
    if (!ALLOWED_OCR_LANG_FILES.has(file)) {
      res.status(404).end();
      return;
    }
    const baseDir = path.resolve(__dirname, IS_PROD ? 'dist' : 'public', 'ocr', 'lang');
    const resolved = path.resolve(baseDir, file);
    if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.removeHeader('Content-Encoding');
    res.sendFile(resolved);
  });

  if (!IS_PROD) {
    // Serve a clean no-WebSocket /@vite/client shim in dev so proxied previews never
    // trigger "[vite] Error: WebSocket closed without opened." while preserving CSS injection.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
import '/@vite/env';
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (typeof url !== 'string' || (!url.startsWith('.') && !url.startsWith('/'))) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    // Hashed Vite JS/CSS bundles are safe to cache immutably for 1 year on mobile/low networks
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('sw-custom.js') ||
            filePath.endsWith('registerSW.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.use('/assets', (_req: Request, res: Response) => {
      res.status(404).end();
    });
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  startServer().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
