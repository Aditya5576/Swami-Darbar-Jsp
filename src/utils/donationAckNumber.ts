import { normalizeDigits } from './donationOcrParser';

export const DONATION_ACK_PREFIX = 'SwamiDarbar';
export const DONATION_ACK_DAILY_SEQ_STORAGE_KEY = 'swami_donation_ack_daily_seq_v1';
const MAX_STORED_DATE_KEYS = 366;

const EN_MONTH_INDEX: Readonly<Record<string, number>> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const MR_MONTH_INDEX: Readonly<Record<string, number>> = {
  'जानेवारी': 1,
  'फेब्रुवारी': 2,
  'मार्च': 3,
  'एप्रिल': 4,
  'मे': 5,
  'जून': 6,
  'जुलै': 7,
  'ऑगस्ट': 8,
  'सप्टेंबर': 9,
  'ऑक्टोबर': 10,
  'नोव्हेंबर': 11,
  'डिसेंबर': 12,
};

export interface AckCounterStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const memoryFallbackMap = new Map<string, number>();
const committedTokenSet = new Set<string>();
const MAX_COMMITTED_TOKENS = 256;

export type DonationAckErrorCode =
  | 'invalid_date'
  | 'storage_unavailable'
  | 'corrupted'
  | 'contention'
  | 'lease_lost';

export class DonationAckAllocationError extends Error {
  readonly code: DonationAckErrorCode;
  readonly messageMr: string;
  readonly messageEn: string;

  constructor(code: DonationAckErrorCode, messageEn: string, messageMr: string) {
    super(messageEn);
    this.name = 'DonationAckAllocationError';
    this.code = code;
    this.messageEn = messageEn;
    this.messageMr = messageMr;
  }
}

function recordCommittedToken(key: string): void {
  if (committedTokenSet.size >= MAX_COMMITTED_TOKENS) {
    const oldest = committedTokenSet.values().next().value;
    if (oldest !== undefined) committedTokenSet.delete(oldest);
  }
  committedTokenSet.add(key);
}

function makeStorageUnavailableError(): DonationAckAllocationError {
  return new DonationAckAllocationError(
    'storage_unavailable',
    'Cannot safely assign a unique acknowledgement number because browser storage (IndexedDB) is blocked, unavailable, or full. Please allow site storage (exit private mode or free space) and try again.',
    'ब्राउझर स्टोरेज (IndexedDB) बंद, अनुपलब्ध किंवा पूर्ण असल्यामुळे अद्वितीय पोच क्रमांक सुरक्षितपणे देता येत नाही. कृपया स्टोरेज परवानगी द्या (किंवा खाजगी मोड बंद करा / जागा रिकामी करा) व पुन्हा प्रयत्न करा.'
  );
}

function makeCorruptedStorageError(): DonationAckAllocationError {
  return new DonationAckAllocationError(
    'corrupted',
    'Saved acknowledgement sequence data appears corrupted. No duplicate receipt number was issued. Please reload or check browser storage permissions.',
    'जतन केलेला पोच क्रमांक डेटा सदोष आढळला आहे. कोणताही दुबार पावती क्रमांक दिला गेला नाही. कृपया ॲप रीलोड करा किंवा ब्राउझर स्टोरेज तपासा.'
  );
}

function makeContentionError(): DonationAckAllocationError {
  return new DonationAckAllocationError(
    'contention',
    'Another tab is currently generating an acknowledgement receipt. Please wait a moment and try again.',
    'दुसऱ्या टॅबमध्ये पोचपावती तयार होत आहे. कृपया काही क्षण थांबा आणि पुन्हा प्रयत्न करा.'
  );
}

function makeLeaseLostError(): DonationAckAllocationError {
  return new DonationAckAllocationError(
    'lease_lost',
    'Receipt generation took too long or another tab claimed this sequence number. Please try generating the acknowledgement PDF again.',
    'पोचपावती तयार होण्यास जास्त वेळ लागला किंवा दुसऱ्या टॅबने तो क्रमांक वापरला आहे. कृपया पोचपावती PDF पुन्हा तयार करा.'
  );
}

function daysInMonth(month: number, year: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function isValidCalendarDate(day: number, month: number, year: number): boolean {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return false;
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth(month, year)) return false;
  return true;
}

