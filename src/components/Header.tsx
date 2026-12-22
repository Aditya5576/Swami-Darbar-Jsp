import React, { useState, useEffect } from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import { Search, Calendar as CalendarIcon, Bell, MapPin, ShieldCheck, WifiOff, ExternalLink } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { getNotificationSettings } from '../utils/notificationService';

interface HeaderProps {
  currentYear?: number;
  onOpenSearch: () => void;
  onGoToToday: () => void;
  onOpenNotifications: () => void;
  onOpenOfflineVault?: () => void;
  onOpenSplash?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentYear = 2026,
  onOpenSearch,
  onGoToToday,
  onOpenNotifications,
  onOpenOfflineVault,
  onOpenSplash,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const network = useNetworkStatus();
  const [notifActive, setNotifActive] = useState(true);

  useEffect(() => {
    const s = getNotificationSettings();
    setNotifActive(s.enabled);
  }, []);

  return (
    <header
      id="app-top-header"
      className="relative shrink-0 z-30 bg-gradient-to-r from-orange-900 via-orange-800 to-amber-800 text-white shadow-[0_6px_22px_-8px_rgba(124,45,18,0.45)] border-b border-amber-300/25 pt-[env(safe-area-inset-top)]"
    >
      {/* Top Gold Accent Shimmer */}
      <div className="h-[2px] w-full bg-gradient-to-r from-amber-400 via-yellow-100 to-amber-400 opacity-85" />

      <div className="max-w-xl md:max-w-3xl lg:max-w-5xl mx-auto pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Brand & Temple Identity — crisp and legible from 320px up */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          {/* Temple Emblem Medallion with Jaysingpur Murti */}
          <button
            type="button"
            onClick={onOpenSplash}
            aria-label={language === 'mr' ? 'दर्शन स्क्रीन पहा' : 'View Splash Darshan'}
            title={language === 'mr' ? 'दर्शन स्क्रीन पहा' : 'View Splash Darshan'}
            className="relative shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center active:scale-95 transition-transform duration-150 cursor-pointer group"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-200 via-yellow-300 to-amber-500 p-0.5 shadow-sm ring-1 ring-amber-200/80 group-hover:ring-white/80 flex items-center justify-center overflow-hidden transition">
              <img
                src="/pwa-192x192.png"
                alt="श्री स्वामी समर्थ सेवा केंद्र जयसिंगपूर"
                width={40}
                height={40}
                decoding="async"
                className="w-full h-full object-cover rounded-lg"
              />
            </div>
            <span className="absolute bottom-0 right-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-600 text-[8px] font-black text-amber-100 border border-amber-200">
              ॐ
            </span>
          </button>

          {/* Responsive Title & Location Header — never crushes on 320px–375px screens */}
          <div className="min-w-0 flex-1">
            <h1 className="text-[13px] sm:text-sm lg:text-base font-black tracking-tight text-white leading-tight truncate drop-shadow-2xs">
              <span className="lg:hidden">
                {language === 'mr' ? 'श्री स्वामी समर्थ दरबार' : 'Swami Samarth Darbar'}
              </span>
              <span className="hidden lg:inline">
                {language === 'mr'
                  ? 'श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर'
                  : 'Shree Swami Samarth Seva Darbar, Jaysingpur'}
              </span>
            </h1>
            <a
              href="https://share.google/f18TuAysrg8IiGt7x"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={language === 'mr' ? 'गूगल नकाशावर मंदिर स्थान पहा (नवीन टॅब)' : 'View Temple Location on Google Maps (opens in new tab)'}
              title={language === 'mr' ? 'गूगल नकाशावर मंदिर स्थान पहा' : 'View Temple Location on Map'}
              className="text-[10.5px] sm:text-xs text-amber-200/95 font-semibold leading-tight mt-0.5 inline-flex items-center gap-1 hover:text-white transition-colors duration-150 max-w-full"
            >
              <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="underline decoration-amber-300/50 underline-offset-2 truncate">
                {language === 'mr' ? 'जयसिंगपूर' : 'Jaysingpur'}
              </span>
              <span className="text-amber-300/70 shrink-0" aria-hidden="true">·</span>
              <span className="font-bold text-amber-100 tabular-nums shrink-0">{currentYear}</span>
              <ExternalLink className="w-2.5 h-2.5 text-amber-300/80 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Action Controls — Guaranteed 44×44px touch targets with zero crowding */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Mobile (<sm): Compact 1-tap Language Switcher (saves 48px on narrow screens!) */}
          <button
            type="button"
            onClick={() => setLanguage(language === 'mr' ? 'en' : 'mr')}
            aria-label={language === 'mr' ? 'Switch to English' : 'मराठी भाषा निवडा'}
            title={language === 'mr' ? 'Switch to English' : 'मराठी भाषा निवडा'}
            className="sm:hidden min-w-[44px] min-h-[44px] px-2 rounded-xl bg-gradient-to-b from-amber-200 to-amber-300 hover:from-amber-100 hover:to-amber-200 text-orange-950 text-[11px] font-black border border-amber-100/90 active:scale-95 transition-all duration-150 shadow-xs whitespace-nowrap flex items-center justify-center"
          >
            {language === 'mr' ? 'EN' : 'मराठी'}
          </button>

          {/* Tablet / Desktop (sm:+): Full Segmented Language Switcher */}
          <div
            role="group"
            aria-label="Language selection"
            className="hidden sm:flex items-center bg-black/25 rounded-xl p-0.5 border border-amber-300/25 shadow-inner"
          >
            <button
              type="button"
              onClick={() => setLanguage('mr')}
              aria-label="मराठी भाषा"
              aria-pressed={language === 'mr'}
              className={`min-h-[40px] px-2.5 py-1 rounded-lg text-xs font-black transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
                language === 'mr'
                  ? 'bg-gradient-to-r from-amber-200 to-amber-300 text-orange-950 shadow-xs ring-1 ring-amber-100'
                  : 'text-amber-100/85 hover:text-white'
              }`}
            >
              मराठी
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-label="English language"
              aria-pressed={language === 'en'}
              className={`min-h-[40px] px-2.5 py-1 rounded-lg text-xs font-black transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
                language === 'en'
                  ? 'bg-gradient-to-r from-amber-200 to-amber-300 text-orange-950 shadow-xs ring-1 ring-amber-100'
                  : 'text-amber-100/85 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {/* Offline Seva & Audio Vault Button */}
          {onOpenOfflineVault && (
            <button
              type="button"
              onClick={onOpenOfflineVault}
              aria-label={t('offlineVaultTitle')}
              title={t('offlineVaultTitle')}
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border active:scale-95 transition-all duration-150 shadow-xs cursor-pointer ${
                !network.isOnline
                  ? 'bg-amber-300 text-orange-950 border-amber-100'
                  : 'bg-white/10 hover:bg-white/20 text-amber-100 hover:text-white border-amber-200/25'
              }`}
            >
              {!network.isOnline ? (
                <WifiOff className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Daily 6 AM Notification Bell */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={t('dailyNotifications')}
            title={t('dailyNotifTitle')}
            className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 hover:text-white border border-amber-200/25 active:scale-95 transition-all duration-150 shadow-xs cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {notifActive && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-400 ring-1 ring-white" />
            )}
          </button>

          {/* Search Button */}
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t('searchTitle')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 hover:text-white border border-amber-200/25 active:scale-95 transition-all duration-150 shadow-xs cursor-pointer"
            title={t('searchTitle')}
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Today Button - Shown on tablet/desktop */}
          <button
            type="button"
            onClick={onGoToToday}
            aria-label={t('today')}
            className="hidden sm:flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-amber-200/25 active:scale-95 transition-all duration-150 shadow-xs whitespace-nowrap cursor-pointer"
            title={t('today')}
          >
            <CalendarIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{t('today')}</span>
          </button>

          {/* Install Button - Shown on larger screens */}
          <div className="hidden sm:block">
            <PWAInstallButton compact={true} />
          </div>
        </div>
      </div>
    </header>
  );
};
