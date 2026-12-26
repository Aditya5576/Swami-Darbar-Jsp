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
  version: '2.6.0',
  releaseId: '2026-12-25-mp062-update',
  dateMr: 'डिसेंबर २०२६ अपडेट',
  dateEn: 'December 2026 Update',
  summaryMr: 'या अपडेटमधील प्रमुख नवीन सुविधा व सुधारणा:',
  summaryEn: 'Key additions and improvements in this update:',
  items: [
    {
      id: 'granth-sangrah',
      kind: 'upgrade',
      titleMr: 'नवीन ग्रंथ संग्रह',
      titleEn: 'New Sacred Books',
      mr: 'श्री स्वामी चरित्र सारामृतासोबत आता श्री दुर्गा सप्तशती आणि श्री मल्हारी सप्तशती ऑफलाईन वाचनासाठी उपलब्ध आहेत.',
      en: 'Shri Durga Saptashati and Shri Malhari Saptashati are now available offline with Shri Swami Charitra Saramrut.',
    },
    {
      id: 'comfortable-reading',
      kind: 'upgrade',
      titleMr: 'सुंदर व शांत वाचन',
      titleEn: 'Comfortable Reading',
      mr: 'ग्रंथ, स्तोत्रे, मंत्र व आरत्यांसाठी एकसमान मांडणी, सहज अक्षर आकार आणि आवडीची वाचन थीम दिली आहे.',
      en: 'A peaceful reading layout for books, Stotras, Mantras, and Aartis with easy text size and theme choices.',
    },
    {
      id: 'annapurna-aarti-and-icons',
      kind: 'upgrade',
      titleMr: 'अन्नपूर्णा आरती व पारंपरिक चिन्हे',
      titleEn: 'Annapurna Aarti & Icons',
      mr: 'सकाळी १०:३० च्या नैवेद्य आरतीत जय अन्नपूर्णा माता आरती जोडली असून, अ‍ॅपमध्ये पारंपरिक भक्तीमय चिन्हे वापरली आहेत.',
      en: 'Added Jay Annapurna Mata Aarti to the morning Naivedya sequence and traditional devotional icons across the app.',
    },
    {
      id: 'rudraksha-japa-mala',
      kind: 'upgrade',
      titleMr: 'नवीन रुद्राक्ष जपमाळ',
      titleEn: 'Refined Rudraksha Japa Mala',
      mr: 'अधिक नैसर्गिक १०८ मण्यांची रुद्राक्ष जपमाळ, प्रत्येक टॅपवर सहज प्रतिसाद आणि पूर्ण झालेल्या माळांची मोठ्या अक्षरात स्पष्ट नोंद.',
      en: 'A more realistic 108-bead Rudraksha mala with smooth tap feedback and a large, clear count of completed malas.',
    },
    {
      id: 'search-and-navigation',
      kind: 'upgrade',
      titleMr: 'सहज शोध व वेगवान वापर',
      titleEn: 'Easy Search & Faster Use',
      mr: 'मराठी व इंग्रजी अक्षरांत सहज शोध, पुढील अध्यायावर तत्काळ जाता येणे आणि अधिक सुरळीत अनुभव.',
      en: 'Search easily in Marathi or English letters, jump straight to the top of chapters, and enjoy smoother scrolling.',
    },
    {
      id: 'typing-and-reliability',
      kind: 'fix',
      titleMr: 'टाईपिंग व अ‍ॅप सुधारणा',
      titleEn: 'Typing & Stability Fixes',
      mr: 'फॉर्ममध्ये टाईप करताना स्क्रीन न सरकण्याची सुधारणा, ऑफलाईन प्रगती जतन आणि प्रत्येक अपडेटची अचूक माहिती.',
      en: 'Steadier form typing, saved offline progress with backups, and accurate update messages after each release.',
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
