import React from 'react';
import { CalendarDays, Flower2, HeartHandshake, X } from 'lucide-react';
import {
  ArogyaLotusIcon,
  GosevaIcon,
  PrasadBowlIcon,
  SacredPothiIcon,
} from './icons/DevotionalIcons';
import { useLanguage } from '../context/LanguageContext';
import { useDialogA11y } from '../hooks/useDialogA11y';
import {
  DARBAR_QR_PLAIN_ASSET_PATH,
  DONATION_SWAMI_PORTRAIT_URL,
} from '../data/kendraData';
import {
  ANNAPURNA_SEVA_ITEMS,
  ANNAPURNA_YOJANA_TITLE_EN,
  ANNAPURNA_YOJANA_TITLE_MR,
  SEVA_CONTRIBUTION_PER_ITEM_INR,
  SEVA_REQUESTED_DEADLINE_DAY,
  type AnnapurnaSevaItem,
  type MonthlySevaReminderInfo,
} from '../utils/monthlySevaReminder';

export interface MonthlySevaReminderModalProps {
  reminder: MonthlySevaReminderInfo | null;
  onDismiss: () => void;
  onContribute: () => void;
}

function getSevaIcon(id: AnnapurnaSevaItem['id']): React.ReactNode {
  switch (id) {
    case 'swami_garlands':
      return <Flower2 className="w-4 h-4 text-orange-700" aria-hidden="true" />;
    case 'deity_garlands':
      return <Flower2 className="w-4 h-4 text-rose-700" aria-hidden="true" />;
    case 'goseva_fodder':
      return <GosevaIcon className="w-4 h-4 text-amber-800" aria-hidden="true" />;
    case 'annadan_meals':
      return <PrasadBowlIcon className="w-4 h-4 text-rose-700" aria-hidden="true" />;
    case 'arogya_medicines':
      return <ArogyaLotusIcon className="w-4 h-4 text-emerald-700" aria-hidden="true" />;
    case 'abhyasika_study':
      return <SacredPothiIcon className="w-4 h-4 text-amber-800" aria-hidden="true" />;
  }
}

function getReminderCopy(reminder: MonthlySevaReminderInfo, language: 'mr' | 'en') {
  const period = language === 'mr' ? reminder.targetMonthYearMr : reminder.targetMonthYearEn;

  const eyebrow =
    reminder.kind === 'advance'
      ? language === 'mr'
        ? 'आगामी मासिक सेवा स्मरणपत्र'
        : 'Advance Monthly Seva Reminder'
      : reminder.kind === 'final'
        ? language === 'mr'
          ? 'अंतिम मासिक सेवा स्मरणपत्र'
          : 'Final Monthly Seva Reminder'
        : language === 'mr'
          ? 'मासिक सेवा स्मरणपत्र'
          : 'Monthly Seva Reminder';

  return language === 'mr'
    ? {
        eyebrow,
        yojanaTitle: ANNAPURNA_YOJANA_TITLE_MR,
        periodLine: `${period} · ६ मासिक सेवा एकत्रित`,
        totalCaption: 'एकत्रित मासिक सेवा योगदान',
        deadlineLine: `अधिकृत विनंती तारीख: दर महिन्याची ${SEVA_REQUESTED_DEADLINE_DAY} तारीख`,
        qrCaption: 'अधिकृत देणगी QR',
        breakdownHeading: 'सहा मासिक सेवा (प्रत्येकी ₹15)',
        voluntaryNote: `भक्तगण सर्व सहा सेवांसाठी एकत्रित ₹${reminder.amountInr} किंवा स्वेच्छेनुसार वैयक्तिक सेवांमध्येही (प्रत्येकी ₹${SEVA_CONTRIBUTION_PER_ITEM_INR}) सहभागी होऊ शकतात.`,
        disclaimer: 'आपण यापूर्वीच योगदान दिले असल्यास कृपया या सूचनेकडे दुर्लक्ष करावे.',
        cta: 'आत्ता योगदान द्या',
        closeLabel: 'बंद करा',
      }
    : {
        eyebrow,
        yojanaTitle: ANNAPURNA_YOJANA_TITLE_EN,
        periodLine: `${period} · 6 Monthly Sevas Combined`,
        totalCaption: 'Combined Monthly Contribution',
        deadlineLine: `Requested deadline: ${SEVA_REQUESTED_DEADLINE_DAY}th of every month`,
        qrCaption: 'Official Donation QR',
        breakdownHeading: 'Six Monthly Sevas (₹15 each)',
        voluntaryNote: `Devotees may contribute ₹${reminder.amountInr} combined for all six Sevas or participate voluntarily in individual Sevas (₹${SEVA_CONTRIBUTION_PER_ITEM_INR} each).`,
        disclaimer: 'If you have already contributed, please kindly ignore this reminder.',
        cta: 'Contribute Now',
        closeLabel: 'Close',
      };
}

