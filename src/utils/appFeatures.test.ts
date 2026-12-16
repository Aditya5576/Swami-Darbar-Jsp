import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  SUPPORTED_YEARS,
  getMultiYearMonthDays,
} from './calendarMultiYear';
import { calculateRahuKaal, getDayByDate, searchYear } from './calendarLogic';
import { GURUPITH_INFO } from '../data/calendar2026Data';
import { TRANSLATIONS } from './translations';
import {
  SARAMRUT_ADHYAYS,
  TOTAL_SARAMRUT_VERSES,
  getParayanSchedule,
  getParayanDayForAdhyay,
} from '../data/saramrut';
import {
  TEMPLE_ALBUM_INFO,
  TEMPLE_SEED_PHOTOS,
  isValidGooglePhotoBaseUrl,
  buildGooglePhotoUrl,
} from '../data/templeGallery';
import {
  KUMUDINI_SEED_VIDEOS,
  isValidYouTubeVideoId,
} from '../data/youtubeChannel';
import {
  buildTodayNotificationMessage,
  scheduleFutureDailyAlarms,
  testBackgroundNotification,
} from './notificationService';
import {
  getDayNoteKey,
  hasSavedDayNote,
  readDayNote,
  saveDayNote,
  getDayNoteErrorMessage,
} from './dayNotesStorage';
import { streamBoundedImageDownload } from '../../server';
import {
  STOTRA_INDEX,
  STOTRA_CATEGORIES,
  filterStotras,
} from '../data/stotraIndex';
import { STOTRA_CORPUS, getStotraContent } from '../data/stotraCorpus';
import {
  DEFAULT_STOTRA_READER_PREFS,
  loadStotraReaderPrefs,
  saveStotraReaderPrefs,
} from './stotraPrefsStorage';
import {
  validateMediaFile,
  formatBytes,
  prepareOfflineSevaApp,
  precacheCoreCalendarData,
  CALENDAR_PRECACHE_CACHE_NAME,
  CALENDAR_PRECACHE_SNAPSHOT_URL,
  CORE_CALENDAR_PRECACHE_URLS,
  OfflineVaultError,
  classifyOfflineVaultError,
  formatOfflineVaultError,
  getVaultStorageSummary,
  saveOfflineMedia,
  deleteOfflineMedia,
} from './offlineMediaStore';
import {
  JAPA_COUNT_KEY,
  TOTAL_MALAS_KEY,
  loadJapaProgress,
  saveJapaCount,
  saveJapaProgress,
  saveTotalMalas,
} from './japaStorage';
import {
  SARAMRUT_STORAGE_KEYS,
  loadSaramrutBookmark,
  loadSaramrutCompletedAdhyays,
  loadSaramrutLastRead,
  loadSaramrutParayanMode,
  loadSaramrutReaderPrefs,
  saveSaramrutStorageValue,
} from './saramrutStorage';
import {
  BACKUP_FORMAT_ID,
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_FILE_BYTES,
  buildPreRestoreRecoveryFilename,
  clearLastPreRestoreSnapshot,
  exportPersonalBackup,
  getLastPreRestoreSnapshot,
  inspectBackupConflicts,
  isBackupStorageAvailable,
  parseAndValidateBackupJson,
  preparePreRestoreRecoverySnapshot,
  restorePersonalBackup,
  PERSONAL_DATA_RESTORED_EVENT,
} from './personalBackup';
import { PersonalBackupCard } from '../components/PersonalBackupCard';

import { LanguageProvider } from '../context/LanguageContext';
import App from '../App';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { CalendarView } from '../components/CalendarView';
import { FestivalsView, getAnnualEkadashiCount } from '../components/FestivalsView';
import { OfflineMediaPlayer } from '../components/OfflineMediaPlayer';
import { SaramrutView } from '../components/SaramrutView';
import { NityaSevaView } from '../components/NityaSevaView';
import { SwamiVideosView } from '../components/SwamiVideosView';
import { MuhuratAndSevaMargView } from '../components/MuhuratAndSevaMargView';
import { TempleGalleryView } from '../components/TempleGalleryView';
import { DayDetailsModal } from '../components/DayDetailsModal';
import { SearchModal } from '../components/SearchModal';
import { NotificationModal } from '../components/NotificationModal';
import { OfflineVaultModal } from '../components/OfflineVaultModal';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { SplashScreen } from '../components/SplashScreen';
import { WhatsNewModal } from '../components/WhatsNewModal';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { DattaJayantiPosterModal } from '../components/DattaJayantiPosterModal';
import { StotraSangrahView } from '../components/StotraSangrahView';
import {
  DATTA_JAYANTI_2026_INFO,
  DATTA_JAYANTI_2026_DAYS,
  getDattaJayantiScheduleByDate,
  isDattaJayanti2026Date,
} from '../data/dattaJayanti2026';
import {
  LATEST_RELEASE,
  hasUnreadRelease,
  markReleaseAsSeen,
} from '../data/releaseNotes';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if ((entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) && !entry.name.endsWith('.test.ts')) {
      results.push(full);
    }
  }
  return results;
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

// ============================================================================
// 1. MULTI-YEAR CALENDAR & PANCHANG EXHAUSTIVE MATRIX (2025-2030)
// ============================================================================
describe('Multi-Year Calendar & Panchang Exhaustive Matrix (2025-2030)', () => {
  it('validates every single day across all 6 supported years (72 months, 2,191 days)', () => {
    let totalDays = 0;

    for (const year of SUPPORTED_YEARS) {
      let yearTotal = 0;
      const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      const expectedYearTotal = isLeap ? 366 : 365;

      for (let month = 1; month <= 12; month++) {
        const monthDays = getMultiYearMonthDays(year, month);
        const expectedMonthLen = new Date(year, month, 0).getDate();
        assert.equal(
          monthDays.length,
          expectedMonthLen,
          `${year}-${String(month).padStart(2, '0')} should have ${expectedMonthLen} days`
        );

        for (let idx = 0; idx < monthDays.length; idx++) {
          const day = monthDays[idx];
          const expectedDateStr = `${year}-${String(month).padStart(2, '0')}-${String(idx + 1).padStart(2, '0')}`;
          assert.equal(day.date, expectedDateStr);
          assert.equal(day.dayOfMonth, idx + 1);

          const expectedDow = new Date(year, month - 1, idx + 1).getDay();
          assert.equal(day.dayOfWeek, expectedDow, `Weekday mismatch on ${day.date}`);

          assert.ok(day.tithi && day.tithi.trim().length > 0, `Empty tithi on ${day.date}`);
          assert.ok(day.paksha && day.paksha.trim().length > 0, `Empty paksha on ${day.date}`);
          assert.ok(day.nakshatra && day.nakshatra.trim().length > 0, `Empty nakshatra on ${day.date}`);
          assert.ok(day.sunrise && day.sunrise.includes(':'), `Invalid sunrise on ${day.date}`);
          assert.ok(day.sunset && day.sunset.includes(':'), `Invalid sunset on ${day.date}`);
          assert.ok(!/[0-9]/.test(day.sunrise), `Sunrise should use consistent Devanagari digits on ${day.date}: ${day.sunrise}`);
          assert.ok(!/[0-9]/.test(day.sunset), `Sunset should use consistent Devanagari digits on ${day.date}: ${day.sunset}`);
          assert.ok(day.swamiGuidance && day.swamiGuidance.trim().length > 0, `Empty guidance on ${day.date}`);
          assert.ok(day.marathiDayName && day.marathiDayName.trim().length > 0, `Empty marathiDayName on ${day.date}`);
          assert.equal(
            Boolean(day.isEstimated),
            year !== 2026,
            `isEstimated flag mismatch on ${day.date}`
          );
          yearTotal++;
          totalDays++;
        }
      }

      assert.equal(yearTotal, expectedYearTotal, `Year ${year} should have ${expectedYearTotal} days`);
    }

    assert.equal(totalDays, 2191, '2025..2030 inclusive should contain exactly 2,191 days (1 leap year: 2028)');
  });

  it('computes Rahu Kaal cleanly for all 7 weekdays in Marathi and English and handles bad inputs', () => {
    for (let dow = 0; dow <= 6; dow++) {
      const mr = calculateRahuKaal(dow, 'सकाळी ०६:३०', 'सायं ०६:३०', 'mr');
      const en = calculateRahuKaal(dow, '06:30 AM', '06:30 PM', 'en');
      assert.ok(mr.formattedRange.includes('ते'), `Marathi Rahu Kaal for dow=${dow} should contain 'ते'`);
      assert.ok(en.formattedRange.includes('–'), `English Rahu Kaal for dow=${dow} should contain '–'`);
      assert.ok(mr.octantNumber >= 2 && mr.octantNumber <= 8);
      assert.equal(mr.octantNumber, en.octantNumber);
    }

    const badInput = calculateRahuKaal(1, 'invalid', '18:00', 'en');
    assert.ok(badInput.formattedRange.includes('AM') && badInput.octantNumber === 2);
    const outOfRange = calculateRahuKaal(99, '06:00', '18:00', 'en');
    assert.equal(outOfRange.octantNumber, 8);
  });

  it('searches across Marathi, English, case-insensitive, and empty queries safely', () => {
    assert.deepEqual(searchYear('', 2026), []);
    assert.deepEqual(searchYear('   ', 2026), []);

    const enHits = searchYear('gudi padwa', 2026);
    assert.ok(enHits.some(d => d.date === '2026-03-19'));

    const mrCompoundHits = searchYear('लक्ष्मीपूजन', 2026);
    assert.ok(mrCompoundHits.some(d => d.date === '2026-11-08'));

    const estHits = searchYear('Ekadashi', 2027);
    assert.ok(estHits.length > 0 && estHits.every(d => d.isEstimated === true));
  });
});

// ============================================================================
// 2. TRANSLATION DICTIONARY INTEGRITY AUDIT
// ============================================================================
describe('Translation Dictionary Integrity Audit', () => {
  it('ensures identical non-empty key sets in Marathi and English dictionaries', () => {
    const mrKeys = Object.keys(TRANSLATIONS.mr).sort();
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    assert.deepEqual(mrKeys, enKeys, 'TRANSLATIONS.mr and TRANSLATIONS.en must have identical keys');

    for (const key of mrKeys) {
      const mrVal = (TRANSLATIONS.mr as Record<string, string>)[key];
      const enVal = (TRANSLATIONS.en as Record<string, string>)[key];
      assert.ok(typeof mrVal === 'string' && mrVal.trim().length > 0, `Empty MR translation for key "${key}"`);
      assert.ok(typeof enVal === 'string' && enVal.trim().length > 0, `Empty EN translation for key "${key}"`);
    }
  });

  it('verifies every t(...) call across src/ resolves to an existing translation key', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files = collectSourceFiles(srcDir);
    const missing: string[] = [];
    const callRegex = /\bt\(\s*['"]([a-zA-Z0-9_]+)['"]\s*\)/g;

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = callRegex.exec(content)) !== null) {
        const key = match[1];
        if (!(key in TRANSLATIONS.mr) || !(key in TRANSLATIONS.en)) {
          missing.push(`${path.relative(srcDir, file)} -> ${key}`);
        }
      }
    }

    assert.deepEqual(missing, [], `Missing translation keys found: ${missing.join(', ')}`);
  });
});

// ============================================================================
// 3. CHARITRA SARAMRUT DATA & PARAYAN SCHEDULE ENGINE
// ============================================================================
describe('Charitra Saramrut Data & Parayan Engine', () => {
  it('contains all 21 authentic Adhyays totaling 1,104 non-empty verses', () => {
    assert.equal(SARAMRUT_ADHYAYS.length, 21);
    assert.equal(TOTAL_SARAMRUT_VERSES, 1104);

    let sum = 0;
    for (let i = 0; i < 21; i++) {
      const adhyay = SARAMRUT_ADHYAYS[i];
      assert.equal(adhyay.id, i + 1);
      assert.equal(adhyay.verses.length, adhyay.verseCount, `Adhyay ${adhyay.id} verseCount mismatch`);
      assert.ok(adhyay.titleMr.trim().length > 0);
      assert.ok(adhyay.titleEn.trim().length > 0);
      assert.ok(Array.isArray(adhyay.invocation) && adhyay.invocation.length > 0);
      assert.ok(adhyay.closing.trim().length > 0);
      for (const verse of adhyay.verses) {
        assert.ok(verse.trim().length > 0, `Empty verse in Adhyay ${adhyay.id}`);
      }
      sum += adhyay.verses.length;
    }
    assert.equal(sum, 1104);
  });

  it('generates gapless 3-day, 7-day, and 21-day Parayan schedules covering Adhyays 1..21', () => {
    for (const [mode, expectedDays] of [
      ['3day', 3],
      ['7day', 7],
      ['21day', 21],
    ] as const) {
      const schedule = getParayanSchedule(mode);
      assert.equal(schedule.length, expectedDays);
      const covered = schedule.flatMap(d => d.adhyayIds);
      assert.deepEqual(
        covered,
        Array.from({ length: 21 }, (_, idx) => idx + 1),
        `${mode} schedule must cover Adhyays 1..21 cleanly`
      );
    }

    assert.equal(getParayanDayForAdhyay(1, '3day'), 1);
    assert.equal(getParayanDayForAdhyay(7, '3day'), 1);
    assert.equal(getParayanDayForAdhyay(8, '3day'), 2);
    assert.equal(getParayanDayForAdhyay(21, '3day'), 3);
    assert.equal(getParayanDayForAdhyay(4, '7day'), 2);
    assert.equal(getParayanDayForAdhyay(15, '21day'), 15);
    assert.equal(getParayanDayForAdhyay(99, '7day'), 7);
    assert.equal(getParayanDayForAdhyay(0, '7day'), 1);
  });
});

// ============================================================================
// 4. DARSHAN GALLERY & YOUTUBE CHANNEL VALIDATORS
// ============================================================================
describe('Darshan Gallery & YouTube Channel Validators', () => {
  it('validates temple seed photos and blocks untrusted or malformed Google Photo URLs', () => {
    assert.equal(TEMPLE_ALBUM_INFO.shareUrl, 'https://photos.app.goo.gl/Wi3gkoXLGPUSQeeX7');
    assert.ok(TEMPLE_SEED_PHOTOS.length >= 6);

    for (const photo of TEMPLE_SEED_PHOTOS) {
      assert.equal(isValidGooglePhotoBaseUrl(photo.baseUrl), true, `Seed photo ${photo.id} must be valid`);
      const built = buildGooglePhotoUrl(photo.baseUrl, 900);
      assert.equal(built, `${photo.baseUrl}=w900`);
    }

    // Width clamping & square crop
    const validBase = TEMPLE_SEED_PHOTOS[0].baseUrl;
    assert.equal(buildGooglePhotoUrl(validBase, 50), `${validBase}=w180`);
    assert.equal(buildGooglePhotoUrl(validBase, 9999), `${validBase}=w1800`);
    assert.equal(buildGooglePhotoUrl(validBase, 400, true), `${validBase}=w400-h400-c`);

    // Untrusted/malicious URLs must be rejected and fall back safely
    const badUrls = [
      'http://lh3.googleusercontent.com/pw/AP1GczM123456789012345678901234567890',
      'https://evil.example.com/pw/AP1GczM123456789012345678901234567890',
      'javascript:alert(1)',
      'https://lh3.googleusercontent.com/pw/short',
      'https://lh3.googleusercontent.com/pw/AP1GczM123456789012345678901234567890?x=1',
      'https://lh3.googleusercontent.com/pw/AP1GczM123456789012345678901234567890/../etc',
    ];
    for (const bad of badUrls) {
      assert.equal(isValidGooglePhotoBaseUrl(bad), false, `Must reject ${bad}`);
      assert.equal(buildGooglePhotoUrl(bad, 600), '/assets/aistudio/img_2912_1024_edcd846d.jpg');
    }
  });

  it('validates YouTube video IDs strictly', () => {
    assert.ok(KUMUDINI_SEED_VIDEOS.length >= 4);
    for (const v of KUMUDINI_SEED_VIDEOS) {
      assert.equal(isValidYouTubeVideoId(v.videoId), true, `Seed video ID ${v.videoId} should be valid`);
    }
    assert.equal(isValidYouTubeVideoId('dQw4w9WgXcQ'), true);
    assert.equal(isValidYouTubeVideoId('short'), false);
    assert.equal(isValidYouTubeVideoId('too_long_video_id'), false);
    assert.equal(isValidYouTubeVideoId('abc?rel=0&x'), false);
    assert.equal(isValidYouTubeVideoId('<script>123'), false);
  });
});

// ============================================================================
// 5. NOTIFICATION MESSAGE BUILDER & ESTIMATED-YEAR DISCLOSURE
// ============================================================================
describe('Notification Message Builder', () => {
  it('omits estimated labels for verified 2026 dates and includes them for non-2026 dates', () => {
    const verifiedDay = getDayByDate('2026-04-03');
    assert.ok(verifiedDay);
    const mrVerified = buildTodayNotificationMessage(verifiedDay, 'mr');
    const enVerified = buildTodayNotificationMessage(verifiedDay, 'en');
    assert.ok(!mrVerified.title.includes('अंदाजित'));
    assert.ok(!enVerified.title.includes('Estimated'));

    const estimatedDay = getDayByDate('2027-04-03');
    assert.ok(estimatedDay);
    assert.equal(estimatedDay.isEstimated, true);
    const mrEst = buildTodayNotificationMessage(estimatedDay, 'mr');
    const enEst = buildTodayNotificationMessage(estimatedDay, 'en');
    assert.ok(mrEst.title.includes('अंदाजित पंचांग'), `Expected Marathi estimated label in "${mrEst.title}"`);
    assert.ok(enEst.title.includes('Estimated Panchang'), `Expected English estimated label in "${enEst.title}"`);
  });
});

