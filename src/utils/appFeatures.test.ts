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
  parseTimeHHMM,
  getCustomTimerState,
  claimExpiredCustomTimer,
  saveCustomTimerState,
} from './notificationService';
import {
  getDayNoteKey,
  hasSavedDayNote,
  readDayNote,
  saveDayNote,
  getDayNoteErrorMessage,
} from './dayNotesStorage';
import { streamBoundedImageDownload } from '../../server';
import { createBackNavigationController } from './navigationStack';
import {
  STOTRA_INDEX,
  STOTRA_CATEGORIES,
  filterStotras,
} from '../data/stotraIndex';
import { STOTRA_CORPUS, getStotraContent } from '../data/stotraCorpus';
import { DARBAR_AARTI_DOCUMENTS } from '../data/darbarAartiData';
import { DARBAR_CHARAN_SEVA_DOCUMENT } from '../data/darbarCharanSevaData';
import {
  MANTRA_VIBHAG_ITEMS,
  TOTAL_MANTRA_VIBHAG_HEADINGS,
} from '../data/darbarMantraVibhagData';
import {
  KENDRA_SOCIAL_SERVICES,
  OFFICIAL_DARBAR_INSTAGRAM_HANDLE,
  OFFICIAL_DARBAR_INSTAGRAM_URL,
} from '../data/kendraSocialServicesData';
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
  OFFLINE_SEVA_CORE_URLS,
  cleanupObsoleteOfflineCacheEntries,
  OfflineVaultError,
  classifyOfflineVaultError,
  formatOfflineVaultError,
  getVaultStorageSummary,
  saveOfflineMedia,
  deleteOfflineMedia,
} from './offlineMediaStore';
import {
  JAPA_COUNT_KEY,
  JAPA_FEEDBACK_PREFS_KEY,
  JAPA_STATE_JOURNAL_KEY,
  TOTAL_MALAS_KEY,
  computeJapaIncrement,
  computeJapaUndo,
  loadJapaFeedbackPrefs,
  loadJapaProgress,
  persistJapaTransitionAtomic,
  saveJapaCount,
  saveJapaFeedbackPrefs,
  saveJapaProgress,
  saveTotalMalas,
} from './japaStorage';
import { RudrakshaJapaMala } from '../components/RudrakshaJapaMala';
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
import { DonationView } from '../components/kendra/DonationView';
import { KrupasindhuAbhyasikaView } from '../components/kendra/KrupasindhuAbhyasikaView';
import { MonthlySevaReminderModal } from '../components/MonthlySevaReminderModal';
import {
  SEVA_CONTRIBUTION_AMOUNT_INR,
  getMonthlySevaReminder,
  isLeapYear,
} from './monthlySevaReminder';
import { TempleGalleryView } from '../components/TempleGalleryView';
import {
  ABHYASIKA_INFO,
  DARBAR_ACK_CONSTANTS,
  DARBAR_OFFICIAL_UPI_ID,
  DARBAR_OFFICIAL_UPI_PAYLOAD,
  DARBAR_QR_PLAIN_ASSET_PATH,
  DONATION_OFFICIAL_CONFIG,
  canRunDonationWorkflow,
  isOfficialDonationEnabled,
} from '../data/kendraData';
import {
  amountToEnglishWords,
  amountToMarathiWords,
  formatIndianCurrency,
  formatIstTimestamp,
  generateLocalAcknowledgementId,
} from './currencyWords';
import {
  classifyDonationBeneficiary,
  describeOcrRejectionReason,
  detectTransactionFailureStatus,
  evaluateMarathiSafetyPass,
  isWrongBeneficiaryDetected,
  parseDonationOcrText,
  reconcileDonationOcrPasses,
  sanitizeUntrustedText,
  validateDonationImageMeta,
  validateDonorSubmission,
} from './donationOcrParser';
import {
  classifyScreenshotThemeFromLumaSamples,
  hasRupeeDoubleBarSignature,
  runOnDeviceDonationOcr,
} from './donationOcrEngine';
import {
  DONATION_ACK_DAILY_SEQ_STORAGE_KEY,
  DONATION_ACK_IDB_NAME,
  DONATION_ACK_RESERVATIONS_KEY,
  DonationAckAllocationError,
  commitDonationAckAtomic,
  commitDonationAckNumber,
  commitDonationAckReservation,
  formatDonationAckNumber,
  formatPaymentDateToDDMMYY,
  migrateLegacyAckStorageAtomic,
  parseDonationAckSequence,
  peekNextDonationAckNumber,
  releaseDonationAckAtomic,
  releaseDonationAckReservation,
  reserveDonationAckAtomic,
  reserveDonationAckNumber,
  resetInMemoryAckCounterForTests,
  withDonationAckLock,
} from './donationAckNumber';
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
  RELEASE_SEEN_STORAGE_KEY,
  getActiveReleaseKey,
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
// 1. MULTI-YEAR CALENDAR & PANCHANG EXHAUSTIVE MATRIX (2026-2028)
// ============================================================================
describe('Multi-Year Calendar & Panchang Exhaustive Matrix (2026-2028)', () => {
  it('validates every single day across all 3 supported years (36 months, 1,096 days)', () => {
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
            year !== 2026 && year !== 2027,
            `isEstimated flag mismatch on ${day.date}`
          );
          yearTotal++;
          totalDays++;
        }
      }

      assert.equal(yearTotal, expectedYearTotal, `Year ${year} should have ${expectedYearTotal} days`);
    }

    assert.equal(totalDays, 1096, '2026..2028 inclusive should contain exactly 1,096 days (1 leap year: 2028)');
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

    const curated2027Hits = searchYear('Ekadashi', 2027);
    assert.ok(curated2027Hits.length > 0 && curated2027Hits.every(d => d.isEstimated === false));
    const estHits = searchYear('Ekadashi', 2028);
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

    const curated2027Day = getDayByDate('2027-04-03');
    assert.ok(curated2027Day);
    assert.equal(curated2027Day.isEstimated, false);

    const estimatedDay = getDayByDate('2028-04-03');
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
    const estimatedDay = getDayByDate('2028-04-03')!;
    const curated2027Day = getDayByDate('2027-08-02')!;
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

      const dayModal2028 = renderWithLang(
        lang,
        React.createElement(DayDetailsModal, { day: estimatedDay, onClose: noop })
      );
      assert.ok(
        lang === 'mr'
          ? dayModal2028.includes('अंदाजित पंचांग')
          : dayModal2028.includes('Estimated Panchang'),
        `DayDetailsModal (${lang}) must show estimated notice for 2028`
      );

      const dayModal2027 = renderWithLang(
        lang,
        React.createElement(DayDetailsModal, { day: curated2027Day, onClose: noop })
      );
      assert.ok(
        lang === 'mr'
          ? dayModal2027.includes('अभिजित मुहूर्त') && dayModal2027.includes('खंडग्रास सूर्यग्रहण')
          : dayModal2027.includes('Abhijit Muhurat') && dayModal2027.includes('Partial Solar Eclipse'),
        `DayDetailsModal (${lang}) must show curated 2027 Abhijit Muhurat & eclipse note for Aug 2, 2027`
      );

      const calHtml2027 = renderWithLang(
        lang,
        React.createElement(CalendarView, {
          currentYear: 2027,
          currentMonth: 9,
          onChangeYear: noop,
          onChangeMonth: noop,
          onSelectDay: noop,
          selectedDateStr: '2027-09-15',
        })
      );
      assert.ok(
        lang === 'mr'
          ? calHtml2027.includes('शुभ मुहूर्त') && calHtml2027.includes('मूळ दिनदर्शिकेत उपलब्ध नाही') && !calHtml2027.includes('2025') && !calHtml2027.includes('2029') && !calHtml2027.includes('2030')
          : calHtml2027.includes('Shubh Muhurats') && calHtml2027.includes('Unavailable in source') && !calHtml2027.includes('2025') && !calHtml2027.includes('2029') && !calHtml2027.includes('2030'),
        `CalendarView (${lang}) must show 2027 6-category Muhurat card, honest unavailable Sep Bhumi Pujan status, and only 2026–2028 years`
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
      assert.ok(!searchModal2027.includes('Estimated') && !searchModal2027.includes('अंदाजित'), 'SearchModal must NOT show estimated banner for curated 2027');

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
    assert.ok(appSrc.includes('isWhatsNewOpen'), 'App.tsx must gate monthly Seva reminder behind WhatsNewModal');
  });

  it('uses deterministic releaseId identity, upgrades legacy users once, renders accurate MR/EN notes, and enforces release gate policy', () => {
    // Active key uses version:releaseId (stable across rebuilds of the same release)
    assert.ok(LATEST_RELEASE.releaseId.trim().length > 0, 'LATEST_RELEASE.releaseId must be non-empty');
    assert.equal(getActiveReleaseKey(), `${LATEST_RELEASE.version}:${LATEST_RELEASE.releaseId}`);

    // 1. First-time user receives current release popup
    const freshUser = createMemoryStorage();
    assert.equal(hasUnreadRelease(freshUser), true);
    markReleaseAsSeen(freshUser);
    assert.equal(hasUnreadRelease(freshUser), false);

    // 2. Existing user who dismissed an older release key receives the new popup once
    for (const oldKey of ['2.5.0:build-1', '2.6.0:local', '2.6.0:dev', '2.6.0:build-1700000000', '2.6.0:2026-12-25-mp062-update', '2.7.0:2026-12-30-v2-7-0-release']) {
      const upgradingUser = createMemoryStorage();
      upgradingUser.setItem(RELEASE_SEEN_STORAGE_KEY, oldKey);
      assert.equal(hasUnreadRelease(upgradingUser), true, `Old key ${oldKey} must trigger new release popup`);
      markReleaseAsSeen(upgradingUser);
      assert.equal(hasUnreadRelease(upgradingUser), false, 'Dismissal must suppress repeat display for same release');
    }

    // 3. Future release identity triggers popup again
    assert.equal(hasUnreadRelease(freshUser, '2027-01-future-release'), true);

    // 4. Every release item is compact, grouped (<= 8), has meaningful MR/EN heading & description, and unique IDs
    assert.ok(LATEST_RELEASE.items.length >= 3 && LATEST_RELEASE.items.length <= 8, 'Release notes should stay compact and grouped');
    const seenIds = new Set<string>();
    for (const item of LATEST_RELEASE.items) {
      assert.ok(!seenIds.has(item.id), `Duplicate release item id: ${item.id}`);
      seenIds.add(item.id);
      assert.ok(item.titleMr.trim().length > 0 && item.titleEn.trim().length > 0);
      assert.ok(item.mr.trim().length > 0 && item.en.trim().length > 0);
    }

    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as { version: string };
    assert.equal(LATEST_RELEASE.version, pkg.version, 'Displayed release version must match package.json');

    const renderModalWithLang = (lang: 'mr' | 'en'): string => {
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
            React.createElement(WhatsNewModal, { isOpen: true, onAcknowledge: () => {} })
          )
        );
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
        (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      }
    };

    const mrHtml = renderModalWithLang('mr');
    const enHtml = renderModalWithLang('en');
    assert.ok(mrHtml.includes('UPI अ‍ॅप्समधील स्क्रीनशॉट वाचन सुधारणा') && mrHtml.includes('Paytm प्राप्तकर्ता व UPI आयडी दुरुस्ती'));
    assert.ok(mrHtml.includes('गॅलरी गोपनीयता व कॅशे व्यवस्थापन') && mrHtml.includes('सर्व्हर सुरक्षा व पॅकेज संरक्षण'));
    assert.ok(mrHtml.includes('तात्पुरती देणगी पावती व सुरक्षा जतन'));
    assert.ok(mrHtml.includes('जुने उघडलेले टॅब बंद करून पुन्हा उघडा'));
    assert.ok(enHtml.includes('Improved UPI Screenshot Recognition') && enHtml.includes('Paytm Beneficiary &amp; Wrapped UPI Fix'));
    assert.ok(enHtml.includes('Gallery Privacy &amp; Cache Management') && enHtml.includes('Server Security &amp; Package Protection'));
    assert.ok(enHtml.includes('Provisional Donation Safeguards'));
    assert.ok(enHtml.includes('close and reopen open tabs'));
    // Deferred detailed Panchang and cancelled direct UPI must not be announced in v2.7.1
    assert.ok(!/date\s*panchang|drik\s*panchang|ghabaad|bhadra|rashi\s*pravesha|astronomy\s*engine|direct\s*upi|mp090/i.test(enHtml));
    assert.ok(!/तपशीलवार पंचांग|घाबाद|भद्रा|राशी प्रवेश/.test(mrHtml));
    assert.ok(!enHtml.includes('14 sacred Stotras'), 'Stale v2.6.0 Stotra count must not reappear');
    // Zero repetitive generic labels inside feature blocks
    assert.ok(!enHtml.includes('>Upgraded<') && !enHtml.includes('>Solved<') && !enHtml.includes('>Updated<'));
    assert.ok(!mrHtml.includes('>नवीन सुविधा<') && !mrHtml.includes('>अडचण निराकरण<'));
    assert.ok(mrHtml.includes(`v${pkg.version}`) && enHtml.includes(`v${pkg.version}`));

    // 5. Server serves index.html/sw.js/registerSW.js with no-cache so PWA updates cannot serve stale notes
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    assert.ok(serverSrc.includes("filePath.endsWith('index.html')") && serverSrc.includes("filePath.endsWith('sw.js')"));
    assert.ok(serverSrc.includes("filePath.endsWith('registerSW.js')"));

    // 6. Permanent release policy recorded in AGENTS.md
    const agentsSrc = fs.readFileSync(path.resolve(process.cwd(), 'AGENTS.md'), 'utf8');
    assert.ok(agentsSrc.includes("Permanent Mandatory What's New & Release Notes Gate"));
    assert.ok(agentsSrc.includes('titleMr') && agentsSrc.includes('elderly devotees'));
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

