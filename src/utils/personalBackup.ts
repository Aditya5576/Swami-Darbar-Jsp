import type { ParayanMode, ReaderFontSize, ReaderTheme } from '../data/saramrut';
import { LATEST_RELEASE } from '../data/releaseNotes';
import { DAY_NOTE_KEY_PREFIX, getDayNoteKey } from './dayNotesStorage';
import {
  JAPA_COUNT_KEY,
  JAPA_STATE_JOURNAL_KEY,
  MAX_JAPA_BEADS,
  TOTAL_MALAS_KEY,
  resolveRecoveredJapaPair,
  type StorageWriteErrorType,
} from './japaStorage';
import {
  SARAMRUT_STORAGE_KEYS,
  type SaramrutLastReadState,
  type SaramrutReaderPrefs,
} from './saramrutStorage';
import {
  STOTRA_READER_PREFS_KEY,
  type StotraReaderPrefs,
} from './stotraPrefsStorage';
import {
  ALL_GRANTH_STORAGE_KEY_LIST,
  GRANTH_STORAGE_KEYS,
  isValidGranthSectionId,
  type GranthLastReadState,
  type GranthReaderPrefs,
} from './granthStorage';
import type { DigitalGranthId } from '../data/granth/granthTypes';

export const BACKUP_FORMAT_ID = 'swami-darbar-personal-backup';
export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024; // 5 MiB (aligned with browser localStorage capacity)
export const PERSONAL_DATA_RESTORED_EVENT = 'swami-personal-data-restored';

export type ConflictStrategy = 'preserve' | 'replace';

export interface GranthBackupEntry {
  completedSections?: string[];
  bookmarks?: string[];
  lastRead?: GranthLastReadState | null;
  readerPrefs?: GranthReaderPrefs;
}

export interface PersonalBackupData {
  japa?: {
    currentCount: number;
    totalMalas: number;
  };
  saramrut?: {
    parayanMode?: ParayanMode;
    completedAdhyays?: number[];
    bookmark?: number | null;
    lastRead?: SaramrutLastReadState | null;
    readerPrefs?: SaramrutReaderPrefs;
  };
  granth?: Partial<Record<DigitalGranthId, GranthBackupEntry>>;
  stotraPrefs?: StotraReaderPrefs;
  notes?: Record<string, string>;
}

export interface PersonalBackupPayload {
  format: typeof BACKUP_FORMAT_ID;
  version: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  appVersion: string;
  data: PersonalBackupData;
}

export interface BackupDataCounts {
  japaCount: number;
  totalMalas: number;
  hasJapa: boolean;
  saramrutCompletedCount: number;
  saramrutBookmark: number | null;
  hasSaramrutLastRead: boolean;
  hasSaramrut: boolean;
  hasGranth?: boolean;
  granthCompletedCount?: number;
  hasStotraPrefs: boolean;
  notesCount: number;
}

export type BackupStorageLike = Pick<
  Storage,
  'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'
>;

export type BackupParseValidationErrorCode =
  | 'empty_file'
  | 'file_too_large'
  | 'invalid_json'
  | 'invalid_format'
  | 'unsupported_version'
  | 'malformed_data';

export type BackupExportResult =
  | {
      ok: true;
      payload: PersonalBackupPayload;
      json: string;
      counts: BackupDataCounts;
    }
  | {
      ok: false;
      errorType: StorageWriteErrorType | 'empty' | 'validation';
      validationCode?: BackupParseValidationErrorCode;
      detail?: string;
    };

export type BackupParseResult =
  | {
      ok: true;
      payload: PersonalBackupPayload;
      counts: BackupDataCounts;
    }
  | {
      ok: false;
      code: BackupParseValidationErrorCode;
      detail?: string;
    };

export interface BackupConflictPreview {
  exportedAt: string;
  appVersion: string;
  storageAvailable: boolean;
  inspectionError?: StorageWriteErrorType;
  hasExistingRecords: boolean;
  recoveryRequiredForPreserve: boolean;
  recoveryRequiredForReplace: boolean;
  recoveryFingerprint: string;
  conflictFingerprint: string;
  incoming: BackupDataCounts;
  conflicts: {
    japa: boolean;
    saramrut: boolean;
    parayanSessionMismatch: boolean;
    granth?: boolean;
    stotraPrefs: boolean;
    noteDates: string[];
    totalConflictsCount: number;
  };
  additions: {
    newNoteDatesCount: number;
    identicalNoteDatesCount: number;
    newSaramrutAdhyaysCount: number;
  };
}

export type BackupRestoreErrorType =
  | StorageWriteErrorType
  | 'validation'
  | 'snapshot_failed'
  | 'conflict_changed'
  | 'recovery_required'
  | 'recovery_stale';

export type BackupRestoreResult =
  | {
      ok: true;
      appliedKeysCount: number;
      addedNotesCount: number;
      overwrittenCount: number;
      preservedCount: number;
    }
  | {
      ok: false;
      errorType: BackupRestoreErrorType;
      failedKey?: string;
      rolledBack: boolean;
      rollbackFailedKeys: string[];
      preRestoreJson: string | null;
      latestPreview?: BackupConflictPreview;
    };

export interface PreRestoreSnapshotRecord {
  json: string;
  createdAt: string;
  fingerprint: string;
}

export type RecoverySnapshotPreparation =
  | {
      ok: true;
      required: boolean;
      snapshot: PreRestoreSnapshotRecord | null;
      fingerprint: string;
    }
  | {
      ok: false;
      errorType: StorageWriteErrorType | 'snapshot_failed';
    };

const TOP_LEVEL_KEYS = new Set(['format', 'version', 'exportedAt', 'appVersion', 'data']);
const DATA_SECTION_KEYS = new Set(['japa', 'saramrut', 'granth', 'stotraPrefs', 'notes']);
const GRANTH_IDS: readonly DigitalGranthId[] = ['durga', 'malhari'];
const GRANTH_ID_SET = new Set<string>(GRANTH_IDS);
const GRANTH_ENTRY_KEYS = new Set(['completedSections', 'bookmarks', 'lastRead', 'readerPrefs']);
const GRANTH_LAST_READ_KEYS = new Set(['sectionId', 'scrollPercent', 'updatedAt']);
const JAPA_KEYS = new Set(['currentCount', 'totalMalas']);
const SARAMRUT_KEYS = new Set([
  'parayanMode',
  'completedAdhyays',
  'bookmark',
  'lastRead',
  'readerPrefs',
]);
const LAST_READ_KEYS = new Set(['adhyayId', 'scrollPercent', 'updatedAt']);
const PREF_KEYS = new Set(['fontSize', 'theme']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const VALID_PARAYAN_MODES = new Set<ParayanMode>(['3day', '7day', '21day']);
const VALID_FONT_SIZES = new Set<ReaderFontSize>(['sm', 'md', 'lg', 'xl']);
const VALID_THEMES = new Set<ReaderTheme>(['parchment', 'light', 'night']);
const NOTE_STORAGE_KEY_REGEX = /^swami_note_(\d{4}-\d{2}-\d{2})$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

// Module-level recovery snapshot retained across modal close/reopen (independent of React state)
let lastPreRestoreSnapshot: PreRestoreSnapshotRecord | null = null;

export function getLastPreRestoreSnapshot(): PreRestoreSnapshotRecord | null {
  return lastPreRestoreSnapshot;
}

export function clearLastPreRestoreSnapshot(): void {
  lastPreRestoreSnapshot = null;
}

function resolveStorage(explicit?: BackupStorageLike | null): BackupStorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window !== 'undefined') {
    try {
      return window.localStorage ?? null;
    } catch {
      return null;
    }
  }
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function isBackupStorageAvailable(storage?: BackupStorageLike | null): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    void store.length;
    store.getItem(JAPA_COUNT_KEY);
    return true;
  } catch {
    return false;
  }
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
    if (maybeErr.name === 'SecurityError' || maybeErr.name === 'InvalidStateError') {
      return 'unavailable';
    }
  }
  return 'unknown';
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

function hasOnlyAllowedKeys(obj: Record<string, unknown>, allowed: Set<string>): boolean {
  const keys = Object.keys(obj);
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key) || !allowed.has(key)) {
      return false;
    }
  }
  return true;
}

