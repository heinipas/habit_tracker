import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { analyzeFormula, type FormulaValueType } from '../../formula';
import type { DerivedMetric, Habit } from '../../types';
import { createAnalyticsDataset, getMetricColor, getMetricNumericScale, parseAnalyticsSelectionKey, resolveAnalyticsValue, type AnalyticsCellTheme } from '../../utils/analytics';
import type { AnalyticsPeriod } from '../../utils/calendar';
import { buildCalendarGrid } from '../../utils/calendar';
import { todayDateKey } from '../../utils/date';
import { getContrastingTextColor, getHabitColor, getNumericColorScale } from '../../utils/habitDisplay';
import {
  buildAnalyticsBarBuckets,
  getAnalyticsQueryWindow,
  type AnalyticsBarAggregation,
  type AnalyticsBarMode,
  type AnalyticsBarResolution
} from '../../utils/analyticsBars';
import {
  loadAnalyticsConfig,
  saveAnalyticsConfig,
  type AnalyticsView
} from '../../utils/analyticsSettings';
import { DatePicker } from '../common/DatePicker';
import { AnalyticsGrid } from './AnalyticsGrid';
import { AnalyticsBarChart } from './AnalyticsBarChart';

interface MetricOption {
  key: string;
  kind: 'habit' | 'metric';
  label: string;
}

const PERIOD_OPTIONS: ReadonlyArray<{ value: AnalyticsPeriod; label: string }> = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' }
];

function optionLabel(emoji: string | null | undefined, name: string): string {
  return `${emoji ? `${emoji} ` : ''}${name}`;
}

function selectedTypeFor(
  selectionKey: string,
  habits: readonly Habit[],
  metrics: readonly DerivedMetric[]
): FormulaValueType | null {
  const selection = parseAnalyticsSelectionKey(selectionKey);
  if (!selection) return null;

  if (selection.kind === 'habit') {
    const habit = habits.find((candidate) => candidate.id === selection.id);
    if (!habit) return null;
    return habit.data_type === 'binary' ? 'binary' : 'numeric';
  }

  const metric = metrics.find((candidate) => candidate.id === selection.id);
  if (!metric) return null;

  const analysis = analyzeFormula(metric.formula, {
    habits: habits.map((habit) => ({
      id: habit.id,
      name: habit.name,
      emoji: habit.emoji,
      data_type: habit.data_type,
      deleted: habit.deleted
    })),
    metrics: metrics.map((item) => ({
      id: item.id,
      name: item.name,
      emoji: item.emoji,
      formula: item.formula,
      config_json: item.config_json,
      deleted: item.deleted
    })),
    selfMetricId: metric.id
  });

  return analysis.type;
}

const toggleButtonStyle = (active: boolean, accent?: string | null): React.CSSProperties => ({
  padding: '0.25rem 0.6rem',
  fontSize: '0.85rem',
  fontWeight: active ? 700 : 400,
  backgroundColor: active ? (accent ?? '#e0e7ff') : '#f9fafb',
  color: active && accent ? getContrastingTextColor(accent) : undefined,
  border: `1px solid ${active ? (accent ?? '#6366f1') : '#d1d5db'}`,
  borderRadius: '5px',
  cursor: 'pointer'
});

/**
 * Single-metric Analytics page.
 *
 * Selection, date, period, view, and bar options are remembered in browser
 * storage; this component never imports or writes `plot_views`.
 */
