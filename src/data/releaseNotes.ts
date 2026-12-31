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
  version: '2.7.0',
  releaseId: '2026-12-30-v2-7-0-release',
  dateMr: 'डिसेंबर २०२६ — आवृत्ती २.७.०',
  dateEn: 'December 2026 — Release 2.7.0',
  summaryMr: 'या नवीन आवृत्तीतील प्रमुख सुविधा व सुधारणा:',
  summaryEn: 'Key additions and improvements in this release:',
  items: [
    {
      id: 'calendar-2027',
      kind: 'upgrade',
      titleMr: 'अधिकृत २०२७ दिनदर्शिका',
      titleEn: 'Official 2027 Darbar Calendar',
      mr: 'जयसिंगपूर दरबारची संपूर्ण २०२७ दिनदर्शिका — सण, एकादशी, भागवत एकादशी, ग्रहण माहिती व ६ प्रकारचे मुहूर्त आता ऑफलाईन उपलब्ध आहेत.',
      en: 'The complete official 2027 Darbar calendar—festivals, Ekadashis, paired Bhagwat Ekadashis, eclipse notes, and six Muhurat categories—is available offline.',
    },
    {
      id: 'calendar-festivals-ui',
      kind: 'upgrade',
      titleMr: 'दिनदर्शिका व सण विभाग सुधारणा',
      titleEn: 'Calendar & Festivals UI Improvements',
      mr: 'सणांची पूर्ण नावे न कापता स्पष्ट दिसतात; दिवस तपशील, पारायण चिन्हे, सुलभ गाळणी व २०२६–२०२८ अचूक लेबल सुधारले आहेत.',
      en: 'Full unwrapped festival names, cleaner Day Details hierarchy, Parayan markers, accessible category filters, and accurate 2026–2028 labels.',
    },
    {
      id: 'granth-reader-nav',
      kind: 'upgrade',
      titleMr: 'ग्रंथ व सुलभ वाचन नेव्हिगेशन',
      titleEn: 'Granth & Reader Navigation',
      mr: 'वेगवान मराठी-इंग्रजी शोध, बाहेर टॅप करताच मेन्यू बंद होण्याची सोय आणि मंत्र व आरती वाचनात नेहमी दिसणारे बॅक बटण जोडले आहे.',
      en: 'Faster bilingual search, outside-tap dismissal for reader menus, persistent Back buttons in Mantra and devotional readers, and smoother reading.',
    },
    {
      id: 'kendra-gallery',
      kind: 'upgrade',
      titleMr: 'केंद्र सेवा व दर्शन गॅलरी',
      titleEn: 'Kendra Services & Gallery',
      mr: 'केंद्र सेवा पानांची सुसंगत मांडणी केली आहे आणि मंदिर दर्शन गॅलरी आता नवीन छायाचित्रे प्रथम दाखवते.',
      en: 'Consistent Kendra service pages and a refreshed Darbar photo gallery that shows the newest shared photos first.',
    },
    {
      id: 'annapurna-yojana',
      kind: 'upgrade',
      titleMr: 'श्री माता अन्नपूर्णा योजना',
      titleEn: 'Shri Mata Annapurna Yojana',
      mr: 'प्रत्येकी ₹15 च्या सहा मासिक सेवा (एकत्रित ₹90), स्वेच्छेने वैयक्तिक सेवा सहभाग आणि दर महिन्याच्या १० तारखेच्या विनंतीसह नवीन कॉम्पॅक्ट स्मरणपत्र.',
      en: 'New compact monthly reminder presenting the six ₹15 Sevas (₹90 combined), voluntary individual participation, and the 10th-of-month deadline.',
    },
    {
      id: 'offline-backup-japa-donation',
      kind: 'fix',
      titleMr: 'ऑफलाईन, बॅकअप, जप व देणगी',
      titleEn: 'Offline, Backup, Japa & Donation',
      mr: 'सुरक्षित १०८ जपमाळ जतन, वैयक्तिक बॅकअप-पुनर्स्थापना, विश्वसनीय देणगी पावती व ऑफलाईन PDF, तसेच स्थिर ऑफलाईन वापर; अपडेटनंतर जुने उघडलेले टॅब बंद करून पुन्हा उघडा.',
      en: 'Safer 108-bead Japa saving, reliable personal backup/restore, dependable donation receipts and offline PDF downloads, and steady offline access—please close and reopen open tabs after updating.',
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
