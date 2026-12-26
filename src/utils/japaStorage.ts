export const JAPA_COUNT_KEY = 'swami_current_japa_count';
export const TOTAL_MALAS_KEY = 'swami_total_malas';
export const MAX_JAPA_BEADS = 108;

export type StorageWriteErrorType = 'unavailable' | 'quota' | 'unknown';

export interface StorageWriteResult {
  ok: boolean;
  errorType?: StorageWriteErrorType;
}

export interface LoadedJapaProgress {
  japaCount: number;
  totalMalas: number;
  storageAvailable: boolean;
  hadMalformedJapaCount: boolean;
  hadMalformedTotalMalas: boolean;
}

function classifyStorageError(err: unknown): StorageWriteErrorType {
  if (err && typeof err === 'object') {
    const maybeErr = err as { name?: string; code?: number };
    if (
      maybeErr.name === 'QuotaExceededError' ||
      maybeErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      maybeErr.code === 22 ||
      maybeErr.code === 1014
    ) {
      return 'quota';
    }
    if (maybeErr.name === 'SecurityError') {
      return 'unavailable';
    }
  }
  if (typeof localStorage === 'undefined') {
    return 'unavailable';
  }
  return 'unknown';
}

function parseStrictNonNegativeInt(
  raw: string | null,
  maxExclusive?: number
): { value: number | null; malformed: boolean } {
  if (raw === null) return { value: null, malformed: false };
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return { value: null, malformed: true };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { value: null, malformed: true };
  }
  if (typeof maxExclusive === 'number' && parsed >= maxExclusive) {
    return { value: null, malformed: true };
  }
  return { value: parsed, malformed: false };
}

/**
 * Safely reads saved Japa bead count and Mala total without mutating or
 * overwriting existing storage during initialization.
 */
export function loadJapaProgress(): LoadedJapaProgress {
  let rawMalas: string | null = null;
  let rawCount: string | null = null;
  let storageAvailable = true;

  try {
    if (typeof localStorage === 'undefined') {
      storageAvailable = false;
    } else {
      rawMalas = localStorage.getItem(TOTAL_MALAS_KEY);
      rawCount = localStorage.getItem(JAPA_COUNT_KEY);
    }
  } catch {
    return {
      japaCount: 0,
      totalMalas: 0,
      storageAvailable: false,
      hadMalformedJapaCount: false,
      hadMalformedTotalMalas: false,
    };
  }

  const malasParsed = parseStrictNonNegativeInt(rawMalas);
  const countParsed = parseStrictNonNegativeInt(rawCount, MAX_JAPA_BEADS);

  return {
    japaCount: countParsed.value ?? 0,
    totalMalas: malasParsed.value ?? 0,
    storageAvailable,
    hadMalformedJapaCount: countParsed.malformed,
    hadMalformedTotalMalas: malasParsed.malformed,
  };
}

export function saveJapaCount(japaCount: number): StorageWriteResult {
  const safeCount =
    Number.isSafeInteger(japaCount) && japaCount >= 0 && japaCount < MAX_JAPA_BEADS ? japaCount : 0;
  try {
    if (typeof localStorage === 'undefined') {
      return { ok: false, errorType: 'unavailable' };
    }
    localStorage.setItem(JAPA_COUNT_KEY, String(safeCount));
    return { ok: true };
  } catch (err) {
    return { ok: false, errorType: classifyStorageError(err) };
  }
}

export function saveTotalMalas(totalMalas: number): StorageWriteResult {
  const safeMalas = Number.isSafeInteger(totalMalas) && totalMalas >= 0 ? totalMalas : 0;
  try {
    if (typeof localStorage === 'undefined') {
      return { ok: false, errorType: 'unavailable' };
    }
    localStorage.setItem(TOTAL_MALAS_KEY, String(safeMalas));
    return { ok: true };
  } catch (err) {
    return { ok: false, errorType: classifyStorageError(err) };
  }
}

export function saveJapaProgress(japaCount: number, totalMalas?: number): StorageWriteResult {
  const countResult = saveJapaCount(japaCount);
  if (!countResult.ok) return countResult;

  if (typeof totalMalas === 'number') {
    return saveTotalMalas(totalMalas);
  }
  return { ok: true };
}

export interface JapaTransitionState {
  japaCount: number;
  totalMalas: number;
  completedMala: boolean;
  lastCompletedMalaUndoable: boolean;
}

/**
 * Pure deterministic bead increment handler (0..107 -> 1..107, 107 -> 0 with totalMalas + 1).
 */
