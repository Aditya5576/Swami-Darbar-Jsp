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
    throw new Error('Invalid payment date key for acknowledgement number.');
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

function readCounterMap(storage: AckCounterStorageLike | null): Record<string, number> {
  if (!storage) {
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
    return {};
  }
}

function writeCounterMap(storage: AckCounterStorageLike | null, map: Record<string, number>): void {
  const entries = Object.entries(map).filter(
    ([k, v]) => /^\d{6}$/.test(k) && Number.isSafeInteger(v) && v >= 0
  );
  // Keep only bounded count of date keys so storage stays tiny (zero personal/payment data)
  const bounded =
    entries.length > MAX_STORED_DATE_KEYS
      ? entries.slice(entries.length - MAX_STORED_DATE_KEYS)
      : entries;

  if (!storage) {
    memoryFallbackMap.clear();
    for (const [k, v] of bounded) memoryFallbackMap.set(k, v);
    return;
  }
  try {
    storage.setItem(DONATION_ACK_DAILY_SEQ_STORAGE_KEY, JSON.stringify(Object.fromEntries(bounded)));
  } catch {
    // Graceful fallback when storage quota is full or blocked; keep in-memory for current tab
    for (const [k, v] of bounded) memoryFallbackMap.set(k, v);
  }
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
    throw new Error('Cannot generate acknowledgement number: invalid or missing payment date.');
  }
  const store = resolveStorage(storage);
  const map = readCounterMap(store);
  const memPrev = memoryFallbackMap.get(ddmmyy) ?? 0;
  const storedPrev = map[ddmmyy] ?? 0;
  const prev = Math.max(storedPrev, store ? 0 : memPrev);
  const sequence = prev + 1;
  return {
    ackNumber: formatDonationAckNumber(ddmmyy, sequence),
    ddmmyy,
    sequence,
  };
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
  const map = readCounterMap(store);
  const current = map[parsed.ddmmyy] ?? 0;
  if (parsed.sequence <= current) {
    return false;
  }
  map[parsed.ddmmyy] = parsed.sequence;
  writeCounterMap(store, map);
  return true;
}

/** Clears in-memory fallback counter (intended solely for unit tests). */
export function resetInMemoryAckCounterForTests(): void {
  memoryFallbackMap.clear();
}