export function isValidIsoCalendarDate(dateStr: string): boolean {
  const match = ISO_DATE_REGEX.exec(dateStr);
  if (!match) return false;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function isValidAdhyayId(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 21;
}

interface StoredNotesRead {
  notes: Record<string, string>;
  rawNotesCount: number;
}

function readStoredNotes(storage: BackupStorageLike): StoredNotesRead {
  const notes: Record<string, string> = {};
  const len = storage.length;
  const candidateKeys: string[] = [];
  for (let i = 0; i < len; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(DAY_NOTE_KEY_PREFIX)) {
      candidateKeys.push(k);
    }
  }
  candidateKeys.sort();
  let rawNotesCount = 0;
  for (const fullKey of candidateKeys) {
    const match = NOTE_STORAGE_KEY_REGEX.exec(fullKey);
    if (!match) continue;
    const dateStr = match[1];
    if (!isValidIsoCalendarDate(dateStr)) continue;
    const val = storage.getItem(fullKey);
    if (typeof val === 'string' && val.length > 0) {
      notes[dateStr] = val;
      rawNotesCount++;
    }
  }
  return { notes, rawNotesCount };
}

interface JapaStorageRead {
  currentCount: number;
  totalMalas: number;
  rawCount: string | null;
  rawMalas: string | null;
  hasRawKeys: boolean;
  rawCountMalformed: boolean;
  rawMalasMalformed: boolean;
}

function readJapaFromStorage(storage: BackupStorageLike): JapaStorageRead {
  const rawCount = storage.getItem(JAPA_COUNT_KEY);
  const rawMalas = storage.getItem(TOTAL_MALAS_KEY);
  const rawJournal = storage.getItem(JAPA_STATE_JOURNAL_KEY);
  const resolved = resolveRecoveredJapaPair(rawCount, rawMalas, rawJournal);

  return {
    currentCount: resolved.japaCount,
    totalMalas: resolved.totalMalas,
    rawCount,
    rawMalas,
    hasRawKeys: resolved.hasRawKeys,
    rawCountMalformed: resolved.countMalformed,
    rawMalasMalformed: resolved.malasMalformed,
  };
}

interface SaramrutStorageRead {
  parayanMode: ParayanMode;
  completedAdhyays: number[];
  bookmark: number | null;
  lastRead: SaramrutLastReadState | null;
  readerPrefs: SaramrutReaderPrefs;
  rawPresent: {
    parayanMode: boolean;
    completedAdhyays: boolean;
    bookmark: boolean;
    lastRead: boolean;
    readerPrefs: boolean;
  };
  rawMalformed: {
    parayanMode: boolean;
    completedAdhyays: boolean;
    bookmark: boolean;
    lastRead: boolean;
    readerPrefs: boolean;
  };
}

function readSaramrutFromStorage(storage: BackupStorageLike): SaramrutStorageRead {
  const rawMode = storage.getItem(SARAMRUT_STORAGE_KEYS.parayanMode);
  const rawComp = storage.getItem(SARAMRUT_STORAGE_KEYS.completed);
  const rawBm = storage.getItem(SARAMRUT_STORAGE_KEYS.bookmark);
  const rawLast = storage.getItem(SARAMRUT_STORAGE_KEYS.lastRead);
  const rawPrefs = storage.getItem(SARAMRUT_STORAGE_KEYS.prefs);

  let parayanMode: ParayanMode = '7day';
  let modeMalformed = false;
  if (rawMode !== null) {
    try {
      const p = JSON.parse(rawMode) as unknown;
      if (typeof p === 'string' && VALID_PARAYAN_MODES.has(p as ParayanMode)) {
        parayanMode = p as ParayanMode;
      } else {
        modeMalformed = true;
      }
    } catch {
      modeMalformed = true;
    }
  }

  let completedAdhyays: number[] = [];
  let compMalformed = false;
  if (rawComp !== null) {
    try {
      const p = JSON.parse(rawComp) as unknown;
      if (Array.isArray(p)) {
        const validItems = p.filter(isValidAdhyayId);
        if (validItems.length !== p.length) compMalformed = true;
        completedAdhyays = Array.from(new Set(validItems)).sort((a, b) => a - b);
      } else {
        compMalformed = true;
      }
    } catch {
      compMalformed = true;
    }
  }

  let bookmark: number | null = null;
  let bookmarkMalformed = false;
  if (rawBm !== null) {
    try {
      const p = JSON.parse(rawBm) as unknown;
      if (p === null) {
        bookmark = null;
      } else if (isValidAdhyayId(p)) {
        bookmark = p;
      } else {
        bookmarkMalformed = true;
      }
    } catch {
      bookmarkMalformed = true;
    }
  }

  let lastRead: SaramrutLastReadState | null = null;
  let lastReadMalformed = false;
  if (rawLast !== null) {
    try {
      const p = JSON.parse(rawLast) as unknown;
      if (p === null) {
        lastRead = null;
      } else if (isPlainObject(p) && isValidAdhyayId(p.adhyayId)) {
        const pct =
          typeof p.scrollPercent === 'number' && Number.isFinite(p.scrollPercent)
            ? Math.max(0, Math.min(100, Math.round(p.scrollPercent)))
            : 0;
        lastRead = {
          adhyayId: p.adhyayId,
          scrollPercent: pct,
          updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : '',
        };
      } else {
        lastReadMalformed = true;
      }
    } catch {
      lastReadMalformed = true;
    }
  }

  let readerPrefs: SaramrutReaderPrefs = { fontSize: 'md', theme: 'parchment' };
  let prefsMalformed = false;
  if (rawPrefs !== null) {
    try {
      const p = JSON.parse(rawPrefs) as unknown;
      if (isPlainObject(p)) {
        const validFont =
          typeof p.fontSize === 'string' && VALID_FONT_SIZES.has(p.fontSize as ReaderFontSize);
        const validTheme =
          typeof p.theme === 'string' && VALID_THEMES.has(p.theme as ReaderTheme);
        if (!validFont || !validTheme) prefsMalformed = true;
        readerPrefs = {
          fontSize: validFont ? (p.fontSize as ReaderFontSize) : 'md',
          theme: validTheme ? (p.theme as ReaderTheme) : 'parchment',
        };
      } else {
        prefsMalformed = true;
      }
    } catch {
      prefsMalformed = true;
    }
  }

  return {
    parayanMode,
    completedAdhyays,
    bookmark,
    lastRead,
    readerPrefs,
    rawPresent: {
      parayanMode: rawMode !== null,
      completedAdhyays: rawComp !== null,
      bookmark: rawBm !== null,
      lastRead: rawLast !== null,
      readerPrefs: rawPrefs !== null,
    },
    rawMalformed: {
      parayanMode: modeMalformed,
      completedAdhyays: compMalformed,
      bookmark: bookmarkMalformed,
      lastRead: lastReadMalformed,
      readerPrefs: prefsMalformed,
    },
  };
}

interface StotraStorageRead {
  prefs: StotraReaderPrefs;
  rawPresent: boolean;
  rawMalformed: boolean;
}

function readStotraFromStorage(storage: BackupStorageLike): StotraStorageRead {
  const raw = storage.getItem(STOTRA_READER_PREFS_KEY);
  if (raw === null) {
    return {
      prefs: { fontSize: 'md', theme: 'parchment' },
      rawPresent: false,
      rawMalformed: false,
    };
  }
  try {
    const p = JSON.parse(raw) as unknown;
    if (!isPlainObject(p)) {
      return {
        prefs: { fontSize: 'md', theme: 'parchment' },
        rawPresent: true,
        rawMalformed: true,
      };
    }
    const validFont =
      typeof p.fontSize === 'string' && VALID_FONT_SIZES.has(p.fontSize as ReaderFontSize);
    const validTheme =
      typeof p.theme === 'string' && VALID_THEMES.has(p.theme as ReaderTheme);
    return {
      prefs: {
        fontSize: validFont ? (p.fontSize as ReaderFontSize) : 'md',
        theme: validTheme ? (p.theme as ReaderTheme) : 'parchment',
      },
      rawPresent: true,
      rawMalformed: !validFont || !validTheme,
    };
  } catch {
    return {
      prefs: { fontSize: 'md', theme: 'parchment' },
      rawPresent: true,
      rawMalformed: true,
    };
  }
}

