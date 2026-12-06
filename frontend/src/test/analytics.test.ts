import { describe, expect, it } from 'vitest';
import {
  analyticsSelectionKey,
  createAnalyticsDataset,
  describeAnalyticsValue,
  parseAnalyticsSelectionKey,
  resolveAnalyticsValue
} from '../utils/analytics';
import { serializeDerivedMetricConfig, type DerivedMetric, type Habit, type HabitLog } from '../types';

const DATE = '2026-12-06';

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    name: 'Water',
    emoji: null,
    data_type: 'float',
    unit: 'ml',
    is_good: true,
    default_value: null,
    widget_type: 'counter',
    config_json: '{}',
    updated_at: 0,
    deleted: 0,
    synced: 0,
    ...overrides
  };
}

function metric(overrides: Partial<DerivedMetric> = {}): DerivedMetric {
  return {
    id: 'metric-1',
    name: 'Double water',
    emoji: null,
    unit: 'ml',
    is_good: true,
    formula: '{habit:habit-1} * 2',
    config_json: '{}',
    updated_at: 0,
    deleted: 0,
    synced: 0,
    ...overrides
  };
}

function log(overrides: Partial<HabitLog> = {}): HabitLog {
  return {
    id: 'log-1',
    habit_id: 'habit-1',
    date: DATE,
    value: 10,
    updated_at: 0,
    deleted: 0,
    synced: 0,
    ...overrides
  };
}

const habitSelection = { kind: 'habit' as const, id: 'habit-1' };
const metricSelection = { kind: 'metric' as const, id: 'metric-1' };

describe('analytics selection keys', () => {
  it('round-trips habit and metric selections', () => {
    expect(analyticsSelectionKey(habitSelection)).toBe('habit:habit-1');
    expect(analyticsSelectionKey(metricSelection)).toBe('metric:metric-1');
    expect(parseAnalyticsSelectionKey('habit:habit-1')).toEqual(habitSelection);
    expect(parseAnalyticsSelectionKey('metric:metric-1')).toEqual(metricSelection);
  });

  it('rejects malformed keys', () => {
    expect(parseAnalyticsSelectionKey('')).toBeNull();
    expect(parseAnalyticsSelectionKey('habit')).toBeNull();
    expect(parseAnalyticsSelectionKey(':habit-1')).toBeNull();
    expect(parseAnalyticsSelectionKey('plot:habit-1')).toBeNull();
    expect(parseAnalyticsSelectionKey('habit:')).toBeNull();
  });
});

describe('analytics dataset', () => {
  it('indexes active logs and skips soft-deleted ones', () => {
    const dataset = createAnalyticsDataset(
      [habit()],
      [],
      [log(), log({ id: 'log-2', habit_id: 'other', date: '2026-12-05' }), log({ id: 'log-3', deleted: 1 })]
    );

    expect(dataset.logValues.get('habit-1')?.get(DATE)).toBe(10);
    expect(dataset.logValues.get('other')?.get('2026-12-05')).toBe(10);
    expect(dataset.logValues.get('habit-1')?.size).toBe(1);
  });

  it('exposes habits and metrics for derived evaluation', () => {
    const dataset = createAnalyticsDataset([habit()], [metric()], []);
    expect(dataset.habits.get('habit-1')?.name).toBe('Water');
    expect(dataset.metrics.get('metric-1')?.formula).toBe('{habit:habit-1} * 2');
    expect(dataset.evaluationSource.getLogValue('habit-1', DATE)).toBeNull();
  });
});

describe('resolveAnalyticsValue', () => {
  it('prefers a recorded log over the statistical default', () => {
    const dataset = createAnalyticsDataset([habit({ default_value: 99 })], [], [log({ value: 10 })]);
    expect(resolveAnalyticsValue(habitSelection, DATE, dataset)).toBe(10);
  });

  it('renders a no-log day with a default like a recorded value', () => {
    const dataset = createAnalyticsDataset([habit({ default_value: 5 })], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, dataset)).toBe(5);
  });

  it('keeps a recorded zero distinct from missing', () => {
    const loggedZero = createAnalyticsDataset([habit()], [], [log({ value: 0 })]);
    expect(resolveAnalyticsValue(habitSelection, DATE, loggedZero)).toBe(0);

    const noDefault = createAnalyticsDataset([habit()], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, noDefault)).toBeNull();
  });

  it('returns missing for unknown or deleted habits', () => {
    const unknown = createAnalyticsDataset([], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, unknown)).toBeNull();

    const deleted = createAnalyticsDataset([habit({ deleted: 1 })], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, deleted)).toBeNull();
  });

  it('evaluates derived metrics per date through the formula engine', () => {
    const dataset = createAnalyticsDataset([habit()], [metric()], [log({ value: 10 })]);
    expect(resolveAnalyticsValue(metricSelection, DATE, dataset)).toBe(20);
  });

  it('uses habit defaults as operands in derived metrics', () => {
    const dataset = createAnalyticsDataset([habit({ default_value: 4 })], [metric()], []);
    expect(resolveAnalyticsValue(metricSelection, DATE, dataset)).toBe(8);
  });

  it('applies a metric default when the raw result is missing', () => {
    const defaulted = metric({
      formula: '{habit:habit-1} * 2',
      config_json: serializeDerivedMetricConfig({ default_value: 42 })
    });
    const dataset = createAnalyticsDataset([habit({ default_value: null })], [defaulted], []);
    expect(resolveAnalyticsValue(metricSelection, DATE, dataset)).toBe(42);

    const withoutDefault = createAnalyticsDataset([habit({ default_value: null })], [metric()], []);
    expect(resolveAnalyticsValue(metricSelection, DATE, withoutDefault)).toBeNull();
  });
});

describe('describeAnalyticsValue', () => {
  it('keeps missing, zero, and non-zero distinct for numeric metrics', () => {
    expect(describeAnalyticsValue(null, false)).toEqual({ state: 'missing', label: '\u2013' });
    expect(describeAnalyticsValue(0, false)).toEqual({ state: 'zero', label: '0' });
    expect(describeAnalyticsValue(2.5, false)).toEqual({ state: 'value', label: '2.5' });
  });

  it('uses tick and cross glyphs for binary metrics', () => {
    expect(describeAnalyticsValue(null, true)).toEqual({ state: 'missing', label: '\u2013' });
    expect(describeAnalyticsValue(1, true)).toEqual({ state: 'value', label: '\u2713' });
    expect(describeAnalyticsValue(0, true)).toEqual({ state: 'zero', label: '\u2717' });
  });

  it('displays a default exactly like the same recorded value', () => {
    const recorded = createAnalyticsDataset([habit()], [], [log({ value: 7 })]);
    const defaulted = createAnalyticsDataset([habit({ default_value: 7 })], [], []);

    const recordedDisplay = describeAnalyticsValue(
      resolveAnalyticsValue(habitSelection, DATE, recorded),
      false
    );
    const defaultDisplay = describeAnalyticsValue(
      resolveAnalyticsValue(habitSelection, DATE, defaulted),
      false
    );

    expect(defaultDisplay).toEqual(recordedDisplay);
    expect(defaultDisplay).toEqual({ state: 'value', label: '7' });
  });
});
