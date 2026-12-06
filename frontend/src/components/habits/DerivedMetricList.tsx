import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { softDeleteDerivedMetric } from '../../db/queries';
import { analyzeFormula, findReferencingMetrics } from '../../formula';
import { parseDerivedMetricConfig } from '../../types';
import type { DerivedMetric } from '../../types';
import { DerivedMetricForm } from './DerivedMetricForm';
import { FormulaPreview } from './FormulaPreview';

export const DerivedMetricList: React.FC = () => {
  const [editingMetric, setEditingMetric] = useState<DerivedMetric | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const metrics =
    useLiveQuery(() => db.derived_metrics.where('deleted').equals(0).toArray(), []) ?? [];
  const habits = useLiveQuery(() => db.habits.where('deleted').equals(0).toArray(), []) ?? [];

  const formulaHabits = useMemo(
    () =>
      habits.map((habit) => ({
        id: habit.id,
        name: habit.name,
        emoji: habit.emoji,
        data_type: habit.data_type,
        deleted: habit.deleted
      })),
    [habits]
  );

  const formulaMetrics = useMemo(
    () =>
      metrics.map((metric) => ({
        id: metric.id,
        name: metric.name,
        emoji: metric.emoji,
        formula: metric.formula,
        config_json: metric.config_json,
        deleted: metric.deleted
      })),
    [metrics]
  );

  const sortedMetrics = useMemo(
    () => metrics.slice().sort((a, b) => a.name.localeCompare(b.name)),
    [metrics]
  );

  const handleDelete = async (metric: DerivedMetric) => {
    const label = `${metric.emoji ? `${metric.emoji} ` : ''}${metric.name}`;
    const referencing = findReferencingMetrics({ kind: 'metric', id: metric.id }, formulaMetrics);
    const warning =
      referencing.length > 0
        ? `\n\nThe following derived metrics reference it and will become invalid:\n- ${referencing
            .map((item) => item.name || item.id)
            .join('\n- ')}`
        : '';

    if (
      window.confirm(
        `Are you sure you want to delete "${label}"?${warning}`
      )
    ) {
      await softDeleteDerivedMetric(metric.id);
    }
  };

  return (
    <section style={{ marginTop: '2rem' }}>
      <h2>Derived Metrics</h2>
      <p style={{ color: '#555' }}>
        Combine habits and other metrics with arithmetic and comparisons. Formulas
        reference stable IDs, so renaming a habit or metric never changes them.
      </p>

      {!isCreating && !editingMetric && (
        <button type="button" onClick={() => setIsCreating(true)} style={{ marginBottom: '1rem' }}>
          + Create Derived Metric
        </button>
      )}

      {isCreating && (
        <DerivedMetricForm
          onDone={() => setIsCreating(false)}
          onCancel={() => setIsCreating(false)}
        />
      )}

      {editingMetric && (
        <DerivedMetricForm
          existingMetric={editingMetric}
          onDone={() => setEditingMetric(null)}
          onCancel={() => setEditingMetric(null)}
        />
      )}

      {sortedMetrics.length === 0 ? (
        <p>No derived metrics defined yet.</p>
      ) : (
        <table border={1} cellPadding={6} style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Formula</th>
              <th>Type</th>
              <th>Unit</th>
              <th>Good / Bad</th>
              <th>Stat Default</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedMetrics.map((metric) => {
              const analysis = analyzeFormula(metric.formula, {
                habits: formulaHabits,
                metrics: formulaMetrics,
                selfMetricId: metric.id
              });
              const config = parseDerivedMetricConfig(metric.config_json);

              return (
                <tr key={metric.id}>
                  <td>
                    <strong>
                      {metric.emoji ? `${metric.emoji} ` : ''}
                      {metric.name}
                    </strong>
                    {!analysis.isValid && (
                      <div
                        style={{ color: '#b91c1c', fontSize: '0.8rem' }}
                        title={analysis.errors.map((error) => error.message).join(' ')}
                      >
                        ⚠ {analysis.errors[0]?.message || 'Invalid formula'}
                      </div>
                    )}
                  </td>
                  <td>
                    <FormulaPreview
                      formula={metric.formula}
                      habits={formulaHabits}
                      metrics={formulaMetrics}
                    />
                  </td>
                  <td>
                    {analysis.type ? (
                      <code>{analysis.type}</code>
                    ) : (
                      <span style={{ color: '#b91c1c' }}>unknown</span>
                    )}
                  </td>
                  <td>{metric.unit || '—'}</td>
                  <td>{metric.is_good ? 'Good (+)' : 'Bad (-)'}</td>
                  <td>{config.default_value !== null ? config.default_value : 'null (missing)'}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMetric(metric);
                        setIsCreating(false);
                      }}
                    >
                      Edit
                    </button>{' '}
                    <button type="button" onClick={() => handleDelete(metric)}>
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
};
