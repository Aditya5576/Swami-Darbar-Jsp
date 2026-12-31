import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../context/LanguageContext';
import { GranthReaderView } from '../components/GranthReaderView';
import { BottomNav } from '../components/BottomNav';
import { NityaSevaView } from '../components/NityaSevaView';
import { MuhuratAndSevaMargView } from '../components/MuhuratAndSevaMargView';
import { RudrakshaJapaMala } from '../components/RudrakshaJapaMala';
import { DevotionalDocumentReader } from '../components/DevotionalDocumentReader';
import * as DevotionalIcons from '../components/icons/DevotionalIcons';
import { DARBAR_AARTI_DOCUMENTS } from '../data/darbarAartiData';
import type { GranthDocument } from '../data/granth/granthTypes';
import {
  matchesBilingualQuery,
  normalizeDigits,
  prepareSearchQuery,
  scoreSearchMatch,
  searchAndRank,
} from './bilingualSearch';
import {
  GRANTH_STORAGE_KEYS,
  isValidGranthSectionId,
} from './granthStorage';
import {
  JAPA_COUNT_KEY,
  TOTAL_MALAS_KEY,
  formatCompletedMalasLabel,
  formatJapaNumber,
} from './japaStorage';
import {
  BACKUP_FORMAT_ID,
  BACKUP_SCHEMA_VERSION,
  exportPersonalBackup,
  inspectBackupConflicts,
  parseAndValidateBackupJson,
  restorePersonalBackup,
  type BackupStorageLike,
} from './personalBackup';
import { searchYear } from './calendarLogic';
import { filterStotras, STOTRA_INDEX } from '../data/stotraIndex';

function createMemoryStorage(initial: Record<string, string> = {}): BackupStorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('bilingualSearch handles Devanagari, English, Romanized variants, aliases, digits, and bounded typos', () => {
  assert.equal(normalizeDigits('१४ दिवस'), '14 दिवस');
  assert.equal(matchesBilingualQuery('Shree Saptashati', ['श्री दुर्गा सप्तशती']), true);
  assert.equal(matchesBilingualQuery('Shaptsati', ['श्री दुर्गा सप्तशती']), true);
  assert.equal(matchesBilingualQuery('Arti', ['आरती विभाग', 'Aarti']), true);
  assert.equal(matchesBilingualQuery('Arati', ['आरती खंडेरायाची']), true);
  assert.equal(matchesBilingualQuery('Khandoba', ['श्री मल्हारी सप्तशती', 'मल्हारी']), true);
  assert.equal(matchesBilingualQuery('Pragat Din', ['प्रगट दिन']), true);
  assert.equal(matchesBilingualQuery('अध्याय १४', ['Adhyay 14']), true);
  assert.equal(matchesBilingualQuery('Durga कवच', ['श्री दुर्गा सप्तशती', 'देव्याकवचम्']), true);
  assert.equal(matchesBilingualQuery('Saptashati', ['श्री दुर्गा सप्तशती']), true);
  // Bounded typo tolerance
  assert.equal(matchesBilingualQuery('Saptashat', ['दुर्गा सप्तशती']), true);
  // Noise rejection (unrelated query must NOT match)
  assert.equal(matchesBilingualQuery('Quantum Physics', ['श्री दुर्गा सप्तशती']), false);
  assert.equal(matchesBilingualQuery('xyz123', ['आरती विभाग']), false);

  // Ranking favors exact match over fuzzy/partial
  const ranked = searchAndRank(
    [
      { title: 'दुर्गा अष्टोत्तर नामस्तोत्र' },
      { title: 'श्री दुर्गा सप्तशती' },
      { title: 'मल्हारी स्तोत्र शतक' },
    ],
    'Durga Saptashati',
    item => [item.title]
  );
  assert.equal(ranked[0]?.title, 'श्री दुर्गा सप्तशती');
});

test('calendarLogic searchYear and filterStotras use bilingualSearch', () => {
  const ekadashiMatches = searchYear('ekadasi', 2026);
  assert.ok(ekadashiMatches.length > 0, 'Transliterated ekadasi should match Ekadashi days');

  const prakatMatches = searchYear('Pragat Din', 2026);
  assert.ok(prakatMatches.length > 0, 'Pragat Din alias should match Prakat Din');

  const stotraMatches = filterStotras(STOTRA_INDEX, 'all', 'saramrit');
  assert.ok(stotraMatches.length >= 1, 'saramrit should match Saramrut/Avataranika stotra');
});

test('granthStorage keys are independent from swami_saramrut_* keys', () => {
  for (const key of Object.values(GRANTH_STORAGE_KEYS.durga)) {
    assert.ok(key.startsWith('swami_granth_durga_'));
    assert.ok(!key.includes('saramrut'));
  }
  for (const key of Object.values(GRANTH_STORAGE_KEYS.malhari)) {
    assert.ok(key.startsWith('swami_granth_malhari_'));
    assert.ok(!key.includes('saramrut'));
  }
  assert.equal(isValidGranthSectionId('ds_adhyaya_01'), true);
  assert.equal(isValidGranthSectionId('../bad'), false);
});

