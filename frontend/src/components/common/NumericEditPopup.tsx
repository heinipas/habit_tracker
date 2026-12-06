import React, { useEffect, useRef, useState } from 'react';
import type { Habit, HabitLog } from '../../types';
import { clearHabitLogForDate, upsertHabitLog } from '../../db/queries';
import { formatDateLabel } from '../../utils/date';
import {
  formatCellNumber,
  getNumericEditorInitialValue,
  parseHabitConfig
} from '../../utils/habitDisplay';

interface NumericEditPopupProps {
  habit: Habit;
  date: string;
  log?: HabitLog;
  onClose: () => void;
}

/** Round to 4 decimals to avoid float drift in quick-add controls. */
const roundValue = (value: number): number => Math.round(value * 10000) / 10000;

const controlHeight = '2.3rem';

const inputStyle: React.CSSProperties = {
  minHeight: controlHeight,
  padding: '0.4rem 0.5rem',
  boxSizing: 'border-box',
  fontSize: '0.95rem'
};

const quickButtonStyle: React.CSSProperties = {
  minHeight: controlHeight,
  padding: '0.4rem 0.7rem',
  fontSize: '0.9rem',
  cursor: 'pointer'
};

/**
 * Shared numeric log editor used by the Daily Tracker strip (and later by
 * History). Saving upserts the log, clearing soft-deletes it, and cancelling
 * leaves the database untouched.
 *
 * For counter and preset-accumulator habits this popup also hosts the numeric
 * quick-adjust controls, which no longer appear inline in the tracker.
 */
