import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Phone,
  MapPin,
  ExternalLink,
  ZoomIn,
  X,
  CheckCircle2,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  Armchair,
} from 'lucide-react';
import { ABHYASIKA_INFO } from '../../data/kendraData';
import { useLanguage } from '../../context/LanguageContext';
import { useDialogA11y } from '../../hooks/useDialogA11y';

const InstagramGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export const KrupasindhuAbhyasikaView: React.FC = () => {
  const { language, t } = useLanguage();
  const [posterFailed, setPosterFailed] = useState(!ABHYASIKA_INFO.posterAvailable);
  const [showFullPoster, setShowFullPoster] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useDialogA11y(showFullPoster, () => setShowFullPoster(false), closeBtnRef);

  const isMr = language === 'mr';

  const highlights = [
    {
      icon: <HeartHandshake className="w-5 h-5 text-orange-700" aria-hidden="true" />,
      tint: 'bg-orange-100/80',
      labelMr: 'प्रवेश शुल्क',
      labelEn: 'Admission',
      valueMr: '१००% मोफत',
      valueEn: '100% Free',
    },
    {
      icon: <Sparkles className="w-5 h-5 text-amber-800" aria-hidden="true" />,
      tint: 'bg-amber-100/80',
      labelMr: 'वातावरण',
      labelEn: 'Environment',
      valueMr: 'शांत व शिस्तबद्ध',
      valueEn: 'Quiet & disciplined',
    },
    {
      icon: <Armchair className="w-5 h-5 text-orange-800" aria-hidden="true" />,
      tint: 'bg-orange-50',
      labelMr: 'बैठक व्यवस्था',
      labelEn: 'Seating',
      valueMr: 'स्वतंत्र जागा',
      valueEn: 'Individual seats',
    },
    {
      icon: <GraduationCap className="w-5 h-5 text-rose-700" aria-hidden="true" />,
      tint: 'bg-rose-100/70',
      labelMr: 'पात्र विद्यार्थी',
      labelEn: 'Eligible',
      valueMr: '१०वी · १२वी · स्पर्धा · कॉलेज',
      valueEn: '10th · 12th · Exams · College',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Welcoming Hero Banner for Students & Parents */}
      <section className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-orange-50/80 border border-orange-200/60 shadow-[0_4px_20px_-8px_rgba(154,52,18,0.14)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <BookOpen className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[11px] font-bold text-orange-700 tracking-wide">
              {isMr ? ABHYASIKA_INFO.locationMr : ABHYASIKA_INFO.locationEn}
            </p>
            <h2 className="text-lg sm:text-2xl font-black text-orange-950 leading-snug [text-wrap:balance]">
              {isMr ? ABHYASIKA_INFO.nameMr : ABHYASIKA_INFO.nameEn}
            </h2>
            <p className="text-sm font-semibold text-amber-900/90 leading-relaxed">
              {isMr ? ABHYASIKA_INFO.taglineMr : ABHYASIKA_INFO.taglineEn}
            </p>
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-orange-200/60 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-orange-900">
          <span>{isMr ? '१००% मोफत प्रवेश' : '100% Free Admission'}</span>
          <span aria-hidden="true" className="text-orange-300">·</span>
          <span>{isMr ? 'विद्यार्थ्यांसाठी व पालकांसाठी विश्वासार्ह जागा' : 'Dedicated to focused student learning'}</span>
        </div>
      </section>

      {/* Balanced 2x2 Confirmed Highlights Grid (strictly verified facts from ABHYASIKA_INFO) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {highlights.map(item => (
          <div
            key={item.labelEn}
            className="rounded-2xl bg-white border border-orange-200/60 shadow-[0_2px_10px_-6px_rgba(154,52,18,0.1)] p-3.5 sm:p-4 flex flex-col gap-2.5"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tint}`}>
              {item.icon}
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-[11px] font-medium text-slate-500">
                {isMr ? item.labelMr : item.labelEn}
              </p>
              <p className="text-xs sm:text-sm font-black text-orange-950 leading-snug [text-wrap:balance]">
                {isMr ? item.valueMr : item.valueEn}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Content: Poster + Details when original poster is available; balanced 2-column cards otherwise */}
      <div
        className={
          posterFailed
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch'
            : 'grid grid-cols-1 lg:grid-cols-[minmax(0,340px)_1fr] gap-4 items-start'
        }
      >
        {!posterFailed && (
          <section className="rounded-3xl bg-white border border-orange-200/60 shadow-[0_2px_14px_-6px_rgba(154,52,18,0.1)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-orange-100">
              <h3 className="text-sm font-black text-orange-950">
                {isMr ? 'अभ्यासिका पोस्टर' : 'Abhyasika Poster'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFullPoster(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold text-orange-900 bg-orange-50 hover:bg-orange-100 flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isMr ? 'पूर्ण पहा' : 'View Full'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowFullPoster(true)}
              className="group relative w-full rounded-2xl overflow-hidden bg-orange-50/40 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              aria-label={isMr ? 'कृपासिंधू अभ्यासिका पोस्टर पूर्ण स्क्रीनवर पहा' : 'Open Krupasindhu Abhyasika poster in full screen'}
            >
              <img
                src={ABHYASIKA_INFO.posterUrl}
                alt={isMr ? ABHYASIKA_INFO.nameMr : ABHYASIKA_INFO.nameEn}
                referrerPolicy="no-referrer"
                onError={() => setPosterFailed(true)}
                className="w-full h-auto max-h-[460px] object-contain mx-auto group-hover:scale-[1.01] transition-transform duration-200"
              />
            </button>
          </section>
        )}

        <div className={posterFailed ? 'contents' : 'space-y-4'}>
          {/* Confirmed Facilities & Location */}
          <section className="rounded-3xl bg-white border border-orange-200/60 shadow-[0_2px_14px_-6px_rgba(154,52,18,0.1)] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="space-y-0.5 pb-2.5 border-b border-orange-100">
                <h3 className="text-sm sm:text-base font-black text-orange-950">
                  {isMr ? 'अभ्यासिकेतील निश्चित सुविधा' : 'Confirmed Facilities'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? 'अभ्यासपूर्ण व शांत प्रगतीसाठी आवश्यक मूलभूत सुविधा.'
                    : 'Dedicated essentials supporting peaceful daily study.'}
                </p>
              </div>
              <ul className="divide-y divide-orange-100/80">
                {ABHYASIKA_INFO.facilities.map((facility, idx) => (
                  <li
                    key={idx}
                    className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-start gap-3 text-sm text-slate-800 font-medium leading-relaxed"
                  >
                    <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-1" aria-hidden="true" />
                    <span>{isMr ? facility.mr : facility.en}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-3 border-t border-orange-100 flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
              <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-semibold text-orange-950">
                {isMr ? ABHYASIKA_INFO.locationMr : ABHYASIKA_INFO.locationEn}
              </span>
            </div>
          </section>

          {/* Direct Inquiries for Students & Parents + Instagram Banner */}
          <section className="rounded-3xl bg-white border border-orange-200/60 shadow-[0_2px_14px_-6px_rgba(154,52,18,0.1)] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="space-y-0.5 pb-2.5 border-b border-orange-100">
                <h3 className="text-sm sm:text-base font-black text-orange-950">
                  {isMr ? 'प्रवेश व चौकशीसाठी संपर्क' : 'Admission & Inquiries'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? 'विद्यार्थी व पालक खालील क्रमांकांवर थेट संपर्क साधू शकतात.'
                    : 'Students and parents may call directly for admission details.'}
                </p>
              </div>
              <div className="divide-y divide-orange-100/80">
                {ABHYASIKA_INFO.contacts.map(contact => (
                  <a
                    key={contact.phone}
                    href={contact.telHref}
                    className="min-h-[58px] flex items-center justify-between gap-3 py-2.5 px-1.5 rounded-xl hover:bg-orange-50/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 leading-snug">
                        {isMr ? contact.nameMr : contact.nameEn}
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-orange-800 tabular-nums mt-0.5">
                        +91 {contact.phone}
                      </p>
                    </div>
                    <span className="min-h-[42px] px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition shadow-xs">
                      <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isMr ? 'कॉल करा' : 'Call'}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <a
              href={ABHYASIKA_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[54px] flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-orange-600 via-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white transition shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <InstagramGlyph className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-amber-100 leading-none">
                    {isMr ? 'Instagram वर अद्यतने पहा' : 'Follow updates on Instagram'}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-white truncate mt-0.5">
                    {ABHYASIKA_INFO.instagramHandle}
                  </p>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-amber-100 shrink-0" aria-hidden="true" />
            </a>
          </section>
        </div>
      </div>

      {/* Full-Screen Accessible Poster Lightbox (shown only when original poster image exists) */}
      {showFullPoster && !posterFailed && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={isMr ? ABHYASIKA_INFO.nameMr : ABHYASIKA_INFO.nameEn}
          onClick={() => setShowFullPoster(false)}
          className="fixed inset-0 z-50 h-dvh bg-black/92 backdrop-blur-sm flex flex-col items-center justify-between px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] focus:outline-none"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-3xl flex items-center justify-between gap-3 text-white shrink-0"
          >
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-amber-100 truncate">
                {isMr ? ABHYASIKA_INFO.nameMr : ABHYASIKA_INFO.nameEn}
              </h3>
              <p className="text-xs text-amber-200/80 truncate">
                {isMr ? ABHYASIKA_INFO.taglineMr : ABHYASIKA_INFO.taglineEn}
              </p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => setShowFullPoster(false)}
              className="min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              aria-label={t('close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={e => e.stopPropagation()}
            className="flex-1 min-h-0 w-full max-w-3xl my-3 flex items-center justify-center overflow-auto rounded-2xl border border-amber-400/40 bg-stone-950"
          >
            <img
              src={ABHYASIKA_INFO.posterUrl}
              alt={ABHYASIKA_INFO.nameMr}
              referrerPolicy="no-referrer"
              onError={() => {
                setPosterFailed(true);
                setShowFullPoster(false);
              }}
              className="max-w-full max-h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