function normalizeYear(raw: string): number {
  const clean = raw.replace(/^'/, '');
  const n = Number(clean);
  if (clean.length === 2) return 2000 + n;
  return n;
}

function toDDMMYY(day: number, month: number, year: number): string | null {
  if (!isValidCalendarDate(day, month, year)) return null;
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yy = String(year % 100).padStart(2, '0');
  return `${dd}${mm}${yy}`;
}

/**
 * Parses a validated OCR-extracted payment date string into `DDMMYY` format.
 * Returns `null` if the date cannot be strictly parsed and calendar-validated.
 * Never falls back to today's system date.
 */
export function formatPaymentDateToDDMMYY(
  paymentDate?: string | null,
  paymentDateTime?: string | null
): string | null {
  const candidates = [paymentDate, paymentDateTime]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(v => normalizeDigits(v).trim());

  for (const raw of candidates) {
    // 1. DD Mon YYYY / DD Month YYYY / DD Mon '26
    const enDmy = raw.match(
      /\b(\d{1,2})(?:st|nd|rd|th)?[\s\-/]+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?[\s\-/]+('?\d{2}|\d{4})\b/i
    );
    if (enDmy) {
      const m = EN_MONTH_INDEX[enDmy[2].toLowerCase()];
      const key = m ? toDDMMYY(Number(enDmy[1]), m, normalizeYear(enDmy[3])) : null;
      if (key) return key;
    }

    // 2. Mon DD, YYYY / Month DD YYYY
    const enMdy = raw.match(
      /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+('?\d{2}|\d{4})\b/i
    );
    if (enMdy) {
      const m = EN_MONTH_INDEX[enMdy[1].toLowerCase()];
      const key = m ? toDDMMYY(Number(enMdy[2]), m, normalizeYear(enMdy[3])) : null;
      if (key) return key;
    }

    // 3. Marathi: DD <महिना> YYYY
    const mrDmy = raw.match(
      /(\d{1,2})\s+(जानेवारी|फेब्रुवारी|मार्च|एप्रिल|मे|जून|जुलै|ऑगस्ट|सप्टेंबर|ऑक्टोबर|नोव्हेंबर|डिसेंबर)\s+(\d{4})/
    );
    if (mrDmy) {
      const m = MR_MONTH_INDEX[mrDmy[2]];
      const key = m ? toDDMMYY(Number(mrDmy[1]), m, Number(mrDmy[3])) : null;
      if (key) return key;
    }

    // 4. ISO: YYYY-MM-DD or YYYY/MM/DD
    const iso = raw.match(/\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
    if (iso) {
      const key = toDDMMYY(Number(iso[3]), Number(iso[2]), Number(iso[1]));
      if (key) return key;
    }

    // 5. Numeric: DD/MM/YYYY | DD-MM-YYYY | DD/MM/YY
    const numeric = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4}|\d{2})\b/);
    if (numeric) {
      const key = toDDMMYY(Number(numeric[1]), Number(numeric[2]), normalizeYear(numeric[3]));
      if (key) return key;
    }
  }

  return null;
}

export function formatDonationAckNumber(ddmmyy: string, sequence: number): string {
  if (!/^\d{6}$/.test(ddmmyy)) {
    throw new DonationAckAllocationError(
      'invalid_date',
      'Invalid payment date key for acknowledgement number.',
      'पोच क्रमांकासाठी अवैध देय दिनांक.'
    );
  }
  const safeSeq = Math.max(1, Math.floor(sequence));
  return `${DONATION_ACK_PREFIX}-${ddmmyy}-${String(safeSeq).padStart(4, '0')}`;
}

export function parseDonationAckSequence(ackNumber: string): { ddmmyy: string; sequence: number } | null {
  const m = String(ackNumber || '').trim().match(/^SwamiDarbar-(\d{6})-(\d{4,})$/);
  if (!m) return null;
  const sequence = Number(m[2]);
  if (!Number.isSafeInteger(sequence) || sequence < 1) return null;
  return { ddmmyy: m[1], sequence };
}

function resolveStorage(explicit?: AckCounterStorageLike | null): AckCounterStorageLike | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readCounterMap(
  storage: AckCounterStorageLike | null,
  strictPersistent = false
): Record<string, number> {
  if (!storage) {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    return Object.fromEntries(memoryFallbackMap.entries());
  }
  try {
    const raw = storage.getItem(DONATION_ACK_DAILY_SEQ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{6}$/.test(k) && typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    return {};
  }
}

function writeCounterMap(
  storage: AckCounterStorageLike | null,
  map: Record<string, number>,
  strictPersistent = false
): void {
  const entries = Object.entries(map).filter(
    ([k, v]) => /^\d{6}$/.test(k) && Number.isSafeInteger(v) && v >= 0
  );
  // Keep only bounded count of date keys so storage stays tiny (zero personal/payment data)
  const bounded =
    entries.length > MAX_STORED_DATE_KEYS
      ? entries.slice(entries.length - MAX_STORED_DATE_KEYS)
      : entries;

  if (!storage) {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    memoryFallbackMap.clear();
    for (const [k, v] of bounded) memoryFallbackMap.set(k, v);
    return;
  }
  try {
    storage.setItem(DONATION_ACK_DAILY_SEQ_STORAGE_KEY, JSON.stringify(Object.fromEntries(bounded)));
  } catch {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    for (const [k, v] of bounded) memoryFallbackMap.set(k, v);
  }
}

export const DONATION_ACK_RESERVATIONS_KEY = 'swami_donation_ack_reservations_v1';
const DONATION_ACK_LOCK_NAME = 'swami-donation-ack-lock';
const RESERVATION_TTL_MS = 60_000;
const MAX_RESERVATION_ATTEMPTS = 24;

interface AckReservationEntry {
  seq: number;
  token: string;
  expiresAt: number;
}

type AckReservationMap = Record<string, AckReservationEntry[]>;

let memoryReservationFallback: AckReservationMap = {};

function makeReservationToken(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;
  return `${Date.now().toString(36)}-${rand}`;
}

function readReservationMap(
  storage: AckCounterStorageLike | null,
  nowMs = Date.now(),
  strictPersistent = false,
  includeExpired = false
): AckReservationMap {
  let rawObj: unknown = null;
  if (!storage) {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    rawObj = memoryReservationFallback;
  } else {
    try {
      const raw = storage.getItem(DONATION_ACK_RESERVATIONS_KEY);
      if (!raw) return {};
      rawObj = JSON.parse(raw);
    } catch {
      if (strictPersistent) {
        throw makeStorageUnavailableError();
      }
      return {};
    }
  }
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return {};
  const out: AckReservationMap = {};
  for (const [k, list] of Object.entries(rawObj as Record<string, unknown>)) {
    if (!/^\d{6}$/.test(k) || !Array.isArray(list)) continue;
    const active: AckReservationEntry[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Partial<AckReservationEntry>;
      if (
        typeof entry.seq === 'number' &&
        Number.isSafeInteger(entry.seq) &&
        entry.seq >= 1 &&
        typeof entry.token === 'string' &&
        entry.token.length >= 4 &&
        entry.token.length <= 64 &&
        typeof entry.expiresAt === 'number' &&
        Number.isFinite(entry.expiresAt) &&
        (includeExpired || entry.expiresAt > nowMs)
      ) {
        active.push({ seq: entry.seq, token: entry.token, expiresAt: entry.expiresAt });
      }
    }
    if (active.length > 0) {
      out[k] = active;
    }
  }
  return out;
}

function writeReservationMap(
  storage: AckCounterStorageLike | null,
  map: AckReservationMap,
  strictPersistent = false
): void {
  const entries = Object.entries(map).filter(([k, list]) => /^\d{6}$/.test(k) && list.length > 0);
  const bounded =
    entries.length > MAX_STORED_DATE_KEYS
      ? entries.slice(entries.length - MAX_STORED_DATE_KEYS)
      : entries;
  const normalized = Object.fromEntries(bounded);
  if (!storage) {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    memoryReservationFallback = normalized;
    return;
  }
  try {
    storage.setItem(DONATION_ACK_RESERVATIONS_KEY, JSON.stringify(normalized));
  } catch {
    if (strictPersistent) {
      throw makeStorageUnavailableError();
    }
    memoryReservationFallback = normalized;
  }
}

function maxActiveReservedSeq(
  reservations: AckReservationMap,
  ddmmyy: string,
  excludeToken?: string
): number {
  const list = reservations[ddmmyy];
  if (!list || list.length === 0) return 0;
  let maxSeq = 0;
  for (const item of list) {
    if (excludeToken && item.token === excludeToken) continue;
    if (item.seq > maxSeq) maxSeq = item.seq;
  }
  return maxSeq;
}

/**
 * Runs an async critical section inside the browser Web Locks API when available so
 * concurrent same-device tabs serialize acknowledgement number reservation and commit.
 * In browsers without `navigator.locks`, `reserveDonationAckNumber` and
 * `commitDonationAckReservation` enforce strict persistent storage read-back + lease
 * ownership checks and fail safely rather than risking duplicate sequence numbers.
 */
export async function withDonationAckLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const locksApi =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          locks?: {
            request: <R>(name: string, callback: () => Promise<R> | R) => Promise<R>;
          };
        }).locks
      : undefined;
  if (locksApi && typeof locksApi.request === 'function') {
    return locksApi.request(DONATION_ACK_LOCK_NAME, async () => await fn());
  }
  return await fn();
}

