/**
 * Shared, offline-first, zero-dependency bilingual search engine (M07).
 * Supports Devanagari Marathi/Sanskrit, English, Romanized Marathi/Sanskrit,
 * transliteration/spelling variants, partial words, bounded typo matching,
 * Marathi/English digits, flexible spacing/case, and mixed MR+EN queries.
 *
 * IMPORTANT: Never mutates displayed sacred text; all normalization is strictly
 * for search comparison and ranking.
 */

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const DEVANAGARI_VOWELS: Record<string, string> = {
  'अ': 'a',
  'आ': 'a',
  'इ': 'i',
  'ई': 'i',
  'उ': 'u',
  'ऊ': 'u',
  'ऋ': 'ri',
  'ॠ': 'ri',
  'ए': 'e',
  'ऐ': 'ai',
  'ओ': 'o',
  'औ': 'au',
  'ऑ': 'o',
  'ॲ': 'a',
  'ऍ': 'a',
};

const DEVANAGARI_MATRAS: Record<string, string> = {
  'ा': 'a',
  'ि': 'i',
  'ी': 'i',
  'ु': 'u',
  'ू': 'u',
  'ृ': 'ri',
  'ॄ': 'ri',
  'े': 'e',
  'ै': 'ai',
  'ो': 'o',
  'ौ': 'au',
  'ॉ': 'o',
  'ॅ': 'a',
};

const DEVANAGARI_CONSONANTS: Record<string, string> = {
  'क': 'k',
  'ख': 'kh',
  'ग': 'g',
  'घ': 'gh',
  'ङ': 'n',
  'च': 'ch',
  'छ': 'chh',
  'ज': 'j',
  'झ': 'jh',
  'ञ': 'n',
  'ट': 't',
  'ठ': 'th',
  'ड': 'd',
  'ढ': 'dh',
  'ण': 'n',
  'त': 't',
  'थ': 'th',
  'द': 'd',
  'ध': 'dh',
  'न': 'n',
  'प': 'p',
  'फ': 'ph',
  'ब': 'b',
  'भ': 'bh',
  'म': 'm',
  'य': 'y',
  'र': 'r',
  'ऱ': 'r',
  'ल': 'l',
  'ळ': 'l',
  'व': 'v',
  'श': 'sh',
  'ष': 'sh',
  'स': 's',
  'ह': 'h',
  'क़': 'k',
  'ख़': 'kh',
  'ग़': 'g',
  'ज़': 'j',
  'ड़': 'd',
  'ढ़': 'dh',
  'फ़': 'f',
};

const VIRAMA = '्';
const ANUSVARA = 'ं';
const CHANDRABINDU = 'ँ';
const VISARGA = 'ः';
const NUKTA = '़';

/**
 * Common devotional spelling aliases collapsed to a shared canonical key so
 * users searching in Marathi, English, or varied Romanizations match reliably.
 */
const ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['shri', 'sri', 'shree', 'sree'],
  ['aarti', 'arti', 'arati', 'aarati'],
  ['saptashati', 'shaptashati', 'shaptsati', 'saptsati', 'saptashatee', 'saptshati'],
  ['adhyay', 'adhyaya', 'adhyaay', 'chapter'],
  ['pragat', 'prakat'],
  ['purnima', 'pournima', 'poornima', 'punam'],
  ['amavasya', 'amawasya', 'amavas', 'amawas'],
  ['ekadashi', 'ekadasi', 'agyaras'],
  ['sankashti', 'sankashta', 'sankasti'],
  ['navratri', 'navaratra', 'navratra', 'navaratre'],
  ['jayanti', 'jayantee'],
  ['khandoba', 'khanderaya', 'khanderay', 'khanderav', 'khanderao', 'malhari'],
  ['durga', 'durgadevi'],
  ['swami', 'svami', 'swamee'],
  ['samarth', 'samartha'],
  ['stotra', 'stotram'],
  ['kavach', 'kavacham', 'kawach'],
  ['sukta', 'suktam', 'sookta'],
  ['ashtak', 'ashtakam', 'astak'],
  ['mantra', 'mantram'],
  ['japa', 'jap'],
  ['prastavana', 'preface'],
  ['parayan', 'parayana'],
  ['prarthana', 'prayer'],
  ['utsav', 'utsava', 'festival', 'festivals'],
  ['seva', 'sewa'],
  ['jaysingpur', 'jayasingpur'],
  ['tali', 'thali'],
  ['champashashti', 'champashasti'],
  ['mahashivratri', 'shivratri', 'shivaratri'],
  ['gudipadwa', 'gudipadava', 'padwa', 'padava'],
  ['datta', 'dattatreya'],
  ['ganesh', 'ganesha', 'ganpati', 'ganapati'],
  ['hanuman', 'maruti'],
  ['jay', 'jai'],
  ['diwali', 'deepavali', 'dipavali'],
  ['dasara', 'dussehra', 'vijayadashami'],
  ['rakshabandhan', 'rakhi'],
  ['shravan', 'sravan', 'shrawan'],
  ['margashirsha', 'margashirsh', 'margsirsh'],
  ['ashwin', 'ashvin', 'ashwina'],
  ['bhadrapad', 'bhadrapada'],
  ['kartik', 'kartika', 'kartiki'],
  ['chaitra', 'chaitri'],
  ['vaishakh', 'vaishakha'],
  ['jyeshtha', 'jyestha'],
  ['ashadh', 'ashadha', 'ashadi'],
  ['paush', 'poush'],
  ['magh', 'magha', 'maghi'],
  ['phalgun', 'phalguna', 'falgun'],
  ['donation', 'daan', 'dakshina'],
  ['muhurat', 'muhurta'],
  ['navachandi', 'navchandi'],
  ['annapurna', 'annapoorna', 'anapurna'],
];

const ALIAS_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const group of ALIAS_GROUPS) {
    const canonical = group[0];
    for (const alias of group) {
      map[alias] = canonical;
    }
  }
  return map;
})();

/** Normalize Marathi/Devanagari digits to ASCII digits. */
export function normalizeDigits(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += DEVANAGARI_DIGITS[ch] ?? ch;
  }
  return out;
}

/**
 * Lightweight phonetic transliteration from Devanagari to simplified Latin.
 * Drops inherent trailing 'a' for natural Marathi word matching (e.g. सारामृत -> saramrit/saramrut).
 */
export function transliterateDevanagariToLatin(input: string): string {
  const src = normalizeDigits(input);
  let out = '';
  const len = src.length;
  for (let i = 0; i < len; i++) {
    const ch = src[i];
    if (ch === '\u200d' || ch === '\u200c' || ch === '\ufeff' || ch === NUKTA) continue;
    if (DEVANAGARI_CONSONANTS[ch]) {
      out += DEVANAGARI_CONSONANTS[ch];
      const next = src[i + 1];
      if (next === VIRAMA) {
        i += 1;
      } else if (next && DEVANAGARI_MATRAS[next]) {
        out += DEVANAGARI_MATRAS[next];
        i += 1;
      } else if (next === ANUSVARA || next === CHANDRABINDU) {
        out += 'an';
        i += 1;
      } else if (next === VISARGA) {
        out += 'ah';
        i += 1;
      } else if (next && (DEVANAGARI_CONSONANTS[next] || DEVANAGARI_VOWELS[next])) {
        // Add inherent vowel only between consonants inside a word
        out += 'a';
      }
      continue;
    }
    if (DEVANAGARI_VOWELS[ch]) {
      out += DEVANAGARI_VOWELS[ch];
      continue;
    }
    if (DEVANAGARI_MATRAS[ch]) {
      out += DEVANAGARI_MATRAS[ch];
      continue;
    }
    if (ch === ANUSVARA || ch === CHANDRABINDU) {
      out += 'n';
      continue;
    }
    if (ch === VISARGA) {
      out += 'h';
      continue;
    }
    if (ch === VIRAMA) continue;
    out += ch;
  }
  return out;
}