// ============================================================================
// 6. OFFLINE MEDIA STORE & HONEST READINESS STATES (AUD-03)
// ============================================================================
describe('Offline Media Store & Readiness Verification', () => {
  it('validates allowed audio/video files and rejects empty, oversized, or unsafe files', () => {
    const fakeFile = (name: string, type: string, size: number) =>
      ({ name, type, size } as unknown as File);

    assert.equal(validateMediaFile(fakeFile('bhajan.mp3', 'audio/mpeg', 1024 * 500)).mediaKind, 'audio');
    assert.equal(validateMediaFile(fakeFile('CHANT.MP3', '', 1024)).mediaKind, 'audio');
    assert.equal(validateMediaFile(fakeFile('aarti.m4a', 'audio/mp4', 2048)).mediaKind, 'audio');
    assert.equal(validateMediaFile(fakeFile('darshan.mp4', 'video/mp4', 5000000)).mediaKind, 'video');
    assert.equal(validateMediaFile(fakeFile('clip.webm', 'video/webm', 50000)).mediaKind, 'video');

    assert.equal(validateMediaFile(fakeFile('empty.mp3', 'audio/mpeg', 0)).valid, false);
    assert.equal(validateMediaFile(fakeFile('huge.mp4', 'video/mp4', 160 * 1024 * 1024)).valid, false);
    assert.equal(validateMediaFile(fakeFile('payload.html', 'text/html', 120)).valid, false);
    assert.equal(validateMediaFile(fakeFile('evil.svg', 'image/svg+xml', 120)).valid, false);
    assert.equal(validateMediaFile(fakeFile('script.js', 'application/javascript', 120)).valid, false);
    assert.equal(validateMediaFile(fakeFile('malware.exe', 'application/octet-stream', 120)).valid, false);
  });

  it('formats byte sizes cleanly including edge values', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-50), '0 B');
    assert.equal(formatBytes(Number.NaN), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(2048), '2.0 KB');
    assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
    assert.equal(formatBytes(2 * 1024 * 1024 * 1024), '2.00 GB');
  });

  it('reports honest ready / partial / failed statuses from prepareOfflineSevaApp()', async () => {
    const origCaches = (globalThis as Record<string, unknown>).caches;
    const origFetch = globalThis.fetch;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

    const setNavigator = (mockNav: unknown) => {
      Object.defineProperty(globalThis, 'navigator', {
        value: mockNav,
        configurable: true,
        writable: true,
      });
    };

    const makeMockCaches = () => {
      const store = new Map<string, Response>();
      const cacheObj = {
        async match(req: string | Request) {
          const key = typeof req === 'string' ? req : req.url;
          return store.get(key);
        },
        async put(req: string | Request, res: Response) {
          const key = typeof req === 'string' ? req : req.url;
          store.set(key, res);
        },
      };
      return {
        async open() {
          return cacheObj;
        },
        async match(req: string | Request) {
          return cacheObj.match(req);
        },
      };
    };

    try {
      // Scenario A: READY (active SW + all 6 core assets OK, even if optional thumbs fail)
      (globalThis as Record<string, unknown>).localStorage = createMemoryStorage();
      (globalThis as Record<string, unknown>).caches = makeMockCaches();
      setNavigator({
        onLine: true,
        serviceWorker: {
          async getRegistration() {
            return { active: {} };
          },
        },
        storage: {
          async persisted() {
            return true;
          },
        },
      });
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url.includes('ytimg.com') || url.includes('/api/youtube')) {
          throw new Error('Optional network blocked');
        }
        return new Response('ok', { status: 200 });
      }) as typeof fetch;

      const readyReport = await prepareOfflineSevaApp();
      assert.equal(readyReport.status, 'ready');
      assert.equal(readyReport.swActive, true);
      assert.equal(readyReport.cachedCoreCount, readyReport.totalCoreCount);
      assert.deepEqual(readyReport.missingCoreUrls, []);
      assert.ok(readyReport.preparedAt !== null, 'Ready state must record preparedAt timestamp');

      // Scenario B: PARTIAL (one core asset fails with 500)
      (globalThis as Record<string, unknown>).localStorage = createMemoryStorage();
      (globalThis as Record<string, unknown>).caches = makeMockCaches();
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url === '/audio/swami_samarth_chant.mp3') {
          return new Response('err', { status: 500 });
        }
        return new Response('ok', { status: 200 });
      }) as typeof fetch;

      const partialAssetReport = await prepareOfflineSevaApp();
      assert.equal(partialAssetReport.status, 'partial');
      assert.equal(partialAssetReport.preparedAt, null, 'Partial state must NOT record false ready timestamp');
      assert.deepEqual(partialAssetReport.missingCoreUrls, ['/audio/swami_samarth_chant.mp3']);

      // Scenario C: PARTIAL (all 6 core assets cached, but SW not active)
      (globalThis as Record<string, unknown>).localStorage = createMemoryStorage();
      (globalThis as Record<string, unknown>).caches = makeMockCaches();
      setNavigator({
        onLine: false,
        serviceWorker: {
          async getRegistration() {
            return undefined;
          },
        },
      });
      globalThis.fetch = (async () => new Response('ok', { status: 200 })) as typeof fetch;

      const partialSwReport = await prepareOfflineSevaApp();
      assert.equal(partialSwReport.status, 'partial');
      assert.equal(partialSwReport.swActive, false);
      assert.equal(partialSwReport.preparedAt, null);

      // Scenario D: FAILED (Cache Storage unavailable)
      (globalThis as Record<string, unknown>).localStorage = createMemoryStorage();
      (globalThis as Record<string, unknown>).caches = undefined;

      const failedReport = await prepareOfflineSevaApp();
      assert.equal(failedReport.status, 'failed');
      assert.equal(failedReport.cacheStorageAvailable, false);
      assert.equal(failedReport.cachedCoreCount, 0);
      assert.equal(failedReport.preparedAt, null);
    } finally {
      (globalThis as Record<string, unknown>).caches = origCaches;
      globalThis.fetch = origFetch;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      if (origNavigator) {
        Object.defineProperty(globalThis, 'navigator', origNavigator);
      }
    }
  });
});

// ============================================================================
// 7. SERVICE WORKER (public/sw-custom.js) REAL EXECUTION TESTS (AUD-02)
// ============================================================================
describe('Service Worker (public/sw-custom.js) Notification & Opt-In Behavior', () => {
  function createSwHarness(initialNowIso: string) {
    const swCode = fs.readFileSync(path.resolve(process.cwd(), 'public/sw-custom.js'), 'utf8');
    const idbData = new Map<string, unknown>();
    const listeners = new Map<string, Array<(e: unknown) => void>>();
    const shownNotifications: Array<{ title: string; options: Record<string, unknown> }> = [];
    const openedWindows: string[] = [];
    let focusedExisting = false;
    let mockNow = new Date(initialNowIso);

    const fakeIndexedDB = {
      open() {
        const req: Record<string, unknown> = {};
        queueMicrotask(() => {
          const db = {
            objectStoreNames: { contains: () => true },
            createObjectStore: () => ({}),
            close: () => {},
            transaction() {
              const tx: Record<string, unknown> = {
                objectStore() {
                  return {
                    get(key: string) {
                      const getReq: Record<string, unknown> = {};
                      queueMicrotask(() => {
                        getReq.result = idbData.get(key);
                        if (typeof getReq.onsuccess === 'function') getReq.onsuccess();
                      });
                      return getReq;
                    },
                    put(val: unknown, key: string) {
                      idbData.set(key, val);
                      queueMicrotask(() => {
                        if (typeof tx.oncomplete === 'function') tx.oncomplete();
                      });
                    },
                  };
                },
              };
              return tx;
            },
          };
          req.result = db;
          if (typeof req.onupgradeneeded === 'function') req.onupgradeneeded();
          if (typeof req.onsuccess === 'function') req.onsuccess();
        });
        return req;
      },
    };

    class MockDate extends Date {
      constructor(...args: unknown[]) {
        if (args.length === 0) {
          super(mockNow.getTime());
        } else {
          super(...(args as [string | number]));
        }
      }
      static now() {
        return mockNow.getTime();
      }
    }

    const selfObj: Record<string, unknown> = {
      addEventListener(type: string, fn: (e: unknown) => void) {
        const arr = listeners.get(type) ?? [];
        arr.push(fn);
        listeners.set(type, arr);
      },
      registration: {
        async showNotification(title: string, options: Record<string, unknown>) {
          shownNotifications.push({ title, options });
        },
      },
      clients: {
        async matchAll() {
          return [];
        },
        async openWindow(url: string) {
          openedWindows.push(url);
        },
      },
    };

    const context = vm.createContext({
      self: selfObj,
      indexedDB: fakeIndexedDB,
      Date: MockDate,
      console,
      setTimeout,
      clearTimeout,
    });
    vm.runInContext(swCode, context, { filename: 'public/sw-custom.js' });

    const dispatch = async (type: string, payload: Record<string, unknown>) => {
      const promises: Promise<unknown>[] = [];
      const event = {
        ...payload,
        waitUntil(p: Promise<unknown>) {
          promises.push(Promise.resolve(p));
        },
      };
      for (const fn of listeners.get(type) ?? []) {
        fn(event);
      }
      await Promise.all(promises);
    };

    return {
      idbData,
      shownNotifications,
      openedWindows,
      setMockNow(iso: string) {
        mockNow = new Date(iso);
      },
      setExistingClient(hasClient: boolean) {
        (selfObj.clients as { matchAll: () => Promise<unknown[]> }).matchAll = async () =>
          hasClient
            ? [
                {
                  url: 'https://example.local/',
                  async focus() {
                    focusedExisting = true;
                  },
                },
              ]
            : [];
      },
      wasFocused: () => focusedExisting,
      dispatch,
    };
  }

  it('strictly enforces opt-in, scheduled local time, language, and daily deduplication', async () => {
    const sw = createSwHarness('2026-04-03T07:00:00');

    // 1. No saved prefs -> must NOT notify
    await sw.dispatch('periodicsync', { tag: 'daily-darshan-sync' });
    assert.equal(sw.shownNotifications.length, 0);

    // 2. Sync disabled prefs via message -> must NOT notify
    await sw.dispatch('message', {
      data: {
        type: 'SYNC_NOTIF_PREFS',
        prefs: { enabled: false, time: '06:00', language: 'mr', lastNotifiedDate: null },
      },
    });
    await sw.dispatch('periodicsync', { tag: 'daily-darshan-sync' });
    assert.equal(sw.shownNotifications.length, 0);

    // 3. Enabled but scheduled time is 23:59 (still in the future vs 07:00) -> must NOT notify
    await sw.dispatch('message', {
      data: {
        type: 'SYNC_NOTIF_PREFS',
        prefs: { enabled: true, time: '23:59', language: 'mr', lastNotifiedDate: null },
      },
    });
    await sw.dispatch('periodicsync', { tag: 'daily-darshan-sync' });
    assert.equal(sw.shownNotifications.length, 0);

    // 4. Enabled and past scheduled time (06:00 <= 07:00) in Marathi -> notifies ONCE
    await sw.dispatch('message', {
      data: {
        type: 'SYNC_NOTIF_PREFS',
        prefs: { enabled: true, time: '06:00', language: 'mr', lastNotifiedDate: null },
      },
    });
    await sw.dispatch('periodicsync', { tag: 'daily-darshan-sync' });
    assert.equal(sw.shownNotifications.length, 1);
    assert.ok(sw.shownNotifications[0].title.includes('श्री स्वामी समर्थ'));

    // 5. Repeat periodicsync same day -> deduplicated (0 extra notifications)
    await sw.dispatch('periodicsync', { tag: 'daily-darshan-sync' });
    assert.equal(sw.shownNotifications.length, 1);

    // 6. Next day with English preference -> sends English notification
    sw.setMockNow('2026-04-04T08:15:00');
    const saved = sw.idbData.get('daily') as Record<string, unknown>;
    sw.idbData.set('daily', { ...saved, language: 'en' });
    await sw.dispatch('sync', { tag: 'daily-check-sync' });
    assert.equal(sw.shownNotifications.length, 2);
    assert.ok(sw.shownNotifications[1].title.includes('Shree Swami Samarth'));

    // 7. notificationclick opens window when none exists, or focuses existing client
    let closedCount = 0;
    await sw.dispatch('notificationclick', {
      notification: { close: () => closedCount++, data: { url: '/?tab=calendar' } },
    });
    assert.equal(closedCount, 1);
    assert.deepEqual(sw.openedWindows, ['/?tab=calendar']);

    sw.setExistingClient(true);
    await sw.dispatch('notificationclick', {
      notification: { close: () => closedCount++, data: { url: '/' } },
    });
    assert.equal(closedCount, 2);
    assert.equal(sw.wasFocused(), true);
  });
});

