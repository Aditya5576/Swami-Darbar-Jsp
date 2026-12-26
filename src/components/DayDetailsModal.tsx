import React, { useState, useEffect } from 'react';
import type { DayData } from '../types/calendar';
import { useLanguage } from '../context/LanguageContext';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useBackLayer } from '../utils/navigationStack';
import {
  X,
  Sunrise,
  Sunset,
  Moon,
  Sparkles,
  BookOpen,
  CheckCircle,
  Save,
  Share2,
  Clock,
  Info,
  AlertCircle,
  Flame,
} from 'lucide-react';
import { calculateRahuKaal, formatSunriseSunset } from '../utils/calendarLogic';
import { readDayNote, saveDayNote, getDayNoteErrorMessage } from '../utils/dayNotesStorage';
import { PERSONAL_DATA_RESTORED_EVENT } from '../utils/personalBackup';
import { DATTA_JAYANTI_2026_INFO, getDattaJayantiScheduleByDate } from '../data/dattaJayanti2026';
import { DattaJayantiPosterModal } from './DattaJayantiPosterModal';

interface DayDetailsModalProps {
  day: DayData | null;
  onClose: () => void;
  onSelectNityaSevaTab?: () => void;
}

export const DayDetailsModal: React.FC<DayDetailsModalProps> = ({
  day,
  onClose,
  onSelectNityaSevaTab,
}) => {
  const { language, t, formatDate, getDayName } = useLanguage();
  const [userNote, setUserNote] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDattaPoster, setShowDattaPoster] = useState(false);
  useBackLayer(Boolean(day), 'day-details', 'dialog', onClose);
  const dialogRef = useDialogA11y(Boolean(day) && !showDattaPoster, onClose, undefined, {
    skipBackLayer: true,
    backLayerId: 'day-details',
  });

  useEffect(() => {
    if (day) {
      const { note } = readDayNote(day.date);
      setUserNote(note);
      setIsSaved(false);
      setSaveError(null);
      setShowDattaPoster(false);
    }
  }, [day]);

  useEffect(() => {
    if (!day || typeof window === 'undefined') return;
    const reloadNote = () => {
      const { note } = readDayNote(day.date);
      setUserNote(note);
      setIsSaved(false);
      setSaveError(null);
    };
    window.addEventListener(PERSONAL_DATA_RESTORED_EVENT, reloadNote);
    return () => window.removeEventListener(PERSONAL_DATA_RESTORED_EVENT, reloadNote);
  }, [day]);

  if (!day) return null;

  const dattaSchedule = getDattaJayantiScheduleByDate(day.date);
  const remainingFestivals = dattaSchedule
    ? day.festivals.filter(
        f => !f.id.startsWith('datta-saptah-') && f.id !== 'datta-jayanti-26'
      )
    : day.festivals;

  const handleSaveNote = () => {
    const result = saveDayNote(day.date, userNote);
    if (result.ok) {
      setSaveError(null);
      setIsSaved(true);
      window.setTimeout(() => setIsSaved(false), 2000);
    } else {
      setIsSaved(false);
      setSaveError(getDayNoteErrorMessage(result.reason, language));
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      const summary = dattaSchedule
        ? `${language === 'en' ? dattaSchedule.mainRitualEn : dattaSchedule.mainRitualMr} (${language === 'en' ? dattaSchedule.timingEn : dattaSchedule.timingMr})`
        : day.festivals.map(f => (language === 'en' ? f.titleEn : f.title)).join(', ');
      navigator.share({
        title: `${t('appTitle')} - ${formatDate(day.date)}`,
        text: `📅 ${formatDate(day.date)} (${getDayName(day.dayOfWeek)})\n${summary ? `${summary}\n` : ''}${t('tithi')}: ${day.tithi}\n॥ श्री स्वामी समर्थ ॥`,
        url: window.location.href,
      }).catch(() => {});
    }
  };

  const pakshaLabel = language === 'en' ? (day.paksha === 'शुक्ल' ? 'Shukla' : 'Krishna') : day.paksha;
  const rahuKaal = calculateRahuKaal(day.dayOfWeek, day.sunrise, day.sunset, language);
  const moonriseTime = day.festivals.find(f => f.moonriseTime)?.moonriseTime;

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-details-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md max-h-[88dvh] rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-orange-200/80 text-slate-800 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] focus:outline-none"
      >
        {/* Compact Header */}
        <div
          className={`px-4 py-3 text-white shrink-0 ${
            dattaSchedule
              ? 'bg-gradient-to-r from-rose-700 via-pink-700 to-amber-600'
              : day.isSwamiSpecial
              ? 'bg-gradient-to-r from-red-600 via-orange-600 to-amber-600'
              : day.isEkadashi
              ? 'bg-gradient-to-r from-amber-600 to-orange-600'
              : day.isSankashti
              ? 'bg-gradient-to-r from-rose-700 to-orange-700'
              : 'bg-gradient-to-r from-orange-600 to-amber-600'
          }`}
        >
          <div className="flex items-center justify-between flex-nowrap gap-2">
            <div className="min-w-0 flex-1">
              <h2
                id="day-details-title"
                className="text-base sm:text-lg font-black text-white tracking-tight truncate whitespace-nowrap"
              >
                {formatDate(day.date)} · {getDayName(day.dayOfWeek)}
              </h2>
              <p className="text-[11px] text-amber-100 font-semibold truncate whitespace-nowrap">
                {day.tithi} ({pakshaLabel}) · {day.nakshatra}
                {day.isEstimated
                  ? ` · ${language === 'mr' ? 'अंदाजित पंचांग' : 'Estimated Panchang'}`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share date details"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t('close')}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Focused, Minimal-Scroll Body */}
        <div className="p-3.5 sm:p-4 space-y-3 overflow-y-auto flex-1">
          {/* HIGH-IMPACT SUMMARY FIRST: Datta Jayanti Ritual & Time */}
          {dattaSchedule && (
            <div className="rounded-2xl bg-rose-50/70 border border-rose-300 p-3.5 space-y-2">
              <div className="flex items-center justify-between flex-nowrap gap-2">
                <span className="text-[11px] font-extrabold text-rose-800 flex items-center gap-1 min-w-0 truncate whitespace-nowrap">
                  <Flame className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  <span className="truncate">
                    {language === 'mr' ? 'श्रीदत्त जयंती सप्ताह' : 'Datta Jayanti Saptah'}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => setShowDattaPoster(true)}
                  className="min-h-[36px] pl-1 pr-2.5 py-0.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition active:scale-95"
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
                    className="w-4 h-5 rounded-xs object-cover border border-white/40 shrink-0 bg-white"
                  />
                  <span>{language === 'mr' ? 'पत्रक' : 'Poster'}</span>
                </button>
              </div>

              <div className="space-y-1.5 text-sm leading-snug">
                <p className="text-slate-950 font-black">
                  <span className="text-rose-800 font-bold mr-1">
                    {language === 'mr' ? 'विधी:' : 'Ritual:'}
                  </span>
                  {language === 'mr' ? dattaSchedule.mainRitualMr : dattaSchedule.mainRitualEn}
                </p>
                <p className="text-amber-950 font-extrabold">
                  <span className="text-rose-800 font-bold mr-1">
                    {language === 'mr' ? 'वेळ:' : 'Time:'}
                  </span>
                  {language === 'mr' ? dattaSchedule.timingMr : dattaSchedule.timingEn}
                </p>
              </div>
            </div>
          )}

          {day.isEstimated && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-center gap-2 text-[11px] font-semibold text-amber-950 leading-snug">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                {language === 'mr'
                  ? 'अंदाजित खगोलीय पंचांग — स्थानिक पंचांगाशी खात्री करा.'
                  : 'Estimated astronomical Panchang — confirm dates locally.'}
              </span>
            </div>
          )}

          {/* Additional Festivals (deduplicated on Datta Saptah days) */}
          {remainingFestivals.length > 0 && (
            <div className="space-y-1.5">
              {remainingFestivals.map(fest => (
                <div
                  key={fest.id}
                  className={`px-3 py-2 rounded-xl border ${
                    fest.category === 'swami'
                      ? 'bg-amber-50/80 border-orange-300'
                      : fest.category === 'ekadashi'
                      ? 'bg-purple-50/60 border-purple-200'
                      : fest.category === 'sankashti'
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-orange-50/50 border-orange-200/70'
                  }`}
                >
                  <div className="flex items-center justify-between flex-nowrap gap-2">
                    <h4 className="font-black text-sm text-slate-900 min-w-0 truncate">
                      {language === 'en' ? fest.titleEn : fest.title}
                    </h4>
                    {fest.isMajor && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-orange-600 text-[10px] font-bold text-white whitespace-nowrap">
                        {t('specialBadge')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Compact Single-Row Panchang Timings */}
          <div className={`grid ${moonriseTime ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'} gap-1.5 text-xs`}>
            <div className="p-2 rounded-xl bg-orange-50/70 border border-orange-100 min-w-0">
              <p className="text-[10px] text-slate-500 font-medium flex items-center gap-1 leading-none">
                <Sunrise className="w-3 h-3 text-orange-600 shrink-0" />
                <span className="truncate">{t('sunrise')}</span>
              </p>
              <p className="font-bold text-slate-800 truncate whitespace-nowrap mt-1">
                {formatSunriseSunset(day.sunrise, false, language)}
              </p>
            </div>

            <div className="p-2 rounded-xl bg-orange-50/70 border border-orange-100 min-w-0">
              <p className="text-[10px] text-slate-500 font-medium flex items-center gap-1 leading-none">
                <Sunset className="w-3 h-3 text-amber-700 shrink-0" />
                <span className="truncate">{t('sunset')}</span>
              </p>
              <p className="font-bold text-slate-800 truncate whitespace-nowrap mt-1">
                {formatSunriseSunset(day.sunset, true, language)}
              </p>
            </div>

            <div className={`p-2 rounded-xl bg-red-50/70 border border-red-200 min-w-0 ${moonriseTime ? '' : 'col-span-2 sm:col-span-1'}`}>
              <p className="text-[10px] text-red-700 font-bold flex items-center gap-1 leading-none">
                <Clock className="w-3 h-3 text-red-600 shrink-0" />
                <span className="truncate">{t('rahuKaal')}</span>
              </p>
              <p className="font-black text-red-950 text-[11px] leading-snug mt-1">
                {rahuKaal.formattedRange}
              </p>
            </div>

            {moonriseTime && (
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 min-w-0">
                <p className="text-[10px] text-rose-700 font-bold flex items-center gap-1 leading-none">
                  <Moon className="w-3 h-3 text-rose-600 shrink-0" />
                  <span className="truncate">{t('moonriseTime')}</span>
                </p>
                <p className="font-bold text-rose-900 truncate whitespace-nowrap mt-1">
                  {moonriseTime}
                </p>
              </div>
            )}
          </div>

          {/* Concise Swami Seva Note (regular days only) */}
          {!dattaSchedule && (
            <div className="px-3 py-2.5 rounded-xl bg-amber-50/70 border border-orange-200/70 flex items-center justify-between gap-2">
              <p className="text-xs text-slate-800 font-medium leading-snug min-w-0 flex-1">
                <Sparkles className="w-3.5 h-3.5 text-orange-600 inline mr-1 -mt-0.5" />
                {day.swamiGuidance}
              </p>
              {onSelectNityaSevaTab && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectNityaSevaTab();
                  }}
                  aria-label={t('openNityaSeva')}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-orange-100 hover:bg-orange-200 text-orange-800 text-xs font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{language === 'mr' ? 'सेवा' : 'Seva'}</span>
                </button>
              )}
            </div>
          )}

          {/* Compact Personal Note Row */}
          <div className="space-y-1 pt-0.5">
            {isSaved && (
              <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle className="w-3 h-3 shrink-0" />
                <span>{t('saved')}</span>
              </p>
            )}
            <div className="flex gap-1.5">
              <input
                id="day-note"
                type="text"
                aria-label={t('personalNoteHeading')}
                value={userNote}
                onChange={e => {
                  setUserNote(e.target.value);
                  if (saveError) setSaveError(null);
                }}
                placeholder={t('personalNotePlaceholder')}
                className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-base scroll-my-16 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
              <button
                type="button"
                onClick={handleSaveNote}
                className="min-h-[44px] shrink-0 flex items-center gap-1 px-3.5 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 active:scale-95 transition whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{t('save')}</span>
              </button>
            </div>
            {saveError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-start gap-2 text-xs font-semibold text-rose-900 leading-snug"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

    <DattaJayantiPosterModal
      isOpen={showDattaPoster}
      onClose={() => setShowDattaPoster(false)}
    />
    </>
  );
};
