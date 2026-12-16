import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DATTA_JAYANTI_2026_DAYS, DATTA_JAYANTI_2026_INFO } from '../data/dattaJayanti2026';
import { useLanguage } from '../context/LanguageContext';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { X, Download, RefreshCw } from 'lucide-react';

interface DattaJayantiPosterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FALLBACK_POSTER_URL = '/datta-jayanti-poster-2026.jpg';

export const DattaJayantiPosterModal: React.FC<DattaJayantiPosterModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { language } = useLanguage();
  const [sourceStage, setSourceStage] = useState<'primary' | 'fallback' | 'rendered'>('primary');
  const [retryKey, setRetryKey] = useState(0);
  const dialogRef = useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setSourceStage('primary');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const baseSrc =
    sourceStage === 'fallback'
      ? FALLBACK_POSTER_URL
      : DATTA_JAYANTI_2026_INFO.posterImageUrl;

  const posterSrc = retryKey > 0 ? `${baseSrc}?v=${retryKey}` : baseSrc;

  const handleImageError = () => {
    if (sourceStage === 'primary') {
      setSourceStage('fallback');
    } else {
      setSourceStage('rendered');
    }
  };

  const modalNode = (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-xs p-2.5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="datta-poster-title"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92dvh] rounded-2xl sm:rounded-3xl bg-white shadow-2xl border border-rose-200 flex flex-col overflow-hidden focus:outline-none"
      >
        {/* Minimal Top Bar */}
        <div className="px-3.5 py-2.5 bg-gradient-to-r from-rose-700 to-amber-600 text-white flex items-center justify-between gap-2 shrink-0">
          <h2
            id="datta-poster-title"
            className="text-sm font-black truncate whitespace-nowrap min-w-0 flex-1"
          >
            {language === 'mr'
              ? 'श्रीदत्त जयंती वेळापत्रक पत्रक'
              : 'Datta Jayanti 2026 Poster'}
          </h2>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={baseSrc}
              download="Shree_Datta_Jayanti_Saptah_2026_Jaysingpur.jpg"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="hidden xs:inline">
                {language === 'mr' ? 'जतन करा' : 'Save'}
              </span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={language === 'mr' ? 'बंद करा' : 'Close'}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Full-Fit Poster Viewport with Bulletproof Fallback */}
        <div className="flex-1 min-h-0 p-2.5 sm:p-3 bg-rose-50/40 flex items-center justify-center overflow-y-auto">
          {sourceStage === 'rendered' ? (
            <div className="w-full rounded-2xl bg-white border border-rose-200 p-3.5 space-y-2.5 text-left">
              <div className="text-center border-b border-rose-100 pb-2">
                <p className="text-xs font-extrabold text-rose-800">
                  {language === 'mr'
                    ? DATTA_JAYANTI_2026_INFO.darbarTitleMr
                    : DATTA_JAYANTI_2026_INFO.darbarTitleEn}
                </p>
                <p className="text-sm font-black text-rose-950 mt-0.5">
                  {language === 'mr'
                    ? DATTA_JAYANTI_2026_INFO.utsavTitleMr
                    : DATTA_JAYANTI_2026_INFO.utsavTitleEn}
                </p>
                <p className="text-[11px] font-bold text-amber-800">
                  {language === 'mr'
                    ? DATTA_JAYANTI_2026_INFO.dateSpanMr
                    : DATTA_JAYANTI_2026_INFO.dateSpanEn}
                </p>
              </div>
              <div className="divide-y divide-rose-100 text-xs">
                {DATTA_JAYANTI_2026_DAYS.map((entry) => (
                  <div key={entry.date} className="py-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-bold text-rose-900 whitespace-nowrap shrink-0 tabular-nums">
                      {entry.dayOfMonth} {language === 'mr' ? 'डिसें.' : 'Dec'}
                    </span>
                    <span className="font-semibold text-slate-900 text-right">
                      {language === 'mr' ? entry.mainRitualMr : entry.mainRitualEn}
                    </span>
                  </div>
                ))}
              </div>
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSourceStage('primary');
                    setRetryKey((k) => k + 1);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{language === 'mr' ? 'पत्रक पुन्हा लोड करा' : 'Reload Poster Image'}</span>
                </button>
              </div>
            </div>
          ) : (
            <img
              src={posterSrc}
              width={972}
              height={1600}
              loading="eager"
              alt={
                language === 'mr'
                  ? 'श्री स्वामी समर्थ दरबार, जयसिंगपूर — श्रीदत्त जयंती सप्ताह २०२६ वेळापत्रक पत्रक'
                  : 'Shree Swami Samarth Darbar Jaysingpur — Datta Jayanti Saptah 2026 Poster'
              }
              onError={handleImageError}
              className="block w-full max-w-[390px] h-auto max-h-[74dvh] rounded-xl shadow-md border border-rose-200 object-contain bg-white"
            />
          )}
        </div>

        {/* Single-Line Quiet Reference Footer */}
        <div className="px-3.5 py-2 border-t border-rose-100 bg-white text-[11px] font-semibold text-slate-600 flex items-center justify-between gap-2 shrink-0">
          <span className="truncate">
            {language === 'mr'
              ? `${DATTA_JAYANTI_2026_INFO.venueShortMr} · सर्व याग सकाळी ९ वा.`
              : `${DATTA_JAYANTI_2026_INFO.venueShortEn} · Yags 9:00 AM`}
          </span>
          <a
            href="tel:+919960401550"
            className="font-bold text-rose-800 hover:underline whitespace-nowrap shrink-0 tabular-nums"
          >
            {language === 'mr'
              ? DATTA_JAYANTI_2026_INFO.contactMr
              : DATTA_JAYANTI_2026_INFO.contactEn}
          </a>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
