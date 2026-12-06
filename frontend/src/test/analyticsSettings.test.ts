import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadAnalyticsConfig,
  saveAnalyticsConfig,
  type AnalyticsConfig
} from '../utils/analyticsSettings';

const STORAGE_KEY = 'habit_tracker.analytics_config';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Analytics browser settings', () => {
  it('loads valid fields and ignores invalid stored values', () => {
    const values = new Map([
      [
        STORAGE_KEY,
        JSON.stringify({
          selectionKey: 'habit:',
          anchorDate: '2026-02-30',
          period: 'year',
          view: 'bars',
          resolution: 'hour',
          barMode: 'fixed',
          aggregation: 'median'
        })
      ]
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    });

    expect(loadAnalyticsConfig()).toEqual({
      period: 'year',
      view: 'bars',
      barMode: 'fixed'
    });
  });

  it('saves and reloads the full configuration in browser storage', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value)
    });
    const config: AnalyticsConfig = {
      selectionKey: 'habit:habit-1',
      anchorDate: '2026-12-06',
      period: 'year',
      view: 'bars',
      resolution: 'day',
      barMode: 'rolling',
      aggregation: 'sum'
    };

    saveAnalyticsConfig(config);

    expect(JSON.parse(values.get(STORAGE_KEY) ?? '')).toEqual(config);
    expect(loadAnalyticsConfig()).toEqual(config);
  });
});
