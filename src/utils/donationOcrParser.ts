import { canRunDonationWorkflow, type OfficialDonationConfig } from '../data/kendraData';

export const ALLOWED_DONATION_IMAGE_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_DONATION_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB
export const MIN_DONATION_IMAGE_DIM = 200;
export const MAX_DONATION_IMAGE_DIM = 6000;
export const MAX_DONATION_IMAGE_MEGAPIXELS = 16; // <= 64 MiB decoded RGBA buffer

export type ImageValidationResult =
  | { valid: true }
  | { valid: false; code: 'unsupported_type' | 'file_too_large' | 'invalid_dimensions' | 'memory_limit' | 'empty_file' };

export function validateDonationImageMeta(meta: {
  type: string;
  size: number;
  width?: number;
  height?: number;
}): ImageValidationResult {
  const mime = (meta.type || '').trim().toLowerCase();
  if (!ALLOWED_DONATION_IMAGE_TYPES.includes(mime)) {
    return { valid: false, code: 'unsupported_type' };
  }
  if (!Number.isFinite(meta.size) || meta.size <= 0) {
    return { valid: false, code: 'empty_file' };
  }
  if (meta.size > MAX_DONATION_IMAGE_BYTES) {
    return { valid: false, code: 'file_too_large' };
  }
  if (typeof meta.width === 'number' && typeof meta.height === 'number') {
    if (
      !Number.isFinite(meta.width) ||
      !Number.isFinite(meta.height) ||
      meta.width < MIN_DONATION_IMAGE_DIM ||
      meta.height < MIN_DONATION_IMAGE_DIM ||
      meta.width > MAX_DONATION_IMAGE_DIM ||
      meta.height > MAX_DONATION_IMAGE_DIM
    ) {
      return { valid: false, code: 'invalid_dimensions' };
    }
    const megapixels = (meta.width * meta.height) / 1_000_000;
    if (megapixels > MAX_DONATION_IMAGE_MEGAPIXELS) {
      return { valid: false, code: 'memory_limit' };
    }
  }
  return { valid: true };
}

/**
 * Treats OCR and form input as untrusted plain text: strips HTML tags, control/bidi chars,
 * and collapses excess whitespace without interpreting markup.
 */
export function sanitizeUntrustedText(raw: string, maxLen = 140): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const DEVANAGARI_DIGIT_MAP: Record<string, string> = {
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

export function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, ch => DEVANAGARI_DIGIT_MAP[ch] ?? ch);
}

export type EssentialOcrField = 'amount' | 'upiRef' | 'paymentDate' | 'paymentTime';

export interface BeneficiaryEvidence {
  recipientUpiIds: string[];
  payerUpiIds: string[];
  hasRecipientSection: boolean;
  /** True when OCR saw an incomplete/truncated UPI ID fragment in the recipient section. */
  hasPartialRecipientUpi?: boolean;
  /** True when multiple distinct recipient UPI IDs were detected in the same pass or across passes. */
  conflictingRecipientUpiIds?: boolean;
  /** Detected note/message text kept strictly separate from recipient matching. */
  noteText?: string | null;
}

export interface ParsedDonationOcrData {
  amount: number;
  upiRef: string;
  paymentDate: string;
  paymentTime: string;
  paymentDateTime: string;
  beneficiaryName: string | null;
  beneficiaryUpiId?: string | null;
  beneficiaryEvidence?: BeneficiaryEvidence;
}

export interface DonationOcrAmountMeta {
  value: number;
  explicitCurrency: boolean;
  /** True only when an isolated crop + pixel geometry check separated a fused ₹ glyph. */
  cropVerifiedCurrency?: boolean;
  /** True when the parsed line had no clear explicit ₹ glyph and started with a ₹-confusable digit. */
  needsGlyphVerification?: boolean;
  /** True when matched from a row containing trailing badge/UI text — MUST be proven by pixel ₹ check before `ready`. */
  requiresPixelProof?: boolean;
  rawLine?: string;
}

export type DonationOcrParseResult =
  | { status: 'ready'; data: ParsedDonationOcrData; amountMeta?: DonationOcrAmountMeta }
  | {
      status: 'failed_or_pending';
      detectedStatus: string;
    }
  | {
      status: 'ambiguous_amount';
      candidates: number[];
    }
  | {
      status: 'amount_conflict';
      candidates: number[];
    }
  | {
      status: 'unreadable_essential';
      missingFields: EssentialOcrField[];
      partial: {
        amount: number | null;
        upiRef: string | null;
        paymentDate: string | null;
        paymentTime: string | null;
        paymentDateTime: string | null;
        beneficiaryName: string | null;
        beneficiaryUpiId?: string | null;
        beneficiaryEvidence?: BeneficiaryEvidence;
      };
      amountMeta?: DonationOcrAmountMeta | null;
    };

const FAILED_OR_PENDING_PATTERNS: readonly { label: string; re: RegExp }[] = [
  {
    label: 'failed',
    re: /\b(?:payment\s+failed|transaction\s+failed|txn\s+failed|transfer\s+failed|failed|unsuccessful|declined|rejected|reversed|refunded)\b/i,
  },
  {
    label: 'pending',
    re: /\b(?:payment\s+pending|transaction\s+pending|pending|processing|awaiting\s+confirmation|in\s+progress|on\s+hold|queued)\b/i,
  },
  { label: 'cancelled', re: /\b(?:cancelled|canceled|aborted)\b/i },
  {
    label: 'failed_mr',
    re: /(?:अयशस्वी|नाकारले|नाकारण्यात|रद्द|परतावा|रक्कम\s*परत|रिव्हर्स्ड|कॅन्सल|अपूर्ण)/,
  },
  { label: 'pending_mr', re: /(?:प्रलंबित|प्रक्रियेत|स्थगित|थांबवलेले|थांबलेली)/ },
];

const EXPLICIT_STATUS_HEADER_RE =
  /^(?:status\s*[:\-]\s*)?(?:payment|transaction|txn|transfer|upi\s+payment|व्यवहार|पेमेंट)?\s*(?:failed|unsuccessful|declined|rejected|reversed|refunded|pending|processing|cancelled|canceled|aborted|अयशस्वी|नाकारले|नाकारण्यात|रद्द|परतावा|रिव्हर्स्ड|कॅन्सल|अपूर्ण|प्रलंबित|प्रक्रियेत|स्थगित)\b/i;

const CONDITIONAL_HELP_FOOTER_RE =
  /\b(?:if\b|in\s+case|may\s+take|working\s+days|business\s+days|help\s*(?:desk|line|center)?|helpline|customer\s+care|support|contact\s+(?:us|your\s+bank|support|helpline)|raise\s+a\s+(?:complaint|dispute|query|ticket)|dispute|complaint|grievance|disclaimer|note\s*:|automatically\s+(?:refunded|reversed)|will\s+be\s+(?:credited|refunded|reversed)|within\s+\d+\s*(?:days|hours|mins|minutes)|debited\s+and\s+(?:not\s+credited|failed|pending))\b|(?:तक्रार|मदत|हेल्पलाईन|ग्राहक\s*सेवा|सूचना|टीप\s*:|असू\s*शकते|परत\s*मिळेल|परत\s*केली\s*जाईल|जमा\s*केली\s*जाईल)/i;

const FOOTER_START_RE = /^(?:note|disclaimer|info|help|support|important|सूचना|टीप|मदत)\s*[:\-]/i;
const FOOTER_CONTINUATION_RE =
  /\b(?:will\s+be\s+(?:credited|refunded|reversed)|refund\s+will|working\s+days|business\s+days|within\s+\d+\s*(?:days|hours|mins|minutes)|bank\s+account|automatically\s+(?:refunded|reversed))\b|(?:कामाच्या\s*दिवसांत|परत\s*केली\s*जाईल|परत\s*मिळेल|खात्यात\s*जमा)/i;

/**
 * Checks OCR lines for genuine failed/pending/cancelled/refunded transaction status
 * while skipping conditional help-footer disclaimers (including 1 wrapped continuation line).
 * Explicit status headers are ALWAYS rejected regardless of neighboring lines.
 */
export function detectTransactionFailureStatus(lines: string[]): string | null {
  let prevWasFooterNotice = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      prevWasFooterNotice = false;
      continue;
    }
    const isExplicitHeader = EXPLICIT_STATUS_HEADER_RE.test(trimmed);
    const isFooterSelf = !isExplicitHeader && CONDITIONAL_HELP_FOOTER_RE.test(trimmed);
    const isWrappedFooterContinuation =
      !isExplicitHeader &&
      prevWasFooterNotice &&
      FOOTER_CONTINUATION_RE.test(trimmed) &&
      trimmed.length <= 120;

    if (isFooterSelf || isWrappedFooterContinuation) {
      prevWasFooterNotice = isFooterSelf || FOOTER_START_RE.test(trimmed);
      continue;
    }

    prevWasFooterNotice = false;
    for (const pat of FAILED_OR_PENDING_PATTERNS) {
      if (pat.re.test(trimmed)) {
        return pat.label;
      }
    }
  }
  return null;
}

/**
 * Fail-closed Marathi/bilingual safety status check run before ANY OCR result is accepted as `ready`.
 * Rejects unreadable/empty output AND any detected failed/pending/refunded/cancelled phrase.
 */