/**
 * Computes the next provisional device-local acknowledgement number for a validated payment date
 * WITHOUT incrementing or mutating persisted storage.
 */
export function peekNextDonationAckNumber(
  paymentDate?: string | null,
  paymentDateTime?: string | null,
  storage?: AckCounterStorageLike | null
): { ackNumber: string; ddmmyy: string; sequence: number } {
  const ddmmyy = formatPaymentDateToDDMMYY(paymentDate, paymentDateTime);
  if (!ddmmyy) {
    throw new DonationAckAllocationError(
      'invalid_date',
      'Cannot generate acknowledgement number: invalid or missing payment date.',
      'अवैध किंवा अपुऱ्या देय दिनांकामुळे पोच क्रमांक तयार करता येत नाही.'
    );
  }
  const store = resolveStorage(storage);
  const map = readCounterMap(store, false);
  const reservations = readReservationMap(store, Date.now(), false);
  const memPrev = memoryFallbackMap.get(ddmmyy) ?? 0;
  const storedPrev = map[ddmmyy] ?? 0;
  const reservedMax = maxActiveReservedSeq(reservations, ddmmyy);
  const prev = Math.max(storedPrev, reservedMax, store ? 0 : memPrev);
  const sequence = prev + 1;
  return {
    ackNumber: formatDonationAckNumber(ddmmyy, sequence),
    ddmmyy,
    sequence,
  };
}

/**
 * Atomically reserves a provisional device-local acknowledgement number for a validated payment date
 * using an expiring lease plus strict persistent storage read-back conflict detection so two
 * concurrent tabs on the same device never claim the same `DDMMYY-NNNN` sequence.
 * Fails safely (`DonationAckAllocationError`) when persistent storage is unavailable/blocked or
 * contention cannot be resolved—never falls back to tab-local memory or an unverified sequence.
 */