// ============================================================================
// 8. FULL REACT COMPONENT RENDER SMOKE SUITE (MARATHI & ENGLISH)
// ============================================================================
describe('React Full Component Render Smoke Suite (MR & EN)', () => {
  function renderWithLang(lang: 'mr' | 'en', element: React.ReactElement): string {
    const origWindow = (globalThis as Record<string, unknown>).window;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const storage = createMemoryStorage();
    storage.setItem('swami_app_lang', lang);
    (globalThis as Record<string, unknown>).localStorage = storage;
    (globalThis as Record<string, unknown>).window = { localStorage: storage };
    try {
      return renderToStaticMarkup(React.createElement(LanguageProvider, null, element));
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  }

  it('renders every primary view, modal, and utility component cleanly in both Marathi and English', () => {
    const verifiedDay = getDayByDate('2026-04-03')!;
    const estimatedDay = getDayByDate('2027-04-03')!;
    const noop = () => {};

    for (const lang of ['mr', 'en'] as const) {
      const appHtml = renderToStaticMarkup(React.createElement(App));
      assert.ok(appHtml.length > 500, 'App root shell should render substantive HTML');

      const headerHtml = renderWithLang(
        lang,
        React.createElement(Header, {
          currentYear: 2026,
          onOpenSearch: noop,
          onGoToToday: noop,
          onOpenNotifications: noop,
          onOpenOfflineVault: noop,
          onOpenSplash: noop,
        })
      );
      assert.ok(headerHtml.includes('<header'), `Header (${lang}) must render <header>`);

      const navHtml = renderWithLang(
        lang,
        React.createElement(BottomNav, { activeTab: 'calendar', onChangeTab: noop })
      );
      assert.ok(navHtml.includes('<nav'), `BottomNav (${lang}) must render <nav>`);

      const calHtml = renderWithLang(
        lang,
        React.createElement(CalendarView, {
          currentYear: 2026,
          currentMonth: 4,
          onChangeYear: noop,
          onChangeMonth: noop,
          onSelectDay: noop,
          selectedDateStr: '2026-04-03',
        })
      );
      assert.ok(calHtml.includes('2026'), `CalendarView (${lang}) must render year 2026`);

      const festHtml = renderWithLang(
        lang,
        React.createElement(FestivalsView, {
          currentYear: 2026,
          onChangeYear: noop,
          onSelectDay: noop,
        })
      );
      assert.ok(festHtml.length > 300, `FestivalsView (${lang}) should render festivals`);

      const saramrutHtml = renderWithLang(lang, React.createElement(SaramrutView));
      assert.ok(saramrutHtml.length > 300, `SaramrutView (${lang}) should render Charitra Saramrut`);

      const sevaHtml = renderWithLang(
        lang,
        React.createElement(NityaSevaView, { onOpenOfflineVault: noop })
      );
      assert.ok(sevaHtml.includes('108'), `NityaSevaView (${lang}) should render 108 Japa Mala`);

      const videosHtml = renderWithLang(
        lang,
        React.createElement(SwamiVideosView, { onOpenOfflineVault: noop })
      );
      assert.ok(videosHtml.length > 300, `SwamiVideosView (${lang}) should render Bhajan videos`);

      const kendraHtml = renderWithLang(lang, React.createElement(MuhuratAndSevaMargView));
      assert.ok(kendraHtml.length > 300, `MuhuratAndSevaMargView (${lang}) should render Kendra info`);

      const galleryHtml = renderWithLang(lang, React.createElement(TempleGalleryView));
      assert.ok(
        galleryHtml.includes('https://photos.app.goo.gl/Wi3gkoXLGPUSQeeX7'),
        `TempleGalleryView (${lang}) must include Google Photos album link`
      );

      // DayDetailsModal: verified 2026 vs estimated 2027 + ARIA check
      const dayModal2026 = renderWithLang(
        lang,
        React.createElement(DayDetailsModal, { day: verifiedDay, onClose: noop })
      );
      assert.ok(dayModal2026.includes('role="dialog"'));
      assert.ok(dayModal2026.includes('aria-modal="true"'));
      assert.ok(dayModal2026.includes('aria-labelledby="day-details-title"'));
      assert.ok(dayModal2026.includes('id="day-details-title"'));

      const dayModal2027 = renderWithLang(
        lang,
        React.createElement(DayDetailsModal, { day: estimatedDay, onClose: noop })
      );
      assert.ok(
        lang === 'mr'
          ? dayModal2027.includes('अंदाजित पंचांग')
          : dayModal2027.includes('Estimated Panchang'),
        `DayDetailsModal (${lang}) must show estimated notice for 2027`
      );

      // SearchModal: ARIA check + estimated year disclosure
      const searchModal2027 = renderWithLang(
        lang,
        React.createElement(SearchModal, {
          isOpen: true,
          currentYear: 2027,
          onClose: noop,
          onSelectDay: noop,
        })
      );
      assert.ok(searchModal2027.includes('role="dialog"'));
      assert.ok(searchModal2027.includes('aria-labelledby="search-modal-title"'));
      assert.ok(searchModal2027.includes('id="search-modal-title"'));

      // NotificationModal: ARIA check + best-effort disclosure
      const notifHtml = renderWithLang(
        lang,
        React.createElement(NotificationModal, { isOpen: true, onClose: noop })
      );
      assert.ok(notifHtml.includes('role="dialog"'));
      assert.ok(notifHtml.includes('aria-labelledby="notification-modal-title"'));
      assert.ok(notifHtml.includes('id="notification-modal-title"'));

      // OfflineVaultModal: ARIA check
      const vaultHtml = renderWithLang(
        lang,
        React.createElement(OfflineVaultModal, { isOpen: true, onClose: noop })
      );
      assert.ok(vaultHtml.includes('role="dialog"'));
      assert.ok(vaultHtml.includes('aria-labelledby="offline-vault-title"'));
      assert.ok(vaultHtml.includes('id="offline-vault-title"'));

      // OfflineIndicator, SplashScreen, PWAInstallButton
      const offlineIndHtml = renderWithLang(
        lang,
        React.createElement(OfflineIndicator, { onOpenOfflineVault: noop })
      );
      assert.equal(typeof offlineIndHtml, 'string');

      const splashHtml = renderWithLang(lang, React.createElement(SplashScreen, { onFinish: noop }));
      assert.ok(splashHtml.includes('img_2912_1024_edcd846d.jpg'));

      const whatsNewHtml = renderWithLang(
        lang,
        React.createElement(WhatsNewModal, { isOpen: true, onAcknowledge: noop })
      );
      assert.ok(whatsNewHtml.includes('role="dialog"'));
      assert.ok(whatsNewHtml.includes('aria-modal="true"'));
      assert.ok(whatsNewHtml.includes('aria-labelledby="whats-new-title"'));
      assert.ok(whatsNewHtml.includes('id="whats-new-title"'));
      assert.ok(whatsNewHtml.includes(`v${LATEST_RELEASE.version}`));

      const pwaBtnHtml = renderWithLang(lang, React.createElement(PWAInstallButton, { compact: true }));
      assert.ok(pwaBtnHtml.includes('<button'));
    }

    // Error Boundary normal child render + derived error state + fallback UI check
    const boundaryOk = renderToStaticMarkup(
      React.createElement(AppErrorBoundary, null, React.createElement('div', null, 'Seva OK'))
    );
    assert.ok(boundaryOk.includes('Seva OK'));
    const derived = AppErrorBoundary.getDerivedStateFromError();
    assert.equal(derived.hasError, true);
    const boundaryInstance = new AppErrorBoundary({ children: null });
    boundaryInstance.state = { hasError: true };
    const fallbackHtml = renderToStaticMarkup(boundaryInstance.render() as React.ReactElement);
    assert.ok(fallbackHtml.includes('Something went wrong') && fallbackHtml.includes('श्री स्वामी समर्थ'));
  });
});

// ============================================================================
// 9. MOBILE RESPONSIVE, SAFE-AREA, ZERO-OVERLAP & iOS/ANDROID UI GUARDRAILS
// ============================================================================
describe('Mobile Responsive, Safe-Area, Zero-Overlap & iOS/Android Guardrails', () => {
  const rootDir = process.cwd();
  const readProjectFile = (relPath: string) => fs.readFileSync(path.resolve(rootDir, relPath), 'utf8');

  it('enforces iOS/Android viewport zoom freedom, cover fit, Tailwind v4 xs breakpoint, and sticky-safe overflow', () => {
    const html = readProjectFile('index.html');
    assert.ok(html.includes('viewport-fit=cover'), 'index.html must include viewport-fit=cover for notched iPhones/Androids');
    assert.ok(!/maximum-scale\s*=\s*1(\.0)?/i.test(html), 'index.html must not lock zoom with maximum-scale=1');
    assert.ok(!/user-scalable\s*=\s*(no|0)/i.test(html), 'index.html must not lock zoom with user-scalable=no');

    const css = readProjectFile('src/index.css');
    assert.ok(css.includes('--breakpoint-xs:'), 'src/index.css must declare Tailwind v4 @theme --breakpoint-xs');
    assert.ok(css.includes('--app-header-height:'), 'src/index.css must declare --app-header-height');
    assert.ok(css.includes('--app-bottom-nav-height:'), 'src/index.css must declare --app-bottom-nav-height');
    assert.ok(css.includes('-webkit-text-size-adjust: 100%'), 'src/index.css must prevent iOS landscape font inflation');
    assert.ok(css.includes('overflow-x: clip'), 'src/index.css must prevent horizontal overflow using overflow-x: clip');
    assert.ok(css.includes('touch-action: manipulation'), 'src/index.css must remove 300ms mobile double-tap delay');
    assert.ok(css.includes('.scrollbar-none'), 'src/index.css must define .scrollbar-none utility');
  });

  it('prevents fixed header/bottom-nav overlap, underlap, and asymmetric notch clipping across all viewports', () => {
    const appSrc = readProjectFile('src/App.tsx');
    const headerSrc = readProjectFile('src/components/Header.tsx');
    const bottomNavSrc = readProjectFile('src/components/BottomNav.tsx');
    const offlineBannerSrc = readProjectFile('src/components/OfflineIndicator.tsx');
    const saramrutSrc = readProjectFile('src/components/SaramrutView.tsx');
    const stotraSrc = readProjectFile('src/components/StotraSangrahView.tsx');
    const gallerySrc = readProjectFile('src/components/TempleGalleryView.tsx');
    const cssSrc = readProjectFile('src/index.css');

    // No broken Tailwind v4 color tokens
    assert.ok(!headerSrc.includes('orange-850'), 'Header must not use invalid Tailwind token orange-850');

    // Bulletproof Flex App-Shell architecture: prevents iOS Safari / PWA BottomNav mid-screen detachment
    assert.ok(appSrc.includes('id="app-shell"') && appSrc.includes('fixed inset-0 h-dvh'), 'App must use fixed inset-0 h-dvh Flex App-Shell');
    assert.ok(appSrc.includes('id="app-scroll-container"') && appSrc.includes('flex-1 min-h-0 overflow-y-auto'), 'App must isolate scrolling inside flex-1 min-h-0 #app-scroll-container');
    assert.ok(!bottomNavSrc.includes('fixed bottom-0'), 'BottomNav must be a flex-none shell child (not fixed bottom-0) so it never detaches mid-scroll on iOS');
    assert.ok(bottomNavSrc.includes('shrink-0'), 'BottomNav must use shrink-0 inside the App-Shell');
    assert.ok(!headerSrc.includes('sticky top-0'), 'Header must be a flex-none shell child (not sticky top-0) so it never scrolls off-screen on iOS');
    assert.ok(headerSrc.includes('shrink-0'), 'Header must use shrink-0 inside the App-Shell');

    // Dynamic ResizeObserver height coordination
    assert.ok(appSrc.includes('ResizeObserver'), 'App must measure real header/bottom-nav heights with ResizeObserver');
    assert.ok(appSrc.includes('--app-header-height') && appSrc.includes('--app-bottom-nav-height'));
    assert.ok(appSrc.includes('var(--app-bottom-nav-height'), 'Main content must reserve dynamic bottom-nav clearance');

    // Symmetric horizontal safe-area insets for landscape notches
    for (const [name, src] of [
      ['App.tsx', appSrc],
      ['Header.tsx', headerSrc],
      ['BottomNav.tsx', bottomNavSrc],
      ['TempleGalleryView.tsx', gallerySrc],
    ] as const) {
      assert.ok(src.includes('safe-area-inset-left'), `${name} must apply safe-area-inset-left`);
      assert.ok(src.includes('safe-area-inset-right'), `${name} must apply safe-area-inset-right`);
    }

    // Header & BottomNav semantic anchors
    assert.ok(headerSrc.includes('id="app-top-header"'), 'Header must expose #app-top-header for height measurement');
    assert.ok(bottomNavSrc.includes('id="app-bottom-nav"'), 'BottomNav must expose #app-bottom-nav for height measurement');
    assert.ok(bottomNavSrc.includes("aria-current={isActive ? 'page' : undefined}"), 'BottomNav must set aria-current on active tab');

    // OfflineIndicator must NEVER collide with BottomNav at md:+ landscape widths
    assert.ok(
      offlineBannerSrc.includes('var(--app-bottom-nav-height'),
      'OfflineIndicator must anchor above --app-bottom-nav-height on all viewports'
    );
    assert.ok(
      !offlineBannerSrc.includes('md:bottom-[calc(1.5rem'),
      'OfflineIndicator must not use hardcoded md:bottom-[calc(1.5rem...)] that overlaps BottomNav on landscape phones'
    );

    // SaramrutView & StotraSangrahView sticky toolbars stick cleanly at top-0 inside #app-scroll-container
    assert.ok(
      saramrutSrc.includes('sticky top-0 z-20') && saramrutSrc.includes('app-scroll-container'),
      'SaramrutView sticky bar and scroll progress must bind to #app-scroll-container'
    );
    assert.ok(
      !saramrutSrc.includes('top-[calc(3.5rem'),
      'SaramrutView must not hardcode 3.5rem header height'
    );
    assert.ok(
      stotraSrc.includes('overflow-x-clip') && stotraSrc.includes('sticky top-0 z-20'),
      'StotraSangrahView reader must use overflow-x-clip (not overflow-hidden) so sticky toolbar works cleanly'
    );

    // Nav transitions must NOT keep a permanent transform containing block after finishing
    assert.ok(
      !cssSrc.includes('navEnterFromRight 185ms cubic-bezier(0.16, 1, 0.3, 1) both'),
      'nav-transition-forward must use backwards fill-mode, not both'
    );
    assert.ok(
      !cssSrc.includes('will-change: transform, opacity'),
      'Tab transitions must not keep permanent will-change: transform on scroll ancestors'
    );

    // TempleGalleryView slideshow controls must remain crisp on a single row without awkward wrapping
    assert.ok(gallerySrc.includes('flex-nowrap'), 'TempleGalleryView controls must stay on a single non-wrapping row');
    assert.ok(gallerySrc.includes('whitespace-nowrap'), 'TempleGalleryView labels/buttons must prevent mid-label wrapping');
  });

  it('prevents awkward text, header, and button wrapping across all primary views and modals', () => {
    const antiWrapChecks = [
      { file: 'src/components/CalendarView.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/TempleGalleryView.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/NityaSevaView.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/MuhuratAndSevaMargView.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/FestivalsView.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/SaramrutView.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/SwamiVideosView.tsx', tokens: ['whitespace-nowrap', 'truncate'] },
      { file: 'src/components/DayDetailsModal.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/NotificationModal.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/OfflineVaultModal.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/SearchModal.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
      { file: 'src/components/OfflineMediaPlayer.tsx', tokens: ['flex-nowrap', 'whitespace-nowrap', 'truncate'] },
    ];

    for (const check of antiWrapChecks) {
      const content = readProjectFile(check.file);
      for (const token of check.tokens) {
        assert.ok(
          content.includes(token),
          `${check.file} must include ${token} to prevent awkward mobile text/button wrapping`
        );
      }
    }
  });

  it('prevents iOS Safari auto-zoom (<16px) on every visible text, time, number, and select control', () => {
    const formFiles = [
      { file: 'src/components/SearchModal.tsx', pattern: /className="[^"]*text-base[^"]*"/ },
      { file: 'src/components/DayDetailsModal.tsx', pattern: /id="day-note"[\s\S]*?text-base/ },
      { file: 'src/components/SaramrutView.tsx', pattern: /saramrutSearchPlaceholder[\s\S]*?text-base/ },
      { file: 'src/components/CalendarView.tsx', pattern: /<select[\s\S]*?text-base/ },
      { file: 'src/components/NotificationModal.tsx', pattern: /type="time"[\s\S]*?text-base/ },
      { file: 'src/components/NotificationModal.tsx', pattern: /type="number"[\s\S]*?text-base/ },
    ];

    for (const check of formFiles) {
      const content = readProjectFile(check.file);
      assert.match(
        content,
        check.pattern,
        `${check.file} must use text-base (>=16px) on mobile inputs/selects to prevent iOS Safari auto-zoom`
      );
    }
  });

  it('ensures every modal overlay enforces symmetric safe-area insets and dvh viewport caps', () => {
    const modalFiles = [
      'src/components/DayDetailsModal.tsx',
      'src/components/SearchModal.tsx',
      'src/components/NotificationModal.tsx',
      'src/components/OfflineVaultModal.tsx',
      'src/components/SplashScreen.tsx',
      'src/components/PWAInstallButton.tsx',
      'src/components/WhatsNewModal.tsx',
      'src/components/DattaJayantiPosterModal.tsx',
    ];

    for (const file of modalFiles) {
      const content = readProjectFile(file);
      assert.ok(content.includes('safe-area-inset-left'), `${file} must include safe-area-inset-left`);
      assert.ok(content.includes('safe-area-inset-right'), `${file} must include safe-area-inset-right`);
      assert.ok(content.includes('safe-area-inset-bottom'), `${file} must include safe-area-inset-bottom`);
      assert.ok(content.includes('dvh'), `${file} must use dynamic viewport height (dvh) for mobile keyboard/browser bars`);
    }
  });
});

// ============================================================================
// 10. POST-SPLASH UPDATE POPUP & FASTER SPLASH TIMING
// ============================================================================
describe('Post-Splash Publish Update Popup & Faster Splash Timing', () => {
  it('triggers What’s New popup once per publish/republish build and re-triggers on new build ID', () => {
    const mem = createMemoryStorage();
    assert.ok(LATEST_RELEASE.items.length >= 3, 'Release notes should summarize key upgrades and fixes');

    // First visit on build-1 -> unread
    assert.equal(hasUnreadRelease(mem, 'build-1'), true);

    // User taps OK -> acknowledged for build-1
    markReleaseAsSeen(mem, 'build-1');
    assert.equal(hasUnreadRelease(mem, 'build-1'), false);

    // User republishes app -> build-2 automatically becomes unread again
    assert.equal(hasUnreadRelease(mem, 'build-2'), true);

    // User taps OK on build-2 -> acknowledged
    markReleaseAsSeen(mem, 'build-2');
    assert.equal(hasUnreadRelease(mem, 'build-2'), false);
  });

  it('keeps SplashScreen fast (<= 1200ms) and wires post-splash update check in App.tsx', () => {
    const splashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SplashScreen.tsx'), 'utf8');
    const durationMatch = splashSrc.match(/autoHideDuration\s*=\s*(\d+)/);
    assert.ok(durationMatch, 'SplashScreen must define a default autoHideDuration');
    const durationMs = Number(durationMatch[1]);
    assert.ok(durationMs <= 1200, `SplashScreen default duration (${durationMs}ms) should be <= 1200ms`);

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('handleSplashFinish'), 'App.tsx must handle splash completion');
    assert.ok(appSrc.includes('hasUnreadRelease()'), 'App.tsx must check unread publish release right after splash');
    assert.ok(appSrc.includes('<WhatsNewModal'), 'App.tsx must render WhatsNewModal');
  });
});

// ============================================================================
// 11. KODEX AUDIT REMEDIATION SUITE (CAL-01, REL-01, REM-01, MED-01, DEV-01)
// ============================================================================
describe('Kodex Audit Remediation (CAL-01, REL-01, REM-01, MED-01, DEV-01)', () => {
  it('CAL-01: preserves swami_note_ keys and survives throwing browser storage during calendar render and note save', () => {
    const mem = createMemoryStorage();
    assert.equal(getDayNoteKey('2026-04-03'), 'swami_note_2026-04-03');
    assert.equal(hasSavedDayNote('2026-04-03', mem), false);

    // Save and read back via exact swami_note_ key
    assert.deepEqual(saveDayNote('2026-04-03', 'गुरुचरित्र पारायण संकल्प', mem), { ok: true });
    assert.equal(mem.getItem('swami_note_2026-04-03'), 'गुरुचरित्र पारायण संकल्प');
    assert.equal(hasSavedDayNote('2026-04-03', mem), true);
    assert.deepEqual(readDayNote('2026-04-03', mem), {
      note: 'गुरुचरित्र पारायण संकल्प',
      storageAvailable: true,
    });

    // Throwing SecurityError storage
    const securityErr = Object.assign(new Error('Storage denied'), { name: 'SecurityError' });
    const deniedStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
      getItem() {
        throw securityErr;
      },
      setItem() {
        throw securityErr;
      },
      removeItem() {
        throw securityErr;
      },
    };

    assert.equal(hasSavedDayNote('2026-04-03', deniedStorage), false);
    assert.deepEqual(readDayNote('2026-04-03', deniedStorage), {
      note: '',
      storageAvailable: false,
    });
    assert.deepEqual(saveDayNote('2026-04-03', 'माझी नोंद', deniedStorage), {
      ok: false,
      reason: 'unavailable',
    });

    // QuotaExceededError classification + localized MR/EN error messages
    const quotaErr = Object.assign(new Error('Quota full'), { name: 'QuotaExceededError' });
    const fullStorage: Pick<Storage, 'setItem' | 'removeItem'> = {
      setItem() {
        throw quotaErr;
      },
      removeItem() {
        throw quotaErr;
      },
    };
    assert.deepEqual(saveDayNote('2026-04-03', 'माझी नोंद', fullStorage), {
      ok: false,
      reason: 'quota',
    });
    assert.ok(getDayNoteErrorMessage('unavailable', 'mr').includes('मजकूर येथे सुरक्षित आहे'));
    assert.ok(getDayNoteErrorMessage('unavailable', 'en').includes('kept below'));
    assert.ok(getDayNoteErrorMessage('quota', 'mr').includes('स्टोरेज भरले'));
    assert.ok(getDayNoteErrorMessage('quota', 'en').includes('storage is full'));

    // Force window.localStorage getter itself to throw during full React render of CalendarView & DayDetailsModal
    const origWindow = (globalThis as Record<string, unknown>).window;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const hostileWindow = {};
    Object.defineProperty(hostileWindow, 'localStorage', {
      configurable: true,
      get() {
        throw securityErr;
      },
    });
    (globalThis as Record<string, unknown>).window = hostileWindow;
    (globalThis as Record<string, unknown>).localStorage = deniedStorage;

    try {
      const noop = () => {};
      const calHtml = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(CalendarView, {
            currentYear: 2026,
            currentMonth: 4,
            onChangeYear: noop,
            onChangeMonth: noop,
            onSelectDay: noop,
            selectedDateStr: '2026-04-03',
          })
        )
      );
      assert.ok(calHtml.includes('2026'), 'CalendarView must render cleanly even when localStorage getter throws');

      const day = getDayByDate('2026-04-03')!;
      const modalHtml = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(DayDetailsModal, { day, onClose: noop })
        )
      );
      assert.ok(modalHtml.includes('id="day-note"'), 'DayDetailsModal must render cleanly even when localStorage throws');
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });

  it('REM-01: binds SW background test to waitUntil, awaits alarm registration, and reports denied/unsupported/failed states honestly', async () => {
    const swCode = fs.readFileSync(path.resolve(process.cwd(), 'public/sw-custom.js'), 'utf8');

    function createRemSwEnv(opts: {
      permission?: NotificationPermission;
      hasTimestampTrigger?: boolean;
      rejectShowNotification?: boolean;
    }) {
      const listeners = new Map<string, Array<(e: unknown) => void>>();
      const shown: Array<{ title: string; options: Record<string, unknown> }> = [];
      let waitUntilCalled = 0;

      function MockNotification() {}
      if (opts.hasTimestampTrigger) {
        (MockNotification.prototype as Record<string, unknown>).showTrigger = null;
      }
      (MockNotification as unknown as { permission: NotificationPermission }).permission =
        opts.permission ?? 'granted';

      class MockTimestampTrigger {
        timestamp: number;
        constructor(ts: number) {
          this.timestamp = ts;
        }
      }

      const selfObj: Record<string, unknown> = {
        Notification: MockNotification,
        TimestampTrigger: opts.hasTimestampTrigger ? MockTimestampTrigger : undefined,
        addEventListener(type: string, fn: (e: unknown) => void) {
          const arr = listeners.get(type) ?? [];
          arr.push(fn);
          listeners.set(type, arr);
        },
        registration: {
          async showNotification(title: string, options: Record<string, unknown>) {
            if (opts.rejectShowNotification) {
              throw new Error('OS rejected alarm registration');
            }
            shown.push({ title, options });
          },
        },
      };

      const context = vm.createContext({
        self: selfObj,
        console: { ...console, warn: () => {}, error: () => {} },
        setTimeout,
        clearTimeout,
      });
      vm.runInContext(swCode, context, { filename: 'public/sw-custom.js' });

      const dispatchMessage = async (data: Record<string, unknown>) => {
        const replies: Array<Record<string, unknown>> = [];
        const promises: Promise<unknown>[] = [];
        const event = {
          data,
          ports: [
            {
              postMessage(msg: Record<string, unknown>) {
                replies.push({ ...msg });
              },
            },
          ],
          waitUntil(p: Promise<unknown>) {
            waitUntilCalled++;
            promises.push(Promise.resolve(p));
          },
        };
        for (const fn of listeners.get('message') ?? []) {
          fn(event);
        }
        await Promise.all(promises);
        return { replies, waitUntilCalled };
      };

      return { shown, dispatchMessage };
    }

    // 1. TEST_BACKGROUND_NOTIFICATION is tied to event.waitUntil() and awaits delivery
    const bgOk = createRemSwEnv({ permission: 'granted' });
    const bgRes = await bgOk.dispatchMessage({
      type: 'TEST_BACKGROUND_NOTIFICATION',
      delayMs: 25,
      awaitDelivery: true,
      title: 'Test Title',
      body: 'Test Body',
    });
    assert.equal(bgRes.waitUntilCalled, 1, 'TEST_BACKGROUND_NOTIFICATION must call event.waitUntil()');
    assert.equal(bgOk.shown.length, 1, 'Notification must be delivered before waitUntil settles');
    assert.deepEqual(bgRes.replies, [{ ok: true }]);

    // 2. Denied permission -> reports permission_denied and shows 0 notifications
    const bgDenied = createRemSwEnv({ permission: 'denied' });
    const deniedRes = await bgDenied.dispatchMessage({
      type: 'TEST_BACKGROUND_NOTIFICATION',
      delayMs: 10,
      awaitDelivery: true,
    });
    assert.equal(bgDenied.shown.length, 0);
    assert.deepEqual(deniedRes.replies, [{ ok: false, reason: 'permission_denied' }]);

    // 3. SCHEDULE_DAY_ALARM: denied permission
    const alarmDenied = createRemSwEnv({ permission: 'denied', hasTimestampTrigger: true });
    const alarmDeniedRes = await alarmDenied.dispatchMessage({
      type: 'SCHEDULE_DAY_ALARM',
      title: 'Morning',
      body: 'Swami',
      timestamp: Date.now() + 60_000,
    });
    assert.equal(alarmDenied.shown.length, 0);
    assert.deepEqual(alarmDeniedRes.replies, [{ ok: false, reason: 'permission_denied' }]);

    // 4. SCHEDULE_DAY_ALARM: unavailable TimestampTrigger support
    const alarmUnsupported = createRemSwEnv({ permission: 'granted', hasTimestampTrigger: false });
    const alarmUnsupportedRes = await alarmUnsupported.dispatchMessage({
      type: 'SCHEDULE_DAY_ALARM',
      title: 'Morning',
      body: 'Swami',
      timestamp: Date.now() + 60_000,
    });
    assert.equal(alarmUnsupported.shown.length, 0);
    assert.deepEqual(alarmUnsupportedRes.replies, [{ ok: false, reason: 'unsupported' }]);

    // 5. SCHEDULE_DAY_ALARM: async showNotification rejection is caught and reported as failed
    const alarmRejected = createRemSwEnv({
      permission: 'granted',
      hasTimestampTrigger: true,
      rejectShowNotification: true,
    });
    const alarmRejectedRes = await alarmRejected.dispatchMessage({
      type: 'SCHEDULE_DAY_ALARM',
      title: 'Morning',
      body: 'Swami',
      timestamp: Date.now() + 60_000,
    });
    assert.equal(alarmRejectedRes.waitUntilCalled, 1);
    assert.equal(alarmRejected.shown.length, 0);
    assert.equal(alarmRejectedRes.replies[0]?.ok, false);
    assert.equal(alarmRejectedRes.replies[0]?.reason, 'failed');

    // 6. SCHEDULE_DAY_ALARM: accepted registration returns ok: true
    const alarmAccepted = createRemSwEnv({ permission: 'granted', hasTimestampTrigger: true });
    const alarmAcceptedRes = await alarmAccepted.dispatchMessage({
      type: 'SCHEDULE_DAY_ALARM',
      title: 'Morning',
      body: 'Swami',
      timestamp: Date.now() + 60_000,
    });
    assert.equal(alarmAccepted.shown.length, 1);
    assert.deepEqual(alarmAcceptedRes.replies, [{ ok: true }]);

    // 7. Client-side notificationService checks denied permission & unsupported triggers
    const origWindow = (globalThis as Record<string, unknown>).window;
    const origNotification = (globalThis as Record<string, unknown>).Notification;
    const origNavigator = (globalThis as Record<string, unknown>).navigator;

    try {
      function FakeNotif() {}
      (FakeNotif as unknown as { permission: NotificationPermission }).permission = 'denied';
      (globalThis as Record<string, unknown>).Notification = FakeNotif;
      (globalThis as Record<string, unknown>).window = { Notification: FakeNotif };
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { serviceWorker: {} },
      });

      const deniedSched = await scheduleFutureDailyAlarms(1, '06:00', 'mr');
      assert.equal(deniedSched.status, 'permission_denied');
      assert.equal(deniedSched.scheduledCount, 0);

      const deniedBg = await testBackgroundNotification(5, 'mr');
      assert.equal(deniedBg.ok, false);
      assert.equal(deniedBg.reason, 'permission_denied');

      // Granted permission, but TimestampTrigger unavailable
      (FakeNotif as unknown as { permission: NotificationPermission }).permission = 'granted';
      const unsupportedSched = await scheduleFutureDailyAlarms(1, '06:00', 'en');
      assert.equal(unsupportedSched.status, 'unsupported');
      assert.equal(unsupportedSched.scheduledCount, 0);
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).Notification = origNotification;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: origNavigator,
      });
    }
  });

  it('MED-01: streams ordinary photos, enforces byte cap with or without Content-Length, aborts on disconnect, and separates timeout vs upstream error', async () => {
    let disconnectAborted = false;
    let chunkedOversizeAborted = false;

    const app = express();
    app.get('/ordinary', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/photo.jpg',
        fileNamePrefix: 'test-darshan-1',
        maxBytes: 1024,
        timeoutMs: 2000,
        fetchImpl: (async () =>
          new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));
                controller.enqueue(new Uint8Array([1, 2, 3, 4, 5, 6]));
                controller.close();
              },
            }),
            {
              status: 200,
              headers: { 'content-type': 'image/jpeg', 'content-length': '10' },
            }
          )) as typeof fetch,
      })
    );

    app.get('/oversized-header', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/huge.jpg',
        fileNamePrefix: 'test-darshan-2',
        maxBytes: 100,
        timeoutMs: 2000,
        fetchImpl: (async () =>
          new Response(new Uint8Array(200), {
            status: 200,
            headers: { 'content-type': 'image/jpeg', 'content-length': '200' },
          })) as typeof fetch,
      })
    );

    app.get('/oversized-chunked', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/huge-chunked.jpg',
        fileNamePrefix: 'test-darshan-3',
        maxBytes: 100,
        timeoutMs: 2000,
        fetchImpl: (async (_url, init) => {
          init?.signal?.addEventListener('abort', () => {
            chunkedOversizeAborted = true;
          });
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new Uint8Array(150));
                controller.close();
              },
            }),
            {
              status: 200,
              headers: { 'content-type': 'image/jpeg' }, // No Content-Length!
            }
          );
        }) as typeof fetch,
      })
    );

    app.get('/timeout', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/slow.jpg',
        fileNamePrefix: 'test-darshan-4',
        maxBytes: 1024,
        timeoutMs: 60,
        fetchImpl: ((_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
          })) as typeof fetch,
      })
    );

    app.get('/upstream-error', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/down.jpg',
        fileNamePrefix: 'test-darshan-5',
        maxBytes: 1024,
        timeoutMs: 2000,
        fetchImpl: (async () => {
          throw new TypeError('ECONNREFUSED');
        }) as typeof fetch,
      })
    );

    app.get('/interrupt', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/stream.jpg',
        fileNamePrefix: 'test-darshan-6',
        maxBytes: 1024 * 1024,
        timeoutMs: 5000,
        fetchImpl: (async (_url, init) => {
          init?.signal?.addEventListener('abort', () => {
            disconnectAborted = true;
          });
          let sent = 0;
          return new Response(
            new ReadableStream({
              async pull(controller) {
                if (init?.signal?.aborted) {
                  controller.close();
                  return;
                }
                controller.enqueue(new Uint8Array(32).fill(7));
                sent++;
                if (sent >= 50) {
                  controller.close();
                  return;
                }
                await new Promise(r => setTimeout(r, 40));
              },
            }),
            {
              status: 200,
              headers: { 'content-type': 'image/jpeg' },
            }
          );
        }) as typeof fetch,
      })
    );

    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = server.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;

      // 1. Ordinary photo
      const okRes = await fetch(`${baseUrl}/ordinary`);
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get('content-type'), 'image/jpeg');
      assert.ok(okRes.headers.get('content-disposition')?.includes('test-darshan-1.jpg'));
      assert.equal(okRes.headers.get('x-content-type-options'), 'nosniff');
      const okBytes = new Uint8Array(await okRes.arrayBuffer());
      assert.equal(okBytes.length, 10);

      // 2. Oversized with Content-Length -> 413
      const overHdrRes = await fetch(`${baseUrl}/oversized-header`);
      assert.equal(overHdrRes.status, 413);

      // 3. Oversized without Content-Length -> 413 & upstream aborted
      const overChunkRes = await fetch(`${baseUrl}/oversized-chunked`);
      assert.equal(overChunkRes.status, 413);
      assert.equal(chunkedOversizeAborted, true, 'Chunked oversize response must abort upstream fetch');

      // 4. Timeout -> 504
      const timeoutRes = await fetch(`${baseUrl}/timeout`);
      assert.equal(timeoutRes.status, 504);

      // 5. Upstream network failure -> 502 (distinct from 504 timeout!)
      const errRes = await fetch(`${baseUrl}/upstream-error`);
      assert.equal(errRes.status, 502);

      // 6. Interrupted client transfer aborts upstream request promptly
      await new Promise<void>((resolve, reject) => {
        const req = http.get(`${baseUrl}/interrupt`, (res) => {
          res.once('data', () => {
            req.destroy();
            setTimeout(() => resolve(), 80);
          });
        });
        req.on('error', () => {
          // Expected ECONNRESET after client destroy
        });
        setTimeout(() => reject(new Error('Interrupt test timed out')), 2000);
      });
      assert.equal(disconnectAborted, true, 'Client disconnect must abort upstream photo fetch');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('REL-01 & DEV-01: declares supported Node runtime and uses a cross-platform clean script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
      engines?: { node?: string };
      scripts?: { clean?: string; start?: string };
    };

    assert.ok(pkg.engines?.node, 'package.json must declare engines.node');
    assert.equal(pkg.scripts?.start, 'node server.ts');
    assert.ok(pkg.scripts?.clean, 'package.json must define a clean script');
    assert.ok(
      !pkg.scripts!.clean!.includes('rm -rf'),
      'clean script must not depend on Unix-only rm -rf'
    );
    assert.ok(
      pkg.scripts!.clean!.includes('fs.rmSync'),
      'clean script should use Node cross-platform fs.rmSync'
    );
  });

  it('MED-02: completes or terminates downstream HTTP response when upstream stalls after headers or after first chunk', async () => {
    const app = express();

    // Case A: Upstream returns 200 image headers with a ReadableStream that never yields any bytes
    app.get('/stalled-after-headers', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/stalled-headers.jpg',
        fileNamePrefix: 'stalled-headers',
        maxBytes: 1024,
        timeoutMs: 50,
        fetchImpl: (async () =>
          new Response(
            new ReadableStream({
              start() {
                // Intentionally never enqueue or close
              },
            }),
            {
              status: 200,
              headers: { 'content-type': 'image/jpeg' },
            }
          )) as typeof fetch,
      })
    );

    // Case B: Upstream sends 1 chunk (so downstream 200 headers & partial body are flushed) and then stalls
    app.get('/stalled-after-chunk', (req, res) =>
      streamBoundedImageDownload(req, res, {
        url: 'https://example.invalid/stalled-chunk.jpg',
        fileNamePrefix: 'stalled-chunk',
        maxBytes: 1024,
        timeoutMs: 60,
        fetchImpl: (async () =>
          new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));
                // Intentionally stall before closing
              },
            }),
            {
              status: 200,
              headers: { 'content-type': 'image/jpeg', 'content-length': '100' },
            }
          )) as typeof fetch,
      })
    );

    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = server.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;

      // Verify Case A: sends 504 within bounded time when upstream stalls before sending any image bytes
      const stalledHeadersRes = await fetch(`${baseUrl}/stalled-after-headers`);
      assert.equal(stalledHeadersRes.status, 504);
      const bodyA = (await stalledHeadersRes.json()) as { error?: string };
      assert.ok(bodyA.error?.includes('timed out'));

      // Verify Case B: terminates incomplete transfer within bounded time after first chunk was flushed
      const chunkOutcome = await new Promise<{ receivedBytes: number; terminated: boolean }>(
        (resolve, reject) => {
          const safetyTimer = setTimeout(
            () => reject(new Error('Stalled-after-chunk client hung beyond deadline')),
            1500
          );
          let receivedBytes = 0;
          const req = http.get(`${baseUrl}/stalled-after-chunk`, (res) => {
            res.on('data', (chunk: Buffer) => {
              receivedBytes += chunk.length;
            });
            res.on('aborted', () => {
              clearTimeout(safetyTimer);
              resolve({ receivedBytes, terminated: true });
            });
            res.on('error', () => {
              clearTimeout(safetyTimer);
              resolve({ receivedBytes, terminated: true });
            });
            res.on('close', () => {
              clearTimeout(safetyTimer);
              resolve({ receivedBytes, terminated: !res.complete });
            });
          });
          req.on('error', () => {
            clearTimeout(safetyTimer);
            resolve({ receivedBytes, terminated: true });
          });
        }
      );

      assert.equal(chunkOutcome.receivedBytes, 4, 'Client should receive initial 4-byte chunk');
      assert.equal(chunkOutcome.terminated, true, 'Client must observe incomplete transfer termination on timeout');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('REM-02: bounds navigator.serviceWorker.ready wait when worker never activates and succeeds once active', async () => {
    const origWindow = (globalThis as Record<string, unknown>).window;
    const origNotification = (globalThis as Record<string, unknown>).Notification;
    const origNavigator = (globalThis as Record<string, unknown>).navigator;

    try {
      function FakeNotif() {}
      (FakeNotif.prototype as Record<string, unknown>).showTrigger = null;
      (FakeNotif as unknown as { permission: NotificationPermission }).permission = 'granted';

      class FakeTimestampTrigger {
        timestamp: number;
        constructor(ts: number) {
          this.timestamp = ts;
        }
      }

      (globalThis as Record<string, unknown>).Notification = FakeNotif;
      (globalThis as Record<string, unknown>).window = {
        Notification: FakeNotif,
        TimestampTrigger: FakeTimestampTrigger,
        setTimeout,
        clearTimeout,
      };

      // 1. ready promise never settles -> must time out cleanly with no_service_worker
      const neverSettlingReady = new Promise<ServiceWorkerRegistration>(() => {});
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          serviceWorker: {
            ready: neverSettlingReady,
            getRegistration: async () => undefined,
          },
        },
      });

      const alarmTimedOut = await scheduleFutureDailyAlarms(2, '06:00', 'mr', 40);
      assert.equal(alarmTimedOut.status, 'no_service_worker');
      assert.equal(alarmTimedOut.scheduledCount, 0);

      const bgTimedOut = await testBackgroundNotification(5, 'mr', 40);
      assert.equal(bgTimedOut.ok, false);
      assert.equal(bgTimedOut.reason, 'no_service_worker');

      // 2. Retry once a service worker becomes active -> both succeed
      let scheduledCalls = 0;
      const activeRegistration = {
        active: {
          postMessage(_payload: Record<string, unknown>, transfer?: Transferable[]) {
            scheduledCalls++;
            const port = transfer?.[0] as MessagePort | undefined;
            if (port && typeof port.postMessage === 'function') {
              port.postMessage({ ok: true });
            }
          },
        },
        async showNotification() {
          scheduledCalls++;
        },
      } as unknown as ServiceWorkerRegistration;

      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          serviceWorker: {
            ready: Promise.resolve(activeRegistration),
            getRegistration: async () => activeRegistration,
          },
        },
      });

      const alarmOk = await scheduleFutureDailyAlarms(2, '06:00', 'mr', 100);
      assert.equal(alarmOk.status, 'scheduled');
      assert.equal(alarmOk.scheduledCount, 2);

      const bgOk = await testBackgroundNotification(5, 'mr', 100);
      assert.equal(bgOk.ok, true);
      assert.ok(scheduledCalls >= 3);
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).Notification = origNotification;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: origNavigator,
      });
    }
  });
});