export function evaluateMarathiSafetyPass(rawText: string):
  | { safe: true }
  | { safe: false; reason: 'empty_safety_scan' }
  | { safe: false; reason: 'failed_or_pending'; detectedStatus: string } {
  const safeText = normalizeDigits(
    String(rawText || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
  );
  const lines = safeText
    .split(/\r?\n/)
    .map(l => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { safe: false, reason: 'empty_safety_scan' };
  }
  const detected = detectTransactionFailureStatus(lines);
  if (detected) {
    return { safe: false, reason: 'failed_or_pending', detectedStatus: detected };
  }
  return { safe: true };
}

/**
 * Returns a short, PII-free diagnostic code describing why an OCR result was blocked.
 * Intended strictly for development diagnostics.
 */
export function describeOcrRejectionReason(result: DonationOcrParseResult): string {
  if (result.status === 'ready') return 'ready';
  if (result.status === 'failed_or_pending') return `status_gate:${result.detectedStatus}`;
  if (result.status === 'ambiguous_amount') return `ambiguous_amount:${result.candidates.length}`;
  if (result.status === 'amount_conflict') return `amount_conflict:${result.candidates.length}`;
  return `missing:${result.missingFields.join(',')}`;
}

const EXCLUDED_AMOUNT_LINE_RE =
  /\b(?:balance|bal|available\s+bal|closing\s+bal|opening\s+bal|wallet\s+bal|reward|rewards|cashback|scratch|coupon|offer|discount|saved|save\s+up\s+to|won|win|limit|daily\s+limit|fee|charge|charges|convenience|gst|tax|points|coins|bonus|earned|account|a\/c|acct|ifsc|vpa|upi\s+id|mobile|phone|mob|contact|card|last\s+4|order\s+id|merchant\s+id|bill\s+no|invoice|token|pin|otp|zip|pincode)\b|(?:शिल्लक|बक्षीस|कॅशबॅक|सूट|मर्यादा|शुल्क|खाते|मोबाईल|कार्ड|युपीआय\s*आयडी)/i;

const EXCLUDED_DATE_LINE_RE =
  /\b(?:generated|printed|downloaded|exported|statement|validity|valid\s+till|valid\s+upto|expiry|expires|due\s+date|bill\s+date|receipt\s+date|next\s+payment|autopay)\b|(?:तयार\s*वेळ|वैधता|अंतिम\s*तारीख)/i;

const STRONG_PAYMENT_CONTEXT_RE =
  /\b(?:paid\s+to|paid\s+successfully|successfully\s+paid|payment\s+successful|payment\s+completed|transaction\s+successful|transfer\s+successful|money\s+sent|sent\s+successfully|sent\s+to|sent|money\s+received|payment\s+received|received\s+from|received|credited\s+to|credited|debited\s+from|debited|payment\s+of|amount\s+paid|transaction\s+amount|transfer\s+amount|total\s+amount|amount|completed|paid)\b|(?:रक्कम|पाठवले|देण्यात\s+आले|प्राप्त\s+झाले|जमा\s+झाले|यशस्वी|पूर्ण\s+झाले)/i;

const NON_PAYMENT_CURRENCY_NOISE_RE =
  /\b(?:upi\s+ref|utr|rrn|ref\s*no|transaction\s*id|txn\s*id|google\s+transaction|account|a\/c|ifsc|mobile|phone|card|order\s*id)\b/i;

const HERO_ACTION_PILL_RE =
  /^(?:pay\s+again|split\s+expense|view\s+split\s+request|split\s+request|share\s+receipt|send\s+again|repeat|पुन्हा\s+पैसे\s+पाठवा)$/i;

const HERO_CONFIRMATION_STATUS_RE =
  /\b(?:completed|payment\s+completed|payment\s+successful|paid\s+successfully|transaction\s+successful)\b|(?:पूर्ण\s+झाले|यशस्वी)/i;

// International country-code / masked phone contact lines (e.g. "+91 ••••• •4321",
// "+91 aaaaa £4321", "+44 bbbb +4321", "+91 cccc 24321", "+91 98765 43210").
const PHONE_OR_MASKED_CONTACT_LINE_RE =
  /^\s*\+\s*\d{1,3}(?:[\s\-]+(?:\(?\d{2,5}\)?|[•*·xX.\-_~']{2,}|[A-Za-z]{2,10})){1,3}[\s\-]+(?:[^\s\d]{0,2}\d{4,10})\s*$|^\s*\+\s*\d{1,3}[\s\-]+\d{6,12}\s*$|^\s*(?:\d{2,4}\s+)?[•*·xX]{4,}[\s\-]*[^\s\d]{0,2}\d{4}\s*$/;

const EXPLICIT_CURRENCY_TOKEN_RE = /(?:₹|\u20B9|\brs\.?|\binr\b|रुपये|रु\.?)/i;

const RUPEE_CONFUSABLE_LEADING_DIGITS = new Set(['2', '3', '5', '6', '7', '8']);

function parseNumericAmount(rawNum: string): number | null {
  const cleaned = rawNum
    .replace(/\/-$/, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '');
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val <= 0 || val > 10_000_000) return null;
  return Math.round(val * 100) / 100;
}

function isLikelyYearOrPhoneOrNoise(rawDigits: string, value: number): boolean {
  const compact = rawDigits.replace(/\/-$/, '').replace(/,/g, '').replace(/\s+/g, '');
  if (compact.includes('.')) return false;
  if (compact.length >= 8) return true; // UTR / phone / account number
  if (!rawDigits.includes(',') && value >= 1990 && value <= 2099) return true; // Year
  return false;
}

/**
 * Checks whether a number string uses valid Indian or Western digit grouping (or no commas).
 * Rejects garbled OCR comma sequences like "1,00" or "3,1,00".
 */
function hasPlausibleCommaGrouping(rawNum: string): boolean {
  const intPart = rawNum.replace(/\/-$/, '').replace(/\s+/g, '').split('.')[0] ?? '';
  if (!intPart.includes(',')) return true;
  // Indian grouping: 1,000 | 12,500 | 1,25,000 | 12,34,567
  const indianRe = /^\d{1,2}(?:,\d{2})*,\d{3}$/;
  // Standard 3-digit grouping: 1,000 | 12,500 | 1,000,000
  const westernRe = /^\d{1,3}(?:,\d{3})+$/;
  return indianRe.test(intPart) || westernRe.test(intPart);
}

interface AmountCandidate {
  value: number;
  score: number;
  explicitCurrency: boolean;
  needsGlyphVerification: boolean;
  requiresPixelProof?: boolean;
  rawLine: string;
}

function extractAmountCandidates(lines: string[]): AmountCandidate[] {
  const map = new Map<number, AmountCandidate>();

  const upsert = (cand: AmountCandidate) => {
    const existing = map.get(cand.value);
    if (!existing) {
      map.set(cand.value, cand);
    } else {
      const pickNew = cand.score > existing.score;
      existing.score = Math.max(existing.score, cand.score);
      existing.explicitCurrency = existing.explicitCurrency || cand.explicitCurrency;
      if (cand.explicitCurrency) {
        existing.needsGlyphVerification = false;
        existing.requiresPixelProof = false;
      } else {
        if (pickNew) existing.needsGlyphVerification = cand.needsGlyphVerification;
        if (!cand.requiresPixelProof) existing.requiresPixelProof = false;
        else if (pickNew && existing.requiresPixelProof !== false) existing.requiresPixelProof = true;
      }
      if (pickNew || (!existing.rawLine && cand.rawLine)) {
        existing.rawLine = cand.rawLine;
      }
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || EXCLUDED_AMOUNT_LINE_RE.test(line)) continue;
    // Skip lines that look like timestamps only (e.g., 08:42 PM or 08 : 42 PM)
    if (/^\d{1,2}\s*[:.]\s*\d{2}(?:\s*:\s*\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?$/i.test(line)) continue;
    // Skip phone numbers, country prefixes and masked contact lines (e.g. "+91 ••••• •4321")
    if (PHONE_OR_MASKED_CONTACT_LINE_RE.test(line) && !EXPLICIT_CURRENCY_TOKEN_RE.test(line)) continue;
    if (NON_PAYMENT_CURRENCY_NOISE_RE.test(line) && !EXPLICIT_CURRENCY_TOKEN_RE.test(line)) continue;

    const prev1 = i > 0 ? lines[i - 1] : '';
    const prev2 = i > 1 ? lines[i - 2] : '';
    const next1 = i + 1 < lines.length ? lines[i + 1] : '';
    const next2 = i + 2 < lines.length ? lines[i + 2] : '';
    const next3 = i + 3 < lines.length ? lines[i + 3] : '';
    const contextMatch = STRONG_PAYMENT_CONTEXT_RE.test(line);
    const neighborContext =
      (!EXCLUDED_AMOUNT_LINE_RE.test(prev1) && STRONG_PAYMENT_CONTEXT_RE.test(prev1)) ||
      (!EXCLUDED_AMOUNT_LINE_RE.test(next1) && STRONG_PAYMENT_CONTEXT_RE.test(next1));
    const nearContext =
      neighborContext ||
      (!EXCLUDED_AMOUNT_LINE_RE.test(prev2) &&
        /\b(?:payment\s+successful|paid\s+successfully|transaction\s+successful|completed|money\s+sent|money\s+received|received|paid\s+to|sent\s+to|amount)\b|(?:यशस्वी|पाठवले|प्राप्त\s+झाले|रक्कम)/i.test(
          prev2
        ));
    // Centered hero amount slot (e.g. Google Pay) where an action pill ("Pay again"),
    // short icon/badge text, or date/time line sits between the hero amount and "Completed".
    const hasFollowingHeroConfirm = [next1, next2, next3].some(
      ln => Boolean(ln) && !EXCLUDED_AMOUNT_LINE_RE.test(ln) && HERO_CONFIRMATION_STATUS_RE.test(ln)
    );
    const hasInterveningExcluded = [next1, next2].some(
      ln => Boolean(ln) && EXCLUDED_AMOUNT_LINE_RE.test(ln)
    );
    const next1IsHeroLead =
      HERO_ACTION_PILL_RE.test(next1) ||
      /^to(?:\s|[:\-])/i.test(prev1) ||
      Boolean(next1 && extractDateFromLine(next1) && extractTimeFromLine(next1)) ||
      (next1.length > 0 && next1.length <= 16 && !/\d/.test(next1) && !EXCLUDED_AMOUNT_LINE_RE.test(next1));
    const isGooglePayHeroSlot =
      !hasInterveningExcluded && hasFollowingHeroConfirm && next1IsHeroLead;

    // Normalize minor OCR spacing inside decimal values (e.g. "1,000 . 00" -> "1,000.00")
    const normalizedLine = line
      .replace(/(\d)\s*\.\s*(\d{2})(?!\d)/g, '$1.$2')
      .replace(/(\d)\s*,\s*(\d{2,3})(?!\d)/g, '$1,$2');

    // 1. Explicit currency-prefixed amounts (₹1,000.00, ₹ 501/-, Rs. 1,101.00, INR 2500, रु. ५००)
    const currencyRe = /(?:₹|\u20B9|Rs\.?|INR|रुपये|रु\.?)\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\/-)?/gi;
    let m: RegExpExecArray | null;
    let foundExplicit = false;
    while ((m = currencyRe.exec(normalizedLine)) !== null) {
      if (!hasPlausibleCommaGrouping(m[1])) continue;
      const val = parseNumericAmount(m[1]);
      if (val === null) continue;
      if (m[1].replace(/,/g, '').replace(/\.\d+$/, '').length >= 8) continue;
      foundExplicit = true;
      let score = 6;
      if (contextMatch) score += 3;
      else if (neighborContext) score += 2;
      else if (nearContext) score += 1;
      if (/^(?:₹|\u20B9|Rs\.?|INR|रु\.?)\s*[\d,]+(?:\.\d{1,2})?(?:\s*\/-)?$/i.test(normalizedLine.trim())) {
        score += 2;
      }
      upsert({
        value: val,
        score,
        explicitCurrency: true,
        needsGlyphVerification: false,
        rawLine: line,
      });
    }
    if (foundExplicit) continue;

    // 2. Explicit amount label with bare digits (e.g. "Amount: 1,000.00", "Transaction Amount 501/-", "रक्कम 501")
    const bareAmountLabelRe =
      /\b(?:transaction\s+amount|transfer\s+amount|amount\s+paid|total\s+amount|amount|paid|sent|received|total)\b\s*[:\-]?\s*([?¥€£R₹]?\s*[\d,]+(?:\.\d{1,2})?)(?:\s*\/-)?\b|(?:रक्कम|एकूण\s*रक्कम)\s*[:\-]?\s*([?¥€£R₹]?\s*[\d,]+(?:\.\d{1,2})?)(?:\s*\/-)?/gi;
    let lm: RegExpExecArray | null;
    let foundLabeled = false;
    while ((lm = bareAmountLabelRe.exec(normalizedLine)) !== null) {
      const matched = lm[1] ?? lm[2] ?? '';
      const hasRupeeLikePrefix = /^[?¥€£R₹]/.test(matched);
      const rawToken = matched.replace(/^[?¥€£R₹]\s*/, '');
      if (!hasPlausibleCommaGrouping(rawToken)) continue;
      const val = parseNumericAmount(rawToken);
      if (val === null || isLikelyYearOrPhoneOrNoise(rawToken, val)) continue;
      const compactInt = rawToken.replace(/,/g, '').split('.')[0] ?? '';
      const maybeFusedLeadingDigit =
        !hasRupeeLikePrefix &&
        compactInt.length >= 4 &&
        RUPEE_CONFUSABLE_LEADING_DIGITS.has(compactInt[0] ?? '');
      foundLabeled = true;
      upsert({
        value: val,
        score: contextMatch ? 6 : 4,
        explicitCurrency: hasRupeeLikePrefix && matched.startsWith('₹'),
        needsGlyphVerification: maybeFusedLeadingDigit,
        rawLine: line,
      });
    }
    if (foundLabeled) continue;

    // 3. Common Tesseract misreads of the Rupee glyph (₹ -> ?, ¥, €, £, <, >, =, ~, §, ¢, *, +, R, F, t, f, T, Z, E, X, x, ई, र)
    //    on a standalone amount line OR at the start of a row with trailing badge/icon text (e.g. "F200 (v] & People /", "3200 © & People").
    //    ALWAYS marked `explicitCurrency: false` & `needsGlyphVerification: true` so pixel geometry MUST prove ₹.
    const misreadGlyphMatch = normalizedLine.match(
      /^\s*(?:[?¥€£<>=~§¢*+]|(?<![A-Za-z])[RFtfTZEXxईर](?=\s|\d))\s*([\d,]{1,9}(?:\.\d{1,2})?)(?:\s*\/-)?\s*$/
    );
    if (misreadGlyphMatch && misreadGlyphMatch[1]) {
      const rawToken = misreadGlyphMatch[1];
      if (!hasPlausibleCommaGrouping(rawToken)) continue;
      const val = parseNumericAmount(rawToken);
      if (val !== null && !isLikelyYearOrPhoneOrNoise(rawToken, val)) {
        const looksFormatted = rawToken.includes('.') || rawToken.includes(',') || /\/-\s*$/.test(normalizedLine);
        if (looksFormatted || nearContext || isGooglePayHeroSlot) {
          upsert({
            value: val,
            score: nearContext || isGooglePayHeroSlot ? 6 : 4,
            explicitCurrency: false,
            needsGlyphVerification: true,
            rawLine: line,
          });
          continue;
        }
      }
    }

    // 3b. Hero amount at the start of a row alongside a checkmark icon / action pill (common on Navi, GPay, PhonePe, Paytm).
    //     Requires payment context within 4 lines above/below (tolerating nav/HELP icon, action pill & date rows) and trailing non-numeric UI text,
    //     and ALWAYS sets `requiresPixelProof: true` so pixel ₹ geometry MUST confirm it before `ready`.
    const hasHeroHeaderContext =
      nearContext ||
      isGooglePayHeroSlot ||
      lines
        .slice(Math.max(0, i - 4), Math.min(lines.length, i + 4))
        .some(ln => !EXCLUDED_AMOUNT_LINE_RE.test(ln) && STRONG_PAYMENT_CONTEXT_RE.test(ln));
    if (hasHeroHeaderContext) {
      const looksLikeDateOrClockRow =
        /\b\d{1,2}:\d{2}\b/.test(normalizedLine) ||
        /^\s*\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/i.test(normalizedLine);
      const looksLikeCountryCodeMaskRow =
        /^\s*\+\s*\d{1,2}\s+(?:[•*·]{2,}|[a-z]{3,})/i.test(normalizedLine) && !STRONG_PAYMENT_CONTEXT_RE.test(normalizedLine);
      const rowHeroMatch = looksLikeDateOrClockRow || looksLikeCountryCodeMaskRow
        ? null
        : normalizedLine.match(
            /^\s*(?:[?¥€£<>=~§¢*+]|(?<![A-Za-z])[RFtfZEXx235678ईर](?=\s|\d))\s*([\d,]{1,9}(?:\.\d{1,2})?)(?:\s*\/-)?\s+(?!(?:[aApP]\.?[mM]\.?|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|min|mins|sec|hr|hrs|days?|km|hrs?)\b)(?=[^\d\s])/i
          );
      if (rowHeroMatch && rowHeroMatch[1]) {
        const rawFullMatch = rowHeroMatch[0];
        const rawDigits = rawFullMatch.match(/^\s*([235678][\d,]{1,9}(?:\.\d{1,2})?)/);
        const tokenForValue = rawDigits ? rawDigits[1] : rowHeroMatch[1];
        if (hasPlausibleCommaGrouping(tokenForValue)) {
          const val = parseNumericAmount(tokenForValue);
          if (val !== null && !isLikelyYearOrPhoneOrNoise(tokenForValue, val)) {
            const isFusedLeadingDigit = Boolean(rawDigits);
            upsert({
              value: val,
              score: 5,
              explicitCurrency: false,
              needsGlyphVerification: true,
              requiresPixelProof: true,
              rawLine: isFusedLeadingDigit ? tokenForValue : rowHeroMatch[0].trim(),
            });
            continue;
          }
        }
      }
    }

    // 4. Isolated numeric amount line near STRONG payment header/label (NO blind low-score global fallback!)
    // Marks `needsGlyphVerification: true` whenever the leading digit could be a fused ₹ glyph (e.g. "31,000.00").
    const bareStandalone = normalizedLine.match(/^\s*([\d,]{1,9}(?:\.\d{1,2})?)(?:\s*\/-)?\s*$/);
    if (bareStandalone && bareStandalone[1]) {
      const rawToken = bareStandalone[1];
      if (!hasPlausibleCommaGrouping(rawToken)) continue;
      const val = parseNumericAmount(rawToken);
      if (val !== null && !isLikelyYearOrPhoneOrNoise(rawToken, val)) {
        const hasDecimalPaise = /\.\d{2}$/.test(rawToken);
        const compactInt = rawToken.replace(/,/g, '').split('.')[0] ?? '';
        const maybeFusedLeadingDigit =
          compactInt.length >= 2 &&
          RUPEE_CONFUSABLE_LEADING_DIGITS.has(compactInt[0] ?? '') &&
          (rawToken.includes(',') || hasDecimalPaise);

        if (neighborContext || isGooglePayHeroSlot) {
          upsert({
            value: val,
            score: hasDecimalPaise ? 5 : 4,
            explicitCurrency: false,
            needsGlyphVerification: maybeFusedLeadingDigit || !hasDecimalPaise,
            rawLine: line,
          });
        } else if (nearContext && (hasDecimalPaise || /\/-\s*$/.test(normalizedLine))) {
          upsert({
            value: val,
            score: 4,
            explicitCurrency: false,
            needsGlyphVerification: maybeFusedLeadingDigit,
            rawLine: line,
          });
        }
      }
    }
  }

  return [...map.values()].sort((a, b) => b.score - a.score);
}

function extractUpiReference(lines: string[]): string | null {
  const labeledPatterns: readonly RegExp[] = [
    /(?:upi\s*(?:transaction|txn|ref(?:erence)?|rrn)\s*(?:id|no\s*\.?|number|#)?|utr(?:\s*(?:no\s*\.?|number|id|#))?|(?:bank\s+|imps\s+)?rrn(?:\s*(?:no\s*\.?|number|id|#))?|ref(?:erence)?\s*(?:no\s*\.?|number|id|#)|(?:bhim\s+)?(?:transaction|txn)\s*(?:id|ref(?:erence)?|no\s*\.?)|व्यवहार\s*क्रमांक|संदर्भ\s*क्रमांक|यूटीआर(?:\s*क्र\.?)?|ट्रान्झॅक्शन\s*आयडी)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\s]{7,28})/i,
    /(?:google\s+transaction\s+id)\s*[:\-]?\s*([A-Z0-9]{8,26})/i,
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/\b(?:order\s*id|merchant\s*id|invoice|bill\s*no|ifsc|account|a\/c|card|mobile|phone)\b/i.test(line) && !/\b(?:upi|utr|rrn)\b/i.test(line)) {
      continue;
    }
    for (const re of labeledPatterns) {
      const m = line.match(re);
      if (m && m[1]) {
        // Allow OCR spaces inside a single labeled numeric ref (e.g. "2369 0039 6181"), stop at extra words
        const firstToken = m[1].trim().replace(/^(\d{4}(?:\s+\d{4}){2})\b.*$/, '$1').split(/\s+/);
        const candidate = (
          firstToken.length === 3 && firstToken.every(t => /^\d{4}$/.test(t))
            ? firstToken.join('')
            : firstToken[0] ?? ''
        ).replace(/[^A-Z0-9\-]/gi, '');
        if (candidate.length >= 8 && /\d{6,}/.test(candidate)) return candidate.toUpperCase();
      }
    }
    // Check label on line i and pure reference on line i+1 (common BHIM/PhonePe/Paytm split layout)
    if (
      /(?:upi\s*(?:transaction|txn|ref|rrn)|utr|\brrn\b|ref(?:erence)?\s*(?:no|id)|transaction\s*id|व्यवहार\s*क्रमांक|संदर्भ\s*क्रमांक)/i.test(
        line
      ) &&
      i + 1 < lines.length
    ) {
      const nextParts = lines[i + 1].trim().split(/\s+/).filter(Boolean);
      const next = (
        nextParts.length === 3 && nextParts.every(t => /^\d{4}$/.test(t))
          ? nextParts.join('')
          : (nextParts[0] ?? '')
      ).replace(/[^A-Z0-9\-]/gi, '');
      if (/^[A-Z0-9\-]{9,24}$/i.test(next) && /\d{8,}/.test(next)) {
        return next.toUpperCase();
      }
    }
  }

  // Fallback: standalone 12-digit UPI RRN/UTR (must not look like a date, phone, account, or order line)
  for (const line of lines) {
    if (
      /\b(?:phone|mobile|mob|call|tel|contact|account|a\/c|acct|ifsc|card|order|merchant|invoice)\b|(?:मोबाईल|खाते)/i.test(
        line
      )
    ) {
      continue;
    }
    const m = line.match(/(?<!\d)(\d{12})(?!\d)/);
    if (m && m[1]) {
      return m[1];
    }
  }

  return null;
}

const EN_MONTH_INDEX: Record<string, number> = {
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

const MR_MONTH_INDEX: Record<string, number> = {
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

function extractDateFromLine(line: string): string | null {
  // 1. DD Mon YYYY / DD Month YYYY / DD Mon '26
  const enDmy = line.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?[\s\-/]+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?[\s\-/]+('?\d{2}|\d{4})\b/i
  );
  if (enDmy) {
    const d = Number(enDmy[1]);
    const m = EN_MONTH_INDEX[enDmy[2].toLowerCase()];
    const y = normalizeYear(enDmy[3]);
    if (m && isValidCalendarDate(d, m, y)) {
      return sanitizeUntrustedText(`${d} ${enDmy[2].replace(/\.$/, '')} ${y}`, 36);
    }
  }

  // 2. Mon DD, YYYY / Month DD YYYY
  const enMdy = line.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+('?\d{2}|\d{4})\b/i
  );
  if (enMdy) {
    const m = EN_MONTH_INDEX[enMdy[1].toLowerCase()];
    const d = Number(enMdy[2]);
    const y = normalizeYear(enMdy[3]);
    if (m && isValidCalendarDate(d, m, y)) {
      return sanitizeUntrustedText(`${d} ${enMdy[1].replace(/\.$/, '')} ${y}`, 36);
    }
  }

  // 3. Marathi: DD <महिना> YYYY
  const mrDmy = line.match(
    /(\d{1,2})\s+(जानेवारी|फेब्रुवारी|मार्च|एप्रिल|मे|जून|जुलै|ऑगस्ट|सप्टेंबर|ऑक्टोबर|नोव्हेंबर|डिसेंबर)\s+(\d{4})/
  );
  if (mrDmy) {
    const d = Number(mrDmy[1]);
    const m = MR_MONTH_INDEX[mrDmy[2]];
    const y = Number(mrDmy[3]);
    if (m && isValidCalendarDate(d, m, y)) {
      return sanitizeUntrustedText(`${d} ${mrDmy[2]} ${y}`, 36);
    }
  }

  // 4. ISO: YYYY-MM-DD or YYYY/MM/DD
  const iso = line.match(/\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (isValidCalendarDate(d, m, y)) {
      return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    }
  }

  // 5. Numeric: DD/MM/YYYY | DD-MM-YYYY | DD/MM/YY
  const numeric = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4}|\d{2})\b/);
  if (numeric) {
    const d = Number(numeric[1]);
    const m = Number(numeric[2]);
    const y = normalizeYear(numeric[3]);
    if (isValidCalendarDate(d, m, y)) {
      return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    }
  }

  return null;
}

function extractTimeFromLine(line: string): string | null {
  // 1. 12-hour format with AM/PM (supports optional seconds and small OCR dot/space noise: "08:42 PM", "08 : 42 PM", "08.42PM")
  const t12 = line.match(/(?<!\d)(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*:\s*(\d{2}))?\s*(A\.?\s*M\.?|P\.?\s*M\.?)\b/i);
  if (t12) {
    const h = Number(t12[1]);
    const min = Number(t12[2]);
    const sec = t12[3] ? Number(t12[3]) : null;
    if (h >= 1 && h <= 12 && min >= 0 && min <= 59 && (sec === null || (sec >= 0 && sec <= 59))) {
      const mer = t12[4].replace(/[.\s]/g, '').toUpperCase();
      const timeStr = sec !== null ? `${h}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')} ${mer}` : `${h}:${String(min).padStart(2, '0')} ${mer}`;
      return sanitizeUntrustedText(timeStr, 20);
    }
  }

  // 2. Marathi time-of-day prefix: "सकाळी 08:42" | "रात्री 08:42"
  const tMr = line.match(/(सकाळी|दुपारी|सायंकाळी|रात्री)\s*(\d{1,2})\s*:\s*(\d{2})(?:\s*:\s*(\d{2}))?/);
  if (tMr) {
    const h = Number(tMr[2]);
    const min = Number(tMr[3]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      return sanitizeUntrustedText(`${tMr[1]} ${tMr[2]}:${tMr[3]}`, 24);
    }
  }

  // 3. 24-hour format (requires explicit colon, excludes ratios/UTR/percent noise like "0%:24")
  const t24 = line.match(/(?<![\d%])([01]?\d|2[0-3])\s*:\s*([0-5]\d)(?:\s*:\s*([0-5]\d))?(?![\d%])/);
  if (t24) {
    const h = t24[1];
    const min = t24[2];
    const sec = t24[3];
    return sec ? `${h}:${min}:${sec}` : `${h}:${min}`;
  }

  return null;
}

export function extractPaymentDateAndTime(lines: string[]): {
  paymentDate: string | null;
  paymentTime: string | null;
  paymentDateTime: string | null;
} {
  let foundDate: string | null = null;
  let foundTime: string | null = null;
  let dateLineIndex = -1;

  // Priority pass 1: same line holds BOTH a valid date and a valid time (strongest BHIM/PhonePe/GPay/Paytm signal)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || EXCLUDED_DATE_LINE_RE.test(line)) continue;
    const d = extractDateFromLine(line);
    const t = extractTimeFromLine(line);
    if (d && t) {
      return {
        paymentDate: d,
        paymentTime: t,
        paymentDateTime: `${d}, ${t}`,
      };
    }
  }

  // Priority pass 2: find best valid date line (preferring labeled or payment-context lines)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || EXCLUDED_DATE_LINE_RE.test(line)) continue;
    const d = extractDateFromLine(line);
    if (d) {
      const labeled = /\b(?:date|time|paid\s+on|sent\s+on|completed\s+on|on|at)\b|(?:दिनांक|तारीख|वेळ)/i.test(line);
      if (!foundDate || labeled) {
        foundDate = d;
        dateLineIndex = i;
        if (labeled) break;
      }
    }
  }

  // Priority pass 3: look for valid time adjacent to the date line first (split-line BHIM/GPay cards)
  if (dateLineIndex >= 0) {
    const neighborIndices = [dateLineIndex + 1, dateLineIndex - 1, dateLineIndex + 2, dateLineIndex - 2];
    for (const idx of neighborIndices) {
      if (idx < 0 || idx >= lines.length) continue;
      if (EXCLUDED_DATE_LINE_RE.test(lines[idx])) continue;
      const t = extractTimeFromLine(lines[idx]);
      if (t) {
        foundTime = t;
        break;
      }
    }
  }

  // Priority pass 4: any non-excluded line with a valid time (explicit AM/PM or Marathi period first)
  if (!foundTime) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || EXCLUDED_DATE_LINE_RE.test(line)) continue;
      // Skip likely top Android/iOS status bar time (very first line if it's purely "10:26" with no date nearby)
      if (i === 0 && /^\d{1,2}:\d{2}\s*(?:AM|PM)?$/i.test(line) && lines.length > 4) continue;
      const t = extractTimeFromLine(line);
      if (t && (/\b(?:AM|PM)\b/i.test(t) || /(सकाळी|दुपारी|सायंकाळी|रात्री)/.test(t))) {
        foundTime = t;
        break;
      }
    }
  }
  if (!foundTime) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || EXCLUDED_DATE_LINE_RE.test(line)) continue;
      if (i === 0 && /^\d{1,2}:\d{2}$/.test(line) && lines.length > 4) continue;
      const t = extractTimeFromLine(line);
      if (t) {
        foundTime = t;
        break;
      }
    }
  }

  return {
    paymentDate: foundDate,
    paymentTime: foundTime,
    paymentDateTime: foundDate && foundTime ? `${foundDate}, ${foundTime}` : foundDate ?? foundTime,
  };
}

