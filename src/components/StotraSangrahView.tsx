import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  STOTRA_INDEX,
  STOTRA_CATEGORIES,
  FEATURED_STOTRA_IDS,
  StotraCategoryId,
  StotraContent,
  StotraMeta,
  filterStotras,
  getCategoryLabel,
} from '../data/stotraIndex';
import { toMarathiDigits } from '../data/saramrut';
import { useLanguage } from '../context/LanguageContext';
import { templeSound } from '../utils/audioChime';
import { scrollContainerInstant, scrollElementToStartInstant } from '../utils/scrollNav';
import { useBackLayer } from '../utils/navigationStack';
import {
  StotraReaderFontSize,
  StotraReaderPrefs,
  StotraReaderTheme,
  loadStotraReaderPrefs,
  saveStotraReaderPrefs,
} from '../utils/stotraPrefsStorage';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Moon,
  ScrollText,
  Search,
  Sun,
  Type,
  X,
} from 'lucide-react';

const FONT_SIZE_STYLES: Record<
  StotraReaderFontSize,
  { verse: string; prose: string; label: string }
> = {
  sm: {
    verse: 'text-[15px] leading-[1.9]',
    prose: 'text-[14px] leading-[1.8]',
    label: 'A-',
  },
  md: {
    verse: 'text-[17px] leading-[1.95]',
    prose: 'text-[15px] leading-[1.85]',
    label: 'A',
  },
  lg: {
    verse: 'text-[20px] leading-[2.0]',
    prose: 'text-[17px] leading-[1.9]',
    label: 'A+',
  },
  xl: {
    verse: 'text-[23px] leading-[2.05]',
    prose: 'text-[19px] leading-[1.95]',
    label: 'A++',
  },
};

const READER_THEMES: Record<
  StotraReaderTheme,
  {
    surface: string;
    topBar: string;
    text: string;
    muted: string;
    heading: string;
    numeral: string;
    divider: string;
    panel: string;
    btnNeutral: string;
    closingBox: string;
    introBox: string;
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
    panel: 'bg-[#FFFDF7] border-amber-300 text-[#2B1B12]',
    btnNeutral: 'bg-amber-900/8 hover:bg-amber-900/15 text-[#4A2511]',
    closingBox: 'bg-amber-900/[0.05] border-amber-900/15 text-[#5C230A]',
    introBox: 'bg-amber-900/[0.04] border-amber-900/12 text-[#5A3A22]',
  },
  light: {
    surface: 'bg-white text-slate-900 border-orange-200/80',
    topBar: 'bg-white/95 border-slate-200 text-slate-900',
    text: 'text-slate-900',
    muted: 'text-slate-500',
    heading: 'text-orange-950',
    numeral: 'text-orange-700',
    divider: 'border-slate-100',
    panel: 'bg-slate-50 border-slate-200 text-slate-900',
    btnNeutral: 'bg-slate-100 hover:bg-slate-200 text-slate-800',
    closingBox: 'bg-orange-50/70 border-orange-200/70 text-orange-950',
    introBox: 'bg-slate-50 border-slate-200/80 text-slate-600',
  },
  night: {
    surface: 'bg-[#1A1512] text-[#F3E8D6] border-stone-700/80',
    topBar: 'bg-[#1A1512]/95 border-stone-800 text-[#F3E8D6]',
    text: 'text-[#F3E8D6] tracking-[0.01em]',
    muted: 'text-[#B8A38C]',
    heading: 'text-amber-300',
    numeral: 'text-amber-400',
    divider: 'border-stone-800',
    panel: 'bg-[#26201B] border-stone-700 text-[#F3E8D6]',
    btnNeutral: 'bg-stone-800 hover:bg-stone-700 text-[#F3E8D6]',
    closingBox: 'bg-stone-900/90 border-stone-700 text-amber-200',
    introBox: 'bg-stone-900/70 border-stone-800 text-[#D7C6B2]',
  },
};

/** Splits trailing verse numerals like ॥१२॥ so numbers highlight cleanly. */
function splitVerseMarker(verse: string): { body: string; marker: string } {
  const match = verse.match(/(॥[०-९0-9]+॥)\s*$/);
  if (!match || match.index === undefined) return { body: verse, marker: '' };
  return {
    body: verse.slice(0, match.index).trimEnd(),
    marker: match[1],
  };
}