describe('Stotra Sangrah (19 Devotional Stotras & Mantras in Seva)', () => {
  it('includes all 19 Stotras and Mantras with complete matching Devanagari corpus entries', () => {
    assert.equal(STOTRA_INDEX.length, 19, 'Expected exactly 19 Stotras in STOTRA_INDEX');
    assert.equal(Object.keys(STOTRA_CORPUS).length, 19, 'Expected 19 Stotra content entries');

    const corruptedLegacyPattern = /[ŵˑʩũȰʼ]/;

    for (const meta of STOTRA_INDEX) {
      const content = getStotraContent(meta.id);
      assert.ok(content, `Missing corpus content for ${meta.id}`);
      assert.ok(content.sections.length > 0, `No sections found for ${meta.id}`);

      const allText = [
        meta.titleMr,
        meta.subtitleMr,
        meta.openingPreview,
        content.invocation || '',
        content.introNote || '',
        content.closing || '',
        ...content.sections.flatMap((s) => [s.heading || '', ...s.verses]),
      ].join('\n');

      const devanagariCount = (allText.match(/[\u0900-\u097F]/g) || []).length;
      assert.ok(
        devanagariCount >= 200,
        `Expected rich Unicode Devanagari text (>= 200 chars) for ${meta.id}, got ${devanagariCount}`
      );
      assert.ok(
        !corruptedLegacyPattern.test(allText),
        `Detected corrupted legacy OCR artifact in ${meta.id}`
      );
    }
  });

  it('matches exact expected verse counts for major scriptures and keeps Marathi & Sanskrit Venkatesh separate', () => {
    const marathiVenkatesh = STOTRA_INDEX.find((s) => s.id === 'venkatesh-stotra-marathi');
    const sanskritVenkatesh = STOTRA_INDEX.find((s) => s.id === 'venkatesh-stotram-sanskrit');
    assert.ok(marathiVenkatesh, 'Marathi Venkatesh Stotra card must exist');
    assert.ok(sanskritVenkatesh, 'Sanskrit Venkatesh Stotram card must exist');
    assert.notEqual(marathiVenkatesh.id, sanskritVenkatesh.id);
    assert.ok(marathiVenkatesh.titleMr.includes('मराठी'));
    assert.ok(sanskritVenkatesh.titleMr.includes('संस्कृत'));

    assert.equal(
      getStotraContent('venkatesh-stotra-marathi')?.sections[0].verses.length,
      108,
      'Marathi Venkatesh Stotra must have all 108 ovis'
    );
    assert.equal(
      getStotraContent('venkatesh-stotram-sanskrit')?.sections[0].verses.length,
      16,
      'Sanskrit Venkatesh Stotram must have all 16 shlokas'
    );
    assert.equal(
      getStotraContent('vishnu-sahasranam-stotra')?.sections[0].verses.length,
      107,
      'Vishnu Sahasranam must have all 107 shlokas'
    );
    assert.equal(
      getStotraContent('hanuman-chalisa')?.sections[1].verses.length,
      40,
      'Hanuman Chalisa must have all 40 chaupais'
    );
    assert.equal(
      getStotraContent('ram-raksha-stotra')?.sections[2].verses.length,
      38,
      'Ram Raksha Stotra must have all 38 shlokas'
    );
    assert.equal(
      getStotraContent('maruti-stotra')?.sections[0].verses.length,
      17,
      'Maruti Stotra must have all 17 verses'
    );
    assert.equal(
      getStotraContent('shree-shivastuti')?.sections[0].verses.length,
      31,
      'Shree Shivastuti must have all 31 verses'
    );
    assert.equal(
      getStotraContent('shree-devi-sukta')?.sections[0].verses.length,
      28,
      'Shree Devi Sukta must have all 28 shlokas'
    );
    assert.equal(
      getStotraContent('shree-sukta-path')?.sections[0].verses.length,
      16,
      'Shree Sukta Path must have all 16 richas'
    );
    assert.equal(
      getStotraContent('shiv-raksha-stotra')?.sections[1].verses.length,
      12,
      'Shiv Raksha Stotra must have all 12 shlokas'
    );
    assert.equal(
      getStotraContent('siddha-mangal-stotra')?.sections[0].verses.length,
      9,
      'Siddha Mangal Stotra must have all 9 verses'
    );
    assert.equal(
      getStotraContent('sankat-nashan-ganesh-stotra')?.sections[0].verses.length,
      8,
      'Sankat Nashan Ganesh Stotra must have all 8 shlokas'
    );
    assert.equal(
      getStotraContent('ghorkashtodharan-stotra')?.sections[0].verses.length,
      5,
      'Ghorkashtodharan Stotra must have all 5 shlokas'
    );
    assert.equal(
      getStotraContent('swami-samarth-manas-puja')?.sections[0].verses.length,
      23,
      'Swami Samarth Manas Puja must have all 23 stanzas'
    );
    assert.ok(getStotraContent('kalabhairava-ashtakam'), 'Kalabhairava Ashtakam must exist');
    assert.ok(getStotraContent('ganpati-atharvashirsha'), 'Ganpati Atharvashirsha must exist');
    assert.ok(getStotraContent('saraswati-mantra'), 'Saraswati Mantra must exist');
    assert.ok(getStotraContent('mahalakshmi-mantra'), 'Mahalakshmi Mantra must exist');
    assert.ok(getStotraContent('swami-samarth-stavan'), 'Swami Samarth Stavan must exist');
  });

  it('filters Stotras accurately by deity category chips and bilingual search queries', () => {
    assert.equal(STOTRA_CATEGORIES.length, 6);
    assert.equal(filterStotras(STOTRA_INDEX, 'all', '').length, 19);
    assert.equal(filterStotras(STOTRA_INDEX, 'swami_datta', '').length, 4);
    assert.equal(filterStotras(STOTRA_INDEX, 'hanuman_ram', '').length, 3);
    assert.equal(filterStotras(STOTRA_INDEX, 'shiv', '').length, 3);
    assert.equal(filterStotras(STOTRA_INDEX, 'vishnu_venkatesh', '').length, 3);
    assert.equal(filterStotras(STOTRA_INDEX, 'ganesh_devi', '').length, 6);

    const venkateshResults = filterStotras(STOTRA_INDEX, 'all', 'व्यंकटेश');
    assert.equal(venkateshResults.length, 2, 'Searching व्यंकटेश should match both Marathi and Sanskrit cards');

    const hanumanEn = filterStotras(STOTRA_INDEX, 'all', 'chalisa');
    assert.equal(hanumanEn.length, 1);
    assert.equal(hanumanEn[0].id, 'hanuman-chalisa');

    const manasPuja = filterStotras(STOTRA_INDEX, 'swami_datta', 'मानस');
    assert.equal(manasPuja.length, 1);
    assert.equal(manasPuja[0].id, 'swami-samarth-manas-puja');

    assert.equal(filterStotras(STOTRA_INDEX, 'all', 'kalabhairava').length, 1);
    assert.equal(filterStotras(STOTRA_INDEX, 'all', 'atharvashirsha').length, 1);
    assert.equal(filterStotras(STOTRA_INDEX, 'all', 'saraswati').length, 1);
    assert.ok(
      filterStotras(STOTRA_INDEX, 'all', 'mahalakshmi').some((s) => s.id === 'mahalakshmi-mantra'),
      'Searching mahalakshmi must include mahalakshmi-mantra'
    );
    assert.equal(filterStotras(STOTRA_INDEX, 'all', 'stavan').length, 1);
  });

  it('persists and guards Stotra reader font size and theme preferences safely when storage fails', () => {
    const mem = new Map<string, string>();
    const workingStore = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    assert.deepEqual(loadStotraReaderPrefs(workingStore), DEFAULT_STOTRA_READER_PREFS);
    assert.equal(
      saveStotraReaderPrefs({ fontSize: 'xl', theme: 'night' }, workingStore),
      true
    );
    assert.deepEqual(loadStotraReaderPrefs(workingStore), { fontSize: 'xl', theme: 'night' });

    const throwingStore = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    assert.deepEqual(loadStotraReaderPrefs(throwingStore), DEFAULT_STOTRA_READER_PREFS);
    assert.equal(saveStotraReaderPrefs({ fontSize: 'lg', theme: 'light' }, throwingStore), false);
    assert.ok(TRANSLATIONS.mr.stotraSangrahTab.length > 0);
    assert.ok(TRANSLATIONS.en.stotraSangrahTab.length > 0);
  });
});

