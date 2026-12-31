import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { countNewlyAddedPhotos } from '../data/templeGallery';
import { isParayanEventDay } from '../components/FestivalsView';
import { isParayanDay } from '../components/CalendarView';
import { getMonthDays } from './calendarLogic';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

describe('MP088 Pre-Release Regression Checks', () => {
  it('detects newly added Google Photos by URL set even when total count stays unchanged', () => {
    const prev = [
      { baseUrl: 'https://lh3.googleusercontent.com/pw/aaaaaaaaaaaaaaaaaaaaaaaa1' },
      { baseUrl: 'https://lh3.googleusercontent.com/pw/aaaaaaaaaaaaaaaaaaaaaaaa2' },
    ];
    const replacedSameCount = [
      { baseUrl: 'https://lh3.googleusercontent.com/pw/aaaaaaaaaaaaaaaaaaaaaaaa3' },
      { baseUrl: 'https://lh3.googleusercontent.com/pw/aaaaaaaaaaaaaaaaaaaaaaaa2' },
    ];
    const reorderedOnly = [prev[1], prev[0]];
    const appended = [
      ...prev,
      { baseUrl: 'https://lh3.googleusercontent.com/pw/aaaaaaaaaaaaaaaaaaaaaaaa3' },
    ];

    assert.equal(countNewlyAddedPhotos(prev, replacedSameCount), 1);
    assert.equal(countNewlyAddedPhotos(prev, reorderedOnly), 0);
    assert.equal(countNewlyAddedPhotos(prev, appended), 1);
  });

  it('wires fresh no-store gallery sync, newest-first server parsing, and safe offline fallback', () => {
    const serverSrc = read('server.ts');
    const gallerySrc = read('src/components/TempleGalleryView.tsx');

    assert.ok(serverSrc.includes('parseGooglePhotosFromHtml'), 'server.ts must parse ds:1 album timestamps');
    assert.ok(serverSrc.includes("Cache-Control', 'no-store, no-cache, must-revalidate'"), 'gallery API must bypass stale HTTP caches');
    assert.ok(serverSrc.includes("order: live.order") && serverSrc.includes("order: cachedGalleryOrder"), 'gallery API must expose sort order metadata');
    assert.ok(gallerySrc.includes("cache: 'no-store'"), 'TempleGalleryView must request fresh gallery JSON');
    assert.ok(gallerySrc.includes('countNewlyAddedPhotos'), 'TempleGalleryView must diff photos by URL set');
  });

  it('wires outside-click and Escape dismissal only to transient reader popovers (never destructive dialogs)', () => {
    const hookSrc = read('src/hooks/useOutsideDismiss.ts');
    assert.ok(hookSrc.includes("'pointerdown'") && hookSrc.includes("event.key === 'Escape'"));

    for (const reader of [
      'src/components/SaramrutView.tsx',
      'src/components/GranthReaderView.tsx',
      'src/components/MantraVibhagReader.tsx',
      'src/components/DevotionalDocumentReader.tsx',
    ]) {
      assert.ok(read(reader).includes('useOutsideDismiss'), `${reader} must wire useOutsideDismiss`);
    }

    for (const sensitive of [
      'src/components/kendra/DonationView.tsx',
      'src/components/OfflineVaultModal.tsx',
      'src/components/NotificationModal.tsx',
    ]) {
      if (fs.existsSync(path.resolve(process.cwd(), sensitive))) {
        assert.ok(
          !read(sensitive).includes('useOutsideDismiss'),
          `${sensitive} must NOT auto-dismiss destructive/payment/form workflows on outside tap`
        );
      }
    }
  });

  it('keeps persistent sticky Back buttons in MantraVibhagReader and DevotionalDocumentReader via NityaSevaView', () => {
    const mantraSrc = read('src/components/MantraVibhagReader.tsx');
    const docSrc = read('src/components/DevotionalDocumentReader.tsx');
    const sevaSrc = read('src/components/NityaSevaView.tsx');

    assert.ok(mantraSrc.includes('onBackToSeva'), 'MantraVibhagReader must support onBackToSeva sticky Back');
    assert.ok(docSrc.includes('onBack?:'), 'DevotionalDocumentReader must support sticky onBack');
    assert.ok(sevaSrc.includes('onBackToSeva='), 'NityaSevaView must pass onBackToSeva to MantraVibhagReader');
    assert.ok(sevaSrc.includes('onBack={() => openSevaView('), 'NityaSevaView must pass onBack to DevotionalDocumentReader');
  });

  it('renders DayDetailsModal and FestivalsView titles cleanly without truncation and exposes filter aria-pressed', () => {
    const dayModalSrc = read('src/components/DayDetailsModal.tsx');
    const festivalsSrc = read('src/components/FestivalsView.tsx');

    assert.ok(!/<h4[^>]*truncate/.test(dayModalSrc), 'DayDetailsModal festival titles must never truncate');
    assert.ok(!/id="day-details-title"[^>]*truncate/.test(dayModalSrc), 'DayDetailsModal date heading must never truncate');
    assert.ok(festivalsSrc.includes('aria-pressed='), 'FestivalsView filters must expose aria-pressed state');
    assert.ok(!/<h3[^>]*truncate/.test(festivalsSrc), 'FestivalsView festival titles must never truncate');
    assert.ok(festivalsSrc.includes('SacredPothiIcon'), 'FestivalsView must distinguish Parayan events');
  });

  it('keeps CalendarView moon symbols ASCII-safe (no split UTF-16 surrogates) and distinguishes Parayan days', () => {
    const calSrc = read('src/components/CalendarView.tsx');
    assert.ok(calSrc.includes("\\u{1F315}") && calSrc.includes("\\u{1F311}"), 'CalendarView must use ASCII escapes for moon icons');
    assert.ok(calSrc.includes('SacredPothiIcon'), 'CalendarView must render SacredPothiIcon for Parayan days');
    assert.ok(calSrc.includes('isParayanDay'), 'CalendarView must export isParayanDay helper');

    // Verify Parayan detection stays consistent between CalendarView and FestivalsView across 2026
    for (let m = 1; m <= 12; m++) {
      for (const day of getMonthDays(m, 2026)) {
        assert.equal(isParayanDay(day), isParayanEventDay(day), `Mismatch on ${day.date}`);
      }
    }
  });

  it('uses matching DevotionalIcons and grounded headings in KendraSocialServiceView', () => {
    const src = read('src/components/kendra/KendraSocialServiceView.tsx');
    for (const icon of ['GosevaIcon', 'ArogyaLotusIcon', 'TempleIcon', 'PrasadBowlIcon']) {
      assert.ok(src.includes(icon), `KendraSocialServiceView must reuse ${icon}`);
    }
    assert.ok(src.includes('About This Seva') && src.includes('सेवेची माहिती'));
  });
});
