import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { saveDerivedMetric } from '../../db/queries';
import {
  analyzeFormula,
  formatReferenceToken
} from '../../formula';
import type { FormulaReference } from '../../formula';
import { parseDerivedMetricConfig, serializeDerivedMetricConfig } from '../../types';
import type { DerivedMetric } from '../../types';
import { FormulaPreview } from './FormulaPreview';

interface DerivedMetricFormProps {
  existingMetric?: DerivedMetric;
  onDone: () => void;
  onCancel: () => void;
}

const NEW_METRIC_ID = '__new_derived_metric__';

const OPERATOR_BUTTONS: ReadonlyArray<{ label: string; insert: string }> = [
  { label: '+', insert: ' + ' },
  { label: '−', insert: ' - ' },
  { label: '×', insert: ' * ' },
  { label: '÷', insert: ' / ' },
  { label: '<', insert: ' < ' },
  { label: '≤', insert: ' <= ' },
  { label: '>', insert: ' > ' },
  { label: '≥', insert: ' >= ' },
  { label: '=', insert: ' == ' },
  { label: '≠', insert: ' != ' },
  { label: 'AND', insert: ' && ' },
  { label: 'OR', insert: ' || ' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' }
];

function parseOptionalNumber(label: string, raw: string): number | null {
  if (raw.trim() === '') return null;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be a number.`);
  }
  return value;
}

export const DerivedMetricForm: React.FC<DerivedMetricFormProps> = ({
  existingMetric,
  onDone,
  onCancel
}) => {
  const initialConfig = parseDerivedMetricConfig(existingMetric?.config_json);

  const [name, setName] = useState(existingMetric?.name ?? '');
  const [emoji, setEmoji] = useState(existingMetric?.emoji ?? '');
  const [unit, setUnit] = useState(existingMetric?.unit ?? '');
  const [isGood, setIsGood] = useState(existingMetric?.is_good ?? true);
  const [formula, setFormula] = useState(existingMetric?.formula ?? '');
  const [defaultValue, setDefaultValue] = useState(
    initialConfig.default_value !== null ? String(initialConfig.default_value) : ''
  );
  const [minValue, setMinValue] = useState(
    initialConfig.min_value !== null ? String(initialConfig.min_value) : ''
  );
  const [maxValue, setMaxValue] = useState(
    initialConfig.max_value !== null ? String(initialConfig.max_value) : ''
  );
  const [color, setColor] = useState(initialConfig.color ?? '');
  const [selectedToken, setSelectedToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const habits = useLiveQuery(() => db.habits.where('deleted').equals(0).toArray(), []) ?? [];
  const metrics =
    useLiveQuery(() => db.derived_metrics.where('deleted').equals(0).toArray(), []) ?? [];

  const selfMetricId = existingMetric?.id ?? NEW_METRIC_ID;
  const otherMetrics = metrics.filter((metric) => metric.id !== existingMetric?.id);

  const environment = useMemo(
    () => ({
      habits: habits.map((habit) => ({
        id: habit.id,
        name: habit.name,
        emoji: habit.emoji,
        data_type: habit.data_type,
        deleted: habit.deleted
      })),
      metrics: [
        ...otherMetrics.map((metric) => ({
          id: metric.id,
          name: metric.name,
          emoji: metric.emoji,
          formula: metric.formula,
          config_json: metric.config_json,
          deleted: metric.deleted
        })),
        {
          id: selfMetricId,
          name: name.trim() || 'This metric',
          emoji: emoji.trim() || null,
          formula,
          config_json: '{}',
          deleted: 0
        }
      ],
      selfMetricId
    }),
    [habits, otherMetrics, selfMetricId, name, emoji, formula]
  );

  const analysis = useMemo(() => analyzeFormula(formula, environment), [formula, environment]);

  const selectedReference: FormulaReference | null = (() => {
    if (!selectedToken) return null;
    const separator = selectedToken.indexOf(':');
    if (separator <= 0) return null;
    const kind = selectedToken.slice(0, separator);
    const id = selectedToken.slice(separator + 1);
    if ((kind === 'habit' || kind === 'metric') && id) {
      return { kind, id };
    }
    return null;
  })();

  const insertText = (text: string) => {
    const textarea = textareaRef.current;
    const isFocused = textarea !== null && document.activeElement === textarea;
    const start = isFocused && textarea ? textarea.selectionStart : formula.length;
    const end = isFocused && textarea ? textarea.selectionEnd : formula.length;
    const next = formula.slice(0, start) + text + formula.slice(end);
    setFormula(next);

    requestAnimationFrame(() => {
      const current = textareaRef.current;
      if (!current) return;
      const position = start + text.length;
      current.focus();
      current.setSelectionRange(position, position);
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Derived metric name is required.');
      return;
    }
    if (!formula.trim()) {
      setError('A formula is required.');
      return;
    }
    if (!analysis.isValid) {
      setError(analysis.errors[0]?.message || 'The formula is invalid.');
      return;
    }

    try {
      const parsedDefault = parseOptionalNumber('Default value', defaultValue);
      const parsedMin = parseOptionalNumber('Minimum value', minValue);
      const parsedMax = parseOptionalNumber('Maximum value', maxValue);

      if ((parsedMin === null) !== (parsedMax === null)) {
        setError('Minimum and maximum values must be set together.');
        return;
      }
      if (parsedMin !== null && parsedMax !== null && parsedMax <= parsedMin) {
        setError('Maximum value must be greater than the minimum value.');
        return;
      }

      await saveDerivedMetric({
        id: existingMetric?.id,
        name: name.trim(),
        emoji: emoji.trim() || null,
        unit: unit.trim() || null,
        is_good: isGood,
        formula,
        config_json: serializeDerivedMetricConfig({
          default_value: parsedDefault,
          min_value: parsedMin,
          max_value: parsedMax,
          color: color || null
        })
      });
      onDone();
    } catch (err) {
      setError((err as Error).message || 'Failed to save derived metric.');
    }
  };

  const statusColor = analysis.isValid ? '#15803d' : '#b91c1c';
  const statusBackground = analysis.isValid ? '#dcfce7' : '#fee2e2';

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: '1px solid #ccc', padding: '1rem', marginBottom: '1.5rem' }}
    >
      <h3>{existingMetric ? 'Edit Derived Metric' : 'Create Derived Metric'}</h3>
      {error && (
        <p style={{ color: 'red' }}>
          <strong>{error}</strong>
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <div>
          <label htmlFor="metric-emoji">
            <strong>Emoji: </strong>
          </label>
          <input
            id="metric-emoji"
            type="text"
            value={emoji}
            onChange={(event) => setEmoji(event.target.value)}
            placeholder="e.g. ⭐"
            style={{ width: '50px', textAlign: 'center', fontSize: '1rem' }}
          />
        </div>

        <div>
          <label htmlFor="metric-name">
            <strong>Name: </strong>
          </label>
          <input
            id="metric-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Sleep score, Training load"
            required
            style={{ width: '60%' }}
          />
        </div>

        <div>
          <label htmlFor="metric-unit">
            <strong>Unit (Optional): </strong>
          </label>
          <input
            id="metric-unit"
            type="text"
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="e.g. pts, score"
          />
        </div>

        <label>
          <input
            type="checkbox"
            checked={isGood}
            onChange={(event) => setIsGood(event.target.checked)}
          />{' '}
          <strong>Positive Metric</strong> (uncheck for metrics where lower is better)
        </label>
      </div>

      <div style={{ marginBottom: '0.75rem' }}>
        <label htmlFor="metric-formula">
          <strong>Formula: </strong>
        </label>
        <textarea
          id="metric-formula"
          ref={textareaRef}
          value={formula}
          onChange={(event) => setFormula(event.target.value)}
          rows={3}
          placeholder="e.g. {habit:...} / {habit:...} * 100"
          style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'monospace' }}
        />

        <div style={{ marginTop: '0.4rem', display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {OPERATOR_BUTTONS.map((button) => (
            <button
              key={button.label}
              type="button"
              onClick={() => insertText(button.insert)}
              style={{ minWidth: '2rem', padding: '0.15rem 0.4rem' }}
            >
              {button.label}
            </button>
          ))}
        </div>

        <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          <select
            aria-label="Insert habit or metric token"
            value={selectedToken}
            onChange={(event) => setSelectedToken(event.target.value)}
            style={{ minWidth: '14rem', maxWidth: '100%' }}
          >
            <option value="">Choose a habit or metric…</option>
            {habits.length > 0 && (
              <optgroup label="Habits">
                {habits.map((habit) => (
                  <option key={habit.id} value={`habit:${habit.id}`}>
                    {habit.emoji ? `${habit.emoji} ` : ''}
                    {habit.name}
                  </option>
                ))}
              </optgroup>
            )}
            {otherMetrics.length > 0 && (
              <optgroup label="Derived metrics">
                {otherMetrics.map((metric) => (
                  <option key={metric.id} value={`metric:${metric.id}`}>
                    {metric.emoji ? `${metric.emoji} ` : ''}
                    {metric.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type="button"
            disabled={!selectedReference}
            onClick={() => {
              if (!selectedReference) return;
              insertText(formatReferenceToken(selectedReference));
            }}
          >
            Insert token
          </button>
        </div>

        <div style={{ marginTop: '0.5rem' }}>
          <strong>Preview: </strong>
          <FormulaPreview
            formula={formula}
            habits={environment.habits}
            metrics={environment.metrics}
            emptyText="Formula is empty"
          />
        </div>
      </div>

      <div
        style={{
          marginBottom: '0.75rem',
          padding: '0.5rem 0.6rem',
          borderRadius: '6px',
          backgroundColor: statusBackground,
          color: statusColor
        }}
        aria-live="polite"
      >
        <strong>{analysis.isValid ? 'Valid formula' : 'Invalid formula'}</strong>
        <span style={{ marginLeft: '0.5rem' }}>
          Result type:{' '}
          <strong>
            {analysis.type === 'binary'
              ? 'binary'
              : analysis.type === 'numeric'
                ? 'numeric'
                : 'unknown'}
          </strong>
        </span>
        {analysis.references.length > 0 && (
          <div style={{ marginTop: '0.25rem' }}>
            References:{' '}
            {analysis.references.map((detail, index) => (
              <span key={`${detail.reference.kind}:${detail.reference.id}`}>
                {index > 0 ? ', ' : ''}
                {detail.emoji ? `${detail.emoji} ` : ''}
                {detail.name || detail.reference.id.slice(0, 8)}
                {detail.reference.kind === 'metric' ? ' (metric)' : ''}
                {detail.status !== 'active' ? ` — ${detail.status}` : ''}
              </span>
            ))}
          </div>
        )}
        {analysis.errors.length > 0 && (
          <ul style={{ margin: '0.35rem 0 0 1rem', padding: 0 }}>
            {analysis.errors.map((formulaError, index) => (
              <li key={`${formulaError.position ?? ''}:${index}`}>{formulaError.message}</li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ marginBottom: '0.75rem' }}>
        <label htmlFor="metric-default-value">
          <strong>Default Value (Optional): </strong>
        </label>
        <input
          id="metric-default-value"
          type="number"
          step="any"
          value={defaultValue}
          onChange={(event) => setDefaultValue(event.target.value)}
          placeholder="Used when the formula result is missing"
          style={{ width: '180px' }}
        />
      </div>

      <div style={{ marginBottom: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <label htmlFor="metric-min-value">
            <strong>Min: </strong>
          </label>
          <input
            id="metric-min-value"
            type="number"
            step="any"
            value={minValue}
            onChange={(event) => setMinValue(event.target.value)}
            style={{ width: '110px' }}
          />
        </div>
        <div>
          <label htmlFor="metric-max-value">
            <strong>Max: </strong>
          </label>
          <input
            id="metric-max-value"
            type="number"
            step="any"
            value={maxValue}
            onChange={(event) => setMaxValue(event.target.value)}
            style={{ width: '110px' }}
          />
        </div>
        <div>
          <label htmlFor="metric-color">
            <strong>Color: </strong>
          </label>
          <input
            id="metric-color"
            type="color"
            value={color || '#e5e7eb'}
            onChange={(event) => setColor(event.target.value)}
            style={{ width: '40px', height: '28px', padding: 0, verticalAlign: 'middle' }}
          />
          {color && (
            <button
              type="button"
              onClick={() => setColor('')}
              style={{ marginLeft: '0.35rem', fontSize: '0.8rem' }}
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <small style={{ color: '#555', display: 'block', marginBottom: '0.75rem' }}>
        Min and max are optional but must be set together; they are used for visual scaling only.
      </small>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button type="submit">Save Metric</button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};