// ============================================================================
// 13. SHREE DATTA JAYANTI SAPTAH 2026 SCHEDULE, CALENDAR HIGHLIGHTS & POSTER
// ============================================================================
describe('Shree Datta Jayanti Saptah 2026 (Dec 16–24, 2026)', () => {
  it('defines all 9 poster dates (Dec 16–24, 2026) with accurate Jaysingpur Darbar details and poster asset', () => {
    assert.equal(DATTA_JAYANTI_2026_DAYS.length, 9);
    const expectedDates = [
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
    ];
    assert.deepEqual(
      DATTA_JAYANTI_2026_DAYS.map((d) => d.date),
      expectedDates
    );

    for (const dateStr of expectedDates) {
      assert.equal(isDattaJayanti2026Date(dateStr), true, `${dateStr} must be marked as Datta Jayanti Saptah`);
      const entry = getDattaJayantiScheduleByDate(dateStr);
      assert.ok(entry, `Schedule entry missing for ${dateStr}`);
      assert.ok(entry.ritualsMr.length > 0, `Marathi rituals missing for ${dateStr}`);
      assert.ok(entry.ritualsEn.length > 0, `English rituals missing for ${dateStr}`);
    }

    assert.equal(isDattaJayanti2026Date('2026-12-15'), false);
    assert.equal(isDattaJayanti2026Date('2026-12-25'), false);
    assert.equal(isDattaJayanti2026Date('2027-12-23'), false);

    assert.ok(DATTA_JAYANTI_2026_INFO.dailyYagTimeMr.includes('९'));
    assert.ok(DATTA_JAYANTI_2026_INFO.venueMr.includes('जयसिंगपूर'));
    assert.ok(DATTA_JAYANTI_2026_INFO.contactEn.includes('99604'));

    const posterDiskPath = path.join(
      process.cwd(),
      'public',
      DATTA_JAYANTI_2026_INFO.posterImageUrl.replace(/^\//, '')
    );
    assert.equal(
      fs.existsSync(posterDiskPath),
      true,
      `Poster asset must exist on disk at ${posterDiskPath}`
    );
  });

  it('highlights Dec 16–24 on December 2026 calendar, preserves Dec 20 Ekadashi/Gita Jayanti, and isolates non-2026 years', () => {
    const dec2026 = getMultiYearMonthDays(2026, 12);
    const byDate = new Map(dec2026.map((d) => [d.date, d]));

    for (let dayNum = 16; dayNum <= 24; dayNum++) {
      const dateStr = `2026-12-${String(dayNum).padStart(2, '0')}`;
      const day = byDate.get(dateStr);
      assert.ok(day, `Missing ${dateStr} in Dec 2026`);
      assert.equal(day.isDattaJayantiSaptah, true, `${dateStr} must have isDattaJayantiSaptah=true`);
      assert.equal(day.isSwamiSpecial, true, `${dateStr} must have isSwamiSpecial=true`);
    }

    assert.notEqual(byDate.get('2026-12-15')?.isDattaJayantiSaptah, true);
    assert.notEqual(byDate.get('2026-12-25')?.isDattaJayantiSaptah, true);

    assert.ok(
      byDate.get('2026-12-16')!.festivals.some((f) => f.title.includes('मंडल मांडणी')),
      'Dec 16 must include ग्रामदेवता सन्मान, मंडल मांडणी'
    );
    assert.ok(
      byDate.get('2026-12-17')!.festivals.some((f) => f.title.includes('गुरुचरित्र वाचन प्रारंभ')),
      'Dec 17 must include श्री गुरुचरित्र वाचन प्रारंभ'
    );
    assert.ok(
      byDate.get('2026-12-18')!.festivals.some((f) => f.title.includes('गणेश याग')),
      'Dec 18 must include गणेश याग / मनोबोध याग'
    );
    assert.ok(
      byDate.get('2026-12-19')!.festivals.some((f) => f.title.includes('स्वामी याग')),
      'Dec 19 must include स्वामी याग'
    );

    const dec20 = byDate.get('2026-12-20')!;
    assert.equal(dec20.isEkadashi, true, 'Dec 20 must keep isEkadashi=true');
    assert.ok(
      dec20.festivals.some((f) => f.id === 'gita-jayanti'),
      'Dec 20 must preserve Gita Jayanti / Mokshada Ekadashi'
    );
    assert.ok(
      dec20.festivals.some((f) => f.title.includes('गीताई याग')),
      'Dec 20 must also include गीताई याग'
    );

    assert.ok(
      byDate.get('2026-12-21')!.festivals.some((f) => f.title.includes('चंडी याग')),
      'Dec 21 must include चंडी याग'
    );
    assert.ok(
      byDate.get('2026-12-22')!.festivals.some((f) => f.title.includes('रुद्र याग')),
      'Dec 22 must include रुद्र याग / मल्हारी याग'
    );

    const dec23 = byDate.get('2026-12-23')!;
    const dec23Datta = dec23.festivals.find((f) => f.id === 'datta-jayanti-26');
    assert.ok(dec23Datta, 'Dec 23 must preserve datta-jayanti-26 festival entry');
    assert.ok(dec23Datta.description.includes('१२:३९'), 'Dec 23 must include दुपारी १२:३९ वा. जन्मोत्सव');
    assert.ok(dec23Datta.description.includes('बलि पूर्णाहुती'), 'Dec 23 must include बलि पूर्णाहुती');

    assert.ok(
      byDate.get('2026-12-24')!.festivals.some((f) => f.title.includes('सत्यदत्त पूजन')),
      'Dec 24 must include श्री सत्यदत्त पूजन, देवता विसर्जन — सप्ताह सांगता'
    );

    const dec2027 = getMultiYearMonthDays(2027, 12);
    assert.equal(
      dec2027.some((d) => d.isDattaJayantiSaptah),
      false,
      'December 2027 must not inherit 2026 Datta Jayanti Saptah flags'
    );

    const swamiYagHits = searchYear('स्वामी याग', 2026);
    assert.ok(swamiYagHits.some((d) => d.date === '2026-12-19'), 'Search for स्वामी याग must match Dec 19, 2026');
    const chandiYagHits = searchYear('चंडी याग', 2026);
    assert.ok(chandiYagHits.some((d) => d.date === '2026-12-21'), 'Search for चंडी याग must match Dec 21, 2026');
  });

  it('SSR-renders CalendarView (Dec 2026), DayDetailsModal (Dec 23), FestivalsView (2026), and DattaJayantiPosterModal in MR and EN', () => {
    const noop = () => {};
    const dec23 = getDayByDate('2026-12-23');
    assert.ok(dec23, '2026-12-23 day data must exist');

    const renderLang = (lang: 'mr' | 'en', element: React.ReactElement): string => {
      const origWindow = (globalThis as Record<string, unknown>).window;
      const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
      const storage = createMemoryStorage();
      storage.setItem('swami_app_lang', lang);
      (globalThis as Record<string, unknown>).localStorage = storage;
      (globalThis as Record<string, unknown>).window = { localStorage: storage };
      try {
        return renderToStaticMarkup(React.createElement(LanguageProvider, null, element));
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
        (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      }
    };

    for (const lang of ['mr', 'en'] as const) {
      const calHtml = renderLang(
        lang,
        React.createElement(CalendarView, {
          currentYear: 2026,
          currentMonth: 12,
          onChangeYear: noop,
          onChangeMonth: noop,
          onSelectDay: noop,
          selectedDateStr: '2026-12-23',
        })
      );
      assert.ok(
        calHtml.includes(lang === 'mr' ? 'श्रीदत्त जयंती' : 'Datta Jayanti'),
        `CalendarView Dec 2026 (${lang}) must show Datta Jayanti Saptah highlights and legend`
      );
      assert.ok(
        calHtml.includes(lang === 'mr' ? 'दत्त सप्ताह' : 'Datta Saptah'),
        `CalendarView Dec 2026 (${lang}) must render Datta Saptah badges`
      );

      const modalHtml = renderLang(
        lang,
        React.createElement(DayDetailsModal, { day: dec23, onClose: noop })
      );
      assert.ok(
        modalHtml.includes(lang === 'mr' ? '१२:३९' : '12:39'),
        `DayDetailsModal Dec 23 (${lang}) must display Janmotsav timing`
      );
      assert.ok(
        modalHtml.includes(lang === 'mr' ? 'बलि पूर्णाहुती' : 'Bali Purnahuti'),
        `DayDetailsModal Dec 23 (${lang}) must display Bali Purnahuti ritual`
      );
      assert.ok(
        modalHtml.includes(DATTA_JAYANTI_2026_INFO.posterImageUrl),
        `DayDetailsModal Dec 23 (${lang}) must include visible poster preview button`
      );

      const dec20 = getDayByDate('2026-12-20')!;
      const modalDec20Html = renderLang(
        lang,
        React.createElement(DayDetailsModal, { day: dec20, onClose: noop })
      );
      assert.ok(
        modalDec20Html.includes(lang === 'mr' ? 'गीताई याग' : 'Geetai Yag'),
        `DayDetailsModal Dec 20 (${lang}) must lead with Geetai Yag`
      );
      assert.ok(
        modalDec20Html.includes(lang === 'mr' ? 'मोक्षदा एकादशी' : 'Mokshada Ekadashi'),
        `DayDetailsModal Dec 20 (${lang}) must preserve Mokshada Ekadashi / Gita Jayanti`
      );

      const festHtml = renderLang(
        lang,
        React.createElement(FestivalsView, {
          currentYear: 2026,
          onChangeYear: noop,
          onSelectDay: noop,
        })
      );
      assert.ok(
        festHtml.includes(lang === 'mr' ? 'अखंड नाम, जप, यज्ञ सप्ताह' : 'Akhand Naam'),
        `FestivalsView 2026 (${lang}) must render featured Datta Jayanti Saptah timetable`
      );
      assert.ok(
        festHtml.includes(lang === 'mr' ? 'स्वामी याग' : 'Swami Yag'),
        `FestivalsView 2026 (${lang}) must list per-day Yag schedule`
      );

      const posterHtml = renderLang(
        lang,
        React.createElement(DattaJayantiPosterModal, { isOpen: true, onClose: noop })
      );
      assert.ok(
        posterHtml.includes(DATTA_JAYANTI_2026_INFO.posterImageUrl),
        `DattaJayantiPosterModal (${lang}) must reference the official poster image`
      );
      assert.ok(
        modalHtml.includes(lang === 'mr' ? 'विधी:' : 'Ritual:'),
        `DayDetailsModal Dec 23 (${lang}) must show concise Ritual label`
      );
      assert.ok(
        modalHtml.includes(lang === 'mr' ? 'वेळ:' : 'Time:'),
        `DayDetailsModal Dec 23 (${lang}) must show concise Time label`
      );
      assert.ok(
        posterHtml.includes('role="dialog"'),
        `DattaJayantiPosterModal (${lang}) must include accessible dialog role`
      );

      const darbarHtml = renderLang(lang, React.createElement(MuhuratAndSevaMargView));
      assert.ok(
        darbarHtml.includes(lang === 'mr' ? 'LP हायस्कूल शेजारी' : 'Near LP High School'),
        `MuhuratAndSevaMargView (${lang}) must display updated LP High School address`
      );
      assert.ok(
        darbarHtml.includes(lang === 'mr' ? 'गोवर्धन दबडे (Anna)' : 'Govardhan Dabade (Anna)'),
        `MuhuratAndSevaMargView (${lang}) must display Govardhan Dabade (Anna) contact`
      );
      assert.ok(
        darbarHtml.includes(GURUPITH_INFO.instagramUrl),
        `MuhuratAndSevaMargView (${lang}) must include Instagram link`
      );
      assert.ok(
        darbarHtml.includes(lang === 'mr' ? 'दुर्गा सप्तशती पाठ' : 'Durga Saptashati Path'),
        `MuhuratAndSevaMargView (${lang}) must display updated Aarti schedule`
      );
      assert.ok(
        darbarHtml.includes(lang === 'mr' ? 'चरण सेवा' : 'Charan Seva'),
        `MuhuratAndSevaMargView (${lang}) must display 8:15 PM Charan Seva`
      );
    }

    assert.equal(GURUPITH_INFO.aartiTimings.length, 6, 'Expected 6 updated daily Aarti & Seva timings');
    assert.equal(GURUPITH_INFO.aartiTimings[0].timeEn, '5:30 AM');
    assert.equal(GURUPITH_INFO.aartiTimings[1].timeEn, '8:00 AM');
    assert.equal(GURUPITH_INFO.aartiTimings[2].timeEn, '10:30 AM');
    assert.equal(GURUPITH_INFO.aartiTimings[3].timeEn, '5:00 PM');
    assert.equal(GURUPITH_INFO.aartiTimings[4].timeEn, '6:30 PM');
    assert.equal(GURUPITH_INFO.aartiTimings[5].timeEn, '8:15 PM');

    // Verify fallback poster copy also exists on disk
    const fallbackPosterPath = path.join(process.cwd(), 'public', 'datta-jayanti-poster-2026.jpg');
    assert.equal(fs.existsSync(fallbackPosterPath), true, 'Fallback Datta Jayanti poster must exist in public/');

    // Verify SplashScreen duration is <= 600ms
    const splashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SplashScreen.tsx'), 'utf8');
    const splashMatch = splashSrc.match(/autoHideDuration\s*=\s*(\d+)/);
    assert.ok(splashMatch && Number(splashMatch[1]) <= 600, 'SplashScreen autoHideDuration must be <= 600ms');

    // Verify OfflineIndicator stays hidden when online (even on slow 2G/3G networks)
    const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        onLine: true,
        connection: { effectiveType: '2g', saveData: true, downlink: 0.4 },
      },
    });
    try {
      const onlineIndicatorHtml = renderLang('en', React.createElement(OfflineIndicator, { onOpenOfflineVault: noop }));
      assert.equal(onlineIndicatorHtml, '', 'OfflineIndicator must not render 2G/3G Data-Saver toast while online');
    } finally {
      if (origNav) {
        Object.defineProperty(globalThis, 'navigator', origNav);
      }
    }

    // Verify StotraSangrahView renders structured featured & categorized cards for all 5 new Stotras/Mantras
    const stotraHtmlEn = renderLang('en', React.createElement(StotraSangrahView));
    for (const expected of [
      'Kalabhairava Ashtakam Stotra',
      'Shree Ganapati Atharvashirsha',
      'Shree Saraswati Mantra',
      'Shree Mahalakshmi Mantra',
      'Shree Swami Samarth Stavan',
      'Shiv &amp; Bhairav',
    ]) {
      assert.ok(
        stotraHtmlEn.includes(expected),
        `StotraSangrahView (en) must render "${expected}"`
      );
    }
  });
});

// ============================================================================
// 13. FAST LOW-NETWORK LOADING & SMOOTH GPU NAVIGATION TRANSITIONS
// ============================================================================
describe('Fast Low-Network Loading & Smooth Navigation Transitions', () => {
  const rootDir = process.cwd();
  const readProjectFile = (relPath: string) => fs.readFileSync(path.resolve(rootDir, relPath), 'utf8');

  it('uses responsive WebP <picture> sources with media queries for SplashScreen and index.html preloads (<= 450ms)', () => {
    const mobileWebpPath = path.resolve(rootDir, 'public/splash-murti-mobile.webp');
    const desktopWebpPath = path.resolve(rootDir, 'public/splash-murti-opt.webp');
    const optSplashPath = path.resolve(rootDir, 'public/splash-murti-opt.jpg');

    assert.equal(fs.existsSync(mobileWebpPath), true, 'public/splash-murti-mobile.webp must exist');
    assert.equal(fs.existsSync(desktopWebpPath), true, 'public/splash-murti-opt.webp must exist');
    assert.equal(fs.existsSync(optSplashPath), true, 'public/splash-murti-opt.jpg fallback must exist');

    const mobileStat = fs.statSync(mobileWebpPath);
    const desktopStat = fs.statSync(desktopWebpPath);
    const jpgStat = fs.statSync(optSplashPath);
    assert.ok(mobileStat.size > 2_000 && mobileStat.size < 25_000, `Mobile WebP splash should be <25KB, got ${mobileStat.size} bytes`);
    assert.ok(desktopStat.size > 5_000 && desktopStat.size < 50_000, `Desktop WebP splash should be <50KB, got ${desktopStat.size} bytes`);
    assert.ok(jpgStat.size > 2_000 && jpgStat.size < 60_000, `Fallback JPEG splash should be <60KB, got ${jpgStat.size} bytes`);

    const html = readProjectFile('index.html');
    assert.ok(html.includes('href="/splash-murti-mobile.webp"'), 'index.html must preload /splash-murti-mobile.webp');
    assert.ok(html.includes('href="/splash-murti-opt.webp"'), 'index.html must preload /splash-murti-opt.webp');
    assert.ok(html.includes('type="image/webp"'), 'index.html must specify type="image/webp"');
    assert.ok(html.includes('media="(max-width: 639px)"'), 'index.html must use mobile media query');
    assert.ok(html.includes('media="(min-width: 640px)"'), 'index.html must use desktop/tablet media query');
    assert.ok(html.includes('fetchpriority="high"'), 'index.html must mark splash image high priority');
    assert.ok(html.includes('<picture') && html.includes('<source'), 'index.html pre-React splash must use <picture> and <source>');

    const splashSrc = readProjectFile('src/components/SplashScreen.tsx');
    const match = splashSrc.match(/autoHideDuration\s*=\s*(\d+)/);
    assert.ok(match && Number(match[1]) <= 450, `SplashScreen default duration should be <= 450ms, got ${match?.[1]}`);

    const splashHtml = renderToStaticMarkup(React.createElement(SplashScreen, { onFinish: () => {} }));
    assert.ok(splashHtml.includes('<picture'), 'SplashScreen must render <picture> tag');
    assert.ok(splashHtml.includes('<source'), 'SplashScreen must render <source> tags');
    assert.ok(splashHtml.includes('media="(max-width: 639px)"'), 'SplashScreen must include mobile <source> media query');
    assert.ok(splashHtml.includes('srcSet="/splash-murti-mobile.webp"') || splashHtml.includes('srcset="/splash-murti-mobile.webp"'), 'SplashScreen must prioritize /splash-murti-mobile.webp on mobile');
    assert.ok(splashHtml.includes('media="(min-width: 640px)"'), 'SplashScreen must include wider viewport <source> media query');
    assert.ok(splashHtml.includes('srcSet="/splash-murti-opt.webp"') || splashHtml.includes('srcset="/splash-murti-opt.webp"'), 'SplashScreen must prioritize /splash-murti-opt.webp on tablet/desktop');
    assert.ok(splashHtml.includes('type="image/webp"'), 'SplashScreen <source> must declare type="image/webp"');
    assert.ok(splashHtml.includes('src="/splash-murti-opt.jpg"'), 'SplashScreen must include JPEG fallback <img>');
  });

  it('renders Pre-cache Core Calendar button in OfflineVaultModal and refreshes core calendar snapshot + assets via Cache Storage & SW', async () => {
    const renderModal = (lang: 'mr' | 'en') => {
      const origWindow = (globalThis as Record<string, unknown>).window;
      const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
      const storage = createMemoryStorage();
      storage.setItem('swami_app_lang', lang);
      (globalThis as Record<string, unknown>).localStorage = storage;
      (globalThis as Record<string, unknown>).window = { localStorage: storage };
      try {
        return renderToStaticMarkup(
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(OfflineVaultModal, { isOpen: true, onClose: () => {} })
          )
        );
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
        (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      }
    };

    const mrHtml = renderModal('mr');
    const enHtml = renderModal('en');
    assert.ok(mrHtml.includes('कॅलेंडर प्री-कॅश करा (Pre-cache)'), 'OfflineVaultModal (mr) must render Pre-cache button');
    assert.ok(enHtml.includes('Pre-cache Core Calendar Data'), 'OfflineVaultModal (en) must render Pre-cache button');

    // Mock Cache Storage & fetch to test precacheCoreCalendarData() end-to-end
    const store = new Map<string, Response>();
    const fakeCache = {
      async put(req: string, res: Response) {
        store.set(req, res);
      },
      async match(req: string) {
        return store.get(req);
      },
    };
    const origCaches = (globalThis as Record<string, unknown>).caches;
    const origFetch = globalThis.fetch;

    Object.defineProperty(globalThis, 'caches', {
      configurable: true,
      value: {
        async open(name: string) {
          assert.equal(name, CALENDAR_PRECACHE_CACHE_NAME);
          return fakeCache;
        },
        async match(req: string) {
          return store.get(req);
        },
      },
    });
    globalThis.fetch = (async () => new Response('ok', { status: 200 })) as typeof fetch;

    try {
      const progressSteps: Array<{ pct: number; step: string }> = [];
      const report = await precacheCoreCalendarData((pct, step) => {
        progressSteps.push({ pct, step });
      });

      assert.equal(report.status, 'ready', 'precacheCoreCalendarData should report ready when snapshot and all assets refresh');
      assert.equal(report.cacheStorageAvailable, true);
      assert.equal(report.calendarDaysCached, 365, 'Must cache all 365 days of 2026');
      assert.equal(report.dattaSaptahDaysCached, 9, 'Must cache all 9 Datta Jayanti Saptah days');
      assert.equal(report.refreshedAssetsCount, CORE_CALENDAR_PRECACHE_URLS.length);
      assert.equal(report.missingUrls.length, 0);
      assert.ok(report.precachedAt, 'precachedAt timestamp must be recorded');
      assert.ok(progressSteps.some(s => s.step === 'done' && s.pct === 100));

      const snapshotRes = await fakeCache.match(CALENDAR_PRECACHE_SNAPSHOT_URL);
      assert.ok(snapshotRes, 'Core calendar JSON snapshot must exist in Cache Storage');
      const snapshotJson = JSON.parse(await snapshotRes.text());
      assert.equal(snapshotJson.year, 2026);
      assert.equal(snapshotJson.totalDays, 365);
      assert.equal(snapshotJson.months.length, 12);
      assert.equal(snapshotJson.dattaJayantiSaptah.length, 9);
      assert.equal(snapshotJson.aartiTimings.length, 6);
    } finally {
      if (origCaches === undefined) {
        delete (globalThis as Record<string, unknown>).caches;
      } else {
        Object.defineProperty(globalThis, 'caches', { configurable: true, value: origCaches });
      }
      globalThis.fetch = origFetch;
    }

    // Verify public/sw-custom.js handles PRECACHE_CORE_CALENDAR cleanly
    const swCode = readProjectFile('public/sw-custom.js');
    const listeners: Record<string, (ev: unknown) => void> = {};
    const swStore = new Map<string, Response>();
    const swCache = {
      async put(u: string, r: Response) {
        swStore.set(u, r);
      },
      async match(u: string) {
        return swStore.get(u);
      },
    };
    const sandbox = {
      self: {
        addEventListener(type: string, fn: (ev: unknown) => void) {
          listeners[type] = fn;
        },
        registration: {},
        clients: { matchAll: async () => [] },
      },
      caches: {
        async open() {
          return swCache;
        },
        async match(u: string) {
          return swStore.get(u);
        },
      },
      fetch: async () => new Response('cached-ok', { status: 200 }),
      console,
      setTimeout,
      clearTimeout,
    };
    vm.runInNewContext(swCode, sandbox);
    assert.equal(typeof listeners.message, 'function');

    let swReply: Record<string, unknown> | null = null;
    let waitPromise: Promise<unknown> | null = null;
    listeners.message({
      data: {
        type: 'PRECACHE_CORE_CALENDAR',
        cacheName: CALENDAR_PRECACHE_CACHE_NAME,
        urls: ['/', '/splash-murti-mobile.webp', 'https://evil.example/ignore'],
      },
      ports: [
        {
          postMessage(msg: Record<string, unknown>) {
            swReply = msg;
          },
        },
      ],
      waitUntil(p: Promise<unknown>) {
        waitPromise = p;
      },
    });
    assert.ok(waitPromise, 'SW must bind PRECACHE_CORE_CALENDAR to event.waitUntil');
    await waitPromise;
    assert.ok(swReply, 'SW must reply on MessagePort');
    assert.equal((swReply as Record<string, unknown>).ok, true);
    assert.equal((swReply as Record<string, unknown>).refreshedCount, 2, 'SW should only cache safe same-origin URLs');
    assert.equal((swReply as Record<string, unknown>).totalCount, 2);
  });

  it('wires directional GPU-composited tab transitions, sliding BottomNav indicator, intent prefetching, and reduced-motion support', () => {
    const css = readProjectFile('src/index.css');
    assert.ok(css.includes('.nav-transition-forward'), 'index.css must define forward tab transition');
    assert.ok(css.includes('.nav-transition-backward'), 'index.css must define backward tab transition');
    assert.ok(css.includes('.month-slide-next') && css.includes('.month-slide-prev'), 'index.css must define directional month transitions');
    assert.ok(css.includes('prefers-reduced-motion: reduce'), 'index.css must honor prefers-reduced-motion');

    const bottomNavSrc = readProjectFile('src/components/BottomNav.tsx');
    assert.ok(bottomNavSrc.includes('translate3d('), 'BottomNav must use GPU-accelerated translate3d sliding indicator');
    assert.ok(bottomNavSrc.includes('onPrefetchTab'), 'BottomNav must support intent-based tab prefetching');

    const appSrc = readProjectFile('src/App.tsx');
    assert.ok(appSrc.includes('prefetchTabChunk'), 'App.tsx must prefetch lazy tabs on intent/idle');
    assert.ok(appSrc.includes('startTransition'), 'App.tsx must wrap tab switches in React startTransition');
    assert.ok(appSrc.includes('nav-transition-forward') && appSrc.includes('nav-transition-backward'), 'App.tsx must apply directional tab transitions');
  });
});