describe('Stotra Sangrah (25 Devotional Stotras & Hymns in Seva)', () => {
  it('includes all 25 Stotras and Hymns with complete matching Devanagari corpus entries', () => {
    assert.equal(STOTRA_INDEX.length, 25, 'Expected exactly 25 Stotras in STOTRA_INDEX');
    assert.equal(Object.keys(STOTRA_CORPUS).length, 25, 'Expected 25 Stotra content entries');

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
    assert.equal(filterStotras(STOTRA_INDEX, 'all', '').length, 25);
    assert.equal(filterStotras(STOTRA_INDEX, 'swami_datta', '').length, 6);
    assert.equal(filterStotras(STOTRA_INDEX, 'hanuman_ram', '').length, 3);
    assert.equal(filterStotras(STOTRA_INDEX, 'shiv', '').length, 3);
    assert.equal(filterStotras(STOTRA_INDEX, 'vishnu_venkatesh', '').length, 5);
    assert.equal(filterStotras(STOTRA_INDEX, 'ganesh_devi', '').length, 8);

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
    const stavanResults = filterStotras(STOTRA_INDEX, 'all', 'stavan');
    assert.ok(stavanResults.length >= 1, 'Searching stavan must return matching stotras');
    assert.equal(stavanResults[0].id, 'swami-samarth-stavan', 'Primary stavan match must rank first');
    assert.ok(
      stavanResults.every((s) =>
        `${s.titleMr} ${s.titleEn} ${s.subtitleMr} ${s.subtitleEn} ${s.openingPreview}`.includes('स्तवन') ||
        `${s.titleEn} ${s.subtitleEn}`.toLowerCase().includes('stavan')
      ),
      'Every stavan match must genuinely mention stavan/स्तवन'
    );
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

      const darbarHtml = renderLang(lang, React.createElement(MuhuratAndSevaMargView, { initialTab: 'gurupith' }));
      assert.ok(
        darbarHtml.includes(lang === 'mr' ? 'LP हायस्कूल शेजारी' : 'Near LP High School'),
        `MuhuratAndSevaMargView (${lang}) must display updated LP High School address`
      );
      assert.ok(
        darbarHtml.includes(lang === 'mr' ? 'श्री गोवर्धन दाभाडे (अण्णा)' : 'Shri Govardhan Dabhade (Anna)'),
        `MuhuratAndSevaMargView (${lang}) must display Shri Govardhan Dabhade (Anna) contact`
      );
      assert.ok(
        darbarHtml.includes(OFFICIAL_DARBAR_INSTAGRAM_URL),
        `MuhuratAndSevaMargView (${lang}) must include official Darbar Instagram link`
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
    assert.equal(GURUPITH_INFO.aartiTimings[0].timeEn, '5:00 AM–5:30 AM');
    assert.equal(GURUPITH_INFO.aartiTimings[1].timeEn, '8:00 AM');
    assert.equal(GURUPITH_INFO.aartiTimings[2].timeEn, '10:30 AM');
    assert.equal(GURUPITH_INFO.aartiTimings[3].timeEn, '2:00 PM–3:00 PM');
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

    // Mock Cache Storage & fetch to test precacheCoreCalendarData() end-to-end (MP074-E: no 1.33 MiB duplicate snapshot)
    const stores = new Map<string, Map<string, Response>>();
    const getStore = (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return stores.get(name)!;
    };
    const makeFakeCache = (name: string) => {
      const m = getStore(name);
      return {
        async put(req: string, res: Response) {
          m.set(req, res);
        },
        async match(req: string) {
          return m.get(req);
        },
        async delete(req: string) {
          return m.delete(req);
        },
        async keys() {
          return Array.from(m.keys()).map(u => ({ url: `https://example.local${u}` }));
        },
      };
    };
    // Seed an obsolete snapshot to verify automatic cleanup
    getStore(CALENDAR_PRECACHE_CACHE_NAME).set(
      CALENDAR_PRECACHE_SNAPSHOT_URL,
      new Response(JSON.stringify({ legacy: true }), { status: 200 })
    );
    const fakeCache = makeFakeCache(CALENDAR_PRECACHE_CACHE_NAME);
    const origCaches = (globalThis as Record<string, unknown>).caches;
    const origFetch = globalThis.fetch;

    Object.defineProperty(globalThis, 'caches', {
      configurable: true,
      value: {
        async keys() {
          return Array.from(stores.keys());
        },
        async open(name: string) {
          return makeFakeCache(name);
        },
        async delete(name: string) {
          return stores.delete(name);
        },
        async match(req: string) {
          for (const m of stores.values()) {
            const hit = m.get(req);
            if (hit) return hit;
          }
          return undefined;
        },
      },
    });
    globalThis.fetch = (async () => new Response('ok', { status: 200 })) as typeof fetch;

    try {
      const progressSteps: Array<{ pct: number; step: string }> = [];
      const report = await precacheCoreCalendarData((pct, step) => {
        progressSteps.push({ pct, step });
      });

      assert.equal(report.status, 'ready', 'precacheCoreCalendarData should report ready when all bundled data and assets verify');
      assert.equal(report.cacheStorageAvailable, true);
      assert.equal(report.calendarDaysCached, 1096, 'Must verify all 1,096 days across 2026–2028');
      assert.equal(report.dattaSaptahDaysCached, 9, 'Must verify all 9 Datta Jayanti Saptah days');
      assert.equal(report.refreshedAssetsCount, CORE_CALENDAR_PRECACHE_URLS.length);
      assert.equal(report.missingUrls.length, 0);
      assert.ok(report.precachedAt, 'precachedAt timestamp must be recorded');
      assert.ok(progressSteps.some(s => s.step === 'done' && s.pct === 100));

      const snapshotRes = await fakeCache.match(CALENDAR_PRECACHE_SNAPSHOT_URL);
      assert.equal(snapshotRes, undefined, 'Obsolete 1.33 MiB calendar JSON snapshot must NOT be written and legacy copy must be purged');
    } finally {
      if (origCaches === undefined) {
        delete (globalThis as Record<string, unknown>).caches;
      } else {
        Object.defineProperty(globalThis, 'caches', { configurable: true, value: origCaches });
      }
      globalThis.fetch = origFetch;
    }

    // Verify public/sw-custom.js handles PRECACHE_CORE_CALENDAR cleanly & prunes legacy snapshot/duplicates
    const swCode = readProjectFile('public/sw-custom.js');
    const listeners: Record<string, (ev: unknown) => void> = {};
    const swCachesMap = new Map<string, Map<string, Response>>();
    const getSwMap = (name: string) => {
      if (!swCachesMap.has(name)) swCachesMap.set(name, new Map());
      return swCachesMap.get(name)!;
    };
    const makeSwCache = (name: string) => {
      const m = getSwMap(name);
      return {
        async put(u: string, r: Response) {
          m.set(u, r);
        },
        async match(u: string) {
          return m.get(u);
        },
        async delete(u: string) {
          return m.delete(u);
        },
        async keys() {
          return Array.from(m.keys()).map(u => ({ url: u }));
        },
      };
    };
    getSwMap(CALENDAR_PRECACHE_CACHE_NAME).set(
      CALENDAR_PRECACHE_SNAPSHOT_URL,
      new Response('legacy-snap', { status: 200 })
    );
    const sandbox = {
      self: {
        addEventListener(type: string, fn: (ev: unknown) => void) {
          listeners[type] = fn;
        },
        registration: {},
        clients: { matchAll: async () => [] },
      },
      caches: {
        async keys() {
          return Array.from(swCachesMap.keys());
        },
        async open(name: string) {
          return makeSwCache(name);
        },
        async delete(name: string) {
          return swCachesMap.delete(name);
        },
        async match(u: string) {
          for (const m of swCachesMap.values()) {
            const hit = m.get(u);
            if (hit) return hit;
          }
          return undefined;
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
    assert.equal(
      getSwMap(CALENDAR_PRECACHE_CACHE_NAME).has(CALENDAR_PRECACHE_SNAPSHOT_URL),
      false,
      'SW must prune obsolete calendar JSON snapshot'
    );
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
    assert.ok(appSrc.includes('nav-transition-fade'), 'App.tsx must apply subtle fade tab transitions');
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

  it('wires useDialogA11y safely into Abhyasika poster lightbox and Temple Gallery Lightbox without regressions', () => {
    const abhyasikaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/KrupasindhuAbhyasikaView.tsx'), 'utf8');
    assert.ok(abhyasikaSrc.includes('useDialogA11y'), 'KrupasindhuAbhyasikaView must use useDialogA11y');
    assert.ok(abhyasikaSrc.includes('ref={dialogRef}') && abhyasikaSrc.includes('ref={closeBtnRef}'));
    assert.ok(abhyasikaSrc.includes('aria-modal="true"') && abhyasikaSrc.includes('tabIndex={-1}'));

    const muhuratSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    const muhuratCode = muhuratSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!muhuratCode.includes('Direct Murti Darshan') && !muhuratCode.includes('प्रत्यक्ष मूर्ती दर्शन'), 'Direct Murti Darshan must be removed from Kendra only');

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

  it('derives annual Ekadashi count dynamically from selected year across supported years 2026–2028 without false 2027 estimate banner', () => {
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };

    try {
      for (const year of SUPPORTED_YEARS) {
        const expectedCount = getAnnualEkadashiCount(year);
        const maxExpected = year === 2027 ? 28 : 26;
        assert.ok(expectedCount >= 24 && expectedCount <= maxExpected, `Unexpected Ekadashi count ${expectedCount} for ${year}`);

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
          assert.ok(!html.includes('2025') && !html.includes('2029') && !html.includes('2030'), `FestivalsView must only list 2026–2028`);
          if (year === 2027) {
            assert.ok(!html.includes('astronomical estimates') && !html.includes('अंदाजित खगोलीय'), `FestivalsView (${lang}) must NOT show estimated banner for curated 2027`);
          }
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
      assert.equal(calOnlineReport.calendarDaysCached, 1096);
      assert.equal(await calStore.get('/')?.clone().text(), 'cal-v2-/');
      assert.equal(
        calStore.has(CALENDAR_PRECACHE_SNAPSHOT_URL),
        false,
        'MP074-E: obsolete duplicate calendar JSON snapshot must not be recreated on refresh'
      );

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
    assert.ok(appSrc.includes('key={`granth-${storageRevision}`}'));
    assert.ok(appSrc.includes('key={`seva-${storageRevision}-${sevaLaunchTarget?.key ?? 0}`}'));
    assert.ok(saramrutSrc.includes('window.clearTimeout(saveTimeout)') && saramrutSrc.includes('prevLastReadRef'));
    assert.ok(dayModalSrc.includes('PERSONAL_DATA_RESTORED_EVENT') && dayModalSrc.includes('setIsSaved(false)'));
    clearLastPreRestoreSnapshot();
  });
});

describe('M04.01 Kendra Redesign, Donation V1 & Krupasindhu Abhyasika', () => {
  it('parses valid synthetic UPI OCR text, excludes balances/rewards, and never maps beneficiary to donor', () => {
    const sample = [
      'Payment Successful',
      'Paid to Shri Swami Samarth Seva Darbar Trust',
      '₹ 1,101.00',
      'Available Balance: ₹45,200.50',
      'Cashback Earned: ₹25',
      'Daily Limit: ₹1,00,000',
      '19 Dec 2026, 10:42 AM',
      'UPI transaction ID: 635312349876',
    ].join('\n');

    const res = parseDonationOcrText(sample);
    assert.equal(res.status, 'ready');
    if (res.status === 'ready') {
      assert.equal(res.data.amount, 1101);
      assert.equal(res.data.upiRef, '635312349876');
      assert.equal(res.data.paymentDateTime, '19 Dec 2026, 10:42 AM');
      assert.ok(res.data.beneficiaryName?.includes('Darbar Trust'));
    }

    // Marathi Devanagari digits OCR text (date & time missing MUST now stay unreadable_essential!)
    const mrSample = [
      'यशस्वी व्यवहार',
      'रक्कम ₹५०१',
      'शिल्लक ₹१२,३००',
      'व्यवहार क्रमांक: ९८७६५४३२१०१२',
    ].join('\n');
    const mrRes = parseDonationOcrText(mrSample);
    assert.equal(mrRes.status, 'unreadable_essential');
    if (mrRes.status === 'unreadable_essential') {
      assert.equal(mrRes.partial.amount, 501);
      assert.equal(mrRes.partial.upiRef, '987654321012');
      assert.ok(mrRes.missingFields.includes('paymentDate'));
      assert.ok(mrRes.missingFields.includes('paymentTime'));
    }
  });

  it('rejects ambiguous amounts, failed/pending transactions, missing essentials, and unsafe images', () => {
    const ambiguous = parseDonationOcrText([
      'Transfer complete',
      '₹500',
      '₹1,500',
      'UPI Ref No: 411122223333',
    ].join('\n'));
    assert.equal(ambiguous.status, 'ambiguous_amount');
    if (ambiguous.status === 'ambiguous_amount') {
      assert.ok(ambiguous.candidates.includes(500) && ambiguous.candidates.includes(1500));
    }

    for (const statusLine of ['Payment Failed', 'Transaction Pending', 'Processing', 'व्यवहार अयशस्वी', 'पेमेंट प्रलंबित']) {
      const rejected = parseDonationOcrText(`${statusLine}\n₹501\nUPI Ref: 123456789012`);
      assert.equal(rejected.status, 'failed_or_pending', `Must reject ${statusLine}`);
    }

    const missingUtr = parseDonationOcrText('Paid ₹251\nThank you');
    assert.equal(missingUtr.status, 'unreadable_essential');
    if (missingUtr.status === 'unreadable_essential') {
      assert.ok(missingUtr.missingFields.includes('upiRef'));
    }

    assert.equal(validateDonationImageMeta({ type: 'image/svg+xml', size: 1000 }).valid, false);
    assert.equal(validateDonationImageMeta({ type: 'image/png', size: 0 }).valid, false);
    assert.equal(validateDonationImageMeta({ type: 'image/png', size: 11 * 1024 * 1024 }).valid, false);
    assert.equal(validateDonationImageMeta({ type: 'image/jpeg', size: 50000, width: 100, height: 100 }).valid, false);
    assert.equal(validateDonationImageMeta({ type: 'image/jpeg', size: 50000, width: 5000, height: 4000 }).valid, false);
    assert.equal(validateDonationImageMeta({ type: 'image/webp', size: 250000, width: 1080, height: 2400 }).valid, true);

    const sanitized = sanitizeUntrustedText('<script>alert(1)</script><b>आरव कुलकर्णी</b>\u202E');
    assert.ok(!sanitized.includes('<script>') && !sanitized.includes('\u202E') && sanitized.includes('आरव कुलकर्णी'));
  });

  it('formats INR currency, Marathi/English amount-in-words, IST timestamps, and non-sequential Ack IDs', () => {
    assert.equal(formatIndianCurrency(123456), '₹1,23,456');
    assert.equal(formatIndianCurrency(501.5), '₹501.50');
    assert.equal(amountToEnglishWords(1001), 'One Thousand One Rupees Only');
    assert.equal(amountToEnglishWords(101.5), 'One Hundred One Rupees and Fifty Paise Only');
    assert.equal(amountToMarathiWords(1001), 'एक हजार एक रुपये फक्त');
    assert.equal(amountToMarathiWords(5111), 'पाच हजार एकशे अकरा रुपये फक्त');
    assert.ok(formatIstTimestamp(new Date('2026-12-19T18:30:00Z')).includes('IST'));

    const prodId = generateLocalAcknowledgementId(new Date('2026-12-19T10:00:00Z'), false);
    const testId = generateLocalAcknowledgementId(new Date('2026-12-19T10:00:00Z'), true);
    assert.ok(/^ACK-\d{8}-[A-Z2-9]{6}$/.test(prodId));
    assert.ok(/^TEST-ACK-\d{8}-[A-Z2-9]{6}$/.test(testId));
    assert.ok(!prodId.includes('DRB/'), 'Must never mimic official sequential DRB receipt numbers');
  });

  it('blocks production donation submission & PDF workflow when official config is disabled and keeps amount read-only', () => {
    const disabledConfig = Object.freeze({
      ...DONATION_OFFICIAL_CONFIG,
      officialQrEnabled: false,
      officialBeneficiaryName: null,
    });
    assert.equal(isOfficialDonationEnabled(disabledConfig), false);

    const prodBlocked = canRunDonationWorkflow({
      isDevBuild: false,
      testQrSessionActive: true,
      config: disabledConfig,
    });
    assert.equal(prodBlocked.allowed, false);
    assert.equal(prodBlocked.mode, 'blocked_production');

    const devNoQr = canRunDonationWorkflow({
      isDevBuild: true,
      testQrSessionActive: false,
      config: disabledConfig,
    });
    assert.equal(devNoQr.allowed, false);
    assert.equal(devNoQr.mode, 'blocked_dev_no_qr');

    const devActive = canRunDonationWorkflow({
      isDevBuild: true,
      testQrSessionActive: true,
      config: disabledConfig,
    });
    assert.equal(devActive.allowed, true);
    assert.equal(devActive.mode, 'dev_test');

    const readyOcr = parseDonationOcrText('Paid ₹501\nUPI Ref: 998877665544\n19 Dec 2026, 10:42 AM');
    assert.equal(readyOcr.status, 'ready');

    const prodFormCheck = validateDonorSubmission({
      donorName: 'Synthetic Donor',
      city: 'Jaysingpur',
      ocrResult: readyOcr,
      isDevBuild: false,
      testQrSessionActive: true,
      officialConfig: disabledConfig,
    });
    assert.equal(prodFormCheck.valid, false);
    if (!prodFormCheck.valid) {
      assert.ok(prodFormCheck.errors.includes('workflow_blocked_production'));
    }

    const devFormMissingFields = validateDonorSubmission({
      donorName: 'A',
      city: '',
      ocrResult: readyOcr,
      isDevBuild: true,
      testQrSessionActive: true,
    });
    assert.equal(devFormMissingFields.valid, false);
    if (!devFormMissingFields.valid) {
      assert.ok(devFormMissingFields.errors.includes('donor_name_required'));
      assert.ok(devFormMissingFields.errors.includes('city_required'));
    }

    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    const donationCode = donationSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(donationCode.includes('import.meta.env.DEV'), 'TEST QR preview must be strictly gated behind import.meta.env.DEV');
    assert.ok(donationCode.includes('id="ack-amount-ro"') && donationCode.includes('readOnly'), 'Amount input must stay read-only');
    assert.ok(!donationCode.includes('localStorage') && !donationCode.includes('sessionStorage') && !donationCode.includes('indexedDB'), 'Donation view must never persist screenshots or financial details');
  });

  it('renders Krupasindhu Abhyasika confirmed details, excludes OCR from precache, and protects portrait/Stotra assets', () => {
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      const abhyasikaHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(KrupasindhuAbhyasikaView))
      );
      assert.ok(abhyasikaHtml.includes(ABHYASIKA_INFO.nameMr));
      assert.ok(abhyasikaHtml.includes(ABHYASIKA_INFO.taglineMr));
      assert.ok(abhyasikaHtml.includes('tel:+919422045451'));
      assert.ok(abhyasikaHtml.includes('tel:+919822009806'));
      assert.ok(abhyasikaHtml.includes('tel:+919921008720'));
      assert.ok(abhyasikaHtml.includes(ABHYASIKA_INFO.instagramUrl));
      assert.equal(ABHYASIKA_INFO.facilities.length, 5);

      const donationHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(DonationView))
      );
      assert.ok(donationHtml.includes(DARBAR_ACK_CONSTANTS.contacts[0].phone));
      assert.ok(donationHtml.includes(DARBAR_ACK_CONSTANTS.contacts[1].phone));
      assert.ok(donationHtml.includes('दाभाडे'));

      const kendraDefaultHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(MuhuratAndSevaMargView))
      );
      assert.ok(kendraDefaultHtml.includes('देणगी सेवा'));
      assert.ok(kendraDefaultHtml.includes('कृपासिंधू अभ्यासिका'));
      assert.ok(!kendraDefaultHtml.includes('प्रत्यक्ष मूर्ती दर्शन'));
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }

    // Verify self-hosted OCR & unedited original Swami portrait exist, while Workbox excludes ocr/ & raw uploads
    const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    assert.ok(viteCfg.includes("'**/ocr/**'"), 'Workbox must exclude public/ocr/** from initial precache');
    assert.ok(viteCfg.includes("'**/assets/aistudio/WhatsApp_Image_*.jpeg'"), 'Workbox must exclude raw WhatsApp photo upload from precache');
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/ocr/worker.min.js')));
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/ocr/lang/eng.traineddata.gz')));
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/ocr/lang/mar.traineddata.gz')));
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/assets/donation/swami-original-portrait.jpg')));
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/assets/donation/swami-original-watermark.jpg')));
    assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/assets/donation/swami-template-portrait.jpg')), false);
    assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/assets/donation/swami-template-watermark.jpg')), false);
    // Original flattened template PNG must NOT sit in public/
    assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/assets/aistudio/______________________________Template_26adbcfc.png')), false);
    const refTemplatePath = path.resolve(process.cwd(), '.aistudio/private-archive/donation-template-ref.png');
    const refPhotoPath = path.resolve(process.cwd(), '.aistudio/private-archive/swami-original-photo.jpeg');
    if (fs.existsSync(refTemplatePath)) {
      assert.ok(fs.statSync(refTemplatePath).size > 0);
    }
    if (fs.existsSync(refPhotoPath)) {
      assert.ok(fs.statSync(refPhotoPath).size > 0);
    }
  });

  it('enforces M04.01-R1 UI consistency, no duplicate shortcuts or placeholder poster, dev shim /@vite/env, and responsive desktop widths', () => {
    const kendraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    const abhyasikaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/KrupasindhuAbhyasikaView.tsx'), 'utf8');
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const headerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Header.tsx'), 'utf8');
    const navSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/BottomNav.tsx'), 'utf8');

    // No redundant Donation V1 suffix or duplicate typographic poster placeholder
    assert.ok(!donationSrc.includes('(Donation V1)'));
    assert.ok(!abhyasikaSrc.includes('PosterTypographicFrame'));

    // 5-block vertical Kendra home: exactly one block each for donation & abhyasika (no redundant top shortcut buttons)
    assert.equal((kendraSrc.match(/id: 'donation'/g) || []).length, 1);
    assert.equal((kendraSrc.match(/id: 'abhyasika'/g) || []).length, 1);
    assert.equal((kendraSrc.match(/openView\(block\.id\)/g) || []).length, 1);

    // Dev server /@vite/client shim must import /@vite/env so __IS_DEV_SERVER__ evaluates true in AI Studio preview
    assert.ok(serverSrc.includes("import '/@vite/env';"));

    // Aligned responsive desktop widths across App, Header, and BottomNav
    assert.ok(appSrc.includes('lg:max-w-5xl'));
    assert.ok(headerSrc.includes('lg:max-w-5xl'));
    assert.ok(navSrc.includes('md:max-w-2xl'));
    assert.ok(!navSrc.includes('-top-1 w-10'), 'Active BottomNav indicator must stay clipped inside the bar border');
  });

  it('enforces M04.01-R2 receipt preview flow, wrapping-safe bilingual controls, and honest absent poster handling', () => {
    const pdfGenSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationPdfGenerator.ts'), 'utf8');
    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    const abhyasikaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/KrupasindhuAbhyasikaView.tsx'), 'utf8');
    const headerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Header.tsx'), 'utf8');
    const calSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CalendarView.tsx'), 'utf8');

    // PDF generator exports previewBlob + defensive font clamping
    assert.ok(pdfGenSrc.includes('previewBlob: Blob'));
    assert.ok(pdfGenSrc.includes('canvas.toBlob'));
    assert.ok(pdfGenSrc.includes('maxLabelW'));
    assert.ok(pdfGenSrc.includes('maxHalfTextW'));

    // DonationView includes accessible preview modal, Download PDF, Preview Again, instructions & clean URL revocation
    assert.ok(donationSrc.includes('useDialogA11y'));
    assert.ok(donationSrc.includes('role="dialog"'));
    assert.ok(donationSrc.includes('Preview Again'));
    assert.ok(donationSrc.includes('Download PDF'));
    assert.ok(donationSrc.includes('URL.revokeObjectURL'));
    assert.ok(donationSrc.includes('How to Donate') || donationSrc.includes('How It Works'));
    assert.ok(!donationSrc.includes('whitespace-nowrap'), 'Donation controls must wrap cleanly across viewports and languages');

    // Abhyasika explicitly marks missing original poster file without broken img or fake poster
    assert.equal(ABHYASIKA_INFO.posterAvailable, false);
    assert.ok(abhyasikaSrc.includes('!ABHYASIKA_INFO.posterAvailable'));

    // Header uses compact title below lg and Calendar avoids double arrow
    assert.ok(headerSrc.includes('hidden lg:inline'));
    assert.ok(calSrc.includes("replace('→', '')"));
  });

  it('enforces M04.01-R3 OCR header/interop fixes, upload error isolation, no private QR server route, and 5-block Kendra home', () => {
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    const ocrEngineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationOcrEngine.ts'), 'utf8');
    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    const kendraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

    // Strict allowlisted OCR language route preventing gzip auto-decompression; zero unauthenticated private QR route
    assert.ok(serverSrc.includes('ALLOWED_OCR_LANG_FILES'));
    assert.ok(serverSrc.includes("app.get('/ocr/lang/:file'"));
    assert.ok(serverSrc.includes("res.setHeader('Content-Type', 'application/octet-stream')"));
    assert.ok(serverSrc.includes("res.removeHeader('Content-Encoding')"));
    assert.ok(!serverSrc.includes('dev-private-qr'), 'Must never expose an unauthenticated server route for personal QR');

    // OCR engine handles Vite dev/prod pre-bundled CJS default export (including nested wrappers), worker errorHandler & timeout
    assert.ok(ocrEngineSrc.includes('resolveTesseractExports'));
    assert.ok(ocrEngineSrc.includes('errorHandler'));
    assert.ok(ocrEngineSrc.includes('OCR_TIMEOUT_MS'));

    // DonationView isolates errors, guards outer viewport, uses hidden file inputs, and offers retry
    assert.ok(donationSrc.includes('DonationErrorBoundary'));
    assert.ok(donationSrc.includes('snapOuterViewportSafe'));
    assert.ok(donationSrc.includes('Try Again'));
    assert.ok(donationSrc.includes('className="hidden"'));

    // 4-service balanced 2x2 Kendra home with Back to Kendra and reset event (no horizontal tab strip, no muhurat_seva)
    assert.ok(kendraSrc.includes("initialTab = 'home'"));
    assert.ok(kendraSrc.includes("id: 'donation'"));
    assert.ok(kendraSrc.includes("id: 'abhyasika'"));
    assert.ok(kendraSrc.includes("id: 'gurupith'"));
    assert.ok(kendraSrc.includes("id: 'gallery'"));
    assert.ok(!kendraSrc.includes('muhurat_seva'), 'Shubh Muhurat & Seva Marg must be removed from visible Kendra UI');
    assert.ok(kendraSrc.includes('Back to Kendra'));
    assert.ok(!kendraSrc.includes('overflow-x-auto'), 'Kendra home must not use horizontally scrolling service tabs');
    assert.ok(appSrc.includes('swami-kendra-reset-home'));
    assert.ok(kendraSrc.includes('swami-kendra-reset-home'));
  });
});

describe('M04.01-R4 Multi-App UPI OCR, Two-Column Kendra & Seva Grids, and Enhanced Japa Mala', () => {
  it('parses synthetic BHIM, PhonePe, GPay, and Paytm sent/received layouts with misread ₹ glyphs, RRN, /- suffixes, and Marathi formats', () => {
    // 1. BHIM light layout where Tesseract misread ₹ as "?" and uses RRN + piped date
    const bhimMisread = parseDonationOcrText([
      'Transaction Successful',
      'Money Sent',
      '? 501.00',
      'To: Shree Swami Samarth Darbar',
      '20 Dec 2026 | 10:42 AM',
      'RRN: 435678901234',
      'A/C: XXXXXXXX1234',
      'Available Balance: ₹ 25,400.00',
    ].join('\n'));
    assert.equal(bhimMisread.status, 'ready');
    if (bhimMisread.status === 'ready') {
      assert.equal(bhimMisread.data.amount, 501);
      assert.equal(bhimMisread.data.upiRef, '435678901234');
      assert.ok(bhimMisread.data.paymentDateTime?.includes('20 Dec 2026'));
      assert.equal(bhimMisread.data.beneficiaryName, 'Shree Swami Samarth Darbar');
    }

    // 2. BHIM layout where ₹ glyph was dropped completely below header + trailing /-
    const bhimDroppedGlyph = parseDonationOcrText([
      'Money Sent',
      'To Sample Trust',
      '1,101.00/-',
      'UPI Ref No',
      '512345678901',
      '20-12-26 09:15 AM',
    ].join('\n'));
    assert.equal(bhimDroppedGlyph.status, 'ready');
    if (bhimDroppedGlyph.status === 'ready') {
      assert.equal(bhimDroppedGlyph.data.amount, 1101);
      assert.equal(bhimDroppedGlyph.data.upiRef, '512345678901');
      assert.equal(bhimDroppedGlyph.data.paymentDate, '20/12/2026');
      assert.equal(bhimDroppedGlyph.data.paymentTime, '9:15 AM');
    }

    // 3. PhonePe split line with Rs., cashback & mobile number noise excluded
    const phonePe = parseDonationOcrText([
      'Paid Successfully',
      'Rs. 2,500/-',
      'Mobile: 9876543210',
      'Cashback earned ₹50',
      'UTR',
      '612345678902',
      '20 Dec 2026, 06:30 PM',
    ].join('\n'));
    assert.equal(phonePe.status, 'ready');
    if (phonePe.status === 'ready') {
      assert.equal(phonePe.data.amount, 2500);
      assert.equal(phonePe.data.upiRef, '612345678902');
    }

    // 4. Marathi received layout with Devanagari digits and Marathi month name
    const marathiReceived = parseDonationOcrText([
      'व्यवहार यशस्वी',
      'प्राप्त झाले',
      'रु. ५५१.५०',
      'व्यवहार क्रमांक: ७१२३४५६७८९०३',
      '२० डिसेंबर २०२६, सकाळी १०:३०',
      'शिल्लक रक्कम: ₹१२,३४५.००',
    ].join('\n'));
    assert.equal(marathiReceived.status, 'ready');
    if (marathiReceived.status === 'ready') {
      assert.equal(marathiReceived.data.amount, 551.5);
      assert.equal(marathiReceived.data.upiRef, '712345678903');
      assert.ok(marathiReceived.data.paymentDateTime?.includes('20 डिसेंबर 2026'));
    }

    // 5. Paytm layout with "Transaction Amount" and Order ID excluded
    const paytm = parseDonationOcrText([
      'Paid to Demo Mandir Trust',
      'Transaction Amount: INR 151.00',
      'Order ID: 2026122099887766',
      'UPI Reference No: 812345678904',
      '20 Dec 2026, 04:10 PM',
      'Account: 123456789012',
    ].join('\n'));
    assert.equal(paytm.status, 'ready');
    if (paytm.status === 'ready') {
      assert.equal(paytm.data.amount, 151);
      assert.equal(paytm.data.upiRef, '812345678904');
      assert.equal(paytm.data.paymentDate, '20 Dec 2026');
      assert.equal(paytm.data.paymentTime, '4:10 PM');
    }
  });

  it('keeps strict OCR safety rejections for conflicting amounts, failed/pending states, and two-pass engine guards', () => {
    // Conflicting equal-weight amounts must NEVER auto-pick
    const conflict = parseDonationOcrText([
      'Transaction Successful',
      '₹501.00',
      '₹1,001.00',
      'RRN: 912345678905',
    ].join('\n'));
    assert.equal(conflict.status, 'ambiguous_amount');

    // Failed / pending payments must be rejected even with visible amount & RRN
    const failed = parseDonationOcrText([
      'Transaction Failed',
      '₹501.00',
      'RRN: 912345678906',
    ].join('\n'));
    assert.equal(failed.status, 'failed_or_pending');

    // Account number alone must NOT be misread as amount
    const accountOnly = parseDonationOcrText([
      'Transaction Successful',
      'Account: 123456789012',
      'RRN: 912345678907',
    ].join('\n'));
    assert.equal(accountOnly.status, 'unreadable_essential');
    if (accountOnly.status === 'unreadable_essential') {
      assert.ok(accountOnly.missingFields.includes('amount'));
    }

    // English-first multi-pass OCR engine never overrides explicit financial rejections and always clears canvases
    const ocrEngineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationOcrEngine.ts'), 'utf8');
    assert.ok(ocrEngineSrc.includes('buildPreprocessedCanvas'));
    assert.ok(ocrEngineSrc.includes('classifyScreenshotTheme'));
    assert.ok(ocrEngineSrc.includes('hasRupeeDoubleBarSignature'));
    assert.ok(ocrEngineSrc.includes('tryCropVerifyRupeeAmount'));
    assert.ok(ocrEngineSrc.includes('reconcileDonationOcrPasses'));
    assert.ok(ocrEngineSrc.includes("firstParsed.status === 'failed_or_pending'"));
    assert.ok(ocrEngineSrc.includes('clearCanvas(pass1Canvas)'));
    assert.ok(ocrEngineSrc.includes('clearCanvas(pass2Canvas)'));
  });

  it('enforces balanced two-column Kendra & Nitya Seva home grids and Back navigation with reset events', () => {
    const kendraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    const sevaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/NityaSevaView.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

    // Kendra balanced 2-col grid (M05-R7: featured full-width Donation Seva hero + symmetrical pairs + closing gallery card)
    assert.ok(kendraSrc.includes('grid grid-cols-2'));
    assert.ok(kendraSrc.includes('col-span-2') && kendraSrc.includes('featured: true'));
    assert.ok(!kendraSrc.includes('muhurat_seva'));
    assert.ok(!kendraSrc.includes('grid-cols-1 md:grid-cols-2 gap-3.5'));

    // Nitya Seva 2-col home grid (exact 6 services, 3 rows), zero horizontal scroll strip, Back to Seva, and reset event
    assert.ok(sevaSrc.includes("initialTab = 'home'"));
    assert.ok(sevaSrc.includes('grid grid-cols-2'));
    assert.ok(!sevaSrc.includes('overflow-x-auto'), 'Nitya Seva home must replace horizontally scrolling tab bar');
    assert.ok(sevaSrc.includes('Back to Seva'));
    assert.ok(sevaSrc.includes('swami-nitya-seva-reset-home'));
    assert.ok(appSrc.includes('swami-nitya-seva-reset-home'));
    const malaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/RudrakshaJapaMala.tsx'), 'utf8');
    assert.ok(sevaSrc.includes('touch-manipulation') || malaSrc.includes('touch-manipulation'));
    assert.ok(sevaSrc.includes('japaCountRef'));
  });

  it('computes accurate Japa increment and safe undo including accidental 108th chant rollback without corrupting saved malas', () => {
    // Normal increment 0 -> 1 -> ... -> 107 -> 0 (totalMalas + 1)
    let count = 0;
    let malas = 3;
    let undoable = false;
    for (let i = 1; i <= 107; i++) {
      const step = computeJapaIncrement(count, malas);
      assert.equal(step.japaCount, i);
      assert.equal(step.totalMalas, 3);
      assert.equal(step.completedMala, false);
      assert.equal(step.lastCompletedMalaUndoable, false);
      count = step.japaCount;
      malas = step.totalMalas;
      undoable = step.lastCompletedMalaUndoable;
    }
    const complete = computeJapaIncrement(count, malas);
    assert.equal(complete.japaCount, 0);
    assert.equal(complete.totalMalas, 4);
    assert.equal(complete.completedMala, true);
    assert.equal(complete.lastCompletedMalaUndoable, true);

    // Immediate undo right after accidental 108th chant reverts cleanly to 107 and malas=3
    const revert108 = computeJapaUndo(complete.japaCount, complete.totalMalas, complete.lastCompletedMalaUndoable);
    assert.equal(revert108.applied, true);
    assert.equal(revert108.revertedMala, true);
    assert.equal(revert108.japaCount, 107);
    assert.equal(revert108.totalMalas, 3);
    assert.equal(revert108.lastCompletedMalaUndoable, false);

    // Undoing from 107 goes to 106 without touching malas
    const undoRegular = computeJapaUndo(107, 3, false);
    assert.equal(undoRegular.applied, true);
    assert.equal(undoRegular.revertedMala, false);
    assert.equal(undoRegular.japaCount, 106);
    assert.equal(undoRegular.totalMalas, 3);

    // Undoing at count=0 when lastCompletedMalaUndoable=false MUST be a no-op (never corrupts prior malas!)
    const blockedUndo = computeJapaUndo(0, 3, false);
    assert.equal(blockedUndo.applied, false);
    assert.equal(blockedUndo.japaCount, 0);
    assert.equal(blockedUndo.totalMalas, 3);

    // Double undo after reverting 108th only steps 107 -> 106 (never decrements malas twice)
    assert.equal(undoable, false);
    const secondAfterRevert = computeJapaUndo(revert108.japaCount, revert108.totalMalas, revert108.lastCompletedMalaUndoable);
    assert.equal(secondAfterRevert.japaCount, 106);
    assert.equal(secondAfterRevert.totalMalas, 3);
  });
});

describe('M04.01-R5 Strict 4-Field OCR Consensus, Feathered Receipt Watermark, Compact Footer & Smooth Nav', () => {
  it('requires all 4 essentials (amount, UTR, date, time), parses split/bulleted dates, and rejects invalid calendar dates', () => {
    // Valid split-line date & time (synthetic)
    const splitLine = parseDonationOcrText([
      'Money Sent',
      '₹ 1,000.00',
      'UPI Transaction ID',
      '400111222333',
      '19 December 2026',
      '10:26 PM',
    ].join('\n'));
    assert.equal(splitLine.status, 'ready');
    if (splitLine.status === 'ready') {
      assert.equal(splitLine.data.amount, 1000);
      assert.equal(splitLine.data.upiRef, '400111222333');
      assert.equal(splitLine.data.paymentDate, '19 December 2026');
      assert.equal(splitLine.data.paymentTime, '10:26 PM');
    }

    // Missing payment time MUST stay blocked
    const noTime = parseDonationOcrText([
      'Transaction Successful',
      '₹ 501.00',
      'RRN: 400111222444',
      '19 December 2026',
    ].join('\n'));
    assert.equal(noTime.status, 'unreadable_essential');
    if (noTime.status === 'unreadable_essential') {
      assert.deepEqual(noTime.missingFields, ['paymentTime']);
    }
    const formBlocked = validateDonorSubmission({
      donorName: 'Synthetic Devotee',
      city: 'Jaysingpur',
      ocrResult: noTime,
      isDevBuild: true,
      testQrSessionActive: true,
    });
    assert.equal(formBlocked.valid, false);
    if (!formBlocked.valid) {
      assert.ok(formBlocked.errors.includes('ocr_not_ready'));
    }

    // Invalid calendar date (32 December 2026) MUST be rejected
    const badDate = parseDonationOcrText([
      'Transaction Successful',
      '₹ 501.00',
      'RRN: 400111222555',
      '32 December 2026, 10:26 PM',
    ].join('\n'));
    assert.equal(badDate.status, 'unreadable_essential');
    if (badDate.status === 'unreadable_essential') {
      assert.ok(badDate.missingFields.includes('paymentDate'));
    }

    // Misread ₹ prefix (< 1,000.00) is captured for pixel verification rather than dropped or trusted blindly
    const misreadLt = parseDonationOcrText([
      'Transaction Successful',
      '< 1,000.00',
      'Transaction ID: 400111222666',
      '19 December 2026 * 10:26 PM',
    ].join('\n'));
    assert.equal(misreadLt.status, 'ready');
    if (misreadLt.status === 'ready') {
      assert.equal(misreadLt.data.amount, 1000);
      assert.equal(misreadLt.amountMeta?.explicitCurrency, false);
      assert.equal(misreadLt.amountMeta?.needsGlyphVerification, true);
    }
  });

  it('flags conflicting multi-pass amounts as amount_conflict and never overrides failed/pending rejections', () => {
    const passA = parseDonationOcrText([
      'Transaction Successful',
      '31,000.00',
      'UPI Ref: 400111222777',
      '19 December 2026, 10:26 PM',
    ].join('\n'));
    const passB = parseDonationOcrText([
      'Transaction Successful',
      '₹ 1,000.00',
      'UPI Ref: 400111222777',
      '19 December 2026, 10:26 PM',
    ].join('\n'));
    const conflict = reconcileDonationOcrPasses([passA, passB]);
    assert.equal(conflict.status, 'amount_conflict');
    if (conflict.status === 'amount_conflict') {
      assert.ok(conflict.candidates.includes(1000) && conflict.candidates.includes(31000));
    }

    // Crop-verified resolution ONLY works when no explicit-currency read disagrees
    const resolved = reconcileDonationOcrPasses([passA], { value: 1000, replacedRawValue: 31000 });
    assert.equal(resolved.status, 'ready');
    if (resolved.status === 'ready') {
      assert.equal(resolved.data.amount, 1000);
      assert.equal(resolved.amountMeta?.cropVerifiedCurrency, true);
    }

    // Failed/pending in ANY pass immediately wins
    const failedPass = parseDonationOcrText('Payment Pending\n₹ 1,000.00\nUTR: 400111222777\n19 Dec 2026, 10:26 PM');
    assert.equal(reconcileDonationOcrPasses([passB, failedPass]).status, 'failed_or_pending');
  });

  it('enforces feathered watermark blending, non-obstructive test seal, compact stationary footer, and subtle-fade nav', () => {
    const pdfSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationPdfGenerator.ts'), 'utf8');
    assert.ok(pdfSrc.includes('buildFeatheredWatermarkCanvas'));
    assert.ok(pdfSrc.includes("ctx.globalCompositeOperation = 'multiply'"));
    assert.ok(!pdfSrc.includes('ctx.rotate(-0.42)'), 'Giant diagonal test overlay must not obstruct receipt rows');
    assert.ok(pdfSrc.includes('Cannot generate acknowledgement: missing essential payment details.'));
    assert.ok(pdfSrc.includes('const sealX = 1788;'), 'Test seal must sit in open cream gap clear of diya flame');

    const donationViewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(donationViewSrc.includes("ocrResult.status === 'amount_conflict'"));
    assert.ok(donationViewSrc.includes("'Payment Date'"));
    assert.ok(donationViewSrc.includes("'Payment Time'"));

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
    assert.ok(appSrc.includes("NAV_TRANSITION_CLASS = 'nav-transition-fade'"));
    assert.ok(!appSrc.includes('nav-transition-forward'), 'Tab transitions must use subtle fade, not horizontal slide');
    const transitionCloseIdx = appSrc.indexOf('</Suspense>\n          </div>');
    const footerIdx = appSrc.indexOf('<footer');
    assert.ok(transitionCloseIdx > 0 && footerIdx > transitionCloseIdx, 'Compact footer must sit outside keyed tab transition wrapper');
    assert.ok(appSrc.includes('footerJaighosh') && appSrc.includes('Temple Location') && appSrc.includes('Instagram') && appSrc.includes('whatsNewFooterLink'));

    const navSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/BottomNav.tsx'), 'utf8');
    assert.ok(navSrc.includes('translate3d(') && navSrc.includes('motion-reduce:transition-none'));
  });
});

describe('M04.01-R6 Context-Aware OCR Gate, Screenshot Comparison, Japa Bell Removal, 6-Card Nitya Seva & Abhyasika Redesign', () => {
  it('allows valid receipts with conditional help-footer disclaimers while still rejecting real failed/pending receipts', () => {
    const validWithHelpFooter = parseDonationOcrText([
      'Transaction Successful',
      '₹ 1,000.00',
      'Paid to Sample Mandir Trust',
      'UPI Ref . No . : 412345678901',
      '19 Dec 2026, 08 : 42 PM',
      'Note: If transaction failed or pending, refund may take 2-5 working days.',
    ].join('\n'));
    assert.equal(validWithHelpFooter.status, 'ready');
    if (validWithHelpFooter.status === 'ready') {
      assert.equal(validWithHelpFooter.data.amount, 1000);
      assert.equal(validWithHelpFooter.data.upiRef, '412345678901');
      assert.equal(validWithHelpFooter.data.paymentDate, '19 Dec 2026');
      assert.equal(validWithHelpFooter.data.paymentTime, '8:42 PM');
    }

    const marathiFooter = parseDonationOcrText([
      'व्यवहार यशस्वी',
      'रु. ५०१.००',
      'व्यवहार क्रमांक: ४२३४५६७८९०१२',
      '२० डिसेंबर २०२६, सकाळी ०९ : १५',
      'सूचना: व्यवहार अयशस्वी झाल्यास परतावा परत मिळेल किंवा मदत केंद्राशी संपर्क साधा.',
    ].join('\n'));
    assert.equal(marathiFooter.status, 'ready');

    const realFailed = parseDonationOcrText([
      'Transaction Failed',
      '₹ 501.00',
      'UPI Ref No: 434567890123',
      '20 Dec 2026, 09:15 AM',
    ].join('\n'));
    assert.equal(realFailed.status, 'failed_or_pending');
    assert.equal(describeOcrRejectionReason(realFailed), 'status_gate:failed');

    const statusLinePending = parseDonationOcrText([
      'Status: Pending - please wait for bank confirmation',
      '₹ 501.00',
      'UPI Ref No: 434567890124',
      '20 Dec 2026, 09:15 AM',
    ].join('\n'));
    assert.equal(statusLinePending.status, 'failed_or_pending');
    assert.equal(describeOcrRejectionReason(statusLinePending), 'status_gate:pending');

    // Theme classifier keeps 50/50 split dark/white cards as 'mixed' (un-inverted Pass 1)
    assert.equal(classifyScreenshotThemeFromLumaSamples([20, 25, 30, 240, 245, 250]), 'mixed');
    assert.equal(classifyScreenshotThemeFromLumaSamples([15, 20, 25, 30, 40, 240]), 'dark');
    assert.equal(classifyScreenshotThemeFromLumaSamples([230, 235, 240, 245, 250, 30]), 'light');
  });

  it('wires side-by-side screenshot comparison and zoom modal with temporary OCR diagnostics removed', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(src.includes('Original Screenshot') && src.includes('मूळ स्क्रीनशॉट'));
    assert.ok(src.includes('showScreenshotModal') && src.includes('screenshotDialogRef'));
    assert.ok(!src.includes('Dev OCR diagnostic'));
    assert.ok(!src.includes('redacted OCR trace'));
    assert.ok(!src.includes('onDebugInfo'));
    assert.ok(!src.includes('ocrDebugInfo'));
  });

  it('removes Japa Mala Bell button/sound cleanly (3-control bar) and removes separate Atharvashirsha card from Nitya Seva (6 balanced cards)', () => {
    const sevaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/NityaSevaView.tsx'), 'utf8');
    const japaSection = sevaSrc.slice(sevaSrc.indexOf('const handleBeadClick'), sevaSrc.indexOf('const handleUndoBead'));
    assert.ok(!japaSection.includes('playBell'), 'Japa Mala must not invoke playBell');
    assert.ok(!japaSection.includes('playCompletionChime'), 'Japa Mala must not invoke playCompletionChime');
    assert.ok(japaSection.includes('navigator.vibrate'), 'Japa Mala must retain optional vibration');

    assert.ok(sevaSrc.includes('grid grid-cols-3'), 'Japa Mala control bar must use balanced grid-cols-3');
    assert.ok(!sevaSrc.includes("toggleFeedbackPref('bell')"), 'Japa Mala Bell toggle must be removed');
    assert.ok(!sevaSrc.includes('VolumeX'), 'Unused VolumeX bell icon must be removed from NityaSevaView');
    assert.ok(!sevaSrc.includes("id: 'atharvashirsha'"), 'Separate Atharvashirsha card must be removed from Nitya Seva');
    assert.ok(!sevaSrc.includes('ScrollText'), 'Unused ScrollText icon must be removed from NityaSevaView');

    const japaStorageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/japaStorage.ts'), 'utf8');
    assert.ok(!japaStorageSrc.includes('bell:'), 'JapaFeedbackPrefs must not include bell');
  });

  it('renders redesigned Krupasindhu Abhyasika without unfinished poster placeholder text in MR and EN', () => {
    const abhyasikaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/KrupasindhuAbhyasikaView.tsx'), 'utf8');
    assert.ok(!abhyasikaSrc.includes('once supplied'), 'Must remove unfinished EN poster placeholder text');
    assert.ok(!abhyasikaSrc.includes('जोडल्यानंतर येथे'), 'Must remove unfinished MR poster placeholder text');
    assert.ok(abhyasikaSrc.includes('100% Free') && abhyasikaSrc.includes('१००% मोफत'));
    assert.ok(abhyasikaSrc.includes('ABHYASIKA_INFO.instagramHandle'));

    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      for (const lang of ['mr', 'en'] as const) {
        mem.setItem('swami_app_lang', lang);
        const html = renderToStaticMarkup(
          React.createElement(LanguageProvider, null, React.createElement(KrupasindhuAbhyasikaView))
        );
        assert.ok(html.includes(ABHYASIKA_INFO.instagramHandle));
        assert.ok(html.includes('9422045451'));
        assert.ok(!html.includes('once supplied') && !html.includes('जोडल्यानंतर येथे'));
      }
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });
});

