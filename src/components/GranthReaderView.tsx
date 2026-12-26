import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Moon,
  ScrollText,
  Sun,
  Type,
} from 'lucide-react';
import type { ReaderFontSize, ReaderTheme } from '../data/saramrut';
import { toMarathiDigits } from '../data/saramrut';
import { getIntentionalScrollBehavior, scrollContainerInstant } from '../utils/scrollNav';
import type {
  GranthBlock,
  GranthDocument,
  GranthEditorialNote,
  GranthSection,
  GranthTextBlock,
  GranthVerseBlock,
} from '../data/granth/granthTypes';
import type { GranthReaderPrefs } from '../utils/granthStorage';
import { useLanguage } from '../context/LanguageContext';

// Matches SaramrutView font scale and line heights for unified Granth reading feel
const FONT_SIZE_CLASSES: Record<
  ReaderFontSize,
  { body: string; verse: string; label: string; sample: string }
> = {
  sm: { body: 'text-[15px] leading-[1.9]', verse: 'text-[15px] leading-[1.9]', label: 'A-', sample: '15px' },
  md: { body: 'text-[17px] leading-[1.95]', verse: 'text-[17px] leading-[1.95]', label: 'A', sample: '17px' },
  lg: { body: 'text-[20px] leading-[2.0]', verse: 'text-[20px] leading-[2.0]', label: 'A+', sample: '20px' },
  xl: { body: 'text-[23px] leading-[2.05]', verse: 'text-[23px] leading-[2.05]', label: 'A++', sample: '23px' },
};

// Matches SaramrutView READER_THEME_STYLES palette for consistent reading experience across all 3 Granthas
const THEME_STYLES: Record<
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
    noteBox: string;
    pendingBox: string;
    tableHead: string;
    tableRow: string;
    progressTrack: string;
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
    noteBox: 'bg-amber-900/[0.04] border-amber-900/12 text-[#5A3A1E]',
    pendingBox: 'bg-red-50/90 border-red-300/90 text-red-950',
    tableHead: 'bg-amber-900/[0.08] text-[#5C230A] border-amber-900/15',
    tableRow: 'border-amber-900/10 even:bg-amber-900/[0.025]',
    progressTrack: 'bg-orange-950/10',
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
    noteBox: 'bg-slate-50/80 border-slate-200/80 text-slate-600',
    pendingBox: 'bg-red-50 border-red-300 text-red-950',
    tableHead: 'bg-orange-50 text-orange-950 border-orange-200/70',
    tableRow: 'border-slate-100 even:bg-orange-50/25',
    progressTrack: 'bg-orange-950/10',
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
    noteBox: 'bg-stone-900/60 border-stone-800 text-[#C8B6A0]',
    pendingBox: 'bg-red-950/60 border-red-800 text-red-100',
    tableHead: 'bg-stone-900 text-amber-200 border-stone-700',
    tableRow: 'border-stone-800 even:bg-stone-900/40',
    progressTrack: 'bg-stone-800',
  },
};

function isDevanagariLetterLabel(no: string): boolean {
  const clean = no.replace(/[.\s]/g, '');
  return /^[\u0905-\u0939]+$/.test(clean);
}

/**
 * Splits a trailing printed verse marker (e.g. "।।१ ।।" or "॥१२॥") off the last line
 * strictly for warm amber visual styling matching SaramrutView — never modifies characters.
 */
function splitTrailingPrintedMarker(line: string): { body: string; marker: string } {
  const match = line.match(/((?:।।|॥)\s*[०-९0-9]+\s*(?:।।|॥))\s*$/);
  if (!match || match.index === undefined) return { body: line, marker: '' };
  return {
    body: line.slice(0, match.index),
    marker: match[1],
  };
}

/**
 * Determine whether a verse number from `block.no` should be shown beside rendered lines.
 * Prevents duplicating numerals already printed inside `block.l` and skips colophon openings.
 */
