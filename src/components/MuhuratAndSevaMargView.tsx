import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GURUPITH_INFO } from '../data/calendar2026Data';
import { DARBAR_ACK_CONSTANTS } from '../data/kendraData';
import { useLanguage } from '../context/LanguageContext';
import { useBackLayer } from '../utils/navigationStack';
import { TempleGalleryView } from './TempleGalleryView';
import { DonationView } from './kendra/DonationView';
import { KrupasindhuAbhyasikaView } from './kendra/KrupasindhuAbhyasikaView';
import { KendraSocialServiceView } from './kendra/KendraSocialServiceView';
import {
  OFFICIAL_DARBAR_INSTAGRAM_HANDLE,
  OFFICIAL_DARBAR_INSTAGRAM_URL,
  type KendraSocialServiceId,
} from '../data/kendraSocialServicesData';
import {
  MapPin,
  Phone,
  Clock,
  ExternalLink,
  Copy,
  Check,
  Video,
  Mail,
  HeartHandshake,
  BookOpen,
  Heart,
  Stethoscope,
  Home,
  UtensilsCrossed,
  Building2,
  Images,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react';

export type KendraViewId =
  | 'home'
  | 'donation'
  | 'abhyasika'
  | KendraSocialServiceId
  | 'gurupith'
  | 'gallery';
export type KendraTabId = KendraViewId;

export interface MuhuratAndSevaMargViewProps {
  initialTab?: KendraTabId;
  onInitialTabConsumed?: () => void;
}

function resolveInitialView(initialTab?: KendraTabId): KendraViewId {
  if (
    initialTab === 'donation' ||
    initialTab === 'abhyasika' ||
    initialTab === 'goseva' ||
    initialTab === 'arogya_mandir' ||
    initialTab === 'annachhatra_bhaktniwas' ||
    initialTab === 'rugn_annadan' ||
    initialTab === 'gurupith' ||
    initialTab === 'gallery'
  ) {
    return initialTab;
  }
  return 'home';
}

export const MuhuratAndSevaMargView: React.FC<MuhuratAndSevaMargViewProps> = ({
  initialTab = 'home',
  onInitialTabConsumed,
}) => {
  const { language, t } = useLanguage();
  const [activeView, setActiveView] = useState<KendraViewId>(() => resolveInitialView(initialTab));
  const [addressCopied, setAddressCopied] = useState(false);
  const homeScrollTopRef = useRef(0);

  const scrollKendraTop = useCallback(() => {
    const container = document.getElementById('app-scroll-container');
    if (container) {
      container.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const closeView = useCallback(() => {
    const restoreTop = homeScrollTopRef.current;
    setActiveView('home');
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        const container = document.getElementById('app-scroll-container');
        if (container) {
          container.scrollTo({ top: restoreTop, behavior: 'auto' });
        }
      });
    }
  }, []);

  const openView = useCallback(
    (next: KendraViewId) => {
      if (next === 'home') {
        closeView();
        return;
      }
      if (activeView === 'home' && typeof document !== 'undefined') {
        const container = document.getElementById('app-scroll-container');
        homeScrollTopRef.current = container ? container.scrollTop : 0;
      }
      setActiveView(next);
      scrollKendraTop();
    },
    [activeView, closeView, scrollKendraTop]
  );

  useBackLayer(activeView !== 'home', 'kendra-subview', 'subview', closeView);

  // Consume one-shot initialTab after mount so returning later lands cleanly on Kendra home.
  useEffect(() => {
    if (initialTab && initialTab !== 'home') {
      onInitialTabConsumed?.();
    }
  }, [initialTab, onInitialTabConsumed]);

  // Re-tapping the active Kendra bottom-nav button returns cleanly to the 8-service 2-column home screen.
  // Also allow direct navigation to the official Donation QR section when already mounted.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResetHome = () => {
      setActiveView('home');
      scrollKendraTop();
    };
    const handleOpenDonation = () => {
      setActiveView('donation');
      scrollKendraTop();
    };
    window.addEventListener('swami-kendra-reset-home', handleResetHome);
    window.addEventListener('swami-kendra-open-donation', handleOpenDonation);
    return () => {
      window.removeEventListener('swami-kendra-reset-home', handleResetHome);
      window.removeEventListener('swami-kendra-open-donation', handleOpenDonation);
    };
  }, [scrollKendraTop]);

  const handleCopyAddress = () => {
    const primaryContact = DARBAR_ACK_CONSTANTS.contacts[0];
    const darbarContact = DARBAR_ACK_CONSTANTS.contacts[1];
    void navigator.clipboard.writeText(
      `${GURUPITH_INFO.localKendra}\nपत्ता: ${GURUPITH_INFO.localKendraAddress}\nसंपर्क: ${primaryContact.nameMr} +91 ${primaryContact.phone} / +91 ${darbarContact.phone}\nईमेल: ${GURUPITH_INFO.email}\nInstagram: ${OFFICIAL_DARBAR_INSTAGRAM_URL}\nGoogle Maps: ${GURUPITH_INFO.mapShareUrl}\nDaily Online Seva Meet: ${GURUPITH_INFO.onlineSevaMeetUrl}`
    );
    setAddressCopied(true);
    setTimeout(() => setAddressCopied(false), 2500);
  };

  const serviceBlocks: Array<{
    id: Exclude<KendraViewId, 'home'>;
    indexLabel: string;
    titleMr: string;
    titleEn: string;
    descMr: string;
    descEn: string;
    metaMr: string;
    metaEn: string;
    icon: React.ReactNode;
    accentClass: string;
    featured?: boolean;
    wideClosing?: boolean;
  }> = [
    {
      id: 'donation',
      indexLabel: '01',
      titleMr: 'देणगी सेवा',
      titleEn: 'Donation Seva',
      descMr: 'अधिकृत देणगी QR, स्क्रीनशॉट वाचन आणि ऑन-डिव्हाइस PDF पोच.',
      descEn: 'Official donation QR, screenshot reading & on-device PDF receipt.',
      metaMr: 'ऑन-डिव्हाइस पोच',
      metaEn: 'On-device receipt',
      icon: <HeartHandshake className="w-7 h-7 text-white" aria-hidden="true" />,
      accentClass: 'bg-gradient-to-br from-orange-600 to-amber-600 shadow-sm',
      featured: true,
    },
    {
      id: 'abhyasika',
      indexLabel: '02',
      titleMr: 'कृपासिंधू अभ्यासिका',
      titleEn: 'Krupasindhu Abhyasika',
      descMr: 'विद्यार्थ्यांसाठी १००% मोफत, शांत व शिस्तबद्ध अभ्यास कक्ष — सुविधा आणि संपर्क क्रमांक.',
      descEn: '100% free, quiet study room for students with confirmed facilities and direct contacts.',
      metaMr: 'मोफत · ५ सुविधा',
      metaEn: 'Free · 5 facilities',
      icon: <BookOpen className="w-6 h-6 text-amber-800" aria-hidden="true" />,
      accentClass: 'bg-amber-100/80',
    },
    {
      id: 'goseva',
      indexLabel: '03',
      titleMr: 'गोसेवा',
      titleEn: 'Goseva',
      descMr: 'जयसिंगपूर येथील श्री स्वामी समर्थ गो सेवा संस्थेमार्फत गोवंश संवर्धन व करुणामय सेवा.',
      descEn: 'Compassionate cow care and stewardship through Shri Swami Samarth Go Seva Sanstha, Jaysingpur.',
      metaMr: 'गो सेवा संस्था',
      metaEn: 'Cow care seva',
      icon: <Heart className="w-6 h-6 text-amber-800" aria-hidden="true" />,
      accentClass: 'bg-amber-100/75',
    },
    {
      id: 'arogya_mandir',
      indexLabel: '04',
      titleMr: 'आरोग्य मंदिर',
      titleEn: 'Arogya Mandir',
      descMr: 'समाजासाठी परवडणाऱ्या दरात सेवाभावी वैद्यकीय सल्ला व आरोग्य मार्गदर्शन.',
      descEn: 'Compassionate, affordable medical consultations and guidance for the community.',
      metaMr: 'वैद्यकीय सल्ला',
      metaEn: 'Medical care',
      icon: <Stethoscope className="w-6 h-6 text-orange-700" aria-hidden="true" />,
      accentClass: 'bg-orange-100/75',
    },
    {
      id: 'annachhatra_bhaktniwas',
      indexLabel: '05',
      titleMr: 'अन्नछत्र व भक्तनिवास',
      titleEn: 'Annachhatra & Bhakt Niwas',
      descMr: 'भक्तांचे आतिथ्य, उत्सवातील महाप्रसाद आणि सेवाभावी अन्नदान उपक्रम.',
      descEn: 'Devotee hospitality, sacred Annadaan, and Mahaprasad during Darbar celebrations.',
      metaMr: 'अन्नदान व आतिथ्य',
      metaEn: 'Hospitality & Prasad',
      icon: <Home className="w-6 h-6 text-amber-800" aria-hidden="true" />,
      accentClass: 'bg-amber-100/80',
    },
    {
      id: 'rugn_annadan',
      indexLabel: '06',
      titleMr: 'रुग्ण अन्नदान सेवा',
      titleEn: 'Hospital Patient Food Seva',
      descMr: 'रुग्णालयातील रुग्ण व त्यांच्या नातेवाईकांसाठी मोफत सकाळ व संध्याकाळची सात्विक भोजन सेवा.',
      descEn: 'Free morning and evening vegetarian meals for hospital patients and their relatives.',
      metaMr: 'मोफत भोजन सेवा',
      metaEn: 'Free patient meals',
      icon: <UtensilsCrossed className="w-6 h-6 text-rose-700" aria-hidden="true" />,
      accentClass: 'bg-rose-100/75',
    },
    {
      id: 'gurupith',
      indexLabel: '07',
      titleMr: 'सेवा दरबार माहिती',
      titleEn: 'Seva Darbar Info',
      descMr: 'जयसिंगपूर सेवा दरबारचा पत्ता, आरती वेळापत्रक, संपर्क अधिकारी, गूगल मॅप व दैनिक ऑनलाइन सेवा.',
      descEn: 'Address, daily Aarti timings, Darbar contacts, Google Maps directions, and online Seva link.',
      metaMr: 'पत्ता · आरती · संपर्क',
      metaEn: 'Address · Aarti · Contact',
      icon: <Building2 className="w-6 h-6 text-orange-800" aria-hidden="true" />,
      accentClass: 'bg-orange-50',
    },
    {
      id: 'gallery',
      indexLabel: '08',
      titleMr: 'दरबार दर्शन गॅलरी',
      titleEn: 'Photo Gallery',
      descMr: 'जयसिंगपूर श्री स्वामी समर्थ सेवा दरबारमधील मूर्ती व उत्सवांची दर्शन छायाचित्रे.',
      descEn: 'View and download darshan photographs from Shri Swami Samarth Seva Darbar, Jaysingpur.',
      metaMr: 'दर्शन छायाचित्रे',
      metaEn: 'Darshan photos',
      icon: <Images className="w-6 h-6 text-rose-700" aria-hidden="true" />,
      accentClass: 'bg-rose-100/70',
      wideClosing: true,
    },
  ];

  const activeMeta = serviceBlocks.find(b => b.id === activeView);

  return (
    <div className="space-y-4 max-w-full">
      {/* 8-Service Symmetrical 2-Column Kendra Grid */}
      {activeView === 'home' ? (
        <div key="kendra-home" className="space-y-4 nav-transition-fade">
          <section className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70 border border-orange-200/60 shadow-[0_2px_14px_-6px_rgba(154,52,18,0.12)] px-4 py-4 sm:px-6 sm:py-5">
            <p className="text-[11px] font-bold text-orange-700 tracking-wide">
              {language === 'mr'
                ? '॥ श्री स्वामी समर्थ ॥ · जयसिंगपूर सेवा दरबार'
                : 'Shree Swami Samarth · Jaysingpur Seva Darbar'}
            </p>
            <h1 className="text-lg sm:text-2xl font-black text-orange-950 leading-snug mt-0.5 [text-wrap:balance]">
              {language === 'mr' ? 'सेवा केंद्र विभाग' : 'Kendra Services'}
            </h1>
          </section>

          <nav
            aria-label={language === 'mr' ? 'केंद्र सेवा विभाग' : 'Kendra services'}
            className="grid grid-cols-2 gap-3 sm:gap-4"
          >
            {serviceBlocks.map(block => {
              const isFeatured = Boolean(block.featured);
              const isWideClosing = Boolean(block.wideClosing);
              return (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => openView(block.id)}
                  className={`group w-full h-full text-left rounded-2xl sm:rounded-3xl transition-all duration-150 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    isFeatured
                      ? 'col-span-2 p-4 sm:p-6 bg-gradient-to-r from-amber-50 via-white to-orange-50/90 border border-orange-300/80 hover:border-orange-400 shadow-[0_6px_22px_-12px_rgba(194,65,12,0.28)] hover:shadow-[0_12px_28px_-12px_rgba(194,65,12,0.34)] flex items-center gap-4 sm:gap-5'
                      : isWideClosing
                        ? 'col-span-2 p-4 sm:p-5 bg-white border border-orange-200/60 hover:border-orange-300 shadow-[0_2px_12px_-6px_rgba(154,52,18,0.1)] hover:shadow-[0_10px_24px_-12px_rgba(154,52,18,0.2)] flex items-center gap-3.5 sm:gap-4'
                        : 'p-4 sm:p-5 bg-white border border-orange-200/60 hover:border-orange-300 shadow-[0_2px_12px_-6px_rgba(154,52,18,0.1)] hover:shadow-[0_10px_24px_-12px_rgba(154,52,18,0.2)] flex flex-col justify-between gap-4'
                  }`}
                >
                  {isFeatured ? (
                    <>
                      <div
                        className={`w-13 h-13 sm:w-15 sm:h-15 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${block.accentClass}`}
                      >
                        {block.icon}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="text-base sm:text-lg font-black text-orange-950 leading-snug [text-wrap:balance]">
                          {language === 'mr' ? block.titleMr : block.titleEn}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 leading-snug">
                          {language === 'mr' ? block.descMr : block.descEn}
                        </p>
                      </div>
                      <span className="w-10 h-10 rounded-full bg-orange-600 group-hover:bg-orange-700 text-white flex items-center justify-center shrink-0 shadow-xs transition-colors">
                        <ChevronRight className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </>
                  ) : isWideClosing ? (
                    <>
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${block.accentClass}`}
                      >
                        {block.icon}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <h2 className="text-sm sm:text-base font-black text-orange-950 leading-snug [text-wrap:balance]">
                          {language === 'mr' ? block.titleMr : block.titleEn}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500 leading-snug tabular-nums">
                          {block.indexLabel} · {language === 'mr' ? block.metaMr : block.metaEn}
                        </p>
                      </div>
                      <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-orange-50 group-hover:bg-orange-600 text-orange-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2 w-full">
                        <div
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${block.accentClass}`}
                        >
                          {block.icon}
                        </div>
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-orange-50 group-hover:bg-orange-600 text-orange-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <h2 className="text-sm sm:text-base font-black text-orange-950 leading-snug [text-wrap:balance]">
                          {language === 'mr' ? block.titleMr : block.titleEn}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500 leading-snug tabular-nums">
                          {block.indexLabel} · {language === 'mr' ? block.metaMr : block.metaEn}
                        </p>
                      </div>
                    </>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        /* Focused Sub-View with Easy Return-to-Kendra Header */
        <div key={activeView} className="space-y-3.5 sm:space-y-4 nav-transition-fade">
          <div className="rounded-2xl bg-white border border-orange-200/80 shadow-xs px-3 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openView('home')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 border border-orange-200 text-xs sm:text-sm font-extrabold inline-flex flex-nowrap items-center gap-2 cursor-pointer transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{language === 'mr' ? 'केंद्रामध्ये परत जा' : 'Back to Kendra'}</span>
            </button>

            {activeMeta && (
              <p className="text-xs sm:text-sm font-black text-orange-950 min-w-0 px-1 leading-snug">
                {language === 'mr' ? activeMeta.titleMr : activeMeta.titleEn}
              </p>
            )}
          </div>

          {/* 1. Online Donation Seva */}
          {activeView === 'donation' && <DonationView />}

          {/* 2. Krupasindhu Abhyasika */}
          {activeView === 'abhyasika' && <KrupasindhuAbhyasikaView />}

          {/* 3–6. Social Seva Initiatives */}
          {(activeView === 'goseva' ||
            activeView === 'arogya_mandir' ||
            activeView === 'annachhatra_bhaktniwas' ||
            activeView === 'rugn_annadan') && (
            <KendraSocialServiceView serviceId={activeView} />
          )}

          {/* 7. Jaysingpur Seva Darbar Info */}
          {activeView === 'gurupith' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/80 shadow-xs p-4 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-start gap-3 pb-3 border-b border-orange-100">
                    <div className="w-12 h-12 rounded-2xl p-0.5 bg-gradient-to-tr from-amber-300 via-orange-400 to-yellow-200 ring-2 ring-orange-200 shrink-0 overflow-hidden">
                      <img
                        src="/pwa-192x192.png"
                        alt="श्री स्वामी समर्थ"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-orange-700">
                        {language === 'mr' ? 'सेवा दरबार / सेवा केंद्र' : 'Seva Darbar / Seva Kendra'}
                      </p>
                      <h2 className="text-base sm:text-lg font-black text-orange-950 leading-snug">
                        {language === 'mr' ? GURUPITH_INFO.localKendra : GURUPITH_INFO.localKendraEn}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                    <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 flex-1 leading-relaxed">
                      <strong className="text-orange-950">{language === 'mr' ? 'पत्ता: ' : 'Address: '}</strong>
                      <span>
                        {language === 'mr' ? GURUPITH_INFO.localKendraAddress : GURUPITH_INFO.localKendraAddressEn}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-orange-950">
                      {language === 'mr' ? 'संपर्क अधिकारी' : 'Contacts'}
                    </p>
                    <div className="divide-y divide-orange-100 border-t border-b border-orange-100">
                      {DARBAR_ACK_CONSTANTS.contacts.map(contact => (
                        <a
                          key={contact.phone}
                          href={contact.telHref}
                          className="min-h-[56px] flex items-center justify-between gap-2 py-2.5 hover:bg-orange-50/50 transition w-full min-w-0 px-1 rounded-lg"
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
                  </div>

                  <div className="space-y-2.5 text-xs sm:text-sm">
                    <a
                      href={OFFICIAL_DARBAR_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-orange-50/70 hover:bg-orange-100/70 border border-orange-200/70 transition"
                    >
                      <span className="font-bold text-orange-950 truncate">
                        Instagram · {OFFICIAL_DARBAR_INSTAGRAM_HANDLE}
                      </span>
                      <ExternalLink className="w-4 h-4 text-orange-700 shrink-0" aria-hidden="true" />
                    </a>

                    <div className="flex items-start gap-2.5 text-slate-700">
                      <Mail className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <a
                        href={`mailto:${GURUPITH_INFO.email}`}
                        className="text-orange-800 font-bold hover:underline break-all text-xs sm:text-sm"
                      >
                        {GURUPITH_INFO.email}
                      </a>
                    </div>

                    <div className="flex items-start gap-2.5 text-slate-700">
                      <Clock className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="text-xs sm:text-sm leading-relaxed">
                        <strong className="text-orange-950">{language === 'mr' ? 'दर्शन वेळ: ' : 'Darshan: '}</strong>
                        <span>
                          {language === 'mr'
                            ? GURUPITH_INFO.darshanTimings
                            : GURUPITH_INFO.darshanTimingsEn || GURUPITH_INFO.darshanTimings}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-orange-100">
                  <a
                    href={GURUPITH_INFO.mapShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 text-center leading-snug transition shadow-xs"
                  >
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{language === 'mr' ? 'गूगल मॅपवर मार्ग' : 'Open Google Maps'}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 font-bold text-xs border border-orange-200 flex items-center justify-center gap-1.5 text-center leading-snug transition cursor-pointer"
                  >
                    {addressCopied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span className="text-emerald-800">{t('addressCopied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-orange-700 shrink-0" aria-hidden="true" />
                        <span>{t('copyAddress')}</span>
                      </>
                    )}
                  </button>
                </div>
              </section>

              <div className="flex flex-col gap-4">
                <section className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-orange-700 via-orange-600 to-amber-600 text-white p-5 shadow-xs space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                      <Video className="w-5 h-5 text-amber-100" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm sm:text-base font-black text-white leading-snug">
                        {t('onlineSevaTitle')}
                      </h3>
                      <p className="text-xs text-amber-50/95 mt-1 leading-relaxed">
                        {t('onlineSevaDesc')}
                      </p>
                    </div>
                  </div>
                  <a
                    href={GURUPITH_INFO.onlineSevaMeetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white hover:bg-amber-50 text-orange-900 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-xs"
                  >
                    <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t('joinOnlineMeet')}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </section>

                <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/80 shadow-xs p-4 sm:p-5 space-y-3 flex-1">
                  <h3 className="font-black text-orange-950 text-sm sm:text-base flex items-center gap-2 pb-2 border-b border-orange-100">
                    <Clock className="w-4 h-4 text-orange-600" aria-hidden="true" />
                    <span>{t('aartiScheduleTitle')}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {GURUPITH_INFO.aartiTimings.map((a, i) => (
                      <div key={i} className="p-3 rounded-xl bg-orange-50/70 border border-orange-100">
                        <strong className="text-orange-950 block text-xs sm:text-sm leading-snug">
                          {language === 'mr' ? a.nameMr : a.nameEn}
                        </strong>
                        <span className="text-orange-800 font-bold block text-xs mt-1 tabular-nums">
                          {language === 'mr' ? a.timeMr : a.timeEn}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* 8. Temple Darshan Photo Gallery */}
          {activeView === 'gallery' && <TempleGalleryView />}
        </div>
      )}
    </div>
  );
};