// ============================================================================
// 24. M04.01-R7 FAIL-CLOSED MARATHI OCR SAFETY & M04.02 SARAMRUT REDESIGN
// ============================================================================
describe('M04.01-R7 Fail-Closed Marathi OCR Safety & M04.02 Saramrut UI Redesign', () => {
  it('fails closed on empty Marathi safety scans, blocks Marathi failure/refund/ZWJ variants, and allows wrapped conditional help footers', () => {
    assert.deepEqual(evaluateMarathiSafetyPass(''), { safe: false, reason: 'empty_safety_scan' });
    assert.deepEqual(evaluateMarathiSafetyPass('   \n\t  '), { safe: false, reason: 'empty_safety_scan' });

    for (const phrase of [
      'व्यवहार अयशस्वी',
      'रक्कम परत केली',
      'रक्\u200Dकम परत केली', // ZWJ artifact emitted by Tesseract Devanagari LSTM
      'पेमेंट स्थगित',
      'व्यवहार अपूर्ण',
      'पेमेंट कॅन्सल',
    ]) {
      const res = evaluateMarathiSafetyPass(phrase);
      assert.equal(res.safe, false, `Must block Marathi status phrase: ${phrase}`);
      if (!res.safe) {
        assert.equal(res.reason, 'failed_or_pending');
      }
    }

    // Valid receipt with a 2-line wrapped conditional help-footer disclaimer stays safe
    const wrappedOk = evaluateMarathiSafetyPass([
      'Transaction Successful',
      '₹ 1,000.00',
      'UPI Ref No: 412345678903',
      'Note: If transaction failed or pending,',
      'refund may take 2-5 working days.',
    ].join('\n'));
    assert.deepEqual(wrappedOk, { safe: true });

    // Explicit failure header is ALWAYS rejected even next to footer text
    const headerWithFooter = detectTransactionFailureStatus([
      'Note: For help contact bank support.',
      'Transaction Failed',
      'refund may take 2-5 working days.',
    ]);
    assert.equal(headerWithFooter, 'failed');

    // Misread X prefix before amount stays unverified (requires pixel geometry proof)
    const xPrefix = parseDonationOcrText([
      'Transaction Successful',
      'X 1,000.00',
      'UPI Ref No: 412345678904',
      '19 Dec 2026, 08:42 PM',
    ].join('\n'));
    assert.equal(xPrefix.status, 'ready');
    if (xPrefix.status === 'ready') {
      assert.equal(xPrefix.data.amount, 1000);
      assert.equal(xPrefix.amountMeta?.explicitCurrency, false);
      assert.equal(xPrefix.amountMeta?.needsGlyphVerification, true);
    }

    // Percent-garbled OCR noise ("0%:24") must never parse as a valid 24h payment time
    const pctNoise = parseDonationOcrText([
      'Transaction Successful',
      '₹ 501.00',
      'UPI Ref No: 412345678905',
      '20 Dec 2026, TABI 0%:24',
    ].join('\n'));
    assert.equal(pctNoise.status, 'unreadable_essential');
    if (pctNoise.status === 'unreadable_essential') {
      assert.ok(pctNoise.missingFields.includes('paymentTime'));
    }
  });

  it('never silently overrides conflicting explicit-currency or unrelated unverified amounts during crop verification', () => {
    const explicitPass = parseDonationOcrText([
      'Transaction Successful',
      '₹ 2,000.00',
      'UPI Ref No: 412345678906',
      '19 Dec 2026, 08:42 PM',
    ].join('\n'));
    const conflictExplicit = reconcileDonationOcrPasses([explicitPass], { value: 1000, replacedRawValue: 2000 });
    assert.equal(conflictExplicit.status, 'amount_conflict');

    const unverifiedPass = parseDonationOcrText([
      'Transaction Successful',
      '31,000.00',
      'UPI Ref No: 412345678907',
      '19 Dec 2026, 08:42 PM',
    ].join('\n'));
    const conflictWrongRaw = reconcileDonationOcrPasses([unverifiedPass], { value: 1000, replacedRawValue: 500 });
    assert.equal(conflictWrongRaw.status, 'amount_conflict');

    const matchedRaw = reconcileDonationOcrPasses([unverifiedPass], { value: 1000, replacedRawValue: 31000 });
    assert.equal(matchedRaw.status, 'ready');
    if (matchedRaw.status === 'ready') {
      assert.equal(matchedRaw.data.amount, 1000);
      assert.equal(matchedRaw.amountMeta?.cropVerifiedCurrency, true);
    }
  });

  it('verifies the ₹ double-horizontal-bar pixel geometry signature and rejects digit-3 silhouettes', () => {
    const w = 20;
    const h = 28;
    const fillWhite = () => {
      const buf = new Uint8ClampedArray(w * h * 4);
      buf.fill(255);
      return buf;
    };
    const setInk = (buf: Uint8ClampedArray, x: number, y: number) => {
      const idx = (y * w + x) * 4;
      buf[idx] = 0;
      buf[idx + 1] = 0;
      buf[idx + 2] = 0;
      buf[idx + 3] = 255;
    };

    // Synthetic ₹: two full horizontal bars in upper half + diagonal tail bottom-right, open bottom-left
    const rupee = fillWhite();
    for (let x = 1; x <= 18; x++) {
      setInk(rupee, x, 2);
      setInk(rupee, x, 3);
      setInk(rupee, x, 8);
      setInk(rupee, x, 9);
    }
    for (let y = 10; y < 26; y++) {
      const x = Math.min(18, Math.round(4 + ((y - 10) / 16) * 12));
      setInk(rupee, x, y);
      setInk(rupee, x - 1, y);
    }
    assert.equal(hasRupeeDoubleBarSignature(rupee, w, 0, 0, w, h), true);

    // Synthetic digit '3': right vertical arc + closed lower-left stroke (no full double bar + ink in bottom-left)
    const three = fillWhite();
    for (let x = 4; x <= 15; x++) {
      setInk(three, x, 2);
      setInk(three, x, 25);
    }
    for (let y = 2; y <= 25; y++) {
      setInk(three, 16, y);
    }
    for (let x = 0; x <= 8; x++) {
      for (let y = 21; y <= 26; y++) setInk(three, x, y);
    }
    assert.equal(hasRupeeDoubleBarSignature(three, w, 0, 0, w, h), false);
  });

  it('wires mandatory fail-closed Marathi safety check and inverted banner scan with temporary dev diagnostic removed', () => {
    const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationOcrEngine.ts'), 'utf8');
    assert.ok(engineSrc.includes('runMandatoryMarathiSafetyCheck'));
    assert.ok(engineSrc.includes('buildInvertedBannerCanvas(canvas, 0.36, 0.06)'));
    assert.ok(engineSrc.includes('targetWord?.bbox ?? targetLine.bbox'));
    assert.ok(engineSrc.includes('softPreserve: themeKind === \'dark\''));
    assert.ok(!engineSrc.includes('marathiSafetyChecked'));
    assert.ok(!engineSrc.includes('onDebugInfo'));
    assert.ok(engineSrc.includes('evaluateMarathiSafetyPass'));
    assert.ok(engineSrc.includes('clearCanvas(bannerCanvas)'));

    const donationViewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(!donationViewSrc.includes('mrSafe:'));
  });

  it('requires pixel ₹ proof for row-leading hero amounts, trims copy-icon noise on split-line refs, and accepts standalone Received context', () => {
    const rowHeroText = [
      'Payment successful',
      '& y HELP',
      '19 Dec 2026, 11:02 PM',
      'F200 (v] & People /',
      'Notes: UPI',
      'UPI transaction ID',
      '008697140000 a',
    ].join('\n');
    const rowParsed = parseDonationOcrText(rowHeroText);
    assert.equal(rowParsed.status, 'ready');
    if (rowParsed.status === 'ready') {
      assert.equal(rowParsed.data.amount, 200);
      assert.equal(rowParsed.data.upiRef, '008697140000');
      assert.equal(rowParsed.amountMeta?.requiresPixelProof, true);
    }

    // Must fail closed without pixel ₹ verification (prevents genuine 3200 / battery noise false accepts)
    const unverifiedBlocked = reconcileDonationOcrPasses([rowParsed]);
    assert.equal(unverifiedBlocked.status, 'unreadable_essential');
    if (unverifiedBlocked.status === 'unreadable_essential') {
      assert.ok(unverifiedBlocked.missingFields.includes('amount'));
    }

    // Accepted only when pixel crop verification confirms the rupee glyph & amount
    const verifiedPass = reconcileDonationOcrPasses([rowParsed], { value: 200, replacedRawValue: 200 });
    assert.equal(verifiedPass.status, 'ready');
    if (verifiedPass.status === 'ready') {
      assert.equal(verifiedPass.data.amount, 200);
      assert.equal(verifiedPass.amountMeta?.cropVerifiedCurrency, true);
    }

    // Multi-pass F200 + 3200 row reading resolved safely only when crop matches
    const rowPass3200 = parseDonationOcrText(rowHeroText.replace('F200 (v] & People /', '3200 © & People'));
    const multiVerified = reconcileDonationOcrPasses([rowPass3200, rowParsed], { value: 200, replacedRawValue: 3200 });
    assert.equal(multiVerified.status, 'ready');
    if (multiVerified.status === 'ready') {
      assert.equal(multiVerified.data.amount, 200);
    }

    // Standalone "Received" header above bare decimal hero amount (dark banner crop)
    const receivedBannerParsed = parseDonationOcrText([
      '0 Received',
      '1000.00',
      'Transaction ID',
      '236900390000',
      'Date & Time',
      '19th Dec 26, 10:26 pm',
    ].join('\n'));
    assert.equal(receivedBannerParsed.status, 'ready');
    if (receivedBannerParsed.status === 'ready') {
      assert.equal(receivedBannerParsed.data.amount, 1000);
      assert.equal(receivedBannerParsed.data.upiRef, '236900390000');
      assert.equal(receivedBannerParsed.data.paymentDate, '19 Dec 2026');
      assert.equal(receivedBannerParsed.data.paymentTime, '10:26 PM');
    }
  });

  it('renders redesigned SaramrutView cleanly in MR & EN with isolated progress toggles, 2-col Adhyays, Sankalp cards, and intact storage keys', () => {
    const saramrutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SaramrutView.tsx'), 'utf8');
    assert.ok(saramrutSrc.includes('grid-cols-1 sm:grid-cols-2'), 'Adhyay grid must be 2-column from sm+');
    assert.match(saramrutSrc, /e\.stopPropagation\(\);\s*toggleCompleted\(/, 'Completion toggle must stopPropagation so navigation never mutates progress');
    assert.match(saramrutSrc, /e\.stopPropagation\(\);\s*toggleBookmark\(/, 'Bookmark toggle must stopPropagation');
    assert.ok(saramrutSrc.includes('saramrutStorage'), 'Must preserve saramrutStorage persistence helper');
    assert.ok(saramrutSrc.includes("'parchment'") && saramrutSrc.includes("'light'") && saramrutSrc.includes("'night'"), 'Must keep all 3 reader themes');

    // Exact existing storage key names untouched
    assert.equal(SARAMRUT_STORAGE_KEYS.parayanMode, 'swami_saramrut_parayan_mode');
    assert.equal(SARAMRUT_STORAGE_KEYS.completed, 'swami_saramrut_completed_adhyays');
    assert.equal(SARAMRUT_STORAGE_KEYS.bookmark, 'swami_saramrut_bookmark');
    assert.equal(SARAMRUT_STORAGE_KEYS.lastRead, 'swami_saramrut_last_read');
    assert.equal(SARAMRUT_STORAGE_KEYS.prefs, 'swami_saramrut_reader_prefs');

    const origWindow = (globalThis as Record<string, unknown>).window;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const mem = createMemoryStorage();
    mem.setItem(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify([1, 2]));
    mem.setItem(SARAMRUT_STORAGE_KEYS.parayanMode, '7day');
    mem.setItem(SARAMRUT_STORAGE_KEYS.lastRead, JSON.stringify({ adhyayId: 3, scrollPercent: 45, updatedAt: Date.now() }));
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      for (const lang of ['mr', 'en'] as const) {
        mem.setItem('swami_app_lang', lang);
        const html = renderToStaticMarkup(
          React.createElement(LanguageProvider, null, React.createElement(SaramrutView))
        );
        assert.ok(html.includes(TRANSLATIONS[lang].saramrutContinueReading));
        assert.ok(html.includes(lang === 'mr' ? '४५%' : '45%'));
        assert.ok(html.includes(TRANSLATIONS[lang].saramrut3Day));
        assert.ok(html.includes(TRANSLATIONS[lang].saramrut7Day));
        assert.ok(html.includes(TRANSLATIONS[lang].saramrut21Day));
        assert.ok(html.includes(lang === 'mr' ? '२ पूर्ण' : '2 completed'));
        assert.ok(html.includes(lang === 'mr' ? '१९ बाकी' : '19 remaining'));
      }
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });
});

// ============================================================================
// 25. M04.03 / M04.04 — DARBAR DEVOTIONAL CONTENT, MANTRA VIBHAG & KENDRA 8-SERVICE
// ============================================================================
describe('M04.03 / M04.04 Darbar Devotional Content, PDF Removal & Expanded Kendra Services', () => {
  it('excludes all 11 source PDFs from public/ & UI, keeps them archived safely, and preserves all sacred texts with zero duplicate IDs or artificial Mantra groups', () => {
    const ids = STOTRA_INDEX.map(s => s.id);
    assert.equal(new Set(ids).size, ids.length, 'STOTRA_INDEX must contain zero duplicate IDs');

    const expectedStotraIds = [
      'shree-mahakali-stotra',
      'purush-sukta-prakrit',
      'purush-sukta-sanskrit',
      'bhusukta',
      'gurucharitra-avataranika',
      'swami-charitra-avataranika',
    ];
    assert.equal(STOTRA_INDEX.length, 25, 'STOTRA_INDEX must hold 25 Stotras (Mantra Vibhag is separate)');
    assert.equal(ids.includes('mantra-vibhag'), false, 'Mantra Vibhag must not be duplicated inside Stotra Sangrah');
    assert.equal(getStotraContent('mantra-vibhag'), null, 'Mantra Vibhag must not remain in STOTRA_CORPUS');
    for (const id of expectedStotraIds) {
      assert.ok(getStotraContent(id), `Missing corpus entry for ${id}`);
    }

    // Dedicated Mantra Vibhag holds all 49 individual mantras sequentially with zero artificial groups
    assert.equal(MANTRA_VIBHAG_ITEMS.length, 49, 'Expected all 49 individual mantras from all 7 pages');
    assert.equal(TOTAL_MANTRA_VIBHAG_HEADINGS, 49, 'Expected all 49 Mantra Vibhag headings');
    MANTRA_VIBHAG_ITEMS.forEach((item, idx) => {
      assert.equal(item.order, idx + 1, `Mantra sequence mismatch at index ${idx}`);
      assert.ok(item.heading.trim().length > 0, `Empty heading at mantra ${idx + 1}`);
      assert.ok(item.verses.length > 0, `Empty text at mantra ${idx + 1}`);
      assert.equal('sourcePdfUrl' in item, false);
      assert.equal('pageCount' in item, false);
    });
    const allMantraHeadings = MANTRA_VIBHAG_ITEMS.map(m => m.heading);
    assert.equal(new Set(allMantraHeadings).size, 49, 'Mantra Vibhag headings must be unique (no duplicates)');
    assert.equal(allMantraHeadings[0], 'श्री स्वामी समर्थ महाराजांचा मंत्र');
    assert.equal(allMantraHeadings[1], 'गायत्री मंत्र');
    assert.equal(allMantraHeadings[48], 'स्वसंरक्षण मंत्र');

    for (const mantraFile of ['src/data/darbarMantraVibhagData.ts', 'src/components/MantraVibhagReader.tsx']) {
      const src = fs.readFileSync(path.resolve(process.cwd(), mantraFile), 'utf8');
      for (const forbiddenGroup of [
        'Daily & Gayatri',
        'Health & Relief',
        'Memory, Marriage & Prosperity',
        '६ संग्रह',
        'DARBAR_MANTRA_VIBHAG_DOCUMENTS',
      ]) {
        assert.ok(!src.includes(forbiddenGroup), `${mantraFile} must not include artificial group "${forbiddenGroup}"`);
      }
    }

    assert.equal(DARBAR_AARTI_DOCUMENTS.length, 3, 'Expected 3 new Darbar Aarti documents');
    for (const doc of DARBAR_AARTI_DOCUMENTS) {
      assert.ok(doc.sections.length > 0, `Aarti ${doc.id} must have sections`);
      assert.equal('sourcePdfUrl' in doc, false, `Aarti ${doc.id} must not expose sourcePdfUrl`);
      assert.equal('pageCount' in doc, false, `Aarti ${doc.id} must not expose pageCount`);
    }

    assert.equal(DARBAR_CHARAN_SEVA_DOCUMENT.sections.length, 12, 'Expected all 12 Charan Seva sections');
    assert.equal('sourcePdfUrl' in DARBAR_CHARAN_SEVA_DOCUMENT, false);
    assert.equal('pageCount' in DARBAR_CHARAN_SEVA_DOCUMENT, false);

    // Zero PDFs or private screenshots inside public/assets/aistudio/, all 11 PDFs safely archived in .aistudio/private-archive/
    const publicAssetsDir = path.resolve(process.cwd(), 'public/assets/aistudio');
    if (fs.existsSync(publicAssetsDir)) {
      const publicEntries = fs.readdirSync(publicAssetsDir);
      const publicPdfs = publicEntries.filter(f => f.toLowerCase().endsWith('.pdf'));
      assert.equal(publicPdfs.length, 0, `Expected 0 source PDFs in public/assets/aistudio/, found: ${publicPdfs.join(', ')}`);
      const privateUploads = publicEntries.filter(
        f => /^WhatsApp_Image_/i.test(f) || /^image_[0-9a-f]+\.png$/i.test(f)
      );
      assert.equal(
        privateUploads.length,
        0,
        `Expected 0 private/unreferenced screenshots in public/assets/aistudio/, found: ${privateUploads.join(', ')}`
      );
      assert.deepEqual(
        publicEntries.sort(),
        [
          '0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg',
          'Darbar_QR_136cc54d.png',
          'img_2912_1024_edcd846d.jpg',
        ],
        'Only the 3 approved app images (including owner-provided Darbar donation QR) may remain inside public/assets/aistudio/'
      );
    }

    const archiveDir = path.resolve(process.cwd(), '.aistudio/private-archive/assets/aistudio/darbar-pdfs');
    if (fs.existsSync(archiveDir)) {
      const archivedPdfs = fs.readdirSync(archiveDir).filter(f => f.toLowerCase().endsWith('.pdf'));
      assert.equal(archivedPdfs.length, 11, `Expected 11 archived source PDFs, found ${archivedPdfs.length}`);
    }

    // Confirm zero Original Scan (PDF) / sourcePdfUrl / DARBAR_STOTRA_PDF_URLS references in devotional reader & data files
    const checkedFiles = [
      'src/components/DevotionalDocumentReader.tsx',
      'src/components/MantraVibhagReader.tsx',
      'src/data/stotras/darbarStotras.ts',
      'src/data/darbarAartiData.ts',
      'src/data/darbarCharanSevaData.ts',
      'src/data/darbarMantraVibhagData.ts',
      'src/components/StotraSangrahView.tsx',
    ];
    for (const rel of checkedFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.ok(!content.includes('sourcePdfUrl'), `${rel} must not contain sourcePdfUrl`);
      assert.ok(!content.includes('Original Scan (PDF)'), `${rel} must not contain Original Scan (PDF)`);
      assert.ok(!content.includes('DARBAR_STOTRA_PDF_URLS'), `${rel} must not contain DARBAR_STOTRA_PDF_URLS`);
      assert.ok(!content.includes('/assets/aistudio/'), `${rel} must not link /assets/aistudio/`);
    }

    // Donation Acknowledgement PDF generator remains intact
    const donationPdfSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationPdfGenerator.ts'), 'utf8');
    assert.ok(donationPdfSrc.length > 0, 'Donation PDF generator must remain intact');

    // Public social service data must not contain news references, dates, or outdated stats
    const socialDataSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/kendraSocialServicesData.ts'), 'utf8');
    for (const banned of ['Sakal', 'esakal', '35,000', '24 November 2023', 'June 2023', '18 hospitals', '18+']) {
      assert.ok(!socialDataSrc.includes(banned), `kendraSocialServicesData.ts must not expose "${banned}" in public UI`);
    }
    assert.equal(Object.keys(KENDRA_SOCIAL_SERVICES).length, 4);
  });

  it('renders 7-service Nitya Seva home, flat 49-mantra Mantra Vibhag reader, Aarti & Charan Seva, and 8-service Kendra with all 4 social services in MR & EN', () => {
    const sevaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/NityaSevaView.tsx'), 'utf8');
    assert.ok(!sevaSrc.includes('agnihotra'), 'Agnihotra must be removed from visible Nitya Seva UI');
    assert.ok(sevaSrc.includes("id: 'charan_seva'"), 'Charan Seva must be wired in Nitya Seva');
    assert.ok(sevaSrc.includes("id: 'mantra_vibhag'"), 'Mantra Vibhag must be wired in Nitya Seva');
    assert.ok(sevaSrc.includes('grid-cols-2'), 'Balanced 2-column Nitya Seva grid preserved');

    const origWindow = (globalThis as Record<string, unknown>).window;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      for (const lang of ['mr', 'en'] as const) {
        mem.setItem('swami_app_lang', lang);
        const homeHtml = renderToStaticMarkup(
          React.createElement(LanguageProvider, null, React.createElement(NityaSevaView))
        );
        assert.ok(homeHtml.includes(lang === 'mr' ? 'चरण सेवा' : 'Charan Seva'));
        assert.ok(homeHtml.includes(lang === 'mr' ? 'मंत्र विभाग' : 'Mantra Vibhag'));
        assert.ok(homeHtml.includes(lang === 'mr' ? '४९ मूळ मंत्र' : '49 sacred mantras'));
        assert.ok(!homeHtml.includes('६ संग्रह'), 'Nitya Seva must not mention artificial 6-collection grouping');
        assert.ok(!homeHtml.includes(lang === 'mr' ? 'अग्निहोत्र' : 'Agnihotra'));
        assert.ok(homeHtml.includes(lang === 'mr' ? '२५ दिव्य स्तोत्रे' : '25 sacred texts'));

        const mantraHtml = renderToStaticMarkup(
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(NityaSevaView, { initialTab: 'mantra_vibhag' })
          )
        );
        assert.ok(mantraHtml.includes('श्री स्वामी समर्थ महाराजांचा मंत्र'));
        assert.ok(mantraHtml.includes('गायत्री मंत्र'));
        assert.ok(mantraHtml.includes('स्वसंरक्षण मंत्र'));
        assert.ok(mantraHtml.includes('type="search"'), 'Mantra Vibhag must offer quick search');
        assert.ok(mantraHtml.includes(lang === 'mr' ? 'सूची' : 'Index'), 'Mantra Vibhag must include individual mantra index');
        assert.ok(!mantraHtml.includes('.pdf'), 'Mantra Vibhag reader must not render any PDF link');
        assert.ok(!mantraHtml.includes('Daily &amp; Gayatri'), 'Mantra Vibhag must not render artificial groupings');
        assert.ok(!mantraHtml.includes('Health &amp; Relief'), 'Mantra Vibhag must not render artificial groupings');
        assert.ok(!mantraHtml.includes('Memory, Marriage &amp; Prosperity'), 'Mantra Vibhag must not render artificial groupings');

        const aartiHtml = renderToStaticMarkup(
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(NityaSevaView, { initialTab: 'aarti' })
          )
        );
        assert.ok(aartiHtml.includes('जय जय स्वामी समर्था'), 'Existing Swami Aarti must be preserved');
        assert.ok(aartiHtml.includes(lang === 'mr' ? 'भूपाळी' : 'Bhupali'));
        assert.ok(aartiHtml.includes(lang === 'mr' ? 'सकाळी ८ वाजताच्या आरत्या' : '8:00 AM Morning Aartis'));
        assert.ok(aartiHtml.includes(lang === 'mr' ? 'सकाळी १०:३० वाजताची नैवेद्य आरती' : '10:30 AM Naivedya'));
        assert.ok(!aartiHtml.includes('.pdf'), 'Aarti reader must not render any PDF link');

        const charanHtml = renderToStaticMarkup(
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(NityaSevaView, { initialTab: 'charan_seva' })
          )
        );
        assert.ok(charanHtml.includes('प्रदक्षिणा १ ली'));
        assert.ok(charanHtml.includes('श्रीगुरु पादुकाष्टक'));
        assert.ok(charanHtml.includes('शेवट गोड करी'));
        assert.ok(charanHtml.includes(lang === 'mr' ? 'अनुक्रमणिका' : 'Index'), 'Charan Seva reader must include section quick-jump index');
        assert.ok(!charanHtml.includes('.pdf'), 'Charan Seva reader must not render any PDF link');

        const kendraHtml = renderToStaticMarkup(
          React.createElement(LanguageProvider, null, React.createElement(MuhuratAndSevaMargView))
        );
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'देणगी सेवा' : 'Donation Seva'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'कृपासिंधू अभ्यासिका' : 'Krupasindhu Abhyasika'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'गोसेवा' : 'Goseva'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'आरोग्य मंदिर' : 'Arogya Mandir'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'अन्नछत्र व भक्तनिवास' : 'Annachhatra &amp; Bhakt Niwas'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'रुग्ण अन्नदान सेवा' : 'Hospital Patient Food Seva'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'सेवा दरबार माहिती' : 'Seva Darbar Info'));
        assert.ok(kendraHtml.includes(lang === 'mr' ? 'दरबार दर्शन गॅलरी' : 'Photo Gallery'));
        assert.ok(!kendraHtml.includes(lang === 'mr' ? 'शुभ मुहूर्त व सेवा मार्ग' : 'Shubh Muhurat'));

        for (const socialId of ['goseva', 'arogya_mandir', 'annachhatra_bhaktniwas', 'rugn_annadan'] as const) {
          const detailHtml = renderToStaticMarkup(
            React.createElement(
              LanguageProvider,
              null,
              React.createElement(MuhuratAndSevaMargView, { initialTab: socialId })
            )
          );
          const expectedTitle = lang === 'mr' ? KENDRA_SOCIAL_SERVICES[socialId].titleMr : KENDRA_SOCIAL_SERVICES[socialId].titleEn;
          assert.ok(detailHtml.includes(expectedTitle.replace(/&/g, '&amp;')), `Missing title for ${socialId}`);
          assert.ok(detailHtml.includes('tel:+91'), `Missing Darbar contact link in ${socialId}`);
          assert.ok(detailHtml.includes(OFFICIAL_DARBAR_INSTAGRAM_URL), `Missing official Darbar Instagram link in ${socialId}`);
          for (const banned of ['Sakal', 'esakal', '35,000', '24 November 2023', 'June 2023', '18 hospitals']) {
            assert.ok(!detailHtml.includes(banned), `Public ${socialId} view must not display "${banned}"`);
          }
        }
      }
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });
});