function readGranthEntryFromStorage(storage: BackupStorageLike, id: DigitalGranthId): {
  entry: GranthBackupEntry;
  hasAnyRaw: boolean;
  rawPresent: Record<'completed' | 'bookmarks' | 'lastRead' | 'prefs', boolean>;
} {
  const keys = GRANTH_STORAGE_KEYS[id];
  const rawCompleted = storage.getItem(keys.completed);
  const rawBookmarks = storage.getItem(keys.bookmarks);
  const rawLastRead = storage.getItem(keys.lastRead);
  const rawPrefs = storage.getItem(keys.prefs);
  const rawPresent = {
    completed: rawCompleted !== null,
    bookmarks: rawBookmarks !== null,
    lastRead: rawLastRead !== null,
    prefs: rawPrefs !== null,
  };
  const entry: GranthBackupEntry = {};

  if (rawCompleted !== null) {
    try {
      const parsed = JSON.parse(rawCompleted);
      if (Array.isArray(parsed)) {
        entry.completedSections = Array.from(new Set(parsed.filter(isValidGranthSectionId))).sort();
      }
    } catch {
      // ignore malformed
    }
  }
  if (rawBookmarks !== null) {
    try {
      const parsed = JSON.parse(rawBookmarks);
      if (Array.isArray(parsed)) {
        entry.bookmarks = Array.from(new Set(parsed.filter(isValidGranthSectionId))).sort();
      }
    } catch {
      // ignore malformed
    }
  }
  if (rawLastRead !== null) {
    try {
      const parsed = JSON.parse(rawLastRead);
      if (
        isPlainObject(parsed) &&
        isValidGranthSectionId(parsed.sectionId) &&
        typeof parsed.scrollPercent === 'number' &&
        Number.isFinite(parsed.scrollPercent) &&
        typeof parsed.updatedAt === 'number' &&
        Number.isFinite(parsed.updatedAt)
      ) {
        entry.lastRead = {
          sectionId: parsed.sectionId,
          scrollPercent: Math.max(0, Math.min(100, Math.round(parsed.scrollPercent))),
          updatedAt: parsed.updatedAt,
        };
      }
    } catch {
      // ignore malformed
    }
  }
  if (rawPrefs !== null) {
    try {
      const parsed = JSON.parse(rawPrefs);
      if (
        isPlainObject(parsed) &&
        typeof parsed.fontSize === 'string' &&
        VALID_FONT_SIZES.has(parsed.fontSize as ReaderFontSize) &&
        typeof parsed.theme === 'string' &&
        VALID_THEMES.has(parsed.theme as ReaderTheme)
      ) {
        entry.readerPrefs = {
          fontSize: parsed.fontSize as ReaderFontSize,
          theme: parsed.theme as ReaderTheme,
        };
      }
    } catch {
      // ignore malformed
    }
  }

  return {
    entry,
    hasAnyRaw: rawPresent.completed || rawPresent.bookmarks || rawPresent.lastRead || rawPresent.prefs,
    rawPresent,
  };
}

function hasAnyExistingAllowlistedKeys(storage: BackupStorageLike): boolean {
  if (
    storage.getItem(JAPA_COUNT_KEY) !== null ||
    storage.getItem(TOTAL_MALAS_KEY) !== null ||
    storage.getItem(SARAMRUT_STORAGE_KEYS.parayanMode) !== null ||
    storage.getItem(SARAMRUT_STORAGE_KEYS.completed) !== null ||
    storage.getItem(SARAMRUT_STORAGE_KEYS.bookmark) !== null ||
    storage.getItem(SARAMRUT_STORAGE_KEYS.lastRead) !== null ||
    storage.getItem(SARAMRUT_STORAGE_KEYS.prefs) !== null ||
    storage.getItem(STOTRA_READER_PREFS_KEY) !== null ||
    ALL_GRANTH_STORAGE_KEY_LIST.some(k => storage.getItem(k) !== null)
  ) {
    return true;
  }
  const len = storage.length;
  for (let i = 0; i < len; i++) {
    const k = storage.key(i);
    if (k && NOTE_STORAGE_KEY_REGEX.test(k)) {
      const dateMatch = NOTE_STORAGE_KEY_REGEX.exec(k);
      if (dateMatch && isValidIsoCalendarDate(dateMatch[1])) {
        const val = storage.getItem(k);
        if (typeof val === 'string' && val.length > 0) {
          return true;
        }
      }
    }
  }
  return false;
}

function countPayloadData(data: PersonalBackupData): BackupDataCounts {
  const granthCompletedCount =
    (data.granth?.durga?.completedSections?.length ?? 0) +
    (data.granth?.malhari?.completedSections?.length ?? 0);
  return {
    japaCount: data.japa?.currentCount ?? 0,
    totalMalas: data.japa?.totalMalas ?? 0,
    hasJapa: Boolean(data.japa),
    saramrutCompletedCount: data.saramrut?.completedAdhyays?.length ?? 0,
    saramrutBookmark: data.saramrut?.bookmark ?? null,
    hasSaramrutLastRead: Boolean(data.saramrut?.lastRead),
    hasSaramrut: Boolean(data.saramrut),
    hasGranth: Boolean(data.granth && Object.keys(data.granth).length > 0),
    granthCompletedCount,
    hasStotraPrefs: Boolean(data.stotraPrefs),
    notesCount: data.notes ? Object.keys(data.notes).length : 0,
  };
}

export function buildBackupFilename(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `swami-darbar-backup-${y}-${m}-${d}.json`;
}

export function buildPreRestoreRecoveryFilename(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `swami-pre-restore-recovery-${y}-${m}-${d}.json`;
}

/**
 * Exports ONLY explicitly allowlisted personal devotional progress and notes.
 * Never exports secrets, media blobs, API caches, language, data-saver, or notification settings.
 * Always validates its own output against parseAndValidateBackupJson without silent truncation.
 */
export function exportPersonalBackup(
  storage?: BackupStorageLike | null
): BackupExportResult {
  const store = resolveStorage(storage);
  if (!store) {
    return { ok: false, errorType: 'unavailable' };
  }

  try {
    const japa = readJapaFromStorage(store);
    const saramrut = readSaramrutFromStorage(store);
    const stotra = readStotraFromStorage(store);
    const { notes } = readStoredNotes(store);

    const data: PersonalBackupData = {};

    if (japa.hasRawKeys) {
      data.japa = {
        currentCount: japa.currentCount,
        totalMalas: japa.totalMalas,
      };
    }

    const sarSection: NonNullable<PersonalBackupData['saramrut']> = {};
    if (saramrut.rawPresent.parayanMode) {
      sarSection.parayanMode = saramrut.parayanMode;
    }
    if (saramrut.rawPresent.completedAdhyays) {
      sarSection.completedAdhyays = saramrut.completedAdhyays;
    }
    if (saramrut.rawPresent.bookmark) {
      sarSection.bookmark = saramrut.bookmark;
    }
    if (saramrut.rawPresent.lastRead) {
      sarSection.lastRead = saramrut.lastRead;
    }
    if (saramrut.rawPresent.readerPrefs) {
      sarSection.readerPrefs = saramrut.readerPrefs;
    }
    if (Object.keys(sarSection).length > 0) {
      data.saramrut = sarSection;
    }

    const granthSection: Partial<Record<DigitalGranthId, GranthBackupEntry>> = {};
    for (const gid of GRANTH_IDS) {
      const read = readGranthEntryFromStorage(store, gid);
      if (Object.keys(read.entry).length > 0) {
        granthSection[gid] = read.entry;
      }
    }
    if (Object.keys(granthSection).length > 0) {
      data.granth = granthSection;
    }

    if (stotra.rawPresent) {
      data.stotraPrefs = stotra.prefs;
    }

    if (Object.keys(notes).length > 0) {
      data.notes = notes;
    }

    if (Object.keys(data).length === 0) {
      return { ok: false, errorType: 'empty' };
    }

    const payload: PersonalBackupPayload = {
      format: BACKUP_FORMAT_ID,
      version: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: LATEST_RELEASE.version,
      data,
    };

    let json = JSON.stringify(payload, null, 2);
    let validation = parseAndValidateBackupJson(json);

    // If pretty formatting pushed an otherwise valid backup over the size ceiling, try compact JSON without omitting any records
    if (!validation.ok && validation.code === 'file_too_large') {
      json = JSON.stringify(payload);
      validation = parseAndValidateBackupJson(json);
    }

    if (!validation.ok) {
      return {
        ok: false,
        errorType: 'validation',
        validationCode: validation.code,
        detail: validation.detail,
      };
    }

    return {
      ok: true,
      payload: validation.payload,
      json,
      counts: validation.counts,
    };
  } catch (err) {
    return { ok: false, errorType: classifyStorageError(err) };
  }
}