export const MonthlySevaReminderModal: React.FC<MonthlySevaReminderModalProps> = ({
  reminder,
  onDismiss,
  onContribute,
}) => {
  const { language } = useLanguage();
  const dialogRef = useDialogA11y(Boolean(reminder), onDismiss);

  if (!reminder) return null;

  const copy = getReminderCopy(reminder, language);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthly-seva-reminder-title"
      onClick={onDismiss}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-4 animate-in fade-in duration-150"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[420px] max-h-[min(88dvh,calc(100dvh-1.5rem))] rounded-3xl bg-[#FFFDF9] shadow-2xl border border-amber-300/90 text-slate-800 flex flex-col overflow-hidden focus:outline-none"
      >
        {/* Compact Devotional Header */}
        <div className="relative bg-gradient-to-r from-[#6d1b1b] via-[#8b2615] to-[#b45309] px-3.5 py-2.5 sm:px-4 sm:py-3 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 pr-11">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full p-0.5 bg-gradient-to-b from-amber-200 via-yellow-300 to-amber-500 shadow-md shrink-0">
              <img
                src={DONATION_SWAMI_PORTRAIT_URL}
                alt={language === 'mr' ? 'श्री स्वामी समर्थ' : 'Shree Swami Samarth'}
                width={56}
                height={56}
                decoding="async"
                className="w-full h-full rounded-full object-cover object-top bg-amber-950"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[10.5px] font-bold tracking-wide text-amber-200 leading-tight">
                {language === 'mr' ? '॥ श्री स्वामी समर्थ ॥' : '|| Shree Swami Samarth ||'}
              </p>
              <h2
                id="monthly-seva-reminder-title"
                className="text-[15px] sm:text-[17px] font-black text-white leading-snug"
              >
                {copy.yojanaTitle}
              </h2>
              <p className="text-[10.5px] font-semibold text-amber-100/95 leading-tight">
                {copy.eyebrow}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={copy.closeLabel}
            className="absolute top-2.5 right-2.5 min-w-[40px] min-h-[40px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Scrollable Body (min-h-0 ensures footer never overlaps content) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-amber-200/70">
          {/* Combined ₹90 Summary + Scannable Official QR */}
          <div className="px-3.5 py-3 sm:px-4 bg-amber-50/70 flex flex-col min-[340px]:flex-row items-center min-[340px]:items-center justify-between gap-3">
            <div className="min-w-0 w-full min-[340px]:w-auto flex-1 space-y-1 text-center min-[340px]:text-left">
              <p className="text-[11px] font-bold text-amber-900/90 leading-tight">
                {copy.totalCaption}
              </p>
              <div className="flex items-baseline justify-center min-[340px]:justify-start gap-2 flex-wrap">
                <span className="text-3xl sm:text-[34px] font-black text-[#8b2615] leading-none tabular-nums tracking-tight">
                  ₹{reminder.amountInr}
                </span>
                <span className="text-xs font-extrabold text-orange-800 tabular-nums">
                  {language === 'mr' ? '(६ × ₹15)' : '(6 × ₹15)'}
                </span>
              </div>
              <p className="text-[11.5px] font-bold text-orange-950 leading-snug">
                {copy.periodLine}
              </p>
              <p className="text-[11px] font-semibold text-[#6d1b1b] flex items-center justify-center min-[340px]:justify-start gap-1 leading-snug">
                <CalendarDays className="w-3.5 h-3.5 shrink-0 text-orange-700" aria-hidden="true" />
                <span>{copy.deadlineLine}</span>
              </p>
            </div>

            <div className="shrink-0 text-center">
              <div className="w-24 h-24 sm:w-26 sm:h-26 rounded-xl bg-white p-1.5 border border-amber-300 shadow-xs mx-auto">
                <img
                  src={DARBAR_QR_PLAIN_ASSET_PATH}
                  alt={
                    language === 'mr'
                      ? 'श्री स्वामी समर्थ सेवा दरबार अधिकृत देणगी QR'
                      : 'Shree Swami Samarth Seva Darbar Official Donation QR'
                  }
                  width={96}
                  height={96}
                  decoding="async"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="block text-[10px] font-bold text-amber-950 mt-1 leading-none">
                {copy.qrCaption}
              </span>
            </div>
          </div>

          {/* Six Monthly Sevas Breakdown */}
          <div className="px-3.5 py-2.5 sm:px-4 space-y-1">
            <h3 className="text-[11.5px] font-extrabold text-[#6d1b1b] tracking-wide">
              {copy.breakdownHeading}
            </h3>
            <ul className="divide-y divide-amber-100/90">
              {ANNAPURNA_SEVA_ITEMS.map(item => (
                <li
                  key={item.id}
                  className="py-1.5 flex items-start justify-between gap-2.5 text-[12.5px] leading-snug"
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <span className="mt-0.5 shrink-0">{getSevaIcon(item.id)}</span>
                    <span className="font-semibold text-slate-800">
                      {language === 'mr' ? item.labelMr : item.labelEn}
                    </span>
                  </div>
                  <span className="font-black text-[#8b2615] tabular-nums shrink-0 whitespace-nowrap">
                    ₹{item.amountInr}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Voluntary Participation & Already-Contributed Disclaimer */}
          <div className="px-3.5 py-2.5 sm:px-4 space-y-1.5 bg-amber-50/45">
            <p className="text-[11.5px] sm:text-xs text-slate-700 font-medium leading-relaxed">
              {copy.voluntaryNote}
            </p>
            <p className="text-[11.5px] text-amber-950 font-semibold leading-snug pt-1 border-t border-amber-200/60">
              {copy.disclaimer}
            </p>
          </div>
        </div>

        {/* Solid Sticky Action Footer (strictly 2 buttons total with header X) */}
        <div className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-4 border-t border-amber-200/90 bg-[#FFFDF9] shrink-0">
          <button
            type="button"
            onClick={onContribute}
            className="w-full min-h-[48px] py-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#8b2615] via-orange-700 to-amber-600 hover:from-[#6d1b1b] hover:via-orange-800 hover:to-amber-700 active:scale-[0.98] text-white font-black text-sm shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.cta}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