export function reserveDonationAckNumber(
  paymentDate?: string | null,
  paymentDateTime?: string | null,
  storage?: AckCounterStorageLike | null,
  options: { nowMs?: number; ttlMs?: number; token?: string } = {}
): { ackNumber: string; ddmmyy: string; sequence: number; token: string } {
  const ddmmyy = formatPaymentDateToDDMMYY(paymentDate, paymentDateTime);
  if (!ddmmyy) {
    throw new DonationAckAllocationError(
      'invalid_date',
      'Cannot generate acknowledgement number: invalid or missing payment date.',
      'अवैध किंवा अपुऱ्या देय दिनांकामुळे पोच क्रमांक तयार करता येत नाही.'
    );
  }
  const store = resolveStorage(storage);
  if (!store) {
    throw makeStorageUnavailableError();
  }
  const nowMs = options.nowMs ?? Date.now();
  const ttlMs = options.ttlMs ?? RESERVATION_TTL_MS;
  const token = options.token ?? makeReservationToken();

  for (let attempt = 0; attempt < MAX_RESERVATION_ATTEMPTS; attempt += 1) {
    const committedMap = readCounterMap(store, true);
    const reservations = readReservationMap(store, nowMs, true);
    const dateList = (reservations[ddmmyy] ?? []).filter(entry => entry.token !== token);
    const committed = committedMap[ddmmyy] ?? 0;
    const reservedMax = dateList.reduce((m, e) => (e.seq > m ? e.seq : m), 0);
    const sequence = Math.max(committed, reservedMax) + 1;

    reservations[ddmmyy] = [
      ...dateList,
      { seq: sequence, token, expiresAt: nowMs + ttlMs },
    ];
    writeReservationMap(store, reservations, true);

    // Re-read to verify our exact reservation persisted and no concurrent tab claimed the same slot
    const verifyMap = readReservationMap(store, nowMs, true);
    const sameSeq = (verifyMap[ddmmyy] ?? []).filter(entry => entry.seq === sequence);
    const committedNow = readCounterMap(store, true)[ddmmyy] ?? 0;
    const lostToCommitted = committedNow >= sequence;
    const sortedTokens = sameSeq.map(e => e.token).sort();
    const tokenPersisted = sameSeq.some(e => e.token === token);
    const wonSlot = !lostToCommitted && tokenPersisted && sortedTokens[0] === token;

    if (wonSlot) {
      return {
        ackNumber: formatDonationAckNumber(ddmmyy, sequence),
        ddmmyy,
        sequence,
        token,
      };
    }
  }

  // Fail safely instead of returning an unverified high-water sequence that could collide across tabs.
  throw makeContentionError();
}

/**
 * Releases an uncommitted reservation lease (e.g. if PDF rendering fails or is aborted)
 * without incrementing the persisted daily acknowledgement sequence.
 */
export function releaseDonationAckReservation(
  ackNumber: string,
  token: string,
  storage?: AckCounterStorageLike | null
): void {
  const parsed = parseDonationAckSequence(ackNumber);
  if (!parsed || !token) return;
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const reservations = readReservationMap(store, Date.now(), false, true);
    const list = reservations[parsed.ddmmyy];
    if (!list) return;
    const filtered = list.filter(entry => entry.token !== token);
    if (filtered.length > 0) {
      reservations[parsed.ddmmyy] = filtered;
    } else {
      delete reservations[parsed.ddmmyy];
    }
    writeReservationMap(store, reservations, false);
  } catch {
    // Cleanup is best-effort and must never mask the primary error.
  }
}

/**
 * Commits a reserved acknowledgement sequence ONLY after successful PDF generation.
 * Verifies the reservation lease is still owned by `token`, unexpired, and not superseded by
 * another tab's reservation/commit. Throws `DonationAckAllocationError('lease_lost')` if the
 * lease expired or collided, while returning `false` idempotently when the exact same
 * `(ackNumber, token)` pair was already committed.
 */
export function commitDonationAckReservation(
  ackNumber: string,
  token: string,
  storage?: AckCounterStorageLike | null,
  options: { nowMs?: number } = {}
): boolean {
  const parsed = parseDonationAckSequence(ackNumber);
  if (!parsed || !token) {
    throw makeLeaseLostError();
  }
  const tokenKey = `${parsed.ddmmyy}:${parsed.sequence}:${token}`;
  if (committedTokenSet.has(tokenKey)) {
    return false;
  }

  const store = resolveStorage(storage);
  if (!store) {
    throw makeStorageUnavailableError();
  }
  const nowMs = options.nowMs ?? Date.now();

  const reservations = readReservationMap(store, nowMs, true, true);
  const dateList = reservations[parsed.ddmmyy] ?? [];
  const ownLease = dateList.find(entry => entry.token === token && entry.seq === parsed.sequence);

  if (!ownLease || ownLease.expiresAt <= nowMs) {
    throw makeLeaseLostError();
  }

  // Tie-breaker: reject if another active reservation owns the exact same sequence with lower token
  const competingActive = dateList.filter(
    entry => entry.seq === parsed.sequence && entry.expiresAt > nowMs
  );
  const winnerToken = competingActive.map(e => e.token).sort()[0];
  if (winnerToken !== token) {
    throw makeLeaseLostError();
  }

  const committedMap = readCounterMap(store, true);
  const current = committedMap[parsed.ddmmyy] ?? 0;
  if (parsed.sequence <= current) {
    throw makeLeaseLostError();
  }

  committedMap[parsed.ddmmyy] = parsed.sequence;
  writeCounterMap(store, committedMap, true);
  recordCommittedToken(tokenKey);

  // Prune our lease and any superseded leases
  const remaining = dateList.filter(entry => entry.token !== token && entry.seq > parsed.sequence);
  if (remaining.length > 0) {
    reservations[parsed.ddmmyy] = remaining;
  } else {
    delete reservations[parsed.ddmmyy];
  }
  writeReservationMap(store, reservations, true);
  return true;
}

/**
 * Persists the daily sequential counter ONLY after acknowledgement generation succeeds.
 * Strictly stores `{ [DDMMYY]: count }` — zero screenshots, UTRs, amounts, or donor details.
 * Idempotent: committing the same or lower sequence number never double-increments.
 */
export function commitDonationAckNumber(
  ackNumber: string,
  storage?: AckCounterStorageLike | null
): boolean {
  const parsed = parseDonationAckSequence(ackNumber);
  if (!parsed) return false;
  const store = resolveStorage(storage);
  if (!store) {
    throw makeStorageUnavailableError();
  }
  const map = readCounterMap(store, true);
  const current = map[parsed.ddmmyy] ?? 0;
  if (parsed.sequence <= current) {
    return false;
  }
  map[parsed.ddmmyy] = parsed.sequence;
  writeCounterMap(store, map, true);

  // Prune any stale reservations superseded by this committed sequence
  const reservations = readReservationMap(store, Date.now(), true);
  const list = reservations[parsed.ddmmyy];
  if (list) {
    const remaining = list.filter(entry => entry.seq > parsed.sequence);
    if (remaining.length > 0) {
      reservations[parsed.ddmmyy] = remaining;
    } else {
      delete reservations[parsed.ddmmyy];
    }
    writeReservationMap(store, reservations, true);
  }
  return true;
}

