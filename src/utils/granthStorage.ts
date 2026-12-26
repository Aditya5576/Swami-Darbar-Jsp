import type { ReaderFontSize, ReaderTheme } from '../data/saramrut';
import type { DigitalGranthId } from '../data/granth/granthTypes';

export interface GranthLastReadState {
  sectionId: string;
  scrollPercent: number;
  updatedAt: number;
}

export interface GranthReaderPrefs {
  fontSize: ReaderFontSize;
  theme: ReaderTheme;
}

export interface GranthProgressState {
  completedSections: string[];
  bookmarks: string[];
  lastRead: GranthLastReadState | null;
  readerPrefs: GranthReaderPrefs;
}

export const GRANTH_STORAGE_KEYS: Record<
  DigitalGranthId,
  {
    completed: string;
    bookmarks: string;
    lastRead: string;
    prefs: string;
  }
> = {
  durga: {
    completed: 'swami_granth_durga_completed',
    bookmarks: 'swami_granth_durga_bookmarks',
    lastRead: 'swami_granth_durga_last_read',
    prefs: 'swami_granth_durga_prefs',
  },
  malhari: {
    completed: 'swami_granth_malhari_completed',
    bookmarks: 'swami_granth_malhari_bookmarks',
    lastRead: 'swami_granth_malhari_last_read',
    prefs: 'swami_granth_malhari_prefs',
  },
};

export const ALL_GRANTH_STORAGE_KEY_LIST: readonly string[] = [
  ...Object.values(GRANTH_STORAGE_KEYS.durga),
  ...Object.values(GRANTH_STORAGE_KEYS.malhari),
];

export const DEFAULT_GRANTH_PREFS: GranthReaderPrefs = {
  fontSize: 'md',
  theme: 'parchment',
};

const VALID_FONT_SIZES = new Set<ReaderFontSize>(['sm', 'md', 'lg', 'xl']);
const VALID_THEMES = new Set<ReaderTheme>(['parchment', 'light', 'night']);
const SECTION_ID_REGEX = /^[a-z0-9_]{2,64}$/;

export function isValidGranthSectionId(val: unknown): val is string {
  return typeof val === 'string' && SECTION_ID_REGEX.test(val);
}

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage errors
  }
}

function parseStringIdList(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (isValidGranthSectionId(item) && !seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function loadGranthProgress(id: DigitalGranthId): GranthProgressState {
  const keys = GRANTH_STORAGE_KEYS[id];
  const completedSections = parseStringIdList(safeGet(keys.completed));
  const bookmarks = parseStringIdList(safeGet(keys.bookmarks));

  let lastRead: GranthLastReadState | null = null;
  try {
    const rawLast = safeGet(keys.lastRead);
    if (rawLast) {
      const parsed = JSON.parse(rawLast);
      if (
        parsed &&
        typeof parsed === 'object' &&
        isValidGranthSectionId(parsed.sectionId) &&
        typeof parsed.scrollPercent === 'number' &&
        Number.isFinite(parsed.scrollPercent) &&
        typeof parsed.updatedAt === 'number' &&
        Number.isFinite(parsed.updatedAt)
      ) {
        lastRead = {
          sectionId: parsed.sectionId,
          scrollPercent: Math.max(0, Math.min(100, Math.round(parsed.scrollPercent))),
          updatedAt: parsed.updatedAt,
        };
      }
    }
  } catch {
    lastRead = null;
  }

  let readerPrefs: GranthReaderPrefs = { ...DEFAULT_GRANTH_PREFS };
  try {
    const rawPrefs = safeGet(keys.prefs);
    if (rawPrefs) {
      const parsed = JSON.parse(rawPrefs);
      if (parsed && typeof parsed === 'object') {
        readerPrefs = {
          fontSize: VALID_FONT_SIZES.has(parsed.fontSize) ? parsed.fontSize : DEFAULT_GRANTH_PREFS.fontSize,
          theme: VALID_THEMES.has(parsed.theme) ? parsed.theme : DEFAULT_GRANTH_PREFS.theme,
        };
      }
    }
  } catch {
    readerPrefs = { ...DEFAULT_GRANTH_PREFS };
  }

  return { completedSections, bookmarks, lastRead, readerPrefs };
}

export function saveGranthCompleted(id: DigitalGranthId, sectionIds: string[]): void {
  const unique = Array.from(new Set(sectionIds.filter(isValidGranthSectionId)));
  safeSet(GRANTH_STORAGE_KEYS[id].completed, JSON.stringify(unique));
}

export function saveGranthBookmarks(id: DigitalGranthId, sectionIds: string[]): void {
  const unique = Array.from(new Set(sectionIds.filter(isValidGranthSectionId)));
  safeSet(GRANTH_STORAGE_KEYS[id].bookmarks, JSON.stringify(unique));
}

export function saveGranthLastRead(id: DigitalGranthId, lastRead: GranthLastReadState): void {
  if (!isValidGranthSectionId(lastRead.sectionId)) return;
  safeSet(
    GRANTH_STORAGE_KEYS[id].lastRead,
    JSON.stringify({
      sectionId: lastRead.sectionId,
      scrollPercent: Math.max(0, Math.min(100, Math.round(lastRead.scrollPercent))),
      updatedAt: Number.isFinite(lastRead.updatedAt) ? lastRead.updatedAt : Date.now(),
    })
  );
}

export function saveGranthPrefs(id: DigitalGranthId, prefs: GranthReaderPrefs): void {
  safeSet(
    GRANTH_STORAGE_KEYS[id].prefs,
    JSON.stringify({
      fontSize: VALID_FONT_SIZES.has(prefs.fontSize) ? prefs.fontSize : DEFAULT_GRANTH_PREFS.fontSize,
      theme: VALID_THEMES.has(prefs.theme) ? prefs.theme : DEFAULT_GRANTH_PREFS.theme,
    })
  );
}
