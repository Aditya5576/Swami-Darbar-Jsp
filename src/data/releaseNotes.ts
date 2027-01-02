declare const __APP_BUILD_ID__: string | undefined;

export interface ReleaseChangeItem {
  id: string;
  kind: 'upgrade' | 'fix';
  titleMr: string;
  titleEn: string;
  mr: string;
  en: string;
}

export interface AppReleaseNote {
  version: string;
  /** Unique identifier per published release or milestone update (changes only when release notes change). */
  releaseId: string;
  dateMr: string;
  dateEn: string;
  summaryMr: string;
  summaryEn: string;
  items: ReleaseChangeItem[];
}

export const RELEASE_SEEN_STORAGE_KEY = 'swami_seen_release_key_v1';

/**
 * Single source of truth for app updates & fixes.
 * PERMANENT RELEASE GATE: For every production release, update `version` (matched with
 * package.json), assign a new unique `releaseId`, and write concise, grouped, devotee-friendly
 * MR/EN headings & one-line descriptions strictly from completed, verified work synced with
 * docs/CHANGE_LOG.md. Avoid generic labels ("Upgraded"/"Updated"), jargon, and pending claims.
 * Never change `releaseId` unnecessarily during intermediate development iterations.
 */
export const LATEST_RELEASE: AppReleaseNote = {
  version: '2.7.1',
  releaseId: '2027-01-02-v2-7-1-release',
  dateMr: 'जानेवारी २०२७ — आवृत्ती २.७.१',
  dateEn: 'January 2027 — Release 2.7.1',
  summaryMr: 'या आवृत्तीतील प्रमुख दुरुस्त्या व सुरक्षा सुधारणा:',
  summaryEn: 'Key fixes and security improvements in this release:',
  items: [
    {
      id: 'upi-ocr-apps',
      kind: 'upgrade',
      titleMr: 'UPI अ‍ॅप्समधील स्क्रीनशॉट वाचन सुधारणा',
      titleEn: 'Improved UPI Screenshot Recognition',
      mr: 'विविध UPI अ‍ॅप्समधील बहुओळी प्राप्तकर्ता नावे, दोन ओळींत विभागलेले UPI आयडी, मराठी-इंग्रजी-हिंदी मजकूर व UPI Lite स्क्रीनशॉट अधिक अचूकपणे वाचले जातात.',
      en: 'Reads multiline recipient names, wrapped UPI IDs, English/Marathi/Hindi labels, and UPI Lite screenshots more accurately across UPI apps.',
    },
    {
      id: 'paytm-beneficiary-fix',
      kind: 'fix',
      titleMr: 'Paytm प्राप्तकर्ता व UPI आयडी दुरुस्ती',
      titleEn: 'Paytm Beneficiary & Wrapped UPI Fix',
      mr: 'अधिकृत ट्रस्ट नाव आणि तुटलेला अधिकृत UPI आयडी अचूक ओळखून चुकीची सूचना टाळते; अपूर्ण व विसंगत तपशील स्पष्टपणे वेगळे दाखवते.',
      en: 'Recognizes the official Trust name and wrapped official UPI ID to prevent false mismatches, clearly separating incomplete details from conflicts.',
    },
    {
      id: 'gallery-privacy-cache',
      kind: 'upgrade',
      titleMr: 'गॅलरी गोपनीयता व कॅशे व्यवस्थापन',
      titleEn: 'Gallery Privacy & Cache Management',
      mr: 'दर्शन गॅलरीतील जुनी माहिती मर्यादित काळासाठीच जतन होते, काढून टाकलेली छायाचित्रे आपोआप साफ होतात आणि रिकामा अल्बम स्वच्छपणे दाखवला जातो.',
      en: 'Shorter gallery cache retention, automatic cleanup of removed photos from gallery caches, and clean empty-album handling.',
    },
    {
      id: 'security-hardening',
      kind: 'upgrade',
      titleMr: 'सर्व्हर सुरक्षा व पॅकेज संरक्षण',
      titleEn: 'Server Security & Package Protection',
      mr: 'डाउनलोड मर्यादा अधिक सुरक्षित केली, सुसंगत सुरक्षा पॅकेज अद्ययावत केले आणि रिपोर्ट-ओन्ली सुरक्षितता हेडर स्तर जोडला.',
      en: 'Hardened download rate limiting, updated compatible security dependencies, and added a Report-Only security header baseline.',
    },
    {
      id: 'donation-safeguards',
      kind: 'fix',
      titleMr: 'तात्पुरती देणगी पावती व सुरक्षा जतन',
      titleEn: 'Provisional Donation Safeguards',
      mr: 'अधिकृत QR, पेमेंट-अपडताळित सूचना, दुबार व अयशस्वी व्यवहार तपासणी आणि डिव्हाइसवरीलच प्रक्रिया पूर्वीप्रमाणे सुरक्षित आहेत; अपडेटनंतर जुने उघडलेले टॅब बंद करून पुन्हा उघडा.',
      en: 'Official QR, payment-unverified warnings, duplicate/failed/pending checks, and on-device processing remain intact—please close and reopen open tabs after updating.',
    },
  ],
};

export function getRuntimeBuildId(): string {
  try {
    if (typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.trim().length > 0) {
      return __APP_BUILD_ID__;
    }
  } catch {
    // Fallback outside Vite bundle (e.g., Node test runner)
  }
  return 'local';
}

export function getActiveReleaseKey(releaseId?: string): string {
  const resolvedId =
    typeof releaseId === 'string' && releaseId.trim().length > 0
      ? releaseId.trim()
      : LATEST_RELEASE.releaseId;
  return `${LATEST_RELEASE.version}:${resolvedId}`;
}

export function hasUnreadRelease(
  storage?: Pick<Storage, 'getItem'> | null,
  releaseId?: string
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;

  if (!store) return false;
  try {
    const seen = store.getItem(RELEASE_SEEN_STORAGE_KEY);
    return seen !== getActiveReleaseKey(releaseId);
  } catch {
    return false;
  }
}

export function markReleaseAsSeen(
  storage?: Pick<Storage, 'setItem'> | null,
  releaseId?: string
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;

  if (!store) return;
  try {
    store.setItem(RELEASE_SEEN_STORAGE_KEY, getActiveReleaseKey(releaseId));
  } catch {
    // Ignore private-mode storage quota errors
  }
}