/** Clears in-memory fallback counter, committed token cache & reservations (intended solely for unit tests). */
export function resetInMemoryAckCounterForTests(): void {
  memoryFallbackMap.clear();
  committedTokenSet.clear();
  memoryReservationFallback = {};
}

// ============================================================================
// Browser-Native IndexedDB Atomic Transaction Engine (MP074 P1)
// ============================================================================

export const DONATION_ACK_IDB_NAME = 'swami_donation_ack_db_v1';
export const DONATION_ACK_IDB_VERSION = 1;
const IDB_STORE_COUNTERS = 'counters';
const IDB_STORE_RESERVATIONS = 'reservations';
const IDB_STORE_COMMITTED = 'committed_tokens';
const IDB_STORE_META = 'meta';
const IDB_META_MIGRATION_KEY = 'legacy_migrated_v1';
const IDB_RESERVATION_INDEX_DATE = 'by_ddmmyy';
const MAX_IDB_COMMITTED_RECORDS = 512;

interface IdbCounterRecord {
  ddmmyy: string;
  seq: number;
  updatedAt: number;
}

interface IdbReservationRecord {
  token: string;
  ddmmyy: string;
  seq: number;
  expiresAt: number;
  createdAt: number;
}

interface IdbCommittedTokenRecord {
  key: string;
  ddmmyy: string;
  seq: number;
  committedAt: number;
}

export interface DonationAckIdbOptions {
  /** Override IndexedDB factory (primarily for deterministic unit/concurrency tests). */
  idbFactory?: IDBFactory | null;
  /** Override legacy localStorage for migration/mirroring (primarily for tests). */
  legacyStorage?: AckCounterStorageLike | null;
  nowMs?: number;
  ttlMs?: number;
  token?: string;
}

function resolveIdbFactory(explicit?: IDBFactory | null): IDBFactory | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof indexedDB !== 'undefined' && indexedDB) {
      return indexedDB;
    }
    if (typeof window !== 'undefined' && window.indexedDB) {
      return window.indexedDB;
    }
  } catch {
    return null;
  }
  return null;
}

function classifyIdbError(err: unknown): DonationAckAllocationError {
  if (err instanceof DonationAckAllocationError) return err;
  return makeStorageUnavailableError();
}

function openAckDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let req: IDBOpenDBRequest;
    try {
      req = factory.open(DONATION_ACK_IDB_NAME, DONATION_ACK_IDB_VERSION);
    } catch {
      reject(makeStorageUnavailableError());
      return;
    }

    let settled = false;
    const finishErr = (error: DonationAckAllocationError) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_COUNTERS)) {
        db.createObjectStore(IDB_STORE_COUNTERS, { keyPath: 'ddmmyy' });
      }
      if (!db.objectStoreNames.contains(IDB_STORE_RESERVATIONS)) {
        const resStore = db.createObjectStore(IDB_STORE_RESERVATIONS, { keyPath: 'token' });
        resStore.createIndex(IDB_RESERVATION_INDEX_DATE, 'ddmmyy', { unique: false });
      }
      if (!db.objectStoreNames.contains(IDB_STORE_COMMITTED)) {
        db.createObjectStore(IDB_STORE_COMMITTED, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(IDB_STORE_META)) {
        db.createObjectStore(IDB_STORE_META, { keyPath: 'key' });
      }
    };

    req.onsuccess = () => {
      if (settled) {
        try {
          req.result.close();
        } catch {
          // ignore close errors
        }
        return;
      }
      settled = true;
      resolve(req.result);
    };

    req.onerror = () => finishErr(makeStorageUnavailableError());
    req.onblocked = () => finishErr(makeContentionError());
  });
}

function validateCounterRecord(raw: unknown, expectedDate: string): number {
  if (raw === undefined || raw === null) return 0;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw makeCorruptedStorageError();
  }
  const rec = raw as Partial<IdbCounterRecord>;
  if (
    rec.ddmmyy !== expectedDate ||
    typeof rec.seq !== 'number' ||
    !Number.isSafeInteger(rec.seq) ||
    rec.seq < 0
  ) {
    throw makeCorruptedStorageError();
  }
  return rec.seq;
}

function validateReservationRecord(raw: unknown): IdbReservationRecord | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const rec = raw as Partial<IdbReservationRecord>;
  if (
    typeof rec.token !== 'string' ||
    rec.token.length < 1 ||
    rec.token.length > 128 ||
    typeof rec.ddmmyy !== 'string' ||
    !/^\d{6}$/.test(rec.ddmmyy) ||
    typeof rec.seq !== 'number' ||
    !Number.isSafeInteger(rec.seq) ||
    rec.seq < 1 ||
    typeof rec.expiresAt !== 'number' ||
    !Number.isFinite(rec.expiresAt)
  ) {
    return null;
  }
  return {
    token: rec.token,
    ddmmyy: rec.ddmmyy,
    seq: rec.seq,
    expiresAt: rec.expiresAt,
    createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : 0,
  };
}

/**
 * Safely reads legacy localStorage counter map for monotonic migration.
 * Never throws on unavailable/corrupt legacy storage — returns empty map and lets callers
 * fail only if IndexedDB itself fails or holds corrupted sequence rows.
 */
