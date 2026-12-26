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
import {
  DATTA_JAYANTI_2026_DAYS,
  DATTA_JAYANTI_2026_INFO,
} from '../data/dattaJayanti2026';
import { toMarathiDigits } from '../data/saramrut';
import { DattaJayantiPosterModal } from './DattaJayantiPosterModal';

export function isEkadashiEventDay(d: DayData): boolean {
  return d.isEkadashi || d.festivals.some(f => f.category === 'ekadashi');
}

export function getAnnualEkadashiCount(year: number): number {
  let count = 0;
  for (let m = 1; m <= 12; m++) {
    for (const d of getMonthDays(m, year)) {
      if (isEkadashiEventDay(d)) {
        count++;
      }
    }
  }
  return count;
}

interface FestivalsViewProps {
  currentYear?: number;
  onChangeYear?: (y: number) => void;
  onSelectDay: (day: DayData) => void;
}

type FilterKey = 'all' | 'swami' | 'ekadashi' | 'sankashti' | 'pournima_amavasya' | 'gurupushya';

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

  const ekadashiCount = useMemo(
    () => allDaysWithEvents.filter(isEkadashiEventDay).length,
    [allDaysWithEvents]
  );

  return (
    <div className="space-y-3 sm:space-y-4 max-w-full">
      {/* Header Info & Filter Bar */}
      <div className="rounded-2xl sm:rounded-3xl bg-white p-3 sm:p-4 shadow-xs border border-orange-100 space-y-3">
        {/* Year Switcher (Grid of 6 equal pills - NEVER overflows or gets cut off!) */}
        <div className="space-y-1.5 pb-2.5 border-b border-orange-100">
          <div className="flex items-center justify-between flex-nowrap gap-2">
            <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
              {language === 'mr' ? 'वर्ष निवडा:' : 'Select Year:'}
            </span>
            <span className="text-xs font-black text-orange-900 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200/60 tabular-nums whitespace-nowrap shrink-0">
              {activeYear}
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 w-full">
            {SUPPORTED_YEARS.map(yr => (
              <button
                type="button"
                key={yr}
                onClick={() => handleSetYear(yr)}
                className={`min-h-[40px] py-1.5 rounded-xl text-xs font-black text-center transition-all active:scale-95 whitespace-nowrap tabular-nums ${
                  activeYear === yr
                    ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-xs'
                    : 'bg-orange-50/70 hover:bg-orange-100/70 text-orange-950 border border-orange-200/50'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
          {activeYear !== 2026 && (
            <div className="mt-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-start gap-2 text-[11px] font-semibold text-amber-950 leading-snug">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <span>
                {language === 'mr'
                  ? `${activeYear} च्या सण व व्रतांच्या तारखा अंदाजित खगोलीय गणनेवर आधारित आहेत. अचूक तारखांसाठी स्थानिक पंचांग पहावे.`
                  : `${activeYear} festival and vrat dates are astronomical estimates. Please verify exact dates with a local Panchang.`}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl p-0.5 bg-gradient-to-tr from-amber-300 to-yellow-100 ring-2 ring-orange-400 shrink-0 shadow-2xs overflow-hidden">
            <img
              src="/pwa-192x192.png"
              alt="श्री स्वामी समर्थ"
              className="w-full h-full object-cover rounded-lg"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-lg font-black text-orange-950 flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-4 h-4 text-orange-600 shrink-0" />
              <span className="truncate">
                {language === 'en'
                  ? `Festivals & Panchang ${activeYear}`
                  : `सण, उत्सव, व्रत व पंचांग ${activeYear}`}
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug line-clamp-2">
              {t('festivalsSubtitle')}
            </p>
          </div>
        </div>

        {/* Filter Pills - Smooth horizontal scroll on mobile, wrapped row on desktop */}
        <div className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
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
          ].map(btn => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setActiveFilter(btn.id as FilterKey)}
              className={`shrink-0 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 whitespace-nowrap ${
                activeFilter === btn.id
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-orange-50/80 hover:bg-orange-100 text-orange-950 border border-orange-200/60'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Featured 9-Day Shree Datta Jayanti Saptah 2026 Timetable Card */}
      {activeYear === 2026 && (activeFilter === 'all' || activeFilter === 'swami') && (
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-rose-50 via-white to-amber-50/70 p-3.5 sm:p-4 shadow-xs border border-rose-300 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-rose-200/80">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-black text-rose-950 flex items-center gap-1.5 leading-snug">
                <Flame className="w-4 h-4 text-rose-700 shrink-0" />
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
              className="min-h-[42px] pl-1.5 pr-3 py-1 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-2xs transition active:scale-95"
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

          {/* Crisp Interactive 9-Day Schedule Rows */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-rose-100 rounded-2xl border border-rose-200/80 overflow-hidden">
            {DATTA_JAYANTI_2026_DAYS.map((entry) => {
              const targetDay = dec2026ByDay.get(entry.dayOfMonth);
              return (
                <button
                  key={entry.date}
                  type="button"
                  onClick={() => targetDay && onSelectDay(targetDay)}
                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors hover:bg-rose-50/70 active:bg-rose-100/50 ${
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
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{language === 'mr' ? entry.timingMr : entry.timingEn}</span>
                      </p>
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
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

      {/* Events List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        {filteredDays.length === 0 ? (
          <div className="lg:col-span-2 rounded-2xl bg-white p-6 text-center text-xs text-slate-500 border border-orange-100">
            {t('noFestivalsFound')}
          </div>
        ) : (
          filteredDays.map(day => (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay(day)}
              className="w-full text-left cursor-pointer rounded-2xl bg-white p-3 sm:p-3.5 shadow-2xs border border-orange-100/90 hover:border-orange-300 transition-all active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                {/* Date Badge Column */}
                <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 flex flex-col items-center justify-center shrink-0">
                  <span className="text-sm font-black text-orange-950 leading-none tabular-nums whitespace-nowrap">
                    {day.dayOfMonth}
                  </span>
                  <span className="text-[9px] font-bold text-orange-700 leading-none mt-0.5 whitespace-nowrap">
                    {getDayName(day.dayOfWeek, true)}
                  </span>
                  <span className="text-[8px] font-semibold text-slate-500 leading-none mt-0.5 whitespace-nowrap">
                    {getMonthName(day.month).slice(0, 3)}
                  </span>
                </div>

                {/* Details Column */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between flex-wrap gap-x-2 gap-y-1 min-w-0">
                    <span className="text-[11px] text-slate-600 font-medium leading-snug min-w-0">
                      {day.tithi} ({language === 'en' ? (day.paksha === 'शुक्ल' ? 'Shukla' : 'Krishna') : day.paksha} {t('paksha')}) • {day.nakshatra}
                    </span>
                    <div className="flex items-center flex-wrap gap-1 shrink-0">
                      {day.isSwamiSpecial && (
                        <span className="px-1.5 py-0.5 rounded-full bg-orange-600 text-white text-[9px] font-black shrink-0 whitespace-nowrap">
                          {language === 'mr' ? 'स्वामी विशेष' : 'Swami Special'}
                        </span>
                      )}
                      {day.isEkadashi && (
                        <span className="px-1.5 py-0.5 rounded-full bg-purple-600 text-white text-[9px] font-black shrink-0 whitespace-nowrap">
                          {language === 'mr' ? 'एकादशी' : 'Ekadashi'}
                        </span>
                      )}
                      {day.isSankashti && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black shrink-0 whitespace-nowrap">
                          {language === 'mr' ? 'संकष्टी' : 'Sankashti'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Festival Titles */}
                  {day.festivals.length > 0 ? (
                    <div className="mt-1 space-y-0.5">
                      {day.festivals.map(f => (
                        <h3 key={f.id} className="text-xs sm:text-sm font-black text-slate-900 leading-snug">
                          {language === 'en' ? f.titleEn : f.title}
                        </h3>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-1">
                      <p className="text-xs font-semibold text-slate-700 leading-snug">
                        {day.isPournima
                          ? language === 'mr' ? 'पौर्णिमा' : 'Pournima'
                          : day.isAmavasya
                          ? language === 'mr' ? 'अमावास्या' : 'Amavasya'
                          : language === 'mr' ? 'नित्य स्वामी सेवा' : 'Daily Swami Seva'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Chevron */}
                <div className="text-slate-400 shrink-0 pt-2">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      <DattaJayantiPosterModal
        isOpen={showDattaPoster}
        onClose={() => setShowDattaPoster(false)}
      />
    </div>
  );
};
