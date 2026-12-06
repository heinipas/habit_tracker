import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AnalyticsGrid, YEAR_CELL_WIDTH } from '../components/analytics/AnalyticsGrid';
import {
  analyticsSelectionKey,
  createAnalyticsDataset,
  describeAnalyticsValue,
  formatAnalyticsNumber,
  formatAnalyticsTooltipNumber,
  getMetricColor,
  getMetricNumericScale,
  parseAnalyticsSelectionKey,
  resolveAnalyticsValue
} from '../utils/analytics';
import { buildCalendarGrid, type CalendarGridModel } from '../utils/calendar';
import { serializeDerivedMetricConfig, type DerivedMetric, type Habit, type HabitLog } from '../types';

const DATE = '2026-12-06';

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    name: 'Water',
    emoji: null,
    data_type: 'float',
    unit: 'ml',
    is_good: true,
    default_value: null,
    widget_type: 'counter',
    config_json: '{}',
    updated_at: 0,
    deleted: 0,
    synced: 0,
    ...overrides
  };
}

function metric(overrides: Partial<DerivedMetric> = {}): DerivedMetric {
  return {
    id: 'metric-1',
    name: 'Double water',
    emoji: null,
    unit: 'ml',
    is_good: true,
    formula: '{habit:habit-1} * 2',
    config_json: '{}',
    updated_at: 0,
    deleted: 0,
    synced: 0,
    ...overrides
  };
}

function log(overrides: Partial<HabitLog> = {}): HabitLog {
  return {
    id: 'log-1',
    habit_id: 'habit-1',
    date: DATE,
    value: 10,
    updated_at: 0,
    deleted: 0,
    synced: 0,
    ...overrides
  };
}

const habitSelection = { kind: 'habit' as const, id: 'habit-1' };
const metricSelection = { kind: 'metric' as const, id: 'metric-1' };

describe('analytics selection keys', () => {
  it('round-trips habit and metric selections', () => {
    expect(analyticsSelectionKey(habitSelection)).toBe('habit:habit-1');
    expect(analyticsSelectionKey(metricSelection)).toBe('metric:metric-1');
    expect(parseAnalyticsSelectionKey('habit:habit-1')).toEqual(habitSelection);
    expect(parseAnalyticsSelectionKey('metric:metric-1')).toEqual(metricSelection);
  });

  it('rejects malformed keys', () => {
    expect(parseAnalyticsSelectionKey('')).toBeNull();
    expect(parseAnalyticsSelectionKey('habit')).toBeNull();
    expect(parseAnalyticsSelectionKey(':habit-1')).toBeNull();
    expect(parseAnalyticsSelectionKey('plot:habit-1')).toBeNull();
    expect(parseAnalyticsSelectionKey('habit:')).toBeNull();
  });
});

describe('analytics dataset', () => {
  it('indexes active logs and skips soft-deleted ones', () => {
    const dataset = createAnalyticsDataset(
      [habit()],
      [],
      [log(), log({ id: 'log-2', habit_id: 'other', date: '2026-12-05' }), log({ id: 'log-3', deleted: 1 })]
    );

    expect(dataset.logValues.get('habit-1')?.get(DATE)).toBe(10);
    expect(dataset.logValues.get('other')?.get('2026-12-05')).toBe(10);
    expect(dataset.logValues.get('habit-1')?.size).toBe(1);
  });

  it('exposes habits and metrics for derived evaluation', () => {
    const dataset = createAnalyticsDataset([habit()], [metric()], []);
    expect(dataset.habits.get('habit-1')?.name).toBe('Water');
    expect(dataset.metrics.get('metric-1')?.formula).toBe('{habit:habit-1} * 2');
    expect(dataset.evaluationSource.getLogValue('habit-1', DATE)).toBeNull();
  });
});