export function validateParsedBackupObject(raw: unknown): BackupParseResult {
  if (!isPlainObject(raw)) {
    return { ok: false, code: 'invalid_format' };
  }
  if (!hasOnlyAllowedKeys(raw, TOP_LEVEL_KEYS)) {
    return { ok: false, code: 'malformed_data', detail: 'unexpected_top_level_key' };
  }

  if (raw.format !== BACKUP_FORMAT_ID) {
    return { ok: false, code: 'invalid_format' };
  }
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version)) {
    return { ok: false, code: 'invalid_format' };
  }
  if (raw.version !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, code: 'unsupported_version' };
  }

  if (
    typeof raw.exportedAt !== 'string' ||
    raw.exportedAt.length > 64 ||
    Number.isNaN(Date.parse(raw.exportedAt))
  ) {
    return { ok: false, code: 'malformed_data', detail: 'invalid_timestamp' };
  }
  if (typeof raw.appVersion !== 'string' || raw.appVersion.length === 0 || raw.appVersion.length > 32) {
    return { ok: false, code: 'malformed_data', detail: 'invalid_app_version' };
  }

  if (!isPlainObject(raw.data) || !hasOnlyAllowedKeys(raw.data, DATA_SECTION_KEYS)) {
    return { ok: false, code: 'malformed_data', detail: 'invalid_data_section' };
  }

  const rawData = raw.data;
  const cleanData: PersonalBackupData = {};
  let sectionCount = 0;

  // 1. Validate Japa section (aligned with japaStorage.ts: any safe integer >= 0 for totalMalas)
  if (rawData.japa !== undefined) {
    if (!isPlainObject(rawData.japa) || !hasOnlyAllowedKeys(rawData.japa, JAPA_KEYS)) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_japa' };
    }
    const { currentCount, totalMalas } = rawData.japa;
    if (
      typeof currentCount !== 'number' ||
      !Number.isSafeInteger(currentCount) ||
      currentCount < 0 ||
      currentCount >= MAX_JAPA_BEADS ||
      typeof totalMalas !== 'number' ||
      !Number.isSafeInteger(totalMalas) ||
      totalMalas < 0
    ) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_japa_values' };
    }
    cleanData.japa = { currentCount, totalMalas };
    sectionCount++;
  }

  // 2. Validate Saramrut section (aligned with saramrutStorage.ts)
  if (rawData.saramrut !== undefined) {
    if (!isPlainObject(rawData.saramrut) || !hasOnlyAllowedKeys(rawData.saramrut, SARAMRUT_KEYS)) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_saramrut' };
    }
    const s = rawData.saramrut;
    const cleanSar: NonNullable<PersonalBackupData['saramrut']> = {};

    if (s.parayanMode !== undefined) {
      if (typeof s.parayanMode !== 'string' || !VALID_PARAYAN_MODES.has(s.parayanMode as ParayanMode)) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_parayan_mode' };
      }
      cleanSar.parayanMode = s.parayanMode as ParayanMode;
    }

    if (s.completedAdhyays !== undefined) {
      if (!Array.isArray(s.completedAdhyays) || s.completedAdhyays.length > 21) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_completed_adhyays' };
      }
      const unique = new Set<number>();
      for (const item of s.completedAdhyays) {
        if (!isValidAdhyayId(item)) {
          return { ok: false, code: 'malformed_data', detail: 'invalid_adhyay_id' };
        }
        unique.add(item);
      }
      cleanSar.completedAdhyays = Array.from(unique).sort((a, b) => a - b);
    }

    if (s.bookmark !== undefined) {
      if (s.bookmark !== null && !isValidAdhyayId(s.bookmark)) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_bookmark' };
      }
      cleanSar.bookmark = s.bookmark;
    }

    if (s.lastRead !== undefined) {
      if (s.lastRead === null) {
        cleanSar.lastRead = null;
      } else {
        if (!isPlainObject(s.lastRead) || !hasOnlyAllowedKeys(s.lastRead, LAST_READ_KEYS)) {
          return { ok: false, code: 'malformed_data', detail: 'invalid_last_read' };
        }
        const lr = s.lastRead;
        if (
          !isValidAdhyayId(lr.adhyayId) ||
          typeof lr.scrollPercent !== 'number' ||
          !Number.isFinite(lr.scrollPercent) ||
          lr.scrollPercent < 0 ||
          lr.scrollPercent > 100 ||
          typeof lr.updatedAt !== 'string'
        ) {
          return { ok: false, code: 'malformed_data', detail: 'invalid_last_read_values' };
        }
        cleanSar.lastRead = {
          adhyayId: lr.adhyayId,
          scrollPercent: Math.round(lr.scrollPercent),
          updatedAt: lr.updatedAt,
        };
      }
    }

    if (s.readerPrefs !== undefined) {
      if (!isPlainObject(s.readerPrefs) || !hasOnlyAllowedKeys(s.readerPrefs, PREF_KEYS)) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_saramrut_prefs' };
      }
      const { fontSize, theme } = s.readerPrefs;
      if (
        typeof fontSize !== 'string' ||
        !VALID_FONT_SIZES.has(fontSize as ReaderFontSize) ||
        typeof theme !== 'string' ||
        !VALID_THEMES.has(theme as ReaderTheme)
      ) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_saramrut_pref_values' };
      }
      cleanSar.readerPrefs = {
        fontSize: fontSize as ReaderFontSize,
        theme: theme as ReaderTheme,
      };
    }

    if (Object.keys(cleanSar).length > 0) {
      cleanData.saramrut = cleanSar;
      sectionCount++;
    }
  }

  // 2b. Validate optional Granth Sangrah progress (Durga / Malhari) — backward compatible with v1 backups
  if (rawData.granth !== undefined) {
    if (!isPlainObject(rawData.granth) || !hasOnlyAllowedKeys(rawData.granth, GRANTH_ID_SET)) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_granth' };
    }
    const cleanGranth: Partial<Record<DigitalGranthId, GranthBackupEntry>> = {};
    for (const gid of GRANTH_IDS) {
      const rawEntry = rawData.granth[gid];
      if (rawEntry === undefined) continue;
      if (!isPlainObject(rawEntry) || !hasOnlyAllowedKeys(rawEntry, GRANTH_ENTRY_KEYS)) {
        return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}` };
      }
      const cleanEntry: GranthBackupEntry = {};
      if (rawEntry.completedSections !== undefined) {
        if (!Array.isArray(rawEntry.completedSections) || rawEntry.completedSections.length > 64) {
          return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_completed` };
        }
        const unique = new Set<string>();
        for (const item of rawEntry.completedSections) {
          if (!isValidGranthSectionId(item)) {
            return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_section` };
          }
          unique.add(item);
        }
        cleanEntry.completedSections = Array.from(unique).sort();
      }
      if (rawEntry.bookmarks !== undefined) {
        if (!Array.isArray(rawEntry.bookmarks) || rawEntry.bookmarks.length > 64) {
          return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_bookmarks` };
        }
        const unique = new Set<string>();
        for (const item of rawEntry.bookmarks) {
          if (!isValidGranthSectionId(item)) {
            return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_bookmark` };
          }
          unique.add(item);
        }
        cleanEntry.bookmarks = Array.from(unique).sort();
      }
      if (rawEntry.lastRead !== undefined) {
        if (rawEntry.lastRead === null) {
          cleanEntry.lastRead = null;
        } else {
          if (!isPlainObject(rawEntry.lastRead) || !hasOnlyAllowedKeys(rawEntry.lastRead, GRANTH_LAST_READ_KEYS)) {
            return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_last_read` };
          }
          const lr = rawEntry.lastRead;
          if (
            !isValidGranthSectionId(lr.sectionId) ||
            typeof lr.scrollPercent !== 'number' ||
            !Number.isFinite(lr.scrollPercent) ||
            lr.scrollPercent < 0 ||
            lr.scrollPercent > 100 ||
            typeof lr.updatedAt !== 'number' ||
            !Number.isFinite(lr.updatedAt)
          ) {
            return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_last_read_values` };
          }
          cleanEntry.lastRead = {
            sectionId: lr.sectionId,
            scrollPercent: Math.round(lr.scrollPercent),
            updatedAt: lr.updatedAt,
          };
        }
      }
      if (rawEntry.readerPrefs !== undefined) {
        if (!isPlainObject(rawEntry.readerPrefs) || !hasOnlyAllowedKeys(rawEntry.readerPrefs, PREF_KEYS)) {
          return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_prefs` };
        }
        const { fontSize, theme } = rawEntry.readerPrefs;
        if (
          typeof fontSize !== 'string' ||
          !VALID_FONT_SIZES.has(fontSize as ReaderFontSize) ||
          typeof theme !== 'string' ||
          !VALID_THEMES.has(theme as ReaderTheme)
        ) {
          return { ok: false, code: 'malformed_data', detail: `invalid_granth_${gid}_pref_values` };
        }
        cleanEntry.readerPrefs = {
          fontSize: fontSize as ReaderFontSize,
          theme: theme as ReaderTheme,
        };
      }
      if (Object.keys(cleanEntry).length > 0) {
        cleanGranth[gid] = cleanEntry;
      }
    }
    if (Object.keys(cleanGranth).length > 0) {
      cleanData.granth = cleanGranth;
      sectionCount++;
    }
  }

  // 3. Validate Stotra reader preferences
  if (rawData.stotraPrefs !== undefined) {
    if (!isPlainObject(rawData.stotraPrefs) || !hasOnlyAllowedKeys(rawData.stotraPrefs, PREF_KEYS)) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_stotra_prefs' };
    }
    const { fontSize, theme } = rawData.stotraPrefs;
    if (
      typeof fontSize !== 'string' ||
      !VALID_FONT_SIZES.has(fontSize as ReaderFontSize) ||
      typeof theme !== 'string' ||
      !VALID_THEMES.has(theme as ReaderTheme)
    ) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_stotra_pref_values' };
    }
    cleanData.stotraPrefs = {
      fontSize: fontSize as ReaderFontSize,
      theme: theme as ReaderTheme,
    };
    sectionCount++;
  }

  // 4. Validate Personal calendar notes (aligned with dayNotesStorage.ts: any non-empty string bounded by MAX_BACKUP_FILE_BYTES)
  if (rawData.notes !== undefined) {
    if (!isPlainObject(rawData.notes)) {
      return { ok: false, code: 'malformed_data', detail: 'invalid_notes' };
    }
    const noteKeys = Object.keys(rawData.notes);
    const cleanNotes: Record<string, string> = {};
    for (const dateKey of noteKeys) {
      if (FORBIDDEN_KEYS.has(dateKey) || !isValidIsoCalendarDate(dateKey)) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_note_date' };
      }
      const val = rawData.notes[dateKey];
      if (typeof val !== 'string' || val.length === 0) {
        return { ok: false, code: 'malformed_data', detail: 'invalid_note_value' };
      }
      cleanNotes[dateKey] = val;
    }
    cleanData.notes = cleanNotes;
    sectionCount++;
  }

  if (sectionCount === 0) {
    return { ok: false, code: 'malformed_data', detail: 'empty_data' };
  }

  const cleanPayload: PersonalBackupPayload = {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: raw.exportedAt,
    appVersion: raw.appVersion,
    data: cleanData,
  };

  return {
    ok: true,
    payload: cleanPayload,
    counts: countPayloadData(cleanData),
  };
}

