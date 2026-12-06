/**
 * Pure calendar-grid builders for the Analytics page.
 *
 * Every grid is Monday-first and anchored on a selected local date. The year
 * grid is 12 month rows by 31 day columns (impossible dates such as 30
 * February are flagged as invalid); the month grid uses full calendar weeks
 * with leading/trailing days marked as outside the period; the week grid is a
 * single Monday-to-Sunday row.
 */

import {
  MONTH_NAMES,
  MONTH_SHORT_NAMES,
  WEEKDAY_INITIALS,
  addDays,
  daysInMonth,
  endOfMonth,
  endOfYear,
  formatShortDate,
  isWeekend,
  makeDateKey,
  parseDateKey,
  startOfMonth,
  startOfWeek,
  startOfYear,
  weekdayIndex
} from './date';

export type AnalyticsPeriod = 'week' | 'month' | 'year';

export interface CalendarCell {
  /** Date key, or `null` for an impossible date (for example 30 February). */
  date: string | null;
  /** Calendar day number (1-31). */
  dayOfMonth: number;
  /** False for padding days that belong to an adjacent month. */
  inPeriod: boolean;
  /** True for impossible dates such as 30 February in the year grid. */
  isInvalid: boolean;
  isWeekend: boolean;
  isSelected: boolean;
}

export interface CalendarRow {
  key: string;
  label: string;
  cells: CalendarCell[];
}

export interface CalendarGridModel {
  period: AnalyticsPeriod;
  title: string;
  columnHeaders: string[];
  rows: CalendarRow[];
  /** First and last date belonging to the displayed period (inclusive). */
  startDate: string;
  endDate: string;
}

const DAY_COLUMN_HEADERS = Array.from({ length: 31 }, (_, index) => String(index + 1));

const WEEKDAY_TITLES: Record<string, string> = {
  Mo: 'Monday',
  Tu: 'Tuesday',
  We: 'Wednesday',
  Th: 'Thursday',
  Fr: 'Friday',
  Sa: 'Saturday',
  Su: 'Sunday'
};

function makeCell(
  date: string | null,
  dayOfMonth: number,
  inPeriod: boolean,
  isInvalid: boolean,
  anchorDate: string
): CalendarCell {
  return {
    date,
    dayOfMonth,
    inPeriod,
    isInvalid,
    isWeekend: date !== null && isWeekend(date),
    isSelected: date !== null && date === anchorDate
  };
}

function buildYearGrid(anchorDate: string): CalendarGridModel {
  const year = parseDateKey(anchorDate).getFullYear();
  const rows: CalendarRow[] = [];

  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const month = monthIndex + 1;
    const lastDay = daysInMonth(year, month);
    const cells: CalendarCell[] = [];

    for (let day = 1; day <= 31; day++) {
      if (day > lastDay) {
        cells.push(makeCell(null, day, true, true, anchorDate));
        continue;
      }
      cells.push(makeCell(makeDateKey(year, month, day), day, true, false, anchorDate));
    }

    rows.push({
      key: `${year}-${String(month).padStart(2, '0')}`,
      label: MONTH_SHORT_NAMES[monthIndex],
      cells
    });
  }

  return {
    period: 'year',
    title: String(year),
    columnHeaders: DAY_COLUMN_HEADERS,
    rows,
    startDate: startOfYear(anchorDate),
    endDate: endOfYear(anchorDate)
  };
}

function buildMonthGrid(anchorDate: string): CalendarGridModel {
  const anchor = parseDateKey(anchorDate);
  const year = anchor.getFullYear();
  const monthIndex = anchor.getMonth();
  const monthStart = startOfMonth(anchorDate);
  const monthEnd = endOfMonth(anchorDate);
  const gridStart = startOfWeek(monthStart);
  const weekCount = Math.ceil(
    (weekdayIndex(monthStart) + daysInMonth(year, monthIndex + 1)) / 7
  );

  const rows: CalendarRow[] = [];
  for (let week = 0; week < weekCount; week++) {
    const weekStart = addDays(gridStart, week * 7);
    const cells: CalendarCell[] = [];

    for (let weekday = 0; weekday < 7; weekday++) {
      const date = addDays(weekStart, weekday);
      const dayOfMonth = parseDateKey(date).getDate();
      const inPeriod = date >= monthStart && date <= monthEnd;
      cells.push(makeCell(date, dayOfMonth, inPeriod, false, anchorDate));
    }

    rows.push({ key: weekStart, label: formatShortDate(weekStart), cells });
  }

  return {
    period: 'month',
    title: `${MONTH_NAMES[monthIndex]} ${year}`,
    columnHeaders: [...WEEKDAY_INITIALS],
    rows,
    startDate: monthStart,
    endDate: monthEnd
  };
}

function buildWeekGrid(anchorDate: string): CalendarGridModel {
  const weekStart = startOfWeek(anchorDate);
  const cells: CalendarCell[] = [];

  for (let weekday = 0; weekday < 7; weekday++) {
    const date = addDays(weekStart, weekday);
    cells.push(makeCell(date, parseDateKey(date).getDate(), true, false, anchorDate));
  }

  const weekEnd = addDays(weekStart, 6);
  return {
    period: 'week',
    title: `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`,
    columnHeaders: [...WEEKDAY_INITIALS],
    rows: [{ key: weekStart, label: formatShortDate(weekStart), cells }],
    startDate: weekStart,
    endDate: weekEnd
  };
}

/** Build the fixed calendar grid for the period containing `anchorDate`. */
export function buildCalendarGrid(
  period: AnalyticsPeriod,
  anchorDate: string
): CalendarGridModel {
  switch (period) {
    case 'week':
      return buildWeekGrid(anchorDate);
    case 'month':
      return buildMonthGrid(anchorDate);
    case 'year':
      return buildYearGrid(anchorDate);
  }
}

/** Accessible title for a weekday column header. */
export function weekdayTitle(initial: string): string {
  return WEEKDAY_TITLES[initial] ?? initial;
}

/** All in-period date keys in a grid, oldest first. */
export function getGridDates(model: CalendarGridModel): string[] {
  const dates: string[] = [];
  for (const row of model.rows) {
    for (const cell of row.cells) {
      if (cell.date !== null && cell.inPeriod) dates.push(cell.date);
    }
  }
  return dates;
}