describe('resolveAnalyticsValue', () => {
  it('prefers a recorded log over the statistical default', () => {
    const dataset = createAnalyticsDataset([habit({ default_value: 99 })], [], [log({ value: 10 })]);
    expect(resolveAnalyticsValue(habitSelection, DATE, dataset)).toBe(10);
  });

  it('renders a no-log day with a default like a recorded value', () => {
    const dataset = createAnalyticsDataset([habit({ default_value: 5 })], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, dataset)).toBe(5);
  });

  it('keeps a recorded zero distinct from missing', () => {
    const loggedZero = createAnalyticsDataset([habit()], [], [log({ value: 0 })]);
    expect(resolveAnalyticsValue(habitSelection, DATE, loggedZero)).toBe(0);

    const noDefault = createAnalyticsDataset([habit()], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, noDefault)).toBeNull();
  });

  it('returns missing for unknown or deleted habits', () => {
    const unknown = createAnalyticsDataset([], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, unknown)).toBeNull();

    const deleted = createAnalyticsDataset([habit({ deleted: 1 })], [], []);
    expect(resolveAnalyticsValue(habitSelection, DATE, deleted)).toBeNull();
  });

  it('evaluates derived metrics per date through the formula engine', () => {
    const dataset = createAnalyticsDataset([habit()], [metric()], [log({ value: 10 })]);
    expect(resolveAnalyticsValue(metricSelection, DATE, dataset)).toBe(20);
  });

  it('uses habit defaults as operands in derived metrics', () => {
    const dataset = createAnalyticsDataset([habit({ default_value: 4 })], [metric()], []);
    expect(resolveAnalyticsValue(metricSelection, DATE, dataset)).toBe(8);
  });

  it('applies a metric default when the raw result is missing', () => {
    const defaulted = metric({
      formula: '{habit:habit-1} * 2',
      config_json: serializeDerivedMetricConfig({ default_value: 42 })
    });
    const dataset = createAnalyticsDataset([habit({ default_value: null })], [defaulted], []);
    expect(resolveAnalyticsValue(metricSelection, DATE, dataset)).toBe(42);

    const withoutDefault = createAnalyticsDataset([habit({ default_value: null })], [metric()], []);
    expect(resolveAnalyticsValue(metricSelection, DATE, withoutDefault)).toBeNull();
  });
});

describe('describeAnalyticsValue', () => {
  it('keeps missing, zero, and non-zero distinct for numeric metrics', () => {
    expect(describeAnalyticsValue(null, false)).toEqual({ state: 'missing', label: '\u2013' });
    expect(describeAnalyticsValue(0, false)).toEqual({ state: 'zero', label: '0' });
    expect(describeAnalyticsValue(2.5, false)).toEqual({ state: 'value', label: '2.5' });
  });

  it('uses tick and cross glyphs for binary metrics', () => {
    expect(describeAnalyticsValue(null, true)).toEqual({ state: 'missing', label: '\u2013' });
    expect(describeAnalyticsValue(1, true)).toEqual({ state: 'value', label: '\u2713' });
    expect(describeAnalyticsValue(0, true)).toEqual({ state: 'zero', label: '\u2717' });
  });

  it('displays a default exactly like the same recorded value', () => {
    const recorded = createAnalyticsDataset([habit()], [], [log({ value: 7 })]);
    const defaulted = createAnalyticsDataset([habit({ default_value: 7 })], [], []);

    const recordedDisplay = describeAnalyticsValue(
      resolveAnalyticsValue(habitSelection, DATE, recorded),
      false
    );
    const defaultDisplay = describeAnalyticsValue(
      resolveAnalyticsValue(habitSelection, DATE, defaulted),
      false
    );

    expect(defaultDisplay).toEqual(recordedDisplay);
    expect(defaultDisplay).toEqual({ state: 'value', label: '7' });
  });
});

