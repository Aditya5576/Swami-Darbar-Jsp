import type { DayData, MonthMeta } from '../types/calendar';
import {
  getMultiYearMonthDays,
  getMultiYearMonthMeta,
  SUPPORTED_YEARS,
  MIN_SUPPORTED_YEAR,
  MAX_SUPPORTED_YEAR,
  isSupportedYear,
  clampSupportedYear,
  type SupportedYear,
} from './calendarMultiYear';

export { SUPPORTED_YEARS, MIN_SUPPORTED_YEAR, MAX_SUPPORTED_YEAR, isSupportedYear, type SupportedYear };
import { prepareSearchQuery, scoreSearchMatch } from './bilingualSearch';

const MARATHI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
const MARATHI_MONTH_NAMES = [
  'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
];

export function toMarathiDigits(num: number | string): string {
  return String(num).replace(/[0-9]/g, digit => MARATHI_DIGITS[parseInt(digit, 10)]);
}

export function formatMarathiDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  const mName = MARATHI_MONTH_NAMES[month - 1] || '';
  return `${toMarathiDigits(day)} ${mName} ${toMarathiDigits(year)}`;
}

export function getMonthDays(monthNumber: number, year: number = 2026): DayData[] {
  if (monthNumber < 1 || monthNumber > 12) {
    throw new Error(`Invalid month number: ${monthNumber}. Must be between 1 and 12.`);
  }
  return getMultiYearMonthDays(year, monthNumber);
}

export function getMonthMeta(monthNumber: number, year: number = 2026): MonthMeta {
  return getMultiYearMonthMeta(year, monthNumber);
}

const INDIA_TZ = 'Asia/Kolkata';

/**
 * Extracts Gregorian year, 1-based month, and 1-based day in India Standard Time (Asia/Kolkata),
 * independent of the user's device or container timezone.
 */
export function getIndiaCivilDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: INDIA_TZ,
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const year = Number(parts.find(p => p.type === 'year')?.value);
    const month = Number(parts.find(p => p.type === 'month')?.value);
    const day = Number(parts.find(p => p.type === 'day')?.value);
    if (
      Number.isInteger(year) &&
      Number.isInteger(month) &&
      month >= 1 &&
      month <= 12 &&
      Number.isInteger(day) &&
      day >= 1 &&
      day <= 31
    ) {
      return { year, month, day };
    }
  } catch {
    // Fall back to fixed UTC+05:30 offset if Intl timezone data is unavailable
  }

  const istShifted = new Date(date.getTime() + 330 * 60_000);
  return {
    year: istShifted.getUTCFullYear(),
    month: istShifted.getUTCMonth() + 1,
    day: istShifted.getUTCDate(),
  };
}

/**
 * Automatically calculates today's date info in Asia/Kolkata (Indian temple civil date).
 * If the IST year is between 2026 and 2028, it opens that exact year, month, and day.
 * Otherwise, it safely maps to the nearest supported year.
 */
