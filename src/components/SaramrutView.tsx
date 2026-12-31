import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import {
  SARAMRUT_ADHYAYS,
  TOTAL_SARAMRUT_VERSES,
  SaramrutAdhyay,
  ParayanMode,
  ReaderTheme,
  ReaderFontSize,
  getParayanSchedule,
  getParayanDayForAdhyay,
  toMarathiDigits,
} from '../data/saramrut';
import { useLanguage } from '../context/LanguageContext';
import { templeSound } from '../utils/audioChime';
import { useBackLayer } from '../utils/navigationStack';
import { useOutsideDismiss } from '../hooks/useOutsideDismiss';
import { prepareSearchQuery, scoreSearchMatch } from '../utils/bilingualSearch';
import { getIntentionalScrollBehavior, scrollContainerInstant } from '../utils/scrollNav';
import {
  SARAMRUT_STORAGE_KEYS,
  SaramrutLastReadState as LastReadState,
  SaramrutReaderPrefs as ReaderPrefs,
  loadSaramrutBookmark,
  loadSaramrutCompletedAdhyays,
  loadSaramrutLastRead,
  loadSaramrutParayanMode,
  loadSaramrutReaderPrefs,
  saveSaramrutStorageValue,
} from '../utils/saramrutStorage';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  X,
  BookOpen,
  Sun,
  Moon,
  ScrollText,
  Type,
  Sparkles,
} from 'lucide-react';

const FONT_SIZE_CLASSES: Record<ReaderFontSize, { verse: string; label: string; sample: string }> = {
  sm: { verse: 'text-[15px] leading-[1.9]', label: 'A-', sample: '15px' },
  md: { verse: 'text-[17px] leading-[1.95]', label: 'A', sample: '17px' },
  lg: { verse: 'text-[20px] leading-[2.0]', label: 'A+', sample: '20px' },
  xl: { verse: 'text-[23px] leading-[2.05]', label: 'A++', sample: '23px' },
};

const READER_THEME_STYLES: Record<
  ReaderTheme,
  {
    surface: string;
    topBar: string;
    text: string;
    muted: string;
    heading: string;
    numeral: string;
    divider: string;
    popover: string;
    btnNeutral: string;
    closingBox: string;
  }
> = {
  parchment: {
    surface: 'bg-[#FBF5E6] text-[#2B1B12] border-amber-300/80',
    topBar: 'bg-[#FBF5E6]/95 border-amber-300/70 text-[#2B1B12]',
    text: 'text-[#2B1B12]',
    muted: 'text-[#7A593E]',
    heading: 'text-[#6B2608]',
    numeral: 'text-[#B45309]',
    divider: 'border-amber-900/10',
    popover: 'bg-[#FFFDF7] border-amber-300 text-[#2B1B12]',
    btnNeutral: 'bg-amber-900/8 hover:bg-amber-900/15 text-[#4A2511]',
    closingBox: 'bg-amber-900/[0.05] border-amber-900/15 text-[#5C230A]',
  },
  light: {
    surface: 'bg-white text-slate-900 border-orange-200/80',
    topBar: 'bg-white/95 border-slate-200 text-slate-900',
    text: 'text-slate-900',
    muted: 'text-slate-500',
    heading: 'text-orange-950',
    numeral: 'text-orange-700',
    divider: 'border-slate-100',
    popover: 'bg-white border-slate-200 text-slate-900',
    btnNeutral: 'bg-slate-100 hover:bg-slate-200 text-slate-800',
    closingBox: 'bg-orange-50/70 border-orange-200/70 text-orange-950',
  },
  night: {
    surface: 'bg-[#1A1512] text-[#F3E8D6] border-stone-700/80',
    topBar: 'bg-[#1A1512]/95 border-stone-800 text-[#F3E8D6]',
    text: 'text-[#F3E8D6]',
    muted: 'text-[#B8A38C]',
    heading: 'text-amber-300',
    numeral: 'text-amber-400',
    divider: 'border-stone-800',
    popover: 'bg-[#26201B] border-stone-700 text-[#F3E8D6]',
    btnNeutral: 'bg-stone-800 hover:bg-stone-700 text-[#F3E8D6]',
    closingBox: 'bg-stone-900/90 border-stone-700 text-amber-200',
  },
};

/** Splits a verse ending in ॥१२॥ into [body, numeral] so the verse number renders cleanly. */
function splitVerseAndMarker(verse: string): { body: string; marker: string } {
  const match = verse.match(/(॥[०-९]+॥)\s*$/);
  if (!match) return { body: verse, marker: '' };
  return {
    body: verse.slice(0, match.index).trim(),
    marker: match[1],
  };
}

export interface SaramrutViewProps {
  onBackToLibrary?: () => void;
  initialAdhyayId?: number | null;
  onInitialAdhyayHandled?: () => void;
}

