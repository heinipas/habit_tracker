import React from 'react';
import type { Habit, HabitLog } from '../../types';
import { cycleBinaryHabitLog } from '../../db/queries';
import { addDays, formatDateLabel, isWeekend, weekdayInitial } from '../../utils/date';
import {
  binaryDisplayState,
  formatCellNumber,
  getContrastingTextColor,
  getHabitColor,
  getNumericCellBackground,
  getNumericColorScale,
  resolveHabitCellValue
} from '../../utils/habitDisplay';

interface SevenDayStripProps {
  habit: Habit;
  /** Selected tracker day; the strip shows the seven days ending here. */
  anchorDate: string;
  /** Active logs for this habit keyed by `YYYY-MM-DD`. */
  logsByDate: ReadonlyMap<string, HabitLog>;
  onOpenNumericEditor: (date: string) => void;
}

const MISSING_GLYPH = '\u2013';

export const SevenDayStrip: React.FC<SevenDayStripProps> = ({
  habit,
  anchorDate,
  logsByDate,
  onOpenNumericEditor
}) => {
  const dates = Array.from({ length: 7 }, (_, index) => addDays(anchorDate, index - 6));
  const isBinary = habit.data_type === 'binary';
  const habitColor = getHabitColor(habit);
  const colorScale = isBinary ? null : getNumericColorScale(habit);

  const handleCellClick = (date: string) => {
    if (isBinary) {
      void cycleBinaryHabitLog(habit.id, date).catch((error) => {
        console.error('Failed to cycle binary habit log', error);
      });
      return;
    }
    onOpenNumericEditor(date);
  };

  return (
    <div role="group" aria-label={`Last seven days for ${habit.name}`}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: '0.25rem'
        }}
      >
        {dates.map((date) => {
          const log = logsByDate.get(date);
          const resolved = resolveHabitCellValue(log, habit.default_value);
          const value = resolved.value;
          const isLogged = log !== undefined;
          const isMissing = value === null;
          const weekend = isWeekend(date);
          const isSelected = date === anchorDate;

          let label: string;
          let background: string | undefined;
          let textColor = '#111827';
          let borderColor = '#9ca3af';

          if (isBinary) {
            const state = binaryDisplayState(value);
            label = state === 'missing' ? MISSING_GLYPH : state === 'done' ? '\u2713' : '\u2717';

            if (state === 'done' && habitColor) {
              background = habitColor;
              textColor = getContrastingTextColor(habitColor);
            }
          } else {
            label = isMissing ? MISSING_GLYPH : formatCellNumber(value);
            background = getNumericCellBackground(value, colorScale);
          }

          const valueDescription = isMissing
            ? 'missing'
            : isBinary
              ? value === 0
                ? 'not done'
                : 'done'
              : `${formatCellNumber(value)}${habit.unit ? ` ${habit.unit}` : ''}`;
          const defaultNote = resolved.isDefault ? ' (default)' : '';
          const weekendNote = weekend ? ' (weekend)' : '';
          const ariaLabel = `${formatDateLabel(date)}: ${valueDescription}${defaultNote}${weekendNote}`;

          return (
            <button
              key={date}
              type="button"
              onClick={() => handleCellClick(date)}
              aria-label={ariaLabel}
              title={ariaLabel}
              style={{
                display: 'flex',
                minWidth: 0,
                height: '2.7rem',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.15rem',
                padding: '0.15rem 0.1rem',
                backgroundColor: background ?? 'transparent',
                border: `1px ${isLogged ? 'solid' : 'dashed'} ${
                  isSelected ? '#374151' : borderColor
                }`,
                borderRadius: '6px',
                color: textColor,
                cursor: 'pointer',
                outline: 'none',
                fontWeight: isSelected ? 700 : 500,
                transition: 'background-color 0.15s ease, border-color 0.15s ease'
              }}
            >
              <span
                style={{
                  fontSize: '0.62rem',
                  lineHeight: 1,
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                  color: '#111827',
                  fontWeight: weekend ? 700 : 500
                }}
              >
                {weekdayInitial(date)}
              </span>
              <span
                style={{
                  fontSize: isBinary ? '0.95rem' : '0.72rem',
                  lineHeight: 1.2,
                  textDecoration: isMissing ? 'line-through' : undefined,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: '100%'
                }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