export function getTodayDateInfo(overrideDate?: Date): {
  dateStr: string;
  year: number;
  monthNumber: number;
  dayOfMonth: number;
  dayData: DayData;
  isSupported: boolean;
  civilDateStr: string;
  civilYear: number;
  civilMonthNumber: number;
  civilDayOfMonth: number;
} {
  const now = overrideDate || new Date();
  const ist = getIndiaCivilDateParts(now);
  const isSupported = isSupportedYear(ist.year);
  const civilDateStr = `${ist.year}-${String(ist.month).padStart(2, '0')}-${String(ist.day).padStart(2, '0')}`;
  const year = clampSupportedYear(ist.year);
  const monthNumber = Math.min(Math.max(ist.month, 1), 12);
  const meta = getMonthMeta(monthNumber, year);
  const dayOfMonth = Math.min(Math.max(ist.day, 1), meta.totalDays);
  const dateStr = `${year}-${String(monthNumber).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;

  const dayData = getDayByDate(dateStr) || getMonthDays(monthNumber, year)[0];
  return {
    dateStr,
    year,
    monthNumber,
    dayOfMonth,
    dayData,
    isSupported,
    civilDateStr,
    civilYear: ist.year,
    civilMonthNumber: ist.month,
    civilDayOfMonth: ist.day,
  };
}

/**
 * Builds the Today banner highlight text with accurate Swami Special priority
 * (so co-occurring observances like 2027-10-26 Shreepad Shreevallabh Punyatithi are never hidden)
 * and non-universal Smarta vs Bhagwat (Vaishnava) Ekadashi wording.
 */
export function buildTodayOccasionText(d: DayData, language: 'mr' | 'en'): string {
  const est = d.isEstimated ? (language === 'mr' ? ' (अंदाजित)' : ' (Est.)') : '';
  const isBhagwat = d.isEkadashi && d.festivals.some(f => f.title.includes('भागवत एकादशी'));
  const swamiFest = d.festivals.find(f => f.category === 'swami');

  if (d.isSankashti) {
    return language === 'mr'
      ? `आज संकष्टी चतुर्थी! चंद्रोदय: ${d.moonriseTime || 'रात्री ०८:५०'}${est}`
      : `Today is Sankashti Chaturthi! Moonrise: ${d.moonriseTime || 'Night'}${est}`;
  }
  if (d.isSwamiSpecial) {
    if (language === 'mr') {
      const label = swamiFest?.title || d.festivals[0]?.title || 'स्वामी विशेष महामहोत्सव';
      const bhagwatNote = isBhagwat ? ' · भागवत (वैष्णव) एकादशी' : '';
      return `आज स्वामी विशेष: ${label}${bhagwatNote}${est}`;
    }
    const labelEn = swamiFest?.titleEn || d.festivals[0]?.titleEn || 'Swami Special Occasion';
    const bhagwatNoteEn = isBhagwat ? ' · Bhagwat (Vaishnava) Ekadashi' : '';
    return `Swami Special: ${labelEn}${bhagwatNoteEn}${est}`;
  }
  if (d.isEkadashi) {
    if (isBhagwat) {
      return language === 'mr'
        ? `आज भागवत (वैष्णव) एकादशी${est}`
        : `Today is Bhagwat (Vaishnava) Ekadashi${est}`;
    }
    return language === 'mr'
      ? `आज पवित्र एकादशी उपवास${est}`
      : `Today is Sacred Ekadashi Fasting${est}`;
  }
  if (d.isPournima) {
    return language === 'mr' ? `आज पौर्णिमा (सत्यनारायण पूजा)${est}` : `Today is Pournima (Full Moon)${est}`;
  }
  if (d.isAmavasya) {
    return language === 'mr' ? `आज दर्श अमावास्या${est}` : `Today is Amavasya (New Moon)${est}`;
  }
  if (d.festivals.length > 0) {
    return language === 'mr' ? `आजचा सण: ${d.festivals[0].title}${est}` : `Today: ${d.festivals[0].titleEn}${est}`;
  }
  return language === 'mr' ? `आजची तिथी: ${d.tithi} (${d.paksha} पक्ष)${est}` : `Today's Tithi: ${d.tithi}${est}`;
}

/**
 * Builds the 6x7 or 5x7 calendar grid cells including leading empty slots
 */
export function getMonthGrid(monthNumber: number, year: number = 2026): (DayData | null)[] {
  const days = getMonthDays(monthNumber, year);
  const meta = getMonthMeta(monthNumber, year);

  const grid: (DayData | null)[] = [];

  // Fill leading days of week
  for (let i = 0; i < meta.startDayOfWeek; i++) {
    grid.push(null);
  }

  // Fill days
  for (const day of days) {
    grid.push(day);
  }

  // Pad to multiple of 7
  while (grid.length % 7 !== 0) {
    grid.push(null);
  }

  return grid;
}

/**
 * Returns a specific day by YYYY-MM-DD
 */
export function getDayByDate(dateStr: string): DayData | null {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day) || month < 1 || month > 12) return null;
  if (!isSupportedYear(year)) return null;

  const days = getMonthDays(month, year);
  return days.find(d => d.dayOfMonth === day) || null;
}

/**
 * Finds all events matching a category across the entire year
 */
export function getYearlySpecialDays(
  category: 'ekadashi' | 'sankashti' | 'pournima' | 'amavasya' | 'gurupushya' | 'swami' | 'holiday',
  year: number = 2026
): DayData[] {
  if (!isSupportedYear(year)) return [];
  const results: DayData[] = [];
  for (let m = 1; m <= 12; m++) {
    const days = getMonthDays(m, year);
    for (const day of days) {
      if (category === 'ekadashi' && day.isEkadashi) results.push(day);
      else if (category === 'sankashti' && day.isSankashti) results.push(day);
      else if (category === 'pournima' && day.isPournima) results.push(day);
      else if (category === 'amavasya' && day.isAmavasya) results.push(day);
      else if (category === 'gurupushya' && day.isGuruPushya) results.push(day);
      else if (category === 'swami' && day.isSwamiSpecial) results.push(day);
      else if (category === 'holiday' && day.isHoliday) results.push(day);
    }
  }
  return results;
}

