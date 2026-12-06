import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { softDeleteHabitLog } from '../../db/queries';
import type { HabitLog, Habit } from '../../types';
import { NumericEditPopup } from '../common/NumericEditPopup';

export const RecentLogsTable: React.FC = () => {
  const [editingLog, setEditingLog] = useState<HabitLog | null>(null);

  // Live query habits map
  const habits = useLiveQuery(
    () => db.habits.toArray(),
    []
  );

  // Live query recent active logs
  const logs = useLiveQuery(
    () => db.habit_logs.where('deleted').equals(0).reverse().sortBy('date'),
    []
  );

  const habitMap = new Map<string, Habit>();
  if (habits) {
    for (const h of habits) {
      habitMap.set(h.id, h);
    }
  }

  const handleDelete = async (log: HabitLog) => {
    const habit = habitMap.get(log.habit_id);
    const habitName = habit ? `${habit.emoji ? `${habit.emoji} ` : ''}${habit.name}` : 'Unknown Habit';
    if (window.confirm(`Delete entry of ${log.value} for ${habitName} on ${log.date}?`)) {
      await softDeleteHabitLog(log.id);
    }
  };

  return (
    <div>
      <h2>Recent Logs History</h2>

      {logs === undefined ? (
        <p role="status">Loading recent logs...</p>
      ) : logs.length === 0 ? (
        <p>No logged entries recorded yet.</p>
      ) : (
        <table border={1} cellPadding={6} style={{ width: '100%', borderCollapse: 'collapse' }} aria-label="Recent logged entries">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Habit</th>
              <th scope="col">Value</th>
              <th scope="col">Unit</th>
              <th scope="col">Last Updated</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {logs.slice(0, 100).map((log) => {
              const habit = habitMap.get(log.habit_id);

              return (
                <tr key={log.id}>
                  <td><strong><time dateTime={log.date}>{log.date}</time></strong></td>
                  <td>{habit ? `${habit.emoji ? `${habit.emoji} ` : ''}${habit.name}` : <em>(Deleted Habit)</em>}</td>
                  <td>
                    <strong>{log.value}</strong>
                  </td>
                  <td>{habit?.unit || '—'}</td>
                  <td><small>{new Date(log.updated_at).toLocaleString()}</small></td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setEditingLog(log)}
                      disabled={!habit}
                      aria-label={habit ? `Edit ${habit.name} entry for ${log.date}` : 'Cannot edit deleted habit entry'}
                    >
                      Edit
                    </button>
                    {' '}
                    <button
                      type="button"
                      onClick={() => handleDelete(log)}
                      aria-label={`Delete ${habit ? habit.name : 'unknown habit'} entry for ${log.date}`}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {editingLog && (() => {
        const habit = habitMap.get(editingLog.habit_id);
        return habit ? (
          <NumericEditPopup
            key={`${editingLog.id}:${editingLog.updated_at}`}
            habit={habit}
            date={editingLog.date}
            log={editingLog}
            onClose={() => setEditingLog(null)}
          />
        ) : null;
      })()}
    </div>
  );
};
