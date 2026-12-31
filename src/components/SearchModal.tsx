import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import type { DayData } from '../types/calendar';
import type { GranthId } from '../data/granth/granthTypes';
import type { NityaSevaViewId, SevaLaunchDetail } from './NityaSevaView';
import type { KendraTabId } from './MuhuratAndSevaMargView';
import { searchYear } from '../utils/calendarLogic';
import { GRANTH_CATALOG, GRANTH_SECTIONS_META } from '../data/granth/granthCatalog';
import saramrutMeta from '../data/granth/saramrutMeta.json';
import { STOTRA_INDEX } from '../data/stotraIndex';
import { MANTRA_VIBHAG_ITEMS } from '../data/darbarMantraVibhagData';
import { DARBAR_AARTI_DOCUMENTS } from '../data/darbarAartiData';
import { prepareSearchQuery, scoreSearchMatch } from '../utils/bilingualSearch';
import { useLanguage } from '../context/LanguageContext';
import { useDialogA11y } from '../hooks/useDialogA11y';
import {
  Search,
  X,
  ArrowRight,
  Info,
  BookOpen,
  Calendar,
  Sparkles,
  ScrollText,
  Landmark,
  Flame,
} from 'lucide-react';

export interface SearchModalProps {
  isOpen: boolean;
  currentYear?: number;
  onClose: () => void;
  onSelectDay: (day: DayData) => void;
  onSelectGranth?: (granthId: GranthId, sectionId?: string | null, adhyayId?: number | null) => void;
  onSelectSevaTab?: (tab: NityaSevaViewId, detail?: SevaLaunchDetail) => void;
  onSelectKendraTab?: (tab: KendraTabId) => void;
}

type SearchCategory = 'all' | 'granth' | 'calendar' | 'seva' | 'kendra';

interface KendraSearchItem {
  id: KendraTabId;
  titleMr: string;
  titleEn: string;
  subtitleMr: string;
  subtitleEn: string;
  keywords: string[];
}

const KENDRA_SEARCH_ITEMS: readonly KendraSearchItem[] = [
  {
    id: 'donation',
    titleMr: 'देणगी / सेवा निधी (अधिकृत QR)',
    titleEn: 'Donation / Seva Nidhi (Official QR)',
    subtitleMr: 'अधिकृत दरबार QR व पावती पडताळणी',
    subtitleEn: 'Official Darbar QR & receipt verification',
    keywords: ['donation', 'daan', 'dan', 'dakshina', 'qr', 'upi', 'sevanidhi', 'receipt', 'देणगी', 'दान', 'निधी', 'पावती'],
  },
  {
    id: 'abhyasika',
    titleMr: 'अभ्यासिका',
    titleEn: 'Abhyasika (Study Room)',
    subtitleMr: 'श्री स्वामी समर्थ मोफत अभ्यासिका, जयसिंगपूर',
    subtitleEn: 'Free study room for students, Jaysingpur',
    keywords: ['abhyasika', 'study', 'library', 'students', 'अभ्यासिका', 'वाचनालय'],
  },
  {
    id: 'goseva',
    titleMr: 'गोसेवा',
    titleEn: 'Goseva',
    subtitleMr: 'गोशाळा व गोसेवा उपक्रम',
    subtitleEn: 'Cow shelter & Goseva initiatives',
    keywords: ['goseva', 'goshala', 'cow', 'गोसेवा', 'गोशाळा'],
  },
  {
    id: 'arogya_mandir',
    titleMr: 'आरोग्य मंदिर',
    titleEn: 'Arogya Mandir',
    subtitleMr: 'रुग्ण व आरोग्य सेवा उपक्रम',
    subtitleEn: 'Health & medical seva',
    keywords: ['arogya', 'health', 'medical', 'hospital', 'आरोग्य', 'दवाखाना'],
  },
  {
    id: 'annachhatra_bhaktniwas',
    titleMr: 'अन्नछत्र व भक्तनिवास',
    titleEn: 'Annachhatra & Bhaktniwas',
    subtitleMr: 'महाप्रसाद व भक्तांची निवास व्यवस्था',
    subtitleEn: 'Mahaprasad & devotee stay',
    keywords: ['annachhatra', 'annadan', 'bhaktniwas', 'prasad', 'stay', 'अन्नछत्र', 'अन्नदान', 'भक्तनिवास', 'प्रसाद'],
  },
  {
    id: 'rugn_annadan',
    titleMr: 'रुग्ण अन्नदान',
    titleEn: 'Rugn Annadan',
    subtitleMr: 'रुग्णांसाठी दैनंदिन अन्नदान सेवा',
    subtitleEn: 'Daily meal seva for patients',
    keywords: ['rugn', 'patient', 'annadan', 'food', 'रुग्ण', 'अन्नदान'],
  },
  {
    id: 'gurupith',
    titleMr: 'गुरुपीठ व जयसिंगपूर केंद्र माहिती',
    titleEn: 'Gurupith & Jaysingpur Kendra Info',
    subtitleMr: 'पत्ता, वेळ, नकाशा व संपर्क',
    subtitleEn: 'Address, timings, map & contact',
    keywords: ['gurupith', 'kendra', 'jaysingpur', 'address', 'timing', 'map', 'contact', 'गुरुपीठ', 'केंद्र', 'जयसिंगपूर', 'पत्ता', 'नकाशा', 'संपर्क'],
  },
  {
    id: 'gallery',
    titleMr: 'दरबार दर्शन गॅलरी',
    titleEn: 'Darbar Darshan Gallery',
    subtitleMr: 'श्री स्वामी समर्थ व दरबार छायाचित्रे',
    subtitleEn: 'Temple photos & darshan gallery',
    keywords: ['gallery', 'photos', 'darshan', 'murti', 'images', 'गॅलरी', 'फोटो', 'दर्शन', 'मूर्ती'],
  },
];

