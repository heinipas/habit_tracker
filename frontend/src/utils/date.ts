/**
 * Pure local-date helpers.
 *
 * Date keys use the same `YYYY-MM-DD` format as habit logs. They are always
 * interpreted in local time, matching the existing DatePicker noon-anchor
 * approach, so date arithmetic never shifts across time zones or DST changes.
 */

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Monday-first weekday initials used by the compact tracker strip. */
export const WEEKDAY_INITIALS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

/** Month names used by the Analytics calendar grids. */
export const MONTH_NAMES = [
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
  'December'
] as const;

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Build a local `YYYY-MM-DD` key from calendar parts. */
export function makeDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Number of days in a calendar month (`month` is 1-12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0, 12, 0, 0, 0).getDate();
}

/** Format a Date using its local calendar parts as `YYYY-MM-DD`. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Today's local date key. */
export function todayDateKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function isValidDateKey(dateKey: string): boolean {
  if (!DATE_KEY_PATTERN.test(dateKey)) return false;
  try {
    return toDateKey(parseDateKey(dateKey)) === dateKey;
  } catch {
    return false;
  }
}

/**
 * Parse a date key into a local Date anchored at noon.
 *
 * The noon anchor keeps date arithmetic stable through DST transitions.
 * Invalid keys (including impossible dates such as `2026-02-30`) throw.
 */
export function parseDateKey(dateKey: string): Date {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }

  return date;
}

/** Shift a date key by a number of calendar days (local time). */
export function addDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Monday-first weekday index: Monday = 0 … Sunday = 6. */
export function weekdayIndex(dateKey: string): number {
  return (parseDateKey(dateKey).getDay() + 6) % 7;
}

/** The Monday starting the calendar week that contains `dateKey`. */
export function startOfWeek(dateKey: string): string {
  return addDays(dateKey, -weekdayIndex(dateKey));
}

/** The first day of the month containing `dateKey`. */
export function startOfMonth(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return makeDateKey(date.getFullYear(), date.getMonth() + 1, 1);
}

/** The last day of the month containing `dateKey`. */
export function endOfMonth(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  return makeDateKey(year, month, daysInMonth(year, month));
}

/** The first day of the year containing `dateKey`. */
export function startOfYear(dateKey: string): string {
  return makeDateKey(parseDateKey(dateKey).getFullYear(), 1, 1);
}

/** The last day of the year containing `dateKey`. */
export function endOfYear(dateKey: string): string {
  return makeDateKey(parseDateKey(dateKey).getFullYear(), 12, 31);
}

/** Saturday or Sunday in local time. */
export function isWeekend(dateKey: string): boolean {
  return weekdayIndex(dateKey) >= 5;
}

/** Short weekday initial, Monday-first. */
export function weekdayInitial(dateKey: string): string {
  return WEEKDAY_INITIALS[weekdayIndex(dateKey)];
}

/** Human-readable local date label, e.g. `Sun, 6 Dec 2026`. */
export function formatDateLabel(dateKey: string, locale?: string): string {
  return parseDateKey(dateKey).toLocaleDateString(locale, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/** Compact local date label, e.g. `6 Dec 2026`. */
export function formatShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return `${date.getDate()} ${MONTH_SHORT_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * The `count` calendar date keys ending on (and including) `endDate`.
 * Returned oldest-first.
 */
export function getTrailingDateKeys(endDate: string, count: number): string[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`Invalid date count: ${count}`);
  }

  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    keys.push(addDays(endDate, -offset));
  }
  return keys;
}
