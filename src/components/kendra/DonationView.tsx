import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  HeartHandshake,
  Upload,
  ShieldAlert,
  FileDown,
  RefreshCw,
  XCircle,
  Phone,
  AlertTriangle,
  CheckCircle2,
  QrCode,
  Eye,
  X,
  PencilLine,
  RotateCcw,
  ZoomIn,
  Copy,
  Check,
  WifiOff,
} from 'lucide-react';
import {
  DARBAR_ACK_CONSTANTS,
  DARBAR_OFFICIAL_UPI_ID,
  DARBAR_QR_PLAIN_ASSET_PATH,
  DONATION_OFFICIAL_CONFIG,
  DONATION_SWAMI_PORTRAIT_URL,
  canRunDonationWorkflow,
  isOfficialDonationEnabled,
} from '../../data/kendraData';
import { useLanguage } from '../../context/LanguageContext';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import {
  amountToEnglishWords,
  amountToMarathiWords,
  formatIndianCurrency,
} from '../../utils/currencyWords';
import {
  evaluateDonationBeneficiary,
  validateDonorSubmission,
  type DonationOcrParseResult,
} from '../../utils/donationOcrParser';
import { runOnDeviceDonationOcr } from '../../utils/donationOcrEngine';
import { generateDonationAcknowledgementPdf } from '../../utils/donationPdfGenerator';
import { DonationAckAllocationError } from '../../utils/donationAckNumber';

declare const __IS_DEV_SERVER__: boolean;

// Strictly true only when served by Vite dev server; statically folded to false on every `vite build`.
const IS_DEV_BUILD =
  typeof __IS_DEV_SERVER__ !== 'undefined' &&
  __IS_DEV_SERVER__ &&
  typeof import.meta.env !== 'undefined' &&
  Boolean(import.meta.env.DEV);

interface GeneratedReceiptState {
  ackNumber: string;
  ackId: string;
  generatedAtIst: string;
  filename: string;
  isTest: boolean;
  beneficiaryUnverified: boolean;
  pdfBlob: Blob;
  previewUrl: string;
}

function describeOcrError(code: string, language: 'mr' | 'en'): string {
  const map: Record<string, { mr: string; en: string }> = {
    unsupported_type: {
      mr: 'फक्त JPG, PNG किंवा WebP स्क्रीनशॉट निवडा.',
      en: 'Please select a JPG, PNG, or WebP screenshot only.',
    },
    empty_file: {
      mr: 'निवडलेली फाइल रिकामी आहे. दुसरा स्क्रीनशॉट निवडा.',
      en: 'The selected file is empty. Please choose another screenshot.',
    },
    file_too_large: {
      mr: 'फाइल १० MB पेक्षा मोठी आहे. कृपया छोटा स्क्रीनशॉट निवडा.',
      en: 'File exceeds 10 MB. Please choose a smaller screenshot.',
    },
    invalid_dimensions: {
      mr: 'इमेजचा आकार वाचण्यासाठी योग्य नाही (किमान 200px ते कमाल 6000px).',
      en: 'Image dimensions are out of supported range (200px–6000px).',
    },
    memory_limit: {
      mr: 'इमेजचे रिझोल्यूशन खूप जास्त आहे (१६ MP कमाल). स्क्रीनशॉट क्रॉप किंवा लहान करून अपलोड करा.',
      en: 'Image resolution exceeds safe memory limit (16 MP max). Please crop or resize.',
    },
    decode_failed: {
      mr: 'इमेज उघडता आली नाही. वैध स्क्रीनशॉट पुन्हा निवडा.',
      en: 'Could not decode image file. Please select a valid screenshot.',
    },
    canvas_unavailable: {
      mr: 'तुमच्या ब्राउझरमध्ये इमेज प्रक्रिया उपलब्ध नाही.',
      en: 'Image processing canvas is unavailable in this browser.',
    },
    cancelled: {
      mr: 'स्क्रीनशॉट वाचन रद्द केले गेले.',
      en: 'Screenshot reading was cancelled.',
    },
    timeout: {
      mr: 'स्क्रीनशॉट वाचण्यास अपेक्षेपेक्षा जास्त वेळ लागला. कृपया छोटा किंवा स्पष्ट स्क्रीनशॉट वापरून पुन्हा प्रयत्न करा.',
      en: 'Reading the screenshot timed out. Please try again with a clearer or smaller image.',
    },
    worker_error: {
      mr: 'ऑन-डिव्हाइस OCR इंजिनमध्ये तांत्रिक अडचण आली. कृपया पुन्हा प्रयत्न करा.',
      en: 'The on-device OCR engine hit an unexpected error. Please try again.',
    },
    offline: {
      mr: 'स्क्रीनशॉट वाचण्यासाठी (OCR) इंटरनेट कनेक्शन आवश्यक आहे. कृपया इंटरनेट सुरू करून पुन्हा प्रयत्न करा. स्कॅन पूर्ण झाल्यावर PDF पोच ऑफलाइनही तयार करता येते.',
      en: 'Internet connectivity is required to load and scan screenshots (OCR). Please reconnect and try again. Once scanned, PDF acknowledgement generation remains available offline.',
    },
    engine_load_failed: {
      mr: 'ऑन-डिव्हाइस OCR इंजिन या ब्राउझरमध्ये सुरू होऊ शकले नाही. तुमच्या स्क्रीनशॉटमध्ये अडचण नाही — कृपया पेज रिफ्रेश करून पुन्हा प्रयत्न करा.',
      en: 'The on-device OCR engine could not initialize in this browser. Your screenshot was not rejected — please refresh the page and try again.',
    },
    engine_assets_unavailable: {
      mr: 'OCR इंजिनच्या आवश्यक फाइल्स लोड होऊ शकल्या नाहीत. कृपया इंटरनेट कनेक्शन तपासून पेज रिफ्रेश करा आणि पुन्हा प्रयत्न करा.',
      en: 'Required OCR engine resources could not be loaded right now. Your screenshot was not rejected — please check your connection, refresh the page, and try again.',
    },
    ocr_failed: {
      mr: 'स्क्रीनशॉट वाचता आला नाही. कृपया स्पष्ट स्क्रीनशॉट निवडून पुन्हा प्रयत्न करा.',
      en: 'Could not read this screenshot. Please select a clear screenshot and retry.',
    },
  };
  return (
    map[code]?.[language] ??
    (language === 'mr'
      ? 'स्क्रीनशॉट वाचताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
      : 'Could not complete screenshot reading. Please try again.')
  );
}

function snapOuterViewportSafe() {
  if (typeof window === 'undefined') return;
  const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
    return;
  }
  if (window.scrollY !== 0 || window.scrollX !== 0) {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
  }
}

