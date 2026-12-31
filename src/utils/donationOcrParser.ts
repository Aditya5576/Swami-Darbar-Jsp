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

export interface ParsedDonationOcrData {
  amount: number;
  upiRef: string;
  paymentDate: string;
  paymentTime: string;
  paymentDateTime: string;
  beneficiaryName: string | null;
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

/**
 * Extracts beneficiary / counterparty display name ONLY for user confirmation.
 * NEVER treat this as donor name!
 */
function extractBeneficiaryName(lines: string[]): string | null {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /^(?:paid\s+to|sent\s+to|transfer(?:red)?\s+to|received\s+from|credited\s+by|payee|beneficiary|to|प्राप्तकर्ता)(?:[:\-]\s*|\s+)(.+)$/i
    );
    if (m && m[1]) {
      const cleaned = sanitizeUntrustedText(m[1], 80);
      if (cleaned.length >= 2 && !/^[\d\s₹.,:/\-]+$/.test(cleaned)) {
        return cleaned;
      }
    }
    if (/^(?:paid\s+to|sent\s+to|received\s+from|to|प्राप्तकर्ता)\s*[:\-]?$/i.test(line) && i + 1 < lines.length) {
      const next = sanitizeUntrustedText(lines[i + 1], 80);
      if (next.length >= 2 && !/^[\d\s₹.,:/\-]+$/.test(next) && !/upi|utr|rrn|ref|₹|rs\./i.test(next)) {
        return next;
      }
    }
  }
  return null;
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
  const beneficiaryName = extractBeneficiaryName(lines);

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

  for (const pass of passes) {
    if (pass.status === 'ready') {
      if (!upiRef) upiRef = pass.data.upiRef;
      if (!paymentDate) paymentDate = pass.data.paymentDate;
      if (!paymentTime) paymentTime = pass.data.paymentTime;
      if (!beneficiaryName && pass.data.beneficiaryName) beneficiaryName = pass.data.beneficiaryName;
    } else if (pass.status === 'unreadable_essential') {
      if (!upiRef && pass.partial.upiRef) upiRef = pass.partial.upiRef;
      if (!paymentDate && pass.partial.paymentDate) paymentDate = pass.partial.paymentDate;
      if (!paymentTime && pass.partial.paymentTime) paymentTime = pass.partial.paymentTime;
      if (!beneficiaryName && pass.partial.beneficiaryName) {
        beneficiaryName = pass.partial.beneficiaryName;
      }
    }
  }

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
  | 'donor_name_required'
  | 'donor_name_matches_beneficiary_warning'
  | 'city_required';

export type DonationBeneficiaryStatus =
  | 'official_match'
  | 'unverified_missing'
  | 'wrong_beneficiary';

export type DonorFormValidationResult =
  | {
      valid: true;
      donorName: string;
      city: string;
      mode: 'official' | 'dev_test';
      beneficiaryStatus: DonationBeneficiaryStatus;
      beneficiaryUnverified: boolean;
    }
  | {
      valid: false;
      errors: DonorValidationErrorCode[];
    };

const STRONG_OFFICIAL_BENEFICIARY_IDS = [
  'getepay',
  'sb0354302',
  'vvsbbank',
  'getepay.gvi.sb0354302@vvsbbank',
];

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

/**
 * Classifies an OCR-detected beneficiary/payee string into:
 * - `'official_match'`: matches exact configured official VPA / merchant ID / `exactUpiPayeeName`,
 *   or a specific multi-token Darbar identity with no disqualifying commercial indicators.
 * - `'unverified_missing'`: null, unreadable, too short, or generic UPI UI fragment (must show
 *   explicit provisional beneficiary-unverified warning in UI & generated PDF).
 * - `'wrong_beneficiary'`: identifiable unrelated payee, including commercial names containing
 *   generic words such as "Swami", "Seva", or "Darbar".
 */
