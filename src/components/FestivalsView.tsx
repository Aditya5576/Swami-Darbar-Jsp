import React, { useMemo, useState } from 'react';
import type { DayData } from '../types/calendar';
import { getMonthDays, SUPPORTED_YEARS } from '../utils/calendarLogic';
import { useLanguage } from '../context/LanguageContext';
import {
  Sparkles,
  ChevronRight,
  Info,
  Flame,
  Clock,
} from 'lucide-react';
import { SacredPothiIcon } from './icons/DevotionalIcons';
import {
  DATTA_JAYANTI_2026_DAYS,
  DATTA_JAYANTI_2026_INFO,
} from '../data/dattaJayanti2026';
import { toMarathiDigits } from '../data/saramrut';
import { DattaJayantiPosterModal } from './DattaJayantiPosterModal';

export function isEkadashiEventDay(d: DayData): boolean {
  return d.isEkadashi || d.festivals.some(f => f.category === 'ekadashi');
}

export function isBhagwatEkadashiDay(d: DayData): boolean {
  return isEkadashiEventDay(d) && d.festivals.some(f => f.title.includes('भागवत एकादशी'));
}

export function isParayanEventDay(d: DayData): boolean {
  return d.festivals.some(f => {
    const combined = `${f.title} ${f.titleEn} ${f.description || ''}`.toLowerCase();
    return combined.includes('पारायण') || combined.includes('parayan');
  });
}

export function getAnnualEkadashiBreakdown(year: number): {
  totalMarkedDays: number;
  distinctObservances: number;
  bhagwatPairedDays: number;
} {
  let totalMarkedDays = 0;
  let bhagwatPairedDays = 0;
  for (let m = 1; m <= 12; m++) {
    for (const d of getMonthDays(m, year)) {
      if (isEkadashiEventDay(d)) {
        totalMarkedDays++;
        if (isBhagwatEkadashiDay(d)) {
          bhagwatPairedDays++;
        }
      }
    }
  }
  return {
    totalMarkedDays,
    distinctObservances: totalMarkedDays - bhagwatPairedDays,
    bhagwatPairedDays,
  };
}

export function getAnnualEkadashiCount(year: number): number {
  return getAnnualEkadashiBreakdown(year).totalMarkedDays;
}

interface FestivalsViewProps {
  currentYear?: number;
  onChangeYear?: (y: number) => void;
  onSelectDay: (day: DayData) => void;
}

type FilterKey = 'all' | 'swami' | 'ekadashi' | 'sankashti' | 'pournima_amavasya' | 'gurupushya';

function getRowAccent(day: DayData): {
  cardClass: string;
  dateClass: string;
  primaryTag: string | null;
  primaryTagClass: string;
  isParayan: boolean;
} {
  const isParayan = isParayanEventDay(day);
  if (day.isDattaJayantiSaptah) {
    return {
      cardClass: 'bg-rose-50/45 border-rose-200 border-l-4 border-l-rose-700 hover:bg-rose-50/75',
      dateClass: 'bg-rose-700 text-white border-rose-800',
      primaryTag: 'darbar',
      primaryTagClass: 'text-rose-800 font-extrabold',
      isParayan,
    };
  }
  if (day.isSwamiSpecial || day.festivals.some(f => f.category === 'swami')) {
    return {
      cardClass: 'bg-amber-50/45 border-orange-200 border-l-4 border-l-orange-600 hover:bg-amber-50/80',
      dateClass: 'bg-orange-600 text-white border-orange-700',
      primaryTag: 'swami',
      primaryTagClass: 'text-orange-800 font-extrabold',
      isParayan,
    };
  }
  if (day.isEkadashi) {
    const isBhagwat = isBhagwatEkadashiDay(day);
    return {
      cardClass: isBhagwat
        ? 'bg-indigo-50/30 border-indigo-200/80 border-l-4 border-l-indigo-700 hover:bg-indigo-50/60'
        : 'bg-purple-50/30 border-purple-200/80 border-l-4 border-l-purple-600 hover:bg-purple-50/60',
      dateClass: isBhagwat ? 'bg-indigo-50 text-indigo-950 border-indigo-200' : 'bg-purple-50 text-purple-950 border-purple-200',
      primaryTag: isBhagwat ? 'bhagwat' : 'ekadashi',
      primaryTagClass: isBhagwat ? 'text-indigo-800 font-bold' : 'text-purple-800 font-bold',
      isParayan,
    };
  }
  if (day.isSankashti) {
    return {
      cardClass: 'bg-rose-50/25 border-rose-200/75 border-l-4 border-l-rose-600 hover:bg-rose-50/55',
      dateClass: 'bg-rose-50 text-rose-950 border-rose-200',
      primaryTag: 'sankashti',
      primaryTagClass: 'text-rose-800 font-bold',
      isParayan,
    };
  }
  if (isParayan) {
    return {
      cardClass: 'bg-amber-50/35 border-amber-200/80 border-l-4 border-l-amber-600 hover:bg-amber-50/65',
      dateClass: 'bg-amber-50 text-amber-950 border-amber-200',
      primaryTag: 'parayan',
      primaryTagClass: 'text-amber-800 font-bold',
      isParayan,
    };
  }
  return {
    cardClass: 'bg-white border-orange-100 hover:border-orange-300',
    dateClass: 'bg-orange-50/80 text-orange-950 border-orange-200/80',
    primaryTag: null,
    primaryTagClass: '',
    isParayan: false,
  };
}

