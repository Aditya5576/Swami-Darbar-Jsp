import type { ParayanMode, ReaderFontSize, ReaderTheme } from '../data/saramrut';
import type { StorageWriteErrorType, StorageWriteResult } from './japaStorage';

export interface SaramrutLastReadState {
  adhyayId: number;
  scrollPercent: number;
  updatedAt: string;
}

export interface SaramrutReaderPrefs {
  fontSize: ReaderFontSize;
  theme: ReaderTheme;
}

export const SARAMRUT_STORAGE_KEYS = {
  parayanMode: 'swami_saramrut_parayan_mode',
  completed: 'swami_saramrut_completed_adhyays',
  bookmark: 'swami_saramrut_bookmark',
  lastRead: 'swami_saramrut_last_read',
  prefs: 'swami_saramrut_reader_prefs',
} as const;

export const DEFAULT_SARAMRUT_PARAYAN_MODE: ParayanMode = '7day';
export const DEFAULT_SARAMRUT_READER_PREFS: SaramrutReaderPrefs = {
  fontSize: 'md',
  theme: 'parchment',
};

const VALID_MODES = new Set<ParayanMode>(['3day', '7day', '21day']);
const VALID_FONT_SIZES = new Set<ReaderFontSize>(['sm', 'md', 'lg', 'xl']);
const VALID_THEMES = new Set<ReaderTheme>(['parchment', 'light', 'night']);

function isValidAdhyayId(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 21;
}

function classifyWriteError(err: unknown): StorageWriteErrorType {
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

function safeReadJson(key: string): { present: boolean; parsed: unknown; error: boolean } {
  try {
    if (typeof localStorage === 'undefined') {
      return { present: false, parsed: undefined, error: true };
    }
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') {
      return { present: false, parsed: undefined, error: false };
    }
    return { present: true, parsed: JSON.parse(raw) as unknown, error: false };
  } catch {
    return { present: false, parsed: undefined, error: true };
  }
}

export function loadSaramrutParayanMode(): ParayanMode {
  const { present, parsed } = safeReadJson(SARAMRUT_STORAGE_KEYS.parayanMode);
  if (!present || typeof parsed !== 'string' || !VALID_MODES.has(parsed as ParayanMode)) {
    return DEFAULT_SARAMRUT_PARAYAN_MODE;
  }
  return parsed as ParayanMode;
}

export function loadSaramrutCompletedAdhyays(): number[] {
  const { present, parsed } = safeReadJson(SARAMRUT_STORAGE_KEYS.completed);
  if (!present || !Array.isArray(parsed)) {
    return [];
  }
  const unique = new Set<number>();
  for (const item of parsed) {
    if (isValidAdhyayId(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function loadSaramrutBookmark(): number | null {
  const { present, parsed } = safeReadJson(SARAMRUT_STORAGE_KEYS.bookmark);
  if (!present || parsed === null) return null;
  return isValidAdhyayId(parsed) ? parsed : null;
}

export function loadSaramrutLastRead(): SaramrutLastReadState | null {
  const { present, parsed } = safeReadJson(SARAMRUT_STORAGE_KEYS.lastRead);
  if (!present || !parsed || typeof parsed !== 'object') return null;

  const obj = parsed as Partial<SaramrutLastReadState>;
  if (!isValidAdhyayId(obj.adhyayId)) return null;

  const rawPercent = typeof obj.scrollPercent === 'number' && Number.isFinite(obj.scrollPercent)
    ? obj.scrollPercent
    : 0;
  const scrollPercent = Math.max(0, Math.min(100, Math.round(rawPercent)));
  const updatedAt = typeof obj.updatedAt === 'string' && obj.updatedAt.trim() ? obj.updatedAt : '';

  return {
    adhyayId: obj.adhyayId,
    scrollPercent,
    updatedAt,
  };
}

export function loadSaramrutReaderPrefs(): SaramrutReaderPrefs {
  const { present, parsed } = safeReadJson(SARAMRUT_STORAGE_KEYS.prefs);
  if (!present || !parsed || typeof parsed !== 'object') {
    return { ...DEFAULT_SARAMRUT_READER_PREFS };
  }
  const obj = parsed as Partial<SaramrutReaderPrefs>;
  return {
    fontSize:
      typeof obj.fontSize === 'string' && VALID_FONT_SIZES.has(obj.fontSize as ReaderFontSize)
        ? (obj.fontSize as ReaderFontSize)
        : DEFAULT_SARAMRUT_READER_PREFS.fontSize,
    theme:
      typeof obj.theme === 'string' && VALID_THEMES.has(obj.theme as ReaderTheme)
        ? (obj.theme as ReaderTheme)
        : DEFAULT_SARAMRUT_READER_PREFS.theme,
  };
}

export function saveSaramrutStorageValue(key: string, value: unknown): StorageWriteResult {
  try {
    if (typeof localStorage === 'undefined') {
      return { ok: false, errorType: 'unavailable' };
    }
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    return { ok: false, errorType: classifyWriteError(err) };
  }
}
