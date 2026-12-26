import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Info,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SacredPothiIcon } from './icons/DevotionalIcons';
import { useLanguage } from '../context/LanguageContext';
import { useBackLayer } from '../utils/navigationStack';
import { scrollContainerInstant } from '../utils/scrollNav';
import { toMarathiDigits } from '../data/saramrut';
import {
  GRANTH_CATALOG,
  GRANTH_SECTIONS_META,
  loadGranthDocument,
} from '../data/granth/granthCatalog';
import type {
  DigitalGranthId,
  GranthDocument,
  GranthId,
} from '../data/granth/granthTypes';
import {
  type GranthProgressState,
  type GranthReaderPrefs,
  loadGranthProgress,
  saveGranthBookmarks,
  saveGranthCompleted,
  saveGranthLastRead,
  saveGranthPrefs,
} from '../utils/granthStorage';
import {
  loadSaramrutCompletedAdhyays,
  loadSaramrutLastRead,
} from '../utils/saramrutStorage';
import { PERSONAL_DATA_RESTORED_EVENT } from '../utils/personalBackup';
import { searchAndRank } from '../utils/bilingualSearch';
import { GranthReaderView } from './GranthReaderView';
import { SaramrutView } from './SaramrutView';

export interface GranthLaunchTarget {
  granthId: GranthId;
  sectionId?: string | null;
  adhyayId?: number | null;
  requestKey: number;
}

export interface GranthSangrahViewProps {
  launchTarget?: GranthLaunchTarget | null;
  onLaunchHandled?: () => void;
}