// ============================================================================
// 15. M02.01 RELIABILITY: JAPA & SARAMRUT STORAGE SAFETY + MODAL A11Y
// ============================================================================
describe('M02.01 Reliability, Storage Safety & Modal Accessibility', () => {
  it('preserves valid Japa progress, tolerates malformed entries without overwriting, and reports quota/unavailable errors', () => {
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;

    try {
      // Valid existing progress must load intact
      mem.setItem(JAPA_COUNT_KEY, '42');
      mem.setItem(TOTAL_MALAS_KEY, '7');
      const valid = loadJapaProgress();
      assert.equal(valid.japaCount, 42);
      assert.equal(valid.totalMalas, 7);
      assert.equal(valid.storageAvailable, true);
      assert.equal(valid.hadMalformedJapaCount, false);
      assert.equal(valid.hadMalformedTotalMalas, false);

      // Malformed bead count must not destroy valid Mala total or overwrite existing keys
      mem.setItem(JAPA_COUNT_KEY, 'corrupt-abc');
      mem.setItem(TOTAL_MALAS_KEY, '15');
      const partialCorrupt = loadJapaProgress();
      assert.equal(partialCorrupt.japaCount, 0);
      assert.equal(partialCorrupt.totalMalas, 15);
      assert.equal(partialCorrupt.hadMalformedJapaCount, true);
      assert.equal(mem.getItem(JAPA_COUNT_KEY), 'corrupt-abc', 'Initialization read must not silently overwrite existing key');
      assert.equal(mem.getItem(TOTAL_MALAS_KEY), '15');

      // Negative, NaN, and >= 108 bead values are safely rejected
      mem.setItem(JAPA_COUNT_KEY, '108');
      mem.setItem(TOTAL_MALAS_KEY, '-3');
      const invalidRange = loadJapaProgress();
      assert.equal(invalidRange.japaCount, 0);
      assert.equal(invalidRange.totalMalas, 0);
      assert.equal(invalidRange.hadMalformedJapaCount, true);
      assert.equal(invalidRange.hadMalformedTotalMalas, true);

      // QuotaExceededError is surfaced honestly instead of reporting false success
      const quotaStorage: Storage = {
        ...mem,
        setItem() {
          const err = new Error('Storage quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        },
      };
      (globalThis as Record<string, unknown>).localStorage = quotaStorage;
      const quotaCountRes = saveJapaCount(19);
      assert.equal(quotaCountRes.ok, false);
      assert.equal(quotaCountRes.errorType, 'quota');
      const quotaMalaRes = saveTotalMalas(8);
      assert.equal(quotaMalaRes.ok, false);
      assert.equal(quotaMalaRes.errorType, 'quota');

      // SecurityError / blocked storage on read & write handled cleanly
      const blockedStorage: Storage = {
        get length() {
          return 0;
        },
        clear() {},
        key() {
          return null;
        },
        removeItem() {},
        getItem() {
          const err = new Error('Access denied');
          err.name = 'SecurityError';
          throw err;
        },
        setItem() {
          const err = new Error('Access denied');
          err.name = 'SecurityError';
          throw err;
        },
      };
      (globalThis as Record<string, unknown>).localStorage = blockedStorage;
      const unavailableLoad = loadJapaProgress();
      assert.equal(unavailableLoad.storageAvailable, false);
      assert.equal(unavailableLoad.japaCount, 0);
      assert.equal(unavailableLoad.totalMalas, 0);

      const unavailableSave = saveJapaProgress(5, 2);
      assert.equal(unavailableSave.ok, false);
      assert.equal(unavailableSave.errorType, 'unavailable');

      // Verify NityaSevaView SSR renders cleanly with valid preserved state and with blocked storage
      (globalThis as Record<string, unknown>).localStorage = mem;
      mem.setItem(JAPA_COUNT_KEY, '27');
      mem.setItem(TOTAL_MALAS_KEY, '4');
      (globalThis as Record<string, unknown>).window = { localStorage: mem };
      const mrHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(NityaSevaView))
      );
      assert.ok(mrHtml.includes('27') && mrHtml.includes('4'), 'NityaSevaView must preserve valid Japa count & total Malas on init');

      (globalThis as Record<string, unknown>).localStorage = blockedStorage;
      (globalThis as Record<string, unknown>).window = { localStorage: blockedStorage };
      const blockedHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(NityaSevaView))
      );
      assert.ok(blockedHtml.includes('role="alert"'), 'NityaSevaView must surface honest storage warning when storage is unavailable');
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });

  it('validates Saramrut storage schemas without resetting on initialization and reports write failures', () => {
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;

    try {
      // Valid saved state is preserved accurately
      mem.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, JSON.stringify('3day'));
      mem.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([21, 1, 11]));
      mem.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(7));
      mem.setItem(
        SARAMRUT_STORAGE_KEYS.lastRead,
        JSON.stringify({ adhyayId: 5, scrollPercent: 64.4, updatedAt: '2026-12-16T00:00:00Z' })
      );
      mem.setItem(SARAMRUT_STORAGE_KEYS.prefs, JSON.stringify({ fontSize: 'xl', theme: 'night' }));

      assert.equal(loadSaramrutParayanMode(), '3day');
      assert.deepEqual(loadSaramrutCompletedAdhyays(), [1, 11, 21]);
      assert.equal(loadSaramrutBookmark(), 7);
      assert.deepEqual(loadSaramrutLastRead(), {
        adhyayId: 5,
        scrollPercent: 64,
        updatedAt: '2026-12-16T00:00:00Z',
      });
      assert.deepEqual(loadSaramrutReaderPrefs(), { fontSize: 'xl', theme: 'night' });

      // Malformed / out-of-range payloads fall back safely without overwriting keys on read
      mem.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, JSON.stringify('99day'));
      mem.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([0, 22, -4, 'bad', 3, 3, 14]));
      mem.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(99));
      mem.setItem(SARAMRUT_STORAGE_KEYS.lastRead, '{broken-json');
      mem.setItem(SARAMRUT_STORAGE_KEYS.prefs, JSON.stringify({ fontSize: 'giant', theme: 'sepia' }));

      assert.equal(loadSaramrutParayanMode(), '7day');
      assert.deepEqual(loadSaramrutCompletedAdhyays(), [3, 14]);
      assert.equal(loadSaramrutBookmark(), null);
      assert.equal(loadSaramrutLastRead(), null);
      assert.deepEqual(loadSaramrutReaderPrefs(), { fontSize: 'md', theme: 'parchment' });
      assert.equal(mem.getItem(SARAMRUT_STORAGE_KEYS.lastRead), '{broken-json', 'Read validation must not overwrite stored keys');

      // Quota failure reports error accurately
      (globalThis as Record<string, unknown>).localStorage = {
        ...mem,
        setItem() {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        },
      };
      const quotaWrite = saveSaramrutStorageValue(SARAMRUT_STORAGE_KEYS.completed, [1]);
      assert.equal(quotaWrite.ok, false);
      assert.equal(quotaWrite.errorType, 'quota');

      // SaramrutView preserves valid saved state during SSR and uses post-mount change refs
      (globalThis as Record<string, unknown>).localStorage = mem;
      mem.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, JSON.stringify('21day'));
      mem.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([1, 2]));
      mem.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(4));
      (globalThis as Record<string, unknown>).window = { localStorage: mem };

      const saramrutHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(SaramrutView))
      );
      assert.ok(saramrutHtml.includes('सारामृत') || saramrutHtml.includes('Saramrut'));

      const saramrutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SaramrutView.tsx'), 'utf8');
      assert.ok(
        saramrutSrc.includes('prevParayanModeRef') && saramrutSrc.includes('prevCompletedRef'),
        'SaramrutView must guard useEffect writes against initial-mount overwrites'
      );
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });

  it('wires useDialogA11y safely into Darshan modal and Temple Gallery Lightbox without regressions', () => {
    const muhuratSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    assert.ok(muhuratSrc.includes("useDialogA11y"), 'MuhuratAndSevaMargView must use useDialogA11y');
    assert.ok(muhuratSrc.includes('ref={darshanDialogRef}') && muhuratSrc.includes('ref={darshanCloseBtnRef}'));
    assert.ok(muhuratSrc.includes('aria-modal="true"') && muhuratSrc.includes('tabIndex={-1}'));

    const gallerySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TempleGalleryView.tsx'), 'utf8');
    assert.ok(gallerySrc.includes("useDialogA11y"), 'TempleGalleryView must use useDialogA11y');
    assert.ok(gallerySrc.includes('ref={lightboxDialogRef}') && gallerySrc.includes('ref={lightboxCloseBtnRef}'));
    assert.ok(gallerySrc.includes("e.key === 'ArrowLeft'") && gallerySrc.includes("e.key === 'ArrowRight'"));
    assert.ok(!gallerySrc.includes("e.key === 'Escape'"), 'TempleGalleryView must delegate Escape to useDialogA11y');
    assert.ok(gallerySrc.includes('onTouchStart={handleTouchStart}') && gallerySrc.includes('onTouchEnd={handleTouchEnd}'));

    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      const muhuratHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(MuhuratAndSevaMargView))
      );
      const galleryHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(TempleGalleryView))
      );
      assert.ok(muhuratHtml.length > 100 && galleryHtml.length > 100);
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });
});