type ReceiptSection = 'hero' | 'recipient' | 'payer' | 'note' | 'meta';

const STRICT_UPI_ID_RE = /^[a-z0-9][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9.-]{1,63}$/i;
const MASKED_UPI_ID_RE = /[*xX•·]{2,}[a-z0-9._-]*@[a-z0-9][a-z0-9.-]{1,63}/i;
const INLINE_COMPLETE_UPI_RE = /(?<![A-Za-z0-9._%+\-*xX•·])([a-z0-9][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9.-]{1,63})(?![A-Za-z0-9._\-])/gi;

const RECIPIENT_INLINE_HEADER_RE =
  /^(?:paid\s+to|sent\s+to|transfer(?:red)?\s+to|payment\s+to|money\s+sent\s+to|received\s+from|credited\s+by|payee(?:\s+name)?|beneficiary(?:\s+name)?|merchant(?:\s+name)?|recipient(?:\s+name)?|to|प्राप्तकर्ता(?:\s+नाव)?|लाभार्थी(?:\s+नाव)?|देणगी\s+प्राप्तकर्ता|प्रति|को|भुगतान\s+प्राप्तकर्ता|प्राप्तकर्ता\s+का\s+नाम)(?:\s*[:\-]\s*|\s+)(.+)$/i;

const RECIPIENT_STANDALONE_HEADER_RE =
  /^(?:paid\s+to|sent\s+to|transfer(?:red)?\s+to|payment\s+to|money\s+sent\s+to|received\s+from|credited\s+by|payee(?:\s+name)?|beneficiary(?:\s+name)?|merchant(?:\s+name)?|recipient(?:\s+name)?|to|प्राप्तकर्ता(?:\s+नाव)?|लाभार्थी(?:\s+नाव)?|देणगी\s+प्राप्तकर्ता|प्रति|को|भुगतान\s+प्राप्तकर्ता|प्राप्तकर्ता\s+का\s+नाम)\s*[:\-]?$/i;