export const SaramrutView: React.FC<SaramrutViewProps> = ({
  onBackToLibrary,
  initialAdhyayId,
  onInitialAdhyayHandled,
}) => {
  const { language, t } = useLanguage();

  // Persistent state (validated safely without mutating/resetting on init)
  const [parayanMode, setParayanMode] = useState<ParayanMode>(loadSaramrutParayanMode);
  const [completedAdhyays, setCompletedAdhyays] = useState<number[]>(loadSaramrutCompletedAdhyays);
  const [bookmarkedAdhyay, setBookmarkedAdhyay] = useState<number | null>(loadSaramrutBookmark);
  const [lastRead, setLastRead] = useState<LastReadState | null>(loadSaramrutLastRead);
  const [readerPrefs, setReaderPrefs] = useState<ReaderPrefs>(loadSaramrutReaderPrefs);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Active reader & UI state
  const [activeAdhyayId, setActiveAdhyayId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showQuickJump, setShowQuickJump] = useState(false);
  const [showScheduleDays, setShowScheduleDays] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showAppearanceMenu, setShowAppearanceMenu] = useState(false);
  const [completionToast, setCompletionToast] = useState<string | null>(null);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const pendingRestorePercentRef = useRef<number | null>(null);
  const listScrollTopRef = useRef(0);
  const readerTopRef = useRef<HTMLDivElement | null>(null);
  const topBarRef = useRef<HTMLDivElement | null>(null);
  const closeAppearanceMenu = useCallback(() => setShowAppearanceMenu(false), []);
  const topBarRefs = useMemo(() => [topBarRef], []);
  useOutsideDismiss(showAppearanceMenu, topBarRefs, closeAppearanceMenu);

  const setBarPercent = (pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${clamped / 100})`;
    }
  };

  // Refs prevent accidental writes during initial mount / StrictMode re-invocation
  const prevParayanModeRef = useRef(parayanMode);
  const prevCompletedRef = useRef(completedAdhyays);
  const prevBookmarkRef = useRef(bookmarkedAdhyay);
  const prevLastReadRef = useRef(lastRead);
  const prevPrefsRef = useRef(readerPrefs);

  const persistSaramrutKey = useCallback(
    (key: string, value: unknown) => {
      const res = saveSaramrutStorageValue(key, value);
      if (!res.ok) {
        setStorageWarning(
          res.errorType === 'quota'
            ? language === 'mr'
              ? 'डिव्हाइस स्टोरेज भरले आहे — सारामृत प्रगती सेव्ह करता आली नाही.'
              : 'Device storage is full — Saramrut progress could not be saved.'
            : language === 'mr'
            ? 'डिव्हाइस स्टोरेज उपलब्ध नाही — बदल तात्पुरते आहेत.'
            : 'Device storage unavailable — changes are temporary for this session.'
        );
      } else {
        setStorageWarning(null);
      }
    },
    [language]
  );

  // Sync persistent state to localStorage only after state changes post-mount
  useEffect(() => {
    if (prevParayanModeRef.current === parayanMode) return;
    prevParayanModeRef.current = parayanMode;
    persistSaramrutKey(SARAMRUT_STORAGE_KEYS.parayanMode, parayanMode);
  }, [parayanMode, persistSaramrutKey]);

  useEffect(() => {
    if (prevCompletedRef.current === completedAdhyays) return;
    prevCompletedRef.current = completedAdhyays;
    persistSaramrutKey(SARAMRUT_STORAGE_KEYS.completed, completedAdhyays);
  }, [completedAdhyays, persistSaramrutKey]);

  useEffect(() => {
    if (prevBookmarkRef.current === bookmarkedAdhyay) return;
    prevBookmarkRef.current = bookmarkedAdhyay;
    persistSaramrutKey(SARAMRUT_STORAGE_KEYS.bookmark, bookmarkedAdhyay);
  }, [bookmarkedAdhyay, persistSaramrutKey]);

  useEffect(() => {
    if (prevLastReadRef.current === lastRead) return;
    prevLastReadRef.current = lastRead;
    if (lastRead) {
      persistSaramrutKey(SARAMRUT_STORAGE_KEYS.lastRead, lastRead);
    }
  }, [lastRead, persistSaramrutKey]);

  useEffect(() => {
    if (prevPrefsRef.current === readerPrefs) return;
    prevPrefsRef.current = readerPrefs;
    persistSaramrutKey(SARAMRUT_STORAGE_KEYS.prefs, readerPrefs);
  }, [readerPrefs, persistSaramrutKey]);

  const activeAdhyay: SaramrutAdhyay | null = useMemo(
    () => (activeAdhyayId ? SARAMRUT_ADHYAYS.find(a => a.id === activeAdhyayId) || null : null),
    [activeAdhyayId]
  );

  const parayanSchedule = useMemo(() => getParayanSchedule(parayanMode), [parayanMode]);

  const completedSet = useMemo(() => new Set(completedAdhyays), [completedAdhyays]);

  // Identify current Parayan day (first day with any incomplete Adhyay, or last day if all done)
  const currentParayanDay = useMemo(() => {
    const firstIncomplete = parayanSchedule.find(day =>
      day.adhyayIds.some(id => !completedSet.has(id))
    );
    return firstIncomplete || parayanSchedule[parayanSchedule.length - 1];
  }, [parayanSchedule, completedSet]);

  const progressPercent = Math.round((completedAdhyays.length / 21) * 100);
  const isAllComplete = completedAdhyays.length === 21;

  // Open an Adhyay (optionally restoring scroll percent when resuming)
  const openAdhyay = useCallback(
    (id: number, restorePercent?: number) => {
      if (activeAdhyayId === null && typeof document !== 'undefined') {
        const scrollEl = document.getElementById('app-scroll-container');
        listScrollTopRef.current = scrollEl ? scrollEl.scrollTop : window.scrollY;
      }
      setShowAppearanceMenu(false);
      setActiveAdhyayId(id);
      pendingRestorePercentRef.current = typeof restorePercent === 'number' ? restorePercent : 0;
      setBarPercent(typeof restorePercent === 'number' ? restorePercent : 0);
      setLastRead(prev => ({
        adhyayId: id,
        scrollPercent:
          typeof restorePercent === 'number'
            ? restorePercent
            : prev?.adhyayId === id
            ? prev.scrollPercent
            : 0,
        updatedAt: new Date().toISOString(),
      }));
    },
    [activeAdhyayId]
  );

  const closeAdhyay = useCallback(() => {
    const restoreTop = listScrollTopRef.current;
    setShowAppearanceMenu(false);
    setActiveAdhyayId(null);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        scrollContainerInstant(restoreTop);
      });
    }
  }, []);

  useBackLayer(activeAdhyayId !== null, 'saramrut-adhyay', 'subview', closeAdhyay);

  // Instant scroll-to-top before paint on chapter switch; preserve intentional continue-reading restore
  useLayoutEffect(() => {
    if (activeAdhyayId === null) return;
    if (typeof document !== 'undefined') {
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
        active.blur();
      }
    }
    const targetPct = pendingRestorePercentRef.current ?? 0;
    pendingRestorePercentRef.current = null;

    if (targetPct <= 2) {
      scrollContainerInstant(0);
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      const behavior = getIntentionalScrollBehavior();
      const scrollEl = document.getElementById('app-scroll-container');
      if (scrollEl) {
        const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
        if (maxScroll > 0) {
          const top = Math.round((targetPct / 100) * maxScroll);
          if (behavior === 'smooth') {
            scrollEl.scrollTo({ top, behavior });
          } else {
            scrollContainerInstant(top, scrollEl);
          }
          return;
        }
      }
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        const top = Math.round((targetPct / 100) * docHeight);
        if (behavior === 'smooth') {
          window.scrollTo({ top, behavior });
        } else {
          scrollContainerInstant(top);
        }
        return;
      }
      scrollContainerInstant(0);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [activeAdhyayId]);

  // Track reading scroll depth and persist lastRead progress
  useEffect(() => {
    if (activeAdhyayId === null) return;

    const scrollEl = document.getElementById('app-scroll-container');
    let rafId = 0;
    let saveTimeout = 0;

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const currentScroll = scrollEl ? scrollEl.scrollTop : window.scrollY;
        const maxScroll = scrollEl
          ? scrollEl.scrollHeight - scrollEl.clientHeight
          : document.documentElement.scrollHeight - window.innerHeight;
        const pct = maxScroll > 0 ? Math.min(100, Math.max(0, Math.round((currentScroll / maxScroll) * 100))) : 0;
        setBarPercent(pct);

        window.clearTimeout(saveTimeout);
        saveTimeout = window.setTimeout(() => {
          setLastRead({
            adhyayId: activeAdhyayId,
            scrollPercent: pct,
            updatedAt: new Date().toISOString(),
          });
        }, 350);
      });
    };

    const target: EventTarget = scrollEl ?? window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(saveTimeout);
    };
  }, [activeAdhyayId]);

  const toggleCompleted = (id: number) => {
    const alreadyDone = completedSet.has(id);
    if (alreadyDone) {
      setCompletedAdhyays(prev => prev.filter(x => x !== id));
    } else {
      const nextList = [...completedAdhyays, id].sort((a, b) => a - b);
      setCompletedAdhyays(nextList);
      templeSound.playBell(660, 0.45);
      const msg =
        nextList.length === 21
          ? t('saramrutParayanDone')
          : language === 'mr'
          ? `अध्याय ${toMarathiDigits(id)} पूर्ण नोंदवले (${toMarathiDigits(nextList.length)}/२१)`
          : `Adhyay ${id} marked complete (${nextList.length}/21)`;
      setCompletionToast(msg);
      window.setTimeout(() => setCompletionToast(null), 3200);
    }
  };

  const toggleBookmark = (id: number) => {
    setBookmarkedAdhyay(prev => (prev === id ? null : id));
  };

  const handleResetParayan = () => {
    setCompletedAdhyays([]);
    setShowResetConfirm(false);
    templeSound.playBell(520, 0.25);
  };

  // Handle optional deep-link jump from Granth Sangrah / Universal Search
  useEffect(() => {
    if (!initialAdhyayId) return;
    if (SARAMRUT_ADHYAYS.some(a => a.id === initialAdhyayId)) {
      setActiveAdhyayId(initialAdhyayId);
    }
    onInitialAdhyayHandled?.();
  }, [initialAdhyayId, onInitialAdhyayHandled]);

  // Search across Adhyay numbers, titles, themes, and verses using shared bilingual search (returns optional matched snippet)
  const filteredAdhyays = useMemo(() => {
    const prepared = prepareSearchQuery(searchQuery);
    if (!prepared) {
      return SARAMRUT_ADHYAYS.map(adhyay => ({ adhyay, matchedVerse: null as string | null }));
    }

    const scored: { adhyay: SaramrutAdhyay; matchedVerse: string | null; score: number }[] = [];
    for (const adhyay of SARAMRUT_ADHYAYS) {
      const metaScore = scoreSearchMatch(
        prepared,
        [adhyay.id, adhyay.titleMr, adhyay.titleEn],
        [adhyay.subtitleMr, adhyay.subtitleEn, 'saramrut', 'adhyay', 'सारामृत', 'अध्याय']
      );

      let verseMatch: string | null = null;
      let verseScore = 0;
      for (const v of adhyay.verses) {
        const s = scoreSearchMatch(prepared, [v]);
        if (s > verseScore) {
          verseScore = s;
          verseMatch = v;
        }
        if (s >= 100) break;
      }

      if (metaScore > 0 || verseScore > 0) {
        scored.push({
          adhyay,
          matchedVerse: verseMatch,
          score: Math.max(metaScore, verseScore),
        });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map(({ adhyay, matchedVerse }) => ({ adhyay, matchedVerse }));
  }, [searchQuery]);

  // ============================================================================
  // VIEW 2: FOCUSED ADHYAY READER VIEW
  // ============================================================================
  if (activeAdhyay) {
    const theme = READER_THEME_STYLES[readerPrefs.theme];
    const fontConfig = FONT_SIZE_CLASSES[readerPrefs.fontSize];
    const isBookmarked = bookmarkedAdhyay === activeAdhyay.id;
    const isCompleted = completedSet.has(activeAdhyay.id);
    const parayanDayNum = getParayanDayForAdhyay(activeAdhyay.id, parayanMode);
    const hasPrev = activeAdhyay.id > 1;
    const hasNext = activeAdhyay.id < 21;

    return (
      <div ref={readerTopRef} className="max-w-3xl mx-auto space-y-3.5 pb-6">
        {/* Compact Sticky Reader Bar — stays compact inside mobile 15% sticky budget */}
        <div
          ref={topBarRef}
          className={`sticky top-0 z-20 rounded-2xl px-2.5 sm:px-4 border shadow-xs transition-colors ${theme.topBar}`}
        >
          <div className="flex flex-nowrap items-center justify-between gap-2 min-h-[48px] py-1">
            <button
              type="button"
              onClick={closeAdhyay}
              className={`min-h-[44px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-bold transition active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${theme.btnNeutral}`}
              aria-label={t('saramrutBackToList')}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{t('saramrutBackToList')}</span>
            </button>

            <div className="min-w-0 flex-1 text-center px-1">
              <p className={`text-xs sm:text-sm font-extrabold truncate ${theme.heading}`}>
                {language === 'mr' ? activeAdhyay.titleMr : activeAdhyay.titleEn}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => toggleBookmark(activeAdhyay.id)}
                className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  isBookmarked
                    ? 'bg-orange-600 text-white'
                    : theme.btnNeutral
                }`}
                aria-label={t('saramrutBookmarked')}
                aria-pressed={isBookmarked}
                title={t('saramrutBookmarked')}
              >
                {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShowAppearanceMenu(prev => !prev)}
                className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-extrabold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  showAppearanceMenu ? 'bg-orange-600 text-white' : theme.btnNeutral
                }`}
                aria-label={t('saramrutFontSize')}
                aria-expanded={showAppearanceMenu}
              >
                <Type className="w-4 h-4" />
                <span className="hidden sm:inline">Aa</span>
              </button>
            </div>
          </div>

          {/* Hairline Reading Progress Track */}
          <div className="h-[2.5px] w-full bg-orange-950/10 overflow-hidden rounded-full">
            <div
              ref={progressBarRef}
              className="h-full w-full bg-orange-600 origin-left"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>

          {/* Inline Appearance Popover (Preserves existing Parchment / Light / Night themes & A- to A++) */}
          {showAppearanceMenu && (
            <div
              className={`my-2.5 p-3.5 sm:p-4 rounded-2xl border shadow-lg space-y-3.5 animate-in fade-in duration-150 ${theme.popover}`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className={theme.muted}>{t('saramrutFontSize')}</span>
                  <span className={`tabular-nums ${theme.muted}`}>{fontConfig.sample}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['sm', 'md', 'lg', 'xl'] as ReaderFontSize[]).map(sizeKey => (
                    <button
                      type="button"
                      key={sizeKey}
                      onClick={() => setReaderPrefs(p => ({ ...p, fontSize: sizeKey }))}
                      aria-pressed={readerPrefs.fontSize === sizeKey}
                      className={`min-h-[44px] rounded-xl font-extrabold text-xs transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                        readerPrefs.fontSize === sizeKey
                          ? 'bg-orange-600 text-white shadow-xs'
                          : theme.btnNeutral
                      }`}
                    >
                      {FONT_SIZE_CLASSES[sizeKey].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className={`block text-xs font-bold ${theme.muted}`}>{t('saramrutTheme')}</span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setReaderPrefs(p => ({ ...p, theme: 'parchment' }))}
                    aria-pressed={readerPrefs.theme === 'parchment'}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition active:scale-95 whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      readerPrefs.theme === 'parchment'
                        ? 'bg-[#FBF5E6] text-[#6B2608] border-orange-600 ring-1 ring-orange-600'
                        : 'bg-[#FBF5E6] text-[#4A2511] border-amber-300/70 opacity-85'
                    }`}
                  >
                    <ScrollText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t('saramrutThemeParchment')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReaderPrefs(p => ({ ...p, theme: 'light' }))}
                    aria-pressed={readerPrefs.theme === 'light'}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition active:scale-95 whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      readerPrefs.theme === 'light'
                        ? 'bg-white text-slate-900 border-orange-600 ring-1 ring-orange-600'
                        : 'bg-white text-slate-700 border-slate-300 opacity-85'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t('saramrutThemeLight')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReaderPrefs(p => ({ ...p, theme: 'night' }))}
                    aria-pressed={readerPrefs.theme === 'night'}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition active:scale-95 whitespace-nowrap min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      readerPrefs.theme === 'night'
                        ? 'bg-[#1A1512] text-amber-300 border-amber-400 ring-1 ring-amber-400'
                        : 'bg-[#1A1512] text-[#E6D8C3] border-stone-700 opacity-85'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t('saramrutThemeNight')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Completion Toast Feedback */}
        {completionToast && (
          <div
            role="status"
            className="rounded-2xl bg-emerald-600 text-white px-4 py-3 text-xs sm:text-sm font-bold shadow-md flex items-center justify-center gap-2 text-center animate-in fade-in"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{completionToast}</span>
          </div>
        )}

        {/* Sacred Granth Reading Canvas */}
        <article
          className={`rounded-2xl sm:rounded-3xl border px-5 py-6 sm:px-9 sm:py-8 shadow-xs transition-colors ${theme.surface}`}
        >
          {/* Chapter Opening Header */}
          <header className={`text-center pb-6 mb-6 border-b ${theme.divider} space-y-2.5`}>
            <p className={`text-xs sm:text-sm font-bold tracking-wide ${theme.numeral}`}>
              ॥ श्री स्वामी समर्थ ॥
            </p>
            <h1 className={`text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-balance ${theme.heading}`}>
              {language === 'mr' ? activeAdhyay.titleMr : `${activeAdhyay.titleEn} — ${activeAdhyay.titleMr}`}
            </h1>
            <p className={`text-sm font-medium leading-relaxed ${theme.muted}`}>
              {language === 'mr' ? activeAdhyay.subtitleMr : activeAdhyay.subtitleEn}
            </p>

            {/* Unboxed Editorial Metadata */}
            <div className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium tabular-nums pt-0.5 ${theme.muted}`}>
              <span>
                {language === 'mr'
                  ? `${toMarathiDigits(activeAdhyay.verseCount)} ओव्या`
                  : `${activeAdhyay.verseCount} Ovis`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'mr'
                  ? `पारायण दिवस ${toMarathiDigits(parayanDayNum)}`
                  : `Parayan Day ${parayanDayNum}`}
              </span>
              {isCompleted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {t('saramrutCompleted')}
                  </span>
                </>
              )}
            </div>

            {/* Traditional Opening Invocation */}
            {activeAdhyay.invocation.length > 0 && (
              <div className="pt-4 space-y-1.5 max-w-[60ch] mx-auto">
                {activeAdhyay.invocation.map((line, i) => (
                  <p
                    key={i}
                    className={`text-sm sm:text-[15px] font-bold leading-relaxed ${theme.heading}`}
                  >
                    {line}
                  </p>
                ))}
              </div>
            )}
          </header>

          {/* Ovi Verses Body — generous devotional rhythm within 65ch measure */}
          <div className="space-y-5 sm:space-y-6 max-w-[65ch] mx-auto">
            {activeAdhyay.verses.map((verse, idx) => {
              const { body, marker } = splitVerseAndMarker(verse);
              return (
                <p
                  key={idx}
                  className={`font-medium tracking-[0.006em] pb-4 sm:pb-5 border-b last:border-b-0 ${fontConfig.verse} ${theme.text} ${theme.divider}`}
                >
                  <span>{body}</span>
                  {marker && (
                    <span className={`ml-2 font-bold whitespace-nowrap tabular-nums ${theme.numeral}`}>
                      {marker}
                    </span>
                  )}
                </p>
              );
            })}
          </div>

          {/* Traditional Closing Benediction */}
          <footer className={`mt-8 pt-6 border-t ${theme.divider} space-y-5 max-w-[65ch] mx-auto`}>
            <div className={`rounded-2xl border px-4 py-5 text-center space-y-2 ${theme.closingBox}`}>
              <p className="text-sm sm:text-base font-extrabold tracking-wide leading-relaxed">
                {activeAdhyay.closing}
              </p>
              <p className={`text-xs sm:text-sm font-medium leading-relaxed ${theme.muted}`}>
                ॥ अनंतकोटी ब्रह्मांडनायक राजाधिराज योगीराज सद्गुरू श्री स्वामी समर्थ महाराज की जय ॥
              </p>
            </div>

            {/* Mark Complete Primary Action */}
            <button
              type="button"
              onClick={() => toggleCompleted(activeAdhyay.id)}
              title={
                isCompleted
                  ? language === 'mr'
                    ? 'बदलण्यासाठी टॅप करा'
                    : 'Tap to undo'
                  : undefined
              }
              className={`w-full min-h-[48px] px-5 py-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 text-center leading-snug transition active:scale-[0.98] shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-500 ${
                isCompleted
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-orange-600 hover:bg-orange-700 text-white'
              }`}
            >
              {isCompleted ? (
                <>
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span className="truncate">
                    {language === 'mr'
                      ? `${activeAdhyay.titleMr} पूर्ण झाले`
                      : `${activeAdhyay.titleEn} Completed`}
                  </span>
                </>
              ) : (
                <>
                  <Check className="w-5 h-5 shrink-0" />
                  <span className="truncate">{t('saramrutMarkComplete')}</span>
                </>
              )}
            </button>

            {/* Previous / Next Adhyay Thumb-Zone Navigation (never mutates completion state) */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => hasPrev && openAdhyay(activeAdhyay.id - 1, 0)}
                disabled={!hasPrev}
                className={`min-h-[46px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  hasPrev
                    ? theme.btnNeutral
                    : 'opacity-40 cursor-not-allowed ' + theme.btnNeutral
                }`}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {hasPrev
                    ? language === 'mr'
                      ? `अध्याय ${toMarathiDigits(activeAdhyay.id - 1)}`
                      : `Adhyay ${activeAdhyay.id - 1}`
                    : t('saramrutPrevAdhyay')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => hasNext && openAdhyay(activeAdhyay.id + 1, 0)}
                disabled={!hasNext}
                className={`min-h-[46px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  hasNext
                    ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-xs'
                    : 'opacity-40 cursor-not-allowed ' + theme.btnNeutral
                }`}
              >
                <span className="truncate">
                  {hasNext
                    ? language === 'mr'
                      ? `अध्याय ${toMarathiDigits(activeAdhyay.id + 1)}`
                      : `Adhyay ${activeAdhyay.id + 1}`
                    : t('saramrutNextAdhyay')}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </footer>
        </article>
      </div>
    );
  }

  // ============================================================================
  // VIEW 1: SARAMRUT LIBRARY & PARAYAN HOME
  // ============================================================================
  const resumeAdhyay = lastRead
    ? SARAMRUT_ADHYAYS.find(a => a.id === lastRead.adhyayId) || null
    : null;
  const bookmarkedItem = bookmarkedAdhyay
    ? SARAMRUT_ADHYAYS.find(a => a.id === bookmarkedAdhyay) || null
    : null;

  const remainingCount = 21 - completedAdhyays.length;

  return (
    <div className="space-y-4 sm:space-y-5 max-w-full pb-2">
      {storageWarning && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 border border-amber-300/90 px-4 py-2.5 text-xs font-bold text-amber-950 text-center"
        >
          {storageWarning}
        </div>
      )}

      {/* 1. Compact Devotional Hero + Continue Reading */}
      <section className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 p-4 sm:p-6 border border-orange-200/70 shadow-xs space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-orange-100/80 p-0.5 shrink-0 overflow-hidden shadow-2xs">
            <img
              src="/pwa-192x192.png"
              alt="श्री स्वामी समर्थ"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl font-extrabold text-orange-950 tracking-tight leading-snug text-balance">
              {t('saramrutTitle')}
            </h1>
            <p className="text-xs sm:text-[13px] text-slate-600 font-medium mt-0.5 tabular-nums">
              {language === 'mr'
                ? `२१ अध्याय · ${toMarathiDigits(TOTAL_SARAMRUT_VERSES)} ओव्या · संपूर्ण ऑफलाईन`
                : `21 Adhyays · ${TOTAL_SARAMRUT_VERSES.toLocaleString()} Ovis · Offline`}
            </p>
          </div>
          {onBackToLibrary && (
            <button
              type="button"
              onClick={onBackToLibrary}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-amber-900/8 hover:bg-amber-900/15 text-[#4A2511] text-xs font-extrabold flex items-center gap-1 cursor-pointer transition shrink-0"
              aria-label={language === 'mr' ? 'ग्रंथसंग्रहाकडे परत जा' : 'Back to Granth Sangrah'}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline">{language === 'mr' ? 'ग्रंथसंग्रह' : 'Library'}</span>
            </button>
          )}
        </div>

        {/* Continue Reading CTA Card (prominent, full readable Adhyay title, exact scroll progress) */}
        {resumeAdhyay ? (
          <button
            type="button"
            onClick={() => openAdhyay(resumeAdhyay.id, lastRead?.scrollPercent ?? 0)}
            className="w-full p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-left transition active:scale-[0.99] shadow-sm space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-500"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs text-amber-100 font-semibold">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('saramrutContinueReading')}</span>
                  {lastRead && lastRead.scrollPercent > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {language === 'mr' ? `${toMarathiDigits(lastRead.scrollPercent)}%` : `${lastRead.scrollPercent}%`}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-sm sm:text-base font-extrabold text-white leading-snug mt-1">
                  {language === 'mr' ? resumeAdhyay.titleMr : resumeAdhyay.titleEn}
                </p>
                <p className="text-xs text-amber-50/90 font-medium leading-snug mt-0.5 line-clamp-1">
                  {language === 'mr' ? resumeAdhyay.subtitleMr : resumeAdhyay.subtitleEn}
                </p>
              </div>
              <span className="min-h-[40px] px-3.5 rounded-xl bg-white text-orange-800 text-xs font-extrabold inline-flex items-center justify-center whitespace-nowrap shrink-0 shadow-2xs">
                {t('saramrutResumeBtn')}
              </span>
            </div>
            {lastRead && lastRead.scrollPercent > 0 && (
              <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-300"
                  style={{ width: `${lastRead.scrollPercent}%` }}
                />
              </div>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openAdhyay(1, 0)}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white flex items-center justify-between gap-3 text-left transition active:scale-[0.99] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-500"
          >
            <div className="min-w-0">
              <p className="text-sm font-extrabold">
                {language === 'mr' ? 'अध्याय १ पासून वाचन सुरू करा' : 'Begin reading Adhyay 1'}
              </p>
              <p className="text-xs text-amber-100 font-medium mt-0.5">
                {language === 'mr' ? 'श्री स्वामी समर्थ चरित्र सारामृत' : 'Shri Swami Samarth Charitra Saramrut'}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0" />
          </button>
        )}

        {/* Quiet Bookmark Shortcut (shown when different from Continue Reading) */}
        {bookmarkedItem && bookmarkedItem.id !== resumeAdhyay?.id && (
          <button
            type="button"
            onClick={() => openAdhyay(bookmarkedItem.id, 0)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-100/60 hover:bg-amber-100 flex items-center justify-between gap-2 text-left transition active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <div className="flex items-center gap-2 min-w-0">
              <BookmarkCheck className="w-4 h-4 text-orange-700 shrink-0" />
              <span className="text-xs font-bold text-orange-950 truncate">
                {t('saramrutBookmarked')}:{' '}
                {language === 'mr' ? bookmarkedItem.titleMr : bookmarkedItem.titleEn}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-orange-700 shrink-0" />
          </button>
        )}
      </section>

      {/* 2. Parayan Sankalp Cards (3-Day / 7-Day / 21-Day) & Progress */}
      <section className="rounded-2xl sm:rounded-3xl bg-white p-4 sm:p-5 border border-orange-200/70 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-extrabold text-orange-950">
              {t('saramrutParayanTitle')}
            </h2>
            <p className="text-xs text-slate-600 font-medium tabular-nums mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>
                {language === 'mr'
                  ? `${toMarathiDigits(completedAdhyays.length)} पूर्ण`
                  : `${completedAdhyays.length} completed`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'mr'
                  ? `${toMarathiDigits(remainingCount)} बाकी`
                  : `${remainingCount} remaining`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-orange-800">
                {language === 'mr' ? `${toMarathiDigits(progressPercent)}%` : `${progressPercent}%`}
              </span>
            </p>
          </div>

          {completedAdhyays.length > 0 && (
            <button
              type="button"
              onClick={() => setShowResetConfirm(prev => !prev)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{t('reset')}</span>
            </button>
          )}
        </div>

        {/* Inline Reset Confirmation */}
        {showResetConfirm && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-red-900">
              {language === 'mr'
                ? 'पारायण प्रगती ० वर रिसेट करायची का?'
                : 'Reset all 21 Adhyay completion progress?'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetParayan}
                className="min-h-[38px] px-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold whitespace-nowrap"
              >
                {t('saramrutResetParayan')}
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[38px] px-3.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold whitespace-nowrap"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}

        {/* 3 / 7 / 21-Day Interactive Sankalp Cards (switching mode never alters completedAdhyays) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-2.5" role="group" aria-label={t('saramrutParayanTitle')}>
          {([
            {
              id: '3day' as ParayanMode,
              label: t('saramrut3Day'),
              subMr: '७ अध्याय / दिवस',
              subEn: '7 Adhyays / day',
              shortMr: '७/दिवस',
              shortEn: '7/day',
            },
            {
              id: '7day' as ParayanMode,
              label: t('saramrut7Day'),
              subMr: '३ अध्याय / दिवस',
              subEn: '3 Adhyays / day',
              shortMr: '३/दिवस',
              shortEn: '3/day',
            },
            {
              id: '21day' as ParayanMode,
              label: t('saramrut21Day'),
              subMr: '१ अध्याय / दिवस',
              subEn: '1 Adhyay / day',
              shortMr: '१/दिवस',
              shortEn: '1/day',
            },
          ]).map(mode => {
            const active = parayanMode === mode.id;
            return (
              <button
                type="button"
                key={mode.id}
                onClick={() => setParayanMode(mode.id)}
                aria-pressed={active}
                className={`min-h-[64px] px-2.5 py-2.5 rounded-2xl text-center transition active:scale-[0.98] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  active
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-orange-50/70 text-orange-950 hover:bg-orange-100/80 border border-orange-200/60'
                }`}
              >
                <span className="text-xs sm:text-sm font-extrabold leading-tight whitespace-nowrap">
                  {mode.label}
                </span>
                <span
                  className={`text-[11px] font-medium tabular-nums leading-tight ${
                    active ? 'text-amber-100' : 'text-slate-600'
                  }`}
                >
                  <span className="sm:hidden">{language === 'mr' ? mode.shortMr : mode.shortEn}</span>
                  <span className="hidden sm:inline">{language === 'mr' ? mode.subMr : mode.subEn}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Clean Progress Track */}
        <div className="h-2.5 w-full rounded-full bg-orange-100 overflow-hidden" aria-hidden="true">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              isAllComplete ? 'bg-emerald-600' : 'bg-gradient-to-r from-orange-500 to-amber-500'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Parayan Complete OR Today's Target Day + Schedule Toggle */}
        {isAllComplete ? (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t('saramrutParayanDone')}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="min-w-0 flex-1 text-xs sm:text-[13px] leading-snug">
              <span className="text-slate-500 font-medium">
                {language === 'mr' ? 'पुढील लक्ष्य: ' : 'Next target: '}
              </span>
              <span className="font-extrabold text-orange-950 tabular-nums">
                {language === 'mr'
                  ? `दिवस ${toMarathiDigits(currentParayanDay.dayNumber)} · अध्याय ${toMarathiDigits(currentParayanDay.startAdhyay)}${
                      currentParayanDay.startAdhyay !== currentParayanDay.endAdhyay
                        ? ` ते ${toMarathiDigits(currentParayanDay.endAdhyay)}`
                        : ''
                    }`
                  : `Day ${currentParayanDay.dayNumber} · Adhyay ${currentParayanDay.startAdhyay}${
                      currentParayanDay.startAdhyay !== currentParayanDay.endAdhyay
                        ? `–${currentParayanDay.endAdhyay}`
                        : ''
                    }`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowScheduleDays(prev => !prev)}
              aria-expanded={showScheduleDays}
              className="min-h-[40px] px-3 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <span>{language === 'mr' ? 'वेळापत्रक' : 'Schedule'}</span>
              {showScheduleDays ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
            </button>
          </div>
        )}

        {/* Expandable Day-by-Day Parayan Schedule */}
        {showScheduleDays && (
          <div className="pt-3 border-t border-orange-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {parayanSchedule.map(day => {
              const dayCompletedCount = day.adhyayIds.filter(id => completedSet.has(id)).length;
              const dayDone = dayCompletedCount === day.adhyayIds.length;
              const nextInDay = day.adhyayIds.find(id => !completedSet.has(id)) || day.startAdhyay;
              const isCurrent = day.dayNumber === currentParayanDay.dayNumber && !isAllComplete;

              return (
                <button
                  type="button"
                  key={day.dayNumber}
                  onClick={() => openAdhyay(nextInDay, 0)}
                  className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    dayDone
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : isCurrent
                      ? 'bg-orange-50 border-orange-300 text-orange-950'
                      : 'bg-slate-50/70 border-slate-200/80 text-slate-800 hover:bg-orange-50/50'
                  }`}
                >
                  <span className="font-bold truncate tabular-nums">
                    {language === 'mr'
                      ? `दिवस ${toMarathiDigits(day.dayNumber)}: अ. ${toMarathiDigits(day.startAdhyay)}${
                          day.startAdhyay !== day.endAdhyay ? `–${toMarathiDigits(day.endAdhyay)}` : ''
                        }`
                      : `Day ${day.dayNumber}: Adh. ${day.startAdhyay}${
                          day.startAdhyay !== day.endAdhyay ? `–${day.endAdhyay}` : ''
                        }`}
                  </span>
                  <span className="text-[11px] font-bold tabular-nums shrink-0 whitespace-nowrap inline-flex items-center gap-1">
                    {dayDone ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{language === 'mr' ? 'पूर्ण' : 'Done'}</span>
                      </>
                    ) : language === 'mr' ? (
                      `${toMarathiDigits(dayCompletedCount)}/${toMarathiDigits(day.adhyayIds.length)}`
                    ) : (
                      `${dayCompletedCount}/${day.adhyayIds.length}`
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Search & Quick Jump Controls */}
      <section className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('saramrutSearchPlaceholder')}
              aria-label={t('saramrutSearchPlaceholder')}
              className="w-full min-h-[46px] pl-10 pr-11 py-2 rounded-2xl bg-white border border-orange-200/80 text-base text-slate-900 placeholder:text-slate-400 shadow-2xs scroll-my-16 focus:outline-none focus:border-orange-500 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t('saramrutClearSearch')}
                className="absolute right-0.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowQuickJump(prev => !prev)}
            aria-expanded={showQuickJump}
            className={`min-h-[46px] px-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
              showQuickJump
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white text-orange-950 border-orange-200/80 hover:bg-orange-50'
            }`}
          >
            <span>{showQuickJump ? (language === 'mr' ? 'अध्याय लपवा' : 'Hide 1–21') : t('saramrutQuickJump')}</span>
            {showQuickJump ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
          </button>
        </div>

        {/* Toggleable 1–21 Quick Jump Grid */}
        {showQuickJump && (
          <div className="rounded-2xl bg-white p-3 border border-orange-200/70 shadow-2xs grid grid-cols-7 gap-1.5">
            {SARAMRUT_ADHYAYS.map(item => {
              const done = completedSet.has(item.id);
              const marked = bookmarkedAdhyay === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => openAdhyay(item.id, 0)}
                  className={`min-h-[42px] rounded-xl text-xs font-extrabold tabular-nums flex items-center justify-center transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    done
                      ? 'bg-emerald-600 text-white'
                      : marked
                      ? 'bg-orange-600 text-white'
                      : 'bg-orange-50/80 hover:bg-orange-100 text-orange-950'
                  }`}
                  title={language === 'mr' ? item.titleMr : item.titleEn}
                >
                  {language === 'mr' ? toMarathiDigits(item.id) : item.id}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Balanced 2-Column Adhyay Cards (strictly separated open vs completion controls) */}
      <section aria-label={t('saramrutTitle')}>
        {filteredAdhyays.length === 0 ? (
          <div className="rounded-2xl bg-white border border-orange-200/70 p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-600">{t('saramrutNoResults')}</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition"
            >
              {t('saramrutClearSearch')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {filteredAdhyays.map(({ adhyay, matchedVerse }) => {
              const isCompleted = completedSet.has(adhyay.id);
              const isBookmarked = bookmarkedAdhyay === adhyay.id;
              const isLastRead = lastRead?.adhyayId === adhyay.id;
              const dayNum = getParayanDayForAdhyay(adhyay.id, parayanMode);

              return (
                <div
                  key={adhyay.id}
                  className={`rounded-2xl bg-white border p-3 flex items-center gap-2.5 shadow-2xs transition-colors ${
                    isCompleted
                      ? 'border-emerald-200/90 hover:border-emerald-300'
                      : isLastRead
                      ? 'border-orange-300/90 hover:border-orange-400'
                      : 'border-orange-200/70 hover:border-orange-300'
                  }`}
                >
                  {/* Strictly isolated Completion Toggle (navigation clicks never trigger this) */}
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      toggleCompleted(adhyay.id);
                    }}
                    aria-pressed={isCompleted}
                    aria-label={
                      isCompleted
                        ? language === 'mr'
                          ? `अध्याय ${toMarathiDigits(adhyay.id)} अपूर्ण करा`
                          : `Unmark Adhyay ${adhyay.id}`
                        : language === 'mr'
                        ? `अध्याय ${toMarathiDigits(adhyay.id)} पूर्ण नोंदवा`
                        : `Mark Adhyay ${adhyay.id} complete`
                    }
                    className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 transition active:scale-95 font-extrabold text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isCompleted
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-orange-50 text-orange-950 hover:bg-orange-100'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <span>{language === 'mr' ? toMarathiDigits(adhyay.id) : adhyay.id}</span>
                    )}
                  </button>

                  {/* Reader Navigation Area (opens Adhyay ONLY — never alters completion progress) */}
                  <button
                    type="button"
                    onClick={() => openAdhyay(adhyay.id, isLastRead ? lastRead!.scrollPercent : 0)}
                    className="min-w-0 flex-1 text-left py-0.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    <h3 className="text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug line-clamp-1">
                      {language === 'mr' ? adhyay.titleMr : adhyay.titleEn}
                    </h3>
                    <p className="text-xs text-slate-600 font-medium leading-snug line-clamp-1 mt-0.5">
                      {language === 'mr' ? adhyay.subtitleMr : adhyay.subtitleEn}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 font-medium tabular-nums mt-1">
                      <span>
                        {language === 'mr'
                          ? `${toMarathiDigits(adhyay.verseCount)} ओव्या`
                          : `${adhyay.verseCount} Ovis`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {language === 'mr'
                          ? `दिवस ${toMarathiDigits(dayNum)}`
                          : `Day ${dayNum}`}
                      </span>
                      {isCompleted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-bold">{t('saramrutCompleted')}</span>
                        </>
                      )}
                      {isBookmarked && !isCompleted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-orange-700 font-bold">{t('saramrutBookmarked')}</span>
                        </>
                      )}
                    </div>

                    {matchedVerse && searchQuery.trim().length > 0 && (
                      <p className="mt-1.5 text-[11px] text-orange-950 bg-amber-50 px-2.5 py-1.5 rounded-lg line-clamp-2 leading-relaxed">
                        “{matchedVerse}”
                      </p>
                    )}
                  </button>

                  {/* Isolated Bookmark Toggle */}
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      toggleBookmark(adhyay.id);
                    }}
                    aria-pressed={isBookmarked}
                    aria-label={t('saramrutBookmarked')}
                    className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isBookmarked
                        ? 'text-orange-600 bg-orange-50'
                        : 'text-slate-300 hover:text-orange-600 hover:bg-orange-50/60'
                    }`}
                  >
                    {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