/**
 * Search events and notes across a supported year (2026–2028)
 */
export function searchYear(query: string, year: number = 2026): DayData[] {
  if (!isSupportedYear(year)) return [];
  const prepared = prepareSearchQuery(query);
  if (!prepared) return [];

  const scored: Array<{ day: DayData; score: number }> = [];
  for (let m = 1; m <= 12; m++) {
    const days = getMonthDays(m, year);
    for (const day of days) {
      const primaryFields: (string | number | null | undefined)[] = [
        day.date,
        day.dayOfMonth,
        day.marathiDayName,
        day.tithi,
        day.tithiRaw,
        day.nakshatra,
        ...day.festivals.flatMap(f => [f.title, f.titleEn]),
      ];
      const muhuratSearchLabels = (day.muhuratCategories || []).map(k => {
        if (k === 'vivah') return 'विवाह vivah marriage';
        if (k === 'sakharpuda') return 'साखरपुडा sakharpuda engagement';
        if (k === 'vastushanti') return 'वास्तुशांती vastushanti grihapravesh vastu';
        if (k === 'bhumipujan') return 'भूमिपूजन bhumipujan groundbreaking';
        if (k === 'upanayan') return 'उपनयन upanayan thread munja';
        if (k === 'javal') return 'जावळ javal mundan';
        return k;
      });
      const secondaryFields: (string | number | null | undefined)[] = [
        day.marathiMonth,
        day.paksha,
        ...(day.timingsPrintedMr || []),
        ...muhuratSearchLabels,
        ...day.festivals.map(f => f.description),
        day.isEkadashi ? 'ekadashi एकादशी' : '',
        day.isEkadashi && day.festivals.some(f => f.title.includes('भागवत एकादशी')) ? 'bhagwat vaishnava भागवत वैष्णव' : '',
        day.isEkadashi && day.festivals.some(f => f.title.includes('स्मार्त एकादशी')) ? 'smarta स्मार्त' : '',
        day.isSankashti ? 'sankashti संकष्टी' : '',
        day.isPournima ? 'purnima pournima पौर्णिमा' : '',
        day.isAmavasya ? 'amavasya अमावस्या' : '',
        day.isSwamiSpecial ? 'swami स्वामी' : '',
        day.isGuruPushya ? 'gurupushya गुरुपुष्यामृत' : '',
        day.isEclipse ? 'eclipse grahan ग्रहण सूर्यग्रहण' : '',
      ];
      const score = scoreSearchMatch(prepared, primaryFields, secondaryFields);
      if (score > 0) {
        scored.push({ day, score });
      }
    }
  }
  scored.sort((a, b) => b.score - a.score || a.day.date.localeCompare(b.day.date));
  return scored.map(entry => entry.day);
}

// Backward compatibility helper
export const searchYear2026 = (q: string) => searchYear(q, 2026);

/**
 * Astronomical Calculation of Rahu Kaal (राहुकाळ)
 * In Vedic astrology, the daylight duration (Sunrise to Sunset) is divided into 8 equal octants.
 * Each weekday has a specific octant allocated to Rahu:
 * Sunday: 8th octant (late afternoon before sunset)
 * Monday: 2nd octant (early morning)
 * Tuesday: 7th octant (late afternoon)
 * Wednesday: 5th octant (midday)
 * Thursday: 6th octant (early afternoon)
 * Friday: 4th octant (late morning)
 * Saturday: 3rd octant (mid morning)
 */
export function parseTimeToMinutes(timeStr?: string, isSunset: boolean = false): number {
  if (!timeStr) return isSunset ? 18 * 60 + 25 : 6 * 60 + 28;
  const isNightOrPm = /सायं|रात्री|pm/i.test(timeStr) || isSunset;
  const cleaned = timeStr.replace(/(सकाळी|सायं|दुपारी|रात्री|am|pm|\s)/gi, '').trim();
  const enDigits = cleaned.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d).toString());
  const parts = enDigits.split(':');
  let h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) || 0;
  if (isNaN(h)) h = isSunset ? 18 : 6;
  if (isNightOrPm && h < 12) {
    h += 12;
  }
  return h * 60 + m;
}

