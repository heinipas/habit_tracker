import React from 'react';

interface DatePickerProps {
  selectedDate: string; // YYYY-MM-DD
  onDateChange: (newDate: string) => void;
}

const controlHeight = '2.3rem';

const dateButtonStyle: React.CSSProperties = {
  minHeight: controlHeight,
  padding: '0.4rem 0.75rem',
  fontSize: '0.9rem',
  cursor: 'pointer'
};

export const DatePicker: React.FC<DatePickerProps> = ({ selectedDate, onDateChange }) => {
  const getShiftedDate = (days: number): string => {
    const d = new Date(selectedDate + 'T12:00:00'); // Use noon to avoid timezone shift
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const getTodayDate = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  return (
    <div
      style={{
        marginBottom: '1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.4rem'
      }}
    >
      <input
        id="tracker-date"
        type="date"
        aria-label="Date"
        value={selectedDate}
        onChange={(e) => onDateChange(e.target.value)}
        style={{
          width: '9.5rem',
          maxWidth: '100%',
          minWidth: 0,
          minHeight: controlHeight,
          padding: '0 0.5rem',
          boxSizing: 'border-box',
          fontSize: '0.95rem'
        }}
      />
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '0.4rem'
        }}
      >
        <button type="button" onClick={() => onDateChange(getShiftedDate(-1))} style={dateButtonStyle}>
          &larr; Prev Day
        </button>
        <button type="button" onClick={() => onDateChange(getTodayDate())} style={dateButtonStyle}>
          Today
        </button>
        <button type="button" onClick={() => onDateChange(getShiftedDate(1))} style={dateButtonStyle}>
          Next Day &rarr;
        </button>
      </div>
    </div>
  );
};