const PAYER_SECTION_HEADER_RE =
  /^(?:from|paid\s+by|sent\s+by|sent\s+from|debited\s+from|debit\s+account|paid\s+from|remitter(?:\s+name|\s+vpa|\s+upi\s*id)?|payer(?:\s+name|\s+vpa|\s+upi\s*id)?|sender(?:\s+name|\s+vpa|\s+upi\s*id)?|account\s+holder|कडून|प्रेषक|खात्यातून|से|भेजने\s+वाला|भुगतानकर्ता)(?:\s*[:\-]|\s|$)/i;

const NOTE_SECTION_HEADER_RE =
  /^(?:note|message|remarks?|comment|memo|description|purpose|reason|add\s+a\s+note|payment\s+note|टीप|संदेश|विवरण|कारण|टिप्पणी|रिमार्क|नोट)(?:\s*[:\-]|\s|$)/i;

const UPI_ID_LABEL_RE =
  /^(?:(?:payee|beneficiary|merchant|recipient|receiver|प्राप्तकर्ता|लाभार्थी)\s+)?(?:upi\s*id|vpa|upi\s*handle|bhim\s*upi\s*id|यूपीआई\s*आईडी|युपीआय\s*आयडी|यूपीआय\s*आयडी)(?:\s*[:\-]\s*|\s*)(.*)$/i;

const PAYER_UPI_ID_LABEL_RE =
  /^(?:(?:payer|remitter|sender|from|debited|प्रेषक|कडून)\s+)(?:upi\s*id|vpa|upi\s*handle|यूपीआई\s*आईडी|युपीआय\s*आयडी|यूपीआय\s*आयडी)(?:\s*[:\-]\s*|\s*)(.*)$/i;

const SECTION_META_BOUNDARY_RE =
  /^(?:upi\s*(?:ref|transaction|txn|rrn|lite)|utr|rrn|ref(?:erence)?\s*(?:no|id|number)?|google\s+transaction|transaction\s*(?:id|details?|date|status|no)|txn\s*(?:id|no)|payment\s*(?:method|mode|status|details?|id|date|time|via)|order\s*(?:id|no)|merchant\s*id|bank\s*(?:ref|name|account)|a\/c|acct|account|ifsc|powered\s+by|completed|paid\s+at|paid\s+on|sent\s+on|debited|credited|pay\s+again|send\s+again|view\s+split|split\s+expense|share\s+receipt|download|help|support|banking\s+name|verified\s+merchant|registered\s+name|rupees\s+.+\s+only|bhim\b|paytm\b|phonepe\b|google\s+pay\b|gpay\b|amazon\s+pay\b|cred\b|navi\b|super\.?money\b|whatsapp\b|व्यवहार|संदर्भ|यूटीआर|बँक|खाते|दिनांक|तारीख|वेळ|पुन्हा|यशस्वी|पूर्ण|यूपीआई\s*लाइट|समय|बैंक|खाता)\b/i;

const DIVIDER_LINE_RE = /^[\-_=*•·|—–\s]+$/;

const UI_STOPWORDS_FOR_UPI_WRAP = new Set([
  'to',
  'from',
  'upi',
  'id',
  'vpa',
  'lite',
  'ref',
  'utr',
  'rrn',
  'no',
  'bank',
  'paid',
  'sent',
  'completed',
  'success',
  'successful',
  'verified',
  'pending',
  'failed',
  'cancelled',
  'refunded',
  'banking',
  'name',
  'note',
  'message',
  'remarks',
  'pay',
  'again',
  'share',
  'help',
  'support',
  'powered',
  'paytm',
  'phonepe',
  'gpay',
  'google',
  'bhim',
  'amazon',
  'whatsapp',
  'navi',
  'cred',
  'debited',
  'credited',
  'transaction',
  'txn',
  'order',
  'merchant',
  'date',
  'time',
  'union',
  'state',
  'hdfc',
  'icici',
  'axis',
  'kotak',
  'rupees',
  'only',
  'amount',
  'total',
]);

const KNOWN_COMPLETE_UPI_HANDLES = new Set([
  'okaxis',
  'okicici',
  'okhdfcbank',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'ptyes',
  'ptaxis',
  'pthdfc',
  'ptsbi',
  'upi',
  'apl',
  'rapl',
  'yapl',
  'icici',
  'sbi',
  'axisbank',
  'hdfcbank',
  'kotak',
  'indus',
  'federal',
  'barodampay',
  'fbl',
  'jio',
  'navi',
  'cred',
  'superyes',
  'freecharge',
  'airtel',
  'waaxis',
  'wahdfcbank',
  'waicici',
  'wasbi',
  'postbank',
  'mahb',
  'vvsbbank',
  'idfcbank',
  'pnb',
  'cnrb',
  'uboi',
  'boi',
  'cbin',
  'iob',
  'dbs',
  'hsbc',
  'sc',
  'citibank',
  'yesbank',
  'yespay',
  'rbl',
  'slice',
  'jupiter',
  'fi',
  'fam',
  'pop',
  'bajajpay',
]);

function normalizeUpiId(raw: string): string {
  return sanitizeUntrustedText(raw, 120)
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim();
}

function isStrictValidUpiId(value: string): boolean {
  if (!STRICT_UPI_ID_RE.test(value)) return false;
  const [, domain] = value.split('@');
  if (!domain || domain.includes('..') || domain.startsWith('.') || domain.endsWith('.') || domain.startsWith('-') || domain.endsWith('-')) {
    return false;
  }
  return true;
}

function hasConsistentTokenCase(a: string, b: string): boolean {
  const aLetters = a.replace(/[^A-Za-z]/g, '');
  const bLetters = b.replace(/[^A-Za-z]/g, '');
  if (!aLetters || !bLetters) return true;
  const aLower = aLetters === aLetters.toLowerCase();
  const aUpper = aLetters === aLetters.toUpperCase();
  const bLower = bLetters === bLetters.toLowerCase();
  const bUpper = bLetters === bLetters.toUpperCase();
  if (aLower && bLower) return true;
  if (aUpper && bUpper) return true;
  return false;
}

function isSafeUpiWrapContinuation(prevToken: string, nextLine: string, explicitUpiSlot: boolean): boolean {
  const next = nextLine.trim();
  if (!next || next.includes(' ') || next.includes('@')) return false;
  if (!/^[A-Za-z0-9.\-_]{1,32}$/.test(next)) return false;
  if (/^\d+$/.test(next)) return false;
  if (UI_STOPWORDS_FOR_UPI_WRAP.has(next.toLowerCase())) return false;
  if (SECTION_META_BOUNDARY_RE.test(next) || PAYER_SECTION_HEADER_RE.test(next) || NOTE_SECTION_HEADER_RE.test(next)) {
    return false;
  }
  if (RECIPIENT_STANDALONE_HEADER_RE.test(next) || DIVIDER_LINE_RE.test(next)) return false;

  // Split right after '@' (e.g. "acct@" + "vvsbbank") is unambiguously a wrap
  if (prevToken.endsWith('@')) return true;

  const atIdx = prevToken.indexOf('@');
  if (atIdx < 0) return false;
  const domainPart = prevToken.slice(atIdx + 1);
  if (!domainPart) return true;

  // Require matching case (e.g. lowercase "@vvs" + lowercase "bbank", or uppercase "@VVS" + "BBANK")
  // so a Title Case UI word ("Completed", "Verified", "Pay") never merges into a UPI handle.
  if (!hasConsistentTokenCase(domainPart, next)) return false;

  const isKnownComplete = KNOWN_COMPLETE_UPI_HANDLES.has(domainPart.toLowerCase());
  if (isKnownComplete && !explicitUpiSlot) return false;
  // Even inside a UPI ID slot, never glue a capitalized English word onto a complete known handle
  if (isKnownComplete && /^[A-Z][a-z]+$/.test(next)) return false;
  // If handle already ends with a complete known PSP domain and next token is not purely lowercase suffix, stop
  if (isKnownComplete && next.length > 6) return false;

  return true;
}

/**
 * Attempts to read a single-line or wrapped (2-line / narrow 3-line) UPI ID starting at `lines[startIdx]`.
 * Strictly refuses to auto-correct uncertain OCR characters or swallow UI/status words.
 */