/** Normalize punctuation, zero-width marks, case, spacing, and digits. */
export function normalizeRawText(input: string): string {
  if (!input) return '';
  return normalizeDigits(input)
    .toLowerCase()
    .replace(/[\u200c\u200d\ufeff\u093c\u0951-\u0954]/g, '')
    .replace(/[।॥|,:;!?'"“”‘’()[\]{}<>/_–—\-+=.*#@~`\\^&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Canonical phonetic form collapsing common Romanization spelling differences. */
export function toPhoneticKey(input: string): string {
  const latin = transliterateDevanagariToLatin(normalizeRawText(input));
  return latin
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/shh/g, 'sh')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/chh/g, 'ch')
    .replace(/jh/g, 'j')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Aggressive vowel-light skeleton for matching Romanized Marathi vowel variance (e.g. saptashati/saptsati/saramrut/saramrit). */
function toConsonantSkeleton(phonetic: string): string {
  if (!phonetic) return '';
  return phonetic.replace(/(?<!^)[aeiou]/g, '');
}

function canonicalizeToken(token: string): string {
  if (ALIAS_MAP[token]) return ALIAS_MAP[token];
  const phon = toPhoneticKey(token);
  if (ALIAS_MAP[phon]) return ALIAS_MAP[phon];
  return token;
}

function getAliasCanonicals(token: string): string[] {
  const out = new Set<string>();
  const direct = ALIAS_MAP[token];
  if (direct) out.add(direct);
  const latin = transliterateDevanagariToLatin(token).replace(/[^a-z0-9]/g, '');
  if (latin && ALIAS_MAP[latin]) out.add(ALIAS_MAP[latin]);
  const phon = toPhoneticKey(token);
  if (phon && ALIAS_MAP[phon]) out.add(ALIAS_MAP[phon]);
  return Array.from(out);
}

/**
 * Bounded Damerau-Levenshtein distance with early exit once exceeding maxDist.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev = new Int32Array(lb + 1);
  let curr = new Int32Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      let val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (val < rowMin) rowMin = val;
      curr[j] = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[lb];
}

export interface PreparedSearchQuery {
  raw: string;
  normalized: string;
  phonetic: string;
  tokens: Array<{
    raw: string;
    latin: string;
    phonetic: string;
    skeleton: string;
    canonicals: string[];
    isNumeric: boolean;
  }>;
}

export function prepareSearchQuery(query: string): PreparedSearchQuery | null {
  const normalized = normalizeRawText(query);
  if (!normalized) return null;
  const phonetic = toPhoneticKey(normalized);
  const parts = normalized.split(' ').filter(Boolean);
  const tokens = parts.map(raw => {
    const latin = transliterateDevanagariToLatin(raw).replace(/[^a-z0-9]/g, '');
    const phon = toPhoneticKey(raw).replace(/\s+/g, '');
    return {
      raw,
      latin,
      phonetic: phon,
      skeleton: phon.length >= 4 ? toConsonantSkeleton(phon) : '',
      canonicals: getAliasCanonicals(raw),
      isNumeric: /^\d+$/.test(raw),
    };
  });
  return { raw: query, normalized, phonetic, tokens };
}

export interface SearchableIndex {
  norm: string;
  compact: string;
  latin: string;
  phonetic: string;
  phoneticCompact: string;
  words: string[];
  phoneticWords: string[];
  skeletonWords: string[];
  canonicalWords: Set<string>;
}

const MAX_SEARCH_INDEX_CACHE = 3072;
const searchIndexCache = new Map<string, SearchableIndex>();

/** Pre-normalize text fields for fast repeated scoring (bounded LRU cache avoids re-transliterating per keystroke across 2026–2028). */
export function buildSearchIndex(fields: (string | number | null | undefined)[]): SearchableIndex {
  const joined = fields.filter(v => v !== null && v !== undefined && String(v).trim() !== '').join(' ');
  const cached = searchIndexCache.get(joined);
  if (cached) {
    searchIndexCache.delete(joined);
    searchIndexCache.set(joined, cached);
    return cached;
  }

  const norm = normalizeRawText(joined);
  const compact = norm.replace(/\s+/g, '');
  const latin = transliterateDevanagariToLatin(norm).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const phonetic = toPhoneticKey(norm);
  const phoneticCompact = phonetic.replace(/\s+/g, '');
  const words = norm ? norm.split(' ') : [];
  const latinWords = latin ? latin.split(' ') : [];
  const phoneticWords = phonetic ? phonetic.split(' ') : [];
  const skeletonWords = phoneticWords.map(w => (w.length >= 4 ? toConsonantSkeleton(w) : w));
  const canonicalWords = new Set<string>();
  for (const w of words) {
    canonicalWords.add(canonicalizeToken(w));
    for (const c of getAliasCanonicals(w)) canonicalWords.add(c);
  }
  for (const w of latinWords) {
    canonicalWords.add(canonicalizeToken(w));
    for (const c of getAliasCanonicals(w)) canonicalWords.add(c);
  }
  for (const w of phoneticWords) {
    const c = ALIAS_MAP[w];
    if (c) canonicalWords.add(c);
  }
  const built: SearchableIndex = {
    norm,
    compact,
    latin,
    phonetic,
    phoneticCompact,
    words,
    phoneticWords,
    skeletonWords,
    canonicalWords,
  };
  if (searchIndexCache.size >= MAX_SEARCH_INDEX_CACHE) {
    const firstKey = searchIndexCache.keys().next().value;
    if (firstKey !== undefined) searchIndexCache.delete(firstKey);
  }
  searchIndexCache.set(joined, built);
  return built;
}

function scoreSingleToken(
  token: PreparedSearchQuery['tokens'][number],
  idx: SearchableIndex
): number {
  const t = token.raw;
  if (!t) return 0;

  // Numeric tokens require exact token match (avoids "1" matching "10/11/21")
  if (token.isNumeric) {
    if (idx.words.includes(t)) return 90;
    if (t.length >= 2 && idx.norm.includes(t)) return 55;
    return 0;
  }

  // 1. Exact word match (raw or transliterated)
  if (idx.words.includes(t)) return 90;
  if (token.latin && idx.latin.split(' ').includes(token.latin)) return 85;

  // 2. Prefix word match
  for (const w of idx.words) {
    if (t.length >= 2 && w.startsWith(t)) return 70;
  }
  if (token.latin && token.latin.length >= 2) {
    for (const w of idx.phoneticWords) {
      if (token.phonetic && w.startsWith(token.phonetic)) return 66;
    }
  }

  // 3. Direct substring & space-stripped compound word match (e.g. लक्ष्मीपूजन <-> लक्ष्मी पूजन)
  if (t.length >= 2 && idx.norm.includes(t)) return 56;
  if (t.length >= 3 && idx.compact.includes(t)) return 54;
  if (token.latin && token.latin.length >= 3 && idx.latin.includes(token.latin)) return 52;
  if (token.phonetic && token.phonetic.length >= 5 && idx.phoneticCompact.includes(token.phonetic)) return 49;

  // 4. Transliteration / spelling alias match
  for (const c of token.canonicals) {
    if (idx.canonicalWords.has(c)) return 48;
  }

  // 5. Phonetic word match (exact or prefix or substring for len >= 3)
  if (token.phonetic && token.phonetic.length >= 3) {
    for (const pw of idx.phoneticWords) {
      if (pw === token.phonetic) return 46;
      if (pw.startsWith(token.phonetic) && token.phonetic.length >= 3) return 42;
    }
    if (idx.phonetic.includes(token.phonetic) && token.phonetic.length >= 4) return 38;
  }

  // 6. Consonant skeleton match (handles vowel variations like saramrut/saramrit or saptashati/saptsati)
  if (token.skeleton && token.skeleton.length >= 4) {
    for (const sw of idx.skeletonWords) {
      if (sw === token.skeleton) return 34;
    }
  }

  // 7. Bounded fuzzy typo match (strict thresholds to avoid noisy results & quadratic blowup on huge inputs)
  const ft = token.phonetic || token.latin || t;
  if (ft.length >= 4 && ft.length <= 40) {
    const maxDist = ft.length >= 7 ? 2 : 1;
    let best = maxDist + 1;
    for (const pw of idx.phoneticWords) {
      if (pw.length < 3) continue;
      // Quick first-char check when maxDist === 1 avoids false positives like "ram" vs "sam"
      if (maxDist === 1 && pw[0] !== ft[0] && pw[1] !== ft[0]) continue;
      const dist = boundedEditDistance(ft, pw, maxDist);
      if (dist < best) best = dist;
      if (best === 1) break;
    }
    if (best <= maxDist) {
      return best === 1 ? 26 : 18;
    }
  }

  return 0;
}

/**
 * Returns a positive relevance score if the item matches the query, or 0 if not.
 * All tokens in a multi-token query must match (AND semantics with bilingual tolerance).
 */
export function scoreSearchMatch(
  prepared: PreparedSearchQuery | null,
  primaryFields: (string | number | null | undefined)[],
  secondaryFields: (string | number | null | undefined)[] = []
): number {
  if (!prepared) return 1;

  const primaryIdx = buildSearchIndex(primaryFields);
  const combinedIdx = secondaryFields.length > 0
    ? buildSearchIndex([...primaryFields, ...secondaryFields])
    : primaryIdx;

  // Whole-phrase boost
  const normCompact = prepared.normalized.replace(/\s+/g, '');
  const phonCompact = prepared.phonetic.replace(/\s+/g, '');
  let phraseBoost = 0;
  if (primaryIdx.norm === prepared.normalized) {
    phraseBoost = 120;
  } else if (primaryIdx.norm.includes(prepared.normalized) && prepared.normalized.length >= 2) {
    phraseBoost = 95;
  } else if (normCompact.length >= 3 && primaryIdx.compact.includes(normCompact)) {
    phraseBoost = 88;
  } else if (prepared.phonetic.length >= 3 && primaryIdx.phonetic.includes(prepared.phonetic)) {
    phraseBoost = 65;
  } else if (phonCompact.length >= 5 && primaryIdx.phoneticCompact.includes(phonCompact)) {
    phraseBoost = 58;
  } else if (combinedIdx.norm.includes(prepared.normalized) && prepared.normalized.length >= 2) {
    phraseBoost = 50;
  } else if (normCompact.length >= 3 && combinedIdx.compact.includes(normCompact)) {
    phraseBoost = 44;
  }

  let tokenSum = 0;
  for (const token of prepared.tokens) {
    const pScore = scoreSingleToken(token, primaryIdx);
    const sScore = pScore > 0 ? pScore : scoreSingleToken(token, combinedIdx) * 0.85;
    if (sScore <= 0) return 0; // Require every query token to match (prevents noise)
    tokenSum += sScore;
  }

  return Math.round(phraseBoost + tokenSum / Math.max(1, prepared.tokens.length));
}

/** Convenience boolean check for simple section filtering. */
export function matchesBilingualQuery(
  query: string,
  primaryFields: (string | number | null | undefined)[],
  secondaryFields: (string | number | null | undefined)[] = []
): boolean {
  const prepared = prepareSearchQuery(query);
  if (!prepared) return true;
  return scoreSearchMatch(prepared, primaryFields, secondaryFields) > 0;
}

/** Rank and filter items by descending relevance score. */
export function searchAndRank<T>(
  items: readonly T[],
  query: string,
  getPrimary: (item: T) => (string | number | null | undefined)[],
  getSecondary?: (item: T) => (string | number | null | undefined)[]
): T[] {
  const prepared = prepareSearchQuery(query);
  if (!prepared) return [...items];

  const scored: Array<{ item: T; score: number }> = [];
  for (const item of items) {
    const score = scoreSearchMatch(
      prepared,
      getPrimary(item),
      getSecondary ? getSecondary(item) : undefined
    );
    if (score > 0) {
      scored.push({ item, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map(entry => entry.item);
}