describe('formatAnalyticsNumber', () => {
  it('applies the stricter of three significant digits and two decimal places', () => {
    expect(formatAnalyticsNumber(6.666666666666667)).toBe('6.67');
    expect(formatAnalyticsNumber(0.30000000000000004)).toBe('0.3');
    expect(formatAnalyticsNumber(12.3456)).toBe('12.3');
    expect(formatAnalyticsNumber(0.44523)).toBe('0.45');
    expect(formatAnalyticsNumber(100.5)).toBe('101');
    expect(formatAnalyticsNumber(0.000123456)).toBe('0');
  });

  it('keeps integers exact', () => {
    expect(formatAnalyticsNumber(0)).toBe('0');
    expect(formatAnalyticsNumber(12)).toBe('12');
    expect(formatAnalyticsNumber(123)).toBe('123');
    expect(formatAnalyticsNumber(1234)).toBe('1234');
    expect(formatAnalyticsNumber(123456)).toBe('123456');
  });

  it('is used for numeric grid labels', () => {
    expect(describeAnalyticsValue(6.666666666666667, false)).toEqual({
      state: 'value',
      label: '6.67'
    });
    expect(describeAnalyticsValue(1234, false)).toEqual({
      state: 'value',
      label: '1234'
    });
  });
});

describe('formatAnalyticsTooltipNumber', () => {
  it('rounds numeric values to up to four significant digits', () => {
    expect(formatAnalyticsTooltipNumber(0.44523)).toBe('0.4452');
    expect(formatAnalyticsTooltipNumber(1.005)).toBe('1.005');
    expect(formatAnalyticsTooltipNumber(12.345)).toBe('12.35');
    expect(formatAnalyticsTooltipNumber(1234.567)).toBe('1235');
    expect(formatAnalyticsTooltipNumber(1234)).toBe('1234');
    expect(formatAnalyticsTooltipNumber(12345)).toBe('12350');
  });
});

describe('metric coloring', () => {
  it('reads the binary fill color from config_json', () => {
    expect(getMetricColor(metric({ config_json: serializeDerivedMetricConfig({ color: '#ff0000' }) }))).toBe('#ff0000');
    expect(getMetricColor(metric())).toBeNull();
    expect(getMetricColor(metric({ config_json: '{"color":"  "}' }))).toBeNull();
  });

  it('builds a numeric tint scale only when both bounds are valid', () => {
    expect(
      getMetricNumericScale(
        metric({ config_json: serializeDerivedMetricConfig({ min_value: 0, max_value: 100, color: '#00ff00' }) })
      )
    ).toEqual({ min: 0, max: 100, color: '#00ff00' });

    // Missing color falls back to the default scale color.
    expect(
      getMetricNumericScale(
        metric({ config_json: serializeDerivedMetricConfig({ min_value: 0, max_value: 10 }) })
      )
    ).toEqual({ min: 0, max: 10, color: '#3b82f6' });

    // Only one bound, equal bounds, or no bounds: no scale.
    expect(getMetricNumericScale(metric({ config_json: serializeDerivedMetricConfig({ min_value: 0 }) }))).toBeNull();
    expect(
      getMetricNumericScale(
        metric({ config_json: serializeDerivedMetricConfig({ min_value: 10, max_value: 10 }) })
      )
    ).toBeNull();
    expect(getMetricNumericScale(metric())).toBeNull();
  });
});

interface RenderedCell {
  attrs: Record<string, string>;
  style: Record<string, string>;
  content: string;
}

/** Render the grid to static HTML and parse the cell wrapper inside each `<td>`. */
function renderCells(
  model: CalendarGridModel,
  getValue: (date: string) => number | null
): RenderedCell[] {
  const markup = renderToStaticMarkup(
    createElement(AnalyticsGrid, {
      model,
      metricLabel: 'Test metric',
      unit: 'kg',
      isBinary: false,
      theme: { binaryColor: null, numericScale: null },
      getValue,
      onSelectDate: () => {}
    })
  );

  const cells: RenderedCell[] = [];
  for (const td of markup.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)) {
    const div = /<div\b([^>]*)>([\s\S]*?)<\/div>/.exec(td[1]);
    if (!div) continue;

    const attrs: Record<string, string> = {};
    for (const attr of div[1].matchAll(/([\w-]+)="([^"]*)"/g)) {
      attrs[attr[1]] = attr[2];
    }

    const style: Record<string, string> = {};
    for (const declaration of (attrs.style ?? '').split(';')) {
      const separator = declaration.indexOf(':');
      if (separator > 0) {
        style[declaration.slice(0, separator).trim()] = declaration.slice(separator + 1).trim();
      }
    }

    cells.push({ attrs, style, content: div[2] });
  }
  return cells;
}

