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
