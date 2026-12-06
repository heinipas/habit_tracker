import type { Habit, HabitConfig, HabitLog } from '../types';

/** Parsed view of a habit's free-form `config_json`. */
export function parseHabitConfig(configJson: string | null | undefined): HabitConfig {
  if (!configJson) return {};
  try {
    const parsed: unknown = JSON.parse(configJson);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as HabitConfig)
      : {};
  } catch {
    return {};
  }
}

/** Optional border color stored in the habit config. */
export function getHabitColor(habit: Habit): string | undefined {
  const color = parseHabitConfig(habit.config_json).color;
  return typeof color === 'string' && color.trim() !== '' ? color : undefined;
}

export type BinaryCellState = 'missing' | 'done' | 'not_done';

export type BinaryCycleAction =
  | { type: 'upsert'; value: 0 | 1 }
  | { type: 'clear' };

export interface ResolvedCellValue {
  value: number | null;
  /** True when the displayed value comes from the statistical default. */
  isDefault: boolean;
}

/**
 * Resolve what a tracker cell should display.
 *
 * A recorded log always wins, including a recorded `0`; otherwise the habit's
 * statistical `default_value` is shown as if it were recorded. Only a missing
 * log with a `null` default is truly missing.
 */
export function resolveHabitCellValue(
  log: HabitLog | undefined,
  defaultValue: number | null | undefined
): ResolvedCellValue {
  if (log) return { value: log.value, isDefault: false };
  if (defaultValue !== null && defaultValue !== undefined) {
    return { value: defaultValue, isDefault: true };
  }
  return { value: null, isDefault: false };
}

/** Binary display state derived from the value that should be visible. */
export function binaryDisplayState(value: number | null): BinaryCellState {
  if (value === null) return 'missing';
  return value === 0 ? 'not_done' : 'done';
}

/**
 * Next binary state in the tracker cycle:
 * missing → done (1) → not done (0) → missing.
 */
export function nextBinaryCycleAction(
  logValue: number | null | undefined
): BinaryCycleAction {
  if (logValue === null || logValue === undefined) {
    return { type: 'upsert', value: 1 };
  }
  if (logValue === 0) {
    return { type: 'clear' };
  }
  return { type: 'upsert', value: 0 };
}

/** Pre-fill for the shared numeric editor. */
export function getNumericEditorInitialValue(
  log: HabitLog | undefined,
  config: HabitConfig
): string {
  if (log) return String(log.value);
  if (config.default_picker_value !== null && config.default_picker_value !== undefined) {
    return String(config.default_picker_value);
  }
  return '';
}

export interface NumericColorScale {
  min: number;
  max: number;
  color: string;
}

/** Fallback tint color when min/max are set without a color. */
export const DEFAULT_SCALE_COLOR = '#3b82f6';

/**
 * A min/max color scale is only usable when both bounds are finite and
 * `max > min`. Otherwise cells keep their normal styling.
 */
export function getNumericColorScale(habit: Habit): NumericColorScale | null {
  if (habit.data_type === 'binary') return null;

  const config = parseHabitConfig(habit.config_json);
  if (
    typeof config.min !== 'number' ||
    typeof config.max !== 'number' ||
    !Number.isFinite(config.min) ||
    !Number.isFinite(config.max) ||
    config.max <= config.min
  ) {
    return null;
  }

  return {
    min: config.min,
    max: config.max,
    color: typeof config.color === 'string' && config.color.trim() !== ''
      ? config.color
      : DEFAULT_SCALE_COLOR
  };
}

function parseHexColor(color: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return null;

  const hex =
    match[1].length === 3
      ? match[1]
          .split('')
          .map((char) => char + char)
          .join('')
      : match[1];

  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16)
  ];
}

/**
 * Background tint for a numeric cell, scaled between the habit's min and max.
 * Values at or below `min` are fully transparent. Values outside the range are
 * tinted at the nearest end only; the value itself is never clamped.
 */
export function getNumericCellBackground(
  value: number | null,
  scale: NumericColorScale | null
): string | undefined {
  if (value === null || scale === null || value <= scale.min) return undefined;

  const ratio = Math.min(1, (value - scale.min) / (scale.max - scale.min));
  const rgb = parseHexColor(scale.color) ?? [59, 130, 246];
  const alpha = ratio * 0.65;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}

/**
 * Pick black or white text for readability on top of a hex background color.
 * Invalid colors fall back to black.
 */
export function getContrastingTextColor(backgroundColor: string): '#000000' | '#ffffff' {
  const rgb = parseHexColor(backgroundColor);
  if (!rgb) return '#000000';

  const [red, green, blue] = rgb.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });

  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.4 ? '#000000' : '#ffffff';
}

/** Compact number formatting for tracker cells. */
export function formatCellNumber(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  return String(rounded);
}