function readLegacyCountersSafe(legacyStore: AckCounterStorageLike | null): Record<string, number> {
  if (!legacyStore) return {};
  try {
    const raw = legacyStore.getItem(DONATION_ACK_DAILY_SEQ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{6}$/.test(k) && typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function readLegacyActiveReservationsSafe(
  legacyStore: AckCounterStorageLike | null,
  nowMs: number
): Record<string, number> {
  if (!legacyStore) return {};
  try {
    const raw = legacyStore.getItem(DONATION_ACK_RESERVATIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const maxByDate: Record<string, number> = {};
    for (const [k, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^\d{6}$/.test(k) || !Array.isArray(list)) continue;
      let maxSeq = 0;
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const entry = item as Partial<AckReservationEntry>;
        if (
          typeof entry.seq === 'number' &&
          Number.isSafeInteger(entry.seq) &&
          entry.seq >= 1 &&
          typeof entry.expiresAt === 'number' &&
          Number.isFinite(entry.expiresAt) &&
          entry.expiresAt > nowMs
        ) {
          if (entry.seq > maxSeq) maxSeq = entry.seq;
        }
      }
      if (maxSeq > 0) maxByDate[k] = maxSeq;
    }
    return maxByDate;
  } catch {
    return {};
  }
}

/**
 * Best-effort monotonic mirror back to legacy localStorage after a durable IDB commit.
 * Merges per-date using Math.max so it never regresses counters or wipes unrelated dates.
 * Helps reduce conflict risk if an older pre-MP074 tab is still open in the same browser.
 */
function mirrorCounterMonotonicToLegacy(
  legacyStore: AckCounterStorageLike | null,
  ddmmyy: string,
  committedSeq: number
): void {
  if (!legacyStore || !/^\d{6}$/.test(ddmmyy) || !Number.isSafeInteger(committedSeq) || committedSeq < 1) {
    return;
  }
  try {
    const existing = readLegacyCountersSafe(legacyStore);
    const prev = existing[ddmmyy] ?? 0;
    if (committedSeq > prev) {
      existing[ddmmyy] = committedSeq;
      writeCounterMap(legacyStore, existing, false);
    }
  } catch {
    // Best-effort compatibility mirror; IDB remains the durable authoritative ledger.
  }
}

function runIdbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IDB request failed'));
  });
}

function waitTxComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err ?? new Error('IDB transaction aborted'));
    };
    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    tx.onabort = () => fail(tx.error);
    tx.onerror = () => fail(tx.error);
  });
}

/**
 * Idempotently, safely, and atomically migrates previously issued sequences from legacy
 * `localStorage` (`swami_donation_ack_daily_seq_v1`) into IndexedDB per-date records using
 * monotonic `Math.max(existingIdbSeq, legacySeq)` merges inside a single `readwrite` transaction.
 * Never overwrites or drops unrelated dates and never regresses any committed sequence.
 */
