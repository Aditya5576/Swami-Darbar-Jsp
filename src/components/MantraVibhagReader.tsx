import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Moon,
  Search,
  Sun,
  Type,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { templeSound } from '../utils/audioChime';
import { toMarathiDigits } from '../data/saramrut';
import { searchAndRank } from '../utils/bilingualSearch';
import {
  getIntentionalScrollBehavior,
  scrollContainerInstant,
  scrollElementToStartInstant,
} from '../utils/scrollNav';
import { useBackLayer } from '../utils/navigationStack';
import { useOutsideDismiss } from '../hooks/useOutsideDismiss';
import { MANTRA_VIBHAG_ITEMS, type MantraVibhagItem } from '../data/darbarMantraVibhagData';
import {
  StotraReaderFontSize,
  StotraReaderPrefs,
  StotraReaderTheme,
  loadStotraReaderPrefs,
  saveStotraReaderPrefs,
} from '../utils/stotraPrefsStorage';

const FONT_SIZE_STYLES: Record<
  StotraReaderFontSize,
  { verse: string; prose: string; label: string }
> = {
  sm: { verse: 'text-[15.5px] leading-[1.95]', prose: 'text-[14.5px] leading-[1.85]', label: 'A-' },
  md: { verse: 'text-[17.5px] leading-[2.0]', prose: 'text-[15.5px] leading-[1.9]', label: 'A' },
  lg: { verse: 'text-[20.5px] leading-[2.08]', prose: 'text-[17.5px] leading-[1.95]', label: 'A+' },
  xl: { verse: 'text-[23.5px] leading-[2.12]', prose: 'text-[19.5px] leading-[2.0]', label: 'A++' },
};

const READER_THEMES: Record<
  StotraReaderTheme,
  {
    surface: string;
    card: string;
    topBar: string;
    text: string;
    muted: string;
    heading: string;
    numeral: string;
    divider: string;
    panel: string;
    btnNeutral: string;
    chipActive: string;
    chipIdle: string;
    ornament: string;
  }
> = {
  parchment: {
    surface: 'bg-[#FBF5E6] text-[#2B1B12] border-amber-300/70',
    card: 'bg-[#FFFDF7]/90 border-amber-900/10',
    topBar: 'bg-[#FBF5E6]/95 border-amber-900/12 text-[#2B1B12]',
    text: 'text-[#2B1B12]',
    muted: 'text-[#7A593E]',
    heading: 'text-[#6B2608]',
    numeral: 'text-[#B45309]',
    divider: 'border-amber-900/12',
    panel: 'bg-[#FFFDF7] border-amber-300/80 text-[#2B1B12]',
    btnNeutral: 'bg-amber-900/[0.08] hover:bg-amber-900/[0.14] text-[#4A2511]',
    chipActive: 'bg-[#7C2D12] text-[#FFF7ED]',
    chipIdle: 'bg-amber-900/[0.06] hover:bg-amber-900/[0.12] text-[#5C230A]',
    ornament: 'text-amber-700/55',
  },
  light: {
    surface: 'bg-white text-slate-900 border-orange-200/70',
    card: 'bg-orange-50/35 border-orange-200/55',
    topBar: 'bg-white/95 border-slate-200/80 text-slate-900',
    text: 'text-slate-900',
    muted: 'text-slate-500',
    heading: 'text-orange-950',
    numeral: 'text-orange-700',
    divider: 'border-slate-200/70',
    panel: 'bg-orange-50/50 border-orange-200/80 text-slate-900',
    btnNeutral: 'bg-orange-50 hover:bg-orange-100 text-orange-950',
    chipActive: 'bg-orange-600 text-white',
    chipIdle: 'bg-slate-100 hover:bg-orange-50 text-slate-700',
    ornament: 'text-orange-500/55',
  },
  night: {
    surface: 'bg-[#1A1512] text-[#F3E8D6] border-stone-700/70',
    card: 'bg-[#241E19] border-stone-700/60',
    topBar: 'bg-[#1A1512]/95 border-stone-800 text-[#F3E8D6]',
    text: 'text-[#F3E8D6] tracking-[0.012em]',
    muted: 'text-[#B8A38C]',
    heading: 'text-amber-300',
    numeral: 'text-amber-400',
    divider: 'border-stone-800',
    panel: 'bg-[#26201B] border-stone-700 text-[#F3E8D6]',
    btnNeutral: 'bg-stone-800 hover:bg-stone-700 text-[#F3E8D6]',
    chipActive: 'bg-amber-400 text-[#1A1512]',
    chipIdle: 'bg-stone-800/80 hover:bg-stone-700 text-[#E5D5C0]',
    ornament: 'text-amber-400/45',
  },
};

