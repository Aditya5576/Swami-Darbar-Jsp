import React, { useState } from 'react';
import type { DayData } from '../types/calendar';
import { getMonthDays, getMonthGrid, getMonthMeta, getTodayDateInfo, SUPPORTED_YEARS, calculateRahuKaal, formatSunriseSunset } from '../utils/calendarLogic';
import { hasSavedDayNote } from '../utils/dayNotesStorage';
import { useLanguage } from '../context/LanguageContext';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Calendar as CalendarIcon,
  List,
  Sunrise,
  Sunset,
  Moon,
  Clock,
  Info,
} from 'lucide-react';
import { getDattaJayantiScheduleByDate } from '../data/dattaJayanti2026';

interface CalendarViewProps {
  currentYear: number;
  currentMonth: number; // 1-12
  onChangeYear: (y: number) => void;
  onChangeMonth: (m: number) => void;
  onSelectDay: (day: DayData) => void;
  selectedDateStr?: string;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  currentYear,
  currentMonth,
  onChangeYear,
  onChangeMonth,
  onSelectDay,
  selectedDateStr,
}) => {
  const { language, t, getDayName, getMonthName, formatDate } = useLanguage();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [listFilter, setListFilter] = useState<'all' | 'festivals' | 'vrats'>('all');
  const [monthDirection, setMonthDirection] = useState<'next' | 'prev' | 'fade'>('fade');

  const meta = getMonthMeta(currentMonth, currentYear);
  const grid = getMonthGrid(currentMonth, currentYear);
  const todayInfo = getTodayDateInfo();
  const isDecember2026 = currentYear === 2026 && currentMonth === 12;

  // Active highlighted day in preview card
  const daysInMonth = getMonthDays(currentMonth, currentYear);
  const activePreviewDay =
    daysInMonth.find(d => d.date === selectedDateStr) ||
    daysInMonth.find(d => d.date === todayInfo.dateStr) ||
    daysInMonth[0];

  const handlePrevMonth = () => {
    setMonthDirection('prev');
    if (currentMonth > 1) {
      onChangeMonth(currentMonth - 1);
    } else {
      if (currentYear > 2025) {
        onChangeYear(currentYear - 1);
        onChangeMonth(12);
      } else {
        onChangeMonth(12);
      }
    }
  };

  const handleNextMonth = () => {
    setMonthDirection('next');
    if (currentMonth < 12) {
      onChangeMonth(currentMonth + 1);
    } else {
      if (currentYear < 2030) {
        onChangeYear(currentYear + 1);
        onChangeMonth(1);
      } else {
        onChangeMonth(1);
      }
    }
  };

  const handleSelectMonth = (nextMonth: number) => {
    setMonthDirection(nextMonth >= currentMonth ? 'next' : 'prev');
    onChangeMonth(nextMonth);
  };

  const handleSelectYear = (nextYear: number) => {
    setMonthDirection(nextYear >= currentYear ? 'next' : 'prev');
    onChangeYear(nextYear);
  };

  const handleChangeViewMode = (mode: 'grid' | 'list') => {
    setMonthDirection('fade');
    setViewMode(mode);
  };

  const monthTransitionClass =
    monthDirection === 'next'
      ? 'month-slide-next'
      : monthDirection === 'prev'
      ? 'month-slide-prev'
      : 'nav-transition-fade';

  // Filtered days for the readable List / Agenda view
  const filteredListDays = daysInMonth.filter(d => {
    if (listFilter === 'all') return true;
    if (listFilter === 'festivals') return d.festivals.length > 0 || d.isSwamiSpecial;
    if (listFilter === 'vrats') return d.isEkadashi || d.isSankashti || d.isPournima || d.isAmavasya;
    return true;
  });

  return (
    <div className="space-y-3 sm:space-y-4 max-w-full">
      {/* 1. Month & Year Navigation Card */}
      <div className="rounded-2xl sm:rounded-3xl bg-white p-3 sm:p-4 shadow-[0_6px_22px_-12px_rgba(154,52,18,0.18)] border border-orange-200/85">
        {/* Month Selector with Large Clear Header */}
        <div className="flex items-center justify-between gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="मागील महिना (Previous Month)"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-orange-50/90 hover:bg-orange-100 active:scale-90 text-orange-900 border border-orange-200/90 transition-all duration-150 shadow-2xs shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="text-center min-w-0 flex-1 px-0.5">
            {/* Month & Year Title with Compact Selectors — stays cleanly on 1 single line from 320px up */}
            <div className="flex items-center justify-center flex-nowrap gap-1 sm:gap-2 min-w-0">
              <div className="relative inline-flex items-center min-w-0 max-w-full">
                <select
                  value={currentMonth}
                  onChange={e => handleSelectMonth(parseInt(e.target.value, 10))}
                  className="appearance-none cursor-pointer bg-transparent text-base sm:text-xl font-black text-orange-950 pl-1 pr-4 py-1 min-h-[40px] text-center focus:outline-none hover:text-orange-700 whitespace-nowrap truncate max-w-full"
                  aria-label="महिना निवडा"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map(mNum => (
                    <option key={mNum} value={mNum}>
                      {getMonthName(mNum)}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center text-orange-600">
                  <svg className="h-3 w-3 fill-current" viewBox="0 0 20 20">
                    <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                  </svg>
                </div>
              </div>

              {/* Year Dropdown Badge */}
              <div className="relative inline-flex items-center shrink-0">
                <select
                  value={currentYear}
                  onChange={e => handleSelectYear(parseInt(e.target.value, 10))}
                  className="appearance-none cursor-pointer bg-orange-100/90 hover:bg-orange-200/80 text-orange-950 font-black text-base sm:text-sm pl-2 pr-4.5 py-1 min-h-[38px] rounded-lg border border-orange-300/90 focus:outline-none whitespace-nowrap tabular-nums transition-colors"
                  aria-label="वर्ष निवडा"
                >
                  {SUPPORTED_YEARS.map(yr => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-1 flex items-center text-orange-800">
                  <svg className="h-2.5 w-2.5 fill-current" viewBox="0 0 20 20">
                    <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                  </svg>
                </div>
              </div>
            </div>

            <p className="text-[11px] sm:text-xs font-bold text-amber-900 mt-0.5 leading-snug truncate">
              {meta.samvatsar} • {meta.marathiSeason}
            </p>
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="पुढील महिना (Next Month)"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-orange-50/90 hover:bg-orange-100 active:scale-90 text-orange-900 border border-orange-200/90 transition-all duration-150 shadow-2xs shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* View Mode Toggle Switch (Grid vs. Easy List View) — single crisp non-wrapping row */}
        <div className="mt-3 pt-2.5 border-t border-orange-100 flex items-center justify-between flex-nowrap gap-2">
          <span className="text-[11px] font-bold text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
            {language === 'mr' ? 'दृश्य प्रकार:' : 'View Mode:'}
          </span>
          <div className="grid grid-cols-2 gap-1.5 flex-1 sm:flex-none min-w-0 p-0.5 rounded-xl bg-orange-50/80 border border-orange-200/60">
            <button
              type="button"
              onClick={() => handleChangeViewMode('grid')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.98] whitespace-nowrap min-w-0 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-xs'
                  : 'text-orange-950 hover:bg-orange-100/70'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'mr' ? 'कॅलेंडर ग्रिड' : 'Month Grid'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleChangeViewMode('list')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.98] whitespace-nowrap min-w-0 cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-xs'
                  : 'text-orange-950 hover:bg-orange-100/70'
              }`}
            >
              <List className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{language === 'mr' ? 'सविस्तर यादी' : 'Agenda List'}</span>
            </button>
          </div>
        </div>

        {/* Estimated Panchang Disclosure for Non-2026 Years (AUD-01) */}
        {meta.isEstimated && (
          <div className="mt-2.5 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-start gap-2 text-[11px] font-semibold text-amber-950 leading-snug">
            <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {language === 'mr'
                ? `${currentYear} पंचांग अंदाजित आहे (२०२६ प्रमाणित जयसिंगपूर पंचांग आहे). एकादशी, संकष्टी व प्रमुख व्रतांसाठी स्थानिक पंचांग तपासावे.`
                : `${currentYear} uses estimated Panchang dates (2026 is curated Jaysingpur Panchang). Confirm exact Ekadashi, Sankashti & major vrat dates locally.`}
            </span>
          </div>
        )}

        {/* Month Quote Banner */}
        <div className="mt-2.5 rounded-xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-2 text-center border border-amber-200/80">
          <p className="text-[11px] font-semibold text-orange-950 flex items-center justify-center gap-1.5 leading-snug">
            <Sparkles className="w-3 h-3 text-orange-600 shrink-0" />
            <span className="line-clamp-2">"{meta.headerQuote}"</span>
          </p>
        </div>
      </div>

      {/* VIEW MODE 1: CALENDAR GRID */}
      {viewMode === 'grid' && (
        <div key={`${currentYear}-${currentMonth}-grid`} className={`space-y-3 sm:space-y-4 ${monthTransitionClass}`}>
          <div className="rounded-2xl sm:rounded-3xl bg-white p-2 sm:p-3.5 shadow-[0_6px_22px_-12px_rgba(154,52,18,0.18)] border border-orange-200/85 overflow-hidden relative">
            {/* Subtle Sacred Watermark of Shree Swami Samarth Jaysingpur Murti */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.05] select-none z-0">
              <img
                src="/pwa-512x512.png"
                alt=""
                loading="lazy"
                decoding="async"
                className="w-64 h-64 sm:w-80 sm:h-80 object-contain filter grayscale contrast-125"
              />
            </div>

            {/* Days of Week Header with high contrast */}
            <div className="relative z-10 grid grid-cols-7 gap-0.5 xs:gap-1 sm:gap-2 pb-2 border-b border-orange-200 text-center font-extrabold text-[10.5px] xs:text-[11px] sm:text-xs">
              {[0, 1, 2, 3, 4, 5, 6].map(idx => (
                <div
                  key={idx}
                  className={`py-1 rounded-lg leading-tight min-w-0 ${
                    idx === 0
                      ? 'text-red-700 bg-red-50/80 font-black'
                      : idx === 4
                      ? 'text-orange-900 bg-amber-100/70 font-black'
                      : 'text-slate-700 bg-slate-50'
                  }`}
                >
                  <span className="block truncate whitespace-nowrap">{getDayName(idx, true)}</span>
                  {idx === 4 && (
                    <span className="hidden sm:block text-[8px] text-orange-700 font-bold whitespace-nowrap">
                      {language === 'mr' ? 'स्वामी वार' : 'Swami Day'}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* 7-column Calendar Cells — crisp from 320px to desktop */}
            <div className="relative z-10 grid grid-cols-7 gap-0.5 xs:gap-1 sm:gap-1.5 pt-2">
              {grid.map((day, idx) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[56px] xs:min-h-[62px] sm:min-h-[76px] rounded-xl bg-slate-50/50 border border-dashed border-slate-200"
                    />
                  );
                }

                const isToday = day.date === todayInfo.dateStr;
                const isSelected = selectedDateStr === day.date;
                const hasSavedNote = hasSavedDayNote(day.date);
                const dattaEntry = day.isDattaJayantiSaptah
                  ? getDattaJayantiScheduleByDate(day.date)
                  : null;
                const isMainDattaJayanti = Boolean(dattaEntry?.isMainJayanti);

                // Base cell styles with high contrast
                let cellBg = 'bg-white hover:bg-orange-50/80 border-slate-200';
                let dateColor = day.dayOfWeek === 0 ? 'text-red-600' : 'text-slate-800';

                if (isMainDattaJayanti) {
                  cellBg = 'bg-gradient-to-br from-rose-700 via-pink-700 to-amber-600 border-amber-300 ring-2 ring-rose-500/80 shadow-sm';
                  dateColor = 'text-white font-black';
                } else if (day.isDattaJayantiSaptah) {
                  cellBg = 'bg-gradient-to-br from-rose-100 via-amber-50 to-orange-100 border-rose-400 ring-1 ring-rose-300';
                  dateColor = 'text-rose-950 font-black';
                } else if (day.isSwamiSpecial) {
                  cellBg = 'bg-gradient-to-br from-amber-100 via-orange-100 to-amber-50 border-orange-400 ring-1 ring-orange-300';
                  dateColor = 'text-orange-950 font-black';
                } else if (day.isEkadashi) {
                  cellBg = 'bg-purple-50/90 border-purple-300';
                  dateColor = 'text-purple-950 font-bold';
                } else if (day.isSankashti) {
                  cellBg = 'bg-rose-50/90 border-rose-300';
                  dateColor = 'text-rose-950 font-bold';
                } else if (day.isPournima) {
                  cellBg = 'bg-amber-50/90 border-amber-300';
                  dateColor = 'text-amber-950 font-bold';
                } else if (day.isAmavasya) {
                  cellBg = 'bg-slate-100/90 border-slate-300';
                  dateColor = 'text-slate-900 font-bold';
                }

                // Today & Selected highlights
                if (isToday) {
                  cellBg = `${cellBg} ring-2 ring-emerald-500 border-emerald-400 ${isMainDattaJayanti ? '' : 'bg-emerald-50/50'}`;
                }
                if (isSelected) {
                  cellBg = isMainDattaJayanti
                    ? 'bg-gradient-to-br from-rose-800 via-pink-800 to-amber-700 border-amber-200 ring-2 ring-amber-400 shadow-sm'
                    : 'bg-orange-100 border-orange-600 ring-2 ring-orange-500 shadow-xs';
                }

                // Clean, unclipped Marathi Tithi (ALWAYS legible without truncation!)
                const tithiLabel = day.tithi;
                const hasFestival = day.festivals.length > 0;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onSelectDay(day)}
                    aria-label={`${day.dayOfMonth} ${getMonthName(meta.monthNumber)}, ${day.tithi}${dattaEntry ? `, ${dattaEntry.mainRitualMr}` : ''}`}
                    className={`relative flex flex-col justify-between p-1 sm:p-1.5 min-h-[56px] xs:min-h-[62px] sm:min-h-[76px] min-w-0 rounded-xl border text-left transition-all active:scale-95 overflow-hidden shadow-2xs ${cellBg}`}
                  >
                    {/* Top Row: Date Number & Auspicious Indicators */}
                    <div className="flex items-center justify-between gap-0.5 w-full leading-none min-w-0">
                      <span className={`text-[11px] xs:text-xs sm:text-base font-black tabular-nums ${isToday && !isMainDattaJayanti ? 'text-emerald-700' : dateColor}`}>
                        {day.dayOfMonth}
                      </span>

                      {/* Auspicious Icons */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        {day.isDattaJayantiSaptah ? (
                          <span
                            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-black ${
                              isMainDattaJayanti
                                ? 'bg-amber-300 text-rose-950'
                                : 'bg-rose-700 text-white'
                            }`}
                            title="श्रीदत्त जयंती सप्ताह"
                          >
                            ॐ
                          </span>
                        ) : day.isSwamiSpecial ? (
                          <span className="w-3.5 h-3.5 rounded-full bg-orange-600 text-white flex items-center justify-center text-[8px] font-black" title="स्वामी विशेष">
                            ॐ
                          </span>
                        ) : null}
                        {day.isEkadashi && day.isDattaJayantiSaptah && (
                          <span className="w-2 h-2 rounded-full bg-purple-600 shrink-0" title="एकादशी" />
                        )}
                        {day.isPournima && (
                          <span className="text-[10px] leading-none" title="पौर्णिमा">🌕</span>
                        )}
                        {day.isAmavasya && (
                          <span className="text-[10px] leading-none" title="अमावास्या">🌑</span>
                        )}
                        {hasFestival && !day.isSwamiSpecial && !day.isPournima && !day.isAmavasya && (
                          <span className="w-2.5 h-2.5 rounded-full bg-orange-600 ring-1 ring-amber-300" title="सण / उत्सव" />
                        )}
                        {hasSavedNote && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" title="नोंद" />
                        )}
                      </div>
                    </div>

                    {/* Middle/Bottom: Compact Tithi (graceful truncate on narrow phones; full details below) */}
                    <div className="w-full mt-auto pt-0.5 space-y-0.5 text-center min-w-0">
                      <p className={`text-[9px] sm:text-[10.5px] font-bold leading-tight truncate whitespace-nowrap ${
                        isMainDattaJayanti
                          ? 'text-amber-100 font-black'
                          : day.isDattaJayantiSaptah
                          ? 'text-rose-950 font-black'
                          : day.isSwamiSpecial
                          ? 'text-orange-950 font-black'
                          : day.isEkadashi
                          ? 'text-purple-900 font-extrabold'
                          : day.isSankashti
                          ? 'text-rose-900 font-extrabold'
                          : day.isPournima
                          ? 'text-amber-950 font-black'
                          : day.isAmavasya
                          ? 'text-slate-950 font-black'
                          : 'text-slate-700'
                      }`}>
                        {tithiLabel}
                      </p>

                      {dattaEntry ? (
                        <div className="w-full flex items-center justify-center min-w-0">
                          <span
                            className={`inline-block max-w-full truncate px-1 py-0.2 rounded text-[7px] sm:text-[8.5px] font-black tracking-tighter whitespace-nowrap leading-tight shadow-2xs ${
                              isMainDattaJayanti
                                ? 'bg-amber-300 text-rose-950'
                                : 'bg-rose-700 text-white'
                            }`}
                          >
                            {language === 'mr' ? dattaEntry.gridBadgeMr : dattaEntry.gridBadgeEn}
                          </span>
                        </div>
                      ) : hasFestival ? (
                        <div className="w-full flex items-center justify-center">
                          <span className="inline-block px-1 py-0.2 rounded bg-orange-600 text-white text-[7.5px] sm:text-[8.5px] font-black uppercase tracking-tighter whitespace-nowrap leading-tight shadow-2xs">
                            {language === 'mr' ? 'सण' : 'Utsav'}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Prominent Selected Day Panchang Card (Always Visible & Crystal Clear!) */}
          {activePreviewDay && (
            <div className="rounded-2xl sm:rounded-3xl bg-white p-3.5 sm:p-4 shadow-sm border border-orange-200 space-y-2.5">
              <div className="flex items-center justify-between flex-nowrap gap-2 border-b border-orange-100 pb-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <img
                      src="/pwa-192x192.png"
                      alt="श्री स्वामी समर्थ"
                      className="w-11 h-11 rounded-xl object-cover ring-2 ring-amber-300 shadow-2xs"
                    />
                    <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-orange-600 text-[9px] font-black text-white border border-white tabular-nums">
                      {activePreviewDay.dayOfMonth}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs xs:text-sm sm:text-base font-black text-slate-950 leading-tight truncate whitespace-nowrap">
                      {formatDate(activePreviewDay.date)} ({getDayName(activePreviewDay.dayOfWeek, true)})
                    </h3>
                    <p className="text-[11px] sm:text-xs font-bold text-orange-900 mt-0.5 leading-snug truncate">
                      {activePreviewDay.tithi} ({language === 'en' ? (activePreviewDay.paksha === 'शुक्ल' ? 'Shukla' : 'Krishna') : activePreviewDay.paksha} {t('paksha')}) · {meta.marathiName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectDay(activePreviewDay)}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition active:scale-95 shrink-0 whitespace-nowrap"
                >
                  <span>{t('viewDetails')}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              {/* Datta Jayanti Summary or Concise Festivals on this day */}
              {(() => {
                const previewDatta = getDattaJayantiScheduleByDate(activePreviewDay.date);
                if (previewDatta) {
                  return (
                    <div className="p-2.5 rounded-xl bg-rose-50/75 border border-rose-300 space-y-1 text-xs sm:text-sm leading-snug">
                      <p className="text-slate-950 font-black">
                        <span className="text-rose-800 font-bold mr-1">
                          {language === 'mr' ? 'विधी:' : 'Ritual:'}
                        </span>
                        {language === 'mr' ? previewDatta.mainRitualMr : previewDatta.mainRitualEn}
                      </p>
                      <p className="text-amber-950 font-extrabold">
                        <span className="text-rose-800 font-bold mr-1">
                          {language === 'mr' ? 'वेळ:' : 'Time:'}
                        </span>
                        {language === 'mr' ? previewDatta.timingMr : previewDatta.timingEn}
                      </p>
                    </div>
                  );
                }
                if (activePreviewDay.festivals.length === 0) return null;
                return (
                  <div className="p-2.5 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-300">
                    <div className="space-y-0.5">
                      {activePreviewDay.festivals.map(f => (
                        <p key={f.id} className="text-xs sm:text-sm font-black text-orange-950">
                          🪔 {language === 'en' ? f.titleEn : f.title}
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Day Metrics Strip with Rahu Kaal */}
              {(() => {
                const previewRahu = calculateRahuKaal(
                  activePreviewDay.dayOfWeek,
                  activePreviewDay.sunrise,
                  activePreviewDay.sunset,
                  language
                );
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                    <div className="p-2 rounded-xl bg-orange-50/70 border border-orange-100 flex items-center gap-1.5 min-w-0">
                      <Sunrise className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] text-slate-500 font-medium leading-none">{t('sunrise')}</p>
                        <p className="font-bold text-slate-900 mt-0.5 text-[11px] truncate whitespace-nowrap">
                          {formatSunriseSunset(activePreviewDay.sunrise, false, language)}
                        </p>
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-orange-50/70 border border-orange-100 flex items-center gap-1.5 min-w-0">
                      <Sunset className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] text-slate-500 font-medium leading-none">{t('sunset')}</p>
                        <p className="font-bold text-slate-900 mt-0.5 text-[11px] truncate whitespace-nowrap">
                          {formatSunriseSunset(activePreviewDay.sunset, true, language)}
                        </p>
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-red-50/70 border border-red-200 flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] text-red-700 font-bold leading-none">{t('rahuKaal')}</p>
                        <p className="font-black text-red-950 mt-0.5 text-[11px] truncate whitespace-nowrap">{previewRahu.start}</p>
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-orange-50/70 border border-orange-100 flex items-center gap-1.5 min-w-0">
                      <Moon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] text-slate-500 font-medium leading-none">{t('nakshatra')}</p>
                        <p className="font-bold text-slate-900 mt-0.5 text-[11px] truncate whitespace-nowrap">{activePreviewDay.nakshatra}</p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* 3. Clean Legend Bar */}
          <div className="rounded-2xl bg-white p-2.5 sm:p-3 shadow-xs border border-orange-100 space-y-2">
            {isDecember2026 && (
              <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-rose-100 via-amber-50 to-orange-100 px-2.5 py-1.5 rounded-xl border border-rose-300 text-[11px] font-extrabold text-rose-950">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-3.5 h-3.5 rounded-full bg-rose-700 text-white flex items-center justify-center text-[8px] font-black shrink-0">
                    ॐ
                  </span>
                  <span className="truncate">
                    {language === 'mr'
                      ? 'श्रीदत्त जयंती सप्ताह महामहोत्सव (१६ ते २४ डिसें. २०२६)'
                      : 'Shree Datta Jayanti Saptah Highlight (16 – 24 Dec 2026)'}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-rose-700 text-white text-[9px] font-black whitespace-nowrap shrink-0">
                  {language === 'mr' ? '९ दिवस' : '9 Days'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10.5px] sm:text-xs font-bold text-slate-700">
              <div className="flex items-center gap-1.5 bg-emerald-50 p-1.5 rounded-xl border border-emerald-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-1 ring-emerald-300 shrink-0" />
                <span className="truncate text-emerald-950">{t('legendToday')}</span>
              </div>

              <div className="flex items-center gap-1.5 bg-orange-50 p-1.5 rounded-xl border border-orange-200">
                <span className="w-3 h-3 rounded-full bg-orange-600 text-white flex items-center justify-center text-[7px] font-black shrink-0">
                  ॐ
                </span>
                <span className="truncate text-orange-950">{t('legendSwami')}</span>
              </div>

              <div className="flex items-center gap-1.5 bg-purple-50 p-1.5 rounded-xl border border-purple-200">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600 shrink-0" />
                <span className="truncate text-purple-950">{t('legendEkadashi')}</span>
              </div>

              <div className="flex items-center gap-1.5 bg-rose-50 p-1.5 rounded-xl border border-rose-200">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                <span className="truncate text-rose-950">{t('legendSankashti')}</span>
              </div>

              <div className="flex items-center gap-1.5 bg-amber-50 p-1.5 rounded-xl border border-amber-200">
                <span className="text-[11px] shrink-0 leading-none">🌕</span>
                <span className="truncate text-amber-950">{t('legendPournima')}</span>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-300">
                <span className="text-[11px] shrink-0 leading-none">🌑</span>
                <span className="truncate text-slate-900">{t('legendAmavasya')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: MONTHLY LIST / AGENDA VIEW (Super Easy to Read!) */}
      {viewMode === 'list' && (
        <div key={`${currentYear}-${currentMonth}-list`} className={`space-y-3 ${monthTransitionClass}`}>
          {/* Filter Pills for List View */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {[
              { id: 'all', label: language === 'mr' ? 'सर्व दिवस (३० दिवस)' : 'All Days' },
              { id: 'festivals', label: language === 'mr' ? '🪔 सण व उत्सव' : 'Festivals' },
              { id: 'vrats', label: language === 'mr' ? '🟣 एकादशी व व्रते' : 'Vrats & Fasting' },
            ].map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setListFilter(f.id as any)}
                className={`shrink-0 min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  listFilter === f.id
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-white text-orange-950 border border-orange-200 hover:bg-orange-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Scrollable Day-by-Day Cards */}
          <div className="space-y-2">
            {filteredListDays.map(d => {
              const isToday = d.date === todayInfo.dateStr;
              const dattaEntry = d.isDattaJayantiSaptah ? getDattaJayantiScheduleByDate(d.date) : null;
              return (
                <div
                  key={d.date}
                  onClick={() => onSelectDay(d)}
                  className={`cursor-pointer rounded-2xl bg-white p-3 sm:p-3.5 shadow-2xs border transition-all active:scale-98 ${
                    isToday
                      ? 'border-emerald-400 bg-emerald-50/30 ring-2 ring-emerald-500/50'
                      : d.isDattaJayantiSaptah
                      ? 'border-rose-400 bg-gradient-to-r from-rose-50/80 via-amber-50/40 to-white ring-1 ring-rose-200'
                      : d.isSwamiSpecial
                      ? 'border-orange-300 bg-orange-50/40'
                      : d.festivals.length > 0
                      ? 'border-amber-200 bg-amber-50/30'
                      : 'border-orange-100 hover:border-orange-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Date Block */}
                    <div
                      className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 border shadow-2xs ${
                        isToday
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : d.isDattaJayantiSaptah
                          ? 'bg-gradient-to-br from-rose-700 to-amber-600 text-white border-rose-800'
                          : d.dayOfWeek === 0
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : d.isSwamiSpecial
                          ? 'bg-orange-600 text-white border-orange-700'
                          : 'bg-orange-50 text-orange-950 border-orange-200'
                      }`}
                    >
                      <span className="text-base font-black leading-none">{d.dayOfMonth}</span>
                      <span className="text-[9px] font-bold leading-none mt-0.5">
                        {getDayName(d.dayOfWeek, true)}
                      </span>
                    </div>

                    {/* Day Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between flex-nowrap gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate whitespace-nowrap">
                          {d.tithi} ({d.paksha} पक्ष)
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {isToday && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[8px] font-black uppercase whitespace-nowrap">
                              {t('today')}
                            </span>
                          )}
                          {dattaEntry ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-700 text-white text-[8px] font-black whitespace-nowrap">
                              {language === 'mr' ? dattaEntry.gridBadgeMr : dattaEntry.gridBadgeEn}
                            </span>
                          ) : d.isSwamiSpecial ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-orange-600 text-white text-[8px] font-black whitespace-nowrap">
                              स्वामी विशेष
                            </span>
                          ) : null}
                          {d.isEkadashi && (
                            <span className="px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[8px] font-black whitespace-nowrap">
                              एकादशी
                            </span>
                          )}
                          {d.isSankashti && (
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[8px] font-black whitespace-nowrap">
                              संकष्टी
                            </span>
                          )}
                          {d.isPournima && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-amber-950 text-[8px] font-black whitespace-nowrap">
                              पौर्णिमा
                            </span>
                          )}
                          {d.isAmavasya && (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-900 text-white text-[8px] font-black whitespace-nowrap">
                              अमावास्या
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Festivals on this date */}
                      {d.festivals.length > 0 ? (
                        <div className="mt-1 space-y-0.5">
                          {d.festivals.map(fest => (
                            <p key={fest.id} className="text-xs sm:text-sm font-black text-orange-950">
                              🪔 {language === 'en' ? fest.titleEn : fest.title}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                          {d.swamiGuidance}
                        </p>
                      )}

                      <div className="mt-1.5 flex items-center flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 font-medium">
                        <span className="whitespace-nowrap">नक्षत्र: {d.nakshatra}</span>
                        <span className="whitespace-nowrap">सूर्योदय: {d.sunrise}</span>
                        <span className="whitespace-nowrap">सूर्यास्त: {d.sunset}</span>
                      </div>
                    </div>

                    <ArrowRight className="w-4 h-4 text-orange-600 shrink-0 mt-2" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};