export const Analytics: React.FC = () => {
  const [initialConfig] = useState(loadAnalyticsConfig);
  const [selectionKey, setSelectionKey] = useState(initialConfig.selectionKey ?? '');
  const [anchorDate, setAnchorDate] = useState(initialConfig.anchorDate ?? todayDateKey);
  const [period, setPeriod] = useState<AnalyticsPeriod>(initialConfig.period ?? 'month');
  const [view, setView] = useState<AnalyticsView>(initialConfig.view ?? 'grid');
  const [resolution, setResolution] = useState<AnalyticsBarResolution>(
    initialConfig.resolution ?? 'week'
  );
  const [barMode, setBarMode] = useState<AnalyticsBarMode>(initialConfig.barMode ?? 'fixed');
  const [aggregation, setAggregation] = useState<AnalyticsBarAggregation>(
    initialConfig.aggregation ?? 'average'
  );

  const habitsResult = useLiveQuery(() => db.habits.where('deleted').equals(0).toArray(), []);
  const metricsResult = useLiveQuery(
    () => db.derived_metrics.where('deleted').equals(0).toArray(),
    []
  );
  const habits = habitsResult ?? [];
  const metrics = metricsResult ?? [];

  const options = useMemo<MetricOption[]>(() => {
    const habitOptions = habits
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<MetricOption>((habit) => ({
        key: `habit:${habit.id}`,
        kind: 'habit',
        label: optionLabel(habit.emoji, habit.name)
      }));
    const metricOptions = metrics
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map<MetricOption>((metric) => ({
        key: `metric:${metric.id}`,
        kind: 'metric',
        label: optionLabel(metric.emoji, metric.name)
      }));
    return [...habitOptions, ...metricOptions];
  }, [habits, metrics]);

  const effectiveSelectionKey = options.some((option) => option.key === selectionKey)
    ? selectionKey
    : (options[0]?.key ?? '');

  useEffect(() => {
    if (habitsResult === undefined || metricsResult === undefined) return;

    saveAnalyticsConfig({
      selectionKey: options.length > 0 ? effectiveSelectionKey : selectionKey,
      anchorDate,
      period,
      view,
      resolution,
      barMode,
      aggregation
    });
  }, [
    habitsResult,
    metricsResult,
    options,
    effectiveSelectionKey,
    selectionKey,
    anchorDate,
    period,
    view,
    resolution,
    barMode,
    aggregation
  ]);

  const selection = useMemo(
    () => parseAnalyticsSelectionKey(effectiveSelectionKey),
    [effectiveSelectionKey]
  );
  const selectedOption = options.find((option) => option.key === effectiveSelectionKey);
  const selectedHabit =
    selection?.kind === 'habit' ? habits.find((habit) => habit.id === selection.id) : undefined;
  const selectedMetric =
    selection?.kind === 'metric'
      ? metrics.find((metric) => metric.id === selection.id)
      : undefined;

  const selectedType = useMemo(
    () => selectedTypeFor(effectiveSelectionKey, habits, metrics),
    [effectiveSelectionKey, habits, metrics]
  );
  const isBinary = selectedType === 'binary';
  const effectiveView: AnalyticsView = isBinary && view === 'bars' ? 'grid' : view;

  const cellTheme = useMemo<AnalyticsCellTheme>(() => {
    if (selection?.kind === 'habit' && selectedHabit) {
      return selectedHabit.data_type === 'binary'
        ? { binaryColor: getHabitColor(selectedHabit) ?? null, numericScale: null }
        : { binaryColor: null, numericScale: getNumericColorScale(selectedHabit) };
    }
    if (selection?.kind === 'metric' && selectedMetric) {
      return isBinary
        ? { binaryColor: getMetricColor(selectedMetric), numericScale: null }
        : { binaryColor: null, numericScale: getMetricNumericScale(selectedMetric) };
    }
    return { binaryColor: null, numericScale: null };
  }, [selection, selectedHabit, selectedMetric, isBinary]);

  /** Accent used to shade active settings toggles when a color is configured. */
  const accentColor = useMemo<string | null>(() => {
    if (selectedHabit) return getHabitColor(selectedHabit) ?? null;
    if (selectedMetric) return getMetricColor(selectedMetric) ?? null;
    return null;
  }, [selectedHabit, selectedMetric]);

  const grid = useMemo(
    () => buildCalendarGrid(period, anchorDate),
    [period, anchorDate]
  );
  const effectiveResolution: AnalyticsBarResolution =
    period === 'week'
      ? 'day'
      : period === 'month'
        ? (resolution === 'day' ? 'day' : 'week')
        : resolution;

  const queryWindow = useMemo(
    () => getAnalyticsQueryWindow(period, effectiveView, barMode, anchorDate, effectiveResolution),
    [period, effectiveView, barMode, anchorDate, effectiveResolution]
  );

  const logs = useLiveQuery(
    () =>
      db.habit_logs
        .where('date')
        .between(queryWindow.startDate, queryWindow.endDate, true, true)
        .filter((log) => log.deleted === 0)
        .toArray(),
    [queryWindow.startDate, queryWindow.endDate]
  );

  const dataset = useMemo(
    () => createAnalyticsDataset(habits, metrics, logs ?? []),
    [habits, metrics, logs]
  );

  const getValue = useMemo(
    () =>
      (date: string): number | null =>
        selection ? resolveAnalyticsValue(selection, date, dataset) : null,
    [selection, dataset]
  );
  const barBuckets = useMemo(
    () =>
      buildAnalyticsBarBuckets({
        period,
        resolution: effectiveResolution,
        mode: barMode,
        aggregation,
        anchorDate,
        selectedDate: anchorDate,
        getValue
      }),
    [period, effectiveResolution, barMode, aggregation, anchorDate, getValue]
  );

  const selectedLabel = selectedOption?.label ?? 'Metric';
  const selectedUnit = selectedHabit?.unit ?? selectedMetric?.unit ?? null;

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Analytics</h2>
      <p style={{ color: '#4b5563', marginTop: 0 }}>
        Inspect one habit or derived metric at a time. Your Analytics settings are
        remembered in this browser, but are not saved as plot views.
      </p>

      {options.length === 0 ? (
        <p>No active habits or derived metrics yet. Add one under Manage Habits first.</p>
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.75rem',
              marginBottom: '0.75rem'
            }}
          >
            <label htmlFor="analytics-metric">
              <strong>Metric</strong>
            </label>
            <select
              id="analytics-metric"
              value={effectiveSelectionKey}
              onChange={(event) => setSelectionKey(event.target.value)}
              style={{ minWidth: '12rem', maxWidth: '100%', padding: '0.35rem' }}
            >
              {habits.length > 0 && (
                <optgroup label="Habits">
                  {options
                    .filter((option) => option.kind === 'habit')
                    .map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label}
                      </option>
                    ))}
                </optgroup>
              )}
              {metrics.length > 0 && (
                <optgroup label="Derived metrics">
                  {options
                    .filter((option) => option.kind === 'metric')
                    .map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label}
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
            <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>
              {isBinary ? 'binary' : selectedType === 'numeric' ? 'numeric' : 'unknown type'}
            </span>
          </div>

          <DatePicker selectedDate={anchorDate} onDateChange={(date) => date && setAnchorDate(date)} />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.5rem'
            }}
          >
            <strong style={{ fontSize: '0.85rem' }}>Period</strong>
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={period === option.value}
                onClick={() => {
                  setPeriod(option.value);
                  setResolution(option.value === 'week' ? 'day' : option.value === 'month' ? 'week' : 'month');
                }}
                style={toggleButtonStyle(period === option.value, accentColor)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1rem'
            }}
          >
            <strong style={{ fontSize: '0.85rem' }}>View</strong>
            <button
              type="button"
              aria-pressed={effectiveView === 'grid'}
              onClick={() => setView('grid')}
              style={toggleButtonStyle(effectiveView === 'grid', accentColor)}
            >
              Grid
            </button>
            <button
              type="button"
              aria-pressed={effectiveView === 'bars'}
              onClick={() => setView('bars')}
              disabled={isBinary}
              title={
                isBinary
                  ? 'Bars are available for numeric metrics only.'
                  : 'Show numeric bars.'
              }
              style={{
                ...toggleButtonStyle(effectiveView === 'bars', accentColor),
                cursor: isBinary ? 'not-allowed' : 'pointer',
                opacity: isBinary ? 0.45 : 1
              }}
            >
              Bars
            </button>
          </div>

          {effectiveView === 'bars' && (
            <>
              {period !== 'week' && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.5rem',
                    marginBottom: '0.5rem'
                  }}
                >
                  <strong style={{ fontSize: '0.85rem' }}>Resolution</strong>
                  {period === 'year' && (
                  <button
                    type="button"
                    aria-pressed={resolution === 'month'}
                    onClick={() => setResolution('month')}
                    style={toggleButtonStyle(effectiveResolution === 'month', accentColor)}
                  >
                    Month
                  </button>
                )}
                  <button
                    type="button"
                    aria-pressed={resolution === 'week'}
                    onClick={() => setResolution('week')}
                    style={toggleButtonStyle(effectiveResolution === 'week', accentColor)}
                  >
                    Week
                  </button>
                  <button
                    type="button"
                    aria-pressed={resolution === 'day'}
                    onClick={() => setResolution('day')}
                    style={toggleButtonStyle(effectiveResolution === 'day', accentColor)}
                  >
                    Day
                  </button>
                </div>
              )}

              {effectiveResolution === 'day' && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.5rem',
                    marginBottom: '0.5rem'
                  }}
                >
                  <strong style={{ fontSize: '0.85rem' }}>Window</strong>
                  {(['fixed', 'rolling'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={barMode === option}
                      onClick={() => setBarMode(option)}
                      style={toggleButtonStyle(barMode === option, accentColor)}
                    >
                      {option === 'fixed' ? 'Fixed' : 'Rolling'}
                    </button>
                  ))}
                </div>
              )}

              {effectiveResolution !== 'day' && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '0.5rem',
                    marginBottom: '1rem'
                  }}
                >
                  <strong style={{ fontSize: '0.85rem' }}>Aggregate</strong>
                  {(['average', 'sum'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={aggregation === option}
                      onClick={() => setAggregation(option)}
                      style={toggleButtonStyle(aggregation === option, accentColor)}
                    >
                      {option === 'sum' ? 'Sum' : 'Average'}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <div style={{ marginBottom: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>
              {selectedLabel}
              {selectedUnit ? <small> ({selectedUnit})</small> : null}
            </h3>
            <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>{grid.title}</div>
          </div>

          {effectiveView === 'bars' ? (
            <AnalyticsBarChart
              buckets={barBuckets}
              selectedColor={accentColor}
              unit={selectedUnit}
              resolution={effectiveResolution}
            />
          ) : (
            <AnalyticsGrid
              model={grid}
              metricLabel={selectedLabel}
              unit={selectedUnit}
              isBinary={isBinary}
              theme={cellTheme}
              getValue={getValue}
              onSelectDate={setAnchorDate}
            />
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              marginTop: '0.75rem',
              color: '#6b7280',
              fontSize: '0.78rem'
            }}
          >
            {effectiveView === 'grid' ? (
              <>
                <span>Dashed cell = missing</span>
                <span>Empty cell = invalid date</span>
                <span>Darker border = weekend</span>
                <span>Dark outline = selected day</span>
                <span>Click a day to select it</span>
              </>
            ) : (
              <>
                {effectiveResolution === 'day' && <span>Darker fill = weekend</span>}
                <span>Charcoal outline = selected day or bucket</span>
                <span>Bars use the metric color</span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
