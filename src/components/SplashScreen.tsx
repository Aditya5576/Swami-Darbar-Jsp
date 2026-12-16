import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, ArrowRight, Sun } from 'lucide-react';

interface SplashScreenProps {
  onFinish?: () => void;
  autoHideDuration?: number; // default 360ms for ultra-fast startup
  allowDismiss?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  autoHideDuration = 360,
  allowDismiss = true,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const [progress, setProgress] = useState(18);

  const dismissSplash = useCallback(() => {
    setIsFading(true);
    window.setTimeout(() => {
      setIsVisible(false);
      if (onFinish) onFinish();
    }, 130);
  }, [onFinish]);

  useEffect(() => {
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round(18 + (elapsed / Math.max(1, autoHideDuration)) * 82));
      setProgress(pct);
      if (pct < 100) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const timer = window.setTimeout(() => {
      dismissSplash();
    }, autoHideDuration);

    const handleKey = (e: KeyboardEvent) => {
      if (allowDismiss && e.key === 'Escape') {
        dismissSplash();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [autoHideDuration, allowDismiss, dismissSplash]);

  const handleEnterClick = () => {
    dismissSplash();
  };

  if (!isVisible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर - दर्शन व प्रवेश"
      className={`fixed inset-0 z-50 h-dvh overflow-y-auto flex flex-col items-center justify-between gap-4 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-8 select-none transition-[opacity,transform] duration-150 ease-out will-change-[opacity,transform] ${
        isFading ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #c2410c 0%, #9a3412 36%, #7c2d12 72%, #3b1304 100%)',
      }}
    >
      {/* Top Header */}
      <div className="w-full flex items-center justify-between max-w-sm pt-1 text-amber-200/90 text-xs font-semibold shrink-0">
        <div className="flex items-center gap-1.5 tracking-wider uppercase text-[11px] font-bold text-amber-300 drop-shadow-sm">
          <Sun className="w-4 h-4 text-amber-300 shrink-0" />
          <span>नित्य दर्शन व पंचांग</span>
        </div>
        <span className="text-[11px] font-extrabold text-amber-200/95 tracking-wide">
          जयसिंगपूर
        </span>
      </div>

      {/* Central Sacred Medallion — height-aware for short landscape viewports */}
      <div className="my-auto flex flex-col items-center text-center max-w-sm w-full space-y-3 sm:space-y-4 [@media(max-height:540px)]:space-y-2">
        <div
          className="relative group rounded-full"
          title="श्री स्वामी समर्थ महाराज, जयसिंगपूर"
        >
          <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-yellow-300/55 via-amber-400/45 to-orange-500/55 blur-md" />

          <div className="relative w-36 h-36 sm:w-44 sm:h-44 [@media(max-height:540px)]:w-24 [@media(max-height:540px)]:h-24 rounded-full p-1.5 bg-gradient-to-b from-amber-200 via-amber-400 to-yellow-600 shadow-2xl shadow-black/60 ring-2 ring-amber-200/90 overflow-hidden">
            <div className="w-full h-full rounded-full overflow-hidden border-2 border-amber-100/90 bg-amber-950">
              <picture className="block w-full h-full">
                <source
                  media="(max-width: 639px)"
                  srcSet="/splash-murti-mobile.webp"
                  type="image/webp"
                />
                <source
                  media="(min-width: 640px)"
                  srcSet="/splash-murti-opt.webp"
                  type="image/webp"
                />
                <img
                  src="/splash-murti-opt.jpg"
                  data-hi-res="/assets/aistudio/img_2912_1024_edcd846d.jpg"
                  alt="श्री स्वामी समर्थ महाराज, जयसिंगपूर"
                  width={176}
                  height={176}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  className="w-full h-full object-cover object-top filter contrast-105 brightness-105"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackUsed) {
                      img.dataset.fallbackUsed = '1';
                      img.src = '/pwa-512x512.png';
                    }
                  }}
                />
              </picture>
            </div>
            <div className="absolute inset-0 rounded-full pointer-events-none ring-1 ring-inset ring-white/40" />
          </div>

          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-600 text-white text-[10px] sm:text-[11px] font-black uppercase tracking-wider border-2 border-amber-200 shadow-lg whitespace-nowrap">
            ॥ श्री स्वामी समर्थ ॥
          </span>
        </div>

        <div className="space-y-1 pt-2">
          <h1 className="text-xl sm:text-3xl [@media(max-height:540px)]:text-lg font-black text-amber-100 tracking-tight drop-shadow-md leading-tight">
            श्री स्वामी समर्थ सेवा केंद्र
          </h1>
          <p className="text-sm sm:text-base font-extrabold text-amber-300/95 drop-shadow-xs">
            सेवा दरबार, जयसिंगपूर
          </p>
          <p className="text-xs text-amber-200/80 font-medium [@media(max-height:500px)]:hidden">
            तालुका: शिरोळ, जिल्हा: कोल्हापूर • महाराष्ट्र
          </p>
        </div>

        <div className="py-2 px-4 rounded-2xl bg-black/25 backdrop-blur-xs border border-amber-400/30 shadow-inner max-w-xs mx-auto [@media(max-height:460px)]:hidden">
          <p className="text-xs sm:text-sm font-black text-amber-200 tracking-wide">
            "भिऊ नकोस मी तुझ्या पाठीशी आहे"
          </p>
          <p className="text-[10px] text-amber-300/80 mt-0.5 font-bold">
            ॥ अशक्य ही शक्य करतील स्वामी ॥
          </p>
        </div>
      </div>

      {/* Bottom Progress Bar & Direct Enter Button (always reachable) */}
      <div className="w-full max-w-xs space-y-2.5 pb-1 text-center shrink-0">
        <div className="space-y-1">
          <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden p-0.5 border border-amber-400/30">
            <div
              className="h-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 rounded-full transition-[width] duration-75 ease-out shadow-xs"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-amber-200/75 font-semibold px-1 tabular-nums">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>दिनदर्शिका लोड होत आहे...</span>
            </span>
            <span>{progress}%</span>
          </div>
        </div>

        {allowDismiss && (
          <button
            type="button"
            onClick={handleEnterClick}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-amber-950 font-black text-xs sm:text-sm shadow-lg shadow-black/40 flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98] cursor-pointer border border-amber-100"
          >
            <span>थेट प्रवेश करा</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        )}
      </div>
    </div>
  );
};