test('personalBackup preserves backward compatibility with older v1 backups and supports optional granth progress', () => {
  // 1. Legacy v1 backup WITHOUT granth section must remain valid and restore cleanly
  const legacyPayload = {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-10-01T10:00:00.000Z',
    appVersion: '2.6.0',
    data: {
      japa: { currentCount: 27, totalMalas: 5 },
      saramrut: { completedAdhyays: [1, 2], parayanMode: '7day' },
    },
  };
  const parsedLegacy = parseAndValidateBackupJson(JSON.stringify(legacyPayload));
  assert.equal(parsedLegacy.ok, true);
  if (parsedLegacy.ok) {
    const targetStore = createMemoryStorage();
    const restored = restorePersonalBackup(parsedLegacy.payload, {}, targetStore);
    assert.equal(restored.ok, true);
    assert.equal(targetStore.getItem('swami_current_japa_count'), '27');
  }

  // 2. Round-trip export/validate/restore WITH granth progress
  const sourceStore = createMemoryStorage({
    [GRANTH_STORAGE_KEYS.durga.completed]: JSON.stringify(['ds_kuldevatechi_seva', 'ds_adhyaya_01']),
    [GRANTH_STORAGE_KEYS.durga.bookmarks]: JSON.stringify(['ds_devyakavacham']),
    [GRANTH_STORAGE_KEYS.malhari.lastRead]: JSON.stringify({
      sectionId: 'ms_prastavana',
      scrollPercent: 42,
      updatedAt: 1760000000000,
    }),
    [GRANTH_STORAGE_KEYS.malhari.prefs]: JSON.stringify({ fontSize: 'lg', theme: 'night' }),
  });
  const exported = exportPersonalBackup(sourceStore);
  assert.equal(exported.ok, true);
  if (!exported.ok) return;
  assert.equal(exported.counts.hasGranth, true);
  assert.equal(exported.counts.granthCompletedCount, 2);

  const destStore = createMemoryStorage();
  const preview = inspectBackupConflicts(exported.payload, destStore);
  assert.equal(preview.conflicts.totalConflictsCount, 0);

  const restored = restorePersonalBackup(exported.payload, {}, destStore);
  assert.equal(restored.ok, true);
  assert.deepEqual(JSON.parse(destStore.getItem(GRANTH_STORAGE_KEYS.durga.completed) ?? '[]'), [
    'ds_adhyaya_01',
    'ds_kuldevatechi_seva',
  ]);
  assert.deepEqual(JSON.parse(destStore.getItem(GRANTH_STORAGE_KEYS.malhari.prefs) ?? '{}'), {
    fontSize: 'lg',
    theme: 'night',
  });
});

test('assembled Granth runtime chunks preserve exact section counts, notes, U-01 resolved, U-02/U-03/सहकायनि verbatim fidelity', () => {
  const durga = JSON.parse(fs.readFileSync('src/data/granth/durgaSaptashati.json', 'utf-8'));
  const malhari = JSON.parse(fs.readFileSync('src/data/granth/malhariSaptashati.json', 'utf-8'));

  assert.equal(durga.sections.length, 31);
  assert.equal(malhari.sections.length, 25);
  assert.equal(durga.editorialNotes.length, 71);
  assert.equal(malhari.editorialNotes.length, 56);
  assert.equal(durga.status.ownerVerification, 'pending');
  assert.equal(malhari.status.ownerVerification, 'pending');

  const durgaRaw = JSON.stringify(durga);
  assert.ok(durgaRaw.includes('२ह२ह१'), 'U-02 must be preserved verbatim');
  assert.ok(durgaRaw.includes('१८ पाठ करू शकतात.'), 'U-03 occurrence 1 must be printed १८');
  assert.ok(durgaRaw.includes('आजपासून १८ दिवसपर्यंत'), 'U-03 occurrence 2 must be printed १८');
  assert.ok(durgaRaw.includes('सहकायनि'), 'Printed सहकायनि must be preserved verbatim');

  const u01 = malhari.unresolvedItems.find((i: { id: string }) => i.id === 'U-01');
  assert.ok(u01);
  assert.equal(u01.status, 'resolved_from_source');

  // Verify scoreSearchMatch handles Devanagari query with no silent loss
  const prep = prepareSearchQuery('तळी भरणे');
  assert.ok(scoreSearchMatch(prep, ['विशेष प्रसंगी करावयाची प्रार्थना (तळी भरणे)']) > 50);
});

function decodeHtml(html: string): string {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
}

