import React from 'react';
import { HeartHandshake, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { DONATION_SWAMI_PORTRAIT_URL } from '../data/kendraData';
import type { MonthlySevaReminderInfo } from '../utils/monthlySevaReminder';

export interface MonthlySevaReminderModalProps {
  reminder: MonthlySevaReminderInfo | null;
  onDismiss: () => void;
  onContribute: () => void;
}

function getReminderCopy(reminder: MonthlySevaReminderInfo, language: 'mr' | 'en') {
  const period = language === 'mr' ? reminder.targetMonthYearMr : reminder.targetMonthYearEn;

  if (reminder.kind === 'advance') {
    return language === 'mr'
      ? {
          eyebrow: 'आगामी मासिक सेवा स्मरणपत्र',
          title: `${period} साठी सेवा योगदान`,
          message: `आगामी ${period} महिन्याच्या मासिक सेवा योगदानाची (₹${reminder.amountInr}) ही पूर्वसूचना आहे. आपल्या स्वेच्छेनुसार व सोयीनुसार योगदान देऊन दरबार सेवेत सहभागी व्हावे.`,
          disclaimer: 'आपण यापूर्वीच योगदान दिले असल्यास कृपया या सूचनेकडे दुर्लक्ष करावे.',
          cta: 'आत्ता योगदान द्या',
          closeLabel: 'बंद करा',
          amountCaption: 'मासिक सेवा योगदान',
        }
      : {
          eyebrow: 'Advance Monthly Seva Reminder',
          title: `Seva Contribution for ${period}`,
          message: `This is an advance reminder for the upcoming ${period} monthly Seva contribution (₹${reminder.amountInr}). Please participate at your convenience.`,
          disclaimer: 'If you have already contributed, please kindly ignore this reminder.',
          cta: 'Contribute Now',
          closeLabel: 'Close',
          amountCaption: 'Monthly Seva Contribution',
        };
  }

  if (reminder.kind === 'final') {
    return language === 'mr'
      ? {
          eyebrow: 'अंतिम मासिक सेवा स्मरणपत्र',
          title: `${period} साठी सेवा योगदान`,
          message: `${period} महिन्याच्या मासिक सेवा योगदानासाठी (₹${reminder.amountInr}) आजचे हे अंतिम स्मरणपत्र आहे. आपल्या सोयीनुसार खालील बटनाद्वारे अधिकृत दरबार QR वर योगदान देऊ शकता.`,
          disclaimer: 'आपण यापूर्वीच योगदान दिले असल्यास कृपया या सूचनेकडे दुर्लक्ष करावे.',
          cta: 'आत्ता योगदान द्या',
          closeLabel: 'बंद करा',
          amountCaption: 'मासिक सेवा योगदान',
        }
      : {
          eyebrow: 'Final Monthly Seva Reminder',
          title: `Seva Contribution for ${period}`,
          message: `This is the final reminder for the ${period} monthly Seva contribution (₹${reminder.amountInr}). You may contribute at your convenience using the official Darbar QR.`,
          disclaimer: 'If you have already contributed, please kindly ignore this reminder.',
          cta: 'Contribute Now',
          closeLabel: 'Close',
          amountCaption: 'Monthly Seva Contribution',
        };
  }

  return language === 'mr'
    ? {
        eyebrow: 'मासिक सेवा स्मरणपत्र',
        title: `${period} साठी सेवा योगदान`,
        message: `${period} महिन्याचे मासिक सेवा योगदान (₹${reminder.amountInr}) देय आहे. दरबाराच्या सेवेत स्वेच्छेने सहभागी होण्यासाठी खालील बटनावर क्लिक करावे.`,
        disclaimer: 'आपण यापूर्वीच योगदान दिले असल्यास कृपया या सूचनेकडे दुर्लक्ष करावे.',
        cta: 'आत्ता योगदान द्या',
        closeLabel: 'बंद करा',
        amountCaption: 'मासिक सेवा योगदान',
      }
    : {
        eyebrow: 'Monthly Seva Reminder',
        title: `Seva Contribution for ${period}`,
        message: `The monthly Seva contribution (₹${reminder.amountInr}) for ${period} is now due. Tap below to open the official Darbar Donation QR.`,
        disclaimer: 'If you have already contributed, please kindly ignore this reminder.',
        cta: 'Contribute Now',
        closeLabel: 'Close',
        amountCaption: 'Monthly Seva Contribution',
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
  const periodLabel = language === 'mr' ? reminder.targetMonthYearMr : reminder.targetMonthYearEn;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthly-seva-reminder-title"
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-4 animate-in fade-in duration-150"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm max-h-[88dvh] rounded-3xl bg-gradient-to-b from-amber-50 via-white to-orange-50/70 shadow-2xl border-2 border-amber-300/90 text-slate-800 flex flex-col overflow-hidden focus:outline-none"
      >
        {/* Traditional Devotional Header */}
        <div className="relative bg-gradient-to-r from-[#6d1b1b] via-[#8b2615] to-[#b45309] px-4 pt-3.5 pb-4 text-white shrink-0">
          <button
            type="button"
            onClick={onDismiss}
            aria-label={copy.closeLabel}
            className="absolute top-3 right-3 min-w-[40px] min-h-[40px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>

          <p className="text-[11px] font-bold tracking-wide text-amber-200 text-center pr-8 pl-8 leading-tight">
            {language === 'mr' ? '॥ श्री स्वामी समर्थ ॥' : '|| Shree Swami Samarth ||'}
          </p>

          <div className="mt-2.5 flex justify-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1 bg-gradient-to-b from-amber-200 via-yellow-300 to-amber-500 shadow-lg">
              <img
                src={DONATION_SWAMI_PORTRAIT_URL}
                alt={language === 'mr' ? 'श्री स्वामी समर्थ' : 'Shree Swami Samarth'}
                width={96}
                height={96}
                decoding="async"
                className="w-full h-full rounded-full object-cover object-top bg-amber-950"
              />
            </div>
          </div>

          <p className="mt-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-amber-100/95">
            {copy.eyebrow}
          </p>
        </div>

        {/* Body */}
        <div className="px-4 sm:px-5 py-4 overflow-y-auto flex-1 text-center space-y-3">
          <h2
            id="monthly-seva-reminder-title"
            className="text-base sm:text-lg font-black text-[#6d1b1b] leading-snug"
          >
            {copy.title}
          </h2>

          {/* Prominent ₹90 Amount Display */}
          <div className="mx-auto max-w-[230px] rounded-2xl bg-gradient-to-b from-amber-50 to-orange-100/75 border border-amber-300/90 px-4 py-2.5 shadow-xs">
            <span className="block text-[11px] font-bold text-amber-900/85">
              {copy.amountCaption}
            </span>
            <span className="block text-3xl sm:text-4xl font-black text-[#8b2615] leading-none mt-1 tabular-nums tracking-tight">
              ₹{reminder.amountInr}
            </span>
            <span className="block text-[11px] font-bold text-orange-800 mt-1">
              {periodLabel}
            </span>
          </div>

          <p className="text-[13px] sm:text-sm text-slate-700 font-medium leading-relaxed">
            {copy.message}
          </p>

          <p className="text-[11.5px] sm:text-xs text-amber-900/85 bg-amber-100/60 border border-amber-200/80 rounded-xl px-3 py-2 font-semibold leading-snug">
            {copy.disclaimer}
          </p>
        </div>

        {/* Single Action Footer (paired with header X button for strictly two actions) */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-amber-200/80 bg-amber-50/75 shrink-0">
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
