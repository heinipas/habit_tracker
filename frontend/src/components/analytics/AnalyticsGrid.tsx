import React from 'react';
import { describeAnalyticsValue } from '../../utils/analytics';
import type { CalendarCell, CalendarGridModel } from '../../utils/calendar';
import { weekdayTitle } from '../../utils/calendar';
import { formatDateLabel } from '../../utils/date';

interface AnalyticsGridProps {
  model: CalendarGridModel;
  metricLabel: string;
  unit: string | null;
  isBinary: boolean;
  getValue: (date: string) => number | null;
}

const headerStyle: React.CSSProperties = {
  padding: '0 0 0.25rem 0',
  color: '#6b7280',
  fontSize: '0.62rem',
  fontWeight: 600,
  textAlign: 'center',
  whiteSpace: 'nowrap'
};

const rowHeaderStyle: React.CSSProperties = {
  position: 'sticky',
  left: 0,
  zIndex: 1,
  padding: '0 0.4rem 0 0',
  backgroundColor: '#ffffff',
  color: '#4b5563',
  fontSize: '0.72rem',
  fontWeight: 600,
  textAlign: 'right',
  whiteSpace: 'nowrap'
};

const invalidCellStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '1.7rem',
  height: '1.9rem',
  border: '1px solid #e5e7eb',
  borderRadius: '4px',
  background:
    'repeating-linear-gradient(45deg, #f9fafb, #f9fafb 3px, #e5e7eb 3px, #e5e7eb 6px)',
  color: '#9ca3af',
  fontSize: '0.7rem'
};

const outsideCellStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '1.7rem',
  height: '1.9rem',
  borderRadius: '4px',
  color: '#d1d5db',
  fontSize: '0.68rem'
};

function cellStyle(
  cell: CalendarCell,
  state: 'missing' | 'zero' | 'value'
): React.CSSProperties {
  const base: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '1.7rem',
    height: '1.9rem',
    padding: '0 0.15rem',
    borderRadius: '4px',
    backgroundColor: cell.isWeekend ? '#eef2f7' : 'transparent',
    border: '1px solid transparent',
    color: state === 'missing' ? '#9ca3af' : '#111827',
    fontSize: '0.7rem',
    fontVariantNumeric: 'tabular-nums',
    fontWeight: state === 'value' ? 600 : 400,
    lineHeight: 1,
    whiteSpace: 'nowrap'
  };

  if (state === 'missing') {
    base.border = '1px dashed #d1d5db';
  }

  if (cell.isSelected) {
    base.boxShadow = 'inset 0 0 0 2px #111827';
    base.fontWeight = 700;
  }

  return base;
}

/**
 * Fixed-period calendar grid for one habit or derived metric.
 *
 * Defaults are resolved by the caller before rendering, so a no-log day with a
 * default cell looks exactly like a recorded value. Only a null value renders
 * as missing.
 */
export const AnalyticsGrid: React.FC<AnalyticsGridProps> = ({
  model,
  metricLabel,
  unit,
  isBinary,
  getValue
}) => {
  const isYear = model.period === 'year';

  return (
    <div style={{ overflowX: 'auto', paddingBottom: '0.25rem' }}>
      <table
        aria-label={`${metricLabel} ${model.period} calendar grid for ${model.title}`}
        style={{
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          width: isYear ? 'max-content' : '100%'
        }}
      >
        <thead>
          <tr>
            {isYear && <th aria-hidden="true" style={{ ...headerStyle, width: '2.6rem' }} />}
            {model.columnHeaders.map((header) => (
              <th
                key={header}
                scope="col"
                title={isYear ? `Day ${header}` : weekdayTitle(header)}
                style={headerStyle}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.rows.map((row) => (
            <tr key={row.key}>
              {isYear && (
                <th scope="row" style={rowHeaderStyle}>
                  {row.label}
                </th>
              )}
              {row.cells.map((cell, index) => {
                if (cell.isInvalid) {
                  return (
                    <td key={`${row.key}-${index}`} style={{ padding: '1px' }}>
                      <div
                        aria-label="Invalid date"
                        title="Invalid date"
                        style={invalidCellStyle}
                      >
                        {'\u00b7'}
                      </div>
                    </td>
                  );
                }

                if (!cell.inPeriod || cell.date === null) {
                  return (
                    <td key={`${row.key}-${index}`} style={{ padding: '1px' }}>
                      <div aria-hidden="true" style={outsideCellStyle}>
                        {cell.dayOfMonth}
                      </div>
                    </td>
                  );
                }

                const value = getValue(cell.date);
                const display = describeAnalyticsValue(value, isBinary);
                const valueDescription =
                  display.state === 'missing'
                    ? 'missing'
                    : display.state === 'zero'
                      ? isBinary
                        ? 'not done'
                        : 'zero'
                      : isBinary
                        ? 'done'
                        : `${display.label}${unit ? ` ${unit}` : ''}`;
                const ariaLabel = `${formatDateLabel(cell.date)}: ${valueDescription}${
                  cell.isWeekend ? ' (weekend)' : ''
                }${cell.isSelected ? ' (selected)' : ''}`;

                return (
                  <td key={`${row.key}-${index}`} style={{ padding: '1px' }}>
                    <div
                      aria-label={ariaLabel}
                      aria-current={cell.isSelected ? 'date' : undefined}
                      title={ariaLabel}
                      style={cellStyle(cell, display.state)}
                    >
                      {display.label}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