export const GranthSangrahView: React.FC<GranthSangrahViewProps> = ({
  launchTarget,
  onLaunchHandled,
}) => {
  const { language } = useLanguage();
  const isMr = language === 'mr';

  const [activeGranth, setActiveGranth] = useState<GranthId | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [saramrutInitialAdhyay, setSaramrutInitialAdhyay] = useState<number | null>(null);
  const [loadedDocs, setLoadedDocs] = useState<Partial<Record<DigitalGranthId, GranthDocument>>>({});
  const [loadingGranth, setLoadingGranth] = useState<DigitalGranthId | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [libraryQuery, setLibraryQuery] = useState('');
  const [indexQuery, setIndexQuery] = useState('');
  const [bookmarksOnly, setBookmarksOnly] = useState(false);

  const [progress, setProgress] = useState<Record<DigitalGranthId, GranthProgressState>>(() => ({
    durga: loadGranthProgress('durga'),
    malhari: loadGranthProgress('malhari'),
  }));

  const [saramrutSummary, setSaramrutSummary] = useState(() => ({
    completedCount: loadSaramrutCompletedAdhyays().length,
    lastAdhyayId: loadSaramrutLastRead()?.adhyayId ?? null,
  }));

  const refreshAllProgress = useCallback(() => {
    setProgress({
      durga: loadGranthProgress('durga'),
      malhari: loadGranthProgress('malhari'),
    });
    setSaramrutSummary({
      completedCount: loadSaramrutCompletedAdhyays().length,
      lastAdhyayId: loadSaramrutLastRead()?.adhyayId ?? null,
    });
  }, []);

  useEffect(() => {
    window.addEventListener(PERSONAL_DATA_RESTORED_EVENT, refreshAllProgress);
    return () => window.removeEventListener(PERSONAL_DATA_RESTORED_EVENT, refreshAllProgress);
  }, [refreshAllProgress]);

  const scrollTop = useCallback(() => {
    scrollContainerInstant(0);
  }, []);

  const ensureDocLoaded = useCallback(async (id: DigitalGranthId) => {
    if (loadedDocs[id]) return loadedDocs[id];
    setLoadingGranth(id);
    setLoadError(null);
    try {
      const doc = await loadGranthDocument(id);
      setLoadedDocs(prev => ({ ...prev, [id]: doc }));
      return doc;
    } catch {
      setLoadError(
        isMr
          ? 'ग्रंथ लोड करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
          : 'Could not load this Granth. Please try again.'
      );
      return null;
    } finally {
      setLoadingGranth(curr => (curr === id ? null : curr));
    }
  }, [loadedDocs, isMr]);

  const openGranth = useCallback(
    async (id: GranthId, targetSectionId?: string | null, adhyayId?: number | null) => {
      setLoadError(null);
      setIndexQuery('');
      setBookmarksOnly(false);
      if (id === 'saramrut') {
        setActiveSectionId(null);
        setSaramrutInitialAdhyay(adhyayId ?? null);
        setActiveGranth('saramrut');
        scrollTop();
        return;
      }
      setActiveGranth(id);
      setActiveSectionId(targetSectionId ?? null);
      scrollTop();
      await ensureDocLoaded(id);
    },
    [ensureDocLoaded, scrollTop]
  );

  // Handle cross-tab navigation from universal search
  useEffect(() => {
    if (!launchTarget) return;
    void openGranth(launchTarget.granthId, launchTarget.sectionId ?? null, launchTarget.adhyayId ?? null);
    onLaunchHandled?.();
  }, [launchTarget, openGranth, onLaunchHandled]);

  const backToIndex = useCallback(() => {
    setActiveSectionId(null);
    scrollTop();
  }, [scrollTop]);

  const backToLibrary = useCallback(() => {
    setActiveSectionId(null);
    setActiveGranth(null);
    setSaramrutInitialAdhyay(null);
    refreshAllProgress();
    scrollTop();
  }, [refreshAllProgress, scrollTop]);

  // Natural hardware/UI back stack: Reader -> Index -> Library
  useBackLayer(
    activeGranth === 'durga' || activeGranth === 'malhari',
    'granth-index',
    'subview',
    backToLibrary
  );
  useBackLayer(
    (activeGranth === 'durga' || activeGranth === 'malhari') && activeSectionId !== null,
    'granth-reader',
    'subview',
    backToIndex
  );
  useBackLayer(
    activeGranth === 'saramrut',
    'granth-saramrut',
    'subview',
    backToLibrary
  );

  const openSection = useCallback(
    async (granthId: DigitalGranthId, sectionId: string) => {
      setActiveSectionId(sectionId);
      setProgress(prev => {
        const current = prev[granthId];
        const nextLast = {
          sectionId,
          scrollPercent: current.lastRead?.sectionId === sectionId ? current.lastRead.scrollPercent : 0,
          updatedAt: Date.now(),
        };
        saveGranthLastRead(granthId, nextLast);
        return { ...prev, [granthId]: { ...current, lastRead: nextLast } };
      });
      await ensureDocLoaded(granthId);
    },
    [ensureDocLoaded]
  );

  const handleToggleBookmark = useCallback((granthId: DigitalGranthId, sectionId: string) => {
    setProgress(prev => {
      const current = prev[granthId];
      const has = current.bookmarks.includes(sectionId);
      const next = has
        ? current.bookmarks.filter(id => id !== sectionId)
        : [...current.bookmarks, sectionId];
      saveGranthBookmarks(granthId, next);
      return { ...prev, [granthId]: { ...current, bookmarks: next } };
    });
  }, []);

  const handleToggleComplete = useCallback((granthId: DigitalGranthId, sectionId: string) => {
    setProgress(prev => {
      const current = prev[granthId];
      const has = current.completedSections.includes(sectionId);
      const next = has
        ? current.completedSections.filter(id => id !== sectionId)
        : [...current.completedSections, sectionId];
      saveGranthCompleted(granthId, next);
      return { ...prev, [granthId]: { ...current, completedSections: next } };
    });
  }, []);

  const handleChangePrefs = useCallback((granthId: DigitalGranthId, nextPrefs: GranthReaderPrefs) => {
    saveGranthPrefs(granthId, nextPrefs);
    setProgress(prev => ({
      ...prev,
      [granthId]: { ...prev[granthId], readerPrefs: nextPrefs },
    }));
  }, []);

  const handleScrollProgress = useCallback(
    (granthId: DigitalGranthId, sectionId: string, percent: number) => {
      setProgress(prev => {
        const current = prev[granthId];
        const nextLast = { sectionId, scrollPercent: percent, updatedAt: Date.now() };
        saveGranthLastRead(granthId, nextLast);
        return { ...prev, [granthId]: { ...current, lastRead: nextLast } };
      });
    },
    []
  );

  const formatNum = (n: number) => (isMr ? toMarathiDigits(n) : String(n));

  // Cross-Granth section search inside Library view
  const librarySectionMatches = useMemo(() => {
    const q = libraryQuery.trim();
    if (!q) return [];
    const allMeta = [
      ...GRANTH_SECTIONS_META.durga.map(s => ({ granthId: 'durga' as DigitalGranthId, granthTitleMr: 'श्री दुर्गा सप्तशती', granthTitleEn: 'Durga Saptashati', sec: s })),
      ...GRANTH_SECTIONS_META.malhari.map(s => ({ granthId: 'malhari' as DigitalGranthId, granthTitleMr: 'श्री मल्हारी सप्तशती', granthTitleEn: 'Malhari Saptashati', sec: s })),
    ];
    return searchAndRank(
      allMeta,
      q,
      item => [item.sec.titleMr, item.sec.titleEn, item.granthTitleMr, item.granthTitleEn],
      item => [item.sec.printedIndexNo ?? '', item.sec.printedRangeLabel, item.sec.id.replace(/_/g, ' ')]
    ).slice(0, 12);
  }, [libraryQuery]);

  const filteredGranths = useMemo(() => {
    if (!libraryQuery.trim()) return GRANTH_CATALOG;
    return searchAndRank(
      GRANTH_CATALOG,
      libraryQuery,
      g => [g.titleMr, g.titleEn, g.subtitleMr, g.subtitleEn],
      g => g.searchKeywords
    );
  }, [libraryQuery]);

  // 1) Existing preserved Saramrut View
  if (activeGranth === 'saramrut') {
    return (
      <SaramrutView
        onBackToLibrary={backToLibrary}
        initialAdhyayId={saramrutInitialAdhyay}
        onInitialAdhyayHandled={() => setSaramrutInitialAdhyay(null)}
      />
    );
  }

  // 2) Active Digital Granth (Durga / Malhari): Reader or Index
  if (activeGranth === 'durga' || activeGranth === 'malhari') {
    const granthEntry = GRANTH_CATALOG.find(g => g.id === activeGranth)!;
    const sectionsMeta = GRANTH_SECTIONS_META[activeGranth];
    const gProgress = progress[activeGranth];
    const doc = loadedDocs[activeGranth] ?? null;

    // Reader View
    if (activeSectionId) {
      if (loadingGranth === activeGranth && !doc) {
        return (
          <div className="rounded-2xl bg-white border border-orange-200/80 p-10 text-center space-y-3 shadow-xs">
            <Loader2 className="w-7 h-7 animate-spin text-orange-600 mx-auto" />
            <p className="text-sm font-bold text-orange-950">
              {isMr ? `${granthEntry.titleMr} उघडत आहे...` : `Loading ${granthEntry.titleEn}...`}
            </p>
          </div>
        );
      }

      if (loadError || !doc) {
        return (
          <div className="rounded-2xl bg-white border border-red-200 p-6 text-center space-y-3">
            <AlertTriangle className="w-6 h-6 text-red-600 mx-auto" />
            <p className="text-sm font-bold text-red-900">
              {loadError ?? (isMr ? 'ग्रंथ उघडता आला नाही.' : 'Could not open this Granth.')}
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => void ensureDocLoaded(activeGranth)}
                className="min-h-[40px] px-4 rounded-xl bg-orange-600 text-white text-xs font-black cursor-pointer"
              >
                {isMr ? 'पुन्हा प्रयत्न करा' : 'Retry'}
              </button>
              <button
                type="button"
                onClick={backToIndex}
                className="min-h-[40px] px-4 rounded-xl bg-slate-100 text-slate-800 text-xs font-black cursor-pointer"
              >
                {isMr ? 'मागे जा' : 'Back'}
              </button>
            </div>
          </div>
        );
      }

      const sectionIdx = doc.sections.findIndex(s => s.id === activeSectionId);
      const section = sectionIdx >= 0 ? doc.sections[sectionIdx] : doc.sections[0];
      const safeIdx = sectionIdx >= 0 ? sectionIdx : 0;

      return (
        <GranthReaderView
          doc={doc}
          section={section}
          sectionIndex={safeIdx}
          totalSections={doc.sections.length}
          isBookmarked={gProgress.bookmarks.includes(section.id)}
          isCompleted={gProgress.completedSections.includes(section.id)}
          prefs={gProgress.readerPrefs}
          initialScrollPercent={
            gProgress.lastRead?.sectionId === section.id ? gProgress.lastRead.scrollPercent : 0
          }
          onBack={backToIndex}
          onPrev={() => {
            if (safeIdx > 0) void openSection(activeGranth, doc.sections[safeIdx - 1].id);
          }}
          onNext={() => {
            if (safeIdx < doc.sections.length - 1) {
              void openSection(activeGranth, doc.sections[safeIdx + 1].id);
            }
          }}
          onToggleBookmark={() => handleToggleBookmark(activeGranth, section.id)}
          onToggleComplete={() => handleToggleComplete(activeGranth, section.id)}
          onChangePrefs={next => handleChangePrefs(activeGranth, next)}
          onScrollProgress={pct => handleScrollProgress(activeGranth, section.id, pct)}
        />
      );
    }

    // Index View (Original अनुक्रमणिका order)
    const filteredSections = searchAndRank(
      bookmarksOnly
        ? sectionsMeta.filter(s => gProgress.bookmarks.includes(s.id))
        : sectionsMeta,
      indexQuery,
      s => [s.titleMr, s.titleEn],
      s => [s.printedIndexNo ?? '', s.printedRangeLabel, s.id.replace(/_/g, ' ')]
    );

    const lastReadMeta = gProgress.lastRead
      ? sectionsMeta.find(s => s.id === gProgress.lastRead?.sectionId) ?? null
      : null;

    const completionPct = Math.round((gProgress.completedSections.length / sectionsMeta.length) * 100);

    return (
      <div className="space-y-4">
        {/* Index header card */}
        <div className="rounded-2xl bg-gradient-to-br from-[#FFF9EE] via-white to-amber-50/70 border border-amber-200/80 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={backToLibrary}
              className="min-h-[38px] px-3 rounded-xl bg-amber-900/8 hover:bg-amber-900/15 text-[#4A2511] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{isMr ? 'ग्रंथसंग्रह' : 'Library'}</span>
            </button>

            <span className="text-[10px] font-bold text-amber-900 bg-amber-100 border border-amber-300/80 rounded-lg px-2 py-1 text-right">
              {isMr ? 'AI-प्रूफरीड · पडताळणी प्रलंबित' : 'AI-proofread · Verification pending'}
            </span>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-black text-orange-950">{granthEntry.titleMr}</h2>
            <p className="text-xs font-semibold text-amber-800 mt-0.5">
              {isMr ? granthEntry.subtitleMr : granthEntry.subtitleEn}
            </p>
          </div>

          {granthEntry.omissionNoteMr && (
            <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-2 leading-snug">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <span>{isMr ? granthEntry.omissionNoteMr : granthEntry.omissionNoteEn}</span>
            </p>
          )}

          {/* Progress bar + Continue Reading */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs font-bold text-amber-950 tabular-nums">
              <span>
                {isMr
                  ? `प्रगती: ${formatNum(gProgress.completedSections.length)} / ${formatNum(sectionsMeta.length)} विभाग`
                  : `Progress: ${gProgress.completedSections.length} / ${sectionsMeta.length} sections`}
              </span>
              <span>{formatNum(completionPct)}%</span>
            </div>
            <div className="h-2 rounded-full bg-amber-900/10 overflow-hidden">
              <div
                className="h-full bg-orange-600 rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            {lastReadMeta && (
              <button
                type="button"
                onClick={() => void openSection(activeGranth, lastReadMeta.id)}
                className="w-full min-h-[44px] mt-1 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black flex items-center justify-between gap-2 shadow-2xs cursor-pointer transition active:scale-[0.99]"
              >
                <span className="truncate flex items-center gap-2">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>
                    {isMr ? 'वाचन पुढे चालू ठेवा:' : 'Continue Reading:'} {lastReadMeta.titleMr}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Search & Bookmarks filter */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-amber-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={indexQuery}
              onChange={e => setIndexQuery(e.target.value)}
              placeholder={
                isMr
                  ? 'अध्याय किंवा विभाग शोधा (मराठी / English)...'
                  : 'Search chapter or section (Marathi / English)...'
              }
              className="w-full min-h-[42px] pl-9 pr-9 rounded-xl bg-white border border-orange-200/80 text-base font-medium text-slate-900 placeholder:text-slate-400 scroll-my-16 focus:outline-none focus:border-orange-500"
            />
            {indexQuery && (
              <button
                type="button"
                onClick={() => setIndexQuery('')}
                className="w-7 h-7 rounded-lg flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={isMr ? 'शोध साफ करा' : 'Clear search'}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setBookmarksOnly(v => !v)}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0 ${
              bookmarksOnly
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-white text-orange-950 border-orange-200/80 hover:bg-amber-50'
            }`}
          >
            <Bookmark className="w-4 h-4 shrink-0" />
            <span>
              {isMr ? 'बुकमार्क' : 'Bookmarks'} ({formatNum(gProgress.bookmarks.length)})
            </span>
          </button>
        </div>

        {/* Original अनुक्रमणिका section list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black tracking-wide text-orange-950">
              {isMr ? 'मूळ अनुक्रमणिका' : 'Original Index'}
            </h3>
            <span className="text-[11px] font-semibold text-amber-800 tabular-nums">
              {formatNum(filteredSections.length)} {isMr ? 'विभाग' : 'sections'}
            </span>
          </div>

          {filteredSections.length === 0 ? (
            <div className="rounded-2xl bg-white border border-orange-200/70 p-6 text-center text-sm text-slate-600 font-medium">
              {bookmarksOnly
                ? isMr
                  ? 'अद्याप कोणताही विभाग बुकमार्क केलेला नाही.'
                  : 'No bookmarked sections yet.'
                : isMr
                ? 'शोधलेल्या नावाशी जुळणारा विभाग आढळला नाही.'
                : 'No matching section found.'}
            </div>
          ) : (
            <div className="divide-y divide-amber-900/8 rounded-2xl bg-white border border-orange-200/80 overflow-hidden shadow-2xs">
              {filteredSections.map(sec => {
                const isDone = gProgress.completedSections.includes(sec.id);
                const isSaved = gProgress.bookmarks.includes(sec.id);
                const isLast = gProgress.lastRead?.sectionId === sec.id;
                return (
                  <div
                    key={sec.id}
                    className={`flex items-center gap-2 px-3 py-3 transition hover:bg-amber-50/70 ${
                      isLast ? 'bg-orange-50/60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void openSection(activeGranth, sec.id)}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black tabular-nums shrink-0 ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          sec.printedIndexNo ?? '•'
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold text-orange-950 leading-snug">
                          {sec.titleMr}
                        </span>
                        <span className="block text-[11px] font-medium text-slate-500 mt-0.5 tabular-nums">
                          {sec.titleEn} · {isMr ? `पान ${sec.printedRangeLabel}` : `p. ${sec.printedRangeLabel}`}
                        </span>
                        {sec.hasPendingVerification && (
                          <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-red-800 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            {isMr ? 'U-01 मंत्र पडताळणी प्रलंबित' : 'U-01 mantra verification pending'}
                          </span>
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(activeGranth, sec.id)}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition ${
                        isSaved
                          ? 'text-amber-600 bg-amber-100'
                          : 'text-slate-400 hover:text-amber-700 hover:bg-amber-50'
                      }`}
                      aria-label={isMr ? 'बुकमार्क' : 'Toggle bookmark'}
                    >
                      {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3) Granth Sangrah Library View (3 Granthas — NO Bhagwat placeholder)
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-[#FFF8EA] via-white to-orange-50/70 border border-orange-200/80 p-4 sm:p-5 shadow-xs space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-orange-950 flex items-center gap-2">
              <SacredPothiIcon className="w-6 h-6 text-orange-700 shrink-0" aria-hidden="true" />
              <span>{isMr ? 'ग्रंथसंग्रह' : 'Granth Sangrah'}</span>
            </h2>
            <p className="text-xs font-semibold text-amber-800 mt-1 leading-relaxed">
              {isMr
                ? 'श्री स्वामी चरित्र सारामृत, श्री दुर्गा सप्तशती व श्री मल्हारी सप्तशती — मूळ मराठी/संस्कृत पठणासाठी ऑफलाईन उपलब्ध.'
                : 'Read Shri Swami Charitra Saramrut, Durga Saptashati & Malhari Saptashati offline in original Marathi/Sanskrit.'}
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-1" />
        </div>

        {/* Bilingual library search */}
        <div className="relative pt-1">
          <Search className="w-4 h-4 text-amber-700 absolute left-3 top-[calc(50%+2px)] -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={libraryQuery}
            onChange={e => setLibraryQuery(e.target.value)}
            placeholder={
              isMr
                ? 'ग्रंथ किंवा अध्याय शोधा (उदा. Durga, कवच, तळी भरणे, सारामृत)...'
                : 'Search Granth or chapter (e.g. Durga, Kavach, Malhari, Saramrut)...'
            }
            className="w-full min-h-[42px] pl-9 pr-9 rounded-xl bg-white border border-orange-200/90 text-base font-medium text-slate-900 placeholder:text-slate-400 scroll-my-16 focus:outline-none focus:border-orange-500"
          />
          {libraryQuery && (
            <button
              type="button"
              onClick={() => setLibraryQuery('')}
              className="w-7 h-7 rounded-lg flex items-center justify-center absolute right-2 top-[calc(50%+2px)] -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label={isMr ? 'शोध साफ करा' : 'Clear search'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3 Granth Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {filteredGranths.map(granth => {
          const isSaramrut = granth.id === 'saramrut';
          const digitalId = isSaramrut ? null : (granth.id as DigitalGranthId);
          const completedCount = isSaramrut
            ? saramrutSummary.completedCount
            : progress[digitalId!].completedSections.length;
          const pct = Math.round((completedCount / granth.sectionCount) * 100);
          const lastReadLabel = isSaramrut
            ? saramrutSummary.lastAdhyayId
              ? isMr
                ? `अध्याय ${formatNum(saramrutSummary.lastAdhyayId)}`
                : `Adhyay ${saramrutSummary.lastAdhyayId}`
              : null
            : (() => {
                const lr = progress[digitalId!].lastRead;
                if (!lr) return null;
                const meta = GRANTH_SECTIONS_META[digitalId!].find(s => s.id === lr.sectionId);
                return meta ? meta.titleMr : null;
              })();

          return (
            <div
              key={granth.id}
              className="rounded-2xl bg-white border border-orange-200/80 shadow-xs p-4 flex flex-col gap-3"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-black text-orange-800 bg-orange-50 border border-orange-200 rounded-lg px-2 py-0.5">
                    {isMr ? granth.badgeMr : granth.badgeEn}
                  </span>
                  {granth.ownerVerification === 'pending' && (
                    <span className="text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5">
                      {isMr ? 'पडताळणी प्रलंबित' : 'Pending review'}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-black text-orange-950 leading-snug pt-0.5">
                  {granth.titleMr}
                </h3>
                <p className="text-xs font-semibold text-slate-600">
                  {isMr ? granth.subtitleMr : granth.subtitleEn}
                </p>

                {granth.hasPendingUnresolved && (
                  <p className="text-[11px] font-semibold text-red-800 flex items-center gap-1 pt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isMr
                        ? '४७-वर्णी मंत्र (U-01) पडताळणी प्रलंबित'
                        : '47-varna mantra (U-01) pending verification'}
                    </span>
                  </p>
                )}
              </div>

              {/* Independent Progress */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-900 tabular-nums">
                  <span>
                    {formatNum(completedCount)} / {formatNum(granth.sectionCount)}{' '}
                    {isMr ? (isSaramrut ? 'अध्याय' : 'विभाग') : isSaramrut ? 'Adhyays' : 'sections'}
                  </span>
                  <span>{formatNum(pct)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-amber-900/10 overflow-hidden">
                  <div
                    className="h-full bg-orange-600 rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => void openGranth(granth.id)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-[0.99]"
                >
                  <SacredPothiIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isMr ? 'ग्रंथ उघडा' : 'Open Granth'}</span>
                </button>
                {lastReadLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isSaramrut) {
                        void openGranth('saramrut', null, saramrutSummary.lastAdhyayId);
                      } else {
                        const lr = progress[digitalId!].lastRead;
                        void openGranth(granth.id, lr?.sectionId ?? null);
                      }
                    }}
                    className="w-full min-h-[36px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-[11px] font-bold flex items-center justify-between gap-2 cursor-pointer transition"
                  >
                    <span className="truncate">
                      {isMr ? 'पुढे वाचा:' : 'Continue:'} {lastReadLabel}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Matching chapters across Durga & Malhari when searching */}
      {libraryQuery.trim().length > 0 && librarySectionMatches.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-black text-orange-950 px-1">
            {isMr
              ? `जुळणारे विभाग (${formatNum(librarySectionMatches.length)})`
              : `Matching Sections (${librarySectionMatches.length})`}
          </h3>
          <div className="divide-y divide-amber-900/8 rounded-2xl bg-white border border-orange-200/80 overflow-hidden shadow-2xs">
            {librarySectionMatches.map(match => (
              <button
                key={`${match.granthId}_${match.sec.id}`}
                type="button"
                onClick={() => void openGranth(match.granthId, match.sec.id)}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-amber-50/70 transition cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-orange-950 truncate">{match.sec.titleMr}</p>
                  <p className="text-[11px] text-slate-500 font-medium truncate">
                    {isMr ? match.granthTitleMr : match.granthTitleEn} · {match.sec.titleEn}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {libraryQuery.trim().length > 0 &&
        filteredGranths.length === 0 &&
        librarySectionMatches.length === 0 && (
          <div className="rounded-2xl bg-white border border-orange-200/80 p-6 text-center text-sm text-slate-600 font-medium">
            {isMr
              ? 'या शोधासाठी कोणताही ग्रंथ किंवा विभाग आढळला नाही.'
              : 'No matching Granth or section found for your search.'}
          </div>
        )}
    </div>
  );
};
