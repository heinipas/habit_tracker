import { describe, it, expect } from 'vitest';
import {
  EMPTY_DERIVED_METRIC_CONFIG,
  parseDerivedMetricConfig,
  serializeDerivedMetricConfig
} from '../types';

describe('DerivedMetricConfig', () => {
  it('normalizes missing, empty, and malformed configs to nulls', () => {
    const inputs = [undefined, null, '', '   ', '{}', 'not json', '[]', 'null', '42'];

    for (const input of inputs) {
      expect(parseDerivedMetricConfig(input)).toEqual(EMPTY_DERIVED_METRIC_CONFIG);
    }
  });

  it('parses all known settings and ignores unknown keys', () => {
    const config = parseDerivedMetricConfig(
      JSON.stringify({
        default_value: 0,
        min_value: -2.5,
        max_value: 10,
        color: ' #3b82f6 ',
        future_setting: true
      })
    );

    expect(config).toEqual({
      default_value: 0,
      min_value: -2.5,
      max_value: 10,
      color: '#3b82f6'
    });
    expect(config).not.toHaveProperty('future_setting');
  });

  it('rejects wrong-typed values instead of coercing them', () => {
    const config = parseDerivedMetricConfig(
      JSON.stringify({
        default_value: '5',
        min_value: null,
        max_value: true,
        color: 42
      })
    );

    expect(config).toEqual(EMPTY_DERIVED_METRIC_CONFIG);
  });

  it('omits unset keys and keeps a recorded zero', () => {
    expect(serializeDerivedMetricConfig({})).toBe('{}');
    expect(
      serializeDerivedMetricConfig({
        default_value: null,
        min_value: null,
        max_value: null,
        color: null
      })
    ).toBe('{}');
    expect(serializeDerivedMetricConfig({ default_value: 0, color: '  ' })).toBe(
      '{"default_value":0}'
    );
  });

  it('round-trips through serialize and parse', () => {
    const config = { default_value: 8, min_value: 0, max_value: 24, color: '#8b5cf6' };
    const serialized = serializeDerivedMetricConfig(config);

    expect(parseDerivedMetricConfig(serialized)).toEqual(config);
    expect(serializeDerivedMetricConfig(parseDerivedMetricConfig(serialized))).toBe(serialized);
  });
});
