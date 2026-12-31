import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Phone,
} from 'lucide-react';
import {
  ArogyaLotusIcon,
  GosevaIcon,
  PrasadBowlIcon,
  TempleIcon,
} from '../icons/DevotionalIcons';
import { useLanguage } from '../../context/LanguageContext';
import { DARBAR_ACK_CONSTANTS } from '../../data/kendraData';
import {
  KENDRA_SOCIAL_SERVICES,
  OFFICIAL_DARBAR_INSTAGRAM_HANDLE,
  OFFICIAL_DARBAR_INSTAGRAM_URL,
  type KendraSocialServiceId,
} from '../../data/kendraSocialServicesData';

const SERVICE_VISUALS: Record<
  KendraSocialServiceId,
  { icon: React.ReactNode; badgeClass: string; heroClass: string }
> = {
  goseva: {
    icon: <GosevaIcon className="w-7 h-7 text-amber-800" aria-hidden="true" />,
    badgeClass: 'bg-amber-100/90 border-amber-200/80',
    heroClass: 'from-amber-50/90 via-white to-orange-50/70',
  },
  arogya_mandir: {
    icon: <ArogyaLotusIcon className="w-7 h-7 text-orange-700" aria-hidden="true" />,
    badgeClass: 'bg-orange-100/85 border-orange-200/80',
    heroClass: 'from-orange-50/85 via-white to-amber-50/70',
  },
  annachhatra_bhaktniwas: {
    icon: <TempleIcon className="w-7 h-7 text-amber-800" aria-hidden="true" />,
    badgeClass: 'bg-amber-100/85 border-amber-200/80',
    heroClass: 'from-amber-50/85 via-white to-orange-50/65',
  },
  rugn_annadan: {
    icon: <PrasadBowlIcon className="w-7 h-7 text-rose-700" aria-hidden="true" />,
    badgeClass: 'bg-rose-100/80 border-rose-200/80',
    heroClass: 'from-orange-50/85 via-white to-rose-50/60',
  },
};

export interface KendraSocialServiceViewProps {
  serviceId: KendraSocialServiceId;
}

export const KendraSocialServiceView: React.FC<KendraSocialServiceViewProps> = ({
  serviceId,
}) => {
  const { language } = useLanguage();
  const info = KENDRA_SOCIAL_SERVICES[serviceId];
  const visual = SERVICE_VISUALS[serviceId];

  const paragraphs = language === 'mr' ? info.descriptionMr : info.descriptionEn;
  const highlights = language === 'mr' ? info.highlightsMr : info.highlightsEn;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Hero Banner */}
      <section
        className={`rounded-2xl sm:rounded-3xl bg-gradient-to-br ${visual.heroClass} border border-orange-200/70 shadow-[0_4px_20px_-10px_rgba(154,52,18,0.16)] p-5 sm:p-6 space-y-3`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center shrink-0 ${visual.badgeClass}`}
          >
            {visual.icon}
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-bold text-orange-700 tracking-wide">
              {language === 'mr'
                ? '॥ श्री स्वामी समर्थ ॥ · सेवा दरबार उपक्रम'
                : 'Shree Swami Samarth · Seva Darbar Initiative'}
            </p>
            <h2 className="text-lg sm:text-2xl font-black text-orange-950 leading-snug [text-wrap:balance]">
              {language === 'mr' ? info.titleMr : info.titleEn}
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-snug">
              {language === 'mr' ? info.subtitleMr : info.subtitleEn}
            </p>
          </div>
        </div>
      </section>

      {/* Authentic Devotional Description */}
      <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/70 shadow-xs p-5 sm:p-6 space-y-3">
        <h3 className="text-sm sm:text-base font-black text-orange-950 pb-2 border-b border-orange-100">
          {language === 'mr' ? 'सेवेची माहिती' : 'About This Seva'}
        </h3>
        <div className="space-y-3">
          {paragraphs.map((text, idx) => (
            <p key={idx} className="text-sm sm:text-[15px] leading-relaxed text-slate-700">
              {text}
            </p>
          ))}
        </div>
      </section>

      {/* Confirmed Highlights (only shown where concrete confirmed details exist) */}
      {highlights && highlights.length > 0 && (
        <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/70 shadow-xs p-5 sm:p-6 space-y-3">
          <h3 className="text-sm sm:text-base font-black text-orange-950">
            {language === 'mr' ? info.highlightsTitleMr : info.highlightsTitleEn}
          </h3>
          <ul className="space-y-2.5">
            {highlights.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                <CheckCircle2
                  className="w-4 h-4 text-orange-600 shrink-0 mt-1"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* General Enquiries — Approved Darbar Contacts & Official Instagram */}
      <section className="rounded-2xl sm:rounded-3xl bg-amber-50/60 border border-orange-200/70 shadow-xs p-5 sm:p-6 space-y-3.5">
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-black text-orange-950">
            {language === 'mr' ? 'अधिक माहिती व संपर्क' : 'General Enquiries'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {language === 'mr' ? info.enquiryNoteMr : info.enquiryNoteEn}
          </p>
        </div>

        <div className="divide-y divide-orange-200/60 border-t border-b border-orange-200/60">
          {DARBAR_ACK_CONSTANTS.contacts.map(contact => (
            <a
              key={contact.phone}
              href={contact.telHref}
              className="min-h-[54px] flex items-center justify-between gap-2 py-2.5 hover:bg-orange-100/40 transition w-full min-w-0 px-1 rounded-lg"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  {language === 'mr' ? contact.nameMr : contact.nameEn}
                </p>
                <span className="text-xs sm:text-sm font-extrabold text-orange-800 tabular-nums block mt-0.5">
                  +91 {contact.phone}
                </span>
              </div>
              <span className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shrink-0 whitespace-nowrap transition">
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'mr' ? 'कॉल' : 'Call'}</span>
              </span>
            </a>
          ))}
        </div>

        <a
          href={OFFICIAL_DARBAR_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-orange-50 border border-orange-200/80 transition"
        >
          <span className="text-xs sm:text-sm font-bold text-orange-950 truncate">
            Instagram · {OFFICIAL_DARBAR_INSTAGRAM_HANDLE}
          </span>
          <ExternalLink className="w-4 h-4 text-orange-700 shrink-0" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
};