export const FestivalsView: React.FC<FestivalsViewProps> = ({
  currentYear = 2026,
  onChangeYear,
  onSelectDay,
}) => {
  const { language, t, getDayName, getMonthName } = useLanguage();
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [showDattaPoster, setShowDattaPoster] = useState(false);

  const activeYear = onChangeYear ? currentYear : selectedYear;
  const handleSetYear = (y: number) => {
    setSelectedYear(y);
    if (onChangeYear) onChangeYear(y);
  };

  const dec2026ByDay = useMemo(() => {
    const map = new Map<number, DayData>();
    if (activeYear === 2026) {
      for (const d of getMonthDays(12, 2026)) {
        map.set(d.dayOfMonth, d);
      }
    }
    return map;
  }, [activeYear]);

  const allDaysWithEvents = useMemo<DayData[]>(() => {
    const out: DayData[] = [];
    for (let m = 1; m <= 12; m++) {
      const days = getMonthDays(m, activeYear);
      for (const d of days) {
        if (
          d.festivals.length > 0 ||
          d.isSwamiSpecial ||
          d.isEkadashi ||
          d.isSankashti ||
          d.isPournima ||
          d.isAmavasya ||
          d.isGuruPushya
        ) {
          out.push(d);
        }
      }
    }
    return out;
  }, [activeYear]);

  const filteredDays = useMemo(() => {
    return allDaysWithEvents.filter(d => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'swami') return d.isSwamiSpecial || d.festivals.some(f => f.category === 'swami');
      if (activeFilter === 'ekadashi') return isEkadashiEventDay(d);
      if (activeFilter === 'sankashti') return d.isSankashti || d.festivals.some(f => f.category === 'sankashti');
      if (activeFilter === 'pournima_amavasya') return d.isPournima || d.isAmavasya;
      if (activeFilter === 'gurupushya') return d.isGuruPushya || d.festivals.some(f => f.category === 'gurupushya');
      return true;
    });
  }, [allDaysWithEvents, activeFilter]);

  const ekadashiBreakdown = useMemo(() => {
    let totalMarkedDays = 0;
    let bhagwatPairedDays = 0;
    for (const d of allDaysWithEvents) {
      if (isEkadashiEventDay(d)) {
        totalMarkedDays++;
        if (isBhagwatEkadashiDay(d)) bhagwatPairedDays++;
      }
    }
    return {
      totalMarkedDays,
      distinctObservances: totalMarkedDays - bhagwatPairedDays,
      bhagwatPairedDays,
    };
  }, [allDaysWithEvents]);
  const ekadashiCount = ekadashiBreakdown.totalMarkedDays;

  const getTagLabel = (tag: string): string => {
    switch (tag) {
      case 'darbar': return language === 'mr' ? 'दरबार विशेष' : 'Darbar Special';
      case 'swami': return language === 'mr' ? 'स्वामी विशेष' : 'Swami Special';
      case 'bhagwat': return language === 'mr' ? 'भागवत एकादशी' : 'Bhagwat Ekadashi';
      case 'ekadashi': return language === 'mr' ? 'एकादशी' : 'Ekadashi';
      case 'sankashti': return language === 'mr' ? 'संकष्टी' : 'Sankashti';
      case 'parayan': return language === 'mr' ? 'पारायण' : 'Parayan';
      default: return '';
    }
  };

  return (
    <div className="space-y-3.5 max-w-full">
      {/* Compact Header, Year Selector & Accessible Filter Bar */}
      <div className="rounded-2xl sm:rounded-3xl bg-white p-3.5 sm:p-4 shadow-xs border border-orange-200/70 space-y-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl p-0.5 bg-gradient-to-tr from-amber-300 to-yellow-100 ring-1 ring-orange-300 shrink-0 overflow-hidden mt-0.5">
            <img
              src="/pwa-192x192.png"
              alt="श्री स्वामी समर्थ"
              className="w-full h-full object-cover rounded-lg"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base sm:text-lg font-black text-orange-950 flex items-start gap-1.5 leading-snug">
              <Sparkles className="w-4 h-4 text-orange-600 shrink-0 mt-1" aria-hidden="true" />
              <span>
                {language === 'en'
                  ? `Festivals & Panchang ${activeYear}`
                  : `सण, उत्सव, व्रत व पंचांग ${activeYear}`}
              </span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-snug">
              {t('festivalsSubtitle')}
            </p>
          </div>
        </div>

        {/* Year Switcher */}
        <div className="space-y-1.5 pt-2 border-t border-orange-100">
          <div className="flex items-center justify-between flex-nowrap gap-2">
            <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap min-w-0 truncate">
              {language === 'mr' ? 'वर्ष निवडा:' : 'Select Year:'}
            </span>
            <span className="text-xs font-black text-orange-900 tabular-nums whitespace-nowrap shrink-0">
              {language === 'mr'
                ? `${toMarathiDigits(filteredDays.length)} दिवस`
                : `${filteredDays.length} dates`}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 w-full" role="group" aria-label={language === 'mr' ? 'वर्ष निवडा' : 'Select year'}>
            {SUPPORTED_YEARS.map(yr => (
              <button
                type="button"
                key={yr}
                onClick={() => handleSetYear(yr)}
                aria-pressed={activeYear === yr}
                className={`min-h-[40px] py-1.5 rounded-xl text-xs font-black text-center transition-all active:scale-95 whitespace-nowrap tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  activeYear === yr
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-orange-50/70 hover:bg-orange-100/70 text-orange-950 border border-orange-200/60'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
          {activeYear !== 2026 && activeYear !== 2027 && (
            <div className="mt-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-start gap-2 text-[11px] font-semibold text-amber-950 leading-snug">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {language === 'mr'
                  ? `${activeYear} च्या सण व व्रतांच्या तारखा अंदाजित खगोलीय गणनेवर आधारित आहेत. अचूक तारखांसाठी स्थानिक पंचांग पहावे.`
                  : `${activeYear} festival and vrat dates are astronomical estimates. Please verify exact dates with a local Panchang.`}
              </span>
            </div>
          )}
        </div>

        {/* Accessible Scrollable Filter Tabs with subtle horizontal scroll cue */}
        <div className="relative">
          <div
            role="group"
            aria-label={language === 'mr' ? 'उत्सव प्रकारानुसार गाळा' : 'Filter festivals by category'}
            className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto scrollbar-none pb-0.5 pr-4 lg:pr-0"
          >
            {[
              { id: 'all', label: t('allFestivals') },
              { id: 'swami', label: t('swamiSpecialFilter') },
              {
                id: 'ekadashi',
                label: `${t('ekadashiFilter')} (${language === 'mr' ? toMarathiDigits(ekadashiCount) : ekadashiCount})`,
              },
              { id: 'sankashti', label: t('sankashtiFilter') },
              { id: 'pournima_amavasya', label: t('pournimaAmavasyaFilter') },
              { id: 'gurupushya', label: t('guruPushyaFilter') },
            ].map(btn => {
              const isActive = activeFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setActiveFilter(btn.id as FilterKey)}
                  aria-pressed={isActive}
                  className={`shrink-0 min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 whitespace-nowrap cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    isActive
                      ? 'bg-orange-700 text-white border-orange-700 shadow-xs'
                      : 'bg-orange-50/60 hover:bg-orange-100/80 text-orange-950 border-orange-200/80'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
          <div className="pointer-events-none lg:hidden absolute right-0 top-0 bottom-0.5 w-6 bg-gradient-to-l from-white to-transparent" aria-hidden="true" />
        </div>

        {activeFilter === 'ekadashi' && ekadashiBreakdown.bhagwatPairedDays > 0 && (
          <div className="rounded-xl bg-purple-50/80 border border-purple-200 px-3 py-2 text-[11px] font-semibold text-purple-950 leading-snug flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-purple-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {language === 'mr'
                ? `${toMarathiDigits(ekadashiBreakdown.distinctObservances)} मुख्य एकादशी + ${toMarathiDigits(ekadashiBreakdown.bhagwatPairedDays)} भागवत (वैष्णव) एकादशी दिवस = ${toMarathiDigits(ekadashiBreakdown.totalMarkedDays)} चिन्हांकित दिवस (मूळ मुद्रित तिथी कायम).`
                : `${ekadashiBreakdown.distinctObservances} distinct Ekadashi observances + ${ekadashiBreakdown.bhagwatPairedDays} paired Bhagwat (Vaishnava) Ekadashi days = ${ekadashiBreakdown.totalMarkedDays} marked days (printed Tithi preserved).`}
            </span>
          </div>
        )}
      </div>

      {/* Featured 9-Day Shree Datta Jayanti Saptah 2026 Timetable Card */}
      {activeYear === 2026 && (activeFilter === 'all' || activeFilter === 'swami') && (
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-rose-50 via-white to-amber-50/70 p-3.5 sm:p-4 shadow-xs border border-rose-300 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-rose-200/80">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-black text-rose-950 flex items-start gap-1.5 leading-snug">
                <Flame className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-snug">
                  {language === 'mr'
                    ? DATTA_JAYANTI_2026_INFO.utsavTitleMr
                    : DATTA_JAYANTI_2026_INFO.utsavTitleEn}
                </span>
              </h3>
              <p className="text-xs font-semibold text-rose-800 mt-0.5 tabular-nums">
                {language === 'mr' ? '१६ ते २४ डिसेंबर २०२६ · जयसिंगपूर दरबार' : '16 – 24 Dec 2026 · Jaysingpur Darbar'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowDattaPoster(true)}
              className="min-h-[42px] pl-1.5 pr-3 py-1 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-2xs transition active:scale-95 cursor-pointer"
            >
              <img
                src={DATTA_JAYANTI_2026_INFO.posterImageUrl}
                alt=""
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackTried) {
                    img.dataset.fallbackTried = '1';
                    img.src = '/datta-jayanti-poster-2026.jpg';
                  }
                }}
                className="w-6 h-7 rounded-md object-cover border border-white/40 shrink-0 bg-white"
              />
              <span>{language === 'mr' ? 'पत्रक पहा' : 'Poster'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-rose-100 rounded-2xl border border-rose-200/80 overflow-hidden">
            {DATTA_JAYANTI_2026_DAYS.map((entry) => {
              const targetDay = dec2026ByDay.get(entry.dayOfMonth);
              return (
                <button
                  key={entry.date}
                  type="button"
                  onClick={() => targetDay && onSelectDay(targetDay)}
                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors hover:bg-rose-50/70 active:bg-rose-100/50 cursor-pointer ${
                    entry.isMainJayanti ? 'bg-amber-50/90 lg:col-span-2' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-11 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 border ${
                        entry.isMainJayanti
                          ? 'bg-rose-700 text-white border-rose-800'
                          : 'bg-rose-50 text-rose-950 border-rose-200'
                      }`}
                    >
                      <span className="text-sm font-black leading-none tabular-nums">
                        {entry.dayOfMonth}
                      </span>
                      <span
                        className={`text-[9px] font-bold leading-none mt-0.5 whitespace-nowrap ${
                          entry.isMainJayanti ? 'text-amber-100' : 'text-rose-700'
                        }`}
                      >
                        {language === 'mr' ? entry.dayNameMr.slice(0, 3) : entry.dayNameEn.slice(0, 3)}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-black text-slate-950 leading-snug">
                        {language === 'mr' ? entry.mainRitualMr : entry.mainRitualEn}
                      </p>
                      <p className="text-[11px] font-semibold text-rose-800 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{language === 'mr' ? entry.timingMr : entry.timingEn}</span>
                      </p>
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <p className="text-[11px] font-medium text-slate-600 leading-snug">
            {language === 'mr'
              ? `${DATTA_JAYANTI_2026_INFO.prahareCompactMr} · ${DATTA_JAYANTI_2026_INFO.venueShortMr}`
              : `${DATTA_JAYANTI_2026_INFO.prahareCompactEn} · ${DATTA_JAYANTI_2026_INFO.venueShortEn}`}
          </p>
        </div>
      )}

      {/* Compact Chronological Events List with Clear Visual Hierarchy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        {filteredDays.length === 0 ? (
          <div className="lg:col-span-2 rounded-2xl bg-white p-6 text-center text-xs text-slate-500 border border-orange-100">
            {t('noFestivalsFound')}
          </div>
        ) : (
          filteredDays.map(day => {
            const accent = getRowAccent(day);
            const tagLabel = accent.primaryTag ? getTagLabel(accent.primaryTag) : '';
            const pakshaLabel =
              language === 'en' ? (day.paksha === 'शुक्ल' ? 'Shukla' : 'Krishna') : day.paksha;

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDay(day)}
                className={`w-full text-left cursor-pointer rounded-2xl px-3 py-2.5 sm:px-3.5 sm:py-3 border transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${accent.cardClass}`}
              >
                <div className="flex items-start gap-3">
                  {/* Date Column */}
                  <div className={`w-12 py-1.5 rounded-xl border flex flex-col items-center justify-center shrink-0 ${accent.dateClass}`}>
                    <span className="text-sm font-black leading-none tabular-nums whitespace-nowrap">
                      {day.dayOfMonth}
                    </span>
                    <span className="text-[9.5px] font-bold leading-none mt-1 whitespace-nowrap opacity-90">
                      {getMonthName(day.month).slice(0, 3)}
                    </span>
                    <span className="text-[9px] font-semibold leading-none mt-0.5 whitespace-nowrap opacity-75">
                      {getDayName(day.dayOfWeek, true)}
                    </span>
                  </div>

                  {/* Event Content — single calm category/meta line above full wrapped title */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] leading-snug">
                      {tagLabel && (
                        <>
                          <span className={`inline-flex items-center gap-1 whitespace-nowrap ${accent.primaryTagClass}`}>
                            {accent.isParayan && (
                              <SacredPothiIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                            )}
                            <span>{tagLabel}</span>
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                        </>
                      )}
                      {accent.isParayan && accent.primaryTag !== 'parayan' && (
                        <>
                          <span className="inline-flex items-center gap-0.5 text-amber-800 font-bold whitespace-nowrap">
                            <SacredPothiIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{language === 'mr' ? 'पारायण' : 'Parayan'}</span>
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="text-slate-600 font-medium">
                        {day.tithi} ({pakshaLabel})
                      </span>
                    </div>

                    {day.festivals.length > 0 ? (
                      <div className="space-y-0.5">
                        {day.festivals.map(f => (
                          <h3 key={f.id} className="text-sm font-black text-slate-950 leading-snug">
                            {language === 'en' ? f.titleEn : f.title}
                          </h3>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm font-bold text-slate-800 leading-snug">
                        {day.isPournima
                          ? (language === 'mr' ? 'पौर्णिमा' : 'Pournima')
                          : day.isAmavasya
                          ? (language === 'mr' ? 'अमावास्या' : 'Amavasya')
                          : (language === 'mr' ? 'नित्य स्वामी सेवा' : 'Daily Swami Seva')}
                      </p>
                    )}

                    <p className="text-[11px] text-slate-500 font-medium leading-snug">
                      {t('nakshatra')}: {day.nakshatra}
                    </p>
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 self-center" aria-hidden="true" />
                </div>
              </button>
            );
          })
        )}
      </div>

      <DattaJayantiPosterModal
        isOpen={showDattaPoster}
        onClose={() => setShowDattaPoster(false)}
      />
    </div>
  );
};
