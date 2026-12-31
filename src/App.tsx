/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef, startTransition, Suspense, lazy } from 'react';
import { Header } from './components/Header';
import { CalendarView } from './components/CalendarView';
import { DayDetailsModal } from './components/DayDetailsModal';
import { BottomNav, type MainTabType } from './components/BottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import type { DayData } from './types/calendar';
import { getTodayDateInfo, buildTodayOccasionText } from './utils/calendarLogic';
import { ENGLISH_DAYS } from './utils/translations';
import { initDailyNotificationScheduler } from './utils/notificationService';
import { SplashScreen } from './components/SplashScreen';
import { WhatsNewModal } from './components/WhatsNewModal';
import {
  LATEST_RELEASE,
  hasUnreadRelease,
  markReleaseAsSeen,
} from './data/releaseNotes';
import { MapPin, ChevronRight } from 'lucide-react';
import { GURUPITH_INFO } from './data/calendar2026Data';
import { OFFICIAL_DARBAR_INSTAGRAM_URL } from './data/kendraSocialServicesData';
import { PERSONAL_DATA_RESTORED_EVENT } from './utils/personalBackup';
import { cleanupObsoleteOfflineCacheEntries } from './utils/offlineMediaStore';
import { useBackLayer } from './utils/navigationStack';
import {
  getMonthlySevaReminder,
  type MonthlySevaReminderInfo,
} from './utils/monthlySevaReminder';
import {
  getIntentionalScrollBehavior,
  isEditableElementFocused,
  isVirtualKeyboardLikelyOpen,
  scrollContainerInstant,
} from './utils/scrollNav';

// Subtle fade transition keeps every tab switch calm and stable (no horizontal bounce)
const NAV_TRANSITION_CLASS = 'nav-transition-fade';

function retryLazyImport<T>(loader: () => Promise<T>): () => Promise<T> {
  return () =>
    loader().catch(err => {
      return new Promise<T>((resolve, reject) => {
        setTimeout(() => {
          loader().then(resolve).catch(() => reject(err));
        }, 250);
      });
    });
}

// Reusable chunk loaders enable zero-spinner intent prefetch on touch/hover and smart idle warm-up
const loadFestivalsView = retryLazyImport(() => import('./components/FestivalsView'));
const loadGranthSangrahView = retryLazyImport(() => import('./components/GranthSangrahView'));
const loadNityaSevaView = retryLazyImport(() => import('./components/NityaSevaView'));
const loadMuhuratView = retryLazyImport(() => import('./components/MuhuratAndSevaMargView'));

const TAB_PREFETCHERS: Partial<Record<MainTabType, () => Promise<unknown>>> = {
  festivals: loadFestivalsView,
  saramrut: loadGranthSangrahView,
  nitya_seva: loadNityaSevaView,
  muhurat_info: loadMuhuratView,
};

const prefetchedTabs = new Set<MainTabType>();

function prefetchTabChunk(tab: MainTabType) {
  if (prefetchedTabs.has(tab)) return;
  const loader = TAB_PREFETCHERS[tab];
  if (!loader) return;
  prefetchedTabs.add(tab);
  void loader().catch(() => {
    prefetchedTabs.delete(tab);
  });
}

// Lazy-loaded secondary tabs and modals reduce initial startup payload (AUD-10).
// Workbox precaches all generated JS chunks so every tab remains 100% offline-ready.
const FestivalsView = lazy(() =>
  loadFestivalsView().then(m => ({ default: m.FestivalsView }))
);
const GranthSangrahView = lazy(() =>
  loadGranthSangrahView().then(m => ({ default: m.GranthSangrahView }))
);
const NityaSevaView = lazy(() =>
  loadNityaSevaView().then(m => ({ default: m.NityaSevaView }))
);
const MuhuratAndSevaMargView = lazy(() =>
  loadMuhuratView().then(m => ({ default: m.MuhuratAndSevaMargView }))
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then(m => ({ default: m.SearchModal }))
);
const NotificationModal = lazy(() =>
  import('./components/NotificationModal').then(m => ({ default: m.NotificationModal }))
);
const OfflineVaultModal = lazy(() =>
  import('./components/OfflineVaultModal').then(m => ({ default: m.OfflineVaultModal }))
);
const MonthlySevaReminderModal = lazy(() =>
  import('./components/MonthlySevaReminderModal').then(m => ({
    default: m.MonthlySevaReminderModal,
  }))
);