export function parseAndValidateBackupJson(
  rawText: string,
  byteLength?: number
): BackupParseResult {
  const actualBytes =
    typeof byteLength === 'number' ? byteLength : new TextEncoder().encode(rawText).byteLength;
  if (actualBytes <= 0 || rawText.trim().length === 0) {
    return { ok: false, code: 'empty_file' };
  }
  if (actualBytes > MAX_BACKUP_FILE_BYTES) {
    return { ok: false, code: 'file_too_large' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, code: 'invalid_json' };
  }
  return validateParsedBackupObject(parsed);
}

function buildAffectedStorageFingerprint(
  payloadData: PersonalBackupData,
  store: BackupStorageLike
): string {
  const snapshot: Array<[string, string | null]> = [];
  if (payloadData.japa) {
    snapshot.push([JAPA_COUNT_KEY, store.getItem(JAPA_COUNT_KEY)]);
    snapshot.push([TOTAL_MALAS_KEY, store.getItem(TOTAL_MALAS_KEY)]);
    snapshot.push([JAPA_STATE_JOURNAL_KEY, store.getItem(JAPA_STATE_JOURNAL_KEY)]);
  }
  if (payloadData.saramrut) {
    snapshot.push([
      SARAMRUT_STORAGE_KEYS.parayanMode,
      store.getItem(SARAMRUT_STORAGE_KEYS.parayanMode),
    ]);
    snapshot.push([
      SARAMRUT_STORAGE_KEYS.completed,
      store.getItem(SARAMRUT_STORAGE_KEYS.completed),
    ]);
    snapshot.push([
      SARAMRUT_STORAGE_KEYS.bookmark,
      store.getItem(SARAMRUT_STORAGE_KEYS.bookmark),
    ]);
    snapshot.push([
      SARAMRUT_STORAGE_KEYS.lastRead,
      store.getItem(SARAMRUT_STORAGE_KEYS.lastRead),
    ]);
    snapshot.push([
      SARAMRUT_STORAGE_KEYS.prefs,
      store.getItem(SARAMRUT_STORAGE_KEYS.prefs),
    ]);
  }
  if (payloadData.granth) {
    for (const gid of GRANTH_IDS) {
      if (!payloadData.granth[gid]) continue;
      for (const k of Object.values(GRANTH_STORAGE_KEYS[gid])) {
        snapshot.push([k, store.getItem(k)]);
      }
    }
  }
  if (payloadData.stotraPrefs) {
    snapshot.push([STOTRA_READER_PREFS_KEY, store.getItem(STOTRA_READER_PREFS_KEY)]);
  }
  if (payloadData.notes) {
    const sortedDates = Object.keys(payloadData.notes).sort();
    for (const d of sortedDates) {
      const k = getDayNoteKey(d);
      snapshot.push([k, store.getItem(k)]);
    }
  }
  return JSON.stringify(snapshot);
}

function buildAllAllowlistedStorageFingerprint(store: BackupStorageLike): string {
  const entries: Array<[string, string | null]> = [
    [JAPA_COUNT_KEY, store.getItem(JAPA_COUNT_KEY)],
    [TOTAL_MALAS_KEY, store.getItem(TOTAL_MALAS_KEY)],
    [JAPA_STATE_JOURNAL_KEY, store.getItem(JAPA_STATE_JOURNAL_KEY)],
    [SARAMRUT_STORAGE_KEYS.parayanMode, store.getItem(SARAMRUT_STORAGE_KEYS.parayanMode)],
    [SARAMRUT_STORAGE_KEYS.completed, store.getItem(SARAMRUT_STORAGE_KEYS.completed)],
    [SARAMRUT_STORAGE_KEYS.bookmark, store.getItem(SARAMRUT_STORAGE_KEYS.bookmark)],
    [SARAMRUT_STORAGE_KEYS.lastRead, store.getItem(SARAMRUT_STORAGE_KEYS.lastRead)],
    [SARAMRUT_STORAGE_KEYS.prefs, store.getItem(SARAMRUT_STORAGE_KEYS.prefs)],
    ...ALL_GRANTH_STORAGE_KEY_LIST.map(k => [k, store.getItem(k)] as [string, string | null]),
    [STOTRA_READER_PREFS_KEY, store.getItem(STOTRA_READER_PREFS_KEY)],
  ];
  const noteKeys: string[] = [];
  const len = store.length;
  for (let i = 0; i < len; i++) {
    const k = store.key(i);
    if (k && NOTE_STORAGE_KEY_REGEX.test(k)) {
      const m = NOTE_STORAGE_KEY_REGEX.exec(k);
      if (m && isValidIsoCalendarDate(m[1])) {
        noteKeys.push(k);
      }
    }
  }
  noteKeys.sort();
  for (const k of noteKeys) {
    const val = store.getItem(k);
    if (typeof val === 'string' && val.length > 0) {
      entries.push([k, val]);
    }
  }
  return JSON.stringify(entries);
}

interface PlannedMutationResult {
  plannedWrites: Map<string, string>;
  plannedRemovals: string[];
  preRestoreRaw: Map<string, string | null>;
  addedNotesCount: number;
  overwrittenCount: number;
  preservedCount: number;
}

