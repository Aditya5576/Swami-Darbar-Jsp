import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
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
import { useOutsideDismiss } from '../hooks/useOutsideDismiss';
import { templeSound } from '../utils/audioChime';
import { toMarathiDigits } from '../data/saramrut';
import type { DevotionalDocumentItem } from '../data/darbarAartiData';
import {
  StotraReaderFontSize,
  StotraReaderPrefs,
  StotraReaderTheme,
  loadStotraReaderPrefs,
  saveStotraReaderPrefs,
} from '../utils/stotraPrefsStorage';
import { prepareSearchQuery, scoreSearchMatch } from '../utils/bilingualSearch';
import {
  getIntentionalScrollBehavior,
  scrollContainerInstant,
  scrollElementToStartInstant,
} from '../utils/scrollNav';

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
    closingBox: string;
    introBox: string;
    ornament: string;
  }
> = {
  parchment: {
    surface: 'bg-[#FBF5E6] text-[#2B1B12] border-amber-300/70',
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
    closingBox: 'bg-amber-900/[0.05] border-amber-900/15 text-[#5C230A]',
    introBox: 'bg-amber-900/[0.04] border-amber-900/12 text-[#5A3A22]',
    ornament: 'text-amber-700/55',
  },
  light: {
    surface: 'bg-white text-slate-900 border-orange-200/70',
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
    closingBox: 'bg-orange-50/70 border-orange-200/70 text-orange-950',
    introBox: 'bg-amber-50/50 border-orange-200/60 text-slate-700',
    ornament: 'text-orange-500/55',
  },
  night: {
    surface: 'bg-[#1A1512] text-[#F3E8D6] border-stone-700/70',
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
    closingBox: 'bg-stone-900/90 border-stone-700 text-amber-200',
    introBox: 'bg-stone-900/70 border-stone-800 text-[#D7C6B2]',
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

interface DevotionalDocumentReaderProps {
  documents: DevotionalDocumentItem[];
  sectionLabelMr: string;
  sectionLabelEn: string;
  initialDocId?: string;
  initialSectionIndex?: number;
  enableSearch?: boolean;
  searchPlaceholderMr?: string;
  searchPlaceholderEn?: string;
  onBack?: () => void;
  backLabelMr?: string;
  backLabelEn?: string;
}

export const DevotionalDocumentReader: React.FC<DevotionalDocumentReaderProps> = ({
  documents,
  sectionLabelMr,
  sectionLabelEn,
  initialDocId,
  initialSectionIndex,
  enableSearch = false,
  searchPlaceholderMr = 'मंत्र शोधा (उदा. गायत्री, महामृत्युंजय, धन्वंतरी)',
  searchPlaceholderEn = 'Search mantras (e.g. Gayatri, महामृत्युंजय, धन्वंतरी)',
  onBack,
  backLabelMr = 'सेवा',
  backLabelEn = 'Seva',
}) => {
  const { language } = useLanguage();
  const resolvedInitialId =
    initialDocId && documents.some(doc => doc.id === initialDocId)
      ? initialDocId
      : documents[0]?.id || '';
  const [selectedId, setSelectedId] = useState<string>(resolvedInitialId);
  const [readerPrefs, setReaderPrefs] = useState<StotraReaderPrefs>(() =>
    loadStotraReaderPrefs()
  );
  const [showAppearancePanel, setShowAppearancePanel] = useState(false);
  const [showIndexPanel, setShowIndexPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingScrollTarget, setPendingScrollTarget] = useState<{
    docId: string;
    sectionIdx: number;
  } | null>(() => {
    if (
      resolvedInitialId &&
      typeof initialSectionIndex === 'number' &&
      Number.isInteger(initialSectionIndex) &&
      initialSectionIndex >= 0
    ) {
      return { docId: resolvedInitialId, sectionIdx: initialSectionIndex };
    }
    return null;
  });
  const [bellRinging, setBellRinging] = useState(false);
  const bellTimeoutRef = useRef<number | null>(null);
  const readerTopRef = useRef<HTMLDivElement | null>(null);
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

  const currentIdx = Math.max(
    0,
    documents.findIndex(doc => doc.id === selectedId)
  );
  const activeDoc = documents[currentIdx] || documents[0];
  if (!activeDoc) return null;

  const headedSections = useMemo(
    () =>
      activeDoc.sections
        .map((sec, idx) => ({ idx, heading: sec.heading }))
        .filter((s): s is { idx: number; heading: string } => Boolean(s.heading)),
    [activeDoc]
  );

  useEffect(() => {
    if (!pendingScrollTarget) return;
    if (pendingScrollTarget.docId !== selectedId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(
        `devotional-sec-${pendingScrollTarget.docId}-${pendingScrollTarget.sectionIdx}`
      );
      el?.scrollIntoView({ behavior: getIntentionalScrollBehavior(), block: 'start' });
      setPendingScrollTarget(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pendingScrollTarget, selectedId]);

  const preparedQuery = useMemo(() => prepareSearchQuery(searchQuery), [searchQuery]);
  const searchResults = useMemo(() => {
    if (!enableSearch || !preparedQuery) return [];
    const hits: Array<{
      docId: string;
      docTitleMr: string;
      docTitleEn: string;
      sectionIdx: number;
      heading: string;
      preview: string;
      score: number;
    }> = [];
    for (const doc of documents) {
      doc.sections.forEach((sec, sIdx) => {
        const heading = sec.heading || '';
        const body = sec.verses.join(' ');
        const score = scoreSearchMatch(
          preparedQuery,
          [heading, doc.titleMr, doc.titleEn],
          [doc.subtitleMr, doc.subtitleEn, body]
        );
        if (score > 0) {
          hits.push({
            docId: doc.id,
            docTitleMr: doc.titleMr,
            docTitleEn: doc.titleEn,
            sectionIdx: sIdx,
            heading: heading || (language === 'mr' ? doc.titleMr : doc.titleEn),
            preview: sec.verses[0]?.split('\n')[0]?.slice(0, 72) || '',
            score,
          });
        }
      });
    }
    return hits.sort((a, b) => b.score - a.score);
  }, [documents, enableSearch, preparedQuery, language]);

  const selectSearchHit = (docId: string, sectionIdx: number) => {
    setShowAppearancePanel(false);
    setShowIndexPanel(false);
    setSearchQuery('');
    if (docId === activeDoc.id) {
      const el = document.getElementById(`devotional-sec-${docId}-${sectionIdx}`);
      el?.scrollIntoView({ behavior: getIntentionalScrollBehavior(), block: 'start' });
    } else {
      setSelectedId(docId);
      setPendingScrollTarget({ docId, sectionIdx });
    }
  };

  const prevDoc = currentIdx > 0 ? documents[currentIdx - 1] : null;
  const nextDoc = currentIdx < documents.length - 1 ? documents[currentIdx + 1] : null;
  const theme = READER_THEMES[readerPrefs.theme];
  const font = FONT_SIZE_STYLES[readerPrefs.fontSize];

  const selectDoc = (id: string) => {
    setSelectedId(id);
    setShowAppearancePanel(false);
    setShowIndexPanel(false);
    const scrollContainer = document.getElementById('app-scroll-container');
    if (scrollContainer) {
      scrollContainerInstant(0, scrollContainer);
    } else {
      scrollElementToStartInstant(readerTopRef.current);
    }
  };

  const jumpToSection = (sectionIdx: number) => {
    setShowIndexPanel(false);
    const el = document.getElementById(`devotional-sec-${activeDoc.id}-${sectionIdx}`);
    el?.scrollIntoView({ behavior: getIntentionalScrollBehavior(), block: 'start' });
  };

  const handleRingBell = () => {
    templeSound.playBell(528, 0.45);
    setBellRinging(true);
    if (bellTimeoutRef.current !== null) window.clearTimeout(bellTimeoutRef.current);
    bellTimeoutRef.current = window.setTimeout(() => setBellRinging(false), 650);
  };

  const isMultiDoc = documents.length > 1;
  const hasQuickIndex = headedSections.length >= 3;

  return (
    <div ref={readerTopRef} className="max-w-3xl mx-auto space-y-4">
      {isMultiDoc && (
        <nav
          aria-label={language === 'mr' ? sectionLabelMr : sectionLabelEn}
          className="space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm sm:text-base font-black text-orange-950 leading-snug">
              {language === 'mr' ? sectionLabelMr : sectionLabelEn}
            </h2>
            <span className="text-xs font-bold text-orange-700 whitespace-nowrap shrink-0 tabular-nums">
              {language === 'mr'
                ? `${toMarathiDigits(documents.length)} संग्रह`
                : `${documents.length} collections`}
            </span>
          </div>

          {enableSearch && (
            <div className="space-y-2">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-orange-600/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={language === 'mr' ? searchPlaceholderMr : searchPlaceholderEn}
                  aria-label={language === 'mr' ? searchPlaceholderMr : searchPlaceholderEn}
                  className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-2xl bg-white border border-orange-200/80 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200 text-base font-medium text-slate-900 placeholder:text-slate-400 scroll-my-16 shadow-2xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={language === 'mr' ? 'शोध साफ करा' : 'Clear search'}
                    className="w-8 h-8 rounded-full hover:bg-orange-50 flex items-center justify-center text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {preparedQuery && (
                <div className="rounded-2xl bg-white border border-orange-200/80 shadow-xs p-2.5 sm:p-3 space-y-1.5 nav-transition-fade">
                  {searchResults.length === 0 ? (
                    <p className="text-xs font-medium text-slate-500 text-center py-2">
                      {language === 'mr' ? 'कोणताही जुळणारा मजकूर सापडला नाही.' : 'No matching items found.'}
                    </p>
                  ) : (
                    <>
                      <p className="text-[11px] font-bold text-orange-700 px-1.5 tabular-nums">
                        {language === 'mr'
                          ? `${toMarathiDigits(searchResults.length)} परिणाम सापडले`
                          : `${searchResults.length} match${searchResults.length === 1 ? '' : 'es'}`}
                      </p>
                      <div className="max-h-60 overflow-y-auto divide-y divide-orange-100/80">
                        {searchResults.map(hit => (
                          <button
                            key={`${hit.docId}-${hit.sectionIdx}`}
                            type="button"
                            onClick={() => selectSearchHit(hit.docId, hit.sectionIdx)}
                            className="w-full text-left px-2.5 py-2.5 rounded-xl hover:bg-amber-50 transition-colors cursor-pointer space-y-0.5"
                          >
                            <p className="text-xs sm:text-sm font-black text-orange-950 leading-snug">
                              {hit.heading}
                            </p>
                            {hit.preview && (
                              <p className="text-[11px] text-slate-600 line-clamp-1">{hit.preview}</p>
                            )}
                            <p className="text-[10px] font-bold text-orange-700/80">
                              {language === 'mr' ? hit.docTitleMr : hit.docTitleEn}
                            </p>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {documents.map(doc => {
              const isSelected = doc.id === activeDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectDoc(doc.id)}
                  className={`min-h-[56px] text-left rounded-2xl border px-4 py-3 transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    isSelected
                      ? 'bg-gradient-to-br from-orange-600 to-amber-600 text-white border-orange-700 shadow-sm'
                      : 'bg-white hover:bg-amber-50/70 text-orange-950 border-orange-200/70 shadow-2xs'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[13px] sm:text-sm font-black leading-snug [text-wrap:balance]">
                      {language === 'mr' ? doc.titleMr : doc.titleEn}
                    </p>
                    {(doc.timingLabelMr || doc.timingLabelEn) && (
                      <p
                        className={`text-[11px] sm:text-xs leading-snug ${
                          isSelected ? 'text-amber-100' : 'text-slate-500'
                        }`}
                      >
                        {language === 'mr' ? doc.timingLabelMr : doc.timingLabelEn}
                      </p>
                    )}
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      isSelected ? 'text-white translate-x-0.5' : 'text-orange-600'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <article
        className={`rounded-2xl sm:rounded-3xl border shadow-[0_6px_28px_-16px_rgba(120,53,15,0.28)] overflow-x-clip transition-colors duration-200 ${theme.surface}`}
      >
        {/* Sticky Reader Controls (Toolbar + Transient Index/Appearance Popovers) */}
        <div ref={controlsRef} className="sticky top-0 z-20">
        <div
          className={`rounded-t-2xl sm:rounded-t-3xl border-b px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 min-h-[48px] ${theme.topBar}`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={language === 'mr' ? `${backLabelMr} मध्ये परत जा` : `Back to ${backLabelEn}`}
                className={`min-h-[44px] px-2 sm:px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${theme.btnNeutral}`}
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden xs:inline">{language === 'mr' ? backLabelMr : backLabelEn}</span>
              </button>
            )}
            <p className={`text-xs sm:text-sm font-black min-w-0 leading-snug line-clamp-1 ${theme.heading}`}>
              {language === 'mr' ? activeDoc.titleMr : activeDoc.titleEn}
            </p>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {hasQuickIndex && (
              <button
                type="button"
                onClick={() => {
                  setShowIndexPanel(prev => !prev);
                  setShowAppearancePanel(false);
                }}
                aria-expanded={showIndexPanel}
                aria-label={language === 'mr' ? 'अनुक्रमणिका' : 'Jump to section'}
                className={`min-h-[44px] px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap transition-colors active:scale-95 cursor-pointer ${
                  showIndexPanel ? 'bg-orange-600 text-white' : theme.btnNeutral
                }`}
              >
                <List className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden xs:inline">{language === 'mr' ? 'सूची' : 'Index'}</span>
              </button>
            )}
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

        {/* Section Quick-Jump Panel */}
        {showIndexPanel && hasQuickIndex && (
          <nav
            aria-label={language === 'mr' ? 'विभाग अनुक्रमणिका' : 'Document sections'}
            className={`mx-3 sm:mx-5 mt-3 rounded-2xl border p-3 sm:p-4 space-y-2.5 nav-transition-fade ${theme.panel}`}
          >
            <p className={`text-xs font-bold ${theme.muted}`}>
              {language === 'mr' ? 'थेट विभागावर जा' : 'Jump to section'}
            </p>
            <div className="flex flex-wrap gap-2">
              {headedSections.map(sec => (
                <button
                  key={sec.idx}
                  type="button"
                  onClick={() => jumpToSection(sec.idx)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold text-left leading-snug transition-colors cursor-pointer ${theme.chipIdle}`}
                >
                  {sec.heading}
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

        {/* Calm, Generous Devotional Reading Surface */}
        <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-[65ch] mx-auto space-y-6">
          <header className={`text-center space-y-2 border-b pb-5 ${theme.divider}`}>
            <p className={`text-xs font-bold tracking-widest ${theme.ornament}`} aria-hidden="true">
              ॥ श्री स्वामी समर्थ ॥
            </p>
            <h1 className={`text-xl sm:text-2xl md:text-[26px] font-black leading-snug [text-wrap:balance] ${theme.heading}`}>
              {language === 'en' && activeDoc.titleEn !== activeDoc.titleMr
                ? `${activeDoc.titleEn}`
                : activeDoc.titleMr}
            </h1>
            {language === 'en' && activeDoc.titleEn !== activeDoc.titleMr && (
              <p className={`text-sm sm:text-base font-bold ${theme.numeral}`}>
                {activeDoc.titleMr}
              </p>
            )}
            <p className={`text-xs sm:text-sm leading-relaxed max-w-lg mx-auto ${theme.muted}`}>
              {language === 'mr' ? activeDoc.subtitleMr : activeDoc.subtitleEn}
            </p>
            {(activeDoc.timingLabelMr || activeDoc.timingLabelEn) && (
              <p className={`text-xs font-bold pt-0.5 ${theme.numeral}`}>
                {language === 'mr' ? activeDoc.timingLabelMr : activeDoc.timingLabelEn}
              </p>
            )}
          </header>

          {activeDoc.invocation && (
            <div className={`rounded-2xl border px-4 py-3.5 text-center whitespace-pre-line font-bold ${font.prose} ${theme.introBox}`}>
              {activeDoc.invocation}
            </div>
          )}

          {activeDoc.introNote && (
            <div className={`rounded-2xl border px-4 py-3.5 whitespace-pre-line text-center ${font.prose} ${theme.introBox}`}>
              {activeDoc.introNote}
            </div>
          )}

          <div className="space-y-8">
            {activeDoc.sections.map((section, sIdx) => (
              <section
                key={sIdx}
                id={`devotional-sec-${activeDoc.id}-${sIdx}`}
                className="space-y-4 scroll-mt-20"
              >
                {section.heading && (
                  <div
                    className={`${
                      sIdx > 0 ? `pt-5 border-t ${theme.divider}` : ''
                    } text-center space-y-1.5`}
                  >
                    <h2 className={`text-base sm:text-lg md:text-[19px] font-black leading-snug [text-wrap:balance] ${theme.heading}`}>
                      {section.heading}
                    </h2>
                    <div className={`w-12 h-0.5 mx-auto rounded-full bg-current opacity-20 ${theme.numeral}`} aria-hidden="true" />
                  </div>
                )}
                <div className="space-y-5">
                  {section.verses.map((verse, vIdx) => {
                    const { body, marker } = splitVerseMarker(verse);
                    return (
                      <p
                        key={vIdx}
                        className={`whitespace-pre-line font-medium ${
                          section.isProse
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

          {activeDoc.closing && (
            <div className={`rounded-2xl border px-4 py-3.5 text-center font-bold ${font.prose} ${theme.closingBox}`}>
              {activeDoc.closing}
            </div>
          )}

          {/* Completion Bell & Multi-Collection Prev / Next */}
          <div className={`pt-5 border-t space-y-3 ${theme.divider}`}>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleRingBell}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{language === 'mr' ? 'पठण पूर्ण · घंटानाद' : 'Complete · Ring Bell'}</span>
              </button>
            </div>

            {isMultiDoc && (prevDoc || nextDoc) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {prevDoc ? (
                  <button
                    type="button"
                    onClick={() => selectDoc(prevDoc.id)}
                    className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-left transition-colors cursor-pointer flex items-center gap-2.5 ${theme.btnNeutral}`}
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-bold leading-snug">
                      {language === 'mr' ? prevDoc.titleMr : prevDoc.titleEn}
                    </span>
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
                {nextDoc ? (
                  <button
                    type="button"
                    onClick={() => selectDoc(nextDoc.id)}
                    className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-right transition-colors cursor-pointer flex items-center justify-end gap-2.5 ${theme.btnNeutral}`}
                  >
                    <span className="text-xs sm:text-sm font-bold leading-snug">
                      {language === 'mr' ? nextDoc.titleMr : nextDoc.titleEn}
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
};