export function formatMinutesToTime(min: number, lang: 'mr' | 'en' = 'mr'): string {
  const h24 = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  let period = lang === 'mr' ? 'सकाळी' : 'AM';
  let h12 = h24;
  if (h24 >= 12 && h24 < 16) {
    period = lang === 'mr' ? 'दुपारी' : 'PM';
    if (h24 > 12) h12 = h24 - 12;
  } else if (h24 >= 16 && h24 < 20) {
    period = lang === 'mr' ? 'सायं' : 'PM';
    h12 = h24 - 12;
  } else if (h24 >= 20) {
    period = lang === 'mr' ? 'रात्री' : 'PM';
    h12 = h24 - 12;
  } else if (h24 === 0) {
    h12 = 12;
  } else if (h24 > 12) {
    period = lang === 'mr' ? 'सायं' : 'PM';
    h12 = h24 - 12;
  }

  const mm = String(m).padStart(2, '0');
  const hh = String(h12).padStart(2, '0');

  if (lang === 'mr') {
    const toMr = (s: string) => s.replace(/[0-9]/g, d => '०१२३४५६७८९'[parseInt(d, 10)]);
    return `${period} ${toMr(hh)}:${toMr(mm)}`;
  }
  return `${hh}:${mm} ${period}`;
}

/**
 * Cleanly localizes and formats sunrise/sunset strings for UI display in English or Marathi.
 */
export function formatSunriseSunset(
  timeStr?: string,
  isSunset: boolean = false,
  lang: 'mr' | 'en' = 'mr'
): string {
  if (!timeStr) return '';
  const min = parseTimeToMinutes(timeStr, isSunset);
  return formatMinutesToTime(min, lang);
}

export interface RahuKaalDetail {
  start: string;
  end: string;
  formattedRange: string;
  octantNumber: number;
  periodName: string;
  guidanceMr: string;
  guidanceEn: string;
}

export function calculateRahuKaal(
  dayOfWeek: number,
  sunriseStr?: string,
  sunsetStr?: string,
  lang: 'mr' | 'en' = 'mr'
): RahuKaalDetail {
  const sunriseMin = parseTimeToMinutes(sunriseStr, false);
  const sunsetMin = parseTimeToMinutes(sunsetStr, true);
  const dayDuration = Math.max(sunsetMin - sunriseMin, 11 * 60);
  const octantDuration = dayDuration / 8;

  // Day of week: 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday
  const octantMap: Record<number, { oct: number; nameMr: string; nameEn: string }> = {
    0: { oct: 8, nameMr: '८ वा प्रहर (सायंकाळ)', nameEn: '8th Octant · Evening' },
    1: { oct: 2, nameMr: '२ रा प्रहर (सकाळ)', nameEn: '2nd Octant · Morning' },
    2: { oct: 7, nameMr: '७ वा प्रहर (दुपार/सायंकाळ)', nameEn: '7th Octant · Late Afternoon' },
    3: { oct: 5, nameMr: '५ वा प्रहर (मध्यान्ह)', nameEn: '5th Octant · Midday' },
    4: { oct: 6, nameMr: '६ वा प्रहर (दुपार)', nameEn: '6th Octant · Early Afternoon' },
    5: { oct: 4, nameMr: '४ था प्रहर (सकाळ)', nameEn: '4th Octant · Late Morning' },
    6: { oct: 3, nameMr: '३ रा प्रहर (सकाळ)', nameEn: '3rd Octant · Mid Morning' },
  };

  const info = octantMap[dayOfWeek] || octantMap[0];
  const startMin = sunriseMin + (info.oct - 1) * octantDuration;
  const endMin = sunriseMin + info.oct * octantDuration;

  const startFormatted = formatMinutesToTime(startMin, lang);
  const endFormatted = formatMinutesToTime(endMin, lang);
  const formattedRange = lang === 'mr'
    ? `${startFormatted} ते ${endFormatted}`
    : `${startFormatted} – ${endFormatted}`;

  return {
    start: startFormatted,
    end: endFormatted,
    formattedRange,
    octantNumber: info.oct,
    periodName: lang === 'mr' ? info.nameMr : info.nameEn,
    guidanceMr: 'राहुकाळात नवीन संकल्प, प्रवास, मोठी खरेदी व शुभ कार्ये वर्ज्य मानली जातात. या काळात केवळ श्री स्वामी समर्थ नामस्मरण करावे.',
    guidanceEn: 'Auspicious deeds, travel, and major purchases are avoided during Rahu Kaal. Devotees chant Shree Swami Samarth naam.',
  };
}