function TabLoadingFallback({ language }: { language: 'mr' | 'en' }) {
  return (
    <div
      aria-busy="true"
      className="space-y-3 nav-transition-fade"
    >
      <div className="rounded-3xl bg-white border border-orange-100/90 p-5 shadow-xs space-y-3">
        <div className="h-5 w-44 rounded-lg bg-orange-100/80 skeleton-shimmer" />
        <div className="h-3.5 w-64 max-w-full rounded-md bg-amber-100/70 skeleton-shimmer" />
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <div className="h-20 rounded-2xl bg-orange-50/90 skeleton-shimmer" />
          <div className="h-20 rounded-2xl bg-amber-50/90 skeleton-shimmer" />
        </div>
        <p className="text-[11px] font-bold text-orange-800/80 text-center pt-1">
          {language === 'mr' ? '॥ श्री स्वामी समर्थ ॥ लोड होत आहे...' : 'Loading Seva...'}
        </p>
      </div>
    </div>
  );
}

function AppContent() {
  const { language, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<MainTabType>('calendar');
  const [showSplash, setShowSplash] = useState(true);

  // Automatic today date detection in Asia/Kolkata (IST)
  const [todayInfo, setTodayInfo] = useState(() => getTodayDateInfo());
  const [currentYear, setCurrentYear] = useState<number>(() => todayInfo.year);
  const [currentMonth, setCurrentMonth] = useState<number>(() => todayInfo.monthNumber);
  const [selectedDay, setSelectedDay] = useState<DayData | null>(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isOfflineVaultOpen, setIsOfflineVaultOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [activeSevaReminder, setActiveSevaReminder] = useState<MonthlySevaReminderInfo | null>(null);
  const [kendraOpenDonation, setKendraOpenDonation] = useState(false);
  const [kendraLaunchTab, setKendraLaunchTab] = useState<import('./components/MuhuratAndSevaMargView').KendraTabId | null>(null);
  const [sevaLaunchTarget, setSevaLaunchTarget] = useState<{
    tab: import('./components/NityaSevaView').NityaSevaViewId;
    detail?: import('./components/NityaSevaView').SevaLaunchDetail;
    key: number;
  } | null>(null);
  const [granthLaunchTarget, setGranthLaunchTarget] = useState<
    import('./components/GranthSangrahView').GranthLaunchTarget | null
  >(null);
  const sevaReminderCheckedRef = useRef(false);
  const [storageRevision, setStorageRevision] = useState(0);
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const calendarScrollTopRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleDataRestored = () => {
      setStorageRevision(rev => rev + 1);
    };
    window.addEventListener(PERSONAL_DATA_RESTORED_EVENT, handleDataRestored);
    return () => window.removeEventListener(PERSONAL_DATA_RESTORED_EVENT, handleDataRestored);
  }, []);

  // Reclaim obsolete duplicate manual caches safely without touching Workbox or user data (MP074-E)
  useEffect(() => {
    void cleanupObsoleteOfflineCacheEntries();
  }, []);

  const scrollAppToTop = useCallback((behavior?: ScrollBehavior) => {
    const resolved = behavior ?? getIntentionalScrollBehavior();
    if (resolved === 'instant' || resolved === 'auto') {
      scrollContainerInstant(0, scrollContainerRef.current);
      return;
    }
    const container = scrollContainerRef.current;
    if (container) {
      if (container.scrollTop > 8) {
        container.scrollTo({ top: 0, behavior: resolved });
      }
      return;
    }
    if (typeof window !== 'undefined' && window.scrollY > 8) {
      window.scrollTo({ top: 0, behavior: resolved });
    }
  }, []);

  const handleTabChange = useCallback(
    (nextTab: MainTabType) => {
      // Dismiss mobile virtual keyboard cleanly before switching tabs so iOS viewport never shifts
      if (typeof document !== 'undefined') {
        const active = document.activeElement as HTMLElement | null;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
          active.blur();
        }
      }
      if (nextTab === activeTab) {
        if (nextTab === 'muhurat_info' && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('swami-kendra-reset-home'));
        }
        if (nextTab === 'nitya_seva' && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('swami-nitya-seva-reset-home'));
        }
        scrollAppToTop();
        return;
      }
      if (activeTab === 'calendar' && scrollContainerRef.current) {
        calendarScrollTopRef.current = scrollContainerRef.current.scrollTop;
      }
      prefetchTabChunk(nextTab);
      const restoreCalendarScroll = nextTab === 'calendar' ? calendarScrollTopRef.current : 0;
      scrollContainerInstant(restoreCalendarScroll, scrollContainerRef.current);
      startTransition(() => {
        setActiveTab(nextTab);
      });
      if (nextTab === 'calendar' && restoreCalendarScroll > 0 && typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          scrollContainerInstant(restoreCalendarScroll, scrollContainerRef.current);
        });
      }
    },
    [activeTab, scrollAppToTop]
  );

  // Secondary main tabs return to Calendar on browser / Android system Back;
  // Calendar itself leaves the Back stack empty so the app exits normally.
  useBackLayer(activeTab !== 'calendar', 'main-tab', 'tab', () => {
    handleTabChange('calendar');
  });

  // Guard against iOS Safari / standalone PWA outer-viewport scroll drift ONLY after
  // keyboard dismissal — never fight WebKit's visualViewport pan while an input is focused.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let settleTimer: number | null = null;

    const snapOuterViewportIfIdle = () => {
      if (isEditableElementFocused() || isVirtualKeyboardLikelyOpen()) return;
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        try {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
        } catch {
          window.scrollTo(0, 0);
        }
      }
    };

    const scheduleSettleSnap = (delayMs = 120) => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        snapOuterViewportIfIdle();
      }, delayMs);
    };

    const handleFocusOut = () => {
      // Wait briefly so switching directly between fields (e.g., Name -> City) never snaps mid-focus.
      scheduleSettleSnap(140);
    };

    const handleViewportResize = () => {
      if (!isEditableElementFocused() && !isVirtualKeyboardLikelyOpen()) {
        scheduleSettleSnap(60);
      }
    };

    window.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', handleViewportResize);
    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
    };
  }, []);

  // Respectful idle chunk warm-up: preloads primary tabs on normal networks once splash clears,
  // skipping automatically on Data-Saver or 2G so low-bandwidth devices stay ultra-light.
  useEffect(() => {
    if (showSplash || typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (!navigator.onLine) return;
    const conn = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }

    const warmUp = () => {
      prefetchTabChunk('festivals');
      prefetchTabChunk('nitya_seva');
      prefetchTabChunk('muhurat_info');
    };

    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof winWithIdle.requestIdleCallback === 'function') {
      const idleId = winWithIdle.requestIdleCallback(warmUp, { timeout: 1800 });
      return () => winWithIdle.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warmUp, 900);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  const handleSplashFinish = () => {
    setShowSplash(false);
    if (hasUnreadRelease()) {
      setIsWhatsNewOpen(true);
    }
  };

  const handleAcknowledgeWhatsNew = () => {
    markReleaseAsSeen();
    setIsWhatsNewOpen(false);
  };

  // Monthly ₹90 Seva reminder: evaluate once per fresh app session after splash clears
  // and no other popup/dialog is open. Never persisted to localStorage so it reappears
  // on each fresh app opening on eligible dates while never repeating in the same session.
  useEffect(() => {
    if (sevaReminderCheckedRef.current) return;
    if (
      showSplash ||
      isWhatsNewOpen ||
      isSearchOpen ||
      isNotificationOpen ||
      isOfflineVaultOpen ||
      selectedDay !== null
    ) {
      return;
    }
    const eligible = getMonthlySevaReminder(new Date());
    sevaReminderCheckedRef.current = true;
    if (eligible) {
      setActiveSevaReminder(eligible);
    }
  }, [
    showSplash,
    isWhatsNewOpen,
    isSearchOpen,
    isNotificationOpen,
    isOfflineVaultOpen,
    selectedDay,
  ]);

  const handleDismissSevaReminder = useCallback(() => {
    setActiveSevaReminder(null);
  }, []);

  const handleClearKendraDonationFlag = useCallback(() => {
    setKendraOpenDonation(false);
  }, []);

  const handleContributeFromReminder = useCallback(() => {
    setActiveSevaReminder(null);
    if (activeTab === 'muhurat_info') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('swami-kendra-open-donation'));
      }
      scrollAppToTop('smooth');
      return;
    }
    setKendraOpenDonation(true);
    handleTabChange('muhurat_info');
  }, [activeTab, handleTabChange, scrollAppToTop]);

  // Initialize daily notification scheduler and sync user preferences with Service Worker
  useEffect(() => {
    const cleanup = initDailyNotificationScheduler(language);
    return () => cleanup();
  }, [language]);

  // Dynamically measure real header & bottom-nav heights so sticky bars,
  // main content padding, and floating banners NEVER overlap or underlap
  // across any Android/iOS font scale, screen size, notch, or orientation.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const syncChromeMetrics = () => {
      const headerEl = document.getElementById('app-top-header');
      const navEl = document.getElementById('app-bottom-nav');
      if (headerEl) {
        document.documentElement.style.setProperty(
          '--app-header-height',
          `${Math.ceil(headerEl.getBoundingClientRect().height)}px`
        );
      }
      if (navEl) {
        document.documentElement.style.setProperty(
          '--app-bottom-nav-height',
          `${Math.ceil(navEl.getBoundingClientRect().height)}px`
        );
      }
    };

    syncChromeMetrics();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncChromeMetrics);
      const headerEl = document.getElementById('app-top-header');
      const navEl = document.getElementById('app-bottom-nav');
      if (headerEl) observer.observe(headerEl);
      if (navEl) observer.observe(navEl);
    }
    window.addEventListener('resize', syncChromeMetrics);
    window.addEventListener('orientationchange', syncChromeMetrics);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncChromeMetrics);
      window.removeEventListener('orientationchange', syncChromeMetrics);
    };
  }, []);

  const handleSelectDay = useCallback((day: DayData) => {
    setSelectedDay(day);
  }, []);

  const handleGoToToday = () => {
    const today = getTodayDateInfo();
    setTodayInfo(today);
    setCurrentYear(today.year);
    setCurrentMonth(today.monthNumber);
    if (today.isSupported) {
      setSelectedDay(today.dayData);
    } else {
      setSelectedDay(null);
    }
    handleTabChange('calendar');
  };

  // Build today's top dynamic banner highlight (never substitutes another year's Panchang)
  const todayOccasionText = todayInfo.isSupported
    ? buildTodayOccasionText(todayInfo.dayData, language)
    : language === 'mr'
    ? `आजच्या वर्षाचे (${todayInfo.civilDateStr}) पंचांग उपलब्ध नाही — केवळ २०२६–२०२८.`
    : `Panchang unavailable for ${todayInfo.civilDateStr} — supported: 2026–2028.`;

  const navTransitionClass = NAV_TRANSITION_CLASS;

  return (
    <div
      id="app-shell"
      className="fixed inset-0 h-dvh w-full overflow-hidden bg-gradient-to-b from-amber-50/75 via-orange-50/25 to-amber-50/65 text-slate-800 flex flex-col font-['Poppins','Baloo_2',sans-serif]"
    >
      {/* Top App Header — pinned flex-none sibling (never scrolls off-screen on iOS/Android) */}
      <Header
        currentYear={currentYear}
        onOpenSearch={() => setIsSearchOpen(true)}
        onGoToToday={handleGoToToday}
        onOpenNotifications={() => setIsNotificationOpen(true)}
        onOpenOfflineVault={() => setIsOfflineVaultOpen(true)}
        onOpenSplash={() => setShowSplash(true)}
      />

      {/* Isolated Scrollable Main Canvas — strictly bounded between Header & BottomNav so BottomNav can never float mid-screen */}
      <main
        id="app-scroll-container"
        ref={scrollContainerRef}
        className="app-scroll-container flex-1 min-h-0 overflow-y-auto overflow-x-clip w-full"
      >
        <div className="max-w-xl md:max-w-3xl lg:max-w-5xl mx-auto w-full pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-4 lg:px-6 pt-2.5 sm:pt-4 pb-[max(1.75rem,calc(var(--app-bottom-nav-height,4.5rem)*0.3))]">
          {/* Directional GPU-composited Tab Transition Container */}
          <div key={activeTab} className={navTransitionClass}>
          {/* Dynamic Today's Special Alert Banner (honestly shows unavailability outside 2026–2028) */}
          {activeTab === 'calendar' && (
            <button
              type="button"
              onClick={() => {
                if (todayInfo.isSupported) setSelectedDay(todayInfo.dayData);
              }}
              disabled={!todayInfo.isSupported}
              className={`group w-full min-h-[62px] text-left mb-2.5 sm:mb-3.5 rounded-2xl p-2.5 sm:p-3 text-white shadow-[0_10px_24px_-12px_rgba(194,65,12,0.55)] ring-1 ring-inset ring-amber-200/30 flex items-center justify-between gap-2 transition-all duration-150 ${
                todayInfo.isSupported
                  ? 'cursor-pointer bg-gradient-to-r from-orange-700 via-orange-600 to-amber-600 hover:shadow-[0_12px_28px_-10px_rgba(194,65,12,0.65)] active:scale-[0.985]'
                  : 'cursor-default bg-gradient-to-r from-slate-700 via-slate-600 to-amber-800'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <img
                    src="/pwa-192x192.png"
                    alt="श्री स्वामी समर्थ"
                    width={40}
                    height={40}
                    decoding="async"
                    className="w-10 h-10 rounded-xl object-cover ring-2 ring-amber-200/85 shadow-xs"
                  />
                  <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-black text-white border border-white tabular-nums">
                    {todayInfo.isSupported && todayInfo.dayData.isSwamiSpecial ? 'ॐ' : todayInfo.civilDayOfMonth}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-200 shrink-0">
                      {t('today')}
                    </span>
                    <span className="text-amber-300/60 shrink-0">·</span>
                    <p
                      className={`text-[11px] text-amber-100 font-bold tabular-nums ${
                        todayInfo.isSupported ? 'truncate' : 'whitespace-normal leading-snug'
                      }`}
                    >
                      {todayInfo.isSupported
                        ? `${language === 'en' ? ENGLISH_DAYS[todayInfo.dayData.dayOfWeek] : todayInfo.dayData.marathiDayName} · ${todayInfo.dayData.tithi}`
                        : todayInfo.civilDateStr}
                    </p>
                  </div>
                  <p
                    className={`text-xs sm:text-sm font-black text-white mt-0.5 ${
                      todayInfo.isSupported
                        ? 'leading-tight truncate'
                        : 'leading-snug whitespace-normal break-words'
                    }`}
                  >
                    {todayOccasionText}
                  </p>
                </div>
              </div>
              {todayInfo.isSupported && (
                <span className="shrink-0 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/95 group-hover:bg-white text-orange-800 text-[11px] font-black shadow-xs whitespace-nowrap flex items-center gap-0.5 transition-colors">
                  <span>{t('viewDetails').replace('→', '').trim()}</span>
                  <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              )}
            </button>
          )}

          {/* Tab 1: Calendar View (Eager for instant startup) */}
          {activeTab === 'calendar' && (
            <CalendarView
              key={`cal-${storageRevision}`}
              currentYear={currentYear}
              currentMonth={currentMonth}
              onChangeYear={setCurrentYear}
              onChangeMonth={setCurrentMonth}
              onSelectDay={handleSelectDay}
              selectedDateStr={selectedDay?.date}
              todayInfoOverride={todayInfo}
            />
          )}

          {/* Tab 2–5: Lazy-loaded Views (prefetched on intent & idle for instant switching) */}
          <Suspense fallback={<TabLoadingFallback language={language} />}>
            {activeTab === 'festivals' && (
              <FestivalsView
                currentYear={currentYear}
                onChangeYear={setCurrentYear}
                onSelectDay={setSelectedDay}
              />
            )}

            {activeTab === 'saramrut' && (
              <GranthSangrahView
                key={`granth-${storageRevision}`}
                launchTarget={granthLaunchTarget}
                onLaunchHandled={() => setGranthLaunchTarget(null)}
              />
            )}

            {activeTab === 'nitya_seva' && (
              <NityaSevaView
                key={`seva-${storageRevision}-${sevaLaunchTarget?.key ?? 0}`}
                initialTab={sevaLaunchTarget?.tab ?? 'home'}
                launchDetail={sevaLaunchTarget?.detail}
                onOpenOfflineVault={() => setIsOfflineVaultOpen(true)}
              />
            )}

            {activeTab === 'muhurat_info' && (
              <MuhuratAndSevaMargView
                initialTab={kendraLaunchTab ?? (kendraOpenDonation ? 'donation' : 'home')}
                onInitialTabConsumed={() => {
                  setKendraLaunchTab(null);
                  handleClearKendraDonationFlag();
                }}
              />
            )}
          </Suspense>
          </div>

          {/* Compact Stationary Devotional Footer (outside keyed tab transition so it never jumps) */}
          <footer className="mt-4 pt-2.5 pb-1 border-t border-orange-200/60 text-center space-y-1">
            <p className="text-[11px] font-bold text-orange-950/80 leading-snug max-w-lg mx-auto px-1">
              {t('footerJaighosh')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10.5px] sm:text-[11px] text-amber-800 font-semibold leading-snug px-1">
              <span className="font-bold text-orange-900">
                {language === 'mr'
                  ? 'श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर'
                  : 'Shree Swami Samarth Seva Darbar, Jaysingpur'}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-orange-300">·</span>
              <a
                href={GURUPITH_INFO.mapShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-700 hover:text-orange-900 underline underline-offset-2 inline-flex items-center gap-1 font-bold whitespace-nowrap py-0.5"
              >
                <MapPin className="w-3 h-3 text-red-600 shrink-0" aria-hidden="true" />
                <span>{language === 'mr' ? 'मंदिर स्थान (Google Maps)' : 'Temple Location'}</span>
              </a>
              <span aria-hidden="true" className="text-orange-300">·</span>
              <a
                href={OFFICIAL_DARBAR_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-rose-700 hover:text-rose-900 underline underline-offset-2 inline-flex items-center gap-1 font-bold whitespace-nowrap py-0.5"
              >
                <svg
                  className="w-3 h-3 shrink-0"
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
                <span>Instagram</span>
              </a>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0 text-[10px] text-slate-500 leading-tight px-1">
              <span>{t('footerEdition')}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => setIsWhatsNewOpen(true)}
                className="text-orange-700 hover:text-orange-900 font-bold underline underline-offset-2 cursor-pointer tabular-nums whitespace-nowrap py-0.5"
              >
                {t('whatsNewFooterLink')} (v{LATEST_RELEASE.version})
              </button>
            </div>
          </footer>
        </div>
      </main>

      {/* Mobile-first Bottom Navigation Bar — pinned flex-none sibling (physically locked to viewport bottom) */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        onPrefetchTab={prefetchTabChunk}
      />

      {/* Day Details Modal */}
      <DayDetailsModal
        day={selectedDay}
        onClose={() => setSelectedDay(null)}
        onSelectNityaSevaTab={() => handleTabChange('nitya_seva')}
      />

      {/* Lazy-loaded Modals (mounted only when opened) */}
      <Suspense fallback={null}>
        {isSearchOpen && (
          <SearchModal
            isOpen={isSearchOpen}
            currentYear={currentYear}
            onClose={() => setIsSearchOpen(false)}
            onSelectDay={setSelectedDay}
            onSelectGranth={(granthId, sectionId, adhyayId) => {
              setGranthLaunchTarget({
                granthId,
                sectionId: sectionId ?? null,
                adhyayId: adhyayId ?? null,
                requestKey: Date.now(),
              });
              handleTabChange('saramrut');
            }}
            onSelectSevaTab={(tab, detail) => {
              setSevaLaunchTarget({ tab, detail, key: Date.now() });
              handleTabChange('nitya_seva');
            }}
            onSelectKendraTab={tab => {
              setKendraLaunchTab(tab);
              handleTabChange('muhurat_info');
            }}
          />
        )}

        {isNotificationOpen && (
          <NotificationModal
            isOpen={isNotificationOpen}
            onClose={() => setIsNotificationOpen(false)}
          />
        )}

        {isOfflineVaultOpen && (
          <OfflineVaultModal
            isOpen={isOfflineVaultOpen}
            onClose={() => setIsOfflineVaultOpen(false)}
          />
        )}

        {activeSevaReminder && (
          <MonthlySevaReminderModal
            reminder={activeSevaReminder}
            onDismiss={handleDismissSevaReminder}
            onContribute={handleContributeFromReminder}
          />
        )}
      </Suspense>

      {/* Calm Offline & 2G/3G Data-Saver Indicator */}
      <OfflineIndicator onOpenOfflineVault={() => setIsOfflineVaultOpen(true)} />

      {/* Compact What's New / App Updated OK Popup shown right after splash on new publish */}
      <WhatsNewModal
        isOpen={isWhatsNewOpen}
        onAcknowledge={handleAcknowledgeWhatsNew}
      />

      {/* Devotional Splash Screen featuring Jaysingpur Murti Photo */}
      {showSplash && <SplashScreen onFinish={handleSplashFinish} />}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