function planRestoreMutations(
  validData: PersonalBackupData,
  strategy: ConflictStrategy,
  store: BackupStorageLike
): PlannedMutationResult {
  const plannedWrites = new Map<string, string>();
  const plannedRemovals: string[] = [];
  const preRestoreRaw = new Map<string, string | null>();
  let addedNotesCount = 0;
  let overwrittenCount = 0;
  let preservedCount = 0;

  const existingJapa = readJapaFromStorage(store);
  const existingJournalRaw = store.getItem(JAPA_STATE_JOURNAL_KEY);
  const existingSar = readSaramrutFromStorage(store);
  const existingStotra = readStotraFromStorage(store);
  const existingStotraRaw = store.getItem(STOTRA_READER_PREFS_KEY);

  // 1. Japa (preserves explicitly saved 0 counts and malformed raw entries under 'preserve';
  //    clears any stale/pending recovery journal AFTER writing restored keys so reload never overrides restore)
  if (validData.japa) {
    const isDifferent =
      existingJapa.rawCountMalformed ||
      existingJapa.rawMalasMalformed ||
      existingJapa.currentCount !== validData.japa.currentCount ||
      existingJapa.totalMalas !== validData.japa.totalMalas ||
      (strategy === 'replace' && existingJournalRaw !== null);

    if (!existingJapa.hasRawKeys || strategy === 'replace') {
      const nextCountStr = String(validData.japa.currentCount);
      const nextMalasStr = String(validData.japa.totalMalas);
      if (existingJapa.rawCount !== nextCountStr) {
        plannedWrites.set(JAPA_COUNT_KEY, nextCountStr);
      }
      if (existingJapa.rawMalas !== nextMalasStr) {
        plannedWrites.set(TOTAL_MALAS_KEY, nextMalasStr);
      }
      if (existingJournalRaw !== null) {
        plannedRemovals.push(JAPA_STATE_JOURNAL_KEY);
      }
      if (existingJapa.hasRawKeys && isDifferent) {
        overwrittenCount++;
      }
    } else if (isDifferent) {
      preservedCount++;
    }
  }

  // 2. Saramrut (preserves cleared bookmarks/lastRead, explicit resets, and separate Parayan modes)
  if (validData.saramrut) {
    const incSar = validData.saramrut;
    const modeConflicts = Boolean(
      incSar.parayanMode !== undefined &&
        existingSar.rawPresent.parayanMode &&
        (existingSar.rawMalformed.parayanMode ||
          existingSar.parayanMode !== incSar.parayanMode)
    );

    if (incSar.parayanMode !== undefined) {
      if (!existingSar.rawPresent.parayanMode || strategy === 'replace') {
        const serialized = JSON.stringify(incSar.parayanMode);
        if (store.getItem(SARAMRUT_STORAGE_KEYS.parayanMode) !== serialized) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.parayanMode, serialized);
          if (
            existingSar.rawPresent.parayanMode &&
            (existingSar.rawMalformed.parayanMode ||
              existingSar.parayanMode !== incSar.parayanMode)
          ) {
            overwrittenCount++;
          }
        }
      } else if (
        existingSar.rawMalformed.parayanMode ||
        existingSar.parayanMode !== incSar.parayanMode
      ) {
        preservedCount++;
      }
    }

    if (incSar.completedAdhyays !== undefined) {
      if (strategy === 'replace') {
        const nextList = [...incSar.completedAdhyays];
        const serialized = JSON.stringify(nextList);
        if (store.getItem(SARAMRUT_STORAGE_KEYS.completed) !== serialized) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.completed, serialized);
          if (existingSar.rawPresent.completedAdhyays) {
            overwrittenCount++;
          }
        }
      } else if (modeConflicts || existingSar.rawMalformed.completedAdhyays) {
        // Never merge completed Adhyays from an unrelated Parayan mode or overwrite malformed raw values
        preservedCount++;
      } else if (
        existingSar.rawPresent.completedAdhyays &&
        existingSar.completedAdhyays.length === 0
      ) {
        // Respect explicit Parayan reset ([]) on device
        if (incSar.completedAdhyays.length > 0) {
          preservedCount++;
        }
      } else if (!existingSar.rawPresent.completedAdhyays) {
        const serialized = JSON.stringify([...incSar.completedAdhyays]);
        if (store.getItem(SARAMRUT_STORAGE_KEYS.completed) !== serialized) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.completed, serialized);
        }
      } else {
        // Same Parayan session with active progress: union-merge without dropping existing Adhyays
        const merged = Array.from(
          new Set([...existingSar.completedAdhyays, ...incSar.completedAdhyays])
        ).sort((a, b) => a - b);
        const changed =
          merged.length !== existingSar.completedAdhyays.length ||
          merged.some((v, idx) => existingSar.completedAdhyays[idx] !== v);
        if (changed) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.completed, JSON.stringify(merged));
        }
      }
    }

    if (incSar.bookmark !== undefined) {
      const isDifferent =
        existingSar.rawMalformed.bookmark || existingSar.bookmark !== incSar.bookmark;
      if (!existingSar.rawPresent.bookmark || strategy === 'replace') {
        const serialized = JSON.stringify(incSar.bookmark);
        if (store.getItem(SARAMRUT_STORAGE_KEYS.bookmark) !== serialized) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.bookmark, serialized);
          if (existingSar.rawPresent.bookmark && isDifferent) {
            overwrittenCount++;
          }
        }
      } else if (isDifferent) {
        preservedCount++;
      }
    }

    if (incSar.lastRead !== undefined) {
      const isDifferent =
        existingSar.rawMalformed.lastRead ||
        JSON.stringify(existingSar.lastRead) !== JSON.stringify(incSar.lastRead);
      if (!existingSar.rawPresent.lastRead || strategy === 'replace') {
        const serialized = JSON.stringify(incSar.lastRead);
        if (store.getItem(SARAMRUT_STORAGE_KEYS.lastRead) !== serialized) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.lastRead, serialized);
          if (existingSar.rawPresent.lastRead && isDifferent) {
            overwrittenCount++;
          }
        }
      } else if (isDifferent) {
        preservedCount++;
      }
    }

    if (incSar.readerPrefs !== undefined) {
      const isDifferent =
        existingSar.rawMalformed.readerPrefs ||
        JSON.stringify(existingSar.readerPrefs) !== JSON.stringify(incSar.readerPrefs);
      if (!existingSar.rawPresent.readerPrefs || strategy === 'replace') {
        const serialized = JSON.stringify(incSar.readerPrefs);
        if (store.getItem(SARAMRUT_STORAGE_KEYS.prefs) !== serialized) {
          plannedWrites.set(SARAMRUT_STORAGE_KEYS.prefs, serialized);
          if (existingSar.rawPresent.readerPrefs && isDifferent) {
            overwrittenCount++;
          }
        }
      } else if (isDifferent) {
        preservedCount++;
      }
    }
  }

  // 3. Stotra reader preferences
  if (validData.stotraPrefs) {
    const serialized = JSON.stringify(validData.stotraPrefs);
    const isDifferent = existingStotra.rawMalformed || existingStotraRaw !== serialized;
    if (!existingStotra.rawPresent || strategy === 'replace') {
      if (existingStotraRaw !== serialized) {
        plannedWrites.set(STOTRA_READER_PREFS_KEY, serialized);
        if (existingStotra.rawPresent && isDifferent) {
          overwrittenCount++;
        }
      }
    } else if (isDifferent) {
      preservedCount++;
    }
  }

  // 3b. Granth Sangrah progress (Durga / Malhari)
  if (validData.granth) {
    for (const gid of GRANTH_IDS) {
      const inc = validData.granth[gid];
      if (!inc) continue;
      const keys = GRANTH_STORAGE_KEYS[gid];
      const existing = readGranthEntryFromStorage(store, gid);

      const handleList = (
        field: 'completedSections' | 'bookmarks',
        storageKey: string,
        presentKey: 'completed' | 'bookmarks'
      ) => {
        const incList = inc[field];
        if (!incList) return;
        if (!existing.rawPresent[presentKey] || strategy === 'replace') {
          const next = JSON.stringify(incList);
          if (store.getItem(storageKey) !== next) {
            plannedWrites.set(storageKey, next);
            if (existing.rawPresent[presentKey]) overwrittenCount++;
          }
        } else {
          const merged = Array.from(new Set([...(existing.entry[field] ?? []), ...incList])).sort();
          const next = JSON.stringify(merged);
          if (store.getItem(storageKey) !== next) {
            plannedWrites.set(storageKey, next);
          }
          if ((existing.entry[field] ?? []).some(id => !incList.includes(id))) {
            preservedCount++;
          }
        }
      };

      handleList('completedSections', keys.completed, 'completed');
      handleList('bookmarks', keys.bookmarks, 'bookmarks');

      if (inc.lastRead !== undefined) {
        const next = JSON.stringify(inc.lastRead);
        if (!existing.rawPresent.lastRead || strategy === 'replace') {
          if (store.getItem(keys.lastRead) !== next) {
            plannedWrites.set(keys.lastRead, next);
            if (existing.rawPresent.lastRead) overwrittenCount++;
          }
        } else if (store.getItem(keys.lastRead) !== next) {
          preservedCount++;
        }
      }

      if (inc.readerPrefs !== undefined) {
        const next = JSON.stringify(inc.readerPrefs);
        if (!existing.rawPresent.prefs || strategy === 'replace') {
          if (store.getItem(keys.prefs) !== next) {
            plannedWrites.set(keys.prefs, next);
            if (existing.rawPresent.prefs) overwrittenCount++;
          }
        } else if (store.getItem(keys.prefs) !== next) {
          preservedCount++;
        }
      }
    }
  }

  // 4. Calendar notes
  if (validData.notes) {
    for (const [dateStr, noteText] of Object.entries(validData.notes)) {
      const fullKey = getDayNoteKey(dateStr);
      const currentVal = store.getItem(fullKey);
      if (!currentVal) {
        plannedWrites.set(fullKey, noteText);
        addedNotesCount++;
      } else if (currentVal === noteText) {
        // identical, skip no-op write
      } else if (strategy === 'replace') {
        plannedWrites.set(fullKey, noteText);
        overwrittenCount++;
      } else {
        preservedCount++;
      }
    }
  }

  for (const key of plannedWrites.keys()) {
    preRestoreRaw.set(key, store.getItem(key));
  }
  for (const key of plannedRemovals) {
    if (!preRestoreRaw.has(key)) {
      preRestoreRaw.set(key, store.getItem(key));
    }
  }

  return {
    plannedWrites,
    plannedRemovals,
    preRestoreRaw,
    addedNotesCount,
    overwrittenCount,
    preservedCount,
  };
}