let cachedCorpusModule: Record<string, StotraContent> | null = null;

interface StotraSangrahViewProps {
  initialStotraId?: string;
}

export const StotraSangrahView: React.FC<StotraSangrahViewProps> = ({ initialStotraId }) => {
  const { language } = useLanguage();
  const [activeCategory, setActiveCategory] = useState<StotraCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStotraId, setSelectedStotraId] = useState<string | null>(() =>
    initialStotraId && STOTRA_INDEX.some((s) => s.id === initialStotraId)
      ? initialStotraId
      : null
  );
  const [corpusMap, setCorpusMap] = useState<Record<string, StotraContent> | null>(
    () => cachedCorpusModule
  );
  const [loadingCorpus, setLoadingCorpus] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [readerPrefs, setReaderPrefs] = useState<StotraReaderPrefs>(() =>
    loadStotraReaderPrefs()
  );
  const [showAppearancePanel, setShowAppearancePanel] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);

  const readerTopRef = useRef<HTMLDivElement | null>(null);
  const bellTimeoutRef = useRef<number | null>(null);

  const closeStotraReader = useCallback(() => {
    setSelectedStotraId(null);
    setShowAppearancePanel(false);
  }, []);

  useBackLayer(selectedStotraId !== null, 'stotra-reader', 'subview', closeStotraReader);

  useEffect(() => {
    saveStotraReaderPrefs(readerPrefs);
  }, [readerPrefs]);

  useEffect(() => {
    return () => {
      if (bellTimeoutRef.current !== null) {
        window.clearTimeout(bellTimeoutRef.current);
      }
    };
  }, []);

  // Lazily load the full 14-stotra Devanagari corpus when a reader opens
  useEffect(() => {
    if (!selectedStotraId || corpusMap) return;
    let cancelled = false;
    setLoadingCorpus(true);
    setLoadError(false);
    import('../data/stotraCorpus')
      .then((mod) => {
        cachedCorpusModule = mod.STOTRA_CORPUS;
        if (!cancelled) {
          setCorpusMap(mod.STOTRA_CORPUS);
          setLoadingCorpus(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setLoadingCorpus(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStotraId, corpusMap]);

  const filteredStotras = useMemo(
    () => filterStotras(STOTRA_INDEX, activeCategory, searchQuery),
    [activeCategory, searchQuery]
  );

  const selectedMeta: StotraMeta | null = useMemo(
    () => (selectedStotraId ? STOTRA_INDEX.find((s) => s.id === selectedStotraId) || null : null),
    [selectedStotraId]
  );

  const activeContent: StotraContent | null = useMemo(() => {
    if (!selectedStotraId || !corpusMap) return null;
    return corpusMap[selectedStotraId] || null;
  }, [selectedStotraId, corpusMap]);

  // Previous / Next navigation within current list (fallback to full index)
  const navPool = filteredStotras.some((s) => s.id === selectedStotraId)
    ? filteredStotras
    : STOTRA_INDEX;
  const currentNavIdx = selectedStotraId
    ? navPool.findIndex((s) => s.id === selectedStotraId)
    : -1;
  const prevStotra = currentNavIdx > 0 ? navPool[currentNavIdx - 1] : null;
  const nextStotra =
    currentNavIdx >= 0 && currentNavIdx < navPool.length - 1
      ? navPool[currentNavIdx + 1]
      : null;

  const openStotra = (id: string) => {
    if (typeof document !== 'undefined') {
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
        active.blur();
      }
    }
    setSelectedStotraId(id);
    setShowAppearancePanel(false);
    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) {
      scrollContainerInstant(0, scrollContainer);
    } else {
      scrollElementToStartInstant(readerTopRef.current);
    }
  };

  const handleRingBell = () => {
    templeSound.playBell(528, 0.45);
    setBellRinging(true);
    if (bellTimeoutRef.current !== null) {
      window.clearTimeout(bellTimeoutRef.current);
    }
    bellTimeoutRef.current = window.setTimeout(() => {
      setBellRinging(false);
    }, 650);
  };

  const formatCount = (meta: StotraMeta) => {
    const num = language === 'mr' ? toMarathiDigits(meta.verseCount) : String(meta.verseCount);
    const unit = language === 'mr' ? meta.verseUnitMr : meta.verseUnitEn;
    return `${num} ${unit}`;
  };

  // ==================== READER VIEW ====================
  if (selectedMeta) {
    const themeStyle = READER_THEMES[readerPrefs.theme];
    const fontStyle = FONT_SIZE_STYLES[readerPrefs.fontSize];

    return (
      <div
        ref={readerTopRef}
        className={`rounded-2xl sm:rounded-3xl border shadow-xs overflow-x-clip transition-colors duration-200 ${themeStyle.surface}`}
      >
        {/* Compact Reader Toolbar — sticks cleanly below Header inside #app-scroll-container */}
        <div
          className={`sticky top-0 z-20 rounded-t-2xl sm:rounded-t-3xl border-b px-3 py-2 sm:px-4 sm:py-2.5 ${themeStyle.topBar}`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedStotraId(null);
                setShowAppearancePanel(false);
              }}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors active:scale-95 ${themeStyle.btnNeutral}`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{language === 'mr' ? 'सर्व स्तोत्रे' : 'All Stotras'}</span>
            </button>

            <div className="min-w-0 flex-1 text-center px-1 hidden sm:block">
              <p className={`text-sm font-extrabold leading-snug line-clamp-1 ${themeStyle.heading}`}>
                {language === 'mr' ? selectedMeta.titleMr : selectedMeta.titleEn}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRingBell}
                aria-label={language === 'mr' ? 'घंटानाद वाजवा' : 'Ring Temple Bell'}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                  bellRinging
                    ? 'bg-orange-600 text-white shadow-xs'
                    : themeStyle.btnNeutral
                }`}
              >
                <Bell className={`w-4 h-4 shrink-0 ${bellRinging ? 'animate-bounce' : ''}`} />
                <span className="hidden xs:inline">
                  {language === 'mr' ? 'घंटानाद' : 'Bell'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowAppearancePanel((prev) => !prev)}
                aria-expanded={showAppearancePanel}
                aria-label={language === 'mr' ? 'अक्षर आकार व रंग' : 'Font size and reading theme'}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors active:scale-95 ${
                  showAppearancePanel
                    ? 'bg-orange-600 text-white'
                    : themeStyle.btnNeutral
                }`}
              >
                <Type className="w-4 h-4 shrink-0" />
                <span>{language === 'mr' ? 'वाचन' : 'Aa'}</span>
              </button>
            </div>
          </div>

          {/* Expandable Font Size & Theme Control Bar */}
          {showAppearancePanel && (
            <div
              className={`mt-2.5 rounded-2xl border p-3 sm:p-3.5 space-y-3 ${themeStyle.panel}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <span className={`text-xs font-bold whitespace-nowrap ${themeStyle.muted}`}>
                  {language === 'mr' ? 'अक्षर आकार' : 'Font Size'}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['sm', 'md', 'lg', 'xl'] as StotraReaderFontSize[]).map((sizeKey) => (
                    <button
                      key={sizeKey}
                      type="button"
                      onClick={() =>
                        setReaderPrefs((prev) => ({ ...prev, fontSize: sizeKey }))
                      }
                      className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors ${
                        readerPrefs.fontSize === sizeKey
                          ? 'bg-orange-600 text-white shadow-2xs'
                          : themeStyle.btnNeutral
                      }`}
                    >
                      {FONT_SIZE_STYLES[sizeKey].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`border-t pt-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${themeStyle.divider}`}>
                <span className={`text-xs font-bold whitespace-nowrap ${themeStyle.muted}`}>
                  {language === 'mr' ? 'वाचन रंग' : 'Reading Theme'}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'parchment',
                        labelMr: 'पोथी',
                        labelEn: 'Parchment',
                        icon: ScrollText,
                      },
                      {
                        id: 'light',
                        labelMr: 'शुभ्र',
                        labelEn: 'Light',
                        icon: Sun,
                      },
                      {
                        id: 'night',
                        labelMr: 'रात्र',
                        labelEn: 'Dark',
                        icon: Moon,
                      },
                    ] as const
                  ).map((option) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() =>
                          setReaderPrefs((prev) => ({ ...prev, theme: option.id }))
                        }
                        className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                          readerPrefs.theme === option.id
                            ? 'bg-orange-600 text-white shadow-2xs'
                            : themeStyle.btnNeutral
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{language === 'mr' ? option.labelMr : option.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Stotra Header */}
        <div className={`px-4 sm:px-8 pt-6 pb-4 text-center border-b ${themeStyle.divider}`}>
          <p className={`text-xs font-semibold ${themeStyle.muted}`}>
            {getCategoryLabel(selectedMeta.category, language)}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {language === 'mr' ? selectedMeta.scriptLabelMr : selectedMeta.scriptLabelEn}
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">{formatCount(selectedMeta)}</span>
          </p>
          <h2
            className={`mt-1.5 text-xl sm:text-2xl font-black tracking-tight text-balance ${themeStyle.heading}`}
          >
            {selectedMeta.titleMr}
          </h2>
          {language === 'en' && (
            <p className={`mt-1 text-sm font-semibold ${themeStyle.muted}`}>
              {selectedMeta.titleEn}
            </p>
          )}
          <p className={`mt-1 text-xs sm:text-sm max-w-xl mx-auto ${themeStyle.muted}`}>
            {language === 'mr' ? selectedMeta.subtitleMr : selectedMeta.subtitleEn}
          </p>
        </div>

        {/* Stotra Body */}
        <div className="px-4 sm:px-8 py-6 max-w-2xl mx-auto">
          {loadingCorpus && !activeContent ? (
            <div className="py-12 text-center space-y-2">
              <BookOpen className={`w-7 h-7 mx-auto animate-pulse ${themeStyle.numeral}`} />
              <p className={`text-sm font-semibold ${themeStyle.muted}`}>
                {language === 'mr' ? 'स्तोत्र उघडत आहे...' : 'Loading Stotra...'}
              </p>
            </div>
          ) : loadError || !activeContent ? (
            <div className="py-10 text-center space-y-3">
              <p className={`text-sm font-semibold ${themeStyle.muted}`}>
                {language === 'mr'
                  ? 'स्तोत्र लोड करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
                  : 'Could not load this Stotra. Please try again.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  cachedCorpusModule = null;
                  setCorpusMap(null);
                  setLoadError(false);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-bold whitespace-nowrap"
              >
                {language === 'mr' ? 'पुन्हा प्रयत्न करा' : 'Retry'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {activeContent.invocation && (
                <p
                  className={`text-center font-extrabold whitespace-pre-line text-base sm:text-lg ${themeStyle.heading}`}
                >
                  {activeContent.invocation}
                </p>
              )}

              {activeContent.introNote && (
                <div
                  className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm leading-relaxed text-center ${themeStyle.introBox}`}
                >
                  {activeContent.introNote}
                </div>
              )}

              {activeContent.sections.map((section, sIdx) => (
                <div key={sIdx} className="space-y-4">
                  {section.heading && (
                    <h3
                      className={`text-center font-extrabold text-sm sm:text-base pt-2 ${themeStyle.numeral}`}
                    >
                      {section.heading}
                    </h3>
                  )}

                  <div className="space-y-4">
                    {section.verses.map((verse, vIdx) => {
                      const { body, marker } = splitVerseMarker(verse);
                      return (
                        <div
                          key={vIdx}
                          className={`pb-4 border-b last:border-b-0 text-center ${themeStyle.divider}`}
                        >
                          <p
                            className={`whitespace-pre-line font-medium ${
                              section.isProse ? fontStyle.prose : fontStyle.verse
                            } ${themeStyle.text}`}
                          >
                            {body}
                            {marker && (
                              <span
                                className={`ml-1.5 font-extrabold tabular-nums inline-block ${themeStyle.numeral}`}
                              >
                                {marker}
                              </span>
                            )}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {activeContent.closing && (
                <div
                  className={`rounded-2xl border px-4 py-3.5 text-center font-extrabold whitespace-pre-line text-sm sm:text-base ${themeStyle.closingBox}`}
                >
                  {activeContent.closing}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions: Bell + Prev / Next Stotra */}
        <div
          className={`px-4 sm:px-6 py-4 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 ${themeStyle.divider}`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {prevStotra ? (
              <button
                type="button"
                onClick={() => openStotra(prevStotra.id)}
                className={`min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-start gap-1.5 text-left leading-snug transition-colors active:scale-95 ${themeStyle.btnNeutral}`}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>
                  {language === 'mr' ? prevStotra.titleMr : prevStotra.titleEn}
                </span>
              </button>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>

          <button
            type="button"
            onClick={handleRingBell}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs active:scale-95 transition-all"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{language === 'mr' ? 'पठण पूर्ण · घंटानाद' : 'Complete · Ring Bell'}</span>
          </button>

          <div className="flex items-center justify-end gap-2 flex-1 min-w-0">
            {nextStotra ? (
              <button
                type="button"
                onClick={() => openStotra(nextStotra.id)}
                className={`min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-end gap-1.5 text-right leading-snug transition-colors active:scale-95 ${themeStyle.btnNeutral}`}
              >
                <span>
                  {language === 'mr' ? nextStotra.titleMr : nextStotra.titleEn}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== BROWSE / LIBRARY VIEW ====================
  return (
    <div className="space-y-4">
      {/* Library Header + Search + Deity Filter Chips */}
      <div className="rounded-2xl sm:rounded-3xl bg-white p-4 sm:p-6 shadow-xs border border-orange-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight text-balance">
              {language === 'mr' ? 'श्री स्तोत्र संग्रह' : 'Shree Stotra Sangrah'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {language === 'mr'
                ? `${toMarathiDigits(STOTRA_INDEX.length)} पवित्र स्तोत्रे, मंत्र व सूक्ते · ऑफलाईन वाचन`
                : `${STOTRA_INDEX.length} sacred Stotras, Mantras & Suktas · Offline reader`}
            </p>
          </div>
          <p className="text-xs font-semibold text-orange-800 tabular-nums whitespace-nowrap">
            {language === 'mr'
              ? `${toMarathiDigits(filteredStotras.length)} / ${toMarathiDigits(STOTRA_INDEX.length)} स्तोत्रे`
              : `${filteredStotras.length} of ${STOTRA_INDEX.length} Stotras`}
          </p>
        </div>

        {/* Instant Search Input */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              language === 'mr'
                ? 'स्तोत्र किंवा मंत्र शोधा (कालभैरवाष्टकम्, अथर्वशीर्ष, सरस्वती, महालक्ष्मी, स्वामी स्तवन...)'
                : 'Search Stotra or Mantra (Kalabhairava, Atharvashirsha, Saraswati, Mahalakshmi, Swami Stavan...)'
            }
            aria-label={language === 'mr' ? 'स्तोत्र शोधा' : 'Search Stotras'}
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-orange-50/50 border border-orange-200/80 text-base text-slate-900 placeholder:text-slate-400 scroll-my-16 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-400 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={language === 'mr' ? 'शोध साफ करा' : 'Clear search'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-orange-100/80 hover:text-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Interactive Deity Filter Chips with Counts */}
        <div
          role="tablist"
          aria-label={language === 'mr' ? 'देवता वर्गवारी' : 'Deity categories'}
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none"
        >
          {STOTRA_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            const catCount =
              cat.id === 'all'
                ? STOTRA_INDEX.length
                : STOTRA_INDEX.filter((s) => s.category === cat.id).length;
            const label = language === 'mr' ? cat.labelMr : cat.labelEn;
            const countSuffix =
              cat.id === 'all'
                ? ''
                : ` (${language === 'mr' ? toMarathiDigits(catCount) : catCount})`;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                  active
                    ? 'bg-orange-600 text-white shadow-2xs'
                    : 'bg-orange-50/70 hover:bg-orange-100/70 text-orange-950 border border-orange-200/60'
                }`}
              >
                {label}
                {countSuffix}
              </button>
            );
          })}
        </div>
      </div>

      {/* Structured Categorized Stotra Cards */}
      {filteredStotras.length === 0 ? (
        <div className="rounded-2xl sm:rounded-3xl bg-white p-8 border border-orange-100 text-center space-y-3">
          <BookOpen className="w-8 h-8 mx-auto text-orange-400" />
          <p className="text-sm font-bold text-slate-700">
            {language === 'mr'
              ? 'या शोधासाठी कोणतेही स्तोत्र सापडले नाही.'
              : 'No Stotras matched your search or filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
          >
            {language === 'mr'
              ? `सर्व ${toMarathiDigits(STOTRA_INDEX.length)} स्तोत्रे पहा`
              : `Show All ${STOTRA_INDEX.length} Stotras`}
          </button>
        </div>
      ) : (() => {
        const renderStotraCard = (item: StotraMeta) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openStotra(item.id)}
            className="group text-left rounded-2xl bg-white hover:bg-orange-50/40 p-4 sm:p-5 border border-orange-200/70 hover:border-orange-400/80 shadow-2xs transition-all duration-150 active:scale-[0.99] flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <div className="space-y-1.5">
              {/* Unboxed quiet metadata kicker */}
              <p className="text-[11px] font-semibold text-orange-800/80 flex items-center flex-wrap gap-x-1.5">
                <span>{getCategoryLabel(item.category, language)}</span>
                <span aria-hidden="true">·</span>
                <span>{language === 'mr' ? item.scriptLabelMr : item.scriptLabelEn}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatCount(item)}</span>
              </p>

              {/* Primary Title */}
              <h3 className="text-base sm:text-[17px] font-extrabold text-slate-900 group-hover:text-orange-900 leading-snug">
                {language === 'mr' ? item.titleMr : item.titleEn}
              </h3>

              {/* Secondary bilingual line */}
              {language === 'en' && (
                <p className="text-xs font-semibold text-orange-900/75 leading-snug">
                  {item.titleMr}
                </p>
              )}

              {/* Opening verse preview */}
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 pt-0.5">
                {item.openingPreview}
              </p>
            </div>

            {/* Clean bottom disclosure row */}
            <div className="pt-2.5 border-t border-orange-100/80 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 truncate">
                {language === 'mr' ? item.recommendedDayMr : item.recommendedDayEn}
              </span>
              <span className="inline-flex items-center gap-0.5 font-bold text-orange-700 group-hover:text-orange-800 whitespace-nowrap shrink-0">
                <span>{language === 'mr' ? 'पठण करा' : 'Read'}</span>
                <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        );

        const isGroupedOverview = activeCategory === 'all' && !searchQuery.trim();
        if (!isGroupedOverview) {
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
              {filteredStotras.map(renderStotraCard)}
            </div>
          );
        }

        const featuredItems = FEATURED_STOTRA_IDS
          .map((id) => STOTRA_INDEX.find((s) => s.id === id))
          .filter((item): item is StotraMeta => Boolean(item));
        const featuredIdSet = new Set(FEATURED_STOTRA_IDS);
        const categoryGroups = STOTRA_CATEGORIES.filter((c) => c.id !== 'all')
          .map((cat) => ({
            cat,
            items: STOTRA_INDEX.filter(
              (s) => s.category === cat.id && !featuredIdSet.has(s.id)
            ),
          }))
          .filter((group) => group.items.length > 0);

        return (
          <div className="space-y-5">
            {/* Highlighted Essential Stotras & Mantras */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs sm:text-sm font-black text-orange-950 uppercase tracking-wide">
                  {language === 'mr'
                    ? 'प्रमुख स्तोत्रे, मंत्र व स्तवन'
                    : 'Featured Stotras, Mantras & Stavan'}
                </h3>
                <span className="text-[11px] font-bold text-orange-700 tabular-nums">
                  {language === 'mr'
                    ? `${toMarathiDigits(featuredItems.length)} स्तोत्रे`
                    : `${featuredItems.length} items`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                {featuredItems.map(renderStotraCard)}
              </div>
            </section>

            {/* Remaining Categorized Deity Sections */}
            {categoryGroups.map(({ cat, items }) => (
              <section key={cat.id} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs sm:text-sm font-black text-slate-800 tracking-wide">
                    {language === 'mr' ? cat.labelMr : cat.labelEn}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className="text-[11px] font-bold text-orange-700 hover:text-orange-900 whitespace-nowrap"
                  >
                    {language === 'mr' ? 'या वर्गातील सर्व पहा' : 'Filter category'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                  {items.map(renderStotraCard)}
                </div>
              </section>
            ))}
          </div>
        );
      })()}
    </div>
  );
};