export function classifyDonationBeneficiary(
  detectedName: string | null | undefined,
  config?: Readonly<OfficialDonationConfig>
): DonationBeneficiaryStatus {
  if (!detectedName) return 'unverified_missing';
  const cleaned = normalizeForPayeeMatch(detectedName);
  if (cleaned.length < 3) return 'unverified_missing';

  // Ignore generic UI fragments or punctuation-only strings that are not actual payee names
  if (
    /^(?:upi|bank|verified|paid|sent|completed|successful|n\/a|na|unknown|merchant|payee|beneficiary|receiver|प्राप्तकर्ता|यशस्वी|पूर्ण)$/.test(
      cleaned
    )
  ) {
    return 'unverified_missing';
  }
  if (!/[a-z\u0900-\u097f]/i.test(cleaned)) {
    return 'unverified_missing';
  }

  const compactCleaned = cleaned.replace(/[^a-z0-9\u0900-\u097f]+/g, '');
  const tokens = tokenizePayee(cleaned);
  const tokenSet = new Set(tokens);

  // 1. Exact configured official UPI payee name (when owner supplies it)
  if (config?.exactUpiPayeeName) {
    const exactNorm = normalizeForPayeeMatch(config.exactUpiPayeeName);
    const exactCompact = exactNorm.replace(/[^a-z0-9\u0900-\u097f]+/g, '');
    if (
      exactNorm.length >= 4 &&
      (cleaned === exactNorm || compactCleaned === exactCompact || cleaned.includes(exactNorm))
    ) {
      return 'official_match';
    }
  }

  // 2. Strong official merchant / VPA identifiers (never generic words)
  if (config?.officialUpiDisplay) {
    const upiNorm = normalizeForPayeeMatch(config.officialUpiDisplay);
    const upiCompact = upiNorm.replace(/[^a-z0-9\u0900-\u097f]+/g, '');
    if (upiNorm.length >= 8 && (cleaned.includes(upiNorm) || compactCleaned.includes(upiCompact))) {
      return 'official_match';
    }
  }
  for (const strongId of STRONG_OFFICIAL_BENEFICIARY_IDS) {
    const idCompact = strongId.replace(/[^a-z0-9]+/g, '');
    if (cleaned.includes(strongId) || compactCleaned.includes(idCompact)) {
      return 'official_match';
    }
  }

  // 3. Reject commercial / business payees even when they include Swami / Seva / Darbar
  for (const t of tokens) {
    if (COMMERCIAL_DISQUALIFIER_LATIN.has(t)) {
      return 'wrong_beneficiary';
    }
  }
  if (COMMERCIAL_DISQUALIFIER_DEVANAGARI.some(word => cleaned.includes(word))) {
    return 'wrong_beneficiary';
  }

  // 4. Multi-token legitimate Darbar identity match (never accepts single generic word alone)
  const hasSwami = tokenSet.has('swami') || tokenSet.has('swamiji') || cleaned.includes('स्वामी');
  const hasSamarth = tokenSet.has('samarth') || tokenSet.has('samartha') || cleaned.includes('समर्थ');
  const hasDarbar = tokenSet.has('darbar') || cleaned.includes('दरबार');
  const hasSeva = tokenSet.has('seva') || tokenSet.has('sewa') || cleaned.includes('सेवा');
  const hasJaysingpur =
    tokenSet.has('jaysingpur') || tokenSet.has('jaysinghpur') || cleaned.includes('जयसिंगपूर');
  const hasKendra = tokenSet.has('kendra') || cleaned.includes('केंद्र');

  const isMultiTokenDarbarMatch =
    (hasSwami && hasSamarth && (hasDarbar || hasSeva || hasJaysingpur || hasKendra)) ||
    (hasSwami && hasDarbar) ||
    (hasSamarth && hasDarbar) ||
    (hasSeva && hasDarbar) ||
    (hasDarbar && hasJaysingpur);

  if (isMultiTokenDarbarMatch) {
    return 'official_match';
  }

  return 'wrong_beneficiary';
}

/**
 * Returns true when OCR detected an identifiable beneficiary string that does NOT match
 * the official Darbar/Getepay identity (including commercial payees using generic words
 * such as "Swami", "Seva", or "Darbar").
 * Missing / unreadable beneficiaries return false here (and are classified as
 * `'unverified_missing'` by `classifyDonationBeneficiary` for provisional warning handling).
 */
export function isWrongBeneficiaryDetected(
  detectedName: string | null | undefined,
  config?: Readonly<OfficialDonationConfig>
): boolean {
  return classifyDonationBeneficiary(detectedName, config) === 'wrong_beneficiary';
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

  let beneficiaryStatus: DonationBeneficiaryStatus = 'unverified_missing';
  if (!hasAllFourEssentials) {
    errors.push('ocr_not_ready');
  } else if (input.ocrResult?.status === 'ready') {
    beneficiaryStatus = classifyDonationBeneficiary(
      input.ocrResult.data.beneficiaryName,
      input.officialConfig
    );
    if (gate.mode === 'official' && beneficiaryStatus === 'wrong_beneficiary') {
      errors.push('wrong_beneficiary');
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
    return { valid: false, errors };
  }

  return {
    valid: true,
    donorName,
    city,
    mode: gate.mode,
    beneficiaryStatus,
    beneficiaryUnverified: beneficiaryStatus !== 'official_match',
  };
}
