import catalogMeta from './catalogMeta.json';
import type {
  DigitalGranthId,
  GranthCatalogEntry,
  GranthCatalogSectionMeta,
  GranthDocument,
} from './granthTypes';

export const GRANTH_CATALOG: readonly GranthCatalogEntry[] = [
  {
    id: 'saramrut',
    titleMr: 'श्री स्वामी चरित्र सारामृत',
    titleEn: 'Shri Swami Charitra Saramrut',
    subtitleMr: '२१ अध्याय · पारायण ट्रॅकरसह',
    subtitleEn: '21 Adhyays · with Parayan tracker',
    badgeMr: 'नित्य पारायण',
    badgeEn: 'Daily Parayan',
    sectionCount: 21,
    isDigitalChunk: false,
    ownerVerification: 'existing',
    searchKeywords: [
      'swami charitra saramrut',
      'saramrut',
      'parayan',
      'adhyay',
      'akkalkot',
      'स्वामी चरित्र सारामृत',
      'सारामृत',
      'पारायण',
    ],
  },
  {
    id: 'durga',
    titleMr: 'श्री दुर्गा सप्तशती',
    titleEn: 'Shri Durga Saptashati',
    subtitleMr: 'प्राकृत भावार्थ टीका · ३१ विभाग',
    subtitleEn: 'Prakrit Bhavarth Tika · 31 sections',
    badgeMr: 'नवरात्र · कुलदेवता',
    badgeEn: 'Navratri · Kuldevata',
    sectionCount: 31,
    isDigitalChunk: true,
    ownerVerification: 'pending',
    hasPendingUnresolved: false,
    omissionNoteMr:
      'मूळ उपलब्ध स्कॅन प्रतीत प्रस्तावना (अ.क्र. १) समाविष्ट नसल्याने ती मालकांच्या मान्यतेनुसार वगळण्यात आली आहे.',
    omissionNoteEn:
      'Preface (index item 1) is unavailable in the supplied scan and is omitted with owner approval.',
    searchKeywords: [
      'durga saptashati',
      'saptashati',
      'shaptashati',
      'devi',
      'navachandi',
      'navratri',
      'kavach',
      'argala',
      'kilak',
      'ratrisukta',
      'devisukta',
      'rahasya',
      'दुर्गा सप्तशती',
      'सप्तशती',
      'देवी',
      'नवचंडी',
    ],
  },
  {
    id: 'malhari',
    titleMr: 'श्री मल्हारी सप्तशती',
    titleEn: 'Shri Malhari Saptashati',
    subtitleMr: 'सेवा कुलदैवताची · प्रस्तावनेसह २५ विभाग',
    subtitleEn: 'Seva Kuldaivatachi · 25 sections with preface',
    badgeMr: 'खंडेराय · कुलदैवत',
    badgeEn: 'Khanderaya · Kuldaivat',
    sectionCount: 25,
    isDigitalChunk: true,
    ownerVerification: 'pending',
    hasPendingUnresolved: false,
    omissionNoteMr: null,
    omissionNoteEn: null,
    searchKeywords: [
      'malhari saptashati',
      'malhari',
      'khandoba',
      'khanderaya',
      'martand',
      'jejuri',
      'yelkot',
      'tali bharane',
      'champashashti',
      'मल्हारी सप्तशती',
      'मल्हारी',
      'खंडोबा',
      'खंडेराय',
      'जेजुरी',
      'तळी भरणे',
    ],
  },
];

export const GRANTH_SECTIONS_META: Record<DigitalGranthId, readonly GranthCatalogSectionMeta[]> = {
  durga: catalogMeta.durga as GranthCatalogSectionMeta[],
  malhari: catalogMeta.malhari as GranthCatalogSectionMeta[],
};

const loadedCache: Partial<Record<DigitalGranthId, GranthDocument>> = {};
const loadingPromises: Partial<Record<DigitalGranthId, Promise<GranthDocument>>> = {};

export function getGranthCatalogEntry(id: string): GranthCatalogEntry | undefined {
  return GRANTH_CATALOG.find(item => item.id === id);
}

/**
 * Dynamically imports the requested Granth chunk so the initial startup bundle
 * stays lightweight while Workbox still precaches both JSON chunks for offline reading.
 */
export async function loadGranthDocument(id: DigitalGranthId): Promise<GranthDocument> {
  const cached = loadedCache[id];
  if (cached) return cached;

  const existingPromise = loadingPromises[id];
  if (existingPromise) return existingPromise;

  const promise = (
    id === 'durga'
      ? import('./durgaSaptashati.json')
      : import('./malhariSaptashati.json')
  ).then(mod => {
    const doc = (mod.default ?? mod) as unknown as GranthDocument;
    loadedCache[id] = doc;
    delete loadingPromises[id];
    return doc;
  }).catch(err => {
    delete loadingPromises[id];
    throw err;
  });

  loadingPromises[id] = promise;
  return promise;
}
