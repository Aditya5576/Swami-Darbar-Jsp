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

export const JAPA_STATE_JOURNAL_KEY = 'swami_japa_state_journal_v1';

interface JapaJournalRecord {
  v: 1;
  prevCount: number;
  prevMalas: number;
  nextCount: number;
  nextMalas: number;
}

export interface JapaStatePair {
  japaCount: number;
  totalMalas: number;
}

export interface AtomicJapaWriteResult {
  ok: boolean;
  committed: 'next' | 'prev' | 'journal_pending';
  state: JapaStatePair;
  rolledBack: boolean;
  errorType?: StorageWriteErrorType;
}

function parseJournalRecord(raw: string | null): JapaJournalRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<JapaJournalRecord>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) return null;
    const isCount = (n: unknown): n is number =>
      typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n < MAX_JAPA_BEADS;
    const isMalas = (n: unknown): n is number =>
      typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
    if (
      !isCount(parsed.prevCount) ||
      !isMalas(parsed.prevMalas) ||
      !isCount(parsed.nextCount) ||
      !isMalas(parsed.nextMalas)
    ) {
      return null;
    }
    return {
      v: 1,
      prevCount: parsed.prevCount,
      prevMalas: parsed.prevMalas,
      nextCount: parsed.nextCount,
      nextMalas: parsed.nextMalas,
    };
  } catch {
    return null;
  }
}

function sanitizeCount(value: number): number {
  return Number.isSafeInteger(value) && value >= 0 && value < MAX_JAPA_BEADS ? value : 0;
}

