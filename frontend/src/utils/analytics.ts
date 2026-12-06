/**
 * Pure value-resolution helpers for the Analytics page.
 *
 * Values are resolved exactly like the rest of Sprint 03: an active log wins,
 * then the statistical default; derived metrics are evaluated through the
 * formula engine and apply their own default when the raw result is missing.
 */

import {
  evaluateDerivedMetricForDate,
  type FormulaEvaluationSource
} from '../formula';
import type { DerivedMetric, Habit, HabitLog } from '../types';
import { parseDerivedMetricConfig } from '../types';
import { DEFAULT_SCALE_COLOR, type NumericColorScale } from './habitDisplay';

export type AnalyticsSelectionKind = 'habit' | 'metric';

export interface AnalyticsSelection {
  kind: AnalyticsSelectionKind;
  id: string;
}

export function analyticsSelectionKey(selection: AnalyticsSelection): string {
  return `${selection.kind}:${selection.id}`;
}

export function parseAnalyticsSelectionKey(key: string): AnalyticsSelection | null {
  const separator = key.indexOf(':');
  if (separator <= 0) return null;
  const kind = key.slice(0, separator);
  const id = key.slice(separator + 1);
  if ((kind === 'habit' || kind === 'metric') && id) {
    return { kind, id };
  }
  return null;
}

export interface AnalyticsDataset {
  habits: ReadonlyMap<string, Habit>;
  metrics: ReadonlyMap<string, DerivedMetric>;
  /** Active log values keyed by habit id and then date key. */
  logValues: ReadonlyMap<string, ReadonlyMap<string, number>>;
  evaluationSource: FormulaEvaluationSource;
}

/** Build the immutable value source used by grids, bars, and derived-metric evaluation. */
export function createAnalyticsDataset(
  habits: readonly Habit[],
  metrics: readonly DerivedMetric[],
  logs: readonly HabitLog[]
): AnalyticsDataset {
  const habitById = new Map(habits.map((habit) => [habit.id, habit]));
  const metricById = new Map(metrics.map((metric) => [metric.id, metric]));
  const logValues = new Map<string, Map<string, number>>();

  for (const log of logs) {
    if (log.deleted !== 0) continue;
    let byDate = logValues.get(log.habit_id);
    if (!byDate) {
      byDate = new Map<string, number>();
      logValues.set(log.habit_id, byDate);
    }
    byDate.set(log.date, log.value);
  }

  const getLogValue = (habitId: string, date: string): number | null =>
    logValues.get(habitId)?.get(date) ?? null;

  return {
    habits: habitById,
    metrics: metricById,
    logValues,
    evaluationSource: {
      habits: habitById,
      metrics: metricById,
      getLogValue
    }
  };
}

/**
 * Resolve the value displayed for one metric/date cell.
 *
 * Returns `null` only when the value is genuinely missing; a no-log day with a
 * statistical default returns that default and therefore displays like a
 * recorded value.
 */
export function resolveAnalyticsValue(
  selection: AnalyticsSelection,
  date: string,
  dataset: AnalyticsDataset
): number | null {
  if (selection.kind === 'habit') {
    const habit = dataset.habits.get(selection.id);
    if (!habit || habit.deleted !== 0) return null;

    const logged = dataset.logValues.get(habit.id)?.get(date);
    if (logged !== undefined) return logged;
    return habit.default_value ?? null;
  }

  const metric = dataset.metrics.get(selection.id);
  if (!metric || metric.deleted !== 0) return null;
  return evaluateDerivedMetricForDate(metric.id, date, dataset.evaluationSource);
}

export type AnalyticsValueState = 'missing' | 'zero' | 'value';

export interface AnalyticsValueDisplay {
  state: AnalyticsValueState;
  label: string;
}

const MISSING_LABEL = '\u2013';
const ANALYTICS_GRID_FORMATS = [
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: false }),
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, useGrouping: false }),
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false })
] as const;
const ANALYTICS_TOOLTIP_FORMAT = new Intl.NumberFormat('en-US', {
  maximumSignificantDigits: 4,
  useGrouping: false
});

/**
 * Format a value for grid display with at most three significant digits and
 * two decimal places.
 *
 * Integers (including recorded counts such as `1234`) are shown exactly;
 * floating point values are rounded so float noise never reaches the grid.
 */
export function formatAnalyticsNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);

  const significantFractionDigits = Math.max(0, 2 - Math.floor(Math.log10(Math.abs(value))));
  const fractionDigits = Math.min(2, significantFractionDigits);
  const formatted = ANALYTICS_GRID_FORMATS[fractionDigits].format(value);
  return Number(formatted) === 0 ? '0' : formatted;
}

/** Format tooltip values with up to four significant digits. */
export function formatAnalyticsTooltipNumber(value: number): string {
  return ANALYTICS_TOOLTIP_FORMAT.format(value);
}

/**
 * Display rules shared by grids (and later bars): missing is distinct from a
 * recorded zero, and binary values use tick/cross glyphs.
 */
export function describeAnalyticsValue(
  value: number | null,
  isBinary: boolean
): AnalyticsValueDisplay {
  if (value === null) {
    return { state: 'missing', label: MISSING_LABEL };
  }

  if (isBinary) {
    return value === 0
      ? { state: 'zero', label: '\u2717' }
      : { state: 'value', label: '\u2713' };
  }

  return {
    state: value === 0 ? 'zero' : 'value',
    label: formatAnalyticsNumber(value)
  };
}

/** Fill color for binary cells, from `config_json.color`; null when unset. */
export function getMetricColor(metric: DerivedMetric): string | null {
  const { color } = parseDerivedMetricConfig(metric.config_json);
  return typeof color === 'string' && color.trim() !== '' ? color : null;
}

/**
 * Min/max tint scale for a derived metric's numeric cells, stored in
 * `config_json` under `min_value`/`max_value`/`color`. Mirrors the habit rule:
 * only usable when both bounds are finite and `max > min`.
 */
export function getMetricNumericScale(metric: DerivedMetric): NumericColorScale | null {
  const config = parseDerivedMetricConfig(metric.config_json);
  if (
    typeof config.min_value !== 'number' ||
    typeof config.max_value !== 'number' ||
    !Number.isFinite(config.min_value) ||
    !Number.isFinite(config.max_value) ||
    config.max_value <= config.min_value
  ) {
    return null;
  }

  return {
    min: config.min_value,
    max: config.max_value,
    color:
      typeof config.color === 'string' && config.color.trim() !== ''
        ? config.color
        : DEFAULT_SCALE_COLOR
  };
}

/** Per-metric coloring rules applied to analytics grid cells. */
export interface AnalyticsCellTheme {
  /** Fill color for binary "done" cells; null leaves cells unfilled. */
  binaryColor: string | null;
  /** Min/max tint scale for numeric cells; null disables tinting. */
  numericScale: NumericColorScale | null;
}
