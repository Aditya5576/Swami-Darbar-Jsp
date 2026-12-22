import { getIndiaCivilDateParts } from './calendarLogic';

/**
 * Formats a numeric INR value using Indian digit grouping (e.g., 1,23,456 or 1,23,456.50).
 */
export function formatIndianCurrency(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return '₹0';
  const hasPaise = Math.round(amount * 100) % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `₹${formatted}`;
}

const EN_ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const EN_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function enBelowHundred(n: number): string {
  if (n < 20) return EN_ONES[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return ones === 0 ? EN_TENS[tens] : `${EN_TENS[tens]} ${EN_ONES[ones]}`;
}

function enBelowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds === 0) return enBelowHundred(rest);
  if (rest === 0) return `${EN_ONES[hundreds]} Hundred`;
  return `${EN_ONES[hundreds]} Hundred ${enBelowHundred(rest)}`;
}

export function integerToEnglishIndianWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return 'Zero';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const remainder = n % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${integerToEnglishIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${enBelowHundred(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${enBelowHundred(thousand)} Thousand`);
  if (remainder > 0) parts.push(enBelowThousand(remainder));
  return parts.join(' ').trim();
}

export function amountToEnglishWords(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  const totalPaise = Math.round(amount * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  const parts: string[] = [];
  if (rupees > 0) {
    parts.push(`${integerToEnglishIndianWords(rupees)} ${rupees === 1 ? 'Rupee' : 'Rupees'}`);
  }
  if (paise > 0) {
    parts.push(`${enBelowHundred(paise)} ${paise === 1 ? 'Paisa' : 'Paise'}`);
  }
  return `${parts.join(' and ')} Only`;
}

// Complete standard Marathi 0..99 words table for accurate Devanagari currency phrasing.
const MR_0_99: readonly string[] = [
  'शून्य', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ',
  'दहा', 'अकरा', 'बारा', 'तेरा', 'चौदा', 'पंधरा', 'सोळा', 'सतरा', 'अठरा', 'एकोणीस',
  'वीस', 'एकवीस', 'बावीस', 'तेवीस', 'चोवीस', 'पंचवीस', 'सव्वीस', 'सत्तावीस', 'अठ्ठावीस', 'एकोणतीस',
  'तीस', 'एकतीस', 'बत्तीस', 'तेहतीस', 'चौतीस', 'पस्तीस', 'छत्तीस', 'सदतीस', 'अडतीस', 'एकोणचाळीस',
  'चाळीस', 'एकेचाळीस', 'बेचाळीस', 'त्रेचाळीस', 'चव्वेचाळीस', 'पंचेचाळीस', 'शेहेचाळीस', 'सत्तेचाळीस', 'अठ्ठेचाळीस', 'एकोणपन्नास',
  'पन्नास', 'एकावन्न', 'बावन्न', 'त्रेपन्न', 'चोपन्न', 'पंचावन्न', 'छप्पन्न', 'सत्तावन्न', 'अठ्ठावन्न', 'एकोणसाठ',
  'साठ', 'एकसष्ठ', 'बासष्ठ', 'त्रेसष्ठ', 'चौसष्ठ', 'पासष्ठ', 'सहासष्ठ', 'सदुसष्ठ', 'अडुसष्ठ', 'एकोणसत्तर',
  'सत्तर', 'एकाहत्तर', 'बाहत्तर', 'त्र्याहत्तर', 'चौर्‍याहत्तर', 'पंच्याहत्तर', 'शहात्तर', 'सत्याहत्तर', 'अठ्ठ्याहत्तर', 'एकोणऐंशी',
  'ऐंशी', 'एक्याऐंशी', 'ब्याऐंशी', 'त्र्याऐंशी', 'चौर्‍याऐंशी', 'पंच्याऐंशी', 'शहाऐंशी', 'सत्याऐंशी', 'अठ्ठ्याऐंशी', 'एकोणनव्वद',
  'नव्वद', 'एक्याण्णव', 'ब्याण्णव', 'त्र्याण्णव', 'चौर्‍याण्णव', 'पंच्याण्णव', 'शहाण्णव', 'सत्याण्णव', 'अठ्ठ्याण्णव', 'नव्व्याण्णव',
];

const MR_HUNDREDS: readonly string[] = [
  '',
  'एकशे',
  'दोनशे',
  'तीनशे',
  'चारशे',
  'पाचशे',
  'सहाशे',
  'सातशे',
  'आठशे',
  'नऊशे',
];

function mrBelowThousand(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h === 0) return MR_0_99[rest];
  if (rest === 0) return h === 1 ? 'शंभर' : MR_HUNDREDS[h];
  return `${MR_HUNDREDS[h]} ${MR_0_99[rest]}`;
}

export function integerToMarathiWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return MR_0_99[0];

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const remainder = n % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${integerToMarathiWords(crore)} कोटी`);
  if (lakh > 0) parts.push(`${MR_0_99[lakh]} लाख`);
  if (thousand > 0) parts.push(`${MR_0_99[thousand]} हजार`);
  if (remainder > 0) parts.push(mrBelowThousand(remainder));
  return parts.join(' ').trim();
}

export function amountToMarathiWords(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  const totalPaise = Math.round(amount * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  const parts: string[] = [];
  if (rupees > 0) parts.push(`${integerToMarathiWords(rupees)} रुपये`);
  if (paise > 0) parts.push(`${MR_0_99[paise]} पैसे`);
  return `${parts.join(' आणि ')} फक्त`;
}

/**
 * Formats an exact IST timestamp for independent acknowledgement generation tracking.
 */
export function formatIstTimestamp(date: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
    return `${formatted} IST`;
  } catch {
    const parts = getIndiaCivilDateParts(date);
    const utcMs = date.getTime() + 330 * 60 * 1000;
    const istDate = new Date(utcMs);
    const hh = String(istDate.getUTCHours()).padStart(2, '0');
    const mm = String(istDate.getUTCMinutes()).padStart(2, '0');
    const ss = String(istDate.getUTCSeconds()).padStart(2, '0');
    return `${parts.day}-${parts.month}-${parts.year} ${hh}:${mm}:${ss} IST`;
  }
}

/**
 * Generates a locally derived, non-sequential acknowledgement identifier (never an official receipt number).
 */
export function generateLocalAcknowledgementId(date: Date = new Date(), isTestSample = false): string {
  const parts = getIndiaCivilDateParts(date);
  const ymd = `${parts.year}${String(parts.month).padStart(2, '0')}${String(parts.day).padStart(2, '0')}`;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return isTestSample ? `TEST-ACK-${ymd}-${suffix}` : `ACK-${ymd}-${suffix}`;
}
