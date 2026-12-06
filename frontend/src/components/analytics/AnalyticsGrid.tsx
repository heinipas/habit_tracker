import React from 'react';
import { describeAnalyticsValue, type AnalyticsCellTheme } from '../../utils/analytics';
import type { CalendarCell, CalendarGridModel } from '../../utils/calendar';
import { weekdayTitle } from '../../utils/calendar';
import { formatDateLabel } from '../../utils/date';
import { getContrastingTextColor, getNumericCellBackground } from '../../utils/habitDisplay';

interface AnalyticsGridProps {
  model: CalendarGridModel;
  metricLabel: string;
  unit: string | null;
  isBinary: boolean;
  /** Min/max tint scale and binary fill color for the selected metric. */
  theme: AnalyticsCellTheme;
  getValue: (date: string) => number | null;
  /** Called when the user clicks a valid date cell to select it. */
  onSelectDate: (date: string) => void;
}

const WEEKDAY_BORDER = '#d1d5db';
const WEEKEND_BORDER = '#6b7280';

/** Fixed cell width for the year grid so column widths never depend on values. */
export const YEAR_CELL_WIDTH = '2.0rem';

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

function borderFor(cell: Pick<CalendarCell, 'isWeekend'>): string {
  return cell.isWeekend ? WEEKEND_BORDER : WEEKDAY_BORDER;
}

/**
 * Non-existent dates (e.g. 30 February) and adjacent-month padding days are
 * invisible: no border, no content. The cell still occupies its slot so the
 * Monday-first column alignment is preserved.
 *
 * `box` is the per-period sizing: fixed width in the year grid, filling the
 * column in week/month views so neighbouring boxes touch.
 */
function emptyCellStyle(box: React.CSSProperties): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '1.9rem',
    ...box,
    backgroundColor: 'transparent'
  };
}

interface ValueColors {
  background: string | undefined;
  color: string;
}

/**
 * Cell coloring: numeric values are tinted between the configured min and max;
 * binary "done" values fill with the configured color using a contrasting
 * glyph. Missing values never carry color.
 */
function valueColors(
  value: number | null,
  isBinary: boolean,
  theme: AnalyticsCellTheme
): ValueColors {
  if (value === null) return { background: undefined, color: '#111827' };

  if (isBinary) {
    if (value !== 0 && theme.binaryColor) {
      return {
        background: theme.binaryColor,
        color: getContrastingTextColor(theme.binaryColor)
      };
    }
    return { background: undefined, color: '#111827' };
  }

  return {
    background: getNumericCellBackground(value, theme.numericScale),
    color: '#111827'
  };
}

function cellStyle(
  cell: CalendarCell,
  state: 'missing' | 'zero' | 'value',
  colors: ValueColors,
  box: React.CSSProperties
): React.CSSProperties {
  const borderColor = borderFor(cell);
  const base: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '1.9rem',
    ...box,
    padding: '0 0.15rem',
    overflow: 'hidden',
    borderRadius: '4px',
    border: `1px solid ${borderColor}`,
    backgroundColor: colors.background ?? 'transparent',
    color: colors.color,
    fontSize: '0.7rem',
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 400,
    lineHeight: 1,
    whiteSpace: 'nowrap'
  };

  // Days with no value keep a dashed border so missing stays distinguishable
  // from a non-existent date (which renders without a border).
  if (state === 'missing') {
    base.border = `1px dashed ${borderColor}`;
  }

  if (cell.isSelected) {
    base.boxShadow = 'inset 0 0 0 2px #111827';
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
  theme,
  getValue,
  onSelectDate
}) => {
  const isYear = model.period === 'year';
  // Year columns are pinned to a fixed width; week/month cells fill their
  // column so neighbouring boxes touch.
  const cellBox: React.CSSProperties = isYear
    ? { boxSizing: 'border-box', width: YEAR_CELL_WIDTH, minWidth: YEAR_CELL_WIDTH }
    : { boxSizing: 'border-box', width: '100%' };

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
            {isYear && <th aria-hidden="true" style={{ ...headerStyle, width: YEAR_CELL_WIDTH }} />}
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
                        style={emptyCellStyle(cellBox)}
                      />
                    </td>
                  );
                }

                if (!cell.inPeriod || cell.date === null) {
                  return (
                    <td key={`${row.key}-${index}`} style={{ padding: '1px' }}>
                      <div aria-hidden="true" style={emptyCellStyle(cellBox)} />
                    </td>
                  );
                }

                const date = cell.date;
                const value = getValue(date);
                const display = describeAnalyticsValue(value, isBinary);
                const colors = valueColors(value, isBinary, theme);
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
                const ariaLabel = `${formatDateLabel(date)}: ${valueDescription}${
                  cell.isWeekend ? ' (weekend)' : ''
                }${cell.isSelected ? ' (selected)' : ''}`;

                return (
                  <td key={`${row.key}-${index}`} style={{ padding: '1px' }}>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={ariaLabel}
                      aria-current={cell.isSelected ? 'date' : undefined}
                      title={ariaLabel}
                      style={{ ...cellStyle(cell, display.state, colors, cellBox), cursor: 'pointer' }}
                      onClick={() => onSelectDate(date)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onSelectDate(date);
                        }
                      }}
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
