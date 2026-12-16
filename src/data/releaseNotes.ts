declare const __APP_BUILD_ID__: string | undefined;

export interface ReleaseChangeItem {
  id: string;
  kind: 'upgrade' | 'fix';
  mr: string;
  en: string;
}

export interface AppReleaseNote {
  version: string;
  dateMr: string;
  dateEn: string;
  summaryMr: string;
  summaryEn: string;
  items: ReleaseChangeItem[];
}

export const RELEASE_SEEN_STORAGE_KEY = 'swami_seen_release_key_v1';

/**
 * Single source of truth for app updates & fixes.
 * Update `version` and `items` whenever publishing new changes.
 * In production builds, Vite also injects a unique `__APP_BUILD_ID__`
 * so every republish automatically triggers the post-splash update popup once.
 */
export const LATEST_RELEASE: AppReleaseNote = {
  version: '2.6.0',
  dateMr: 'नवीन आवृत्ती',
  dateEn: 'Latest Release',
  summaryMr: 'सेवेकऱ्यांच्या सोयीसाठी खालील नवीन सुविधा व सुधारणा केल्या आहेत:',
  summaryEn: 'Here is what we upgraded and fixed in this update:',
  items: [
    {
      id: 'datta-jayanti-saptah-2026',
      kind: 'upgrade',
      mr: 'डिसेंबर २०२६ दिनदर्शिकेत दि. १६ ते २४ डिसेंबर दरम्यानच्या संपूर्ण ९ दिवसांच्या "श्रीदत्त जयंती अखंड नाम, जप, यज्ञ सप्ताह" उत्सवाचे विशेष हायलाईट, प्रत्येक दिवसाचे याग/हवन वेळापत्रक, दुपारी १२:३९ वा. श्रीदत्त जन्मोत्सव, प्रहरे सेवा वेळा व मूळ पत्रक पहाण्याची सुविधा!',
      en: 'Highlighted all 9 days of Shree Datta Jayanti Akhand Naam-Jap-Yadnya Saptah (16–24 Dec 2026) on the calendar with per-day Yag/Havan rituals, 12:39 PM Janmotsav timing, Prahare Seva shifts, and an official poster viewer.',
    },
    {
      id: 'stotra-sangrah-library',
      kind: 'upgrade',
      mr: 'नित्यसेवा विभागात नवीन "स्तोत्र संग्रह" — स्वामी समर्थ मानस पूजा, हनुमान चालीसा, मारुती स्तोत्र, राम रक्षा, शिव रक्षा, शिवस्तुती, घोरकष्टोद्धरण, सिद्ध मंगल, व्यंकटेश स्तोत्र (मराठी व संस्कृत), विष्णू सहस्रनाम, संकट नाशन गणेश, देवी सूक्त व श्री सूक्त अशी १४ स्तोत्रे ऑफलाईन वाचनासह!',
      en: 'New "Stotra Sangrah" tab in Seva with all 14 sacred Stotras available 100% offline with deity filter chips, search, font sizing, reading themes, and temple bell.',
    },
    {
      id: 'storage-and-reliability',
      kind: 'fix',
      mr: 'ब्राऊझर स्टोरेज बंद असल्यासही कॅलेंडर व नोंदी सुरक्षित चालतात; नोंद सेव्ह न झाल्यास मजकूर जतन राहतो.',
      en: 'Protected calendar notes and language state when browser storage is restricted, preserving typed notes on save failure.',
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

export function getActiveReleaseKey(buildId: string = getRuntimeBuildId()): string {
  return `${LATEST_RELEASE.version}:${buildId}`;
}

export function hasUnreadRelease(
  storage?: Pick<Storage, 'getItem'> | null,
  buildId?: string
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
    return seen !== getActiveReleaseKey(buildId);
  } catch {
    return false;
  }
}

export function markReleaseAsSeen(
  storage?: Pick<Storage, 'setItem'> | null,
  buildId?: string
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;

  if (!store) return;
  try {
    store.setItem(RELEASE_SEEN_STORAGE_KEY, getActiveReleaseKey(buildId));
  } catch {
    // Ignore private-mode storage quota errors
  }
}