// ============================================================================
// 26. M05-R3 — SCHEDULED NOTIFICATIONS, OFFLINE GALLERY & OFFICIAL INSTAGRAM
// ============================================================================
describe('M05-R3 Notification Reliability, Offline Gallery Notice & Official Instagram', () => {
  it('validates HH:MM safely and atomically claims expired custom timers exactly once without silent loss', () => {
    assert.deepEqual(parseTimeHHMM('05:30'), { hour: 5, minute: 30, normalized: '05:30' });
    assert.deepEqual(parseTimeHHMM('6:05'), { hour: 6, minute: 5, normalized: '06:05' });
    assert.deepEqual(parseTimeHHMM('25:99'), { hour: 6, minute: 0, normalized: '06:00' });
    assert.deepEqual(parseTimeHHMM('bad'), { hour: 6, minute: 0, normalized: '06:00' });

    const origWindow = (globalThis as Record<string, unknown>).window;
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const storage = createMemoryStorage();
    (globalThis as Record<string, unknown>).window = {};
    (globalThis as Record<string, unknown>).localStorage = storage;

    try {
      const expiredTs = Date.now() - 5_000;
      saveCustomTimerState({
        active: true,
        targetTimestamp: expiredTs,
        totalMinutes: 15,
        purpose: 'japa',
        soundEnabled: true,
      });

      // getCustomTimerState must NOT silently delete an expired active timer before catch-up fires
      const preserved = getCustomTimerState();
      assert.ok(preserved && preserved.targetTimestamp === expiredTs, 'Expired active timer must remain until claimed');

      // First claim returns timer and removes it; second claim returns null (prevents duplicates)
      const firstClaim = claimExpiredCustomTimer(Date.now());
      assert.ok(firstClaim && firstClaim.purpose === 'japa');
      assert.equal(claimExpiredCustomTimer(Date.now()), null);
      assert.equal(getCustomTimerState(), null);
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });

  it('wires global lifecycle listeners, non-prompting background checks, offline gallery notice, and clean official Darbar Instagram URL', () => {
    const notifSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/notificationService.ts'), 'utf8');
    assert.ok(notifSrc.includes('visibilitychange'));
    assert.ok(notifSrc.includes('pageshow'));
    assert.ok(notifSrc.includes("sendDailyNotification(undefined, lang, settings.soundEnabled, false)"));
    assert.ok(notifSrc.includes('if (delivered) {'), 'Must only record lastNotifiedDate after successful delivery');
    assert.ok(notifSrc.includes('swami-custom-timer-completed'));

    const swSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/sw-custom.js'), 'utf8');
    assert.ok(swSrc.includes('/^(\\d{1,2}):(\\d{2})$/'), 'sw-custom.js must validate HH:MM strictly');

    const gallerySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TempleGalleryView.tsx'), 'utf8');
    assert.ok(gallerySrc.includes('!network.isOnline') && gallerySrc.includes('Offline mode: live Google Photos sync is paused'));

    assert.equal(OFFICIAL_DARBAR_INSTAGRAM_URL, 'https://www.instagram.com/shree_swami_samarth_darbar_jsp/');
    assert.equal(OFFICIAL_DARBAR_INSTAGRAM_HANDLE, '@shree_swami_samarth_darbar_jsp');
    assert.ok(!OFFICIAL_DARBAR_INSTAGRAM_URL.includes('fqnt='), 'Tracking query param must be stripped');
    assert.equal(ABHYASIKA_INFO.instagramUrl, 'https://www.instagram.com/krupasindhu_library_jaysingpur/');

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('OFFICIAL_DARBAR_INSTAGRAM_URL'));
    assert.ok(!appSrc.includes('GURUPITH_INFO.instagramUrl'));
  });
});

describe('M05-R4 Authentic Digital Rudraksha Japa Mala', () => {
  it('renders 108 individual counting beads, top Meru bead, quarter markers, and distinct bead states across MR & EN', () => {
    const countBeadUses = (html: string, id: string): number =>
      (html.match(new RegExp(`href="#${id}"`, 'g')) || []).length;

    const zeroHtml = renderToStaticMarkup(
      React.createElement(RudrakshaJapaMala, {
        japaCount: 0,
        beadPulseCount: 0,
        showCelebration: false,
        language: 'mr',
        tapLabel: 'नामस्मरण',
        targetLabel: 'लक्ष्य: १०८',
        progressPercentage: 0,
        onChant: () => {},
      })
    );
    assert.equal(countBeadUses(zeroHtml, 'bead-remaining'), 108, 'At 0, all 108 Rudraksha beads must be remaining');
    assert.equal(countBeadUses(zeroHtml, 'bead-completed'), 0, 'At 0, zero beads should be completed');
    assert.ok(!zeroHtml.includes('mala-bead-settle'), 'At 0, no counting bead is active yet');
    assert.ok(zeroHtml.includes('मेरू') && zeroHtml.includes('नामस्मरण'), 'Marathi Mala should show Meru & नामस्मरण');
    assert.ok(zeroHtml.includes('>27<') && zeroHtml.includes('>54<') && zeroHtml.includes('>81<'));
    assert.ok(zeroHtml.includes('aria-label="नामस्मरण करा, सद्य संख्या 0 पैकी १०८"'));

    const midHtml = renderToStaticMarkup(
      React.createElement(RudrakshaJapaMala, {
        japaCount: 42,
        beadPulseCount: 42,
        showCelebration: false,
        language: 'en',
        tapLabel: 'Sacred Chanting',
        targetLabel: 'Goal: 108',
        progressPercentage: 39,
        onChant: () => {},
      })
    );
    assert.equal(countBeadUses(midHtml, 'bead-completed'), 41, 'Beads 1..41 completed via #bead-completed');
    assert.equal(countBeadUses(midHtml, 'bead-remaining'), 66, 'Beads 43..108 remaining via #bead-remaining');
    assert.ok(midHtml.includes('mala-bead-settle'), 'Bead 42 must render as elevated active bead');
    assert.ok(midHtml.includes('mala-ring-ripple'), 'Chant tap must render subtle ripple');
    assert.ok(midHtml.includes('Meru') && midHtml.includes('Sacred Chanting') && midHtml.includes('>42<'));

    const endHtml = renderToStaticMarkup(
      React.createElement(RudrakshaJapaMala, {
        japaCount: 107,
        beadPulseCount: 107,
        showCelebration: false,
        language: 'mr',
        tapLabel: 'नामस्मरण',
        targetLabel: 'लक्ष्य: १०८',
        progressPercentage: 99,
        onChant: () => {},
      })
    );
    assert.equal(countBeadUses(endHtml, 'bead-completed'), 106);
    assert.equal(countBeadUses(endHtml, 'bead-remaining'), 1);
    assert.ok(endHtml.includes('mala-bead-settle'));

    const celebrationHtml = renderToStaticMarkup(
      React.createElement(RudrakshaJapaMala, {
        japaCount: 0,
        beadPulseCount: 108,
        showCelebration: true,
        language: 'en',
        tapLabel: 'Sacred Chanting',
        targetLabel: 'Goal: 108',
        progressPercentage: 0,
        onChant: () => {},
      })
    );
    assert.ok(celebrationHtml.includes('mala-meru-halo'), 'Meru halo must softly illuminate at Mala completion');
  });

  it('handles rapid 250-chant sequence, 108-boundary Undo safety, vibration prefs, reduced motion, and NityaSevaView MR/EN integration', () => {
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };

    try {
      // Rapid consecutive counting across 2 full Malas + 34 chants (zero missed/duplicate counts)
      let count = 0;
      let malas = 0;
      let undoable108 = false;
      let completedEvents = 0;
      for (let i = 0; i < 250; i++) {
        const next = computeJapaIncrement(count, malas);
        count = next.japaCount;
        malas = next.totalMalas;
        undoable108 = next.lastCompletedMalaUndoable;
        if (next.completedMala) completedEvents += 1;
      }
      assert.equal(completedEvents, 2);
      assert.equal(malas, 2);
      assert.equal(count, 34);
      assert.equal(undoable108, false);

      // Exact 108th boundary Undo restores 107 & decrements totalMalas only when just completed
      const at108 = computeJapaIncrement(107, 3);
      assert.equal(at108.japaCount, 0);
      assert.equal(at108.totalMalas, 4);
      assert.equal(at108.lastCompletedMalaUndoable, true);

      const undo108 = computeJapaUndo(at108.japaCount, at108.totalMalas, at108.lastCompletedMalaUndoable);
      assert.equal(undo108.applied, true);
      assert.equal(undo108.revertedMala, true);
      assert.equal(undo108.japaCount, 107);
      assert.equal(undo108.totalMalas, 3);
      assert.equal(undo108.lastCompletedMalaUndoable, false);

      // Undo must NEVER corrupt already-completed Malas once flag is false
      const safeNoOp = computeJapaUndo(0, 3, false);
      assert.equal(safeNoOp.applied, false);
      assert.equal(safeNoOp.totalMalas, 3);

      // Vibration preference persistence round-trip
      saveJapaFeedbackPrefs({ vibrate: false });
      assert.equal(mem.getItem(JAPA_FEEDBACK_PREFS_KEY), '{"vibrate":false}');
      assert.deepEqual(loadJapaFeedbackPrefs(), { vibrate: false });
      saveJapaFeedbackPrefs({ vibrate: true });
      assert.deepEqual(loadJapaFeedbackPrefs(), { vibrate: true });

      // Full NityaSevaView integration check with restored state in Marathi & English
      mem.setItem(JAPA_COUNT_KEY, '63');
      mem.setItem(TOTAL_MALAS_KEY, '5');
      const mrView = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(NityaSevaView, { initialTab: 'japa' }))
      );
      assert.ok(mrView.includes('॥ श्री स्वामी समर्थ ॥'));
      assert.ok(mrView.includes('नामस्मरण') && mrView.includes('मेरू'));
      assert.ok(mrView.includes('पूर्ण') && mrView.includes('सद्य') && mrView.includes('बाकी'));
      assert.ok(mrView.includes('पूर्ववत') && mrView.includes('कंपन') && mrView.includes('रिसेट'));
      assert.ok(mrView.includes('63') && mrView.includes('5'));

      const enView = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          { initialLanguage: 'en' } as unknown as React.ComponentProps<typeof LanguageProvider>,
          React.createElement(NityaSevaView, { initialTab: 'japa' })
        )
      );
      assert.ok(enView.includes('॥ श्री स्वामी समर्थ ॥'));

      // Reduced-motion & compositor-only CSS rules verified
      const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
      assert.ok(css.includes('.mala-ring-ripple') && css.includes('.mala-bead-settle') && css.includes('.mala-meru-halo'));
      assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });
});