/**
 * Generates and validates the pre-restore recovery snapshot when personal records exist
 * and restoration would write changes, retaining it at module scope without clearing it.
 * Never mutates storage.
 */
export function preparePreRestoreRecoverySnapshot(
  payload: PersonalBackupPayload,
  storage?: BackupStorageLike | null
): RecoverySnapshotPreparation {
  const store = resolveStorage(storage);
  if (!store) {
    return { ok: false, errorType: 'unavailable' };
  }
  try {
    const existingHasRecords = hasAnyExistingAllowlistedKeys(store);
    const fingerprint = buildAllAllowlistedStorageFingerprint(store);
    if (!existingHasRecords) {
      return {
        ok: true,
        required: false,
        snapshot: null,
        fingerprint,
      };
    }

    const preservePlan = planRestoreMutations(payload.data, 'preserve', store);
    const replacePlan = planRestoreMutations(payload.data, 'replace', store);
    const preserveMutationCount = preservePlan.plannedWrites.size + preservePlan.plannedRemovals.length;
    const replaceMutationCount = replacePlan.plannedWrites.size + replacePlan.plannedRemovals.length;
    if (preserveMutationCount === 0 && replaceMutationCount === 0) {
      return {
        ok: true,
        required: false,
        snapshot: null,
        fingerprint,
      };
    }

    const exported = exportPersonalBackup(store);
    if (!exported.ok) {
      return {
        ok: false,
        errorType:
          exported.errorType === 'empty' || exported.errorType === 'validation'
            ? 'snapshot_failed'
            : exported.errorType,
      };
    }
    const verified = parseAndValidateBackupJson(exported.json);
    if (!verified.ok) {
      return { ok: false, errorType: 'snapshot_failed' };
    }

    const record: PreRestoreSnapshotRecord = {
      json: exported.json,
      createdAt: new Date().toISOString(),
      fingerprint,
    };
    lastPreRestoreSnapshot = record;

    return {
      ok: true,
      required: true,
      snapshot: record,
      fingerprint,
    };
  } catch (err) {
    return { ok: false, errorType: classifyStorageError(err) };
  }
}

/**
 * Compares validated backup payload against existing device records to surface
 * conflicts and new additions without writing anything to storage.
 * Guards all storage reads and never throws uncaught exceptions.
 */
export function inspectBackupConflicts(
  payload: PersonalBackupPayload,
  storage?: BackupStorageLike | null
): BackupConflictPreview {
  const store = resolveStorage(storage);
  const incoming = countPayloadData(payload.data);

  if (!store) {
    return {
      exportedAt: payload.exportedAt,
      appVersion: payload.appVersion,
      storageAvailable: false,
      inspectionError: 'unavailable',
      hasExistingRecords: false,
      recoveryRequiredForPreserve: false,
      recoveryRequiredForReplace: false,
      recoveryFingerprint: '',
      conflictFingerprint: '',
      incoming,
      conflicts: {
        japa: false,
        saramrut: false,
        parayanSessionMismatch: false,
        stotraPrefs: false,
        noteDates: [],
        totalConflictsCount: 0,
      },
      additions: {
        newNoteDatesCount: 0,
        identicalNoteDatesCount: 0,
        newSaramrutAdhyaysCount: 0,
      },
    };
  }

  try {
    const existingJapa = readJapaFromStorage(store);
    const existingSar = readSaramrutFromStorage(store);
    const existingStotra = readStotraFromStorage(store);
    const { notes: existingNotes } = readStoredNotes(store);
    const hasExistingRecords = hasAnyExistingAllowlistedKeys(store);
    const recoveryFingerprint = buildAllAllowlistedStorageFingerprint(store);
    const conflictFingerprint = buildAffectedStorageFingerprint(payload.data, store);
    const existingJournalRaw = store.getItem(JAPA_STATE_JOURNAL_KEY);
    const preservePlan = hasExistingRecords
      ? planRestoreMutations(payload.data, 'preserve', store)
      : null;
    const replacePlan = hasExistingRecords
      ? planRestoreMutations(payload.data, 'replace', store)
      : null;
    const preserveWritesCount = preservePlan
      ? preservePlan.plannedWrites.size + preservePlan.plannedRemovals.length
      : 0;
    const replaceWritesCount = replacePlan
      ? replacePlan.plannedWrites.size + replacePlan.plannedRemovals.length
      : 0;

    const japaConflict = Boolean(
      payload.data.japa &&
        (existingJournalRaw !== null ||
          (existingJapa.hasRawKeys &&
            (existingJapa.rawCountMalformed ||
              existingJapa.rawMalasMalformed ||
              existingJapa.currentCount !== payload.data.japa.currentCount ||
              existingJapa.totalMalas !== payload.data.japa.totalMalas)))
    );

    let saramrutConflict = false;
    let parayanSessionMismatch = false;
    let newSaramrutAdhyaysCount = 0;
    const incSar = payload.data.saramrut;
    if (incSar) {
      if (
        incSar.parayanMode !== undefined &&
        existingSar.rawPresent.parayanMode &&
        (existingSar.rawMalformed.parayanMode || existingSar.parayanMode !== incSar.parayanMode)
      ) {
        saramrutConflict = true;
        parayanSessionMismatch = true;
      }

      if (incSar.completedAdhyays) {
        if (parayanSessionMismatch) {
          // Different Parayan modes represent unrelated sessions and are not auto-merged
          saramrutConflict = true;
        } else if (existingSar.rawMalformed.completedAdhyays) {
          saramrutConflict = true;
        } else if (
          existingSar.rawPresent.completedAdhyays &&
          existingSar.completedAdhyays.length === 0 &&
          incSar.completedAdhyays.length > 0
        ) {
          // Explicitly cleared/reset Parayan on device
          saramrutConflict = true;
        } else {
          const incSet = new Set(incSar.completedAdhyays);
          const exSet = new Set(existingSar.completedAdhyays);
          for (const id of incSar.completedAdhyays) {
            if (!exSet.has(id)) newSaramrutAdhyaysCount++;
          }
          if (existingSar.completedAdhyays.some(id => !incSet.has(id))) {
            saramrutConflict = true;
          }
        }
      }

      if (
        incSar.bookmark !== undefined &&
        existingSar.rawPresent.bookmark &&
        (existingSar.rawMalformed.bookmark || existingSar.bookmark !== incSar.bookmark)
      ) {
        saramrutConflict = true;
      }

      if (
        incSar.lastRead !== undefined &&
        existingSar.rawPresent.lastRead &&
        (existingSar.rawMalformed.lastRead ||
          JSON.stringify(existingSar.lastRead) !== JSON.stringify(incSar.lastRead))
      ) {
        saramrutConflict = true;
      }

      if (
        incSar.readerPrefs &&
        existingSar.rawPresent.readerPrefs &&
        (existingSar.rawMalformed.readerPrefs ||
          existingSar.readerPrefs.fontSize !== incSar.readerPrefs.fontSize ||
          existingSar.readerPrefs.theme !== incSar.readerPrefs.theme)
      ) {
        saramrutConflict = true;
      }
    }

    const stotraConflict = Boolean(
      payload.data.stotraPrefs &&
        existingStotra.rawPresent &&
        (existingStotra.rawMalformed ||
          existingStotra.prefs.fontSize !== payload.data.stotraPrefs.fontSize ||
          existingStotra.prefs.theme !== payload.data.stotraPrefs.theme)
    );

    const noteDatesConflict: string[] = [];
    let newNoteDatesCount = 0;
    let identicalNoteDatesCount = 0;

    if (payload.data.notes) {
      for (const [dateStr, incomingNote] of Object.entries(payload.data.notes)) {
        const existingNote = existingNotes[dateStr];
        if (!existingNote) {
          newNoteDatesCount++;
        } else if (existingNote === incomingNote) {
          identicalNoteDatesCount++;
        } else {
          noteDatesConflict.push(dateStr);
        }
      }
    }

    let granthConflict = false;
    if (payload.data.granth) {
      for (const gid of GRANTH_IDS) {
        const inc = payload.data.granth[gid];
        if (!inc) continue;
        const keys = GRANTH_STORAGE_KEYS[gid];
        const existing = readGranthEntryFromStorage(store, gid);
        if (
          (inc.lastRead !== undefined && existing.rawPresent.lastRead && store.getItem(keys.lastRead) !== JSON.stringify(inc.lastRead)) ||
          (inc.readerPrefs !== undefined && existing.rawPresent.prefs && store.getItem(keys.prefs) !== JSON.stringify(inc.readerPrefs)) ||
          (inc.completedSections && existing.entry.completedSections?.some(id => !inc.completedSections!.includes(id))) ||
          (inc.bookmarks && existing.entry.bookmarks?.some(id => !inc.bookmarks!.includes(id)))
        ) {
          granthConflict = true;
        }
      }
    }

    noteDatesConflict.sort();
    const totalConflictsCount =
      (japaConflict ? 1 : 0) +
      (saramrutConflict ? 1 : 0) +
      (granthConflict ? 1 : 0) +
      (stotraConflict ? 1 : 0) +
      noteDatesConflict.length;

    return {
      exportedAt: payload.exportedAt,
      appVersion: payload.appVersion,
      storageAvailable: true,
      hasExistingRecords,
      recoveryRequiredForPreserve: preserveWritesCount > 0,
      recoveryRequiredForReplace: replaceWritesCount > 0,
      recoveryFingerprint,
      conflictFingerprint,
      incoming,
      conflicts: {
        japa: japaConflict,
        saramrut: saramrutConflict,
        parayanSessionMismatch,
        granth: granthConflict,
        stotraPrefs: stotraConflict,
        noteDates: noteDatesConflict,
        totalConflictsCount,
      },
      additions: {
        newNoteDatesCount,
        identicalNoteDatesCount,
        newSaramrutAdhyaysCount,
      },
    };
  } catch (err) {
    return {
      exportedAt: payload.exportedAt,
      appVersion: payload.appVersion,
      storageAvailable: false,
      inspectionError: classifyStorageError(err),
      hasExistingRecords: false,
      recoveryRequiredForPreserve: false,
      recoveryRequiredForReplace: false,
      recoveryFingerprint: '',
      conflictFingerprint: '',
      incoming,
      conflicts: {
        japa: false,
        saramrut: false,
        parayanSessionMismatch: false,
        stotraPrefs: false,
        noteDates: [],
        totalConflictsCount: 0,
      },
      additions: {
        newNoteDatesCount: 0,
        identicalNoteDatesCount: 0,
        newSaramrutAdhyaysCount: 0,
      },
    };
  }
}

