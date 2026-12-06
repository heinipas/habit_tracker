import React from 'react';
import type { Habit, HabitLog } from '../../types';
import { cycleBinaryHabitLog } from '../../db/queries';
import {
  addDays,
  formatDateLabel,
  isWeekend,
  weekdayInitial
} from '../../utils/date';
import {
  binaryDisplayState,
  formatCellNumber,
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
  today: string;
  onOpenNumericEditor: (date: string) => void;
}

const MISSING_GLYPH = '\u2013';

export const SevenDayStrip: React.FC<SevenDayStripProps> = ({
  habit,
  anchorDate,
  logsByDate,
  today,
  onOpenNumericEditor
}) => {
  const dates = Array.from({ length: 7 }, (_, index) => addDays(anchorDate, index - 6));
  const isBinary = habit.data_type === 'binary';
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
          const isMissing = value === null;
          const weekend = isWeekend(date);
          const isToday = date === today;
          const isSelected = date === anchorDate;

          let label: string;
          let background: string | undefined;
          let borderColor = '#d1d5db';
          let textColor = '#374151';

          if (isBinary) {
            const state = binaryDisplayState(value);
            label = state === 'missing' ? MISSING_GLYPH : state === 'done' ? '\u2713' : '\u2717';

            if (state === 'done') {
              background = '#dcfce7';
              borderColor = '#86efac';
              textColor = '#166534';
            } else if (state === 'not_done') {
              background = '#fee2e2';
              borderColor = '#fca5a5';
              textColor = '#991b1b';
            } else {
              background = '#f3f4f6';
              borderColor = '#d1d5db';
              textColor = '#9ca3af';
            }
          } else {
            label = isMissing ? MISSING_GLYPH : formatCellNumber(value);
            background = getNumericCellBackground(value, colorScale);
            if (!background) {
              background = isMissing ? '#f3f4f6' : weekend ? '#f9fafb' : '#ffffff';
            }
            if (isMissing) {
              borderColor = '#d1d5db';
              textColor = '#9ca3af';
            }
          }

          const valueDescription = isMissing
            ? 'missing'
            : isBinary
              ? value === 0
                ? 'not done'
                : 'done'
              : `${formatCellNumber(value)}${habit.unit ? ` ${habit.unit}` : ''}`;
          const defaultNote = resolved.isDefault ? ' (default)' : '';
          const todayNote = isToday ? ' (today)' : '';
          const weekendNote = weekend ? ' (weekend)' : '';
          const ariaLabel = `${formatDateLabel(date)}: ${valueDescription}${defaultNote}${todayNote}${weekendNote}`;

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
                height: '3.1rem',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.1rem',
                padding: '0.15rem 0.1rem',
                backgroundColor: background,
                border: `1px solid ${
                  isSelected ? '#374151' : isToday ? '#2563eb' : borderColor
                }`,
                borderStyle: isMissing ? 'dashed' : 'solid',
                borderRadius: '6px',
                color: textColor,
                cursor: 'pointer',
                boxShadow: isToday ? 'inset 0 0 0 1px #2563eb' : undefined,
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
                  color: weekend ? '#6b7280' : '#9ca3af',
                  fontWeight: weekend ? 700 : 500
                }}
              >
                {weekdayInitial(date)}
              </span>
              <span
                style={{
                  fontSize: isBinary ? '0.9rem' : '0.72rem',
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
              <span
                aria-hidden="true"
                style={{
                  height: '0.35rem',
                  lineHeight: '0.35rem',
                  fontSize: '0.4rem',
                  color: '#2563eb'
                }}
              >
                {isToday ? '\u25CF' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
