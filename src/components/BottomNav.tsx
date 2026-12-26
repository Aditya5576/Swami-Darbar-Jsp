import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  PanchangCalendarIcon,
  SacredDiyaIcon,
  SacredPothiIcon,
  TempleBellIcon,
  TempleIcon,
} from './icons/DevotionalIcons';

export type MainTabType = 'calendar' | 'festivals' | 'saramrut' | 'nitya_seva' | 'muhurat_info';

interface BottomNavProps {
  activeTab: MainTabType;
  onChangeTab: (tab: MainTabType) => void;
  onPrefetchTab?: (tab: MainTabType) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  onPrefetchTab,
}) => {
  const { t } = useLanguage();

  const tabs = [
    {
      id: 'calendar' as MainTabType,
      label: t('navCalendar'),
      icon: PanchangCalendarIcon,
    },
    {
      id: 'festivals' as MainTabType,
      label: t('navFestivals'),
      icon: TempleBellIcon,
    },
    {
      id: 'saramrut' as MainTabType,
      label: t('navSaramrut'),
      icon: SacredPothiIcon,
    },
    {
      id: 'nitya_seva' as MainTabType,
      label: t('navSeva'),
      icon: SacredDiyaIcon,
    },
    {
      id: 'muhurat_info' as MainTabType,
      label: t('navGurupith'),
      icon: TempleIcon,
    },
  ];

  const activeIndex = Math.max(
    0,
    tabs.findIndex(tab => tab.id === activeTab)
  );

  return (
    <nav
      id="app-bottom-nav"
      aria-label="Bottom Navigation"
      className="relative shrink-0 z-30 bg-white/[0.98] border-t border-orange-200/80 shadow-[0_-4px_16px_-6px_rgba(124,45,18,0.12)] pb-[env(safe-area-inset-bottom)] pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))]"
    >
      <div className="relative max-w-lg md:max-w-2xl mx-auto px-1 py-1 sm:py-1.5">
        {/* Smooth GPU-translated sliding active pill + subtle saffron top accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 right-1"
        >
          <div
            className="h-full w-1/5 px-0.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform"
            style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
          >
            <div className="relative h-full w-full rounded-2xl bg-gradient-to-b from-orange-100/95 to-amber-50/90 ring-1 ring-orange-200/85 overflow-hidden">
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-b-full bg-gradient-to-r from-orange-600 to-amber-500" />
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-5 gap-0.5">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChangeTab(tab.id)}
                onPointerEnter={() => onPrefetchTab?.(tab.id)}
                onTouchStart={() => onPrefetchTab?.(tab.id)}
                onFocus={() => onPrefetchTab?.(tab.id)}
                className={`min-h-[54px] sm:min-h-[56px] min-w-0 flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl transition-colors duration-150 active:scale-[0.96] motion-reduce:transition-none cursor-pointer touch-manipulation ${
                  isActive
                    ? 'text-orange-800 font-extrabold'
                    : 'text-slate-500 hover:text-orange-900 font-medium'
                }`}
              >
                <span
                  className={`flex items-center justify-center p-1 rounded-xl transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isActive ? '-translate-y-0.5 text-orange-700' : 'translate-y-0'
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    className={`w-[21px] h-[21px] sm:w-[22px] sm:h-[22px] ${
                      isActive ? 'text-orange-700' : ''
                    }`}
                  />
                </span>
                <span className="text-[10px] sm:text-[11px] leading-[1.15] mt-0.5 max-w-full text-center tracking-[-0.01em] break-words">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
