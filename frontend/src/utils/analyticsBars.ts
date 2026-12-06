import {
  addDays,
  daysInMonth,
  endOfMonth,
  endOfYear,
  isWeekend,
  makeDateKey,
  parseDateKey,
  startOfMonth,
  startOfWeek,
  startOfYear,
  toDateKey
} from './date';
import type { AnalyticsPeriod } from './calendar';

export type AnalyticsBarResolution = 'day' | 'week' | 'month';
export type AnalyticsBarMode = 'fixed' | 'rolling';
export type AnalyticsBarAggregation = 'sum' | 'average';

export interface AnalyticsBarWindow {
  startDate: string;
  endDate: string;
}

export interface AnalyticsBarBucket {
  startDate: string;
  endDate: string;
  label: string;
  value: number | null;
  isSelected: boolean;
  isWeekend: boolean;
  aggregation: AnalyticsBarAggregation | null;
}

export interface AnalyticsBarBucketOptions {
  period: AnalyticsPeriod;
  resolution: AnalyticsBarResolution;
  mode: AnalyticsBarMode;
  aggregation: AnalyticsBarAggregation;
  anchorDate: string;
  selectedDate: string;
  getValue: (date: string) => number | null;
  accentColor?: string | null;
}

function parseHexColor(color: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return null;
  const hex =
    match[1].length === 3
      ? match[1].split('').map((character) => `${character}${character}`).join('')
      : match[1];
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16)
  ];
}

/** Darken a configured hex color for weekend bar fills. */
export function darkenAnalyticsBarColor(color: string, factor = 0.32): string {
  const rgb = parseHexColor(color);
  if (!rgb) return color;
  const channels = rgb.map((channel) => Math.max(0, Math.round(channel * (1 - factor))));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function getAnalyticsBarWindow(
  period: AnalyticsPeriod,
  mode: AnalyticsBarMode,
  anchorDate: string,
  resolution: AnalyticsBarResolution = 'day'
): AnalyticsBarWindow {
  if (resolution !== 'day') {
    mode = 'fixed';
  }

  if (mode === 'fixed') {
    if (period === 'week') {
      const startDate = startOfWeek(anchorDate);
      return { startDate, endDate: addDays(startDate, 6) };
    }
    if (period === 'month') {
      return { startDate: startOfMonth(anchorDate), endDate: endOfMonth(anchorDate) };
    }
    return { startDate: startOfYear(anchorDate), endDate: endOfYear(anchorDate) };
  }

  const anchor = parseDateKey(anchorDate);
  let length: number;
  if (period === 'week') {
    length = 7;
  } else if (period === 'month') {
    length = daysInMonth(anchor.getFullYear(), anchor.getMonth() + 1);
  } else {
    length = daysInMonth(anchor.getFullYear(), 2) === 29 ? 366 : 365;
  }

  return {
    startDate: addDays(anchorDate, -(length - 1)),
    endDate: anchorDate
  };
}

export function getAnalyticsQueryWindow(
  period: AnalyticsPeriod,
  view: 'grid' | 'bars',
  mode: AnalyticsBarMode,
  anchorDate: string,
  resolution: AnalyticsBarResolution
): AnalyticsBarWindow {
  return getAnalyticsBarWindow(
    period,
    view === 'bars' ? mode : 'fixed',
    anchorDate,
    resolution
  );
}

function monthStart(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return makeDateKey(date.getFullYear(), date.getMonth() + 1, 1);
}

function monthEnd(dateKey: string): string {
  return endOfMonth(dateKey);
}

function rangeLabel(startDate: string, endDate: string): string {
  if (startDate === endDate) {
    const date = parseDateKey(startDate);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  const start = parseDateKey(startDate);
  const end = parseDateKey(endDate);
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}\u2013${end.getDate()}`;
  }
  return `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} \u2013 ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function monthKeys(window: AnalyticsBarWindow): string[] {
  const keys: string[] = [];
  let cursor = monthStart(window.startDate);
  const last = monthStart(window.endDate);
  while (cursor <= last) {
    keys.push(cursor);
    const date = parseDateKey(cursor);
    date.setMonth(date.getMonth() + 1);
    cursor = toDateKey(date);
  }
  return keys;
}

function weekKeys(window: AnalyticsBarWindow): string[] {
  const keys: string[] = [];
  let cursor = startOfWeek(window.startDate);
  while (cursor <= window.endDate) {
    keys.push(cursor);
    cursor = addDays(cursor, 7);
  }
  return keys;
}

function aggregateRange(
  startDate: string,
  endDate: string,
  aggregation: AnalyticsBarAggregation,
  getValue: (date: string) => number | null
): number | null {
  let sum = 0;
  let denominator = 0;
  let cursor = startDate;
  let sawValue = false;

  while (cursor <= endDate) {
    const value = getValue(cursor);
    if (value !== null) {
      sawValue = true;
      sum += value;
      denominator += 1;
    }
    cursor = addDays(cursor, 1);
  }

  if (!sawValue) return null;
  return aggregation === 'sum' ? sum : sum / denominator;
}

export function buildAnalyticsBarBuckets(options: AnalyticsBarBucketOptions): AnalyticsBarBucket[] {
  const effectiveMode: AnalyticsBarMode =
    options.resolution === 'day' ? options.mode : 'fixed';
  const window = getAnalyticsBarWindow(
    options.period,
    effectiveMode,
    options.anchorDate,
    options.resolution
  );
  const starts: string[] = [];
  const ends: string[] = [];

  if (options.resolution === 'day') {
    let cursor = window.startDate;
    while (cursor <= window.endDate) {
      starts.push(cursor);
      ends.push(cursor);
      cursor = addDays(cursor, 1);
    }
  } else if (options.resolution === 'week') {
    for (const weekStart of weekKeys(window)) {
      starts.push(weekStart < window.startDate ? window.startDate : weekStart);
      const naturalEnd = addDays(weekStart, 6);
      ends.push(naturalEnd > window.endDate ? window.endDate : naturalEnd);
    }
  } else {
    for (const monthStartKey of monthKeys(window)) {
      const naturalStart = monthStart(monthStartKey);
      const naturalEnd = monthEnd(monthStartKey);
      starts.push(naturalStart < window.startDate ? window.startDate : naturalStart);
      ends.push(naturalEnd > window.endDate ? window.endDate : naturalEnd);
    }
  }

  return starts.map((startDate, index) => {
    const endDate = ends[index];
    let value: number | null;
    if (options.resolution === 'day') {
      value = options.getValue(startDate);
    } else {
      value = aggregateRange(startDate, endDate, options.aggregation, options.getValue);
    }

    const label =
      options.resolution === 'day'
        ? rangeLabel(startDate, endDate)
        : options.resolution === 'week'
          ? `Week of ${parseDateKey(startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
          : parseDateKey(startDate).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    return {
      startDate,
      endDate,
      label,
      value,
      isSelected: options.selectedDate >= startDate && options.selectedDate <= endDate,
      isWeekend: options.resolution === 'day' && isWeekend(startDate),
      aggregation: options.resolution === 'day' ? null : options.aggregation
    };
  });
}
