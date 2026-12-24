import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/db';
import {
  clearAllData,
  getActiveDerivedMetrics,
  saveDerivedMetric,
  saveHabit,
  softDeleteDerivedMetric,
  softDeleteHabit
} from '../db/queries';
import { findReferencingMetrics } from '../formula';
import { parseDerivedMetricConfig } from '../types';

async function createHabit(name = 'Steps') {
  return saveHabit({
    name,
    data_type: 'float',
    unit: 'steps',
    is_good: true,
    default_value: 0,
    widget_type: 'counter',
    config_json: '{}'
  });
}

function metricInput(overrides: Partial<Parameters<typeof saveDerivedMetric>[0]> = {}) {
  return {
    name: 'Score',
    emoji: '⭐',
    unit: 'pts',
    is_good: true,
    formula: '1',
    config_json: '{}',
    ...overrides
  };
}

describe('Derived metric CRUD', () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it('creates, lists, edits, and soft-deletes derived metrics', async () => {
    const habit = await createHabit();
    const created = await saveDerivedMetric(
      metricInput({
        formula: `{habit:${habit.id}} * 2`,
        config_json: JSON.stringify({
          default_value: 0,
          min_value: 0,
          max_value: 100,
          color: '#22c55e'
        })
      })
    );

    expect(created.deleted).toBe(0);
    expect(created.synced).toBe(0);
    expect(parseDerivedMetricConfig(created.config_json)).toEqual({
      default_value: 0,
      min_value: 0,
      max_value: 100,
      color: '#22c55e'
    });

    const active = await getActiveDerivedMetrics();
    expect(active.map((metric) => metric.id)).toContain(created.id);

    const edited = await saveDerivedMetric(
      metricInput({
        id: created.id,
        name: 'Renamed score',
        formula: `{habit:${habit.id}} + 1`
      })
    );
    expect(edited.name).toBe('Renamed score');
    expect(edited.formula).toBe(`{habit:${habit.id}} + 1`);

    await softDeleteDerivedMetric(created.id);
    expect(await getActiveDerivedMetrics()).toHaveLength(0);

    const stored = await db.derived_metrics.get(created.id);
    expect(stored?.deleted).toBe(1);
    expect(stored?.synced).toBe(0);
  });

  it('normalizes config_json when saving', async () => {
    const created = await saveDerivedMetric(
      metricInput({
        config_json: JSON.stringify({
          default_value: 0,
          color: '  ',
          unknown: 'ignored'
        })
      })
    );

    expect(created.config_json).toBe('{"default_value":0}');
  });

  it('blocks unknown and deleted references', async () => {
    await expect(
      saveDerivedMetric(metricInput({ formula: '{habit:missing}' }))
    ).rejects.toThrow(/Unknown habit reference/);

    const habit = await createHabit('Deleted habit');
    await softDeleteHabit(habit.id);

    await expect(
      saveDerivedMetric(metricInput({ formula: `{habit:${habit.id}} + 1` }))
    ).rejects.toThrow(/deleted habit/);
  });

  it('blocks self references and dependency cycles', async () => {
    await expect(
      saveDerivedMetric(
        metricInput({
          id: 'self-metric',
          formula: '{metric:self-metric} + 1'
        })
      )
    ).rejects.toThrow(/cannot reference itself/);

    const other = await saveDerivedMetric(metricInput({ name: 'Other', formula: '1' }));
    const first = await saveDerivedMetric(
      metricInput({ name: 'First', formula: `{metric:${other.id}} + 1` })
    );

    await expect(
      saveDerivedMetric(
        metricInput({ id: other.id, name: 'Other', formula: `{metric:${first.id}} + 1` })
      )
    ).rejects.toThrow(/cycle/i);
  });

  it('allows binary arithmetic and rejects other invalid inputs', async () => {
    const habit = await createHabit('Done');
    await saveHabit({
      id: habit.id,
      name: 'Done',
      data_type: 'binary',
      unit: null,
      is_good: true,
      default_value: null,
      widget_type: 'toggle',
      config_json: '{}'
    });

    const binaryArithmetic = await saveDerivedMetric(
      metricInput({ formula: `{habit:${habit.id}} + {habit:${habit.id}} + 1` })
    );
    expect(binaryArithmetic.formula).toBe(
      `{habit:${habit.id}} + {habit:${habit.id}} + 1`
    );

    await expect(
      saveDerivedMetric(metricInput({ name: '   ', formula: '1' }))
    ).rejects.toThrow(/name is required/i);
  });

  it('finds active metrics that reference a habit or metric', async () => {
    const habit = await createHabit('Reading');
    const base = await saveDerivedMetric(
      metricInput({ name: 'Base', formula: `{habit:${habit.id}} * 2` })
    );
    const dependent = await saveDerivedMetric(
      metricInput({ name: 'Dependent', formula: `{metric:${base.id}} + 1` })
    );
    const unrelated = await saveDerivedMetric(metricInput({ name: 'Unrelated', formula: '3' }));

    const habitsReferrers = findReferencingMetrics(
      { kind: 'habit', id: habit.id },
      [base, dependent, unrelated]
    );
    expect(habitsReferrers.map((metric) => metric.id)).toEqual([base.id]);

    const metricReferrers = findReferencingMetrics(
      { kind: 'metric', id: base.id },
      [base, dependent, unrelated]
    );
    expect(metricReferrers.map((metric) => metric.id)).toEqual([dependent.id]);
  });
});
