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

function pad2(value: number): string {
  return String(value).padStart(2, '0');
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