export const NumericEditPopup: React.FC<NumericEditPopupProps> = ({
  habit,
  date,
  log,
  onClose
}) => {
  const config = parseHabitConfig(habit.config_json);
  const isBinary = habit.data_type === 'binary';
  const step = config.step && config.step > 0 ? config.step : 1;
  const presets = config.presets ?? [];
  const pickerDefault =
    config.default_picker_value !== null && config.default_picker_value !== undefined
      ? String(config.default_picker_value)
      : '';

  const [value, setValue] = useState<string>(() =>
    getNumericEditorInitialValue(log, config)
  );
  const [customDelta, setCustomDelta] = useState<string>(pickerDefault);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);

  // Reset when the popup is reused for another habit/date.
  useEffect(() => {
    setValue(getNumericEditorInitialValue(log, config));
    setCustomDelta(pickerDefault);
    setError(null);
  }, [habit.id, date, log?.value, config.default_picker_value]);

  useEffect(() => {
    (inputRef.current ?? selectRef.current)?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const currentValueLabel = log ? formatCellNumber(log.value) : 'No log recorded';

  const adjustDraft = (delta: number) => {
    const parsed = Number(value);
    const base = value.trim() !== '' && Number.isFinite(parsed) ? parsed : 0;
    setValue(String(roundValue(base + delta)));
    setError(null);
  };

  const applyCustomDelta = () => {
    const delta = Number(customDelta);
    if (customDelta.trim() === '' || !Number.isFinite(delta)) {
      setError('Enter a valid delta.');
      return;
    }
    adjustDraft(delta);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsed = Number(value);
    if (value.trim() === '' || !Number.isFinite(parsed)) {
      setError('Enter a valid number.');
      return;
    }
    if (isBinary && parsed !== 0 && parsed !== 1) {
      setError('Choose either Not done or Done.');
      return;
    }
    if (!isBinary && config.min !== undefined && parsed < config.min) {
      setError(`Value must be at least ${config.min}.`);
      return;
    }
    if (!isBinary && config.max !== undefined && parsed > config.max) {
      setError(`Value must be at most ${config.max}.`);
      return;
    }

    setBusy(true);
    try {
      await upsertHabitLog(habit.id, date, parsed);
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Failed to save value.');
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await clearHabitLogForDate(habit.id, date);
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Failed to clear value.');
      setBusy(false);
    }
  };

  const iconButtonStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: controlHeight,
    height: controlHeight,
    padding: 0,
    fontSize: '1.15rem',
    cursor: 'pointer'
  };

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        backgroundColor: 'rgba(17, 24, 39, 0.45)'
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="numeric-edit-title"
        aria-describedby="numeric-edit-current"
        style={{
          width: '100%',
          maxWidth: '380px',
          backgroundColor: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #d1d5db',
          boxShadow: '0 20px 45px rgba(0, 0, 0, 0.25)',
          padding: '1.1rem'
        }}
      >
        <h3 id="numeric-edit-title" style={{ margin: '0 0 0.35rem 0' }}>
          {habit.emoji ? `${habit.emoji} ` : ''}{habit.name}
        </h3>
        <p style={{ margin: '0 0 0.35rem 0', color: '#4b5563', fontSize: '0.9rem' }}>
          {formatDateLabel(date)}
        </p>
        <p id="numeric-edit-current" style={{ margin: '0 0 0.85rem 0', color: '#6b7280', fontSize: '0.85rem' }}>
          Current: <strong>{currentValueLabel}</strong>
          {habit.unit ? <span> ({habit.unit})</span> : null}
        </p>

        {error && (
          <p role="alert" style={{ color: '#b91c1c', margin: '0 0 0.75rem 0' }}>
            <strong>{error}</strong>
          </p>
        )}

        <form onSubmit={handleSave}>
          <label htmlFor="numeric-edit-value" style={{ display: 'block', marginBottom: '0.35rem' }}>
            <strong>{isBinary ? 'Status' : 'Value'}</strong>
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isBinary ? (
              <select
                id="numeric-edit-value"
                ref={selectRef}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                disabled={busy}
                style={{ ...inputStyle, width: '100%' }}
              >
                <option value="">Choose a status</option>
                <option value="1">Done</option>
                <option value="0">Not done</option>
              </select>
            ) : (
              <>
                <input
                  id="numeric-edit-value"
                  ref={inputRef}
                  type="number"
                  step="any"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  disabled={busy}
                  style={{ ...inputStyle, width: '100%' }}
                />
                {habit.unit && <span>{habit.unit}</span>}
              </>
            )}
          </div>

          {!isBinary && habit.widget_type === 'counter' && (
            <div style={{ marginTop: '0.75rem' }}>
              <strong style={{ display: 'block', marginBottom: '0.35rem' }}>Quick adjust</strong>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" onClick={() => adjustDraft(-step)} disabled={busy} style={quickButtonStyle}>
                  -{step}
                </button>
                <button type="button" onClick={() => adjustDraft(step)} disabled={busy} style={quickButtonStyle}>
                  +{step}
                </button>
              </div>
            </div>
          )}

          {!isBinary && habit.widget_type === 'preset_accumulator' && (
            <div style={{ marginTop: '0.75rem' }}>
              <strong style={{ display: 'block', marginBottom: '0.35rem' }}>Quick add</strong>
              {presets.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
                  {presets.map((preset, index) => (
                    <button
                      key={`${preset.label}-${index}`}
                      type="button"
                      onClick={() => adjustDraft(preset.delta)}
                      disabled={busy}
                      style={quickButtonStyle}
                    >
                      {preset.emoji ? `${preset.emoji} ` : ''}{preset.label} (+{preset.delta})
                    </button>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="number"
                  step="any"
                  placeholder="Custom delta"
                  value={customDelta}
                  onChange={(event) => setCustomDelta(event.target.value)}
                  disabled={busy}
                  style={{ ...inputStyle, width: '130px' }}
                />
                <button type="button" onClick={applyCustomDelta} disabled={busy} style={quickButtonStyle}>
                  Add
                </button>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Cancel"
              title="Cancel"
              style={iconButtonStyle}
            >
              &#x2715;
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={busy}
              aria-label="Clear / mark missing"
              title="Clear / mark missing"
              style={iconButtonStyle}
            >
              &#x2205;
            </button>
            <button
              type="submit"
              disabled={busy}
              aria-label="Save"
              title="Save"
              style={iconButtonStyle}
            >
              &#x2713;
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
