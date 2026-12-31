import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NITYA_SEVA_DATA } from '../data/calendar2026Data';
import { templeSound } from '../utils/audioChime';
import { useLanguage } from '../context/LanguageContext';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useBackLayer } from '../utils/navigationStack';
import { scrollContainerInstant } from '../utils/scrollNav';
import { SwamiVideosView } from './SwamiVideosView';
import { StotraSangrahView } from './StotraSangrahView';
import { DevotionalDocumentReader } from './DevotionalDocumentReader';
import { DARBAR_AARTI_DOCUMENTS, DevotionalDocumentItem } from '../data/darbarAartiData';
import { DARBAR_CHARAN_SEVA_DOCUMENT } from '../data/darbarCharanSevaData';
import { MantraVibhagReader } from './MantraVibhagReader';
import { RudrakshaJapaMala } from './RudrakshaJapaMala';
import { OfflineMediaPlayer } from './OfflineMediaPlayer';
import {
  OfflineMediaRecord,
  TARAK_MANTRA_MEDIA_ID,
  formatOfflineVaultError,
  getOfflineMedia,
  saveOfflineMedia,
  subscribeVaultChanges,
  validateMediaFile,
} from '../utils/offlineMediaStore';
import {
  MAX_JAPA_BEADS,
  StorageWriteResult,
  computeJapaIncrement,
  computeJapaUndo,
  formatCompletedMalasLabel,
  formatJapaNumber,
  loadJapaFeedbackPrefs,
  loadJapaProgress,
  persistJapaTransitionAtomic,
  saveJapaFeedbackPrefs,
} from '../utils/japaStorage';
import {
  Volume2,
  RotateCcw,
  Award,
  CheckCircle2,
  Play,
  Pause,
  ExternalLink,
  Music,
  Upload,
  HardDrive,
  WifiOff,
  Gauge,
  ChevronRight,
  ArrowLeft,
  Undo2,
  Vibrate,
} from 'lucide-react';
import {
  GuruCharanIcon,
  OmSymbolIcon,
  PanchartiIcon,
  RudrakshaMalaIcon,
  SacredPothiIcon,
  SwamiPadukaIcon,
  TaalManjiraIcon,
} from './icons/DevotionalIcons';

export type NityaSevaViewId =
  | 'home'
  | 'japa'
  | 'tarak_mantra'
  | 'stotra_sangrah'
  | 'mantra_vibhag'
  | 'bhajan_videos'
  | 'aarti'
  | 'charan_seva';

export interface SevaLaunchDetail {
  stotraId?: string;
  mantraId?: string;
  aartiDocId?: string;
  aartiSectionIndex?: number;
}

interface NityaSevaViewProps {
  onOpenOfflineVault?: () => void;
  initialTab?: NityaSevaViewId;
  launchDetail?: SevaLaunchDetail;
}