/**
 * Safely applies a validated backup payload after enforcing mandatory pre-restore
 * recovery backup confirmation (when existing personal records exist and changes
 * would be written), conflict/staleness re-checks, exact raw key snapshot, and
 * reverse-order rollback. Never calls localStorage.clear() or touches IndexedDB.
 */
export function restorePersonalBackup(
  payload: PersonalBackupPayload,
  options: {
    conflictStrategy?: ConflictStrategy;
    expectedPreview?: BackupConflictPreview;
    recoveryConfirmed?: boolean;
    expectedRecoveryFingerprint?: string;
  } = {},
  storage?: BackupStorageLike | null
): BackupRestoreResult {
  const recheck = validateParsedBackupObject(payload);
  if (!recheck.ok) {
    return {
      ok: false,
      errorType: 'validation',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson: null,
    };
  }

  const store = resolveStorage(storage);
  if (!store) {
    return {
      ok: false,
      errorType: 'unavailable',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson: null,
    };
  }

  const strategy: ConflictStrategy = options.conflictStrategy ?? 'preserve';

  // 1. Re-check conflicts & storage readability immediately before restoration
  const currentPreview = inspectBackupConflicts(recheck.payload, store);
  if (!currentPreview.storageAvailable) {
    return {
      ok: false,
      errorType: currentPreview.inspectionError ?? 'unavailable',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson: null,
    };
  }

  // 2. Mandatory Pre-Restore Safety Snapshot Generation BEFORE planning writes or mutating storage
  let preRestoreJson: string | null = null;
  let existingHasRecords = false;
  let currentRecoveryFingerprint = '';
  try {
    existingHasRecords = hasAnyExistingAllowlistedKeys(store);
    currentRecoveryFingerprint = buildAllAllowlistedStorageFingerprint(store);
    if (existingHasRecords) {
      const preRestoreExport = exportPersonalBackup(store);
      if (!preRestoreExport.ok) {
        return {
          ok: false,
          errorType: 'snapshot_failed',
          rolledBack: true,
          rollbackFailedKeys: [],
          preRestoreJson: null,
        };
      }
      const verifiedSnapshot = parseAndValidateBackupJson(preRestoreExport.json);
      if (!verifiedSnapshot.ok) {
        return {
          ok: false,
          errorType: 'snapshot_failed',
          rolledBack: true,
          rollbackFailedKeys: [],
          preRestoreJson: null,
        };
      }
      preRestoreJson = preRestoreExport.json;
      lastPreRestoreSnapshot = {
        json: preRestoreJson,
        createdAt: new Date().toISOString(),
        fingerprint: currentRecoveryFingerprint,
      };
    }
  } catch {
    return {
      ok: false,
      errorType: 'snapshot_failed',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson: null,
    };
  }

  // 3. Reject stale previews or stale recovery snapshots BEFORE mutating storage
  if (
    options.expectedPreview &&
    currentPreview.conflictFingerprint !== options.expectedPreview.conflictFingerprint
  ) {
    return {
      ok: false,
      errorType: 'conflict_changed',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson,
      latestPreview: currentPreview,
    };
  }

  if (
    options.expectedRecoveryFingerprint !== undefined &&
    currentRecoveryFingerprint !== options.expectedRecoveryFingerprint
  ) {
    return {
      ok: false,
      errorType: 'recovery_stale',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson,
      latestPreview: currentPreview,
    };
  }

  // 4. Plan mutations without touching storage
  let plannedWrites: Map<string, string>;
  let plannedRemovals: string[];
  let preRestoreRaw: Map<string, string | null>;
  let addedNotesCount = 0;
  let overwrittenCount = 0;
  let preservedCount = 0;

  try {
    const plan = planRestoreMutations(recheck.payload.data, strategy, store);
    plannedWrites = plan.plannedWrites;
    plannedRemovals = plan.plannedRemovals;
    preRestoreRaw = plan.preRestoreRaw;
    addedNotesCount = plan.addedNotesCount;
    overwrittenCount = plan.overwrittenCount;
    preservedCount = plan.preservedCount;
  } catch (err) {
    return {
      ok: false,
      errorType: classifyStorageError(err),
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson,
    };
  }

  // 5. Mandatory recovery backup confirmation gate whenever existing records exist & writes/removals will occur
  const totalPlannedMutations = plannedWrites.size + plannedRemovals.length;
  const requiresRecoveryBackup = existingHasRecords && totalPlannedMutations > 0;
  if (requiresRecoveryBackup && options.recoveryConfirmed !== true) {
    return {
      ok: false,
      errorType: 'recovery_required',
      rolledBack: true,
      rollbackFailedKeys: [],
      preRestoreJson,
      latestPreview: currentPreview,
    };
  }

  // 6. Apply writes FIRST, then clear obsolete internal recovery journals (e.g., swami_japa_state_journal_v1).
  //    If any write OR journal removal throws, roll back EVERY mutated/removed key in reverse order.
  const mutatedKeys: string[] = [];
  let failedKey: string | undefined;
  try {
    for (const [key, value] of plannedWrites.entries()) {
      failedKey = key;
      store.setItem(key, value);
      mutatedKeys.push(key);
    }
    for (const key of plannedRemovals) {
      failedKey = key;
      store.removeItem(key);
      mutatedKeys.push(key);
    }
    failedKey = undefined;
  } catch (err) {
    const rollbackFailedKeys: string[] = [];
    for (let i = mutatedKeys.length - 1; i >= 0; i--) {
      const k = mutatedKeys[i];
      const orig = preRestoreRaw.get(k) ?? null;
      try {
        if (orig === null) {
          store.removeItem(k);
        } else {
          store.setItem(k, orig);
        }
      } catch {
        rollbackFailedKeys.push(k);
      }
    }
    return {
      ok: false,
      errorType: classifyStorageError(err),
      failedKey,
      rolledBack: rollbackFailedKeys.length === 0,
      rollbackFailedKeys,
      preRestoreJson,
    };
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(PERSONAL_DATA_RESTORED_EVENT));
    } catch {
      // ignore non-DOM test shims
    }
  }

  return {
    ok: true,
    appliedKeysCount: plannedWrites.size,
    addedNotesCount,
    overwrittenCount,
    preservedCount,
  };
}