interface UnifiedResult {
  key: string;
  category: Exclude<SearchCategory, 'all'>;
  badgeMr: string;
  badgeEn: string;
  title: string;
  subtitle: string;
  score: number;
  onOpen: () => void;
  day?: DayData;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  currentYear = 2026,
  onClose,
  onSelectDay,
  onSelectGranth,
  onSelectSevaTab,
  onSelectKendraTab,
}) => {
  const { language, t, formatDate, getDayName } = useLanguage();
  const isMr = language === 'mr';
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useDialogA11y(isOpen, onClose, inputRef);

  const allResults = useMemo<UnifiedResult[]>(() => {
    const trimmed = deferredQuery.trim();
    if (!trimmed) return [];
    const prepared = prepareSearchQuery(trimmed);
    if (!prepared) return [];

    const out: UnifiedResult[] = [];

    // 1. Granth Sangrah (3 Granthas)
    for (const g of GRANTH_CATALOG) {
      const score = scoreSearchMatch(
        prepared,
        [g.titleMr, g.titleEn],
        [g.subtitleMr, g.subtitleEn, ...g.searchKeywords, 'granth', 'ग्रंथ']
      );
      if (score > 0) {
        out.push({
          key: `granth_${g.id}`,
          category: 'granth',
          badgeMr: 'ग्रंथसंग्रह',
          badgeEn: 'Granth',
          title: g.titleMr,
          subtitle: isMr ? g.subtitleMr : g.subtitleEn,
          score: score + 25,
          onOpen: () => {
            onSelectGranth?.(g.id);
            onClose();
          },
        });
      }
    }

    // 2. Durga & Malhari sections (56 total)
    for (const gid of ['durga', 'malhari'] as const) {
      const gTitleMr = gid === 'durga' ? 'दुर्गा सप्तशती' : 'मल्हारी सप्तशती';
      const gTitleEn = gid === 'durga' ? 'Durga Saptashati' : 'Malhari Saptashati';
      for (const s of GRANTH_SECTIONS_META[gid]) {
        const score = scoreSearchMatch(
          prepared,
          [s.titleMr, s.titleEn],
          [gTitleMr, gTitleEn, s.printedIndexNo ?? '', s.id.replace(/_/g, ' ')]
        );
        if (score > 0) {
          out.push({
            key: `sec_${gid}_${s.id}`,
            category: 'granth',
            badgeMr: gTitleMr,
            badgeEn: gTitleEn,
            title: s.titleMr,
            subtitle: `${s.titleEn} · ${isMr ? `पान ${s.printedRangeLabel}` : `p. ${s.printedRangeLabel}`}`,
            score,
            onOpen: () => {
              onSelectGranth?.(gid, s.id);
              onClose();
            },
          });
        }
      }
    }

    // 3. Saramrut 21 Adhyays
    for (const a of saramrutMeta) {
      const score = scoreSearchMatch(
        prepared,
        [a.id, a.titleMr, a.titleEn],
        [a.subtitleMr, a.subtitleEn, 'saramrut', 'सारामृत', 'अध्याय', 'adhyay']
      );
      if (score > 0) {
        out.push({
          key: `sar_${a.id}`,
          category: 'granth',
          badgeMr: 'सारामृत',
          badgeEn: 'Saramrut',
          title: isMr ? a.titleMr : a.titleEn,
          subtitle: isMr ? a.subtitleMr : a.subtitleEn,
          score,
          onOpen: () => {
            onSelectGranth?.('saramrut', null, a.id);
            onClose();
          },
        });
      }
    }

    // 4. Stotra Sangrah
    for (const st of STOTRA_INDEX) {
      const score = scoreSearchMatch(
        prepared,
        [st.titleMr, st.titleEn],
        [st.subtitleMr, st.subtitleEn, st.openingPreview, ...st.searchKeywords, 'stotra', 'स्तोत्र']
      );
      if (score > 0) {
        out.push({
          key: `stotra_${st.id}`,
          category: 'seva',
          badgeMr: 'स्तोत्रसंग्रह',
          badgeEn: 'Stotra',
          title: st.titleMr,
          subtitle: isMr ? st.subtitleMr : st.subtitleEn,
          score,
          onOpen: () => {
            onSelectSevaTab?.('stotra_sangrah', { stotraId: st.id });
            onClose();
          },
        });
      }
    }

    // 5. Mantra Vibhag
    for (const m of MANTRA_VIBHAG_ITEMS) {
      const score = scoreSearchMatch(
        prepared,
        [m.heading, m.order],
        [m.verses.slice(0, 2).join(' '), 'mantra', 'मंत्र']
      );
      if (score > 0) {
        out.push({
          key: `mantra_${m.id}`,
          category: 'seva',
          badgeMr: 'मंत्र विभाग',
          badgeEn: 'Mantra',
          title: m.heading,
          subtitle: m.verses[0]?.slice(0, 64) ?? '',
          score,
          onOpen: () => {
            onSelectSevaTab?.('mantra_vibhag', { mantraId: m.id });
            onClose();
          },
        });
      }
    }

    // 6. Aarti & Nitya Seva items (including individual named Aartis inside each sequence)
    for (const doc of DARBAR_AARTI_DOCUMENTS) {
      const sectionHeadings = doc.sections.map(s => s.heading).filter((h): h is string => Boolean(h));
      const score = scoreSearchMatch(
        prepared,
        [doc.titleMr, doc.titleEn],
        [doc.subtitleMr, doc.subtitleEn, ...sectionHeadings, 'aarti', 'arti', 'आरती', 'seva', 'सेवा']
      );
      if (score > 0) {
        out.push({
          key: `aarti_${doc.id}`,
          category: 'seva',
          badgeMr: 'आरती / नित्यसेवा',
          badgeEn: 'Aarti',
          title: doc.titleMr,
          subtitle: isMr ? doc.subtitleMr : doc.subtitleEn,
          score,
          onOpen: () => {
            onSelectSevaTab?.('aarti', { aartiDocId: doc.id });
            onClose();
          },
        });
      }
      doc.sections.forEach((sec, sIdx) => {
        if (!sec.heading) return;
        const secScore = scoreSearchMatch(prepared, [sec.heading], []);
        if (secScore >= 50) {
          out.push({
            key: `aarti_${doc.id}_sec_${sIdx}`,
            category: 'seva',
            badgeMr: 'आरती / नित्यसेवा',
            badgeEn: 'Aarti',
            title: sec.heading,
            subtitle: isMr ? doc.titleMr : doc.titleEn,
            score: secScore + 5,
            onOpen: () => {
              onSelectSevaTab?.('aarti', { aartiDocId: doc.id, aartiSectionIndex: sIdx });
              onClose();
            },
          });
        }
      });
    }

    // Quick Japa / Tarak Mantra shortcut match
    const japaScore = scoreSearchMatch(
      prepared,
      ['108 जपमाळ', 'Japa Mala'],
      ['japa', 'jap', 'mala', 'जप', 'माळ', '108', '१०८']
    );
    if (japaScore > 0) {
      out.push({
        key: 'seva_japa',
        category: 'seva',
        badgeMr: 'नित्यसेवा',
        badgeEn: 'Daily Seva',
        title: isMr ? '१०८ जपमाळ' : '108 Japa Mala',
        subtitle: isMr ? 'श्री स्वामी समर्थ नामस्मरण' : 'Shri Swami Samarth Japa counter',
        score: japaScore + 10,
        onOpen: () => {
          onSelectSevaTab?.('japa');
          onClose();
        },
      });
    }

    const tarakScore = scoreSearchMatch(
      prepared,
      ['तारक मंत्र', 'Tarak Mantra'],
      ['nishank', 'nirbhay', 'tarak', 'निशंक', 'निर्भय', 'तारक']
    );
    if (tarakScore > 0) {
      out.push({
        key: 'seva_tarak',
        category: 'seva',
        badgeMr: 'नित्यसेवा',
        badgeEn: 'Daily Seva',
        title: isMr ? 'तारक मंत्र' : 'Tarak Mantra',
        subtitle: isMr ? 'निःशंक होई रे मना...' : 'Nishank Hoi Re Mana...',
        score: tarakScore + 10,
        onOpen: () => {
          onSelectSevaTab?.('tarak_mantra');
          onClose();
        },
      });
    }

    // 7. Kendra items
    for (const k of KENDRA_SEARCH_ITEMS) {
      const score = scoreSearchMatch(
        prepared,
        [k.titleMr, k.titleEn],
        [k.subtitleMr, k.subtitleEn, ...k.keywords]
      );
      if (score > 0) {
        out.push({
          key: `kendra_${k.id}`,
          category: 'kendra',
          badgeMr: 'केंद्र',
          badgeEn: 'Kendra',
          title: isMr ? k.titleMr : k.titleEn,
          subtitle: isMr ? k.subtitleMr : k.subtitleEn,
          score,
          onOpen: () => {
            onSelectKendraTab?.(k.id);
            onClose();
          },
        });
      }
    }

    // 8. Calendar & Festivals
    const dayMatches = searchYear(trimmed, currentYear);
    for (const day of dayMatches.slice(0, 25)) {
      const festText = day.festivals.map(f => (isMr ? f.title : f.titleEn)).join(', ');
      out.push({
        key: `day_${day.date}`,
        category: 'calendar',
        badgeMr: day.isSwamiSpecial ? t('specialBadge') : 'दिनदर्शिका',
        badgeEn: day.isSwamiSpecial ? t('specialBadge') : 'Calendar',
        title: `${formatDate(day.date)} (${getDayName(day.dayOfWeek)})`,
        subtitle: `${t('tithi')}: ${day.tithi} • ${t('nakshatra')}: ${day.nakshatra}${festText ? ` • ${festText}` : ''}`,
        score: day.festivals.length > 0 ? 75 : 55,
        day,
        onOpen: () => {
          onSelectDay(day);
          onClose();
        },
      });
    }

    out.sort((a, b) => b.score - a.score);
    return out;
  }, [deferredQuery, currentYear, isMr, t, formatDate, getDayName, onSelectDay, onSelectGranth, onSelectSevaTab, onSelectKendraTab, onClose]);

  const visibleResults = useMemo(() => {
    const filtered = activeCategory === 'all'
      ? allResults
      : allResults.filter(r => r.category === activeCategory);
    return filtered.slice(0, 40);
  }, [allResults, activeCategory]);

  if (!isOpen) return null;

  const isEstimatedYear = currentYear !== 2026 && currentYear !== 2027;

  const counts = {
    all: allResults.length,
    granth: allResults.filter(r => r.category === 'granth').length,
    calendar: allResults.filter(r => r.category === 'calendar').length,
    seva: allResults.filter(r => r.category === 'seva').length,
    kendra: allResults.filter(r => r.category === 'kendra').length,
  };

  const popularKeywords = isMr
    ? [
        'दुर्गा सप्तशती',
        'मल्हारी सप्तशती',
        'सारामृत',
        'कवच',
        'तळी भरणे',
        'आरती',
        'प्रगट दिन',
        'एकादशी',
        'संकष्टी',
        'देणगी',
        'जपमाळ',
      ]
    : [
        'Durga Saptashati',
        'Malhari',
        'Saramrut',
        'Kavach',
        'Aarti',
        'Prakat Din',
        'Ekadashi',
        'Sankashti',
        'Khandoba',
        'Donation',
        'Japa',
      ];

  const getCategoryIcon = (cat: Exclude<SearchCategory, 'all'>) => {
    if (cat === 'granth') return <BookOpen className="w-3.5 h-3.5 text-orange-700 shrink-0" />;
    if (cat === 'calendar') return <Calendar className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    if (cat === 'seva') return <Flame className="w-3.5 h-3.5 text-rose-700 shrink-0" />;
    return <Landmark className="w-3.5 h-3.5 text-emerald-700 shrink-0" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-modal-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-orange-100 flex flex-col max-h-[84dvh] overflow-hidden focus:outline-none"
      >
        <h2 id="search-modal-title" className="sr-only">
          {isMr ? 'संपूर्ण अ‍ॅप शोध' : 'Universal Search'} ({currentYear})
        </h2>

        {/* Search Input Bar */}
        <div className="p-3 sm:p-4 border-b border-orange-100 flex items-center gap-2 shrink-0">
          <img
            src="/pwa-192x192.png"
            alt="श्री स्वामी समर्थ"
            className="w-7 h-7 rounded-lg object-cover ring-1 ring-orange-300 shrink-0 shadow-2xs"
          />
          <Search className="w-4 h-4 text-orange-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setActiveCategory('all');
            }}
            placeholder={
              isMr
                ? 'ग्रंथ, अध्याय, स्तोत्र, आरती, सण, तिथी किंवा केंद्र शोधा...'
                : 'Search Granth, chapter, Stotra, Aarti, festival, or Kendra...'
            }
            aria-label={isMr ? 'संपूर्ण अ‍ॅप शोध' : 'Universal Search'}
            className="flex-1 min-w-0 min-h-[44px] bg-transparent text-base font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={isMr ? 'शोध साफ करा' : 'Clear search'}
              className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition shrink-0 whitespace-nowrap cursor-pointer"
          >
            {t('cancel')}
          </button>
        </div>

        {/* Category Filter Tabs when searching */}
        {query.trim().length > 0 && allResults.length > 0 && (
          <div className="px-3 py-2 border-b border-orange-100/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-orange-50/30">
            {(
              [
                { id: 'all', label: isMr ? 'सर्व' : 'All', icon: Sparkles },
                { id: 'granth', label: isMr ? 'ग्रंथ' : 'Granth', icon: BookOpen },
                { id: 'calendar', label: isMr ? 'दिनदर्शिका' : 'Calendar', icon: Calendar },
                { id: 'seva', label: isMr ? 'नित्यसेवा' : 'Seva', icon: ScrollText },
                { id: 'kendra', label: isMr ? 'केंद्र' : 'Kendra', icon: Landmark },
              ] as const
            ).map(tab => {
              const Icon = tab.icon;
              const c = counts[tab.id];
              if (tab.id !== 'all' && c === 0) return null;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0 transition cursor-pointer border ${
                    activeCategory === tab.id
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-white text-slate-700 border-orange-200/80 hover:bg-orange-50'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{tab.label}</span>
                  <span className="opacity-80 tabular-nums">({c})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Estimated Panchang Notice for non-2026 years */}
        {isEstimatedYear && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200/80 flex items-start gap-2 text-[11px] font-semibold text-amber-950 shrink-0">
            <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {isMr
                ? `${currentYear} चे पंचांग व सणांच्या तारखा अंदाजित आहेत. अचूक व्रतांसाठी स्थानिक पंचांग पहावे.`
                : `${currentYear} dates and tithis are astronomical estimates. Confirm exact vrat dates with local Panchang.`}
            </span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          {!query && (
            <div className="p-4 bg-orange-50/40 space-y-2.5">
              <p className="text-xs font-bold text-slate-600">
                {isMr ? 'लोकप्रिय शोध (मराठी / English / Romanized)' : 'Popular Searches (Marathi / English / Romanized)'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {popularKeywords.map(keyword => (
                  <button
                    type="button"
                    key={keyword}
                    onClick={() => setQuery(keyword)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-orange-100 border border-orange-200/80 text-xs text-orange-950 font-semibold transition active:scale-95 whitespace-nowrap cursor-pointer"
                  >
                    {keyword}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">
                {isMr
                  ? 'उदाहरणार्थ: "Shree Saptashati", "Arti", "Pragat Din", "अध्याय 14", "Khandoba", "तळी भरणे"'
                  : 'Try: "Shree Saptashati", "Arti", "Pragat Din", "Adhyay 14", "Khandoba", "तळी भरणे"'}
              </p>
            </div>
          )}

          {/* Results List */}
          <div className="p-3 sm:p-4 divide-y divide-orange-100/70">
            {query.trim() && visibleResults.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                {t('noSearchResults')}
              </div>
            ) : (
              visibleResults.map(item => (
                <button
                  type="button"
                  key={item.key}
                  onClick={item.onOpen}
                  className="w-full text-left py-2.5 px-2 hover:bg-orange-50/80 rounded-2xl cursor-pointer flex items-center justify-between gap-3 transition"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                      {getCategoryIcon(item.category)}
                      <span className="font-extrabold text-sm text-orange-950 truncate">
                        {item.title}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-100/90 text-amber-950 border border-amber-200 text-[10px] font-bold whitespace-nowrap shrink-0">
                        {isMr ? item.badgeMr : item.badgeEn}
                      </span>
                      {item.day?.isEstimated && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold whitespace-nowrap shrink-0">
                          {isMr ? 'अंदाजित' : 'Estimated'}
                        </span>
                      )}
                    </div>
                    {item.subtitle && (
                      <p className="text-xs text-slate-600 truncate">{item.subtitle}</p>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-orange-500 shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
