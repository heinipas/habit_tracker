import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { DatePicker } from '../common/DatePicker';
import { NumericEditPopup } from '../common/NumericEditPopup';
import { SevenDayStrip } from './SevenDayStrip';
import { reorderHabits } from '../../db/queries';
import { getTrailingDateKeys, todayDateKey } from '../../utils/date';
import { getHabitColor } from '../../utils/habitDisplay';
import type { HabitLog } from '../../types';

const EMPTY_LOG_MAP: ReadonlyMap<string, HabitLog> = new Map();

interface NumericEditTarget {
  habitId: string;
  date: string;
}

export const DailyTracker: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string>(() => todayDateKey());
  const [numericEdit, setNumericEdit] = useState<NumericEditTarget | null>(null);
  const [isReordering, setIsReordering] = useState(false);

  // Reactive query for active habits (deleted === 0)
  const habits = useLiveQuery(
    () => db.habits.where('deleted').equals(0).toArray(),
    []
  );

  // Logs for the seven-day strip, grouped by habit and date.
  const stripDates = getTrailingDateKeys(selectedDate, 7);
  const stripStart = stripDates[0];
  const stripEnd = stripDates[stripDates.length - 1];

  const stripLogs = useLiveQuery(
    () =>
      db.habit_logs
        .where('date')
        .between(stripStart, stripEnd, true, true)
        .filter((log) => log.deleted === 0)
        .toArray(),
    [stripStart, stripEnd]
  );

  const logsByHabitAndDate = new Map<string, Map<string, HabitLog>>();
  for (const log of stripLogs ?? []) {
    let byDate = logsByHabitAndDate.get(log.habit_id);
    if (!byDate) {
      byDate = new Map<string, HabitLog>();
      logsByHabitAndDate.set(log.habit_id, byDate);
    }
    byDate.set(log.date, log);
  }

  // Habits in the user-defined order; habits without a position keep DB order
  const orderedHabits = (habits ?? [])
    .slice()
    .sort(
      (a, b) =>
        (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER)
    );

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedHabits.length) return;
    const reordered = [...orderedHabits];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    await reorderHabits(reordered.map((habit) => habit.id));
  };

  const reorderButtonStyle = (disabled: boolean): React.CSSProperties => ({
    padding: '0.1rem 0.4rem',
    fontSize: '0.8rem',
    backgroundColor: '#f3f4f6',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    color: '#374151',
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.4 : 1
  });

  const numericEditHabit = numericEdit
    ? orderedHabits.find((habit) => habit.id === numericEdit.habitId)
    : undefined;
  const numericEditLog =
    numericEdit && numericEditHabit
      ? logsByHabitAndDate.get(numericEditHabit.id)?.get(numericEdit.date)
      : undefined;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '0.5rem'
        }}
      >
        <h2 style={{ margin: 0 }}>Daily Tracker</h2>
        {habits && habits.length > 0 && (
          <button
            type="button"
            onClick={() => setIsReordering((current) => !current)}
            aria-pressed={isReordering}
            style={{
              padding: '0.2rem 0.5rem',
              fontSize: '0.8rem',
              fontWeight: isReordering ? 700 : 400
            }}
          >
            {isReordering ? 'Done reordering' : 'Edit order'}
          </button>
        )}
      </div>
      <DatePicker selectedDate={selectedDate} onDateChange={setSelectedDate} />

      {(!habits || habits.length === 0) ? (
        <p>No active habits yet. Go to <strong>Manage Habits</strong> to add your first habit!</p>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {orderedHabits.map((habit, index) => {
              const logsByDate = logsByHabitAndDate.get(habit.id) ?? EMPTY_LOG_MAP;

              return (
                <fieldset
                  key={habit.id}
                  style={{
                    borderColor: getHabitColor(habit) ?? '#e5e7eb',
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    borderRadius: '6px',
                    padding: '0.75rem 1rem'
                  }}
                >
                  <legend style={{ padding: '0 0.5rem' }}>
                    <strong>{habit.emoji ? `${habit.emoji} ` : ''}{habit.name}</strong>
                    {habit.unit && <small> ({habit.unit})</small>}
                  </legend>

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <SevenDayStrip
                        habit={habit}
                        anchorDate={selectedDate}
                        logsByDate={logsByDate}
                        onOpenNumericEditor={(date) =>
                          setNumericEdit({ habitId: habit.id, date })
                        }
                      />
                    </div>

                    {isReordering && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <button
                          type="button"
                          onClick={() => handleMove(index, -1)}
                          disabled={index === 0}
                          title="Move habit up"
                          style={reorderButtonStyle(index === 0)}
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(index, 1)}
                          disabled={index === orderedHabits.length - 1}
                          title="Move habit down"
                          style={reorderButtonStyle(index === orderedHabits.length - 1)}
                        >
                          ▼
                        </button>
                      </div>
                    )}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </>
      )}

      {numericEdit && numericEditHabit && (
        <NumericEditPopup
          key={`${numericEditHabit.id}:${numericEdit.date}`}
          habit={numericEditHabit}
          date={numericEdit.date}
          log={numericEditLog}
          onClose={() => setNumericEdit(null)}
        />
      )}
    </div>
  );
};