function readUpiIdFromLines(
  lines: string[],
  startIdx: number,
  initialToken: string,
  explicitUpiSlot: boolean
): { value: string | null; masked: boolean; partial: boolean; consumedLines: number } {
  const token = sanitizeUntrustedText(initialToken, 120).trim();
  if (!token) return { value: null, masked: false, partial: false, consumedLines: 0 };

  if (MASKED_UPI_ID_RE.test(token)) {
    return { value: null, masked: true, partial: false, consumedLines: 0 };
  }

  // Case 1: complete or partial handle already contains '@'
  const singleToken = token.split(/\s+/)[0] ?? '';
  const hasAt = singleToken.includes('@');

  if (hasAt && !singleToken.endsWith('@')) {
    const cleanSingle = singleToken.replace(/^[,;:(]+|[,;:)]+$/g, '');
    // First check if the next line is a genuine wrapped domain suffix (e.g. "@vvs" + "bbank")
    if (startIdx + 1 < lines.length) {
      const nextRaw = lines[startIdx + 1].trim();
      if (isSafeUpiWrapContinuation(cleanSingle, nextRaw, explicitUpiSlot)) {
        const joined = `${cleanSingle}${nextRaw}`;
        if (isStrictValidUpiId(joined)) {
          return {
            value: normalizeUpiId(joined),
            masked: false,
            partial: false,
            consumedLines: 1,
          };
        }
      }
    }
    if (isStrictValidUpiId(cleanSingle)) {
      return {
        value: normalizeUpiId(cleanSingle),
        masked: false,
        partial: false,
        consumedLines: 0,
      };
    }
    // Check inline complete UPI ID buried inside a line (e.g. "UPI: user@okaxis (Verified)")
    INLINE_COMPLETE_UPI_RE.lastIndex = 0;
    const inlineMatch = INLINE_COMPLETE_UPI_RE.exec(token);
    if (inlineMatch?.[1] && isStrictValidUpiId(inlineMatch[1])) {
      return {
        value: normalizeUpiId(inlineMatch[1]),
        masked: false,
        partial: false,
        consumedLines: 0,
      };
    }
    return { value: null, masked: false, partial: true, consumedLines: 0 };
  }

  // Case 2: ends right at '@' — join domain line from startIdx + 1
  if (hasAt && singleToken.endsWith('@')) {
    const cleanHead = singleToken.replace(/^[,;:(]+/g, '');
    if (startIdx + 1 < lines.length) {
      const nextRaw = lines[startIdx + 1].trim();
      if (isSafeUpiWrapContinuation(cleanHead, nextRaw, explicitUpiSlot)) {
        let combined = `${cleanHead}${nextRaw}`;
        let consumed = 1;
        // Handle rare 3-line wrap ("acct@\nvvs\nbbank")
        if (startIdx + 2 < lines.length && isSafeUpiWrapContinuation(combined, lines[startIdx + 2].trim(), explicitUpiSlot)) {
          combined = `${combined}${lines[startIdx + 2].trim()}`;
          consumed = 2;
        }
        if (isStrictValidUpiId(combined)) {
          return {
            value: normalizeUpiId(combined),
            masked: false,
            partial: false,
            consumedLines: consumed,
          };
        }
      }
    }
    return { value: null, masked: false, partial: true, consumedLines: 0 };
  }

  // Case 3: split BEFORE '@' (only inside explicit UPI ID / VPA slot!)
  // e.g. Line A: "getepay.gvi.sb0354302"  Line B: "@vvsbbank"
  // or Line A: "getepay.gvi."  Line B: "sb0354302@vvsbbank"
  if (explicitUpiSlot && /^[a-z0-9][a-z0-9._-]{1,63}$/i.test(singleToken) && !token.includes(' ') && startIdx + 1 < lines.length) {
    const nextRaw = lines[startIdx + 1].trim();
    if (nextRaw.startsWith('@') || (singleToken.match(/[._\-]$/) && nextRaw.includes('@'))) {
      let combined = `${singleToken}${nextRaw.split(/\s+/)[0] ?? ''}`.replace(/[,;:)]+$/g, '');
      let consumed = 1;
      if (
        startIdx + 2 < lines.length &&
        combined.includes('@') &&
        isSafeUpiWrapContinuation(combined, lines[startIdx + 2].trim(), true)
      ) {
        combined = `${combined}${lines[startIdx + 2].trim()}`;
        consumed = 2;
      }
      if (isStrictValidUpiId(combined)) {
        return {
          value: normalizeUpiId(combined),
          masked: false,
          partial: false,
          consumedLines: consumed,
        };
      }
      return { value: null, masked: false, partial: true, consumedLines: consumed };
    }
  }

  return { value: null, masked: false, partial: false, consumedLines: 0 };
}

function isValidNameContinuationLine(line: string): boolean {
  const cleaned = sanitizeUntrustedText(line, 80);
  if (cleaned.length < 2) return false;
  if (cleaned.includes('@')) return false;
  if (DIVIDER_LINE_RE.test(cleaned)) return false;
  if (RECIPIENT_INLINE_HEADER_RE.test(cleaned) || RECIPIENT_STANDALONE_HEADER_RE.test(cleaned)) return false;
  if (PAYER_SECTION_HEADER_RE.test(cleaned) || NOTE_SECTION_HEADER_RE.test(cleaned)) return false;
  if (UPI_ID_LABEL_RE.test(cleaned) || PAYER_UPI_ID_LABEL_RE.test(cleaned)) return false;
  if (SECTION_META_BOUNDARY_RE.test(cleaned)) return false;
  if (PHONE_OR_MASKED_CONTACT_LINE_RE.test(cleaned)) return false;
  if (EXPLICIT_CURRENCY_TOKEN_RE.test(cleaned)) return false;
  if (/^[\d\s₹.,:/\-]+$/.test(cleaned)) return false;
  if (/\b(?:upi|utr|rrn|ref\s*no|₹|rs\.|inr)\b/i.test(cleaned)) return false;
  if (extractDateFromLine(cleaned) || extractTimeFromLine(cleaned)) return false;
  if (HERO_ACTION_PILL_RE.test(cleaned) || HERO_CONFIRMATION_STATUS_RE.test(cleaned)) return false;
  if (/^(?:[•*·=\-+|©®™%]+|\d+[.,\d]*)$/.test(cleaned)) return false;
  return true;
}

interface ExtractedBeneficiaryDetails {
  beneficiaryName: string | null;
  beneficiaryUpiId: string | null;
  evidence: BeneficiaryEvidence;
}

/**
 * Extracts multiline recipient/beneficiary name AND recipient-section-scoped UPI ID(s)
 * strictly separated from payer (`From:`/`Paid by:`) and payment-note (`Note:`/`Message:`/hero) sections.
 * NEVER treats beneficiary name as donor name!
 */
