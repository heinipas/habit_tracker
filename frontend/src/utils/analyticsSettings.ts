import type {
  AnalyticsBarAggregation,
  AnalyticsBarMode,
  AnalyticsBarResolution
} from './analyticsBars';
import { parseAnalyticsSelectionKey } from './analytics';
import type { AnalyticsPeriod } from './calendar';
import { isValidDateKey } from './date';

const STORAGE_KEY = 'habit_tracker.analytics_config';
const memory = new Map<string, string>();

export type AnalyticsView = 'grid' | 'bars';

export interface AnalyticsConfig {
  selectionKey: string;
  anchorDate: string;
  period: AnalyticsPeriod;
  view: AnalyticsView;
  resolution: AnalyticsBarResolution;
  barMode: AnalyticsBarMode;
  aggregation: AnalyticsBarAggregation;
}

function read(): string | null {
  const cached = memory.get(STORAGE_KEY);
  if (cached !== undefined) return cached;

  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(STORAGE_KEY);
    }
  } catch {
    // Continue with the in-memory fallback when browser storage is unavailable.
  }
  return null;
}

function write(value: string): void {
  memory.set(STORAGE_KEY, value);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, value);
    }
  } catch {
    // Continue with the in-memory fallback when browser storage is unavailable.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Load and validate the locally remembered Analytics controls. */
export function loadAnalyticsConfig(): Partial<AnalyticsConfig> {
  const stored = read();
  if (!stored) return {};

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    return {};
  }
  if (!isRecord(value)) return {};

  const config: Partial<AnalyticsConfig> = {};
  if (
    typeof value.selectionKey === 'string' &&
    (value.selectionKey === '' || parseAnalyticsSelectionKey(value.selectionKey) !== null)
  ) {
    config.selectionKey = value.selectionKey;
  }
  if (typeof value.anchorDate === 'string' && isValidDateKey(value.anchorDate)) {
    config.anchorDate = value.anchorDate;
  }
  if (value.period === 'week' || value.period === 'month' || value.period === 'year') {
    config.period = value.period;
  }
  if (value.view === 'grid' || value.view === 'bars') {
    config.view = value.view;
  }
  if (value.resolution === 'day' || value.resolution === 'week' || value.resolution === 'month') {
    config.resolution = value.resolution;
  }
  if (value.barMode === 'fixed' || value.barMode === 'rolling') {
    config.barMode = value.barMode;
  }
  if (value.aggregation === 'sum' || value.aggregation === 'average') {
    config.aggregation = value.aggregation;
  }

  return config;
}

/** Save Analytics controls locally, outside the application database. */
export function saveAnalyticsConfig(config: AnalyticsConfig): void {
  write(JSON.stringify(config));
}