describe('M05-R8 Activated Official Donation Workflow, Wrong-Beneficiary Guard & Featured Kendra Card', () => {
  it('activates production PDF workflow with plain official QR, removes obsolete lock messages, rejects wrong beneficiaries, and highlights Donation Seva', () => {
    assert.equal(DARBAR_OFFICIAL_UPI_ID, 'Getepay.gvi.SB0354302@vvsbbank');
    assert.equal(
      DARBAR_OFFICIAL_UPI_PAYLOAD,
      'upi://pay?pa=Getepay.gvi.SB0354302@vvsbbank&pn=Getepay.gvi.SB0354302@vvsbbank'
    );
    assert.equal(DONATION_OFFICIAL_CONFIG.officialQrEnabled, true);
    assert.equal(DONATION_OFFICIAL_CONFIG.officialBeneficiaryName, 'Shri Swami Samarth Seva Darbar, Jaysingpur');
    assert.equal(DONATION_OFFICIAL_CONFIG.officialQrAssetPath, DARBAR_QR_PLAIN_ASSET_PATH);
    assert.equal(DONATION_OFFICIAL_CONFIG.officialUpiDisplay, 'Getepay.gvi.SB0354302@vvsbbank');
    assert.equal(isOfficialDonationEnabled(DONATION_OFFICIAL_CONFIG), true);

    const prodGate = canRunDonationWorkflow({ isDevBuild: false, testQrSessionActive: false });
    assert.equal(prodGate.allowed, true);
    assert.equal(prodGate.mode, 'official');

    // Valid isolated screenshot-to-validation pass (official mode enabled)
    const validDarbarValidation = validateDonorSubmission({
      donorName: 'Shri Bhakt',
      city: 'Jaysingpur',
      ocrResult: {
        status: 'ready',
        data: {
          amount: 501,
          upiRef: '432112345678',
          paymentDate: '22 Dec 2026',
          paymentTime: '11:05 AM',
          paymentDateTime: '22 Dec 2026, 11:05 AM',
          beneficiaryName: 'Shree Swami Samarth Seva Darbar',
        },
      },
      isDevBuild: false,
      testQrSessionActive: false,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });
    assert.equal(validDarbarValidation.valid, true);
    if (validDarbarValidation.valid) {
      assert.equal(validDarbarValidation.mode, 'official');
    }

    // Null/unreadable beneficiary still allowed (avoids false rejection)
    const nullPayeeValidation = validateDonorSubmission({
      donorName: 'Shri Bhakt',
      city: 'Jaysingpur',
      ocrResult: {
        status: 'ready',
        data: {
          amount: 501,
          upiRef: '432112345678',
          paymentDate: '22 Dec 2026',
          paymentTime: '11:05 AM',
          paymentDateTime: '22 Dec 2026, 11:05 AM',
          beneficiaryName: null,
        },
      },
      isDevBuild: false,
      testQrSessionActive: false,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });
    assert.equal(nullPayeeValidation.valid, true);

    // Identifiable unrelated wrong beneficiary is rejected
    const wrongPayeeValidation = validateDonorSubmission({
      donorName: 'Shri Bhakt',
      city: 'Jaysingpur',
      ocrResult: {
        status: 'ready',
        data: {
          amount: 501,
          upiRef: '432112345678',
          paymentDate: '22 Dec 2026',
          paymentTime: '11:05 AM',
          paymentDateTime: '22 Dec 2026, 11:05 AM',
          beneficiaryName: 'Rahul Sharma',
        },
      },
      isDevBuild: false,
      testQrSessionActive: false,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });
    assert.equal(wrongPayeeValidation.valid, false);
    if (!wrongPayeeValidation.valid) {
      assert.ok(wrongPayeeValidation.errors.includes('wrong_beneficiary'));
    }

    // Plain QR exists; branded QR asset is removed
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public', DARBAR_QR_PLAIN_ASSET_PATH.replace(/^\//, ''))));
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), 'public/assets/donation/darbar-official-qr-branded.png')),
      false,
      'Rejected branded QR asset must be removed'
    );

    // DonationView source checks: no branded toggle, no personal test QR, no obsolete approval lock copy
    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(!donationSrc.includes('darbar-official-qr-branded'));
    assert.ok(!donationSrc.includes('qrVariant'));
    assert.ok(!donationSrc.includes('ब्रँडेड QR'));
    assert.ok(!donationSrc.includes('Branded QR'));
    assert.ok(!donationSrc.includes('Beneficiary Confirmation Pending'));
    assert.ok(!donationSrc.includes('लाभार्थी पुष्टी प्रलंबित'));
    assert.ok(!donationSrc.includes('PDF Acknowledgement Unlocks After Beneficiary Approval'));
    assert.ok(!donationSrc.includes('dev-test-qr-picker'));
    assert.ok(!donationSrc.includes('TEST QR — DO NOT PAY'));
    assert.ok(!donationSrc.includes('handleSelectDevTestQr'));
    assert.ok(donationSrc.includes('DARBAR_QR_PLAIN_ASSET_PATH'));
    assert.ok(donationSrc.includes('DARBAR_OFFICIAL_UPI_ID'));
    assert.ok(donationSrc.includes('showQrZoomModal'));
    assert.ok(donationSrc.includes('handleCopyUpiId'));
    assert.ok(donationSrc.includes('cancelInFlightOcr()'));
    assert.ok(donationSrc.includes('wrong_beneficiary'));
    assert.ok(donationSrc.includes('15000'));
    assert.ok(donationSrc.includes('previewDialogRef') && donationSrc.includes('screenshotDialogRef') && donationSrc.includes('qrZoomDialogRef'));
    assert.ok(donationSrc.includes('id="ack-amount-ro"') && donationSrc.includes('readOnly'));

    // SSR renders plain QR, visible upload input, UPI ID & zero pending-lock text in MR & EN
    const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
    const origWindow = (globalThis as Record<string, unknown>).window;
    const mem = createMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { localStorage: mem };
    try {
      const mrHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(DonationView))
      );
      assert.ok(mrHtml.includes(DARBAR_QR_PLAIN_ASSET_PATH), 'Plain original official QR must render by default');
      assert.ok(!mrHtml.includes('darbar-official-qr-branded'));
      assert.ok(!mrHtml.includes('ब्रँडेड QR') && !mrHtml.includes('साधा मूळ QR'));
      assert.ok(mrHtml.includes('Getepay.gvi.SB0354302@vvsbbank'));
      assert.ok(mrHtml.includes('QR मोठा पहा'));
      assert.ok(mrHtml.includes('id="donation-screenshot-input"'), 'Screenshot upload entry point must be visible by default');
      assert.ok(!mrHtml.includes('लाभार्थी पुष्टी प्रलंबित'));
      assert.ok(!mrHtml.includes('TEST QR'));

      mem.setItem('swami_app_lang', 'en');
      const enHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(DonationView))
      );
      assert.ok(enHtml.includes(DARBAR_QR_PLAIN_ASSET_PATH));
      assert.ok(enHtml.includes('Enlarge QR'));
      assert.ok(enHtml.includes('id="donation-screenshot-input"'));
      assert.ok(!enHtml.includes('Beneficiary Confirmation Pending'));

      // Kendra home renders Donation Seva as the first full-width featured horizontal card
      mem.setItem('swami_app_lang', 'mr');
      const kendraHtml = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(MuhuratAndSevaMargView))
      );
      assert.ok(kendraHtml.includes('col-span-2'));
      assert.ok(kendraHtml.includes('देणगी सेवा'));
      assert.ok(kendraHtml.indexOf('देणगी सेवा') < kendraHtml.indexOf('कृपासिंधू अभ्यासिका'));
    } finally {
      (globalThis as Record<string, unknown>).window = origWindow;
      (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    }
  });
});

// ============================================================================
// Suite 29: App-Wide LIFO Back/Close & Browser/Android History Stack
// ============================================================================
describe('Navigation Audit: LIFO Back stack, deduplication, safe exit & view wiring', () => {
  it('dismisses nested layers strictly in LIFO order (tab -> subview -> dialog -> nested dialog) with zero duplicates', async () => {
    const origWindow = (globalThis as Record<string, unknown>).window;
    const listeners = new Map<string, Array<() => void>>();
    const historyStack: Array<unknown> = [{ initial: true }];
    let historyIndex = 0;

    const mockWindow = {
      history: {
        get state() {
          return historyStack[historyIndex];
        },
        replaceState(state: unknown) {
          historyStack[historyIndex] = state;
        },
        pushState(state: unknown) {
          historyStack.splice(historyIndex + 1);
          historyStack.push(state);
          historyIndex = historyStack.length - 1;
        },
        back() {
          if (historyIndex > 0) {
            historyIndex -= 1;
            const cbs = listeners.get('popstate') ?? [];
            cbs.forEach(fn => fn());
          }
        },
      },
      addEventListener(event: string, cb: () => void) {
        const list = listeners.get(event) ?? [];
        list.push(cb);
        listeners.set(event, list);
      },
      removeEventListener(event: string, cb: () => void) {
        const list = (listeners.get(event) ?? []).filter(fn => fn !== cb);
        listeners.set(event, list);
      },
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    };

    const firePopState = () => {
      const cbs = listeners.get('popstate') ?? [];
      cbs.forEach(fn => fn());
    };

    (globalThis as Record<string, unknown>).window = mockWindow;
    const controller = createBackNavigationController();
    try {
      const dismissed: string[] = [];

      // Stack: tab -> subview -> dialog -> nested dialog
      controller.register('main-tab', 'tab', () => dismissed.push('main-tab'));
      controller.register('kendra-subview', 'subview', () => dismissed.push('kendra-subview'));
      controller.register('day-details', 'dialog', () => dismissed.push('day-details'));
      controller.register('datta-poster', 'dialog', () => dismissed.push('datta-poster'));

      // Re-registering an existing active ID must NOT push duplicate history entries
      const depthBeforeDup = historyStack.length;
      controller.register('datta-poster', 'dialog', () => dismissed.push('datta-poster-updated'));
      assert.equal(historyStack.length, depthBeforeDup, 'Duplicate ID must not create extra history entry');
      assert.equal(controller.getStackSnapshot().length, 4);

      // Pop 1: nested poster dialog first
      firePopState();
      assert.deepEqual(dismissed, ['datta-poster-updated']);
      assert.equal(controller.getStackSnapshot().length, 3);

      // Pop 2: parent day-details dialog
      firePopState();
      assert.deepEqual(dismissed, ['datta-poster-updated', 'day-details']);
      assert.equal(controller.getStackSnapshot().length, 2);

      // Pop 3: subview before main tab
      firePopState();
      assert.deepEqual(dismissed, ['datta-poster-updated', 'day-details', 'kendra-subview']);
      assert.equal(controller.getStackSnapshot().length, 1);

      // Pop 4: secondary tab back to Calendar home
      firePopState();
      assert.deepEqual(dismissed, [
        'datta-poster-updated',
        'day-details',
        'kendra-subview',
        'main-tab',
      ]);
      assert.equal(controller.getStackSnapshot().length, 0);

      // Pop 5 on empty stack: safe no-op (allows normal browser/app exit)
      firePopState();
      assert.equal(dismissed.length, 4);

      // Throwing onDismiss must not crash navigation
      controller.register('bad-layer', 'dialog', () => {
        throw new Error('boom');
      });
      assert.doesNotThrow(() => firePopState());
      assert.equal(controller.getStackSnapshot().length, 0);
    } finally {
      controller.dispose();
      controller.resetForTests();
      (globalThis as Record<string, unknown>).window = origWindow;
    }
  });

  it('wires useBackLayer across shared dialog hook, App shell, nested dialogs, Nitya Seva, Kendra, and Saramrut', () => {
    const expectedFiles: Array<{ rel: string; marker: string }> = [
      { rel: 'src/hooks/useDialogA11y.ts', marker: 'useBackLayer(' },
      { rel: 'src/App.tsx', marker: "useBackLayer(activeTab !== 'calendar', 'main-tab'" },
      { rel: 'src/components/DayDetailsModal.tsx', marker: "useBackLayer(Boolean(day), 'day-details'" },
      { rel: 'src/components/NityaSevaView.tsx', marker: "useBackLayer(activeTab !== 'home', 'nitya-seva-subview'" },
      { rel: 'src/components/MuhuratAndSevaMargView.tsx', marker: "useBackLayer(activeView !== 'home', 'kendra-subview'" },
      { rel: 'src/components/SaramrutView.tsx', marker: "useBackLayer(activeAdhyayId !== null, 'saramrut-adhyay'" },
    ];
    for (const { rel, marker } of expectedFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.ok(content.includes(marker), `${rel} must wire ${marker}`);
    }
  });
});