function hasBorder(cell: RenderedCell): boolean {
  return Object.keys(cell.style).some(
    (key) => key === 'border' || key.startsWith('border-')
  );
}

describe('AnalyticsGrid cell rendering', () => {
  it('renders invalid dates without a border or day number, keeping aria-label="Invalid date"', () => {
    const grid = buildCalendarGrid('year', '2024-06-15');
    const invalidCells = renderCells(grid, () => 0).filter(
      (cell) => cell.attrs['aria-label'] === 'Invalid date'
    );

    // The 2024 year grid contains 30/31 February and 31 April etc.
    expect(invalidCells.length).toBeGreaterThan(0);
    for (const cell of invalidCells) {
      expect(cell.attrs['aria-label']).toBe('Invalid date');
      expect(cell.content).toBe('');
      expect(hasBorder(cell)).toBe(false);
    }
  });

  it('hides adjacent out-of-period days in month view without a border or day number', () => {
    const grid = buildCalendarGrid('month', '2026-12-06');
    const outsideCells = renderCells(grid, () => 0).filter(
      (cell) => cell.attrs['aria-hidden'] === 'true'
    );

    // Leading 30 Nov and trailing 1-3 Jan padding cells.
    expect(outsideCells).toHaveLength(4);
    for (const cell of outsideCells) {
      expect(cell.content).toBe('');
      expect(hasBorder(cell)).toBe(false);
    }
  });

  it('renders valid entries with non-bold text', () => {
    const grid = buildCalendarGrid('month', '2026-12-06');
    const cells = renderCells(grid, (date) => (date === '2026-12-01' ? 1.25 : 0));
    const validCells = cells.filter(
      (cell) => cell.attrs['aria-label'] && cell.attrs['aria-label'] !== 'Invalid date'
    );

    expect(validCells).toHaveLength(31);
    for (const cell of validCells) {
      expect(cell.style['font-weight']).toBe('400');
    }

    // Sanity: differently sized numbers really were rendered.
    expect(validCells.some((cell) => cell.content === '1.25')).toBe(true);
    expect(validCells.some((cell) => cell.content === '0')).toBe(true);
  });

  it('uses fixed-width year cells and column-filling week/month cells regardless of the value', () => {
    // Year grid: every cell wrapper uses the exported width so columns never
    // depend on the numbers shown.
    const yearCells = renderCells(buildCalendarGrid('year', '2024-06-15'), (date) =>
      date === '2024-01-01' ? 1.25 : 0
    );
    expect(yearCells.length).toBeGreaterThan(0);
    for (const cell of yearCells) {
      expect(cell.style['width']).toBe(YEAR_CELL_WIDTH);
      expect(cell.style['min-width']).toBe(YEAR_CELL_WIDTH);
    }

    // A year cell containing only "0" is exactly as wide as one containing "1.25".
    const zeroCell = yearCells.find((cell) => cell.content === '0');
    const decimalCell = yearCells.find((cell) => cell.content === '1.25');
    expect(zeroCell).toBeDefined();
    expect(decimalCell).toBeDefined();
    expect(zeroCell?.style['width']).toBe(decimalCell?.style['width']);

    // Week and month cells fill their column so neighbouring boxes touch.
    for (const period of ['week', 'month'] as const) {
      const cells = renderCells(buildCalendarGrid(period, '2026-12-06'), (date) =>
        date === '2026-12-01' ? 1.25 : 0
      );
      expect(cells.length).toBeGreaterThan(0);
      for (const cell of cells) {
        expect(cell.style['width']).toBe('100%');
      }
    }
  });

  it('makes valid date cells clickable buttons', () => {
    const grid = buildCalendarGrid('week', '2026-12-06');
    const validCells = renderCells(grid, () => 0).filter(
      (cell) => cell.attrs['aria-label'] && cell.attrs['aria-label'] !== 'Invalid date'
    );

    expect(validCells).toHaveLength(7);
    for (const cell of validCells) {
      expect(cell.attrs['role']).toBe('button');
      expect(cell.attrs['tabindex']).toBe('0');
    }
  });
});
