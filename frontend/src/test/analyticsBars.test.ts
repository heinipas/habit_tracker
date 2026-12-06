import { describe, expect, it } from 'vitest';
import {
  buildAnalyticsBarBuckets,
  darkenAnalyticsBarColor,
  getAnalyticsBarWindow,
  getAnalyticsQueryWindow
} from '../utils/analyticsBars';

describe('analytics bar windows', () => {
  it('darkens configured colors for weekend bars', () => {
    expect(darkenAnalyticsBarColor('#336699')).toBe('#234568');
    expect(darkenAnalyticsBarColor('not-a-color')).toBe('not-a-color');
  });

  it('builds fixed calendar periods', () => {
    expect(getAnalyticsBarWindow('week', 'fixed', '2026-12-06')).toEqual({
      startDate: '2026-11-30',
      endDate: '2026-12-06'
    });
    expect(getAnalyticsBarWindow('month', 'fixed', '2026-02-10')).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28'
    });
    expect(getAnalyticsBarWindow('year', 'fixed', '2024-06-15')).toEqual({
      startDate: '2024-01-01',
      endDate: '2024-12-31'
    });
  });

  it('builds rolling period-length windows ending on the anchor', () => {
    expect(getAnalyticsBarWindow('week', 'rolling', '2026-12-06')).toEqual({
      startDate: '2026-11-30',
      endDate: '2026-12-06'
    });
    expect(getAnalyticsBarWindow('month', 'rolling', '2026-02-10')).toEqual({
      startDate: '2026-01-14',
      endDate: '2026-02-10'
    });
  });

  it('normalizes rolling to fixed for coarse resolutions', () => {
    expect(getAnalyticsBarWindow('month', 'rolling', '2026-02-10', 'week')).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28'
    });
  });

  it('keeps grid queries on the fixed calendar period regardless of the bar window', () => {
    expect(
      getAnalyticsQueryWindow('week', 'grid', 'rolling', '2026-12-03', 'day')
    ).toEqual({
      startDate: '2026-11-30',
      endDate: '2026-12-06'
    });
    expect(
      getAnalyticsQueryWindow('month', 'bars', 'rolling', '2026-02-10', 'day')
    ).toEqual({
      startDate: '2026-01-14',
      endDate: '2026-02-10'
    });
  });
});

describe('analytics bar buckets', () => {
  it('clips month buckets to a fixed year boundary', () => {
    const buckets = buildAnalyticsBarBuckets({
      period: 'year',
      resolution: 'month',
      mode: 'fixed',
      aggregation: 'sum',
      anchorDate: '2026-06-15',
      selectedDate: '2026-06-15',
      getValue: () => 1
    });

    expect(buckets).toHaveLength(12);
    expect(buckets[0]).toMatchObject({ startDate: '2026-01-01', endDate: '2026-01-31', value: 31 });
    expect(buckets[11]).toMatchObject({ startDate: '2026-12-01', endDate: '2026-12-31', value: 31 });
    expect(buckets.find((bucket) => bucket.isSelected)?.startDate).toBe('2026-06-01');
  });

  it('clips week buckets to month and rolling boundaries', () => {
    const month = buildAnalyticsBarBuckets({
      period: 'month',
      resolution: 'week',
      mode: 'fixed',
      aggregation: 'sum',
      anchorDate: '2026-02-10',
      selectedDate: '2026-02-10',
      getValue: () => 1
    });
    expect(month[0]).toMatchObject({ startDate: '2026-02-01', endDate: '2026-02-01', value: 1 });
    expect(month.at(-1)).toMatchObject({ startDate: '2026-02-23', endDate: '2026-02-28', value: 6 });

    const rolling = buildAnalyticsBarBuckets({
      period: 'week',
      resolution: 'day',
      mode: 'rolling',
      aggregation: 'sum',
      anchorDate: '2026-12-06',
      selectedDate: '2026-12-06',
      getValue: () => null
    });
    expect(rolling).toHaveLength(7);
    expect(rolling.every((bucket) => bucket.value === null)).toBe(true);
  });

  it('sums values and treats missing days as no contribution', () => {
    const values: Record<string, number | null> = {
      '2026-12-01': 10,
      '2026-12-02': 0,
      '2026-12-03': null,
      '2026-12-04': 5
    };
    const buckets = buildAnalyticsBarBuckets({
      period: 'week',
      resolution: 'day',
      mode: 'fixed',
      aggregation: 'sum',
      anchorDate: '2026-12-03',
      selectedDate: '2026-12-03',
      getValue: (date) => values[date] ?? null
    });
    expect(buckets.map((bucket) => bucket.value)).toEqual([null, 10, 0, null, 5, null, null]);
  });

  it('excludes null-default missing days from average denominators', () => {
    const values: Record<string, number | null> = {
      '2026-12-01': 10,
      '2026-12-02': null,
      '2026-12-03': 0,
      '2026-12-04': 20
    };
    const buckets = buildAnalyticsBarBuckets({
      period: 'month',
      resolution: 'week',
      mode: 'fixed',
      aggregation: 'average',
      anchorDate: '2026-12-03',
      selectedDate: '2026-12-03',
      getValue: (date) => values[date] ?? null
    });
    expect(buckets[0]).toMatchObject({
      startDate: '2026-12-01',
      endDate: '2026-12-06',
      value: 10
    });
  });

  it('keeps logged zero visible and missing values absent at day resolution', () => {
    const buckets = buildAnalyticsBarBuckets({
      period: 'week',
      resolution: 'day',
      mode: 'fixed',
      aggregation: 'sum',
      anchorDate: '2026-12-03',
      selectedDate: '2026-12-03',
      getValue: (date) => date === '2026-12-03' ? 0 : date === '2026-12-02' ? 5 : null
    });
    expect(buckets.find((bucket) => bucket.startDate === '2026-12-02')?.value).toBe(5);
    expect(buckets.find((bucket) => bucket.startDate === '2026-12-03')?.value).toBe(0);
    expect(buckets.find((bucket) => bucket.startDate === '2026-12-04')?.value).toBeNull();
  });
});