describe('Master Prompt 038: Google Pay Dark-Mode OCR Compatibility (Synthetic Fixtures)', () => {
  it('extracts all 4 mandatory fields when Pay again / date separates a centered hero amount from Completed', () => {
    // 1. Explicit ₹ on Google Pay dark-mode layout
    const explicitGpay = parseDonationOcrText([
      'To Synthetic Coffee Shop',
      'synthetic@okaxis',
      '₹240',
      'Pay again',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(explicitGpay.status, 'ready');
    if (explicitGpay.status === 'ready') {
      assert.equal(explicitGpay.data.amount, 240);
      assert.equal(explicitGpay.data.upiRef, '123456789012');
      assert.equal(explicitGpay.data.paymentDate, '14 November 2026');
      assert.equal(explicitGpay.data.paymentTime, '7:15 PM');
      assert.equal(explicitGpay.data.beneficiaryName, 'Synthetic Coffee Shop');
      assert.equal(explicitGpay.amountMeta?.explicitCurrency, true);
    }

    // 2. Dropped ₹ glyph leaving bare whole-rupee integer above "Pay again" + "Completed"
    const droppedRupeeGpay = parseDonationOcrText([
      'To Synthetic Book Store',
      '240',
      'Pay again',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(droppedRupeeGpay.status, 'ready');
    if (droppedRupeeGpay.status === 'ready') {
      assert.equal(droppedRupeeGpay.data.amount, 240);
      assert.equal(droppedRupeeGpay.data.upiRef, '123456789012');
      assert.equal(droppedRupeeGpay.data.paymentDate, '14 November 2026');
      assert.equal(droppedRupeeGpay.data.paymentTime, '7:15 PM');
      assert.equal(droppedRupeeGpay.amountMeta?.needsGlyphVerification, true);
    }

    // 3. Misread leading ₹ glyph variants (F / Z / T) above "Pay again" + "Completed"
    for (const prefix of ['F', 'Z', 'T']) {
      const misread = parseDonationOcrText([
        'To Synthetic Tea Stall',
        `${prefix}240`,
        'Pay again',
        'Completed',
        '14 November 2026, 7:15 pm',
        'UPI transaction ID',
        '123456789012',
      ].join('\n'));
      assert.equal(misread.status, 'ready', `prefix ${prefix} must extract`);
      if (misread.status === 'ready') {
        assert.equal(misread.data.amount, 240);
        assert.equal(misread.amountMeta?.explicitCurrency, false);
        assert.equal(misread.amountMeta?.needsGlyphVerification, true);
      }
    }

    // 4. Fused ₹ read as digit ("3240") reconciled safely when isolated crop confirms ₹ -> 240
    const fusedPass = parseDonationOcrText([
      'To Synthetic Bakery',
      '3240',
      'Pay again',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(fusedPass.status, 'ready');
    const cropResolved = reconcileDonationOcrPasses([fusedPass], { value: 240, replacedRawValue: 3240 });
    assert.equal(cropResolved.status, 'ready');
    if (cropResolved.status === 'ready') {
      assert.equal(cropResolved.data.amount, 240);
      assert.equal(cropResolved.amountMeta?.cropVerifiedCurrency, true);
    }
  });

  it('rejects unrelated Google Pay beneficiary for production PDF generation even when OCR succeeds', () => {
    const unrelatedOcr = parseDonationOcrText([
      'To Synthetic Coffee Shop',
      '₹240',
      'Pay again',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(unrelatedOcr.status, 'ready');

    const validation = validateDonorSubmission({
      donorName: 'Test Devotee',
      city: 'Jaysingpur',
      ocrResult: unrelatedOcr,
      isDevBuild: false,
      testQrSessionActive: false,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });
    assert.equal(validation.valid, false);
    if (!validation.valid) {
      assert.ok(validation.errors.includes('wrong_beneficiary'));
    }
  });

  it('prevents Today/Total false beneficiary matches and keeps strict fail-closed rejection guards', () => {
    // "Today" / "Total" MUST NOT be extracted as beneficiary name via "to" prefix
    const nonPayeeWords = parseDonationOcrText([
      'Payment successful',
      'Today, 7:15 pm',
      '14 November 2026',
      'Total ₹240',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(nonPayeeWords.status, 'ready');
    if (nonPayeeWords.status === 'ready') {
      assert.equal(nonPayeeWords.data.beneficiaryName, null);
    }

    // "Pay again" WITHOUT any Completed/confirmation line must NOT accept a bare integer
    const unconfirmed = parseDonationOcrText([
      'Order summary',
      '240',
      'Pay again',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(unconfirmed.status, 'unreadable_essential');
    if (unconfirmed.status === 'unreadable_essential') {
      assert.ok(unconfirmed.missingFields.includes('amount'));
    }

    // Excluded line ("Balance") sitting between hero number and Completed must NOT match bare hero slot
    const excludedIntervening = parseDonationOcrText([
      '240',
      'Available Balance',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(excludedIntervening.status, 'unreadable_essential');

    // Conflicting amounts across dark-mode passes still fail closed with amount_conflict
    const passA = parseDonationOcrText([
      'To Synthetic Store',
      '₹240',
      'Pay again',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    const passB = parseDonationOcrText([
      'To Synthetic Store',
      '₹340',
      'Pay again',
      'Completed',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(reconcileDonationOcrPasses([passA, passB]).status, 'amount_conflict');

    // Pending / failed Google Pay dark-mode screenshot still rejected immediately
    const pendingGpay = parseDonationOcrText([
      'To Synthetic Store',
      '₹240',
      'Payment pending',
      '14 November 2026, 7:15 pm',
      'UPI transaction ID',
      '123456789012',
    ].join('\n'));
    assert.equal(pendingGpay.status, 'failed_or_pending');
  });

  it('wires dark-mode boosted contrast Pass 2, tall hero recovery strip, and adjacent prefix glyph crop box', () => {
    const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationOcrEngine.ts'), 'utf8');
    assert.ok(engineSrc.includes('boostContrast: true'));
    assert.ok(engineSrc.includes('buildInvertedBannerCanvas(canvas, 0.56, 0.14, 155)'));
    assert.ok(engineSrc.includes('clearCanvas(heroStripCanvas)'));
    assert.ok(engineSrc.includes('prevWord.bbox.x0'));
    assert.ok(engineSrc.includes('buildInvertedBannerCanvas(canvas, 0.36, 0.06)'));
    assert.ok(engineSrc.includes("softPreserve: themeKind === 'dark'"));
    assert.equal(classifyScreenshotThemeFromLumaSamples([18, 22, 24, 30, 35, 228]), 'dark');
  });

  it('excludes masked phone prefixes from amount candidates and recovers hero amount across Google Pay multi-pass trace', () => {
    // Reproduces exact multi-pass dark-mode OCR failure pattern using sanitized synthetic values
    const p1 = parseDonationOcrText([
      'To Synthetic Merchant',
      '+44 aaaaa £4321',
      'View split request',
      'Completed',
      '14 November 2026, 7:15pm',
      'UPI transaction ID',
      '111222333444',
    ].join('\n'));
    const p2 = parseDonationOcrText([
      'To Synthetic Merchant',
      '+44 bbbbb +4321',
      'View split request',
      'Completed',
      '14 November 2026, 7:15pm',
      'UPI transaction ID',
      '111222333444',
    ].join('\n'));
    const banner = parseDonationOcrText([
      'To Synthetic Merchant',
      '+44 cccc 24321',
      '325',
    ].join('\n'));
    const hero = parseDonationOcrText([
      'To Synthetic Merchant',
      '+48 dddd +4321',
      '325',
      'Completed',
      '14 November 2026, 7:15pm',
    ].join('\n'));

    // p1 & p2 must NOT nominate the country code (44) as payment amount
    assert.equal(p1.status, 'unreadable_essential');
    if (p1.status === 'unreadable_essential') assert.equal(p1.partial.amount, null);
    assert.equal(p2.status, 'unreadable_essential');
    if (p2.status === 'unreadable_essential') assert.equal(p2.partial.amount, null);
    // banner has no confirmation status -> remains safely unreadable
    assert.equal(banner.status, 'unreadable_essential');
    // hero must resolve 325 cleanly without colliding with masked phone prefix (48)
    assert.equal(hero.status, 'unreadable_essential');
    if (hero.status === 'unreadable_essential') {
      assert.equal(hero.partial.amount, 325);
      assert.deepEqual(hero.missingFields, ['upiRef']);
    }

    // Reconciled multi-pass result recovers all 4 mandatory fields cleanly
    const reconciled = reconcileDonationOcrPasses([p1, p2, banner, hero]);
    assert.equal(reconciled.status, 'ready');
    if (reconciled.status === 'ready') {
      assert.equal(reconciled.data.amount, 325);
      assert.equal(reconciled.data.upiRef, '111222333444');
      assert.equal(reconciled.data.paymentDate, '14 November 2026');
      assert.equal(reconciled.data.paymentTime, '7:15 PM');
      assert.equal(reconciled.data.beneficiaryName, 'Synthetic Merchant');
    }

    // Unrelated beneficiary must remain strictly blocked from production PDF generation
    const validation = validateDonorSubmission({
      donorName: 'Test Devotee',
      city: 'Jaysingpur',
      ocrResult: reconciled,
      isDevBuild: false,
      testQrSessionActive: false,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });
    assert.equal(validation.valid, false);
    if (!validation.valid) {
      assert.ok(validation.errors.includes('wrong_beneficiary'));
    }

    // View split request pill also lets hero amount extract directly in single pass
    const singlePassWithPill = parseDonationOcrText([
      'To Synthetic Merchant',
      '+44 ••••• •4321',
      '325',
      'View split request',
      'Completed',
      '14 November 2026, 7:15pm',
      'UPI transaction ID',
      '111222333444',
    ].join('\n'));
    assert.equal(singlePassWithPill.status, 'ready');
    if (singlePassWithPill.status === 'ready') {
      assert.equal(singlePassWithPill.data.amount, 325);
    }

    // Genuine row-prefix payment without country-code mask stays untouched (+200 is not a phone line)
    const nonPhonePlusRow = parseDonationOcrText([
      'Payment successful',
      '19 Dec 2026, 11:02 PM',
      '+200 (v] & People /',
      'UPI transaction ID',
      '111222333444',
    ].join('\n'));
    assert.equal(nonPhonePlusRow.status, 'ready');
    if (nonPhonePlusRow.status === 'ready') {
      assert.equal(nonPhonePlusRow.data.amount, 200);
      assert.equal(nonPhonePlusRow.amountMeta?.requiresPixelProof, true);
    }
  });
});

describe('Donation Acknowledgement Numbering (SwamiDarbar-DDMMYY-NNNN)', () => {
  it('parses all OCR payment date formats into DDMMYY and rejects invalid dates without system-date fallback', () => {
    assert.equal(formatPaymentDateToDDMMYY('8 December 2026'), '081226');
    assert.equal(formatPaymentDateToDDMMYY('8 Dec 2026'), '081226');
    assert.equal(formatPaymentDateToDDMMYY('19th Dec 2026'), '191226');
    assert.equal(formatPaymentDateToDDMMYY('Dec 8, 2026'), '081226');
    assert.equal(formatPaymentDateToDDMMYY('८ डिसेंबर २०२६'), '081226');
    assert.equal(formatPaymentDateToDDMMYY('08/12/2026'), '081226');
    assert.equal(formatPaymentDateToDDMMYY('2026-12-08'), '081226');
    assert.equal(formatPaymentDateToDDMMYY(undefined, '8 December 2026, 6:20 PM'), '081226');
    assert.equal(formatPaymentDateToDDMMYY('31 February 2026'), null);
    assert.equal(formatPaymentDateToDDMMYY('not a date'), null);
    assert.equal(formatDonationAckNumber('081226', 1), 'SwamiDarbar-081226-0001');
    assert.equal(formatDonationAckNumber('081226', 10000), 'SwamiDarbar-081226-10000');
    assert.deepEqual(parseDonationAckSequence('SwamiDarbar-081226-0007'), { ddmmyy: '081226', sequence: 7 });
    assert.equal(parseDonationAckSequence('ShreeSwami-081226-0007'), null);
    assert.equal(parseDonationAckSequence('SSD-20261208-ABC123'), null);
  });

  it('tracks independent daily counters starting at 0001, peeks without mutating, commits idempotently, and stores zero PII', () => {
    resetInMemoryAckCounterForTests();
    const rawMap = new Map<string, string>();
    const storage = {
      getItem: (k: string) => rawMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        rawMap.set(k, v);
      },
    };

    // Peek does NOT advance counter (safe for failed generation / previews)
    const peek1 = peekNextDonationAckNumber('8 December 2026', null, storage);
    assert.equal(peek1.ackNumber, 'SwamiDarbar-081226-0001');
    assert.equal(rawMap.size, 0);
    const peekAgain = peekNextDonationAckNumber('8 December 2026', null, storage);
    assert.equal(peekAgain.ackNumber, 'SwamiDarbar-081226-0001');

    // Commit advances counter once and is idempotent on repeated commit
    assert.equal(commitDonationAckNumber(peek1.ackNumber, storage), true);
    assert.equal(commitDonationAckNumber(peek1.ackNumber, storage), false);

    // Reload simulation: fresh peek reads persisted counter and returns 0002
    const nextSameDay = peekNextDonationAckNumber('8 December 2026', null, storage);
    assert.equal(nextSameDay.ackNumber, 'SwamiDarbar-081226-0002');
    assert.equal(commitDonationAckNumber(nextSameDay.ackNumber, storage), true);

    // Separate payment date starts independently at 0001
    const otherDay = peekNextDonationAckNumber('9 December 2026', null, storage);
    assert.equal(otherDay.ackNumber, 'SwamiDarbar-091226-0001');
    assert.equal(commitDonationAckNumber(otherDay.ackNumber, storage), true);

    // Persisted JSON contains strictly DDMMYY -> integer map (zero UTR, name, amount, or screenshot)
    const storedRaw = rawMap.get(DONATION_ACK_DAILY_SEQ_STORAGE_KEY);
    assert.ok(storedRaw);
    assert.deepEqual(JSON.parse(storedRaw!), { '081226': 2, '091226': 1 });

    // Invalid date throws instead of inventing today's date
    assert.throws(() => peekNextDonationAckNumber('invalid', null, storage));

    // Corrupt storage JSON degrades safely back to 0001 without throwing
    rawMap.set(DONATION_ACK_DAILY_SEQ_STORAGE_KEY, '{corrupt');
    assert.equal(peekNextDonationAckNumber('8 December 2026', null, storage).ackNumber, 'SwamiDarbar-081226-0001');
  });

  it('wires post-PDF commit, auto-fit box layout, independent Ref ID, provisional labeling, and reuse on re-download', () => {
    const pdfSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationPdfGenerator.ts'), 'utf8');
    assert.ok(pdfSrc.includes('peekNextDonationAckNumber(payload.paymentDate, safePaymentDateTime)'));
    assert.ok(pdfSrc.includes('while (ackNumFont > 17 && ctx.measureText(ackNumber).width > ackBoxW - 34)'));
    assert.ok(pdfSrc.includes('स्थानिक तात्पुरता क्रम (Provisional)'));
    assert.ok(pdfSrc.includes('const refIdLabel = `Ref ID: ${ackId}`;'));
    assert.ok(pdfSrc.includes('isProvisionalLocalSequence: true'));
    assert.ok(pdfSrc.includes('Acknowledgement-${ackNumber}.pdf'));
    assert.ok(!pdfSrc.includes('ShreeSwami'), 'old ShreeSwami prefix must not remain in PDF generator');
    const blobIdx = pdfSrc.indexOf("const blob = pdf.output('blob');");
    const reserveIdx = pdfSrc.indexOf('await reserveDonationAckAtomic(payload.paymentDate, safePaymentDateTime)');
    const commitIdx = pdfSrc.indexOf('await commitDonationAckAtomic(toCommit.ackNumber, toCommit.token)');
    const releaseIdx = pdfSrc.indexOf('await releaseDonationAckAtomic(toRelease.ackNumber, toRelease.token)');
    const returnIdx = pdfSrc.indexOf('return {\n      blob,');
    assert.ok(reserveIdx > 0 && reserveIdx < blobIdx, 'atomic IDB counter lease must reserve before PDF render/output');
    assert.ok(blobIdx > 0 && commitIdx > blobIdx, 'atomic IDB counter must commit strictly after pdf.output succeeds');
    assert.ok(returnIdx > commitIdx, 'atomic IDB commit must be awaited before returning GeneratedPdfResult');
    assert.ok(releaseIdx > commitIdx, 'atomic IDB lease must release in catch block if PDF generation fails');
    assert.ok(pdfSrc.includes('if (!payload.isTestSample && !payload.ackNumber?.trim() && safePaymentDateTime)'));
    assert.ok(pdfSrc.includes('DARBAR_ACK_CONSTANTS.disclaimerMr'));
    assert.ok(pdfSrc.includes('DARBAR_ACK_CONSTANTS.disclaimerEn'));

    const viewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(viewSrc.includes('if (receipt) {'));
    assert.ok(viewSrc.includes('if (pdfGeneratingRef.current) return;'));
    assert.ok(viewSrc.includes('pdfGeneratingRef.current = false;'));
    assert.ok(viewSrc.includes('receipt.ackNumber'));
    assert.ok(viewSrc.includes('receipt.ackId'));
    assert.ok(viewSrc.includes('Device-local provisional sequence'));
    assert.ok(viewSrc.includes('तात्पुरता स्थानिक क्रम'));
  });
});

describe('Monthly ₹90 Seva Contribution Reminder', () => {
  const ist = (isoDate: string) => new Date(`${isoDate}T09:00:00+05:30`);

  it('triggers strictly on 29th (Feb 28 non-leap), 1st, and 2nd with leap-year and Dec->Jan rollover', () => {
    assert.equal(isLeapYear(2026), false);
    assert.equal(isLeapYear(2028), true);
    assert.equal(SEVA_CONTRIBUTION_AMOUNT_INR, 90);

    // Regular month boundaries
    assert.equal(getMonthlySevaReminder(ist('2026-01-28')), null);
    const janAdv = getMonthlySevaReminder(ist('2026-01-29'));
    assert.equal(janAdv?.kind, 'advance');
    assert.equal(janAdv?.targetMonth, 2);
    assert.equal(janAdv?.targetYear, 2026);
    assert.equal(janAdv?.amountInr, 90);
    assert.equal(getMonthlySevaReminder(ist('2026-01-30')), null);
    assert.equal(getMonthlySevaReminder(ist('2026-01-31')), null);

    // Non-leap February (2026): 28th is advance for March
    assert.equal(getMonthlySevaReminder(ist('2026-02-27')), null);
    const feb26Adv = getMonthlySevaReminder(ist('2026-02-28'));
    assert.equal(feb26Adv?.kind, 'advance');
    assert.equal(feb26Adv?.targetMonth, 3);
    assert.equal(feb26Adv?.targetYear, 2026);
    const mar26Due = getMonthlySevaReminder(ist('2026-03-01'));
    assert.equal(mar26Due?.kind, 'due');
    assert.equal(mar26Due?.targetMonth, 3);
    assert.equal(mar26Due?.targetYear, 2026);
    const mar26Final = getMonthlySevaReminder(ist('2026-03-02'));
    assert.equal(mar26Final?.kind, 'final');
    assert.equal(mar26Final?.targetMonth, 3);
    assert.equal(mar26Final?.targetYear, 2026);
    assert.equal(getMonthlySevaReminder(ist('2026-03-03')), null);

    // Leap February (2028): 28th is null, 29th is advance for March 2028
    assert.equal(getMonthlySevaReminder(ist('2028-02-28')), null);
    const feb28Adv = getMonthlySevaReminder(ist('2028-02-29'));
    assert.equal(feb28Adv?.kind, 'advance');
    assert.equal(feb28Adv?.targetMonth, 3);
    assert.equal(feb28Adv?.targetYear, 2028);

    // Dec -> Jan year rollover
    const decAdv = getMonthlySevaReminder(ist('2026-12-29'));
    assert.equal(decAdv?.kind, 'advance');
    assert.equal(decAdv?.targetMonth, 1);
    assert.equal(decAdv?.targetYear, 2027);
    assert.equal(decAdv?.targetMonthYearEn, 'January 2027');
    assert.equal(decAdv?.targetMonthYearMr, 'जानेवारी 2027');
    assert.equal(getMonthlySevaReminder(ist('2026-12-30')), null);
    assert.equal(getMonthlySevaReminder(ist('2026-12-31')), null);
    const jan27Due = getMonthlySevaReminder(ist('2027-01-01'));
    assert.equal(jan27Due?.kind, 'due');
    assert.equal(jan27Due?.targetMonth, 1);
    assert.equal(jan27Due?.targetYear, 2027);
    const jan27Final = getMonthlySevaReminder(ist('2027-01-02'));
    assert.equal(jan27Final?.kind, 'final');
    assert.equal(jan27Final?.targetMonth, 1);
    assert.equal(jan27Final?.targetYear, 2027);

    // IST midnight boundaries (independent of UTC / device timezone)
    assert.equal(getMonthlySevaReminder(new Date('2026-11-30T18:29:59Z')), null);
    const decIstStart = getMonthlySevaReminder(new Date('2026-11-30T18:30:00Z'));
    assert.equal(decIstStart?.kind, 'due');
    assert.equal(decIstStart?.targetMonth, 12);
    assert.equal(decIstStart?.targetYear, 2026);
    const dec29IstStart = getMonthlySevaReminder(new Date('2026-12-28T18:30:00Z'));
    assert.equal(dec29IstStart?.kind, 'advance');
    assert.equal(dec29IstStart?.targetMonth, 1);
    assert.equal(dec29IstStart?.targetYear, 2027);
  });

  it('renders devotional modal in MR and EN with ₹90, target month, portrait, disclaimer, and strictly 2 buttons', () => {
    const sampleDates = [
      { d: ist('2026-12-29'), monthEn: 'January 2027', monthMr: 'जानेवारी 2027' },
      { d: ist('2027-01-01'), monthEn: 'January 2027', monthMr: 'जानेवारी 2027' },
      { d: ist('2027-01-02'), monthEn: 'January 2027', monthMr: 'जानेवारी 2027' },
    ];

    for (const s of sampleDates) {
      const info = getMonthlySevaReminder(s.d);
      assert.ok(info);
      const html = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(MonthlySevaReminderModal, {
            reminder: info,
            onDismiss: () => {},
            onContribute: () => {},
          })
        )
      );
      assert.ok(html.includes('role="dialog"'));
      assert.ok(html.includes('₹90'));
      assert.ok(html.includes('/assets/donation/swami-original-portrait.jpg'));
      assert.ok(html.includes(s.monthMr) || html.includes(s.monthEn));
      const buttonCount = (html.match(/<button\b/g) || []).length;
      assert.equal(buttonCount, 2, 'Reminder modal must contain strictly two buttons: X and Contribute Now');
    }

    const modalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MonthlySevaReminderModal.tsx'), 'utf8');
    assert.ok(modalSrc.includes('Contribute Now'));
    assert.ok(modalSrc.includes('आत्ता योगदान द्या'));
    assert.ok(modalSrc.includes('If you have already contributed, please kindly ignore this reminder.'));
    assert.ok(modalSrc.includes('आपण यापूर्वीच योगदान दिले असल्यास कृपया या सूचनेकडे दुर्लक्ष करावे.'));
    assert.ok(modalSrc.includes('DONATION_SWAMI_PORTRAIT_URL'));
    assert.ok(modalSrc.includes('useDialogA11y'));
  });

  it('shows once per fresh session after splash & non-overlapping with modals, persists no dismissal, and opens Donation QR', () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('sevaReminderCheckedRef'));
    assert.ok(appSrc.includes('showSplash ||'));
    assert.ok(appSrc.includes('isWhatsNewOpen ||'));
    assert.ok(appSrc.includes('isSearchOpen ||'));
    assert.ok(appSrc.includes('isNotificationOpen ||'));
    assert.ok(appSrc.includes('isOfflineVaultOpen ||'));
    assert.ok(appSrc.includes('selectedDay !== null'));
    assert.ok(appSrc.includes("handleTabChange('muhurat_info')"));
    assert.ok(appSrc.includes("initialTab={kendraLaunchTab ?? (kendraOpenDonation ? 'donation' : 'home')}"));
    assert.ok(appSrc.includes("swami-kendra-open-donation"));

    const reminderSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/monthlySevaReminder.ts'), 'utf8');
    assert.ok(!reminderSrc.includes('localStorage'), 'Dismissal must never be persisted to localStorage');

    const modalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MonthlySevaReminderModal.tsx'), 'utf8');
    assert.ok(!modalSrc.includes('localStorage'), 'Dismissal must never be persisted to localStorage');

    const kendraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    assert.ok(kendraSrc.includes('swami-kendra-open-donation'));
    assert.ok(kendraSrc.includes('onInitialTabConsumed'));

    // Production schedule stays strictly unchanged on 23 Dec 2026 IST and temporary dev override is removed
    assert.equal(getMonthlySevaReminder(ist('2026-12-23')), null);
    assert.ok(!appSrc.includes('TEMP_SEVA_REMINDER_TEST_DATE'));
    assert.ok(!appSrc.includes('TEMP_SEVA_REMINDER_PREVIEW_INSTANT'));
    assert.ok(!appSrc.includes('2026-12-29T09:00:00+05:30'));
  });
});

// ============================================================================
// 33. MP067 CONSOLIDATED AUDIT CORRECTIONS
// ============================================================================
describe('MP067 Consolidated Audit Corrections', () => {
  it('Item 1: rejects commercial/generic single-token beneficiaries, accepts legitimate Darbar/Getepay, flags missing as unverified provisional', () => {
    // Reject commercial payees even when containing generic words Swami / Seva / Darbar
    for (const bad of [
      'Swami Medical Store',
      'Seva Enterprises',
      'Royal Darbar Restaurant',
      'Swami General Store',
      'स्वामी जनरल स्टोअर',
      'Seva Hardware',
      'Darbar Jewellers',
      'Swami',
      'Seva',
      'Darbar',
      'Rahul Sharma',
    ]) {
      assert.equal(classifyDonationBeneficiary(bad, DONATION_OFFICIAL_CONFIG), 'wrong_beneficiary', `Expected reject for ${bad}`);
      assert.equal(isWrongBeneficiaryDetected(bad, DONATION_OFFICIAL_CONFIG), true);
    }

    // Preserve legitimate official Darbar / Getepay compatibility
    for (const good of [
      'Shri Swami Samarth Seva Darbar',
      'Shree Swami Samarth Darbar',
      'Swami Samarth Seva Darbar, Jaysingpur',
      'Getepay.gvi.SB0354302@vvsbbank',
      'GETEPAY SB0354302',
      'श्री स्वामी समर्थ सेवा दरबार जयसिंगपूर',
    ]) {
      assert.equal(classifyDonationBeneficiary(good, DONATION_OFFICIAL_CONFIG), 'official_match', `Expected match for ${good}`);
      assert.equal(isWrongBeneficiaryDetected(good, DONATION_OFFICIAL_CONFIG), false);
    }

    // Missing / unreadable / generic UI fragments -> unverified_missing provisional warning
    for (const missing of [null, undefined, '', '  ', 'UPI', 'paid', 'Verified', '---']) {
      assert.equal(classifyDonationBeneficiary(missing, DONATION_OFFICIAL_CONFIG), 'unverified_missing');
      assert.equal(isWrongBeneficiaryDetected(missing, DONATION_OFFICIAL_CONFIG), false);
    }

    const unverifiedRes = validateDonorSubmission({
      donorName: 'Shri Bhakt',
      city: 'Jaysingpur',
      ocrResult: {
        status: 'ready',
        data: {
          amount: 501,
          upiRef: '432112345678',
          paymentDate: '22 Dec 2026',
          paymentTime: '11:05 AM',
          paymentDateTime: '22 Dec 2026, 11:05 AM',
          beneficiaryName: null,
        },
      },
      isDevBuild: false,
      testQrSessionActive: false,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });
    assert.equal(unverifiedRes.valid, true);
    if (unverifiedRes.valid) {
      assert.equal(unverifiedRes.beneficiaryStatus, 'unverified_missing');
      assert.equal(unverifiedRes.beneficiaryUnverified, true);
    }

    // Verify explicit MR/EN beneficiary-unverified warnings exist in both UI and PDF generator
    const pdfSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/donationPdfGenerator.ts'), 'utf8');
    assert.ok(pdfSrc.includes('payload.beneficiaryUnverified'));
    assert.ok(pdfSrc.includes('लाभार्थ्याची पडताळणी झालेली नाही'));
    assert.ok(pdfSrc.includes('Beneficiary Unverified'));
    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(donationSrc.includes('beneficiaryUnverified: validation.beneficiaryUnverified'));
    assert.ok(donationSrc.includes('लाभार्थ्याची पडताळणी झालेली नाही'));
  });

  it('Item 2: prevents lost or duplicated completed malas across all partial storage failures and reloads', () => {
    const createFaultyStorage = (failKeys: Set<string>, failRollback = false) => {
      const data = new Map<string, string>();
      const setCount = new Map<string, number>();
      const store: Storage = {
        get length() { return data.size; },
        clear() { data.clear(); },
        getItem(k: string) { return data.has(k) ? data.get(k)! : null; },
        key(i: number) { return Array.from(data.keys())[i] ?? null; },
        removeItem(k: string) {
          if (failRollback && failKeys.has('__remove__' + k)) {
            throw Object.assign(new Error('remove failed'), { name: 'QuotaExceededError' });
          }
          data.delete(k);
        },
        setItem(k: string, v: string) {
          const n = (setCount.get(k) ?? 0) + 1;
          setCount.set(k, n);
          if (failKeys.has(k) && (!failRollback ? n === 1 : true)) {
            throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
          }
          if (failRollback && k === JAPA_COUNT_KEY && n >= 2) {
            throw Object.assign(new Error('rollback quota'), { name: 'QuotaExceededError' });
          }
          data.set(k, v);
        },
      };
      return { store, data };
    };

    // Case A: completion 107/5 -> 0/6 where saveTotalMalas throws -> rolls back legacy keys cleanly to 107/5
    {
      const { store, data } = createFaultyStorage(new Set([TOTAL_MALAS_KEY]));
      data.set(JAPA_COUNT_KEY, '107');
      data.set(TOTAL_MALAS_KEY, '5');
      const res = persistJapaTransitionAtomic({ japaCount: 107, totalMalas: 5 }, { japaCount: 0, totalMalas: 6 }, store);
      assert.equal(res.ok, false);
      assert.equal(res.rolledBack, true);
      assert.equal(res.committed, 'prev');
      const reloaded = loadJapaProgress(store);
      assert.equal(reloaded.japaCount, 107);
      assert.equal(reloaded.totalMalas, 5);
    }

    // Case B: hard crash where malas fails AND rollback of count ALSO fails -> journal recovers 0/6 on reload (zero lost mala!)
    {
      const { store, data } = createFaultyStorage(new Set([TOTAL_MALAS_KEY]), true);
      data.set(JAPA_COUNT_KEY, '107');
      data.set(TOTAL_MALAS_KEY, '5');
      const res = persistJapaTransitionAtomic({ japaCount: 107, totalMalas: 5 }, { japaCount: 0, totalMalas: 6 }, store);
      assert.equal(res.ok, false);
      assert.equal(res.committed, 'journal_pending');
      assert.ok(data.has(JAPA_STATE_JOURNAL_KEY));
      const reloaded = loadJapaProgress(store);
      assert.equal(reloaded.japaCount, 0);
      assert.equal(reloaded.totalMalas, 6);
    }

    // Case C: journal write itself fails -> neither legacy key touched
    {
      const { store, data } = createFaultyStorage(new Set([JAPA_STATE_JOURNAL_KEY]));
      data.set(JAPA_COUNT_KEY, '107');
      data.set(TOTAL_MALAS_KEY, '5');
      const res = persistJapaTransitionAtomic({ japaCount: 107, totalMalas: 5 }, { japaCount: 0, totalMalas: 6 }, store);
      assert.equal(res.ok, false);
      assert.equal(data.get(JAPA_COUNT_KEY), '107');
      assert.equal(data.get(TOTAL_MALAS_KEY), '5');
    }

    // Case D: undo 0/6 -> 107/5 where malas fails -> rolls back cleanly to 0/6 (no lost/duplicated mala)
    {
      const { store, data } = createFaultyStorage(new Set([TOTAL_MALAS_KEY]));
      data.set(JAPA_COUNT_KEY, '0');
      data.set(TOTAL_MALAS_KEY, '6');
      const res = persistJapaTransitionAtomic({ japaCount: 0, totalMalas: 6 }, { japaCount: 107, totalMalas: 5 }, store);
      assert.equal(res.ok, false);
      const reloaded = loadJapaProgress(store);
      assert.equal(reloaded.japaCount, 0);
      assert.equal(reloaded.totalMalas, 6);
    }

    // Case E: resetAll 42/9 -> 0/0 where malas fails -> rolls back cleanly to 42/9
    {
      const { store, data } = createFaultyStorage(new Set([TOTAL_MALAS_KEY]));
      data.set(JAPA_COUNT_KEY, '42');
      data.set(TOTAL_MALAS_KEY, '9');
      const res = persistJapaTransitionAtomic({ japaCount: 42, totalMalas: 9 }, { japaCount: 0, totalMalas: 0 }, store);
      assert.equal(res.ok, false);
      const reloaded = loadJapaProgress(store);
      assert.equal(reloaded.japaCount, 42);
      assert.equal(reloaded.totalMalas, 9);
    }

    // Case F: happy path commits cleanly and clears journal so legacy keys are sole truth
    {
      const { store, data } = createFaultyStorage(new Set());
      data.set(JAPA_COUNT_KEY, '107');
      data.set(TOTAL_MALAS_KEY, '5');
      const res = persistJapaTransitionAtomic({ japaCount: 107, totalMalas: 5 }, { japaCount: 0, totalMalas: 6 }, store);
      assert.equal(res.ok, true);
      assert.equal(res.committed, 'next');
      assert.equal(data.has(JAPA_STATE_JOURNAL_KEY), false);
      assert.equal(data.get(JAPA_COUNT_KEY), '0');
      assert.equal(data.get(TOTAL_MALAS_KEY), '6');
    }
  });

  it('Item 3: prevents duplicate ack numbers across concurrent same-device tabs and releases on failed PDF generation', async () => {
    resetInMemoryAckCounterForTests();
    const shared = createMemoryStorage();

    // Two concurrent reservations on the same payment date MUST receive unique sequential numbers
    const r1 = reserveDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:00 AM', shared, { token: 'tab-a' });
    const r2 = reserveDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:01 AM', shared, { token: 'tab-b' });
    assert.equal(r1.ackNumber, 'SwamiDarbar-221226-0001');
    assert.equal(r2.ackNumber, 'SwamiDarbar-221226-0002');
    assert.notEqual(r1.ackNumber, r2.ackNumber);

    // Peek respects active reservations without mutating storage
    const peeked = peekNextDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:02 AM', shared);
    assert.equal(peeked.ackNumber, 'SwamiDarbar-221226-0003');

    // Failed generation releases r2 without advancing committed sequence
    releaseDonationAckReservation(r2.ackNumber, r2.token, shared);
    assert.equal(shared.getItem(DONATION_ACK_DAILY_SEQ_STORAGE_KEY), null);

    // Committing r1 persists seq=1 and removes its lease
    assert.equal(commitDonationAckReservation(r1.ackNumber, r1.token, shared), true);
    assert.equal(commitDonationAckReservation(r1.ackNumber, r1.token, shared), false); // idempotent
    const nextAfterCommit = reserveDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:05 AM', shared, { token: 'tab-c' });
    assert.equal(nextAfterCommit.ackNumber, 'SwamiDarbar-221226-0002');
    assert.ok(shared.getItem(DONATION_ACK_RESERVATIONS_KEY));

    // withDonationAckLock executes cleanly with or without navigator.locks
    const lockedVal = await withDonationAckLock(async () => 42);
    assert.equal(lockedVal, 42);
  });

  it('Item 4: terminates late/orphaned OCR workers on cancel-during-init, timeout-during-recognize, and suppresses stale progress callbacks', async () => {
    const fakeFile = new File([new Uint8Array(32)], 'sample.png', { type: 'image/png' });
    const fakeCanvas = {
      width: 400,
      height: 400,
      getContext: () => ({
        clearRect() {},
        getImageData: () => ({ data: new Uint8ClampedArray(400 * 400 * 4).fill(255) }),
      }),
    } as unknown as HTMLCanvasElement;

    // 1. Cancel during createWorker initialization -> late worker MUST be terminated immediately
    {
      let terminatedCount = 0;
      let resolveWorker!: (w: unknown) => void;
      const progressEvents: string[] = [];
      const controller = new AbortController();

      const promise = runOnDeviceDonationOcr(fakeFile, {
        signal: controller.signal,
        onProgress: u => progressEvents.push(u.status),
        _deps: {
          decodeImage: async () => ({ canvas: fakeCanvas, width: 400, height: 400 }),
          loadTesseract: async () => ({
            OEM: { LSTM_ONLY: 1 },
            PSM: { AUTO: 3, SINGLE_LINE: 7, SINGLE_BLOCK: 6, SPARSE_TEXT: 11 },
            createWorker: () =>
              new Promise(resolve => {
                resolveWorker = resolve;
              }),
          }),
        },
      });

      await new Promise(r => setTimeout(r, 10));
      controller.abort();
      await assert.rejects(() => promise, (err: { code?: string }) => err.code === 'cancelled');

      const countBeforeLate = progressEvents.length;
      resolveWorker({
        recognize: async () => ({ data: { text: 'late stale text', blocks: [] } }),
        setParameters: async () => {},
        terminate: async () => {
          terminatedCount += 1;
        },
      });
      await new Promise(r => setTimeout(r, 20));
      assert.equal(terminatedCount, 1, 'Late worker created after abort must be terminated');
      assert.equal(progressEvents.length, countBeforeLate, 'No stale progress callbacks after abort');
    }

    // 2. Timeout during init -> rejects with timeout and terminates late worker
    {
      let terminatedCount = 0;
      let resolveWorker!: (w: unknown) => void;
      const promise = runOnDeviceDonationOcr(fakeFile, {
        timeoutMs: 25,
        _deps: {
          decodeImage: async () => ({ canvas: fakeCanvas, width: 400, height: 400 }),
          loadTesseract: async () => ({
            OEM: { LSTM_ONLY: 1 },
            PSM: { AUTO: 3, SINGLE_LINE: 7, SINGLE_BLOCK: 6, SPARSE_TEXT: 11 },
            createWorker: () =>
              new Promise(resolve => {
                resolveWorker = resolve;
              }),
          }),
        },
      });

      await assert.rejects(() => promise, (err: { code?: string }) => err.code === 'timeout');
      resolveWorker({
        recognize: async () => ({ data: { text: '', blocks: [] } }),
        setParameters: async () => {},
        terminate: async () => {
          terminatedCount += 1;
        },
      });
      await new Promise(r => setTimeout(r, 20));
      assert.equal(terminatedCount, 1, 'Late worker created after timeout must be terminated');
    }
  });

  it('Items 5, 6, 7, 8, 9: verifies exact search navigation wiring, offline OCR guidance, test script coverage, and Granth backup UI copy', () => {
    const searchSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SearchModal.tsx'), 'utf8');
    assert.ok(searchSrc.includes("{ stotraId: st.id }"));
    assert.ok(searchSrc.includes("{ mantraId: m.id }"));
    assert.ok(searchSrc.includes("{ aartiDocId: doc.id, aartiSectionIndex: sIdx }"));

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('launchDetail={sevaLaunchTarget?.detail}'));

    const sevaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/NityaSevaView.tsx'), 'utf8');
    assert.ok(sevaSrc.includes('initialStotraId={launchDetail?.stotraId}'));
    assert.ok(sevaSrc.includes('initialMantraId={launchDetail?.mantraId}'));
    assert.ok(sevaSrc.includes('initialSectionIndex={launchDetail?.aartiSectionIndex}'));

    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(donationSrc.includes('!network.isOnline'));
    assert.ok(donationSrc.includes('स्क्रीनशॉट वाचण्यासाठी (OCR) इंटरनेट कनेक्शन आवश्यक आहे'));
    assert.ok(donationSrc.includes('Internet connectivity is required for screenshot scanning (OCR)'));

    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: { test: string };
    };
    assert.ok(pkg.scripts.test.includes('src/utils/granthAndSearch.test.ts'));

    const backupCardSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PersonalBackupCard.tsx'), 'utf8');
    assert.ok(backupCardSrc.includes('दुर्गा/मल्हारी'));
    assert.ok(backupCardSrc.includes('Durga/Malhari'));

    // Item 8: CRLF-safe footer check works on simulated CRLF source
    const crlfApp = appSrc.replace(/\r?\n/g, '\r\n').replace(/\r\n/g, '\n');
    const closeIdx = crlfApp.indexOf('</Suspense>\n          </div>');
    const footerIdx = crlfApp.indexOf('<footer');
    assert.ok(closeIdx > 0 && footerIdx > closeIdx);

    const agentsSrc = fs.readFileSync(path.resolve(process.cwd(), 'AGENTS.md'), 'utf8');
    assert.ok(agentsSrc.includes('strictly read-only'));
    assert.ok(agentsSrc.includes('swami_granth_durga_completed'));
    assert.ok(agentsSrc.includes('2027 calendar'));
  });
});

describe('MP072 — Consolidated Pre-Release Corrections', () => {
  it('A: backup export recovers split-brain Japa completion and undo journal consistently without exporting internal journal key', () => {
    // 1. Interrupted completion: count rolled to 0, malas still at 1, journal has next={0,2}
    const completionStore = createMemoryStorage();
    completionStore.setItem(JAPA_COUNT_KEY, '0');
    completionStore.setItem(TOTAL_MALAS_KEY, '1');
    completionStore.setItem(
      JAPA_STATE_JOURNAL_KEY,
      JSON.stringify({ v: 1, prevCount: 107, prevMalas: 1, nextCount: 0, nextMalas: 2 })
    );
    const loadedComp = loadJapaProgress(completionStore);
    const exportedComp = exportPersonalBackup(completionStore);
    assert.equal(exportedComp.ok, true);
    if (exportedComp.ok) {
      assert.equal(exportedComp.payload.data.japa?.currentCount, loadedComp.japaCount);
      assert.equal(exportedComp.payload.data.japa?.totalMalas, loadedComp.totalMalas);
      assert.deepEqual(exportedComp.payload.data.japa, { currentCount: 0, totalMalas: 2 });
      assert.ok(!exportedComp.json.includes(JAPA_STATE_JOURNAL_KEY), 'Internal journal key must never be exported');
    }

    // 2. Interrupted undo: count still at 0, malas decremented to 1, journal has next={107,1}
    const undoStore = createMemoryStorage();
    undoStore.setItem(JAPA_COUNT_KEY, '0');
    undoStore.setItem(TOTAL_MALAS_KEY, '1');
    undoStore.setItem(
      JAPA_STATE_JOURNAL_KEY,
      JSON.stringify({ v: 1, prevCount: 0, prevMalas: 2, nextCount: 107, nextMalas: 1 })
    );
    const loadedUndo = loadJapaProgress(undoStore);
    const exportedUndo = exportPersonalBackup(undoStore);
    assert.equal(exportedUndo.ok, true);
    if (exportedUndo.ok) {
      assert.equal(exportedUndo.payload.data.japa?.currentCount, loadedUndo.japaCount);
      assert.equal(exportedUndo.payload.data.japa?.totalMalas, loadedUndo.totalMalas);
      assert.deepEqual(exportedUndo.payload.data.japa, { currentCount: 107, totalMalas: 1 });
    }
  });

  it('B: donation ack rejects blocked storage, resolves no-Web-Locks contention safely, and rejects expired/collided leases', () => {
    resetInMemoryAckCounterForTests();

    // 1. Blocked / null persistent storage fails safely instead of tab-local memory fallback
    assert.throws(
      () => reserveDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:00 AM', null, { token: 'tab-null' }),
      (err: unknown) => err instanceof Error && 'code' in err && (err as { code: string }).code === 'storage_unavailable'
    );

    const throwingStore = {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    assert.throws(
      () => reserveDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:00 AM', throwingStore, { token: 'tab-q' }),
      (err: unknown) => err instanceof Error && 'code' in err && (err as { code: string }).code === 'storage_unavailable'
    );

    // 2. Perpetual contention fails safely instead of falling back to an unverified sequence
    const contestedStore = {
      getItem(key: string) {
        if (key === DONATION_ACK_RESERVATIONS_KEY) {
          return JSON.stringify({
            '221226': [{ seq: 1, token: 'aaa-winner', expiresAt: Date.now() + 60_000 }],
          });
        }
        return null;
      },
      setItem() {
        // Simulates concurrent tab overwriting reservation slot before verify re-read
      },
    };
    assert.throws(
      () => reserveDonationAckNumber('22 Dec 2026', '22 Dec 2026, 10:00 AM', contestedStore, { token: 'zzz-loser' }),
      (err: unknown) => err instanceof Error && 'code' in err && (err as { code: string }).code === 'contention'
    );

    // 3. Expired lease followed by another tab claiming the same sequence must reject the stale commit
    const shared = createMemoryStorage();
    const baseMs = 1_766_000_000_000;
    const rA = reserveDonationAckNumber('23 Dec 2026', '23 Dec 2026, 10:00 AM', shared, {
      nowMs: baseMs,
      ttlMs: 1_000,
      token: 'tab-a-slow',
    });
    const rB = reserveDonationAckNumber('23 Dec 2026', '23 Dec 2026, 10:02 AM', shared, {
      nowMs: baseMs + 2_000, // rA expired
      ttlMs: 60_000,
      token: 'tab-b-fast',
    });
    assert.equal(rA.ackNumber, 'SwamiDarbar-231226-0001');
    assert.equal(rB.ackNumber, 'SwamiDarbar-231226-0001');
    assert.equal(
      commitDonationAckReservation(rB.ackNumber, rB.token, shared, { nowMs: baseMs + 2_500 }),
      true
    );
    assert.throws(
      () => commitDonationAckReservation(rA.ackNumber, rA.token, shared, { nowMs: baseMs + 3_000 }),
      (err: unknown) => err instanceof Error && 'code' in err && (err as { code: string }).code === 'lease_lost'
    );
    // Repeat commit by winning token remains idempotent
    assert.equal(
      commitDonationAckReservation(rB.ackNumber, rB.token, shared, { nowMs: baseMs + 3_500 }),
      false
    );
  });

  it('D, F, G & minors: verifies 2026–2028 offline failure honesty, full Rahu Kaal range, duplicate arrow fix, editorial label cleanup, and manifest lang', async () => {
    // D: When Cache Storage is unavailable, precacheCoreCalendarData must report failed and 0 cached days
    const origCaches = (globalThis as Record<string, unknown>).caches;
    delete (globalThis as Record<string, unknown>).caches;
    try {
      const failedReport = await precacheCoreCalendarData();
      assert.equal(failedReport.status, 'failed');
      assert.equal(failedReport.calendarDaysCached, 0);
      assert.ok(failedReport.missingUrls.length > 0);
    } finally {
      if (origCaches !== undefined) {
        Object.defineProperty(globalThis, 'caches', { configurable: true, value: origCaches });
      }
    }

    // D copy
    assert.ok(TRANSLATIONS.mr.precacheCalendarHint.includes('२०२६–२०२८'));
    assert.ok(TRANSLATIONS.en.precacheCalendarHint.includes('2026–2028'));
    assert.ok(TRANSLATIONS.en.precacheCalendarHint.includes('1,096'));

    // F: Search index cache cap >= 3000 to hold all 1,096 days without alternating-year thrashing
    const searchUtilSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/bilingualSearch.ts'), 'utf8');
    const capMatch = searchUtilSrc.match(/MAX_SEARCH_INDEX_CACHE\s*=\s*(\d+)/);
    assert.ok(capMatch && Number(capMatch[1]) >= 2500, 'Search index cache must hold all 3 supported years');

    // G: CalendarView Selected Day card renders full formattedRange instead of start-only
    const calSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CalendarView.tsx'), 'utf8');
    assert.ok(calSrc.includes('{previewRahu.formattedRange}'));
    assert.ok(!calSrc.includes('{previewRahu.start}'));

    // Minor #1 & #2: App.tsx English weekday & stripped duplicate arrow + E unsupported-year guard
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('ENGLISH_DAYS[todayInfo.dayData.dayOfWeek]'));
    assert.ok(appSrc.includes("t('viewDetails').replace('→', '').trim()"));
    assert.ok(appSrc.includes('todayInfo.isSupported'));

    // Minor #3: No "(Darbar — Owner confirmed)" in devotee-facing festival title
    const cal2027Src = fs.readFileSync(path.resolve(process.cwd(), 'src/data/calendar2027Data.ts'), 'utf8');
    assert.ok(!cal2027Src.includes('Owner confirmed'));

    // Minor #6: PWA manifest includes lang: 'mr'
    const viteSrc = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    assert.ok(viteSrc.includes("lang: 'mr'"));

    // C: Notification messages respect paired Bhagwat Ekadashi & Swami Special on 2027-10-26
    const oct26 = getDayByDate('2027-10-26');
    assert.ok(oct26);
    const notifMr = buildTodayNotificationMessage(oct26, 'mr');
    const notifEn = buildTodayNotificationMessage(oct26, 'en');
    assert.ok(notifMr.title.includes('श्रीपाद श्रीवल्लभ पुण्यतिथी'), 'Oct 26 notification title must show Shreepad Shreevallabh Punyatithi');
    assert.ok(notifMr.body.includes('भागवत एकादशी'));
    assert.ok(notifEn.title.includes('Shreepad Shreevallabh Punyatithi'));
    assert.ok(notifEn.body.includes('Bhagwat'));
    const jan19 = getDayByDate('2027-01-19');
    assert.ok(jan19);
    assert.ok(buildTodayNotificationMessage(jan19, 'mr').body.includes('वैष्णव परंपरेनुसार'));
    assert.ok(buildTodayNotificationMessage(jan19, 'en').body.includes('Vaishnava tradition'));
  });
});

// ---------------------------------------------------------------------------
// MP074 — Owner-Approved Targeted Safety Corrections
// ---------------------------------------------------------------------------

/**
 * Minimal serialized in-memory Fake IndexedDB matching browser readwrite
 * transaction isolation, snapshot rollback on abort/error, keyPath lookups,
 * single-field index `getAll(key)`, and blocked/failure injection.
 */
function createFakeIndexedDb(opts?: {
  failOpen?: boolean;
  blockOpen?: boolean;
  failPutAt?: (storeName: string, value: unknown, callNum: number) => boolean;
}) {
  const dbs = new Map<string, { version: number; stores: Map<string, Map<string, unknown>>; keyPaths: Map<string, string>; indexes: Map<string, Map<string, string>> }>();
  let txQueue: Promise<void> = Promise.resolve();
  let putCalls = 0;

  const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  const factory: IDBFactory = {
    open(name: string, version?: number) {
      const req: Record<string, unknown> = {
        result: undefined,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
      };
      queueMicrotask(() => {
        if (opts?.blockOpen) {
          if (typeof req.onblocked === 'function') (req.onblocked as () => void)();
          return;
        }
        if (opts?.failOpen) {
          req.error = new Error('Simulated IDB open failure');
          if (typeof req.onerror === 'function') (req.onerror as () => void)();
          return;
        }
        let dbState = dbs.get(name);
        const targetVer = version ?? (dbState?.version ?? 1);
        const needsUpgrade = !dbState || targetVer > dbState.version;
        if (!dbState) {
          dbState = { version: targetVer, stores: new Map(), keyPaths: new Map(), indexes: new Map() };
          dbs.set(name, dbState);
        } else if (needsUpgrade) {
          dbState.version = targetVer;
        }

        const makeDb = (): IDBDatabase => {
          const db = {
            name,
            version: dbState!.version,
            objectStoreNames: {
              contains: (s: string) => dbState!.stores.has(s),
            },
            createObjectStore: (s: string, options?: IDBObjectStoreParameters) => {
              const kp = typeof options?.keyPath === 'string' ? options.keyPath : 'id';
              dbState!.stores.set(s, new Map());
              dbState!.keyPaths.set(s, kp);
              dbState!.indexes.set(s, new Map());
              return {
                createIndex: (idxName: string, keyPath: string) => {
                  dbState!.indexes.get(s)!.set(idxName, keyPath);
                },
              };
            },
            close: () => {},
            transaction: (storeNames: string | string[]) => {
              const names = Array.isArray(storeNames) ? storeNames : [storeNames];
              const tx: Record<string, unknown> = {
                error: null,
                oncomplete: null,
                onabort: null,
                onerror: null,
              };
              let aborted = false;
              let pendingOps = 0;
              let finalized = false;
              let started = false;
              let snapshot = new Map<string, Map<string, unknown>>();
              let releaseQueue!: () => void;
              const prev = txQueue;
              txQueue = new Promise<void>(r => {
                releaseQueue = r;
              });

              const finalize = () => {
                if (finalized) return;
                finalized = true;
                if (aborted) {
                  for (const s of names) {
                    dbState!.stores.set(s, snapshot.get(s)!);
                  }
                  releaseQueue();
                  queueMicrotask(() => {
                    if (typeof tx.onabort === 'function') (tx.onabort as () => void)();
                  });
                } else {
                  releaseQueue();
                  queueMicrotask(() => {
                    if (typeof tx.oncomplete === 'function') (tx.oncomplete as () => void)();
                  });
                }
              };

              const ready = prev.then(() => {
                started = true;
                snapshot = new Map();
                for (const s of names) {
                  const orig = dbState!.stores.get(s) ?? new Map();
                  snapshot.set(s, new Map(Array.from(orig.entries()).map(([k, v]) => [k, clone(v)])));
                }
                queueMicrotask(() => {
                  if (pendingOps === 0) finalize();
                });
              });

              const runOp = (fn: () => { ok: true; value: unknown } | { ok: false; err: Error }, reqObj: Record<string, unknown>) => {
                pendingOps += 1;
                ready.then(() => {
                  try {
                    if (aborted) {
                      const abortErr = Object.assign(new Error('Transaction aborted'), { name: 'AbortError' });
                      reqObj.error = abortErr;
                      try {
                        if (typeof reqObj.onerror === 'function') (reqObj.onerror as () => void)();
                      } catch {
                        // ignore secondary handler error
                      }
                      return;
                    }
                    const out = fn();
                    if (out.ok) {
                      reqObj.result = out.value;
                      if (typeof reqObj.onsuccess === 'function') (reqObj.onsuccess as () => void)();
                    } else {
                      aborted = true;
                      reqObj.error = out.err;
                      tx.error = out.err;
                      try {
                        if (typeof reqObj.onerror === 'function') (reqObj.onerror as () => void)();
                      } catch {
                        // caller abort/reject already tracked via tx.onerror / tx.onabort
                      }
                      try {
                        if (typeof tx.onerror === 'function') (tx.onerror as () => void)();
                      } catch {
                        // ignore secondary handler error
                      }
                    }
                  } finally {
                    pendingOps -= 1;
                    queueMicrotask(() => {
                      if (pendingOps === 0 && started) finalize();
                    });
                  }
                });
              };

              tx.abort = () => {
                if (finalized) return;
                aborted = true;
                if (started) finalize();
              };

              tx.objectStore = (s: string) => {
                const kp = dbState!.keyPaths.get(s) ?? 'id';
                return {
                  get(key: string) {
                    const r: Record<string, unknown> = { result: undefined, error: null, onsuccess: null, onerror: null };
                    runOp(() => {
                      const val = dbState!.stores.get(s)?.get(String(key));
                      return { ok: true, value: val === undefined ? undefined : clone(val) };
                    }, r);
                    return r;
                  },
                  getAll() {
                    const r: Record<string, unknown> = { result: undefined, error: null, onsuccess: null, onerror: null };
                    runOp(() => {
                      const vals = Array.from(dbState!.stores.get(s)?.values() ?? []).map(v => clone(v));
                      return { ok: true, value: vals };
                    }, r);
                    return r;
                  },
                  getAllKeys() {
                    const r: Record<string, unknown> = { result: undefined, error: null, onsuccess: null, onerror: null };
                    runOp(() => {
                      const keys = Array.from(dbState!.stores.get(s)?.keys() ?? []);
                      return { ok: true, value: keys };
                    }, r);
                    return r;
                  },
                  put(val: Record<string, unknown>) {
                    const r: Record<string, unknown> = { result: undefined, error: null, onsuccess: null, onerror: null };
                    runOp(() => {
                      putCalls += 1;
                      if (opts?.failPutAt?.(s, val, putCalls)) {
                        return { ok: false, err: new Error(`Simulated put failure on ${s}`) };
                      }
                      const key = String(val[kp]);
                      dbState!.stores.get(s)!.set(key, clone(val));
                      return { ok: true, value: key };
                    }, r);
                    return r;
                  },
                  delete(key: string) {
                    const r: Record<string, unknown> = { result: undefined, error: null, onsuccess: null, onerror: null };
                    runOp(() => {
                      dbState!.stores.get(s)?.delete(String(key));
                      return { ok: true, value: undefined };
                    }, r);
                    return r;
                  },
                  index(idxName: string) {
                    const idxKp = dbState!.indexes.get(s)?.get(idxName) ?? '';
                    return {
                      getAll(query: unknown) {
                        const r: Record<string, unknown> = { result: undefined, error: null, onsuccess: null, onerror: null };
                        runOp(() => {
                          const vals = Array.from(dbState!.stores.get(s)?.values() ?? [])
                            .filter(v => (v as Record<string, unknown>)[idxKp] === query)
                            .map(v => clone(v));
                          return { ok: true, value: vals };
                        }, r);
                        return r;
                      },
                    };
                  },
                };
              };

              return tx as unknown as IDBTransaction;
            },
          };
          return db as unknown as IDBDatabase;
        };

        const dbInstance = makeDb();
        req.result = dbInstance;
        if (needsUpgrade && typeof req.onupgradeneeded === 'function') {
          (req.onupgradeneeded as () => void)();
        }
        if (typeof req.onsuccess === 'function') (req.onsuccess as () => void)();
      });
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;

  return {
    factory,
    peekStore(storeName: string) {
      const m = dbs.get(DONATION_ACK_IDB_NAME)?.stores.get(storeName);
      return m ? Array.from(m.entries()).map(([k, v]) => [k, clone(v)] as const) : [];
    },
    seedRow(storeName: string, key: string, value: unknown) {
      const m = dbs.get(DONATION_ACK_IDB_NAME)?.stores.get(storeName);
      if (m) m.set(key, clone(value));
    },
  };
}

function createMapStorage(initial?: Record<string, string>) {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  let throwOnRemoveKey: string | null = null;
  let throwOnSetKey: string | null = null;
  return {
    data,
    setThrowOnRemove(key: string | null) {
      throwOnRemoveKey = key;
    },
    setThrowOnSet(key: string | null) {
      throwOnSetKey = key;
    },
    storage: {
      get length() {
        return data.size;
      },
      clear() {
        data.clear();
      },
      getItem(k: string) {
        return data.has(k) ? data.get(k)! : null;
      },
      key(i: number) {
        return Array.from(data.keys())[i] ?? null;
      },
      removeItem(k: string) {
        if (throwOnRemoveKey && k === throwOnRemoveKey) {
          throw new Error(`Simulated removeItem failure: ${k}`);
        }
        data.delete(k);
      },
      setItem(k: string, v: string) {
        if (throwOnSetKey && k === throwOnSetKey) {
          throw new Error(`Simulated setItem failure: ${k}`);
        }
        data.set(k, v);
      },
    } as Storage,
  };
}

describe('MP074 — Targeted Safety Corrections', () => {
  it('A: guarantees zero duplicates and monotonic per-date sequences under 24 concurrent IDB allocations and cross-date writes', async () => {
    const fakeIdb = createFakeIndexedDb();
    const ls = createMapStorage({
      [DONATION_ACK_DAILY_SEQ_STORAGE_KEY]: JSON.stringify({ '081226': 3 }),
    });
    const nowMs = Date.UTC(2026, 11, 8, 6, 0, 0);

    // 24 concurrent allocations on 8 Dec 2026 + 6 concurrent allocations on 9 Dec 2026
    const jobs08 = Array.from({ length: 24 }, async (_, i) => {
      const res = await reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 10:00 AM', {
        idbFactory: fakeIdb.factory,
        legacyStorage: ls.storage,
        nowMs,
        token: `tok08-${i}`,
      });
      const committed = await commitDonationAckAtomic(res.ackNumber, res.token, {
        idbFactory: fakeIdb.factory,
        legacyStorage: ls.storage,
        nowMs: nowMs + 50,
      });
      assert.equal(committed, true);
      return res.ackNumber;
    });
    const jobs09 = Array.from({ length: 6 }, async (_, i) => {
      const res = await reserveDonationAckAtomic('9 December 2026', '9 Dec 2026, 10:00 AM', {
        idbFactory: fakeIdb.factory,
        legacyStorage: ls.storage,
        nowMs,
        token: `tok09-${i}`,
      });
      const committed = await commitDonationAckAtomic(res.ackNumber, res.token, {
        idbFactory: fakeIdb.factory,
        legacyStorage: ls.storage,
        nowMs: nowMs + 50,
      });
      assert.equal(committed, true);
      return res.ackNumber;
    });

    const [acks08, acks09] = await Promise.all([Promise.all(jobs08), Promise.all(jobs09)]);
    assert.equal(new Set(acks08).size, 24, 'Zero duplicate ack numbers on 081226 under 24 concurrent operations');
    assert.equal(new Set(acks09).size, 6, 'Zero duplicate ack numbers on 091226 under concurrent cross-date operations');
    const seqs08 = acks08.map(a => parseDonationAckSequence(a)!.sequence).sort((a, b) => a - b);
    const seqs09 = acks09.map(a => parseDonationAckSequence(a)!.sequence).sort((a, b) => a - b);
    assert.equal(seqs08[0], 4, 'Must continue monotonically after migrated legacy counter 3');
    assert.equal(seqs08[23], 27);
    assert.equal(seqs09[0], 1, 'Separate date must not collide with or overwrite 081226');
    assert.equal(seqs09[5], 6);

    // Monotonic mirror back to localStorage preserves BOTH dates
    const mirrored = JSON.parse(ls.data.get(DONATION_ACK_DAILY_SEQ_STORAGE_KEY)!);
    assert.deepEqual(mirrored, { '081226': 27, '091226': 6 });

    // Stale lower legacy write never regresses IDB counter
    ls.data.set(DONATION_ACK_DAILY_SEQ_STORAGE_KEY, JSON.stringify({ '081226': 1 }));
    const next08 = await reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 11:00 AM', {
      idbFactory: fakeIdb.factory,
      legacyStorage: ls.storage,
      nowMs: nowMs + 100,
      token: 'tok08-after-stale',
    });
    assert.equal(next08.ackNumber, 'SwamiDarbar-081226-0028');
    await releaseDonationAckAtomic(next08.ackNumber, next08.token, {
      idbFactory: fakeIdb.factory,
      legacyStorage: ls.storage,
      nowMs: nowMs + 120,
    });
    assert.equal(fakeIdb.peekStore('reservations').length, 0, 'Released lease must be removed');
  });

  it('A: handles interrupted migration, duplicate commits, expired/lost leases, corrupted rows, and unavailable/blocked IDB fail-closed', async () => {
    const nowMs = Date.UTC(2026, 11, 8, 8, 0, 0);
    const ls = createMapStorage({
      [DONATION_ACK_DAILY_SEQ_STORAGE_KEY]: JSON.stringify({ '081226': 5, '101226': 2 }),
    });

    // 1. Interrupted migration rolls back cleanly and retries idempotently
    let shouldFail = true;
    const flakyIdb = createFakeIndexedDb({
      failPutAt: (store) => store === 'counters' && shouldFail,
    });
    await assert.rejects(
      () => migrateLegacyAckStorageAtomic({ idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs }),
      (err: unknown) => err instanceof DonationAckAllocationError && err.code === 'storage_unavailable'
    );
    shouldFail = false;
    await migrateLegacyAckStorageAtomic({ idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs });
    await migrateLegacyAckStorageAtomic({ idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs });
    const counterRows = Object.fromEntries(flakyIdb.peekStore('counters').map(([k, v]) => [k, (v as { seq: number }).seq]));
    assert.deepEqual(counterRows, { '081226': 5, '101226': 2 });

    // 2. Duplicate commit returns false (durable idempotency), expired/missing lease throws lease_lost
    const res = await reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 12:00 PM', {
      idbFactory: flakyIdb.factory,
      legacyStorage: ls.storage,
      nowMs,
      ttlMs: 1000,
      token: 'tok-idem',
    });
    assert.equal(res.ackNumber, 'SwamiDarbar-081226-0006');
    assert.equal(await commitDonationAckAtomic(res.ackNumber, res.token, { idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs: nowMs + 100 }), true);
    assert.equal(await commitDonationAckAtomic(res.ackNumber, res.token, { idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs: nowMs + 200 }), false);

    const expRes = await reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 12:05 PM', {
      idbFactory: flakyIdb.factory,
      legacyStorage: ls.storage,
      nowMs,
      ttlMs: 100,
      token: 'tok-exp',
    });
    await assert.rejects(
      () => commitDonationAckAtomic(expRes.ackNumber, expRes.token, { idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs: nowMs + 5000 }),
      (err: unknown) => err instanceof DonationAckAllocationError && err.code === 'lease_lost'
    );
    await assert.rejects(
      () => commitDonationAckAtomic('SwamiDarbar-081226-0099', 'missing-token', { idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs }),
      (err: unknown) => err instanceof DonationAckAllocationError && err.code === 'lease_lost'
    );

    // 3. Corrupted counter row fails closed with 'corrupted'
    flakyIdb.seedRow('counters', '081226', { ddmmyy: '081226', seq: -3 });
    await assert.rejects(
      () => reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 12:10 PM', { idbFactory: flakyIdb.factory, legacyStorage: ls.storage, nowMs }),
      (err: unknown) => err instanceof DonationAckAllocationError && err.code === 'corrupted'
    );

    // 4. Null / blocked / failing IDB throws storage_unavailable (never falls back to memory or localStorage)
    await assert.rejects(
      () => reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 12:10 PM', { idbFactory: null, legacyStorage: ls.storage, nowMs }),
      (err: unknown) => err instanceof DonationAckAllocationError && err.code === 'storage_unavailable'
    );
    const blockedIdb = createFakeIndexedDb({ blockOpen: true });
    await assert.rejects(
      () => reserveDonationAckAtomic('8 December 2026', '8 Dec 2026, 12:10 PM', { idbFactory: blockedIdb.factory, legacyStorage: ls.storage, nowMs }),
      (err: unknown) => err instanceof DonationAckAllocationError && err.code === 'contention'
    );
  });

  it('B: clears stale pending Japa journal on replace restore, includes journal in fingerprints, rolls back failed journal removal, and excludes journal from exports', () => {
    const staleJournal = JSON.stringify({
      v: 1,
      prevCount: 107,
      prevMalas: 5,
      nextCount: 0,
      nextMalas: 6,
    });
    const backupPayload = {
      format: BACKUP_FORMAT_ID as typeof BACKUP_FORMAT_ID,
      version: BACKUP_SCHEMA_VERSION as typeof BACKUP_SCHEMA_VERSION,
      exportedAt: '2026-12-27T10:00:00.000Z',
      appVersion: '2.6.0',
      data: {
        japa: { currentCount: 107, totalMalas: 6 },
      },
    };

    // Scenario 1: Replace restore 107/6 over raw 107/6 + stale journal {107/5 -> 0/6} clears journal so loadJapaProgress returns 107/6 (NOT 0/6)
    const ls1 = createMapStorage({
      [JAPA_COUNT_KEY]: '107',
      [TOTAL_MALAS_KEY]: '6',
      [JAPA_STATE_JOURNAL_KEY]: staleJournal,
    });
    const preview1 = inspectBackupConflicts(backupPayload, ls1.storage);
    assert.equal(preview1.conflicts.japa, true, 'Pending journal must surface as a Japa conflict even when raw count/malas match');
    assert.equal(preview1.recoveryRequiredForReplace, true);
    const res1 = restorePersonalBackup(
      backupPayload,
      { conflictStrategy: 'replace', expectedPreview: preview1, recoveryConfirmed: true },
      ls1.storage
    );
    assert.equal(res1.ok, true);
    assert.equal(ls1.data.has(JAPA_STATE_JOURNAL_KEY), false, 'Replace restore must delete stale pending Japa journal');
    const loaded1 = loadJapaProgress(ls1.storage);
    assert.equal(loaded1.japaCount, 107, 'Restored 107/6 must NOT be overwritten to 0/6 by stale journal');
    assert.equal(loaded1.totalMalas, 6);

    // Scenario 2: Replace restore over raw 50/2 + stale journal
    const ls2 = createMapStorage({
      [JAPA_COUNT_KEY]: '50',
      [TOTAL_MALAS_KEY]: '2',
      [JAPA_STATE_JOURNAL_KEY]: staleJournal,
    });
    const preview2 = inspectBackupConflicts(backupPayload, ls2.storage);
    const res2 = restorePersonalBackup(
      backupPayload,
      { conflictStrategy: 'replace', expectedPreview: preview2, recoveryConfirmed: true },
      ls2.storage
    );
    assert.equal(res2.ok, true);
    assert.equal(ls2.data.has(JAPA_STATE_JOURNAL_KEY), false);
    const loaded2 = loadJapaProgress(ls2.storage);
    assert.equal(loaded2.japaCount, 107);
    assert.equal(loaded2.totalMalas, 6);

    // Scenario 3: Cross-tab pending journal written after preview invalidates both conflictFingerprint & recoveryFingerprint
    const ls3 = createMapStorage({
      [JAPA_COUNT_KEY]: '10',
      [TOTAL_MALAS_KEY]: '1',
    });
    const preview3 = inspectBackupConflicts(backupPayload, ls3.storage);
    ls3.data.set(JAPA_STATE_JOURNAL_KEY, staleJournal);
    const staleRes = restorePersonalBackup(
      backupPayload,
      { conflictStrategy: 'replace', expectedPreview: preview3, recoveryConfirmed: true },
      ls3.storage
    );
    assert.equal(staleRes.ok, false);
    if (!staleRes.ok) {
      assert.ok(
        staleRes.errorType === 'conflict_changed' || staleRes.errorType === 'recovery_stale',
        `Expected conflict_changed or recovery_stale, got ${staleRes.errorType}`
      );
    }

    // Scenario 4: Failed removeItem(JAPA_STATE_JOURNAL_KEY) rolls back both Japa keys and journal cleanly
    const ls4 = createMapStorage({
      [JAPA_COUNT_KEY]: '50',
      [TOTAL_MALAS_KEY]: '2',
      [JAPA_STATE_JOURNAL_KEY]: staleJournal,
    });
    const preview4 = inspectBackupConflicts(backupPayload, ls4.storage);
    ls4.setThrowOnRemove(JAPA_STATE_JOURNAL_KEY);
    const rollbackRes = restorePersonalBackup(
      backupPayload,
      { conflictStrategy: 'replace', expectedPreview: preview4, recoveryConfirmed: true },
      ls4.storage
    );
    assert.equal(rollbackRes.ok, false);
    assert.equal(ls4.data.get(JAPA_COUNT_KEY), '50', 'Rollback must restore original japa count');
    assert.equal(ls4.data.get(TOTAL_MALAS_KEY), '2', 'Rollback must restore original total malas');
    assert.equal(ls4.data.get(JAPA_STATE_JOURNAL_KEY), staleJournal, 'Rollback must preserve original journal');

    // Scenario 5: Export strictly excludes swami_japa_state_journal_v1
    const exported = exportPersonalBackup(ls4.storage);
    assert.equal(exported.ok, true);
    if (exported.ok) {
      assert.equal(exported.json.includes(JAPA_STATE_JOURNAL_KEY), false, 'Exported backup JSON must exclude pending journal key');
    }
  });

  it('C/D/F: preserves full Rahu Kaal range, unsupported-year banner text, and 44px Header targets without truncation', () => {
    const calSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CalendarView.tsx'), 'utf8');
    const rahuIdx = calSrc.indexOf('title={previewRahu.formattedRange}');
    assert.ok(rahuIdx > 0);
    const rahuSection = calSrc.slice(rahuIdx - 600, rahuIdx + 120);
    assert.ok(rahuSection.includes('col-span-2 sm:col-span-1 lg:col-span-2'));
    assert.ok(!rahuSection.includes('truncate'));
    assert.ok(rahuSection.includes('whitespace-normal'));

    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('cleanupObsoleteOfflineCacheEntries()'));
    const bannerIdx = appSrc.lastIndexOf('todayInfo.civilDateStr');
    assert.ok(bannerIdx > 0);
    const bannerBlock = appSrc.slice(bannerIdx - 420, bannerIdx + 500);
    assert.ok(bannerBlock.includes('whitespace-normal leading-snug'));
    assert.ok(bannerBlock.includes('leading-snug whitespace-normal break-words'));
    assert.ok(bannerBlock.includes('todayOccasionText'));

    const headerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Header.tsx'), 'utf8');
    assert.ok(headerSrc.includes('min-[360px]:flex-nowrap'));
    assert.ok(headerSrc.includes('leading-tight truncate'));
    assert.ok(headerSrc.includes('min-h-[40px]'));
    assert.ok(headerSrc.includes('<span>{t(\'today\')}</span>'));
  });

  it('E: prunes obsolete snapshot and Workbox-duplicated entries without touching Workbox, video/font caches, or user notes', async () => {
    const cachesMap = new Map<string, Map<string, Response>>();
    const ensure = (name: string) => {
      if (!cachesMap.has(name)) cachesMap.set(name, new Map());
      return cachesMap.get(name)!;
    };
    const workbox = ensure('workbox-precache-v2-https://example.local/');
    const coreCal = ensure(CALENDAR_PRECACHE_CACHE_NAME);
    const sevaAssets = ensure('swami-offline-seva-assets-v1');
    const fonts = ensure('google-fonts-cache');

    // Seed Workbox with all core assets & manifest URLs
    for (const u of new Set([...CORE_CALENDAR_PRECACHE_URLS, ...OFFLINE_SEVA_CORE_URLS])) {
      workbox.set(u, new Response(`wb-${u}`, { status: 200 }));
    }
    // Seed obsolete snapshot & duplicates in manual caches
    coreCal.set(CALENDAR_PRECACHE_SNAPSHOT_URL, new Response('1.3mb-unused', { status: 200 }));
    for (const u of CORE_CALENDAR_PRECACHE_URLS) {
      coreCal.set(u, new Response(`dup-${u}`, { status: 200 }));
    }
    for (const u of OFFLINE_SEVA_CORE_URLS) {
      sevaAssets.set(u, new Response(`dup-seva-${u}`, { status: 200 }));
    }
    sevaAssets.set('/custom-offline-only.mp3', new Response('keep-me', { status: 200 }));
    fonts.set('/devanagari.woff2', new Response('font-ok', { status: 200 }));

    const origCaches = (globalThis as Record<string, unknown>).caches;
    Object.defineProperty(globalThis, 'caches', {
      configurable: true,
      value: {
        async keys() {
          return Array.from(cachesMap.keys());
        },
        async open(name: string) {
          const m = ensure(name);
          return {
            async keys() {
              return Array.from(m.keys()).map(u => ({ url: u }));
            },
            async match(req: string) {
              return m.get(req);
            },
            async put(req: string, res: Response) {
              m.set(req, res);
            },
            async delete(req: string) {
              return m.delete(req);
            },
          };
        },
        async delete(name: string) {
          return cachesMap.delete(name);
        },
        async match(req: string) {
          for (const m of cachesMap.values()) {
            const hit = m.get(req);
            if (hit) return hit;
          }
          return undefined;
        },
      },
    });

    try {
      const cleanup = await cleanupObsoleteOfflineCacheEntries();
      assert.ok(cleanup.removedSnapshot, 'Obsolete 1.33 MiB calendar JSON snapshot must be deleted');
      assert.ok(cleanup.removedDuplicateUrls.length >= CORE_CALENDAR_PRECACHE_URLS.length);
      assert.equal(cachesMap.has(CALENDAR_PRECACHE_CACHE_NAME), false, 'Empty legacy core calendar cache must be deleted');
      assert.equal(sevaAssets.has('/custom-offline-only.mp3'), true, 'Non-duplicate offline entries must be preserved');
      assert.equal(fonts.has('/devanagari.woff2'), true, 'Font cache must never be touched');
      assert.equal(workbox.size, new Set([...CORE_CALENDAR_PRECACHE_URLS, ...OFFLINE_SEVA_CORE_URLS]).size, 'Workbox precache must never be modified');

      // Core calendar offline check still succeeds via Workbox with zero duplication written
      const report = await precacheCoreCalendarData();
      assert.equal(report.status, 'ready');
      assert.equal(report.calendarDaysCached, 1096);
      assert.equal(report.dattaSaptahDaysCached, 9);
      assert.equal(cachesMap.has(CALENDAR_PRECACHE_CACHE_NAME), false, 'Must reuse Workbox copies without recreating duplicate manual cache');
    } finally {
      if (origCaches === undefined) {
        delete (globalThis as Record<string, unknown>).caches;
      } else {
        Object.defineProperty(globalThis, 'caches', { configurable: true, value: origCaches });
      }
    }
  });
});

describe('Suite 36: MP077 Owner Experience Corrections', () => {
  it('A: restores exact compact pre-MP074 Header preserving all controls', () => {
    const headerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Header.tsx'), 'utf8');
    assert.ok(headerSrc.includes('min-[360px]:flex-nowrap'));
    assert.ok(headerSrc.includes('leading-tight truncate'));
    assert.ok(headerSrc.includes('onOpenSplash'));
    assert.ok(headerSrc.includes('setLanguage'));
    assert.ok(headerSrc.includes('onOpenOfflineVault'));
    assert.ok(headerSrc.includes('onOpenNotifications'));
    assert.ok(headerSrc.includes('onOpenSearch'));
    assert.ok(headerSrc.includes('onGoToToday'));
    assert.ok(headerSrc.includes('PWAInstallButton'));
    assert.ok(!headerSrc.includes('min-[440px]:flex-nowrap'));
  });

  it('B: unwraps nested Tesseract defaults and distinguishes worker/asset init failure from unreadable screenshots', async () => {
    const { runOnDeviceDonationOcr } = await import('./donationOcrEngine');
    const makeFakeFile = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'pay.png', { type: 'image/png' });
    const fakeDecode = async () => ({
      canvas: {
        width: 100,
        height: 100,
        getContext: () => null,
      } as unknown as HTMLCanvasElement,
      width: 100,
      height: 100,
    });

    // Double-nested CJS/ESM default wrapper resolves cleanly; createWorker failure maps to engine_assets_unavailable (NOT ocr_failed)
    let seenOpts: Record<string, unknown> | null = null;
    await assert.rejects(
      () =>
        runOnDeviceDonationOcr(makeFakeFile(), {
          _deps: {
            decodeImage: fakeDecode,
            loadTesseract: async () => ({
              default: {
                default: {
                  OEM: { LSTM_ONLY: 1 },
                  PSM: { AUTO: 3, SINGLE_LINE: 7, SINGLE_BLOCK: 6, SPARSE_TEXT: 11 },
                  createWorker: async (_langs: unknown, _oem: unknown, opts: Record<string, unknown>) => {
                    seenOpts = opts;
                    throw new Error('Failed to fetch worker script');
                  },
                },
              },
            }),
          },
        }),
      (err: unknown) => (err as { code?: string })?.code === 'engine_assets_unavailable'
    );
    assert.ok(seenOpts && String((seenOpts as Record<string, unknown>).workerPath).endsWith('/ocr/worker.min.js'));
    assert.ok(seenOpts && !String((seenOpts as Record<string, unknown>).workerPath).startsWith('null/'));

    // Dynamic import failure maps to engine_load_failed (never ocr_failed)
    await assert.rejects(
      () =>
        runOnDeviceDonationOcr(makeFakeFile(), {
          _deps: {
            decodeImage: fakeDecode,
            loadTesseract: async () => {
              throw new TypeError('Failed to fetch dynamically imported module');
            },
          },
        }),
      (err: unknown) => (err as { code?: string })?.code === 'engine_load_failed'
    );

    const donationSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/kendra/DonationView.tsx'), 'utf8');
    assert.ok(donationSrc.includes('engine_assets_unavailable'));
    assert.ok(donationSrc.includes('Your screenshot was not rejected'));
    assert.ok(!donationSrc.includes('Could not load the on-device OCR engine. Please check your internet connection'));
  });

  it('C: wires consistent browser/hardware Back layers across nested Stotra, Mantra, Granth, Kendra, and Seva readers', () => {
    const stotraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/StotraSangrahView.tsx'), 'utf8');
    const mantraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MantraVibhagReader.tsx'), 'utf8');
    const granthSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/GranthSangrahView.tsx'), 'utf8');
    const kendraSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MuhuratAndSevaMargView.tsx'), 'utf8');
    const sevaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/NityaSevaView.tsx'), 'utf8');
    assert.ok(stotraSrc.includes("useBackLayer(selectedStotraId !== null, 'stotra-reader', 'subview'"));
    assert.ok(mantraSrc.includes("useBackLayer(focusedItem !== null, 'mantra-focus', 'subview'"));
    assert.ok(granthSrc.includes("'granth-index'"));
    assert.ok(granthSrc.includes("'granth-reader'"));
    assert.ok(kendraSrc.includes("'kendra-subview'"));
    assert.ok(sevaSrc.includes("'nitya-seva-subview'"));
  });

  it('D/E: removes internal AI/proofread/editorial/U-01 labels from public Granth UI and catalog notices', () => {
    const sangrahSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/GranthSangrahView.tsx'), 'utf8');
    const readerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/GranthReaderView.tsx'), 'utf8');
    const catalogSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/granth/granthCatalog.ts'), 'utf8');
    for (const [label, src] of [
      ['GranthSangrahView', sangrahSrc],
      ['GranthReaderView', readerSrc],
      ['granthCatalog', catalogSrc],
    ] as const) {
      const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      assert.ok(!/AI-proofread|AI-प्रूफरीड/i.test(codeOnly), `${label} must not expose AI-proofread text`);
      assert.ok(!/Owner Verification Pending|मालक पडताळणी प्रलंबित/i.test(codeOnly), `${label} must not expose owner verification labels`);
      assert.ok(!/with owner approval|मालकांच्या मान्यतेनुसार/i.test(codeOnly), `${label} must not expose owner approval notes`);
      assert.ok(!/granth-editorial-notes|संपादकीय टिपा|Editorial Notes/i.test(codeOnly), `${label} must hide editorial notes panel`);
    }
    assert.ok(!/U-01/.test(sangrahSrc), 'GranthSangrahView must not display U-01 ID');
    assert.ok(!/U-01/.test(catalogSrc), 'granthCatalog must not display U-01 ID');
    assert.ok(readerSrc.includes('Please refer to the printed book'));
    assert.ok(readerSrc.includes('मूळ ग्रंथातून वाचन करावे'));
  });
});