function splitVerseMarker(verse: string): { body: string; marker: string } {
  const match = verse.match(/(॥[^॥]+॥|।।[^।]+।।)\s*$/);
  if (!match || match.index === undefined) return { body: verse, marker: '' };
  return {
    body: verse.slice(0, match.index).trimEnd(),
    marker: match[1],
  };
}

interface MantraVibhagReaderProps {
  initialMantraId?: string;
  onBackToSeva?: () => void;
}

export const MantraVibhagReader: React.FC<MantraVibhagReaderProps> = ({
  initialMantraId,
  onBackToSeva,
}) => {
  const { language } = useLanguage();
  const [readerPrefs, setReaderPrefs] = useState<StotraReaderPrefs>(() =>
    loadStotraReaderPrefs()
  );
  const [showAppearancePanel, setShowAppearancePanel] = useState(false);
  const [showIndexPanel, setShowIndexPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedId, setFocusedId] = useState<string | null>(() =>
    initialMantraId && MANTRA_VIBHAG_ITEMS.some(item => item.id === initialMantraId)
      ? initialMantraId
      : null
  );
  const [bellRinging, setBellRinging] = useState(false);
  const bellTimeoutRef = useRef<number | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const closeTransientPanels = useCallback(() => {
    setShowIndexPanel(false);
    setShowAppearancePanel(false);
  }, []);
  const controlsRefs = useMemo(() => [controlsRef], []);
  useOutsideDismiss(showIndexPanel || showAppearancePanel, controlsRefs, closeTransientPanels);

  useEffect(() => {
    saveStotraReaderPrefs(readerPrefs);
  }, [readerPrefs]);

  useEffect(() => {
    return () => {
      if (bellTimeoutRef.current !== null) window.clearTimeout(bellTimeoutRef.current);
    };
  }, []);

  const theme = READER_THEMES[readerPrefs.theme];
  const font = FONT_SIZE_STYLES[readerPrefs.fontSize];

  const visibleItems = useMemo(() => {
    if (!searchQuery.trim()) return MANTRA_VIBHAG_ITEMS;
    return searchAndRank(
      MANTRA_VIBHAG_ITEMS,
      searchQuery,
      item => [item.order, item.heading],
      item => item.verses
    );
  }, [searchQuery]);

  const focusedIdx = focusedId
    ? MANTRA_VIBHAG_ITEMS.findIndex(item => item.id === focusedId)
    : -1;
  const focusedItem: MantraVibhagItem | null =
    focusedIdx >= 0 ? MANTRA_VIBHAG_ITEMS[focusedIdx] : null;
  const prevItem = focusedIdx > 0 ? MANTRA_VIBHAG_ITEMS[focusedIdx - 1] : null;
  const nextItem =
    focusedIdx >= 0 && focusedIdx < MANTRA_VIBHAG_ITEMS.length - 1
      ? MANTRA_VIBHAG_ITEMS[focusedIdx + 1]
      : null;

  const scrollTop = () => {
    const container = document.getElementById('app-scroll-container');
    if (container) {
      scrollContainerInstant(0, container);
    } else {
      scrollElementToStartInstant(topRef.current);
    }
  };

  const openFocus = (id: string) => {
    setFocusedId(id);
    setShowIndexPanel(false);
    setShowAppearancePanel(false);
    scrollTop();
  };

  const exitFocus = useCallback(() => {
    setFocusedId(null);
    setShowIndexPanel(false);
    setShowAppearancePanel(false);
    scrollTop();
  }, []);

  useBackLayer(focusedItem !== null, 'mantra-focus', 'subview', exitFocus);

  const jumpToMantra = (id: string) => {
    setShowIndexPanel(false);
    setShowAppearancePanel(false);
    if (focusedId) {
      setFocusedId(id);
      scrollTop();
      return;
    }
    if (searchQuery) {
      setSearchQuery('');
      window.setTimeout(() => {
        document.getElementById(`mantra-card-${id}`)?.scrollIntoView({
          behavior: getIntentionalScrollBehavior(),
          block: 'start',
        });
      }, 60);
      return;
    }
    document.getElementById(`mantra-card-${id}`)?.scrollIntoView({
      behavior: getIntentionalScrollBehavior(),
      block: 'start',
    });
  };

  const handleRingBell = () => {
    templeSound.playBell(528, 0.45);
    setBellRinging(true);
    if (bellTimeoutRef.current !== null) window.clearTimeout(bellTimeoutRef.current);
    bellTimeoutRef.current = window.setTimeout(() => setBellRinging(false), 650);
  };

  const formatNum = (n: number) => (language === 'mr' ? toMarathiDigits(n) : String(n));

  return (
    <div ref={topRef} className="max-w-3xl mx-auto space-y-4">
      <article
        className={`rounded-2xl sm:rounded-3xl border shadow-[0_6px_28px_-16px_rgba(120,53,15,0.28)] overflow-x-clip transition-colors duration-200 ${theme.surface}`}
      >
        {/* Sticky Reader Controls (Toolbar + Transient Index/Appearance Popovers for outside-tap dismissal) */}
        <div ref={controlsRef} className="sticky top-0 z-20">
        <div
          className={`rounded-t-2xl sm:rounded-t-3xl border-b px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 min-h-[48px] ${theme.topBar}`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {(focusedItem || onBackToSeva) && (
              <button
                type="button"
                onClick={focusedItem ? exitFocus : onBackToSeva}
                aria-label={
                  focusedItem
                    ? language === 'mr'
                      ? 'सर्व ४९ मंत्रांकडे परत जा'
                      : 'Back to all 49 mantras'
                    : language === 'mr'
                    ? 'सेवेमध्ये परत जा'
                    : 'Back to Seva'
                }
                className={`min-h-[44px] px-2 sm:px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${theme.btnNeutral}`}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden xs:inline">
                  {focusedItem
                    ? language === 'mr'
                      ? 'मंत्र सूची'
                      : 'All 49'
                    : language === 'mr'
                    ? 'सेवा'
                    : 'Seva'}
                </span>
              </button>
            )}
            <p className={`text-xs sm:text-sm font-black min-w-0 leading-snug line-clamp-1 ${theme.heading}`}>
              {focusedItem
                ? focusedItem.heading
                : language === 'mr'
                ? 'मंत्र विभाग'
                : 'Mantra Vibhag'}
            </p>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowIndexPanel(prev => !prev);
                setShowAppearancePanel(false);
              }}
              aria-expanded={showIndexPanel}
              aria-label={language === 'mr' ? 'सर्व ४९ मंत्रांची सूची' : 'All 49 mantras index'}
              className={`min-h-[44px] px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap transition-colors active:scale-95 cursor-pointer ${
                showIndexPanel ? 'bg-orange-600 text-white' : theme.btnNeutral
              }`}
            >
              <List className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xs:inline">{language === 'mr' ? 'सूची' : 'Index'}</span>
            </button>
            <button
              type="button"
              onClick={handleRingBell}
              aria-label={language === 'mr' ? 'घंटानाद वाजवा' : 'Ring Bell'}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                bellRinging ? 'bg-orange-600 text-white' : theme.btnNeutral
              }`}
            >
              <Bell className={`w-4 h-4 ${bellRinging ? 'animate-bounce' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAppearancePanel(prev => !prev);
                setShowIndexPanel(false);
              }}
              aria-expanded={showAppearancePanel}
              aria-label={language === 'mr' ? 'वाचन सेटिंग्ज' : 'Reading appearance'}
              className={`min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap transition-colors active:scale-95 cursor-pointer ${
                showAppearancePanel ? 'bg-orange-600 text-white' : theme.btnNeutral
              }`}
            >
              {showAppearancePanel ? (
                <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Type className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{font.label}</span>
            </button>
          </div>
        </div>

        {/* Individual Mantra Quick-Jump Index (all 49 exact original headings in sequence) */}
        {showIndexPanel && (
          <nav
            aria-label={language === 'mr' ? 'मंत्र अनुक्रमणिका' : 'Mantra index'}
            className={`mx-3 sm:mx-5 mt-3 rounded-2xl border p-3 sm:p-4 space-y-2.5 nav-transition-fade ${theme.panel}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`text-xs font-bold ${theme.muted}`}>
                {language === 'mr'
                  ? 'थेट मंत्रावर जा (मूळ क्रम १–४९)'
                  : 'Jump to mantra (original order 1–49)'}
              </p>
              <button
                type="button"
                onClick={() => setShowIndexPanel(false)}
                aria-label={language === 'mr' ? 'सूची बंद करा' : 'Close index'}
                className={`min-h-[36px] min-w-[36px] rounded-xl inline-flex items-center justify-center cursor-pointer ${theme.btnNeutral}`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
              {MANTRA_VIBHAG_ITEMS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToMantra(item.id)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-left leading-snug transition-colors cursor-pointer flex items-baseline gap-2 ${
                    focusedId === item.id ? theme.chipActive : theme.chipIdle
                  }`}
                >
                  <span className="tabular-nums opacity-75 shrink-0">{formatNum(item.order)}.</span>
                  <span>{item.heading}</span>
                </button>
              ))}
            </div>
          </nav>
        )}

        {/* Appearance Controls */}
        {showAppearancePanel && (
          <div className={`mx-3 sm:mx-5 mt-3 rounded-2xl border p-3.5 sm:p-4 space-y-3 nav-transition-fade ${theme.panel}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className={`text-xs font-bold ${theme.muted}`}>
                {language === 'mr' ? 'अक्षर आकार' : 'Text Size'}
              </span>
              <div className="flex items-center gap-1.5">
                {(['sm', 'md', 'lg', 'xl'] as StotraReaderFontSize[]).map(size => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setReaderPrefs(p => ({ ...p, fontSize: size }))}
                    aria-pressed={readerPrefs.fontSize === size}
                    className={`min-h-[40px] min-w-[44px] rounded-xl text-xs font-black transition-colors cursor-pointer ${
                      readerPrefs.fontSize === size ? theme.chipActive : theme.btnNeutral
                    }`}
                  >
                    {FONT_SIZE_STYLES[size].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className={`text-xs font-bold ${theme.muted}`}>
                {language === 'mr' ? 'वाचन रंगसंगती' : 'Reading Theme'}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setReaderPrefs(p => ({ ...p, theme: 'parchment' }))}
                  aria-pressed={readerPrefs.theme === 'parchment'}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    readerPrefs.theme === 'parchment' ? 'bg-amber-800 text-white' : theme.btnNeutral
                  }`}
                >
                  <span>{language === 'mr' ? 'पोथी' : 'Parchment'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReaderPrefs(p => ({ ...p, theme: 'light' }))}
                  aria-pressed={readerPrefs.theme === 'light'}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    readerPrefs.theme === 'light' ? 'bg-orange-600 text-white' : theme.btnNeutral
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'mr' ? 'उजळ' : 'Light'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReaderPrefs(p => ({ ...p, theme: 'night' }))}
                  aria-pressed={readerPrefs.theme === 'night'}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    readerPrefs.theme === 'night'
                      ? 'bg-stone-950 text-amber-200 ring-1 ring-amber-400'
                      : theme.btnNeutral
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'mr' ? 'रात्री' : 'Night'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
        </div>

        {/* Single-Mantra Focus Mode OR Complete Sequential 49-Mantra View */}
        {focusedItem ? (
          <div key={focusedItem.id} className="px-4 sm:px-8 py-6 sm:py-8 max-w-[65ch] mx-auto space-y-6 nav-transition-fade">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={exitFocus}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${theme.btnNeutral}`}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{language === 'mr' ? 'सर्व ४९ मंत्र' : 'All 49 Mantras'}</span>
              </button>
              <span className={`text-xs font-bold tabular-nums ${theme.numeral}`}>
                {formatNum(focusedItem.order)} / {formatNum(MANTRA_VIBHAG_ITEMS.length)}
              </span>
            </div>

            <header className={`text-center space-y-2 border-b pb-5 ${theme.divider}`}>
              <p className={`text-xs font-bold tracking-widest ${theme.ornament}`} aria-hidden="true">
                ॥ श्री स्वामी समर्थ ॥
              </p>
              <h1 className={`text-xl sm:text-2xl md:text-[26px] font-black leading-snug [text-wrap:balance] ${theme.heading}`}>
                {focusedItem.heading}
              </h1>
              <div className={`w-12 h-0.5 mx-auto rounded-full bg-current opacity-20 ${theme.numeral}`} aria-hidden="true" />
            </header>

            <div className="space-y-5 py-2">
              {focusedItem.verses.map((verse, vIdx) => {
                const { body, marker } = splitVerseMarker(verse);
                return (
                  <p
                    key={vIdx}
                    className={`whitespace-pre-line font-medium ${
                      focusedItem.isProse
                        ? `${font.prose} text-left sm:text-justify`
                        : `${font.verse} text-center`
                    } ${theme.text}`}
                  >
                    {body}
                    {marker && (
                      <span className={`font-bold ${theme.numeral}`}> {marker}</span>
                    )}
                  </p>
                );
              })}
            </div>

            <div className={`pt-5 border-t space-y-3 ${theme.divider}`}>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleRingBell}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{language === 'mr' ? 'जप पूर्ण · घंटानाद' : 'Complete · Ring Bell'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {prevItem ? (
                  <button
                    type="button"
                    onClick={() => openFocus(prevItem.id)}
                    className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-left transition-colors cursor-pointer flex items-center gap-2.5 ${theme.btnNeutral}`}
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-bold leading-snug">
                      {formatNum(prevItem.order)}. {prevItem.heading}
                    </span>
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
                {nextItem ? (
                  <button
                    type="button"
                    onClick={() => openFocus(nextItem.id)}
                    className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-right transition-colors cursor-pointer flex items-center justify-end gap-2.5 ${theme.btnNeutral}`}
                  >
                    <span className="text-xs sm:text-sm font-bold leading-snug">
                      {formatNum(nextItem.order)}. {nextItem.heading}
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="px-4 sm:px-7 py-6 sm:py-8 max-w-[65ch] mx-auto space-y-6 nav-transition-fade">
            <header className={`text-center space-y-2 border-b pb-5 ${theme.divider}`}>
              <p className={`text-xs font-bold tracking-widest ${theme.ornament}`} aria-hidden="true">
                ॥ श्री स्वामी समर्थ ॥
              </p>
              <h1 className={`text-xl sm:text-2xl md:text-[26px] font-black leading-snug ${theme.heading}`}>
                मंत्र विभाग
              </h1>
              <p className={`text-xs sm:text-sm leading-relaxed ${theme.muted}`}>
                {language === 'mr'
                  ? 'मूळ शीर्षकानुसार व मूळ क्रमाने संपूर्ण ४९ मंत्र'
                  : 'Complete 49 mantras under their exact original headings and sequence'}
              </p>
            </header>

            {/* Instant Individual Mantra Search */}
            <div className="space-y-2">
              <div className="relative">
                <Search
                  className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${theme.muted}`}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={
                    language === 'mr'
                      ? 'मंत्र शोधा (उदा. गायत्री, महामृत्युंजय, धन्वंतरी, कुबेर)'
                      : 'Search mantra (e.g. गायत्री, महामृत्युंजय, धन्वंतरी)'
                  }
                  aria-label={language === 'mr' ? 'मंत्र शोधा' : 'Search mantras'}
                  className={`w-full min-h-[44px] pl-10 pr-10 py-2 rounded-2xl border text-base font-medium scroll-my-16 focus:outline-none focus:ring-2 focus:ring-orange-400/60 ${theme.panel}`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={language === 'mr' ? 'शोध साफ करा' : 'Clear search'}
                    className={`w-8 h-8 rounded-full flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer ${theme.btnNeutral}`}
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {searchQuery.trim() && (
                <p className={`text-xs font-bold px-1 tabular-nums ${theme.numeral}`}>
                  {language === 'mr'
                    ? `${toMarathiDigits(visibleItems.length)} मंत्र जुळले`
                    : `${visibleItems.length} of ${MANTRA_VIBHAG_ITEMS.length} mantras`}
                </p>
              )}
            </div>

            {visibleItems.length === 0 ? (
              <p className={`text-sm text-center py-8 ${theme.muted}`}>
                {language === 'mr'
                  ? 'कोणताही जुळणारा मंत्र सापडला नाही.'
                  : 'No matching mantra found.'}
              </p>
            ) : (
              <div className="space-y-4">
                {visibleItems.map(item => (
                  <section
                    key={item.id}
                    id={`mantra-card-${item.id}`}
                    className={`scroll-mt-20 rounded-2xl border px-4 sm:px-6 py-5 space-y-3.5 transition-colors ${theme.card}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className={`text-[11px] font-bold tabular-nums ${theme.numeral}`}>
                          {language === 'mr'
                            ? `मंत्र ${toMarathiDigits(item.order)}`
                            : `Mantra ${item.order}`}
                        </p>
                        <h2 className={`text-base sm:text-lg font-black leading-snug [text-wrap:balance] ${theme.heading}`}>
                          {item.heading}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => openFocus(item.id)}
                        aria-label={
                          language === 'mr'
                            ? `${item.heading} एकाग्र वाचनात उघडा`
                            : `Open ${item.heading} in focus mode`
                        }
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer transition-colors ${theme.btnNeutral}`}
                      >
                        <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden xs:inline">
                          {language === 'mr' ? 'वाचा' : 'Focus'}
                        </span>
                      </button>
                    </div>

                    <div className={`border-t pt-3.5 space-y-4 ${theme.divider}`}>
                      {item.verses.map((verse, vIdx) => {
                        const { body, marker } = splitVerseMarker(verse);
                        return (
                          <p
                            key={vIdx}
                            className={`whitespace-pre-line font-medium ${
                              item.isProse
                                ? `${font.prose} text-left sm:text-justify`
                                : `${font.verse} text-center`
                            } ${theme.text}`}
                          >
                            {body}
                            {marker && (
                              <span className={`font-bold ${theme.numeral}`}> {marker}</span>
                            )}
                          </p>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            <div className={`pt-4 border-t flex justify-center ${theme.divider}`}>
              <button
                type="button"
                onClick={handleRingBell}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{language === 'mr' ? 'पठण पूर्ण · घंटानाद' : 'Complete · Ring Bell'}</span>
              </button>
            </div>
          </div>
        )}
      </article>
    </div>
  );
};