function stripTags(html: string): string {
  return decodeHtml(
    html
      .replace(/<\/?span[^>]*>/g, '')
      .replace(/<br\s*\/?>/g, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

test('GranthReaderView actually renders ALL 56 sections and ALL 2,201 source content blocks with zero missing lines or empty placeholders', () => {
  const durga = JSON.parse(fs.readFileSync('src/data/granth/durgaSaptashati.json', 'utf-8')) as GranthDocument;
  const malhari = JSON.parse(fs.readFileSync('src/data/granth/malhariSaptashati.json', 'utf-8')) as GranthDocument;

  const docs: GranthDocument[] = [durga, malhari];
  let renderedSections = 0;
  let renderedBlocks = 0;
  let renderedVerseLines = 0;
  let missingBlocks = 0;
  let duplicateVerseNumbers = 0;
  const missingSamples: string[] = [];

  for (const doc of docs) {
    doc.sections.forEach((section, idx) => {
      const html = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(GranthReaderView, {
            doc,
            section,
            sectionIndex: idx,
            totalSections: doc.sections.length,
            isBookmarked: false,
            isCompleted: false,
            prefs: { fontSize: 'md', theme: 'parchment' },
            onBack: () => {},
            onPrev: () => {},
            onNext: () => {},
            onToggleBookmark: () => {},
            onToggleComplete: () => {},
            onChangePrefs: () => {},
            onScrollProgress: () => {},
          })
        )
      );
      renderedSections++;
      const text = stripTags(html);

      // Must never contain empty asterisk boxes from old broken renderer
      assert.equal(
        /class="[^"]*border[^"]*"[^>]*>\s*\*\s*</.test(html),
        false,
        `Section ${section.id} must not render bordered floating asterisk boxes`
      );
      // Must never render empty <p></p> elements
      assert.equal(
        /<p[^>]*>\s*<\/p>/.test(html),
        false,
        `Section ${section.id} must not render empty <p> tags`
      );
      // MP077 D/E: Must never expose internal AI/proofread/editorial/U-01 labels in normal reading output
      assert.equal(
        /AI-proofread|AI-प्रूफरीड|Owner Verification Pending|मालक पडताळणी प्रलंबित|U-01|granth-editorial-notes|संपादकीय टिपा|Editorial Notes/.test(html),
        false,
        `Section ${section.id} must not expose internal editorial or AI labels`
      );

      for (const block of section.blocks) {
        renderedBlocks++;
        if (block.u === 'U-01') {
          assert.ok(
            text.includes('मूळ ग्रंथातून वाचन करावे'),
            'Withheld mantra must render calm printed-book notice'
          );
          continue;
        }
        if (block.t === 'v') {
          for (const line of block.l) {
            const clean = line.replace(/\s+/g, ' ').trim();
            if (!clean) continue;
            renderedVerseLines++;
            if (!text.includes(clean)) {
              missingBlocks++;
              if (missingSamples.length < 5) {
                missingSamples.push(`${section.id} p.${block.p}: ${clean.slice(0, 60)}`);
              }
            }
          }
          // Catch duplicate printed + appended verse numbers like "।।१।। ॥१॥"
          const rawNo = (block.no ?? '').replace(/[.\s]/g, '');
          if (rawNo && !/^[\u0905-\u0939]+$/.test(rawNo)) {
            const dupPattern = new RegExp(`(?:।।|॥)\\s*${rawNo}\\s*(?:।।|॥)\\s*॥${rawNo}॥`);
            if (dupPattern.test(text)) duplicateVerseNumbers++;
          }
        } else {
          // Table header row splits on '|' into <th> cells
          if (section.id === 'ds_utsav_table' && block.t === 'sp' && block.x.includes('|')) {
            for (const col of block.x.split('|').map(c => c.trim())) {
              assert.ok(text.includes(col), `Table header column "${col}" must render`);
            }
            continue;
          }
          // Table body rows split on '—' into <td> cells
          if (section.id === 'ds_utsav_table' && block.t === 'li' && block.x.includes('—')) {
            for (const part of block.x.split('—').map(c => c.trim())) {
              assert.ok(text.includes(part), `Table cell "${part}" must render`);
            }
            continue;
          }
          const clean = block.x.replace(/\s+/g, ' ').trim();
          if (!text.includes(clean)) {
            missingBlocks++;
            if (missingSamples.length < 5) {
              missingSamples.push(`${section.id} p.${block.p} [${block.t}]: ${clean.slice(0, 60)}`);
            }
          }
        }
      }

      if (section.id === 'ds_utsav_table') {
        assert.ok(html.includes('<table'), 'ds_utsav_table must render a semantic <table>');
        const trCount = (html.match(/<tr\b/g) ?? []).length;
        assert.equal(trCount, 13, 'ds_utsav_table must render 1 header row + 12 festival rows');
      }
      if (section.id === 'ds_kuldevatechi_seva') {
        assert.ok(text.includes('२ह२ह१'), 'U-02 must visibly render verbatim in Kuldevatechi Seva');
        assert.ok(text.includes('अ.') && text.includes('इ.'), 'Letter-labeled shlokas अ.–इ. must visibly render');
      }
      if (section.id === 'ms_malhari_martand_mantra') {
        assert.ok(
          text.includes('ॐ ह्रीं भ्रूं त्रूं सूं ह्रूं ध्रूं प्रियाणानंद गंगामहालसाभ्यां'),
          'Mantra line 1 must visibly render verbatim'
        );
        assert.ok(
          text.includes('सहिताय श्रीमार्तंडभैरवरूपाय श्रीमल्लारये नमः ।'),
          'Mantra line 2 must visibly render verbatim'
        );
        assert.ok(
          text.includes('भ्ह्र्यूं ध्रूं ह्रूं सूं त्रूं भ्रूं ह्रीं ।।'),
          'Mantra line 3 must visibly render verbatim'
        );
        assert.equal(
          text.includes('मूळ ग्रंथातून वाचन करावे'),
          false,
          'Resolved U-01 mantra must not show the withheld printed-book notice'
        );
      }
      if (section.id === 'ds_pathatmak_navachandi_vidhi') {
        assert.ok(text.includes('१८ पाठ करू शकतात.'), 'U-03 occurrence 1 must visibly render');
        assert.ok(text.includes('आजपासून १८ दिवसपर्यंत'), 'U-03 occurrence 2 must visibly render');
        assert.ok(text.includes('सहकायनि'), 'Printed सहकायनि must visibly render');
      }
    });
  }

  assert.equal(renderedSections, 56, 'Must verify all 56 sections');
  assert.equal(renderedBlocks, 2201, 'Must verify all 2,201 source blocks');
  assert.equal(renderedVerseLines, 3693, 'Must verify all 3,693 verse lines');
  assert.equal(missingBlocks, 0, `Missing rendered blocks/lines: ${missingSamples.join(' | ')}`);
  assert.equal(duplicateVerseNumbers, 0, 'Must not duplicate verse numbers already printed in source lines');

  // Smoke-check all 3 reading themes and all 4 font sizes on a representative verse section
  const repSection = malhari.sections.find(s => s.id === 'ms_shri_swami_stavan')!;
  for (const theme of ['parchment', 'light', 'night'] as const) {
    for (const fontSize of ['sm', 'md', 'lg', 'xl'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(GranthReaderView, {
            doc: malhari,
            section: repSection,
            sectionIndex: 1,
            totalSections: malhari.sections.length,
            isBookmarked: true,
            isCompleted: true,
            prefs: { fontSize, theme },
            onBack: () => {},
            onPrev: () => {},
            onNext: () => {},
            onToggleBookmark: () => {},
            onToggleComplete: () => {},
            onChangePrefs: () => {},
            onScrollProgress: () => {},
          })
        )
      );
      assert.ok(stripTags(html).includes('आता करू या प्रार्थना'), `Theme ${theme}/${fontSize} must render text`);
    }
  }
});

