import { describe, expect, it } from 'vitest';
import {
  buildCalendarGrid,
  getGridDates,
  weekdayTitle,
  type CalendarGridModel
} from '../utils/calendar';
import { weekdayIndex } from '../utils/date';

function cellAt(model: CalendarGridModel, rowIndex: number, columnIndex: number) {
  return model.rows[rowIndex].cells[columnIndex];
}

describe('week grid', () => {
  it('renders one Monday-to-Sunday row containing the anchor', () => {
    const grid = buildCalendarGrid('week', '2026-12-06'); // Sunday

    expect(grid.rows).toHaveLength(1);
    expect(grid.startDate).toBe('2026-11-30');
    expect(grid.endDate).toBe('2026-12-06');
    expect(grid.columnHeaders).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    expect(grid.rows[0].cells.map((cell) => cell.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06'
    ]);
  });

  it('flags only Saturday and Sunday as weekend cells and the anchor as selected', () => {
    const grid = buildCalendarGrid('week', '2026-12-03');

    expect(grid.rows[0].cells.map((cell) => cell.isWeekend)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      true
    ]);
    expect(grid.rows[0].cells.map((cell) => cell.isSelected)).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
      false
    ]);
    expect(grid.rows[0].cells.every((cell) => cell.inPeriod && !cell.isInvalid)).toBe(true);
  });

  it('crosses month and year boundaries correctly', () => {
    const grid = buildCalendarGrid('week', '2027-01-01');

    expect(grid.startDate).toBe('2026-12-28');
    expect(grid.endDate).toBe('2027-01-03');
    expect(getGridDates(grid)).toHaveLength(7);
  });
});

describe('month grid', () => {
  it('uses full Monday-first calendar weeks with out-of-period padding', () => {
    const grid = buildCalendarGrid('month', '2026-12-06');

    expect(grid.title).toBe('December 2026');
    expect(grid.startDate).toBe('2026-12-01');
    expect(grid.endDate).toBe('2026-12-31');
    expect(grid.columnHeaders).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    expect(grid.rows).toHaveLength(5);

    // Every row starts on a Monday.
    for (const row of grid.rows) {
      expect(row.cells[0].date).not.toBeNull();
      expect(weekdayIndex(row.cells[0].date as string)).toBe(0);
    }

    // Leading padding: 1 December 2026 is a Tuesday.
    expect(cellAt(grid, 0, 0)).toMatchObject({ date: '2026-11-30', inPeriod: false });
    expect(cellAt(grid, 0, 1)).toMatchObject({ date: '2026-12-01', inPeriod: true });

    // Trailing padding spills into January 2027.
    expect(cellAt(grid, 4, 6)).toMatchObject({ date: '2027-01-03', inPeriod: false });

    const dates = getGridDates(grid);
    expect(dates).toHaveLength(31);
    expect(dates[0]).toBe('2026-12-01');
    expect(dates[30]).toBe('2026-12-31');
  });

  it('renders a short February and a six-week month', () => {
    const february = buildCalendarGrid('month', '2026-02-10');
    expect(february.rows).toHaveLength(5);
    expect(getGridDates(february)).toHaveLength(28);

    // August 2026 starts on a Saturday and has 31 days: six calendar weeks.
    const august = buildCalendarGrid('month', '2026-08-10');
    expect(august.rows).toHaveLength(6);
    expect(getGridDates(august)).toHaveLength(31);
    expect(cellAt(august, 0, 0)).toMatchObject({ date: '2026-07-27', inPeriod: false });
    expect(cellAt(august, 0, 5)).toMatchObject({ date: '2026-08-01', inPeriod: true });
  });

  it('marks weekend cells and the selected day', () => {
    const grid = buildCalendarGrid('month', '2026-12-05'); // Saturday

    for (const row of grid.rows) {
      expect(row.cells[5].isWeekend).toBe(true);
      expect(row.cells[6].isWeekend).toBe(true);
      expect(row.cells[0].isWeekend).toBe(false);
    }

    const selected = grid.rows.flatMap((row) => row.cells).filter((cell) => cell.isSelected);
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatchObject({ date: '2026-12-05', inPeriod: true });
  });

  it('never marks padding cells as invalid', () => {
    const grid = buildCalendarGrid('month', '2026-02-10');
    expect(grid.rows.flatMap((row) => row.cells).some((cell) => cell.isInvalid)).toBe(false);
  });
});

describe('year grid', () => {
  it('renders 12 month rows by 31 day columns', () => {
    const grid = buildCalendarGrid('year', '2026-06-15');

    expect(grid.title).toBe('2026');
    expect(grid.startDate).toBe('2026-01-01');
    expect(grid.endDate).toBe('2026-12-31');
    expect(grid.rows).toHaveLength(12);
    expect(grid.columnHeaders).toHaveLength(31);
    for (const row of grid.rows) {
      expect(row.cells).toHaveLength(31);
    }
    expect(getGridDates(grid)).toHaveLength(365);
  });

  it('flags impossible dates such as 30 February as invalid', () => {
    const leapYear = buildCalendarGrid('year', '2024-06-15');
    const februaryLeap = leapYear.rows[1];
    expect(februaryLeap.label).toBe('Feb');

    expect(februaryLeap.cells[28]).toMatchObject({ date: '2024-02-29', isInvalid: false });
    expect(februaryLeap.cells[29]).toMatchObject({ date: null, dayOfMonth: 30, isInvalid: true });
    expect(februaryLeap.cells[30]).toMatchObject({ date: null, dayOfMonth: 31, isInvalid: true });
    expect(getGridDates(leapYear)).toHaveLength(366);

    const commonYear = buildCalendarGrid('year', '2026-06-15');
    const februaryCommon = commonYear.rows[1];
    expect(februaryCommon.cells[28]).toMatchObject({ date: null, dayOfMonth: 29, isInvalid: true });
    expect(februaryCommon.cells[29]).toMatchObject({ date: null, isInvalid: true });
    // April has 30 days: day 30 is valid, day 31 is invalid.
    expect(commonYear.rows[3].cells[29]).toMatchObject({ date: '2026-04-30', isInvalid: false });
    expect(commonYear.rows[3].cells[30]).toMatchObject({ date: null, dayOfMonth: 31, isInvalid: true });
  });

  it('marks weekend days and the selected day', () => {
    const grid = buildCalendarGrid('year', '2026-12-05'); // Saturday

    const december = grid.rows[11];
    expect(december.cells[4]).toMatchObject({ date: '2026-12-05', isWeekend: true, isSelected: true });
    expect(december.cells[5]).toMatchObject({ date: '2026-12-06', isWeekend: true, isSelected: false });
    expect(december.cells[3]).toMatchObject({ date: '2026-12-04', isWeekend: false });
  });
});

describe('grid helpers', () => {
  it('expands weekday initials to full titles', () => {
    expect(weekdayTitle('Mo')).toBe('Monday');
    expect(weekdayTitle('Su')).toBe('Sunday');
    expect(weekdayTitle('Xy')).toBe('Xy');
  });

  it('returns in-period dates only, oldest first', () => {
    const month = buildCalendarGrid('month', '2026-12-06');
    const dates = getGridDates(month);
    expect(dates).toEqual([...dates].sort());
    expect(dates.every((date) => date >= month.startDate && date <= month.endDate)).toBe(true);
  });
});