export const NityaSevaView: React.FC<NityaSevaViewProps> = ({
  onOpenOfflineVault,
  initialTab = 'home',
  launchDetail,
}) => {
  const { language, t } = useLanguage();
  const network = useNetworkStatus();
  const [activeTab, setActiveTab] = useState<NityaSevaViewId>(initialTab);

  // Japa Mala State (safely initialized without mutating/resetting existing storage)
  const [initialJapa] = useState(() => loadJapaProgress());
  const [japaCount, setJapaCount] = useState(initialJapa.japaCount);
  const [totalMalas, setTotalMalas] = useState(initialJapa.totalMalas);
  // Refs ensure rapid multi-taps never drop a single count due to stale closures
  const japaCountRef = useRef(initialJapa.japaCount);
  const totalMalasRef = useRef(initialJapa.totalMalas);
  const lastCompletedUndoRef = useRef(false);
  const celebrationTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const [lastCompletedUndoable, setLastCompletedUndoable] = useState(false);
  const [beadPulseCount, setBeadPulseCount] = useState(0);
  const [feedbackPrefs, setFeedbackPrefs] = useState(() => loadJapaFeedbackPrefs());

  const [japaStorageWarning, setJapaStorageWarning] = useState<string | null>(() => {
    if (!initialJapa.storageAvailable) {
      return language === 'mr'
        ? 'डिव्हाइस स्टोरेज उपलब्ध नाही — जप संख्या फक्त या सेशनसाठी राहील.'
        : 'Device storage unavailable — Japa count is temporary for this session.';
    }
    return null;
  });
  const [showCelebration, setShowCelebration] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  const homeScrollTopRef = useRef(0);

  const scrollSevaTop = useCallback(() => {
    scrollContainerInstant(0);
  }, []);

  const closeSevaView = useCallback(() => {
    const restoreTop = homeScrollTopRef.current;
    setActiveTab('home');
    setShowResetConfirm(false);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        scrollContainerInstant(restoreTop);
      });
    }
  }, []);

  const openSevaView = useCallback(
    (next: NityaSevaViewId) => {
      if (next === 'home') {
        closeSevaView();
        return;
      }
      if (activeTab === 'home' && typeof document !== 'undefined') {
        const container = document.getElementById('app-scroll-container');
        homeScrollTopRef.current = container ? container.scrollTop : 0;
      }
      setActiveTab(next);
      setShowResetConfirm(false);
      scrollSevaTop();
    },
    [activeTab, closeSevaView, scrollSevaTop]
  );

  useBackLayer(activeTab !== 'home', 'nitya-seva-subview', 'subview', closeSevaView);

  // Re-tapping the active Nitya Seva bottom-nav button returns cleanly to the Seva Home grid.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResetHome = () => {
      setActiveTab('home');
      setShowResetConfirm(false);
      scrollSevaTop();
    };
    window.addEventListener('swami-nitya-seva-reset-home', handleResetHome);
    return () => window.removeEventListener('swami-nitya-seva-reset-home', handleResetHome);
  }, [scrollSevaTop]);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Tarak Mantra YouTube + Offline Vault Audio/Song Player State
  const [isPlayingTarak, setIsPlayingTarak] = useState(false);
  const [tarakOfflineRecord, setTarakOfflineRecord] = useState<OfflineMediaRecord | null>(null);
  const [preferTarakYouTube, setPreferTarakYouTube] = useState(false);
  const [tarakYouTubeLoaded, setTarakYouTubeLoaded] = useState(false);
  const [tarakSaveFeedback, setTarakSaveFeedback] = useState<string | null>(null);
  const tarakIframeRef = useRef<HTMLIFrameElement>(null);
  const tarakFileInputRef = useRef<HTMLInputElement>(null);

  const loadTarakOfflineRecord = useCallback(async () => {
    const rec = await getOfflineMedia(TARAK_MANTRA_MEDIA_ID);
    setTarakOfflineRecord(rec);
  }, []);

  useEffect(() => {
    loadTarakOfflineRecord();
    return subscribeVaultChanges(() => {
      loadTarakOfflineRecord();
    });
  }, [loadTarakOfflineRecord]);

  const handleSaveTarakOffline = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateMediaFile(file);
    if (!check.valid) {
      setTarakSaveFeedback(language === 'mr' ? check.errorMr || 'अवैध फाईल' : check.errorEn || 'Invalid file');
      window.setTimeout(() => setTarakSaveFeedback(null), 4000);
      return;
    }
    try {
      await saveOfflineMedia(
        TARAK_MANTRA_MEDIA_ID,
        language === 'mr' ? 'संपूर्ण तारक मंत्र - श्री स्वामी समर्थ' : 'Complete Tarak Mantra - Suvarna Bhakti',
        file
      );
      setPreferTarakYouTube(false);
      await loadTarakOfflineRecord();
      setTarakSaveFeedback(
        language === 'mr'
          ? 'तारक मंत्र ऑफलाईन वॉल्टमध्ये सुरक्षित सेव्ह झाला!'
          : 'Tarak Mantra saved to Offline Vault! Ready without internet.'
      );
      window.setTimeout(() => setTarakSaveFeedback(null), 4000);
    } catch (err) {
      setTarakSaveFeedback(formatOfflineVaultError(err, language));
      window.setTimeout(() => setTarakSaveFeedback(null), 5000);
    } finally {
      if (tarakFileInputRef.current) tarakFileInputRef.current.value = '';
    }
  };

  const handleToggleTarakSong = () => {
    if (!tarakIframeRef.current || !tarakIframeRef.current.contentWindow) return;
    if (!isPlayingTarak) {
      tarakIframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        '*'
      );
      setIsPlayingTarak(true);
    } else {
      tarakIframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
        '*'
      );
      setIsPlayingTarak(false);
    }
  };

  const formatStorageWarning = useCallback(
    (res: StorageWriteResult): string => {
      if (res.errorType === 'quota') {
        return language === 'mr'
          ? 'डिव्हाइस स्टोरेज भरले आहे — जप संख्या सेव्ह करता आली नाही.'
          : 'Device storage is full — Japa progress could not be saved.';
      }
      return language === 'mr'
        ? 'डिव्हाइस स्टोरेज उपलब्ध नाही — बदल सेव्ह होऊ शकले नाहीत.'
        : 'Device storage unavailable — changes could not be saved.';
    },
    [language]
  );

  const showTemporaryFeedback = (msg: string, durationMs = 3000) => {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    setResetFeedback(msg);
    feedbackTimerRef.current = window.setTimeout(() => {
      setResetFeedback(null);
      feedbackTimerRef.current = null;
    }, durationMs);
  };

  const toggleVibratePref = () => {
    setFeedbackPrefs(prev => {
      const next = { vibrate: !prev.vibrate };
      saveJapaFeedbackPrefs(next);
      return next;
    });
  };

  const handleBeadClick = () => {
    const prev = { japaCount: japaCountRef.current, totalMalas: totalMalasRef.current };
    const next = computeJapaIncrement(prev.japaCount, prev.totalMalas);

    // 1. Persist atomically across legacy keys + recovery journal so partial failures
    //    never lose or duplicate completed malas.
    const tx = persistJapaTransitionAtomic(prev, {
      japaCount: next.japaCount,
      totalMalas: next.totalMalas,
    });

    // When storage is genuinely unavailable (e.g., private browsing), keep session-only counting;
    // when a real partial/quota write rolls back disk state on a mala boundary, keep UI aligned
    // with the safely persisted state so subsequent taps cannot silently overwrite or lose a mala.
    const rollbackUiOnBoundary = !tx.ok && tx.rolledBack && tx.errorType !== 'unavailable' && next.completedMala;
    const effectiveCount = rollbackUiOnBoundary ? tx.state.japaCount : next.japaCount;
    const effectiveMalas = rollbackUiOnBoundary ? tx.state.totalMalas : next.totalMalas;
    const effectiveCompleted = next.completedMala && !rollbackUiOnBoundary;
    const effectiveUndoable = rollbackUiOnBoundary ? false : next.lastCompletedMalaUndoable;

    japaCountRef.current = effectiveCount;
    totalMalasRef.current = effectiveMalas;
    lastCompletedUndoRef.current = effectiveUndoable;
    setJapaCount(effectiveCount);
    setTotalMalas(effectiveMalas);
    setLastCompletedUndoable(effectiveUndoable);
    if (!rollbackUiOnBoundary) {
      setBeadPulseCount(k => k + 1);
    }
    setShowResetConfirm(false);
    setJapaStorageWarning(
      tx.ok ? null : formatStorageWarning({ ok: false, errorType: tx.errorType })
    );

    // 2. Optional non-blocking haptic feedback (sound removed from Japa Mala)
    if (effectiveCompleted) {
      if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
      setShowCelebration(true);
      celebrationTimerRef.current = window.setTimeout(() => {
        setShowCelebration(false);
        celebrationTimerRef.current = null;
      }, 5000);

      try {
        if (feedbackPrefs.vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([45, 50, 75]);
        }
      } catch {}
    } else if (!rollbackUiOnBoundary) {
      try {
        if (feedbackPrefs.vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(15);
        }
      } catch {}
    }
  };

  const handleUndoBead = () => {
    const prev = { japaCount: japaCountRef.current, totalMalas: totalMalasRef.current };
    const res = computeJapaUndo(prev.japaCount, prev.totalMalas, lastCompletedUndoRef.current);
    if (!res.applied) return;

    const tx = persistJapaTransitionAtomic(prev, {
      japaCount: res.japaCount,
      totalMalas: res.totalMalas,
    });
    const rollbackUiOnBoundary = !tx.ok && tx.rolledBack && tx.errorType !== 'unavailable' && res.revertedMala;
    if (rollbackUiOnBoundary) {
      setJapaStorageWarning(formatStorageWarning({ ok: false, errorType: tx.errorType }));
      showTemporaryFeedback(
        language === 'mr'
          ? 'स्टोरेज त्रुटीमुळे माळ पूर्ववत करता आली नाही — सुरक्षित स्थिती कायम आहे.'
          : 'Could not undo mala due to a storage error — saved count remains intact.',
        3000
      );
      return;
    }

    japaCountRef.current = res.japaCount;
    totalMalasRef.current = res.totalMalas;
    lastCompletedUndoRef.current = res.lastCompletedMalaUndoable;
    setJapaCount(res.japaCount);
    setTotalMalas(res.totalMalas);
    setLastCompletedUndoable(res.lastCompletedMalaUndoable);

    if (res.revertedMala) {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
      setShowCelebration(false);
    }

    setJapaStorageWarning(
      tx.ok ? null : formatStorageWarning({ ok: false, errorType: tx.errorType })
    );

    showTemporaryFeedback(
      res.revertedMala
        ? language === 'mr'
          ? '१०८ वा जप पूर्ववत केला — १०७ वर परत आले.'
          : 'Undid 108th chant — back to 107.'
        : language === 'mr'
        ? 'शेवटचा १ जप पूर्ववत केला.'
        : 'Undid last bead tap.',
      2400
    );
  };

  const handleExecuteReset = (resetAll = false) => {
    const prev = { japaCount: japaCountRef.current, totalMalas: totalMalasRef.current };
    const next = { japaCount: 0, totalMalas: resetAll ? 0 : prev.totalMalas };
    const tx = persistJapaTransitionAtomic(prev, next);
    setShowResetConfirm(false);

    if (!tx.ok && tx.rolledBack && tx.errorType !== 'unavailable' && resetAll) {
      setJapaStorageWarning(formatStorageWarning({ ok: false, errorType: tx.errorType }));
      showTemporaryFeedback(
        language === 'mr'
          ? 'स्टोरेज त्रुटीमुळे रिसेट होऊ शकले नाही — तुमची माळ संख्या सुरक्षित आहे.'
          : 'Could not reset due to a storage error — your saved malas remain intact.',
        3500
      );
      return;
    }

    japaCountRef.current = next.japaCount;
    totalMalasRef.current = next.totalMalas;
    lastCompletedUndoRef.current = false;
    setJapaCount(next.japaCount);
    setTotalMalas(next.totalMalas);
    setLastCompletedUndoable(false);
    setShowCelebration(false);

    if (!tx.ok) {
      setJapaStorageWarning(formatStorageWarning({ ok: false, errorType: tx.errorType }));
      showTemporaryFeedback(
        language === 'mr'
          ? 'स्क्रीनवरील संख्या ० झाली, पण डिव्हाइस स्टोरेजमध्ये सेव्ह होऊ शकली नाही.'
          : 'Counter reset on screen, but could not be saved to device storage.',
        3500
      );
    } else {
      setJapaStorageWarning(null);
      showTemporaryFeedback(
        language === 'mr'
          ? resetAll
            ? 'जपमाळ व सर्व माळा रिसेट झाल्या!'
            : 'जप संख्या ० वर रिसेट झाली!'
          : resetAll
          ? 'Japa count and all malas reset to 0!'
          : 'Japa count reset to 0!',
        3500
      );
    }
  };

  const progressPercentage = Math.round((japaCount / 108) * 100);

  const selectedSeva = NITYA_SEVA_DATA.find(item => {
    if (activeTab === 'tarak_mantra') return item.category === 'tarak_mantra';
    if (activeTab === 'aarti') return item.category === 'aarti';
    return item.category === 'japa';
  }) || NITYA_SEVA_DATA[0];

  const existingAartiItem = NITYA_SEVA_DATA.find(item => item.category === 'aarti');
  const allAartiDocuments: DevotionalDocumentItem[] = [
    ...(existingAartiItem
      ? [
          {
            id: existingAartiItem.id,
            titleMr: existingAartiItem.title,
            titleEn: existingAartiItem.titleEn,
            subtitleMr: existingAartiItem.subtitle,
            subtitleEn: existingAartiItem.subtitle,
            timingLabelMr: existingAartiItem.duration,
            timingLabelEn: '4 min · Main Aarti',
            sections: [{ verses: existingAartiItem.textMr.split('\n\n') }],
          },
        ]
      : []),
    ...DARBAR_AARTI_DOCUMENTS,
  ];

  const canUndo = japaCount > 0 || (lastCompletedUndoable && totalMalas > 0);
  const beadsCompletedInQuarter = Math.floor(japaCount / 27);
  const completedMalasText = formatCompletedMalasLabel(totalMalas, language);
  const formattedJapaCount = formatJapaNumber(japaCount, language);
  const formattedTarget108 = formatJapaNumber(MAX_JAPA_BEADS, language);

  const sevaBlocks: Array<{
    id: Exclude<NityaSevaViewId, 'home'>;
    indexLabel: string;
    titleMr: string;
    titleEn: string;
    metaMr: string;
    metaEn: string;
    icon: React.ReactNode;
    accentClass: string;
    featured?: boolean;
  }> = [
    {
      id: 'japa',
      indexLabel: '01',
      titleMr: '१०८ जपमाळ',
      titleEn: '108 Japa Mala',
      metaMr: `${japaCount}/108 · ${formatCompletedMalasLabel(totalMalas, 'mr').fullText}`,
      metaEn: `${japaCount}/108 · ${formatCompletedMalasLabel(totalMalas, 'en').fullText}`,
      icon: <RudrakshaMalaIcon className="w-6 h-6 text-orange-700" aria-hidden="true" />,
      accentClass: 'bg-orange-100/85',
      featured: true,
    },
    {
      id: 'stotra_sangrah',
      indexLabel: '02',
      titleMr: 'स्तोत्र संग्रह',
      titleEn: 'Stotra Sangrah',
      metaMr: '२५ दिव्य स्तोत्रे',
      metaEn: '25 sacred texts',
      icon: <SacredPothiIcon className="w-6 h-6 text-amber-800" aria-hidden="true" />,
      accentClass: 'bg-amber-100/80',
    },
    {
      id: 'mantra_vibhag',
      indexLabel: '03',
      titleMr: 'मंत्र विभाग',
      titleEn: 'Mantra Vibhag',
      metaMr: '४९ मूळ मंत्र',
      metaEn: '49 sacred mantras',
      icon: <OmSymbolIcon className="w-6 h-6 text-orange-700" aria-hidden="true" />,
      accentClass: 'bg-orange-100/75',
    },
    {
      id: 'tarak_mantra',
      indexLabel: '04',
      titleMr: 'तारक मंत्र',
      titleEn: 'Tarak Mantra',
      metaMr: 'ऑडिओ व पठण',
      metaEn: 'Audio & lyrics',
      icon: <SwamiPadukaIcon className="w-6 h-6 text-orange-800" aria-hidden="true" />,
      accentClass: 'bg-orange-50',
    },
    {
      id: 'aarti',
      indexLabel: '05',
      titleMr: 'आरती संग्रह',
      titleEn: 'Aarti Sangrah',
      metaMr: 'भूपाळी · आरत्या · नैवेद्य',
      metaEn: 'Bhupali · Daily Aartis',
      icon: <PanchartiIcon className="w-6 h-6 text-amber-700" aria-hidden="true" />,
      accentClass: 'bg-amber-100/75',
    },
    {
      id: 'charan_seva',
      indexLabel: '06',
      titleMr: 'चरण सेवा',
      titleEn: 'Charan Seva',
      metaMr: 'प्रदक्षिणा · पादुकाष्टक',
      metaEn: 'Pradakshina · Padukashtak',
      icon: <GuruCharanIcon className="w-6 h-6 text-orange-800" aria-hidden="true" />,
      accentClass: 'bg-amber-100/80',
    },
    {
      id: 'bhajan_videos',
      indexLabel: '07',
      titleMr: 'स्वामी भजने',
      titleEn: 'Swami Bhajans',
      metaMr: 'भक्तिगीते व व्हिडिओ',
      metaEn: 'Songs & videos',
      icon: <TaalManjiraIcon className="w-6 h-6 text-rose-700" aria-hidden="true" />,
      accentClass: 'bg-rose-100/70',
    },
  ];

  const activeMeta = sevaBlocks.find(b => b.id === activeTab);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {activeTab === 'home' ? (
        <div key="seva-home" className="space-y-4 nav-transition-fade">
          <section className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70 border border-orange-200/60 shadow-[0_2px_14px_-6px_rgba(154,52,18,0.12)] px-4 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-0.5">
              <p className="text-[11px] font-bold text-orange-700 tracking-wide">
                {language === 'mr' ? '॥ श्री स्वामी समर्थ ॥ · दैनंदिन उपासना' : 'Shree Swami Samarth · Daily Worship'}
              </p>
              <h1 className="text-lg sm:text-2xl font-black text-orange-950 leading-snug [text-wrap:balance]">
                {language === 'mr' ? 'नित्यसेवा विभाग' : 'Nitya Seva'}
              </h1>
            </div>
            <div className="text-right shrink-0 pl-3 border-l border-orange-200/60">
              <p className="text-[11px] font-semibold text-slate-500 leading-tight">
                {language === 'mr' ? 'पूर्ण माळा' : 'Completed'}
              </p>
              <p className="text-xl sm:text-2xl font-black text-orange-700 tabular-nums leading-tight">
                {totalMalas}
              </p>
            </div>
          </section>

          {japaStorageWarning && (
            <div
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-bold text-amber-950 text-center"
            >
              {japaStorageWarning}
            </div>
          )}

          <nav
            aria-label={language === 'mr' ? 'नित्यसेवा विभाग' : 'Nitya Seva services'}
            className="grid grid-cols-2 gap-3 sm:gap-4"
          >
            {sevaBlocks.map(block => {
              const isFeatured = Boolean(block.featured);
              return (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => openSevaView(block.id)}
                  className={`group w-full h-full text-left rounded-2xl sm:rounded-3xl border border-orange-200/60 hover:border-orange-300 shadow-[0_2px_12px_-6px_rgba(154,52,18,0.1)] hover:shadow-[0_10px_24px_-12px_rgba(154,52,18,0.2)] transition-all duration-150 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    isFeatured
                      ? 'col-span-2 p-4 sm:p-5 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/80 flex items-center gap-3.5 sm:gap-4'
                      : 'p-4 sm:p-5 bg-white flex flex-col justify-between gap-4'
                  }`}
                >
                  {isFeatured ? (
                    <>
                      <div
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${block.accentClass}`}
                      >
                        {block.icon}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="space-y-0.5">
                          <h2 className="text-sm sm:text-lg font-black text-orange-950 leading-snug">
                            {language === 'mr' ? block.titleMr : block.titleEn}
                          </h2>
                          <p className="text-[11px] sm:text-xs text-slate-600 leading-snug tabular-nums">
                            {block.indexLabel} · {language === 'mr' ? block.metaMr : block.metaEn}
                          </p>
                        </div>
                        <div className="h-1.5 w-full max-w-[220px] rounded-full bg-amber-100 overflow-hidden" aria-hidden="true">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-600 transition-all duration-200"
                            style={{ width: `${progressPercentage}%` }}
                          />
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-orange-50 group-hover:bg-orange-600 text-orange-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                        <ChevronRight className="w-5 h-5" aria-hidden="true" />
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
        <div key={activeTab} className="space-y-3.5 sm:space-y-4 nav-transition-fade">
          {/* Return to Seva Home Header */}
          <div className="rounded-2xl bg-white border border-orange-200/80 shadow-xs px-3 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openSevaView('home')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 border border-orange-200 text-xs sm:text-sm font-extrabold inline-flex flex-nowrap items-center gap-2 cursor-pointer transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{language === 'mr' ? 'सेवेमध्ये परत जा' : 'Back to Seva'}</span>
            </button>
            {activeMeta && (
              <p className="text-xs sm:text-sm font-black text-orange-950 min-w-0 px-1 leading-snug">
                {language === 'mr' ? activeMeta.titleMr : activeMeta.titleEn}
              </p>
            )}
          </div>

      {activeTab === 'stotra_sangrah' ? (
        <StotraSangrahView initialStotraId={launchDetail?.stotraId} />
      ) : activeTab === 'mantra_vibhag' ? (
        <MantraVibhagReader
          initialMantraId={launchDetail?.mantraId}
          onBackToSeva={() => openSevaView('home')}
        />
      ) : activeTab === 'aarti' ? (
        <DevotionalDocumentReader
          documents={allAartiDocuments}
          sectionLabelMr="आरती संग्रह"
          sectionLabelEn="Aarti Sangrah"
          initialDocId={launchDetail?.aartiDocId || allAartiDocuments[0]?.id}
          initialSectionIndex={launchDetail?.aartiSectionIndex}
          enableSearch
          searchPlaceholderMr="आरती शोधा (उदा. अन्नपूर्णा, स्वामी, गणपती)"
          searchPlaceholderEn="Search Aartis (e.g. Annapurna, Swami, गणपती)"
          onBack={() => openSevaView('home')}
        />
      ) : activeTab === 'charan_seva' ? (
        <DevotionalDocumentReader
          documents={[DARBAR_CHARAN_SEVA_DOCUMENT]}
          sectionLabelMr="चरण सेवा"
          sectionLabelEn="Charan Seva"
          initialDocId={DARBAR_CHARAN_SEVA_DOCUMENT.id}
          onBack={() => openSevaView('home')}
        />
      ) : activeTab === 'bhajan_videos' ? (
        <SwamiVideosView onOpenOfflineVault={onOpenOfflineVault} />
      ) : activeTab === 'japa' ? (
        <div className="max-w-4xl mx-auto rounded-3xl bg-[#fffcf7] p-3.5 sm:p-6 lg:p-8 shadow-[0_10px_32px_-18px_rgba(124,45,18,0.22)] border border-amber-200/80 space-y-3.5 sm:space-y-5">
          {/* Compact Traditional Header — keeps Completed Malas + Rudraksha Mala comfortably above the fold */}
          <div className="flex items-center justify-center gap-3 text-left">
            <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-full p-0.5 bg-gradient-to-tr from-amber-300 via-orange-500 to-amber-200 shadow-xs ring-1 ring-amber-400/70 overflow-hidden shrink-0">
              <img
                src="/pwa-192x192.png"
                alt="श्री स्वामी समर्थ"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-black text-orange-950 tracking-tight leading-tight">
                ॥ श्री स्वामी समर्थ ॥
              </h2>
              <p className="text-[11px] sm:text-xs font-semibold text-amber-800 leading-tight mt-0.5">
                {t('japaSubtitle')} · {language === 'mr' ? 'जयसिंगपूर' : 'Jaysingpur'}
              </p>
            </div>
          </div>

          {/* Reset / Undo Feedback */}
          {resetFeedback && (
            <div
              role="status"
              aria-live="polite"
              className="max-w-xl mx-auto rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-orange-950 flex items-center justify-center gap-1.5 text-center"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{resetFeedback}</span>
            </div>
          )}

          {/* Storage Write/Unavailable Warning */}
          {japaStorageWarning && (
            <div
              role="alert"
              className="max-w-xl mx-auto rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-bold text-amber-950 text-center"
            >
              {japaStorageWarning}
            </div>
          )}

          {/* Responsive Sanctuary Grid: Mobile shows Summary -> Mala -> Current Progress/Controls; Desktop shows Mala left, Summary + Progress/Controls right */}
          <div className="grid grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-[minmax(0,1.14fr)_minmax(310px,0.86fr)] lg:gap-x-8 lg:gap-y-4 lg:items-start">
            {/* Prominent Dedicated Completed Malas Achievement Summary (zero-shift celebration state) */}
            <section
              aria-label={completedMalasText.fullText}
              data-testid="japa-completed-summary"
              className={`lg:col-start-2 lg:row-start-1 lg:self-end lg:mt-4 w-full max-w-md mx-auto lg:max-w-none rounded-2xl border px-4 py-3 sm:px-5 sm:py-4 transition-colors duration-300 ${
                showCelebration
                  ? 'bg-gradient-to-r from-amber-600 via-orange-600 to-amber-600 border-amber-400 text-white shadow-[0_8px_24px_-10px_rgba(180,83,9,0.55)] ring-2 ring-amber-300/80'
                  : 'bg-gradient-to-br from-amber-50 via-[#fff9ee] to-orange-50/85 border-amber-300/90 text-orange-950 shadow-[0_4px_16px_-10px_rgba(146,64,14,0.28)]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ring-1 transition-colors duration-300 ${
                      showCelebration
                        ? 'bg-white/20 text-amber-100 ring-amber-200/70'
                        : 'bg-gradient-to-br from-amber-200/90 to-orange-100 text-orange-800 ring-amber-300/80'
                    }`}
                  >
                    <Award className="w-6 h-6 sm:w-6.5 sm:h-6.5" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs sm:text-[13px] font-bold tracking-wide leading-tight ${
                        showCelebration ? 'text-amber-100' : 'text-amber-900'
                      }`}
                    >
                      {completedMalasText.labelText}
                    </p>
                    <p
                      role="status"
                      aria-live="polite"
                      className={`text-[11px] sm:text-xs leading-snug mt-0.5 min-h-[2rem] flex items-center ${
                        showCelebration ? 'text-white font-semibold' : 'text-stone-600 font-medium'
                      }`}
                    >
                      {showCelebration
                        ? t('japaCelebration')
                        : language === 'mr'
                        ? 'एकूण पूर्ण केलेल्या माळा'
                        : 'Total completed cycles of 108'}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 pl-2">
                  <span
                    data-testid="japa-completed-count"
                    className={`block text-3xl sm:text-4xl lg:text-[2.6rem] font-black tabular-nums leading-none tracking-tight ${
                      showCelebration ? 'text-white' : 'text-orange-900'
                    }`}
                  >
                    {completedMalasText.countText}
                  </span>
                </div>
              </div>
            </section>

            {/* Authentic 108-Bead Digital Rudraksha Japa Mala (MP061 artwork + MP062 interactions preserved) */}
            <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 flex flex-col items-center justify-center gap-2">
              <RudrakshaJapaMala
                japaCount={japaCount}
                beadPulseCount={beadPulseCount}
                showCelebration={showCelebration}
                language={language}
                tapLabel={t('tapToChant')}
                targetLabel={t('target108')}
                progressPercentage={progressPercentage}
                onChant={handleBeadClick}
              />

              {/* Quiet Unboxed Bead State Legend */}
              <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-300 via-amber-600 to-orange-900 border border-amber-200"
                  />
                  <span>{language === 'mr' ? 'पूर्ण' : 'Completed'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-full bg-gradient-to-br from-yellow-200 via-amber-500 to-orange-700 ring-2 ring-amber-400/60"
                  />
                  <span>{language === 'mr' ? 'सद्य' : 'Current'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-800/75 to-stone-900"
                  />
                  <span>{language === 'mr' ? 'बाकी' : 'Remaining'}</span>
                </span>
              </div>
            </div>

            {/* Current-Mala 108 Cycle Progress (27/54/81/108) & Accessible 3-Control Action Bar */}
            <div className="lg:col-start-2 lg:row-start-2 w-full max-w-md mx-auto lg:max-w-none space-y-3.5 text-center lg:text-left">
              {/* Distinct Current Mala Cycle Card */}
              <div className="rounded-2xl bg-white/90 border border-amber-200/80 p-3.5 sm:p-4 space-y-2.5 shadow-[0_2px_10px_-6px_rgba(124,45,18,0.12)]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs sm:text-[13px] font-bold text-stone-700">
                    {language === 'mr' ? 'सद्य माळ' : 'Current Mala'}
                  </span>
                  <span className="tabular-nums text-sm sm:text-base text-stone-500 font-semibold">
                    <strong className="text-xl sm:text-2xl font-black text-orange-950">
                      {formattedJapaCount}
                    </strong>{' '}
                    / {formattedTarget108}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2" aria-hidden="true">
                  {[27, 54, 81, 108].map((mark, idx) => {
                    const segStart = idx * 27;
                    const fillPct = Math.max(0, Math.min(100, ((japaCount - segStart) / 27) * 100));
                    const reached = beadsCompletedInQuarter > idx;
                    return (
                      <div key={mark} className="space-y-1 text-center">
                        <div className="h-2 rounded-full bg-amber-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-700 transition-all duration-150"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                        <p
                          className={`text-[11px] tabular-nums font-bold ${
                            reached ? 'text-orange-800' : 'text-stone-400'
                          }`}
                        >
                          {formatJapaNumber(mark, language)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Balanced 3-Control Action Bar: Undo, Vibrate, Reset */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={handleUndoBead}
                  disabled={!canUndo}
                  aria-label={
                    lastCompletedUndoable
                      ? language === 'mr'
                        ? '१०८ वे नामस्मरण पूर्ववत करा'
                        : 'Undo 108th chant'
                      : language === 'mr'
                      ? 'मागील नामस्मरण कमी करा'
                      : 'Undo last chant'
                  }
                  className="min-h-[54px] px-2.5 py-2 rounded-2xl border border-amber-200 bg-white hover:bg-amber-50 disabled:opacity-40 disabled:cursor-not-allowed text-orange-950 text-xs sm:text-[13px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <Undo2 className="w-4 h-4 text-orange-800 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-full whitespace-nowrap">{language === 'mr' ? 'पूर्ववत' : 'Undo'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleVibratePref}
                  aria-pressed={feedbackPrefs.vibrate}
                  className={`min-h-[54px] px-2.5 py-2 rounded-2xl border text-xs sm:text-[13px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    feedbackPrefs.vibrate
                      ? 'border-orange-700 bg-orange-700 text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <Vibrate className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-full whitespace-nowrap">{language === 'mr' ? 'कंपन' : 'Vibrate'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  aria-label={t('reset')}
                  className="min-h-[54px] px-2.5 py-2 rounded-2xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs sm:text-[13px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <RotateCcw className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-full whitespace-nowrap">{t('reset')}</span>
                </button>
              </div>

              {lastCompletedUndoable && (
                <p className="text-[11px] font-medium text-amber-800">
                  {language === 'mr'
                    ? 'चुकून १०८ वे नामस्मरण मोजले गेल्यास ‘पूर्ववत’ दाबून १०७ वर परत येऊ शकता.'
                    : 'If the 108th count was accidental, tap Undo to return safely to 107.'}
                </p>
              )}

              {/* Inline Reset Confirmation Dialog (100% reliable inside iframe) */}
              {showResetConfirm && (
                <div className="p-3.5 rounded-2xl bg-red-50/90 border border-red-200 text-xs text-red-950 space-y-2.5 text-center">
                  <p className="font-bold">
                    {language === 'mr'
                      ? 'सद्य माळेतील नामस्मरण संख्या ० करायची आहे का?'
                      : 'Reset the current Mala count to 0?'}
                  </p>
                  <div className="flex items-center justify-center flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleExecuteReset(false)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
                    >
                      {language === 'mr' ? 'सद्य संख्या ० करा' : 'Reset Current'}
                    </button>
                    {totalMalas > 0 && (
                      <button
                        type="button"
                        onClick={() => handleExecuteReset(true)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-white font-bold text-xs shadow-xs transition cursor-pointer"
                      >
                        {language === 'mr' ? 'सर्व माळा रिसेट करा' : 'Reset All Malas'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowResetConfirm(false)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-stone-300 text-stone-700 font-bold text-xs hover:bg-stone-100 transition cursor-pointer"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              )}

              {/* Calm Daily Seva Note */}
              <p className="pt-2 border-t border-amber-200/60 text-xs leading-relaxed text-stone-600">
                {t('japaInstruction')}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Textual Stotras & Aarti View */
        <div className="max-w-3xl mx-auto rounded-2xl sm:rounded-3xl bg-white p-4 sm:p-6 shadow-xs border border-orange-100 space-y-4">
          <div className="border-b border-orange-100 pb-3">
            <div className="flex items-center justify-between flex-nowrap gap-2">
              <span className="px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 text-[11px] font-bold whitespace-nowrap truncate">
                {selectedSeva.duration}
              </span>
              <button
                type="button"
                onClick={() => templeSound.playBell(880, 1.5)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200/70 flex items-center gap-1.5 text-xs text-orange-800 font-bold whitespace-nowrap shrink-0 transition active:scale-95"
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>{t('ringBell')}</span>
              </button>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
              {language === 'en' ? `${selectedSeva.titleEn} (${selectedSeva.title})` : selectedSeva.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {selectedSeva.subtitle}
            </p>
          </div>

          {/* Dedicated Tarak Mantra Song & Offline Vault Audio Player */}
          {activeTab === 'tarak_mantra' && (() => {
            const hasOffline = Boolean(tarakOfflineRecord);
            const useOffline = hasOffline && (!network.isOnline || !preferTarakYouTube);
            const showDataSaverFacade =
              !useOffline && network.isOnline && network.isDataSaverActive && !tarakYouTubeLoaded;
            const showOfflineEmpty = !useOffline && !network.isOnline;

            return (
              <div className="rounded-2xl bg-gradient-to-br from-amber-500 via-orange-600 to-amber-700 p-3.5 sm:p-4 text-white shadow-md border border-amber-300 space-y-3">
                <input
                  ref={tarakFileInputRef}
                  type="file"
                  accept="audio/*,video/mp4,video/webm,.mp3,.m4a,.wav,.ogg,.aac,.mp4,.webm"
                  onChange={handleSaveTarakOffline}
                  className="hidden"
                />

                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl p-0.5 bg-amber-200 ring-2 ring-white/70 overflow-hidden shrink-0 shadow-xs">
                      <img
                        src="/pwa-192x192.png"
                        alt="श्री स्वामी समर्थ"
                        className="w-full h-full object-cover rounded-lg"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                        <span className="text-[10px] font-black uppercase text-amber-200 tracking-wider">
                          {language === 'mr' ? 'तारक मंत्र ऑडिओ व गायन' : 'Tarak Mantra Song'}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-white truncate">
                        {language === 'mr' ? 'संपूर्ण तारक मंत्र - Suvarna Bhakti' : 'Complete Tarak Mantra - Suvarna Bhakti'}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasOffline && network.isOnline && (
                      <div className="flex items-center bg-black/25 rounded-xl p-0.5 border border-amber-300/30">
                        <button
                          type="button"
                          onClick={() => setPreferTarakYouTube(false)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition ${
                            !preferTarakYouTube
                              ? 'bg-amber-300 text-orange-950'
                              : 'text-amber-100 hover:text-white'
                          }`}
                        >
                          {t('switchToOfflineAudio')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreferTarakYouTube(true)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition ${
                            preferTarakYouTube
                              ? 'bg-amber-300 text-orange-950'
                              : 'text-amber-100 hover:text-white'
                          }`}
                        >
                          {t('switchToYouTubeStream')}
                        </button>
                      </div>
                    )}

                    <a
                      href="https://youtube.com/shorts/9f5E0fBuJdU?si=Bqtwv-c9xciZETKI"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 transition whitespace-nowrap"
                      title={language === 'mr' ? 'YouTube वर उघडा' : 'Open in YouTube'}
                    >
                      <span className="hidden sm:inline">YouTube</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {useOffline && tarakOfflineRecord ? (
                  <OfflineMediaPlayer
                    record={tarakOfflineRecord}
                    posterUrl="/assets/aistudio/img_2912_1024_edcd846d.jpg"
                    playLabel={t('tarakMantraPlay')}
                    pauseLabel={t('tarakMantraPause')}
                  />
                ) : showOfflineEmpty ? (
                  <div className="rounded-2xl bg-black/30 border border-amber-300/40 p-4 text-center space-y-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center mx-auto">
                      <WifiOff className="w-5 h-5 text-amber-200" />
                    </div>
                    <p className="text-xs text-amber-100 leading-relaxed max-w-sm mx-auto">
                      {t('offlineNoFileNotice')}
                    </p>
                    <button
                      type="button"
                      onClick={() => tarakFileInputRef.current?.click()}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-300 text-orange-950 font-black text-xs inline-flex items-center justify-center gap-1.5 text-center leading-tight shadow-sm transition active:scale-95"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>{t('saveOfflineFileBtn')}</span>
                    </button>
                  </div>
                ) : showDataSaverFacade ? (
                  <div className="rounded-2xl bg-black/35 border border-amber-300/50 p-4 text-center space-y-2.5">
                    <p className="text-[11px] font-bold text-amber-200 flex items-center justify-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('dataSaverActiveNotice')}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setTarakYouTubeLoaded(true)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 text-orange-950 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 text-center leading-tight shadow-md transition active:scale-95"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span>{t('dataSaverTapToLoad')}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* YouTube Shorts Embed Player */}
                    <div className="relative rounded-2xl overflow-hidden bg-black/80 aspect-video sm:aspect-[16/9] max-h-64 sm:max-h-72 w-full mx-auto border-2 border-amber-300/80 shadow-md">
                      <iframe
                        ref={tarakIframeRef}
                        src="https://www.youtube-nocookie.com/embed/9f5E0fBuJdU?enablejsapi=1&playsinline=1&rel=0&modestbranding=1"
                        title="संपूर्ण तारक मंत्र श्री स्वामी समर्थ"
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>

                    {/* Play / Pause Toggle Button Bar */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleToggleTarakSong}
                        className={`flex-1 min-h-[44px] py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-95 cursor-pointer whitespace-nowrap ${
                          isPlayingTarak
                            ? 'bg-amber-100 hover:bg-white text-orange-950'
                            : 'bg-gradient-to-r from-amber-300 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 text-orange-950'
                        }`}
                      >
                        {isPlayingTarak ? (
                          <>
                            <Pause className="w-4 h-4 fill-current text-orange-900" />
                            <span>{t('tarakMantraPause')}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current text-orange-900" />
                            <span>{t('tarakMantraPlay')}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => templeSound.playBell(780, 0.6)}
                        className="min-h-[44px] py-2.5 px-3 rounded-xl bg-black/25 hover:bg-black/35 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition border border-amber-300/30 whitespace-nowrap"
                        title={language === 'mr' ? 'घंटानाद वाजवा' : 'Ring Bell'}
                      >
                        <Volume2 className="w-4 h-4" />
                        <span className="hidden sm:inline">{language === 'mr' ? 'घंटानाद' : 'Bell'}</span>
                      </button>
                    </div>
                  </>
                )}

                {/* Quick Offline Vault Save Strip — balanced 2-column non-wrapping buttons */}
                <div className={`grid gap-2 pt-0.5 ${onOpenOfflineVault ? 'grid-cols-1 xs:grid-cols-2' : 'grid-cols-1'}`}>
                  <button
                    type="button"
                    onClick={() => tarakFileInputRef.current?.click()}
                    className="min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-black/25 hover:bg-black/35 border border-amber-300/35 text-amber-100 text-[11px] font-bold flex items-center justify-center gap-1.5 text-center leading-tight transition min-w-0"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {hasOffline
                        ? language === 'mr'
                          ? 'ऑफलाईन फाईल बदला'
                          : 'Replace Offline File'
                        : t('saveOfflineFileBtn')}
                    </span>
                  </button>

                  {onOpenOfflineVault && (
                    <button
                      type="button"
                      onClick={onOpenOfflineVault}
                      className="min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-black/20 hover:bg-black/35 border border-amber-300/25 text-amber-100 text-[11px] font-bold flex items-center justify-center gap-1.5 text-center leading-tight transition min-w-0"
                    >
                      <HardDrive className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('openOfflineVaultBtn')}</span>
                    </button>
                  )}
                </div>

                {tarakSaveFeedback && (
                  <p className="text-xs font-bold text-amber-100 bg-black/25 px-3 py-1.5 rounded-xl border border-amber-300/30">
                    {tarakSaveFeedback}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Devotional Verse Text Box */}
          <div className="rounded-2xl bg-amber-50/50 p-4 sm:p-6 border border-amber-200/60 shadow-2xs">
            <pre className="whitespace-pre-wrap font-sans text-sm sm:text-base leading-loose text-slate-800 text-center font-medium">
              {selectedSeva.textMr}
            </pre>
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
};