// ============================================================================
// 16. M02.02 USER DATA PROTECTION: BACKUP/RESTORE, OFFLINE VAULT & EKADASHI
// ============================================================================
describe('M02.02 Personal Backup/Restore, Offline Vault Safety & Dynamic Ekadashi Count', () => {
  it('exports only explicitly allowlisted personal records and restores cleanly via round-trip', () => {
    const sourceStore = createMemoryStorage();
    sourceStore.setItem(JAPA_COUNT_KEY, '54');
    sourceStore.setItem(TOTAL_MALAS_KEY, '11');
    sourceStore.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, JSON.stringify('3day'));
    sourceStore.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([1, 2, 7]));
    sourceStore.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(7));
    sourceStore.setItem(
      SARAMRUT_STORAGE_KEYS.lastRead,
      JSON.stringify({ adhyayId: 8, scrollPercent: 45, updatedAt: '2026-12-16T08:00:00.000Z' })
    );
    sourceStore.setItem(SARAMRUT_STORAGE_KEYS.prefs, JSON.stringify({ fontSize: 'lg', theme: 'night' }));
    sourceStore.setItem('swami_stotra_reader_prefs_v1', JSON.stringify({ fontSize: 'xl', theme: 'light' }));
    sourceStore.setItem('swami_note_2026-12-23', 'दत्त जयंती पारायण संकल्प');
    sourceStore.setItem('swami_note_2026-12-24', 'अवतरण दिवस');

    // Non-personal/internal caches and fake secret-like keys that MUST NEVER enter backup
    sourceStore.setItem('swami_kumudini_videos_cache_v1', JSON.stringify([{ videoId: 'abc' }]));
    sourceStore.setItem('swami_temple_gallery_cache_v1', JSON.stringify([{ url: 'https://lh3.googleusercontent.com/pw/x' }]));
    sourceStore.setItem('swami_daily_notif_settings', JSON.stringify({ enabled: true, time: '06:00' }));
    sourceStore.setItem('GEMINI_API_KEY', 'should-never-export');
    sourceStore.setItem('swami_offline_seva_prepared_at', '2026-12-16T00:00:00.000Z');
    sourceStore.setItem('swami_app_lang', 'mr');

    const exported = exportPersonalBackup(sourceStore);
    assert.equal(exported.ok, true);
    if (!exported.ok) return;

    assert.equal(exported.payload.format, BACKUP_FORMAT_ID);
    assert.equal(exported.payload.version, BACKUP_SCHEMA_VERSION);
    assert.ok(!Number.isNaN(Date.parse(exported.payload.exportedAt)));
    assert.equal(exported.counts.notesCount, 2);
    assert.equal(exported.counts.totalMalas, 11);
    assert.equal(exported.counts.japaCount, 54);
    assert.equal(exported.counts.saramrutCompletedCount, 3);

    // Explicitly exclude internal caches, notifications, and secret keys
    assert.ok(!exported.json.includes('swami_kumudini_videos_cache_v1'));
    assert.ok(!exported.json.includes('swami_temple_gallery_cache_v1'));
    assert.ok(!exported.json.includes('swami_daily_notif_settings'));
    assert.ok(!exported.json.includes('should-never-export'));
    assert.ok(!exported.json.includes('swami_offline_seva_prepared_at'));

    // Round-trip parse & restore into fresh storage
    const parsed = parseAndValidateBackupJson(exported.json);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const targetStore = createMemoryStorage();
    const preview = inspectBackupConflicts(parsed.payload, targetStore);
    assert.equal(preview.conflicts.totalConflictsCount, 0);
    assert.equal(preview.additions.newNoteDatesCount, 2);

    const restoreRes = restorePersonalBackup(parsed.payload, { conflictStrategy: 'preserve' }, targetStore);
    assert.equal(restoreRes.ok, true);
    assert.equal(targetStore.getItem(JAPA_COUNT_KEY), '54');
    assert.equal(targetStore.getItem(TOTAL_MALAS_KEY), '11');
    assert.deepEqual(JSON.parse(targetStore.getItem(SARAMRUT_STORAGE_KEYS.completed)!), [1, 2, 7]);
    assert.equal(targetStore.getItem('swami_note_2026-12-23'), 'दत्त जयंती पारायण संकल्प');
    assert.equal(targetStore.getItem('swami_note_2026-12-24'), 'अवतरण दिवस');
    assert.equal(
      targetStore.getItem('swami_stotra_reader_prefs_v1'),
      JSON.stringify({ fontSize: 'xl', theme: 'light' })
    );
  });

  it('rejects empty, oversized, unsupported version, malformed JSON, prototype-pollution keys, and bad dates without mutating storage', () => {
    const emptyRes = parseAndValidateBackupJson('   ', 3);
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.code, 'empty_file');

    const oversizeRes = parseAndValidateBackupJson('{}', MAX_BACKUP_FILE_BYTES + 1);
    assert.equal(oversizeRes.ok, false);
    if (!oversizeRes.ok) assert.equal(oversizeRes.code, 'file_too_large');

    const badJsonRes = parseAndValidateBackupJson('{broken-json');
    assert.equal(badJsonRes.ok, false);
    if (!badJsonRes.ok) assert.equal(badJsonRes.code, 'invalid_json');

    const unsupportedVersion = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: 99,
        exportedAt: '2026-12-16T08:00:00Z',
        appVersion: '2.6.0',
        data: { japa: { currentCount: 1, totalMalas: 0 } },
      })
    );
    assert.equal(unsupportedVersion.ok, false);
    if (!unsupportedVersion.ok) assert.equal(unsupportedVersion.code, 'unsupported_version');

    const protoPollution = parseAndValidateBackupJson(
      '{"format":"swami-darbar-personal-backup","version":1,"exportedAt":"2026-12-16T08:00:00Z","appVersion":"2.6.0","data":{"__proto__":{"polluted":true},"notes":{"2026-12-16":"ok"}}}'
    );
    assert.equal(protoPollution.ok, false);

    const badDate = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: 1,
        exportedAt: '2026-12-16T08:00:00Z',
        appVersion: '2.6.0',
        data: { notes: { '2026-02-30': 'Impossible calendar date' } },
      })
    );
    assert.equal(badDate.ok, false);

    const outOfRangeJapa = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: 1,
        exportedAt: '2026-12-16T08:00:00Z',
        appVersion: '2.6.0',
        data: { japa: { currentCount: 108, totalMalas: 0 } },
      })
    );
    assert.equal(outOfRangeJapa.ok, false);
  });

  it('preserves existing progress and notes by default, supports explicit replacement, and rolls back on partial write failure', () => {
    const store = createMemoryStorage();
    store.setItem(JAPA_COUNT_KEY, '33');
    store.setItem(TOTAL_MALAS_KEY, '9');
    store.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([1, 5]));
    store.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(5));
    store.setItem('swami_note_2026-12-16', 'Existing local note stays');
    store.setItem('swami_note_2026-12-20', 'Unmentioned local note never wiped');
    store.setItem('swami_unrelated_setting', 'must-not-clear');

    const backupJson = JSON.stringify({
      format: BACKUP_FORMAT_ID,
      version: 1,
      exportedAt: '2026-12-16T08:00:00Z',
      appVersion: '2.6.0',
      data: {
        japa: { currentCount: 10, totalMalas: 2 },
        saramrut: {
          completedAdhyays: [2, 5, 9],
          bookmark: 9,
        },
        notes: {
          '2026-12-16': 'Incoming conflicting note',
          '2026-12-23': 'New Datta Jayanti note',
        },
      },
    });
    const parsed = parseAndValidateBackupJson(backupJson);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const preview = inspectBackupConflicts(parsed.payload, store);
    assert.equal(preview.conflicts.japa, true);
    assert.equal(preview.conflicts.saramrut, true);
    assert.deepEqual(preview.conflicts.noteDates, ['2026-12-16']);
    assert.equal(preview.additions.newNoteDatesCount, 1);

    // 1. Default preserve strategy keeps conflicting existing records & adds new ones conservatively
    const preserveRes = restorePersonalBackup(
      parsed.payload,
      { conflictStrategy: 'preserve', recoveryConfirmed: true },
      store
    );
    assert.equal(preserveRes.ok, true);
    assert.equal(store.getItem(JAPA_COUNT_KEY), '33');
    assert.equal(store.getItem(TOTAL_MALAS_KEY), '9');
    assert.deepEqual(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.completed)!), [1, 2, 5, 9]);
    assert.equal(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.bookmark)!), 5);
    assert.equal(store.getItem('swami_note_2026-12-16'), 'Existing local note stays');
    assert.equal(store.getItem('swami_note_2026-12-23'), 'New Datta Jayanti note');
    assert.equal(store.getItem('swami_note_2026-12-20'), 'Unmentioned local note never wiped');
    assert.equal(store.getItem('swami_unrelated_setting'), 'must-not-clear');

    // 2. Partial write failure triggers automatic rollback and returns pre-restore safety JSON
    const failingStore: typeof store = {
      get length() {
        return store.length;
      },
      key(i: number) {
        return store.key(i);
      },
      getItem(k: string) {
        return store.getItem(k);
      },
      removeItem(k: string) {
        store.removeItem(k);
      },
      clear() {
        throw new Error('clear() must never be called');
      },
      setItem(k: string, v: string) {
        if (k === 'swami_note_2026-12-16') {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        store.setItem(k, v);
      },
    };

    const failedReplace = restorePersonalBackup(
      parsed.payload,
      { conflictStrategy: 'replace', recoveryConfirmed: true },
      failingStore
    );
    assert.equal(failedReplace.ok, false);
    if (!failedReplace.ok) {
      assert.equal(failedReplace.errorType, 'quota');
      assert.equal(failedReplace.rolledBack, true);
      assert.deepEqual(failedReplace.rollbackFailedKeys, []);
      assert.ok(failedReplace.preRestoreJson && failedReplace.preRestoreJson.includes('Existing local note stays'));
    }
    // Verify Japa/Saramrut writes attempted before failure were rolled back exactly
    assert.equal(store.getItem(JAPA_COUNT_KEY), '33');
    assert.equal(store.getItem(TOTAL_MALAS_KEY), '9');
    assert.deepEqual(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.completed)!), [1, 2, 5, 9]);
    assert.equal(store.getItem('swami_note_2026-12-16'), 'Existing local note stays');

    // 3. Explicit replace strategy updates conflicting keys while keeping unrelated notes intact
    const replaceRes = restorePersonalBackup(
      parsed.payload,
      { conflictStrategy: 'replace', recoveryConfirmed: true },
      store
    );
    assert.equal(replaceRes.ok, true);
    assert.equal(store.getItem(JAPA_COUNT_KEY), '10');
    assert.equal(store.getItem(TOTAL_MALAS_KEY), '2');
    assert.deepEqual(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.completed)!), [2, 5, 9]);
    assert.equal(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.bookmark)!), 9);
    assert.equal(store.getItem('swami_note_2026-12-16'), 'Incoming conflicting note');
    assert.equal(store.getItem('swami_note_2026-12-20'), 'Unmentioned local note never wiped');
  });

  it('handles Offline Vault quota errors, unavailable IndexedDB, and approximate storage estimates without deleting saved media', async () => {
    const quotaErr = classifyOfflineVaultError(
      Object.assign(new Error('Disk full'), { name: 'QuotaExceededError' })
    );
    assert.equal(quotaErr.code, 'quota');
    assert.ok(formatOfflineVaultError(quotaErr, 'mr').includes('स्टोरेज भरले'));
    assert.ok(formatOfflineVaultError(quotaErr, 'en').includes('untouched'));

    const idbErr = classifyOfflineVaultError(new Error('IndexedDB is not supported'));
    assert.equal(idbErr.code, 'idb_unavailable');
    assert.ok(formatOfflineVaultError(idbErr, 'mr').includes('IndexedDB'));

    const origIndexedDB = (globalThis as Record<string, unknown>).indexedDB;
    const origNavigator = (globalThis as Record<string, unknown>).navigator;

    try {
      const existingKeys = new Set<string>(['existing_bhajan_1']);
      let deleteCalled = false;

      const fakeDb = {
        objectStoreNames: { contains: () => true },
        close() {},
        transaction(_storeName: string, mode: string) {
          const tx: Record<string, unknown> = {
            error: null,
            oncomplete: null,
            onerror: null,
            onabort: null,
            objectStore() {
              return {
                put() {
                  const err = Object.assign(new Error('QuotaExceededError'), {
                    name: 'QuotaExceededError',
                  });
                  tx.error = err;
                  queueMicrotask(() => {
                    if (typeof tx.onabort === 'function') {
                      (tx.onabort as () => void)();
                    }
                  });
                  return { error: err };
                },
                delete() {
                  deleteCalled = true;
                  return {};
                },
                openCursor() {
                  const req: Record<string, unknown> = { result: null, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (typeof req.onsuccess === 'function') {
                      (req.onsuccess as () => void)();
                    }
                  });
                  return req;
                },
              };
            },
          };
          assert.ok(mode === 'readwrite' || mode === 'readonly');
          return tx;
        },
      };

      (globalThis as Record<string, unknown>).indexedDB = {
        open() {
          const req: Record<string, unknown> = {
            result: fakeDb,
            onsuccess: null,
            onerror: null,
            onupgradeneeded: null,
            onblocked: null,
          };
          queueMicrotask(() => {
            if (typeof req.onsuccess === 'function') {
              (req.onsuccess as () => void)();
            }
          });
          return req;
        },
      };

      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          storage: {
            async estimate() {
              return { usage: 40_000_000, quota: 50_000_000 };
            },
            async persisted() {
              return true;
            },
          },
        },
      });

      const summary = await getVaultStorageSummary();
      assert.equal(summary.idbAvailable, true);
      assert.equal(summary.estimateIsApproximate, true);
      assert.equal(summary.browserAvailableBytes, 10_000_000);
      assert.equal(summary.isPersisted, true);

      const testFile = new File([new Uint8Array(1024)], 'bhajan.mp3', { type: 'audio/mpeg' });
      await assert.rejects(
        () => saveOfflineMedia('new_bhajan', 'Test Bhajan', testFile),
        (err: unknown) => err instanceof OfflineVaultError && err.code === 'quota'
      );
      assert.equal(deleteCalled, false, 'Failed save must never delete existing saved media automatically');
      assert.equal(existingKeys.has('existing_bhajan_1'), true);
      assert.equal(typeof deleteOfflineMedia, 'function');
    } finally {
      (globalThis as Record<string, unknown>).indexedDB = origIndexedDB;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: origNavigator,
      });
    }

    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      const vaultHtml = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(OfflineVaultModal, { isOpen: true, onClose: () => {} })
        )
      );
      assert.ok(vaultHtml.includes('वैयक्तिक डेटा बॅकअप व रिस्टोर') || vaultHtml.includes('Personal Data Backup'));

      const playerBadBlobHtml = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(OfflineMediaPlayer, {
            record: {
              mediaId: 'x',
              title: 'Test',
              fileName: 'test.mp3',
              mimeType: 'audio/mpeg',
              mediaKind: 'audio',
              sizeBytes: 0,
              savedAt: '2026-12-16T00:00:00Z',
              blob: new Blob([]),
            },
            playLabel: 'Play',
            pauseLabel: 'Pause',
          })
        )
      );
      assert.ok(playerBadBlobHtml.length > 0);
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('PERSONAL_DATA_RESTORED_EVENT'));
    assert.ok(appSrc.includes('storageRevision'));
  });

  it('derives annual Ekadashi count dynamically from selected year across supported years 2025–2030', () => {
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };

    try {
      for (const year of SUPPORTED_YEARS) {
        const expectedCount = getAnnualEkadashiCount(year);
        assert.ok(expectedCount >= 24 && expectedCount <= 26, `Unexpected Ekadashi count ${expectedCount} for ${year}`);

        for (const lang of ['mr', 'en'] as const) {
          mem.setItem('swami_app_lang', lang);
          const html = renderToStaticMarkup(
            React.createElement(
              LanguageProvider,
              null,
              React.createElement(FestivalsView, {
                currentYear: year,
                onSelectDay: () => {},
              })
            )
          );
          if (lang === 'en') {
            assert.ok(
              html.includes(`Ekadashi (${expectedCount})`),
              `FestivalsView EN must render dynamic Ekadashi (${expectedCount}) for ${year}`
            );
          } else {
            assert.ok(
              html.includes('एकादशी ('),
              `FestivalsView MR must render dynamic Ekadashi count for ${year}`
            );
          }
        }
      }
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });
});

describe('M02.02-R1 Backup Safety Corrections & Regression Suite', () => {
  it('enforces export/import compatibility at value and size boundaries without silent truncation', () => {
    const boundaryStore = createMemoryStorage();
    const longNote = 'स्वामी '.repeat(2500); // > 15,000 chars
    boundaryStore.setItem(JAPA_COUNT_KEY, '107');
    boundaryStore.setItem(TOTAL_MALAS_KEY, '1500000');
    boundaryStore.setItem('swami_note_2026-12-23', longNote);

    const exportedOk = exportPersonalBackup(boundaryStore);
    assert.equal(exportedOk.ok, true);
    if (exportedOk.ok) {
      const parsedOk = parseAndValidateBackupJson(exportedOk.json);
      assert.equal(parsedOk.ok, true);
      if (parsedOk.ok) {
        assert.equal(parsedOk.payload.data.japa?.totalMalas, 1500000);
        assert.equal(parsedOk.payload.data.notes?.['2026-12-23'], longNote);
      }
    }

    const oversizeStore = createMemoryStorage();
    oversizeStore.setItem('swami_note_2026-12-24', 'A'.repeat(MAX_BACKUP_FILE_BYTES + 1024));
    const exportedTooBig = exportPersonalBackup(oversizeStore);
    assert.equal(exportedTooBig.ok, false);
    if (!exportedTooBig.ok) {
      assert.equal(exportedTooBig.errorType, 'validation');
      assert.equal(exportedTooBig.validationCode, 'file_too_large');
    }

    const emptyStore = createMemoryStorage();
    emptyStore.setItem('swami_daily_notif_settings', '{"enabled":true}');
    const exportedEmpty = exportPersonalBackup(emptyStore);
    assert.equal(exportedEmpty.ok, false);
    if (!exportedEmpty.ok) {
      assert.equal(exportedEmpty.errorType, 'empty');
    }
  });

  it('aborts restore BEFORE any mutation when mandatory pre-restore safety snapshot fails or storage reads fail', () => {
    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:00:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 21, totalMalas: 3 },
          notes: { '2026-12-23': 'Incoming note' },
        },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const backing = new Map<string, string>([
      ['swami_note_2026-12-16', 'X'.repeat(MAX_BACKUP_FILE_BYTES + 2048)],
    ]);
    let writeCount = 0;
    const oversizeTargetStore = {
      get length() {
        return backing.size;
      },
      key(i: number) {
        return Array.from(backing.keys())[i] ?? null;
      },
      getItem(k: string) {
        return backing.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        writeCount++;
        backing.set(k, v);
      },
      removeItem(k: string) {
        writeCount++;
        backing.delete(k);
      },
    };

    const abortedRes = restorePersonalBackup(
      incoming.payload,
      { conflictStrategy: 'preserve' },
      oversizeTargetStore
    );
    assert.equal(abortedRes.ok, false);
    if (!abortedRes.ok) {
      assert.equal(abortedRes.errorType, 'snapshot_failed');
      assert.equal(abortedRes.rolledBack, true);
    }
    assert.equal(writeCount, 0, 'Snapshot failure must abort before any storage write');
    assert.equal(backing.get(JAPA_COUNT_KEY), undefined);

    const throwingReadStore = {
      get length(): number {
        throw Object.assign(new Error('Blocked'), { name: 'SecurityError' });
      },
      key(): string | null {
        return null;
      },
      getItem(): string | null {
        throw Object.assign(new Error('Blocked'), { name: 'SecurityError' });
      },
      setItem(): void {
        writeCount++;
      },
      removeItem(): void {
        writeCount++;
      },
    };
    assert.equal(isBackupStorageAvailable(throwingReadStore), false);
    const previewErr = inspectBackupConflicts(incoming.payload, throwingReadStore);
    assert.equal(previewErr.storageAvailable, false);
    assert.equal(previewErr.inspectionError, 'unavailable');

    const restoreErr = restorePersonalBackup(incoming.payload, {}, throwingReadStore);
    assert.equal(restoreErr.ok, false);
    if (!restoreErr.ok) {
      assert.equal(restoreErr.errorType, 'unavailable');
    }
    assert.equal(writeCount, 0);
  });

  it('handles partial writes, rollback failures, and retains pre-restore safety snapshot outside React state', () => {
    clearLastPreRestoreSnapshot();
    const backing = new Map<string, string>([
      [JAPA_COUNT_KEY, '12'],
      [TOTAL_MALAS_KEY, '2'],
      ['swami_unrelated_cache', 'keep-untouched'],
    ]);

    const partialFailStore = {
      get length() {
        return backing.size;
      },
      key(i: number) {
        return Array.from(backing.keys())[i] ?? null;
      },
      getItem(k: string) {
        return backing.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        if (k === 'swami_note_2026-12-23') {
          throw Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' });
        }
        if (k === JAPA_COUNT_KEY && backing.get(JAPA_COUNT_KEY) === '99') {
          throw Object.assign(new Error('SecurityError'), { name: 'SecurityError' });
        }
        backing.set(k, v);
      },
      removeItem(k: string) {
        backing.delete(k);
      },
    };

    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:00:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 99, totalMalas: 15 },
          notes: { '2026-12-23': 'Triggers failure' },
        },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const res = restorePersonalBackup(
      incoming.payload,
      { conflictStrategy: 'replace', recoveryConfirmed: true },
      partialFailStore
    );
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.errorType, 'quota');
      assert.equal(res.rolledBack, false);
      assert.ok(res.rollbackFailedKeys.includes(JAPA_COUNT_KEY));
      assert.ok(res.preRestoreJson && res.preRestoreJson.includes('"currentCount": 12'));
    }

    const moduleSnapshot = getLastPreRestoreSnapshot();
    assert.ok(moduleSnapshot && moduleSnapshot.json.includes('"currentCount": 12'));
    assert.equal(backing.get('swami_unrelated_cache'), 'keep-untouched');

    clearLastPreRestoreSnapshot();
    const cleanBacking = new Map<string, string>([[JAPA_COUNT_KEY, '12'], [TOTAL_MALAS_KEY, '2']]);
    const cleanRollbackStore = {
      get length() { return cleanBacking.size; },
      key(i: number) { return Array.from(cleanBacking.keys())[i] ?? null; },
      getItem(k: string) { return cleanBacking.get(k) ?? null; },
      setItem(k: string, v: string) {
        if (k === 'swami_note_2026-12-24') {
          throw Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' });
        }
        cleanBacking.set(k, v);
      },
      removeItem(k: string) { cleanBacking.delete(k); },
    };
    const twoNotePayload = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:00:00.000Z',
        appVersion: '2.6.0',
        data: {
          notes: { '2026-12-23': 'Added first', '2026-12-24': 'Fails second' },
        },
      })
    );
    assert.equal(twoNotePayload.ok, true);
    if (!twoNotePayload.ok) return;
    const rbRes = restorePersonalBackup(
      twoNotePayload.payload,
      { recoveryConfirmed: true },
      cleanRollbackStore
    );
    assert.equal(rbRes.ok, false);
    if (!rbRes.ok) assert.equal(rbRes.rolledBack, true);
    assert.equal(cleanBacking.has('swami_note_2026-12-23'), false, 'Missing key before restore must be removed on rollback');
    clearLastPreRestoreSnapshot();
  });

  it('preserves explicitly saved zero Japa, cleared bookmarks, explicit Parayan resets, and separate Parayan modes', () => {
    const store = createMemoryStorage();
    store.setItem(JAPA_COUNT_KEY, '0');
    store.setItem(TOTAL_MALAS_KEY, '0');
    store.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, JSON.stringify('21day'));
    store.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([]));
    store.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(null));

    const backupParsed = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:00:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 54, totalMalas: 11 },
          saramrut: {
            parayanMode: '3day',
            completedAdhyays: [7, 14],
            bookmark: 14,
          },
          notes: { '2026-12-25': 'New note added safely' },
        },
      })
    );
    assert.equal(backupParsed.ok, true);
    if (!backupParsed.ok) return;

    const preview = inspectBackupConflicts(backupParsed.payload, store);
    assert.equal(preview.conflicts.japa, true, 'Explicitly saved 0/0 Japa must register conflict vs 54/11');
    assert.equal(preview.conflicts.saramrut, true, 'Cleared bookmark and Parayan mode mismatch must register conflict');
    assert.equal(preview.conflicts.parayanSessionMismatch, true);
    assert.equal(preview.additions.newSaramrutAdhyaysCount, 0);

    const res = restorePersonalBackup(
      backupParsed.payload,
      { conflictStrategy: 'preserve', expectedPreview: preview, recoveryConfirmed: true },
      store
    );
    assert.equal(res.ok, true);
    assert.equal(store.getItem(JAPA_COUNT_KEY), '0', 'Explicit 0 Japa count must be preserved');
    assert.equal(store.getItem(TOTAL_MALAS_KEY), '0', 'Explicit 0 Malas must be preserved');
    assert.equal(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.parayanMode)!), '21day');
    assert.deepEqual(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.completed)!), [], 'Explicit [] reset / different Parayan session must not merge');
    assert.equal(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.bookmark)!), null, 'Explicitly cleared bookmark must remain null');
    assert.equal(store.getItem('swami_note_2026-12-25'), 'New note added safely');
  });

  it('rejects restoration and requires renewed confirmation if storage conflicts change after preview', () => {
    const store = createMemoryStorage();
    store.setItem('swami_note_2026-12-20', 'Original note');
    store.setItem('swami_app_lang', 'en');
    store.setItem('swami_daily_notif_settings', '{"enabled":true}');
    store.setItem('swami_kumudini_videos_cache_v1', '[{"videoId":"1"}]');

    const parsed = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:00:00.000Z',
        appVersion: '2.6.0',
        data: {
          notes: { '2026-12-23': 'Backup note' },
        },
      })
    );
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const initialPreview = inspectBackupConflicts(parsed.payload, store);
    assert.equal(initialPreview.conflicts.totalConflictsCount, 0);

    store.setItem('swami_note_2026-12-23', 'Edited by user after preview opened');

    const raceRes = restorePersonalBackup(
      parsed.payload,
      { conflictStrategy: 'replace', expectedPreview: initialPreview },
      store
    );
    assert.equal(raceRes.ok, false);
    if (!raceRes.ok) {
      assert.equal(raceRes.errorType, 'conflict_changed');
      assert.equal(raceRes.rolledBack, true);
      assert.equal(raceRes.latestPreview?.conflicts.totalConflictsCount, 1);
      assert.deepEqual(raceRes.latestPreview?.conflicts.noteDates, ['2026-12-23']);
    }
    assert.equal(store.getItem('swami_note_2026-12-23'), 'Edited by user after preview opened');
    assert.equal(store.getItem('swami_app_lang'), 'en');
    assert.equal(store.getItem('swami_daily_notif_settings'), '{"enabled":true}');
    assert.equal(store.getItem('swami_kumudini_videos_cache_v1'), '[{"videoId":"1"}]');

    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).localStorage = store;
    (globalThis as Record<string, unknown>).window = { localStorage: store };
    try {
      const enHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(PersonalBackupCard))
      );
      assert.ok(enHtml.includes('Personal Data Backup'));
      assert.ok(!/[०-९]/.test(enHtml), 'English UI must not contain Devanagari numerals');
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });
});

