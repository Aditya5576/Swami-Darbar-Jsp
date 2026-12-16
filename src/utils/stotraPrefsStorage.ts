export type StotraReaderTheme = 'parchment' | 'light' | 'night';
export type StotraReaderFontSize = 'sm' | 'md' | 'lg' | 'xl';

export interface StotraReaderPrefs {
  fontSize: StotraReaderFontSize;
  theme: StotraReaderTheme;
}

export const STOTRA_READER_PREFS_KEY = 'swami_stotra_reader_prefs_v1';

export const DEFAULT_STOTRA_READER_PREFS: StotraReaderPrefs = {
  fontSize: 'md',
  theme: 'parchment',
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadStotraReaderPrefs(storage?: StorageLike | null): StotraReaderPrefs {
  const store = resolveStorage(storage);
  if (!store) return { ...DEFAULT_STOTRA_READER_PREFS };
  try {
    const raw = store.getItem(STOTRA_READER_PREFS_KEY);
    if (!raw) return { ...DEFAULT_STOTRA_READER_PREFS };
    const parsed = JSON.parse(raw) as Partial<StotraReaderPrefs>;
    const fontSize: StotraReaderFontSize =
      parsed.fontSize === 'sm' ||
      parsed.fontSize === 'md' ||
      parsed.fontSize === 'lg' ||
      parsed.fontSize === 'xl'
        ? parsed.fontSize
        : DEFAULT_STOTRA_READER_PREFS.fontSize;
    const theme: StotraReaderTheme =
      parsed.theme === 'parchment' || parsed.theme === 'light' || parsed.theme === 'night'
        ? parsed.theme
        : DEFAULT_STOTRA_READER_PREFS.theme;
    return { fontSize, theme };
  } catch {
    return { ...DEFAULT_STOTRA_READER_PREFS };
  }
}

export function saveStotraReaderPrefs(
  prefs: StotraReaderPrefs,
  storage?: StorageLike | null
): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    store.setItem(STOTRA_READER_PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