test('BottomNav displays full Granth Sangrah label without nowrap ellipsis truncation', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      LanguageProvider,
      null,
      React.createElement(BottomNav, { activeTab: 'saramrut', onChangeTab: () => {} })
    )
  );
  assert.ok(html.includes('ग्रंथसंग्रह'), 'BottomNav must render full Marathi label ग्रंथसंग्रह');
  assert.equal(
    html.includes('whitespace-nowrap truncate'),
    false,
    'BottomNav label must not force single-line ellipsis truncation on mobile screens'
  );
});

test('Annapurna Mata Aarti is in second position of Naivedya Aarti sequence with zero duplicates and matches bilingual search', () => {
  const doc = DARBAR_AARTI_DOCUMENTS.find(d => d.id === 'darbar-1030-naivedya-aarti');
  assert.ok(doc, 'darbar-1030-naivedya-aarti must exist');

  const first = doc.sections[0];
  const second = doc.sections[1];
  const third = doc.sections[2];
  const last = doc.sections[doc.sections.length - 1];

  assert.equal(first.heading, 'सकाळी ठीक १०:३० वाजता नैवेद्य आरती — श्री स्वामी समर्थ महाराजांची आरती');
  assert.equal(second.heading, '॥ जय अन्नपूर्णा माता आरती ॥');
  assert.equal(third.heading, 'फक्त गुरुवारी सकाळच्या तिन्ही आरत्या म्हणाव्यात');
  assert.equal(last.heading, 'श्री सद्गुरु प्रार्थना', 'All remaining Aartis must keep their relative order');

  // No duplicate across all Aarti documents
  const occurrences = DARBAR_AARTI_DOCUMENTS.flatMap(d => d.sections).filter(
    s => s.heading?.includes('अन्नपूर्णा')
  );
  assert.equal(occurrences.length, 1, 'Annapurna Mata Aarti must appear exactly once with zero duplicates');

  assert.deepEqual(second.verses, [
    'जय अन्नपूर्णा माता, जय अन्नपूर्णा माता ।\nभक्तांच्या घरी तू, नांदते सर्वदा ॥ ध्रु ॥',
    'काशीपुरात वसते, शंकराला अन्न देते ।\nभुकेल्याची भूक भागवते, तूच खरी माता ॥ १ ॥',
    'हातात तुझ्या पळी, अमृताचा घास भरली ।\nजो येईल दारी तुझ्या, उपाशी न परते कधी ॥ २ ॥',
    'लाल पैठणी नेसली, सोन्याचा मुकुट घातला ।\nभक्तांवर कृपा कराया, जयसिंगपूरा आली ॥ ३ ॥',
  ]);

  // Bilingual search checks (universal + section-level engine)
  for (const query of ['Annapurna Mata Aarti', 'Annapoorna Arti', 'अन्नपूर्णा आरती']) {
    const prep = prepareSearchQuery(query);
    const score = scoreSearchMatch(prep, [second.heading!], [doc.titleMr, doc.titleEn, doc.subtitleMr, doc.subtitleEn]);
    assert.ok(score >= 50, `Query "${query}" must match Annapurna Mata Aarti directly in SearchModal (got ${score})`);
  }
  assert.ok(
    scoreSearchMatch(prepareSearchQuery('aarti'), [second.heading!], []) < 50,
    'Generic "aarti" query should not flood SearchModal with every sub-section heading'
  );

  // SSR render check confirms exact rendered order (first -> Annapurna -> third -> last)
  const html = renderToStaticMarkup(
    React.createElement(
      LanguageProvider,
      null,
      React.createElement(DevotionalDocumentReader, {
        documents: DARBAR_AARTI_DOCUMENTS,
        sectionLabelMr: 'आरती संग्रह',
        sectionLabelEn: 'Aarti Sangrah',
        initialDocId: 'darbar-1030-naivedya-aarti',
        enableSearch: true,
      })
    )
  );
  const text = stripTags(html);
  const idxFirst = text.indexOf(first.heading!);
  const idxSecond = text.indexOf(second.heading!);
  const idxThird = text.indexOf(third.heading!);
  const idxLast = text.indexOf(last.heading!);
  assert.ok(idxFirst >= 0 && idxFirst < idxSecond && idxSecond < idxThird && idxThird < idxLast, 'Rendered Aarti sequence must place Annapurna Mata Aarti second');
  assert.ok(text.includes('भक्तांच्या घरी तू, नांदते सर्वदा'));
  assert.ok(text.includes('जयसिंगपूरा आली'));
  assert.ok(text.includes('॥ ध्रु ॥') && text.includes('॥ ३ ॥'));
  assert.ok(html.includes('type="search"'), 'Aarti reader must expose section-level search input');
});