export function computeJapaIncrement(currentCount: number, currentTotalMalas: number): JapaTransitionState {
  const safeCount =
    Number.isSafeInteger(currentCount) && currentCount >= 0 && currentCount < MAX_JAPA_BEADS
      ? currentCount
      : 0;
  const safeMalas = Number.isSafeInteger(currentTotalMalas) && currentTotalMalas >= 0 ? currentTotalMalas : 0;
  const nextCount = safeCount + 1;
  if (nextCount >= MAX_JAPA_BEADS) {
    return {
      japaCount: 0,
      totalMalas: safeMalas + 1,
      completedMala: true,
      lastCompletedMalaUndoable: true,
    };
  }
  return {
    japaCount: nextCount,
    totalMalas: safeMalas,
    completedMala: false,
    lastCompletedMalaUndoable: false,
  };
}

/**
 * Pure deterministic undo handler. Allows undoing an accidental 108th chant ONLY when
 * `lastCompletedMalaUndoable` is true so previously completed malas can never be corrupted.
 */
export function computeJapaUndo(
  currentCount: number,
  currentTotalMalas: number,
  lastCompletedMalaUndoable: boolean
): { applied: boolean; revertedMala: boolean; japaCount: number; totalMalas: number; lastCompletedMalaUndoable: boolean } {
  const safeCount =
    Number.isSafeInteger(currentCount) && currentCount >= 0 && currentCount < MAX_JAPA_BEADS
      ? currentCount
      : 0;
  const safeMalas = Number.isSafeInteger(currentTotalMalas) && currentTotalMalas >= 0 ? currentTotalMalas : 0;

  if (safeCount > 0) {
    return {
      applied: true,
      revertedMala: false,
      japaCount: safeCount - 1,
      totalMalas: safeMalas,
      lastCompletedMalaUndoable: false,
    };
  }
  if (lastCompletedMalaUndoable && safeMalas > 0) {
    return {
      applied: true,
      revertedMala: true,
      japaCount: MAX_JAPA_BEADS - 1,
      totalMalas: safeMalas - 1,
      lastCompletedMalaUndoable: false,
    };
  }
  return {
    applied: false,
    revertedMala: false,
    japaCount: safeCount,
    totalMalas: safeMalas,
    lastCompletedMalaUndoable: false,
  };
}

export const JAPA_FEEDBACK_PREFS_KEY = 'swami_japa_feedback_prefs_v1';

export interface JapaFeedbackPrefs {
  vibrate: boolean;
}

export function loadJapaFeedbackPrefs(): JapaFeedbackPrefs {
  try {
    if (typeof localStorage === 'undefined') {
      return { vibrate: true };
    }
    const raw = localStorage.getItem(JAPA_FEEDBACK_PREFS_KEY);
    if (!raw) return { vibrate: true };
    const parsed = JSON.parse(raw) as Partial<{ vibrate: boolean }>;
    return {
      vibrate: typeof parsed.vibrate === 'boolean' ? parsed.vibrate : true,
    };
  } catch {
    return { vibrate: true };
  }
}

export function saveJapaFeedbackPrefs(prefs: JapaFeedbackPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(JAPA_FEEDBACK_PREFS_KEY, JSON.stringify({ vibrate: Boolean(prefs.vibrate) }));
  } catch {
    // Non-critical UI preference — never block counting
  }
}

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;

export function formatJapaNumber(value: number, language: 'mr' | 'en'): string {
  const safe = Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const formatted = safe.toLocaleString('en-IN');
  if (language === 'mr') {
    return formatted.replace(/\d/g, digit => DEVANAGARI_DIGITS[Number(digit)] ?? digit);
  }
  return formatted;
}

export interface FormattedCompletedMalas {
  countText: string;
  labelText: string;
  fullText: string;
}

/**
 * Natural Marathi/English singular & plural labels for completed malas:
 * - 0 -> "० माळा पूर्ण" / "0 Malas Completed"
 * - 1 -> "१ माळ पूर्ण" / "1 Mala Completed"
 * - 2+ -> "२ माळा पूर्ण" / "2 Malas Completed"
 */
export function formatCompletedMalasLabel(
  totalMalas: number,
  language: 'mr' | 'en'
): FormattedCompletedMalas {
  const safe = Number.isSafeInteger(totalMalas) && totalMalas >= 0 ? totalMalas : 0;
  const countText = formatJapaNumber(safe, language);
  const labelText =
    language === 'mr'
      ? safe === 1
        ? 'माळ पूर्ण'
        : 'माळा पूर्ण'
      : safe === 1
      ? 'Mala Completed'
      : 'Malas Completed';
  return {
    countText,
    labelText,
    fullText: `${countText} ${labelText}`,
  };
}
