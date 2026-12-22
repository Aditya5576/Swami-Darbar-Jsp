import { getIndiaCivilDateParts } from './calendarLogic';

export const SEVA_CONTRIBUTION_AMOUNT_INR = 90;

export type MonthlySevaReminderKind = 'advance' | 'due' | 'final';

export interface MonthlySevaReminderInfo {
  kind: MonthlySevaReminderKind;
  amountInr: number;
  /** Contribution month (1-12): upcoming month on advance day, current month on 1st & 2nd. */
  targetMonth: number;
  /** Contribution year (handles Dec -> Jan year rollover cleanly). */
  targetYear: number;
  /** IST civil date that triggered the reminder. */
  currentYear: number;
  currentMonth: number;
  currentDay: number;
  targetMonthNameMr: string;
  targetMonthNameEn: string;
  /** Human-readable month and year labels for UI copy. */
  targetMonthYearMr: string;
  targetMonthYearEn: string;
}

const MONTH_NAMES_MR = [
  'जानेवारी',
  'फेब्रुवारी',
  'मार्च',
  'एप्रिल',
  'मे',
  'जून',
  'जुलै',
  'ऑगस्ट',
  'सप्टेंबर',
  'ऑक्टोबर',
  'नोव्हेंबर',
  'डिसेंबर',
] as const;

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Advance reminder falls on the 29th of every month, or the 28th of February in non-leap years.
 */
export function getAdvanceReminderDay(year: number, monthOneBased: number): number {
  if (monthOneBased === 2 && !isLeapYear(year)) {
    return 28;
  }
  return 29;
}

export function getMonthNameMr(monthOneBased: number): string {
  return MONTH_NAMES_MR[Math.max(0, Math.min(11, monthOneBased - 1))];
}

export function getMonthNameEn(monthOneBased: number): string {
  return MONTH_NAMES_EN[Math.max(0, Math.min(11, monthOneBased - 1))];
}

function buildReminderInfo(
  kind: MonthlySevaReminderKind,
  currentYear: number,
  currentMonth: number,
  currentDay: number,
  targetYear: number,
  targetMonth: number
): MonthlySevaReminderInfo {
  const targetMonthNameMr = getMonthNameMr(targetMonth);
  const targetMonthNameEn = getMonthNameEn(targetMonth);
  return {
    kind,
    amountInr: SEVA_CONTRIBUTION_AMOUNT_INR,
    targetMonth,
    targetYear,
    currentYear,
    currentMonth,
    currentDay,
    targetMonthNameMr,
    targetMonthNameEn,
    targetMonthYearMr: `${targetMonthNameMr} ${targetYear}`,
    targetMonthYearEn: `${targetMonthNameEn} ${targetYear}`,
  };
}

/**
 * Evaluates whether the monthly ₹90 Seva contribution reminder should appear for the given moment
 * using India Standard Time (Asia/Kolkata), independent of the user's device timezone.
 *
 * Schedule:
 * - 29th of every month (or 28th of February in non-leap years): Advance reminder for next month
 * - 1st of every month: Contribution due reminder for current month
 * - 2nd of every month: Final reminder for current month
 * - All other dates: null
 */
export function getMonthlySevaReminder(now: Date = new Date()): MonthlySevaReminderInfo | null {
  const { year, month, day } = getIndiaCivilDateParts(now);

  if (day === 1) {
    return buildReminderInfo('due', year, month, day, year, month);
  }

  if (day === 2) {
    return buildReminderInfo('final', year, month, day, year, month);
  }

  const advanceDay = getAdvanceReminderDay(year, month);
  if (day === advanceDay) {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    return buildReminderInfo('advance', year, month, day, nextYear, nextMonth);
  }

  return null;
}