function sanitizeMalas(value: number): number {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function resolveDefaultStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Pure shared split-brain recovery helper used by both `loadJapaProgress` and
 * `personalBackup.ts` so reload recovery and backup export always agree on the
 * authoritative Japa state without modifying legacy keys.
 */
export function resolveRecoveredJapaPair(
  rawCount: string | null,
  rawMalas: string | null,
  rawJournal: string | null
): {
  japaCount: number;
  totalMalas: number;
  countMalformed: boolean;
  malasMalformed: boolean;
  hasRawKeys: boolean;
  recoveredFromJournal: boolean;
} {
  const malasParsed = parseStrictNonNegativeInt(rawMalas);
  const countParsed = parseStrictNonNegativeInt(rawCount, MAX_JAPA_BEADS);
  const hasRawKeys = rawCount !== null || rawMalas !== null;

  let japaCount = countParsed.value ?? 0;
  let totalMalas = malasParsed.value ?? 0;
  let recoveredFromJournal = false;

  // Recover ONLY if legacy keys are genuinely half-written relative to a valid pending journal
  // (never overrides corrupt legacy values or a complete external backup restore).
  const journal = parseJournalRecord(rawJournal);
  if (
    journal &&
    !countParsed.malformed &&
    !malasParsed.malformed &&
    countParsed.value !== null &&
    malasParsed.value !== null
  ) {
    const countMatchesPrev = countParsed.value === journal.prevCount;
    const countMatchesNext = countParsed.value === journal.nextCount;
    const malasMatchesPrev = malasParsed.value === journal.prevMalas;
    const malasMatchesNext = malasParsed.value === journal.nextMalas;
    const isSplitWrite =
      (countMatchesNext && malasMatchesPrev) || (countMatchesPrev && malasMatchesNext);
    if (isSplitWrite) {
      japaCount = journal.nextCount;
      totalMalas = journal.nextMalas;
      recoveredFromJournal = true;
    }
  }

  return {
    japaCount,
    totalMalas,
    countMalformed: countParsed.malformed,
    malasMalformed: malasParsed.malformed,
    hasRawKeys,
    recoveredFromJournal,
  };
}

/**
 * Safely reads saved Japa bead count and Mala total without mutating or
 * overwriting existing storage during initialization.
 * If an interrupted partial write left legacy keys split-brain matching an
 * active recovery journal (`prev` vs `next`), recovers the complete atomic `next`
 * state in memory so a completed mala is never lost or duplicated across reload.
 */
export function loadJapaProgress(explicitStorage?: Storage | null): LoadedJapaProgress {
  let rawMalas: string | null = null;
  let rawCount: string | null = null;
  let rawJournal: string | null = null;
  let storageAvailable = true;

  try {
    const store = explicitStorage !== undefined ? explicitStorage : resolveDefaultStorage();
    if (!store) {
      storageAvailable = false;
    } else {
      rawMalas = store.getItem(TOTAL_MALAS_KEY);
      rawCount = store.getItem(JAPA_COUNT_KEY);
      rawJournal = store.getItem(JAPA_STATE_JOURNAL_KEY);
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

  const resolved = resolveRecoveredJapaPair(rawCount, rawMalas, rawJournal);

  return {
    japaCount: resolved.japaCount,
    totalMalas: resolved.totalMalas,
    storageAvailable,
    hadMalformedJapaCount: resolved.countMalformed,
    hadMalformedTotalMalas: resolved.malasMalformed,
  };
}

function tryRestoreLegacyKey(store: Storage, key: string, prevRaw: string | null): boolean {
  try {
    if (prevRaw === null) {
      if (typeof store.removeItem === 'function') {
        store.removeItem(key);
      }
    } else {
      store.setItem(key, prevRaw);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Atomically persists a Japa state transition across both legacy keys
 * (`swami_current_japa_count` and `swami_total_malas`) using a write-ahead
 * single-key journal + rollback:
 * 1. Writes the atomic journal FIRST (if it fails, legacy keys are untouched).
 * 2. Writes both legacy keys; if either fails, rolls back both legacy keys AND
 *    clears the journal.
 * 3. If rollback itself fails (simulated hard crash/persistent write failure),
 *    leaves the atomic journal intact so `loadJapaProgress()` recovers the full
 *    `next` pair with zero lost or duplicated malas.
 * 4. On full commit, deletes the temporary journal so legacy keys remain the sole
 *    steady-state source of truth (100% compatible with personal backup/restore).
 */
export function persistJapaTransitionAtomic(
  prev: JapaStatePair,
  next: JapaStatePair,
  explicitStorage?: Storage | null
): AtomicJapaWriteResult {
  const safePrev: JapaStatePair = {
    japaCount: sanitizeCount(prev.japaCount),
    totalMalas: sanitizeMalas(prev.totalMalas),
  };
  const safeNext: JapaStatePair = {
    japaCount: sanitizeCount(next.japaCount),
    totalMalas: sanitizeMalas(next.totalMalas),
  };

  let store: Storage | null = null;
  try {
    store = explicitStorage !== undefined ? explicitStorage : resolveDefaultStorage();
  } catch (err) {
    return {
      ok: false,
      committed: 'prev',
      state: safePrev,
      rolledBack: true,
      errorType: classifyStorageError(err),
    };
  }
  if (!store) {
    return {
      ok: false,
      committed: 'prev',
      state: safePrev,
      rolledBack: true,
      errorType: 'unavailable',
    };
  }

  let prevRawCount: string | null = null;
  let prevRawMalas: string | null = null;
  try {
    prevRawCount = store.getItem(JAPA_COUNT_KEY);
    prevRawMalas = store.getItem(TOTAL_MALAS_KEY);
  } catch (err) {
    return {
      ok: false,
      committed: 'prev',
      state: safePrev,
      rolledBack: true,
      errorType: classifyStorageError(err),
    };
  }

  const updateCount = safeNext.japaCount !== safePrev.japaCount || prevRawCount === null;
  const updateMalas = safeNext.totalMalas !== safePrev.totalMalas || prevRawMalas === null;

  // Fast path: single-key bead increment (no mala boundary crossed)
  if (updateCount && !updateMalas) {
    try {
      store.setItem(JAPA_COUNT_KEY, String(safeNext.japaCount));
      return { ok: true, committed: 'next', state: safeNext, rolledBack: false };
    } catch (err) {
      return {
        ok: false,
        committed: 'prev',
        state: safePrev,
        rolledBack: true,
        errorType: classifyStorageError(err),
      };
    }
  }
  if (!updateCount && updateMalas) {
    try {
      store.setItem(TOTAL_MALAS_KEY, String(safeNext.totalMalas));
      return { ok: true, committed: 'next', state: safeNext, rolledBack: false };
    } catch (err) {
      return {
        ok: false,
        committed: 'prev',
        state: safePrev,
        rolledBack: true,
        errorType: classifyStorageError(err),
      };
    }
  }
  if (!updateCount && !updateMalas) {
    return { ok: true, committed: 'next', state: safeNext, rolledBack: false };
  }

  // Dual-key atomic path (completion 107 -> 0+M+1, undo 0+M -> 107+M-1, resetAll -> 0+0)
  const journalPayload: JapaJournalRecord = {
    v: 1,
    prevCount: safePrev.japaCount,
    prevMalas: safePrev.totalMalas,
    nextCount: safeNext.japaCount,
    nextMalas: safeNext.totalMalas,
  };

  try {
    store.setItem(JAPA_STATE_JOURNAL_KEY, JSON.stringify(journalPayload));
  } catch (err) {
    // Journal failed before touching either legacy key -> storage remains cleanly at safePrev
    return {
      ok: false,
      committed: 'prev',
      state: safePrev,
      rolledBack: true,
      errorType: classifyStorageError(err),
    };
  }

  let countWritten = false;
  let malasWritten = false;
  let writeError: unknown = null;

  try {
    store.setItem(JAPA_COUNT_KEY, String(safeNext.japaCount));
    countWritten = true;
    store.setItem(TOTAL_MALAS_KEY, String(safeNext.totalMalas));
    malasWritten = true;
  } catch (err) {
    writeError = err;
  }

  if (countWritten && malasWritten) {
    try {
      if (typeof store.removeItem === 'function') {
        store.removeItem(JAPA_STATE_JOURNAL_KEY);
      }
    } catch {
      // Harmless: journal matches committed legacy values identically
    }
    return { ok: true, committed: 'next', state: safeNext, rolledBack: false };
  }

  // Partial failure: attempt full rollback of any modified legacy key + journal cleanup
  const rollbackCountOk = countWritten
    ? tryRestoreLegacyKey(store, JAPA_COUNT_KEY, prevRawCount)
    : true;
  const rollbackMalasOk = malasWritten
    ? tryRestoreLegacyKey(store, TOTAL_MALAS_KEY, prevRawMalas)
    : true;

  if (rollbackCountOk && rollbackMalasOk) {
    try {
      if (typeof store.removeItem === 'function') {
        store.removeItem(JAPA_STATE_JOURNAL_KEY);
      }
    } catch {
      // Wait: if journal couldn't be removed while legacy keys are cleanly back at prev,
      // reload split-brain guard ignores journal when BOTH legacy keys match prev!
    }
    return {
      ok: false,
      committed: 'prev',
      state: safePrev,
      rolledBack: true,
      errorType: classifyStorageError(writeError),
    };
  }

  // Hard failure where rollback also failed: keep the atomic journal intact so reload recovers safeNext!
  return {
    ok: false,
    committed: 'journal_pending',
    state: safeNext,
    rolledBack: false,
    errorType: classifyStorageError(writeError),
  };
}

export function saveJapaCount(japaCount: number): StorageWriteResult {
  const safeCount = sanitizeCount(japaCount);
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
  const safeMalas = sanitizeMalas(totalMalas);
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
  if (typeof totalMalas === 'number') {
    const current = loadJapaProgress();
    const res = persistJapaTransitionAtomic(
      { japaCount: current.japaCount, totalMalas: current.totalMalas },
      { japaCount, totalMalas }
    );
    return res.ok ? { ok: true } : { ok: false, errorType: res.errorType };
  }
  return saveJapaCount(japaCount);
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