class DonationErrorBoundary extends React.Component<
  { language: 'mr' | 'en'; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { language: 'mr' | 'en'; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('DonationView boundary caught error:', error);
    snapOuterViewportSafe();
  }

  render() {
    if (this.state.hasError) {
      const isMr = this.props.language === 'mr';
      return (
        <section
          role="alert"
          className="rounded-2xl sm:rounded-3xl bg-white border border-red-200 shadow-xs p-5 sm:p-6 space-y-3 text-center"
        >
          <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" aria-hidden="true" />
          <h3 className="text-base font-black text-orange-950">
            {isMr ? 'देणगी विभागामध्ये तांत्रिक अडचण आली' : 'Something went wrong in Donation Seva'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
            {isMr
              ? 'तुमच्या उर्वरित अ‍ॅप आणि ऑफलाईन नोंदी पूर्णपणे सुरक्षित आहेत. पुन्हा प्रयत्न करण्यासाठी खाली क्लिक करा.'
              : 'The rest of the app and your offline records remain safe. Tap below to retry safely.'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isMr ? 'पुन्हा प्रयत्न करा' : 'Try Again'}</span>
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

const DonationViewInner: React.FC = () => {
  const { language } = useLanguage();
  const officialEnabled = isOfficialDonationEnabled(DONATION_OFFICIAL_CONFIG);

  // Permanent official plain Darbar QR display state (owner-approved plain QR only)
  const [showQrZoomModal, setShowQrZoomModal] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const qrZoomCloseBtnRef = useRef<HTMLButtonElement>(null);
  const activeQrAssetPath = DARBAR_QR_PLAIN_ASSET_PATH;
  const activeQrAlt =
    language === 'mr'
      ? 'अधिकृत श्री स्वामी समर्थ सेवा दरबार देणगी QR'
      : 'Official Shri Swami Samarth Seva Darbar Donation QR';

  // Ephemeral memory-only state — NEVER persisted to any browser storage!
  const [screenshotName, setScreenshotName] = useState<string | null>(null);
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(null);
  const screenshotPreviewUrlRef = useRef<string | null>(null);

  const [ocrStatus, setOcrStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStageLabel, setOcrStageLabel] = useState<string>('');
  const [ocrResult, setOcrResult] = useState<DonationOcrParseResult | null>(null);
  const [ocrErrorMsg, setOcrErrorMsg] = useState<string | null>(null);

  const [donorName, setDonorName] = useState('');
  const [city, setCity] = useState('');
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<GeneratedReceiptState | null>(null);
  const receiptPreviewUrlRef = useRef<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showScreenshotModal, setShowScreenshotModal] = useState(false);

  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const previewCloseBtnRef = useRef<HTMLButtonElement>(null);
  const screenshotCloseBtnRef = useRef<HTMLButtonElement>(null);
  const network = useNetworkStatus();
  const ocrAbortRef = useRef<AbortController | null>(null);
  const ocrRunIdRef = useRef(0);
  const pdfGeneratingRef = useRef(false);
  const mountedRef = useRef(true);

  const previewDialogRef = useDialogA11y(
    showPreviewModal && Boolean(receipt),
    () => setShowPreviewModal(false),
    previewCloseBtnRef
  );

  const screenshotDialogRef = useDialogA11y(
    showScreenshotModal && Boolean(screenshotPreviewUrl),
    () => setShowScreenshotModal(false),
    screenshotCloseBtnRef
  );

  const qrZoomDialogRef = useDialogA11y(
    showQrZoomModal,
    () => setShowQrZoomModal(false),
    qrZoomCloseBtnRef
  );

  // Temporary personal test QR session removed; processing remains strictly gated by officialEnabled.
  const testQrSessionActive = false;
  const gate = canRunDonationWorkflow({
    isDevBuild: IS_DEV_BUILD,
    testQrSessionActive,
    config: DONATION_OFFICIAL_CONFIG,
  });

  const revokeUrl = (ref: React.MutableRefObject<string | null>) => {
    if (ref.current) {
      URL.revokeObjectURL(ref.current);
      ref.current = null;
    }
  };

  const clearGeneratedReceipt = useCallback(() => {
    setShowPreviewModal(false);
    revokeUrl(receiptPreviewUrlRef);
    setReceipt(null);
    setPdfError(null);
  }, []);

  const cancelInFlightOcr = useCallback(() => {
    ocrRunIdRef.current += 1;
    if (ocrAbortRef.current) {
      ocrAbortRef.current.abort();
      ocrAbortRef.current = null;
    }
  }, []);

  const clearExtractedState = useCallback(() => {
    cancelInFlightOcr();
    revokeUrl(screenshotPreviewUrlRef);
    setScreenshotPreviewUrl(null);
    setScreenshotName(null);
    setOcrStatus('idle');
    setOcrProgress(0);
    setOcrStageLabel('');
    setOcrResult(null);
    setOcrErrorMsg(null);
    setShowScreenshotModal(false);
    setFormErrors([]);
    clearGeneratedReceipt();
    if (screenshotInputRef.current) {
      screenshotInputRef.current.value = '';
    }
  }, [cancelInFlightOcr, clearGeneratedReceipt]);

  // Release all in-flight OCR workers, timers & transient object URLs when leaving Donation tab.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelInFlightOcr();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      revokeUrl(screenshotPreviewUrlRef);
      revokeUrl(receiptPreviewUrlRef);
    };
  }, [cancelInFlightOcr]);

  // Invalidate previously generated receipt preview whenever donor details change so preview always matches form.
  const handleDonorNameChange = (value: string) => {
    setDonorName(value);
    if (receipt) clearGeneratedReceipt();
  };

  const handleCityChange = (value: string) => {
    setCity(value);
    if (receipt) clearGeneratedReceipt();
  };

  const handleCopyUpiId = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(DARBAR_OFFICIAL_UPI_ID);
      } else {
        const ta = document.createElement('textarea');
        ta.value = DARBAR_OFFICIAL_UPI_ID;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      if (!mountedRef.current) return;
      setUpiCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setUpiCopied(false);
        copyTimerRef.current = null;
      }, 2400);
    } catch {
      // Clipboard blocked in restricted browser contexts — UPI ID remains plainly selectable on screen
    }
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset outer viewport right after native file picker closes so bottom nav stays anchored
    requestAnimationFrame(snapOuterViewportSafe);
    window.setTimeout(snapOuterViewportSafe, 80);

    // Immediately clear prior state & abort stale OCR run BEFORE processing new file.
    clearExtractedState();

    const runId = ocrRunIdRef.current + 1;
    ocrRunIdRef.current = runId;
    const controller = new AbortController();
    ocrAbortRef.current = controller;

    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
      const nextPreview = URL.createObjectURL(file);
      screenshotPreviewUrlRef.current = nextPreview;
      setScreenshotPreviewUrl(nextPreview);
    }

    setScreenshotName(file.name);
    setOcrStatus('processing');
    setOcrProgress(5);
    setOcrStageLabel(language === 'mr' ? 'इमेज तपासणी सुरू आहे...' : 'Validating screenshot...');

    try {
      const parsed = await runOnDeviceDonationOcr(file, {
        signal: controller.signal,
        onProgress: update => {
          if (!mountedRef.current || ocrRunIdRef.current !== runId) return;
          setOcrProgress(update.progress);
          if (update.status === 'loading_engine') {
            setOcrStageLabel(
              language === 'mr'
                ? 'स्थानिक OCR इंजिन (मराठी + इंग्रजी) लोड होत आहे...'
                : 'Loading on-device OCR engine (English + Marathi)...'
            );
          } else if (update.status === 'recognizing') {
            setOcrStageLabel(
              language === 'mr' ? 'स्क्रीनशॉटवरील तपशील वाचत आहे...' : 'Reading payment details on device...'
            );
          } else if (update.status === 'parsing') {
            setOcrStageLabel(
              language === 'mr' ? 'तपशिलांची पडताळणी होत आहे...' : 'Checking extracted fields...'
            );
          }
        },
      });

      if (!mountedRef.current || ocrRunIdRef.current !== runId) return;
      setOcrResult(parsed);
      setOcrStatus('done');
      setOcrProgress(100);
      setOcrStageLabel('');
    } catch (err) {
      if (!mountedRef.current || ocrRunIdRef.current !== runId) return;
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'cancelled') {
        setOcrStatus('idle');
        setOcrProgress(0);
        setOcrStageLabel('');
      } else {
        setOcrStatus('error');
        setOcrErrorMsg(describeOcrError(code, language));
      }
    } finally {
      if (mountedRef.current && ocrRunIdRef.current === runId) {
        ocrAbortRef.current = null;
        if (screenshotInputRef.current) {
          screenshotInputRef.current.value = '';
        }
      }
    }
  };

  const triggerPdfDownload = useCallback((current: GeneratedReceiptState) => {
    const downloadUrl = URL.createObjectURL(current.pdfBlob);
    try {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = current.filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      // Generous revocation window ensures mobile/PWA download managers finish reading the PDF blob
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 15000);
    }
  }, []);

  const handleGeneratePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setPdfError(null);

    const validation = validateDonorSubmission({
      donorName,
      city,
      ocrResult,
      isDevBuild: IS_DEV_BUILD,
      testQrSessionActive,
      officialConfig: DONATION_OFFICIAL_CONFIG,
    });

    if (!validation.valid) {
      const messages = validation.errors
        .map(err => {
          switch (err) {
            case 'workflow_blocked_production':
            case 'workflow_blocked_no_test_qr':
              return language === 'mr'
                ? 'देणगी पोच प्रक्रिया सध्या उपलब्ध नाही.'
                : 'Donation acknowledgement submission is currently unavailable.';
            case 'beneficiary_conflict':
              return language === 'mr'
                ? 'स्क्रीनशॉटवरील प्राप्तकर्ता नाव आणि UPI आयडी यामध्ये विसंगती आढळली आहे. कृपया स्क्रीनशॉट तपासून स्पष्ट प्रत अपलोड करा.'
                : 'Conflicting recipient details were detected (recipient name and UPI ID disagree or multiple recipient UPI IDs were found). Please verify and upload a clearer screenshot.';
            case 'wrong_beneficiary':
              return language === 'mr'
                ? 'स्क्रीनशॉटवरील प्राप्तकर्ता खाते दरबारच्या अधिकृत खात्याशी (Shri Swami Samarth Seva Darbar / Getepay.gvi.SB0354302@vvsbbank) जुळत नाही.'
                : 'The recipient account on this screenshot does not match the official Darbar account (Shri Swami Samarth Seva Darbar / Getepay.gvi.SB0354302@vvsbbank).';
            case 'ocr_not_ready':
              return language === 'mr'
                ? 'कृपया वैध पेमेंट स्क्रीनशॉट अपलोड करून तपशील वाचू द्या.'
                : 'Please upload a valid payment screenshot so essential details can be extracted.';
            case 'donor_name_required':
              return language === 'mr'
                ? 'कृपया देणगीदाराचे पूर्ण नाव प्रविष्ट करा (किमान २ अक्षरे).'
                : 'Please enter the donor name (at least 2 characters).';
            case 'city_required':
              return language === 'mr'
                ? 'कृपया शहर / गावाचे नाव प्रविष्ट करा (किमान २ अक्षरे).'
                : 'Please enter the city or town (at least 2 characters).';
            default:
              return '';
          }
        })
        .filter(Boolean);
      setFormErrors(messages);
      return;
    }

    if (!ocrResult || ocrResult.status !== 'ready') return;

    // Re-opening/re-downloading an already generated acknowledgement reuses its exact number & PDF
    if (receipt) {
      setShowPreviewModal(true);
      return;
    }

    // Synchronous in-flight guard prevents duplicate Canvas/jsPDF runs on rapid double-click or Enter
    if (pdfGeneratingRef.current) return;
    pdfGeneratingRef.current = true;

    setFormErrors([]);
    setPdfGenerating(true);

    try {
      const generated = await generateDonationAcknowledgementPdf({
        donorName: validation.donorName,
        city: validation.city,
        amount: ocrResult.data.amount,
        upiRef: ocrResult.data.upiRef,
        paymentDate: ocrResult.data.paymentDate,
        paymentTime: ocrResult.data.paymentTime,
        paymentDateTime: ocrResult.data.paymentDateTime,
        isTestSample: validation.mode === 'dev_test',
        beneficiaryUnverified: validation.beneficiaryUnverified,
      });

      if (!mountedRef.current) return;

      revokeUrl(receiptPreviewUrlRef);
      const nextPreviewUrl = URL.createObjectURL(generated.previewBlob);
      receiptPreviewUrlRef.current = nextPreviewUrl;

      setReceipt({
        ackNumber: generated.ackNumber,
        ackId: generated.ackId,
        generatedAtIst: generated.generatedAtIst,
        filename: generated.filename,
        isTest: validation.mode === 'dev_test',
        beneficiaryUnverified: generated.beneficiaryUnverified,
        pdfBlob: generated.blob,
        previewUrl: nextPreviewUrl,
      });
      setShowPreviewModal(true);
    } catch (err) {
      if (mountedRef.current) {
        if (err instanceof DonationAckAllocationError) {
          setPdfError(language === 'mr' ? err.messageMr : err.messageEn);
        } else {
          setPdfError(
            language === 'mr'
              ? 'PDF पोच तयार करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
              : 'Unable to generate PDF acknowledgement. Please try again.'
          );
        }
      }
    } finally {
      pdfGeneratingRef.current = false;
      if (mountedRef.current) {
        setPdfGenerating(false);
      }
    }
  };

  const instructions =
    language === 'mr'
      ? [
          'वरील QR कोड स्कॅन करून UPI पेमेंट पूर्ण करा.',
          'यशस्वी पेमेंटचा स्क्रीनशॉट अपलोड करा (रक्कम, UTR व वेळ आपोआप वाचली जाईल).',
          'तपशील तपासून देणगीदाराचे पूर्ण नाव व शहर भरा.',
          'पोचपावतीचा प्रीव्ह्यू पाहून PDF डाउनलोड करा.',
        ]
      : [
          'Scan the QR code above and complete your UPI contribution.',
          'Upload the successful payment screenshot (amount, UTR & time auto-extract).',
          'Review extracted details and enter donor full name & city.',
          'Preview the acknowledgement receipt and download the PDF.',
        ];

  const renderContactLinks = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
      {DARBAR_ACK_CONSTANTS.contacts.map(c => (
        <a
          key={c.phone}
          href={c.telHref}
          className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white transition flex items-center gap-2.5 shadow-xs"
        >
          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 leading-tight text-left">
            <p className="text-xs font-extrabold break-words">
              {language === 'mr' ? c.nameMr : c.nameEn}
            </p>
            <p className="text-[11px] font-semibold text-orange-100 tabular-nums mt-0.5">
              +91 {c.phone}
            </p>
          </div>
        </a>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Clean Header matching app orange/amber/white theme */}
      <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/80 shadow-xs p-4 sm:p-5">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200/80 flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5 text-orange-700" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-[11px] font-bold text-orange-700">
              {language === 'mr'
                ? '॥ श्री स्वामी समर्थ ॥ · जयसिंगपूर सेवा दरबार'
                : 'Shree Swami Samarth · Jaysingpur Seva Darbar'}
            </p>
            <h2 className="text-base sm:text-xl font-black text-orange-950 leading-snug [text-wrap:balance]">
              {language === 'mr' ? 'ऑनलाइन देणगी सेवा' : 'Online Donation Seva'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {language === 'mr'
                ? 'स्क्रीनशॉट वाचन आणि PDF पोच निर्मिती पूर्णपणे तुमच्याच डिव्हाइसवर होते. कोणतीही माहिती बाहेर पाठवली जात नाही.'
                : 'Screenshot reading and PDF acknowledgement generation run strictly on your device. Nothing is uploaded or stored externally.'}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content: Always-visible Permanent Official Darbar QR + Status / Workflow Column */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
        {/* Left Column: Permanent Official Plain Darbar QR */}
        <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/80 shadow-xs p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-orange-100">
            <h3 className="text-sm sm:text-base font-black text-orange-950 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
              <span>{language === 'mr' ? 'अधिकृत दरबार देणगी QR' : 'Official Darbar Donation QR'}</span>
            </h3>
          </div>

          <div className="space-y-3.5">
            {/* High-Contrast Original Plain QR Frame with Pure-White Quiet Zone & Click-to-Zoom */}
            <div className="flex flex-col items-center gap-2.5 text-center">
              <button
                type="button"
                onClick={() => setShowQrZoomModal(true)}
                aria-label={
                  language === 'mr'
                    ? 'स्कॅन करण्यासाठी QR मोठा करा'
                    : 'Enlarge QR code for easy scanning'
                }
                className="group relative w-60 h-60 sm:w-64 sm:h-64 max-w-full rounded-2xl border border-amber-200 bg-white p-2 flex items-center justify-center shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-300"
              >
                <img
                  src={activeQrAssetPath}
                  alt={activeQrAlt}
                  width={256}
                  height={256}
                  className="w-full h-full object-contain"
                />
              </button>

              <button
                type="button"
                onClick={() => setShowQrZoomModal(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200/80 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition text-center leading-snug"
              >
                <ZoomIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'mr' ? 'QR मोठा पहा' : 'Enlarge QR'}
                </span>
              </button>

              {/* Verified UPI ID + 1-Tap Copy */}
              <div className="w-full pt-2.5 border-t border-orange-100 space-y-2 text-center">
                <p className="text-[11px] font-semibold text-slate-500">
                  {DONATION_OFFICIAL_CONFIG.officialBeneficiaryName
                    ? DONATION_OFFICIAL_CONFIG.officialBeneficiaryName
                    : language === 'mr'
                      ? 'अधिकृत UPI आयडी (पेमेंटपूर्वी लाभार्थी नाव तपासा)'
                      : 'Official UPI ID (verify beneficiary name in app before paying)'}
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-orange-950 select-all break-all tabular-nums">
                    {DARBAR_OFFICIAL_UPI_ID}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUpiId}
                    aria-label={language === 'mr' ? 'UPI आयडी कॉपी करा' : 'Copy UPI ID'}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-orange-50 text-orange-900 border border-orange-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition text-center leading-snug shrink-0"
                  >
                    {upiCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span>{language === 'mr' ? 'कॉपी झाले' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{language === 'mr' ? 'कॉपी' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-orange-100 space-y-2">
              <h4 className="text-xs font-extrabold text-orange-950">
                {language === 'mr' ? 'देणगी प्रक्रिया (४ सोप्या पायऱ्या)' : 'How to Donate (4 Simple Steps)'}
              </h4>
              <ol className="space-y-1.5 text-xs text-slate-700">
                {instructions.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-900 font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="min-w-0">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Right Column: Complete On-Device Screenshot Upload, OCR Review & PDF Acknowledgement Workflow */}
        <div className="min-w-0 space-y-4">
          <form onSubmit={handleGeneratePreview} className="space-y-4">
            {/* Step 1: Upload Payment Screenshot + Thumbnail Preview + On-Device OCR */}
                <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/80 shadow-xs p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-orange-100">
                    <h3 className="text-sm sm:text-base font-black text-orange-950">
                      {language === 'mr'
                        ? '१. पेमेंट स्क्रीनशॉट अपलोड करा'
                        : '1. Upload Payment Screenshot'}
                    </h3>
                    {(screenshotName || ocrResult || ocrErrorMsg) && (
                      <button
                        type="button"
                        onClick={clearExtractedState}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-center leading-snug"
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{language === 'mr' ? 'स्क्रीनशॉट बदला' : 'Replace'}</span>
                      </button>
                    )}
                  </div>

                  <div className="relative flex flex-col sm:flex-row sm:items-center gap-3">
                    <input
                      ref={screenshotInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleScreenshotChange}
                      className="hidden"
                      tabIndex={-1}
                      id="donation-screenshot-input"
                    />
                    <button
                      type="button"
                      onClick={() => screenshotInputRef.current?.click()}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition text-center leading-snug shadow-xs"
                    >
                      <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {ocrStatus === 'processing'
                          ? language === 'mr'
                            ? 'नवीन स्क्रीनशॉट निवडा'
                            : 'Choose Different Screenshot'
                          : language === 'mr'
                            ? 'स्क्रीनशॉट निवडा'
                            : 'Choose Screenshot'}
                      </span>
                    </button>

                    <p className="text-xs text-slate-600 leading-relaxed min-w-0">
                      {language === 'mr'
                        ? 'JPG / PNG / WebP · कमाल 10 MB · मराठी + इंग्रजी ऑन-डिव्हाइस OCR'
                        : 'JPG / PNG / WebP · Max 10 MB · On-device English + Marathi OCR'}
                    </p>
                  </div>

                  {!network.isOnline && (
                    <div
                      role="status"
                      className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2 leading-relaxed"
                    >
                      <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {language === 'mr'
                          ? 'तुम्ही सध्या ऑफलाइन आहात. स्क्रीनशॉट वाचण्यासाठी (OCR) इंटरनेट कनेक्शन आवश्यक आहे; मात्र स्कॅन पूर्ण झाल्यावर PDF पोच ऑफलाइनही तयार करता येते.'
                          : 'You are currently offline. Internet connectivity is required for screenshot scanning (OCR), while PDF acknowledgement generation remains available offline once scanned.'}
                      </span>
                    </div>
                  )}

                  {/* Ephemeral Thumbnail Preview of Uploaded Payment Screenshot (click to zoom) */}
                  {screenshotPreviewUrl && (
                    <div className="rounded-xl bg-orange-50/40 border border-orange-100 p-3 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowScreenshotModal(true)}
                        aria-label={language === 'mr' ? 'स्क्रीनशॉट मोठा करून पहा' : 'Zoom uploaded screenshot'}
                        className="relative group w-14 h-20 rounded-lg border border-orange-200 bg-white shrink-0 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                      >
                        <img
                          src={screenshotPreviewUrl}
                          alt={
                            language === 'mr'
                              ? 'निवडलेला पेमेंट स्क्रीनशॉट'
                              : 'Selected payment screenshot'
                          }
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition">
                          <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" aria-hidden="true" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-bold text-orange-950 break-all leading-snug">
                          {screenshotName}
                        </p>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {ocrStatus === 'processing'
                            ? ocrStageLabel
                            : ocrStatus === 'done' && ocrResult?.status === 'ready'
                              ? language === 'mr'
                                ? 'तपशील यशस्वीरीत्या वाचले गेले. खाली मूळ स्क्रीनशॉटशी तुलना करा.'
                                : 'Details extracted successfully. Compare with original below.'
                              : language === 'mr'
                                ? 'फक्त ब्राउझर मेमरीत प्रक्रिया सुरू आहे.'
                                : 'Processed locally in memory only.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowScreenshotModal(true)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white hover:bg-orange-100 text-orange-900 border border-orange-200 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <ZoomIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden xs:inline">{language === 'mr' ? 'पहा' : 'View'}</span>
                      </button>
                    </div>
                  )}

                  {ocrStatus === 'processing' && (
                    <div
                      className="pt-2 space-y-2.5 border-t border-orange-100"
                      role="status"
                      aria-live="polite"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-orange-950">
                        <span className="min-w-0 break-words leading-snug">{ocrStageLabel}</span>
                        <span className="tabular-nums shrink-0">{ocrProgress}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-orange-100 overflow-hidden">
                        <div
                          className="h-full bg-orange-600 transition-[width] duration-200"
                          style={{ width: `${Math.max(4, Math.min(100, ocrProgress))}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={clearExtractedState}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                        <span>{language === 'mr' ? 'रद्द करा' : 'Cancel'}</span>
                      </button>
                    </div>
                  )}

                  {ocrStatus === 'error' && ocrErrorMsg && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-900 flex items-start gap-2.5"
                    >
                      <ShieldAlert
                        className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="space-y-0.5">
                          <p className="font-bold leading-snug">{ocrErrorMsg}</p>
                          <p className="text-xs text-red-800 leading-relaxed">
                            {language === 'mr'
                              ? 'कृपया दुसरा स्पष्ट स्क्रीनशॉट निवडा.'
                              : 'Please replace with a clearer payment screenshot.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => screenshotInputRef.current?.click()}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{language === 'mr' ? 'पुन्हा प्रयत्न करा' : 'Try Again'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {ocrResult && ocrResult.status === 'failed_or_pending' && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-900 flex items-start gap-2.5"
                    >
                      <ShieldAlert
                        className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-extrabold leading-snug">
                          {language === 'mr'
                            ? 'हा व्यवहार अयशस्वी किंवा प्रलंबित (Failed / Pending) दिसत आहे.'
                            : 'This screenshot appears to show a failed, pending, or cancelled transaction.'}
                        </p>
                        <p className="text-xs text-red-800 leading-relaxed">
                          {language === 'mr'
                            ? 'अशा स्क्रीनशॉटवरून पोच तयार करता येत नाही. कृपया यशस्वी व्यवहार झाल्याचा स्क्रीनशॉट अपलोड करा.'
                            : 'Acknowledgements cannot be generated for failed or pending transactions. Please upload a completed payment screenshot.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {ocrResult && ocrResult.status === 'ambiguous_amount' && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5"
                    >
                      <AlertTriangle
                        className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-extrabold leading-snug">
                          {language === 'mr'
                            ? 'रक्कम संदिग्ध आढळली (एकापेक्षा जास्त संभाव्य रकमा).'
                            : 'Payment amount is ambiguous (multiple conflicting amounts detected).'}
                        </p>
                        <p className="text-xs text-amber-900 tabular-nums leading-relaxed">
                          {language === 'mr' ? 'आढळलेल्या रकमा: ' : 'Detected figures: '}
                          {ocrResult.candidates.map(v => formatIndianCurrency(v)).join(' · ')}
                        </p>
                        <p className="text-xs text-amber-900 leading-relaxed">
                          {language === 'mr'
                            ? 'कृपया फक्त देणगी रक्कम स्पष्ट दिसणारा क्रॉप केलेला स्क्रीनशॉट अपलोड करा.'
                            : 'Please upload a clearer or cropped screenshot showing only the paid amount.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {ocrResult && ocrResult.status === 'amount_conflict' && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-300 p-3.5 text-xs sm:text-sm text-red-950 flex items-start gap-2.5"
                    >
                      <ShieldAlert
                        className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="space-y-0.5">
                          <p className="font-extrabold leading-snug">
                            {language === 'mr'
                              ? 'वेगवेगळ्या वाचनांमध्ये रक्कम जुळत नाही (Conflicting Amounts).'
                              : 'Conflicting payment amounts detected across verification passes.'}
                          </p>
                          <p className="text-xs text-red-900 tabular-nums leading-relaxed">
                            {language === 'mr' ? 'आढळलेल्या रकमा: ' : 'Detected figures: '}
                            {ocrResult.candidates.map(v => formatIndianCurrency(v)).join(' · ')}
                          </p>
                          <p className="text-xs text-red-800 leading-relaxed">
                            {language === 'mr'
                              ? 'चुकीची पोच तयार होऊ नये म्हणून प्रक्रिया थांबवली आहे. कृपया अधिक स्पष्ट किंवा क्रॉप केलेला स्क्रीनशॉट अपलोड करा.'
                              : 'Receipt generation is blocked to avoid issuing an incorrect acknowledgement. Please upload a sharper or cropped screenshot.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => screenshotInputRef.current?.click()}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{language === 'mr' ? 'स्पष्ट स्क्रीनशॉट निवडा' : 'Upload Clearer Screenshot'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {ocrResult && ocrResult.status === 'unreadable_essential' && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5"
                    >
                      <AlertTriangle
                        className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="space-y-0.5">
                          <p className="font-extrabold leading-snug">
                            {language === 'mr'
                              ? 'सर्व आवश्यक तपशील स्पष्ट वाचता आले नाहीत — पोच तयार करणे थांबवले आहे.'
                              : 'All essential payment details could not be read reliably — receipt generation is blocked.'}
                          </p>
                          <p className="text-xs text-amber-900 leading-relaxed">
                            {language === 'mr' ? 'गहाळ / अस्पष्ट तपशील: ' : 'Missing or unreadable: '}
                            {ocrResult.missingFields
                              .map(f => {
                                if (f === 'amount') {
                                  return language === 'mr' ? 'देणगी रक्कम' : 'Amount';
                                }
                                if (f === 'upiRef') {
                                  return language === 'mr' ? 'UPI व्यवहार क्रमांक / UTR' : 'Transaction ID / UTR';
                                }
                                if (f === 'paymentDate') {
                                  return language === 'mr' ? 'पेमेंट दिनांक' : 'Payment Date';
                                }
                                return language === 'mr' ? 'पेमेंट वेळ' : 'Payment Time';
                              })
                              .join(', ')}
                          </p>
                          <p className="text-xs text-amber-900 leading-relaxed">
                            {language === 'mr'
                              ? 'कृपया रक्कम, UTR क्रमांक, दिनांक आणि वेळ स्पष्ट दिसणारा पूर्ण स्क्रीनशॉट अपलोड करा.'
                              : 'Please upload a clearer full screenshot showing the amount, transaction ID, date, and time.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => screenshotInputRef.current?.click()}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{language === 'mr' ? 'पुन्हा प्रयत्न करा' : 'Try Again'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* Step 2: Extracted Read-Only Details + User-Entered Donor Name & City + Review Summary */}
                {ocrResult && ocrResult.status === 'ready' && (
                  <section className="rounded-2xl sm:rounded-3xl bg-white border border-orange-200/80 shadow-xs p-4 sm:p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-orange-100">
                      <h3 className="text-sm sm:text-base font-black text-orange-950">
                        {language === 'mr'
                          ? '२. तपशील तपासा आणि देणगीदार माहिती भरा'
                          : '2. Review Details & Enter Donor Info'}
                      </h3>
                      <span className="text-xs font-semibold text-orange-800">
                        {language === 'mr' ? 'रक्कम फक्त वाचण्यासाठी' : 'Amount is read-only'}
                      </span>
                    </div>

                    {/* Side-by-side comparison of original uploaded screenshot vs extracted read-only fields */}
                    <div className={screenshotPreviewUrl ? 'grid grid-cols-1 xl:grid-cols-[200px_1fr] gap-4 items-start' : ''}>
                      {screenshotPreviewUrl && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-orange-950">
                              {language === 'mr' ? 'मूळ स्क्रीनशॉट' : 'Original Screenshot'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowScreenshotModal(true)}
                              className="text-[11px] font-bold text-orange-700 hover:text-orange-900 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{language === 'mr' ? 'मोठे पहा' : 'Zoom'}</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowScreenshotModal(true)}
                            aria-label={language === 'mr' ? 'मूळ पेमेंट स्क्रीनशॉट मोठा करून पहा' : 'Open original payment screenshot in full size'}
                            className="w-full rounded-xl overflow-hidden border border-orange-200 bg-orange-50/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                          >
                            <img
                              src={screenshotPreviewUrl}
                              alt={language === 'mr' ? 'मूळ पेमेंट स्क्रीनशॉट तुलना' : 'Original payment screenshot for comparison'}
                              decoding="async"
                              className="w-full max-h-64 xl:max-h-72 object-contain mx-auto"
                            />
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 min-w-0">
                        {/* Strictly Read-Only Amount */}
                        <div className="space-y-1 min-w-0">
                          <label
                            htmlFor="ack-amount-ro"
                            className="text-xs font-bold text-orange-950 block"
                          >
                            {language === 'mr'
                              ? 'देणगी रक्कम (Read-only)'
                              : 'Extracted Amount (Read-only)'}
                          </label>
                          <input
                            id="ack-amount-ro"
                            type="text"
                            readOnly
                            value={formatIndianCurrency(ocrResult.data.amount)}
                            className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-orange-50/70 border border-orange-200 text-base font-black text-orange-950 tabular-nums cursor-not-allowed focus:outline-none"
                          />
                          <p className="text-[11px] text-slate-600 leading-snug break-words">
                            {amountToMarathiWords(ocrResult.data.amount)} ·{' '}
                            {amountToEnglishWords(ocrResult.data.amount)}
                          </p>
                        </div>

                        {/* Read-Only UPI Ref */}
                        <div className="space-y-1 min-w-0">
                          <label
                            htmlFor="ack-utr-ro"
                            className="text-xs font-bold text-orange-950 block"
                          >
                            {language === 'mr'
                              ? 'UPI व्यवहार क्रमांक / UTR'
                              : 'UPI Transaction Ref / UTR'}
                          </label>
                          <input
                            id="ack-utr-ro"
                            type="text"
                            readOnly
                            value={ocrResult.data.upiRef}
                            className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-orange-50/70 border border-orange-200 text-sm font-bold text-slate-900 tabular-nums cursor-not-allowed focus:outline-none"
                          />
                        </div>

                        {/* Extracted Payment Date/Time (Never Invented) */}
                        <div className="space-y-1 min-w-0">
                          <span className="text-xs font-bold text-orange-950 block">
                            {language === 'mr' ? 'पेमेंट दिनांक व वेळ' : 'Payment Date & Time'}
                          </span>
                          <p className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-800 flex items-center break-words leading-snug">
                            {ocrResult.data.paymentDateTime ??
                              (language === 'mr'
                                ? 'स्क्रीनशॉटमध्ये स्पष्ट दिसली नाही'
                                : 'Not visible in screenshot')}
                          </p>
                        </div>

                        {/* Display-only Beneficiary (NEVER auto-filled into Donor Name!) */}
                        <div className="space-y-1 min-w-0">
                          <span className="text-xs font-bold text-orange-950 block">
                            {language === 'mr'
                              ? 'प्राप्तकर्ता (फक्त पाहण्यासाठी)'
                              : 'Detected Beneficiary (Display Only)'}
                          </span>
                          <div className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-700 flex flex-col justify-center gap-0.5 break-words leading-snug">
                            <span>
                              {ocrResult.data.beneficiaryName ??
                                (language === 'mr' ? 'ओळखले गेले नाही' : 'Not detected')}
                            </span>
                            {ocrResult.data.beneficiaryUpiId && (
                              <span className="text-[11px] font-mono text-slate-600 break-all">
                                UPI ID: {ocrResult.data.beneficiaryUpiId}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const beneficiaryEval = evaluateDonationBeneficiary(
                        {
                          beneficiaryName: ocrResult.data.beneficiaryName,
                          beneficiaryUpiId: ocrResult.data.beneficiaryUpiId,
                          beneficiaryEvidence: ocrResult.data.beneficiaryEvidence,
                        },
                        DONATION_OFFICIAL_CONFIG
                      );

                      if (beneficiaryEval.status === 'official_match') {
                        const matchedByUpi = beneficiaryEval.matchSource === 'exact_upi_id';
                        const matchedByAlias = beneficiaryEval.matchSource === 'owner_provided_alias';
                        return (
                          <div
                            role="status"
                            className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs sm:text-sm text-emerald-950 flex items-start gap-2.5"
                          >
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5 min-w-0">
                              <p className="font-extrabold leading-snug">
                                {matchedByUpi
                                  ? language === 'mr'
                                    ? 'प्राप्तकर्ता UPI आयडी अधिकृत दरबार खात्याशी जुळला आहे (तात्पुरती पोच).'
                                    : 'Recipient UPI ID matches the official Darbar account (provisional only).'
                                  : matchedByAlias
                                    ? language === 'mr'
                                      ? 'प्राप्तकर्ता नाव दरबारच्या ओळखल्या गेलेल्या ट्रस्ट नावाशी जुळते (तात्पुरती पोच).'
                                      : 'Recipient name matches the recognized Darbar trust alias (provisional only).'
                                    : language === 'mr'
                                      ? 'प्राप्तकर्ता तपशील अधिकृत दरबार खात्याशी जुळतात (तात्पुरती पोच).'
                                      : 'Recipient details match the official Darbar account (provisional only).'}
                              </p>
                              <p className="text-xs text-emerald-900 leading-relaxed">
                                {language === 'mr'
                                  ? 'हे केवळ ऑन-डिव्हाइस वाचन आहे; बँक पेमेंट पडताळणी नसून अंतिम पुष्टी दरबारकडून स्वतंत्रपणे केली जाईल.'
                                  : 'This is an on-device match only — not bank verification. Final confirmation is subject to official Darbar records.'}
                              </p>
                            </div>
                          </div>
                        );
                      }

                      if (beneficiaryEval.status === 'conflict') {
                        return (
                          <div
                            role="alert"
                            className="rounded-xl bg-red-50 border border-red-300 p-3.5 text-xs sm:text-sm text-red-950 flex items-start gap-2.5"
                          >
                            <ShieldAlert
                              className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5 min-w-0">
                              <p className="font-extrabold leading-snug">
                                {language === 'mr'
                                  ? 'प्राप्तकर्ता तपशिलांत विसंगती आढळली आहे — पोच तयार करणे थांबवले आहे.'
                                  : 'Conflicting recipient details detected — acknowledgement blocked.'}
                              </p>
                              <p className="text-xs text-red-900 leading-relaxed">
                                {language === 'mr'
                                  ? 'स्क्रीनशॉटवरील प्राप्तकर्ता नाव आणि UPI आयडी परस्पर जुळत नाहीत किंवा एकापेक्षा जास्त प्राप्तकर्ता UPI आयडी आढळले आहेत. कृपया मूळ स्क्रीनशॉट तपासा किंवा स्पष्ट स्क्रीनशॉट अपलोड करा.'
                                  : 'The recipient name and UPI ID disagree, or multiple recipient UPI IDs were found. Please inspect your screenshot carefully or upload a clearer image.'}
                              </p>
                            </div>
                          </div>
                        );
                      }

                      if (beneficiaryEval.status === 'wrong_beneficiary') {
                        return (
                          <div
                            role="alert"
                            className="rounded-xl bg-red-50 border border-red-300 p-3.5 text-xs sm:text-sm text-red-950 flex items-start gap-2.5"
                          >
                            <ShieldAlert
                              className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5 min-w-0">
                              <p className="font-extrabold leading-snug">
                                {language === 'mr'
                                  ? 'प्राप्तकर्ता खाते दरबारच्या अधिकृत खात्याशी जुळत नाही.'
                                  : 'Recipient account does not match the official Darbar account.'}
                              </p>
                              <p className="text-xs text-red-900 leading-relaxed">
                                {language === 'mr'
                                  ? 'अधिकृत खाते: Shri Swami Samarth Seva Darbar (Getepay.gvi.SB0354302@vvsbbank). चुकीच्या प्राप्तकर्त्याच्या स्क्रीनशॉटवरून पोच तयार करता येत नाही.'
                                  : 'Official account: Shri Swami Samarth Seva Darbar (Getepay.gvi.SB0354302@vvsbbank). Acknowledgements cannot be generated for a different recipient account.'}
                              </p>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          role="alert"
                          className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5"
                        >
                          <AlertTriangle
                            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-extrabold leading-snug">
                              {language === 'mr'
                                ? 'चेतावणी: लाभार्थ्याची पडताळणी झालेली नाही (तात्पुरती पोच)'
                                : 'Warning: Beneficiary Unverified (Provisional Acknowledgement Only)'}
                            </p>
                            <p className="text-xs text-amber-900 leading-relaxed">
                              {beneficiaryEval.reason === 'incomplete_recipient_name' ||
                              beneficiaryEval.reason === 'partial_recipient_upi'
                                ? language === 'mr'
                                  ? 'स्क्रीनशॉटवरील प्राप्तकर्त्याचे पूर्ण नाव किंवा UPI आयडी स्पष्टपणे वाचता आले नाही. हा विसंगत प्राप्तकर्ता असल्याची पुष्टी नाही; कृपया मूळ स्क्रीनशॉटवरून स्वतः खात्री करा. तयार होणाऱ्या PDF पोचपावतीवरही लाभार्थी अपुष्ट असल्याची नोंद राहील.'
                                  : 'Recipient details could not be fully extracted from this screenshot (this is NOT a confirmed mismatch). Please verify against the original screenshot. The generated PDF will carry a Beneficiary Unverified warning.'
                                : language === 'mr'
                                  ? 'स्क्रीनशॉटमध्ये अधिकृत लाभार्थ्याचे नाव स्पष्ट आढळले नाही. तयार होणाऱ्या PDF पोचपावतीवरही ही चेतावणी नमूद केली जाईल. ही बँक पडताळणी नसून दरबारकडून स्वतंत्रपणे खात्री केली जाईल.'
                                  : 'The official beneficiary details could not be confirmed from this screenshot. The generated PDF will carry an explicit Beneficiary Unverified warning. This does not imply bank verification.'}
                            </p>
                          </div>
                        </div>
                      );
                    })()}

                    {/* User-Entered Donor Name & City */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-orange-100">
                      <div className="space-y-1 min-w-0">
                        <label
                          htmlFor="ack-donor-name"
                          className="text-xs font-bold text-orange-950 block"
                        >
                          {language === 'mr' ? 'देणगीदाराचे पूर्ण नाव *' : 'Donor Full Name *'}
                        </label>
                        <input
                          id="ack-donor-name"
                          type="text"
                          required
                          maxLength={80}
                          autoComplete="name"
                          enterKeyHint="next"
                          value={donorName}
                          onChange={e => handleDonorNameChange(e.target.value)}
                          placeholder={language === 'mr' ? 'आपले पूर्ण नाव' : 'Enter donor full name'}
                          className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white border border-orange-300 text-base font-semibold text-slate-900 scroll-my-20 focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <label
                          htmlFor="ack-donor-city"
                          className="text-xs font-bold text-orange-950 block"
                        >
                          {language === 'mr' ? 'शहर / गाव *' : 'City / Town *'}
                        </label>
                        <input
                          id="ack-donor-city"
                          type="text"
                          required
                          maxLength={60}
                          autoComplete="address-level2"
                          enterKeyHint="done"
                          value={city}
                          onChange={e => handleCityChange(e.target.value)}
                          placeholder={language === 'mr' ? 'उदा. जयसिंगपूर' : 'Enter city or town'}
                          className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white border border-orange-300 text-base font-semibold text-slate-900 scroll-my-20 focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                      </div>
                    </div>

                    {/* Compact Review Summary before generating acknowledgement */}
                    <div className="rounded-2xl bg-orange-50/60 border border-orange-200/80 p-3.5 space-y-2">
                      <p className="text-xs font-extrabold text-orange-950">
                        {language === 'mr'
                          ? 'पोचपावती तयार करण्यापूर्वी अंतिम आढावा'
                          : 'Final Review Before Generating Receipt'}
                      </p>
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                        <div className="flex flex-wrap gap-1">
                          <dt className="font-semibold text-slate-600">
                            {language === 'mr' ? 'नाव:' : 'Donor:'}
                          </dt>
                          <dd className="font-bold text-slate-900 break-words">
                            {donorName.trim() || '—'}
                          </dd>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <dt className="font-semibold text-slate-600">
                            {language === 'mr' ? 'शहर:' : 'City:'}
                          </dt>
                          <dd className="font-bold text-slate-900 break-words">
                            {city.trim() || '—'}
                          </dd>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <dt className="font-semibold text-slate-600">
                            {language === 'mr' ? 'रक्कम:' : 'Amount:'}
                          </dt>
                          <dd className="font-extrabold text-orange-950 tabular-nums">
                            {formatIndianCurrency(ocrResult.data.amount)}
                          </dd>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <dt className="font-semibold text-slate-600">UTR:</dt>
                          <dd className="font-bold text-slate-900 tabular-nums break-all">
                            {ocrResult.data.upiRef}
                          </dd>
                        </div>
                        <div className="flex flex-wrap gap-1 sm:col-span-2">
                          <dt className="font-semibold text-slate-600">
                            {language === 'mr' ? 'दिनांक व वेळ:' : 'Date & Time:'}
                          </dt>
                          <dd className="font-semibold text-slate-800 break-words">
                            {ocrResult.data.paymentDateTime ??
                              (language === 'mr'
                                ? 'स्क्रीनशॉटमध्ये स्पष्ट दिसली नाही'
                                : 'Not visible in screenshot')}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {formErrors.length > 0 && (
                      <div
                        role="alert"
                        className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900 space-y-1"
                      >
                        {formErrors.map((msg, i) => (
                          <p key={i} className="font-semibold">
                            • {msg}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Mandatory Unverified Notice + Original Portrait Preview */}
                    <div className="pt-3 border-t border-orange-100 flex items-center gap-3">
                      <img
                        src={DONATION_SWAMI_PORTRAIT_URL}
                        alt="श्री स्वामी समर्थ"
                        className="w-10 h-16 object-cover rounded-lg border border-orange-300 shrink-0"
                      />
                      <p className="text-xs text-slate-700 leading-relaxed min-w-0">
                        <strong className="text-orange-950">
                          {language === 'mr' ? 'महत्त्वाची सूचना: ' : 'Important Notice: '}
                        </strong>
                        {language === 'mr'
                          ? DARBAR_ACK_CONSTANTS.disclaimerMr
                          : DARBAR_ACK_CONSTANTS.disclaimerEn}{' '}
                        {language === 'mr'
                          ? 'OCR पेमेंट अधिकृतपणे प्रमाणित करू शकत नाही.'
                          : 'OCR cannot authenticate bank payments.'}
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={pdfGenerating}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition text-center leading-snug shadow-xs"
                    >
                      <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {pdfGenerating
                          ? language === 'mr'
                            ? 'पोचपावती तयार होत आहे...'
                            : 'Generating Receipt Preview...'
                          : language === 'mr'
                            ? 'पोचपावती तयार करा व प्रीव्ह्यू पहा'
                            : 'Generate & Preview Acknowledgement'}
                      </span>
                    </button>

                    {pdfError && (
                      <p role="alert" className="text-xs font-bold text-red-700">
                        {pdfError}
                      </p>
                    )}

                    {/* Persistent Post-Generation Actions (Preview Again + Download PDF without regenerating) */}
                    {receipt && (
                      <div
                        role="status"
                        className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3"
                      >
                        <div className="flex items-start gap-2.5 text-emerald-950">
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs sm:text-sm font-extrabold leading-snug">
                              {language === 'mr'
                                ? 'देणगी पोचपावती तयार आहे!'
                                : 'Donation Acknowledgement Ready!'}
                            </p>
                            <p className="text-xs tabular-nums break-words">
                              {language === 'mr' ? 'पोच क्र.: ' : 'Ack. No.: '}
                              <strong>{receipt.ackNumber}</strong> · {receipt.generatedAtIst}
                            </p>
                            <p className="text-[11px] text-emerald-900 tabular-nums break-words">
                              {language === 'mr' ? 'युनिक संदर्भ आयडी: ' : 'Ref ID: '}
                              <span className="font-mono">{receipt.ackId}</span>
                            </p>
                            <p className="text-[11px] text-emerald-900 leading-snug">
                              {receipt.isTest
                                ? 'TEST / SAMPLE — NOT VALID'
                                : language === 'mr'
                                  ? 'तात्पुरता स्थानिक क्रम (केंद्रीय अधिकृत क्रमांक नाही) · पेमेंट पुष्टी नसून केवळ पोच आहे.'
                                  : 'Device-local provisional sequence (not centralized) · Payment Unverified — subject to official Darbar confirmation.'}
                            </p>
                            {receipt.beneficiaryUnverified && (
                              <p className="text-[11px] font-bold text-amber-900 leading-snug">
                                {language === 'mr'
                                  ? 'चेतावणी: लाभार्थ्याची पडताळणी झालेली नाही (तात्पुरती पोच — बँक पडताळणी नाही).'
                                  : 'Warning: Beneficiary Unverified — provisional only (not bank-verified).'}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setShowPreviewModal(true)}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug"
                          >
                            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {language === 'mr' ? 'पुन्हा प्रीव्ह्यू पहा' : 'Preview Again'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerPdfDownload(receipt)}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug"
                          >
                            <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{language === 'mr' ? 'PDF डाउनलोड करा' : 'Download PDF'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}
              </form>

          {/* Compact Darbar Donation Contact Card */}
          <section className="rounded-2xl bg-white border border-orange-200/80 shadow-xs p-4 space-y-2.5">
            <p className="text-xs font-bold text-orange-950">
              {language === 'mr'
                ? 'देणगी व पोचपावती चौकशीसाठी दरबार संपर्क:'
                : 'Official Darbar Donation Contacts:'}
            </p>
            {renderContactLinks()}
          </section>
        </div>
      </div>

      {/* Accessible In-App Receipt Preview Modal (exact rendered A4 landscape image + Download PDF) */}
      {showPreviewModal && receipt && (
        <div
          onClick={() => setShowPreviewModal(false)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-5"
          style={{
            paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <div
            ref={previewDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-preview-title"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[90dvh] rounded-2xl sm:rounded-3xl bg-white border border-orange-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-orange-100 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 space-y-0.5">
                <h3
                  id="receipt-preview-title"
                  className="text-sm sm:text-base font-black text-orange-950 leading-snug"
                >
                  {language === 'mr'
                    ? 'देणगी पोचपावती प्रीव्ह्यू'
                    : 'Donation Acknowledgement Preview'}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-600 tabular-nums break-words">
                  {language === 'mr' ? 'पोच क्र.: ' : 'Ack. No.: '}
                  <strong>{receipt.ackNumber}</strong> · {language === 'mr' ? 'संदर्भ: ' : 'Ref: '}
                  <span className="font-mono">{receipt.ackId}</span> · {receipt.generatedAtIst}
                  {receipt.isTest ? ' · TEST / SAMPLE — NOT VALID' : ''}
                </p>
                <p className="text-[10px] text-amber-800 leading-snug">
                  {language === 'mr'
                    ? 'हा केवळ या डिव्हाइसवरील तात्पुरता क्रम आहे; केंद्रीय अधिकृत पावती क्रमांक नाही.'
                    : 'Device-local provisional sequence — not an official centralized receipt number.'}
                </p>
                {receipt.beneficiaryUnverified && (
                  <p className="text-[10px] font-bold text-amber-900 leading-snug">
                    {language === 'mr'
                      ? 'चेतावणी: लाभार्थ्याची पडताळणी झालेली नाही (बँक पडताळणी नाही).'
                      : 'Warning: Beneficiary Unverified — not bank-verified.'}
                  </p>
                )}
              </div>
              <button
                ref={previewCloseBtnRef}
                type="button"
                onClick={() => setShowPreviewModal(false)}
                aria-label={language === 'mr' ? 'प्रीव्ह्यू बंद करा' : 'Close preview'}
                className="w-10 h-10 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto bg-orange-50/40 p-3 sm:p-5 flex items-center justify-center">
              <img
                src={receipt.previewUrl}
                alt={
                  language === 'mr'
                    ? 'तयार केलेली देणगी पोचपावती प्रीव्ह्यू'
                    : 'Generated donation acknowledgement preview'
                }
                className="w-full h-auto max-h-full object-contain rounded-xl border border-amber-300 shadow-md bg-white"
              />
            </div>

            <div className="px-4 py-3 sm:px-5 sm:py-4 border-t border-orange-100 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-orange-50 text-orange-950 border border-orange-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug"
              >
                <PencilLine className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{language === 'mr' ? 'तपशील संपादित करा' : 'Edit Details'}</span>
              </button>

              <button
                type="button"
                onClick={() => triggerPdfDownload(receipt)}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer text-center leading-snug shadow-xs"
              >
                <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {receipt.isTest
                    ? language === 'mr'
                      ? 'TEST / SAMPLE PDF डाउनलोड करा'
                      : 'Download TEST / SAMPLE PDF'
                    : language === 'mr'
                      ? 'PDF डाउनलोड करा'
                      : 'Download PDF'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Full-Size Uploaded Screenshot Lightbox for Digit-by-Digit Verification */}
      {showScreenshotModal && screenshotPreviewUrl && (
        <div
          onClick={() => setShowScreenshotModal(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          style={{
            paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <div
            ref={screenshotDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="screenshot-zoom-title"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] rounded-2xl sm:rounded-3xl bg-white border border-orange-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-orange-100 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 id="screenshot-zoom-title" className="text-sm sm:text-base font-black text-orange-950 truncate">
                  {language === 'mr' ? 'मूळ पेमेंट स्क्रीनशॉट' : 'Original Payment Screenshot'}
                </h3>
                {screenshotName && (
                  <p className="text-[11px] text-slate-500 truncate">{screenshotName}</p>
                )}
              </div>
              <button
                ref={screenshotCloseBtnRef}
                type="button"
                onClick={() => setShowScreenshotModal(false)}
                aria-label={language === 'mr' ? 'बंद करा' : 'Close'}
                className="w-10 h-10 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto bg-stone-950 p-3 flex items-center justify-center">
              <img
                src={screenshotPreviewUrl}
                alt={language === 'mr' ? 'मूळ पेमेंट स्क्रीनशॉट पूर्ण दृश्य' : 'Original payment screenshot full view'}
                className="max-w-full max-h-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
      {/* Accessible Full-Size Official Darbar QR Lightbox for Older Devices */}
      {showQrZoomModal && (
        <div
          onClick={() => setShowQrZoomModal(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          style={{
            paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <div
            ref={qrZoomDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-zoom-title"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-orange-200 shadow-2xl p-4 sm:p-5 space-y-3 text-center"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="qr-zoom-title" className="text-sm sm:text-base font-black text-orange-950 truncate">
                {language === 'mr' ? 'अधिकृत दरबार देणगी QR' : 'Official Darbar Donation QR'}
              </h3>
              <button
                ref={qrZoomCloseBtnRef}
                type="button"
                onClick={() => setShowQrZoomModal(false)}
                aria-label={language === 'mr' ? 'बंद करा' : 'Close'}
                className="w-10 h-10 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-white rounded-2xl border border-amber-200 p-2 mx-auto max-w-[340px]">
              <img
                src={activeQrAssetPath}
                alt={activeQrAlt}
                className="w-full h-auto aspect-square object-contain"
              />
            </div>
            <p className="text-xs font-bold text-orange-950 select-all break-all tabular-nums">
              {DARBAR_OFFICIAL_UPI_ID}
            </p>
            <button
              type="button"
              onClick={handleCopyUpiId}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-950 border border-orange-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              {upiCopied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>{language === 'mr' ? 'UPI आयडी कॉपी झाला' : 'UPI ID Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{language === 'mr' ? 'UPI आयडी कॉपी करा' : 'Copy UPI ID'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const DonationView: React.FC = () => {
  const { language } = useLanguage();
  return (
    <DonationErrorBoundary language={language}>
      <DonationViewInner />
    </DonationErrorBoundary>
  );
};