export function extractBeneficiaryDetails(lines: string[]): ExtractedBeneficiaryDetails {
  let section: ReceiptSection = 'hero';
  let hasRecipientSection = false;
  let recipientNameParts: string[] = [];
  let capturingName = false;
  let expectingRecipientUpi = false;
  let expectingPayerUpi = false;
  let hasPartialRecipientUpi = false;
  const recipientUpiSet = new Set<string>();
  const payerUpiSet = new Set<string>();
  const noteParts: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = sanitizeUntrustedText(rawLine, 140);
    if (!line) continue;

    if (DIVIDER_LINE_RE.test(line)) {
      capturingName = false;
      expectingRecipientUpi = false;
      expectingPayerUpi = false;
      if (section === 'recipient') section = 'meta';
      continue;
    }

    // 1. Explicit Payer UPI ID label (must precede generic UPI ID check)
    const payerUpiMatch = line.match(PAYER_UPI_ID_LABEL_RE);
    if (payerUpiMatch) {
      section = 'payer';
      capturingName = false;
      expectingRecipientUpi = false;
      expectingPayerUpi = true;
      const inlineVal = (payerUpiMatch[1] ?? '').trim();
      if (inlineVal) {
        const res = readUpiIdFromLines(lines, i, inlineVal, true);
        if (res.value) payerUpiSet.add(res.value);
        i += res.consumedLines;
        expectingPayerUpi = false;
      }
      continue;
    }

    // 2. Explicit Payer section header ("From:", "Paid by:", "Debited from:", "कडून:", etc.)
    if (PAYER_SECTION_HEADER_RE.test(line)) {
      section = 'payer';
      capturingName = false;
      expectingRecipientUpi = false;
      expectingPayerUpi = false;
      if (MASKED_UPI_ID_RE.test(line)) continue;
      INLINE_COMPLETE_UPI_RE.lastIndex = 0;
      const inlinePayerUpi = INLINE_COMPLETE_UPI_RE.exec(line);
      if (inlinePayerUpi?.[1] && isStrictValidUpiId(inlinePayerUpi[1])) {
        payerUpiSet.add(normalizeUpiId(inlinePayerUpi[1]));
      }
      continue;
    }

    // 3. Explicit Note / Message section header ("Note:", "Message:", "टीप:", "संदेश:", etc.)
    if (NOTE_SECTION_HEADER_RE.test(line)) {
      section = 'note';
      capturingName = false;
      expectingRecipientUpi = false;
      expectingPayerUpi = false;
      noteParts.push(line);
      continue;
    }

    // 4. Explicit Recipient section header (take first recipient section only for name)
    const recInline =
      !PAYER_SECTION_HEADER_RE.test(line) && !UPI_ID_LABEL_RE.test(line)
        ? line.match(RECIPIENT_INLINE_HEADER_RE)
        : null;
    if (recInline && recInline[1]) {
      const cleanedFirst = sanitizeUntrustedText(recInline[1], 80);
      if (cleanedFirst.length >= 2 && !/^[\d\s₹.,:/\-]+$/.test(cleanedFirst)) {
        section = 'recipient';
        hasRecipientSection = true;
        expectingRecipientUpi = false;
        expectingPayerUpi = false;
        if (recipientNameParts.length === 0) {
          recipientNameParts = [cleanedFirst];
          capturingName = true;
        }
        // Handle inline VPA right on the same "To:" line if present (e.g. "To: name@okaxis")
        if (cleanedFirst.includes('@')) {
          const inlineRes = readUpiIdFromLines(lines, i, cleanedFirst, false);
          if (inlineRes.value) {
            recipientUpiSet.add(inlineRes.value);
            recipientNameParts = [];
            capturingName = false;
          } else if (inlineRes.partial) {
            hasPartialRecipientUpi = true;
          }
          i += inlineRes.consumedLines;
        }
        continue;
      }
    }
    if (RECIPIENT_STANDALONE_HEADER_RE.test(line)) {
      section = 'recipient';
      hasRecipientSection = true;
      capturingName = recipientNameParts.length === 0;
      expectingRecipientUpi = false;
      expectingPayerUpi = false;
      continue;
    }

    // 5. Generic UPI ID / VPA label (scoped strictly to current section!)
    const upiLabelMatch = line.match(UPI_ID_LABEL_RE);
    if (upiLabelMatch) {
      capturingName = false;
      const inlineVal = (upiLabelMatch[1] ?? '').trim();
      const labelExplicitlyRecipient = /^(?:payee|beneficiary|merchant|recipient|receiver|प्राप्तकर्ता|लाभार्थी)\b/i.test(line);
      if (labelExplicitlyRecipient) {
        section = 'recipient';
        hasRecipientSection = true;
      }
      if (section === 'recipient') {
        expectingRecipientUpi = true;
        expectingPayerUpi = false;
        if (inlineVal) {
          const res = readUpiIdFromLines(lines, i, inlineVal, true);
          if (res.value) {
            recipientUpiSet.add(res.value);
            expectingRecipientUpi = false;
          } else if (res.partial) {
            hasPartialRecipientUpi = true;
            expectingRecipientUpi = false;
          }
          i += res.consumedLines;
        }
      } else if (section === 'payer') {
        expectingPayerUpi = true;
        expectingRecipientUpi = false;
        if (inlineVal) {
          const res = readUpiIdFromLines(lines, i, inlineVal, true);
          if (res.value) payerUpiSet.add(res.value);
          i += res.consumedLines;
          expectingPayerUpi = false;
        }
      } else if (section === 'note') {
        noteParts.push(line);
      }
      continue;
    }

    // 6. Hard section exit on transaction / bank / footer metadata
    if (SECTION_META_BOUNDARY_RE.test(line)) {
      capturingName = false;
      expectingRecipientUpi = false;
      expectingPayerUpi = false;
      if (section === 'recipient' || section === 'payer') {
        // Keep section as 'meta' on hard transaction boundaries like "UPI Ref No:" or "Powered by"
        if (/^(?:upi\s*(?:ref|transaction|txn|rrn)|utr|rrn|ref(?:erence)?|google\s+transaction|transaction\s*(?:id|details?|date|status)|txn\s*(?:id|no)|order\s*(?:id|no)|powered\s+by|pay\s+again|send\s+again|view\s+split|split\s+expense|share\s+receipt|download|help|support|व्यवहार|संदर्भ|यूटीआर|पुन्हा)/i.test(line)) {
          section = 'meta';
        }
      }
      continue;
    }

    // 7. Handle lines inside current section
    if (section === 'note') {
      noteParts.push(line);
      continue;
    }

    if (section === 'hero') {
      // Hero payment notes (e.g. Paytm "= Donation ...") are strictly excluded from recipient matching
      if (noteParts.length < 4 && (/\bdonation\b|\bnote\b|\bmessage\b/i.test(line) || /^[=•·"'“]/.test(line))) {
        noteParts.push(line);
      }
      continue;
    }

    if (section === 'payer') {
      if (expectingPayerUpi || line.includes('@')) {
        const res = readUpiIdFromLines(lines, i, line, expectingPayerUpi);
        if (res.value) payerUpiSet.add(res.value);
        i += res.consumedLines;
        expectingPayerUpi = false;
      }
      continue;
    }

    if (section === 'recipient') {
      // Explicit slot right after "UPI ID:" / "VPA:"
      if (expectingRecipientUpi) {
        const res = readUpiIdFromLines(lines, i, line, true);
        if (res.value) {
          recipientUpiSet.add(res.value);
        } else if (res.partial) {
          hasPartialRecipientUpi = true;
        }
        i += res.consumedLines;
        expectingRecipientUpi = false;
        continue;
      }

      // Direct UPI ID line immediately beneath recipient name (e.g. Google Pay / PhonePe)
      if (line.includes('@') && !MASKED_UPI_ID_RE.test(line)) {
        capturingName = false;
        const res = readUpiIdFromLines(lines, i, line, false);
        if (res.value) {
          recipientUpiSet.add(res.value);
        } else if (res.partial) {
          hasPartialRecipientUpi = true;
        }
        i += res.consumedLines;
        continue;
      }

      // Multiline recipient name continuation (max 4 lines total)
      if (capturingName && recipientNameParts.length < 4 && isValidNameContinuationLine(line)) {
        recipientNameParts.push(line);
        continue;
      }

      capturingName = false;
    }
  }

  const recipientUpiIds = [...recipientUpiSet];
  const payerUpiIds = [...payerUpiSet];
  const conflictingRecipientUpiIds = recipientUpiIds.length > 1;
  const beneficiaryName =
    recipientNameParts.length > 0
      ? sanitizeUntrustedText(recipientNameParts.join(' '), 140) || null
      : null;

  return {
    beneficiaryName,
    beneficiaryUpiId: conflictingRecipientUpiIds ? null : (recipientUpiIds[0] ?? null),
    evidence: {
      recipientUpiIds,
      payerUpiIds,
      hasRecipientSection,
      ...(hasPartialRecipientUpi ? { hasPartialRecipientUpi: true } : {}),
      ...(conflictingRecipientUpiIds ? { conflictingRecipientUpiIds: true } : {}),
      ...(noteParts.length > 0 ? { noteText: sanitizeUntrustedText(noteParts.join(' '), 200) } : {}),
    },
  };
}

export function parseDonationOcrText(rawText: string): DonationOcrParseResult {
  const safeText = normalizeDigits(
    String(rawText || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
  );
  const lines = safeText
    .split(/\r?\n/)
    .map(l => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  // 1. Reject visibly failed, pending, cancelled, or refunded transactions first
  //    (ignoring conditional help-footer sentences like "If transaction failed, refund takes 2-5 days")
  const detectedFailure = detectTransactionFailureStatus(lines);
  if (detectedFailure) {
    return { status: 'failed_or_pending', detectedStatus: detectedFailure };
  }

  // 2. Extract amount candidates (excluding balances, rewards, cashback, limits, fees)
  const amountCandidates = extractAmountCandidates(lines);
  const upiRef = extractUpiReference(lines);
  const { paymentDate, paymentTime, paymentDateTime } = extractPaymentDateAndTime(lines);
  const { beneficiaryName, beneficiaryUpiId, evidence: beneficiaryEvidence } = extractBeneficiaryDetails(lines);

  let selectedCandidate: AmountCandidate | null = null;
  if (amountCandidates.length === 1) {
    selectedCandidate = amountCandidates[0];
  } else if (amountCandidates.length > 1) {
    const top = amountCandidates[0];
    const second = amountCandidates[1];
    // Accept only if top candidate has a clear dominant context score margin >= 3
    if (top.score - second.score >= 3) {
      selectedCandidate = top;
    } else {
      return {
        status: 'ambiguous_amount',
        candidates: amountCandidates.slice(0, 4).map(c => c.value),
      };
    }
  }

  const amountMeta: DonationOcrAmountMeta | null = selectedCandidate
    ? {
        value: selectedCandidate.value,
        explicitCurrency: selectedCandidate.explicitCurrency,
        needsGlyphVerification: selectedCandidate.needsGlyphVerification,
        ...(selectedCandidate.requiresPixelProof ? { requiresPixelProof: true } : {}),
        rawLine: selectedCandidate.rawLine,
      }
    : null;

  const missingFields: EssentialOcrField[] = [];
  if (selectedCandidate === null) missingFields.push('amount');
  if (!upiRef) missingFields.push('upiRef');
  if (!paymentDate) missingFields.push('paymentDate');
  if (!paymentTime) missingFields.push('paymentTime');

  if (missingFields.length > 0) {
    return {
      status: 'unreadable_essential',
      missingFields,
      partial: {
        amount: selectedCandidate ? selectedCandidate.value : null,
        upiRef,
        paymentDate,
        paymentTime,
        paymentDateTime,
        beneficiaryName,
        beneficiaryUpiId,
        beneficiaryEvidence,
      },
      amountMeta,
    };
  }

  return {
    status: 'ready',
    data: {
      amount: selectedCandidate!.value,
      upiRef: upiRef!,
      paymentDate: paymentDate!,
      paymentTime: paymentTime!,
      paymentDateTime: `${paymentDate!}, ${paymentTime!}`,
      beneficiaryName,
      beneficiaryUpiId,
      beneficiaryEvidence,
    },
    amountMeta: amountMeta ?? undefined,
  };
}

/**
 * Reconciles multiple OCR passes (e.g. light vs dark polarity, eng vs eng+mar, cropped amount line)
 * WITHOUT ever guessing:
 * - Any failed/pending rejection immediately wins.
 * - Conflicting amounts across passes trigger `amount_conflict` UNLESS an isolated cropped
 *   currency-verified pass explicitly resolved a fused ₹ glyph.
 * - All 4 essential fields (amount, UTR, payment date, payment time) are mandatory for `ready`.
 */
export function reconcileDonationOcrPasses(
  passes: DonationOcrParseResult[],
  cropVerifiedAmount?: { value: number; replacedRawValue?: number } | null
): DonationOcrParseResult {
  if (passes.length === 0) {
    return {
      status: 'unreadable_essential',
      missingFields: ['amount', 'upiRef', 'paymentDate', 'paymentTime'],
      partial: {
        amount: null,
        upiRef: null,
        paymentDate: null,
        paymentTime: null,
        paymentDateTime: null,
        beneficiaryName: null,
      },
    };
  }

  // 1. Safety first: if ANY pass detected failed/pending/cancelled/refunded, reject immediately
  for (const pass of passes) {
    if (pass.status === 'failed_or_pending') return pass;
  }

  // 2. Gather amounts and verify cross-pass consensus
  const observedAmounts = new Map<number, { explicitCount: number; totalCount: number; unverifiedRowOnly: boolean }>();
  let sawAmbiguous = false;
  const ambiguousSet = new Set<number>();

  for (const pass of passes) {
    if (pass.status === 'ready') {
      const prev = observedAmounts.get(pass.data.amount) ?? {
        explicitCount: 0,
        totalCount: 0,
        unverifiedRowOnly: Boolean(pass.amountMeta?.requiresPixelProof),
      };
      prev.totalCount += 1;
      if (pass.amountMeta?.explicitCurrency) prev.explicitCount += 1;
      if (!pass.amountMeta?.requiresPixelProof) prev.unverifiedRowOnly = false;
      observedAmounts.set(pass.data.amount, prev);
    } else if (pass.status === 'unreadable_essential' && pass.partial.amount !== null) {
      const prev = observedAmounts.get(pass.partial.amount) ?? {
        explicitCount: 0,
        totalCount: 0,
        unverifiedRowOnly: Boolean(pass.amountMeta?.requiresPixelProof),
      };
      prev.totalCount += 1;
      if (pass.amountMeta?.explicitCurrency) prev.explicitCount += 1;
      if (!pass.amountMeta?.requiresPixelProof) prev.unverifiedRowOnly = false;
      observedAmounts.set(pass.partial.amount, prev);
    } else if (pass.status === 'ambiguous_amount' || pass.status === 'amount_conflict') {
      sawAmbiguous = true;
      for (const c of pass.candidates) ambiguousSet.add(c);
    }
  }

  let finalAmount: number | null = null;
  let finalAmountMeta: DonationOcrAmountMeta | undefined;

  if (cropVerifiedAmount && Number.isFinite(cropVerifiedAmount.value) && cropVerifiedAmount.value > 0) {
    // NEVER silently override a conflicting explicit-currency amount OR an unrelated unverified amount.
    // Crop verification may only replace the exact `replacedRawValue` fused-₹ candidate it verified.
    const conflictingValues = [...observedAmounts.entries()].filter(([val, info]) => {
      if (val === cropVerifiedAmount.value) return false;
      if (info.explicitCount > 0) return true;
      if (
        typeof cropVerifiedAmount.replacedRawValue === 'number' &&
        val === cropVerifiedAmount.replacedRawValue
      ) {
        return false;
      }
      return true;
    });
    if (conflictingValues.length > 0) {
      return {
        status: 'amount_conflict',
        candidates: [cropVerifiedAmount.value, ...conflictingValues.map(([v]) => v)].slice(0, 4),
      };
    }
    finalAmount = cropVerifiedAmount.value;
    finalAmountMeta = {
      value: cropVerifiedAmount.value,
      explicitCurrency: true,
      cropVerifiedCurrency: true,
      needsGlyphVerification: false,
    };
  } else if (observedAmounts.size > 1) {
    // Multiple distinct amounts seen across passes -> NEVER guess!
    const allDistinct = [...observedAmounts.keys()].sort((a, b) => a - b);
    return {
      status: 'amount_conflict',
      candidates: allDistinct.slice(0, 4),
    };
  } else if (observedAmounts.size === 1) {
    finalAmount = [...observedAmounts.keys()][0];
    const info = observedAmounts.get(finalAmount)!;
    // Strict safety lock: row-leading candidates with trailing UI text MUST be pixel-verified as ₹
    if (info.unverifiedRowOnly && info.explicitCount === 0) {
      finalAmount = null;
    } else {
      finalAmountMeta = {
        value: finalAmount,
        explicitCurrency: info.explicitCount > 0,
        needsGlyphVerification: false,
      };
    }
  } else if (sawAmbiguous) {
    return {
      status: 'ambiguous_amount',
      candidates: [...ambiguousSet].slice(0, 4),
    };
  }

  // 3. Merge non-conflicting verified fields across passes (never inventing missing values)
  let upiRef: string | null = null;
  let paymentDate: string | null = null;
  let paymentTime: string | null = null;
  let beneficiaryName: string | null = null;
  const recipientUpiSet = new Set<string>();
  const payerUpiSet = new Set<string>();
  let hasRecipientSection = false;
  let hasPartialRecipientUpi = false;
  let conflictingRecipientUpiIds = false;
  let noteText: string | null = null;

  const considerBeneficiaryName = (cand: string | null | undefined) => {
    if (!cand) return;
    if (!beneficiaryName) {
      beneficiaryName = cand;
      return;
    }
    // Prefer the longest clean non-VPA multiline recipient name across passes
    if (!cand.includes('@') && cand.length > beneficiaryName.length) {
      beneficiaryName = cand;
    }
  };

  const mergeEvidence = (upiId?: string | null, ev?: BeneficiaryEvidence) => {
    if (upiId) recipientUpiSet.add(normalizeUpiId(upiId));
    if (!ev) return;
    if (ev.hasRecipientSection) hasRecipientSection = true;
    if (ev.hasPartialRecipientUpi) hasPartialRecipientUpi = true;
    if (ev.conflictingRecipientUpiIds) conflictingRecipientUpiIds = true;
    for (const r of ev.recipientUpiIds) recipientUpiSet.add(normalizeUpiId(r));
    for (const p of ev.payerUpiIds) payerUpiSet.add(normalizeUpiId(p));
    if (!noteText && ev.noteText) noteText = ev.noteText;
  };

  for (const pass of passes) {
    if (pass.status === 'ready') {
      if (!upiRef) upiRef = pass.data.upiRef;
      if (!paymentDate) paymentDate = pass.data.paymentDate;
      if (!paymentTime) paymentTime = pass.data.paymentTime;
      considerBeneficiaryName(pass.data.beneficiaryName);
      mergeEvidence(pass.data.beneficiaryUpiId, pass.data.beneficiaryEvidence);
    } else if (pass.status === 'unreadable_essential') {
      if (!upiRef && pass.partial.upiRef) upiRef = pass.partial.upiRef;
      if (!paymentDate && pass.partial.paymentDate) paymentDate = pass.partial.paymentDate;
      if (!paymentTime && pass.partial.paymentTime) paymentTime = pass.partial.paymentTime;
      considerBeneficiaryName(pass.partial.beneficiaryName);
      mergeEvidence(pass.partial.beneficiaryUpiId, pass.partial.beneficiaryEvidence);
    }
  }

  const recipientUpiIds = [...recipientUpiSet];
  const payerUpiIds = [...payerUpiSet];
  if (recipientUpiIds.length > 1) {
    conflictingRecipientUpiIds = true;
  }
  const beneficiaryUpiId = conflictingRecipientUpiIds ? null : (recipientUpiIds[0] ?? null);
  const beneficiaryEvidence: BeneficiaryEvidence = {
    recipientUpiIds,
    payerUpiIds,
    hasRecipientSection,
    ...(hasPartialRecipientUpi ? { hasPartialRecipientUpi: true } : {}),
    ...(conflictingRecipientUpiIds ? { conflictingRecipientUpiIds: true } : {}),
    ...(noteText ? { noteText } : {}),
  };

  const missingFields: EssentialOcrField[] = [];
  if (finalAmount === null) missingFields.push('amount');
  if (!upiRef) missingFields.push('upiRef');
  if (!paymentDate) missingFields.push('paymentDate');
  if (!paymentTime) missingFields.push('paymentTime');

  if (missingFields.length > 0) {
    return {
      status: 'unreadable_essential',
      missingFields,
      partial: {
        amount: finalAmount,
        upiRef,
        paymentDate,
        paymentTime,
        paymentDateTime: paymentDate && paymentTime ? `${paymentDate}, ${paymentTime}` : paymentDate ?? paymentTime,
        beneficiaryName,
        beneficiaryUpiId,
        beneficiaryEvidence,
      },
      amountMeta: finalAmountMeta ?? null,
    };
  }

  return {
    status: 'ready',
    data: {
      amount: finalAmount!,
      upiRef: upiRef!,
      paymentDate: paymentDate!,
      paymentTime: paymentTime!,
      paymentDateTime: `${paymentDate!}, ${paymentTime!}`,
      beneficiaryName,
      beneficiaryUpiId,
      beneficiaryEvidence,
    },
    amountMeta: finalAmountMeta,
  };
}

export interface DonorFormValidationInput {
  donorName: string;
  city: string;
  ocrResult: DonationOcrParseResult | null;
  isDevBuild: boolean;
  testQrSessionActive: boolean;
  officialConfig?: Readonly<OfficialDonationConfig>;
}

export type DonorValidationErrorCode =
  | 'workflow_blocked_production'
  | 'workflow_blocked_no_test_qr'
  | 'ocr_not_ready'
  | 'wrong_beneficiary'
  | 'beneficiary_conflict'
  | 'donor_name_required'
  | 'donor_name_matches_beneficiary_warning'
  | 'city_required';

export type DonationBeneficiaryStatus =
  | 'official_match'
  | 'unverified_missing'
  | 'conflict'
  | 'wrong_beneficiary';

export type DonationBeneficiaryMatchSource =
  | 'exact_upi_id'
  | 'exact_upi_payee_name'
  | 'owner_provided_alias'
  | 'darbar_identity'
  | 'merchant_code_pair'
  | 'none';

export interface DonationBeneficiaryEvaluation {
  status: DonationBeneficiaryStatus;
  matchSource: DonationBeneficiaryMatchSource;
  /** True whenever match relies on name/alias or missing data (exactUpiPayeeName unverified). */
  provisionalOnly: boolean;
  /** Short machine-readable reason for UI messaging & diagnostics (no PII). */
  reason:
    | 'exact_recipient_upi_match'
    | 'exact_payee_name_match'
    | 'owner_alias_match'
    | 'darbar_identity_match'
    | 'merchant_code_match'
    | 'missing_or_generic'
    | 'incomplete_recipient_name'
    | 'partial_recipient_upi'
    | 'multiple_recipient_upis'
    | 'upi_name_conflict'
    | 'upi_id_mismatch'
    | 'commercial_disqualifier'
    | 'unrecognized_payee';
}

export type DonorFormValidationResult =
  | {
      valid: true;
      donorName: string;
      city: string;
      mode: 'official' | 'dev_test';
      beneficiaryStatus: DonationBeneficiaryStatus;
      beneficiaryUnverified: boolean;
      beneficiaryEvaluation?: DonationBeneficiaryEvaluation;
    }
  | {
      valid: false;
      errors: DonorValidationErrorCode[];
      beneficiaryEvaluation?: DonationBeneficiaryEvaluation;
    };

const COMMERCIAL_DISQUALIFIER_LATIN = new Set([
  'store',
  'stores',
  'medical',
  'medicals',
  'pharmacy',
  'chemist',
  'chemists',
  'hotel',
  'hotels',
  'restaurant',
  'restaurants',
  'cafe',
  'bakery',
  'sweet',
  'sweets',
  'dairy',
  'kirana',
  'mart',
  'supermarket',
  'shop',
  'shops',
  'emporium',
  'trader',
  'traders',
  'trading',
  'enterprise',
  'enterprises',
  'agency',
  'agencies',
  'hospital',
  'hospitals',
  'clinic',
  'clinics',
  'lab',
  'labs',
  'diagnostic',
  'diagnostics',
  'electronics',
  'mobile',
  'mobiles',
  'motor',
  'motors',
  'auto',
  'automobiles',
  'garage',
  'jeweller',
  'jewellers',
  'jewellery',
  'salon',
  'parlour',
  'parlor',
  'hardware',
  'garment',
  'garments',
  'textile',
  'textiles',
  'saree',
  'sarees',
  'fashion',
  'footwear',
  'furniture',
  'studio',
  'travel',
  'travels',
  'tour',
  'tours',
  'transport',
  'logistics',
  'finance',
  'finserv',
  'capital',
  'services',
  'solutions',
  'technologies',
  'infotech',
  'pvt',
  'ltd',
  'llp',
  'inc',
  'corp',
  'company',
  'royal',
  'palace',
  'dhaba',
  'bar',
  'liquor',
  'wine',
  'petrol',
  'fuel',
  'gas',
  'courier',
  'classes',
  'academy',
  'coaching',
  'gym',
  'fitness',
  'realestate',
  'builder',
  'builders',
  'developer',
  'developers',
  'property',
  'properties',
  'optical',
  'opticals',
  'dental',
  'general',
  'provision',
  'provisions',
  'bazaar',
  'bazar',
  'stall',
  'center',
  'centre',
  'caterer',
  'caterers',
  'catering',
  'event',
  'events',
  'decoration',
  'printing',
  'xerox',
  'collection',
  'collections',
  'beauty',
  'spa',
  'laundry',
  'plumbing',
  'electric',
  'electrical',
  'electricals',
  'paint',
  'paints',
  'tyre',
  'tyres',
  'agro',
  'fertilizer',
  'fertilizers',
  'seed',
  'seeds',
  'nursery',
  'poultry',
  'meat',
  'chicken',
  'mutton',
  'fish',
  'fruit',
  'fruits',
  'vegetable',
  'vegetables',
  'juice',
  'tea',
  'coffee',
  'pizza',
  'burger',
  'fastfood',
  'snack',
  'snacks',
  'icecream',
  'paan',
  'pan',
  'communications',
  'telecom',
  'stationery',
  'bookshop',
  'bookstore',
  'footwears',
  'plastics',
  'steel',
  'cement',
  'marble',
  'granite',
  'tiles',
  'plywood',
  'glass',
  'motorsport',
  'club',
  'resort',
  'lodge',
  'inn',
  'mess',
  'canteen',
  'bhojanalay',
  'bhojanalaya',
  'bakery',
  'milk',
  'flour',
  'oil',
  'spices',
  'grocery',
  'groceries',
  'superstore',
  'retail',
  'wholesale',
  'distributors',
  'distributor',
  'suppliers',
  'supplier',
  'associates',
  'consultancy',
  'consulting',
  'ventures',
  'industries',
  'engineering',
  'works',
  'workshop',
  'fabricators',
  'fabrication',
  'packaging',
  'chemicals',
  'pharma',
  'healthcare',
  'medicos',
  'diagnostics',
  'computers',
  'systems',
  'software',
  'digital',
  'media',
  'marketing',
  'advertising',
  'graphics',
  'photo',
  'photography',
]);

const COMMERCIAL_DISQUALIFIER_DEVANAGARI = [
  'स्टोअर',
  'स्टोअर्स',
  'मेडिकल',
  'फार्मसी',
  'हॉटेल',
  'रेस्टॉरंट',
  'कॅफे',
  'बेकरी',
  'स्वीट्स',
  'डेअरी',
  'किराणा',
  'मार्ट',
  'शॉप',
  'ट्रेडर्स',
  'एंटरप्रायझेस',
  'एजन्सी',
  'हॉस्पिटल',
  'क्लिनिक',
  'इलेक्ट्रॉनिक्स',
  'मोटर्स',
  'ज्वेलर्स',
  'हार्डवेअर',
  'गारमेंट्स',
  'टेक्सटाईल',
  'साडी',
  'ट्रॅव्हल्स',
  'जनरल',
  'प्रोव्हिजन',
  'फूड',
  'स्नॅक्स',
  'चहा',
  'ब्युटी',
  'सलून',
  'लिमिटेड',
  'कंपनी',
  'भोजनालय',
  'लाँड्री',
  'ऑप्टिकल',
  'फर्निचर',
  'मोबाईल',
  'कलेक्शन',
  'बिल्डर्स',
  'फायनान्स',
  'सर्व्हिसेस',
  'प्रिंटिंग',
  'झेरॉक्स',
  'पॅलेस',
  'ढाबा',
  'लॉज',
  'रिसॉर्ट',
  'मिल्क',
  'सुपरमार्केट',
  'ड्रायफ्रुट्स',
  'ऑटो',
  'गॅरेज',
  'स्टुडिओ',
  'डिजिटल',
  'ॲग्रो',
  'अॅग्रो',
  'नर्सरी',
];

function normalizeForPayeeMatch(value: string): string {
  return sanitizeUntrustedText(value, 140)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizePayee(value: string): string[] {
  return value
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .map(t => t.trim())
    .filter(t => t.length > 0);
}

function analyzePayeeName(
  detectedName: string | null | undefined,
  config?: Readonly<OfficialDonationConfig>
): {
  kind:
    | 'missing'
    | 'exact_vpa_match'
    | 'exact_vpa_mismatch'
    | 'exact_payee_name'
    | 'owner_alias'
    | 'merchant_code_pair'
    | 'darbar_identity'
    | 'incomplete_swami_samarth'
    | 'commercial_disqualifier'
    | 'unrelated';
} {
  if (!detectedName) return { kind: 'missing' };
  const cleaned = normalizeForPayeeMatch(detectedName);
  if (cleaned.length < 3) return { kind: 'missing' };

  if (
    /^(?:upi|bank|verified|paid|sent|completed|successful|n\/a|na|unknown|merchant|payee|beneficiary|receiver|प्राप्तकर्ता|यशस्वी|पूर्ण)$/.test(
      cleaned
    )
  ) {
    return { kind: 'missing' };
  }
  if (!/[a-z\u0900-\u097f]/i.test(cleaned)) {
    return { kind: 'missing' };
  }

  const officialUpiNorm = config?.officialUpiDisplay
    ? normalizeUpiId(config.officialUpiDisplay)
    : 'getepay.gvi.sb0354302@vvsbbank';

  // If the passed string itself contains a UPI ID ('@'), enforce EXACT normalized match only!
  // Never accept 1-char-diff / wrong-merchant VPAs containing "getepay" or "vvsbbank".
  if (cleaned.includes('@')) {
    const compactVpa = normalizeUpiId(cleaned);
    if (compactVpa === officialUpiNorm) {
      return { kind: 'exact_vpa_match' };
    }
    return { kind: 'exact_vpa_mismatch' };
  }

  const compactCleaned = cleaned.replace(/[^a-z0-9\u0900-\u097f]+/g, '');
  const tokens = tokenizePayee(cleaned);
  const tokenSet = new Set(tokens);

  // 1. Exact configured official UPI payee name (when independently supplied by owner)
  if (config?.exactUpiPayeeName) {
    const exactNorm = normalizeForPayeeMatch(config.exactUpiPayeeName);
    const exactCompact = exactNorm.replace(/[^a-z0-9\u0900-\u097f]+/g, '');
    if (exactNorm.length >= 4 && (cleaned === exactNorm || compactCleaned === exactCompact)) {
      return { kind: 'exact_payee_name' };
    }
  }

  // 2. Owner-provided beneficiary aliases (provisional matching only — NOT bank-verified!)
  if (config?.ownerProvidedBeneficiaryAliases?.length) {
    for (const alias of config.ownerProvidedBeneficiaryAliases) {
      const aliasNorm = normalizeForPayeeMatch(alias);
      const aliasCompact = aliasNorm.replace(/[^a-z0-9\u0900-\u097f]+/g, '');
      if (aliasNorm.length >= 6 && (cleaned === aliasNorm || compactCleaned === aliasCompact)) {
        return { kind: 'owner_alias' };
      }
    }
  }

  // 3. Reject commercial / business payees even when they include Swami / Seva / Darbar
  for (const t of tokens) {
    if (COMMERCIAL_DISQUALIFIER_LATIN.has(t)) {
      return { kind: 'commercial_disqualifier' };
    }
  }
  if (COMMERCIAL_DISQUALIFIER_DEVANAGARI.some(word => cleaned.includes(word))) {
    return { kind: 'commercial_disqualifier' };
  }

  // 4. Legacy non-VPA merchant code pair ("GETEPAY SB0354302" — BOTH tokens required, never alone!)
  if (tokenSet.has('getepay') && tokenSet.has('sb0354302')) {
    return { kind: 'merchant_code_pair' };
  }

  // 5. Multi-token legitimate Darbar / Trust identity match
  const hasSwami = tokenSet.has('swami') || tokenSet.has('swamiji') || cleaned.includes('स्वामी');
  const hasSamarth = tokenSet.has('samarth') || tokenSet.has('samartha') || cleaned.includes('समर्थ');
  const hasDarbar = tokenSet.has('darbar') || cleaned.includes('दरबार');
  const hasSeva = tokenSet.has('seva') || tokenSet.has('sewa') || cleaned.includes('सेवा');
  const hasJaysingpur =
    tokenSet.has('jaysingpur') || tokenSet.has('jaysinghpur') || cleaned.includes('जयसिंगपूर');
  const hasKendra = tokenSet.has('kendra') || cleaned.includes('केंद्र');
  const hasAnna = tokenSet.has('anna') || cleaned.includes('अन्न');
  const hasChhatra = tokenSet.has('chhatra') || tokenSet.has('chatra') || cleaned.includes('छत्र');
  const hasBhaktaseva =
    tokenSet.has('bhaktaseva') ||
    (tokenSet.has('bhakta') && hasSeva) ||
    cleaned.includes('भक्तसेवा');
  const hasTrust = tokenSet.has('trust') || cleaned.includes('ट्रस्ट');

  if (
    (hasSwami && hasSamarth && (hasDarbar || hasSeva || hasJaysingpur || hasKendra)) ||
    (hasSwami && hasDarbar) ||
    (hasSamarth && hasDarbar) ||
    (hasSeva && hasDarbar) ||
    (hasDarbar && hasJaysingpur)
  ) {
    return { kind: 'darbar_identity' };
  }

  // Owner-provided Trust structure (provisional alias match, no commercial disqualifiers)
  if (
    (hasSwami && hasSamarth && hasAnna && hasChhatra) ||
    (hasAnna && hasChhatra && hasBhaktaseva && hasTrust)
  ) {
    return { kind: 'owner_alias' };
  }

  // Truncated / incomplete multi-token "Swami Samarth" name (e.g. OCR captured line 1 only).
  // Must stay unverified/incomplete (manual review) — NOT a confirmed wrong-beneficiary mismatch!
  if (hasSwami && hasSamarth) {
    return { kind: 'incomplete_swami_samarth' };
  }

  return { kind: 'unrelated' };
}

/**
 * Evaluates OCR-extracted recipient name + recipient-section-scoped UPI ID evidence against the
 * authoritative official Darbar configuration.
 * - Exact normalized recipient UPI ID match takes precedence over abbreviated/truncated names.
 * - Never accepts payer UPI IDs, payment notes, different recipient VPAs, or conflicting evidence.
 * - Distinguishes confirmed mismatch, conflict, incomplete extraction, and match.
 */
export function evaluateDonationBeneficiary(
  input: {
    beneficiaryName?: string | null;
    beneficiaryUpiId?: string | null;
    beneficiaryEvidence?: BeneficiaryEvidence | null;
  },
  config?: Readonly<OfficialDonationConfig>
): DonationBeneficiaryEvaluation {
  const officialUpiNorm = config?.officialUpiDisplay
    ? normalizeUpiId(config.officialUpiDisplay)
    : 'getepay.gvi.sb0354302@vvsbbank';

  const recipientUpiSet = new Set<string>();
  if (input.beneficiaryUpiId) {
    const norm = normalizeUpiId(input.beneficiaryUpiId);
    if (isStrictValidUpiId(norm)) recipientUpiSet.add(norm);
  }
  for (const r of input.beneficiaryEvidence?.recipientUpiIds ?? []) {
    const norm = normalizeUpiId(r);
    if (isStrictValidUpiId(norm)) recipientUpiSet.add(norm);
  }

  const nameAnalysis = analyzePayeeName(input.beneficiaryName, config);

  // 1. Multiple distinct recipient UPI IDs observed -> ALWAYS conflict (never guess silently)
  if (input.beneficiaryEvidence?.conflictingRecipientUpiIds || recipientUpiSet.size > 1) {
    return {
      status: 'conflict',
      matchSource: 'none',
      provisionalOnly: true,
      reason: 'multiple_recipient_upis',
    };
  }

  // 2. Authoritative recipient-section UPI ID check
  if (recipientUpiSet.size === 1) {
    const recUpi = [...recipientUpiSet][0];
    if (recUpi === officialUpiNorm) {
      // Exact official recipient UPI ID takes precedence over abbreviated/missing names,
      // EXCEPT when paired with an unmistakably commercial or unrelated recipient name (conflict!).
      if (
        nameAnalysis.kind === 'commercial_disqualifier' ||
        nameAnalysis.kind === 'unrelated' ||
        nameAnalysis.kind === 'exact_vpa_mismatch'
      ) {
        return {
          status: 'conflict',
          matchSource: 'none',
          provisionalOnly: true,
          reason: 'upi_name_conflict',
        };
      }
      return {
        status: 'official_match',
        matchSource: 'exact_upi_id',
        provisionalOnly: true,
        reason: 'exact_recipient_upi_match',
      };
    }

    // Recipient UPI ID does NOT match official account!
    // If recipient name claims to be Darbar / Trust, report conflict; otherwise confirmed mismatch.
    if (
      nameAnalysis.kind === 'exact_payee_name' ||
      nameAnalysis.kind === 'owner_alias' ||
      nameAnalysis.kind === 'darbar_identity' ||
      nameAnalysis.kind === 'merchant_code_pair' ||
      nameAnalysis.kind === 'incomplete_swami_samarth'
    ) {
      return {
        status: 'conflict',
        matchSource: 'none',
        provisionalOnly: true,
        reason: 'upi_name_conflict',
      };
    }
    return {
      status: 'wrong_beneficiary',
      matchSource: 'none',
      provisionalOnly: true,
      reason: 'upi_id_mismatch',
    };
  }

  // 3. No complete recipient UPI ID extracted — evaluate name & partial-UPI evidence carefully
  switch (nameAnalysis.kind) {
    case 'exact_vpa_match':
      return {
        status: 'official_match',
        matchSource: 'exact_upi_id',
        provisionalOnly: true,
        reason: 'exact_recipient_upi_match',
      };
    case 'exact_vpa_mismatch':
      return {
        status: 'wrong_beneficiary',
        matchSource: 'none',
        provisionalOnly: true,
        reason: 'upi_id_mismatch',
      };
    case 'exact_payee_name':
      return {
        status: 'official_match',
        matchSource: 'exact_upi_payee_name',
        provisionalOnly: false,
        reason: 'exact_payee_name_match',
      };
    case 'owner_alias':
      return {
        status: 'official_match',
        matchSource: 'owner_provided_alias',
        provisionalOnly: true,
        reason: 'owner_alias_match',
      };
    case 'merchant_code_pair':
      return {
        status: 'official_match',
        matchSource: 'merchant_code_pair',
        provisionalOnly: true,
        reason: 'merchant_code_match',
      };
    case 'darbar_identity':
      return {
        status: 'official_match',
        matchSource: 'darbar_identity',
        provisionalOnly: true,
        reason: 'darbar_identity_match',
      };
    case 'incomplete_swami_samarth':
      return {
        status: 'unverified_missing',
        matchSource: 'none',
        provisionalOnly: true,
        reason: 'incomplete_recipient_name',
      };
    case 'missing':
      return {
        status: 'unverified_missing',
        matchSource: 'none',
        provisionalOnly: true,
        reason: input.beneficiaryEvidence?.hasPartialRecipientUpi
          ? 'partial_recipient_upi'
          : 'missing_or_generic',
      };
    case 'commercial_disqualifier':
      return {
        status: 'wrong_beneficiary',
        matchSource: 'none',
        provisionalOnly: true,
        reason: 'commercial_disqualifier',
      };
    case 'unrelated':
    default:
      return {
        status: 'wrong_beneficiary',
        matchSource: 'none',
        provisionalOnly: true,
        reason: 'unrecognized_payee',
      };
  }
}

/**
 * Classifies an OCR-detected beneficiary/payee string (and optional structured recipient-UPI
 * evidence) into `'official_match'`, `'unverified_missing'`, `'conflict'`, or `'wrong_beneficiary'`.
 */
export function classifyDonationBeneficiary(
  detectedName: string | null | undefined,
  config?: Readonly<OfficialDonationConfig>,
  recipientEvidence?: {
    beneficiaryUpiId?: string | null;
    beneficiaryEvidence?: BeneficiaryEvidence | null;
  }
): DonationBeneficiaryStatus {
  return evaluateDonationBeneficiary(
    {
      beneficiaryName: detectedName,
      beneficiaryUpiId: recipientEvidence?.beneficiaryUpiId,
      beneficiaryEvidence: recipientEvidence?.beneficiaryEvidence,
    },
    config
  ).status;
}

/**
 * Returns true when OCR detected an identifiable beneficiary string (or conflicting evidence)
 * that does NOT match the official Darbar/Getepay identity.
 * Missing / incomplete beneficiaries return false here (and are classified as
 * `'unverified_missing'` for safe manual review & provisional warning handling).
 */
export function isWrongBeneficiaryDetected(
  detectedName: string | null | undefined,
  config?: Readonly<OfficialDonationConfig>,
  recipientEvidence?: {
    beneficiaryUpiId?: string | null;
    beneficiaryEvidence?: BeneficiaryEvidence | null;
  }
): boolean {
  const status = classifyDonationBeneficiary(detectedName, config, recipientEvidence);
  return status === 'wrong_beneficiary' || status === 'conflict';
}

export function validateDonorSubmission(input: DonorFormValidationInput): DonorFormValidationResult {
  const errors: DonorValidationErrorCode[] = [];

  const gate = canRunDonationWorkflow({
    isDevBuild: input.isDevBuild,
    testQrSessionActive: input.testQrSessionActive,
    config: input.officialConfig,
  });

  if (!gate.allowed) {
    errors.push(gate.mode === 'blocked_production' ? 'workflow_blocked_production' : 'workflow_blocked_no_test_qr');
  }

  const hasAllFourEssentials =
    input.ocrResult !== null &&
    input.ocrResult.status === 'ready' &&
    Number.isFinite(input.ocrResult.data.amount) &&
    input.ocrResult.data.amount > 0 &&
    input.ocrResult.data.upiRef.trim().length >= 8 &&
    input.ocrResult.data.paymentDate.trim().length > 0 &&
    input.ocrResult.data.paymentTime.trim().length > 0;

  let beneficiaryEvaluation: DonationBeneficiaryEvaluation | undefined;
  let beneficiaryStatus: DonationBeneficiaryStatus = 'unverified_missing';
  if (!hasAllFourEssentials) {
    errors.push('ocr_not_ready');
  } else if (input.ocrResult?.status === 'ready') {
    beneficiaryEvaluation = evaluateDonationBeneficiary(
      {
        beneficiaryName: input.ocrResult.data.beneficiaryName,
        beneficiaryUpiId: input.ocrResult.data.beneficiaryUpiId,
        beneficiaryEvidence: input.ocrResult.data.beneficiaryEvidence,
      },
      input.officialConfig
    );
    beneficiaryStatus = beneficiaryEvaluation.status;
    if (gate.mode === 'official') {
      if (beneficiaryStatus === 'conflict') {
        errors.push('beneficiary_conflict');
      } else if (beneficiaryStatus === 'wrong_beneficiary') {
        errors.push('wrong_beneficiary');
      }
    }
  }

  const donorName = sanitizeUntrustedText(input.donorName, 80);
  const city = sanitizeUntrustedText(input.city, 60);

  if (donorName.length < 2) {
    errors.push('donor_name_required');
  }
  if (city.length < 2) {
    errors.push('city_required');
  }

  if (errors.length > 0 || gate.mode === 'blocked_production' || gate.mode === 'blocked_dev_no_qr') {
    return { valid: false, errors, ...(beneficiaryEvaluation ? { beneficiaryEvaluation } : {}) };
  }

  return {
    valid: true,
    donorName,
    city,
    mode: gate.mode,
    beneficiaryStatus,
    beneficiaryUnverified: beneficiaryStatus !== 'official_match',
    ...(beneficiaryEvaluation ? { beneficiaryEvaluation } : {}),
  };
}
