import { describe, it, expect } from 'vitest';
import {
  addDays,
  formatDateLabel,
  getTrailingDateKeys,
  isWeekend,
  isValidDateKey,
  parseDateKey,
  startOfWeek,
  toDateKey,
  todayDateKey,
  weekdayIndex,
  weekdayInitial
} from '../utils/date';

describe('local date utilities', () => {
  it('formats local dates without a UTC timezone shift', () => {
    expect(toDateKey(new Date(2026, 0, 1, 23, 30))).toBe('2026-01-01');
    expect(toDateKey(new Date(2026, 11, 31, 0, 15))).toBe('2026-12-31');
    expect(todayDateKey(new Date(2026, 5, 9, 18, 0))).toBe('2026-06-09');
  });

  it('adds days across month ends, year ends, and leap years', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('uses Monday as the first day of the week', () => {
    // Monday 2026-11-30
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-02')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-05')).toBe('2026-11-30');
    // Sunday 2026-12-06 belongs to the week starting 2026-11-30
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07');
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28');
  });

  it('identifies weekends and Monday-first weekdays', () => {
    expect(weekdayIndex('2026-11-30')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-05')).toBe(5); // Saturday
    expect(weekdayIndex('2026-12-06')).toBe(6); // Sunday
    expect(weekdayInitial('2026-11-30')).toBe('Mo');
    expect(weekdayInitial('2026-12-06')).toBe('Su');
    expect(isWeekend('2026-12-05')).toBe(true);
    expect(isWeekend('2026-12-06')).toBe(true);
    expect(isWeekend('2026-12-04')).toBe(false);
  });

  it('returns trailing date keys oldest-first across month boundaries', () => {
    expect(getTrailingDateKeys('2026-01-02', 3)).toEqual([
      '2025-12-31',
      '2026-01-01',
      '2026-01-02'
    ]);
    expect(getTrailingDateKeys('2024-03-01', 2)).toEqual(['2024-02-29', '2024-03-01']);
    expect(getTrailingDateKeys('2026-12-06', 0)).toEqual([]);
  });

  it('validates impossible dates instead of silently normalizing them', () => {
    expect(isValidDateKey('2026-02-28')).toBe(true);
    expect(isValidDateKey('2024-02-29')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('06-12-2026')).toBe(false);
    expect(() => parseDateKey('2026-02-30')).toThrow('Invalid date key');
  });

  it('formats a human-readable local label', () => {
    expect(formatDateLabel('2026-12-06', 'en-US')).toBe('Sun, Dec 6, 2026');
  });
});
