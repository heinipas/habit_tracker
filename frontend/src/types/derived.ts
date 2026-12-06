export interface DerivedMetric {
  id: string; // UUID v4
  name: string;
  emoji?: string | null;
  unit: string | null;
  is_good: boolean;
  formula: string;
  config_json: string; // JSON serialized DerivedMetricConfig
  updated_at: number; // Unix epoch ms
  deleted: number; // 0 for active, 1 for soft-deleted
  synced: number; // 0 for unsynced, 1 for synced
}

/**
 * Statistical and visual settings for a derived metric.
 *
 * These live in `DerivedMetric.config_json` so Sprint 03 needs no database
 * migration. See `parseDerivedMetricConfig` / `serializeDerivedMetricConfig`
 * for the safe read/write path.
 */
export interface DerivedMetricConfig {
  default_value?: number | null;
  min_value?: number | null;
  max_value?: number | null;
  color?: string | null;
}

/** Every known config key, with `null` meaning "not configured". */
export type ResolvedDerivedMetricConfig = Required<DerivedMetricConfig>;

export const EMPTY_DERIVED_METRIC_CONFIG: ResolvedDerivedMetricConfig = {
  default_value: null,
  min_value: null,
  max_value: null,
  color: null
};

function toFiniteNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toColorOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const color = value.trim();
  return color === '' ? null : color;
}

function toConfigObject(configJson: string | null | undefined): Record<string, unknown> {
  if (typeof configJson !== 'string' || configJson.trim() === '') return {};
  try {
    const parsed: unknown = JSON.parse(configJson);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    // Older/corrupt rows must never break rendering: fall back to an empty config.
    return {};
  }
}

/**
 * Parse a stored `config_json` value into a fully normalized config.
 *
 * Missing keys, invalid JSON, and values of the wrong type all resolve to
 * `null`. Unknown keys are ignored.
 */
export function parseDerivedMetricConfig(
  configJson: string | null | undefined
): ResolvedDerivedMetricConfig {
  const raw = toConfigObject(configJson);
  return {
    default_value: toFiniteNumberOrNull(raw.default_value),
    min_value: toFiniteNumberOrNull(raw.min_value),
    max_value: toFiniteNumberOrNull(raw.max_value),
    color: toColorOrNull(raw.color)
  };
}

/**
 * Serialize a derived-metric config for storage in `config_json`.
 *
 * `null`/`undefined` values are omitted so an unconfigured metric stores
 * `"{}"`. Values are normalized first, so malformed input cannot leak into
 * the database.
 */
export function serializeDerivedMetricConfig(config: DerivedMetricConfig): string {
  const normalized = parseDerivedMetricConfig(JSON.stringify(config ?? {}));
  const stored: DerivedMetricConfig = {};
  if (normalized.default_value !== null) stored.default_value = normalized.default_value;
  if (normalized.min_value !== null) stored.min_value = normalized.min_value;
  if (normalized.max_value !== null) stored.max_value = normalized.max_value;
  if (normalized.color !== null) stored.color = normalized.color;
  return JSON.stringify(stored);
}
