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

/**
 * Shared numeric log editor used by the Daily Tracker strip (and later by
 * History). Saving upserts the log, clearing soft-deletes it, and cancelling
 * leaves the database untouched.
 */
export const NumericEditPopup: React.FC<NumericEditPopupProps> = ({
  habit,
  date,
  log,
  onClose
}) => {
  const config = parseHabitConfig(habit.config_json);
  const [value, setValue] = useState<string>(() =>
    getNumericEditorInitialValue(log, config)
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset when the popup is reused for another habit/date.
  useEffect(() => {
    setValue(getNumericEditorInitialValue(log, config));
    setError(null);
  }, [habit.id, date, log?.value]);

  useEffect(() => {
    inputRef.current?.focus();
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

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsed = Number(value);
    if (value.trim() === '' || !Number.isFinite(parsed)) {
      setError('Enter a valid number.');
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
        style={{
          width: '100%',
          maxWidth: '360px',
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
        <p style={{ margin: '0 0 0.85rem 0', color: '#6b7280', fontSize: '0.85rem' }}>
          Current: <strong>{currentValueLabel}</strong>
          {habit.unit ? <span> ({habit.unit})</span> : null}
        </p>

        {error && (
          <p style={{ color: '#b91c1c', margin: '0 0 0.75rem 0' }}>
            <strong>{error}</strong>
          </p>
        )}

        <form onSubmit={handleSave}>
          <label htmlFor="numeric-edit-value" style={{ display: 'block', marginBottom: '0.35rem' }}>
            <strong>Value</strong>
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input
              id="numeric-edit-value"
              ref={inputRef}
              type="number"
              step="any"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              disabled={busy}
              style={{ width: '100%', padding: '0.35rem' }}
            />
            {habit.unit && <span>{habit.unit}</span>}
          </div>
          {!log && config.default_picker_value !== null && config.default_picker_value !== undefined && (
            <small style={{ color: '#6b7280', display: 'block', marginTop: '0.35rem' }}>
              Pre-filled with the habit's picker default. Saving creates a real log entry.
            </small>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <button type="button" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="button" onClick={handleClear} disabled={busy}>
              Clear / Missing
            </button>
            <button type="submit" disabled={busy}>
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