test('global navigation uses instant scroll resets without global CSS smooth-scroll crawl', () => {
  const css = fs.readFileSync('src/index.css', 'utf-8');
  assert.equal(
    /scroll-behavior\s*:\s*smooth/.test(css),
    false,
    'src/index.css must not apply global scroll-behavior: smooth to html or .app-scroll-container'
  );
  assert.ok(
    css.includes('prefers-reduced-motion: reduce'),
    'src/index.css must retain prefers-reduced-motion rules'
  );

  for (const file of [
    'src/App.tsx',
    'src/components/SaramrutView.tsx',
    'src/components/GranthReaderView.tsx',
    'src/components/GranthSangrahView.tsx',
    'src/components/StotraSangrahView.tsx',
    'src/components/DevotionalDocumentReader.tsx',
    'src/components/MantraVibhagReader.tsx',
    'src/components/NityaSevaView.tsx',
    'src/components/MuhuratAndSevaMargView.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf-8');
    assert.ok(src.includes('scrollNav'), `${file} must use shared scrollNav helpers`);
    assert.equal(
      /scrollTo\(\{\s*top:\s*0,\s*behavior:\s*['"]smooth['"]/.test(src),
      false,
      `${file} must not animate scroll-to-top slowly during page/chapter transitions`
    );
  }

  // Verify reduced-motion helper and scroll restoration are preserved
  const scrollNavSrc = fs.readFileSync('src/utils/scrollNav.ts', 'utf-8');
  assert.ok(scrollNavSrc.includes("behavior: 'instant'"));
  assert.ok(scrollNavSrc.includes('prefers-reduced-motion: reduce'));
  const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');
  assert.ok(appSrc.includes('calendarScrollTopRef'), 'Calendar scroll restoration must remain intact');
  const saramrutSrc = fs.readFileSync('src/components/SaramrutView.tsx', 'utf-8');
  assert.ok(saramrutSrc.includes('listScrollTopRef'), 'Saramrut back-navigation scroll restoration must remain intact');
  assert.ok(saramrutSrc.includes('pendingRestorePercentRef'), 'Saramrut continue-reading restore must remain intact');
  assert.ok(saramrutSrc.includes('useLayoutEffect'), 'Saramrut chapter switch must reset scroll before paint');
  assert.equal(saramrutSrc.includes('}, 40);'), false, 'Saramrut chapter switch must not have delayed 40ms scroll timeout');
});

test('authentic devotional SVG iconography renders offline with zero external URLs across navigation, Nitya Seva, and Kendra', () => {
  const iconSrc = fs.readFileSync('src/components/icons/DevotionalIcons.tsx', 'utf-8');
  const iconSrcWithoutXmlns = iconSrc.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
  assert.equal(/https?:\/\//i.test(iconSrcWithoutXmlns), false, 'DevotionalIcons must be 100% offline inline SVGs with zero external URLs');
  assert.equal(Object.keys(DevotionalIcons).length, 16, 'DevotionalIcons must export all 16 cohesive devotional icons');

  for (const [name, Icon] of Object.entries(DevotionalIcons)) {
    const svg = renderToStaticMarkup(React.createElement(Icon as React.FC<{ className?: string }>, { className: 'w-6 h-6' }));
    assert.ok(svg.startsWith('<svg') && svg.includes('viewBox="0 0 24 24"'), `${name} must render a scalable 24x24 inline <svg>`);
    assert.equal(svg.includes('<image'), false, `${name} must not embed raster images`);
  }

  const navHtml = renderToStaticMarkup(
    React.createElement(LanguageProvider, null, React.createElement(BottomNav, { activeTab: 'nitya_seva', onChangeTab: () => {} }))
  );
  assert.equal((navHtml.match(/<svg\b/g) ?? []).length, 5, 'BottomNav must render 5 inline devotional SVG icons');

  const sevaHtml = renderToStaticMarkup(
    React.createElement(LanguageProvider, null, React.createElement(NityaSevaView, {}))
  );
  assert.ok((sevaHtml.match(/<svg\b/g) ?? []).length >= 7, 'NityaSevaView must render devotional SVG icons for all 7 seva cards');

  const kendraHtml = renderToStaticMarkup(
    React.createElement(LanguageProvider, null, React.createElement(MuhuratAndSevaMargView, {}))
  );
  assert.ok((kendraHtml.match(/<svg\b/g) ?? []).length >= 8, 'MuhuratAndSevaMargView must render devotional SVG icons for all 8 service cards');
});

test('MP060 ensures iOS keyboard stability, 16px touch inputs, zero sticky blur compositing, GPU scroll progress bars, memoized calendar/festivals, and deferred search', () => {
  const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');
  const scrollNavSrc = fs.readFileSync('src/utils/scrollNav.ts', 'utf-8');
  const donationSrc = fs.readFileSync('src/components/kendra/DonationView.tsx', 'utf-8');

  // iOS keyboard stability: never fight WebKit visualViewport.scroll or window.scroll while typing
  assert.ok(scrollNavSrc.includes('isEditableElementFocused'));
  assert.ok(scrollNavSrc.includes('isVirtualKeyboardLikelyOpen'));
  assert.equal(appSrc.includes("addEventListener('scroll', snapOuterViewport"), false);
  assert.equal(appSrc.includes("visualViewport?.addEventListener('scroll'"), false);
  assert.ok(appSrc.includes('isEditableElementFocused() || isVirtualKeyboardLikelyOpen()'));

  // DonationView preserves OCR/receipt safeguards and keeps Name/City >= 16px with keyboard UX hints
  assert.ok(donationSrc.includes('snapOuterViewportSafe'));
  assert.ok(donationSrc.includes('autoComplete="name"'));
  assert.ok(donationSrc.includes('autoComplete="address-level2"'));
  assert.ok(donationSrc.includes('enterKeyHint="next"'));
  assert.ok(donationSrc.includes('enterKeyHint="done"'));
  assert.equal(donationSrc.includes('id="ack-donor-name"') && donationSrc.includes('text-base sm:text-sm font-semibold'), false);

  // Zero live backdrop-blur compositing on sticky reader bars and pinned BottomNav
  for (const file of [
    'src/components/BottomNav.tsx',
    'src/components/GranthReaderView.tsx',
    'src/components/SaramrutView.tsx',
    'src/components/DevotionalDocumentReader.tsx',
    'src/components/StotraSangrahView.tsx',
    'src/components/MantraVibhagReader.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf-8');
    assert.equal(/backdrop-blur-/.test(src), false, `${file} must not apply live backdrop-blur over scrolling text`);
  }

  // GPU ref-driven progress bars (zero React re-renders per scroll frame)
  for (const file of ['src/components/GranthReaderView.tsx', 'src/components/SaramrutView.tsx']) {
    const src = fs.readFileSync(file, 'utf-8');
    assert.ok(src.includes('progressBarRef'), `${file} must update reading progress via GPU ref`);
    assert.ok(src.includes('scaleX('), `${file} must animate reading progress via scaleX transform`);
  }

  // Memoized Calendar/Festivals aggregations and deferred universal search
  assert.ok(fs.readFileSync('src/components/CalendarView.tsx', 'utf-8').includes('useMemo'));
  assert.ok(fs.readFileSync('src/components/FestivalsView.tsx', 'utf-8').includes('useMemo'));
  assert.ok(fs.readFileSync('src/components/SearchModal.tsx', 'utf-8').includes('useDeferredValue'));

  // 16px inputs prevent iOS/iPad auto-zoom across key forms & searches
  for (const file of [
    'src/components/DevotionalDocumentReader.tsx',
    'src/components/MantraVibhagReader.tsx',
    'src/components/GranthSangrahView.tsx',
    'src/components/DayDetailsModal.tsx',
    'src/components/SaramrutView.tsx',
    'src/components/StotraSangrahView.tsx',
    'src/components/NotificationModal.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf-8');
    assert.ok(src.includes('scroll-my-16'), `${file} inputs must include scroll-my-16 for keyboard clearance`);
  }
});

test('MP062 adds non-blocking GPU Japa Mala interaction feedback with reduced-motion suppression and preserved 108 bead accuracy', () => {
  const css = fs.readFileSync('src/index.css', 'utf-8');
  const reducedMotionIdx = css.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(reducedMotionIdx > 0, 'index.css must include prefers-reduced-motion block');
  const reducedMotionCss = css.slice(reducedMotionIdx);

  for (const cls of [
    'mala-ring-ripple',
    'mala-bead-settle',
    'mala-completed-glow',
    'mala-next-cue',
    'mala-count-tick',
    'mala-completion-wave',
    'mala-meru-halo',
  ]) {
    assert.ok(css.includes(`.${cls}`), `Missing animation class .${cls}`);
    assert.ok(reducedMotionCss.includes(`.${cls}`), `.${cls} must be disabled under prefers-reduced-motion`);
  }

  // Mid-chant state: all tactile feedback layers render without altering bead counts
  const midHtml = renderToStaticMarkup(
    React.createElement(RudrakshaJapaMala, {
      japaCount: 42,
      beadPulseCount: 42,
      showCelebration: false,
      language: 'mr',
      tapLabel: 'नामस्मरण',
      targetLabel: 'लक्ष्य: १०८',
      progressPercentage: 39,
      onChant: () => {},
    })
  );
  assert.equal((midHtml.match(/href="#bead-completed"/g) ?? []).length, 41);
  assert.equal((midHtml.match(/href="#bead-remaining"/g) ?? []).length, 66);
  assert.ok(midHtml.includes('mala-count-tick'));
  assert.ok(midHtml.includes('mala-completed-glow'));
  assert.ok(midHtml.includes('mala-next-cue'));
  assert.ok(midHtml.includes('mala-bead-settle'));
  assert.ok(midHtml.includes('mala-ring-ripple'));

  // 108-completion transition: serene completion wave + Meru halo + clean reset to 108 remaining
  const doneHtml = renderToStaticMarkup(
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
  assert.equal((doneHtml.match(/href="#bead-remaining"/g) ?? []).length, 108);
  assert.ok(doneHtml.includes('mala-completion-wave'));
  assert.ok(doneHtml.includes('mala-meru-halo'));

  // Initial idle load: no stray ripple/glow/wave
  const idleHtml = renderToStaticMarkup(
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
  assert.equal(idleHtml.includes('mala-count-tick'), false);
  assert.equal(idleHtml.includes('mala-completed-glow'), false);
  assert.equal(idleHtml.includes('mala-completion-wave'), false);
});

test('MP063 renders prominent Completed Malas achievement summary with natural MR/EN singular/plural labels and zero-shift layout', () => {
  assert.equal(formatCompletedMalasLabel(0, 'mr').fullText, '० माळा पूर्ण');
  assert.equal(formatCompletedMalasLabel(1, 'mr').fullText, '१ माळ पूर्ण');
  assert.equal(formatCompletedMalasLabel(2, 'mr').fullText, '२ माळा पूर्ण');
  assert.equal(formatCompletedMalasLabel(1008, 'mr').fullText, '१,००८ माळा पूर्ण');
  assert.equal(formatCompletedMalasLabel(100000, 'mr').fullText, '१,००,००० माळा पूर्ण');
  assert.equal(formatCompletedMalasLabel(-5, 'mr').fullText, '० माळा पूर्ण');

  assert.equal(formatCompletedMalasLabel(0, 'en').fullText, '0 Malas Completed');
  assert.equal(formatCompletedMalasLabel(1, 'en').fullText, '1 Mala Completed');
  assert.equal(formatCompletedMalasLabel(2, 'en').fullText, '2 Malas Completed');
  assert.equal(formatCompletedMalasLabel(1008, 'en').fullText, '1,008 Malas Completed');
  assert.equal(formatCompletedMalasLabel(Number.NaN, 'en').fullText, '0 Malas Completed');

  assert.equal(formatJapaNumber(27, 'mr'), '२७');
  assert.equal(formatJapaNumber(108, 'mr'), '१०८');
  assert.equal(formatJapaNumber(108, 'en'), '108');

  const origWindow = (globalThis as Record<string, unknown>).window;
  const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;

  const makeStore = (lang: 'mr' | 'en', count: number, malas: number) => {
    const map = new Map<string, string>([
      ['swami_app_lang', lang],
      [JAPA_COUNT_KEY, String(count)],
      [TOTAL_MALAS_KEY, String(malas)],
    ]);
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
      clear: () => map.clear(),
      key: (i: number) => Array.from(map.keys())[i] ?? null,
      get length() {
        return map.size;
      },
    } as Storage;
  };

  try {
    for (const sample of [
      { lang: 'mr' as const, count: 0, malas: 0, expectCount: '०', expectLabel: 'माळा पूर्ण', expectCurrent: '०', expectMarks: ['२७', '५४', '८१', '१०८'] },
      { lang: 'mr' as const, count: 42, malas: 1, expectCount: '१', expectLabel: 'माळ पूर्ण', expectCurrent: '४२', expectMarks: ['२७', '५४', '८१', '१०८'] },
      { lang: 'mr' as const, count: 107, malas: 1008, expectCount: '१,००८', expectLabel: 'माळा पूर्ण', expectCurrent: '१०७', expectMarks: ['२७', '५४', '८१', '१०८'] },
      { lang: 'en' as const, count: 0, malas: 1, expectCount: '1', expectLabel: 'Mala Completed', expectCurrent: '0', expectMarks: ['27', '54', '81', '108'] },
      { lang: 'en' as const, count: 54, malas: 2, expectCount: '2', expectLabel: 'Malas Completed', expectCurrent: '54', expectMarks: ['27', '54', '81', '108'] },
    ]) {
      const store = makeStore(sample.lang, sample.count, sample.malas);
      (globalThis as Record<string, unknown>).localStorage = store;
      (globalThis as Record<string, unknown>).window = { localStorage: store };

      const html = renderToStaticMarkup(
        React.createElement(LanguageProvider, null, React.createElement(NityaSevaView, { initialTab: 'japa' }))
      );

      assert.ok(html.includes('data-testid="japa-completed-summary"'), 'Must render dedicated Completed Malas summary');
      assert.ok(html.includes(`data-testid="japa-completed-count"`), 'Must render prominent Completed Malas numeral');
      assert.ok(html.includes(`>${sample.expectCount}<`), `Expected numeral ${sample.expectCount} in ${sample.lang}`);
      assert.ok(html.includes(sample.expectLabel), `Expected label ${sample.expectLabel} in ${sample.lang}`);
      assert.ok(html.includes(`>${sample.expectCurrent}<`), `Expected current count ${sample.expectCurrent}`);
      for (const mark of sample.expectMarks) {
        assert.ok(html.includes(`>${mark}<`), `Expected quarter milestone ${mark}`);
      }
      assert.ok(html.includes('grid-cols-3'), 'Must keep balanced 3-control bar (Undo / Vibrate / Reset)');
      // Summary appears before the Rudraksha Mala SVG in DOM for immediate mobile visibility
      assert.ok(
        html.indexOf('data-testid="japa-completed-summary"') < html.indexOf('href="#bead-remaining"'),
        'Completed Malas summary must appear above the Mala on mobile'
      );
    }

    // Verify Nitya Seva home card uses grammatically correct singular label at 1 mala
    const mrHomeStore = makeStore('mr', 12, 1);
    (globalThis as Record<string, unknown>).localStorage = mrHomeStore;
    (globalThis as Record<string, unknown>).window = { localStorage: mrHomeStore };
    const mrHomeHtml = renderToStaticMarkup(
      React.createElement(LanguageProvider, null, React.createElement(NityaSevaView))
    );
    assert.ok(mrHomeHtml.includes('१ माळ पूर्ण'), 'Home card must use singular १ माळ पूर्ण for 1 completed mala');

    const enHomeStore = makeStore('en', 12, 1);
    (globalThis as Record<string, unknown>).localStorage = enHomeStore;
    (globalThis as Record<string, unknown>).window = { localStorage: enHomeStore };
    const enHomeHtml = renderToStaticMarkup(
      React.createElement(LanguageProvider, null, React.createElement(NityaSevaView))
    );
    assert.ok(enHomeHtml.includes('1 Mala Completed'), 'Home card must use singular 1 Mala Completed for 1 completed mala');
  } finally {
    (globalThis as Record<string, unknown>).window = origWindow;
    (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
  }
});

