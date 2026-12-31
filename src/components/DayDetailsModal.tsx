import React, { useState, useEffect } from 'react';
import type { DayData, FestivalEvent } from '../types/calendar';
import { useLanguage } from '../context/LanguageContext';
import { MUHURAT_2027_LABELS } from '../data/calendar2027Data';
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
import { SacredPothiIcon } from './icons/DevotionalIcons';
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

type EventVisualKind = 'swami' | 'darbar' | 'parayan' | 'ekadashi' | 'sankashti' | 'festival';

function classifyFestivalEvent(fest: FestivalEvent): EventVisualKind {
  const combined = `${fest.title} ${fest.titleEn} ${fest.description || ''}`.toLowerCase();
  if (combined.includes('पारायण') || combined.includes('parayan')) {
    return 'parayan';
  }
  if (fest.category === 'swami') {
    if (combined.includes('दरबार') || combined.includes('पालखी') || combined.includes('सप्ताह') || combined.includes('याग')) {
      return 'darbar';
    }
    return 'swami';
  }
  if (fest.category === 'ekadashi') return 'ekadashi';
  if (fest.category === 'sankashti') return 'sankashti';
  return 'festival';
}

function getEventBadgeMeta(kind: EventVisualKind, fest: FestivalEvent, language: 'mr' | 'en'): {
  label: string;
  accentClass: string;
  tagClass: string;
} {
  if (kind === 'parayan') {
    return {
      label: language === 'mr' ? 'पारायण' : 'Parayan',
      accentClass: 'border-l-amber-600 bg-amber-50/45',
      tagClass: 'text-amber-900 bg-amber-100',
    };
  }
  if (kind === 'darbar') {
    return {
      label: language === 'mr' ? 'दरबार कार्यक्रम' : 'Darbar Event',
      accentClass: 'border-l-rose-700 bg-rose-50/40',
      tagClass: 'text-rose-900 bg-rose-100',
    };
  }
  if (kind === 'swami') {
    return {
      label: language === 'mr' ? 'स्वामी विशेष' : 'Swami Special',
      accentClass: 'border-l-orange-600 bg-orange-50/55',
      tagClass: 'text-orange-900 bg-orange-100',
    };
  }
  if (kind === 'ekadashi') {
    const isBhagwat = fest.title.includes('भागवत एकादशी');
    return {
      label: isBhagwat
        ? (language === 'mr' ? 'भागवत एकादशी' : 'Bhagwat Ekadashi')
        : (language === 'mr' ? 'एकादशी' : 'Ekadashi'),
      accentClass: isBhagwat ? 'border-l-indigo-700 bg-indigo-50/35' : 'border-l-purple-600 bg-purple-50/40',
      tagClass: isBhagwat ? 'text-indigo-900 bg-indigo-100' : 'text-purple-900 bg-purple-100',
    };
  }
  if (kind === 'sankashti') {
    return {
      label: language === 'mr' ? 'संकष्टी' : 'Sankashti',
      accentClass: 'border-l-rose-600 bg-rose-50/35',
      tagClass: 'text-rose-900 bg-rose-100',
    };
  }
  return {
    label: fest.isMajor
      ? (language === 'mr' ? 'प्रमुख सण' : 'Major Festival')
      : (language === 'mr' ? 'सण / व्रत' : 'Festival / Vrat'),
    accentClass: 'border-l-amber-500 bg-white',
    tagClass: 'text-slate-700 bg-orange-50',
  };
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
        text: `${formatDate(day.date)} (${getDayName(day.dayOfWeek)})\n${summary ? `${summary}\n` : ''}${t('tithi')}: ${day.tithi}\n॥ श्री स्वामी समर्थ ॥`,
        url: window.location.href,
      }).catch(() => {});
    }
  };

  const pakshaLabel = language === 'en' ? (day.paksha === 'शुक्ल' ? 'Shukla' : 'Krishna') : day.paksha;
  const rahuKaal = calculateRahuKaal(day.dayOfWeek, day.sunrise, day.sunset, language);
  const moonriseTime = day.moonriseTime || day.festivals.find(f => f.moonriseTime)?.moonriseTime;
  const isPrinted2027 = day.panchangProvenance?.tithiNakshatra === 'printed';
  const hasMuhurats =
    isPrinted2027 &&
    (day.abhijitMuhuratMr ||
      day.brahmaMuhuratMr ||
      (day.timingsPrintedMr && day.timingsPrintedMr.length > 0) ||
      (day.muhuratCategories && day.muhuratCategories.length > 0));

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
        className="w-full max-w-md max-h-[88dvh] rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] shadow-2xl border border-orange-200/80 text-slate-800 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] focus:outline-none"
      >
        {/* Warm Devotional Header — zero truncation so full date, tithi & nakshatra remain readable */}
        <div
          className={`px-4 py-3.5 text-white shrink-0 ${
            dattaSchedule
              ? 'bg-gradient-to-r from-rose-800 via-rose-700 to-amber-700'
              : day.isSwamiSpecial
              ? 'bg-gradient-to-r from-orange-700 via-orange-600 to-amber-600'
              : day.isEkadashi
              ? 'bg-gradient-to-r from-purple-800 via-purple-700 to-indigo-700'
              : day.isSankashti
              ? 'bg-gradient-to-r from-rose-800 to-orange-700'
              : 'bg-gradient-to-r from-orange-700 to-amber-600'
          }`}
        >
          <div className="flex items-start justify-between flex-nowrap gap-2">
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2
                id="day-details-title"
                className="text-base sm:text-lg font-black text-white tracking-tight leading-snug"
              >
                {formatDate(day.date)} · {getDayName(day.dayOfWeek)}
              </h2>
              <p className="text-xs text-amber-100 font-semibold leading-snug">
                {day.tithi} ({pakshaLabel} {t('paksha')}) · {day.nakshatra}
                {day.isEstimated
                  ? ` · ${language === 'mr' ? 'अंदाजित पंचांग' : 'Estimated Panchang'}`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0 -mr-1">
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label={language === 'mr' ? 'माहिती शेअर करा' : 'Share date details'}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t('close')}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Cohesive Hairline-Divided Body (avoids cluttered nested boxes) */}
        <div className="overflow-y-auto flex-1 divide-y divide-orange-100/90">
          {/* 1. Datta Jayanti Saptah Featured Schedule */}
          {dattaSchedule && (
            <section className="px-4 py-3.5 bg-rose-50/60 space-y-2">
              <div className="flex items-center justify-between flex-nowrap gap-2">
                <span className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5 min-w-0">
                  <Flame className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {language === 'mr' ? 'दरबार विशेष · श्रीदत्त जयंती सप्ताह' : 'Darbar Event · Datta Jayanti Saptah'}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => setShowDattaPoster(true)}
                  className="min-h-[38px] pl-1 pr-2.5 py-0.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition active:scale-95 cursor-pointer"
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

              <div className="space-y-1 text-sm leading-snug">
                <p className="text-slate-950 font-black">
                  <span className="text-rose-800 font-bold mr-1.5">
                    {language === 'mr' ? 'विधी:' : 'Ritual:'}
                  </span>
                  {language === 'mr' ? dattaSchedule.mainRitualMr : dattaSchedule.mainRitualEn}
                </p>
                <p className="text-amber-950 font-extrabold text-xs sm:text-sm">
                  <span className="text-rose-800 font-bold mr-1.5">
                    {language === 'mr' ? 'वेळ:' : 'Time:'}
                  </span>
                  {language === 'mr' ? dattaSchedule.timingMr : dattaSchedule.timingEn}
                </p>
              </div>
            </section>
          )}

          {/* 2. Estimated Panchang Notice */}
          {day.isEstimated && (
            <div className="px-4 py-2.5 bg-amber-50/90 flex items-start gap-2 text-xs font-medium text-amber-950 leading-snug">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {language === 'mr'
                  ? 'अंदाजित खगोलीय पंचांग — स्थानिक पंचांगाशी खात्री करा.'
                  : 'Estimated astronomical Panchang — confirm dates locally.'}
              </span>
            </div>
          )}

          {/* 3. Full Wrapped Events & Festivals (ZERO truncation or ellipsis) */}
          {remainingFestivals.length > 0 && (
            <section className="px-4 py-3 space-y-2">
              <h3 className="text-[11px] font-bold tracking-wide text-slate-500">
                {language === 'mr' ? 'सण, उत्सव व विशेष कार्यक्रम' : 'Festivals & Special Events'}
              </h3>
              <ul className="space-y-2">
                {remainingFestivals.map(fest => {
                  const kind = classifyFestivalEvent(fest);
                  const badge = getEventBadgeMeta(kind, fest, language);
                  const title = language === 'en' ? fest.titleEn : fest.title;
                  return (
                    <li
                      key={fest.id}
                      className={`border-l-[3px] pl-3 pr-2 py-2 rounded-r-xl space-y-1 ${badge.accentClass}`}
                    >
                      <div className="flex items-center gap-1.5">
                        {kind === 'parayan' && (
                          <SacredPothiIcon className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                        )}
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold leading-none whitespace-nowrap ${badge.tagClass}`}>
                          {badge.label}
                        </span>
                      </div>
                      <h4 className="font-black text-sm text-slate-950 leading-snug">
                        {title}
                      </h4>
                      {fest.description && language === 'mr' && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {fest.description}
                        </p>
                      )}
                      {fest.sevaSuggestion && language === 'mr' && (
                        <p className="text-[11px] font-semibold text-orange-900 leading-snug pt-0.5">
                          {fest.sevaSuggestion}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* 4. Compact Panchang Timings Ledger (Single calm surface with clean alignment) */}
          <section className="px-4 py-3 space-y-2.5 bg-white">
            <div className="grid grid-cols-2 gap-3 pb-2.5 border-b border-orange-100/80">
              <div className="flex items-center gap-2 min-w-0">
                <Sunrise className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500 font-semibold leading-none">{t('sunrise')}</p>
                  <p className="font-bold text-sm text-slate-900 whitespace-nowrap tabular-nums mt-1">
                    {formatSunriseSunset(day.sunrise, false, language)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <Sunset className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500 font-semibold leading-none">{t('sunset')}</p>
                  <p className="font-bold text-sm text-slate-900 whitespace-nowrap tabular-nums mt-1">
                    {formatSunriseSunset(day.sunset, true, language)}
                  </p>
                </div>
              </div>
            </div>

            <dl className="divide-y divide-orange-100/70 text-xs">
              <div className="py-1.5 flex items-baseline justify-between gap-3">
                <dt className="text-red-700 font-bold flex items-center gap-1.5 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{t('rahuKaal')}</span>
                </dt>
                <dd className="font-black text-red-950 text-right tabular-nums leading-snug">
                  {rahuKaal.formattedRange}
                </dd>
              </div>

              {moonriseTime && (
                <div className="py-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-rose-700 font-bold flex items-center gap-1.5 shrink-0">
                    <Moon className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                    <span>{t('moonriseTime')}</span>
                  </dt>
                  <dd className="font-bold text-rose-950 text-right tabular-nums whitespace-nowrap">
                    {moonriseTime}
                  </dd>
                </div>
              )}

              {hasMuhurats && day.brahmaMuhuratMr && (
                <div className="py-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-indigo-800 font-bold shrink-0">
                    {language === 'mr' ? 'ब्रह्म मुहूर्त' : 'Brahma Muhurat'}
                  </dt>
                  <dd className="font-semibold text-indigo-950 text-right tabular-nums leading-snug">
                    {language === 'mr' ? day.brahmaMuhuratMr : (day.brahmaMuhuratEn ?? day.brahmaMuhuratMr)}
                  </dd>
                </div>
              )}

              {hasMuhurats && day.abhijitMuhuratMr && (
                <div className="py-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-emerald-800 font-bold shrink-0">
                    {language === 'mr' ? 'अभिजित मुहूर्त' : 'Abhijit Muhurat'}
                  </dt>
                  <dd className="font-semibold text-emerald-950 text-right tabular-nums leading-snug">
                    {language === 'mr' ? day.abhijitMuhuratMr : (day.abhijitMuhuratEn ?? day.abhijitMuhuratMr)}
                  </dd>
                </div>
              )}

              {isPrinted2027 && day.timingsPrintedMr && day.timingsPrintedMr.length > 0 && (
                <div className="py-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-amber-800 font-bold shrink-0">
                    {language === 'mr' ? 'विशेष वेळा' : 'Special Timings'}
                  </dt>
                  <dd className="font-semibold text-amber-950 text-right leading-snug">
                    {day.timingsPrintedMr.join(' · ')}
                  </dd>
                </div>
              )}

              {isPrinted2027 && day.muhuratCategories && day.muhuratCategories.length > 0 && (
                <div className="py-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-orange-800 font-bold shrink-0">
                    {language === 'mr' ? 'शुभ मुहूर्त' : 'Shubh Muhurats'}
                  </dt>
                  <dd className="font-bold text-orange-950 text-right leading-snug">
                    {day.muhuratCategories
                      .map(k => (language === 'mr' ? MUHURAT_2027_LABELS[k].mr : MUHURAT_2027_LABELS[k].en))
                      .join(' · ')}
                  </dd>
                </div>
              )}
            </dl>

            {isPrinted2027 && day.isEclipse && (
              <p className="text-[11px] font-medium text-slate-800 bg-slate-100 rounded-lg px-2.5 py-2 leading-snug">
                {language === 'mr'
                  ? 'खंडग्रास सूर्यग्रहण: मुद्रित दिनदर्शिकेत स्थानिक स्पर्श/मोक्ष व सूतक वेळा दिलेल्या नाहीत — स्थानिक पंचांगाशी खात्री करा.'
                  : 'Partial Solar Eclipse: exact local contact/Sutak timings are not printed in the calendar PDF — confirm locally.'}
              </p>
            )}

            {isPrinted2027 && day.isEkadashi && day.festivals.some(f => f.title.includes('भागवत एकादशी')) && (
              <p className="text-[11px] font-medium text-purple-950 bg-purple-50 rounded-lg px-2.5 py-2 leading-snug">
                {language === 'mr'
                  ? 'भागवत (वैष्णव) एकादशी: ही स्मार्त एकादशीशी जोडलेली दुसऱ्या दिवसाची एकादशी आहे. मूळ मुद्रित तिथी कायम ठेवली आहे.'
                  : 'Bhagwat (Vaishnava) Ekadashi: paired second-day observance following the Smarta Ekadashi. Printed Tithi is preserved verbatim.'}
              </p>
            )}

            {isPrinted2027 && (
              <p className="text-[10px] text-slate-500 leading-snug pt-0.5">
                {language === 'mr'
                  ? 'स्रोत: दरबार दिनदर्शिका २०२७ (मुद्रित तिथी, नक्षत्र व सण).'
                  : 'Source: Darbar Calendar 2027 (printed Tithi, Nakshatra & events).'}
              </p>
            )}
          </section>

          {/* 5. Swami Seva Guidance (regular days) */}
          {!dattaSchedule && (
            <section className="px-4 py-3 bg-amber-50/55 flex items-center justify-between gap-2.5">
              <p className="text-xs text-slate-800 font-medium leading-relaxed min-w-0 flex-1">
                <Sparkles className="w-3.5 h-3.5 text-orange-600 inline mr-1 -mt-0.5" aria-hidden="true" />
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
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{language === 'mr' ? 'सेवा' : 'Seva'}</span>
                </button>
              )}
            </section>
          )}

          {/* 6. Personal Note Row */}
          <section className="px-4 py-3 space-y-1.5 bg-[#FFFDF9]">
            {isSaved && (
              <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('saved')}</span>
              </p>
            )}
            <div className="flex gap-2">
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
                className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-orange-200 bg-white px-3 py-2 text-base scroll-my-16 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
              <button
                type="button"
                onClick={handleSaveNote}
                className="min-h-[44px] shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 active:scale-95 transition whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('save')}</span>
              </button>
            </div>
            {saveError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-start gap-2 text-xs font-semibold text-rose-900 leading-snug"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            )}
          </section>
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