export async function migrateLegacyAckStorageAtomic(
  options: DonationAckIdbOptions = {}
): Promise<{ migratedDatesCount: number; maxByDate: Record<string, number> }> {
  const factory = resolveIdbFactory(options.idbFactory);
  if (!factory) {
    throw makeStorageUnavailableError();
  }
  const legacyStore = resolveStorage(options.legacyStorage);
  const nowMs = options.nowMs ?? Date.now();
  const legacyMap = readLegacyCountersSafe(legacyStore);
  const legacyEntries = Object.entries(legacyMap);

  const db = await openAckDatabase(factory);
  try {
    const tx = db.transaction([IDB_STORE_COUNTERS, IDB_STORE_META], 'readwrite');
    const donePromise = waitTxComplete(tx);
    donePromise.catch(() => {});
    const countersStore = tx.objectStore(IDB_STORE_COUNTERS);
    const metaStore = tx.objectStore(IDB_STORE_META);

    let txError: unknown = null;
    const maxByDate: Record<string, number> = {};
    let migratedDatesCount = 0;

    try {
      for (const [ddmmyy, legacySeq] of legacyEntries) {
        const existingRaw = await runIdbRequest(countersStore.get(ddmmyy));
        const existingSeq = validateCounterRecord(existingRaw, ddmmyy);
        const mergedSeq = Math.max(existingSeq, legacySeq);
        maxByDate[ddmmyy] = mergedSeq;
        if (mergedSeq > existingSeq) {
          await runIdbRequest(
            countersStore.put({ ddmmyy, seq: mergedSeq, updatedAt: nowMs } satisfies IdbCounterRecord)
          );
          migratedDatesCount += 1;
        }
      }
      await runIdbRequest(
        metaStore.put({
          key: IDB_META_MIGRATION_KEY,
          done: true,
          migratedAt: nowMs,
        })
      );
    } catch (err) {
      txError = err;
      try {
        tx.abort();
      } catch {
        // ignore abort error
      }
    }

    if (txError) {
      await donePromise.catch(() => {});
      throw classifyIdbError(txError);
    }

    await donePromise;
    return { migratedDatesCount, maxByDate };
  } catch (err) {
    throw classifyIdbError(err);
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

/**
 * Atomically allocates and persists a unique reservation lease for a validated payment date
 * inside a single browser-native IndexedDB `readwrite` transaction.
 * - Strictly serialized across concurrent same-origin tabs/workers by the browser engine.
 * - Per-date counter rows guarantee concurrent operations on different dates never collide or
 *   overwrite each other.
 * - Always merges legacy `localStorage` sequences & active leases monotonically before allocating.
 * - Fails safely (`DonationAckAllocationError`) when IndexedDB is unavailable, blocked, full,
 *   or corrupted — never falls back to memory or non-transactional `localStorage`.
 */
export async function reserveDonationAckAtomic(
  paymentDate?: string | null,
  paymentDateTime?: string | null,
  options: DonationAckIdbOptions = {}
): Promise<{ ackNumber: string; ddmmyy: string; sequence: number; token: string }> {
  const ddmmyy = formatPaymentDateToDDMMYY(paymentDate, paymentDateTime);
  if (!ddmmyy) {
    throw new DonationAckAllocationError(
      'invalid_date',
      'Cannot generate acknowledgement number: invalid or missing payment date.',
      'अवैध किंवा अपुऱ्या देय दिनांकामुळे पोच क्रमांक तयार करता येत नाही.'
    );
  }
  const factory = resolveIdbFactory(options.idbFactory);
  if (!factory) {
    throw makeStorageUnavailableError();
  }
  const legacyStore = resolveStorage(options.legacyStorage);
  const nowMs = options.nowMs ?? Date.now();
  const ttlMs = options.ttlMs ?? RESERVATION_TTL_MS;
  const token = options.token ?? makeReservationToken();

  // Read legacy high-water marks outside the IDB tx so migration stays synchronous-free inside IDB
  const legacyCounters = readLegacyCountersSafe(legacyStore);
  const legacyActiveMax = readLegacyActiveReservationsSafe(legacyStore, nowMs);

  const db = await openAckDatabase(factory);
  try {
    const tx = db.transaction([IDB_STORE_COUNTERS, IDB_STORE_RESERVATIONS, IDB_STORE_META], 'readwrite');
    const donePromise = waitTxComplete(tx);
    donePromise.catch(() => {});
    const countersStore = tx.objectStore(IDB_STORE_COUNTERS);
    const resStore = tx.objectStore(IDB_STORE_RESERVATIONS);
    const metaStore = tx.objectStore(IDB_STORE_META);

    let txError: unknown = null;
    let allocatedSeq = 0;

    try {
      // Idempotently ensure ALL legacy dates are preserved monotonically on first open / migration
      const metaRaw = await runIdbRequest(metaStore.get(IDB_META_MIGRATION_KEY));
      const legacyEntries = Object.entries(legacyCounters);
      if (!metaRaw || legacyEntries.length > 0) {
        for (const [k, legacySeq] of legacyEntries) {
          const prevRaw = await runIdbRequest(countersStore.get(k));
          const prevSeq = validateCounterRecord(prevRaw, k);
          if (legacySeq > prevSeq) {
            countersStore.put({ ddmmyy: k, seq: legacySeq, updatedAt: nowMs } satisfies IdbCounterRecord);
          }
        }
        if (!metaRaw) {
          metaStore.put({ key: IDB_META_MIGRATION_KEY, done: true, migratedAt: nowMs });
        }
      }

      // Target date counter (re-read monotonically)
      const counterRaw = await runIdbRequest(countersStore.get(ddmmyy));
      const idbCommitted = validateCounterRecord(counterRaw, ddmmyy);
      const legacyCommitted = legacyCounters[ddmmyy] ?? 0;
      const committedSeq = Math.max(idbCommitted, legacyCommitted);
      if (committedSeq > idbCommitted) {
        countersStore.put({ ddmmyy, seq: committedSeq, updatedAt: nowMs } satisfies IdbCounterRecord);
      }

      // Gather reservations for THIS date only via index (never interferes with other dates)
      const dateIndex = resStore.index(IDB_RESERVATION_INDEX_DATE);
      const rawResList = await runIdbRequest(dateIndex.getAll(ddmmyy));
      let activeReservedMax = legacyActiveMax[ddmmyy] ?? 0;

      if (Array.isArray(rawResList)) {
        for (const item of rawResList) {
          const entry = validateReservationRecord(item);
          if (!entry) continue;
          if (entry.expiresAt <= nowMs) {
            resStore.delete(entry.token);
            continue;
          }
          if (entry.token === token) continue;
          if (entry.seq > activeReservedMax) activeReservedMax = entry.seq;
        }
      }

      allocatedSeq = Math.max(committedSeq, activeReservedMax) + 1;
      if (!Number.isSafeInteger(allocatedSeq) || allocatedSeq < 1) {
        throw makeCorruptedStorageError();
      }

      resStore.put({
        token,
        ddmmyy,
        seq: allocatedSeq,
        expiresAt: nowMs + ttlMs,
        createdAt: nowMs,
      } satisfies IdbReservationRecord);
    } catch (err) {
      txError = err;
      try {
        tx.abort();
      } catch {
        // ignore abort error
      }
    }

    if (txError) {
      await donePromise.catch(() => {});
      throw classifyIdbError(txError);
    }

    await donePromise;
    return {
      ackNumber: formatDonationAckNumber(ddmmyy, allocatedSeq),
      ddmmyy,
      sequence: allocatedSeq,
      token,
    };
  } catch (err) {
    throw classifyIdbError(err);
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

/**
 * Atomically commits a reserved acknowledgement number inside ONE IndexedDB `readwrite` transaction.
 * - Idempotent: repeated commits for the exact same `(ackNumber, token)` return `false` safely
 *   even across page reloads (`committed_tokens` store).
 * - Rejects expired, missing, mismatched, or superseded reservations (`lease_lost`).
 * - Updates ONLY the target `ddmmyy` counter row and guarantees counters never regress.
 * - Mirrors the committed high-water mark best-effort into legacy `localStorage` AFTER durability.
 */
export async function commitDonationAckAtomic(
  ackNumber: string,
  token: string,
  options: DonationAckIdbOptions = {}
): Promise<boolean> {
  const parsed = parseDonationAckSequence(ackNumber);
  if (!parsed || !token) {
    throw makeLeaseLostError();
  }
  const factory = resolveIdbFactory(options.idbFactory);
  if (!factory) {
    throw makeStorageUnavailableError();
  }
  const legacyStore = resolveStorage(options.legacyStorage);
  const nowMs = options.nowMs ?? Date.now();
  const tokenKey = `${parsed.ddmmyy}:${parsed.sequence}:${token}`;
  const legacyCommittedForDate = readLegacyCountersSafe(legacyStore)[parsed.ddmmyy] ?? 0;

  const db = await openAckDatabase(factory);
  try {
    const tx = db.transaction(
      [IDB_STORE_COUNTERS, IDB_STORE_RESERVATIONS, IDB_STORE_COMMITTED],
      'readwrite'
    );
    const donePromise = waitTxComplete(tx);
    donePromise.catch(() => {});
    const countersStore = tx.objectStore(IDB_STORE_COUNTERS);
    const resStore = tx.objectStore(IDB_STORE_RESERVATIONS);
    const committedStore = tx.objectStore(IDB_STORE_COMMITTED);

    let txError: unknown = null;
    let committedNew = false;

    try {
      // 1. Durable idempotency check for repeat downloads/commits
      const existingToken = await runIdbRequest(committedStore.get(tokenKey));
      if (existingToken) {
        committedNew = false;
      } else {
        // 2. Verify reservation lease ownership, date/sequence match, and expiry
        const rawLease = await runIdbRequest(resStore.get(token));
        const lease = validateReservationRecord(rawLease);
        if (
          !lease ||
          lease.ddmmyy !== parsed.ddmmyy ||
          lease.seq !== parsed.sequence ||
          lease.expiresAt <= nowMs
        ) {
          throw makeLeaseLostError();
        }

        // 3. Verify strict monotonic sequence against durable IDB counter + legacy counter
        const counterRaw = await runIdbRequest(countersStore.get(parsed.ddmmyy));
        const idbCurrent = validateCounterRecord(counterRaw, parsed.ddmmyy);
        const currentHighWater = Math.max(idbCurrent, legacyCommittedForDate);
        if (parsed.sequence <= currentHighWater) {
          throw makeLeaseLostError();
        }

        // 4. Write ONLY this date's counter row + durable committed token
        countersStore.put({
          ddmmyy: parsed.ddmmyy,
          seq: parsed.sequence,
          updatedAt: nowMs,
        } satisfies IdbCounterRecord);

        committedStore.put({
          key: tokenKey,
          ddmmyy: parsed.ddmmyy,
          seq: parsed.sequence,
          committedAt: nowMs,
        } satisfies IdbCommittedTokenRecord);

        // 5. Delete our reservation and any expired/superseded reservations for THIS date
        resStore.delete(token);
        const dateIndex = resStore.index(IDB_RESERVATION_INDEX_DATE);
        const dateResList = await runIdbRequest(dateIndex.getAll(parsed.ddmmyy));
        if (Array.isArray(dateResList)) {
          for (const item of dateResList) {
            const other = validateReservationRecord(item);
            if (!other || other.token === token) continue;
            if (other.expiresAt <= nowMs || other.seq <= parsed.sequence) {
              resStore.delete(other.token);
            }
          }
        }

        // 6. Bound committed token table size safely
        const allKeys = await runIdbRequest(committedStore.getAllKeys());
        if (Array.isArray(allKeys) && allKeys.length > MAX_IDB_COMMITTED_RECORDS) {
          const toDelete = allKeys.length - MAX_IDB_COMMITTED_RECORDS;
          for (let i = 0; i < toDelete; i += 1) {
            committedStore.delete(allKeys[i]);
          }
        }

        committedNew = true;
      }
    } catch (err) {
      txError = err;
      try {
        tx.abort();
      } catch {
        // ignore abort error
      }
    }

    if (txError) {
      await donePromise.catch(() => {});
      throw classifyIdbError(txError);
    }

    await donePromise;
    if (committedNew) {
      recordCommittedToken(tokenKey);
    }
    // Best-effort monotonic mirror to legacy localStorage for older open tabs
    mirrorCounterMonotonicToLegacy(legacyStore, parsed.ddmmyy, parsed.sequence);
    return committedNew;
  } catch (err) {
    throw classifyIdbError(err);
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

/**
 * Best-effort atomic release of an uncommitted reservation lease when PDF rendering fails
 * or is cancelled. Never modifies committed counters and never masks primary errors.
 */
export async function releaseDonationAckAtomic(
  ackNumber: string,
  token: string,
  options: DonationAckIdbOptions = {}
): Promise<void> {
  const parsed = parseDonationAckSequence(ackNumber);
  if (!parsed || !token) return;
  const factory = resolveIdbFactory(options.idbFactory);
  if (!factory) return;

  let db: IDBDatabase | null = null;
  try {
    db = await openAckDatabase(factory);
    const tx = db.transaction([IDB_STORE_RESERVATIONS], 'readwrite');
    const donePromise = waitTxComplete(tx);
    donePromise.catch(() => {});
    const resStore = tx.objectStore(IDB_STORE_RESERVATIONS);
    const existing = validateReservationRecord(await runIdbRequest(resStore.get(token)));
    if (existing && existing.ddmmyy === parsed.ddmmyy && existing.seq === parsed.sequence) {
      resStore.delete(token);
    }
    await donePromise;
  } catch {
    // Cleanup is strictly best-effort and must never mask the primary error.
  } finally {
    try {
      db?.close();
    } catch {
      // ignore close errors
    }
  }
}