function getVerseNumberDisplay(block: GranthVerseBlock): {
  mode: 'none' | 'prefix' | 'suffix';
  label: string;
} {
  const raw = (block.no ?? '').trim();
  if (!raw) return { mode: 'none', label: '' };

  if (isDevanagariLetterLabel(raw)) {
    return { mode: 'prefix', label: raw };
  }

  const lines = (block.l ?? []).map(line => line.trim()).filter(Boolean);
  if (lines.length === 0) return { mode: 'none', label: '' };

  const lastLine = lines[lines.length - 1];
  const cleanNo = raw.replace(/[.\s]/g, '');
  const tail = lastLine.slice(-24);

  if (cleanNo && tail.includes(cleanNo) && /[॥।]/.test(tail)) {
    return { mode: 'none', label: '' };
  }

  if (lines.length === 1 && /^इति\s+श्री/.test(lines[0])) {
    return { mode: 'none', label: '' };
  }

  return { mode: 'suffix', label: `॥${cleanNo || raw}॥` };
}

/**
 * Group long single-block hymns (e.g. 46-line Shri Swami Stavan) into comfortable
 * stanzas after double dandas (।। / ॥) without removing or joining any original lines.
 */
function groupLinesForReadability(lines: string[]): string[][] {
  if (lines.length <= 8) return [lines];
  const groups: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    current.push(line);
    if (/(?:।।|॥)\s*$/.test(line)) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

function normalizeTitleCompare(value: string): string {
  return value.replace(/[।॥\s\-:–—.,()]/g, '').trim();
}

export interface GranthReaderViewProps {
  doc: GranthDocument;
  section: GranthSection;
  sectionIndex: number;
  totalSections: number;
  isBookmarked: boolean;
  isCompleted: boolean;
  prefs: GranthReaderPrefs;
  initialScrollPercent?: number;
  onBack: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleBookmark: () => void;
  onToggleComplete: () => void;
  onChangePrefs: (next: GranthReaderPrefs) => void;
  onScrollProgress: (percent: number) => void;
}

export const GranthReaderView: React.FC<GranthReaderViewProps> = ({
  doc,
  section,
  sectionIndex,
  totalSections,
  isBookmarked,
  isCompleted,
  prefs,
  initialScrollPercent = 0,
  onBack,
  onPrev,
  onNext,
  onToggleBookmark,
  onToggleComplete,
  onChangePrefs,
  onScrollProgress,
}) => {
  const { language } = useLanguage();
  const isMr = language === 'mr';
  const [showAppearanceMenu, setShowAppearanceMenu] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const restoredForSectionRef = useRef<string | null>(null);
  const lastReportedRef = useRef<number>(-1);

  const setBarPercent = (pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${clamped / 100})`;
    }
  };

  const theme = THEME_STYLES[prefs.theme];
  const fontConfig = FONT_SIZE_CLASSES[prefs.fontSize];

  const sectionNotes = useMemo<GranthEditorialNote[]>(
    () => doc.editorialNotes.filter(n => n.sectionId === section.id),
    [doc.editorialNotes, section.id]
  );

  const noteIdSet = useMemo(() => new Set(sectionNotes.map(n => n.id)), [sectionNotes]);
  const isTableSection = section.id === 'ds_utsav_table';
  const prevSection = sectionIndex > 0 ? doc.sections[sectionIndex - 1] : null;
  const nextSection = sectionIndex < totalSections - 1 ? doc.sections[sectionIndex + 1] : null;

  // Promote opening invocation / matching section title headings into the centered Saramrut-style <header>
  // while keeping EVERY source block rendered verbatim exactly once (zero drops, zero duplicates).
  const { headerInvocation, headerTitleBlock, bodyStartIndex, hasPendingInSection } = useMemo(() => {
    let idx = 0;
    let inv: GranthTextBlock | null = null;
    let titleBlk: GranthTextBlock | null = null;

    const first = section.blocks[0];
    if (first && first.t === 'h' && /स्वामी समर्थ/.test(first.x)) {
      inv = first;
      idx = 1;
    }

    const candidate = section.blocks[idx];
    if (
      candidate &&
      candidate.t === 'h' &&
      !isTableSection &&
      (idx === 0 ||
        normalizeTitleCompare(candidate.x) === normalizeTitleCompare(section.titleMr) ||
        normalizeTitleCompare(candidate.x).includes(normalizeTitleCompare(section.titleMr)) ||
        normalizeTitleCompare(section.titleMr).includes(normalizeTitleCompare(candidate.x)))
    ) {
      titleBlk = candidate;
      idx += 1;
    }

    const hasPending = section.blocks.some(b => b.u === 'U-01');
    return {
      headerInvocation: inv,
      headerTitleBlock: titleBlk,
      bodyStartIndex: idx,
      hasPendingInSection: hasPending,
    };
  }, [section.blocks, section.titleMr, isTableSection]);

  const verseCount = useMemo(
    () => section.blocks.filter(b => b.t === 'v').length,
    [section.blocks]
  );

  useEffect(() => {
    setShowNotes(false);
    setShowAppearanceMenu(false);
    lastReportedRef.current = -1;
  }, [section.id]);

  // Snap immediately to top before paint on section switch; preserve saved scroll restore accurately
  useLayoutEffect(() => {
    const scroller = document.getElementById('app-scroll-container');
    if (!scroller) return;

    if (restoredForSectionRef.current !== section.id) {
      restoredForSectionRef.current = section.id;
      const targetPct = Math.max(0, Math.min(100, initialScrollPercent));
      if (targetPct > 2) {
        const rafRestore = requestAnimationFrame(() => {
          const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
          scrollContainerInstant(Math.round((targetPct / 100) * maxScroll), scroller);
          setBarPercent(targetPct);
        });
        return () => cancelAnimationFrame(rafRestore);
      }
      scrollContainerInstant(0, scroller);
      setBarPercent(0);
    }
    return undefined;
  }, [section.id, initialScrollPercent]);

  // Scroll progress reporting on app-scroll-container (GPU ref update — zero React re-renders per scroll frame)
  useEffect(() => {
    const scroller = document.getElementById('app-scroll-container');
    if (!scroller) return;

    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
        const pct = Math.max(0, Math.min(100, Math.round((scroller.scrollTop / maxScroll) * 100)));
        setBarPercent(pct);
        if (Math.abs(pct - lastReportedRef.current) >= 4 || pct === 100) {
          lastReportedRef.current = pct;
          onScrollProgress(pct);
        }
      });
    };

    scroller.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [section.id, onScrollProgress]);

  const handleJumpToNotes = () => {
    setShowNotes(true);
    requestAnimationFrame(() => {
      document
        .getElementById('granth-editorial-notes')
        ?.scrollIntoView({ behavior: getIntentionalScrollBehavior(), block: 'start' });
    });
  };

  const renderNoteMarker = (noteId: string | undefined) => {
    if (!noteId || !noteIdSet.has(noteId)) return null;
    return (
      <button
        type="button"
        onClick={handleJumpToNotes}
        className={`ml-1 align-super text-[10.5px] font-bold leading-none px-0.5 opacity-60 hover:opacity-100 underline decoration-dotted underline-offset-2 cursor-pointer ${theme.numeral}`}
        aria-label={isMr ? `संपादकीय टीप ${noteId} पहा` : `View editorial note ${noteId}`}
        title={isMr ? `संपादकीय टीप (${noteId})` : `Editorial note (${noteId})`}
      >
        *
      </button>
    );
  };

  const renderU01Banner = (noteId: string | undefined, idx: number) => (
    <div
      key={idx}
      className={`my-5 rounded-2xl border p-4 sm:p-5 space-y-2 ${theme.pendingBox}`}
      role="note"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
        <div className="space-y-1.5">
          <p className="font-extrabold text-sm">
            {isMr ? 'मालक पडताळणी प्रलंबित (U-01)' : 'Owner Verification Pending (U-01)'}
          </p>
          <p className="text-[13.5px] leading-relaxed font-medium">
            {isMr
              ? 'मूळ प्रकाशित पुस्तकातील (पान १७) ४७-वर्णी मंत्रातील काही संदिग्ध जोडाक्षरांची मालकांकडून प्रत्यक्ष पडताळणी बाकी असल्यामुळे हा मंत्र येथे सुरक्षिततेसाठी अपूर्ण स्वरूपात दिलेला नाही.'
              : 'The 47-varna mantra (printed page 17) contains ambiguous Devanagari conjuncts awaiting owner verification from the printed book. It is intentionally withheld here rather than displaying an unverified or incomplete mantra.'}
          </p>
          <p className="text-xs opacity-80">
            {isMr
              ? 'कृपया प्रत्यक्ष मूळ ग्रंथातून मंत्र वाचावा.'
              : 'Please recite this mantra from the printed book until verified.'}
          </p>
        </div>
      </div>
      {noteId && noteIdSet.has(noteId) && (
        <button
          type="button"
          onClick={handleJumpToNotes}
          className="text-xs font-bold underline underline-offset-2 cursor-pointer"
        >
          {isMr ? `संपादकीय टीप पहा (${noteId})` : `View editorial note (${noteId})`}
        </button>
      )}
    </div>
  );

  const renderTableSection = () => {
    const startBlocks = section.blocks.slice(bodyStartIndex);
    const headings = startBlocks.filter((b): b is GranthTextBlock => b.t === 'h');
    const headerRow = startBlocks.find(
      (b): b is GranthTextBlock => b.t === 'sp' && b.x.includes('|')
    );
    const cols = headerRow ? headerRow.x.split('|').map(c => c.trim()) : ['अ.क्र', 'उत्सव', 'तिथी'];
    const rows = startBlocks.filter((b): b is GranthTextBlock => b.t === 'li');

    return (
      <div className="space-y-4">
        {headings.map((h, i) => (
          <h2
            key={`h-${i}`}
            className={`pt-1 pb-1 text-center font-extrabold tracking-tight text-lg sm:text-xl leading-snug text-balance ${theme.heading}`}
          >
            {h.x}
            {renderNoteMarker(h.n)}
          </h2>
        ))}
        <div className={`overflow-x-auto rounded-2xl border ${theme.divider}`}>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={`border-b text-xs sm:text-[13px] font-extrabold ${theme.tableHead}`}>
                <th className="py-3 px-3 w-12 sm:w-14 whitespace-nowrap">{cols[0] ?? ''}</th>
                <th className="py-3 px-3">{cols[1] ?? ''}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{cols[2] ?? ''}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const parts = row.x.split('—').map(s => s.trim());
                const festivalName = parts[0] ?? row.x;
                const tithiText = parts.slice(1).join(' — ');
                return (
                  <tr
                    key={`r-${idx}`}
                    className={`border-b last:border-b-0 ${theme.tableRow}`}
                  >
                    <td className={`py-3 px-3 align-top text-sm font-bold tabular-nums whitespace-nowrap ${theme.numeral}`}>
                      {row.k ?? ''}
                    </td>
                    <td className={`py-3 px-3 align-top text-[15px] font-medium leading-relaxed ${theme.text}`}>
                      {festivalName}
                      {renderNoteMarker(row.n)}
                    </td>
                    <td className={`py-3 px-3 align-top text-right text-[13.5px] leading-relaxed whitespace-nowrap ${theme.muted}`}>
                      {tithiText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderLineContent = (line: string, isLastLineOfVerse: boolean, fallbackSuffix: string | null) => {
    if (!isLastLineOfVerse) return line;
    const { body, marker } = splitTrailingPrintedMarker(line);
    if (marker) {
      const needsGap = body.length > 0 && !/\s$/.test(body);
      return (
        <>
          <span>{body}</span>
          <span className={`${needsGap ? 'ml-1 ' : ''}font-bold whitespace-nowrap tabular-nums ${theme.numeral}`}>
            {marker}
          </span>
        </>
      );
    }
    if (fallbackSuffix) {
      return (
        <>
          <span>{line}</span>
          <span className={`ml-2 font-bold whitespace-nowrap tabular-nums ${theme.numeral}`}>
            {fallbackSuffix}
          </span>
        </>
      );
    }
    return line;
  };

  const renderBlock = (block: GranthBlock, idx: number, blocks: GranthBlock[]) => {
    if (block.u === 'U-01') {
      return renderU01Banner(block.n, idx);
    }

    // Verse / shloka / ovi / mantra block — styled to match SaramrutView's serene rhythm
    if (block.t === 'v') {
      const lines = (block.l ?? []).map(line => line.trim()).filter(Boolean);
      if (lines.length === 0) return null;

      const noDisplay = getVerseNumberDisplay(block);
      const nextBlock = blocks[idx + 1];
      const showDivider = Boolean(nextBlock && nextBlock.t === 'v');
      const lineGroups = groupLinesForReadability(lines);
      const suffixLabel = noDisplay.mode === 'suffix' ? noDisplay.label : null;

      if (noDisplay.mode === 'prefix') {
        return (
          <div
            key={idx}
            className={`pb-4 sm:pb-5 ${showDivider ? `border-b ${theme.divider}` : ''}`}
          >
            <div className="flex items-start gap-2.5">
              <span className={`font-extrabold shrink-0 tabular-nums ${fontConfig.verse} ${theme.numeral}`}>
                {noDisplay.label}
              </span>
              <div className={`flex-1 min-w-0 font-medium tracking-[0.006em] ${fontConfig.verse} ${theme.text}`}>
                {lineGroups.map((group, gIdx) => {
                  const isLastGroup = gIdx === lineGroups.length - 1;
                  return (
                    <p key={gIdx} className={gIdx > 0 ? 'mt-4' : ''}>
                      {group.map((line, lIdx) => (
                        <React.Fragment key={lIdx}>
                          {lIdx > 0 && <br />}
                          {renderLineContent(line, isLastGroup && lIdx === group.length - 1, null)}
                        </React.Fragment>
                      ))}
                      {isLastGroup && renderNoteMarker(block.n)}
                    </p>
                  );
                })}
              </div>
            </div>
          </div>
        );
      }

      return (
        <div
          key={idx}
          className={`pb-4 sm:pb-5 ${showDivider ? `border-b ${theme.divider}` : ''}`}
        >
          <div className={`font-medium tracking-[0.006em] ${fontConfig.verse} ${theme.text}`}>
            {lineGroups.map((group, gIdx) => {
              const isLastGroup = gIdx === lineGroups.length - 1;
              return (
                <p key={gIdx} className={gIdx > 0 ? 'mt-4' : ''}>
                  {group.map((line, lIdx) => (
                    <React.Fragment key={lIdx}>
                      {lIdx > 0 && <br />}
                      {renderLineContent(
                        line,
                        isLastGroup && lIdx === group.length - 1,
                        suffixLabel
                      )}
                    </React.Fragment>
                  ))}
                  {isLastGroup && renderNoteMarker(block.n)}
                </p>
              );
            })}
          </div>
        </div>
      );
    }

    const text = (block.x ?? '').trim();
    if (!text) return null;

    if (block.t === 'h') {
      return (
        <h2
          key={idx}
          className={`pt-4 pb-1 text-center font-extrabold tracking-tight text-lg sm:text-xl leading-snug text-balance ${theme.heading}`}
        >
          {text}
          {renderNoteMarker(block.n)}
        </h2>
      );
    }

    if (block.t === 'sp') {
      return (
        <p
          key={idx}
          className={`pt-3 text-center text-sm sm:text-[15px] font-bold tracking-wide leading-relaxed ${theme.numeral}`}
        >
          {text}
          {renderNoteMarker(block.n)}
        </p>
      );
    }

    if (block.t === 'c') {
      return (
        <div
          key={idx}
          className={`my-2 rounded-2xl border px-4 py-4 sm:py-5 text-center font-bold whitespace-pre-line leading-relaxed ${fontConfig.body} ${theme.closingBox}`}
        >
          {text}
          {renderNoteMarker(block.n)}
        </div>
      );
    }

    if (block.t === 'li') {
      return (
        <div
          key={idx}
          className={`flex items-start gap-2.5 font-medium tracking-[0.004em] ${fontConfig.body} ${theme.text}`}
        >
          {block.k && (
            <span className={`font-bold tabular-nums shrink-0 ${theme.numeral}`}>{block.k}</span>
          )}
          <span className="whitespace-pre-line flex-1 min-w-0">
            {text}
            {renderNoteMarker(block.n)}
          </span>
        </div>
      );
    }

    return (
      <p
        key={idx}
        className={`whitespace-pre-line font-medium tracking-[0.004em] ${fontConfig.body} ${theme.text}`}
      >
        {text}
        {renderNoteMarker(block.n)}
      </p>
    );
  };

  const bodyBlocks = section.blocks.slice(bodyStartIndex);

  return (
    <div className="max-w-3xl mx-auto space-y-3.5 pb-6">
      {/* Compact Sticky Reader Bar — identical rhythm & touch targets to SaramrutView */}
      <div
        className={`sticky top-0 z-20 rounded-2xl px-2.5 sm:px-4 border shadow-xs transition-colors ${theme.topBar}`}
      >
        <div className="flex flex-nowrap items-center justify-between gap-2 min-h-[48px] py-1">
          <button
            type="button"
            onClick={onBack}
            className={`min-h-[44px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-bold transition active:scale-95 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${theme.btnNeutral}`}
            aria-label={isMr ? 'अनुक्रमणिकेकडे परत जा' : 'Back to index'}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{isMr ? 'अनुक्रमणिका' : 'Index'}</span>
          </button>

          <div className="min-w-0 flex-1 text-center px-1">
            <p className={`text-xs sm:text-sm font-extrabold truncate ${theme.heading}`}>
              {section.titleMr}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                isBookmarked ? 'bg-orange-600 text-white' : theme.btnNeutral
              }`}
              aria-label={isMr ? 'बुकमार्क' : 'Bookmark'}
              aria-pressed={isBookmarked}
              title={isMr ? 'बुकमार्क करा' : 'Toggle bookmark'}
            >
              {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowAppearanceMenu(prev => !prev)}
              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-extrabold transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                showAppearanceMenu ? 'bg-orange-600 text-white' : theme.btnNeutral
              }`}
              aria-label={isMr ? 'अक्षर आकार' : 'Font Size'}
              aria-expanded={showAppearanceMenu}
            >
              <Type className="w-4 h-4" />
              <span className="hidden sm:inline">Aa</span>
            </button>
          </div>
        </div>

        {/* Hairline Reading Progress Track */}
        <div className={`h-[2.5px] w-full overflow-hidden rounded-full ${theme.progressTrack}`}>
          <div
            ref={progressBarRef}
            className="h-full w-full bg-orange-600 origin-left"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>

        {/* In-flow Appearance Panel matching SaramrutView (Parchment / Light / Night & A- to A++) */}
        {showAppearanceMenu && (
          <div
            className={`my-2.5 p-3.5 sm:p-4 rounded-2xl border shadow-lg space-y-3.5 ${theme.popover}`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={theme.muted}>{isMr ? 'अक्षराचा आकार' : 'Font Size'}</span>
                <span className={`tabular-nums ${theme.muted}`}>{fontConfig.sample}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['sm', 'md', 'lg', 'xl'] as ReaderFontSize[]).map(sizeKey => (
                  <button
                    type="button"
                    key={sizeKey}
                    onClick={() => onChangePrefs({ ...prefs, fontSize: sizeKey })}
                    aria-pressed={prefs.fontSize === sizeKey}
                    className={`min-h-[44px] rounded-xl font-extrabold text-xs transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      prefs.fontSize === sizeKey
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
              <span className={`block text-xs font-bold ${theme.muted}`}>
                {isMr ? 'वाचन थीम' : 'Reading Theme'}
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, theme: 'parchment' })}
                  aria-pressed={prefs.theme === 'parchment'}
                  className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition active:scale-95 whitespace-nowrap min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    prefs.theme === 'parchment'
                      ? 'bg-[#FBF5E6] text-[#6B2608] border-orange-600 ring-1 ring-orange-600'
                      : 'bg-[#FBF5E6] text-[#4A2511] border-amber-300/70 opacity-85'
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isMr ? 'ग्रंथ' : 'Parchment'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, theme: 'light' })}
                  aria-pressed={prefs.theme === 'light'}
                  className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition active:scale-95 whitespace-nowrap min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    prefs.theme === 'light'
                      ? 'bg-white text-slate-900 border-orange-600 ring-1 ring-orange-600'
                      : 'bg-white text-slate-700 border-slate-300 opacity-85'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isMr ? 'प्रकाश' : 'Light'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, theme: 'night' })}
                  aria-pressed={prefs.theme === 'night'}
                  className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition active:scale-95 whitespace-nowrap min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    prefs.theme === 'night'
                      ? 'bg-[#1A1512] text-amber-300 border-amber-400 ring-1 ring-amber-400'
                      : 'bg-[#1A1512] text-[#E6D8C3] border-stone-700 opacity-85'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isMr ? 'रात्र' : 'Night'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sacred Granth Reading Canvas — mirrors SaramrutView proportions & warmth */}
      <article
        className={`rounded-2xl sm:rounded-3xl border px-5 py-6 sm:px-9 sm:py-8 shadow-xs transition-colors ${theme.surface}`}
      >
        {/* Traditional Chapter Opening Header */}
        <header className={`text-center pb-6 mb-6 border-b ${theme.divider} space-y-2`}>
          <p className={`text-xs sm:text-sm font-bold tracking-wide ${theme.numeral}`}>
            {headerInvocation ? (
              <>
                {headerInvocation.x}
                {renderNoteMarker(headerInvocation.n)}
              </>
            ) : (
              '॥ श्री स्वामी समर्थ ॥'
            )}
          </p>

          <h1 className={`text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-balance ${theme.heading}`}>
            {headerTitleBlock ? (
              <>
                {headerTitleBlock.x}
                {renderNoteMarker(headerTitleBlock.n)}
              </>
            ) : (
              section.titleMr
            )}
          </h1>

          {/* Quiet unboxed metadata line */}
          <div className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium tabular-nums pt-0.5 ${theme.muted}`}>
            <span>{doc.titleMr}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isMr ? `पान ${section.printedRangeLabel}` : `p. ${section.printedRangeLabel}`}
            </span>
            {verseCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {isMr
                    ? `${toMarathiDigits(verseCount)} श्लोक/ओव्या`
                    : `${verseCount} verses`}
                </span>
              </>
            )}
            {isCompleted && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  {isMr ? 'पूर्ण' : 'Completed'}
                </span>
              </>
            )}
          </div>
        </header>

        {/* Sacred Content Body — generous devotional rhythm within 65ch measure */}
        <div className="max-w-[65ch] mx-auto">
          {isTableSection ? (
            renderTableSection()
          ) : (
            <div className="space-y-4 sm:space-y-5">
              {bodyBlocks.map((block, i) =>
                renderBlock(block, bodyStartIndex + i, section.blocks)
              )}
            </div>
          )}
        </div>

        {/* Footer — Completion, Previous/Next Navigation & Quiet Editorial Notes */}
        <footer className={`mt-8 pt-6 border-t ${theme.divider} space-y-5 max-w-[65ch] mx-auto`}>
          <button
            type="button"
            onClick={onToggleComplete}
            title={
              isCompleted
                ? isMr
                  ? 'बदलण्यासाठी टॅप करा'
                  : 'Tap to undo'
                : undefined
            }
            className={`w-full min-h-[48px] px-5 py-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 text-center leading-snug transition active:scale-[0.98] shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-500 ${
              isCompleted
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-orange-600 hover:bg-orange-700 text-white'
            }`}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span className="truncate">
                  {isMr
                    ? `${section.titleMr} पूर्ण झाले`
                    : `${section.titleEn} Completed`}
                </span>
              </>
            ) : (
              <>
                <Check className="w-5 h-5 shrink-0" />
                <span className="truncate">
                  {isMr ? 'हा विभाग पूर्ण झाला म्हणून नोंदवा' : 'Mark Section Complete'}
                </span>
              </>
            )}
          </button>

          {/* Prev / Next section navigation */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onPrev}
              disabled={!prevSection}
              className={`min-h-[46px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${theme.btnNeutral}`}
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {prevSection ? prevSection.titleMr : isMr ? 'मागील विभाग' : 'Previous'}
              </span>
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!nextSection}
              className={`min-h-[46px] px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${theme.btnNeutral}`}
            >
              <span className="truncate">
                {nextSection ? nextSection.titleMr : isMr ? 'पुढील विभाग' : 'Next'}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <p className={`text-center text-xs font-medium tabular-nums ${theme.muted}`}>
            {isMr
              ? `विभाग ${toMarathiDigits(sectionIndex + 1)} / ${toMarathiDigits(totalSections)}`
              : `Section ${sectionIndex + 1} of ${totalSections}`}
          </p>

          {/* Unobtrusive provenance & separately accessible collapsible editorial notes */}
          <div className="space-y-2.5 pt-2">
            <p className={`text-center text-[11px] leading-relaxed ${theme.muted}`}>
              {isMr
                ? 'मूळ प्रकाशित मराठी व संस्कृत मजकूर जसा आहे तसे जतन · AI-प्रूफरीड (मालक पडताळणी प्रलंबित)'
                : 'Original printed Marathi & Sanskrit preserved verbatim · AI-proofread (owner verification pending)'}
              {hasPendingInSection
                ? isMr
                  ? ' · U-01 मंत्र प्रलंबित'
                  : ' · U-01 mantra pending'
                : ''}
            </p>

            {sectionNotes.length > 0 && (
              <section
                id="granth-editorial-notes"
                className={`rounded-2xl border overflow-hidden ${theme.noteBox}`}
              >
                <button
                  type="button"
                  onClick={() => setShowNotes(v => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs font-bold">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>
                      {isMr
                        ? `संपादकीय टिपा (${toMarathiDigits(sectionNotes.length)})`
                        : `Editorial Notes (${sectionNotes.length})`}
                    </span>
                  </span>
                  {showNotes ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                {showNotes && (
                  <div className={`px-4 pb-3.5 pt-2 border-t space-y-2.5 text-xs leading-relaxed ${theme.divider}`}>
                    {sectionNotes.map(note => (
                      <div key={note.id} className="space-y-0.5">
                        <p className="font-bold">
                          {note.id} · {isMr ? `पान ${note.printedPage}` : `p. ${note.printedPage}`} ({note.ref})
                        </p>
                        <p className="opacity-90">{note.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </footer>
      </article>
    </div>
  );
};
