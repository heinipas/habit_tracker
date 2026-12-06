import React from 'react';
import { tokenizeFormula } from '../../formula';
import type { FormulaHabitInfo, FormulaMetricInfo, FormulaToken } from '../../formula';

interface FormulaPreviewProps {
  formula: string;
  habits: readonly FormulaHabitInfo[];
  metrics: readonly FormulaMetricInfo[];
  emptyText?: string;
}

function referenceLabel(
  token: Extract<FormulaToken, { type: 'reference' }>,
  habitsById: ReadonlyMap<string, FormulaHabitInfo>,
  metricsById: ReadonlyMap<string, FormulaMetricInfo>
): { label: string; valid: boolean } {
  const item =
    token.reference.kind === 'habit'
      ? habitsById.get(token.reference.id)
      : metricsById.get(token.reference.id);

  if (!item) {
    return {
      label: `${token.reference.kind}? ${token.reference.id.slice(0, 8)}`,
      valid: false
    };
  }

  return {
    label: `${item.emoji ? `${item.emoji} ` : ''}${item.name || item.id.slice(0, 8)}`,
    valid: item.deleted === 0
  };
}

/** Render a stored formula with stable ID tokens displayed as name chips. */
export const FormulaPreview: React.FC<FormulaPreviewProps> = ({
  formula,
  habits,
  metrics,
  emptyText = 'No formula yet'
}) => {
  if (!formula.trim()) {
    return <em style={{ color: '#6b7280' }}>{emptyText}</em>;
  }

  const { tokens } = tokenizeFormula(formula);
  const habitsById = new Map(habits.map((habit) => [habit.id, habit]));
  const metricsById = new Map(metrics.map((metric) => [metric.id, metric]));

  return (
    <span
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.25rem',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '0.85rem'
      }}
    >
      {tokens.map((token, index) => {
        if (token.type === 'reference') {
          const { label, valid } = referenceLabel(token, habitsById, metricsById);
          return (
            <span
              key={`${index}-${token.position}`}
              title={`${token.reference.kind}:${token.reference.id}`}
              style={{
                padding: '0.1rem 0.35rem',
                borderRadius: '999px',
                border: `1px solid ${valid ? '#c7d2fe' : '#fca5a5'}`,
                backgroundColor: valid ? '#eef2ff' : '#fef2f2',
                color: valid ? '#3730a3' : '#b91c1c',
                whiteSpace: 'nowrap'
              }}
            >
              {label}
            </span>
          );
        }

        if (token.type === 'number') {
          return <span key={`${index}-${token.position}`}>{token.raw}</span>;
        }

        if (token.type === 'operator') {
          return <span key={`${index}-${token.position}`}>{token.value}</span>;
        }

        return (
          <span key={`${index}-${token.position}`}>
            {token.type === 'leftParen' ? '(' : ')'}
          </span>
        );
      })}
    </span>
  );
};