// ============================================================================
// 18. M02.02-R2 FINAL PRE-RESTORE RECOVERY SAFETY GATE
// ============================================================================
describe('M02.02-R2 Final Pre-Restore Recovery Safety Gate', () => {
  it('blocks modifying existing personal records without explicit recovery confirmation', () => {
    clearLastPreRestoreSnapshot();
    const backing = new Map<string, string>([
      [JAPA_COUNT_KEY, '21'],
      [TOTAL_MALAS_KEY, '4'],
      [SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([1, 2])],
      ['swami_note_2026-12-16', 'Existing Sankalpa'],
    ]);
    let writeCount = 0;
    const store = {
      get length() {
        return backing.size;
      },
      key(i: number) {
        return Array.from(backing.keys())[i] ?? null;
      },
      getItem(k: string) {
        return backing.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        writeCount++;
        backing.set(k, v);
      },
      removeItem(k: string) {
        writeCount++;
        backing.delete(k);
      },
    };

    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:15:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 99, totalMalas: 10 },
          saramrut: { completedAdhyays: [1, 2, 5] },
          notes: { '2026-12-16': 'Replaced Sankalpa' },
        },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const preview = inspectBackupConflicts(incoming.payload, store);
    assert.equal(preview.hasExistingRecords, true);
    assert.equal(preview.recoveryRequiredForPreserve, true);
    assert.equal(preview.recoveryRequiredForReplace, true);

    const blockedPreserve = restorePersonalBackup(
      incoming.payload,
      { conflictStrategy: 'preserve', expectedPreview: preview },
      store
    );
    assert.equal(blockedPreserve.ok, false);
    if (!blockedPreserve.ok) {
      assert.equal(blockedPreserve.errorType, 'recovery_required');
      assert.equal(blockedPreserve.rolledBack, true);
    }

    const blockedReplace = restorePersonalBackup(
      incoming.payload,
      { conflictStrategy: 'replace', expectedPreview: preview, recoveryConfirmed: false },
      store
    );
    assert.equal(blockedReplace.ok, false);
    if (!blockedReplace.ok) {
      assert.equal(blockedReplace.errorType, 'recovery_required');
    }
    assert.equal(writeCount, 0, 'Existing records must never be written without recovery confirmation');
    assert.equal(backing.get(JAPA_COUNT_KEY), '21');
    assert.equal(backing.get('swami_note_2026-12-16'), 'Existing Sankalpa');

    const prep = preparePreRestoreRecoverySnapshot(incoming.payload, store);
    assert.equal(prep.ok, true);
    if (!prep.ok || !prep.snapshot) return;

    const allowed = restorePersonalBackup(
      incoming.payload,
      {
        conflictStrategy: 'replace',
        expectedPreview: preview,
        recoveryConfirmed: true,
        expectedRecoveryFingerprint: prep.fingerprint,
      },
      store
    );
    assert.equal(allowed.ok, true);
    assert.equal(backing.get(JAPA_COUNT_KEY), '99');
    assert.equal(backing.get('swami_note_2026-12-16'), 'Replaced Sankalpa');
  });

  it('prevents restoration with zero writes if pre-restore recovery snapshot generation fails', () => {
    const backing = new Map<string, string>([
      [JAPA_COUNT_KEY, '15'],
      ['swami_note_2026-12-18', 'Y'.repeat(MAX_BACKUP_FILE_BYTES + 4096)],
    ]);
    let writeCount = 0;
    const oversizeStore = {
      get length() {
        return backing.size;
      },
      key(i: number) {
        return Array.from(backing.keys())[i] ?? null;
      },
      getItem(k: string) {
        return backing.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        writeCount++;
        backing.set(k, v);
      },
      removeItem(k: string) {
        writeCount++;
        backing.delete(k);
      },
    };

    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:15:00.000Z',
        appVersion: '2.6.0',
        data: { japa: { currentCount: 5, totalMalas: 1 } },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const prepFail = preparePreRestoreRecoverySnapshot(incoming.payload, oversizeStore);
    assert.equal(prepFail.ok, false);
    if (!prepFail.ok) {
      assert.equal(prepFail.errorType, 'snapshot_failed');
    }

    const restoreFail = restorePersonalBackup(
      incoming.payload,
      { conflictStrategy: 'replace', recoveryConfirmed: true },
      oversizeStore
    );
    assert.equal(restoreFail.ok, false);
    if (!restoreFail.ok) {
      assert.equal(restoreFail.errorType, 'snapshot_failed');
      assert.equal(restoreFail.preRestoreJson, null);
    }
    assert.equal(writeCount, 0, 'Snapshot failure must result in zero storage writes');
    assert.equal(backing.get(JAPA_COUNT_KEY), '15');
  });

  it('invalidates previous recovery confirmation and regenerates snapshot when affected storage changes', () => {
    clearLastPreRestoreSnapshot();
    const store = createMemoryStorage();
    store.setItem(JAPA_COUNT_KEY, '11');
    store.setItem(TOTAL_MALAS_KEY, '1');
    store.setItem('swami_note_2026-12-19', 'Initial note before snapshot');

    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:15:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 50, totalMalas: 5 },
          notes: { '2026-12-23': 'Datta Jayanti backup' },
        },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const preview1 = inspectBackupConflicts(incoming.payload, store);
    const prep1 = preparePreRestoreRecoverySnapshot(incoming.payload, store);
    assert.equal(prep1.ok, true);
    if (!prep1.ok || !prep1.snapshot) return;

    // Affected storage changes (non-incoming note edited + Japa updated) after snapshot creation
    store.setItem(JAPA_COUNT_KEY, '27');
    store.setItem('swami_note_2026-12-19', 'Edited after snapshot was downloaded');

    const staleAttempt = restorePersonalBackup(
      incoming.payload,
      {
        conflictStrategy: 'replace',
        expectedPreview: preview1,
        recoveryConfirmed: true,
        expectedRecoveryFingerprint: prep1.fingerprint,
      },
      store
    );
    assert.equal(staleAttempt.ok, false);
    if (!staleAttempt.ok) {
      assert.ok(
        staleAttempt.errorType === 'conflict_changed' ||
          staleAttempt.errorType === 'recovery_stale'
      );
      assert.ok(
        staleAttempt.preRestoreJson &&
          staleAttempt.preRestoreJson.includes('Edited after snapshot was downloaded')
      );
      assert.ok(staleAttempt.latestPreview);
    }
    assert.equal(store.getItem(JAPA_COUNT_KEY), '27', 'Stale confirmation must never overwrite updated state');

    // Regenerated snapshot reflects latest device state and allows confirmation again
    const prep2 = preparePreRestoreRecoverySnapshot(incoming.payload, store);
    assert.equal(prep2.ok, true);
    if (!prep2.ok || !prep2.snapshot) return;
    assert.notEqual(prep2.fingerprint, prep1.fingerprint);
    assert.ok(prep2.snapshot.json.includes('Edited after snapshot was downloaded'));
  });

  it('permits normal restoration without recovery download for genuinely empty personal storage', () => {
    const store = createMemoryStorage();
    // Non-personal app state only (personal storage is genuinely empty)
    store.setItem('swami_app_lang', 'mr');
    store.setItem('swami_daily_notif_settings', '{"enabled":true}');
    store.setItem('swami_kumudini_videos_cache_v1', '[{"videoId":"1"}]');

    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:15:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 18, totalMalas: 3 },
          notes: { '2026-12-23': 'First Datta Jayanti note' },
        },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const preview = inspectBackupConflicts(incoming.payload, store);
    assert.equal(preview.hasExistingRecords, false);
    assert.equal(preview.recoveryRequiredForPreserve, false);
    assert.equal(preview.recoveryRequiredForReplace, false);

    const prep = preparePreRestoreRecoverySnapshot(incoming.payload, store);
    assert.equal(prep.ok, true);
    if (prep.ok) {
      assert.equal(prep.required, false);
      assert.equal(prep.snapshot, null);
    }

    const res = restorePersonalBackup(
      incoming.payload,
      { conflictStrategy: 'preserve', expectedPreview: preview, recoveryConfirmed: false },
      store
    );
    assert.equal(res.ok, true);
    assert.equal(store.getItem(JAPA_COUNT_KEY), '18');
    assert.equal(store.getItem('swami_note_2026-12-23'), 'First Datta Jayanti note');
  });

  it('retains in-memory recovery snapshot after download initiation and preserves honest bilingual UI copy', () => {
    clearLastPreRestoreSnapshot();
    const store = createMemoryStorage();
    store.setItem(JAPA_COUNT_KEY, '42');
    store.setItem(TOTAL_MALAS_KEY, '7');

    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T08:15:00.000Z',
        appVersion: '2.6.0',
        data: { japa: { currentCount: 0, totalMalas: 1 } },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const prep = preparePreRestoreRecoverySnapshot(incoming.payload, store);
    assert.equal(prep.ok, true);
    const snap = getLastPreRestoreSnapshot();
    assert.ok(snap && snap.json.includes('"currentCount": 42'));
    assert.ok(buildPreRestoreRecoveryFilename(new Date('2026-12-16T00:00:00Z')).startsWith('swami-pre-restore-recovery-'));

    const cardSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PersonalBackupCard.tsx'),
      'utf8'
    );
    // Download initiation must never auto-confirm or clear the module-scope recovery snapshot
    assert.ok(cardSrc.includes('setRecoveryDownloadInitiated(true)'));
    assert.ok(cardSrc.includes('setRecoverySavedConfirmed(false)'));
    assert.equal(
      cardSrc.includes('clearLastPreRestoreSnapshot()'),
      true,
      'clearLastPreRestoreSnapshot must exist only after successful restore completion'
    );
    const clearCalls = cardSrc.match(/clearLastPreRestoreSnapshot\(\)/g) ?? [];
    assert.equal(clearCalls.length, 1, 'clearLastPreRestoreSnapshot must only run on successful restore');
    assert.ok(cardSrc.includes('cannot independently verify browser download completion'));
    assert.ok(cardSrc.includes('Import Backup'));
    assert.ok(cardSrc.includes('recoveryGateBlocked'));
    clearLastPreRestoreSnapshot();
  });
});

// ============================================================================
// 19. MASTER PROMPT 010: TIMEZONE ACCURACY, OFFLINE CACHE FRESHNESS & BACKUP QA
// ============================================================================
describe('Master Prompt 010 Consolidated Technical Reliability', () => {
  it('formats SwamiVideosView UTC midnight publish dates in Asia/Kolkata without shifting back a day', () => {
    const origWindow = (globalThis as Record<string, unknown>).window;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const mem = createMemoryStorage();
    mem.setItem('swami_app_lang', 'en');
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      const enHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(SwamiVideosView))
      );
      assert.ok(
        enHtml.includes('Feb 26, 2026'),
        'UTC midnight seed video date 2026-02-26T00:00:00Z must render as Feb 26, 2026 (IST) in every timezone'
      );

      mem.setItem('swami_app_lang', 'mr');
      const mrHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(SwamiVideosView))
      );
      assert.ok(
        mrHtml.includes('२६ फेब्रुवारी २०२६'),
        'UTC midnight seed video date 2026-02-26T00:00:00Z must render as २६ फेब्रुवारी २०२६ (IST)'
      );
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });

  it('refreshes stale caches when online, preserves existing cached entries offline/on failed refresh, and never auto-reloads or deletes vault/unrelated caches', async () => {
    const origCaches = (globalThis as Record<string, unknown>).caches;
    const origFetch = globalThis.fetch;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

    const sevaStore = new Map<string, Response>();
    const calStore = new Map<string, Response>();
    const unrelatedThumbsStore = new Map<string, Response>([
      ['https://i.ytimg.com/vi/abc/hqdefault.jpg', new Response('thumb-ok', { status: 200 })],
    ]);

    const makeCacheHandle = (map: Map<string, Response>) => ({
      async match(req: string | Request) {
        const key = typeof req === 'string' ? req : req.url;
        return map.get(key)?.clone();
      },
      async put(req: string | Request, res: Response) {
        const key = typeof req === 'string' ? req : req.url;
        map.set(key, res.clone());
      },
    });

    const coreUrls = [
      '/',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/apple-touch-icon.png',
      '/assets/aistudio/img_2912_1024_edcd846d.jpg',
      '/audio/swami_samarth_chant.mp3',
    ];

    try {
      const mem = createMemoryStorage();
      mem.setItem('swami_note_2026-12-23', 'Preserved note across cache refresh');
      (globalThis as Record<string, unknown>).localStorage = mem;

      (globalThis as Record<string, unknown>).caches = {
        async open(name: string) {
          if (name === CALENDAR_PRECACHE_CACHE_NAME) return makeCacheHandle(calStore);
          return makeCacheHandle(sevaStore);
        },
        async match(req: string | Request) {
          const key = typeof req === 'string' ? req : req.url;
          return (sevaStore.get(key) || calStore.get(key) || unrelatedThumbsStore.get(key))?.clone();
        },
      };

      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        writable: true,
        value: {
          onLine: true,
          serviceWorker: {
            async getRegistration() {
              return { active: {} };
            },
          },
          storage: {
            async persisted() {
              return true;
            },
          },
        },
      });

      // 1. Seed stale responses in cache -> prepareOfflineSevaApp must replace with fresh network copy when online
      for (const u of coreUrls) {
        sevaStore.set(u, new Response(`stale-${u}`, { status: 200 }));
      }
      const reloadSeen: string[] = [];
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (init?.cache === 'reload') reloadSeen.push(url);
        if (url.includes('ytimg.com') || url.includes('/api/youtube')) {
          throw new Error('Skip optional channel');
        }
        return new Response(`fresh-v2-${url}`, { status: 200 });
      }) as typeof fetch;

      const freshReport = await prepareOfflineSevaApp();
      assert.equal(freshReport.status, 'ready');
      assert.equal(reloadSeen.length, coreUrls.length, 'Every core URL must attempt network refresh with cache: reload');
      assert.equal(await sevaStore.get('/')?.clone().text(), 'fresh-v2-/');
      assert.equal(await unrelatedThumbsStore.get('https://i.ytimg.com/vi/abc/hqdefault.jpg')?.clone().text(), 'thumb-ok');

      // 2. Offline / failed network refresh must preserve previously cached assets and never write 503 into Cache Storage
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        writable: true,
        value: {
          onLine: false,
          serviceWorker: {
            async getRegistration() {
              return { active: {} };
            },
          },
        },
      });
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url === '/') {
          return new Response('server-error', { status: 503 });
        }
        throw new Error('Offline');
      }) as typeof fetch;

      const offlineFallbackReport = await prepareOfflineSevaApp();
      assert.equal(offlineFallbackReport.status, 'ready', 'Existing cached assets must preserve offline readiness on failed refresh');
      assert.equal(await sevaStore.get('/')?.clone().text(), 'fresh-v2-/', 'Failed 503 response must NEVER overwrite valid offline cache');

      // 3. Calendar snapshot refresh + offline failed-refresh preservation
      for (const u of CORE_CALENDAR_PRECACHE_URLS) {
        calStore.set(u, new Response(`cal-v1-${u}`, { status: 200 }));
      }
      const calOfflineReport = await precacheCoreCalendarData();
      assert.equal(calOfflineReport.status, 'ready');
      assert.equal(calOfflineReport.refreshedAssetsCount, CORE_CALENDAR_PRECACHE_URLS.length);
      assert.equal(await calStore.get('/')?.clone().text(), 'cal-v1-/');
      assert.equal(mem.getItem('swami_note_2026-12-23'), 'Preserved note across cache refresh');

      // 4. Online refresh updates calendar snapshot timestamp & assets cleanly; MessageChannel timeout resolves false (never false-positive)
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        writable: true,
        value: {
          onLine: true,
          serviceWorker: {
            async getRegistration() {
              return { active: { postMessage() {} } }; // never replies -> tests honest swNotified=false or MessageChannel handling
            },
          },
        },
      });
      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        return new Response(`cal-v2-${url}`, { status: 200 });
      }) as typeof fetch;

      const calOnlineReport = await precacheCoreCalendarData();
      assert.equal(calOnlineReport.status, 'ready');
      assert.equal(calOnlineReport.swNotified, false, 'Timed-out SW postMessage must report swNotified=false');
      assert.equal(await calStore.get('/')?.clone().text(), 'cal-v2-/');
      const snapJson = JSON.parse(await calStore.get(CALENDAR_PRECACHE_SNAPSHOT_URL)!.clone().text());
      assert.equal(snapJson.version, '2026-core-v1');
      assert.ok(!Number.isNaN(Date.parse(snapJson.cachedAt)));

      // 5. Verify no automatic page reloads that interrupt Japa, reading, playback, or notes
      const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf8');
      const vaultSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/OfflineVaultModal.tsx'), 'utf8');
      const swSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/sw-custom.js'), 'utf8');
      assert.ok(!mainSrc.includes('location.reload'));
      assert.ok(!vaultSrc.includes('location.reload'));
      assert.ok(!swSrc.includes('location.reload'));
    } finally {
      (globalThis as Record<string, unknown>).caches = origCaches;
      globalThis.fetch = origFetch;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      if (origNavigator) {
        Object.defineProperty(globalThis, 'navigator', origNavigator);
      }
    }
  });

  it('verifies personal backup Marathi Unicode round-trip, zero/reset values, recovery fingerprint gate, unrelated state isolation, and stale-component guard', () => {
    clearLastPreRestoreSnapshot();
    const store = createMemoryStorage();

    // Seed synthetic Marathi Unicode & non-backup unrelated keys
    store.setItem(JAPA_COUNT_KEY, '0');
    store.setItem(TOTAL_MALAS_KEY, '0');
    store.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, JSON.stringify('7day'));
    store.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([]));
    store.setItem(SARAMRUT_STORAGE_KEYS.bookmark, JSON.stringify(null));
    store.setItem('swami_stotra_reader_prefs_v1', JSON.stringify({ fontSize: 'md', theme: 'parchment' }));
    store.setItem('swami_note_2026-12-23', 'श्री दत्त जयंती पारायण संकल्प 🙏 • जयसिंगपूर');
    store.setItem('swami_daily_notif_settings', JSON.stringify({ enabled: true, time: '06:00' }));
    store.setItem('swami_offline_seva_prepared_at', '2026-12-16T00:00:00Z');
    store.setItem('swami_app_lang', 'mr');

    // 1. Marathi Unicode round-trip export & validation
    const exp = exportPersonalBackup(store);
    assert.equal(exp.ok, true);
    if (!exp.ok) return;
    const parsedExp = parseAndValidateBackupJson(exp.json);
    assert.equal(parsedExp.ok, true);
    if (!parsedExp.ok) return;
    assert.equal(parsedExp.payload.data.notes?.['2026-12-23'], 'श्री दत्त जयंती पारायण संकल्प 🙏 • जयसिंगपूर');
    assert.equal(parsedExp.payload.data.japa?.currentCount, 0);
    assert.deepEqual(parsedExp.payload.data.saramrut?.completedAdhyays, []);

    // 2. Spoofed recovery fingerprint must be rejected cleanly with zero writes
    const incoming = parseAndValidateBackupJson(
      JSON.stringify({
        format: BACKUP_FORMAT_ID,
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-12-16T09:00:00.000Z',
        appVersion: '2.6.0',
        data: {
          japa: { currentCount: 21, totalMalas: 5 },
          notes: { '2026-12-24': 'सांगता प्रसाद सेवा' },
        },
      })
    );
    assert.equal(incoming.ok, true);
    if (!incoming.ok) return;

    const spoofedRes = restorePersonalBackup(
      incoming.payload,
      {
        conflictStrategy: 'replace',
        recoveryConfirmed: true,
        expectedRecoveryFingerprint: 'forged-fingerprint',
      },
      store
    );
    assert.equal(spoofedRes.ok, false);
    if (!spoofedRes.ok) assert.equal(spoofedRes.errorType, 'recovery_stale');
    assert.equal(store.getItem(JAPA_COUNT_KEY), '0', 'Forged fingerprint must leave explicit zero Japa untouched');

    // 3. Valid recovery snapshot + preserve keeps explicit zero/[]/null while adding new Marathi note, leaving unrelated keys intact
    const prep = preparePreRestoreRecoverySnapshot(incoming.payload, store);
    assert.equal(prep.ok, true);
    if (!prep.ok) return;

    const preserveRes = restorePersonalBackup(
      incoming.payload,
      {
        conflictStrategy: 'preserve',
        recoveryConfirmed: true,
        expectedRecoveryFingerprint: prep.fingerprint,
      },
      store
    );
    assert.equal(preserveRes.ok, true);
    assert.equal(store.getItem(JAPA_COUNT_KEY), '0');
    assert.deepEqual(JSON.parse(store.getItem(SARAMRUT_STORAGE_KEYS.completed)!), []);
    assert.equal(store.getItem('swami_note_2026-12-24'), 'सांगता प्रसाद सेवा');
    assert.equal(store.getItem('swami_daily_notif_settings'), JSON.stringify({ enabled: true, time: '06:00' }));
    assert.equal(store.getItem('swami_offline_seva_prepared_at'), '2026-12-16T00:00:00Z');
    assert.equal(store.getItem('swami_app_lang'), 'mr');

    // 4. Verify mounted-component stale state overwrite guards in App, SaramrutView, and DayDetailsModal
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const saramrutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SaramrutView.tsx'), 'utf8');
    const dayModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DayDetailsModal.tsx'), 'utf8');
    assert.ok(appSrc.includes('key={`cal-${storageRevision}`}'));
    assert.ok(appSrc.includes('key={`saramrut-${storageRevision}`}'));
    assert.ok(appSrc.includes('key={`seva-${storageRevision}`}'));
    assert.ok(saramrutSrc.includes('window.clearTimeout(saveTimeout)') && saramrutSrc.includes('prevLastReadRef'));
    assert.ok(dayModalSrc.includes('PERSONAL_DATA_RESTORED_EVENT') && dayModalSrc.includes('setIsSaved(false)'));
    clearLastPreRestoreSnapshot();
  });
});
